'use strict';
// The remaining-fixes round: joint lane model, companion effort, book names, Planner = Targets, Stage 1 reading, soft mastery gate, exam allowance.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const S = require('../app/js/schedule.js');
const D = require('../app/js/data.js');
const B = require('../app/js/books.js');
const P = require('../app/js/pace.js');
const PJ = require('../app/js/projects.js');
const { EXAM_WINDOWS } = require('./fixtures.js');

const mk = (over) => {
  const st = {
    settings: { planStart: '2026-12-21', capacity: { college: 22, holiday: 38, exam: 3 }, busyPeriods: [], examWeeks: [], rosenEdition: '8', scope: 'core' },
    progress: {}, logs: [], blocksDone: {}, ticks: {}, problems: [], metrics: [], projects: { done: {}, ticks: {}, ext: {}, logs: [] }
  };
  return Object.assign(st, over || {});
};
const TODAY = '2026-12-21';
const blk = (p, id) => p.blocks.find((b) => b.id === id);
const len = (b) => S.diffDays(b.likely.end, b.likely.start) + 1;
const doc = (f) => fs.readFileSync(path.join(__dirname, '..', 'docs', f), 'utf8');
const pr0 = { pagesRead: 0, exercisesDone: 0, unitsDone: 0, mastery: '', notes: '', startDate: '', doneDate: '' };
const score = (id, m, extra) => Object.assign({}, pr0, { mastery: m }, extra || {});

/* ---------- 1. lanes rebalance ---------- */

test('lane shares: 55/45 when both lanes have work, everything to the one that has', () => {
  assert.deepEqual(P.laneShares(true, true), { M: 0.55, P: 0.45 });
  assert.deepEqual(P.laneShares(true, false), { M: 1, P: 0 });
  assert.deepEqual(P.laneShares(false, true), { M: 0, P: 1 });
  assert.deepEqual(P.laneShares(false, false), { M: 0, P: 0 });
});

test('both lanes busy: the split stays 55/45 (first blocks last hours / (content x share / 7) days)', () => {
  const p = P.project(mk(), TODAY), content = P.contentHours(22);
  const m1 = blk(p, 'M1'), p1 = blk(p, 'P1');
  assert.equal(len(m1), Math.round(m1.hours / (content * 0.55 / 7)));
  assert.equal(len(p1), Math.round(p1.hours / (content * 0.45 / 7)));
});

test('maths blocks marked done move all content hours to lane P and bring its projected dates earlier', () => {
  const base = P.project(mk(), TODAY);
  const done = {};
  D.blocksFor(2030).filter((b) => b.lane === 'M' && !b.notBefore && !b.post).forEach((b) => { done[b.id] = TODAY; });
  const st = mk({ blocksDone: done });
  const p = P.project(st, TODAY), content = P.contentHours(22);
  const p1 = blk(p, 'P1');
  // Lane M only has fixed-date blocks left (M16 from Dec 2029): lane P gets 100% of the content hours.
  assert.equal(len(p1), Math.round(p1.hours / (content / 7)));
  assert.ok(len(p1) < len(blk(base, 'P1')));
  assert.ok(blk(p, 'P6').likely.end < blk(base, 'P6').likely.end, 'lane P dates move earlier');
  assert.ok(blk(p, 'P12').likely.end < blk(base, 'P12').likely.end);
  // A lane waiting for a start date is not active: before M16 starts, the extra hours are not lost to it.
  assert.equal(blk(p, 'M16').likely.start, '2029-12-21');
});

test('exam weeks stay drills-only: no content hours, a block spanning one ends exactly that much later', () => {
  const plain = P.project(mk(), TODAY), p1 = blk(plain, 'P1');
  const mid = S.weekStart(S.addDays(p1.likely.start, 14));
  const st = mk(); st.settings.examWeeks = [{ start: mid, buffer: false, label: 'x' }];
  const q = P.project(st, TODAY);
  assert.equal(S.diffDays(blk(q, 'P1').likely.end, p1.likely.end), 7);
  assert.equal(P.weeklyTargets(st, mid, TODAY).hours, 0);
  assert.equal(P.weeklyTargets(st, mid, TODAY).targets.length, 0);
});

test('weekly targets use the same split: all content hours to the one lane that has work', () => {
  const both = P.weeklyTargets(mk(), '2026-12-28', '2026-12-28');
  assert.deepEqual(both.shares, { M: 0.55, P: 0.45 });
  const done = {};
  D.blocksFor(2030).filter((b) => b.lane === 'M' && !b.notBefore && !b.post).forEach((b) => { done[b.id] = TODAY; });
  const only = P.weeklyTargets(mk({ blocksDone: done }), '2026-12-28', '2026-12-28');
  assert.deepEqual(only.shares, { M: 0, P: 1 });
  assert.ok(only.laneHours.P > both.laneHours.P && only.laneHours.M === 0);
});

/* ---------- 2. companion resources ---------- */

test('companion rule: 18.06SC and Stat 110 add no effort of their own; sole sources keep theirs', () => {
  const items = P.itemList(mk(), TODAY, { scope: 'all' }), by = {};
  items.forEach((i) => { by[i.id] = i; });
  ['o1806-u1', 'o1806-u2', 'o1806-u3'].forEach((id) => { assert.equal(by[id].companion, true); assert.equal(by[id].effortHours, 3, id + ': only problem sets and the unit exam stay'); });
  assert.equal(by['o1806-u1'].fullEffortHours, 65);
  assert.equal(by['o1806-u1'].removedHours, 62);
  for (let n = 1; n <= 34; n++) { assert.equal(by['stat110-' + n].effortHours, 0); assert.equal(by['stat110-' + n].removedHours, 2.5); }
  B.items.filter((i) => i.book === 'bh').forEach((i) => assert.equal(by[i.id].effortHours, 0));
  // Sole sources keep their effort: groups and monoids (ADS), multivariable calculus is a track row (planned weeks).
  assert.equal(by['ads-11'].companion, false);
  assert.ok(by['ads-11'].effortHours > 0);
  assert.equal(by['o1802-u2'].companion, false);
  // The primary books are untouched.
  assert.ok(by['strang-1'].effortHours > 0 && by['strang-1'].companion === false && by['ross-1'].companion === false);
  assert.deepEqual(Object.keys(P.COMPANION_SOLE).sort(), ['ads', 'o1802', 'wasser']);
});

test('companion rule: hours removed per resource and scope (what the report quotes)', () => {
  const removed = (scope) => {
    const out = {};
    P.itemList(mk(), TODAY, { scope }).forEach((i) => { if (i.included && i.removedHours) out[i.book] = (out[i.book] || 0) + i.removedHours; });
    Object.keys(out).forEach((k) => { out[k] = Math.round(out[k] * 10) / 10; });
    return out;
  };
  assert.deepEqual(removed('essential'), { o1806: 114 });
  assert.deepEqual(removed('core'), { o1806: 151 });
  assert.deepEqual(removed('all'), { o1806: 151, stat110: 85 });
});

test('companion progress still counts: finishing 18.06SC unit 1 drops its kept exam time to zero', () => {
  const st = mk({ progress: { 'o1806-u1': Object.assign({}, pr0, { doneDate: TODAY }) } });
  const i = P.itemList(st, TODAY, {}).find((x) => x.id === 'o1806-u1');
  assert.equal(i.effortHours, 0);
  assert.equal(i.finished, true);
});

/* ---------- 3. docs and data name the right books ---------- */

test('data and docs name Ross and Strang LAIA; B&H and Stat 110 are only optional extras', () => {
  const text = JSON.stringify({ b: D.blocks, s: D.syllabus, m: D.milestones, r: D.resources, e: D.exerciseRules, t: D.targets, d: D.decisionRules });
  assert.ok(!/B&H/.test(text), 'no B&H in plan data');
  assert.ok(!/Introduction to Linear Algebra/.test(text));
  assert.ok(!/Stat 110 (past|final)/.test(text), 'no Stat 110 exam questions as the exit test');
  const m5 = D.blocks.find((b) => b.id === 'M5');
  assert.match(m5.exitTest, /Ross ch 1-4 self-test problems and exercises, timed, >=70%/);
  assert.match(D.blocks.find((b) => b.id === 'M9').exitTest, /Ross ch 7-9 .*>=65%/);
  for (const f of ['01-roadmap-timeline.md', '06-milestones-reviews-decisions.md', '02-syllabus.md', '03-resources.md']) {
    const d = doc(f);
    assert.ok(!/B&H/.test(d), f);
    assert.ok(!/Introduction to Linear Algebra/.test(d), f);
    assert.ok(!/Stat 110 (past|final)/.test(d), f);
  }
  assert.match(doc('03-resources.md'), /Harvard Stat 110 lectures \(free\), if Ross feels dry/);
});

/* ---------- 4. Planner reads the Targets function ---------- */

test('the Targets week section (the old Planner) builds its week from PC.weeklyTargets, not its own suggestions', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'app', 'js', 'app.js'), 'utf8');
  const view = app.slice(app.indexOf('function weekModel'), app.indexOf('function leftRows')) + app.slice(app.indexOf('function logPrefill'), app.indexOf('function viewLog'));
  assert.match(app.slice(app.indexOf('function viewTargets'), app.indexOf('function viewTargets') + 600), /PC\.weeklyTargets\(state, mon, today\)/);
  assert.match(app, /weekModel\(today, mon, wt\)/);
  assert.ok(!/nextItems/.test(app), 'the separate syllabus-based suggestions are gone');
  assert.match(view, /id === 'ga'/);
  assert.match(view, /Busy: /);
  assert.match(fs.readFileSync(path.join(__dirname, '..', 'app', 'js', 'logic.js'), 'utf8'), /Sunday review/);
});

/* ---------- 5. learncpp reading in Stage 1 ---------- */

test('Stage 1 reading: learncpp 9-18 hours are in the Stage 1 budget and projection', () => {
  const st = mk(), rd = P.projectReading(st, TODAY);
  assert.equal(rd.lessons, 126);
  assert.equal(rd.stretchLessons, 23);
  assert.equal(rd.optionalLessons, 5);
  assert.equal(rd.needed, 98);
  assert.ok(Math.abs(rd.hours - 81.7) < 0.2, 'about 82 h at 1.2 lessons an hour');
  assert.ok(Math.abs(rd.hours + rd.stretchHours + rd.optionalHours - 105) < 0.5, 'budget + stretch + optional = the 105 h of the old estimate');
  const p = PJ.project(st, TODAY), s1 = p.stages[1], s2 = p.stages[2];
  assert.equal(s1.budgetMin, 60 + rd.hours);
  assert.equal(s1.budgetMax, 80 + rd.hours);
  assert.equal(s1.reading.hours, rd.hours);
  assert.equal(p.stages[0].reading, null);
  assert.equal(s1.projected.likely.end, '2028-04-18');
  assert.equal(s2.projected.likely.start, '2028-04-19');
  assert.equal(s2.projected.likely.end, '2028-06-06');
  assert.equal(PJ.hft(st, TODAY).marginDays, 25);
  assert.ok(s1.lateDays > 0, 'Stage 1 is projected after its planned end (29 Feb 2028): shown, not trimmed');
});

test('Stage 1 reading follows your lesson progress, and learncpp stays out of the study effort', () => {
  const st = mk({ progress: { 'learncpp-12': Object.assign({}, pr0, { doneDate: TODAY }) } });
  const a = P.projectReading(mk(), TODAY), b = P.projectReading(st, TODAY);
  assert.ok(b.remaining < a.remaining && Math.abs((a.remaining - b.remaining) - 13.3) < 0.2);
  assert.equal(b.done > 0, true);
  const items = P.itemList(mk(), TODAY, { scope: 'all' });
  D.projects.learnItems.forEach((id) => assert.equal(items.find((i) => i.id === id).included, false));
  assert.deepEqual(P.project(st, TODAY).blocks.map((x) => x.hours), P.project(mk(), TODAY).blocks.map((x) => x.hours), 'study blocks unchanged');
});

test('every lesson marked Stretch for the order book has a reason from its title, and only project chapters are touched', () => {
  const marked = [];
  B.items.forEach((it) => it.topics.forEach((t) => { if (t.judgment) { marked.push(it.id + ':' + t.key); assert.equal(t.tag, 'stretch'); assert.ok(t.judgment.length > 20, t.key); assert.ok(D.projects.learnItems.includes(it.id), it.id); } }));
  assert.equal(marked.length, 23);
  assert.ok(marked.includes('learncpp-13:13.5') && marked.includes('learncpp-17:17.10') && marked.includes('learncpp-18:18.1'));
  ['learncpp-12', 'learncpp-16'].forEach((id) => { const it = B.byId[id]; assert.ok(it.topics.every((t) => !t.judgment || id === 'learncpp-16')); });
  assert.ok(!B.byId['learncpp-12'].topics.some((t) => t.judgment), 'references and pointers are all needed');
});

/* ---------- 6. mastery: soft gate ---------- */

test('mastery classes: ok 10+, revise 8-9, low below 8, unscored none', () => {
  assert.equal(P.masteryClass(12), 'ok'); assert.equal(P.masteryClass(10), 'ok');
  assert.equal(P.masteryClass(9), 'revise'); assert.equal(P.masteryClass(8), 'revise');
  assert.equal(P.masteryClass(7), 'low'); assert.equal(P.masteryClass(0), 'low');
  assert.equal(P.masteryClass(''), 'unscored'); assert.equal(P.masteryClass(null), 'unscored');
});

test('block status comes from the worst essential chapter that has a score', () => {
  const rep = (progress) => P.masteryReport(mk({ progress }), TODAY).byBlock;
  assert.equal(rep({}).M4.status, 'unscored');
  assert.equal(rep({ 'rosen-2': score('x', 11), 'rosen-3': score('x', 12) }).M4.status, 'ok');
  const r = rep({ 'rosen-2': score('x', 11), 'rosen-3': score('x', 9), 'rosen-4': score('x', 8) }).M4;
  assert.equal(r.status, 'revise'); assert.equal(r.revise, 2); assert.equal(r.text, 'Revise 2 chapters');
  const l = rep({ 'rosen-2': score('x', 11), 'rosen-3': score('x', 9), 'rosen-4': score('x', 7) }).M4;
  assert.equal(l.status, 'low'); assert.equal(l.low, 1); assert.equal(l.min, 7);
  // rosen-7 is a stretch chapter of M4: it does not set the block status.
  assert.equal(rep({ 'rosen-7': score('x', 2), 'rosen-2': score('x', 11) }).M4.status, 'ok');
  assert.equal(P.masteryChipText('revise', 1), 'Revise 1 chapter');
});

test('a score below 8 adds 25% of that chapter\'s effort to its block; 8-9 and unscored add nothing', () => {
  const base = P.project(mk(), TODAY), it = P.itemList(mk(), TODAY, {}).find((i) => i.id === 'rosen-2');
  const low = P.project(mk({ progress: { 'rosen-2': score('x', 7) } }), TODAY);
  assert.ok(Math.abs((blk(low, 'M4').hours - blk(base, 'M4').hours) - 0.25 * it.effortTotal) < 0.15);
  assert.ok(blk(low, 'M4').likely.end > blk(base, 'M4').likely.end);
  assert.ok(Math.abs(blk(low, 'M4').revisionHours - 0.25 * it.effortTotal) < 0.06);
  for (const m of [8, 9, 10, 12]) assert.equal(blk(P.project(mk({ progress: { 'rosen-2': score('x', m) } }), TODAY), 'M4').hours, blk(base, 'M4').hours, 'score ' + m);
  assert.equal(blk(P.project(mk({ progress: { 'rosen-2': pr0 } }), TODAY), 'M4').hours, blk(base, 'M4').hours, 'unscored');
});

test('the extra time added to one block is capped at 3 weeks of the lane\'s content hours', () => {
  const progress = {};
  for (let n = 2; n <= 8; n++) progress['rosen-' + n] = score('x', 2);
  const base = P.project(mk(), TODAY), low = P.project(mk({ progress }), TODAY);
  const cap = 3 * P.contentHours(22) * P.LANE_SHARE.M;
  assert.ok(Math.abs(blk(low, 'M4').revisionHours - cap) < 0.06, 'capped at ' + cap);
  assert.ok(Math.abs((blk(low, 'M4').hours - blk(base, 'M4').hours) - cap) < 0.15);
  // At a lower weekly total the cap is lower (it is weeks of the lane's own hours).
  const slow = P.project(mk({ progress }), TODAY, { hours: 12 });
  assert.ok(blk(slow, 'M4').revisionHours < blk(low, 'M4').revisionHours);
});

test('carry forward and the 3-week window stop the extra time; the chapter stays in the queue', () => {
  const on = mk({ progress: { 'rosen-2': score('x', 6) } });
  const rev = (st, today) => blk(P.project(st, today || TODAY), 'M4').revisionHours;
  assert.ok(rev(on) > 0);
  const carried = mk({ progress: { 'rosen-2': score('x', 6, { carry: TODAY }) } });
  assert.equal(rev(carried), 0);
  assert.equal(P.masteryReport(carried, TODAY).queue[0].id, 'rosen-2');
  assert.equal(P.masteryReport(carried, TODAY).queue[0].extra.state, 'carried');
  // Block ended: extra time counts for 21 days (as a revision stint after the block), then stops.
  const ended = mk({ progress: { 'rosen-2': score('x', 6) }, blocksDone: { M4: '2027-01-04' } });
  const mid = P.project(ended, '2027-01-20'), late = P.project(ended, '2027-01-26');
  assert.equal(P.masteryReport(ended, '2027-01-20').byItem['rosen-2'].extra.state, 'adding');
  assert.equal(P.masteryReport(ended, '2027-01-26').byItem['rosen-2'].extra.state, 'ended');
  const fresh = P.project(mk({ blocksDone: { M4: '2027-01-04' } }), '2027-01-26');
  assert.deepEqual(late.lanes.M.end, fresh.lanes.M.end, 'after 3 weeks the plan is as if unscored');
  const fresh2 = P.project(mk({ blocksDone: { M4: '2027-01-04' } }), '2027-01-20');
  assert.ok(blk(mid, 'M5').likely.end > blk(fresh2, 'M5').likely.end, 'inside the window the revision stint is on the plan');
  assert.equal(P.masteryReport(ended, '2027-01-26').queue.length, 1, 'still in the queue');
  // Raising the score to 8 leaves the queue only at 10; changing the score ends a carry-forward.
  assert.equal(P.masteryReport(mk({ progress: { 'rosen-2': score('x', 8) } }), TODAY).queue.length, 1);
  assert.equal(P.masteryReport(mk({ progress: { 'rosen-2': score('x', 10) } }), TODAY).queue.length, 0);
  assert.equal(P.setMastery(carried, 'rosen-2', 5)['rosen-2'].carry, '');
  assert.equal(P.setMastery(carried, 'rosen-2', 6)['rosen-2'].carry, TODAY);
  assert.equal(P.carryForward(on, 'rosen-2', '2027-02-01')['rosen-2'].carry, '2027-02-01');
});

test('revision queue: lowest score first, then book order, with the weakest check as the reason', () => {
  const st = mk({ progress: {
    'rosen-3': score('x', 9, { weak: 'retention' }), 'ross-1': score('x', 4, { weak: 'timed' }), 'rosen-1': score('x', 4), 'strang-1': score('x', 8),
    'rosen-2': score('x', 11), 'rosen-4': score('x', 10)
  } });
  const q = P.masteryReport(st, TODAY).queue;
  assert.deepEqual(q.map((x) => x.id), ['rosen-1', 'ross-1', 'strang-1', 'rosen-3']);
  assert.equal(q[0].reason, '');
  assert.match(q[1].reason, /^Weakest check: Timed \(timed tests are under 75%\)$/);
  assert.equal(q[3].weakName, 'Retention');
  assert.equal(P.setWeakCheck(st, 'rosen-1', 'mechanism')['rosen-1'].weak, 'mechanism');
  assert.equal(P.setWeakCheck(st, 'rosen-1', 'nonsense')['rosen-1'].weak, '');
});

test('unscored chapters add no time; finished ones without a score are only counted for a gentle prompt', () => {
  const st = mk({ progress: { 'rosen-1': Object.assign({}, pr0, { doneDate: TODAY }), 'rosen-2': Object.assign({}, pr0, { doneDate: TODAY }), 'rosen-3': score('x', 11, { doneDate: TODAY }) } });
  assert.equal(P.masteryReport(st, TODAY).notScored, 2);
  assert.equal(P.masteryReport(st, TODAY).low, 0);
  assert.equal(P.risks(st, TODAY).some((r) => r.id === 'low-mastery'), false);
});

test('risks: "Low score in N chapters" (medium) for scores below 8 only', () => {
  const none = P.risks(mk({ progress: { 'rosen-2': score('x', 9) } }), TODAY);
  assert.equal(none.some((r) => r.id === 'low-mastery'), false, '8-9 is a revision item, not a risk');
  const r = P.risks(mk({ progress: { 'rosen-2': score('x', 7), 'ross-1': score('x', 3), 'rosen-3': score('x', 9) } }), TODAY).find((x) => x.id === 'low-mastery');
  assert.equal(r.severity, 'medium');
  assert.equal(r.title, 'Low score in 2 chapters');
  assert.equal(r.href, '#targets');
  assert.match(r.fix, /3 extra weeks/);
  assert.match(P.risks(mk({ progress: { 'rosen-2': score('x', 7) } }), TODAY).find((x) => x.id === 'low-mastery').title, /^Low score in 1 chapter$/);
});

test('exit test pending: a current or done content block whose exit test is not ticked; never blocks anything', () => {
  const st = mk();
  assert.equal(P.exitTestPending(st, 'M4', false, true), true);
  assert.equal(P.exitTestPending(st, 'M4', true, false), true);
  assert.equal(P.exitTestPending(st, 'M4', false, false), false);
  assert.equal(P.exitTestPending(st, 'M11', false, true), false, 'blocks without counted items have no pending flag');
  st.ticks['2027-01-04|test:M4'] = true;
  assert.equal(P.exitTestPending(st, 'M4', true, false), false);
  assert.equal(P.project(mk({ ticks: st.ticks }), TODAY).lanes.M.end.likely, P.project(mk(), TODAY).lanes.M.end.likely);
});

/* ---------- 6b. store version 9 ---------- */

const mem = new Map();
globalThis.window = globalThis;
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); } };
require('../app/js/store.js');
const store = globalThis.A1.store;

test('store version 9: weak and carry are kept and cleaned; version 8 saves load unchanged', () => {
  assert.equal(store.VERSION, 11);
  const raw = JSON.parse(JSON.stringify(store.defaults()));
  raw.progress = {
    'rosen-1': Object.assign({}, pr0, { pagesRead: 5, mastery: 6, weak: 'timed', carry: '2027-02-01' }),
    'rosen-2': Object.assign({}, pr0, { mastery: 6, weak: 'bogus', carry: 'nope' }),
    'rosen-3': Object.assign({}, pr0, { mastery: '', weak: 'concepts', carry: '2027-02-01' }),
    'rosen-4': Object.assign({}, pr0, { weak: 'retention' })
  };
  const st = store.normalize(raw);
  assert.equal(st.progress['rosen-1'].weak, 'timed'); assert.equal(st.progress['rosen-1'].carry, '2027-02-01'); assert.equal(st.progress['rosen-1'].pagesRead, 5);
  assert.equal(st.progress['rosen-2'].weak, undefined); assert.equal(st.progress['rosen-2'].carry, undefined);
  assert.equal(st.progress['rosen-3'].weak, 'concepts'); assert.equal(st.progress['rosen-3'].carry, undefined, 'a carry needs a score');
  assert.equal(st.progress['rosen-4'].weak, 'retention', 'a record with only a weakest check is not dropped');
  assert.deepEqual(store.normalize(JSON.parse(JSON.stringify(st))), st, 'stable on a second pass');
  const old = JSON.parse(JSON.stringify(store.defaults()));
  old.version = 8;
  old.progress = { 'rosen-1': Object.assign({}, pr0, { pagesRead: 30, mastery: 7, notes: 'n' }) };
  old.logs = [{ id: 'a', date: '2027-01-05', lane: 'M', topic: 't', hours: 2, hHours: 1, itemId: 'rosen-1', pages: 9 }];
  old.blocksDone = { M1: '2027-02-01' }; old.ticks = { k: true }; old.settings.gateTarget = 2029;
  const m = store.normalize(old);
  assert.equal(m.version, 11);
  assert.deepEqual(m.progress['rosen-1'], Object.assign({}, pr0, { pagesRead: 30, mastery: 7, notes: 'n' }));
  assert.equal(m.logs.length, 1); assert.equal(m.blocksDone.M1, '2027-02-01'); assert.equal(m.ticks.k, true); assert.equal(m.settings.gateTarget, 2029);
  assert.equal(P.masteryReport(m, '2027-03-01').byItem['rosen-1'].status, 'low', 'an old score is read as a score');
});

/* ---------- 7a. typical exam allowance for fixed blocks ---------- */

test('typical exam allowance: movable blocks keep it, fixed final blocks only when the work before them would overrun their date', () => {
  const p = P.project(mk(), TODAY), dl = (blockId) => p.deadlines.find((d) => d.deadlineId === 'GATE30' && d.blockId === blockId);
  const mov = dl('M15'), fixed = dl('M16');
  assert.ok(mov.margin.likely - mov.marginWithTypicalExams > 0, 'a movable block still gets the allowance');
  assert.equal(fixed.margin.likely - fixed.marginWithTypicalExams, 0, 'the fixed final revision has slack before its date, so no allowance');
  assert.equal(dl('P13').margin.likely - dl('P13').marginWithTypicalExams, 0);
  // With little slack the spread before the anchor can push a fixed block: a slow pace.
  const slow = P.project(mk(), TODAY, { hours: 14 }), f2 = slow.deadlines.find((d) => d.blockId === 'M16' && d.deadlineId === 'GATE30');
  assert.ok(f2.margin.likely - f2.marginWithTypicalExams >= 0);
  assert.ok(f2.margin.likely - f2.marginWithTypicalExams <= P.typicalExamDays(f2.end.likely, TODAY, null));
  assert.equal(P.project(mk(), TODAY).exam.typicalAddedDays <= P.typicalExamDays(p.lanes.M.end.likely, TODAY, null), true);
});

test('hoursNeeded and the generated docs still agree after the model change', () => {
  const need = P.hoursNeeded(mk(), TODAY, 'GATE30', { scope: 'core', gateTarget: 2030 });
  assert.ok(need <= 22);
  const gen = require('../scripts/gen-doc-tables.js');
  assert.equal(gen.compare(gen.build()).filter((c) => c.have !== c.want).length, 0);
});
