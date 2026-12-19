'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../app/js/schedule.js');
const data = require('../app/js/data.js');

const START = data.settings.planStart;
const byId = (list) => Object.fromEntries(list.map((e) => [e.id, e]));
const run = (busy, ends) => byId(S.computeSchedule(data.blocks, START, busy || [], ends));

const EXPECTED = {
  M1: ['2026-12-21', '2027-01-24'], M2: ['2027-01-25', '2027-02-28'],
  M3: ['2027-03-01', '2027-04-04'], M4: ['2027-04-05', '2027-05-09'],
  M5: ['2027-05-10', '2027-06-20'], M6: ['2027-06-21', '2027-08-01'],
  M7: ['2027-08-02', '2027-09-12'], M8: ['2027-09-13', '2027-10-24'],
  M9: ['2027-10-25', '2027-11-28'], M10: ['2028-01-03', '2028-02-13'],
  M11: ['2028-02-14', '2028-03-12'], M12: ['2028-03-13', '2028-04-23'],
  M13: ['2028-05-29', '2028-07-30'],
  P1: ['2026-12-21', '2027-01-24'], P2: ['2027-01-25', '2027-03-07'],
  P3: ['2027-03-08', '2027-05-02'], P4: ['2027-05-03', '2027-06-13'],
  P5: ['2027-06-14', '2027-08-01'], P6: ['2027-08-02', '2027-11-21'],
  P7: ['2028-01-03', '2028-03-12'], P8: ['2028-03-13', '2028-06-18'],
  P9: ['2028-07-31', '2028-10-15'], P10: ['2028-10-16', '2029-01-28']
};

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

test('default plan reproduces every documented block date', () => {
  const s = run();
  assert.equal(Object.keys(s).length, Object.keys(EXPECTED).length);
  for (const [id, [start, end]] of Object.entries(EXPECTED)) {
    assert.equal(s[id].plannedStart, start, id + ' planned start');
    assert.equal(s[id].plannedEnd, end, id + ' planned end');
    assert.equal(s[id].projectedStart, start, id + ' projected start');
    assert.equal(s[id].projectedEnd, end, id + ' projected end');
    assert.equal(s[id].shiftDays, 0);
    assert.equal(S.weekStart(start), start, id + ' starts on Monday');
  }
});

test('default plan has no deadline conflicts', () => {
  assert.deepEqual(S.deadlineConflicts(S.computeSchedule(data.blocks, START, []), data.deadlines), []);
});

test('busy period inside a block extends it and shifts later blocks; anchors absorb small shifts', () => {
  const s = run([{ start: '2027-03-08', end: '2027-03-14', label: 'mid-sem' }]);
  assert.equal(s.M2.projectedEnd, '2027-02-28');
  assert.equal(s.M3.projectedEnd, '2027-04-11');
  assert.equal(s.M3.busyDays, 7);
  for (const id of ['M3', 'M4', 'M5', 'M6', 'M7', 'M8', 'M9']) assert.equal(s[id].shiftDays, 7, id);
  assert.equal(s.M9.projectedEnd, '2027-12-05');
  // Year-2 anchored block keeps its date: the shift used slack before 2028-01-03.
  assert.equal(s.M10.projectedStart, '2028-01-03');
  assert.equal(s.M10.shiftDays, 0);
  // Lane P: P3 overlaps the same week.
  assert.equal(s.P2.projectedEnd, '2027-03-07');
  assert.equal(s.P3.projectedEnd, '2027-05-09');
  assert.equal(s.P6.projectedEnd, '2027-11-28');
  assert.equal(s.P7.projectedStart, '2028-01-03');
  // Planned dates never change.
  assert.equal(s.M3.plannedEnd, '2027-04-04');
});

test('shift larger than the slack moves the anchored block', () => {
  const s = run([{ start: '2027-03-01', end: '2027-04-30' }]); // 61 days
  assert.equal(s.M9.projectedEnd, '2028-01-28');
  assert.equal(s.M10.projectedStart, '2028-01-29');
  assert.equal(s.M10.shiftDays, 26);
});

test('overlapping busy periods are counted once', () => {
  const periods = [{ start: '2027-03-08', end: '2027-03-14' }, { start: '2027-03-12', end: '2027-03-20' }];
  assert.deepEqual(S.mergePeriods(periods), [{ start: '2027-03-08', end: '2027-03-20' }]);
  const s = run(periods);
  assert.equal(s.M3.busyDays, 13);
  assert.equal(s.M3.shiftDays, 13);
  assert.equal(s.M3.projectedEnd, '2027-04-17');
});

test('busy period before plan start has no effect', () => {
  const s = run([{ start: '2026-11-01', end: '2026-12-20' }]);
  for (const [id, [start, end]] of Object.entries(EXPECTED)) {
    assert.equal(s[id].projectedStart, start);
    assert.equal(s[id].projectedEnd, end);
  }
});

test('block starting inside a busy period starts the day after it', () => {
  const s = run([{ start: '2027-01-25', end: '2027-01-31' }]);
  assert.equal(s.M1.projectedEnd, '2027-01-24');
  assert.equal(s.M2.projectedStart, '2027-02-01');
  assert.equal(s.M2.projectedEnd, '2027-03-07');
  assert.equal(s.M2.busyDays, 0);
  assert.equal(s.M2.shiftDays, 7);
});

test('busy period spanning a block end pushes the end past the period', () => {
  const s = run([{ start: '2027-01-20', end: '2027-01-31' }]);
  // 30 free days to 2027-01-19, then 5 more after the period.
  assert.equal(s.M1.projectedEnd, '2027-02-05');
  assert.equal(s.M1.busyDays, 12);
  assert.equal(s.M2.projectedStart, '2027-02-06');
});

test('notBefore anchor respected in the planned chain', () => {
  const blocks = [
    { id: 'A', lane: 'X', weeks: 1 },
    { id: 'B', lane: 'X', weeks: 1, notBefore: '2027-02-01' },
    { id: 'C', lane: 'X', weeks: 1, notBefore: '2026-01-01' } // anchor in the past: ignored
  ];
  const s = byId(S.computeLaneSchedule(blocks, '2027-01-04', []));
  assert.equal(s.A.plannedEnd, '2027-01-10');
  assert.equal(s.B.plannedStart, '2027-02-01');
  assert.equal(s.C.plannedStart, '2027-02-08');
});

test('actual end of a finished block overrides the projection', () => {
  const s = run([], { M1: '2027-01-17' });
  assert.equal(s.M1.projectedEnd, '2027-01-17');
  assert.equal(s.M1.shiftDays, -7);
  assert.equal(s.M2.projectedStart, '2027-01-18');
});

test('hard deadlines are unchanged by shifts; conflicts fire when a block passes its deadline', () => {
  const before = JSON.parse(JSON.stringify(data.deadlines));
  const sched = S.computeSchedule(data.blocks, START, [{ start: '2027-03-01', end: '2027-05-09' }]); // 70 days
  assert.deepEqual(data.deadlines, before);
  const c = S.deadlineConflicts(sched, data.deadlines);
  const m5 = c.find((x) => x.blockId === 'M5' && x.deadlineId === 'QF27');
  assert.ok(m5, 'M5 conflicts with QF27');
  assert.equal(m5.deadlineDate, '2027-08-22');
  assert.equal(m5.projectedEnd, '2027-08-29');
  assert.equal(m5.daysLate, 7);
});

test('blockStatus and daysLeft', () => {
  const e = { projectedStart: '2027-01-25', projectedEnd: '2027-02-28' };
  assert.equal(S.blockStatus(e, '2027-01-24', false), 'upcoming');
  assert.equal(S.blockStatus(e, '2027-01-25', false), 'current');
  assert.equal(S.blockStatus(e, '2027-02-28', false), 'current');
  assert.equal(S.blockStatus(e, '2027-03-01', false), 'overdue');
  assert.equal(S.blockStatus(e, '2027-03-01', true), 'done');
  assert.equal(S.daysLeft(e, '2027-02-27'), 1);
  assert.equal(S.daysLeft(e, '2027-03-02'), -2);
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
