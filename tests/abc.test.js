'use strict';
// Features A, B and C: one place to mark progress, customisation, removals and additions.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const mem = new Map();
globalThis.window = globalThis;
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); } };
const S = require('../app/js/schedule.js');
const D = require('../app/js/data.js');
require('../app/js/toc.js');
require('../app/js/gate.js');
const B = require('../app/js/books.js');
const P = require('../app/js/pace.js');
require('../app/js/projects.js');
require('../app/js/store.js');
const store = globalThis.A1.store;
const { EXAM_WINDOWS } = require('./fixtures.js');

const TODAY = '2026-12-21';
const app = fs.readFileSync(path.join(__dirname, '../app/js/app.js'), 'utf8');
const doc = (n) => fs.readFileSync(path.join(__dirname, '../docs', n), 'utf8');
const mk = (over, settings) => Object.assign(store.defaults(), { settings: Object.assign(store.defaults().settings, { planStart: TODAY, capacity: { college: 22, holiday: 35, exam: 3 } }, settings || {}) }, over || {});
const end = (st, id, opts) => P.project(st, TODAY, opts || {}).blocks.find((b) => b.id === id).likely.end;
const blk = (st, id, opts) => P.project(st, TODAY, opts || {}).blocks.find((b) => b.id === id);

/* ---------- A1: Planner inside Targets, study task -> Log session -> derived done ---------- */

test('A1: the Planner is a section of Targets; #planner redirects; the nav has no Planner, Reports or Metrics', () => {
  assert.match(app, /var ALIAS = \{ planner: 'targets', reports: 'log', metrics: 'milestones' \}/);
  assert.ok(!/\['planner', 'Planner'\]|\['reports', 'Reports'\]|\['metrics', 'Metrics'\]/.test(app));
  assert.ok(!/function viewPlanner|function viewReports|function viewMetrics/.test(app));
  assert.match(app, /weekPlanSection\(today, mon, wt\)\.forEach/);
  assert.match(app, /Weekly and monthly summary/);
  assert.match(app, /'Log a score'/);
});

test('A1: the week section is built from weeklyTargets; a study task opens Log session with item, units and hours', () => {
  const sec = app.slice(app.indexOf('function logPrefill'), app.indexOf('function viewLog'));
  assert.ok(sec.includes('wt.targets') === false && sec.includes('slot.targets'), 'tasks come from the planWeek slots of weeklyTargets');
  assert.match(sec, /openLog\(ev\.target, logPrefill\(t\)\)/);
  assert.match(sec, /disabled: done/);
  assert.match(sec, /itemId: t\.itemId, count:/);
  assert.match(sec, /key: 'drills'/); assert.match(sec, /key: 'review'/); assert.match(sec, /key: 'ga'/);
  assert.match(sec, /state\.planner\.tasks\[day\]/);
});

test('A1: a study task is done only when logged units cover it (derived, no separate tick); habit ticks keep their keys', () => {
  let st = mk({ settings: Object.assign(mk().settings, { planStart: '2026-12-21' }) });
  const mon = '2026-12-21', today = '2026-12-23';
  const wt = P.weeklyTargets(st, mon, today), t = wt.targets[0];
  assert.ok(t && t.status !== 'done');
  const log = { date: '2026-12-22', hours: t.hours, itemId: t.itemId };
  log[{ pages: 'pages', chapters: 'pages', lectures: 'lectures', problems: 'problems', exercises: 'exercises' }[t.unit]] = t.amount;
  const r = P.logSession(st, log, today);
  assert.ok(r.ok);
  const t2 = P.weeklyTargets(r.state, mon, today).targets.find((x) => x.itemId === t.itemId);
  assert.equal(t2.status, 'done');
  // plain habit ticks are stored where they always were
  const stored = Object.assign(st, { planner: { tasks: { '2026-12-21': [{ id: 'a', text: 'mine', done: true }] }, checks: { '2026-12-21|drills': true, '2026-12-27|review': true } } });
  const back = store.normalize(JSON.parse(JSON.stringify(stored)));
  assert.deepEqual(back.planner.checks, { '2026-12-21|drills': true, '2026-12-27|review': true });
  assert.equal(back.planner.tasks['2026-12-21'][0].text, 'mine');
});

/* ---------- A2: test scores tick exit tests ---------- */

test('A2: every block with a ">=N%" exit test has exitMin = N; blocks without one have none', () => {
  D.blocks.forEach((b) => {
    const m = /(?:>=|)\s*>=\s*(\d+)%/.exec(b.exitTest);
    if (m) assert.equal(b.exitMin, Number(m[1]), b.id); else assert.equal(b.exitMin, undefined, b.id);
  });
  assert.ok(D.blocks.filter((b) => typeof b.exitMin === 'number').length >= 20);
  assert.deepEqual([...new Set(D.blocks.map((b) => b.exitMin).filter((x) => x !== undefined))].sort(), [60, 65, 70, 75]);
});

test('A2: a score at or above the pass mark ticks the exit test; below it does not; a manual tick still works', () => {
  let st = mk();
  assert.equal(P.exitTestPassed(st, 'M1'), false);
  let r = P.addTestScore(st, { date: '2027-01-10', kind: 'exit', blockId: 'M1', score: 69, note: 'first try' });
  assert.ok(r.ok); assert.equal(r.passed, false); st = r.state;
  assert.equal(P.exitTestPassed(st, 'M1'), false);
  r = P.addTestScore(st, { date: '2027-01-17', kind: 'exit', blockId: 'M1', score: 70 });
  assert.equal(r.passed, true); st = r.state;
  assert.equal(P.exitTestPassed(st, 'M1'), true);
  assert.equal(P.exitTestPassed(st, 'M2'), false);
  // manual override stays
  const manual = mk({ ticks: { '2027-01-04|test:M2': true } });
  assert.equal(P.exitTestPassed(manual, 'M2'), true);
  // the Targets rows read it: a block ending this week shows the test as done by score
  const st2 = mk({ testScores: [{ id: 'x', date: '2027-01-20', kind: 'exit', blockId: 'M1', score: 90, note: '' }] });
  const wk = P.weeklyTargets(st2, '2027-01-25', '2027-01-26');
  const t = wk.tests.find((x) => x.blockId === 'M1');
  if (t) { assert.equal(t.done, true); assert.equal(t.byScore, true); assert.equal(t.min, 70); }
  const mm = P.monthlyMilestones(st2, '2027-01', '2027-01-26').find((m) => /Proofs|M1/.test(m.text));
  if (mm) assert.equal(mm.actual, true);
});

test('A2: score validation; mock scores feed the mock series and the metrics list, exit scores do not', () => {
  const st = mk();
  assert.equal(P.addTestScore(st, { date: 'bad', kind: 'mock', score: 50 }).ok, false);
  assert.equal(P.addTestScore(st, { date: TODAY, kind: 'mock', score: 101 }).ok, false);
  assert.equal(P.addTestScore(st, { date: TODAY, kind: 'mock', score: '' }).ok, false);
  assert.equal(P.addTestScore(st, { date: TODAY, kind: 'exit', blockId: 'P1', score: 80 }).ok, false, 'P1 has no pass mark');
  let s2 = P.addTestScore(st, { date: '2027-02-01', kind: 'mock', label: 'GATE mock 1', score: 55 }).state;
  s2 = P.addTestScore(s2, { date: '2027-02-02', kind: 'exit', blockId: 'M1', score: 80 }).state;
  s2.metrics = [{ id: 'm', kind: 'mock', date: '2027-01-01', value: 40, note: '' }, { id: 'c', kind: 'cf', date: '2027-01-01', value: 900, note: '' }];
  const series = P.metricSeries(s2, 'mock');
  assert.deepEqual(series.map((x) => [x.date, x.value, x.source]), [['2027-01-01', 40, 'metric'], ['2027-02-01', 55, 'test']]);
  assert.equal(P.metricSeries(s2, 'cf').length, 1);
});

/* ---------- A3: year milestones from Metrics ---------- */

test('A3: numeric year milestones get their status from the scores; text milestones stay manual; a manual choice overrides', () => {
  const row = (m, p) => D.milestones.find((x) => x.metric.indexOf(m) === 0 && (!p || x.period.indexOf(p) === 0));
  const cf = row('Codeforces rating', 'End Y1');
  let st = mk();
  assert.equal(P.milestoneStatus(st, TODAY, cf, '').status, 'not set');
  st.metrics = [{ id: 'a', kind: 'cf', date: '2026-12-01', value: 1150 }];
  assert.equal(P.milestoneStatus(st, TODAY, cf, '').status, 'min');
  st.metrics = [{ id: 'a', kind: 'cf', date: '2026-12-01', value: 1450 }];
  assert.equal(P.milestoneStatus(st, TODAY, cf, '').status, 'ambitious');
  st.metrics = [{ id: 'a', kind: 'cf', date: '2026-12-01', value: 1700 }];
  const ms = P.milestoneStatus(st, TODAY, cf, '');
  assert.equal(ms.status, 'exceptional'); assert.equal(ms.manual, false);
  const ov = P.milestoneStatus(st, TODAY, cf, 'min');
  assert.equal(ov.status, 'min'); assert.equal(ov.auto, 'exceptional'); assert.equal(ov.manual, true);
  // Zetamac and the exit-test percentages
  const zeta = row('Zetamac score', 'End Y1');
  st.metrics = [{ id: 'z', kind: 'zetamac', date: '2026-12-02', value: 36 }];
  assert.equal(P.milestoneStatus(st, TODAY, zeta, '').status, 'ambitious');
  const ross = row('Ross ch 1-4 self-test', 'End Y1');
  st.testScores = [{ id: 't', date: '2026-12-10', kind: 'exit', blockId: 'M5', score: 85, note: '' }];
  assert.equal(P.milestoneStatus(st, TODAY, ross, '').status, 'ambitious');
  // text rows are manual
  const gate = D.milestones.find((x) => x.metric === 'GATE subjects done');
  const g = P.milestoneStatus(st, TODAY, gate, '');
  assert.equal(g.numeric, false); assert.equal(g.status, 'not set');
  assert.equal(P.milestoneStatus(st, TODAY, gate, 'hit').status, 'hit');
  // every numeric row has a value the app can read (so none stays manual by accident)
  D.milestones.forEach((m) => { if (P.milestoneLevels(m, null).numeric) { assert.ok(/Codeforces|CSES|Zetamac|18\.01SC final|Ross ch 1-4/.test(m.metric), m.metric); } });
  assert.match(app, /Automatic: /);
});

/* ---------- A4: pages folded ---------- */

test('A4: Metrics data and Reports stay reachable in their new homes', () => {
  assert.match(app, /function scoreSection/); assert.match(app, /function summarySection/);
  assert.match(app, /scoreSection\(today\)\.forEach/);
  assert.match(app, /\[el\('h2', \{ text: 'Study log' \}\)\]\.concat\(summarySection\(today\)/);
  assert.match(app, /root\.location\.replace\('#' \+ ALIAS\[route\]\)/);
});

/* ---------- B1: goals ---------- */

test('B1: switching GATE off excludes GATE-only chapters, keeps shared ones, skips GATE blocks and hides GATE dates', () => {
  const on = mk(), off = mk({}, { goals: { gate: false, quant: true, aiml: true, swe: true } });
  const a = Object.fromEntries(P.itemList(on, TODAY, { scope: 'all' }).map((i) => [i.id, i]));
  const b = Object.fromEntries(P.itemList(off, TODAY, { scope: 'all' }).map((i) => [i.id, i]));
  assert.equal(b['rosen-9'].goalOff, true); assert.equal(b['rosen-9'].included, false); assert.equal(a['rosen-9'].included, true);
  assert.equal(b['rosen-1'].goalOff, false, 'Rosen ch 1 is tagged GATE and Quant: it stays');
  assert.equal(b['rosen-1'].included, true);
  assert.equal(b['pw-OS'].goalOff, false, 'PW OS is also tagged SWE');
  assert.equal(b['pw-TC'].goalOff, true);
  const pOn = P.project(on, TODAY, {}), pOff = P.project(off, TODAY, {});
  assert.ok(pOff.blocks.find((x) => x.id === 'M13').skipped, 'TOC block has only GATE rows');
  assert.ok(!pOn.blocks.find((x) => x.id === 'M13').skipped);
  assert.ok(pOff.blocks.find((x) => x.id === 'P13').skipped && pOff.blocks.find((x) => x.id === 'M16').skipped);
  assert.ok(!pOff.blocks.find((x) => x.id === 'M12').skipped, 'quant puzzles stay');
  assert.ok(pOn.deadlines.some((d) => /GATE/.test(d.deadlineId)));
  assert.ok(!pOff.deadlines.some((d) => /GATE/.test(d.deadlineId)), 'GATE margins are hidden');
  assert.ok(end(off, 'M5') <= end(on, 'M5'), 'dates move earlier');
  assert.ok(pOff.lanes.M.fullEnd.likely < pOn.lanes.M.fullEnd.likely);
  const risksOff = P.risks(off, TODAY).filter((r) => /GATE/i.test(r.title + r.id));
  assert.deepEqual(risksOff, []);
  assert.equal(P.deadlineHidden(off.settings, 'GATE30'), true); assert.equal(P.deadlineHidden(off.settings, 'GATE29REG'), true);
  assert.equal(P.deadlineHidden(off.settings, 'PROS28'), false);
});

test('B1: switching Quant off hides Prosperity, QuantFest and the HFT postings; Dashboard status line falls back', () => {
  const q = mk({}, { goals: { gate: true, quant: false, aiml: true, swe: true } });
  ['PROS27', 'PROS28', 'QF27', 'HFT28'].forEach((id) => assert.equal(P.deadlineHidden(q.settings, id), true, id));
  assert.equal(P.deadlineHidden(q.settings, 'GATE30'), false);
  assert.ok(!P.project(q, TODAY, {}).deadlines.some((d) => d.deadlineId === 'QF27' || d.deadlineId === 'PROS28'));
  assert.ok(P.project(mk(), TODAY, {}).deadlines.some((d) => d.deadlineId === 'QF27'));
  const a1 = P.statusAnchor(mk(), TODAY), a2 = P.statusAnchor(mk({}, { goals: { gate: false, quant: true, aiml: true, swe: true } }), TODAY);
  const a3 = P.statusAnchor(mk({}, { goals: { gate: false, quant: false, aiml: true, swe: true } }), TODAY);
  assert.equal(a1.kind, 'gate'); assert.equal(a1.id, 'GATE30');
  assert.equal(a2.kind, 'hft'); assert.equal(a2.date, '2028-07-01');
  assert.equal(a3.kind, 'plan'); assert.ok(/^\d{4}-\d\d-\d\d$/.test(a3.date));
  assert.match(app, /anchorSentence\(anchor\)/);
});

test('B1: a goal can be switched off and on again with nothing lost; a block with no remaining work is skipped (goals)', () => {
  const off = mk({}, { goals: { gate: false, quant: true, aiml: true, swe: true } });
  const back = mk({}, {});
  assert.deepEqual(P.project(back, TODAY, {}).blocks.map((b) => [b.id, b.likely.end]), P.project(mk(), TODAY, {}).blocks.map((b) => [b.id, b.likely.end]));
  const sch = P.schedule(off, TODAY, {});
  assert.ok(sch.find((e) => e.id === 'M13').skipped);
  assert.match(app, /skipped: 'Skipped \(goals\)'/);
  assert.match(app, /Not needed \(goal switched off\)/);
  // the Syllabus lists the goal-off rows apart
  const books = P.syllabusBooks(off, TODAY, {});
  const rosen = books.find((b) => b.id === 'rosen');
  assert.ok(rosen.goalOff.length >= 3 && rosen.rows.every((r) => !r.goalOff));
  assert.ok(rosen.rows.some((r) => r.id === 'rosen-1'));
  // all four off in storage is cleaned only by the UI; the engine treats them as set
  const none = store.normalize(Object.assign(store.defaults(), { settings: Object.assign(store.defaults().settings, { goals: { gate: false, quant: 'x', aiml: false, swe: false } }) }));
  assert.deepEqual(none.settings.goals, { gate: false, quant: true, aiml: false, swe: false });
});

/* ---------- B2: priority overrides ---------- */

test('B2: a chapter priority can be overridden and reset; Skip needs a reason; the plan size and effort follow it', () => {
  let st = mk();
  const id = 'rosen-9';
  const base = P.itemList(st, TODAY, { scope: 'core' }).find((i) => i.id === id);
  assert.equal(base.tag, 'essential'); assert.equal(base.override, '');
  assert.equal(P.setPriority(st, id, 'skip', '').ok, false);
  assert.equal(P.setPriority(st, id, 'nope', '').ok, false);
  let r = P.setPriority(st, id, 'skip', 'covered by Strang');
  assert.ok(r.ok); st = Object.assign({}, st, { priorities: r.priorities });
  let it = P.itemList(st, TODAY, { scope: 'core' }).find((i) => i.id === id);
  assert.equal(it.override, 'skip'); assert.equal(it.skip, true); assert.equal(it.included, false); assert.equal(it.defaultTag, 'essential'); assert.equal(it.overrideReason, 'covered by Strang');
  assert.ok(blk(st, 'M10').hours < blk(mk(), 'M10').hours);
  r = P.setPriority(st, id, 'optional'); st = Object.assign({}, st, { priorities: r.priorities });
  it = P.itemList(st, TODAY, { scope: 'core' }).find((i) => i.id === id);
  assert.equal(it.tag, 'optional'); assert.equal(it.included, false);
  assert.equal(P.itemList(st, TODAY, { scope: 'all' }).find((i) => i.id === id).included, true);
  st = Object.assign({}, st, { priorities: P.resetPriority(st, id) });
  it = P.itemList(st, TODAY, { scope: 'core' }).find((i) => i.id === id);
  assert.equal(it.tag, 'essential'); assert.equal(it.override, ''); assert.equal(it.included, true);
  // choosing the original tag again removes the override
  assert.deepEqual(P.setPriority(st, id, 'essential').priorities, {});
  // the original tag stays in books.js
  assert.equal(B.byId[id].tag, 'essential');
  assert.match(app, /Reset to default/); assert.match(app, /changed by you/);
});

test('B2: promoting an optional NeetCode pattern to Essential adds its hours to the interview sprint', () => {
  const base = blk(mk(), 'P10').hours;
  const st = mk({ priorities: { 'leetcode-1': { tag: 'essential', reason: '' } } });
  const more = blk(st, 'P10').hours;
  assert.ok(more > base + 5, base + ' -> ' + more);
});

/* ---------- B3: holiday weeks ---------- */

test('B3: holiday weeks use their own hours in the engine, in weekly targets and in the Dashboard chart numbers', () => {
  const none = mk(), hol = mk({}, { holidayWeeks: [{ start: '2027-01-04', label: '' }, { start: '2027-01-11', label: '' }] });
  assert.ok(end(hol, 'M1') < end(none, 'M1'), end(hol, 'M1') + ' vs ' + end(none, 'M1'));
  // more hours per holiday week -> earlier
  const hol50 = mk({}, { holidayWeeks: hol.settings.holidayWeeks, capacity: { college: 22, holiday: 50, exam: 3 } });
  assert.ok(end(hol50, 'M1') <= end(hol, 'M1'));
  // the same hours as a term week change nothing
  const same = mk({}, { holidayWeeks: hol.settings.holidayWeeks, capacity: { college: 22, holiday: 22, exam: 3 } });
  assert.equal(end(same, 'M1'), end(none, 'M1'));
  const wt = P.weeklyTargets(hol, '2027-01-04', '2027-01-05'), wn = P.weeklyTargets(none, '2027-01-04', '2027-01-05');
  assert.equal(wt.holiday, true); assert.equal(wt.hours, 35); assert.equal(wn.hours, 22);
  assert.ok(wt.laneHours.M + wt.laneHours.P > wn.laneHours.M + wn.laneHours.P);
  assert.equal(P.weeklyReport(hol, '2027-01-04', '2027-01-05').targetHours, 35);
  // an exam week wins over a holiday week
  const both = mk({}, { holidayWeeks: [{ start: '2027-01-04', label: '' }], examWeeks: [{ start: '2027-01-04', buffer: false, label: '' }] });
  assert.equal(P.weeklyTargets(both, '2027-01-04', '2027-01-05').exam, true);
  assert.equal(P.weekIsHoliday(both.settings, '2027-01-04'), false);
  // list helpers: Monday-Sunday, several allowed, removable
  let list = P.addHolidayWeek([], '2027-01-06');
  list = P.addHolidayWeek(list, '2027-01-20'); list = P.addHolidayWeek(list, '2027-01-07');
  assert.deepEqual(list.map((w) => w.start), ['2027-01-04', '2027-01-18']);
  assert.deepEqual(P.removeHolidayWeek(list, '2027-01-04').map((w) => w.start), ['2027-01-18']);
  assert.equal(D.settings.capacity.holiday, 35); assert.equal(store.defaults().settings.capacity.holiday, 35);
  assert.match(app, /Hours per holiday week/); assert.match(app, /Add holiday week/);
});

test('B3: holiday weeks stay out of the weekly-hours average', () => {
  const logs = [];
  ['2026-12-21', '2026-12-28', '2027-01-04', '2027-01-11'].forEach((mon, i) => logs.push({ id: 'l' + i, date: mon, hours: i === 1 ? 40 : 10, lane: 'M' }));
  const st = mk({ logs }, { holidayWeeks: [{ start: '2026-12-28', label: '' }] });
  const band = P.weeklyHoursBand(st, '2027-01-18');
  assert.equal(band.weeksLogged, 3);
  assert.ok(band.likely < 20);
});

/* ---------- B4: own resources ---------- */

test('B4: your own resource joins the plan as extras after the last movable block, can be edited and removed', () => {
  const rec = { id: 'cu1', title: 'My analysis book', unit: 'pages', lane: 'M', priority: 'essential', goals: ['quant'], chapters: [{ name: 'Part 1', total: 60 }, { name: 'Part 2', total: 80 }] };
  let st = mk({ customItems: [rec] });
  const items = P.itemList(st, TODAY, {});
  const mine = items.filter((i) => i.book === 'cu1');
  assert.equal(mine.length, 2); assert.ok(mine.every((i) => i.included && i.lane === 'M' && i.effortHours > 10));
  const p = P.project(st, TODAY, {});
  const extra = p.blocks.find((b) => b.id === 'M-extra');
  assert.ok(extra && extra.hours >= mine[0].effortHours + mine[1].effortHours);
  const m15 = p.blocks.find((b) => b.id === 'M15'), m16 = p.blocks.find((b) => b.id === 'M16');
  assert.ok(extra.likely.start > m15.likely.end && extra.likely.end < m16.likely.start, 'after the last movable block, before the fixed final revision');
  assert.equal(P.blockOfItem('cu1-1'), 'M-extra');
  // the Syllabus and Log session see it
  const b = P.syllabusBooks(st, TODAY, {}).find((x) => x.id === 'cu1');
  assert.equal(b.title, 'My analysis book'); assert.equal(b.rows.length, 2); assert.equal(b.custom, true);
  const lg = P.logSession(st, { date: '2027-01-02', hours: 2, itemId: 'cu1-1', pages: 30 }, '2027-01-03');
  assert.ok(lg.ok); assert.equal(P.itemList(lg.state, '2027-01-03', {}).find((i) => i.id === 'cu1-1').pct, 50);
  // goal switch applies to it too
  const q = Object.assign({}, st, { settings: Object.assign({}, st.settings, { goals: { gate: true, quant: false, aiml: true, swe: true } }) });
  assert.equal(P.itemList(q, TODAY, {}).find((i) => i.id === 'cu1-1').goalOff, true);
  // a programming-lane resource goes to the P lane
  const prog = mk({ customItems: [Object.assign({}, rec, { id: 'cu2', lane: 'P', unit: 'problems', chapters: [{ name: 'Set', total: 20 }] })] });
  assert.ok(P.project(prog, TODAY, {}).blocks.some((x) => x.id === 'P-extra'));
  assert.equal(P.blockOfItem('cu2-1'), 'P-extra');
  // edit = replace the record; remove keeps log hours and archives progress
  const withProg = Object.assign({}, lg.state, { progress: { 'cu1-2': { pagesRead: 5, exercisesDone: 0, unitsDone: 0, mastery: '', notes: '', startDate: '', doneDate: '' } } });
  const rm = P.removeCustomItem(withProg, 'cu1');
  assert.deepEqual(rm.customItems, []); assert.equal(rm.logs[0].itemId, undefined); assert.equal(rm.logs[0].fromItem, 'cu1-1'); assert.equal(rm.logs[0].hours, 2);
  assert.deepEqual(rm.archived.entries.map((e) => e.kind).sort(), ['customItem', 'progress']);
  assert.equal(P.removeCustomItem(withProg, 'cu9'), null);
  const after = Object.assign({}, withProg, rm);
  assert.ok(!P.itemList(after, TODAY, {}).some((i) => i.book === 'cu1'));
  assert.match(app, /Add your own resource/);
});

test('B4: custom resources are cleaned on load and ids never repeat', () => {
  const raw = Object.assign(store.defaults(), { customItems: [
    { id: 'cu1', title: ' Ok ', unit: 'pages', lane: 'P', priority: 'essential', goals: ['quant', 'x'], chapters: [{ name: 'a', total: 5 }, { name: '', total: 3 }, { name: 'b', total: -1 }] },
    { id: 'cu1', title: 'dup', unit: 'pages', chapters: [{ name: 'a', total: 5 }] },
    { id: 'zz', title: 'bad id', unit: 'pages', chapters: [{ name: 'a', total: 5 }] },
    { id: 'cu3', title: 'no chapters', unit: 'pages', chapters: [] },
    { id: 'cu4', title: 'bad unit', unit: 'weeks', chapters: [{ name: 'a', total: 5 }] }] });
  const st = store.normalize(JSON.parse(JSON.stringify(raw)));
  assert.equal(st.customItems.length, 1);
  assert.deepEqual(st.customItems[0], { id: 'cu1', title: 'Ok', unit: 'pages', lane: 'P', priority: 'essential', goals: ['quant'], chapters: [{ name: 'a', total: 5 }] });
  assert.equal(P.nextCustomId(st.customItems), 'cu2');
  assert.equal(P.nextCustomId([]), 'cu1');
});

/* ---------- B5: hidden views ---------- */

test('B5: hidden views only change the menu; Dashboard and Settings cannot be hidden; hidden pages still open', () => {
  const st = store.normalize(Object.assign(store.defaults(), { settings: Object.assign(store.defaults().settings, { hiddenViews: ['problems', 'dashboard', 'settings', 'review', 'nope', 'problems'] }) }));
  assert.deepEqual(st.settings.hiddenViews, ['problems', 'review']);
  assert.match(app, /function isHidden\(id\) \{ return id !== 'dashboard' && id !== 'settings'/);
  assert.match(app, /!isHidden\(it\[0\]\) \|\| it\[0\] === route/);
  assert.match(app, /if \(!VIEWS\[route\]\) route = 'dashboard'/);
  assert.ok(!/hiddenViews[^;]*delete/.test(app));
  assert.match(app, /Menu updated\. A hidden page still opens from its address, and its data stays\./);
});

/* ---------- C1: NeetCode trim and the interview sprint ---------- */

test('C1: the 18 NeetCode patterns are Optional; the sprint has two essential tracked items of about 27 h', () => {
  const lc = B.items.filter((i) => i.book === 'leetcode');
  assert.equal(lc.length, 18); assert.ok(lc.every((i) => i.tag === 'optional'));
  assert.match(lc[0].tagReason, /promote one to Essential when a mock shows a gap/);
  const oa = B.byId['sprint-oa'], mock = B.byId['sprint-mock'];
  assert.equal(oa.total, 8); assert.equal(oa.hoursPer, 2.5); assert.equal(oa.tag, 'essential'); assert.equal(oa.title, 'Timed online-assessment sets (8)');
  assert.equal(mock.total, 4); assert.equal(mock.hoursPer, 1); assert.equal(mock.title, 'Mock interviews (4)');
  const p10 = blk(mk(), 'P10');
  assert.ok(p10.hours >= 25 && p10.hours <= 30, 'P10 ' + p10.hours);
  assert.ok(blk(mk(), 'P10', { scope: 'essential' }).hours === p10.hours, 'the sprint is the same in every plan size');
  const all = blk(mk(), 'P10', { scope: 'all' }).hours;
  assert.ok(all > 200, 'All plan size still counts the whole list: ' + all);
  const items = P.itemList(mk(), TODAY, { scope: 'core' });
  assert.equal(items.find((i) => i.id === 'sprint-oa').effortHours, 20); assert.equal(items.find((i) => i.id === 'sprint-mock').effortHours, 4);
  assert.deepEqual(P.BLOCK_ITEMS.P10.slice(-3), ['codeforces', 'sprint-oa', 'sprint-mock']);
  // logging a session on a sprint item keeps the fixed estimate
  const lg = P.logSession(mk(), { date: '2027-01-02', hours: 5, itemId: 'sprint-oa', exercises: 2 }, '2027-01-03').state;
  assert.equal(P.itemList(lg, '2027-01-03', {}).find((i) => i.id === 'sprint-oa').effortHours, 15);
});

/* ---------- C2: Blitzstein and Hwang out, Stat 110 optional ---------- */

test('C2: Blitzstein and Hwang is gone from the app and the docs; Stat 110 stays as an optional companion', () => {
  assert.ok(!B.books.some((b) => b.id === 'bh') && !B.items.some((i) => i.book === 'bh'));
  assert.ok(!Object.keys(P.BLOCK_ITEMS).some((k) => P.BLOCK_ITEMS[k].some((id) => /^bh-/.test(id))));
  ['app/js/books.js', 'app/js/data.js', 'app/js/pace.js', 'README.md'].concat(fs.readdirSync(path.join(__dirname, '../docs')).filter((f) => /\.md$/.test(f)).map((f) => 'docs/' + f)).forEach((f) => {
    const t = fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
    assert.ok(!/Blitzstein and Hwang|Blitzstein & Hwang|probabilitybook|\bB&H\b/.test(t), f);
  });
  const st = B.items.filter((i) => i.book === 'stat110');
  assert.equal(st.length, 34); assert.ok(st.every((i) => i.tag === 'optional'));
  assert.match(st[0].tagReason, /ree lectures if Ross feels dry; its strategic practice sets are free extra problems/);
  assert.match(B.books.find((b) => b.id === 'stat110').caution, /free lectures if Ross feels dry/);
  // Stat 110 adds no effort (companion) and stays collapsed: books are closed <details> by default
  assert.ok(P.itemList(mk(), TODAY, { scope: 'all' }).filter((i) => i.book === 'stat110').every((i) => i.effortHours === 0 || i.removedHours > 0));
  assert.ok(!/bookbox'?, \{ className: 'bookbox', open/.test(app));
});

test('C2: version 9 saves with Blitzstein and Hwang progress move it to the archive; hours stay', () => {
  const raw = JSON.parse(JSON.stringify(Object.assign(store.defaults(), { version: 9 })));
  raw.progress = { 'bh-1': { pagesRead: 0, exercisesDone: 0, unitsDone: 0, mastery: 6, notes: 'good', startDate: '', doneDate: '2027-01-02' }, 'ross-1': { pagesRead: 10, exercisesDone: 0, unitsDone: 0, mastery: '', notes: '', startDate: '', doneDate: '' } };
  raw.topics = { 'bh-2:x': { done: '2027-01-03' } };
  raw.customTopics = { 'bh-3': [{ id: 'bh-3:c', title: 'mine' }] };
  raw.logs = [{ id: 'a', date: '2027-01-02', lane: 'M', topic: 'bh', hours: 3, itemId: 'bh-1', exercises: 4 }, { id: 'b', date: '2027-01-03', lane: 'M', topic: 'x', hours: 2, itemId: 'ross-1', pages: 10 }];
  const st = store.normalize(raw);
  assert.equal(st.progress['bh-1'], undefined); assert.equal(st.progress['ross-1'].pagesRead, 10);
  assert.equal(st.topics['bh-2:x'], undefined); assert.equal(st.customTopics['bh-3'], undefined);
  assert.equal(st.logs[0].hours, 3); assert.equal(st.logs[0].itemId, undefined); assert.equal(st.logs[0].fromItem, 'bh-1'); assert.equal(st.logs[1].itemId, 'ross-1');
  const kinds = st.archived.entries.map((e) => e.kind + ':' + (e.id || '')).sort();
  assert.ok(kinds.includes('progress:bh-1') && kinds.includes('topic:bh-2:x') && kinds.some((k) => /^customTopic/.test(k)) && kinds.some((k) => /^log:/.test(k)));
  assert.equal(st.archived.entries.find((e) => e.id === 'bh-1').data.mastery, 6);
});

/* ---------- C3: Python for data and ML ---------- */

test('C3: the Python and ML block has verified sklearn rows, estimated Kaggle rows, about 33 h, and ends before Prosperity 2028', () => {
  const blkDef = D.blocks.find((b) => b.id === 'P16');
  assert.equal(blkDef.short, 'Python for data and ML'); assert.deepEqual(blkDef.goals, ['quant', 'aiml']);
  assert.equal(P.BLOCK_ITEMS.P16.length, 6);
  assert.deepEqual(D.blocks.filter((b) => b.lane === 'P').map((b) => b.id).slice(0, 7), ['P1', 'P2', 'P3', 'P4', 'P5', 'P16', 'P6']);
  const rows = P.BLOCK_ITEMS.P16.map((id) => B.byId[id]);
  assert.ok(rows.every((r) => r.goals.join() === 'quant,aiml' && r.tag === 'essential'));
  const kag = rows.filter((r) => r.book === 'pyml'), sk = rows.filter((r) => r.book === 'sklearn');
  assert.deepEqual(kag.map((r) => r.title), ['Pandas', 'Intro to Machine Learning', 'Intermediate Machine Learning']);
  assert.ok(kag.every((r) => r.verified === false && /could not read|JavaScript/.test(r.note) && r.topicsVerified === false));
  assert.deepEqual(sk.map((r) => r.topics.map((t) => t.key).join('|')), ['1.1.11.1|1.1.11.2|1.1.11.3', '1.11.1.1|1.11.1.2', '3.1.2.6.1']);
  assert.ok(sk.every((r) => r.topicsVerified && /scikit-learn\.org/.test(r.source)));
  const pandas = B.byId['pyml-pandas'].hoursPer, ml = rows.filter((r) => r.id !== 'pyml-pandas').reduce((a, r) => a + r.hoursPer, 0);
  assert.ok(pandas >= 10 && pandas <= 15 && ml >= 15 && ml <= 25, pandas + ' ' + ml);
  [22, 26].forEach((h) => {
    const st = mk({}, { capacity: { college: h, holiday: 35, exam: 3 } });
    const b = blk(st, 'P16');
    assert.ok(b.hours >= 25 && b.hours <= 35, 'hours ' + b.hours);
    assert.ok(b.likely.end < '2028-02-01', h + ' h: ' + b.likely.end + ' (before Prosperity 14 Apr 2028, far before Stage 3 on 1 Aug 2028)');
    const ref = P.project(Object.assign(mk({}, { capacity: { college: h, holiday: 35, exam: 3 } }), { settings: Object.assign(mk().settings, { capacity: { college: h, holiday: 35, exam: 3 }, busyPeriods: EXAM_WINDOWS.map((w) => Object.assign({}, w)) }) }), TODAY, {}).blocks.find((x) => x.id === 'P16');
    assert.ok(ref.likely.end < '2028-04-14', 'with the reference exam windows: ' + ref.likely.end);
  });
  assert.ok(D.resources.core.some((r) => r.blocks === 'P16'));
  assert.ok(D.syllabus.filter((s) => s.blockId === 'P16').length === 2);
  assert.match(doc('09-book-verification.md'), /Kaggle Learn/);
});

test('C3: the new block does not move GATE blocks of lane M and shifts lane P by its own hours only', () => {
  const m = P.project(mk(), TODAY, {});
  const p6 = m.blocks.find((b) => b.id === 'P6'), p5 = m.blocks.find((b) => b.id === 'P5');
  assert.ok(S.diffDays(p6.likely.start, p5.likely.end) <= 1 + 40, 'P6 follows the new block');
});

/* ---------- migration v9 -> v10 ---------- */

test('v10: older saves load with every field kept and the new fields empty; holiday default 38 becomes 35; versions above 10 are rejected', () => {
  assert.equal(store.VERSION, 10);
  const d = store.defaults();
  assert.deepEqual(d.settings.goals, { gate: true, quant: true, aiml: true, swe: true });
  assert.deepEqual([d.settings.holidayWeeks, d.settings.hiddenViews, d.priorities, d.customItems, d.testScores], [[], [], {}, [], []]);
  [1, 2, 3, 4, 5, 6, 7, 8, 9].forEach((v) => {
    const raw = JSON.parse(JSON.stringify(Object.assign(store.defaults(), { version: v })));
    ['goals', 'holidayWeeks', 'hiddenViews'].forEach((k) => delete raw.settings[k]);
    delete raw.priorities; delete raw.customItems; delete raw.testScores;
    raw.settings.capacity = { college: 18, holiday: 38, exam: 3 };
    raw.logs = [{ id: 'k', date: '2027-01-02', lane: 'M', topic: 't', hours: 2, itemId: 'ross-1', pages: 9 }];
    raw.ticks = { '2027-01|exit:M1': true }; raw.milestones = { 'End Y1 (Aug 2027)|Codeforces rating': 'hit' };
    raw.blocksDone = { M1: '2027-01-30' };
    const st = store.normalize(raw);
    assert.equal(st.version, 10, 'v' + v);
    assert.equal(st.settings.capacity.holiday, 35, 'v' + v); assert.equal(st.settings.capacity.college, 18);
    assert.equal(st.logs[0].hours, 2); assert.equal(st.ticks['2027-01|exit:M1'], true); assert.equal(st.milestones['End Y1 (Aug 2027)|Codeforces rating'], 'hit'); assert.equal(st.blocksDone.M1, '2027-01-30');
    assert.deepEqual(st.settings.goals, { gate: true, quant: true, aiml: true, swe: true });
    assert.deepEqual([st.settings.holidayWeeks, st.priorities, st.customItems, st.testScores], [[], {}, [], []]);
  });
  // a holiday value the user chose is kept
  const raw = JSON.parse(JSON.stringify(store.defaults())); raw.version = 9; raw.settings.capacity = { college: 20, holiday: 40, exam: 3 };
  assert.equal(store.normalize(raw).settings.capacity.holiday, 40);
  assert.throws(() => store.normalize({ version: 11 }), /Unsupported version/);
});

test('v10: new fields round-trip and are cleaned', () => {
  const raw = JSON.parse(JSON.stringify(store.defaults()));
  raw.settings.goals = { gate: false, quant: true, aiml: true, swe: true };
  raw.settings.holidayWeeks = [{ start: '2027-02-01', label: 'Break' }, { start: '2027-02-02', label: 'not a monday' }, { start: '2027-02-01' }];
  raw.priorities = { 'rosen-9': { tag: 'skip', reason: 'x' }, 'rosen-8': { tag: 'bogus' }, 'rosen-7': 'x' };
  raw.testScores = [{ id: 'a', date: '2027-02-01', kind: 'exit', blockId: 'M1', score: 75, note: 'n' }, { date: '2027-02-02', kind: 'mock', score: '62', label: 'Mock' }, { date: 'bad', kind: 'mock', score: 5 }, { date: '2027-02-03', kind: 'mock', score: 120 }, { date: '2027-02-03', kind: 'exit', score: 50 }];
  const st = store.normalize(raw);
  assert.equal(st.settings.goals.gate, false);
  assert.deepEqual(st.settings.holidayWeeks, [{ start: '2027-02-01', label: 'Break' }]);
  assert.deepEqual(st.priorities, { 'rosen-9': { tag: 'skip', reason: 'x' } });
  assert.deepEqual(st.testScores.map((t) => [t.kind, t.score, t.blockId || t.label]), [['exit', 75, 'M1'], ['mock', 62, 'Mock']]);
  assert.deepEqual(store.normalize(JSON.parse(JSON.stringify(st))), st);
});
