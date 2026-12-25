'use strict';
// Chapters and topics: zero progress by default, one real chapter per row, sourced topics, one progress rule,
// GATE syllabus mapping, and migration of saved data from the grouped rows.
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../app/js/schedule.js');
globalThis.window = globalThis;
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); } };
const D = require('../app/js/data.js');
require('../app/js/toc.js');
const B = require('../app/js/books.js');
const G = require('../app/js/gate.js');
const P = require('../app/js/pace.js');
globalThis.A1 = Object.assign(globalThis.A1 || {}, { schedule: S });
require('../app/js/store.js');
const store = globalThis.A1.store;

const TODAY = '2026-12-21';
const fresh = () => JSON.parse(JSON.stringify(store.defaults()));

test('a fresh install shows zero everywhere: chapters, books, GATE topics, blocks, targets, milestones', () => {
  mem.clear();
  const st = store.load();
  assert.deepEqual(st.progress, {});
  assert.deepEqual(st.logs, []);
  assert.deepEqual(st.topics, {});
  assert.deepEqual(st.blocksDone, {});
  const items = P.itemList(st, TODAY, { scope: 'all' });
  assert.ok(items.length > 200);
  for (const i of items) {
    assert.equal(i.frac, 0, i.id);
    assert.equal(i.pct, 0, i.id);
    assert.equal(i.finished, false, i.id);
    assert.equal(i.done, 0, i.id);
    assert.equal(i.topicsDone, 0, i.id);
  }
  for (const b of P.syllabusBooks(st, TODAY)) {
    assert.equal(b.counts.done, 0, b.id);
    assert.equal(b.pct, 0, b.id);
    for (const r of b.rows.concat(b.skipped)) { assert.equal(r.status, 'Not started', r.id); assert.equal(r.pct, 0, r.id); }
  }
  for (const s of P.gateTopics(st, TODAY)) { assert.equal(s.done, 0, s.id); assert.equal(s.pct, 0, s.id); }
  const p = P.project(st, TODAY, {});
  assert.ok(p.blocks.every((b) => !b.done), 'no block starts done');
  const t = P.weeklyTargets(st, '2026-12-21', TODAY);
  assert.ok(t.targets.every((x) => x.done === 0 || x.done === undefined), 'no target starts with progress');
  for (const m of P.monthlyMilestones(st, '2027-01', TODAY)) assert.ok(!m.actual, m.key);
  assert.equal(P.milestoneCurrent(st, TODAY, 'CSES solved'), 0);
});

test('the data files carry no baked-in progress', () => {
  assert.deepEqual(store.defaults().progress, {});
  assert.ok(!('progress' in D) && !('done' in D.settings));
  for (const i of B.items) for (const f of ['done', 'pagesRead', 'unitsDone', 'doneDate']) assert.ok(!(f in i), i.id + ' ' + f);
});

test('every row is one real chapter: no grouped ranges, keys match titles', () => {
  for (const i of B.items) {
    assert.ok(!/\b(ch|chapters?)\s*\d+\s*[-\u2013]\s*\d+/i.test(i.title), 'grouped row: ' + i.title);
    assert.ok(!/\(ch \d+-\d+\)/.test(i.title), i.id);
  }
  const keys = (b) => B.items.filter((i) => i.book === b).map((i) => i.key);
  assert.deepEqual(keys('rosen').slice(0, 13), ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13']);
  assert.deepEqual(keys('ross'), ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
  assert.equal(B.byId['rosen-1'].title, 'Ch 1 The Foundations: Logic and Proofs');
  assert.equal(B.byId['rosen-6'].title, 'Ch 6 Counting');
  for (const i of B.items.filter((x) => /^(rosen|ross|strang|cph|wasser)$/.test(x.book) && /^\d+$/.test(x.key))) assert.ok(i.title.startsWith('Ch ' + i.key + ' '), i.id);
  // A resource with no chapters is one row.
  assert.equal(B.items.filter((i) => i.book === 'codeforces').length, 1);
});

test('every topic has a source or the chapter is flagged unverified', () => {
  const ids = new Set();
  for (const i of B.items) {
    assert.match(i.topicsSource, /^https?:\/\//, i.id);
    if (i.atomic) assert.equal(i.topics.length, 0, i.id + ' atomic rows have no sections');
    else if (i.topicsVerified) assert.ok(i.topics.length > 0, i.id + ' verified but empty');
    else assert.equal(i.topics.length, 0, i.id + ' unverified rows hold no invented topics');
    for (const t of i.topics) {
      assert.ok(t.title.length > 1 && t.id.startsWith(i.id + ':'), t.id);
      assert.ok(!ids.has(t.id), 'duplicate topic ' + t.id);
      ids.add(t.id);
      assert.ok(['essential', 'stretch', 'optional'].includes(t.tag), t.id);
      if (t.skip) assert.ok(t.reason.length > 5, t.id + ' needs a reason');
    }
  }
  for (const b of B.books) { assert.match(b.topicsSource, /^https?:\/\//, b.id); assert.equal(typeof b.topicsVerified, 'boolean', b.id); }
  // Spot checks against the sources.
  assert.equal(B.byId['ross-4'].topics.length, 10);
  assert.equal(B.byId['cph-7'].topics.map((t) => t.title).join('|'), 'Coin problem|Longest increasing subsequence|Paths in a grid|Knapsack problems|Edit distance|Counting tilings');
  assert.equal(B.byId['pw-OS'].topics[1].title, 'Concurrency and synchronization');
  assert.equal(B.byId['pw-OS'].topicsSource, G.source);
  assert.ok(B.byId['pw-OS'].topicsVerified && !B.byId['pw-OS'].verified, 'PW topics are official, the PW lecture list is not verified');
  assert.ok(!B.byId['wasser-9'].topicsVerified && B.byId['wasser-9'].topics.length === 0);
});

test('official GATE CS 2027 syllabus: 10 sections plus General Aptitude, every topic maps to a plan chapter or section', () => {
  assert.deepEqual(G.sections.map((s) => s.title), ['Engineering Mathematics', 'Digital Logic', 'Computer Organization and Architecture', 'Programming and Data Structures', 'Algorithms',
    'Theory of Computation', 'Compiler Design', 'Operating System', 'Databases', 'Computer Networks', 'General Aptitude']);
  assert.deepEqual([...new Set(G.sections[0].topics.map((t) => t.area))], ['Discrete Mathematics', 'Linear Algebra', 'Calculus', 'Probability and Statistics']);
  assert.match(G.source, /gate2027\.iitm\.ac\.in/);
  const seen = new Set();
  for (const s of G.sections) for (const t of s.topics) {
    assert.ok(!seen.has(t.id), t.id); seen.add(t.id);
    assert.ok(t.map.length >= 1, t.id + ' maps nowhere');
    for (const ref of t.map) {
      const [c, k] = ref.split(':'), it = B.byId[c];
      assert.ok(it, t.id + ' -> ' + ref);
      if (k) assert.ok(it.topics.some((x) => x.key === k), t.id + ' -> ' + ref + ' section');
    }
  }
});

test('GATE progress is read from the chapter rows, never stored twice', () => {
  let st = fresh();
  const find = (id) => P.gateTopics(st, TODAY).reduce((a, s) => a.concat(s.topics), []).find((t) => t.id === id);
  assert.equal(find('EM-1').pct, 0);
  // Tick every Rosen ch 1 topic: GATE "Propositional and first order logic" is the same chapter.
  for (const t of B.byId['rosen-1'].topics) { const r = P.setTopicDone(st, 'rosen-1', t.id, true, TODAY); st = Object.assign({}, st, r); }
  assert.equal(find('EM-1').pct, 100);
  assert.equal(find('EM-1').done, true);
  assert.deepEqual(Object.keys(st).sort(), Object.keys(fresh()).sort(), 'no gate state is stored');
  // A section target counts one section: 1 of the 4 mapped rows of "Graphs: connectivity, matching, colouring".
  st = Object.assign({}, st, P.setTopicDone(st, 'rosen-10', 'rosen-10:10.4', true, TODAY));
  assert.equal(find('EM-4').pct, 25);
  assert.equal(find('EM-4').where.length, 4);
  assert.equal(find('EM-4').done, false);
});

test('chapter progress is one rule: topics ticked, or work done, whichever is larger', () => {
  let st = fresh();
  const c = B.byId['ross-4'], n = c.topics.filter((t) => !t.skip).length;
  assert.equal(n, 10);
  for (let k = 1; k <= 3; k++) st = Object.assign({}, st, P.setTopicDone(st, 'ross-4', c.topics[k - 1].id, true, TODAY));
  let it = P.itemList(st, TODAY, {}).find((i) => i.id === 'ross-4');
  assert.equal(it.pct, 30);
  assert.equal(it.topicsDone, 3);
  assert.equal(it.topicsNeeded, 10);
  // 35 of 70 pages logged: work 50% beats topics 30%.
  st.logs = [{ id: 'a', date: '2026-12-22', hours: 2, itemId: 'ross-4', pages: 35 }];
  it = P.itemList(st, '2026-12-23', {}).find((i) => i.id === 'ross-4');
  assert.equal(it.pct, 50);
  assert.equal(it.done, 35);
  // Entered pages and logged pages add up: one number, shown as "pages read".
  st.progress = { 'ross-4': { pagesRead: 7, exercisesDone: 0, unitsDone: 0, mastery: '', notes: '', startDate: '', doneDate: '' } };
  it = P.itemList(st, '2026-12-23', {}).find((i) => i.id === 'ross-4');
  assert.equal(it.entered + it.loggedPages, 42);
  assert.equal(it.pct, 60);
  // The syllabus row, the item list and the topic list agree.
  const row = P.syllabusBooks(st, '2026-12-23').find((b) => b.id === 'ross').rows.find((r) => r.id === 'ross-4');
  assert.equal(row.pct, it.pct);
  assert.equal(row.status, 'In progress');
  const tl = P.topicList(st, 'ross-4');
  assert.equal(tl.filter((t) => t.done).length, it.topicsDone);
});

test('regression: logged work shows the same percent in the chapter and in the fields (was 89% with 0 chapters done)', () => {
  // Rosen ch 2 (printed pp 121-200, 80 pages): 53 pages logged gave "89% in progress" while the chapters-done field
  // read only the entered amount (0). The field is the entered amount plus logged units, and the percent comes from the same number.
  const st = fresh();
  st.logs = [{ id: 'a', date: '2026-12-22', hours: 3, itemId: 'rosen-2', pages: 53 }];
  const it = P.itemList(st, '2026-12-23', {}).find((i) => i.id === 'rosen-2');
  assert.equal(it.total, 80);
  assert.equal(it.pct, 66);
  assert.equal(it.loggedPages, 53);
  assert.equal(it.entered + it.logged, 53);
  assert.equal(it.assumedTotal, false);
  assert.equal(it.finished, false);
  // Entering the chapter's real pages changes the same single number.
  st.progress = { 'rosen-2': { pagesRead: 0, exercisesDone: 0, unitsDone: 0, mastery: '', notes: '', startDate: '', doneDate: '', pageStart: 117, pageEnd: 216 } };
  assert.equal(P.itemList(st, '2026-12-23', {}).find((i) => i.id === 'rosen-2').pct, 53);
});

test('marking a chapter finished ticks its topics; unticking one topic keeps the others', () => {
  let st = fresh();
  st.progress = { 'rosen-1': { pagesRead: 0, exercisesDone: 0, unitsDone: 0, mastery: '', notes: '', startDate: '', doneDate: TODAY } };
  assert.ok(P.topicList(st, 'rosen-1').every((t) => t.done));
  assert.equal(P.itemList(st, TODAY, {}).find((i) => i.id === 'rosen-1').finished, true);
  const first = B.byId['rosen-1'].topics[0].id;
  st = Object.assign({}, st, P.setTopicDone(st, 'rosen-1', first, false, TODAY));
  const it = P.itemList(st, TODAY, {}).find((i) => i.id === 'rosen-1');
  assert.equal(it.topicsDone, 7);
  assert.equal(it.finished, false);
  assert.equal(it.pct, 88);
  assert.equal(st.progress['rosen-1'].doneDate, '');
});

test('topics marked not needed leave the count; your own topics join it', () => {
  let st = fresh();
  const c = B.byId['rosen-5'];
  assert.equal(c.topics.length, 5);
  assert.equal(P.topicList(st, 'rosen-5').filter((t) => t.skip).length, 1, '5.5 Program Correctness is not needed');
  assert.equal(P.itemList(st, TODAY, {}).find((i) => i.id === 'rosen-5').topicsNeeded, 4);
  st.topics = P.setTopicSkip(st, 'rosen-5:5.4', true, 'Not in my exam list');
  assert.equal(P.itemList(st, TODAY, {}).find((i) => i.id === 'rosen-5').topicsNeeded, 3);
  assert.equal(P.topicList(st, 'rosen-5').find((t) => t.key === '5.4').reason, 'Not in my exam list');
  st.topics = P.setTopicSkip(st, 'rosen-5:5.5', false, '');
  assert.equal(P.itemList(st, TODAY, {}).find((i) => i.id === 'rosen-5').topicsNeeded, 4);
  st.customTopics = P.addCustomTopic(st, 'wasser-9', '  Lexical analysis, 3.1 from my copy ');
  const l = P.topicList(st, 'wasser-9');
  assert.equal(l.length, 1);
  assert.equal(l[0].title, 'Lexical analysis, 3.1 from my copy');
  assert.equal(l[0].official, false);
  assert.equal(P.addCustomTopic(st, 'wasser-9', '   '), null);
  st.customTopics = P.addCustomTopic(st, 'wasser-9', 'Second');
  assert.equal(st.customTopics['wasser-9'].length, 2);
  st = Object.assign({}, st, P.setTopicDone(st, 'wasser-9', l[0].id, true, TODAY));
  assert.equal(P.itemList(st, TODAY, {}).find((i) => i.id === 'wasser-9').pct, 50);
  const rm = P.removeCustomTopic(st, 'wasser-9', l[0].id);
  assert.equal(rm.customTopics['wasser-9'].length, 1);
  assert.equal(rm.topics[l[0].id], undefined);
  // They survive a save and load.
  const back = store.normalize(JSON.parse(JSON.stringify(st)));
  assert.deepEqual(back.customTopics, st.customTopics);
  assert.equal(back.topics['rosen-5:5.4'].skip, true);
});

test('logSession can name a topic of the chapter and tick it', () => {
  const st = fresh();
  const bad = P.logSession(st, { date: TODAY, hours: 1, itemId: 'rosen-1', topicId: 'rosen-2:2.1', pages: 2 }, TODAY);
  assert.equal(bad.ok, false);
  const r = P.logSession(st, { date: TODAY, hours: 1.5, itemId: 'rosen-1', topicId: 'rosen-1:1.2', topicDone: true, pages: 8 }, TODAY);
  assert.equal(r.ok, true);
  assert.equal(r.entry.topicId, 'rosen-1:1.2');
  assert.ok(r.state.topics['rosen-1:1.2'].done);
  assert.equal(P.itemList(r.state, TODAY, {}).find((i) => i.id === 'rosen-1').topicsDone, 1);
  assert.equal(st.topics && Object.keys(st.topics).length, 0, 'input state untouched');
});

test('pace projections use chapters and topics: ticking topics shortens the remaining effort', () => {
  const st = fresh();
  const before = P.itemList(st, TODAY, {}).find((i) => i.id === 'cph-3');
  const s2 = Object.assign({}, st, P.setTopicDone(st, 'cph-3', 'cph-3:3.1', true, TODAY));
  const after = P.itemList(s2, TODAY, {}).find((i) => i.id === 'cph-3');
  assert.ok(after.remaining < before.remaining && after.effortHours < before.effortHours);
  assert.equal(Math.round(100 * after.done / after.total), after.pct);
  const e0 = P.project(st, TODAY, {}).lanes.P.end.likely, e1 = P.project(s2, TODAY, {}).lanes.P.end.likely;
  assert.ok(e1 <= e0);
});

test('migration from grouped rows keeps every log, entered value and finished mark', () => {
  const old = fresh();
  old.version = 3;
  old.progress = {
    'rosen-structures': { pagesRead: 0, exercisesDone: 12, unitsDone: 1.5, mastery: 8, notes: 'mine', startDate: '2027-01-04', doneDate: '' },
    'rosen-logic': { pagesRead: 0, exercisesDone: 0, unitsDone: 1, mastery: '', notes: '', startDate: '', doneDate: '2027-01-30' },
    'clrs-1': { pagesRead: 0, exercisesDone: 0, unitsDone: 0, mastery: '', notes: '', startDate: '', doneDate: '2027-02-01' },
    'leetcode-150': { pagesRead: 0, exercisesDone: 0, unitsDone: 12, mastery: '', notes: '', startDate: '', doneDate: '' },
    'islp-3': { pagesRead: 0, exercisesDone: 0, unitsDone: 0.5, mastery: '', notes: '', startDate: '', doneDate: '' },
    'ross-1': { pagesRead: 12, exercisesDone: 3, unitsDone: 0, mastery: 9, notes: 'ross', startDate: '', doneDate: '' },
    empty: { pagesRead: 0, exercisesDone: 0, unitsDone: 0, mastery: '', notes: '', startDate: '', doneDate: '' }
  };
  old.progress['sipser-3'] = { pagesRead: 0, exercisesDone: 0, unitsDone: 0, mastery: '', notes: '', startDate: '', doneDate: '2027-03-01' };
  old.logs = [
    { id: 'l1', date: '2027-01-04', hours: 2, itemId: 'rosen-structures', pages: 50, exercises: 8, topic: 'a' },
    { id: 'l2', date: '2027-01-05', hours: 3, itemId: 'rosen-structures', pages: 60, topic: 'b' },
    { id: 'l3', date: '2027-01-06', hours: 3, itemId: 'rosen-structures', pages: 60, topic: 'c' },
    { id: 'l4', date: '2027-01-07', hours: 1, itemId: 'islp-3', chapters: 0.25 },
    { id: 'l5', date: '2027-01-08', hours: 1, itemId: 'ross-1', pages: 4 },
    { id: 'l6', date: '2027-01-09', hours: 1, notes: 'no item' }
  ];
  old.blocksDone = { M1: '2027-01-24' };
  old.ticks = { k: true };
  const st = store.normalize(JSON.parse(JSON.stringify(old)));
  assert.equal(st.version, 11);
  // Logs: all kept, hours unchanged, ids valid.
  assert.equal(st.logs.length, 6);
  assert.equal(st.logs.reduce((a, l) => a + l.hours, 0), 11);
  for (const l of st.logs) if (l.itemId) assert.ok(B.byId[l.itemId], l.itemId);
  assert.equal(st.logs[3].itemId, undefined, 'ISLP was removed: only the link is cleared, the hours stay');
  assert.equal(st.logs[3].fromItem, 'islp-3');
  assert.deepEqual(st.logs.slice(0, 3).map((l) => l.itemId), ['rosen-2', 'rosen-2', 'rosen-3']);
  assert.equal(st.logs[0].fromItem, 'rosen-structures');
  assert.equal(st.logs[0].exercises, 8);
  assert.equal(st.logs[0].topic, 'a');
  // Progress: entered amounts fill the chapters in order; nothing is lost; nothing appears from nowhere.
  // Rosen now counts printed pages: a whole chapter is its real page count (ch 2 = 80 pages), half of ch 3 (50 pages) is 25.
  assert.equal(st.progress['rosen-2'].pagesRead, 80);
  assert.equal(st.progress['rosen-2'].unitsDone, 0);
  assert.equal(st.progress['rosen-3'].pagesRead, 25);
  assert.equal(st.progress['rosen-4'], undefined, 'empty chapters get no record');
  assert.equal(st.progress['rosen-2'].exercisesDone, 12);
  assert.equal(st.progress['rosen-2'].mastery, 8);
  assert.equal(st.progress['rosen-2'].notes, 'mine');
  assert.equal(st.progress['rosen-1'].doneDate, '2027-01-30');
  assert.equal(st.progress['rosen-1'].pagesRead, 120);
  // Finished marks of removed GATE books (CLRS, Sipser) moved onto every chapter the old row covered, and from there (version 6)
  // onto the official GATE topics under PW lectures: clrs-3 is "Asymptotic worst case ..." (AL-2), sipser-3 to 5 are "Turing machines" (TC-4).
  assert.equal(st.topics['pw-AL:2'].done, '2027-02-01');
  assert.equal(st.topics['pw-TC:4'].done, '2027-03-01');
  assert.equal(st.topics['pw-AL:3'], undefined, 'AL-3 also needs clrs-15 and clrs-16, which were not finished');
  assert.equal(st.progress['clrs-3'], undefined);
  assert.equal(st.progress['leetcode-1'].unitsDone, 9);
  assert.equal(st.progress['leetcode-2'].unitsDone, 3);
  // ISLP is gone: its progress is archived as it was.
  assert.ok(st.archived.entries.some((e) => e.kind === 'progress' && e.id === 'islp-3'));
  // Untouched rows are unchanged; empty records are dropped; other state is kept.
  assert.deepEqual(st.progress['ross-1'], old.progress['ross-1']);
  assert.equal(st.progress.empty, undefined);
  assert.equal(st.blocksDone.M1, '2027-01-24');
  assert.equal(st.ticks.k, true);
  // Loading the migrated state again changes nothing.
  assert.deepEqual(store.normalize(JSON.parse(JSON.stringify(st))), st);
  // The result reads sensibly in the app: Rosen ch 1 is done, ch 2 is done by pages (80 of 80), and no chapter is "89% with 0 done".
  const items = P.itemList(st, '2027-02-01', {});
  assert.equal(items.find((i) => i.id === 'rosen-1').finished, true);
  const r2 = items.find((i) => i.id === 'rosen-2');
  assert.equal(r2.finished, true);
});

test('v1 and v2 files still load, and a v3 file with no grouped rows is unchanged apart from the version', () => {
  const v3 = fresh();
  v3.version = 3;
  v3.progress = { 'ross-2': { pagesRead: 10, exercisesDone: 0, unitsDone: 0, mastery: '', notes: '', startDate: '', doneDate: '' } };
  v3.logs = [{ id: 'a', date: '2027-01-02', hours: 2, itemId: 'ross-2', pages: 5 }];
  const st = store.normalize(v3);
  assert.equal(st.progress['ross-2'].pagesRead, 10);
  assert.equal(st.logs[0].itemId, 'ross-2');
  assert.equal(st.version, 11);
  assert.equal(store.importText(JSON.stringify(Object.assign(fresh(), { version: 1 }))).ok, true);
  assert.equal(store.importText(JSON.stringify(Object.assign(fresh(), { version: 12 }))).ok, false);
});

test('every old saved id maps to real chapters', () => {
  for (const [old, list] of Object.entries(B.legacyIds)) {
    assert.ok(list.length >= 1, old);
    // Version 6 removed some books: their old ids still lead to chapter ids of those books (store.js then archives the data).
    for (const id of list) assert.ok(B.byId[id] || B.removed.books.includes(id.split('-')[0]), old + ' -> ' + id);
  }
});

test('timeline blocks reference real chapter ids', () => {
  for (const [blk, ids] of Object.entries(P.BLOCK_ITEMS)) {
    assert.ok(D.blocks.some((b) => b.id === blk), blk);
    for (const id of ids) assert.ok(B.byId[id], blk + ' -> ' + id);
  }
});
