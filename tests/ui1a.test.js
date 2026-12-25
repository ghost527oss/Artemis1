'use strict';
// UI step 1a: themes and contrast, last page, what-if hours, session edits, per-day planner changes, tick to log,
// score trends, Settings tabs, check-ins, version 11 migration and the plain-words rule.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const mem = new Map();
globalThis.window = globalThis;
// tests/index.js loads every file in one process: keep the storage stub another file may already have installed.
if (!globalThis.localStorage) globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); } };
require('../app/js/schedule.js');
require('../app/js/data.js');
require('../app/js/toc.js');
require('../app/js/gate.js');
require('../app/js/books.js');
const P = require('../app/js/pace.js');
require('../app/js/projects.js');
require('../app/js/store.js');
const L = require('../app/js/logic.js');
const store = globalThis.A1.store;

const APP = path.join(__dirname, '..', 'app');
const read = (f) => fs.readFileSync(path.join(APP, f), 'utf8');
const app = read('js/app.js');
const TODAY = '2027-01-20';
const mk = (over, settings) => {
  const st = JSON.parse(JSON.stringify(store.defaults()));
  st.settings.capacity.college = 20; st.settings.planStart = '2026-12-21';
  Object.assign(st.settings, settings || {});
  return Object.assign(st, over || {});
};

/* ---------- themes ---------- */

function parseThemes() {
  const css = read('themes.css'), out = {};
  for (const m of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    const sel = m[1].replace(/\/\*[\s\S]*?\*\//g, '');
    const th = /data-theme="(\w+)"/.exec(sel), md = /data-mode="(\w+)"/.exec(sel);
    const key = th && md ? th[1] + '/' + md[1] : /:root/.test(sel) ? 'violet/light' : null;
    if (!key) continue;
    out[key] = {};
    for (const d of m[2].matchAll(/--([\w-]+):\s*([^;]+);/g)) out[key][d[1]] = d[2].trim();
  }
  return out;
}
const lum = (c) => { const a = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const NAMES = ['violet', 'ocean', 'forest', 'rose', 'amber', 'mono', 'paper'];
const VARS = ['paper', 'panel', 'chip', 'ink', 'muted', 'rule', 'rule2', 'accent', 'accent2', 'accent-ink', 'tint', 'tint-ink', 'ok', 'ok-bg', 'warn', 'warn-bg', 'bad', 'bad-bg', 'info', 'info-bg', 'c1', 'c1-bg', 'c2', 'c2-bg', 'blob1', 'blob2'];

test('themes: Violet, Ocean, Forest, Rose, Amber, Mono and Paper each define every colour variable in light and dark', () => {
  const t = parseThemes();
  for (const n of NAMES) for (const m of ['light', 'dark']) {
    assert.ok(t[n + '/' + m], n + ' ' + m + ' exists');
    for (const v of VARS) assert.match(t[n + '/' + m][v] || '', /^#[0-9a-f]{6}$/i, n + '/' + m + ' --' + v);
  }
  assert.equal(Object.keys(t).length, 14);
  assert.deepEqual(L.THEMES.map((x) => x.id), NAMES);
  assert.deepEqual(L.MODES, ['system', 'light', 'dark']);
});

test('themes: every text and background pair is AA (4.5:1) in every theme, light and dark; chart colours reach 3:1', () => {
  const t = parseThemes();
  const text = [['ink', 'paper'], ['ink', 'panel'], ['ink', 'chip'], ['muted', 'paper'], ['muted', 'panel'], ['muted', 'chip'], ['accent-ink', 'accent'], ['accent-ink', 'accent2'],
    ['accent', 'panel'], ['accent', 'paper'], ['tint-ink', 'tint'], ['ok', 'ok-bg'], ['warn', 'warn-bg'], ['bad', 'bad-bg'], ['info', 'info-bg'], ['ok', 'panel'], ['bad', 'panel'], ['ink', 'tint']];
  for (const k of Object.keys(t)) {
    for (const [fg, bg] of text) assert.ok(ratio(t[k][fg], t[k][bg]) >= 4.5, k + ' ' + fg + ' on ' + bg + ' = ' + ratio(t[k][fg], t[k][bg]).toFixed(2));
    for (const g of ['c1', 'c2']) assert.ok(ratio(t[k][g], t[k].panel) >= 3, k + ' ' + g + ' on panel');
  }
});

test('themes: the no-flash script, no blur, no web fonts, no remote assets, reduced motion honoured', () => {
  const html = read('index.html'), css = read('style.css') + read('themes.css');
  assert.match(html, /localStorage\.getItem\('artemis1\.theme'\)/);
  assert.ok(html.indexOf("artemis1.theme") < html.indexOf('<body'), 'theme is set in the head, before the first paint');
  assert.ok(!/backdrop-filter|filter:\s*blur|@font-face|@import|url\(\s*['"]?https?:/.test(css));
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.ok(!/https?:\/\//.test(css));
  assert.ok(!/<(img|link)[^>]+(src|href)="https?:/.test(html));
});

test('look: saved look is read safely and falls back to Violet, System, comfortable', () => {
  assert.deepEqual(L.prefsFromText(null), { theme: 'violet', mode: 'system', density: 'comfortable' });
  assert.deepEqual(L.prefsFromText('{not json'), { theme: 'violet', mode: 'system', density: 'comfortable' });
  assert.deepEqual(L.prefsFromText('{"theme":"ocean","mode":"dark","density":"compact"}'), { theme: 'ocean', mode: 'dark', density: 'compact' });
  assert.equal(L.prefsFromText('{"theme":"neon"}').theme, 'violet');
  assert.equal(L.resolveMode('system', true), 'dark'); assert.equal(L.resolveMode('system', false), 'light');
  assert.equal(L.resolveMode('light', true), 'light'); assert.equal(L.resolveMode('dark', false), 'dark');
});

/* ---------- last page ---------- */

test('last route: an address with a hash wins; otherwise the saved page; otherwise Home', () => {
  const valid = ['dashboard', 'targets', 'risks', 'settings'];
  assert.equal(L.resolveRoute('', 'risks', valid), 'risks');
  assert.equal(L.resolveRoute('#targets', 'risks', valid), 'targets');
  assert.equal(L.resolveRoute('', 'gone', valid), 'dashboard');
  assert.equal(L.resolveRoute(undefined, null, valid), 'dashboard');
  assert.equal(L.resolveRoute('#settings', '', valid), 'settings');
  assert.match(app, /var ROUTE_KEY = 'artemis1\.lastRoute'|ROUTE_KEY = 'artemis1\.lastRoute'/);
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.ok(!/#/.test(manifest.start_url), 'the installed start URL has no hash, so the saved page is restored');
});

/* ---------- what-if hours ---------- */

test('what-if: typing hours re-computes the chips without saving; 26 h/week gives spare days where 14 h does not', () => {
  const st = mk({}, {});
  const before = JSON.stringify(st);
  const low = L.gateChips(st, TODAY, 14), high = L.gateChips(st, TODAY, 26), base = L.gateChips(st, TODAY, null);
  assert.equal(JSON.stringify(st), before, 'nothing is changed or saved');
  assert.equal(base.length, 2);
  assert.equal(base[0].role, 'main'); assert.equal(base[1].role, 'practice');
  assert.match(base[0].text, /^GATE 2030 \u00b7 \d+ days? (to spare|late)$/);
  assert.match(base[1].text, /^GATE 2029 \(practice\) \u00b7 /);
  assert.ok(high[0].margin > low[0].margin, 'more hours, more days to spare');
  assert.ok(high[0].margin >= 0 && low[0].margin < 0 || high[0].margin > base[0].margin);
  assert.equal(high[0].hoursUsed, 26);
  assert.ok(high[0].workLeft > 0 && /^\d{4}-\d\d-\d\d$/.test(high[0].date));
  assert.deepEqual(L.gateChips(mk({}, { goals: { gate: false, quant: true, aiml: true, swe: true } }), TODAY, 20), []);
  assert.equal(L.parseHours('26'), 26); assert.equal(L.parseHours('0'), null); assert.equal(L.parseHours('x'), null); assert.equal(L.parseHours('81'), null); assert.equal(L.parseHours('12,5'), 12.5);
  assert.equal(L.marginWords(16), '16 days to spare'); assert.equal(L.marginWords(-37), '37 days late');
});

/* ---------- sessions behind the hours bars ---------- */

test('hours popup: edit and delete a session changes the week hours and targets; add hours counts too', () => {
  const mon = '2027-01-18';
  let st = mk({ logs: [{ id: 'a', date: '2027-01-18', lane: 'M', topic: 'x', hours: 3, hHours: 1 }, { id: 'b', date: '2027-01-19', lane: 'P', topic: 'y', hours: 2 }] });
  assert.equal(P.weeklyReport(st, mon, TODAY).hours, 5);
  assert.deepEqual(L.weekSessions(st, mon).map((s) => [s.id, s.hours]), [['a', 3], ['b', 2]]);
  let r = L.setSessionHours(st, 'a', 4.5);
  assert.ok(r.ok); assert.equal(P.weeklyReport(r.state, mon, TODAY).hours, 6.5); assert.equal(st.logs[0].hours, 3, 'the old state is untouched');
  assert.equal(L.setSessionHours(st, 'a', 0).ok, false); assert.equal(L.setSessionHours(st, 'a', 25).ok, false); assert.equal(L.setSessionHours(st, 'zz', 1).ok, false);
  r = L.setSessionHours(st, 'a', 0.5); assert.equal(r.state.logs[0].hHours, 0.5, 'hard hours never exceed the total');
  const d = L.deleteSession(st, 'b'); assert.ok(d.ok); assert.equal(P.weeklyReport(d.state, mon, TODAY).hours, 3);
  const a = L.addSession(st, { date: '2027-01-20', lane: 'other', hours: 1.5 }); assert.ok(a.ok);
  assert.equal(P.weeklyReport(a.state, mon, TODAY).hours, 6.5);
  assert.equal(L.addSession(st, { date: 'x', lane: 'M', hours: 1 }).ok, false); assert.equal(L.addSession(st, { date: TODAY, lane: 'M', hours: 0 }).ok, false);
  const bars = L.weekBars(st, TODAY, 8); assert.equal(bars[bars.length - 1].mon, mon); assert.equal(bars[bars.length - 1].value, 5);
  // the chart makes bars buttons and draws the part above the target in its own colour
  const charts = read('js/charts.js');
  assert.match(charts, /onPick/); assert.match(charts, /'bar over'/);
  assert.match(app, /openWeekHours\(w\.mon/);
});

/* ---------- per-day planner ---------- */

test('planner days: remove for one day, move to another, rest day; the changes survive a save and load', () => {
  const nat = { '2027-01-18': ['k1', 'habit:zetamac'], '2027-01-19': ['habit:zetamac'], '2027-01-20': [] };
  const of = (d) => nat[d] || [];
  let st = mk();
  assert.deepEqual(L.visibleKeys(st, '2027-01-18', of('2027-01-18')), ['k1', 'habit:zetamac']);
  st = L.removeTask(st, '2027-01-18', 'k1', of('2027-01-18'));
  assert.deepEqual(L.visibleKeys(st, '2027-01-18', of('2027-01-18')), ['habit:zetamac']);
  assert.deepEqual(L.visibleKeys(st, '2027-01-19', of('2027-01-19')), ['habit:zetamac'], 'only that day is changed');
  st = L.moveTask(st, 'habit:zetamac', '2027-01-18', '2027-01-20', of);
  assert.deepEqual(L.visibleKeys(st, '2027-01-18', of('2027-01-18')), []);
  assert.deepEqual(L.visibleKeys(st, '2027-01-20', of('2027-01-20')), ['habit:zetamac']);
  st = L.moveTask(st, 'habit:zetamac', '2027-01-20', '2027-01-18', of);   // back home: nothing left over
  assert.deepEqual(L.visibleKeys(st, '2027-01-18', of('2027-01-18')), ['habit:zetamac']);
  assert.equal((st.planner.over['2027-01-20'] || {}).add, undefined);
  st = L.setRest(st, '2027-01-19', true);
  assert.deepEqual(L.visibleKeys(st, '2027-01-19', of('2027-01-19')), []);
  const back = store.normalize(JSON.parse(JSON.stringify(st)));
  assert.deepEqual(back.planner.over, st.planner.over, 'saved and loaded unchanged');
  assert.deepEqual(L.visibleKeys(back, '2027-01-19', of('2027-01-19')), []);
  st = L.setRest(st, '2027-01-19', false);
  assert.deepEqual(L.visibleKeys(st, '2027-01-19', of('2027-01-19')), ['habit:zetamac']);
  // your own tasks: add, move, remove
  let r = L.addOwnTask(st, '2027-01-18', '  Call home ', 't1'); assert.ok(r.ok);
  assert.equal(r.state.planner.tasks['2027-01-18'][0].text, 'Call home');
  assert.equal(L.addOwnTask(st, '2027-01-18', '   ', 't2').ok, false);
  const mv = L.moveOwnTask(r.state, 't1', '2027-01-18', '2027-01-21');
  assert.equal(mv.planner.tasks['2027-01-18'], undefined); assert.equal(mv.planner.tasks['2027-01-21'][0].id, 't1');
  assert.equal(L.removeOwnTask(mv, '2027-01-21', 't1').planner.tasks['2027-01-21'], undefined);
  assert.equal(JSON.stringify(mk().planner.over), '{}');
});

test('habits: weekdays per habit, with the old defaults', () => {
  const s = mk().settings;
  assert.deepEqual(L.habitsOn(s, 0), ['zetamac', 'anki']);
  assert.deepEqual(L.habitsOn(s, 6), ['zetamac', 'anki', 'review', 'ga']);
  s.habits.anki = [2];
  assert.deepEqual(L.habitsOn(s, 0), ['zetamac']); assert.deepEqual(L.habitsOn(s, 2), ['zetamac', 'anki']);
  const back = store.normalize(JSON.parse(JSON.stringify(Object.assign(mk(), { settings: Object.assign(mk().settings, { habits: { zetamac: [1, 1, 9, 'x', 3], anki: 'no' } }) }))));
  assert.deepEqual(back.settings.habits.zetamac, [1, 3]); assert.deepEqual(back.settings.habits.anki, [0, 1, 2, 3, 4, 5, 6]); assert.deepEqual(back.settings.habits.review, [6]);
});

/* ---------- tick to log ---------- */

test('tick to log: a tick logs the suggested amount at once, un-ticking or Undo removes exactly that log, the task shows done', () => {
  const st = mk();
  const mon = '2027-01-18', wt = P.weeklyTargets(st, mon, TODAY), t = wt.targets[0];
  assert.ok(t && t.status !== 'done');
  const task = { key: t.key, itemId: t.itemId, unit: t.unit, count: 8, hours: 2.5, exercises: '' };
  const r = L.tickLog(st, task, '2027-01-19', TODAY);
  assert.ok(r.ok);
  assert.match(r.summary, /^Logged 8 (pages|lectures|problems|exercises), 2\.5 h$/);
  assert.equal(r.entry.auto, '2027-01-19|' + t.key);
  assert.equal(r.state.logs.length, 1); assert.equal(st.logs.length, 0);
  assert.equal(L.autoLogs(r.state, r.entry.auto).length, 1);
  assert.equal(P.weeklyReport(r.state, mon, TODAY).hours, 2.5);
  const u = L.undoTick(r.state, r.entry.auto, TODAY);
  assert.ok(u.ok); assert.equal(u.state.logs.length, 0); assert.equal(P.weeklyReport(u.state, mon, TODAY).hours, 0);
  assert.equal(L.undoTick(u.state, r.entry.auto, TODAY).ok, false);
  // a log you made by hand is never removed by an undo
  const own = L.addSession(r.state, { date: TODAY, lane: 'M', hours: 1 }).state;
  assert.equal(L.undoTick(own, r.entry.auto, TODAY).state.logs.length, 1);
  // a future day logs on today (nothing is logged in the future) but remembers its own day
  const f = L.tickLog(st, task, '2027-01-23', TODAY); assert.equal(f.entry.date, TODAY); assert.equal(f.entry.auto, '2027-01-23|' + t.key);
  assert.equal(L.tickLog(st, Object.assign({}, task, { hours: 30 }), TODAY, TODAY).ok, false);
  assert.match(app, /label: 'Edit'/); assert.match(app, /label: 'Undo'/);
  const kept = store.normalize(JSON.parse(JSON.stringify(r.state)));
  assert.equal(kept.logs[0].auto, r.entry.auto, 'the link survives a save and load');
});

/* ---------- score trends ---------- */

test('score trends: change in percent from the first entry, "not improving" after four entries with no gain, only 2+ entries shown', () => {
  const pts = (...v) => v.map((x, i) => ({ date: '2027-01-0' + (i + 1), value: x }));
  assert.equal(L.trend(pts(100)), null);
  assert.deepEqual([L.trend(pts(1000, 1100)).pct, L.trend(pts(1000, 1100)).diff, L.trend(pts(1000, 1100)).dir], [10, 100, 'up']);
  assert.equal(L.trend(pts(50, 40)).pct, -20); assert.equal(L.trend(pts(50, 40)).dir, 'down');
  assert.equal(L.trend(pts(0, 5)).pct, null);
  assert.equal(L.notImproving(pts(10, 20, 30)), false, 'fewer than 4 entries');
  assert.equal(L.notImproving(pts(10, 12, 11, 13)), false);
  assert.equal(L.notImproving(pts(10, 14, 12, 10)), true);
  assert.equal(L.notImproving(pts(10, 10, 9, 10)), true, 'the newest is not above the first of the last four');
  assert.equal(L.notImproving(pts(1, 9, 9, 9, 9)), true);
  const st = mk({ metrics: [{ id: '1', kind: 'cf', date: '2027-01-01', value: 1000 }, { id: '2', kind: 'cf', date: '2027-01-10', value: 1100 }, { id: '3', kind: 'zetamac', date: '2027-01-05', value: 30 }],
    testScores: [{ id: 't1', date: '2027-01-02', kind: 'exit', blockId: 'M1', score: 60, note: '' }, { id: 't2', date: '2027-01-09', kind: 'exit', blockId: 'M1', score: 75, note: '' }, { id: 't3', date: '2027-01-09', kind: 'mock', label: 'Mock', score: 50, note: '' }] });
  const series = L.scoreSeries(st).filter((x) => x.points.length >= 2);
  assert.deepEqual(series.map((x) => x.key), ['cf', 'exit:M1'], 'Zetamac has one entry and the mock has one: both are left out');
  assert.equal(series[1].points.length, 2);
  assert.match(app, /Log a score to see trends/);
});

/* ---------- settings, pages, data kept ---------- */

test('Settings: the six tabs, with the right content in each; the do-nothing exam-week hours field is gone', () => {
  assert.match(app, /\[\{ value: 'plan', text: 'Plan' \}, \{ value: 'weeks', text: 'Weeks' \}, \{ value: 'habits', text: 'Habits' \}, \{ value: 'reminders', text: 'Reminders' \}, \{ value: 'look', text: 'Look' \}, \{ value: 'data', text: 'Data' \}\]/);
  const sec = (a, b) => app.slice(app.indexOf('function ' + a), app.indexOf('function ' + b));
  const plan = sec('settingsPlan', 'openRules');
  for (const w of ['Hours per week', 'Project hours per week', 'Plan start', 'Main GATE attempt', 'How much to cover', 'Goals', 'Rosen edition', 'Decision rules']) assert.ok(plan.includes("'" + w), 'Plan: ' + w);
  for (const w of ['Must-do only', 'Must-do + extra', 'Everything']) assert.ok(plan.includes(w), w);
  const weeks = sec('settingsWeeks', 'settingsHabits');
  for (const w of ['Exam week', 'Holiday week', 'Busy period', 'Add current week']) assert.ok(weeks.includes(w), 'Weeks: ' + w);
  assert.ok(!/Exam week h/.test(app));
  const habits = sec('settingsHabits', 'settingsReminders'); assert.match(habits, /L\.HABITS/);
  assert.deepEqual(L.HABITS.map((h) => h.name), ['Zetamac', 'Anki', 'Sunday review', 'GATE aptitude set']);
  assert.match(sec('settingsReminders', 'settingsLook'), /L\.reminders/);
  const look = sec('settingsLook', 'installSection');
  for (const w of ['Theme', 'Light or dark', 'Spacing', 'Pages in the menu']) assert.ok(look.includes("'" + w), 'Look: ' + w);
  assert.match(app, /Comfortable/); assert.match(app, /Compact/);
  const data = sec('settingsData', 'viewSettings');
  for (const w of ['Export JSON', 'Import JSON', 'Reset all data', 'Download']) assert.ok(data.includes(w), 'Data: ' + w);
  assert.match(app, /Install as an app/);
  assert.match(app, /function openThemePicker/); assert.match(app, /text: 'Done'/);
});

test('Mistakes page is gone from the nav and routes, its data stays in the save, and no risk or Home item depends on it', () => {
  assert.ok(!/\['problems', 'Mistakes'\]|viewProblems/.test(app));
  assert.match(app, /problems: 'dashboard'/);
  const st = mk({ problems: [{ id: 'p1', date: '2027-01-01', source: 'CSES 1', technique: '', result: 'M', tags: ['proof-gap'], note: '', resolveDone: [false, false] }] });
  const back = store.normalize(JSON.parse(JSON.stringify(st)));
  assert.equal(back.problems.length, 1); assert.equal(back.problems[0].tags[0], 'proof-gap');
  assert.equal(store.importText(JSON.stringify(st)).state.problems.length, 1, 'still in export and import');
  const ids = P.risks(Object.assign(st, { problems: [1, 2, 3].map((i) => ({ id: 'q' + i, date: '2027-01-01', result: 'M', tags: ['proof-gap'], resolveDone: [false, false] })) }), TODAY).map((r) => r.id);
  assert.ok(!ids.includes('retests-due') && !ids.some((i) => /^tag-/.test(i)));
  assert.ok(!/topTags|dueOn/.test(app));
});

test('Check-in: old reviews migrate and still show; new ones save, and delete', () => {
  const raw = JSON.parse(JSON.stringify(store.defaults()));
  raw.version = 10; delete raw.checkins;
  raw.reviews = [{ id: 'r1', quarter: '2026 Q4', date: '2026-12-30', fields: { 'Actual hours': '120', 'CF rating': '1100' } }];
  const st = store.normalize(raw);
  assert.equal(st.checkins.length, 1); assert.equal(st.checkins[0].quarter, '2026 Q4'); assert.equal(st.checkins[0].old['Actual hours'], '120');
  assert.equal(st.reviews.length, 1, 'the old list stays in the save');
  assert.equal(store.normalize(JSON.parse(JSON.stringify(st))).checkins.length, 1, 'v11 saves are not migrated twice');
  const r = L.addCheckin(st, { date: '2027-02-01', went: 'Steady', focus: 'Graphs', drop: '' }, 'c2');
  assert.ok(r.ok); assert.equal(r.entry.quarter, '2027 Q1'); assert.equal(r.state.checkins.length, 2);
  assert.equal(L.addCheckin(st, { date: '2027-02-01' }, 'c3').ok, false);
  assert.equal(L.deleteCheckin(r.state, 'c2').checkins.length, 1);
  const n = L.checkinNumbers(mk({ logs: [{ id: 'a', date: '2027-01-10', hours: 3, hHours: 1 }, { id: 'b', date: '2026-01-10', hours: 9 }],
    metrics: [{ id: 'm', kind: 'cf', date: '2027-01-02', value: 1000 }, { id: 'n', kind: 'cf', date: '2027-01-03', value: 1200 }, { id: 'z', kind: 'zetamac', date: '2027-01-03', value: 30 }] }), TODAY);
  assert.equal(n.hours, 3); assert.equal(n.hardHours, 1); assert.equal(n.cfAverage, 1100); assert.equal(n.zetamacMedian, 30);
  assert.ok(n.applications.watching > 0 && n.applications.applied === 0);
  assert.match(app, /'What went well'/); assert.match(app, /'One focus next quarter'/); assert.match(app, /'What to drop'/);
  assert.match(app, /checkin: viewCheckin/);
});

test('version 11: older saves get the default habits, drill ticks split in two, no set-up nag; nothing is lost', () => {
  const raw = JSON.parse(JSON.stringify(store.defaults()));
  raw.version = 9;
  ['density', 'habits', 'setup'].forEach((k) => delete raw.settings[k]);
  delete raw.checkins; delete raw.planner.over;
  raw.planner.checks = { '2027-01-18|drills': true, '2027-01-24|review': true };
  raw.planner.tasks = { '2027-01-18': [{ id: 'x', text: 'mine', done: true }] };
  raw.logs = [{ id: 'l', date: '2027-01-02', lane: 'M', hours: 2 }];
  const st = store.normalize(raw);
  assert.equal(st.version, 11);
  assert.deepEqual(st.settings.habits, { zetamac: [0, 1, 2, 3, 4, 5, 6], anki: [0, 1, 2, 3, 4, 5, 6], review: [6], ga: [6] });
  assert.equal(st.settings.density, 'comfortable'); assert.equal(st.settings.setup.goals, true); assert.equal(st.settings.setup.dismissed, false);
  assert.deepEqual(st.planner.checks, { '2027-01-18|zetamac': true, '2027-01-18|anki': true, '2027-01-24|review': true });
  assert.equal(st.planner.tasks['2027-01-18'][0].text, 'mine'); assert.equal(st.logs.length, 1);
  assert.deepEqual(st.planner.over, {}); assert.deepEqual(st.checkins, []);
  const fresh = store.defaults(); assert.equal(fresh.settings.setup.goals, false);
  const steps = L.setupSteps(mk(), TODAY);
  assert.deepEqual(steps.steps.map((s) => s.id), ['hours', 'exams', 'goals']); assert.equal(steps.show, true);
  const done = mk({}, { examWeeks: [{ start: '2027-01-18', buffer: false, label: '' }], setup: { goals: true, dismissed: false } });
  assert.equal(L.setupSteps(done, TODAY).show, false);
  assert.equal(L.setupSteps(mk({}, { setup: { goals: false, dismissed: true } }), TODAY).show, false, 'dismissed stays hidden');
});

/* ---------- Home and the plain-words rule ---------- */

test('Home: the Now block, plan timeline, About text and yellow banners are gone; the new cards are in order', () => {
  const dash = app.slice(app.indexOf('function viewDashboard'), app.indexOf('function tile('));
  assert.ok(!/About this goal|Plan timeline|'Now'|hoursPrompt|'Exam weeks not entered/.test(dash));
  const order = ['setupCard', 'statusBox', 'weekRings', 'L.weekBars', 'L.scoreSeries', 'mergedRisks', 'S.upcomingDeadlines', 'L.achievements'].map((w) => dash.indexOf(w));
  assert.ok(order.every((v, i) => v > 0 && (i === 0 || v > order[i - 1])), order.join(','));
  const a = L.achievements(mk({ logs: [{ id: 'a', date: '2027-01-05', hours: 2.5 }, { id: 'b', date: '2026-12-05', hours: 9 }] }), TODAY);
  assert.deepEqual(Object.keys(a), ['hours', 'chapters', 'cses', 'tests']); assert.equal(a.hours, 2.5);
});

test('Timeline: chart only, key behind (i), flags open the deadline popup; the tables moved to Syllabus > Parts', () => {
  const tl = app.slice(app.indexOf('function viewTimeline'), app.indexOf('function partsTab'));
  assert.ok(!/<details|'details'|tablebox/.test(tl));
  assert.match(tl, /onFlag/); assert.match(tl, /timelineLegend/);
  const parts = app.slice(app.indexOf('function partsTab'), app.indexOf('function blockChecklist'));
  for (const w of [" parts'", 'blockChecklist', 'Parts that end after a deadline', 'All deadlines', 'After these parts']) assert.ok(parts.includes(w), w);
  assert.match(app, /text: 'Books' \}, \{ value: 'parts', text: 'Parts'/);
  assert.match(read('js/charts.js'), /onFlag/);
});

test('plain words: no banned jargon in any visible string of the app code; internal names are unchanged', () => {
  const BAN = /\b(scope|lanes?|H-hours|mastery|stretch|pessimistic|optimistic|projected)\b/i;
  const ID = new Set(['mastery', 'stretch']);   // stored ids and field names, never shown
  for (const f of ['js/app.js', 'js/logic.js', 'index.html']) {
    const src = read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    for (const m of src.matchAll(/'((?:[^'\\\n]|\\.)*)'/g)) if (BAN.test(m[1]) && !ID.has(m[1])) assert.fail(f + ': ' + m[1].slice(0, 80));
  }
  // text that comes from the plan data goes through plainNames
  assert.equal(P.plainNames('Stretch items and H-hours, the maths lane, optimistic and pessimistic'), 'Extra items and Hard hours, the maths, best case and worst case');
  assert.equal(P.plainNames('mastery of the projected end'), 'score of the expected end');
  const st = mk();
  for (const r of P.risks(st, TODAY).concat(P.risks(mk({ logs: [{ id: 'z', date: '2027-01-05', hours: 1 }] }), TODAY))) {
    const text = P.plainNames([r.title, r.evidence, r.fix].join(' | '));
    assert.ok(!BAN.test(text), r.id + ': ' + text.match(BAN));
  }
  // internal names keep their ids
  assert.equal(st.settings.scope, 'core'); assert.ok(P.PRIORITY_VALUES.includes('stretch'));
  assert.deepEqual(['essential', 'core', 'all'].map(P.scopeName), ['Must-do only', 'Must-do + extra', 'Everything']);
  assert.equal(P.masteryChipText('revise', 2, 9), 'Revise (9/12)');
  assert.equal(P.masteryChipText('ok', 1, 11), 'Score 11/12');
  const doc = read('../docs/12-wording.md'); assert.match(doc, /Revise later/); assert.match(doc, /Must-do only/);
});

test('shell: five nav entries with icons and labels, a More sheet, the Log button, no left rail; offline files are precached', () => {
  const html = read('index.html');
  assert.ok(!/id="rail"|class="rail"|id="tabbar"/.test(html)); assert.match(html, /id="fnav"/); assert.match(html, /id="fab"/); assert.match(html, /id="sheet"/);
  assert.match(app, /\['dashboard', 'Home', 'home'\], \['targets', 'Targets', 'targets'\], \['timeline', 'Timeline', 'timeline'\], \['syllabus', 'Syllabus', 'syllabus'\]/);
  assert.match(app, /'Projects'\], \['milestones', 'Milestones'\], \['risks', 'Risks'\], \['deadlines', 'Deadlines'\], \['log', 'Study log'\], \['checkin', 'Check-in'\], \['settings', 'Settings'\]/);
  const sw = read('sw.js');
  for (const f of ['./themes.css', './js/logic.js']) assert.ok(sw.includes("'" + f + "'"), f);
  assert.ok(!/fetch\(\s*['"]https?:/.test(app + read('js/logic.js')), 'no network calls in the app code');
});

test('Study log: a missing number shows blank, never the word undefined', () => {
  assert.match(app, /function blankNum\(v\) \{ return v === undefined \|\| v === null \|\| v === '' \? '' : String\(v\); \}/);
  assert.match(app, /blankNum\(l\.attempted\)/); assert.match(app, /blankNum\(l\.solved\)/);
});
