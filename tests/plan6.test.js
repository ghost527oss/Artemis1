'use strict';
// Version 6: PW lectures replace the GATE subject books, ISLP / d2l.ai / Harris and blocks M18-M20 are gone,
// Wasserman sits next to 18.650, and saved data of removed books is archived or remapped, never lost.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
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
const REMOVED = ['clrs', 'mano', 'coa', 'ostep', 'korth', 'kurose', 'sipser', 'aho', 'islp', 'harris', 'd2l'];
const REMOVED_BLOCKS = ['M18', 'M19', 'M20'];
const fresh = () => JSON.parse(JSON.stringify(store.defaults()));
const mk = (over) => Object.assign({
  settings: { planStart: '2026-12-21', capacity: { college: 22, holiday: 38, exam: 3 }, busyPeriods: [], examWeeks: [], rosenEdition: 'unknown', scope: 'core' },
  progress: {}, logs: [], blocksDone: {}, ticks: {}, problems: [], metrics: []
}, over || {});
const idRe = new RegExp('(^|[^a-z0-9])(' + REMOVED.join('|') + ')-\\d');

test('no removed-book id remains in the plan data (books, blocks, syllabus, GATE maps, resources, pace tables)', () => {
  assert.ok(B.books.every((b) => !REMOVED.includes(b.id)));
  assert.ok(B.items.every((i) => !REMOVED.includes(i.book)));
  for (const b of REMOVED_BLOCKS) {
    assert.ok(!D.blocks.some((x) => x.id === b), b + ' block');
    assert.ok(!D.syllabus.some((x) => x.blockId === b), b + ' syllabus');
    assert.equal(P.BLOCK_ITEMS[b], undefined, b + ' items');
  }
  assert.deepEqual(D.blocks.filter((b) => b.post).map((b) => b.id), ['M17', 'M21', 'P15']);
  const ids = (o) => Object.keys(o).concat([].concat(...Object.values(o)));
  for (const id of ids(P.TRACK_BLOCK)) assert.ok(!idRe.test(id), 'TRACK_BLOCK ' + id);
  for (const id of [].concat(...Object.values(P.BLOCK_ITEMS))) assert.ok(!idRe.test(id), 'BLOCK_ITEMS ' + id);
  for (const s of G.sections) for (const t of s.topics) for (const ref of t.map) assert.ok(!idRe.test(ref), t.id + ' -> ' + ref);
  for (const b of REMOVED) { assert.equal(P.LANE_OF[b], undefined, b); assert.equal(P.RATES[b], undefined, b); }
  // Names in the plan text: blocks, syllabus rows, resources and the outline.
  const text = JSON.stringify({ blocks: D.blocks, syllabus: D.syllabus, resources: D.resources, outline: D.outline, exerciseRules: D.exerciseRules });
  for (const word of ['CLRS', 'Morris Mano', 'Mano', 'Hamacher', 'OSTEP', 'Korth', 'Kurose', 'Sipser', 'Aho', 'ISLP', 'Harris', 'd2l', 'Dive into Deep', 'microstructure']) {
    assert.ok(!text.includes(word), 'plan text still names ' + word);
  }
  // The only place old ids may remain: the migration tables.
  assert.ok(B.removed.books.every((b) => REMOVED.includes(b)) && REMOVED.every((b) => B.removed.books.includes(b)));
});

test('every official GATE topic maps to PW lectures or a kept book chapter, and every mapped row exists', () => {
  const pwRows = new Set(B.items.filter((i) => i.book === 'pw').map((i) => i.id));
  assert.deepEqual([...pwRows].sort(), ['pw-AL', 'pw-CD', 'pw-CN', 'pw-CO', 'pw-DB', 'pw-DL', 'pw-GA', 'pw-OS', 'pw-PD', 'pw-TC']);
  let n = 0;
  for (const s of G.sections) for (const t of s.topics) {
    n++;
    assert.ok(t.map.length >= 1, t.id + ' maps nowhere');
    for (const ref of t.map) {
      const [c, k] = ref.split(':'), it = B.byId[c];
      assert.ok(it, t.id + ' -> ' + ref);
      assert.ok(!REMOVED.includes(it.book), t.id + ' still uses a removed book');
      if (k) assert.ok(it.topics.some((x) => x.key === k), t.id + ' -> ' + ref + ' section');
    }
    if (s.id === 'EM') assert.ok(t.map.every((r) => !r.startsWith('pw-')), t.id + ': maths topics keep their book mapping');
    else assert.ok(t.map.some((r) => r.startsWith('pw-' + s.id + ':')), t.id + ' has a PW lectures source');
  }
  assert.equal(n, 67);
  // PW rows hold exactly the official topics of their subject, in order, with the official wording.
  for (const s of G.sections.filter((x) => x.id !== 'EM')) {
    const row = B.byId['pw-' + s.id];
    assert.deepEqual(row.topics.map((t) => t.title), s.topics.map((t) => t.title), s.id);
    assert.equal(row.topicsSource, G.source);
    assert.equal(row.verified, false, 'PW lecture lists are not verified');
    assert.equal(row.total, null, 'no lecture count is invented');
    assert.equal(row.track, true);
  }
  // The GATE view reads them as "PW lectures: <subject>".
  const sec = P.gateTopics(fresh(), TODAY).find((s) => s.id === 'OS');
  assert.equal(sec.topics[0].where[0].name, 'PW lectures: Operating System: ' + G.sections.find((s) => s.id === 'OS').topics[0].title);
  // Engineering Mathematics keeps its mappings (Rosen, ADS, Ross, Strang, 18.01SC, 18.06SC).
  const em = (id) => G.sections[0].topics.find((t) => t.id === id).map;
  assert.deepEqual(em('EM-3'), ['ads-11:11.1', 'ads-11:11.2', 'ads-11:11.3', 'ads-11:11.5', 'ads-15:15.1', 'ads-15:15.2']);
  assert.ok(em('EM-15').includes('ross-3') && em('EM-6').includes('strang-1') && em('EM-9').includes('o1801-u1'));
});

test('the GATE study blocks keep their subjects, order and dates, with PW lectures as the source', () => {
  const order = ['P6', 'P8', 'P9', 'P11', 'P12', 'M13', 'M15', 'M16', 'P13'];
  for (const id of order) assert.ok(D.blocks.some((b) => b.id === id), id);
  for (const id of ['P6', 'P8', 'P9', 'P11', 'P12', 'M13', 'M15']) {
    const b = D.blocks.find((x) => x.id === id);
    assert.match(b.sources, /PW lectures/, id);
    assert.match(b.sources, /GATE Overflow/, id);
  }
  // Same lanes and weeks as before.
  assert.deepEqual(['P6', 'P8', 'P9', 'P11', 'P12', 'M13', 'M15'].map((id) => D.blocks.find((x) => x.id === id).weeks), [14, 4, 6, 5, 9, 5, 4]);
  // Dates come from the effort model only (one projection); the GATE blocks stay in lane order and the post blocks come last.
  const by = Object.fromEntries(P.project(mk({ settings: Object.assign(mk().settings, { gateTarget: 2029 }) }), TODAY, {}).blocks.map((b) => [b.id, b]));
  const lane = (ids) => ids.forEach((id, i) => { if (i) assert.ok(by[ids[i - 1]].likely.end < by[id].likely.start, ids[i - 1] + ' before ' + id); });
  lane(['M13', 'M15', 'M16', 'M17', 'M21']);
  lane(['P6', 'P8', 'P9', 'P11', 'P12']);
  assert.equal(by.M21.likely.start > by.M17.likely.end, true);
});

test('Wasserman: Springer source, 24 chapters with increasing page ranges, needed chapters match 18.650', () => {
  const rows = B.items.filter((i) => i.book === 'wasser');
  assert.equal(rows.length, 24);
  const book = B.books.find((b) => b.id === 'wasser');
  assert.match(book.source, /^https:\/\/link\.springer\.com\/book\/10\.1007\/978-0-387-21736-9$/);
  assert.match(book.edition, /978-0-387-21736-9/);
  assert.equal(book.author, 'Larry Wasserman');
  assert.equal(book.caution, 'Not free legally: buy or borrow from a library. 18.650 problem sets are free.');
  rows.forEach((r, i) => {
    assert.equal(r.key, String(i + 1));
    assert.equal(r.unit, 'pages');
    assert.equal(r.verified, true);
    assert.match(r.source, new RegExp('^https://link\\.springer\\.com/chapter/10\\.1007/978-0-387-21736-9_' + (i + 1) + '$'));
    assert.ok(r.pageStart <= r.pageEnd && r.total === r.pageEnd - r.pageStart + 1);
    if (i > 0) assert.ok(r.pageStart > rows[i - 1].pageEnd && r.pageStart - rows[i - 1].pageEnd - 1 <= 3, 'ch ' + (i + 1));
    assert.equal(r.topicsVerified, false, 'section titles were not read');
    assert.equal(r.track, true, 'paired with 18.650: counted once, by the 18.650 rows');
  });
  assert.equal(rows[0].pageStart, 3);
  assert.equal(rows[23].pageEnd, 433);
  assert.deepEqual(rows.map((r) => r.title.replace(/^Ch \d+ /, '')).slice(0, 3), ['Probability', 'Random Variables', 'Expectation']);
  // Needed (essential or stretch), optional, and not needed.
  const tag = (ids) => ids.map((n) => rows[n - 1].tag + (rows[n - 1].skip ? '/skip' : ''));
  assert.deepEqual(rows.filter((r) => r.tag === 'essential').map((r) => r.key), ['6', '9', '10', '13']);
  assert.deepEqual(rows.filter((r) => r.tag === 'stretch').map((r) => r.key), ['5', '7', '11']);
  assert.deepEqual(rows.filter((r) => r.tag === 'optional' && !r.skip).map((r) => r.key), ['8', '12', '14', '19', '22']);
  assert.deepEqual(tag([1, 2, 3, 4]), ['optional/skip', 'optional/skip', 'optional/skip', 'optional/skip']);
  for (const n of [1, 2, 3, 4]) assert.match(rows[n - 1].tagReason, /^Not needed \(covered by Ross\)/);
  for (const n of [15, 16, 17, 18, 20, 21, 23, 24]) assert.ok(rows[n - 1].skip, 'ch ' + n);
  for (const r of rows) assert.ok(r.tagReason.length > 15, r.id);
  // One line of reason each, no em dashes.
  assert.ok(!JSON.stringify(rows).includes('\u2014'));
  // 18.650 is unchanged and Wasserman adds no pace-engine hours.
  const o = B.items.filter((i) => i.book === 'o18650');
  assert.equal(o.length, 10);
  assert.equal(o.reduce((a, i) => a + i.total, 0), 24);
  assert.deepEqual(P.BLOCK_ITEMS.M17.length, 10);
  assert.ok(P.itemList(mk(), TODAY, { scope: 'all' }).filter((i) => i.book === 'wasser').every((i) => !i.included), 'tracked rows are never counted by the engine');
  assert.ok(rows.every((r) => P.blockOfItem(r.id) === 'M17'));
  assert.ok(B.mappings.some((m) => /Wasserman/.test(m.from) && /18\.650/.test(m.to)));
});

test('PW lecture counts: until you enter one the block keeps its planned weeks, after that its share shrinks with your progress', () => {
  const base = P.project(mk(), TODAY, {});
  const hrs = (p, id) => p.blocks.find((b) => b.id === id).hours;
  // Nothing entered: ticking every OS topic changes nothing (no count, no invented rate).
  let st = mk();
  for (const t of B.byId['pw-OS'].topics) st = Object.assign(st, P.setTopicDone(st, 'pw-OS', t.id, true, TODAY));
  assert.equal(hrs(P.project(st, TODAY, {}), 'P11'), hrs(base, 'P11'));
  assert.equal(P.itemList(st, TODAY, {}).find((i) => i.id === 'pw-OS').total, null);
  // A count with no progress changes nothing either.
  const counted = mk({ progress: { 'pw-OS': { pagesRead: 0, exercisesDone: 0, unitsDone: 0, mastery: '', notes: '', startDate: '', doneDate: '', total: 80 } } });
  assert.equal(hrs(P.project(counted, TODAY, {}), 'P11'), hrs(base, 'P11'));
  // Count entered and half the lectures done: the OS share (5 of 7 weeks) halves.
  const half = mk({ progress: { 'pw-OS': { pagesRead: 0, exercisesDone: 0, unitsDone: 40, mastery: '', notes: '', startDate: '', doneDate: '', total: 80 } } });
  const it = P.itemList(half, TODAY, {}).find((i) => i.id === 'pw-OS');
  assert.equal(it.total, 80);
  assert.equal(it.pct, 50);
  const osHours = 5 * P.contentHours(D.planHoursPerWeek) * P.LANE_SHARE.P;   // planned weeks are content-hours weeks
  assert.ok(Math.abs(hrs(P.project(half, TODAY, {}), 'P11') - (hrs(base, 'P11') - osHours / 2)) < 0.1);
  // The row reads "x of N lectures" and the blocks that mix other work (P6, M16) are never reduced.
  assert.equal(hrs(P.project(half, TODAY, {}), 'P6'), hrs(base, 'P6'));
  // Counting lectures: a logged lecture counts.
  const withLog = Object.assign({}, counted, { logs: [{ id: 'a', date: TODAY, hours: 2, itemId: 'pw-OS', lectures: 8 }] });
  assert.equal(P.itemList(withLog, TODAY, {}).find((i) => i.id === 'pw-OS').pct, 10);
});

/* ---------------- migration ---------------- */

function v5State() {
  const st = fresh();
  st.version = 5;
  delete st.archived;
  const pr = (o) => Object.assign({ pagesRead: 0, exercisesDone: 0, unitsDone: 0, mastery: '', notes: '', startDate: '', doneDate: '' }, o);
  st.progress = {
    'clrs-3': pr({ doneDate: '2027-02-01' }),                    // AL-2 has only this removed chapter: moves to pw-AL:2
    'korth-2': pr({ doneDate: '2027-04-01', notes: 'my notes', mastery: 8 }), // DB-2 also needs korth-3 and korth-27: archived
    'islp-3': pr({ pagesRead: 40, total: 66 }),
    'harris-4': pr({ notes: 'order types' }),
    'ross-1': pr({ pagesRead: 12, mastery: 9 })                  // kept book: untouched
  };
  st.topics = {
    'clrs-4:4.1': { done: '2027-03-03' },                          // PD-2's only removed ref: moves to pw-PD:2
    'ostep-4:4.2': { done: '2027-03-04' },                         // chapter not finished: archived
    'ostep-4:4.1': { done: '', skip: true, reason: 'not needed' },
    'u:aho-3:1': { done: '2027-05-05' },                           // your own topic: moves with the chapter to pw-CD
    'u:islp-2:1': { done: '2027-05-06' },
    'rosen-1:1.1': { done: '2027-01-10' }
  };
  st.customTopics = { 'aho-3': [{ id: 'u:aho-3:1', title: 'Lexical analysis from my copy' }], 'islp-2': [{ id: 'u:islp-2:1', title: 'Bias-variance notes' }], 'ross-1': [{ id: 'u:ross-1:1', title: 'mine' }] };
  st.logs = [
    { id: 'l1', date: '2027-01-04', lane: 'P', hours: 2, itemId: 'mano-2', pages: 5, exercises: 4, topic: 'K-maps' },
    { id: 'l2', date: '2027-01-05', lane: 'P', hours: 1.5, itemId: 'clrs-22', pages: 8 },  // PD-5 and AL-4: two subjects, so only the link goes
    { id: 'l3', date: '2027-01-06', lane: 'M', hours: 3, itemId: 'islp-3', pages: 20 },
    { id: 'l4', date: '2027-01-07', lane: 'P', hours: 1, itemId: 'coa-9', pages: 3 },     // book has one subject: pw-CO
    { id: 'l5', date: '2027-01-08', lane: 'P', hours: 2, itemId: 'ostep-36', pages: 6 },  // CO-5 and OS-4, but OSTEP is an OS book: pw-OS
    { id: 'l6', date: '2027-01-09', lane: 'M', hours: 1, itemId: 'ross-1', pages: 4 },
    { id: 'l7', date: '2027-01-10', lane: 'M', hours: 1, notes: 'no item' }
  ];
  st.blocksDone = { M1: '2027-01-24', M18: '2029-07-01', M20: '2029-09-01' };
  st.blocksAuto = { M18: '2029-07-01' };
  st.blocksOpen = { M19: true };
  st.ticks = { '2029-05|exit:M18': true, '2029-01-29|test:M19': true, keep: true, '2027-01|exit:M1': true };
  st.syllabus = { 'M18-a': { status: 'done', doneDate: '2029-06-01', mastery: 9 }, 'M2-a': { status: 'doing', doneDate: '', mastery: '' } };
  return JSON.parse(JSON.stringify(st));
}

test('migration to version 6 moves clear ticks to the PW row, archives the rest, and loses nothing', () => {
  const old = v5State();
  const st = store.normalize(JSON.parse(JSON.stringify(old)));
  assert.equal(st.version, 10);
  // Ticks that map cleanly moved onto the official GATE topic (same-numbered topic of the PW row).
  assert.equal(st.topics['pw-AL:2'].done, '2027-02-01', 'clrs-3 was the only chapter of AL-2');
  assert.equal(st.topics['pw-PD:2'].done, '2027-03-03', 'clrs-4:4.1 was the only entry of PD-2');
  assert.equal(st.topics['pw-DB:2'], undefined, 'korth-2 alone does not finish DB-2');
  assert.ok(st.archived.moved.some((m) => m.kind === 'topic' && m.from === 'clrs-3' && m.to === 'pw-AL:2'));
  // The GATE view shows them (progress is read, never stored twice).
  const find = (id) => P.gateTopics(st, TODAY).reduce((a, s) => a.concat(s.topics), []).find((t) => t.id === id);
  assert.equal(find('AL-2').where.find((w) => w.ref === 'pw-AL:2').pct, 100);
  // Logs keep every hour and every field; the link moves or is cleared, and fromItem keeps the old id.
  assert.equal(st.logs.length, old.logs.length);
  assert.equal(st.logs.reduce((a, l) => a + l.hours, 0), old.logs.reduce((a, l) => a + l.hours, 0));
  const log = (id) => st.logs.find((l) => l.id === id);
  assert.equal(log('l1').itemId, 'pw-DL');
  assert.equal(log('l1').fromItem, 'mano-2');
  assert.equal(log('l1').pages, 5);
  assert.equal(log('l1').topic, 'K-maps');
  assert.equal(log('l2').itemId, undefined);
  assert.equal(log('l2').fromItem, 'clrs-22');
  assert.equal(log('l3').itemId, undefined);
  assert.equal(log('l4').itemId, 'pw-CO');
  assert.equal(log('l5').itemId, 'pw-OS');
  assert.equal(log('l6').itemId, 'ross-1');
  assert.equal(log('l7').fromItem, undefined);
  for (const l of st.logs) if (l.itemId) assert.ok(B.byId[l.itemId], l.itemId);
  // Your own topic moved to the PW row with its tick; the islp one was archived with its tick.
  assert.deepEqual(st.customTopics['pw-CD'], [{ id: 'u:aho-3:1', title: 'Lexical analysis from my copy' }]);
  assert.equal(st.topics['u:aho-3:1'].done, '2027-05-05');
  assert.equal(P.topicList(st, 'pw-CD').filter((t) => !t.official).length, 1);
  assert.equal(st.customTopics['aho-3'], undefined);
  assert.equal(st.customTopics['islp-2'], undefined);
  assert.equal(st.topics['u:islp-2:1'], undefined);
  const arch = (kind, id) => st.archived.entries.find((e) => e.kind === kind && e.id === id);
  assert.deepEqual(arch('customTopic', 'u:islp-2:1').data, { done: '2027-05-06' });
  assert.equal(arch('customTopic', 'u:islp-2:1').title, 'Bias-variance notes');
  // Progress records of removed books are archived as they were; a record that only held the moved finish date is not duplicated.
  assert.equal(st.progress['clrs-3'], undefined);
  assert.equal(arch('progress', 'clrs-3'), undefined);
  assert.deepEqual(arch('progress', 'korth-2').data, old.progress['korth-2']);
  assert.equal(arch('progress', 'islp-3').data.pagesRead, 40);
  assert.equal(arch('progress', 'islp-3').data.total, 66);
  assert.equal(arch('progress', 'harris-4').data.notes, 'order types');
  // Unmapped ticks and skips are archived.
  assert.deepEqual(arch('topic', 'ostep-4:4.2').data, { done: '2027-03-04' });
  assert.equal(arch('topic', 'ostep-4:4.1').data.skip, true);
  assert.equal(arch('topic', 'ostep-4:4.1').data.reason, 'not needed');
  assert.equal(arch('topic', 'clrs-4:4.1'), undefined, 'moved, not archived');
  // Logs whose link could not be moved are listed with their hours.
  assert.deepEqual(['l2', 'l3'].map((id) => arch('log', id).hours), [1.5, 3]);
  // Removed blocks: done marks, auto and open marks, exit-test ticks and syllabus statuses.
  assert.deepEqual(st.blocksDone, { M1: '2027-01-24' });
  assert.deepEqual(st.blocksAuto, {});
  assert.deepEqual(st.blocksOpen, {});
  assert.deepEqual(st.ticks, { keep: true, '2027-01|exit:M1': true });
  assert.deepEqual(Object.keys(st.syllabus), ['M2-a']);
  assert.equal(arch('blocksDone', 'M18').data, '2029-07-01');
  assert.equal(arch('blocksOpen', 'M19').data, true);
  assert.equal(arch('tick', '2029-05|exit:M18').data, true);
  assert.equal(arch('syllabus', 'M18-a').data.mastery, 9);
  // Kept books are untouched.
  assert.deepEqual(st.progress['ross-1'], old.progress['ross-1']);
  assert.equal(st.topics['rosen-1:1.1'].done, '2027-01-10');
  assert.deepEqual(st.customTopics['ross-1'], old.customTopics['ross-1']);
  // Nothing of a removed book is left in the live state.
  const live = JSON.stringify({ progress: st.progress, topics: st.topics, customTopics: st.customTopics, logs: st.logs.map((l) => l.itemId || ''), blocks: st.blocksDone, ticks: st.ticks, syl: st.syllabus });
  const liveNoCustom = live.replace(/u:aho-3:1/g, 'u:moved'); // your own topic keeps its id after it moves to the PW row
  assert.ok(!idRe.test(liveNoCustom), liveNoCustom.match(idRe) && liveNoCustom.match(idRe)[0]);
  // Every removed key of the old file is accounted for exactly once: moved, or archived.
  const accounted = (k) => st.archived.entries.some((e) => e.id === k || e.itemId === k) || st.archived.moved.some((m) => m.from.split(' ').includes(k) || m.id === k);
  const removedKeys = [].concat(Object.keys(old.progress), Object.keys(old.topics), Object.keys(old.customTopics)).filter((k) => idRe.test(k) || /^u:(aho|islp)/.test(k));
  for (const k of removedKeys) assert.ok(accounted(k) || k.startsWith('u:aho') || k === 'aho-3', k);
  // The Settings line: one count of what was archived.
  assert.equal(st.archived.entries.length, 15, '2 logs, 3 progress, 2 topics, 1 own topic, 4 block marks, 2 ticks, 1 syllabus status');
  assert.deepEqual([...new Set(st.archived.entries.map((e) => e.kind))].sort(), ['blocksAuto', 'blocksDone', 'blocksOpen', 'customTopic', 'log', 'progress', 'syllabus', 'tick', 'topic']);
});

test('the archive is stable and travels with the export: loading, saving and importing again changes nothing', () => {
  const st = store.normalize(v5State());
  const again = store.normalize(JSON.parse(JSON.stringify(st)));
  assert.deepEqual(again, st);
  assert.equal(again.archived.entries.length, st.archived.entries.length);
  // The export is the state itself, so it carries the archive.
  assert.ok(JSON.stringify(st).includes('"archived"'));
  assert.ok(JSON.stringify(st, null, 1).includes('order types'));
  const imported = store.importText(JSON.stringify(st));
  assert.equal(imported.ok, true);
  assert.deepEqual(imported.state.archived, st.archived);
  // Save and load through storage.
  mem.clear();
  store.save(st);
  assert.deepEqual(store.load().archived, st.archived);
  // A fresh install has an empty archive, and bad archive data is dropped, not trusted.
  assert.deepEqual(fresh().archived, { entries: [], moved: [] });
  const bad = JSON.parse(JSON.stringify(st));
  bad.archived = { entries: [1, null, 'x', { kind: 'topic', id: 'ok' }], moved: 'nope' };
  const n = store.normalize(bad);
  assert.deepEqual(n.archived.entries, [{ kind: 'topic', id: 'ok' }]);
  assert.deepEqual(n.archived.moved, []);
});

test('older files (v1 to v5) reach version 6 the same way, and a file with no removed data gets an empty archive', () => {
  const plain = fresh();
  plain.version = 5;
  delete plain.archived;
  plain.progress = { 'ross-2': { pagesRead: 10, exercisesDone: 0, unitsDone: 0, mastery: '', notes: '', startDate: '', doneDate: '' } };
  const st = store.normalize(plain);
  assert.equal(st.version, 10);
  assert.deepEqual(st.archived, { entries: [], moved: [] });
  assert.equal(st.progress['ross-2'].pagesRead, 10);
  // A v3 file with a grouped CLRS finish mark: the mark reaches pw-AL:2 through the version 4 step and the version 6 step.
  const v3 = fresh();
  v3.version = 3;
  delete v3.archived;
  v3.progress = { 'clrs-1': { pagesRead: 0, exercisesDone: 0, unitsDone: 0, mastery: '', notes: '', startDate: '', doneDate: '2027-02-01' } };
  const m = store.normalize(v3);
  assert.equal(m.topics['pw-AL:2'].done, '2027-02-01');
  assert.equal(m.progress['clrs-3'], undefined);
  assert.equal(store.VERSION, 10);
  assert.equal(store.importText(JSON.stringify(Object.assign(fresh(), { version: 11 }))).ok, false);
});

test('the Settings line and the PW lecture fields exist in the app code', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'app', 'js', 'app.js'), 'utf8');
  assert.ok(app.includes("' entries from removed books and blocks archived (kept in your export)'"));
  assert.ok(app.includes("'Number of lectures'"));
  assert.ok(app.includes("planned weeks"));
  const html = fs.readFileSync(path.join(__dirname, '..', 'app', 'index.html'), 'utf8');
  assert.ok(html.indexOf('js/gate.js') < html.indexOf('js/books.js'), 'books.js reads gate.js, so gate.js loads first');
});
