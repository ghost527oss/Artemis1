/*
 * store.js - localStorage persistence for the Artemis1 planner.
 *
 * Classic script. Sets window.A1.store. Needs A1.data and A1.schedule.
 * State is one JSON object under KEY. load() never throws: missing or corrupt
 * data falls back to defaults (and reports it via lastError).
 *
 * State shape (version 1)
 *   settings: {planStart, capacity: {college, holiday, exam},
 *              busyPeriods: [{start, end, label, estimate}],   defaults: A1.data estimates
 *              examsAsked: iso | ''}   date the user said no exams are due before X1
 *   blocksDone: {blockId: iso}            actual end dates (schedule actualEnds)
 *   syllabus: {itemId: {status: 'todo'|'doing'|'done', doneDate, mastery}}
 *   planner: {tasks: {iso: [{id, text, done}]}, checks: {'iso|key': true}}
 *   logs: [{id, date, lane, topic, hours, hHours, attempted, solved, fatigue, sleep, notes}]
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
  var KEY = 'artemis1.v1';
  var VERSION = 1;
  var ARRAYS = ['logs', 'problems', 'customDeadlines', 'metrics', 'reviews'];
  var OBJECTS = ['blocksDone', 'syllabus', 'deadlines', 'milestones'];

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
        examsAsked: ''
      },
      blocksDone: {},
      syllabus: {},
      planner: { tasks: {}, checks: {} },
      logs: [],
      problems: [],
      deadlines: {},
      customDeadlines: [],
      metrics: [],
      reviews: [],
      milestones: {}
    };
  }

  // Coerce any parsed object into a safe state. Throws on wrong top-level shape.
  function normalize(raw) {
    if (!isObj(raw)) throw new Error('File is not a JSON object.');
    if (raw.version !== VERSION) throw new Error('Unsupported version: ' + raw.version + ' (expected ' + VERSION + ').');
    var st = defaults();
    var rs = isObj(raw.settings) ? raw.settings : {};
    if (S.isISO(rs.planStart)) st.settings.planStart = rs.planStart;
    if (isObj(rs.capacity)) {
      ['college', 'holiday', 'exam'].forEach(function (k) {
        st.settings.capacity[k] = num(rs.capacity[k], st.settings.capacity[k]);
      });
    }
    if (S.isISO(rs.examsAsked)) st.settings.examsAsked = rs.examsAsked;
    if (Array.isArray(rs.busyPeriods)) {
      st.settings.busyPeriods = rs.busyPeriods.filter(function (p) {
        return isObj(p) && S.isISO(p.start) && S.isISO(p.end) && p.start <= p.end;
      }).map(copyPeriod);
    }
    ARRAYS.forEach(function (k) {
      if (Array.isArray(raw[k])) st[k] = raw[k].filter(isObj);
    });
    OBJECTS.forEach(function (k) {
      if (isObj(raw[k])) st[k] = raw[k];
    });
    filterValues(st.blocksDone, S.isISO);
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

  var store = {
    KEY: KEY,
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
      if (!text) return defaults();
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
      try { root.localStorage.removeItem(KEY); } catch (e) { /* storage unavailable */ }
      return defaults();
    }
  };

  A1.store = store;
})(window);
