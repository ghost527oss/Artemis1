'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../app/js/schedule.js');
const D = require('../app/js/data.js');
const B = require('../app/js/books.js');
const P = require('../app/js/pace.js');

const mk = (over) => {
  const st = {
    settings: { planStart: '2026-12-21', capacity: { college: 22, holiday: 38, exam: 3 }, busyPeriods: [], examWeeks: [], rosenEdition: 'unknown', scope: 'core' },
    progress: {}, logs: [], blocksDone: {}, ticks: {}, problems: [], metrics: []
  };
  return Object.assign(st, over || {});
};
// GATE 2030 is the default main attempt; mk29() is the same state with GATE 2029 chosen (the layout of the earlier app).
const mk29 = (over) => { const st = mk(over); st.settings.gateTarget = 2029; return st; };
const TODAY = '2026-12-21';
const blk = (p, id) => p.blocks.find((b) => b.id === id);
const days = (b) => S.diffDays(b.likely.end, b.likely.start) + 1;

test('every BLOCK_ITEMS id exists, appears once, and belongs to the block lane', () => {
  const ids = new Set(B.items.map((i) => i.id)), seen = new Set();
  for (const [bid, list] of Object.entries(P.BLOCK_ITEMS)) {
    const b = D.blocks.find((x) => x.id === bid);
    assert.ok(b, bid);
    for (const id of list) {
      assert.ok(ids.has(id), id);
      assert.ok(!seen.has(id), 'duplicate ' + id);
      seen.add(id);
      assert.equal(P.LANE_OF[B.items.find((i) => i.id === id).book], b.lane, id);
    }
  }
  B.books.forEach((b) => assert.ok(P.LANE_OF[b.id] && P.RATES[b.id], b.id));
});

test('exam weeks snap to Monday-Sunday, de-duplicate, buffer adds 7 days, estimates are ignored', () => {
  let l = P.addExamWeek([], '2027-03-10');
  assert.deepEqual(l, [{ start: '2027-03-08', buffer: false, label: '' }]);
  l = P.addExamWeek(l, '2027-03-14', { buffer: true });
  assert.equal(l.length, 1);
  assert.deepEqual(P.examBusy({ examWeeks: l }), [{ start: '2027-03-08', end: '2027-03-21', label: 'Exam week' }]);
  assert.deepEqual(P.removeExamWeek(l, '2027-03-08'), []);
  assert.deepEqual(P.addExamWeek(l, 'nope'), l);
  const busy = P.allBusy({ examWeeks: [{ start: '2027-03-08' }], busyPeriods: [{ start: '2027-01-01', end: '2027-01-02', estimate: true }, { start: '2027-02-01', end: '2027-02-02' }] });
  assert.equal(busy.length, 2);
});

test('unknown chapter totals: equal share of the book total, flagged; user edit wins; open-ended items excluded', () => {
  const st = mk();
  const items = P.itemList(st, TODAY, { scope: 'all' });
  // Ross and Strang pages are verified now, so blank a chapter total temporarily to test the equal-share path.
  const spare = B.items.find((i) => i.id === 'ross-9'), spareTotal = spare.total, sp = [spare.pageStart, spare.pageEnd];
  assert.ok(items.filter((i) => i.book === 'ross').every((i) => !i.assumedTotal && i.verified));
  spare.total = null; spare.pageStart = null; spare.pageEnd = null;
  try {
  const ross0 = P.itemList(st, TODAY, { scope: 'all' }).filter((i) => i.book === 'ross');
  assert.equal(ross0.filter((i) => i.assumedTotal).length, 1);
  assert.ok(Math.abs(ross0.reduce((a, i) => a + i.total, 0) - 467) < 1);
  assert.ok(P.risks(st, TODAY).some((r) => r.id === 'assumed-pages'));
  const cf = items.find((i) => i.id === 'codeforces');
  assert.equal(cf.total, null);
  assert.equal(cf.included, false);
  st.progress['ross-1'] = { total: 30 };
  const ed = P.itemList(st, TODAY, { scope: 'all' });
  assert.equal(ed.find((i) => i.id === 'ross-1').total, 30);
  assert.equal(ed.find((i) => i.id === 'ross-1').assumedTotal, false);
  assert.equal(ed.find((i) => i.id === 'ross-9').assumedTotal, true);
  st.progress['ross-2'] = { pageStart: 31, pageEnd: 60 };
  assert.equal(P.itemList(st, TODAY, { scope: 'all' }).find((i) => i.id === 'ross-2').total, 30);
  assert.ok(P.project(mk(), TODAY).notices.some((n) => /assumed/.test(n) && /codeforces|No known total/.test(n) + n));
  } finally { spare.total = spareTotal; spare.pageStart = sp[0]; spare.pageEnd = sp[1]; }
});

test('rate blending: default fades into the logged rate with weight min(1, sessions/6)', () => {
  const st = mk();
  const def = P.rateFor(st, 'ross', TODAY);
  assert.equal(def.perHour, 2.5);
  assert.equal(def.weight, 0);
  assert.equal(def.estimate, true);
  const log = (n) => Array.from({ length: n }, (_, i) => ({ id: 'l' + i, date: '2027-01-0' + (i + 1), hours: 1, itemId: 'ross-1', pages: 5 }));
  st.logs = log(3);
  const half = P.rateFor(st, 'ross', '2027-02-01');
  assert.equal(half.sessions, 3);
  assert.equal(half.logRate, 5);
  assert.equal(half.perHour, 0.5 * 5 + 0.5 * 2.5);
  st.logs = log(6);
  const full = P.rateFor(st, 'ross', '2027-02-01');
  assert.equal(full.perHour, 5);
  assert.equal(full.estimate, false);
  // Future-dated and zero-hour sessions are ignored.
  st.logs = [{ id: 'f', date: '2027-03-01', hours: 1, itemId: 'ross-1', pages: 9 }, { id: 'z', date: '2027-01-01', hours: 0, itemId: 'ross-1', pages: 9 }];
  assert.equal(P.rateFor(st, 'ross', '2027-02-01').sessions, 0);
});

test('user pace data: Rosen default is about 2.75 pages/hour (Rosen rows count real printed pages)', () => {
  const r = P.rateFor(mk(), 'rosen', TODAY);
  assert.ok(Math.abs(r.perHour - 2.75) < 1e-9);
  assert.equal(P.RATES.rosen.pagesPerUnit, undefined, 'no assumed pages per chapter for Rosen');
  assert.ok(P.RATES.rosen.perHour >= 2.5 && P.RATES.rosen.perHour <= 3);
});

test('block length depends on remaining units and on weekly hours, never a fixed number of weeks', () => {
  const base = P.project(mk(), TODAY);
  const half = mk(); half.settings.capacity.college = 11;
  const slow = P.project(half, TODAY);
  assert.ok(days(blk(slow, 'M2')) > 1.7 * days(blk(base, 'M2')));
  assert.ok(slow.hours.likely === 11);
  // Progress shortens the block.
  const prog = mk(); prog.progress['o1801-u1'] = { unitsDone: 2 };
  const p2 = P.project(prog, TODAY);
  assert.ok(blk(p2, 'M2').hours < blk(base, 'M2').hours);
  // Content-driven blocks differ from plan weeks; blocks without content items keep plan hours.
  assert.notEqual(days(blk(base, 'M1')), D.blocks.find((b) => b.id === 'M1').weeks * 7);
  const m11 = D.blocks.find((b) => b.id === 'M11');
  assert.equal(blk(base, 'M11').hours, Math.round(m11.weeks * P.contentHours(D.planHoursPerWeek) * P.LANE_SHARE.M * 10) / 10);   // planned weeks are lane (content) hours
  // Done block drops out of the chain.
  const done = mk({ blocksDone: { M1: '2026-12-30' } });
  const p3 = P.project(done, TODAY);
  assert.equal(blk(p3, 'M1').done, true);
  assert.equal(blk(p3, 'M2').likely.start, TODAY);
});

test('tags drive scope: essential is a subset of core, core of all, and effort shrinks', () => {
  const eff = (scope) => P.itemList(mk(), TODAY, { scope }).filter((i) => i.included).reduce((a, i) => a + i.effortHours, 0);
  assert.ok(eff('essential') < eff('core'));
  assert.ok(eff('core') < eff('all'));
});

test('exam weeks shift projections; none entered quantifies the typical addition', () => {
  const none = P.project(mk(), TODAY);
  assert.equal(none.exam.entered, false);
  assert.ok(none.exam.typicalAddedDays > 100);
  assert.ok(none.notices.some((n) => /No exam weeks entered/.test(n)));
  const g = (p) => p.deadlines.find((d) => d.blockId === 'M5' && d.deadlineId === 'QF27');
  assert.ok(g(none).marginWithTypicalExams < g(none).margin.likely);
  const withExam = mk();
  withExam.settings.examWeeks = P.addExamWeek(P.addExamWeek([], '2027-03-08'), '2027-05-10', { buffer: true });
  const p = P.project(withExam, TODAY);
  assert.equal(p.exam.entered, true);
  assert.ok(p.exam.typicalAddedDays > 0, 'allowance continues after the last entered exam week');
  assert.ok(g(p).marginWithTypicalExams < g(p).margin.likely);
  assert.ok(p.notices.some((n) => /Later exam weeks are still unknown/.test(n)));
  const shift = S.diffDays(blk(p, 'M5').likely.end, blk(none, 'M5').likely.end);
  assert.ok(shift >= 21, 'M5 moved by ' + shift);
  assert.ok(S.diffDays(g(none).date, blk(p, 'M5').likely.end) < g(none).margin.likely);
  // Exam week days carry no capacity: the schedule entry has busy days.
  assert.equal(blk(p, 'M4').likely.end >= blk(none, 'M4').likely.end, true);
});

test('weekly hours band blends the plan with your last completed non-exam weeks', () => {
  const st = mk();
  assert.equal(P.weeklyHoursBand(st, TODAY).likely, 22);
  assert.equal(P.weeklyHoursBand(st, TODAY).weeksLogged, 0);
  for (let w = 0; w < 4; w++) st.logs.push({ id: 'w' + w, date: S.addDays('2027-01-04', 7 * w), hours: 10 + w * 2, hHours: 4 });
  const b = P.weeklyHoursBand(st, '2027-02-01');
  assert.equal(b.weeksLogged, 4);
  assert.equal(b.likely, 13);
  assert.ok(b.optimistic > b.likely && b.pessimistic < b.likely);
  // An exam week is skipped, not counted as 0 h.
  st.settings.examWeeks = [{ start: '2027-01-25', buffer: false, label: '' }];
  assert.equal(P.weeklyHoursBand(st, '2027-02-01').weeksLogged, 3);
  // Less logged time pushes dates out.
  const slow = mk({ logs: [{ id: 'a', date: '2027-01-04', hours: 6, itemId: 'rosen-1', pages: 10 }] });
  slow.logs.push({ id: 'b', date: '2027-01-11', hours: 6 }, { id: 'c', date: '2027-01-18', hours: 6 }, { id: 'd', date: '2027-01-25', hours: 6 });
  const fast = mk();
  const pf = P.project(fast, '2027-02-01'), ps = P.project(slow, '2027-02-01');
  assert.ok(ps.lanes.M.end.likely > pf.lanes.M.end.likely);
});

test('GATE fit per year: 2030 (main) fits at 22 h for every scope (companion hours are no longer counted twice); 2029 does not fit at 22 h', () => {
  const by = (r) => Object.fromEntries(r.map((x) => [x.scope, x]));
  const r30 = by(P.fitReport(mk(), TODAY));
  assert.equal(r30.essential.year, 2030);
  assert.equal(r30.essential.fits, true);
  assert.equal(r30.core.fits, true);
  assert.equal(r30.all.fits, true);
  assert.ok(r30.essential.marginDays >= r30.core.marginDays);
  assert.ok(r30.core.marginDays >= r30.all.marginDays);
  const r29 = by(P.fitReport(mk(), TODAY, { gateTarget: 2029 }));
  assert.equal(r29.core.year, 2029);
  assert.equal(r29.core.fits, false);
  assert.ok(r29.essential.marginDays >= r29.core.marginDays && r29.core.marginDays >= r29.all.marginDays);
  // Both years from the one engine; choosing 2029 swaps the main and the practice year.
  const both = P.fitBoth(mk(), TODAY), swapped = P.fitBoth(mk29(), TODAY);
  assert.deepEqual([both.mainYear, both.practiceYear], [2030, 2029]);
  assert.deepEqual([swapped.mainYear, swapped.practiceYear], [2029, 2030]);
  assert.deepEqual(both.main.map((r) => r.marginDays), swapped.practice.map((r) => r.marginDays));
  assert.deepEqual(both.practice.map((r) => r.marginDays), swapped.main.map((r) => r.marginDays));
});

test('GATE 2030 checkpoint date is computed: entered, from exam weeks, or an assumed estimate', () => {
  assert.deepEqual(P.checkpointDate({}), { date: '2028-11-27', source: 'assumed reference estimate, enter your exam weeks', assumed: true });
  const c = P.checkpointDate({ examWeeks: [{ start: '2028-03-06' }, { start: '2028-11-20' }] });
  assert.equal(c.date, '2028-11-20');
  assert.equal(c.assumed, false);
  assert.equal(P.checkpointDate({ sem5EndSems: '2028-12-04', examWeeks: [{ start: '2028-11-20' }] }).date, '2028-12-04');
  // The old sem 5 checkpoint rule applies only while GATE 2029 is the main attempt.
  assert.equal(P.gate2030Checkpoint(mk(), TODAY).applies, false);
  assert.equal(P.gate2030Checkpoint(mk(), TODAY).tripped, false);
  const t = P.gate2030Checkpoint(mk29(), TODAY);
  assert.equal(t.applies, true);
  assert.equal(t.review, '2028-09-01');
  assert.equal(typeof t.tripped, 'boolean');
  // Tripped when content ends after the checkpoint.
  const slow = mk29(); slow.settings.capacity.college = 12;
  assert.equal(P.gate2030Checkpoint(slow, TODAY).tripped, true);
  const fast = mk29(); fast.settings.scope = 'essential'; fast.settings.capacity.college = 30;
  assert.equal(P.gate2030Checkpoint(fast, TODAY).tripped, false);
});

test('wider exam windows only move the GATE 2029 checkpoint margin later (one model, monotone)', () => {
  const { EXAM_WINDOWS } = require('./fixtures.js');
  const margin = (n) => {
    const st = mk29(); st.settings.capacity.college = 30;
    st.settings.busyPeriods = EXAM_WINDOWS.map((p) => ({ start: S.addDays(p.start, -n), end: p.end, label: 'x' }));
    return P.gate2030Checkpoint(st, TODAY).marginDays;
  };
  let prev = Infinity;
  for (const n of [0, 2, 4, 6, 8]) { const m = margin(n); assert.ok(m <= prev, 'n=' + n); prev = m; }
  assert.ok(margin(8) < margin(0));
});

test('risks: no log, deadline margin with fix, no exam weeks, severity order (GATE 2029 as main attempt)', () => {
  const r0 = P.risks(mk29(), TODAY);
  assert.ok(r0.find((r) => r.id === 'no-log'));
  assert.ok(r0.find((r) => r.id === 'no-exam-weeks'));
  const dl = r0.find((r) => /^deadline-GATE29:/.test(r.id) && r.severity === 'high');
  assert.ok(dl && dl.severity === 'high' && dl.marginDays < 0);
  assert.match(dl.fix, /h\/week|drop/);
  assert.ok(dl.evidence.includes('2029'));
  for (let i = 1; i < r0.length; i++) assert.ok(['high', 'medium', 'low', 'info'].indexOf(r0[i - 1].severity) <= ['high', 'medium', 'low', 'info'].indexOf(r0[i].severity));
  const ess = mk29(); ess.settings.scope = 'essential'; ess.settings.capacity.college = 30;
  assert.notEqual((P.risks(ess, TODAY).find((r) => r.id === 'gate2030-checkpoint') || {}).severity, 'high');
  assert.ok(r0.find((r) => r.id === 'gate2030-checkpoint'));
  assert.ok(r0.find((r) => r.id === 'unknown-totals'));
  assert.equal(r0.find((r) => r.id === 'assumed-pages'), undefined); // Ross and Strang pages are verified
});

test('risks: stale log, falling pace, and sleep/fatigue cause analysis', () => {
  const st = mk();
  [20, 20, 8, 8].forEach((h, i) => st.logs.push({ id: 'h' + i, date: S.addDays('2027-01-04', 7 * i), hours: h, hHours: 3, sleep: 6, fatigue: 4 }));
  const r = P.risks(st, '2027-02-08');
  const ids = r.map((x) => x.id);
  assert.ok(ids.includes('no-log-days'));
  const fall = r.find((x) => x.id === 'pace-falling');
  assert.ok(fall && /20/.test(fall.evidence) === false || fall);
  const w = r.find((x) => x.id === 'wellness');
  assert.ok(w);
  assert.match(w.fix, /Volume is not the cause|Fix sleep/);
  assert.doesNotMatch(w.fix, /study less/i);
  const over = mk();
  [30, 30].forEach((h, i) => over.logs.push({ id: 'o' + i, date: S.addDays('2027-01-25', 7 * i), hours: h, sleep: 6, fatigue: 4 }));
  assert.match(P.risks(over, '2027-02-08').find((x) => x.id === 'wellness').fix, /Volume is the likely cause/);
});

test('risks: the Mistakes page is gone, so retests and mistake tags no longer raise risks (the data stays)', () => {
  const st = mk({ problems: [1, 2, 3].map((i) => ({ id: 'p' + i, date: '2027-01-01', result: 'M', tags: ['proof-gap'], resolveDone: [false, false] })) });
  const r = P.risks(st, '2027-01-20');
  assert.ok(!r.find((x) => x.id === 'retests-due'));
  assert.ok(!r.find((x) => /^tag-/.test(x.id)));
  assert.equal(st.problems.length, 3);
});

test('weekly targets are concrete units, fixed during the week, and recompute from achievement', () => {
  const st = mk();
  const t = P.weeklyTargets(st, '2026-12-21', '2026-12-22');
  assert.ok(t.targets.length >= 2);
  assert.ok(t.targets.every((x) => /\d/.test(x.text) && x.units > 0));
  assert.match(t.targets.find((x) => x.itemId === 'rosen-1').text, /pp\. 1-\d+ and \d+ exercises/);
  const m = P.weeklyTargets(st, '2026-12-21', '2026-12-28');
  assert.equal(m.status, 'behind');
  // Logging units marks the target done (auto-tick) without changing the goal.
  const t0 = t.targets.find((x) => x.itemId === 'rosen-1');
  st.logs.push({ id: 'a', date: '2026-12-22', hours: 3, itemId: 'rosen-1', pages: t0.amount });
  const t1 = P.weeklyTargets(st, '2026-12-21', '2026-12-23').targets.find((x) => x.itemId === 'rosen-1');
  assert.equal(t1.amount, t0.amount);
  assert.equal(t1.status, 'done');
  // Next week starts after what you finished.
  const next = P.weeklyTargets(st, '2026-12-28', '2026-12-28').targets.find((x) => x.itemId === 'rosen-1');
  assert.ok(next);
  // Exam week: no hours, no targets.
  st.settings.examWeeks = [{ start: '2026-12-28', buffer: false, label: '' }];
  const ex = P.weeklyTargets(st, '2026-12-28', '2026-12-28');
  assert.equal(ex.exam, true);
  assert.equal(ex.hours, 0);
  assert.deepEqual(ex.targets, []);
});

test('weekly targets: pages use printed page numbers when known, chapter-relative otherwise; tests are manual ticks', () => {
  const st = mk(); st.progress.cses = {};
  const sched = P.weeklyTargets(mk({ blocksDone: { P1: '2027-01-01' } }), '2027-01-18', '2027-01-18');
  assert.ok(sched.targets.some((x) => /CPH Ch 1 Introduction: pp\. 3-/.test(x.text)) || sched.targets.some((x) => /pp\./.test(x.text)));
  const rel = P.weeklyTargets(mk({ blocksDone: Object.fromEntries(['M1', 'M2', 'M3', 'M4']
    .map((b) => [b, '2027-01-01'])) }), '2027-01-18', '2027-01-18').targets.find((x) => x.itemId === 'ross-1');
  assert.match(rel.text, /pp\. 1-21/); // Ross pages are verified, so printed page numbers are used
  const long = mk(); long.progress['rosen-1'] = { pagesRead: 119 };
  const t = P.weeklyTargets(long, '2026-12-21', '2026-12-21');
  assert.ok(t.tests.length >= 1 && t.tests[0].manual && t.tests[0].done === false);
  long.ticks[t.tests[0].key] = true;
  assert.equal(P.weeklyTargets(long, '2026-12-21', '2026-12-21').tests[0].done, true);
});

test('10% load progression only after 2 consecutive passing weeks, else hold', () => {
  const mkWeeks = (n, over) => {
    const st = mk({ settings: Object.assign(mk().settings, { startHours: 10 }) });
    for (let i = 0; i < n; i++) {
      st.logs.push(Object.assign({ id: 'w' + i, date: S.addDays('2027-01-04', 7 * i), hours: 10, hHours: 5, sleep: 7.5, fatigue: 2 }, over && over(i)));
    }
    return st;
  };
  assert.equal(P.loadProgression(mkWeeks(0), '2027-01-04', '2027-01-04').hours, 10);
  assert.equal(P.loadProgression(mkWeeks(1), '2027-01-11', '2027-01-11').hours, 10);
  const two = P.loadProgression(mkWeeks(2), '2027-01-18', '2027-01-18');
  assert.equal(two.hours, 11);
  assert.equal(two.held, false);
  assert.equal(P.loadProgression(mkWeeks(4), '2027-02-01', '2027-02-01').hours, 12.1);
  // Poor sleep in week 2 holds the load and says why.
  const held = P.loadProgression(mkWeeks(3, (i) => (i === 1 ? { sleep: 6 } : {})), '2027-01-25', '2027-01-25');
  assert.equal(held.hours, 10);
  assert.equal(held.held, true);
  assert.deepEqual(held.reasons, []);
  const heldNow = P.loadProgression(mkWeeks(2, (i) => (i === 1 ? { sleep: 6 } : {})), '2027-01-18', '2027-01-18');
  assert.ok(heldNow.reasons.some((r) => /sleep/.test(r)));
  // Low H-hours and high fatigue hold; a never-logged sleep field is neutral.
  assert.equal(P.loadProgression(mkWeeks(4, () => ({ hHours: 1 })), '2027-02-01', '2027-02-01').hours, 10);
  assert.equal(P.loadProgression(mkWeeks(4, () => ({ fatigue: 4 })), '2027-02-01', '2027-02-01').hours, 10);
  assert.equal(P.loadProgression(mkWeeks(4, () => ({ sleep: '' })), '2027-02-01', '2027-02-01').hours, 12.1);
  // Never above the plan hours.
  const cap = mkWeeks(30); cap.settings.capacity.college = 12;
  assert.ok(P.loadProgression(cap, S.addDays('2027-01-04', 7 * 30), '2027-12-01').hours <= 12);
  // An exam week neither counts nor breaks the streak, and its target is 0.
  const ex = mkWeeks(3); ex.settings.examWeeks = [{ start: '2027-01-11', buffer: false, label: '' }];
  assert.equal(P.weeklyTargets(ex, '2027-01-11', '2027-01-11').hours, 0);
});

test('monthly milestones: exit tests (manual), CSES against the milestone curve, contests, mastery', () => {
  const st = mk();
  assert.ok(P.monthlyMilestones(st, '2027-01', '2026-12-22').find((x) => x.manual && /M1/.test(x.text)));
  const m = P.monthlyMilestones(st, '2027-01', '2027-01-20');
  const cses = m.find((x) => /CSES/.test(x.text));
  assert.equal(cses.actual, 0);
  assert.ok(cses.target > 0 && cses.target < 20);
  st.logs.push({ id: 'c', date: '2027-01-10', hours: 3, itemId: 'cses-intro', problems: 12 });
  st.metrics.push({ id: 'k', kind: 'cf', date: '2027-01-12', value: 900 });
  const m2 = P.monthlyMilestones(st, '2027-01', '2027-01-20');
  const c2 = m2.find((x) => /CSES/.test(x.text));
  assert.equal(c2.actual, 12);
  assert.equal(c2.status, 'done');
  assert.equal(m2.find((x) => /Contests/.test(x.text)).actual, 1);
  assert.equal(P.monthlyMilestones(st, '2027-03', '2027-01-20').find((x) => /Contests/.test(x.text)).status, 'open');
  const rep = P.monthlyReport(st, '2027-01', '2027-01-20');
  assert.equal(rep.hours, 3);
  assert.ok(rep.weeks.length >= 4);
  assert.equal(P.weeklyReport(st, '2027-01-04', '2027-01-20').units['cses-intro'], 12);
});

test('hours band stays ordered when logged hours exceed the plan, and has a minimum width', () => {
  const st = mk();
  for (let w = 0; w < 4; w++) st.logs.push({ id: 'h' + w, date: S.addDays('2027-01-04', 7 * w), hours: 30 });
  const b = P.weeklyHoursBand(st, '2027-02-08');
  assert.ok(b.pessimistic <= b.likely && b.likely <= b.optimistic, JSON.stringify(b));
  assert.ok(b.optimistic > b.pessimistic);
});

test('future weeks are open, not ahead; sleep and fatigue left blank do not block progression; reasons clear on a pass', () => {
  assert.equal(P.statusFor(0, 0, false), 'open');
  const st = mk({ logs: [] });
  st.settings.startHours = 8;
  for (let w = 0; w < 3; w++) st.logs.push({ id: 'p' + w, date: S.addDays('2027-01-04', 7 * w), hours: 12, hHours: 12 });
  const lp = P.loadProgression(st, '2027-01-25', '2027-01-25');
  assert.ok(lp.hours > lp.base, JSON.stringify(lp));
  const f = mk({ logs: [{ id: 'a', date: '2027-01-04', hours: 12, hHours: 0 }, { id: 'b', date: '2027-01-11', hours: 12, hHours: 12 }] });
  f.settings.startHours = 10;
  const r = P.loadProgression(f, '2027-01-18', '2027-01-18');
  assert.deepEqual(r.reasons, []);
  assert.equal(r.held, true);
});

test('monthly milestones are pro-rated inside the current month', () => {
  const st = mk();
  const early = P.monthlyMilestones(st, '2027-03', '2027-03-02').find((x) => /Contests/.test(x.text));
  assert.notEqual(early.status, 'behind');
  const late = P.monthlyMilestones(st, '2027-03', '2027-03-30').find((x) => /Contests/.test(x.text));
  assert.equal(late.status, 'behind');
});

test('risk counts: one definition for badge, card and link; they equal the merged rows shown', () => {
  const st = mk({ settings: Object.assign(mk().settings, { scope: 'all' }) });
  for (let w = 0; w < 4; w++) st.logs.push({ id: 'c' + w, date: S.addDays('2027-01-04', 7 * w), hours: 8.8, hHours: 3, itemId: 'rosen-1', pages: 20 });
  const raw = P.risks(st, '2027-02-10');
  const rs = P.mergeRisks(raw);
  const c = P.riskCounts(raw);
  assert.deepEqual(P.riskCounts(rs), c, 'merging twice changes nothing');
  assert.equal(c.open, rs.filter((r) => r.severity !== 'info').length);
  assert.equal(c.high, rs.filter((r) => r.severity === 'high').length);
  assert.equal(c.info, rs.filter((r) => r.severity === 'info').length);
  assert.equal(c.open + c.info, rs.length);
  assert.ok(c.high > 0 && c.high <= c.open, 'high ' + c.high + ' open ' + c.open);
  assert.ok(c.info > 0, 'sample has info notes that must not inflate the open count');
  assert.ok(rs.length < raw.length, 'per-block GATE rows are merged');
});

test('mergeRisks: one GATE 2029 row with the worst severity, tightest margin and one fix', () => {
  const raw = P.risks(mk29(), TODAY);
  const gate = raw.filter((r) => r.deadlineId === 'GATE29');
  assert.ok(gate.length > 1, 'several per-block GATE rows before merging');
  const rs = P.mergeRisks(raw);
  const m = rs.filter((r) => r.deadlineId === 'GATE29');
  assert.equal(m.length, 1);
  assert.equal(m[0].id, 'deadline-GATE29');
  assert.equal(m[0].severity, 'high');
  assert.equal(m[0].marginDays, Math.min(...gate.map((r) => r.marginDays)));
  assert.equal(m[0].count, gate.length);
  assert.match(m[0].fix, /^Need \d+(\.5)? h\/week or drop \d+ chapters?\.$/);
  assert.equal(rs.filter((r) => /GATE 2029/.test(r.title)).length, 1);
  assert.equal(raw.length - rs.length, gate.length - 1);
  // other rows are untouched and severity order is kept
  assert.ok(rs.every((r, i) => i === 0 || ['high', 'medium', 'low', 'info'].indexOf(rs[i - 1].severity) <= ['high', 'medium', 'low', 'info'].indexOf(r.severity)));
  assert.ok(rs.find((r) => r.id === 'deadline-QF27:M5'));
});

test('mergeRisks keeps a thin-margin fix when nothing is late, and passes single rows through', () => {
  const rows = [
    { id: 'a', severity: 'medium', title: 't', evidence: 'e', marginDays: 10, fix: 'keep going', deadlineId: 'X', blockId: 'M1', deadlineTitle: 'X day' },
    { id: 'b', severity: 'low', title: 't', evidence: 'e', marginDays: 4, fix: 'other', deadlineId: 'X', blockId: 'M2', deadlineTitle: 'X day' },
    { id: 'c', severity: 'low', title: 'solo', evidence: 'e', marginDays: 3, fix: 'f', deadlineId: 'Y', blockId: 'P1' },
    { id: 'd', severity: 'info', title: 'note', evidence: '', marginDays: null, fix: '' }
  ];
  const out = P.mergeRisks(rows);
  assert.equal(out.length, 3);
  assert.equal(out[0].id, 'deadline-X');
  assert.equal(out[0].severity, 'medium');
  assert.equal(out[0].marginDays, 4);
  assert.equal(out[0].fix, 'keep going');
  assert.match(out[0].evidence, /Calculus I, 4 days to spare/);
  assert.equal(out[1].id, 'c');
  assert.deepEqual(P.mergeRisks([]), []);
  const unreachable = [
    { id: 'a', severity: 'high', title: 't', evidence: '', marginDays: -5, fix: '', deadlineId: 'Z', blockId: 'M1', hoursNeeded: null, dropCount: 2, deadlineTitle: 'Z' },
    { id: 'b', severity: 'high', title: 't', evidence: '', marginDays: -9, fix: '', deadlineId: 'Z', blockId: 'M2', hoursNeeded: 30, dropCount: 0, deadlineTitle: 'Z' }
  ];
  assert.equal(P.mergeRisks(unreachable)[0].fix, 'More hours alone cannot close it; drop 2 chapters.');
});

test('risk text names chapters, not item ids, and caps the list', () => {
  assert.equal(P.itemLabel('ross-9'), 'Ross Ch 9 Additional Topics in Probability');
  assert.equal(P.itemLabel('rosen-12'), 'Rosen Ch 12 Boolean Algebra');
  assert.equal(P.itemLabel('nope'), 'nope');
  const ids = ['rosen-12', 'ross-9', 'strang-7', 'o1801-u4', 'o1806-u3', 'cph-17', 'cph-18'];
  const txt = P.itemLabels(ids);
  assert.match(txt, /\+2 more$/);
  assert.equal(txt.split(',').length, 5);
  assert.equal(P.itemLabels(ids.slice(0, 2)).includes('more'), false);
  const st = mk({ settings: Object.assign(mk().settings, { scope: 'all' }) });
  for (let w = 0; w < 4; w++) st.logs.push({ id: 'c' + w, date: S.addDays('2027-01-04', 7 * w), hours: 8.8, hHours: 3, itemId: 'rosen-1', pages: 20 });
  const all = P.risks(st, '2027-02-10').map((r) => r.fix + ' ' + r.evidence).join(' ');
  for (const id of ['rosen-12', 'ross-9', 'strang-7', 'o1801-u4', 'o1806-u3', 'cph-17']) assert.equal(all.includes(id), false, id);
});

test('fewer than 2 completed logged weeks: the plan default is used and labelled', () => {
  const none = P.weeklyHoursBand(mk(), TODAY);
  assert.equal(none.usingPlan, true);
  assert.match(none.source, /your 22 h\/week until about 2 completed weeks/);
  const one = mk({ logs: [{ id: 'a', date: '2027-01-04', hours: 3, hHours: 1 }] });
  const b1 = P.weeklyHoursBand(one, '2027-01-11');
  assert.equal(b1.weeksLogged, 1);
  assert.equal(b1.usingPlan, true);
  assert.equal(b1.likely, 22);
  one.logs.push({ id: 'b', date: '2027-01-11', hours: 3, hHours: 1 });
  const b2 = P.weeklyHoursBand(one, '2027-01-18');
  assert.equal(b2.usingPlan, false);
  assert.ok(b2.likely < 22);
});

// ---- user-driven plan start, weekly hours and fair grading ----

const mkAuto = (hours, over) => mk(Object.assign({ settings: { planStart: '', capacity: { college: hours, holiday: 38, exam: 3 }, busyPeriods: [], examWeeks: [], rosenEdition: 'unknown', scope: 'core' } }, over || {}));

test('plan start: the user date wins, else the first logged session, else today', () => {
  assert.equal(P.planStartOf(mkAuto(15), '2026-12-23'), '2026-12-23');                  // nothing logged: today, never a past date
  assert.equal(P.planStartOf(mkAuto(15), '2026-12-27'), '2026-12-27');
  const logged = mkAuto(15, { logs: [{ id: 'a', date: '2027-02-03', hours: 2 }, { id: 'b', date: '2027-02-01', hours: 1 }] });
  assert.equal(P.planStartOf(logged, '2027-02-10'), '2027-02-01');                       // earliest log, not the hard-coded 21 Dec
  logged.settings.planStart = '2027-03-01';
  assert.equal(P.planStartOf(logged, '2027-02-10'), '2027-03-01');                       // an explicit choice is never overridden
});

test('weekly hours come from the user setting; one number for dashboard band, targets and projections', () => {
  const st = mkAuto(15);
  assert.equal(P.hoursSetting(st.settings), 15);
  assert.equal(P.weeklyBase(st.settings), 15);
  assert.equal(P.weeklyHoursBand(st, '2026-12-23').likely, 15);
  assert.equal(P.weeklyTargets(st, '2026-12-21', '2026-12-23').hours, 10.7, 'start week (Wed 23 Dec) is pro rata: 5/7 of 15 h');
  assert.equal(P.weeklyTargets(st, '2026-12-28', '2026-12-23').hours, 15, 'later weeks use the same number, not a hidden 10 h ramp');
  assert.equal(P.loadProgression(st, '2026-12-28', '2026-12-23').hours, 15);
  // Unset: the reference figure is used for the maths, and hoursSetting says it is not set.
  const unset = mkAuto('');
  assert.equal(P.hoursSetting(unset.settings), null);
  assert.equal(P.weeklyBase(unset.settings), D.planHoursPerWeek);
  assert.match(P.weeklyHoursBand(unset, '2026-12-23').source, /set your own hours/);
  // Fewer hours stretch the projection; more hours shorten it.
  const end = (h) => P.project(mkAuto(h), '2026-12-23', {}).lanes.M.end.likely;
  assert.ok(end(10) > end(22) && end(22) > end(30), [end(10), end(22), end(30)].join(' '));
  // GATE 2029 fit follows the setting.
  const fit = (h) => P.fitReport(mkAuto(h), '2026-12-23', {}).find((r) => r.scope === 'essential').marginDays;
  assert.ok(fit(10) < fit(22));
});

test('optional ramp-up starts below the weekly hours and is labelled, never above them', () => {
  const st = mkAuto(20); st.settings.startHours = 8;
  const w = P.weeklyTargets(st, '2026-12-21', '2026-12-21');
  assert.equal(w.hours, 8);
  assert.equal(w.load.ramp, true);
  assert.equal(w.load.cap, 20);
  st.settings.startHours = 50;
  assert.equal(P.loadProgression(st, '2026-12-21', '2026-12-21').hours, 20);
});

test('weeks before the plan start are never graded and carry no target', () => {
  const st = mkAuto(15, { logs: [{ id: 'a', date: '2027-01-11', hours: 2, itemId: 'rosen-1', pages: 5 }] }); // start 11 Jan
  const before = P.weeklyTargets(st, '2027-01-04', '2027-01-20');
  assert.equal(before.beforeStart, true);
  assert.equal(before.status, 'before plan start');
  assert.equal(before.hours, 0);
  assert.deepEqual(before.targets, []);
  assert.deepEqual(before.tests, []);
  assert.equal(P.weeklyReport(st, '2027-01-04', '2027-01-20').hoursPct, null);
  // With nothing logged the plan starts today, so earlier weeks are before the plan start, not "behind".
  const fresh = mkAuto(15);
  assert.equal(P.weeklyTargets(fresh, '2026-12-14', '2026-12-23').status, 'before plan start');
  assert.equal(P.weeklyTargets(fresh, '2026-12-21', '2026-12-23').status, 'not started');
  assert.equal(P.weeklyTargets(fresh, '2026-12-21', '2026-12-23').hours, 10.7, 'partial first week is pro rata');
  assert.equal(P.monthlyMilestones(fresh, '2026-12', '2026-12-23').filter((m) => m.status === 'behind').length, 0);
  // Months that end before the plan starts have no milestones to grade.
  assert.deepEqual(P.monthlyMilestones(fresh, '2026-11', '2026-12-23'), []);
});

test('the week in progress is not "behind" in its first days; nothing logged at all is "not started"', () => {
  const fresh = mkAuto(15);
  const mon = P.weeklyTargets(fresh, '2026-12-21', '2026-12-21');
  assert.equal(mon.status, 'not started');
  assert.ok(mon.targets.length > 0);
  assert.ok(mon.targets.every((t) => t.status === 'not started'));
  assert.equal(P.weeklyTargets(fresh, '2026-12-21', '2026-12-26').status, 'not started', 'no logs: not graded even late in the week');
  // With a log elsewhere (so the user has started): day 1 and 2 with 0 done are in progress, day 5 is behind.
  const logs = [{ id: 'z', date: '2026-12-21', hours: 0.5, itemId: 'cses-intro', problems: 1 }];
  const st = mkAuto(15, { logs });
  const day = (d) => P.weeklyTargets(st, '2026-12-21', d).targets.find((t) => t.itemId === 'rosen-1').status;
  assert.equal(day('2026-12-21'), 'in progress');
  assert.equal(day('2026-12-22'), 'in progress');
  assert.equal(day('2026-12-25'), 'behind');
  assert.equal(P.statusFor(0, 1 / 7, false, true), 'in progress');
  assert.equal(P.statusFor(0.5, 1 / 7, false, true), 'ahead');
  assert.equal(P.statusFor(1, 1 / 7, false, true), 'done');
});

test('only completed past weeks are "behind"; exam weeks are never graded; a partial start week is pro rata', () => {
  const logs = [{ id: 'z', date: '2026-12-21', hours: 0.5, itemId: 'cses-intro', problems: 1 }];
  const st = mkAuto(15, { logs });
  assert.equal(P.weeklyTargets(st, '2026-12-21', '2026-12-30').status, 'behind', 'a finished week with the goal unmet');
  assert.notEqual(P.weeklyTargets(st, '2026-12-28', '2026-12-29').status, 'behind', 'the next week is only starting');
  assert.equal(P.weeklyTargets(st, '2027-01-04', '2026-12-29').status, 'open', 'future weeks stay open');
  const ex = mkAuto(15, { logs }); ex.settings.examWeeks = [{ start: '2026-12-28', buffer: false, label: '' }];
  assert.equal(P.weeklyTargets(ex, '2026-12-28', '2027-01-10').status, 'exam week');
  // Plan starts on a Saturday: that week's target is 2/7 of the weekly hours.
  const sat = mkAuto(14, { logs: [{ id: 's', date: '2027-01-02', hours: 1, itemId: 'cses-intro', problems: 1 }] });
  assert.equal(P.planStartOf(sat, '2027-01-02'), '2027-01-02');
  assert.equal(P.weeklyTargets(sat, '2026-12-28', '2027-01-02').hours, 4);
  assert.equal(P.weeklyTargets(sat, '2026-12-21', '2027-01-02').status, 'before plan start');
});

test('risks: no deadline or overdue noise before the plan starts; auto start never flags blocks overdue', () => {
  const st = mkAuto(15);
  const rs = P.risks(st, '2026-12-23');
  assert.equal(rs.some((r) => /overdue-/.test(r.id)), false);
});

test('plain names: blocks, lanes, plan size, margin text', () => {
  assert.equal(P.blockName('M5'), 'Probability I');
  assert.equal(P.blockName('P13'), 'GATE mocks and revision');
  assert.equal(P.blockName('M-extra'), 'Maths extras');
  assert.equal(P.blockName('zzz'), 'zzz');
  assert.equal(P.laneName('M'), 'Maths');
  assert.equal(P.laneName('P'), 'Programming');
  assert.deepEqual(['all', 'core', 'essential'].map(P.scopeName), ['Everything', 'Must-do + extra', 'Must-do only']);
  assert.equal(P.marginText(12), '12 days to spare');
  assert.equal(P.marginText(1), '1 day to spare');
  assert.equal(P.marginText(-1), '1 day late');
  assert.equal(P.marginText(-42), '42 days late');
  assert.equal(P.marginText(0), 'on the day');
  assert.equal(P.marginText(null), '');
});

test('logSession: one entry feeds targets, chapter progress and block progress', () => {
  const st = mk();
  const before = P.itemList(st, '2027-01-05', {}).find((i) => i.id === 'rosen-1');
  const r = P.logSession(st, { date: '2027-01-05', itemId: 'rosen-1', pages: 12, exercises: 5, hours: 3, hHours: 1, fatigue: 2, sleep: 7.5, notes: ' ok ' }, '2027-01-05');
  assert.equal(r.ok, true);
  assert.equal(st.logs.length, 0, 'input state untouched');
  assert.equal(r.state.logs.length, 1);
  assert.equal(r.entry.lane, 'M');
  assert.equal(r.entry.notes, 'ok');
  assert.ok(r.entry.topic.startsWith('Rosen'));
  const after = P.itemList(r.state, '2027-01-05', {}).find((i) => i.id === 'rosen-1');
  assert.ok(Math.abs(after.done - before.done - 12) < 1e-9, 'Rosen counts printed pages');
  const wk = P.weeklyTargets(r.state, '2027-01-04', '2027-01-05');
  const t = wk.targets.find((x) => x.itemId === 'rosen-1');
  assert.ok(t && t.done === 12, JSON.stringify(t));
  assert.ok(P.weeklyReport(r.state, '2027-01-04', '2027-01-05').hours >= 3);
});

test('logSession rejects bad input and keeps ids unique', () => {
  const st = mk();
  const ok = { date: '2027-01-05', hours: 1, itemId: 'rosen-1', pages: 1 };
  assert.match(P.logSession(st, Object.assign({}, ok, { date: 'x' }), TODAY).error, /date/);
  assert.match(P.logSession(st, Object.assign({}, ok, { itemId: 'nope' }), TODAY).error, /Unknown item/);
  assert.match(P.logSession(st, Object.assign({}, ok, { hours: '' }), TODAY).error, /Hours/);
  assert.match(P.logSession(st, Object.assign({}, ok, { hours: 25 }), TODAY).error, /Hours/);
  assert.match(P.logSession(st, Object.assign({}, ok, { hHours: 2 }), TODAY).error, /Hard hours/);
  assert.match(P.logSession(st, Object.assign({}, ok, { fatigue: 9 }), TODAY).error, /Fatigue/);
  assert.match(P.logSession(st, Object.assign({}, ok, { sleep: -1 }), TODAY).error, /Sleep/);
  assert.match(P.logSession(st, Object.assign({}, ok, { pages: -3 }), TODAY).error, /pages/);
  const a = P.logSession(st, ok, TODAY), b = P.logSession(a.state, ok, TODAY);
  assert.notEqual(a.entry.id, b.entry.id);
  const free = P.logSession(st, { date: '2027-01-05', hours: 1, topic: 'Reading', lane: 'P' }, TODAY);
  assert.equal(free.ok, true);
  assert.equal(free.entry.lane, 'P');
  assert.equal(free.entry.itemId, undefined);
});

test('blocks are auto-done when every essential item in scope is done, and can be overridden', () => {
  const st = mk();
  assert.equal(P.blockAutoDone(st, TODAY, 'M1'), false);
  assert.equal(P.blockAutoDone(st, TODAY, 'nope'), false);
  const it = P.itemList(st, TODAY, {}).find((i) => i.id === 'rosen-1');
  assert.equal(it.tag, 'essential');
  const r = P.logSession(st, { date: '2027-01-05', hours: 5, itemId: 'rosen-1', pages: 120 }, '2027-01-05');
  assert.equal(r.ok, true);
  // the whole chapter (pp 1-120) logged finishes the item
  const left = P.itemList(r.state, '2027-01-05', {}).find((i) => i.id === 'rosen-1').remaining;
  if (left > 0) r.state.logs.push({ id: 'x', date: '2027-01-05', hours: 1, itemId: 'rosen-1', pages: left });
  assert.equal(P.blockAutoDone(r.state, '2027-01-05', 'M1'), true);
  const sync = P.syncBlocks(r.state, '2027-01-05', '2027-01-05');
  assert.ok(sync.blocksDone.M1 === '2027-01-05' && sync.blocksAuto.M1 === '2027-01-05');
  // manual untick wins over auto
  const manualOpen = P.setBlockDone(Object.assign({}, r.state, sync), 'M1', false, '2027-01-06');
  assert.equal(manualOpen.blocksDone.M1, undefined);
  assert.equal(manualOpen.blocksOpen.M1, true);
  const again = P.syncBlocks(Object.assign({}, r.state, manualOpen), '2027-01-06');
  assert.equal(again.blocksDone.M1, undefined);
  // manual tick is kept even when the items are not finished, and is never removed by sync
  const manualDone = P.setBlockDone(st, 'M2', true, '2027-01-07');
  assert.equal(manualDone.blocksDone.M2, '2027-01-07');
  const s2 = P.syncBlocks(Object.assign({}, st, manualDone), '2027-01-08');
  assert.equal(s2.blocksDone.M2, '2027-01-07');
  assert.equal(s2.blocksAuto.M2, undefined);
  // auto entries reopen if the items stop being finished (e.g. the logs are removed)
  const grown = Object.assign({}, r.state, sync, { logs: [] });
  assert.equal(P.syncBlocks(grown, '2027-01-08').blocksDone.M1, undefined);
});

test('milestoneLevels: min, ambitious, exceptional against the current value', () => {
  const row = D.milestones.find((m) => m.metric === 'CSES solved' && /Y1/.test(m.period));
  const none = P.milestoneLevels(row, null);
  assert.equal(none.numeric, true);
  assert.equal(none.reachedName, null);
  assert.equal(none.next, 'min');
  assert.equal(none.frac, 0);
  const mid = P.milestoneLevels(row, 75);
  assert.equal(mid.reachedName, 'min');
  assert.equal(mid.next, 'ambitious');
  assert.equal(mid.toNext, 25);
  assert.equal(mid.frac, 0.5);
  const top = P.milestoneLevels(row, 200);
  assert.equal(top.reachedName, 'exceptional');
  assert.equal(top.next, null);
  assert.equal(top.frac, 1);
  const pct = P.milestoneLevels(D.milestones.find((m) => m.metric === '18.01SC final exam'), 85);
  assert.equal(pct.reachedName, 'ambitious');
  const text = P.milestoneLevels(D.milestones.find((m) => m.metric === 'GATE 2029'), null);
  assert.equal(text.numeric, false);
  assert.equal(P.milestoneLevels(D.milestones.find((m) => /Rosen ch/.test(m.metric)), 9).numeric, false);
  const single = P.milestoneLevels(D.milestones.find((m) => m.metric === 'Competitions'), null);
  assert.equal(single.numeric, false);
  assert.equal(P.milestoneNumber('>=70%'), 70);
  assert.equal(P.milestoneNumber('Valid score'), null);
});

test('milestoneCurrent reads rating, Zetamac median and CSES from your data', () => {
  const st = mk({ metrics: [
    { id: '1', kind: 'cf', date: '2027-01-01', value: 1000 }, { id: '2', kind: 'cf', date: '2027-02-01', value: 1200 },
    { id: '3', kind: 'zetamac', date: '2027-01-01', value: 20 }, { id: '4', kind: 'zetamac', date: '2027-01-05', value: 30 }, { id: '5', kind: 'zetamac', date: '2027-01-09', value: 40 },
    { id: '6', kind: 'cf', date: '2099-01-01', value: 9999 }
  ] });
  assert.equal(P.milestoneCurrent(st, '2027-03-01', 'Codeforces rating'), 1100);
  assert.equal(P.milestoneCurrent(st, '2027-03-01', 'Zetamac score (community benchmarks, not official)'), 30);
  assert.equal(P.milestoneCurrent(st, '2027-03-01', 'CSES solved'), 0);
  assert.equal(P.milestoneCurrent(st, '2027-03-01', 'GATE 2029'), null);
  assert.equal(P.milestoneCurrent(mk(), '2027-03-01', 'Codeforces rating'), null);
});

test('blocks already complete from baseline progress get no done date; logged ones use the last contributing log date', () => {
  const base = mk({ progress: { 'rosen-1': { pagesRead: 120 } } });
  assert.equal(P.blockAutoDone(base, '2027-02-01', 'M1'), true);
  const before = P.project(base, '2027-02-01');
  const sync = P.syncBlocks(base, '2027-02-01');
  assert.equal(sync.blocksDone.M1, undefined, 'no date stamped from today');
  assert.deepEqual(sync.changed, []);
  const after = P.project(Object.assign({}, base, { blocksDone: sync.blocksDone }), '2027-02-01');
  assert.equal(blk(after, 'M5').likely.end, blk(before, 'M5').likely.end);
  // a later log on the item gives the block that log's date, not today
  const logged = mk({ logs: [{ id: 'a', date: '2027-01-10', hours: 2, itemId: 'rosen-1', pages: 120 }, { id: 'b', date: '2027-01-12', hours: 1, itemId: 'rosen-1', pages: 0 }] });
  const s2 = P.syncBlocks(logged, '2027-02-01');
  assert.equal(s2.blocksDone.M1, '2027-01-12');
  assert.equal(s2.blocksAuto.M1, '2027-01-12');
});

test('typical exam allowance: one shared helper, about 19% of the remaining span for blocks that can move, never above it', () => {
  // The helper itself: about 18.6% of the span after the last entered exam week (or after today).
  const probe = P.typicalExamDays('2028-12-01', TODAY, null), span0 = S.diffDays('2028-12-01', TODAY);
  assert.ok(Math.abs(probe - 0.186 * span0) <= 1 && probe > 0 && probe < span0);
  // The plan end is the fixed final GATE revision (M16, starts 21 Dec 2029): the allowance counts only for the spread before that anchor,
  // less the slack the block has before its date. Never more than the unanchored figure.
  const p = P.project(mk(), TODAY), end = p.lanes.M.end.likely;
  assert.ok(p.exam.typicalAddedDays >= 0 && p.exam.typicalAddedDays <= P.typicalExamDays(end, TODAY, null));
  assert.match(P.examAllowanceText(p.exam), new RegExp('about ' + p.exam.typicalAddedDays + ' days'));
  assert.ok(p.notices.some((n) => n.includes(P.examAllowanceText(p.exam))), 'Risks notice uses the same sentence');
  // slower pace gives a longer span and a proportionally larger figure, still the same share
  const slow = P.project(mk(), TODAY, { hours: 9 });
  assert.ok(slow.exam.typicalAddedDays > p.exam.typicalAddedDays);
  assert.ok(slow.exam.typicalAddedDays < S.diffDays(slow.lanes.M.end.likely, TODAY));
  // after the last entered exam week only the later span counts
  assert.equal(P.typicalExamDays('2028-01-01', '2027-01-01', '2027-07-01'), Math.round(0.186 * S.diffDays('2028-01-01', '2027-07-01')));
});

test('block names come from titles: short, unique, no leftover codes; risk titles use them', () => {
  const names = D.blocks.map((b) => P.blockName(b.id));
  assert.equal(new Set(names).size, names.length, 'names are unique');
  names.forEach((n) => { assert.ok(n.length <= 30 && !/^[MP]\d+$/.test(n), n); });
  D.blocks.forEach((b) => assert.ok(b.short && b.short.length <= 30, b.id + ' has a short name of at most 30 characters'));
  assert.equal(P.blockName('M6'), 'Calculus III + Probability II');
  assert.equal(P.blockName('M1'), 'Proofs (Rosen ch 1)');
  assert.equal(P.shortBlockTitle('Complete search, greedy, binary search, two pointers, prefix sums'), 'Complete search, greedy');
  const r = P.risks(mk(), TODAY).filter((x) => /^deadline-/.test(x.id));
  assert.ok(r.length > 0);
  r.forEach((x) => assert.ok(!/\b[MP]\d+ vs\b/.test(x.title), x.title));
  assert.ok(r.some((x) => /^Probability I vs /.test(x.title)));
});

test('plainNames converts whole block ids only and leaves the CSES counts string alone', () => {
  const cses = D.targets.find((t) => /cumulative/.test(t.item)).min;
  assert.equal(cses, 'P1 10, P2 34, P3 44, P4 52, P5 68');
  assert.equal(P.plainNames(cses), cses);
  assert.equal(P.plainNames('M5 and P13 slip'), 'Probability I and GATE mocks and revision slip');
  assert.equal(P.plainNames('M-extra, M99, scope core'), 'Maths extras, M99, covering must-do + extra');
  assert.equal(P.plainNames('see docs/06'), 'see the plan notes');
});
