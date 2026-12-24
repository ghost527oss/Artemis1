'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const S = require('../app/js/schedule.js');
const data = require('../app/js/data.js');
const P = require('../app/js/pace.js');
const G = require('../scripts/gen-doc-tables.js');

const doc = (f) => fs.readFileSync(path.join(__dirname, '..', 'docs', f), 'utf8');
// Rows of Markdown tables whose first cell matches re.
const rows = (text, re) => text.split('\n')
  .filter((l) => l.startsWith('|'))
  .map((l) => l.split('|').slice(1, -1).map((c) => c.trim()))
  .filter((c) => re.test(c[0]));

const isoFields = (obj, out) => {
  for (const [k, v] of Object.entries(obj)) {
    if (v && typeof v === 'object') isoFields(v, out);
    else if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) out.push([k, v]);
  }
  return out;
};

test('block ids unique, lanes valid, weeks positive', () => {
  const ids = data.blocks.map((b) => b.id);
  assert.equal(new Set(ids).size, ids.length);
  const lanes = new Set(data.lanes.map((l) => l.id));
  for (const b of data.blocks) {
    assert.ok(lanes.has(b.lane), b.id);
    assert.ok(Number.isInteger(b.weeks) && b.weeks > 0, b.id);
    assert.ok(b.title && b.sources && b.exitTest, b.id);
  }
});

test('every syllabus item references an existing block; every block has syllabus', () => {
  const ids = new Set(data.blocks.map((b) => b.id));
  const sIds = data.syllabus.map((s) => s.id);
  assert.equal(new Set(sIds).size, sIds.length);
  for (const s of data.syllabus) assert.ok(ids.has(s.blockId), s.id);
  for (const id of ids) assert.ok(data.syllabus.some((s) => s.blockId === id), id + ' has syllabus');
});

test('every dependsDeadline references an existing deadline id', () => {
  const ids = new Set(data.deadlines.map((d) => d.id));
  for (const b of data.blocks) for (const d of b.dependsDeadline) assert.ok(ids.has(d), b.id + ' -> ' + d);
});

test('all date strings are valid ISO dates', () => {
  const found = isoFields(data, []);
  assert.ok(found.length > 20);
  for (const [k, v] of found) assert.ok(S.isISO(v), k + '=' + v);
});

test('deadlines match docs/04 ids and expected ISO dates', () => {
  const docRows = rows(doc('04-competitions-deadlines.md'), /^[A-Z0-9]+$/);
  const expected = Object.fromEntries(docRows.map((c) => [c[0], c[4] || null]));
  const actual = Object.fromEntries(data.deadlines.map((d) => [d.id, d.date]));
  assert.deepEqual(actual, expected);
  assert.equal(Object.keys(actual).length, 21);
  for (const d of data.deadlines) {
    assert.ok(['hard', 'expected', 'recurring'].includes(d.kind), d.id);
    assert.equal(d.verify, true);
  }
});

test('no default exam windows, and docs/01 lists none', () => {
  assert.deepEqual(data.settings.busyPeriods, []);
  assert.equal(rows(doc('01-roadmap-timeline.md'), /^X\d+$/).length, 0);
});

test('default projected schedule (no exam weeks) matches every block row in docs/01, from the effort model', () => {
  const text = doc('01-roadmap-timeline.md');
  const lane = (n) => text.slice(text.indexOf('<!-- gen:' + n + ' -->'), text.indexOf('<!-- /gen:' + n + ' -->'));
  const docRows = rows(lane('lane-m') + lane('lane-p'), /^[MP]\d+$/);
  const layout = data.blocksFor(2030);   // docs/01 shows the default layout: GATE 2030 as the main attempt
  assert.equal(docRows.length, layout.length);
  const p = P.project(G.mk(22, [], 2030), G.TODAY, {});
  const by = Object.fromEntries(p.blocks.map((b) => [b.id, b]));
  const blocks = Object.fromEntries(layout.map((b) => [b.id, b]));
  for (const [id, title, hours, start, end, notBefore, sources, exitTest] of docRows) {
    assert.ok(by[id] && blocks[id], id);
    assert.equal(blocks[id].title, title, id + ' title');
    assert.equal(blocks[id].notBefore, notBefore || null, id + ' notBefore');
    assert.equal(blocks[id].sources, sources, id + ' sources');
    assert.equal(blocks[id].exitTest, exitTest, id + ' exit test');
    assert.equal(Number(hours), Math.round(by[id].hours * 10) / 10, id + ' hours');
    assert.equal(by[id].likely.start, start, id + ' start');
    assert.equal(by[id].likely.end, end, id + ' end');
  }
});

test('every generated table in the docs equals the engine output (scripts/gen-doc-tables.js)', () => {
  const stale = G.compare(G.build()).filter((c) => c.have !== c.want).map((c) => c.file + ' ' + c.name);
  assert.deepEqual(stale, [], 'run: node scripts/gen-doc-tables.js --write');
  const names = new Set(G.compare(G.build()).map((c) => c.name));
  for (const n of ['lane-m', 'lane-p', 'feeders', 'slip', 'fit', 'need', 'changed', 'checkpoints', 'split', 'layout-diff']) assert.ok(names.has(n), n + ' is in a doc');
  // docs/01 says the effort model is the single authority.
  assert.match(doc('01-roadmap-timeline.md'), /effort model is the single authority/);
});

test('block -> deadline links match docs/01 feeder table', () => {
  const want = {};
  for (const [cell, before] of rows(doc('01-roadmap-timeline.md'), /^[A-Z0-9]+, /)) {
    const ids = before.match(/[MP]\d+/g);
    if (ids) want[cell.split(',')[0]] = ids.slice().sort();
  }
  const gotOf = (blocks) => {
    const got = {};
    for (const b of blocks) for (const d of b.dependsDeadline) (got[d] = got[d] || []).push(b.id);
    Object.keys(got).forEach((k) => got[k].sort());
    return got;
  };
  // The 2029 layout feeds GATE29; the default 2030 layout feeds the same blocks to GATE30. HFT28 is fed by Projects Stage 2 (docs/11).
  const g29 = gotOf(data.blocksFor(2029)), g30 = gotOf(data.blocksFor(2030));
  assert.deepEqual(g30.GATE30, want.GATE30);
  assert.deepEqual(g29.GATE29, want.GATE29);
  assert.deepEqual(g30.GATE30, g29.GATE29);
  for (const id of ['QF27', 'ICPC27', 'PROS28']) assert.deepEqual(g30[id], want[id]);
  assert.deepEqual(Object.keys(want).sort(), ['GATE29', 'GATE30', 'ICPC27', 'PROS28', 'QF27']);
  assert.equal(g30.GATE29, undefined);
});

test('planner day pattern matches the docs/07 college-week example', () => {
  const docRows = rows(doc('07-weekly-structure.md'), /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)$/);
  assert.equal(docRows.length, 7);
  assert.deepEqual(data.collegeDays, docRows.map(([day, M, P]) => ({ day, M, P })));
});

test('GA practice starts on a Sunday before the main GATE attempt; planHoursPerWeek matches capacity', () => {
  for (const [t, id] of [[2029, 'GATE29'], [2030, 'GATE30']]) {
    assert.equal(new Date(data.gaFromFor(t) + 'T00:00:00Z').getUTCDay(), 0);
    assert.ok(data.gaFromFor(t) < data.deadlines.find((d) => d.id === id).date);
  }
  assert.equal(data.gaFrom, data.gaFromFor(2029));
  assert.equal(data.planHoursPerWeek, 22);
  assert.ok(data.syllabus.some((s) => /General Aptitude/.test(s.title)), 'GA in the syllabus');
});

test('exactly 12 mistake tags matching docs/05', () => {
  const line = doc('05-study-method.md').split('\n').find((l) => l.startsWith('`misread`'));
  const tags = line.match(/`([^`]+)`/g).map((t) => t.slice(1, -1));
  assert.equal(data.mistakeTags.length, 12);
  assert.deepEqual(data.mistakeTags, tags);
});

test('milestones match docs/06 row count; classifications S, S*, M, T', () => {
  const docRows = rows(doc('06-milestones-reviews-decisions.md'), /^(End Y\d|Y4)/);
  assert.equal(data.milestones.length, docRows.length);
  for (let i = 0; i < docRows.length; i++) {
    assert.equal(data.milestones[i].metric, docRows[i][1]);
    assert.equal(data.milestones[i].min, docRows[i][2]);
  }
  assert.deepEqual(data.classifications.map((c) => c.code), ['S', 'S*', 'M', 'T']);
  assert.equal(data.rubric.length, 6);
});

test('default settings', () => {
  assert.equal(data.docsExampleStart, '2026-12-21'); // docs tables only, never the effective start
  assert.equal(data.settings.planStart, '');          // automatic
  assert.deepEqual(data.settings.busyPeriods, []);
  assert.deepEqual(data.settings.capacity, { college: '', holiday: 35, exam: 3 }); // hours/week not set until the user enters them
  assert.equal(data.settings.gateTarget, 2030);          // GATE 2030 is the default main attempt
});

test('browser globals: both scripts attach to A1', () => {
  assert.equal(globalThis.A1.schedule, S);
  assert.equal(globalThis.A1.data, data);
});
