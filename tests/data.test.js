'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const S = require('../app/js/schedule.js');
const data = require('../app/js/data.js');

const doc = (f) => fs.readFileSync(path.join(__dirname, '..', 'docs', f), 'utf8');
// Rows of Markdown tables whose first cell matches re.
const rows = (text, re) => text.split('\n')
  .filter((l) => l.startsWith('|'))
  .map((l) => l.split('|').slice(1, -1).map((c) => c.trim()))
  .filter((c) => re.test(c[0]));

const isoFields = (obj, out) => {
  for (const [k, v] of Object.entries(obj)) {
    if (v && typeof v === 'object') isoFields(v, out);
    else if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) out.push([k, v]);
  }
  return out;
};

test('block ids unique, lanes valid, weeks positive', () => {
  const ids = data.blocks.map((b) => b.id);
  assert.equal(new Set(ids).size, ids.length);
  const lanes = new Set(data.lanes.map((l) => l.id));
  for (const b of data.blocks) {
    assert.ok(lanes.has(b.lane), b.id);
    assert.ok(Number.isInteger(b.weeks) && b.weeks > 0, b.id);
    assert.ok(b.title && b.sources && b.exitTest, b.id);
  }
});

test('every syllabus item references an existing block; every block has syllabus', () => {
  const ids = new Set(data.blocks.map((b) => b.id));
  const sIds = data.syllabus.map((s) => s.id);
  assert.equal(new Set(sIds).size, sIds.length);
  for (const s of data.syllabus) assert.ok(ids.has(s.blockId), s.id);
  for (const id of ids) assert.ok(data.syllabus.some((s) => s.blockId === id), id + ' has syllabus');
});

test('every dependsDeadline references an existing deadline id', () => {
  const ids = new Set(data.deadlines.map((d) => d.id));
  for (const b of data.blocks) for (const d of b.dependsDeadline) assert.ok(ids.has(d), b.id + ' -> ' + d);
});

test('all date strings are valid ISO dates', () => {
  const found = isoFields(data, []);
  assert.ok(found.length > 20);
  for (const [k, v] of found) assert.ok(S.isISO(v), k + '=' + v);
});

test('deadlines match docs/04 ids and expected ISO dates', () => {
  const docRows = rows(doc('04-competitions-deadlines.md'), /^[A-Z0-9]+$/);
  const expected = Object.fromEntries(docRows.map((c) => [c[0], c[4] || null]));
  const actual = Object.fromEntries(data.deadlines.map((d) => [d.id, d.date]));
  assert.deepEqual(actual, expected);
  assert.equal(Object.keys(actual).length, 20);
  for (const d of data.deadlines) {
    assert.ok(['hard', 'expected', 'recurring'].includes(d.kind), d.id);
    assert.equal(d.verify, true);
  }
});

test('estimated exam windows match docs/01', () => {
  const docRows = rows(doc('01-roadmap-timeline.md'), /^X\d+$/);
  const busy = data.settings.busyPeriods;
  assert.equal(docRows.length, busy.length);
  assert.equal(busy.length, 8);
  docRows.forEach(([, exams, start, end], i) => {
    assert.equal(busy[i].start, start);
    assert.equal(busy[i].end, end);
    assert.equal(busy[i].label, 'Estimate: ' + exams.charAt(0).toLowerCase() + exams.slice(1));
    assert.equal(busy[i].estimate, true);
    assert.ok(start <= end && (i === 0 || busy[i - 1].end < start), 'sorted, disjoint');
  });
});

test('default projected schedule (estimated exams) matches every block row in docs/01', () => {
  const docRows = rows(doc('01-roadmap-timeline.md'), /^[MP]\d+$/);
  assert.equal(docRows.length, data.blocks.length);
  const s = Object.fromEntries(S.computeSchedule(data.blocks, data.settings.planStart, data.settings.busyPeriods).map((e) => [e.id, e]));
  const blocks = Object.fromEntries(data.blocks.map((b) => [b.id, b]));
  for (const [id, title, weeks, start, end, notBefore, sources, exitTest] of docRows) {
    assert.ok(s[id], id);
    assert.equal(blocks[id].title, title, id + ' title');
    assert.equal(blocks[id].weeks, Number(weeks), id + ' weeks');
    assert.equal(blocks[id].notBefore, notBefore || null, id + ' notBefore');
    assert.equal(blocks[id].sources, sources, id + ' sources');
    assert.equal(blocks[id].exitTest, exitTest, id + ' exit test');
    assert.equal(s[id].projectedStart, start, id + ' start');
    assert.equal(s[id].projectedEnd, end, id + ' end');
  }
});

test('block -> deadline links match docs/01 feeder table', () => {
  const want = {};
  for (const [cell, before] of rows(doc('01-roadmap-timeline.md'), /^[A-Z0-9]+, /)) {
    const ids = before.match(/[MP]\d+/g);
    if (ids) want[cell.split(',')[0]] = ids;
  }
  const got = {};
  for (const b of data.blocks) for (const d of b.dependsDeadline) (got[d] = got[d] || []).push(b.id);
  assert.deepEqual(got, want);
  assert.deepEqual(Object.keys(want).sort(), ['GATE29', 'HFT28', 'ICPC27', 'PROS28', 'QF27']);
});

test('planner day pattern matches the docs/07 college-week example', () => {
  const docRows = rows(doc('07-weekly-structure.md'), /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)$/);
  assert.equal(docRows.length, 7);
  assert.deepEqual(data.collegeDays, docRows.map(([day, M, P]) => ({ day, M, P })));
});

test('GA practice starts on a Sunday before GATE 2029; planHoursPerWeek matches capacity', () => {
  assert.equal(new Date(data.gaFrom + 'T00:00:00Z').getUTCDay(), 0);
  const gate = data.deadlines.find((d) => d.id === 'GATE29');
  assert.ok(data.gaFrom < gate.date);
  assert.equal(data.planHoursPerWeek, data.settings.capacity.college);
  assert.ok(data.syllabus.some((s) => /General Aptitude/.test(s.title)), 'GA in the syllabus');
});

test('exactly 12 mistake tags matching docs/05', () => {
  const line = doc('05-study-method.md').split('\n').find((l) => l.startsWith('`misread`'));
  const tags = line.match(/`([^`]+)`/g).map((t) => t.slice(1, -1));
  assert.equal(data.mistakeTags.length, 12);
  assert.deepEqual(data.mistakeTags, tags);
});

test('milestones match docs/06 row count; classifications S, S*, M, T', () => {
  const docRows = rows(doc('06-milestones-reviews-decisions.md'), /^(End Y\d|Y4)/);
  assert.equal(data.milestones.length, docRows.length);
  for (let i = 0; i < docRows.length; i++) {
    assert.equal(data.milestones[i].metric, docRows[i][1]);
    assert.equal(data.milestones[i].min, docRows[i][2]);
  }
  assert.deepEqual(data.classifications.map((c) => c.code), ['S', 'S*', 'M', 'T']);
  assert.equal(data.rubric.length, 6);
});

test('default settings', () => {
  assert.equal(data.settings.planStart, '2026-12-21');
  assert.ok(data.settings.busyPeriods.every((p) => p.estimate === true));
  assert.deepEqual(data.settings.capacity, { college: 22, holiday: 38, exam: 3 });
});

test('browser globals: both scripts attach to A1', () => {
  assert.equal(globalThis.A1.schedule, S);
  assert.equal(globalThis.A1.data, data);
});
