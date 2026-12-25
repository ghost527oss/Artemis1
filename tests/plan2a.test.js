'use strict';
// Step 2a: your own plan on top of the built-in plan (plan.js), the syllabus paste parser (outline.js), shift plan, coverage, "Check these", version 13.
const test = require('node:test');
const assert = require('node:assert/strict');

const mem = new Map();
globalThis.window = globalThis;
if (!globalThis.localStorage) globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); } };
require('../app/js/schedule.js');
const D = require('../app/js/data.js');
require('../app/js/toc.js');
const G = require('../app/js/gate.js');
const B = require('../app/js/books.js');
const PL = require('../app/js/plan.js');
const O = require('../app/js/outline.js');
const P = require('../app/js/pace.js');
require('../app/js/projects.js');
require('../app/js/store.js');
const store = globalThis.A1.store;

const TODAY = '2026-12-28';
const mk = () => { const st = JSON.parse(JSON.stringify(store.defaults())); st.settings.planStart = '2026-12-21'; return st; };
const withPlan = (st, ov) => Object.assign({}, st, { plan: ov });
const ok = (r) => { assert.ok(r.ok !== false, r.error); return r; };
const base = () => ({ blockItems: P.BLOCK_ITEMS, trackBlock: {}, project: P.PROJECT_ITEMS });

/* ---------- empty overlay = built-in plan ---------- */

test('effectivePlan with an empty overlay returns the built-in plan itself', () => {
  const eff = PL.effectivePlan(D, B, PL.emptyOverlay(), base());
  assert.equal(eff.empty, true);
  assert.equal(eff.items, B.items);
  assert.equal(eff.books, B.books);
  assert.deepEqual(eff.blocksFor(2030), D.blocksFor(2030));
  assert.equal(PL.isEmpty(null), true);
  assert.equal(PL.isEmpty(undefined), true);
});

test('the engine gives the same answers with no overlay, an empty overlay and a cleaned one', () => {
  const a = mk(), b = withPlan(mk(), PL.emptyOverlay()), c = withPlan(mk(), PL.cleanOverlay({ junk: 1, books: 'x', shiftWeeks: 'a' }));
  delete a.plan;
  const ja = JSON.stringify(P.project(a, TODAY, {})), jb = JSON.stringify(P.project(b, TODAY, {})), jc = JSON.stringify(P.project(c, TODAY, {}));
  assert.equal(ja, jb); assert.equal(ja, jc);
  assert.equal(P.allItems(b).length, B.items.length);
});

/* ---------- books, chapters, topics ---------- */

function addBook3(st) {
  let ov = ok(PL.addBook(st.plan, { title: 'Linear Algebra Done Right', unit: 'pages', lane: 'M', source: 'Axler' }));
  const book = ov.id; ov = ov.overlay;
  const ids = [];
  ['Vector spaces', 'Linear maps', 'Eigenvalues'].forEach((t, i) => {
    const r = ok(PL.addItem(ov, { book, title: t, unit: 'pages', total: 30 + i }, ids));
    ov = r.overlay; ids.push(r.id);
  });
  return { st: withPlan(st, ov), book, ids };
}

test('add a book with three chapters: they join the plan, the hours grow, and nothing is in a part yet', () => {
  const { st, book, ids } = addBook3(mk());
  const items = P.allItems(st).filter((i) => i.book === book);
  assert.deepEqual(items.map((i) => i.id), ids);
  assert.deepEqual(items.map((i) => i.title), ['Vector spaces', 'Linear maps', 'Eigenvalues']);
  const list = P.itemList(st, TODAY, { scope: 'all' }).filter((i) => i.book === book);
  assert.equal(list.length, 3); assert.ok(list.every((i) => i.included && i.effortHours > 0));
  const eff = P.planOf(st);
  assert.equal(PL.coverage(eff).length, 3);
  assert.equal(P.blockOfItem(ids[0]), 'M-extra');
  const syl = P.syllabusBooks(st, TODAY, {}).find((b) => b.id === book);
  assert.equal(syl.rows.length, 3); assert.equal(syl.title, 'Linear Algebra Done Right');
});

test('edit a chapter: title, amount, page range, priority and goals; the old own resources are editable too', () => {
  let { st, ids } = addBook3(mk());
  st.plan = ok(PL.editItem(st.plan, ids[1], { title: 'Maps', total: 50 })).overlay;
  assert.equal(P.allItems(st).find((i) => i.id === ids[1]).title, 'Maps');
  assert.equal(P.allItems(st).find((i) => i.id === ids[1]).total, 50);
  st.plan = ok(PL.editItem(st.plan, ids[1], { pageStart: 10, pageEnd: 29 })).overlay;
  assert.equal(P.allItems(st).find((i) => i.id === ids[1]).total, 20);
  assert.equal(PL.editItem(st.plan, ids[1], { title: '  ' }).ok, false);
  // a built-in chapter keeps its id and its logs
  st.logs = [{ id: 'l', date: '2026-12-22', hours: 2, itemId: 'ross-1', pages: 9 }];
  st.plan = ok(PL.editItem(st.plan, 'ross-1', { title: 'Counting my way', goals: ['quant'] })).overlay;
  const r = P.allItems(st).find((i) => i.id === 'ross-1');
  assert.equal(r.title, 'Counting my way'); assert.deepEqual(r.goals, ['quant']);
  assert.equal(B.byId['ross-1'].title !== 'Counting my way', true, 'books.js is never changed');
  assert.equal(P.itemList(st, TODAY, {}).find((i) => i.id === 'ross-1').logged, 9);
});

test('add above and below a chapter, reorder with up and down, move to another book', () => {
  let { st, book, ids } = addBook3(mk());
  let r = ok(PL.addItem(st.plan, { book, title: 'Above second', unit: 'pages', total: 5 }, ids, { before: ids[1] }));
  st.plan = r.overlay;
  let order = P.allItems(st).filter((i) => i.book === book).map((i) => i.id);
  assert.deepEqual(order, [ids[0], r.id, ids[1], ids[2]]);
  r = ok(PL.addItem(st.plan, { book, title: 'Below last', unit: 'pages', total: 5 }, order, { after: ids[2] }));
  st.plan = r.overlay; order = P.allItems(st).filter((i) => i.book === book).map((i) => i.id);
  assert.equal(order[order.length - 1], r.id);
  st.plan = PL.moveWithin(st.plan, { kind: 'items', id: book }, order, order[0], 1);
  assert.equal(P.allItems(st).filter((i) => i.book === book)[1].id, order[0]);
  // up at the top does nothing
  const same = PL.moveWithin(st.plan, { kind: 'items', id: book }, order, order[0], -1);
  assert.deepEqual(same.order.items[book], st.plan.order.items[book]);
  // move a chapter to a built-in book
  const rossIds = B.items.filter((i) => i.book === 'ross').map((i) => i.id);
  st.plan = PL.moveItem(st.plan, ids[0], 'ross', rossIds, { before: rossIds[0] });
  const ross = P.allItems(st).filter((i) => i.book === 'ross').map((i) => i.id);
  assert.equal(ross[0], ids[0]); assert.equal(ross.length, rossIds.length + 1);
  assert.equal(P.itemList(st, TODAY, {}).find((i) => i.id === ids[0]).book, 'ross');
});

test('delete is soft: hidden everywhere, logs and progress kept, restore brings it back', () => {
  let { st, ids } = addBook3(mk());
  st.logs = [{ id: 'l', date: '2026-12-22', hours: 3, itemId: ids[0], pages: 10 }];
  st.progress[ids[0]] = { pagesRead: 5 };
  st.plan = PL.deleteItem(st.plan, ids[0], 'Vector spaces', TODAY, 3);
  assert.ok(!P.allItems(st).some((i) => i.id === ids[0]));
  assert.equal(st.logs[0].hours, 3); assert.equal(st.progress[ids[0]].pagesRead, 5);
  assert.deepEqual(st.plan.deleted.map((d) => [d.kind, d.id, d.name]), [['item', ids[0], 'Vector spaces']]);
  st.plan = PL.restore(st.plan, 'item', ids[0]);
  assert.ok(P.allItems(st).some((i) => i.id === ids[0]));
  assert.equal(P.itemList(st, TODAY, {}).find((i) => i.id === ids[0]).logged, 10);
  // deleting a built-in chapter and a whole book
  st.plan = PL.deleteItem(st.plan, 'ross-2', 'Ross 2', TODAY, 0);
  assert.ok(!P.allItems(st).some((i) => i.id === 'ross-2'));
  st.plan = PL.deleteBook(st.plan, 'ross', 'Ross', TODAY, 10, 0);
  assert.ok(!P.allItems(st).some((i) => i.book === 'ross'));
  assert.ok(!P.syllabusBooks(st, TODAY, {}).some((b) => b.id === 'ross'));
  st.plan = PL.restore(PL.restore(st.plan, 'book', 'ross'), 'item', 'ross-2');
  assert.equal(P.allItems(st).filter((i) => i.book === 'ross').length, B.items.filter((i) => i.book === 'ross').length);
});

test('topics: rename and delete a built-in topic, reorder, ticks kept', () => {
  const st = mk(), it = B.items.find((i) => i.topics.length >= 3);
  const [t1, t2, t3] = it.topics;
  st.topics[t1.id] = { done: '2026-12-22' };
  st.plan = ok(PL.renameTopic(st.plan, t1.id, 'My first')).overlay;
  st.plan = PL.deleteTopic(st.plan, t2.id, t2.title, TODAY);
  let list = P.topicList(st, it.id);
  assert.equal(list[0].title, 'My first'); assert.equal(list[0].done, true);
  assert.ok(!list.some((t) => t.id === t2.id));
  st.plan = PL.moveWithin(st.plan, { kind: 'topics', id: it.id }, list.map((t) => t.id), t1.id, 1);
  list = P.topicList(st, it.id);
  assert.equal(list[1].id, t1.id);
  assert.equal(PL.renameTopic(st.plan, t1.id, ' ').ok, false);
  st.plan = PL.restore(st.plan, 'topic', t2.id);
  assert.ok(P.topicList(st, it.id).some((t) => t.id === t2.id));
  assert.equal(P.topicList(st, it.id).length, it.topics.length);
});

/* ---------- parts ---------- */

test('parts: add, insert between, reorder, rename, move chapters in and out, delete', () => {
  let { st, ids } = addBook3(mk());
  const lane = () => P.planOf(st).blocksFor(2030).filter((b) => b.lane === 'M').map((b) => b.id);
  const before = lane();
  let r = ok(PL.addPart(st.plan, { title: 'Linear algebra', lane: 'M', before: before[1], items: ids }, before));
  st.plan = r.overlay; const pid = r.id;
  assert.deepEqual(lane().slice(0, 3), [before[0], pid, before[1]]);
  assert.deepEqual(P.BLOCK_ITEMS[pid], ids);
  assert.equal(P.blockOfItem(ids[0]), pid);
  assert.equal(PL.coverage(P.planOf(st)).length, 0);
  assert.equal(P.blockName(pid), 'Linear algebra');
  // the part is scheduled with the chapters' hours
  const blk = P.project(st, TODAY, {}).blocks.find((b) => b.id === pid);
  assert.ok(blk.hours > 0 && blk.likely.end >= blk.likely.start);
  // up, down
  st.plan = PL.moveWithin(st.plan, { kind: 'parts', id: 'M' }, lane(), pid, -1);
  assert.equal(lane()[0], pid);
  st.plan = ok(PL.editPart(st.plan, pid, { title: 'Algebra' })).overlay;
  P.planOf(st); assert.equal(P.blockName(pid), 'Algebra');
  // move a chapter out of the part: coverage warns
  st.plan = PL.assign(st.plan, ids[2], '');
  assert.deepEqual(PL.coverage(P.planOf(st)).map((c) => c.id), [ids[2]]);
  assert.deepEqual(P.BLOCK_ITEMS[pid], [ids[0], ids[1]]);
  // move a built-in chapter into the part and back to nowhere
  st.plan = PL.assign(st.plan, 'rosen-1', pid);
  P.planOf(st); assert.equal(P.blockOfItem('rosen-1'), pid);
  // delete the part: its chapters go to the extras bucket and the warning lists them
  st.plan = PL.deletePart(st.plan, pid, 'Algebra', TODAY, 3, 0);
  assert.ok(!lane().includes(pid));
  P.planOf(st); assert.equal(P.blockOfItem(ids[0]), 'M-extra');
  assert.ok(PL.coverage(P.planOf(st)).length >= 3);
  st.plan = PL.restore(st.plan, 'part', pid);
  assert.ok(lane().includes(pid));
  // deleting a built-in part keeps its chapters in the extras bucket
  const m1 = before[0];
  st.plan = PL.deletePart(st.plan, m1, 'M1', TODAY, 0, 0);
  assert.ok(!lane().includes(m1));
});

test('work left: the hours you type replace the calculated hours; Use calculated resets', () => {
  let st = mk();
  const calc = P.project(st, TODAY, {}).blocks.find((b) => b.id === 'M2').hours;
  st.plan = ok(PL.setPartHours(st.plan, 'M2', 7)).overlay;
  assert.equal(P.project(st, TODAY, {}).blocks.find((b) => b.id === 'M2').hours, 7);
  assert.ok(calc !== 7);
  st.plan = ok(PL.setPartHours(st.plan, 'M2', null)).overlay;
  assert.equal(P.project(st, TODAY, {}).blocks.find((b) => b.id === 'M2').hours, calc);
  assert.equal(PL.setPartHours(st.plan, 'M2', -3).ok, false);
  assert.equal(PL.isEmpty(st.plan), true, 'resetting leaves an empty overlay');
});

/* ---------- shift plan ---------- */

test('shift plan moves movable parts by whole weeks, never fixed parts or built-in deadlines', () => {
  const st = mk(), moved = JSON.parse(JSON.stringify(st));
  moved.plan = PL.setShift(moved.plan, 2);
  const a = P.project(st, TODAY, {}), b = P.project(moved, TODAY, {});
  const blocksD = D.blocksFor(2030);
  let movedCount = 0, fixedCount = 0;
  a.blocks.forEach((x) => {
    const y = b.blocks.find((z) => z.id === x.id), def = blocksD.find((z) => z.id === x.id);
    if (x.done || x.skipped || !def) return;
    if (def.notBefore) { assert.equal(y.likely.start, x.likely.start, x.id); fixedCount++; }
    else { assert.equal(require('../app/js/schedule.js').diffDays(y.likely.end, x.likely.end), 14, x.id); movedCount++; }
  });
  assert.ok(movedCount > 5 && fixedCount >= 1, movedCount + ' moved, ' + fixedCount + ' fixed');
  // deadlines are untouched by the shift
  assert.deepEqual(a.deadlines.map((d) => d.date), b.deadlines.map((d) => d.date));
  // earlier
  moved.plan = PL.setShift(moved.plan, -1);
  assert.equal(require('../app/js/schedule.js').diffDays(P.project(moved, TODAY, {}).blocks.find((x) => x.id === 'M2').likely.end, a.blocks.find((x) => x.id === 'M2').likely.end), -7);
  moved.plan = PL.setShift(moved.plan, 0);
  assert.equal(JSON.stringify(P.project(moved, TODAY, {})), JSON.stringify(a));
  assert.equal(PL.shiftText(2), '+2 weeks'); assert.equal(PL.shiftText(-1), '-1 week'); assert.equal(PL.shiftText(0), '0 weeks');
});

test('your own deadline moves with the plan only when it asks to', () => {
  assert.equal(PL.deadlineDate({ date: '2027-03-01', moves: true }, 2), '2027-03-15');
  assert.equal(PL.deadlineDate({ date: '2027-03-01', moves: false }, 2), '2027-03-01');
  assert.equal(PL.deadlineDate({ date: '2027-03-01' }, 2), '2027-03-01');
  assert.equal(PL.deadlineDate({ date: '2027-03-15', moves: true }, -2), '2027-03-01');
  const raw = Object.assign(store.defaults(), { customDeadlines: [{ id: 'C-1', title: 'x', date: '2027-03-01', moves: true }] });
  assert.equal(store.normalize(JSON.parse(JSON.stringify(raw))).customDeadlines[0].moves, true);
});

/* ---------- advice ---------- */

test('coverage: nothing is left out silently, but the built-in extras do not nag', () => {
  const st = mk();
  assert.deepEqual(PL.coverage(P.planOf(st)), []);
  st.plan = PL.deleteItem(st.plan, 'ross-1', 'x', TODAY, 0);
  assert.deepEqual(PL.coverage(P.planOf(st)), [], 'a hidden chapter is not left out, it is deleted');
  st.plan = PL.assign(PL.restore(st.plan, 'item', 'ross-1'), 'ross-1', '');
  assert.deepEqual(PL.coverage(P.planOf(st)).map((c) => c.id), ['ross-1']);
});

test('Check these: Must-do chapters with no GATE topic and only Quant, SWE or AI/ML goals; Keep removes one', () => {
  const st = mk(), eff = P.planOf(st), idx = PL.gateIndex(G);
  const tagOf = (it) => it.tag;
  const list = PL.checkThese(eff, idx, tagOf);
  assert.ok(list.every((it) => it.goals.length && !it.goals.includes('gate') && it.tag === 'essential' && !(idx[it.id] || []).length));
  if (list.length) {
    st.plan = PL.keepItem(st.plan, list[0].id);
    assert.equal(PL.checkThese(P.planOf(st), idx, tagOf).length, list.length - 1);
  }
  const rosen = B.items.find((i) => i.id === 'rosen-1');
  const why = PL.whyNeeded(rosen, idx);
  assert.ok(why.reason.length > 0 && Array.isArray(why.gate) && Array.isArray(why.goals));
  assert.ok((idx['rosen-1'] || []).length > 0);
});

test('two-step delete wording', () => {
  const c = PL.confirmText('part', 'Algebra', { n: 3, hours: 4.25 });
  assert.equal(c.first, 'Delete Algebra? It has 3 chapters and 4.3 hours logged');
  assert.equal(c.second, 'Really delete? You can undo this from Settings > Data > Restore deleted');
  assert.equal(c.yes, 'Delete'); assert.equal(c.no, 'Cancel');
  assert.match(PL.confirmText('part', 'A', { n: 1, hours: 0 }).first, /1 chapter and 0 hours/);
});

/* ---------- save and load ---------- */

test('the overlay survives save, export and import, and cleans bad input', () => {
  let { st } = addBook3(mk());
  st.plan = PL.setShift(st.plan, 3);
  st.plan = PL.deletePart(st.plan, 'M1', 'M1', TODAY, 0, 0);
  const text = JSON.stringify(st), back = store.importText(text);
  assert.equal(back.ok, true);
  assert.deepEqual(back.state.plan, st.plan);
  assert.equal(store.normalize(JSON.parse(text)).version, 13);
  const bad = JSON.parse(text);
  bad.plan.items.push({ id: '<b>', book: 'x', title: 't' }); bad.plan.shiftWeeks = 'many'; bad.plan.deleted.push({ kind: 'nope', id: 'a' });
  const clean = store.normalize(bad).plan;
  assert.equal(clean.shiftWeeks, 0); assert.equal(clean.deleted.length, 1); assert.equal(clean.items.length, 3);
});

test('version 12 saves migrate to 13 with every field kept and an empty overlay', () => {
  const raw = JSON.parse(JSON.stringify(Object.assign(store.defaults(), { version: 12 })));
  delete raw.plan;
  raw.logs = [{ id: 'k', date: '2027-01-02', lane: 'M', topic: 't', hours: 2, itemId: 'ross-1', pages: 9 }];
  raw.customItems = [{ id: 'cu1', title: 'Mine', unit: 'pages', lane: 'M', priority: 'stretch', goals: [], chapters: [{ name: 'One', total: 10 }] }];
  raw.customTopics = { 'ross-1': [{ id: 'u:ross-1:1', title: 'mine' }] };
  raw.blocksDone = { M1: '2027-01-30' };
  raw.customDeadlines = [{ id: 'C-1', title: 'd', date: '2027-04-01', url: '', status: 'watching', notes: '' }];
  [1, 5, 9, 10, 11, 12].forEach((v) => {
    const r = JSON.parse(JSON.stringify(raw)); r.version = v;
    const st = store.normalize(r);
    assert.equal(st.version, 13, 'v' + v);
    assert.equal(PL.isEmpty(st.plan), true, 'v' + v);
    assert.equal(st.logs[0].hours, 2); assert.equal(st.blocksDone.M1, '2027-01-30');
  });
  const st = store.normalize(raw);
  assert.equal(st.customItems[0].id, 'cu1'); assert.equal(st.customTopics['ross-1'][0].title, 'mine'); assert.equal(st.customDeadlines.length, 1);
  assert.deepEqual(store.defaults().plan, PL.emptyOverlay());
  // your older own resource is editable through the overlay and its logs still link
  st.logs.push({ id: 'k2', date: '2027-01-03', hours: 1, itemId: 'cu1-1', pages: 2 });
  st.plan = ok(PL.editItem(st.plan, 'cu1-1', { title: 'Renamed' })).overlay;
  assert.equal(P.allItems(st).find((i) => i.id === 'cu1-1').title, 'Renamed');
});

/* ---------- paste a syllabus ---------- */

const rows = (t) => O.parseOutline(t).map((r) => r.level + ' ' + r.title);

test('outline parser: numbered, keyword, dotted, bullets, indents', () => {
  assert.deepEqual(rows('1. Sets\n2) Logic\nChapter 3: Graphs\nUnit 4 - Trees\nCh 5 Counting\nModule 6: Proofs'),
    ['1 Sets', '1 Logic', '1 Graphs', '1 Trees', '1 Counting', '1 Proofs']);
  assert.deepEqual(rows('Chapter 1: Sets\n1.1 Basics\n1.1.2 Venn\n- Union\n* Meet\n\u2022 Join\n  indented plain\nplain line'),
    ['1 Sets', '2 Basics', '2 Venn', '2 Union', '2 Meet', '2 Join', '2 indented plain', '2 plain line']);
});

test('outline parser: messy input (mixed styles, blank lines, tabs, Windows line endings, numbers inside sentences)', () => {
  const t = '\r\n1. Algebra\r\n\r\n\t1.1 Groups\r\n\t- Rings\r\n  solve 2.5 liters of water in 3.2 steps\r\nChapter 2 - Calculus\r\n\t1. Limits\r\n\t2. Series\r\n\r\n3) Probability\r\n3.1 Bayes\r\n';
  assert.deepEqual(rows(t), ['1 Algebra', '2 Groups', '2 Rings', '2 solve 2.5 liters of water in 3.2 steps', '1 Calculus', '2 Limits', '2 Series', '1 Probability', '2 Bayes']);
  assert.deepEqual(rows(''), []); assert.deepEqual(rows('   \n\t\n'), []); assert.deepEqual(rows(null), []);
  // topics with no chapter yet start one
  assert.deepEqual(rows('Intro\n- a'), ['1 Intro', '2 a']);
  assert.equal(O.parseOutline('x'.repeat(500))[0].title.length, 150);
});

test('outline fixes: rename, remove, indent (merge), outdent (split), move a topic', () => {
  let r = O.parseOutline('1. A\n- a1\n- a2\n2. B\n- b1\n3. C');
  assert.deepEqual(O.toChapters(r), [{ title: 'A', topics: ['a1', 'a2'] }, { title: 'B', topics: ['b1'] }, { title: 'C', topics: [] }]);
  assert.deepEqual(O.toChapters(O.indent(r, 3)), [{ title: 'A', topics: ['a1', 'a2', 'B', 'b1'] }, { title: 'C', topics: [] }]);
  assert.deepEqual(O.toChapters(O.outdent(r, 2)).map((c) => c.title), ['A', 'a2', 'B', 'C']);
  assert.deepEqual(O.toChapters(O.moveTopic(r, 1, 3)), [{ title: 'A', topics: ['a2'] }, { title: 'B', topics: ['b1', 'a1'] }, { title: 'C', topics: [] }]);
  assert.deepEqual(O.toChapters(O.remove(r, 3)).map((c) => c.title), ['A', 'C']);
  assert.equal(O.rename(r, 0, 'Z')[0].title, 'Z'); assert.equal(O.rename(r, 0, '  ')[0].title, 'A');
  assert.equal(O.indent(r, 0)[0].level, 1, 'the first chapter cannot merge');
});

test('paste a syllabus into a new resource, then into an existing one', () => {
  const chapters = O.toChapters(O.parseOutline('1. Sets\n1.1 Venn\n1.2 Maps\n2. Logic\n- Truth tables'));
  const st = mk();
  const res = O.importInto(PL, st.plan, st.customTopics, chapters, { newBook: { title: 'My notes', unit: 'lectures', lane: 'M' }, amount: 4, tag: 'essential', goals: ['gate'], part: 'new', partTitle: 'My notes part', lane: 'M' }, ['M1']);
  assert.equal(res.ok, true);
  st.plan = res.overlay; st.customTopics = res.customTopics;
  assert.equal(res.chapterIds.length, 2);
  const items = P.allItems(st).filter((i) => i.book === res.bookId);
  assert.deepEqual(items.map((i) => [i.title, i.total, i.unit, i.tag]), [['Sets', 4, 'lectures', 'essential'], ['Logic', 4, 'lectures', 'essential']]);
  assert.deepEqual(P.topicList(st, res.chapterIds[0]).map((t) => t.title), ['Venn', 'Maps']);
  assert.deepEqual(P.BLOCK_ITEMS[res.partId], res.chapterIds);
  assert.equal(PL.coverage(P.planOf(st)).length, 0);
  // append to the same book, no part
  const more = O.importInto(PL, st.plan, st.customTopics, O.toChapters(O.parseOutline('3. Graphs')), { book: res.bookId, unit: 'lectures', amount: 2, ids: items.map((i) => i.id) });
  st.plan = more.overlay;
  assert.deepEqual(P.allItems(st).filter((i) => i.book === res.bookId).map((i) => i.title), ['Sets', 'Logic', 'Graphs']);
  assert.equal(O.importInto(PL, st.plan, {}, [], {}).ok, false);
  assert.equal(O.importInto(PL, st.plan, {}, chapters, { newBook: { title: '' } }).ok, false);
});

test('the effective plan is computed once per overlay (cached)', () => {
  const { st } = addBook3(mk());
  const a = P.planOf(st), b = P.planOf(st);
  assert.equal(a, b);
  const st2 = Object.assign({}, st, { plan: PL.setShift(st.plan, 1) });
  assert.notEqual(P.planOf(st2), a);
  assert.equal(P.planOf(st2).shiftWeeks, 1);
});

/* ---------- the screens ---------- */

test('the editors, paste popup, shift control and restore list are wired into the app and the offline cache', () => {
  const fs = require('node:fs'), path = require('node:path');
  const app = fs.readFileSync(path.join(__dirname, '..', 'app/js/app.js'), 'utf8'), sw = fs.readFileSync(path.join(__dirname, '..', 'app/sw.js'), 'utf8');
  const html = fs.readFileSync(path.join(__dirname, '..', 'app/index.html'), 'utf8');
  ['Add resource', 'Paste syllabus', 'Shift plan', 'Restore deleted', 'Moves with the plan', 'Check these', 'Use calculated', 'Chapter name', 'Add above', 'Add below', 'Really delete', 'in no part', 'Why needed'].forEach((t) => assert.ok(app.includes(t), t));
  ['./js/plan.js', './js/outline.js'].forEach((f) => assert.ok(sw.includes(f), f));
  assert.ok(html.indexOf('js/plan.js') < html.indexOf('js/pace.js') && html.indexOf('js/outline.js') < html.indexOf('js/app.js'));
  assert.ok(!/\.innerHTML\s*=/.test(app + fs.readFileSync(path.join(__dirname, '..', 'app/js/plan.js'), 'utf8')));
});
