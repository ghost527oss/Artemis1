/*
 * logic.js - pure helpers behind the Home, Targets, Risks, Settings and Check-in pages (no DOM, no storage unless one is passed in).
 *
 * Classic script. In the browser it sets window.A1.logic; in Node, require('./app/js/logic.js') returns the same object.
 * Needs schedule.js, data.js and pace.js. Every function takes `state` (and `today`, an ISO date) and returns new values: state
 * changing functions return {ok, state, ...} and never write to storage; the app saves the result with store.save().
 *
 *   Pages and look:   resolveRoute, THEMES, MODES, prefsFromText, resolveMode
 *   Status chips:     parseHours, marginWords, gateChips (the what-if field re-computes these without saving)
 *   Sessions:         weekBars, weekSessions, setSessionHours, deleteSession, addSession  (the week hours popup)
 *   Planner days:     HABITS, visibleKeys, removeTask, moveTask, setRest, addOwnTask, moveOwnTask, removeOwnTask
 *   Tick to log:      unitField, tickLog, undoTick, autoLogs
 *   Scores:           scoreSeries, trend, notImproving
 *   Check-in:         checkinNumbers, quarterOf, addCheckin, deleteCheckin
 *   Home extras:      achievements, reminders, setupSteps
 */
(function (root) {
  'use strict';

  var A1 = root.A1 = root.A1 || {};
  var S, D, PC;
  if (typeof require === 'function' && typeof module !== 'undefined') { S = require('./schedule.js'); D = require('./data.js'); PC = require('./pace.js'); }
  else { S = A1.schedule; D = A1.data; PC = A1.pace; }

  function num(v, d) { var n = Number(v); return v !== '' && v !== null && v !== undefined && isFinite(n) ? n : d; }
  function round1(n) { return Math.round(n * 10) / 10; }
  function isObj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
  function copyPlanner(state) { return Object.assign({}, state.planner || {}, { over: Object.assign({}, (state.planner && state.planner.over) || {}) }); }
  function withPlanner(state, planner) { return Object.assign({}, state, { planner: planner }); }

  /* ---------- pages and look ---------- */

  // Which page opens: an address with a hash always wins (a shortcut or a link), else the page you had open last, else Home.
  function resolveRoute(hash, stored, valid) {
    var h = String(hash || '').replace(/^#/, '');
    if (h) return h;
    return stored && (valid || []).indexOf(stored) >= 0 ? stored : 'dashboard';
  }
  var THEMES = [
    { id: 'violet', name: 'Violet' }, { id: 'ocean', name: 'Ocean' }, { id: 'forest', name: 'Forest' }, { id: 'rose', name: 'Rose' },
    { id: 'amber', name: 'Amber' }, { id: 'mono', name: 'Mono' }, { id: 'paper', name: 'Paper' }
  ];
  var MODES = ['system', 'light', 'dark'];
  // Saved look (its own storage key, not the planner data): {theme, mode, density}. Anything unreadable falls back to Violet, System, comfortable.
  function prefsFromText(text) {
    var o = {};
    try { o = JSON.parse(text || 'null') || {}; } catch (e) { o = {}; }
    var ok = THEMES.some(function (t) { return t.id === o.theme; });
    return { theme: ok ? o.theme : 'violet', mode: MODES.indexOf(o.mode) >= 0 ? o.mode : 'system', density: o.density === 'compact' ? 'compact' : 'comfortable' };
  }
  function resolveMode(mode, prefersDark) { return mode === 'dark' || (mode !== 'light' && !!prefersDark) ? 'dark' : 'light'; }

  /* ---------- status chips and what-if ---------- */

  // A typed weekly hours figure, or null when it is not a number from 1 to 80.
  function parseHours(text) {
    var n = num(String(text === undefined || text === null ? '' : text).trim().replace(',', '.'), null);
    return n !== null && n >= 1 && n <= 80 ? n : null;
  }
  // 16 -> '16 days to spare', -37 -> '37 days late'; long spans in months or years.
  function marginWords(d) {
    if (d === null || d === undefined || !isFinite(d)) return '';
    var a = Math.abs(Math.round(d));
    if (a < 120) return PC.marginText(d);
    return (a < 730 ? 'about ' + Math.round(a / 30.4) + ' months' : 'about ' + (Math.round(a / 36.5) / 10) + ' years') + (d > 0 ? ' to spare' : ' late');
  }
  // One chip per GATE attempt: {year, role, margin, best, worst, date, hoursUsed, workLeft, tone: 'ok'|'tight'|'late', text}.
  // hours (optional, from parseHours) re-runs the plan at that weekly figure; nothing is saved. opts.projection reuses the main year's projection.
  function gateChips(state, today, hours, opts) {
    var st = state.settings || {}, o = opts || {};
    if (!PC.gateOn(st)) return [];
    var ids = PC.gateIds(st), out = [];
    [ids.mainYear, ids.practiceYear].forEach(function (year) {
      var p = !hours && o.projection && o.projection.gateTarget === year ? o.projection : PC.project(state, today, { gateTarget: year, hours: hours || undefined });
      var id = D.mainGate(year), rows = p.deadlines.filter(function (d) { return d.deadlineId === id; });
      if (!rows.length) return;
      var worst = rows.reduce(function (a, b) { return b.margin.likely < a.margin.likely ? b : a; });
      var best = Math.min.apply(null, rows.map(function (d) { return d.margin.optimistic; })), bad = Math.min.apply(null, rows.map(function (d) { return d.margin.pessimistic; }));
      var post = {};
      D.blocksFor(year).forEach(function (b) { if (b.post) post[b.id] = true; });
      var left = 0;
      p.blocks.forEach(function (b) { if (!b.done && !b.skipped && !post[b.id]) left += b.hours; });
      var m = worst.margin.likely, role = year === ids.mainYear ? 'main' : 'practice';
      out.push({ year: year, role: role, margin: m, best: best, worst: bad, date: worst.date, hoursUsed: round1(hours || p.hours.likely), workLeft: round1(left), tone: m >= 0 ? (bad >= 0 ? 'ok' : 'tight') : 'late',
        text: 'GATE ' + year + (role === 'practice' ? ' (practice)' : '') + ' \u00b7 ' + marginWords(m) });
    });
    return out;
  }

  /* ---------- sessions (the week hours popup) ---------- */

  // Last n weeks of logged hours against the target, oldest first: [{mon, label, value, target}].
  function weekBars(state, today, n) {
    var cur = S.weekStart(today), first = S.weekStart(PC.planStartOf(state, today)), list = [];
    for (var i = n - 1; i >= 0; i--) {
      var mon = S.addDays(cur, -7 * i);
      if (mon < first) continue;
      var rep = PC.weeklyReport(state, mon, today);
      list.push({ mon: mon, label: mon.slice(5), value: rep.hours, target: rep.targetHours });
    }
    return list;
  }
  function subjectOf(l) {
    if (l.itemId) { try { return PC.itemLabel(l.itemId); } catch (e) { /* fall through */ } }
    var lane = l.lane === 'other' ? 'Other' : l.lane ? PC.laneName(l.lane) : 'Other';
    return l.topic ? lane + ': ' + l.topic : lane;
  }
  // The sessions of one Monday-to-Sunday week, oldest first: [{id, date, subject, hours}].
  function weekSessions(state, mon) {
    var end = S.addDays(mon, 6);
    return (state.logs || []).filter(function (l) { return l && S.isISO(l.date) && l.date >= mon && l.date <= end; })
      .sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; })
      .map(function (l) { return { id: l.id, date: l.date, subject: subjectOf(l), hours: num(l.hours, 0), auto: l.auto || '' }; });
  }
  function setSessionHours(state, id, hours) {
    var h = num(hours, null);
    if (h === null || h <= 0 || h > 24) return { ok: false, error: 'Hours must be more than 0 and at most 24.' };
    var found = false, logs = (state.logs || []).map(function (l) {
      if (l.id !== id) return l;
      found = true;
      var c = Object.assign({}, l, { hours: h });
      if (num(c.hHours, 0) > h) c.hHours = h;
      return c;
    });
    return found ? { ok: true, state: Object.assign({}, state, { logs: logs }) } : { ok: false, error: 'Session not found.' };
  }
  function deleteSession(state, id) {
    var logs = (state.logs || []).filter(function (l) { return l.id !== id; });
    return logs.length === (state.logs || []).length ? { ok: false, error: 'Session not found.' } : { ok: true, state: Object.assign({}, state, { logs: logs }) };
  }
  // Hours with no chapter (subject: 'M' Maths, 'P' Programming or 'other').
  function addSession(state, input) {
    var e = input || {}, h = num(e.hours, null);
    if (!S.isISO(e.date)) return { ok: false, error: 'Enter a valid date.' };
    if (h === null || h <= 0 || h > 24) return { ok: false, error: 'Hours must be more than 0 and at most 24.' };
    var lane = e.lane === 'P' ? 'P' : e.lane === 'other' ? 'other' : 'M', ids = {}, n = (state.logs || []).length + 1;
    (state.logs || []).forEach(function (l) { ids[l.id] = true; });
    var id = 'L' + e.date + '-' + n; while (ids[id]) id = 'L' + e.date + '-' + (++n);
    var entry = { id: id, date: e.date, lane: lane, topic: '', hours: h, hHours: 0, attempted: 0, solved: 0, fatigue: '', sleep: '', notes: '' };
    return { ok: true, state: Object.assign({}, state, { logs: (state.logs || []).concat([entry]) }), entry: entry };
  }

  /* ---------- planner days: habits, remove, move, rest ---------- */

  var HABITS = [
    { id: 'zetamac', name: 'Zetamac', task: 'Zetamac, 10 min' },
    { id: 'anki', name: 'Anki', task: 'Anki, 15 min' },
    { id: 'review', name: 'Sunday review', task: 'Weekly review, 1 h' },
    { id: 'ga', name: 'GATE aptitude set', task: 'GATE aptitude set, 45 min' }
  ];
  function habitKey(id) { return 'habit:' + id; }
  // Habit ids suggested on a weekday (0 = Monday).
  function habitsOn(settings, weekday) {
    var h = (settings && settings.habits) || {};
    return HABITS.filter(function (x) { return Array.isArray(h[x.id]) && h[x.id].indexOf(weekday) >= 0; }).map(function (x) { return x.id; });
  }
  // The task keys shown on a day: the natural ones minus the removed, plus the ones moved in. A rest day shows none.
  function visibleKeys(state, day, natural) {
    var o = ((state.planner || {}).over || {})[day] || {};
    if (o.rest) return [];
    var hide = o.hide || [];
    return natural.filter(function (k) { return hide.indexOf(k) < 0; }).concat((o.add || []).filter(function (k) { return natural.indexOf(k) < 0; }));
  }
  function setOver(state, day, fn) {
    var pl = copyPlanner(state), cur = pl.over[day] || {}, o = { rest: !!cur.rest, hide: (cur.hide || []).slice(), add: (cur.add || []).slice() };
    fn(o);
    if (o.rest || o.hide.length || o.add.length) pl.over[day] = o; else delete pl.over[day];
    return withPlanner(state, pl);
  }
  function drop(list, k) { var i = list.indexOf(k); if (i >= 0) list.splice(i, 1); }
  // Remove a suggested task for that day only. A task that was moved in just goes back out.
  function removeTask(state, day, key, natural) {
    return setOver(state, day, function (o) {
      if (o.add.indexOf(key) >= 0) drop(o.add, key);
      else if (natural.indexOf(key) >= 0 && o.hide.indexOf(key) < 0) o.hide.push(key);
    });
  }
  // Move a suggested task to another day of the same week. naturalOf(day) gives that day's own suggested keys.
  function moveTask(state, key, from, to, naturalOf) {
    if (from === to) return state;
    var st = removeTask(state, from, key, naturalOf(from));
    return setOver(st, to, function (o) {
      if (o.hide.indexOf(key) >= 0) drop(o.hide, key);
      else if (naturalOf(to).indexOf(key) < 0 && o.add.indexOf(key) < 0) o.add.push(key);
    });
  }
  function setRest(state, day, on) { return setOver(state, day, function (o) { o.rest = !!on; }); }
  function addOwnTask(state, day, text, id) {
    var t = String(text || '').trim().slice(0, 200);
    if (!S.isISO(day) || !t) return { ok: false, error: 'Enter a task.' };
    var pl = copyPlanner(state);
    pl.tasks = Object.assign({}, pl.tasks); pl.tasks[day] = (pl.tasks[day] || []).concat([{ id: id, text: t, done: false }]);
    return { ok: true, state: withPlanner(state, pl) };
  }
  function removeOwnTask(state, day, id) {
    var pl = copyPlanner(state); pl.tasks = Object.assign({}, pl.tasks);
    pl.tasks[day] = (pl.tasks[day] || []).filter(function (t) { return t.id !== id; });
    if (!pl.tasks[day].length) delete pl.tasks[day];
    return withPlanner(state, pl);
  }
  function moveOwnTask(state, id, from, to) {
    var t = ((state.planner || {}).tasks || {})[from] || [];
    var task = t.filter(function (x) { return x.id === id; })[0];
    if (!task || from === to) return state;
    var st = removeOwnTask(state, from, id), pl = copyPlanner(st);
    pl.tasks = Object.assign({}, pl.tasks); pl.tasks[to] = (pl.tasks[to] || []).concat([task]);
    return withPlanner(st, pl);
  }

  /* ---------- tick to log ---------- */

  var UNIT_FIELD = { pages: 'pages', chapters: 'pages', problems: 'problems', lectures: 'lectures', exercises: 'exercises' };
  function unitField(unit) { return UNIT_FIELD[unit] || 'pages'; }
  // Log a study task in one step. task: {key, itemId, unit, count, hours, exercises}. The entry remembers day|key so Undo or un-ticking can remove it.
  function tickLog(state, task, day, today) {
    var it = PC.allItems(state).filter(function (i) { return i.id === task.itemId; })[0];
    var field = unitField(it ? it.unit : task.unit), date = day <= today ? day : today;
    var input = { date: date, itemId: task.itemId, hours: task.hours };
    input[field] = task.count;
    var exField = it && it.unit === 'exercises' ? null : 'exercises';
    if (exField && task.exercises !== '' && task.exercises !== undefined && num(task.exercises, 0) > 0) input.exercises = task.exercises;
    var r = PC.logSession(state, input, today);
    if (!r.ok) return r;
    r.entry.auto = day + '|' + task.key;
    var word = field === 'pages' ? 'pages' : field;
    var parts = [num(task.count, 0) + ' ' + (num(task.count, 0) === 1 ? word.replace(/s$/, '') : word)];
    if (input.exercises) parts.push(input.exercises + ' exercises');
    parts.push(round1(num(task.hours, 0)) + ' h');
    return { ok: true, state: r.state, entry: r.entry, summary: 'Logged ' + parts.join(', ') };
  }
  function autoLogs(state, auto) { return (state.logs || []).filter(function (l) { return l && l.auto === auto; }); }
  // Remove what a tick logged (un-tick or Undo). Blocks marked done by that log follow the log again.
  function undoTick(state, auto, today) {
    var logs = (state.logs || []).filter(function (l) { return !(l && l.auto === auto); });
    if (logs.length === (state.logs || []).length) return { ok: false, error: 'Nothing to undo.', state: state };
    var next = Object.assign({}, state, { logs: logs });
    try { var sy = PC.syncBlocks(next, today); next.blocksDone = sy.blocksDone; next.blocksAuto = sy.blocksAuto; } catch (e) { /* keep as is */ }
    return { ok: true, state: next, removed: (state.logs || []).length - logs.length };
  }


  /* ---------- pages and navigation ---------- */

  // Every page, in menu order: [id, label, icon]. Home and Settings can never be hidden.
  var PAGES = [
    ['dashboard', 'Home', 'home'], ['targets', 'Targets', 'targets'], ['planner', 'Planner', 'planner'], ['timeline', 'Timeline', 'timeline'],
    ['syllabus', 'Syllabus', 'syllabus'], ['projects', 'Projects', 'projects'], ['milestones', 'Milestones', 'milestones'], ['metrics', 'Metrics', 'metrics'],
    ['risks', 'Risks', 'risks'], ['deadlines', 'Deadlines', 'deadlines'], ['log', 'Study log', 'log'], ['reports', 'Reports', 'reports'],
    ['checkin', 'Check-in', 'checkin'], ['exam', 'Exam', 'exam'], ['notes', 'Notes', 'notes'], ['settings', 'Settings', 'settings']
  ];
  var WIDE_NAV = 900, NARROW_MAIN = 5;
  function pageHidden(settings, id) {
    var list = (settings && settings.hiddenViews) || [];
    return id !== 'dashboard' && id !== 'settings' && (list.indexOf(id) >= 0 || (id === 'checkin' && list.indexOf('review') >= 0));
  }
  // The bar at a screen width: from 900 px up every shown page; below, the first 5 shown pages and the rest under More.
  // The page you are on is always listed, even when switched off in Settings.
  function navSplit(width, settings, route) {
    var shown = PAGES.filter(function (p) { return !pageHidden(settings, p[0]) || p[0] === route; });
    if (width >= WIDE_NAV) return { main: shown, more: [], wide: true };
    return { main: shown.slice(0, NARROW_MAIN), more: shown.slice(NARROW_MAIN), wide: false };
  }

  /* ---------- study days and spreading a week's targets ---------- */

  function studyDaysOf(settings) {
    var d = settings && settings.studyDays;
    if (!Array.isArray(d)) return [0, 1, 2, 3, 4, 5];
    var out = d.filter(function (x) { return typeof x === 'number' && x >= 0 && x <= 6 && x === Math.floor(x); });
    return out.length ? out : [0, 1, 2, 3, 4, 5];
  }
  var TASK_CAP = 4, MIN_SLICE = 0.25;
  function round025(x) { return Math.max(MIN_SLICE, Math.round(x * 4) / 4); }
  // Lay a week's study targets over the days you study, so every study day has a task. targets: [{key, hours, amount, units, exercises, done, status, ...}].
  // blocked[i] true = no study that day (busy). Each target is cut into pieces of at most 4 hours (and about 45 minutes when the
  // target is large enough), one piece per day on different days, and any study day left empty takes a further piece of the biggest target.
  // Returns 7 arrays of pieces {key: target.key + '#' + k, target, k, p, hours, amount, units, exercises, done, status}.
  function spreadWeek(targets, studyDays, blocked, opts) {
    var cap = (opts && opts.cap) || TASK_CAP, out = [[], [], [], [], [], [], []];
    var days = [];
    for (var i = 0; i < 7; i++) if (studyDays.indexOf(i) >= 0 && !(blocked && blocked[i])) days.push(i);
    var n = days.length;
    if (!n || !targets.length) return out;
    var pieces = targets.map(function (t) {
      var h = Math.max(0, num(t.hours, 0));
      return Math.min(n, Math.max(1, Math.ceil(h / cap - 1e-9), Math.round(h / 0.75)));
    });
    function placed(ti) {
      var p = pieces[ti], pos = [], k;
      for (k = 0; k < p; k++) pos.push((Math.floor(k * n / p) + ti) % n);
      return pos.sort(function (a, b) { return a - b; });
    }
    function covered() {
      var seen = {};
      targets.forEach(function (t, ti) { placed(ti).forEach(function (q) { seen[q] = true; }); });
      return seen;
    }
    var guard = 0;
    for (;;) {
      var seen = covered(), empty = days.some(function (d, q) { return !seen[q]; });
      if (!empty || guard++ > 60) break;
      var best = -1, bh = 0;
      targets.forEach(function (t, ti) {
        var per = num(t.hours, 0) / pieces[ti];
        if (pieces[ti] < n && num(t.hours, 0) / (pieces[ti] + 1) >= MIN_SLICE && per > bh) { bh = per; best = ti; }
      });
      if (best < 0) break;
      pieces[best]++;
    }
    targets.forEach(function (t, ti) {
      var p = pieces[ti], pos = placed(ti), uPer = num(t.units, 0) / p, aPer = num(t.amount, 0) / p;
      var amount = aPer >= 10 ? Math.round(aPer) : Math.max(0.1, Math.round(aPer * 10) / 10);
      pos.forEach(function (q, k) {
        var done = Math.max(0, Math.min(uPer, num(t.done, 0) - k * uPer)), full = uPer > 0 && done >= uPer - 1e-6;
        out[days[q]].push({ key: t.key + '#' + k, target: t, k: k, p: p, hours: round025(num(t.hours, 0) / p), amount: amount, units: uPer,
          exercises: t.exercises ? Math.round(t.exercises / p) : 0, done: done, status: full ? 'done' : t.status });
      });
    });
    return out;
  }

  /* ---------- project hours calendar ---------- */

  // Project hour entries by day for the last `weeks` weeks ending with the week of `today` (Monday first), for a GitHub-style grid.
  // Returns {weeks: [[{date, hours, level 0-4, future}] x7], max, total}. Level: 0 none, then 1-4 by hours (up to 1, 2, 4, more).
  function projectCalendar(state, today, weeks) {
    var logs = ((state.projects || {}).logs || []).filter(function (l) { return l && S.isISO(l.date); }), by = {}, total = 0;
    logs.forEach(function (l) { by[l.date] = (by[l.date] || 0) + num(l.hours, 0); });
    var start = S.addDays(S.weekStart(today), -7 * (weeks - 1)), out = [], max = 0;
    for (var w = 0; w < weeks; w++) {
      var col = [];
      for (var d = 0; d < 7; d++) {
        var date = S.addDays(start, 7 * w + d), h = round1(by[date] || 0);
        if (date <= today) total += h;
        if (h > max) max = h;
        col.push({ date: date, hours: h, level: h <= 0 ? 0 : h <= 1 ? 1 : h <= 2 ? 2 : h <= 4 ? 3 : 4, future: date > today });
      }
      out.push(col);
    }
    return { weeks: out, max: max, total: round1(total) };
  }

  /* ---------- Log session units ---------- */

  // Amounts typed in your own units, as {name: number}; blank fields are left out. Returns null when none were typed.
  function countsOf(values) {
    var o = {}, any = false;
    Object.keys(values || {}).forEach(function (k) {
      var v = values[k];
      if (v === '' || v === null || v === undefined) return;
      var n = Number(v);
      if (isFinite(n) && n >= 0) { o[k] = n; any = true; }
    });
    return any ? o : null;
  }
  // Items matching what you typed, for the chapter picker: every word must appear in the label (any order, ignoring case).
  function filterItems(items, query) {
    var words = String(query || '').toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return items.slice();
    return items.filter(function (it) { var t = String(it.label).toLowerCase(); return words.every(function (w) { return t.indexOf(w) >= 0; }); });
  }
  // Move to the next field on Enter, save on the last one. fields: array of enabled inputs in order. Returns 'next', 'save' or 'none'.
  function enterAction(fields, current) {
    var i = fields.indexOf(current);
    if (i < 0) return 'none';
    return i === fields.length - 1 ? 'save' : 'next';
  }

  /* ---------- score trends ---------- */

  // Every tracked score as a list of points, oldest first: Codeforces, Zetamac, mock tests, and each exit test.
  function scoreSeries(state) {
    var out = [];
    [['cf', 'Codeforces'], ['zetamac', 'Zetamac'], ['mock', 'Mock tests']].forEach(function (k) {
      out.push({ key: k[0], name: k[1], unit: k[0] === 'mock' ? '%' : '', points: PC.metricSeries(state, k[0]) });
    });
    var by = {};
    PC.testScoresOf(state).filter(function (t) { return t.kind === 'exit' && t.blockId; }).forEach(function (t) { (by[t.blockId] = by[t.blockId] || []).push(t); });
    Object.keys(by).sort().forEach(function (b) {
      var pts = by[b].sort(function (x, y) { return x.date < y.date ? -1 : x.date > y.date ? 1 : 0; }).map(function (t) { return { id: t.id, date: t.date, value: Number(t.score), note: t.note || '', source: 'test', ref: t }; });
      out.push({ key: 'exit:' + b, name: PC.blockName(b) + ' test', unit: '%', points: pts });
    });
    // Custom score tracks (v14).
    (state.scoreTracks || []).forEach(function (tr) {
      if (!tr.entries || !tr.entries.length) return;
      var pts = tr.entries.map(function (e) { return { id: e.id, date: e.date, value: Number(e.value), note: e.note || '', source: 'track', trackId: tr.id }; });
      out.push({ key: 'track:' + tr.id, name: tr.name, unit: tr.type === 'percentage' ? '%' : '', points: pts });
    });
    return out;
  }
  // Change from the first entry to the latest: percent (null when the first is 0), the plain difference, and a direction.
  function trend(points) {
    if (!points || points.length < 2) return null;
    var first = points[0].value, last = points[points.length - 1].value, diff = last - first;
    return { first: first, last: last, diff: round1(diff), pct: first !== 0 ? Math.round(100 * diff / Math.abs(first)) : null, dir: diff > 0 ? 'up' : diff < 0 ? 'down' : 'flat', notImproving: notImproving(points) };
  }
  // The last 4 entries show no gain: the newest is not above the first of those four.
  function notImproving(points) {
    if (!points || points.length < 4) return false;
    var l = points.slice(-4);
    return l[3].value <= l[0].value;
  }

  /* ---------- check-in ---------- */

  function quarterOf(iso) {
    if (!S.isISO(iso)) return '';
    return iso.slice(0, 4) + ' Q' + (Math.floor((Number(iso.slice(5, 7)) - 1) / 3) + 1);
  }
  function median(a) {
    if (!a.length) return null;
    var s = a.slice().sort(function (x, y) { return x - y; }), m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }
  var DL_STATUS = ['watching', 'applied', 'interview', 'result'];
  // The numbers filled in on the Check-in page: last 91 days of hours and hard hours, Codeforces average of the last 10, Zetamac median of the last 10, deadlines by status.
  function checkinNumbers(state, today) {
    var from = S.addDays(today, -90), logs = (state.logs || []).filter(function (l) { return l && S.isISO(l.date) && l.date >= from && l.date <= today; });
    function sum(k) { return round1(logs.reduce(function (s, l) { return s + num(l[k], 0); }, 0)); }
    function last10(kind) { return (state.metrics || []).filter(function (x) { return x && x.kind === kind && S.isISO(x.date) && x.date <= today && isFinite(Number(x.value)); }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; }).slice(-10).map(function (x) { return Number(x.value); }); }
    var cf = last10('cf'), z = last10('zetamac'), apps = {};
    DL_STATUS.forEach(function (s) { apps[s] = 0; });
    D.deadlines.filter(function (d) { return !PC.deadlineHidden(state.settings, d.id); }).forEach(function (d) {
      var s = (state.deadlines || {})[d.id] && (state.deadlines[d.id] || {}).status; apps[DL_STATUS.indexOf(s) >= 0 ? s : 'watching']++;
    });
    (state.customDeadlines || []).forEach(function (d) { apps[DL_STATUS.indexOf(d.status) >= 0 ? d.status : 'watching']++; });
    return { hours: sum('hours'), hardHours: sum('hHours'), cfAverage: cf.length ? Math.round(cf.reduce(function (a, b) { return a + b; }, 0) / cf.length) : null, zetamacMedian: median(z), applications: apps };
  }
  function addCheckin(state, input, id) {
    var e = input || {};
    if (!S.isISO(e.date)) return { ok: false, error: 'Enter a valid date.' };
    var entry = { id: id, date: e.date, quarter: String(e.quarter || '').trim().slice(0, 40) || quarterOf(e.date), went: String(e.went || '').trim().slice(0, 2000), focus: String(e.focus || '').trim().slice(0, 2000), drop: String(e.drop || '').trim().slice(0, 2000) };
    if (!entry.went && !entry.focus && !entry.drop) return { ok: false, error: 'Write at least one line.' };
    return { ok: true, state: Object.assign({}, state, { checkins: (state.checkins || []).concat([entry]) }), entry: entry };
  }
  function deleteCheckin(state, id) { return Object.assign({}, state, { checkins: (state.checkins || []).filter(function (c) { return c.id !== id; }) }); }

  /* ---------- Home extras ---------- */

  function achievements(state, today) {
    var month = today.slice(0, 7), hours = 0;
    (state.logs || []).forEach(function (l) { if (l && S.isISO(l.date) && l.date.slice(0, 7) === month && l.date <= today) hours += num(l.hours, 0); });
    var items = PC.itemList(state, today, { scope: 'all' }), chapters = items.filter(function (i) { return i.finished && !i.goalOff && !i.userSkip && !i.track && !i.project; }).length;
    var cses = PC.milestoneCurrent(state, today, 'CSES solved');
    var passed = {};
    D.blocks.forEach(function (b) { if (typeof b.exitMin === 'number' && (PC.scorePassed(state, b.id) || PC.exitTestPassed(state, b.id))) passed[b.id] = true; });
    return { hours: round1(hours), chapters: chapters, cses: cses || 0, tests: Object.keys(passed).length };
  }
  // Dated reminders from the plan (the old yellow "estimate" boxes): [{id, date, text, why, daysLeft}]. Only while GATE is on.
  function reminders(state, today, projection) {
    if (!PC.gateOn(state.settings)) return [];
    var out = [], ids = PC.gateIds(state.settings);
    if (ids.mainYear === 2029) {
      var c = PC.gate2030Checkpoint(state, today, { projection: projection });
      if (c && c.applies) out.push({ id: 'checkpoint', date: c.date, daysLeft: S.diffDays(c.date, today), text: 'GATE 2030 checkpoint', why: 'If the last maths and programming blocks would end after this date, the plan says to make GATE 2030 your main attempt. ' + (c.marginDays === null ? 'No data yet.' : PC.marginText(c.marginDays) + '.') });
    } else {
      PC.checkpoints(state, today, { projection: projection }).forEach(function (c) {
        out.push({ id: c.id, date: c.date, daysLeft: c.daysLeft, text: c.title, why: c.action + ' This date is an estimate, not an official one.' + (c.marginDays === null ? '' : ' GATE content ends ' + marginWords(c.marginDays) + ' this date.') });
      });
    }
    return out.sort(function (a, b) { return a.date < b.date ? -1 : 1; });
  }
  // The three Home set-up steps and whether the card still shows.
  function setupSteps(state, today, projection) {
    var st = state.settings || {}, p = projection || PC.project(state, today, {});
    var steps = [
      { id: 'hours', done: PC.hoursSetting(st) !== null, text: 'Set hours per week' },
      { id: 'exams', done: !!p.exam.entered, text: 'Add exam weeks' },
      { id: 'goals', done: !!(st.setup && st.setup.goals), text: 'Choose goals' }
    ];
    return { steps: steps, show: !(st.setup && st.setup.dismissed) && steps.some(function (s) { return !s.done; }) };
  }

  var logic = {
    resolveRoute: resolveRoute, THEMES: THEMES, MODES: MODES, prefsFromText: prefsFromText, resolveMode: resolveMode,
    parseHours: parseHours, marginWords: marginWords, gateChips: gateChips,
    weekBars: weekBars, weekSessions: weekSessions, setSessionHours: setSessionHours, deleteSession: deleteSession, addSession: addSession,
    HABITS: HABITS, habitKey: habitKey, habitsOn: habitsOn, visibleKeys: visibleKeys, removeTask: removeTask, moveTask: moveTask, setRest: setRest,
    addOwnTask: addOwnTask, removeOwnTask: removeOwnTask, moveOwnTask: moveOwnTask,
    unitField: unitField, tickLog: tickLog, undoTick: undoTick, autoLogs: autoLogs,
    scoreSeries: scoreSeries, trend: trend, notImproving: notImproving,
    checkinNumbers: checkinNumbers, quarterOf: quarterOf, addCheckin: addCheckin, deleteCheckin: deleteCheckin, DL_STATUS: DL_STATUS,
    PAGES: PAGES, WIDE_NAV: WIDE_NAV, NARROW_MAIN: NARROW_MAIN, pageHidden: pageHidden, navSplit: navSplit, studyDaysOf: studyDaysOf, TASK_CAP: TASK_CAP, spreadWeek: spreadWeek,
    projectCalendar: projectCalendar, countsOf: countsOf, filterItems: filterItems, enterAction: enterAction,
    achievements: achievements, reminders: reminders, setupSteps: setupSteps
  };
  A1.logic = logic;
  if (typeof module !== 'undefined' && module.exports) module.exports = logic;
})(typeof window !== 'undefined' ? window : globalThis);
