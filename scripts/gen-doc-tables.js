#!/usr/bin/env node
'use strict';
/*
 * gen-doc-tables.js - prints (or writes) every docs table that shows dates, margins or hours, FROM THE ENGINE.
 * No dependencies. The effort model (app/js/pace.js project()) is the single authority for block dates, margins and conflicts;
 * nothing in docs/ is typed by hand for those numbers.
 *
 *   node scripts/gen-doc-tables.js            print every section
 *   node scripts/gen-doc-tables.js --write    replace the marked blocks in docs/ and README.md
 *   node scripts/gen-doc-tables.js --check    exit 1 when a marked block differs from the engine output (tests/data.test.js does the same)
 *
 * A block in a doc looks like:  <!-- gen:NAME -->  ...generated...  <!-- /gen:NAME -->
 * Reference case: example plan start Mon 21 Dec 2026, nothing logged, standard plan size ('core'), the 8 reference exam windows
 * (tests/fixtures.js) as the "with exam windows" case, no exam weeks as the "without" case.
 */
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const S = require(path.join(ROOT, 'app/js/schedule.js'));
const D = require(path.join(ROOT, 'app/js/data.js'));
const P = require(path.join(ROOT, 'app/js/pace.js'));
const PJ = require(path.join(ROOT, 'app/js/projects.js'));
const { EXAM_WINDOWS } = require(path.join(ROOT, 'tests/fixtures.js'));

const TODAY = D.docsExampleStart;           // 2026-12-21, the example start
const HOURS = [22, 26];
const WINDOWS = [['no exam weeks', []], ['reference exam windows', EXAM_WINDOWS]];
const SCOPES = ['all', 'core', 'essential'];
const SCOPE_NAME = { all: 'All tags', core: 'Essential + stretch (default)', essential: 'Essential only' };

function mk(hours, busy, target, scope) {
  return {
    settings: {
      planStart: TODAY, capacity: { college: hours, holiday: 35, exam: 3 }, busyPeriods: busy.map((w) => Object.assign({}, w)), examWeeks: [],
      rosenEdition: '8', scope: scope || 'core', gateTarget: target
    },
    progress: {}, logs: [], blocksDone: {}, ticks: {}, problems: [], metrics: [], deadlines: {}, projects: { done: {}, ticks: {}, ext: {}, logs: [] }
  };
}
const r1 = (x) => Math.round(x * 10) / 10;
const dayWord = (n) => (n >= 0 ? n + ' days of margin' : -n + ' days late').replace(/^1 days/, '1 day');
function md(head, rows) {
  return ['| ' + head.join(' | ') + ' |', '|' + head.map(() => '---').join('|') + '|'].concat(rows.map((r) => '| ' + r.join(' | ') + ' |')).join('\n');
}
function nice(iso) { const m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']; return +iso.slice(8) + ' ' + m[+iso.slice(5, 7) - 1] + ' ' + iso.slice(0, 4); }

// ---- sections ----

function laneTable(lane, target) {
  const st = mk(22, [], target), p = P.project(st, TODAY, {});
  const by = {}; p.blocks.forEach((b) => { by[b.id] = b; });
  const defs = D.blocksFor(target).filter((b) => b.lane === lane);
  const rows = [];
  const emit = (id, title, hours, start, end, nb, src, exit) => rows.push([id, title, hours, start, end, nb || '', src, exit]);
  defs.forEach((b) => {
    const r = by[b.id];
    emit(b.id, b.title, r1(r.hours), r.likely.start, r.likely.end, b.notBefore, b.sources, b.exitTest);
    if (by[lane + '-extra'] && defs.indexOf(b) < defs.length - 1 && defs[defs.indexOf(b) + 1].notBefore && !rows.some((x) => x[0] === lane + '-extra')) {
      const x = by[lane + '-extra'];
      emit(lane + '-extra', 'Items that sit in no block (essential first); they run before the next fixed block', r1(x.hours), x.likely.start, x.likely.end, '', 'Syllabus rows with no block', '');
    }
  });
  return md(['Id', 'Title', 'Hours', 'Start', 'End', 'Not before', 'Sources', 'Exit test'], rows);
}

// Dates of the blocks whose place changes between the two layouts.
function layoutDiff() {
  const ids = ['M16', 'M17', 'M21', 'P13', 'P15'];
  const get = (t) => { const p = P.project(mk(22, [], t), TODAY, {}); const by = {}; p.blocks.forEach((b) => { by[b.id] = b; }); return by; };
  const a = get(2030), b = get(2029);
  const cell = (x) => (x ? x.likely.start + ' to ' + x.likely.end : 'not a block');
  return md(['Block', 'GATE 2030 main attempt (default)', 'GATE 2029 main attempt'], ids.map((id) => [id, cell(a[id]), cell(b[id])]));
}

// Margin before each deadline, 22 h, with and without the reference windows.
function feeders() {
  const rows = [];
  const grab = (busy, target) => P.project(mk(22, busy, target), TODAY, {});
  const runs = WINDOWS.map(([, busy]) => ({ p30: grab(busy, 2030), p29: grab(busy, 2029), busy }));
  const m = (p, dl, ids) => {
    const g = p.deadlines.filter((d) => d.deadlineId === dl && (!ids || ids.includes(d.blockId)));
    return g.length ? Math.min.apply(null, g.map((d) => d.margin.likely)) : null;
  };
  const cell = (fn) => runs.map(fn).map((v) => (v === null ? '' : String(v))).join(' / ');
  [['QF27', 'M5', 'Probability questions'], ['ICPC27', 'P5', 'Graphs, DP'], ['PROS28', 'M9', 'Probability and expected value']].forEach(([dl, blk, why]) => {
    rows.push([dl + ', ' + D.deadlines.find((d) => d.id === dl).date, blk, cell((r) => m(r.p30, dl)), why]);
  });
  rows.push(['HFT28, ' + D.deadlines.find((d) => d.id === 'HFT28').date, 'Projects Stage 2 (project hours, docs/11)',
    runs.map((r) => PJ.hft(mk(22, r.busy, 2030), TODAY).marginDays).join(' / '), 'The quant dev signal; tracked in the Projects view, not in the study lanes']);
  const content = ['M10', 'M11', 'M13', 'M15', 'P6', 'P8', 'P9', 'P11', 'P12'], finals = ['M16', 'P13'];
  rows.push(['GATE30, ' + D.deadlines.find((d) => d.id === 'GATE30').date + ' (main attempt, default)', content.join(', ') + '; final: ' + finals.join(', '),
    cell((r) => m(r.p30, 'GATE30', content)) + ' (content); ' + cell((r) => m(r.p30, 'GATE30', finals)) + ' (final)', 'All GATE subjects, then the fixed final revision from 21 Dec 2029']);
  rows.push(['GATE29, ' + D.deadlines.find((d) => d.id === 'GATE29').date + ' (practice attempt; main if you choose 2029)', content.join(', ') + '; final: ' + finals.join(', '),
    cell((r) => m(r.p29, 'GATE29', content)) + ' (content); ' + cell((r) => m(r.p29, 'GATE29', finals)) + ' (final)', 'Same engine with the GATE 2029 layout (final revision fixed from 21 Dec 2028)']);
  return md(['Deadline (id in 04)', 'Blocks that feed it', 'Margin in days, no exam weeks / reference windows, 22 h', 'Reason'], rows);
}

// Hours scenarios: margin before GATE 2030 (main) and GATE 2029 (practice), and other deadlines that end late.
function slip() {
  const rows = [];
  [18, 20, 22, 26, 30].forEach((h) => {
    WINDOWS.forEach(([name, busy]) => {
      const g = P.gateMargins(mk(h, busy, 2030), TODAY, {});
      const p = P.project(mk(h, busy, 2030), TODAY, {});
      const other = p.deadlines.filter((d) => !/^GATE/.test(d.deadlineId) && d.margin.likely < 0).map((d) => d.deadlineId);
      rows.push([h + ' h', name, dayWord(g.main.likely), dayWord(g.practice.likely), other.length ? Array.from(new Set(other)).join(', ') : 'none']);
    });
  });
  return md(['Weekly hours (total)', 'Exam weeks', 'GATE 2030 (main), likely', 'GATE 2029 (practice), likely', 'Other deadlines late'], rows);
}

// docs/10: fit tables for both GATE years.
function fit() {
  const out = [];
  [2030, 2029].forEach((year) => {
    HOURS.forEach((h) => {
      const rows = [];
      WINDOWS.forEach(([name, busy]) => {
        const rep = P.fitReport(mk(h, busy, year), TODAY, { gateTarget: year });
        SCOPES.forEach((sc) => {
          const r = rep.find((x) => x.scope === sc);
          rows.push([name, SCOPE_NAME[sc], dayWord(r.marginDays), dayWord(r.optimistic) + ' / ' + dayWord(r.pessimistic)]);
        });
      });
      out.push('GATE ' + year + (year === 2030 ? ' (main attempt)' : ' (practice attempt; the main attempt if you choose 2029)') + ', ' + h + ' h a week:\n\n' +
        md(['Exam weeks', 'Scope', 'Margin before the exam (likely)', 'Best case / worst case'], rows));
    });
  });
  return out.join('\n\n');
}
function need() {
  const rows = [];
  [2030, 2029].forEach((year) => {
    WINDOWS.forEach(([name, busy]) => {
      const cells = SCOPES.map((sc) => {
        const n = P.hoursNeeded(mk(22, busy, year), TODAY, D.mainGate(year), { scope: sc, gateTarget: year });
        return n === null ? 'more than 80 h' : n + ' h';
      });
      rows.push(['GATE ' + year, name].concat(cells));
    });
  });
  return md(['Attempt', 'Exam weeks', SCOPE_NAME.all, SCOPE_NAME.core, SCOPE_NAME.essential], rows);
}

// Numbers measured on main 89f350c (before this change) with the same script (the old fixed-week engine no longer exists).
// margin in days before GATE 2029 at scope all / core / essential; need = weekly hours for a 0-day margin (essential / core / all).
const OLD = {
  'none@22': { all: -201, core: -22, essential: 17 }, 'none@26': { all: -52, core: 21, essential: 21 },
  'ref@22': { all: -337, core: -158, essential: -74 }, 'ref@26': { all: -188, core: -37, essential: 21 }
};
const OLD_NEED = { none: { essential: 20.5, core: 23, all: 28 }, ref: { essential: 25, core: 28, all: 33.5 } };

// docs/10: what moved because of the hours fix (drills and review inside the weekly hours) and what moved because of the 2030 target.
function changed() {
  const rows = [];
  [['none', 'No exam weeks', []], ['ref', 'Reference windows', EXAM_WINDOWS]].forEach(([key, name, busy]) => {
    HOURS.forEach((h) => {
      SCOPES.forEach((sc) => {
        const m29 = P.fitReport(mk(h, busy, 2029), TODAY, { gateTarget: 2029 }).find((x) => x.scope === sc).marginDays;
        const m30 = P.fitReport(mk(h, busy, 2030), TODAY, { gateTarget: 2030 }).find((x) => x.scope === sc).marginDays;
        rows.push([name + ', ' + h + ' h, ' + SCOPE_NAME[sc], 'GATE 2029: ' + dayWord(OLD[key + '@' + h][sc]), 'GATE 2029: ' + dayWord(m29), 'GATE 2030: ' + dayWord(m30)]);
      });
    });
  });
  const needOf = (busy, year, sc) => { const n = P.hoursNeeded(mk(22, busy, year), TODAY, D.mainGate(year), { scope: sc, gateTarget: year }); return n === null ? '>80 h' : n + ' h'; };
  [['none', 'No exam weeks', []], ['ref', 'Reference windows', EXAM_WINDOWS]].forEach(([key, name, busy]) => {
    SCOPES.forEach((sc) => rows.push([name + ', hours for a 0-day margin, ' + SCOPE_NAME[sc], 'GATE 2029: ' + OLD_NEED[key][sc] + ' h', 'GATE 2029: ' + needOf(busy, 2029, sc), 'GATE 2030: ' + needOf(busy, 2030, sc)]));
  });
  return md(['Case', 'Before (main 89f350c)', 'After the hours fix only (GATE 2029 as main)', 'Now (GATE 2030 as main, the default)'], rows);
}

// Stretch items the engine drops, latest first, until the main attempt fits at 22 h with no exam weeks (standard plan size).
function drop() {
  return [2030, 2029].map((year) => {
    const d = P.dropToFit(mk(22, [], year), TODAY, D.mainGate(year), { scope: 'core', hours: 22, gateTarget: year });
    return 'GATE ' + year + ', 22 h, no exam weeks: ' + (d.dropped.length ? 'drop ' + d.dropped.length + ' chapter row' + (d.dropped.length === 1 ? '' : 's') + ' (' + P.itemLabels(d.dropped, 8) + '), margin ' + dayWord(d.margin) + (d.fits ? '' : ', still not enough') : 'nothing to drop, margin: ' + dayWord(d.margin)) + '.';
  }).join('\n\n');
}

function checkpoints() {
  const p = P.project(mk(22, [], 2030), TODAY, {});
  const cps = P.checkpoints(mk(22, [], 2030), TODAY, { projection: p });
  return md(['Checkpoint (estimate)', 'Date', 'What to do', 'Margin of the GATE content (22 h, no exam weeks)'], cps.map((c) =>
    [c.title, nice(c.date), c.action, c.marginDays === null ? '' : dayWord(c.marginDays)]));
}

function split() {
  const rows = [10, 15, 18, 22, 26, 30].map((h) => {
    const s = P.hoursSplit(h);
    return [h + ' h', r1(s.content) + ' h', r1(s.content * P.LANE_SHARE.M) + ' h', r1(s.content * P.LANE_SHARE.P) + ' h', r1(s.drills) + ' h', r1(s.review) + ' h'];
  });
  return md(['Weekly hours (total)', 'For lanes', 'Lane M', 'Lane P', 'Drills (25 min a day)', 'Sunday review'], rows);
}

// Exam-weeks-free no-exam summary used by README and docs/00: the main-attempt line.
function headline() {
  const g = P.gateMargins(mk(22, [], 2030), TODAY, {});
  const g26 = P.gateMargins(mk(26, [], 2030), TODAY, {});
  return 'At 22 h a week with no exam weeks the plan ends ' + dayWord(g.main.likely).replace(' of margin', ' before').replace(' late', ' after') + ' GATE 2030' +
    ' (' + dayWord(g.practice.likely).replace(' of margin', ' before').replace(' late', ' after') + ' GATE 2029). At 26 h: ' +
    dayWord(g26.main.likely).replace(' of margin', ' before').replace(' late', ' after') + ' GATE 2030, ' + dayWord(g26.practice.likely).replace(' of margin', ' before').replace(' late', ' after') + ' GATE 2029.';
}

function build() {
  return {
    'lane-m': laneTable('M', 2030),
    'lane-p': laneTable('P', 2030),
    'layout-diff': layoutDiff(),
    feeders: feeders(),
    slip: slip(),
    fit: fit(),
    need: need(),
    changed: changed(),
    drop: drop(),
    checkpoints: checkpoints(),
    split: split(),
    headline: headline()
  };
}

// Doc files that hold marked blocks.
const FILES = ['docs/00-assessment-and-strategy.md', 'docs/01-roadmap-timeline.md', 'docs/06-milestones-reviews-decisions.md', 'docs/07-weekly-structure.md', 'docs/10-gate-fit.md', 'README.md'];
const BLOCK = /<!-- gen:([a-z0-9-]+) -->\n([\s\S]*?)\n<!-- \/gen:\1 -->/g;

// Returns [{file, name, have, want}] for every marked block.
function compare(sections) {
  const out = [];
  FILES.forEach((f) => {
    const text = fs.readFileSync(path.join(ROOT, f), 'utf8');
    let m; BLOCK.lastIndex = 0;
    while ((m = BLOCK.exec(text))) out.push({ file: f, name: m[1], have: m[2], want: sections[m[1]] });
  });
  return out;
}

if (require.main === module) {
  const sections = build(), arg = process.argv[2];
  if (arg === '--write') {
    FILES.forEach((f) => {
      const file = path.join(ROOT, f);
      const text = fs.readFileSync(file, 'utf8');
      const next = text.replace(BLOCK, (all, name) => {
        if (sections[name] === undefined) throw new Error('Unknown section ' + name + ' in ' + f);
        return '<!-- gen:' + name + ' -->\n' + sections[name] + '\n<!-- /gen:' + name + ' -->';
      });
      if (next !== text) { fs.writeFileSync(file, next); console.log('updated ' + f); }
    });
  } else if (arg === '--check') {
    const bad = compare(sections).filter((c) => c.have !== c.want);
    bad.forEach((c) => console.log('stale: ' + c.file + ' ' + c.name));
    process.exit(bad.length ? 1 : 0);
  } else {
    Object.keys(sections).forEach((k) => console.log('## ' + k + '\n\n' + sections[k] + '\n'));
  }
}
module.exports = { build, compare, FILES, mk, TODAY, WINDOWS, SCOPES, HOURS };
