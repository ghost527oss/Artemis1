'use strict';
// Book-first syllabus: every item has a priority, goals and a scheduled block; grouping covers every item;
// block labels never lose characters; old saved progress survives the new data.
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../app/js/schedule.js');
globalThis.window = globalThis;
const mem = new Map();
if (!globalThis.localStorage) globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); } };
const D = require('../app/js/data.js');
const B = require('../app/js/books.js');
const P = require('../app/js/pace.js');
globalThis.A1 = Object.assign(globalThis.A1 || {}, { schedule: S });
require('../app/js/charts.js');
require('../app/js/store.js');
const C = globalThis.A1.charts, store = globalThis.A1.store;

const TODAY = '2026-12-21';
const mk = (over) => Object.assign({
  settings: { planStart: '2026-12-21', capacity: { college: 20, holiday: 38, exam: 3 }, busyPeriods: [], examWeeks: [], rosenEdition: 'unknown', scope: 'core' },
  progress: {}, logs: [], blocksDone: {}, ticks: {}, problems: [], metrics: [], syllabus: {}
}, over || {});
const blockIds = new Set(D.blocks.map((b) => b.id).concat(['M-extra', 'P-extra']));

test('every item has a priority, at least one goal and a scheduled block', () => {
  for (const i of B.items) {
    assert.ok(['essential', 'stretch', 'optional'].includes(i.tag), i.id);
    assert.ok(i.goals.length >= 1, i.id);
    assert.ok(blockIds.has(P.blockOfItem(i.id)) || P.blockOfItem(i.id) === 'PROJECT', i.id + ' -> ' + P.blockOfItem(i.id));
  }
  for (const id of Object.keys(P.TRACK_BLOCK)) assert.ok(B.items.some((i) => i.id === id), 'track map id exists: ' + id);
  for (const i of B.items.filter((x) => x.track)) assert.ok(P.TRACK_BLOCK[i.id], i.id + ' topic rows need a block');
});

test('book-first grouping covers every item exactly once, in a book that exists', () => {
  const books = P.syllabusBooks(mk(), TODAY);
  const seen = [];
  for (const b of books) {
    for (const r of b.rows.concat(b.skipped)) { seen.push(r.id); assert.equal(r.book, b.id); }
    assert.equal(b.counts.needed, b.rows.length);
    assert.equal(b.counts.needed + b.counts.skipped, B.items.filter((i) => i.book === b.id).length);
    assert.ok(b.counts.essential <= b.counts.needed);
  }
  assert.equal(seen.length, B.items.length);
  assert.equal(new Set(seen).size, B.items.length);
  assert.deepEqual(books.slice(0, 3).map((b) => b.id), ['rosen', 'ads', 'ross']);
  for (const id of ['o1801', 'o1806', 'o1802', 'cph', 'cses', 'learncpp', 'stat110', 'mit6006', 'leetcode', 'codeforces', 'o18650', 'wasser', 'pw']) assert.ok(books.some((b) => b.id === id), id);
});

test('rows show priority words, goal names, a block name and a month; skipped rows are all optional', () => {
  const books = P.syllabusBooks(mk(), TODAY);
  for (const b of books) {
    for (const r of b.rows) {
      assert.ok(['Essential', 'Stretch', 'Optional'].includes(r.priority), r.id);
      assert.ok(r.goalNames.every((g) => ['GATE', 'Quant', 'AI/ML', 'SWE'].includes(g)) && r.goalNames.length >= 1, r.id);
      assert.ok(r.blockName && r.when.startsWith(r.blockName), r.id);
      assert.ok(/by [A-Z][a-z]{2} \d{4}$|if time allows$|done$|project hours\)$/.test(r.when), r.id + ' ' + r.when);
    }
    for (const r of b.skipped) assert.equal(r.tag, 'optional', r.id);
  }
  const rosen = books.find((b) => b.id === 'rosen');
  assert.equal(rosen.rows[0].when, 'Proofs (Rosen ch 1), by Feb 2027'.replace('Feb', rosen.rows[0].when.slice(-8, -5)));
  assert.equal(rosen.caution, '', 'Rosen pages are verified, so no pages-not-checked note');
  assert.ok(rosen.rows.every((r) => !r.pagesAssumed), 'no pages assumed chip for Rosen');
  assert.ok(books.find((b) => b.id === 'ads').caution.length > 20);
  assert.equal(books.find((b) => b.id === 'ross').caution, '');
});

test('post-GATE chapters are scheduled after GATE 2029; GATE chapters before it', () => {
  const rows = {};
  P.syllabusBooks(mk(), TODAY).forEach((b) => b.rows.forEach((r) => { rows[r.id] = r; }));
  for (const id of ['o18650-reg', 'wasser-13']) assert.ok(rows[id].whenISO > '2029-02-03', id + ' ' + rows[id].whenISO);
  for (const id of ['ross-1', 'strang-5', 'rosen-1']) assert.ok(rows[id].whenISO < '2029-02-03', id);
});

test('progress: finished, in progress and not started; topic rows use the finish date', () => {
  const st = mk({ progress: { 'rosen-1': { pagesRead: 120 }, 'ross-1': { pagesRead: 5 }, 'pw-TC': { doneDate: '2027-02-01' } } });
  const rows = {};
  P.syllabusBooks(st, TODAY).forEach((b) => b.rows.forEach((r) => { rows[r.id] = r; }));
  assert.equal(rows['rosen-1'].status, 'Done');
  assert.equal(rows['ross-1'].status, 'In progress');
  assert.equal(rows['ross-2'].status, 'Not started');
  assert.equal(rows['pw-TC'].status, 'Done');
  assert.equal(rows['pw-CD'].status, 'Not started');
});

const with2029 = () => { const st = mk(); st.settings = Object.assign({}, st.settings, { gateTarget: 2029 }); return st; };

test('post-GATE blocks do not change the pre-GATE lane ends or GATE margins (GATE 2029 layout)', () => {
  const p = P.project(with2029(), TODAY);
  const gate = p.deadlines.filter((d) => d.deadlineId === 'GATE29');
  assert.ok(gate.length >= 8);
  assert.ok(gate.every((d) => !/^M(17|2\d)$|^P15$/.test(d.blockId)));
  assert.ok(p.lanes.M.end.likely <= p.lanes.M.fullEnd.likely);
  assert.ok(p.lanes.P.end.likely <= p.lanes.P.fullEnd.likely);
  const m21 = p.blocks.find((b) => b.id === 'M21');
  assert.equal(D.blocks.find((b) => b.id === 'M21').conditional, true);
  assert.ok(m21.likely.start >= '2029-09-03');
  const after = p.blocks.filter((b) => (D.blocks.find((x) => x.id === b.id) || {}).post);
  assert.equal(after.length, 3, 'M17, M21, P15');
  for (const b of after) assert.ok(b.likely.start > '2029-02-03', b.id);
});

test('block names: every block has a short name and the chart label wraps without losing letters', () => {
  for (const b of D.blocks) {
    assert.ok(b.short && b.short.length <= 30, b.id);
    assert.equal(P.blockName(b.id), b.short);
    for (const W of [360, 480, 700, 1000, 1400]) {
      const LW = C.labelColumn(W), lines = C.wrapLabel(b.short, C.charsPerLine(LW));
      assert.equal(lines.join(' '), b.short, b.id + ' at ' + W);
      assert.ok(lines.length <= 2, b.id + ' at ' + W + ' needs ' + lines.length + ' lines');
      assert.ok(!lines.join('').includes('.') || b.short.includes('.'), 'no ellipsis dot added');
    }
  }
  assert.deepEqual(C.wrapLabel('GATE DS + Algorithms', 100), ['GATE DS + Algorithms']);
  assert.deepEqual(C.wrapLabel('Superlongwordwithoutspaces here', 8), ['Superlongwordwithoutspaces', 'here']);
  assert.deepEqual(C.wrapLabel('', 10), ['']);
});

test('saved progress, logs, ticks and block ticks survive loading with the new data', () => {
  const old = JSON.parse(JSON.stringify(store.defaults()));
  old.version = 2;
  old.progress = { 'ross-1': { pagesRead: 12, total: 30, notes: 'mine', mastery: 9 }, 'rosen-logic': { unitsDone: 0.5 }, 'cph-1': { pagesRead: 4 } };
  old.logs = [{ id: 'a', date: '2027-01-04', lane: 'M', topic: 'Ross', hours: 2, hHours: 1, fatigue: 3, sleep: 7, notes: '', itemId: 'ross-1', pages: 12 }];
  old.blocksDone = { M1: '2027-01-24' };
  old.ticks = { somekey: true };
  const st = store.normalize(old);
  assert.deepEqual(st.progress['ross-1'], old.progress['ross-1']);
  assert.equal(st.progress['rosen-1'].pagesRead, 60, 'half of Rosen ch 1 (120 pages) is 60 printed pages');
  assert.equal(st.logs.length, 1);
  assert.equal(st.blocksDone.M1, '2027-01-24');
  assert.equal(st.ticks.somekey, true);
  // Your own total (30) still wins over the verified page range; new books start empty.
  const items = P.itemList(st, TODAY, { scope: 'all' });
  assert.equal(items.find((i) => i.id === 'ross-1').total, 30);
  assert.equal(items.find((i) => i.id === 'ross-2').total, 36);
  assert.equal(items.find((i) => i.id === 'pw-OS').done, 0);
  assert.equal(P.syllabusBooks(st, TODAY).find((b) => b.id === 'ross').rows[0].status, 'In progress');
});
