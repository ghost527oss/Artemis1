'use strict';
// Pure helpers behind the charts (no DOM): scaling, ring percentages, label layout.
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../app/js/schedule.js');
globalThis.A1 = Object.assign(globalThis.A1 || {}, { schedule: S });
require('../app/js/charts.js');
const C = globalThis.A1.charts;
const P = require('../app/js/pace.js');
const D = require('../app/js/data.js');

test('ring fraction is clamped and gives whole percents; dash length scales with it', () => {
  assert.equal(C.ringFrac(-1), 0);
  assert.equal(C.ringFrac(7), 1);
  assert.equal(C.ringFrac(NaN), 0);
  assert.equal(C.ringPercent(0.456), 46);
  assert.equal(C.ringPercent(3), 100);
  const d = C.ringDash(0.5, 72);
  assert.ok(Math.abs(d.filled - d.circumference / 2) < 1e-9);
  assert.equal(C.ringDash(0, 72).filled, 0);
});

test('weekly bar scale rounds the maximum up to a tidy number', () => {
  assert.equal(C.niceMax(0), 10);
  assert.equal(C.niceMax(7), 8);
  assert.equal(C.niceMax(22), 25);
  assert.equal(C.niceMax(41), 50);
});

test('dateX maps dates linearly onto the axis and clamps outside dates', () => {
  assert.equal(C.dateX('2027-01-01', '2027-01-01', '2027-01-11', 100, 200), 100);
  assert.equal(C.dateX('2027-01-11', '2027-01-01', '2027-01-11', 100, 200), 200);
  assert.equal(C.dateX('2027-01-06', '2027-01-01', '2027-01-11', 100, 200), 150);
  assert.equal(C.dateX('2026-06-01', '2027-01-01', '2027-01-11', 100, 200), 100);
  assert.equal(C.dateX('2030-06-01', '2027-01-01', '2027-01-11', 100, 200), 200);
});

test('labelAnchors keeps close labels apart (milestone levels 1400 and 1600)', () => {
  const W = 320, w = W - 12, top = 1600;
  const items = [1100, 1400, 1600].map((v) => ({ x: 6 + w * v / top, text: String(v) }));
  const anchors = C.labelAnchors(items, W);
  assert.equal(anchors[2], 'end');
  const edges = items.map((it, i) => {
    const wd = it.text.length * 6.4, l = anchors[i] === 'middle' ? it.x - wd / 2 : anchors[i] === 'end' ? it.x - wd : it.x;
    return [l, l + wd];
  });
  for (let i = 1; i < edges.length; i++) assert.ok(edges[i][0] - edges[i - 1][1] >= 3, 'gap before label ' + i);
  // every real numeric milestone row keeps its labels apart and inside the axis
  D.milestones.forEach((row) => {
    const info = P.milestoneLevels(row, null);
    if (!info.numeric) return;
    const t = info.levels[info.levels.length - 1].target;
    const its = info.levels.map((l) => ({ x: 6 + w * l.target / t, text: String(l.text).replace(/^>=\s*/, '') }));
    const an = C.labelAnchors(its, W);
    let prev = -Infinity;
    its.forEach((it, i) => {
      const wd = it.text.length * 6.4, l = an[i] === 'middle' ? it.x - wd / 2 : an[i] === 'end' ? it.x - wd : it.x;
      assert.ok(l >= prev + 3 - 1e-9 && l >= 0 && l + wd <= W, row.metric + ' ' + it.text);
      prev = l + wd;
    });
  });
});
