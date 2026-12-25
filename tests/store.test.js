'use strict';
// store.js is a browser script: run it against a stub window + localStorage.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const mem = new Map();
globalThis.window = globalThis;
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => { mem.set(k, String(v)); },
  removeItem: (k) => { mem.delete(k); }
};
require('../app/js/schedule.js');
const data = require('../app/js/data.js');
require('../app/js/toc.js');
require('../app/js/books.js');
require('../app/js/pace.js');
require('../app/js/store.js');
const store = globalThis.A1.store;

const valid = () => JSON.parse(JSON.stringify(store.defaults()));

test('defaults start with no exam windows and do not share objects', () => {
  const d = store.defaults();
  assert.equal(d.version, 14);
  assert.deepEqual(d.settings.busyPeriods, []);
  d.settings.busyPeriods.push({ start: '2000-01-01', end: '2000-01-02', label: 'x' });
  assert.equal(data.settings.busyPeriods.length, 0);
});

test('normalize rejects wrong top-level shape and version', () => {
  assert.throws(() => store.normalize([]), /not a JSON object/);
  assert.throws(() => store.normalize(null), /not a JSON object/);
  assert.throws(() => store.normalize('x'), /not a JSON object/);
  assert.throws(() => store.normalize({ version: 99 }), /Unsupported version/);
  const r = store.importText('[1,2]');
  assert.equal(r.ok, false);
  assert.match(r.error, /^Import rejected: /);
  assert.equal(store.importText('{not json').ok, false);
});

test('normalize drops non-object override values (crafted import cannot break edits)', () => {
  const raw = valid();
  raw.deadlines = { JSPROG: 'x', OPTSTU: 5, QF27: { status: 'applied', notes: 'ok' } };
  raw.syllabus = { 'M1-a': 'x', 'M1-b': { status: 'done', doneDate: '2027-01-10', mastery: 9 }, 'M2-a': { status: 'evil', doneDate: { a: 1 }, mastery: 99 } };
  raw.milestones = { a: 'hit', b: { x: 1 } };
  raw.blocksDone = { M1: '2027-01-24', M2: 'soon' };
  const st = store.normalize(raw);
  assert.deepEqual(st.deadlines, { QF27: { status: 'applied', notes: 'ok' } });
  assert.deepEqual(st.syllabus, {
    'M1-b': { status: 'done', doneDate: '2027-01-10', mastery: 9 },
    'M2-a': { status: 'todo', doneDate: '', mastery: '' }
  });
  assert.deepEqual(st.milestones, { a: 'hit' });
  assert.deepEqual(st.blocksDone, { M1: '2027-01-24' });
});

test('normalize cleans settings, problems, custom deadline URLs and planner tasks', () => {
  const raw = valid();
  raw.settings = {
    planStart: 'bad', capacity: { college: '18', holiday: 'x' },
    busyPeriods: [
      { start: '2027-03-08', end: '2027-03-17', label: 'Mid', estimate: 1 },
      { start: '2027-04-10', end: '2027-04-01' },
      'x',
      { start: '2027-05-01', end: '2027-05-02', label: 7 }
    ]
  };
  raw.problems = [{ id: 1, date: '2027-01-01', result: 'M', tags: 'x' }, { id: 2, date: 'nope' }, 3];
  raw.customDeadlines = [{ id: 'C-1', title: 't', url: 'javascript:alert(1)' }, { id: 'C-2', url: 'https://a.b/' }];
  raw.planner = { tasks: { '2027-01-01': 'x', '2027-01-02': [{ text: 'a' }, 'b'] }, checks: [] };
  const st = store.normalize(raw);
  assert.equal(st.settings.planStart, '');
  assert.deepEqual(st.settings.capacity, { college: 18, holiday: data.settings.capacity.holiday, exam: data.settings.capacity.exam });
  assert.deepEqual(st.settings.busyPeriods, [
    { start: '2027-03-08', end: '2027-03-17', label: 'Mid', estimate: true },
    { start: '2027-05-01', end: '2027-05-02', label: '7', estimate: false }
  ]);
  assert.equal(st.problems.length, 1);
  assert.deepEqual(st.problems[0].tags, []);
  assert.deepEqual(st.problems[0].resolveDone, [false, false]);
  assert.equal(st.customDeadlines[0].url, '');
  assert.equal(st.customDeadlines[1].url, 'https://a.b/');
  assert.deepEqual(st.planner.tasks, { '2027-01-01': [], '2027-01-02': [{ text: 'a' }] });
  assert.deepEqual(st.planner.checks, {});
  assert.equal(st.settings.examsAsked, '');
  raw.settings.examsAsked = '2026-12-20';
  assert.equal(store.normalize(raw).settings.examsAsked, '2026-12-20');
  raw.settings.examsAsked = 'yes';
  assert.equal(store.normalize(raw).settings.examsAsked, '');
});

test('load: empty, corrupt and valid storage; save/export round trip', () => {
  mem.clear();
  assert.deepEqual(store.load(), store.defaults());
  assert.equal(store.lastError, '');

  mem.set(store.KEY, '{not json');
  assert.deepEqual(store.load(), store.defaults());
  assert.match(store.lastError, /replaced with defaults/);

  const st = store.defaults();
  st.logs.push({ id: 'a', date: '2027-01-01', hours: 2, notes: '<img src=x onerror=alert(1)>' });
  st.deadlines.QF27 = { status: 'applied' };
  st.settings.busyPeriods.push({ start: '2029-03-01', end: '2029-03-05', label: 'Real', estimate: false });
  assert.equal(store.save(st), true);
  assert.deepEqual(store.load(), st);
  assert.equal(store.lastError, '');

  // Exported text (same JSON) imports to an identical state.
  const r = store.importText(JSON.stringify(st, null, 1));
  assert.equal(r.ok, true);
  assert.deepEqual(r.state, st);

  assert.deepEqual(store.reset(), store.defaults());
  assert.equal(mem.has(store.KEY), false);
});

test('app scripts never write HTML strings; no remote scripts or network calls', () => {
  const dir = path.join(__dirname, '..', 'app');
  for (const f of ['schedule.js', 'data.js', 'store.js', 'app.js']) {
    const src = fs.readFileSync(path.join(dir, 'js', f), 'utf8');
    assert.doesNotMatch(src, /\.innerHTML|\.outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function/, f);
    assert.doesNotMatch(src, /fetch\(|XMLHttpRequest|WebSocket|import\(/, f);
  }
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  assert.doesNotMatch(html, /type="module"|<script[^>]+src="https?:|<link[^>]+href="https?:/);
});

test('v1 data migrates: logs, problems, metrics kept; estimated windows dropped; new fields default', () => {
  const v1 = {
    version: 1,
    settings: { planStart: '2026-12-21', capacity: { college: 20, holiday: 38, exam: 3 },
      busyPeriods: [{ start: '2027-03-08', end: '2027-03-17', label: 'est', estimate: true }, { start: '2027-04-01', end: '2027-04-03', label: 'real' }] },
    logs: [{ id: 'a', date: '2027-01-02', hours: 2, lane: 'M' }],
    problems: [{ id: 'p', date: '2027-01-02', result: 'M', tags: ['proof-gap'] }],
    metrics: [{ id: 'm', kind: 'cf', date: '2027-01-03', value: 1000 }]
  };
  const st = store.normalize(v1);
  assert.equal(st.version, 14);
  assert.deepEqual(st.settings.busyPeriods.map((p) => p.label), ['real']);
  assert.equal(st.logs.length, 1);
  assert.equal(st.problems.length, 1);
  assert.equal(st.metrics.length, 1);
  assert.equal(st.settings.capacity.college, 20);
  assert.equal(st.settings.planStart, '', 'the old hard-coded default start becomes automatic');
  assert.deepEqual(st.settings.examWeeks, []);
  assert.equal(st.settings.rosenEdition, '8', 'older files move to the 8th edition');
  assert.deepEqual(st.progress, {});
});

test('load migrates the artemis1.v1 key into artemis1.v2 and keeps the old key', () => {
  mem.clear();
  mem.set('artemis1.v1', JSON.stringify({ version: 1, logs: [{ id: 'a', date: '2027-01-02', hours: 2 }] }));
  const st = store.load();
  assert.equal(st.version, 14);
  assert.equal(st.logs.length, 1);
  assert.ok(mem.has('artemis1.v2'));
  assert.ok(mem.has('artemis1.v1'));
  mem.set('artemis1.v1', '{broken');
  mem.delete('artemis1.v2');
  assert.equal(store.load().logs.length, 0);
  assert.match(store.lastError, /not migrated/);
  mem.clear();
});

test('normalize cleans exam weeks, rosen edition, progress, ticks and log unit fields; export round trip', () => {
  const raw = valid();
  raw.settings.examWeeks = [{ start: '2027-03-08', buffer: 1 }, { start: '2027-03-09' }, { start: '2027-03-08' }, 'x', { start: 'bad' }];
  raw.settings.rosenEdition = '9';
  raw.progress = { 'ross-1': { pagesRead: '12', mastery: 99, total: '40', pageStart: 'x' }, bad: 'x' };
  raw.ticks = { a: true, b: 'yes' };
  raw.logs = [{ id: 'l', date: '2027-01-02', hours: 1, itemId: 5, pages: '9', exercises: -3, problems: 'x' }];
  const st = store.normalize(raw);
  assert.deepEqual(st.settings.examWeeks, [{ start: '2027-03-08', buffer: true, label: '' }]);
  assert.equal(st.settings.rosenEdition, '8', 'an invalid edition falls back to the 8th, the only edition with data');
  assert.equal(st.progress['ross-1'].pagesRead, 12);
  assert.equal(st.progress['ross-1'].mastery, '');
  assert.equal(st.progress['ross-1'].total, 40);
  assert.equal(st.progress['ross-1'].pageStart, undefined);
  assert.equal(st.progress.bad, undefined);
  assert.deepEqual(st.ticks, { a: true });
  assert.deepEqual(st.logs[0], { id: 'l', date: '2027-01-02', hours: 1, pages: 9 });
  assert.deepEqual(store.normalize(JSON.parse(JSON.stringify(st))), st);
  st.settings.rosenEdition = '8';
  assert.equal(store.importText(JSON.stringify(st)).state.settings.rosenEdition, '8');
});

test('reset also removes the legacy v1 key so old data does not return', () => {
  mem.clear();
  const old = valid();
  mem.set(store.LEGACY_KEY, JSON.stringify(old));
  store.load();
  store.reset();
  assert.equal(mem.has(store.LEGACY_KEY), false);
  assert.equal(mem.has(store.KEY), false);
});

test('a plan start the user chose is kept; the old default and invalid values become automatic; hours need a positive number', () => {
  const mkRaw = (settings) => Object.assign(valid(), { settings });
  assert.equal(store.normalize(mkRaw({ planStart: '2027-02-01' })).settings.planStart, '2027-02-01');
  assert.equal(store.normalize(mkRaw({ planStart: '2026-12-21' })).settings.planStart, '');
  assert.equal(store.normalize(mkRaw({ planStart: 'bad' })).settings.planStart, '');
  assert.equal(store.normalize(mkRaw({ capacity: { college: '' } })).settings.capacity.college, '');
  assert.equal(store.normalize(mkRaw({ capacity: { college: 0 } })).settings.capacity.college, '');
  assert.equal(store.normalize(mkRaw({ capacity: { college: '15' } })).settings.capacity.college, 15);
  assert.equal(store.defaults().settings.capacity.college, '');
});

test('v2 data loads with blocksDone, ticks and progress intact; new block maps default empty', () => {
  const raw = {
    version: 2, settings: { scope: 'core' }, blocksDone: { M1: '2027-01-30', P1: '2027-02-01', bad: 'x' },
    ticks: { '2027-01-04|test:M1': true, no: false }, progress: { 'rosen-logic': { pagesRead: 40, unitsDone: 1, mastery: 10 } },
    logs: [{ id: 'a', date: '2027-01-02', hours: 2, itemId: 'rosen-logic', pages: 5 }]
  };
  const st = store.normalize(raw);
  assert.equal(st.version, 14);
  assert.deepEqual(st.blocksDone, { M1: '2027-01-30', P1: '2027-02-01' });
  assert.deepEqual(st.ticks, { '2027-01-04|test:M1': true });
  assert.equal(st.progress['rosen-1'].pagesRead, 120, 'one chapter done (unitsDone 1) is its 120 printed pages, the larger of that and the 40 entered pages');
  assert.equal(st.progress['rosen-1'].unitsDone, 0);
  assert.equal(st.progress['rosen-1'].mastery, 10);
  assert.equal(st.logs[0].pages, 5);
  assert.equal(st.logs[0].itemId, 'rosen-1');
  assert.deepEqual(st.blocksAuto, {});
  assert.deepEqual(st.blocksOpen, {});
});

test('blocksAuto and blocksOpen are cleaned and survive an export round trip', () => {
  const raw = valid();
  raw.blocksDone = { M1: '2027-01-30', M2: '2027-02-02' };
  raw.blocksAuto = { M1: '2027-01-30', M9: '2027-03-01', M2: 'junk' };
  raw.blocksOpen = { M3: true, M4: false, M5: 'yes' };
  const st = store.normalize(raw);
  assert.deepEqual(st.blocksAuto, { M1: '2027-01-30' }, 'auto marks need a matching blocksDone entry and a valid date');
  assert.deepEqual(st.blocksOpen, { M3: true });
  const back = store.importText(JSON.stringify(st));
  assert.equal(back.ok, true);
  assert.deepEqual(back.state, st);
});

/* ---------------- version 8: main GATE attempt, and recovery copies ---------------- */

test('version 8 migration: old saves get gateTarget 2030 and keep every other field; 2029 is kept when chosen', () => {
  const old = valid();
  old.version = 7;
  delete old.settings.gateTarget;
  old.settings.capacity.college = 17;
  old.settings.projectHours = 6;
  old.logs = [{ id: 'a', date: '2027-01-05', lane: 'M', topic: 't', hours: 2, hHours: 1, itemId: 'rosen-1', pages: 9 }];
  old.progress = { 'rosen-1': { pagesRead: 30, exercisesDone: 3, unitsDone: 0, mastery: 9, notes: 'n', startDate: '', doneDate: '' } };
  old.ticks = { 'k': true };
  old.blocksDone = { M1: '2027-02-01' };
  old.projects = { done: { S0: '2027-10-01' }, ticks: { 'S1:add': true }, ext: {}, logs: [{ id: 'p1', date: '2027-09-10', stage: 'S1', hours: 3, note: '' }] };
  old.archived = { entries: [{ kind: 'x', id: 'y' }], moved: [] };
  const st = store.normalize(old);
  assert.equal(st.version, 14);
  assert.equal(st.settings.gateTarget, 2030);
  assert.equal(st.settings.capacity.college, 17);
  assert.equal(st.settings.projectHours, 6);
  assert.equal(st.logs.length, 1);
  assert.equal(st.progress['rosen-1'].pagesRead, 30);
  assert.equal(st.ticks.k, true);
  assert.equal(st.blocksDone.M1, '2027-02-01');
  assert.equal(st.projects.done.S0, '2027-10-01');
  assert.equal(st.projects.logs.length, 1);
  assert.equal(st.archived.entries.length, 1);
  // Older versions too.
  for (const v of [1, 2, 3, 4, 5, 6]) {
    const o = valid(); o.version = v; delete o.settings.gateTarget; delete o.archived;
    assert.equal(store.normalize(o).settings.gateTarget, 2030, 'v' + v);
  }
  // A version 8 save keeps 2029; anything else falls back to 2030.
  const v8 = valid(); v8.settings.gateTarget = 2029;
  assert.equal(store.normalize(v8).settings.gateTarget, 2029);
  assert.equal(store.normalize(JSON.parse(JSON.stringify(v8))).settings.gateTarget, 2029, 'stable on a second pass');
  for (const bad of [2031, '2029x', null, 'abc', 0]) { const b = valid(); b.settings.gateTarget = bad; assert.equal(store.normalize(b).settings.gateTarget, 2030, String(bad)); }
  assert.equal(store.defaults().settings.gateTarget, 2030);
});

test('unreadable saved data: defaults are returned, a raw copy is kept apart, and a later save does not touch it', () => {
  mem.clear();
  const bad = '{"version":8,"settings":{"capacity":';          // cut off mid-write
  mem.set(store.KEY, bad);
  const st = store.load();
  assert.equal(st.version, 14);
  assert.match(store.lastError, /unreadable/);
  assert.match(store.lastError, /copy was kept/);
  assert.equal(store.hasRecovery(), true);
  const copies = store.recoveryCopies();
  assert.equal(copies.length, 1);
  assert.equal(copies[0].raw, bad);
  assert.ok(copies[0].error.length > 0);
  assert.equal(store.RECOVERY_KEY, 'artemis1.v2.recovery');
  // The next normal save overwrites the main key, never the recovery key.
  const before = mem.get(store.RECOVERY_KEY);
  st.settings.capacity.college = 20;
  assert.equal(store.save(st), true);
  assert.notEqual(mem.get(store.KEY), bad);
  assert.equal(mem.get(store.RECOVERY_KEY), before);
  assert.equal(store.load().settings.capacity.college, 20, 'the new save loads normally');
  assert.equal(store.recoveryCopies()[0].raw, bad);
  // Reset keeps the copy as well.
  store.reset();
  assert.equal(store.recoveryCopies()[0].raw, bad);
  assert.equal(store.deleteRecovery(), true);
  assert.equal(store.hasRecovery(), false);
  mem.clear();
});

test('recovery copies: at most the 2 newest, the same blob is not stored twice, a wrong version is kept too', () => {
  mem.clear();
  const blobs = ['not json at all', '{"version":99}', '[1,2,3]'];
  blobs.forEach((b) => { mem.set(store.KEY, b); store.load(); store.load(); });  // load twice: no duplicate
  const raws = store.recoveryCopies().map((c) => c.raw);
  assert.deepEqual(raws, ['[1,2,3]', '{"version":99}'], 'newest first, the oldest is dropped');
  assert.equal(JSON.parse(mem.get(store.RECOVERY_KEY)).length, 2);
  // A healthy load adds nothing.
  mem.set(store.KEY, JSON.stringify(store.defaults()));
  store.load();
  assert.equal(store.recoveryCopies().length, 2);
  mem.clear();
});

test('recovery key problems never break loading: a broken recovery blob reads as empty; a full storage still returns defaults', () => {
  mem.clear();
  mem.set(store.RECOVERY_KEY, '{oops');
  assert.deepEqual(store.recoveryCopies(), []);
  assert.equal(store.hasRecovery(), false);
  mem.set(store.KEY, 'garbage');
  const real = globalThis.localStorage.setItem;
  globalThis.localStorage.setItem = () => { throw new Error('quota'); };
  try {
    const st = store.load();
    assert.equal(st.version, 14);
    assert.match(store.lastError, /could not be kept/);
  } finally { globalThis.localStorage.setItem = real; }
  mem.clear();
});

/* ---- version 14 ---- */

test('v14: exams, scoreTracks, ownProjects, ownMilestones, noteMeta default to empty arrays and survive normalize', () => {
  const d = store.defaults();
  assert.deepEqual(d.exams, []);
  assert.deepEqual(d.scoreTracks, []);
  assert.deepEqual(d.ownProjects, []);
  assert.deepEqual(d.ownMilestones, []);
  assert.deepEqual(d.noteMeta, []);
  assert.equal(d.version, 14);
  // round-trip with data
  const raw = valid();
  raw.exams = [{ id: 'EX1', title: 'Ch 3 test', style: '1.', questions: [{ id: 'q1', num: '1', label: '1.', body: ['Q?'], parts: [] }], answers: ['A'], history: [{ id: 'H1', date: '2027-03-01', score: 7, total: 10, mode: 'order', trackId: '' }] }];
  raw.scoreTracks = [{ id: 'TR1', name: 'Mock test', type: 'percentage', note: '', preset: false, entries: [{ id: 'TE1', date: '2027-01-01', value: 85, note: '' }] }];
  raw.ownMilestones = [{ id: 'OM1', name: 'Goal', metric: '', goal: 10, unit: 'chapters', date: '2027-06-01', hidden: false, preset: false }];
  raw.ownProjects = [{ id: 'OP1', name: 'Side', note: '', preset: false, stages: [{ id: 'OS1', name: 'Phase 1', start: '2027-01-01', end: '2027-02-01', budgetH: 20, items: [], learn: '', interview: '', measure: '', mistakes: '', logs: [] }] }];
  raw.noteMeta = [{ id: 'N1', title: 'My note', folder: 'Maths', createdAt: '2027-01-01', updatedAt: '2027-01-02' }];
  const st = store.normalize(raw);
  assert.equal(st.exams[0].title, 'Ch 3 test');
  assert.equal(st.scoreTracks[0].entries[0].value, 85);
  assert.equal(st.ownMilestones[0].goal, 10);
  assert.equal(st.ownProjects[0].stages[0].budgetH, 20);
  assert.equal(st.noteMeta[0].folder, 'Maths');
  // malformed data is dropped
  const bad = valid();
  bad.exams = [{ id: 'E1' }, 'x', null, { id: 'E1', title: 'dup' }]; // dup id dropped
  bad.scoreTracks = [{ id: 'T1', name: 'x', type: 'weird', entries: [{ id: 'e1', date: 'bad', value: 5 }] }];
  const bs = store.normalize(bad);
  assert.equal(bs.exams.length, 1, 'dup stripped to 1');
  assert.equal(bs.scoreTracks[0].type, 'number', 'invalid type falls back to number');
  assert.equal(bs.scoreTracks[0].entries.length, 0, 'bad date dropped');
});

test('v14: v13 saves get empty arrays without losing existing data', () => {
  const raw = JSON.parse(JSON.stringify(Object.assign(valid(), { version: 13 })));
  delete raw.exams; delete raw.scoreTracks; delete raw.ownProjects; delete raw.ownMilestones; delete raw.noteMeta;
  raw.logs = [{ id: 'k', date: '2027-01-02', lane: 'M', topic: 't', hours: 2, itemId: 'ross-1', pages: 9 }];
  raw.blocksDone = { M1: '2027-01-30' };
  const st = store.normalize(raw);
  assert.equal(st.version, 14);
  assert.deepEqual(st.exams, []);
  assert.deepEqual(st.scoreTracks, []);
  assert.equal(st.logs[0].hours, 2);
  assert.equal(st.blocksDone.M1, '2027-01-30');
});
