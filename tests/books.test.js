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
      if (k > 0 && its[k - 1].pageEnd !== null) assert.equal(i.pageStart, its[k - 1].pageEnd + 1, i.id + ' contiguous');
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

test('known counts: CSES 10 sections, learncpp, 18.01SC, 18.06SC, CPH, tracker books', () => {
  assert.equal(byBook('cses').length, 10);
  assert.equal(byBook('o1801').reduce((a, i) => a + i.total, 0), 13);
  assert.equal(byBook('o1806').reduce((a, i) => a + i.total, 0), 32);
  assert.equal(byBook('cph').length, 30);
  assert.equal(byBook('ross').length, 10);
  assert.equal(byBook('strang').length, 8);
  assert.equal(byBook('rosen').length, 6);
  const get = (id) => B.books.find((b) => b.id === id);
  assert.equal(get('ross').total, 467);
  assert.equal(get('strang').total, 459);
  assert.equal(get('cph').pageStart, 3);
});

test('unverified chapter pages are flagged, mappings and editions are present', () => {
  assert.ok(byBook('ross').every((i) => i.verified === false && i.pageStart === null));
  assert.ok(byBook('strang').every((i) => i.verified === false && i.pageStart === null));
  assert.ok(B.mappings.length >= 3);
  assert.deepEqual(B.editions.map((e) => e.edition), ['7th', '8th']);
  assert.ok(B.items.some((i) => i.book === 'bh' && i.tag === 'optional'));
  assert.ok(B.items.some((i) => i.book === 'stat110' && i.tag === 'optional'));
});

test('docs/09 lists every unverified item id', () => {
  const doc = fs.readFileSync(path.join(__dirname, '..', 'docs', '09-book-verification.md'), 'utf8');
  for (const i of B.items.filter((x) => !x.verified)) assert.ok(doc.includes('`' + i.id + '`'), i.id);
  for (const b of B.books.filter((x) => !x.verified)) assert.ok(doc.includes('`' + b.id + '`'), b.id);
});

test('no em dashes in book data', () => {
  assert.ok(!JSON.stringify(B).includes('\u2014'));
});

test('browser global', () => {
  assert.equal(globalThis.A1.books, B);
});
