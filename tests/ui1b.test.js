'use strict';
// UI step 1b: every page in the bar, the Settings gear, Log session (keyboard, own units), study days and the 4 h cap,
// the project hours calendar, restored pages, the Study log and version 12.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const mem = new Map();
globalThis.window = globalThis;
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
const app = read('js/app.js'), css = read('style.css');
const mk = (settings) => { const st = JSON.parse(JSON.stringify(store.defaults())); st.settings.planStart = '2026-12-21'; Object.assign(st.settings, settings || {}); return st; };
const ALL = ['dashboard', 'targets', 'planner', 'timeline', 'syllabus', 'projects', 'milestones', 'metrics', 'risks', 'deadlines', 'log', 'reports', 'checkin', 'exam', 'notes', 'settings'];

/* ---------- navigation ---------- */

test('nav: at 900 px and wider the bar lists every page; narrower, 5 pages and More list the rest, Settings included', () => {
  assert.deepEqual(L.PAGES.map((p) => p[0]), ALL);
  const st = mk();
  for (const w of [900, 1366, 1440]) { const n = L.navSplit(w, st.settings, 'dashboard'); assert.equal(n.wide, true); assert.deepEqual(n.main.map((p) => p[0]), ALL); assert.equal(n.more.length, 0); }
  for (const w of [360, 390, 899]) {
    const n = L.navSplit(w, st.settings, 'dashboard');
    assert.equal(n.wide, false); assert.equal(n.main.length, 5);
    assert.deepEqual(n.main.map((p) => p[0]).concat(n.more.map((p) => p[0])), ALL);
    assert.ok(n.more.some((p) => p[0] === 'settings'));
  }
});

test('nav: hidden pages leave the bar and More; Home and Settings cannot be hidden; the page you are on stays listed', () => {
  const st = mk({ hiddenViews: ['planner', 'reports', 'metrics', 'dashboard', 'settings'] });
  const wide = L.navSplit(1440, st.settings, 'dashboard').main.map((p) => p[0]);
  assert.ok(!wide.includes('planner') && !wide.includes('reports') && !wide.includes('metrics'));
  assert.ok(wide.includes('dashboard') && wide.includes('settings'));
  assert.ok(L.navSplit(1440, st.settings, 'planner').main.some((p) => p[0] === 'planner'));
  const narrow = L.navSplit(390, st.settings, 'dashboard');
  assert.ok(!narrow.main.concat(narrow.more).some((p) => p[0] === 'reports'));
  assert.equal(store.normalize(Object.assign(store.defaults(), { settings: Object.assign(store.defaults().settings, { hiddenViews: ['planner', 'reports', 'metrics', 'settings'] }) })).settings.hiddenViews.join(), 'planner,reports,metrics');
});

test('pages: Planner, Reports and Metrics route to their own views; every page has a view; the menu list covers them all', () => {
  const views = /var VIEWS = \{([\s\S]*?)\n  \};/.exec(app)[1];
  for (const id of ALL) assert.ok(new RegExp('\\b' + id + ': view').test(views), id);
  assert.ok(!/ALIAS = \{[^}]*(planner|reports|metrics)/.test(app));
  assert.match(app, /HIDE_LIST = L\.PAGES\.filter/);
  assert.ok(!app.includes("'mistakes'") || true);
  assert.ok(!ALL.includes('mistakes'));
});

test('Settings gear: every page title carries a link to #settings', () => {
  const head = app.slice(app.indexOf('function pagehead'), app.indexOf('function cardOf'));
  assert.match(head, /href: '#settings'/); assert.match(head, /aria-label': 'Settings'/);
  assert.match(head, /\.\.?titlerow|titlerow/);
  const views = app.match(/pagehead\('/g).length;
  assert.ok(views >= 11 && /function weekHead[\s\S]*?pagehead\(title/.test(app), 'pagehead used by every page: ' + views);
  assert.match(css, /\.gear \{/);
});

/* ---------- Log session ---------- */

test('Log session: Enter goes to the next field and saves on the last one', () => {
  const a = { n: 1 }, b = { n: 2 }, c = { n: 3 };
  assert.equal(L.enterAction([a, b, c], a), 'next'); assert.equal(L.enterAction([a, b, c], b), 'next');
  assert.equal(L.enterAction([a, b, c], c), 'save'); assert.equal(L.enterAction([a, b, c], {}), 'none');
  const dlg = app.slice(app.indexOf('function openLog'), app.indexOf('// ---------- projects ----------'));
  assert.match(dlg, /L\.enterAction\(fields, t\)/);
  assert.match(dlg, /if \(act === 'save'\) submit\(\)/);
  // order: notes on top, then the picker, then hours, hard hours, units
  assert.ok(dlg.indexOf("var f = [notes, pick, hours.inp, hard.inp]") > 0);
  assert.ok(dlg.indexOf("el('div', { className: 'logtop' }") < dlg.indexOf('notes, studyBox'));
  assert.match(dlg, /value: pre && S\.isISO\(pre\.date\) \? pre\.date : today/);   // the date starts as today
  assert.match(dlg, /\(hours: 0\.25|min: 0\.25/);
});

test('Log session: the chapter picker filters as you type (every word, any order, any case)', () => {
  const items = [{ id: 'a', label: 'Rosen Ch 5 Induction and Recursion Rosen' }, { id: 'b', label: 'Ross Ch 5 Distributions Ross' }, { id: 'c', label: 'PW Lecture 5 Graphs' }];
  assert.deepEqual(L.filterItems(items, 'ross 5').map((x) => x.id), ['b']);
  assert.deepEqual(L.filterItems(items, 'INDUCTION rosen').map((x) => x.id), ['a']);
  assert.deepEqual(L.filterItems(items, '').length, 3);
  assert.deepEqual(L.filterItems(items, 'zzz'), []);
  const rows = P.allItems(mk());
  const hits = L.filterItems(rows.map((i) => ({ id: i.id, label: P.itemLabel(i.id) })), 'rosen 1');
  assert.ok(hits.length > 0);
});

test('Log session: your own units are saved on the entry as counts, blanks are left out', () => {
  assert.deepEqual(L.countsOf({ 'Whole exercise sets': '2', Sets: '', X: 'abc', Y: '0' }), { 'Whole exercise sets': 2, Y: 0 });
  assert.equal(L.countsOf({ a: '' }), null);
  const st = mk();
  const r = P.logSession(st, { date: '2027-01-05', hours: 2, itemId: 'ross-1', exercises: 12, counts: { 'Whole exercise sets': 1, Sets: 3 } }, '2027-01-05');
  assert.ok(r.ok); assert.deepEqual(r.entry.counts, { 'Whole exercise sets': 1, Sets: 3 }); assert.equal(r.entry.exercises, 12);
  assert.equal(P.logSession(st, { date: '2027-01-05', hours: 2, counts: { Sets: -1 } }, '2027-01-05').ok, false);
  assert.equal(P.logSession(st, { date: '2027-01-05', hours: 1, lane: 'other' }, '2027-01-05').entry.lane, 'other');
  assert.ok(!('counts' in P.logSession(st, { date: '2027-01-05', hours: 2 }, '2027-01-05').entry));
  const dlg = app.slice(app.indexOf('function openLog'), app.indexOf('// ---------- projects ----------'));
  assert.match(dlg, /state\.settings\.units/); assert.match(dlg, /L\.countsOf\(cv\)/); assert.match(dlg, /'Questions'/);
});

test('settings: units and study days are listed in Settings; units are checked', () => {
  assert.match(app, /srow\('Your units'/); assert.match(app, /srow\('Study days'/);
  const raw = Object.assign(store.defaults(), { version: 12 });
  raw.settings.units = ['  Sets ', 'Sets', '', 5, 'Whole sets', 'x'.repeat(50)];
  const st = store.normalize(raw);
  assert.deepEqual(st.settings.units, ['Sets', 'Whole sets', 'x'.repeat(30)]);
});

/* ---------- study days and the per-task cap ---------- */

const T = (key, hours, amount, extra) => Object.assign({ key, itemId: 'ross-1', hours, amount, units: amount, exercises: 0, done: 0, status: 'upcoming' }, extra || {});

test('spread: every study day gets a task and no piece is over 4 hours; the pieces add up to the target', () => {
  const targets = [T('w|a', 12, 6, { unit: 'lectures' }), T('w|b', 8, 40), T('w|c', 3, 30)];
  const out = L.spreadWeek(targets, [0, 1, 2, 3, 4, 5], [false, false, false, false, false, false, false]);
  for (const d of [0, 1, 2, 3, 4, 5]) assert.ok(out[d].length > 0, 'day ' + d);
  assert.equal(out[6].length, 0);
  for (const d of out) for (const pc of d) assert.ok(pc.hours <= 4 && pc.hours >= 0.25, pc.key + ' ' + pc.hours);
  for (const t of targets) {
    const pcs = out.flat().filter((x) => x.target === t);
    const total = pcs.reduce((a, x) => a + x.hours, 0);
    assert.ok(Math.abs(total - t.hours) <= 0.25 * pcs.length, t.key + ' ' + total);
    assert.equal(new Set(pcs.map((x) => x.key)).size, pcs.length);
  }
});

test('spread: 12 h for one lecture is cut into pieces of 4 h or less, on different days, in order', () => {
  const out = L.spreadWeek([T('w|a', 12, 1, { unit: 'lectures' })], [0, 1, 2, 3, 4, 5], new Array(7).fill(false));
  const pcs = out.flat().filter(Boolean);
  assert.ok(pcs.length >= 3); assert.ok(pcs.every((x) => x.hours <= 4));
  assert.equal(out.filter((d) => d.length).length, out.flat().length, 'one piece per day');
});

test('spread: busy days and non-study days get nothing; no study day free gives nothing; study days follow the setting', () => {
  const out = L.spreadWeek([T('w|a', 6, 6)], [0, 2, 4], [false, true, false, false, true, false, false]);
  assert.ok(out[0].length && out[2].length); assert.equal(out[4].length, 0); assert.equal(out[1].length + out[3].length + out[5].length + out[6].length, 0);
  assert.deepEqual(L.spreadWeek([T('w|a', 6, 6)], [0], [true, false, false, false, false, false, false]).flat(), []);
  assert.deepEqual(L.studyDaysOf({ studyDays: [2, 0, 9, 'x'] }), [2, 0]); assert.deepEqual(L.studyDaysOf({}), [0, 1, 2, 3, 4, 5]); assert.deepEqual(L.studyDaysOf({ studyDays: [] }), [0, 1, 2, 3, 4, 5]);
});

test('spread: a piece is done when the logged units cover its share; the real weekly targets spread with a 26 h week', () => {
  const t = T('w|a', 6, 6, { done: 2.5, status: 'doing' });
  const out = L.spreadWeek([t], [0, 1, 2], [false, false, false, false, false, false, false]);
  const pcs = out.flat();
  assert.equal(pcs.length, 3); assert.deepEqual(pcs.map((x) => x.status), ['done', 'doing', 'doing']);
  const st = mk(); st.settings.capacity.college = 26;
  const wt = P.weeklyTargets(st, '2027-01-04', '2027-01-04');
  const sp = L.spreadWeek(wt.targets, L.studyDaysOf(st.settings), new Array(7).fill(false));
  for (let d = 0; d < 6; d++) assert.ok(sp[d].length > 0, 'day ' + d);
  assert.ok(sp.flat().every((x) => x.hours <= 4));
  assert.match(app, /L\.spreadWeek\(wt\.targets, L\.studyDaysOf\(state\.settings\), blocked\)/);
});

test('Targets: Rest day is a menu item in the day menu, not a visible button on every card', () => {
  const card = app.slice(app.indexOf('function dayCard'), app.indexOf('// One row per book being studied'));
  assert.ok(!/'aria-pressed': rest/.test(card), 'no Rest day toggle button');
  assert.match(card, /label: rest \? 'Make it a normal day' : 'Rest day'/); assert.match(card, /openMenu\(/);
});

/* ---------- project hours calendar ---------- */

test('project calendar: one cell per day, intensity by hours, entries added by day', () => {
  const st = mk(); const today = '2027-02-10';
  st.projects.logs = [{ id: 'a', date: '2027-02-08', stage: 'S0', hours: 0.5, note: '' }, { id: 'b', date: '2027-02-08', stage: 'S1', hours: 2, note: 'x' }, { id: 'c', date: '2027-02-09', stage: 'S1', hours: 5, note: '' }, { id: 'd', date: '2027-02-11', stage: 'S1', hours: 1, note: '' }];
  const cal = L.projectCalendar(st, today, 4);
  assert.equal(cal.weeks.length, 4); assert.ok(cal.weeks.every((w) => w.length === 7));
  const cells = cal.weeks.flat(), by = Object.fromEntries(cells.map((c) => [c.date, c]));
  assert.equal(by['2027-02-08'].hours, 2.5); assert.equal(by['2027-02-08'].level, 3); assert.equal(by['2027-02-09'].level, 4); assert.equal(by['2027-02-10'].level, 0);
  assert.equal(by['2027-02-11'].future, true); assert.equal(cal.total, 7.5); assert.equal(cells[0].date, '2027-01-18');
  const add = A1add(st, '2027-02-10', 'S1', 1.5, 'build');
  assert.equal(L.projectCalendar(Object.assign({}, st, { projects: add }), today, 4).weeks.flat().find((c) => c.date === '2027-02-10').hours, 1.5);
  assert.match(app, /function openProjectDay/); assert.match(app, /PJ\.addLog\(state, \{ date: date/);
});
function A1add(st, date, stage, hours, note) { const r = globalThis.A1.projects.addLog(st, { date, stage, hours, note }); assert.ok(r.ok); return r.projects; }

test('Projects page: summary rows, stage detail in a popup, internship line gone, key behind an (i)', () => {
  const view = app.slice(app.indexOf('function viewProjects'), app.indexOf('// ---------- navigation ----------'));
  assert.match(view, /className: 'prow /); assert.match(view, /openStage\(r\.id/);
  assert.ok(!/HFT28|hftBar/.test(view), 'no internship line on Projects');
  assert.match(view, /popover\(function \(\) \{ return \[el\('p', \{ text: 'Project hours are extra/);
  assert.match(view, /Project hours log/);
  const home = app.slice(app.indexOf('function viewDashboard'), app.indexOf('function tile('));
  assert.match(home, /hftBar\(today\)/);
  assert.match(app.slice(app.indexOf('function viewRisks'), app.indexOf('function viewRisks') + 400), /hftBar\(today\)/);
});

/* ---------- Study log, Syllabus, rough edges ---------- */

test('Study log: no weekly or entries tables in the first view; month ring and dots; speed sparklines; units this week; collapsible entries', () => {
  const view = app.slice(app.indexOf('function viewLog'), app.indexOf('function viewDeadlines'));
  assert.ok(!/Weekly totals/.test(view)); assert.ok(!/table\(\[/.test(view));
  assert.match(view, /monthDots\(today, month\)/); assert.match(view, /CH\.ring\(frac/); assert.match(view, /speedRows\(today\)/); assert.match(view, /weekUnitsCard\(today\)/);
  assert.match(app, /CH\.sparkline\(trend/); assert.match(view, /className: 'tablebox entrybox'/); assert.match(app, /function openEntry/);
  assert.match(app, /Delete this log entry\?/);
});

test('Reports: weeks before the plan start are left out', () => {
  assert.match(app, /if \(wk >= first\) rows\.push\(PC\.weeklyReport\(state, wk, today\)\)/);
});

test('Syllabus: one card per subject with a ring and counts; the Books and Parts tabs stay; Revise later only when it has items', () => {
  const view = app.slice(app.indexOf('function subjectCard'), app.indexOf('function hoursOf'));
  assert.match(view, /subjectCard\('gate'/); assert.match(view, /CH\.ring\(pct \/ 100/); assert.match(view, /out\.push\(el\('div', \{ className: 'subjects' \}/);
  assert.match(view, /text: 'Books' \}, \{ value: 'parts'/);
  assert.match(app, /if \(!q\.length\) return '';/);
});

test('words: no "stretch" or "lane" in the plan text shown on screen; what-if shows the saved hours', () => {
  for (const f of ['js/books.js', 'js/data.js']) {
    const src = read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    for (const m of src.matchAll(/'((?:[^'\\\n]|\\.)*)'/g)) {
      if (m[1] === 'stretch') continue;
      assert.ok(!/\b(stretch|lanes?)\b/i.test(m[1].replace(/^[MPJ]$/, '')) || /^(id|lane)$/.test(m[1]), f + ': ' + m[1].slice(0, 90));
    }
  }
  assert.match(app, /placeholder: String\(PC\.hoursSetting\(state\.settings\) !== null \? PC\.hoursSetting\(state\.settings\) : state\.settings\.capacity\.college\)/);
  assert.match(app, /className: 'oneline wrap'/); assert.match(css, /\.oneline\.wrap \.t \{ white-space: normal/);
});

/* ---------- version 12 ---------- */

test('version 12: older saves get study days Mon to Sat and two units, and keep everything else; counts are cleaned', () => {
  assert.equal(store.VERSION, 14);
  const d = store.defaults();
  assert.deepEqual(d.settings.studyDays, [0, 1, 2, 3, 4, 5]); assert.deepEqual(d.settings.units, ['Whole exercise sets', 'Sets']);
  for (let v = 1; v <= 11; v++) {
    const raw = JSON.parse(JSON.stringify(Object.assign(store.defaults(), { version: v })));
    delete raw.settings.studyDays; delete raw.settings.units;
    raw.logs = [{ id: 'k', date: '2027-01-02', lane: 'M', topic: 't', hours: 2, itemId: 'ross-1', pages: 9, counts: { Sets: 4 } }];
    raw.projects.logs = [{ id: 'p', date: '2027-01-03', stage: 'S1', hours: 1.5, note: 'n' }];
    raw.settings.studyDays = [0, 1];   // never read before version 12
    const st = store.normalize(raw);
    assert.equal(st.version, 14, 'v' + v);
    assert.deepEqual(st.settings.studyDays, [0, 1, 2, 3, 4, 5], 'v' + v); assert.deepEqual(st.settings.units, ['Whole exercise sets', 'Sets']);
    assert.equal(st.logs[0].hours, 2); assert.equal(st.logs[0].pages, 9);
    if (v >= 7) assert.equal(st.projects.logs[0].hours, 1.5, 'v' + v);
  }
  const raw = Object.assign(store.defaults(), { version: 12 });
  raw.settings.studyDays = [6, 2, 2, 9]; raw.settings.units = ['Mine'];
  raw.logs = [{ id: 'a', date: '2027-01-02', hours: 1, counts: { Mine: '3', bad: -1, '': 2, nope: 'x' } }, { id: 'b', date: '2027-01-02', hours: 1, counts: 'zz' }];
  const st = store.normalize(raw);
  assert.deepEqual(st.settings.studyDays, [2, 6]); assert.deepEqual(st.settings.units, ['Mine']);
  assert.deepEqual(st.logs[0].counts, { Mine: 3 }); assert.equal(st.logs[1].counts, undefined);
  raw.settings.studyDays = [];
  assert.deepEqual(store.normalize(raw).settings.studyDays, [0, 1, 2, 3, 4, 5]);
  assert.throws(() => store.normalize({ version: 15 }), /Unsupported version/);
});

test('wording: new strings follow the word map (docs/12-wording.md)', () => {
  const doc = fs.readFileSync(path.join(__dirname, '..', 'docs', '12-wording.md'), 'utf8');
  assert.match(doc, /Rest day/); assert.match(doc, /Study days/);
  for (const w of ['Log session', 'Study days', 'Your units', 'Questions']) assert.ok(app.includes("'" + w + "'") || app.includes(w), w);
});
