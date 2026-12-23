'use strict';
// One model: the effort model (pace.project) is the only source of block dates, margins and conflicts.
// Weekly hours are the TOTAL study time; lanes get hours minus drills minus review; exam weeks are drills only.
// GATE 2030 is the default main attempt; GATE 2029 restores the earlier layout.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const S = require('../app/js/schedule.js');
const D = require('../app/js/data.js');
const P = require('../app/js/pace.js');
const { EXAM_WINDOWS } = require('./fixtures.js');

const TODAY = '2026-12-21';
const mk = (hours, over) => {
  const st = {
    settings: { planStart: '2026-12-21', capacity: { college: hours === undefined ? 22 : hours, holiday: 38, exam: 3 }, busyPeriods: [], examWeeks: [], rosenEdition: '8', scope: 'core', gateTarget: 2030 },
    progress: {}, logs: [], blocksDone: {}, ticks: {}, problems: [], metrics: [], deadlines: {}
  };
  return Object.assign(st, over || {});
};
const SCENARIOS = [
  ['22 h, no exam weeks', () => mk(22)],
  ['26 h, no exam weeks', () => mk(26)],
  ['18 h, no exam weeks', () => mk(18)],
  ['22 h, reference windows', () => { const s = mk(22); s.settings.busyPeriods = EXAM_WINDOWS.map((w) => Object.assign({}, w)); return s; }],
  ['22 h, entered exam weeks', () => { const s = mk(22); s.settings.examWeeks = P.addExamWeek(P.addExamWeek([], '2027-03-08'), '2027-05-10', { buffer: true }); return s; }],
  ['26 h, 2029 as main attempt', () => { const s = mk(26); s.settings.gateTarget = 2029; return s; }]
];

test('content hours: weekly hours minus drills minus review, split 55/45; exam weeks are drills only', () => {
  const sp = P.hoursSplit(22);
  assert.equal(Math.round(sp.drills * 100) / 100, 2.92);          // 25 min x 7 days
  assert.equal(sp.review, 1);                                      // Sunday review
  assert.ok(Math.abs(sp.content - (22 - 25 * 7 / 60 - 1)) < 1e-9);
  assert.ok(Math.abs(sp.content + sp.drills + sp.review - 22) < 1e-9);
  assert.equal(P.contentHours(26), P.hoursSplit(26).content);
  assert.ok(P.contentHours(26) - P.contentHours(22) === 4);
  // Small totals keep a floor so a tiny figure still moves the plan.
  assert.ok(P.contentHours(3) > 0 && P.contentHours(3) <= 3);
  assert.equal(P.contentHours(0), 0);
  // The lanes in the projection use the content hours: a 26 h week is the same pace as a 22 h week plus 4 h of lanes.
  const d = (st) => { const p = P.project(st, TODAY, {}); return S.diffDays(p.blocks.find((b) => b.id === 'M4').likely.end, p.blocks.find((b) => b.id === 'M4').likely.start); };
  const m4h = P.project(mk(22), TODAY, {}).blocks.find((b) => b.id === 'M4').hours;
  const lane22 = P.contentHours(22) * P.LANE_SHARE.M, lane26 = P.contentHours(26) * P.LANE_SHARE.M;
  assert.ok(Math.abs(d(mk(22)) / d(mk(26)) - lane26 / lane22) < 0.05, 'block length follows the lane hours');
  assert.ok(m4h > 0);
  // Not the full weekly hours: at 22 h a 55% lane share of 22 h would be 12.1 h, the lane gets 9.9 h.
  assert.ok(Math.abs(lane22 - 9.94) < 0.02);
  // Weekly targets: lane hours add up to the content hours, never the total; exam weeks have no target.
  const wt = P.weeklyTargets(mk(22), '2027-01-11', '2027-01-11');
  assert.ok(Math.abs(wt.laneHours.M + wt.laneHours.P - P.contentHours(22)) < 0.15);
  assert.ok(wt.split.drills > 2.9 && wt.split.review === 1);
  const ex = mk(22); ex.settings.examWeeks = P.addExamWeek([], '2027-01-11');
  const we = P.weeklyTargets(ex, '2027-01-11', '2027-01-11');
  assert.equal(we.exam, true);
  assert.equal(we.hours, 0);
  assert.deepEqual(we.laneHours, { M: 0, P: 0 });
  assert.deepEqual(we.targets, []);
});

test('exam weeks are drills only: no lane capacity, blocks move later by the busy days', () => {
  const none = P.project(mk(22), TODAY, {}), ex = mk(22);
  ex.settings.examWeeks = P.addExamWeek([], '2027-01-11');            // Mon-Sun inside block M1/M2
  const p = P.project(ex, TODAY, {});
  const shift = S.diffDays(p.blocks.find((b) => b.id === 'M2').likely.end, none.blocks.find((b) => b.id === 'M2').likely.end);
  assert.equal(shift, 7, 'one exam week moves the next block by exactly 7 days');
  assert.equal(P.weeklyTargets(ex, '2027-01-11', '2027-01-11').hours, 0);
});

test('one function: dashboard margin, Timeline conflicts, Risks margins and Syllabus months agree in every scenario', () => {
  for (const [name, make] of SCENARIOS) {
    const st = make(), p = P.project(st, TODAY, {});
    const ids = P.gateIds(st.settings);
    // Dashboard: the worst margin of the blocks feeding the main attempt (app.js gateMain reads p.deadlines; gateMargins is the same rows).
    const gm = P.gateMargins(st, TODAY, { projection: p });
    const rows = p.deadlines.filter((d) => d.deadlineId === ids.main);
    assert.equal(gm.main.likely, Math.min(...rows.map((d) => d.margin.likely)), name + ' dashboard margin');
    assert.equal(gm.main.deadlineId, ids.main, name);
    assert.equal(gm.main.year, ids.mainYear, name);
    // Timeline conflicts box: exactly the deadline rows with a negative margin, with the projected block end as the date.
    const conflicts = P.conflicts(st, TODAY, { projection: p });
    const late = p.deadlines.filter((d) => d.margin.likely < 0);
    assert.deepEqual(conflicts.map((c) => c.blockId + ':' + c.deadlineId + ':' + c.daysLate), late.map((d) => d.blockId + ':' + d.deadlineId + ':' + (-d.margin.likely)), name + ' conflicts');
    const blk = Object.fromEntries(p.blocks.map((b) => [b.id, b]));
    conflicts.forEach((c) => assert.equal(c.projectedEnd, blk[c.blockId].likely.end, name + ' ' + c.blockId));
    // The per-block table view shows the same dates.
    const sched = P.schedule(st, TODAY, { projection: p });
    sched.forEach((e) => { assert.equal(e.projectedStart, blk[e.id].likely.start, name); assert.equal(e.projectedEnd, blk[e.id].likely.end, name); });
    // Risks: every deadline risk carries the margin the projection has for that block and deadline.
    const risks = P.risks(st, TODAY).filter((r) => /^deadline-/.test(r.id) && r.blockId);
    risks.forEach((r) => {
      const d = p.deadlines.find((x) => x.deadlineId === r.deadlineId && x.blockId === r.blockId);
      assert.ok(d, name + ' ' + r.id);
      assert.equal(r.marginDays, d.margin.likely, name + ' ' + r.id);
    });
    // Every deadline that is late has a risk row, unless it is the practice attempt (a note, not a risk).
    late.forEach((d) => assert.ok(risks.some((r) => r.deadlineId === d.deadlineId && r.blockId === d.blockId), name + ' risk for ' + d.blockId));
    // Syllabus "scheduled by" month: the month of the item's end date in the same projection.
    const books = P.syllabusBooks(st, TODAY, { projection: p });
    const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const row = books.find((b) => b.id === 'rosen').rows.find((r) => r.id === 'rosen-2');
    const m4 = blk.M4.items.find((i) => i.id === 'rosen-2');
    assert.equal(row.whenISO, m4.end.likely, name);
    assert.ok(row.when.includes(MON[+m4.end.likely.slice(5, 7) - 1] + ' ' + m4.end.likely.slice(0, 4)), name + ' ' + row.when);
    // Planner: the block shown for a day is the projection's block for that day.
    const day = S.addDays(TODAY, 40);
    const e = S.entryForDay(sched, 'M', day, TODAY, st.blocksDone);
    if (e) assert.ok(e.projectedStart <= day && day <= e.projectedEnd, name + ' planner');
  }
});

test('the same state always gives the same projection (no second calculation, no hidden state)', () => {
  const a = JSON.stringify(P.project(mk(22), TODAY, {}).blocks), b = JSON.stringify(P.project(mk(22), TODAY, {}).blocks);
  assert.equal(a, b);
  assert.equal(S.computeSchedule, undefined, 'the fixed-week calendar is gone');
  // The app no longer reads the fixed-week model anywhere.
  for (const f of ['app.js', 'pace.js', 'projects.js']) {
    const src = fs.readFileSync(path.join(__dirname, '..', 'app', 'js', f), 'utf8');
    assert.ok(!/computeSchedule\(/.test(src), f + ' must not call computeSchedule');
  }
});

test('anchored blocks and fixed deadlines keep working: a late chain moves a fixed block only when the slack is used up', () => {
  const p = P.project(mk(22), TODAY, {}), by = Object.fromEntries(p.blocks.map((b) => [b.id, b]));
  assert.equal(by.M16.likely.start, '2029-12-21');
  assert.equal(by.P13.likely.start, '2029-12-21');
  assert.ok(by.M17.likely.start >= '2029-08-13');
  const slow = P.project(mk(6), TODAY, {}), s2 = Object.fromEntries(slow.blocks.map((b) => [b.id, b]));
  assert.ok(s2.M16.likely.start > '2029-12-21', 'too few hours pushes the anchored block');
  // Deadline dates never move with exam weeks.
  const ex = mk(22); ex.settings.busyPeriods = EXAM_WINDOWS.map((w) => Object.assign({}, w));
  const dates = (q) => q.deadlines.map((d) => d.deadlineId + d.date).join();
  assert.equal(dates(P.project(ex, TODAY, {})), dates(p));
});

test('GATE target: layouts, deadline feeders and block order for 2030 and 2029', () => {
  const b30 = D.blocksFor(2030), b29 = D.blocksFor(2029);
  assert.equal(D.settings.gateTarget, 2030);
  assert.equal(b29, D.blocks, 'the 2029 layout is the earlier block list unchanged');
  assert.ok(!b30.some((b) => b.id === 'M21'), 'M21 is folded into the final revision');
  assert.ok(b29.some((b) => b.id === 'M21' && b.conditional));
  const order = (blocks, lane) => blocks.filter((b) => b.lane === lane).map((b) => b.id).join(' ');
  assert.equal(order(b30, 'M').split(' ').slice(-3).join(' '), 'M15 M17 M16');
  assert.equal(order(b30, 'P').split(' ').slice(-3).join(' '), 'P12 P15 P13');
  const m16 = b30.find((b) => b.id === 'M16'), p13 = b30.find((b) => b.id === 'P13');
  assert.equal(m16.notBefore, '2029-12-21');
  assert.equal(p13.notBefore, '2029-12-21');
  assert.equal(b30.find((b) => b.id === 'M17').post, false);
  // Feeders: the GATE blocks feed GATE30 now, GATE29 with 2029 chosen; nothing else changes.
  const feed = (blocks, id) => blocks.filter((b) => b.dependsDeadline.includes(id)).map((b) => b.id).sort().join();
  assert.equal(feed(b30, 'GATE30'), feed(b29, 'GATE29'));
  assert.equal(feed(b30, 'GATE29'), '');
  ['QF27', 'ICPC27', 'PROS28'].forEach((id) => assert.equal(feed(b30, id), feed(b29, id)));
  // Fixed deadlines and registration dates.
  const dl = (id) => D.deadlines.find((d) => d.id === id);
  assert.equal(dl('GATE30').title, 'GATE 2030 exam (main attempt)');
  assert.equal(dl('GATE29').title, 'GATE 2029 exam (practice attempt)');
  assert.equal(dl('GATE30REG').date, '2029-09-01');
  assert.equal(dl('GATE29REG').date, '2028-09-01');
  assert.equal(D.deadlineTitle('GATE29', 2029, 'x'), 'GATE 2029 exam (main attempt)');
  // GATE 2027 registration facts from the official site are in the deadline notes, not "2 Sep-27 Sep".
  assert.match(dl('GATE29REG').note, /5 Oct/);
  assert.match(dl('GATE29REG').note, /12 Oct/);
  assert.match(dl('GATE29REG').note, /15-16 Oct/);
  assert.match(dl('GATE29').note, /4 Jan 2027/);
  assert.match(dl('GATE29').note, /6, 7, 13, 14, 20, 21 Feb 2027/);
  assert.ok(!/2-27 Sep/.test(JSON.stringify(D.deadlines)));
  [dl('GATE29REG'), dl('GATE30REG'), dl('GATE29'), dl('GATE30')].forEach((d) => { assert.equal(d.kind, 'expected'); assert.equal(d.verify, true); });
  // Mock and content checkpoints, estimated.
  assert.deepEqual(D.gateCheckpoints.map((c) => c.id), ['mock29', 'content30']);
  assert.ok(D.gateCheckpoints.every((c) => S.isISO(c.date)));
});

test('switching to GATE 2029 restores the earlier behaviour; both years are reported', () => {
  const s30 = mk(26), s29 = mk(26); s29.settings.gateTarget = 2029;
  const p30 = P.project(s30, TODAY, {}), p29 = P.project(s29, TODAY, {});
  assert.equal(p30.gateTarget, 2030);
  assert.equal(p29.gateTarget, 2029);
  const by = (p) => Object.fromEntries(p.blocks.map((b) => [b.id, b]));
  assert.ok(by(p29).M21, 'conditional block is back');
  assert.ok(!by(p30).M21);
  assert.ok(by(p29).M16.likely.start < '2029-12-21', 'M16 sits right after the content in the 2029 layout');
  assert.ok(p29.deadlines.every((d) => d.deadlineId !== 'GATE30') && p29.deadlines.some((d) => d.deadlineId === 'GATE29'));
  assert.ok(p30.deadlines.every((d) => d.deadlineId !== 'GATE29') && p30.deadlines.some((d) => d.deadlineId === 'GATE30'));
  // Margins for both years in both modes agree: the same engine run for the other year.
  const g30 = P.gateMargins(s30, TODAY, {}), g29 = P.gateMargins(s29, TODAY, {});
  assert.equal(g30.main.year, 2030);
  assert.equal(g30.practice.year, 2029);
  assert.equal(g29.main.year, 2029);
  assert.equal(g29.practice.year, 2030);
  assert.equal(g30.main.likely, g29.practice.likely);
  assert.equal(g30.practice.likely, g29.main.likely);
  assert.equal(typeof g30.main.optimistic, 'number');
  // With 2029 chosen the old sem 5 checkpoint rule is back; with 2030 it is two informational checkpoints.
  assert.equal(P.gate2030Checkpoint(s29, TODAY).applies, true);
  assert.equal(P.checkpoints(s29, TODAY).length, 0);
  const cps = P.checkpoints(s30, TODAY);
  assert.deepEqual(cps.map((c) => c.id), ['mock29', 'content30']);
  assert.ok(cps.every((c) => c.estimate === true && S.isISO(c.date)));
  assert.equal(typeof cps[1].marginDays, 'number');
  // Risks: with 2030 as the main attempt, GATE 2029 is an info note only.
  const r30 = P.risks(s30, TODAY);
  assert.ok(r30.every((r) => r.deadlineId !== 'GATE29'));
  const note = r30.find((r) => r.id === 'gate-practice');
  assert.ok(note && note.severity === 'info');
  assert.ok(!P.risks(s29, TODAY).some((r) => r.id === 'gate-practice'));
  // fitBoth: both years, same numbers as fitReport per year.
  const both = P.fitBoth(s30, TODAY);
  assert.equal(both.main[0].year, 2030);
  assert.equal(both.practice[0].year, 2029);
  assert.deepEqual(both.practice.map((r) => r.marginDays), P.fitReport(s30, TODAY, { gateTarget: 2029 }).map((r) => r.marginDays));
  // Hours needed for a 0-day margin, per year.
  const n30 = P.hoursNeeded(mk(22), TODAY, 'GATE30', { gateTarget: 2030 }), n29 = P.hoursNeeded(mk(22), TODAY, 'GATE29', { gateTarget: 2029 });
  assert.ok(n30 < n29, 'GATE 2029 needs more weekly hours than GATE 2030');
});

test('the app code splits weekly hours in Settings and offers the main GATE attempt', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'app', 'js', 'app.js'), 'utf8');
  assert.ok(app.includes("'Main GATE attempt'"));
  assert.ok(app.includes("' h for lanes + '") && app.includes("' h drills + '") && app.includes("' h review'"));
  assert.ok(app.includes('practiceLine'));
  const html = fs.readFileSync(path.join(__dirname, '..', 'app', 'index.html'), 'utf8');
  assert.ok(html.includes('id="recovery"'));
});

test('averageOf skips blanks: fatigue and sleep averages count only entries that have a value', () => {
  const logs = [{ fatigue: 4, sleep: 7 }, { fatigue: '', sleep: 6 }, { fatigue: undefined, sleep: null }, { fatigue: 2 }, {}];
  assert.equal(P.averageOf(logs, 'fatigue'), 3);          // (4 + 2) / 2, not 6 / 5
  assert.equal(P.averageOf(logs, 'sleep'), 6.5);
  assert.equal(P.averageOf([{ fatigue: '' }, {}], 'fatigue'), null);   // blank when none
  assert.equal(P.averageOf([], 'fatigue'), null);
  assert.equal(P.averageOf(null, 'fatigue'), null);
  assert.equal(P.averageOf([{ fatigue: 0 }, { fatigue: 4 }], 'fatigue'), 2, 'a real 0 still counts');
  assert.equal(P.averageOf([{ fatigue: '3' }, { fatigue: 'x' }, { fatigue: true }], 'fatigue'), 3);
  // A skipped fatigue in the session form stays blank and no longer drags the average.
  const st = mk(22);
  const r = P.logSession(st, { date: '2027-01-05', itemId: 'rosen-1', pages: 5, hours: 2, sleep: 7 }, '2027-01-05');
  assert.equal(r.entry.fatigue, '');
  const r2 = P.logSession(r.state, { date: '2027-01-06', itemId: 'rosen-1', pages: 5, hours: 2, fatigue: 4 }, '2027-01-06');
  assert.equal(P.averageOf(r2.state.logs, 'fatigue'), 4);
  assert.equal(P.averageOf(r2.state.logs, 'sleep'), 7);
  // H-hours: the weekly figures sum entries (a blank counts as 0 hours, which is right for a total) and are never averaged over logs.
  assert.equal(P.weeklyReport(r2.state, '2027-01-04', '2027-01-10').fatigue, 4);
});
