/*
 * store.js - localStorage persistence for the Artemis1 planner.
 *
 * Classic script. Sets window.A1.store. Needs A1.data and A1.schedule.
 * State is one JSON object under KEY. load() never throws: missing or corrupt
 * data falls back to defaults (and reports it via lastError).
 *
 * State shape (version 3; version 1 and 2 files and the artemis1.v1 key migrate on load, keeping blocksDone, ticks and progress)
 *   settings: {planStart: iso | '' (auto), capacity: {college: hours per week | '' (not set), holiday, exam},
 *              busyPeriods: [{start, end, label, estimate}],   defaults: empty
 *              examsAsked: iso | '',   date the user said no exams are due before X1
 *              examWeeks: [{start: Monday iso, buffer: bool, label}],  exam weeks (pace.examBusy)
 *              rosenEdition: '7'|'8'|'unknown', scope: 'essential'|'core'|'all',
 *              startHours: number | '', sem5EndSems: iso | ''}
 *   progress: {itemId: {pagesRead, exercisesDone, unitsDone, mastery 0-12 | '', notes, startDate,
 *              doneDate, total, pageStart, pageEnd}}   baseline progress and edited totals (books.js ids)
 *   ticks: {key: true}                    manual ticks (exit tests, monthly milestones)
 *   blocksDone: {blockId: iso}            actual end dates (schedule actualEnds)
 *   blocksAuto: {blockId: iso}            subset of blocksDone set automatically (all essential items done); manual ticks are not listed
 *   blocksOpen: {blockId: true}           blocks unticked by hand; automatic done never re-marks them
 *   syllabus: {itemId: {status: 'todo'|'doing'|'done', doneDate, mastery}}
 *   planner: {tasks: {iso: [{id, text, done}]}, checks: {'iso|key': true}}
 *   logs: [{id, date, lane, topic, hours, hHours, attempted, solved, fatigue, sleep, notes,
 *          itemId, pages, exercises, problems, lectures, chapters}   unit fields are optional]
 *   problems: [{id, date, source, technique, result, tags: [tag], note, resolveDone: [bool, bool]}]
 *   deadlines: {deadlineId: {status, date, notes}}   overrides for seeded deadlines
 *   customDeadlines: [{id, title, date, url, status, notes}]
 *   metrics: [{id, kind: 'cf'|'zetamac'|'mock', date, value, note}]
 *   reviews: [{id, quarter, date, fields: {fieldName: text}}]
 *   milestones: {'period|metric': status}
 */
(function (root) {
  'use strict';

  var A1 = root.A1 = root.A1 || {};
  var S = A1.schedule;
  var KEY = 'artemis1.v2';
  var LEGACY_KEY = 'artemis1.v1';
  var VERSION = 3;
  var OLD_DEFAULT_START = '2026-12-21';
  var UNIT_FIELDS = ['pages', 'exercises', 'problems', 'lectures', 'chapters'];
  var ARRAYS = ['logs', 'problems', 'customDeadlines', 'metrics', 'reviews'];
  var OBJECTS = ['blocksDone', 'blocksAuto', 'blocksOpen', 'syllabus', 'deadlines', 'milestones', 'progress', 'ticks'];

  function isObj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
  function num(v, d) { var n = Number(v); return isFinite(n) ? n : d; }
  function copyPeriod(p) { return { start: p.start, end: p.end, label: String(p.label || ''), estimate: !!p.estimate }; }
  // Keep only keys whose value passes ok().
  function filterValues(obj, ok) {
    Object.keys(obj).forEach(function (k) { if (!ok(obj[k])) delete obj[k]; });
  }

  function defaults() {
    var s = A1.data.settings;
    return {
      version: VERSION,
      settings: {
        planStart: s.planStart,
        capacity: { college: s.capacity.college, holiday: s.capacity.holiday, exam: s.capacity.exam },
        busyPeriods: s.busyPeriods.map(copyPeriod),
        examsAsked: '',
        examWeeks: [],
        rosenEdition: 'unknown',
        scope: 'core',
        startHours: '',
        sem5EndSems: ''
      },
      blocksDone: {},
      blocksAuto: {},
      blocksOpen: {},
      syllabus: {},
      planner: { tasks: {}, checks: {} },
      logs: [],
      problems: [],
      deadlines: {},
      customDeadlines: [],
      metrics: [],
      reviews: [],
      milestones: {},
      progress: {},
      ticks: {}
    };
  }

  // Coerce any parsed object into a safe state. Throws on wrong top-level shape.
  function normalize(raw) {
    if (!isObj(raw)) throw new Error('File is not a JSON object.');
    if (raw.version !== VERSION && raw.version !== 2 && raw.version !== 1) throw new Error('Unsupported version: ' + raw.version + ' (expected ' + VERSION + ').');
    var st = defaults();
    var rs = isObj(raw.settings) ? raw.settings : {};
    // '' = automatic. Earlier versions stored the hard-coded default 2026-12-21; it was never a user choice, so it becomes automatic.
    if (S.isISO(rs.planStart) && rs.planStart !== OLD_DEFAULT_START) st.settings.planStart = rs.planStart;
    if (isObj(rs.capacity)) {
      if (rs.capacity.college !== '' && rs.capacity.college !== null && isFinite(Number(rs.capacity.college)) && Number(rs.capacity.college) > 0) st.settings.capacity.college = Number(rs.capacity.college);
      ['holiday', 'exam'].forEach(function (k) {
        st.settings.capacity[k] = num(rs.capacity[k], st.settings.capacity[k]);
      });
    }
    if (S.isISO(rs.examsAsked)) st.settings.examsAsked = rs.examsAsked;
    if (Array.isArray(rs.busyPeriods)) {
      st.settings.busyPeriods = rs.busyPeriods.filter(function (p) {
        return isObj(p) && S.isISO(p.start) && S.isISO(p.end) && p.start <= p.end;
      }).map(copyPeriod);
      // Version 1 shipped estimated exam windows; they were guesses, so they are dropped on migration.
      if (raw.version === 1) st.settings.busyPeriods = st.settings.busyPeriods.filter(function (p) { return !p.estimate; });
    }
    if (Array.isArray(rs.examWeeks)) {
      var seen = {};
      st.settings.examWeeks = rs.examWeeks.filter(function (w) {
        return isObj(w) && S.isISO(w.start) && S.weekStart(w.start) === w.start && !seen[w.start] && (seen[w.start] = true);
      }).map(function (w) { return { start: w.start, buffer: !!w.buffer, label: String(w.label || '').slice(0, 100) }; })
        .sort(function (a, b) { return a.start < b.start ? -1 : 1; });
    }
    if (['7', '8', 'unknown'].indexOf(String(rs.rosenEdition)) >= 0) st.settings.rosenEdition = String(rs.rosenEdition);
    if (['essential', 'core', 'all'].indexOf(rs.scope) >= 0) st.settings.scope = rs.scope;
    if (rs.startHours !== '' && rs.startHours !== null && isFinite(Number(rs.startHours)) && Number(rs.startHours) > 0) st.settings.startHours = Number(rs.startHours);
    if (S.isISO(rs.sem5EndSems)) st.settings.sem5EndSems = rs.sem5EndSems;
    ARRAYS.forEach(function (k) {
      if (Array.isArray(raw[k])) st[k] = raw[k].filter(isObj);
    });
    OBJECTS.forEach(function (k) {
      if (isObj(raw[k])) st[k] = raw[k];
    });
    filterValues(st.blocksDone, S.isISO);
    filterValues(st.blocksAuto, S.isISO);
    Object.keys(st.blocksAuto).forEach(function (k) { if (!st.blocksDone[k]) delete st.blocksAuto[k]; }); // auto marks only describe entries still in blocksDone
    filterValues(st.blocksOpen, function (v) { return v === true; });
    filterValues(st.ticks, function (v) { return v === true; });
    st.logs.forEach(function (l) {
      if (typeof l.itemId !== 'string') delete l.itemId;
      UNIT_FIELDS.forEach(function (f) {
        if (l[f] === undefined) return;
        var n = Number(l[f]);
        if (l[f] === '' || l[f] === null || !isFinite(n) || n < 0) delete l[f]; else l[f] = n;
      });
    });
    filterValues(st.progress, isObj);
    Object.keys(st.progress).forEach(function (k) {
      var p = st.progress[k], o = {}, m = Number(p.mastery);
      ['pagesRead', 'exercisesDone', 'unitsDone'].forEach(function (f) { var n = Number(p[f]); o[f] = p[f] !== '' && p[f] !== null && isFinite(n) && n >= 0 ? n : 0; });
      ['total', 'pageStart', 'pageEnd'].forEach(function (f) { var n = Number(p[f]); if (p[f] !== '' && p[f] !== null && p[f] !== undefined && isFinite(n) && n >= 0) o[f] = n; });
      o.mastery = p.mastery !== '' && p.mastery !== null && isFinite(m) && m >= 0 && m <= 12 ? m : '';
      o.notes = typeof p.notes === 'string' ? p.notes.slice(0, 1000) : '';
      o.startDate = S.isISO(p.startDate) ? p.startDate : '';
      o.doneDate = S.isISO(p.doneDate) ? p.doneDate : '';
      st.progress[k] = o;
    });
    filterValues(st.syllabus, isObj);
    Object.keys(st.syllabus).forEach(function (k) {
      var s = st.syllabus[k], m = Number(s.mastery);
      st.syllabus[k] = {
        status: ['todo', 'doing', 'done'].indexOf(s.status) >= 0 ? s.status : 'todo',
        doneDate: S.isISO(s.doneDate) ? s.doneDate : '',
        mastery: s.mastery !== '' && s.mastery !== null && isFinite(m) && m >= 0 && m <= 12 ? m : ''
      };
    });
    filterValues(st.deadlines, isObj);
    filterValues(st.milestones, function (v) { return typeof v === 'string'; });
    st.problems = st.problems.filter(function (p) { return S.isISO(p.date); }).map(function (p) {
      p.tags = Array.isArray(p.tags) ? p.tags.map(String) : [];
      p.resolveDone = Array.isArray(p.resolveDone) ? [!!p.resolveDone[0], !!p.resolveDone[1]] : [false, false];
      return p;
    });
    st.customDeadlines.forEach(function (d) {
      if (d.url && !/^https?:\/\//i.test(String(d.url))) d.url = '';
    });
    if (isObj(raw.planner)) {
      if (isObj(raw.planner.tasks)) st.planner.tasks = raw.planner.tasks;
      if (isObj(raw.planner.checks)) st.planner.checks = raw.planner.checks;
      Object.keys(st.planner.tasks).forEach(function (k) {
        st.planner.tasks[k] = Array.isArray(st.planner.tasks[k]) ? st.planner.tasks[k].filter(isObj) : [];
      });
    }
    return st;
  }

  // No v2 data: read the old v1 key (kept until reset), migrate it and save under the v2 key.
  function migrateLegacy() {
    var text = null;
    try { text = root.localStorage.getItem(LEGACY_KEY); } catch (e) { return defaults(); }
    if (!text) return defaults();
    try {
      var st = normalize(JSON.parse(text));
      store.save(st);
      return st;
    } catch (e) {
      store.lastError = 'Old saved data was unreadable and was not migrated (' + e.message + ').';
      return defaults();
    }
  }

  var store = {
    KEY: KEY,
    LEGACY_KEY: LEGACY_KEY,
    VERSION: VERSION,
    lastError: '',
    defaults: defaults,
    normalize: normalize,

    load: function () {
      store.lastError = '';
      var text = null;
      try { text = root.localStorage.getItem(KEY); } catch (e) {
        store.lastError = 'Browser storage is not available; changes will not be kept.';
        return defaults();
      }
      if (!text) return migrateLegacy();
      try {
        return normalize(JSON.parse(text));
      } catch (e) {
        store.lastError = 'Saved data was unreadable and has been replaced with defaults (' + e.message + ').';
        return defaults();
      }
    },

    save: function (state) {
      try {
        root.localStorage.setItem(KEY, JSON.stringify(state));
        return true;
      } catch (e) {
        store.lastError = 'Could not save: ' + e.message;
        return false;
      }
    },

    exportFile: function (state, today) {
      var blob = new Blob([JSON.stringify(state, null, 1)], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'artemis1-backup-' + today + '.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    },

    // Returns {ok: true, state} or {ok: false, error}.
    importText: function (text) {
      try {
        return { ok: true, state: normalize(JSON.parse(text)) };
      } catch (e) {
        return { ok: false, error: 'Import rejected: ' + e.message };
      }
    },

    reset: function () {
      try { root.localStorage.removeItem(KEY); root.localStorage.removeItem(LEGACY_KEY); } catch (e) { /* storage unavailable */ }
      return defaults();
    }
  };

  A1.store = store;
})(window);
