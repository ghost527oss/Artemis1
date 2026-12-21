'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const B = require('../app/js/books.js');

const UNITS = ['pages', 'chapters', 'lectures', 'problems', 'exercises'];
const TAGS = ['essential', 'stretch', 'optional'];
const byBook = (id) => B.items.filter((i) => i.book === id);

test('every item has a source, a verified flag, a valid unit, tag and reason', () => {
  const ids = new Set();
  for (const i of B.items) {
    assert.ok(!ids.has(i.id), 'duplicate ' + i.id);
    ids.add(i.id);
    assert.match(i.source, /^https?:\/\//, i.id);
    assert.equal(typeof i.verified, 'boolean', i.id);
    assert.ok(UNITS.includes(i.unit), i.id);
    assert.ok(TAGS.includes(i.tag), i.id);
    assert.ok(i.tagReason.length > 10, i.id);
    assert.ok(i.total === null || (Number.isInteger(i.total) && i.total > 0), i.id);
    assert.ok(B.books.some((b) => b.id === i.book), i.id + ' book');
  }
  for (const b of B.books) {
    assert.match(b.source, /^https?:\/\//, b.id);
    assert.equal(typeof b.verified, 'boolean', b.id);
    assert.ok(UNITS.includes(b.unit), b.id);
  }
});

test('verified items never have a null total; page numbers are only set when verified', () => {
  for (const i of B.items) {
    if (i.verified) assert.notEqual(i.total, null, i.id);
    if (i.pageStart !== null || i.pageEnd !== null) assert.equal(i.verified, true, i.id + ' pages need verification');
  }
});

test('page ranges are consistent and sit inside the book range', () => {
  for (const b of B.books) {
    const its = byBook(b.id);
    its.forEach((i, k) => {
      if (i.pageStart === null) return;
      assert.ok(i.pageStart <= i.pageEnd, i.id);
      assert.equal(i.total, i.pageEnd - i.pageStart + 1, i.id + ' total');
      if (b.pageStart !== null) assert.ok(i.pageStart >= b.pageStart && i.pageEnd <= b.pageEnd, i.id + ' inside book');
      if (k > 0 && its[k - 1].pageEnd !== null) {
        // Wasserman's printed ranges (Springer) skip part-title and blank pages: increasing, never overlapping, gaps of at most 3 pages.
        if (b.id === 'wasser') assert.ok(i.pageStart > its[k - 1].pageEnd && i.pageStart - its[k - 1].pageEnd - 1 <= 3, i.id + ' increasing with a small gap');
        else assert.equal(i.pageStart, its[k - 1].pageEnd + 1, i.id + ' contiguous');
      }
    });
  }
});

test('item totals add up to the book total where both are known', () => {
  for (const b of B.books) {
    const its = byBook(b.id);
    if (!its.length || its.some((i) => i.total === null) || b.total === null) continue;
    assert.equal(its.reduce((a, i) => a + i.total, 0), b.total, b.id);
  }
});

test('known counts: one row per real chapter, section counts from the contents pages', () => {
  assert.equal(byBook('cses').length, 10);
  assert.equal(byBook('o1801').reduce((a, i) => a + i.total, 0), 13);
  assert.equal(byBook('o1806').reduce((a, i) => a + i.total, 0), 32);
  assert.equal(byBook('cph').length, 30);
  assert.equal(byBook('ross').length, 10);
  assert.equal(byBook('strang').length, 8);
  assert.equal(byBook('rosen').length, 13, '13 chapters of the 8th edition');
  assert.equal(byBook('rosen').reduce((a, i) => a + i.topics.length, 0), 72, '72 sections');
  assert.equal(byBook('ads').length, 2);
  const get = (id) => B.books.find((b) => b.id === id);
  assert.equal(get('ross').total, 467);
  assert.equal(get('rosen').total, 942);
  assert.equal(get('strang').total, 458); // Appendix A starts on p 459 (your tracker said 459)
  assert.equal(get('cph').pageStart, 3);
  assert.equal(byBook('wasser').length, 24);
  assert.equal(get('wasser').total, 413, 'sum of the 24 chapter page ranges');
  assert.equal(byBook('pw').length, 10, 'one PW row per GATE subject (Engineering Mathematics is covered by the maths books)');
  assert.equal(byBook('o18650').reduce((a, i) => a + i.total, 0), 24);
  assert.equal(byBook('leetcode').reduce((a, i) => a + i.total, 0), 150);
  assert.equal(byBook('leetcode').length, 18);
  assert.equal(byBook('mit6006').length, 9);
  assert.equal(byBook('stat110').length, 34);
  assert.equal(byBook('codeforces').length, 1);
  assert.equal(byBook('cses').reduce((a, i) => a + i.topics.length, 0), 258);
  assert.equal(byBook('rosen').find((i) => i.id === 'rosen-1').topics.length, 8);
  assert.equal(byBook('rosen').find((i) => i.id === 'rosen-1').topics[0].title, 'Propositional Logic');
  assert.equal(byBook('rosen').find((i) => i.id === 'rosen-1').topics[1].title, 'Applications of Propositional Logic');
});

test('unverified chapter pages are flagged, mappings and editions are present', () => {
  const ranges = (id) => byBook(id).map((i) => i.pageStart + '-' + i.pageEnd).join(' ');
  assert.equal(ranges('ross'), '1-21 22-57 58-118 119-188 189-236 237-302 303-393 394-429 430-449 450-467');
  assert.equal(ranges('strang'), '1-76 77-158 159-224 225-259 260-344 345-389 390-416 417-458');
  assert.ok(byBook('ross').concat(byBook('strang')).every((i) => i.verified === true && i.topicsVerified === true));
  assert.ok(byBook('codeforces').concat(byBook('quantpz'), byBook('gateoverflow'), byBook('bh'), byBook('pw')).every((i) => i.verified === false));
  assert.ok(B.mappings.length >= 3);
  assert.deepEqual(B.editions.map((e) => e.edition), ['8th', '7th']);
  assert.ok(byBook('bh').every((i) => i.tag === 'optional'));
  assert.ok(byBook('stat110').every((i) => i.tag === 'optional'));
});

test('docs/09 lists every row and book whose chapters or sections are unverified', () => {
  const doc = fs.readFileSync(path.join(__dirname, '..', 'docs', '09-book-verification.md'), 'utf8');
  for (const i of B.items.filter((x) => !x.verified || !x.topicsVerified)) assert.ok(doc.includes('`' + i.id + '`'), i.id);
  for (const b of B.books.filter((x) => !x.verified || !x.topicsVerified)) assert.ok(doc.includes('`' + b.id + '`'), b.id);
  for (const b of B.books) assert.ok(doc.includes(b.source) || doc.includes(b.source.replace(/\/$/, '')), b.id + ' source in docs/09');
});

test('no em dashes in book data', () => {
  assert.ok(!JSON.stringify(B).includes('\u2014'));
});

test('browser global', () => {
  assert.equal(globalThis.A1.books, B);
});

test('every item has goals; skipped items are optional; every book with unverified rows or assumed pages has a note', () => {
  const GOALS = ['gate', 'quant', 'aiml', 'swe'];
  for (const i of B.items) {
    assert.ok(Array.isArray(i.goals) && i.goals.length >= 1, i.id + ' goals');
    for (const g of i.goals) assert.ok(GOALS.includes(g), i.id + ' ' + g);
    assert.equal(typeof i.skip, 'boolean', i.id);
    if (i.skip) assert.equal(i.tag, 'optional', i.id + ' skipped items are optional');
    assert.equal(typeof i.track, 'boolean', i.id);
  }
  for (const b of B.books) {
    assert.ok(b.rowWord, b.id + ' rowWord');
    const its = byBook(b.id);
    const needsNote = !b.verified || its.some((i) => i.unit === 'chapters' && !i.track);
    if (needsNote) assert.ok(b.caution.length > 20, b.id + ' needs a note');
  }
  assert.ok(B.books.every((b) => byBook(b.id).length > 0), 'every book has rows');
});
