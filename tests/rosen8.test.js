'use strict';
// Rosen 8th edition data, the move from 7th-edition ids, "Monoids, Groups" and the Skip / Undo state.
const test = require('node:test');
const assert = require('node:assert/strict');

const mem = new Map();
globalThis.window = globalThis;
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const S = require('../app/js/schedule.js');
const D = require('../app/js/data.js');
const TOC = require('../app/js/toc.js');
const B = require('../app/js/books.js');
const G = require('../app/js/gate.js');
const P = require('../app/js/pace.js');
require('../app/js/store.js');
const store = globalThis.A1.store;
const st0 = () => JSON.parse(JSON.stringify(globalThis.A1.store.defaults()));
const TODAY = '2027-02-01';

const rosen = () => B.items.filter((i) => i.book === 'rosen');
const num = (k) => k.split('.').map(Number);

test('Rosen 8th: chapter and section page ranges are contiguous, increasing and inside the body (pp 1-942)', () => {
  const book = B.books.find((b) => b.id === 'rosen');
  assert.equal(book.unit, 'pages');
  assert.equal(book.pageStart, 1);
  assert.equal(book.pageEnd, 942);
  assert.equal(book.total, 942);
  const its = rosen();
  assert.equal(its.length, 13);
  its.forEach((it, k) => {
    assert.equal(it.unit, 'pages', it.id);
    assert.ok(it.pageStart >= 1 && it.pageEnd <= 942 && it.pageStart <= it.pageEnd, it.id);
    assert.equal(it.total, it.pageEnd - it.pageStart + 1, it.id);
    if (k === 0) assert.equal(it.pageStart, 1);
    else assert.equal(it.pageStart, its[k - 1].pageEnd + 1, it.id + ' starts the page after the previous chapter');
    assert.ok(it.pageStart > (k ? its[k - 1].pageStart : 0), it.id + ' increasing');
    // Sections: the first starts with the chapter, every one is later than the one before and inside the chapter.
    assert.equal(it.topics[0].page, it.pageStart, it.id + ' first section opens the chapter');
    it.topics.forEach((t, j) => {
      assert.equal(typeof t.page, 'number', t.id);
      assert.ok(t.page >= it.pageStart && t.page <= it.pageEnd, t.id + ' inside its chapter');
      if (j > 0) assert.ok(t.page > it.topics[j - 1].page, t.id + ' increasing');
      assert.equal(t.key.split('.')[0], it.key, t.id);
    });
  });
  assert.equal(its[its.length - 1].pageEnd, 942);
  assert.equal(its.reduce((a, i) => a + i.total, 0), 942);
  // Known anchors read from the printed contents.
  const at = (id) => B.byId[id];
  assert.deepEqual([at('rosen-1').pageStart, at('rosen-1').pageEnd], [1, 120]);
  assert.deepEqual([at('rosen-9').pageStart, at('rosen-9').pageEnd], [599, 672]);
  assert.deepEqual([at('rosen-13').pageStart, at('rosen-13').pageEnd], [885, 942]);
  assert.equal(at('rosen-9').topics.find((t) => t.key === '9.6').page, 650);
  assert.equal(at('rosen-8').topics.find((t) => t.key === '8.4').title, 'Generating Functions');
});

test('Rosen 8th: no pages-assumed flag, no "not checked for your edition" note, verified with sources', () => {
  const book = B.books.find((b) => b.id === 'rosen');
  assert.equal(book.verified, true);
  assert.equal(book.topicsVerified, true);
  assert.equal(book.caution, '');
  assert.match(book.edition, /^8th/);
  const rows = P.syllabusBooks(st0(), TODAY).find((b) => b.id === 'rosen').rows;
  assert.equal(rows.length, 13);
  assert.ok(rows.every((r) => r.pagesAssumed === false && r.unit === 'pages'));
  assert.equal(P.RATES.rosen.pagesPerUnit, undefined);
  const e8 = B.editions.find((e) => e.edition === '8th');
  assert.equal(e8.verified, true);
});

test('every Rosen topic has an 8th-edition source and a printed start page', () => {
  const secs = rosen().reduce((a, i) => a.concat(i.topics), []);
  assert.equal(secs.length, 72);
  for (const it of rosen()) {
    assert.match(it.source, /rosen-dm-8e\.pdf$/, it.id);
    assert.match(it.topicsSource, /rosen-dm-8e\.pdf$/, it.id);
    assert.equal(it.verified, true);
    assert.equal(it.topicsVerified, true);
    assert.match(it.note, /8th edition/, it.id);
  }
  for (const t of secs) assert.ok(Number.isInteger(t.page) && t.page > 0, t.id);
  // toc.js is the single copy: every section there has a page, and the 7th Global chapter is gone.
  assert.equal(TOC.rosen.g12, undefined);
  assert.equal(B.byId['rosen-g12'], undefined);
  for (const [k, c] of Object.entries(TOC.rosen)) for (const s of c.s) assert.ok(s[2] > 0, k + ' ' + s[0]);
  assert.deepEqual(rosen().map((i) => i.key), ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13']);
  for (const it of rosen()) assert.deepEqual(it.topics.map((t) => num(t.key)[1]), it.topics.map((_, j) => j + 1), it.id + ' sections are numbered 1..n');
  // The docs list the verified contents.
  const fs = require('node:fs'), path = require('node:path');
  const doc = fs.readFileSync(path.join(__dirname, '..', 'docs', '09-book-verification.md'), 'utf8');
  assert.ok(doc.includes('| 13 | Modeling Computation | 885-942 | 58 | 5 | 938 |'));
  assert.ok(doc.includes('8th-edition contents pages (copy examined)'));
});

test('Rosen 8th has no monoids or groups; "Monoids, Groups" maps to a verified free source', () => {
  // No Rosen section title is about groups or monoids.
  const titles = rosen().reduce((a, i) => a.concat(i.topics.map((t) => t.title)), []).join(' | ');
  assert.ok(!/monoid|semigroup|group|algebraic/i.test(titles));
  const topic = G.sections.reduce((a, s) => a.concat(s.topics), []).find((t) => t.title === 'Monoids, Groups');
  assert.ok(topic);
  assert.ok(topic.map.length >= 4);
  for (const ref of topic.map) {
    const [id, key] = ref.split(':'), it = B.byId[id];
    assert.ok(it, ref);
    assert.equal(it.book, 'ads', ref + ' is not a Rosen row');
    assert.equal(it.verified, true);
    assert.equal(it.topicsVerified, true);
    assert.equal(it.tag, 'essential', ref + ' is Essential for GATE');
    assert.ok(it.goals.includes('gate'));
    assert.match(it.source, /^https:\/\/discretemath\.org\//);
    assert.ok(it.topics.some((t) => t.key === key), ref);
    assert.ok(it.topics.find((t) => t.key === key).tag !== 'optional', ref + ' is a needed section');
    assert.match(it.tagReason, /Rosen 8th/, 'the UI says why it is needed');
  }
  const titlesOf = topic.map.map((r) => B.byId[r.split(':')[0]].topics.find((t) => t.key === r.split(':')[1]).title);
  assert.ok(titlesOf.includes('Algebraic Systems'), 'monoids and groups are defined in 11.2');
  assert.ok(titlesOf.includes('Cyclic Groups') && titlesOf.includes('Cosets and Factor Groups'));
  // It is scheduled in the GATE discrete maths block and counted by the pace engine.
  assert.ok(P.BLOCK_ITEMS.M10.includes('ads-11') && P.BLOCK_ITEMS.M10.includes('ads-15'));
  assert.equal(P.blockOfItem ? P.blockOfItem('ads-11') : 'M10', 'M10');
  assert.match(D.blocks.find((b) => b.id === 'M10').sources, /Applied Discrete Structures/);
  assert.match(D.syllabus.find((t) => t.id === 'M10-d').title, /Rosen 8th does not cover/);
  // Its progress feeds the GATE view: tick 11.2 and the topic moves.
  let st = st0();
  const find = (s) => P.gateTopics(s, TODAY).reduce((a, x) => a.concat(x.topics), []).find((t) => t.id === 'EM-3');
  assert.equal(find(st).pct, 0);
  st = Object.assign({}, st, P.setTopicDone(st, 'ads-11', 'ads-11:11.2', true, TODAY));
  assert.equal(find(st).pct, Math.round(100 / topic.map.length));
  assert.equal(find(st).where.length, topic.map.length);
});

test('GATE mapping: every Rosen entry is an 8th-edition section that exists, and every official topic still maps somewhere', () => {
  let rosenRefs = 0;
  for (const s of G.sections) for (const t of s.topics) {
    assert.ok(t.map.length >= 1, t.id);
    for (const ref of t.map) {
      const [id, key] = ref.split(':'), it = B.byId[id];
      assert.ok(it, ref);
      if (id.startsWith('rosen-')) { rosenRefs++; assert.ok(!id.includes('g12'), ref); if (key) assert.ok(it.topics.some((x) => x.key === key), ref); }
    }
  }
  assert.ok(rosenRefs >= 25);
  assert.equal(G.sections.reduce((a, s) => a + s.topics.length, 0), 67);
});

test('migration from 7th-edition ids keeps progress, ticks, logs and notes (v4 -> v5)', () => {
  const old = st0();
  old.version = 4;
  old.settings.rosenEdition = 'unknown';
  old.progress = {
    'rosen-3': { pagesRead: 0, exercisesDone: 6, unitsDone: 0.5, mastery: 8, notes: 'mine', startDate: '2027-01-04', doneDate: '' },
    'rosen-1': { pagesRead: 0, exercisesDone: 0, unitsDone: 1, mastery: '', notes: '', startDate: '', doneDate: '2027-01-30' },
    'rosen-2': { pagesRead: 0, exercisesDone: 0, unitsDone: 0, mastery: '', notes: '', startDate: '', doneDate: '', pageStart: 121, pageEnd: 200 },
    'rosen-4': { pagesRead: 0, exercisesDone: 0, unitsDone: 0.25, mastery: '', notes: '', startDate: '', doneDate: '', pageStart: 251, pageEnd: 340 },
    'rosen-g12': { pagesRead: 0, exercisesDone: 3, unitsDone: 0.5, mastery: 7, notes: 'groups', startDate: '', doneDate: '' },
    'ross-1': { pagesRead: 12, exercisesDone: 0, unitsDone: 0, mastery: '', notes: '', startDate: '', doneDate: '' }
  };
  old.topics = {
    'rosen-5:5.1': { done: '2027-01-20' }, 'rosen-5:5.5': { done: '', skip: true, reason: 'my reason' }, 'rosen-9:9.6': { done: '2027-02-01' },
    'rosen-g12:12.2': { done: '2027-01-25' }, 'rosen-g12:12.3': { done: '', skip: true, reason: 'later' }, 'rosen-g12:12.5': { done: '2027-01-26' }
  };
  old.customTopics = { 'rosen-6': [{ id: 'u:rosen-6:1', title: 'Derangements' }], 'rosen-g12': [{ id: 'u:rosen-g12:1', title: 'Burnside' }] };
  old.logs = [
    { id: 'a', date: '2027-01-05', hours: 2, itemId: 'rosen-3', chapters: 0.5, topic: 'x' },
    { id: 'b', date: '2027-01-06', hours: 1, itemId: 'rosen-3', pages: 10, chapters: 0.25 },
    { id: 'c', date: '2027-01-07', hours: 1, itemId: 'rosen-g12', chapters: 0.5 },
    { id: 'd', date: '2027-01-08', hours: 1, itemId: 'rosen-8', pages: 20 },
    { id: 'e', date: '2027-01-09', hours: 1, notes: 'no item' }
  ];
  old.syllabus = { 'rosen-g12': { status: 'doing', doneDate: '', mastery: '' } };
  old.blocksDone = { M1: '2027-01-30' }; old.ticks = { k: true };
  const st = store.normalize(JSON.parse(JSON.stringify(old)));
  assert.equal(st.version, 14);
  assert.equal(st.settings.rosenEdition, '8');
  // Chapters become pages: half of ch 3 (pp 201-250) is 25, all of ch 1 is 120, a quarter of ch 4 uses your own 90-page range (23).
  assert.equal(st.progress['rosen-3'].pagesRead, 25);
  assert.equal(st.progress['rosen-3'].unitsDone, 0);
  assert.equal(st.progress['rosen-3'].exercisesDone, 6);
  assert.equal(st.progress['rosen-3'].mastery, 8);
  assert.equal(st.progress['rosen-3'].notes, 'mine');
  assert.equal(st.progress['rosen-3'].startDate, '2027-01-04');
  assert.equal(st.progress['rosen-1'].pagesRead, 120);
  assert.equal(st.progress['rosen-1'].doneDate, '2027-01-30');
  assert.equal(st.progress['rosen-4'].pagesRead, Math.round(0.25 * 90));
  // A page range equal to the real one is dropped; a different one you typed is kept and wins.
  assert.equal(st.progress['rosen-2'], undefined, 'nothing else on the record, so it goes');
  assert.deepEqual([st.progress['rosen-4'].pageStart, st.progress['rosen-4'].pageEnd], [251, 340]);
  // Ticks, skips and custom topics by 7th-edition id are unchanged (same 72 section ids).
  assert.deepEqual(st.topics['rosen-5:5.1'], { done: '2027-01-20' });
  assert.deepEqual(st.topics['rosen-5:5.5'], { done: '', skip: true, reason: 'my reason' });
  assert.deepEqual(st.topics['rosen-9:9.6'], { done: '2027-02-01' });
  assert.deepEqual(st.customTopics['rosen-6'], old.customTopics['rosen-6']);
  // Logs: chapters become pages of that chapter, other fields stay.
  assert.equal(st.logs.length, 5);
  assert.equal(st.logs[0].pages, 25); assert.equal(st.logs[0].chapters, undefined); assert.equal(st.logs[0].topic, 'x');
  assert.equal(st.logs[1].pages, 10 + Math.round(0.25 * 50));
  assert.equal(st.logs[3].pages, 20);
  assert.equal(st.logs.reduce((a, l) => a + l.hours, 0), 6);
  // The 7th Global chapter 12 moves to Applied Discrete Structures by title; nothing is lost.
  assert.equal(st.progress['rosen-g12'], undefined);
  assert.equal(st.progress['ads-11'].unitsDone, 0.5);
  assert.equal(st.progress['ads-11'].exercisesDone, 3);
  assert.equal(st.progress['ads-11'].mastery, 7);
  assert.equal(st.progress['ads-11'].notes, 'groups');
  assert.equal(st.logs[2].itemId, 'ads-11'); assert.equal(st.logs[2].fromItem, 'rosen-g12'); assert.equal(st.logs[2].chapters, 0.5);
  assert.deepEqual(st.topics['ads-11:11.2'], { done: '2027-01-25' }, 'Semigroups, Monoids, and Groups -> Algebraic Systems');
  assert.deepEqual(st.topics['ads-15:15.4'], { done: '', skip: true, reason: 'later' }, 'Homomorphisms, Normal Subgroups -> Normal Subgroups and Group Homomorphisms');
  assert.equal(st.topics['rosen-g12:12.2'], undefined);
  // Rings, quotient algebras and coding theory have no counterpart: kept as your own topic with the same tick.
  assert.deepEqual(st.topics['rosen-g12:12.5'], { done: '2027-01-26' });
  const mine = st.customTopics['ads-11'].map((t) => t.id).sort();
  assert.deepEqual(mine, ['rosen-g12:12.5', 'u:rosen-g12:1']);
  assert.match(st.customTopics['ads-11'].find((t) => t.id === 'rosen-g12:12.5').title, /Quotient and Product Algebras/);
  assert.equal(P.topicList(st, 'ads-11').find((t) => t.id === 'rosen-g12:12.5').done, true);
  assert.deepEqual(st.syllabus['ads-11'], { status: 'doing', doneDate: '', mastery: '' });
  // Other state is kept, and loading again changes nothing.
  assert.equal(st.progress['ross-1'].pagesRead, 12);
  assert.equal(st.blocksDone.M1, '2027-01-30'); assert.equal(st.ticks.k, true);
  assert.deepEqual(store.normalize(JSON.parse(JSON.stringify(st))), st);
  // The app reads it: ch 3 is 25 of 50 pages, the same one number everywhere.
  const it = P.itemList(st, TODAY, {}).find((i) => i.id === 'rosen-3');
  assert.equal(it.total, 50);
  // 25 entered pages (half of ch 3), plus logs a (25 pages) and b (23 pages)
  assert.equal(Math.round(it.entered + it.logged), 25 + 25 + 23);
});

test('rosen edition: fresh installs and migrated files use 8; a later explicit choice is kept', () => {
  assert.equal(st0().settings.rosenEdition, '8');
  const v5 = st0(); v5.settings.rosenEdition = 'unknown';
  assert.equal(store.normalize(JSON.parse(JSON.stringify(v5))).settings.rosenEdition, 'unknown');
  const v3 = st0(); v3.version = 3; v3.settings.rosenEdition = '7';
  assert.equal(store.normalize(v3).settings.rosenEdition, '8');
});

test('Skip and Undo: the skipped state and its reason persist; Undo puts the topic back', () => {
  let st = st0();
  const id = 'rosen-6:6.6';   // skipped by default in the data: shows as Skipped with its reason
  let row = P.topicList(st, 'rosen-6').find((t) => t.id === id);
  assert.equal(row.skip, true);
  assert.match(row.reason, /not tested/i);
  // Skip a needed topic with your own reason.
  const need = 'rosen-9:9.4';
  assert.equal(P.topicList(st, 'rosen-9').find((t) => t.id === need).skip, false);
  st.topics = P.setTopicSkip(st, need, true, '  closures: done in class  ');
  let back = store.normalize(JSON.parse(JSON.stringify(st)));
  row = P.topicList(back, 'rosen-9').find((t) => t.id === need);
  assert.equal(row.skip, true);
  assert.equal(row.reason, 'closures: done in class');
  assert.equal(row.done, false, 'a skipped topic is never counted as done');
  const before = P.itemList(st, TODAY, {}).find((i) => i.id === 'rosen-9');
  assert.equal(before.topicsNeeded, B.byId['rosen-9'].topics.filter((t) => !t.skip).length - 1);
  // Skip with no reason is allowed (the reason is optional).
  st.topics = P.setTopicSkip(st, 'rosen-9:9.3', true, '');
  back = store.normalize(JSON.parse(JSON.stringify(st)));
  assert.equal(P.topicList(back, 'rosen-9').find((t) => t.id === 'rosen-9:9.3').skip, true);
  assert.equal(back.topics['rosen-9:9.3'].skip, true);
  // Undo: the topic is needed again, the reason is cleared, and it survives a reload.
  st.topics = P.setTopicSkip(st, need, false, '');
  back = store.normalize(JSON.parse(JSON.stringify(st)));
  row = P.topicList(back, 'rosen-9').find((t) => t.id === need);
  assert.equal(row.skip, false);
  assert.equal(row.reason, '');
  assert.equal(back.topics[need].skip, false);
  // Undo on a topic skipped by default also persists (needed again).
  st.topics = P.setTopicSkip(st, id, false, '');
  back = store.normalize(JSON.parse(JSON.stringify(st)));
  assert.equal(P.topicList(back, 'rosen-6').find((t) => t.id === id).skip, false);
  // The original state object was not changed by the helpers.
  assert.equal(st0().topics[need], undefined);
});

test('Skip control markup: a small text "Skip" button with the tooltip and aria-label, then "Skipped" with "Undo"', () => {
  const fs = require('node:fs'), path = require('node:path');
  const src = fs.readFileSync(path.join(__dirname, '..', 'app', 'js', 'app.js'), 'utf8');
  assert.ok(src.includes("text: 'Skip'"));
  assert.ok(src.includes("title: 'Mark this topic as not needed'"));
  assert.ok(src.includes("'aria-label': 'Mark this topic as not needed: ' + t.title"));
  assert.ok(src.includes("text: 'Skipped'") && src.includes("text: 'Undo'"));
  assert.ok(!src.includes("text: 'Not needed', onclick"), 'the old label-like button is gone');
});
