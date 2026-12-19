'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../app/js/schedule.js');
const data = require('../app/js/data.js');
const { EXAM_WINDOWS } = require('./fixtures.js');

const byId = (list) => Object.fromEntries(list.map((e) => [e.id, e]));

// Small synthetic lane: A and B back to back, C anchored with slack before it.
const START = '2027-01-04'; // Monday
const LANE = [
  { id: 'A', lane: 'X', weeks: 5 },
  { id: 'B', lane: 'X', weeks: 5, dependsDeadline: ['D'] },
  { id: 'C', lane: 'X', weeks: 2, notBefore: '2027-04-05' }
];
const run = (busy, ends, opts) => byId(S.computeLaneSchedule(LANE, START, busy || [], ends, opts));

test('date helpers: round trip, month/year/leap boundaries', () => {
  assert.equal(S.toISO(S.parseISO('2026-12-21')), '2026-12-21');
  assert.equal(S.addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(S.addDays('2027-03-01', -1), '2027-02-28');
  assert.equal(S.addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(S.addDays('2028-02-29', 1), '2028-03-01');
  assert.equal(S.diffDays('2028-03-01', '2028-02-01'), 29);
  assert.equal(S.diffDays('2027-03-01', '2027-02-01'), 28);
  assert.equal(S.diffDays('2027-01-01', '2026-12-31'), 1);
  assert.equal(S.isISO('2028-02-29'), true);
  assert.equal(S.isISO('2027-02-29'), false);
  assert.equal(S.isISO('2027-13-01'), false);
  assert.equal(S.isISO('2027-1-01'), false);
  assert.equal(S.isISO(null), false);
  assert.throws(() => S.parseISO('2027-02-30'));
  assert.equal(S.maxISO('2027-01-01', null), '2027-01-01');
  assert.equal(S.maxISO('2027-01-01', '2026-12-31'), '2027-01-01');
});

test('weekStart is Monday-based', () => {
  assert.equal(S.weekStart('2026-12-21'), '2026-12-21'); // Monday
  assert.equal(S.weekStart('2026-12-27'), '2026-12-21'); // Sunday
  assert.equal(S.weekStart('2027-01-01'), '2026-12-28'); // Friday across year
  assert.equal(S.weekStart('2028-03-01'), '2028-02-28'); // Wednesday across leap day
});

test('no busy periods: projected equals planned', () => {
  const s = run();
  assert.deepEqual([s.A.plannedStart, s.A.plannedEnd], ['2027-01-04', '2027-02-07']);
  assert.deepEqual([s.B.plannedStart, s.B.plannedEnd], ['2027-02-08', '2027-03-14']);
  assert.deepEqual([s.C.plannedStart, s.C.plannedEnd], ['2027-04-05', '2027-04-18']);
  for (const e of Object.values(s)) {
    assert.equal(e.projectedStart, e.plannedStart);
    assert.equal(e.projectedEnd, e.plannedEnd);
    assert.equal(e.shiftDays, 0);
    assert.equal(e.lateDays, 0);
  }
});

test('busy period inside a block extends it; slack before an anchor absorbs it', () => {
  const s = run([{ start: '2027-02-15', end: '2027-02-21', label: 'mid-sem' }]);
  assert.equal(s.A.projectedEnd, '2027-02-07');
  assert.equal(s.B.projectedEnd, '2027-03-21');
  assert.equal(s.B.busyDays, 7);
  assert.equal(s.B.shiftDays, 7);
  assert.equal(s.C.projectedStart, '2027-04-05');
  assert.equal(s.C.shiftDays, 0);
  assert.equal(s.B.plannedEnd, '2027-03-14', 'planned never changes');
});

test('shift larger than the slack moves the anchored block', () => {
  const s = run([{ start: '2027-02-15', end: '2027-04-10' }]); // 55 days
  assert.equal(s.B.projectedEnd, '2027-05-08');
  assert.equal(s.C.projectedStart, '2027-05-09');
  assert.equal(s.C.shiftDays, 34);
});

test('overlapping busy periods are counted once', () => {
  const periods = [{ start: '2027-02-15', end: '2027-02-21' }, { start: '2027-02-19', end: '2027-02-27' }];
  assert.deepEqual(S.mergePeriods(periods), [{ start: '2027-02-15', end: '2027-02-27' }]);
  const s = run(periods);
  assert.equal(s.B.busyDays, 13);
  assert.equal(s.B.projectedEnd, '2027-03-27');
});

test('busy period before plan start has no effect', () => {
  const s = run([{ start: '2026-11-01', end: '2027-01-03' }]);
  assert.equal(s.A.projectedStart, '2027-01-04');
  assert.equal(s.B.projectedEnd, '2027-03-14');
});

test('block starting inside a busy period starts the day after it', () => {
  const s = run([{ start: '2027-02-08', end: '2027-02-14' }]);
  assert.equal(s.A.projectedEnd, '2027-02-07');
  assert.equal(s.B.projectedStart, '2027-02-15');
  assert.equal(s.B.projectedEnd, '2027-03-21');
  assert.equal(s.B.busyDays, 0);
  assert.equal(s.B.shiftDays, 7);
});

test('busy period spanning a block end pushes the end past the period', () => {
  const s = run([{ start: '2027-02-01', end: '2027-02-12' }]);
  // 28 free days to 2027-01-31, then 7 more after the period.
  assert.equal(s.A.projectedEnd, '2027-02-19');
  assert.equal(s.A.busyDays, 12);
  assert.equal(s.B.projectedStart, '2027-02-20');
});

test('notBefore anchor respected in the planned chain; past anchor ignored', () => {
  const blocks = [
    { id: 'A', lane: 'X', weeks: 1 },
    { id: 'B', lane: 'X', weeks: 1, notBefore: '2027-02-01' },
    { id: 'C', lane: 'X', weeks: 1, notBefore: '2026-01-01' }
  ];
  const s = byId(S.computeLaneSchedule(blocks, '2027-01-04', []));
  assert.equal(s.A.plannedEnd, '2027-01-10');
  assert.equal(s.B.plannedStart, '2027-02-01');
  assert.equal(s.C.plannedStart, '2027-02-08');
});

test('actual end of a finished block overrides the projection', () => {
  const s = run([], { A: '2027-01-31' });
  assert.equal(s.A.projectedEnd, '2027-01-31');
  assert.equal(s.A.shiftDays, -7);
  assert.equal(s.B.projectedStart, '2027-02-01');
});

test('unfinished block past its end is extended to today and pushes later blocks', () => {
  const today = '2027-02-20';
  const s = run([], {}, { today });
  assert.equal(s.A.projectedEnd, today);
  assert.equal(s.A.lateDays, 13);
  assert.equal(S.blockStatus(s.A, today, false), 'overdue');
  assert.equal(s.B.projectedStart, '2027-02-21');
  assert.equal(s.B.projectedEnd, '2027-03-27');
  assert.equal(s.B.lateDays, 0, 'not started yet: not extended');
  // Ticked done today: same chain, no lateness on A.
  const d = run([], { A: today }, { today });
  assert.equal(d.A.lateDays, 0);
  assert.equal(d.B.projectedStart, '2027-02-21');
  // Today inside the block: nothing changes.
  const c = run([], {}, { today: '2027-02-01' });
  assert.equal(c.A.projectedEnd, '2027-02-07');
  assert.equal(c.A.lateDays, 0);
});

test('lateness now triggers deadline conflicts', () => {
  const dl = [{ id: 'D', date: '2027-03-20' }];
  assert.deepEqual(S.deadlineConflicts(S.computeLaneSchedule(LANE, START, []), dl), []);
  const late = S.deadlineConflicts(S.computeLaneSchedule(LANE, START, [], {}, { today: '2027-02-20' }), dl);
  assert.deepEqual(late.map((c) => [c.blockId, c.daysLate]), [['B', 7]]);
});

test('pace stretches or shrinks projected blocks; planned unchanged; clamped', () => {
  const half = run([], {}, { pace: 0.5 });
  assert.equal(half.A.projectedEnd, '2027-03-14'); // 70 days
  assert.equal(half.A.plannedEnd, '2027-02-07');
  const fast = run([], {}, { pace: 100 }); // clamped to 4: round(35 / 4) = 9 days
  assert.equal(fast.A.projectedEnd, '2027-01-12');
  for (const p of [0, -1, NaN, 'x', undefined]) {
    assert.equal(run([], {}, { pace: p }).A.projectedEnd, '2027-02-07', String(p));
  }
});

test('blockStatus and daysLeft', () => {
  const e = { projectedStart: '2027-01-25', projectedEnd: '2027-02-28', lateDays: 0 };
  assert.equal(S.blockStatus(e, '2027-01-24', false), 'upcoming');
  assert.equal(S.blockStatus(e, '2027-01-25', false), 'current');
  assert.equal(S.blockStatus(e, '2027-02-28', false), 'current');
  assert.equal(S.blockStatus(e, '2027-03-01', false), 'overdue');
  assert.equal(S.blockStatus(e, '2027-03-01', true), 'done');
  assert.equal(S.blockStatus(Object.assign({}, e, { lateDays: 3 }), '2027-02-28', false), 'overdue');
  assert.equal(S.daysLeft(e, '2027-02-27'), 1);
  assert.equal(S.daysLeft(e, '2027-03-02'), -2);
});

test('default plan: hard deadlines unchanged and margins kept with estimated exams', () => {
  const before = JSON.parse(JSON.stringify(data.deadlines));
  const busy = EXAM_WINDOWS;
  const s = byId(S.computeSchedule(data.blocks, data.settings.planStart, busy));
  assert.deepEqual(data.deadlines, before);
  assert.deepEqual(S.deadlineConflicts(Object.values(s), data.deadlines), []);
  const date = Object.fromEntries(data.deadlines.map((d) => [d.id, d.date]));
  const margin = (id, dl) => S.diffDays(date[dl], s[id].projectedEnd);
  assert.ok(margin('P7', 'HFT28') >= 90, 'Project 1 MVP well before HFT28');
  assert.ok(margin('P10', 'HFT28') >= 0, 'interview sprint before postings');
  assert.ok(margin('M5', 'QF27') >= 14);
  assert.ok(margin('P5', 'ICPC27') >= 28);
  for (const b of data.blocks.filter((x) => x.dependsDeadline.includes('GATE29'))) {
    const need = b.notBefore ? 7 : 60; // content done before the Nov-Dec 2028 end-sems
    assert.ok(margin(b.id, 'GATE29') >= need, b.id + ' margin ' + margin(b.id, 'GATE29'));
  }
  // Content blocks end before the sem 5 end-sem window.
  const last = busy[busy.length - 1];
  for (const id of ['M15', 'P12']) assert.ok(s[id].projectedEnd < last.start, id);
});

test('default plan absorbs 4 extra exam days per window, and no exams at all', () => {
  const longer = EXAM_WINDOWS.map((p) => ({ start: S.addDays(p.start, -4), end: p.end }));
  for (const busy of [longer, []]) {
    const sched = S.computeSchedule(data.blocks, data.settings.planStart, busy);
    assert.deepEqual(S.deadlineConflicts(sched, data.deadlines), []);
  }
});

test('default plan: revision margin, checkpoint rule (docs/06) and known breaking points', () => {
  const busy = EXAM_WINDOWS;
  const x8 = busy[busy.length - 1];
  const gate = data.deadlines.find((d) => d.id === 'GATE29').date;
  const at = (b, opts) => byId(S.computeSchedule(data.blocks, data.settings.planStart, b, {}, opts));
  const conflicts = (b, opts) => S.deadlineConflicts(Object.values(at(b, opts)), data.deadlines);
  // Checkpoint: content runs into the sem 5 end-sems, or a GATE 2029 conflict.
  const checkpoint = (b, opts) => {
    const s = at(b, opts);
    return s.M15.projectedEnd >= x8.start || s.P12.projectedEnd >= x8.start ||
      conflicts(b, opts).some((c) => c.deadlineId === 'GATE29');
  };
  const s = at(busy);
  assert.equal(S.diffDays(gate, s.M16.projectedEnd), 17);
  assert.equal(S.diffDays(gate, s.P13.projectedEnd), 17);
  assert.equal(checkpoint(busy), false);
  // Real sem 5 end-sems a few days later than estimated: no deferral.
  const x8Late = (n) => busy.map((p) => (p === x8 ? { start: p.start, end: S.addDays(p.end, n) } : p));
  assert.equal(checkpoint(x8Late(3)), false);
  assert.deepEqual(conflicts(x8Late(17)), []);
  assert.ok(conflicts(x8Late(18)).length > 0);
  assert.deepEqual(conflicts(busy.concat([{ start: '2029-01-01', end: '2029-01-17' }])), []);
  assert.deepEqual(conflicts(busy, { pace: 21 / 22 }), []);
  assert.ok(conflicts(busy, { pace: 20 / 22 }).length > 0);
  // About 4 weeks of total slip before the end-sems trips the checkpoint.
  const longer = (n) => busy.map((p) => ({ start: S.addDays(p.start, -n), end: p.end }));
  assert.equal(checkpoint(longer(3)), false);
  assert.equal(checkpoint(longer(4)), true);
});

test('entryForDay: overdue block stays on later days; projected range otherwise', () => {
  const sched = S.computeSchedule(data.blocks, data.settings.planStart, EXAM_WINDOWS, {}, { today: '2027-03-03' });
  const m = byId(sched);
  assert.equal(m.M1.projectedEnd, '2027-03-03');
  assert.equal(m.M2.projectedStart, '2027-03-04');
  for (const day of ['2027-03-03', '2027-03-04', '2027-03-07']) {
    assert.equal(S.entryForDay(sched, 'M', day, '2027-03-03', {}).id, 'M1', day);
  }
  // Past days keep their projected block.
  assert.equal(S.entryForDay(sched, 'M', '2027-01-10', '2027-03-03', {}).id, 'M1');
  // On time: next block shows on the day it starts.
  const onTime = S.computeSchedule(data.blocks, data.settings.planStart, EXAM_WINDOWS, {}, { today: '2027-01-20' });
  assert.equal(S.entryForDay(onTime, 'M', '2027-01-25', '2027-01-20', {}).id, 'M2');
  // Done blocks are skipped.
  const done = { M1: '2027-01-20' };
  const after = S.computeSchedule(data.blocks, data.settings.planStart, EXAM_WINDOWS, done, { today: '2027-01-21' });
  assert.equal(S.entryForDay(after, 'M', '2027-01-22', '2027-01-21', done).id, 'M2');
  assert.equal(S.entryForDay(sched, 'Z', '2027-03-04', '2027-03-03', {}), null);
});

test('estimatesDue: only estimates starting within 90 days or already started', () => {
  const busy = EXAM_WINDOWS.map((p) => Object.assign({ estimate: true }, p));
  assert.deepEqual(S.estimatesDue(busy, '2026-12-19').map((p) => p.start), ['2027-03-08']);
  assert.deepEqual(S.estimatesDue(busy, '2026-12-19', 78), []);
  assert.deepEqual(S.estimatesDue(busy, '2026-12-19', 79).map((p) => p.start), ['2027-03-08']);
  assert.equal(S.estimatesDue(busy, '2027-04-01').length, 2);
  assert.deepEqual(S.estimatesDue([{ start: '2027-01-01', end: '2027-01-02' }], '2027-01-01'), []);
});

test('resolveDates: M gives +3 and +14, others none', () => {
  assert.deepEqual(S.resolveDates('2027-02-27', 'M'), ['2027-03-02', '2027-03-13']);
  assert.deepEqual(S.resolveDates('2027-02-27', 'S'), []);
  assert.deepEqual(S.resolveDates('2027-02-27', 'S*'), []);
  assert.deepEqual(S.resolveDates('2027-02-27', 'T'), []);
});

test('dueOn returns re-solves due on or before today and not done', () => {
  const problems = [
    { id: 'p1', date: '2027-01-01', result: 'M', tags: [], resolveDone: [true, false] },
    { id: 'p2', date: '2027-01-10', result: 'M', tags: [] },
    { id: 'p3', date: '2027-01-01', result: 'S', tags: [] }
  ];
  const due = S.dueOn(problems, '2027-01-15');
  assert.deepEqual(due.map((d) => [d.problemId, d.index, d.due]), [
    ['p2', 0, '2027-01-13'],
    ['p1', 1, '2027-01-15']
  ]);
  assert.equal(due[0].daysOverdue, 2);
  assert.deepEqual(S.dueOn(problems, '2027-01-03'), []);
});

test('upcomingDeadlines: 14-day alert boundary, past excluded, limit n', () => {
  const today = '2027-01-01';
  const d = [
    { id: 'past', date: '2026-12-31' },
    { id: 'today', date: '2027-01-01' },
    { id: 'd14', date: '2027-01-15' },
    { id: 'd15', date: '2027-01-16' },
    { id: 'nodate', date: null }
  ];
  const up = S.upcomingDeadlines(d, today);
  assert.deepEqual(up.map((x) => [x.id, x.daysLeft, x.alert]), [
    ['today', 0, true], ['d14', 14, true], ['d15', 15, false]
  ]);
  assert.equal(S.upcomingDeadlines(d, today, 1).length, 1);
  assert.equal(d[1].alert, undefined, 'input not mutated');
  const real = S.upcomingDeadlines(data.deadlines, '2026-12-21');
  assert.equal(real[0].id, 'JSPROG');
  assert.equal(real[0].alert, true);
  assert.equal(real.length, 5);
});

test('topTags counts within the 28-day window only', () => {
  const today = '2027-02-28';
  const problems = [
    { id: 1, date: '2027-02-28', tags: ['edge-case', 'off-by-one'] },
    { id: 2, date: '2027-02-01', tags: ['edge-case'] }, // day 27 back: inside
    { id: 3, date: '2027-01-31', tags: ['arithmetic', 'arithmetic'] }, // day 28 back: outside
    { id: 4, date: '2027-02-10', tags: ['misread'] },
    { id: 5, date: '2027-03-01', tags: ['misread'] } // future: outside
  ];
  assert.deepEqual(S.topTags(problems, today), [
    { tag: 'edge-case', count: 2 }, { tag: 'misread', count: 1 }
  ]);
  assert.equal(S.topTags(problems, today, 28, 5).length, 3);
});

test('masteryDecision thresholds', () => {
  assert.equal(S.masteryDecision(7), 'stay');
  assert.equal(S.masteryDecision(8), 'advance+revise');
  assert.equal(S.masteryDecision(9), 'advance+revise');
  assert.equal(S.masteryDecision(10), 'advance');
  assert.equal(S.masteryDecision(12), 'advance');
});
