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
require('../app/js/store.js');
const store = globalThis.A1.store;

const valid = () => JSON.parse(JSON.stringify(store.defaults()));

test('defaults copy the estimated exam windows without sharing objects', () => {
  const d = store.defaults();
  assert.equal(d.version, 1);
  assert.deepEqual(d.settings.busyPeriods, data.settings.busyPeriods);
  d.settings.busyPeriods[0].start = '2000-01-01';
  d.settings.busyPeriods.pop();
  assert.equal(data.settings.busyPeriods.length, 8);
  assert.notEqual(data.settings.busyPeriods[0].start, '2000-01-01');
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
  assert.equal(st.settings.planStart, data.settings.planStart);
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
