'use strict';
// Projects: the order-book lab is tracked apart from the study lanes (docs/11-projects.md).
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
require('../app/js/books.js');
const P = require('../app/js/pace.js');
const PJ = require('../app/js/projects.js');
require('../app/js/store.js');
const store = globalThis.A1.store;
const { EXAM_WINDOWS } = require('./fixtures.js');

const doc = (f) => fs.readFileSync(path.join(__dirname, '..', 'docs', f), 'utf8');
const PR = D.projects;
const TODAY = '2026-12-21';
const mk = (over) => {
  const st = store.defaults();
  st.settings.capacity.college = 22;
  st.settings.planStart = '2026-12-21';
  return Object.assign(st, over || {});
};

test('lanes contain no project blocks, syllabus rows or project milestones', () => {
  const ids = D.blocks.map((b) => b.id);
  for (const gone of ['P7', 'P14']) {
    assert.ok(!ids.includes(gone), gone);
    assert.equal(P.BLOCK_ITEMS[gone], undefined, gone + ' items');
    assert.ok(!D.syllabus.some((s) => s.blockId === gone), gone + ' syllabus');
  }
  for (const gone of ['P7-a', 'P11-b', 'P14-a']) assert.ok(!D.syllabus.some((s) => s.id === gone), gone);
  const p11 = D.blocks.find((b) => b.id === 'P11');
  assert.equal(p11.title, 'GATE OS');
  assert.equal(p11.weeks, 5);
  assert.ok(!/\bprojects?\b/i.test(JSON.stringify(D.blocks.concat(D.syllabus))), 'no project wording left in blocks or syllabus');
  assert.ok(!D.blocks.some((b) => (b.dependsDeadline || []).includes('HFT28')), 'no study block feeds HFT28');
  assert.ok(!D.milestones.some((m) => /^Project 1/.test(m.metric)));
  assert.deepEqual(D.blocks.filter((b) => b.lane === 'P').map((b) => b.id), ['P1', 'P2', 'P3', 'P4', 'P5', 'P16', 'P6', 'P8', 'P9', 'P10', 'P11', 'P12', 'P13', 'P15']);
});

test('lane P sequence and fixed deadlines (docs/01)', () => {
  const run = (target) => Object.fromEntries(P.project(mk({ settings: Object.assign(mk().settings, { gateTarget: target }) }), TODAY, {}).blocks.map((b) => [b.id, b]));
  const s29 = run(2029), s30 = run(2030);
  // Fixed anchors stay fixed in both layouts: the final revision and mocks, and interview prep.
  assert.ok(s29.P13.likely.start >= '2028-12-21', 'GATE 2029 layout: P13 not before 21 Dec 2028');
  assert.deepEqual([s30.P13.likely.start, s30.P13.likely.end], ['2029-12-21', '2030-01-17']);
  assert.equal(s30.P15.likely.start, '2029-08-01');
  assert.equal(s29.P15.likely.start, '2029-08-01');
  // Order in lane P: content first, then the post blocks of the layout.
  const laneOrder = (t) => D.blocksFor(t).filter((b) => b.lane === 'P').map((b) => b.id).join(' ');
  assert.equal(laneOrder(2029), 'P1 P2 P3 P4 P5 P16 P6 P8 P9 P10 P11 P12 P13 P15');
  assert.equal(laneOrder(2030), 'P1 P2 P3 P4 P5 P16 P6 P8 P9 P10 P11 P12 P15 P13');
  for (const id of ['P6', 'P8', 'P9', 'P10', 'P11', 'P12']) assert.ok(s30[id].likely.end < s30.P13.likely.start, id);
  assert.equal(D.deadlines.find((d) => d.id === 'GATE29').date, '2029-02-03');
  assert.equal(D.deadlines.find((d) => d.id === 'GATE30').date, '2030-02-02');
  assert.equal(D.deadlines.find((d) => d.id === 'HFT28').date, '2028-07-01');
});

test('the learncpp chapters of the project are not study effort', () => {
  const items = P.itemList(mk(), TODAY, { scope: 'all' });
  for (const id of PR.learnItems) {
    const it = items.find((i) => i.id === id);
    assert.ok(it, id);
    assert.equal(it.included, false, id);
    assert.equal(it.project, true, id);
    assert.equal(P.blockOfItem(id), 'PROJECT');
  }
  const rows = P.syllabusBooks(mk(), TODAY).find((b) => b.id === 'learncpp').rows.filter((r) => PR.learnItems.includes(r.id));
  assert.ok(rows.length > 0 && rows.every((r) => /Projects, Stage 1/.test(r.when)));
});

test('Projects data: 6 stages with consistent dates, hours and capacity', () => {
  assert.equal(PR.stages.length, 6);
  assert.deepEqual(PR.stages.map((s) => s.id), ['S0', 'S1', 'S2', 'S3', 'S4', 'S5']);
  for (const s of PR.stages) {
    assert.ok(S.isISO(s.start) && S.isISO(s.end) && s.start < s.end, s.id);
    assert.ok(s.hoursMin > 0 && s.hoursMin <= s.hoursMax, s.id);
    assert.ok(s.items.length >= 3 && new Set(s.items.map((i) => i.key)).size === s.items.length, s.id + ' items');
    for (const k of ['learn', 'interview', 'measure', 'mistakes']) assert.ok(Array.isArray(s[k]) && s[k].length > 0, s.id + ' ' + k);
    assert.ok(s.when && s.deliverable && s.name && s.short.length <= 20, s.id);
  }
  // Stages after Stage 1 follow each other; Stage 0 and 1 share a window.
  assert.equal(PR.stages[0].start, PR.stages[1].start);
  assert.equal(PR.stages[0].end, PR.stages[1].end);
  for (let i = 2; i < 6; i++) assert.ok(PR.stages[i].start > PR.stages[i - 1].end, PR.stages[i].id + ' after ' + PR.stages[i - 1].id);
  assert.ok(PR.stages[0].start.startsWith('2027-09'));
  assert.equal(PR.stages[2].end, '2028-06-30', 'Stage 2 ships by end Jun 2028');
  assert.ok(PR.stages[3].start.startsWith('2028-08'));
  assert.ok(PR.stages[4].start > D.deadlines.find((d) => d.id === 'GATE29').date, 'Stage 4 starts after GATE 2029');
  // At the default hours each window can hold its stage (Stage 0 and 1 share theirs).
  const weeks = (a, b) => (S.diffDays(b, a) + 1) / 7;
  assert.ok(weeks(PR.stages[0].start, PR.stages[0].end) * PR.hoursPerWeek >= PR.stages[0].hoursMax + PR.stages[1].hoursMax);
  for (let i = 2; i < 6; i++) assert.ok(weeks(PR.stages[i].start, PR.stages[i].end) * PR.hoursPerWeek >= PR.stages[i].hoursMax - 0.01, PR.stages[i].id);
  assert.equal(PR.hoursPerWeek, 5);
  assert.equal(PR.extensions.length, 2);
});

test('all nine mistakes are listed, each inside the notes of the stages it names', () => {
  assert.equal(PR.mistakes.length, 9);
  const want = ['look-ahead bias', 'random time-series splits', 'ignoring costs', 'claiming profitable hft', 'debug-build latency', 'timing that includes i/o', 'single-run numbers', 'tutorial copies', 'starting every stage and finishing none'];
  assert.deepEqual(PR.mistakes.map((m) => m.tag.toLowerCase()), want);
  for (const m of PR.mistakes) {
    for (const id of m.stages) assert.ok(PJ.stageById(id).mistakes.some((t) => t.toLowerCase().startsWith(m.tag.toLowerCase())), m.tag + ' in ' + id);
  }
  assert.match(PR.honestNote, /without Stage 3/i);
});

test('docs/11 stage table matches the Projects data', () => {
  const text = doc('11-projects.md');
  const rows = text.split('\n').filter((l) => /^\| S\d \|/.test(l)).slice(0, 6).map((l) => l.split('|').slice(1, -1).map((c) => c.trim()));
  assert.equal(rows.length, 6);
  rows.forEach(([id, name, when, window, hours], i) => {
    const s = PR.stages[i];
    assert.equal(id, s.id);
    assert.equal(name, s.name);
    assert.equal(when, s.when.replace(/ - /g, ' - ').replace('Aug 2028 onward (3rd year, alongside college ML)', 'Aug 2028 onward'));
    assert.equal(window, s.start + ' to ' + s.end);
    assert.equal(hours, s.hoursMin === s.hoursMax ? String(s.hoursMin) : s.hoursMin + '-' + s.hoursMax);
  });
  for (const word of ['LOBSTER', 'FI-2010', 'Optiver', 'GoogleTest', 'GitHub Actions', 'Free']) assert.ok(text.includes(word), word);
  for (const m of PR.mistakes) assert.ok(text.toLowerCase().includes(m.tag.toLowerCase()), m.tag);
  assert.ok(text.includes(PR.honestNote));
  assert.match(text, /project hours are extra/i);
});

test('HFT28 depends on Stage 2, and shows as a risk only when Stage 2 is projected late', () => {
  assert.deepEqual(PR.stages.filter((s) => (s.dependsDeadline || []).includes('HFT28')).map((s) => s.id), ['S2']);
  const st = mk();
  // With the Stage 1 reading hours in the budget, Stage 2 likely ends before its planned end but not in the slow (pessimistic) case:
  // the existing rule gives a low-severity risk then, and no more.
  const r0 = PJ.risks(st, TODAY);
  assert.equal(r0.length, 1);
  assert.equal(r0[0].severity, 'low');
  const h = PJ.hft(st, TODAY);
  assert.equal(h.plannedEnd, '2028-06-30');
  assert.equal(h.late, false);
  assert.equal(h.latePessimistic, true);
  assert.ok(h.marginDays > 0 && h.marginDays < 74, 'less margin than before the reading was counted (74 days)');
  // Mid-Stage 2 with nothing logged and no time left: late.
  const late = PJ.risks(st, '2028-06-10');
  assert.equal(late.length, 1);
  assert.equal(late[0].id, 'projects-stage2-hft28');
  assert.ok(['medium', 'high'].includes(late[0].severity));
  // Marking it done clears it.
  const done = mk({ projects: PJ.setStageDone(st, 'S2', true, '2028-05-30') });
  assert.deepEqual(PJ.risks(done, '2028-06-10'), []);
});

test('project hours are separate from study hours', () => {
  const base = mk();
  const withProj = mk();
  withProj.settings.projectHours = 12;
  for (let i = 0; i < 20; i++) withProj.projects = PJ.addLog(withProj, { date: S.addDays('2026-12-21', i), stage: 'S0', hours: 3, note: 'x' }).projects;
  assert.equal(withProj.logs.length, 0, 'project logs never enter the study log');
  const a = P.project(base, TODAY), b = P.project(withProj, TODAY);
  assert.deepEqual(b.hours, a.hours, 'study pace unchanged');
  assert.deepEqual(b.blocks, a.blocks, 'study blocks unchanged');
  assert.deepEqual(P.fitReport(withProj, TODAY), P.fitReport(base, TODAY), 'GATE 2029 fit unchanged');
  assert.deepEqual(P.weeklyReport(withProj, '2026-12-21', '2027-01-20'), P.weeklyReport(base, '2026-12-21', '2027-01-20'));
  // Study hours do not move the project pace either.
  const studied = mk(); studied.settings.capacity.college = 40;
  assert.equal(PJ.hoursBand(studied, TODAY).planned, 5);
  assert.equal(PJ.hoursSetting({ projectHours: 8 }), 8);
  assert.equal(PJ.hoursSetting({}), 5);
});

test('project pace: setting first, then a blend with logged active weeks; windows and exam weeks', () => {
  const st = mk();
  st.settings.projectHours = 5;
  let b = PJ.hoursBand(st, '2027-09-20');
  assert.equal(b.usingPlan, true);
  assert.equal(b.likely, 5);
  // Four active weeks at 10 h each from Sep 2027 (Stage 0 and 1 window is open).
  for (const mon of ['2027-09-06', '2027-09-13', '2027-09-20', '2027-09-27']) st.projects = PJ.addLog(st, { date: mon, stage: 'S1', hours: 10 }).projects;
  b = PJ.hoursBand(st, '2027-10-04');
  assert.equal(b.usingPlan, false);
  assert.equal(b.weeksLogged, 4);
  assert.ok(Math.abs(b.likely - 10) < 1e-9);
  // Logs before any window opens do not count as active weeks.
  const early = mk();
  for (const mon of ['2027-03-01', '2027-03-08', '2027-03-15']) early.projects = PJ.addLog(early, { date: mon, stage: 'S0', hours: 9 }).projects;
  assert.equal(PJ.hoursBand(early, '2027-04-05').weeksLogged, 0);
  assert.equal(PJ.hoursBand(early, '2027-04-05').likely, 5);
  // Exam weeks pause project hours: the projection moves later.
  const plain = PJ.project(mk(), '2027-09-06').stages[1].projected.likely.end;
  const exam = mk(); exam.settings.busyPeriods = EXAM_WINDOWS.map((w) => Object.assign({}, w));
  assert.ok(PJ.project(exam, '2027-09-06').stages[1].projected.likely.end > plain);
});

test('projection: remaining hours at the project pace, chained from each stage start', () => {
  const st = mk();
  const p = PJ.project(st, '2027-09-06');
  const s0 = p.stages[0], s1 = p.stages[1];
  // 10 h at 5 h/week = 2 weeks from Mon 6 Sep 2027.
  assert.equal(s0.projected.likely.start, '2027-09-06');
  assert.equal(s0.projected.likely.end, '2027-09-19');
  assert.equal(s1.projected.likely.start, '2027-09-20');
  // Stage 1: the middle of 60-80 h = 70 h of building plus the learncpp reading (chapters 9-18, lessons in the budget) at 5 h a week.
  const rd = P.projectReading(st, '2027-09-06');
  assert.equal(s1.reading.hours, rd.hours);
  assert.equal(s1.budgetMin, 60 + rd.hours);
  assert.equal(s1.projected.likely.end, S.addDays('2027-09-20', Math.round((70 + rd.remaining) / 5 * 7) - 1));
  assert.ok(s1.projected.optimistic.end <= s1.projected.likely.end && s1.projected.likely.end <= s1.projected.pessimistic.end);
  // Logged hours reduce the remainder; done stages drop out and show their done date.
  st.projects = PJ.addLog(st, { date: '2027-09-07', stage: 'S0', hours: 10 }).projects;
  const q = PJ.project(st, '2027-09-08');
  assert.equal(q.stages[0].logged, 10);
  st.projects = PJ.setStageDone(st, 'S0', true, '2027-09-08');
  const r = PJ.project(st, '2027-09-08');
  assert.equal(r.stages[0].status, 'done');
  assert.equal(r.stages[0].projected.likely.end, '2027-09-08');
  assert.ok(r.progress.stagesDone === 1 && r.progress.frac > 0 && r.progress.frac < 1);
  // A stage cannot start before its window.
  assert.ok(PJ.project(mk(), TODAY).stages.every((x) => x.projected.likely.start >= x.stage.start));
  assert.equal(PJ.project(mk(), TODAY).stages[2].status, 'upcoming');
});

test('updaters validate and never touch the input', () => {
  const st = mk();
  const before = JSON.stringify(st.projects);
  assert.equal(PJ.addLog(st, { date: 'bad', stage: 'S0', hours: 1 }).ok, false);
  assert.equal(PJ.addLog(st, { date: TODAY, stage: 'S9', hours: 1 }).ok, false);
  assert.equal(PJ.addLog(st, { date: TODAY, stage: 'S0', hours: 0 }).ok, false);
  assert.equal(PJ.addLog(st, { date: TODAY, stage: 'S0', hours: 30 }).ok, false);
  const r = PJ.addLog(st, { date: TODAY, stage: 'S0', hours: 2, note: 'n'.repeat(500) });
  assert.ok(r.ok && r.entry.note.length === 200);
  assert.equal(JSON.stringify(st.projects), before);
  const t = PJ.tickItem(st, 'S1', 'add', true);
  assert.equal(t.ticks['S1:add'], true);
  assert.deepEqual(PJ.tickItem(st, 'S1', 'nope', true).ticks, {});
  assert.deepEqual(PJ.removeLog({ projects: r.projects }, r.entry.id).logs, []);
  assert.equal(PJ.setExtensionDone(st, 'X1', true, TODAY).ext.X1, TODAY);
  assert.deepEqual(PJ.setExtensionDone(st, 'X9', true, TODAY).ext, {});
  const ms = PJ.milestoneStatus({ projects: { done: { S0: TODAY, S1: TODAY } } }, ['S0', 'S1', 'S2']);
  assert.equal(ms.done, 2);
  assert.equal(ms.allDone, false);
  assert.equal(D.milestones.find((m) => m.projects).projects.join(), 'S0,S1,S2');
});

/* ---------------- migration to version 7 ---------------- */

const v6 = () => {
  const raw = JSON.parse(JSON.stringify(store.defaults()));
  raw.version = 6;
  delete raw.projects;
  delete raw.settings.projectHours;
  return raw;
};

test('defaults: projectHours 5 and empty projects; v7 data round-trips and is cleaned', () => {
  const d = store.defaults();
  assert.equal(d.settings.projectHours, 5);
  assert.deepEqual(d.projects, { done: {}, ticks: {}, ext: {}, logs: [] });
  const raw = JSON.parse(JSON.stringify(d));
  raw.settings.projectHours = 7.5;
  raw.projects = { done: { S0: '2027-10-01', S9: '2027-10-01', S1: 'bad' }, ext: { X1: '2028-01-01', X7: '2028-01-01' },
    ticks: { 'S1:add': true, 'S1:nope': true, 'S7:add': true, 'S2:parse': false },
    logs: [{ id: 'a', date: '2027-10-01', stage: 'S1', hours: 2, note: 'ok' }, { id: 'a', date: '2027-10-02', stage: 'S1', hours: 2 }, { id: 'b', date: 'bad', stage: 'S1', hours: 1 },
      { id: 'c', date: '2027-10-01', stage: 'S9', hours: 1 }, { id: 'd', date: '2027-10-01', stage: 'S1', hours: 99 }] };
  const st = store.normalize(raw);
  assert.equal(st.settings.projectHours, 7.5);
  assert.deepEqual(st.projects.done, { S0: '2027-10-01' });
  assert.deepEqual(st.projects.ext, { X1: '2028-01-01' });
  assert.deepEqual(st.projects.ticks, { 'S1:add': true });
  assert.deepEqual(st.projects.logs.map((l) => l.id), ['a']);
  assert.deepEqual(store.normalize(JSON.parse(JSON.stringify(st))), st);
  raw.settings.projectHours = 'abc';
  assert.equal(store.normalize(raw).settings.projectHours, 5);
  raw.settings.projectHours = 400;
  assert.equal(store.normalize(raw).settings.projectHours, 5);
});

test('migration keeps data: P7 -> Stage 1, P11-b -> X1, project logs -> Stage 1, the rest to the archive', () => {
  const raw = v6();
  raw.blocksDone = { P7: '2027-12-01', P11: '2028-04-01', P14: '2029-03-01', P1: '2027-01-20' };
  raw.blocksAuto = { P7: '2027-12-01' };
  raw.blocksOpen = { P14: true };
  raw.ticks = { '2027-11|exit:P7': true, '2027-11-29|test:P7': true, '2028-04|exit:P11': true, '2029-03|exit:P14': true, 'x|other': true };
  raw.syllabus = { 'P7-a': { status: 'done', doneDate: '2027-12-02', mastery: 9 }, 'P11-b': { status: 'done', doneDate: '2028-04-20', mastery: '' },
    'P14-a': { status: 'doing', doneDate: '', mastery: '' }, 'P11-a': { status: 'done', doneDate: '2028-03-01', mastery: '' } };
  raw.milestones = { 'End Y2 (Aug 2028)|Project 1': 'on track', 'End Y2 (Aug 2028)|Zetamac': 'hit' };
  raw.progress = { 'learncpp-12': { pagesRead: 0, exercisesDone: 0, unitsDone: 1, mastery: '', notes: 'n', startDate: '', doneDate: '' } };
  raw.logs = [
    { id: 'L1', date: '2027-11-02', lane: 'P', topic: 'learncpp 12', hours: 2, itemId: 'learncpp-12', lectures: 3 },
    { id: 'L2', date: '2027-11-03', lane: 'P', topic: 'CSES', hours: 1.5, itemId: 'cses-intro', problems: 4 },
    { id: 'L3', date: '2027-11-04', lane: 'P', topic: 'learncpp 13', hours: 1, itemId: 'learncpp-13' }
  ];
  const st = store.normalize(raw);
  assert.equal(st.version, 12);
  assert.equal(st.projects.done.S1, '2027-12-01', 'earliest of the P7 marks');
  assert.equal(st.projects.ext.X1, '2028-04-20');
  assert.deepEqual(st.blocksDone, { P11: '2028-04-01', P1: '2027-01-20' }, 'P11 stays: GATE OS is still a block');
  assert.equal(st.blocksAuto.P7, undefined);
  assert.equal(st.blocksOpen.P14, undefined);
  assert.deepEqual(Object.keys(st.ticks).sort(), ['2028-04|exit:P11', 'x|other']);
  assert.deepEqual(Object.keys(st.syllabus), ['P11-a']);
  assert.equal(st.milestones['End Y2 (Aug 2028)|Order-book project (Stages 0-2)'], 'on track');
  assert.equal(st.milestones['End Y2 (Aug 2028)|Project 1'], undefined);
  assert.equal(st.milestones['End Y2 (Aug 2028)|Zetamac'], 'hit');
  // Logs: the CSES log stays a study log; the two learncpp project logs move, hours kept.
  assert.deepEqual(st.logs.map((l) => l.id), ['L2']);
  assert.equal(st.projects.logs.length, 2);
  assert.equal(st.projects.logs.reduce((a, l) => a + l.hours, 0), 3);
  assert.ok(st.projects.logs.every((l) => l.stage === 'S1'));
  assert.equal(st.progress['learncpp-12'].unitsDone, 4, 'logged lessons stay in the chapter progress');
  assert.equal(st.progress['learncpp-12'].notes, 'n');
  // Archive: nothing is lost.
  const ar = st.archived.entries;
  const has = (kind, id) => ar.some((e) => e.kind === kind && e.id === id);
  assert.ok(has('blocksDone', 'P14') && has('blocksOpen', 'P14'));
  assert.ok(has('tick', '2027-11|exit:P7') && has('tick', '2027-11-29|test:P7') && has('tick', '2029-03|exit:P14'));
  assert.ok(has('syllabus', 'P14-a') && has('syllabus', 'P7-a'), 'P7-a mastery is kept');
  assert.ok(!has('syllabus', 'P11-b'));
  assert.equal(ar.filter((e) => e.kind === 'log').length, 2);
  assert.ok(ar.find((e) => e.kind === 'log' && e.id === 'L1').data.lectures === 3);
  assert.ok(st.archived.moved.some((m) => m.kind === 'project' && m.to === 'S1'));
  assert.ok(st.archived.moved.some((m) => m.kind === 'project' && m.to === 'X1'));
  // Idempotent once at v7.
  assert.deepEqual(store.normalize(JSON.parse(JSON.stringify(st))), st);
});

test('migration: a done mark without a date is archived, not guessed; an empty file changes nothing', () => {
  const raw = v6();
  raw.syllabus = { 'P7-a': { status: 'done', doneDate: '', mastery: '' }, 'P11-b': { status: 'todo', doneDate: '', mastery: '' } };
  const st = store.normalize(raw);
  assert.deepEqual(st.projects.done, {});
  assert.deepEqual(st.projects.ext, {});
  assert.ok(st.archived.entries.some((e) => e.kind === 'syllabus' && e.id === 'P7-a'));
  assert.ok(st.archived.entries.some((e) => e.kind === 'syllabus' && e.id === 'P11-b'));
  const clean = store.normalize(v6());
  assert.deepEqual(clean.projects, { done: {}, ticks: {}, ext: {}, logs: [] });
  assert.deepEqual(clean.archived, { entries: [], moved: [] });
  assert.equal(clean.settings.projectHours, 5);
});

test('older files (v1 to v5) reach version 7 and keep their P7 done mark', () => {
  for (const v of [2, 3, 4, 5]) {
    const raw = v6();
    raw.version = v;
    delete raw.archived;
    raw.blocksDone = { P7: '2027-12-01' };
    const st = store.normalize(raw);
    assert.equal(st.version, 12, 'v' + v);
    assert.equal(st.projects.done.S1, '2027-12-01', 'v' + v);
    assert.equal(st.blocksDone.P7, undefined);
  }
});

test('the app wires Projects: nav entry, script tag, settings field and risk', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'app', 'js', 'app.js'), 'utf8');
  const html = fs.readFileSync(path.join(__dirname, '..', 'app', 'index.html'), 'utf8');
  assert.ok(fs.readFileSync(path.join(__dirname, '..', 'app', 'js', 'logic.js'), 'utf8').includes("['projects', 'Projects', 'projects']"));
  assert.ok(app.includes('projects: viewProjects'));
  assert.ok(app.includes("'Project hours per week'"));
  assert.ok(app.includes('Extra to your study hours.'));
  assert.ok(html.indexOf('js/pace.js') < html.indexOf('js/projects.js') && html.indexOf('js/projects.js') < html.indexOf('js/app.js'));
});
