/*
 * store.js - localStorage persistence for the Artemis1 planner.
 *
 * Classic script. Sets window.A1.store. Needs A1.data and A1.schedule.
 * State is one JSON object under KEY. load() never throws: missing or corrupt
 * data falls back to defaults (and reports it via lastError).
 *
 * State shape (version 14; version 1 to 11 files and the artemis1.v1 key migrate on load, keeping blocksDone, ticks, progress and logs)
 *   Version 14 added: exams [{id, title, style, questions, answers, history}], scoreTracks [{id, name, type, note, entries}], ownProjects [{id, name, note, stages}],
 *   ownMilestones [{id, name, metric, goal, unit, date, hidden}], and noteMeta [{id, title, folder, createdAt, updatedAt, linkedTo?}].
 *   Note bodies move to IndexedDB (notes.js). Old state.notes (plain-text, if any) are migrated on first open.
 *   Saves before version 14 get empty arrays. The store version in those saves accepted by [1..13].
 *   Version 13 added: plan (the overlay of plan.js: your own books, chapters, parts, edits, soft deletes, order, shiftWeeks) and customDeadlines[].moves (the deadline moves
 *   with Shift plan). Saves from before version 13 get the empty overlay; every other field, including customItems and customTopics, is kept as it was.
 *   Version 12 added: settings.studyDays [weekday 0-6, Monday = 0] (the days weekly targets are spread over, default Mon to Sat), settings.units [name] (your own
 *   units for Log session, for example 'Whole exercise sets'; at most 8, default two) and logs[].counts {unit name: number} (the amounts logged in those units).
 *   Saves from before version 12 get the defaults; nothing else changes. Project hour entries (projects.logs) already carry date, stage, hours and note, so the project calendar needs no new field.
 *   Version 11 added: settings.density 'comfortable'|'compact', settings.habits {zetamac, anki, review, ga: [weekday 0-6, Monday = 0]} (the days each habit is
 *   suggested; the old fixed drills every day and the review and GATE aptitude set on Sunday are the defaults), settings.setup {goals, dismissed} (the Home
 *   "Set up" card), planner.over {iso: {rest: bool, hide: [taskKey], add: [taskKey]}} (per-day changes to the suggested tasks: removed, moved in, rest day),
 *   and checkins [{id, date, quarter, went, focus, drop, old?: {field: text}}] (the Check-in page). Old reviews are copied into checkins (their fields kept
 *   under old) and stay in reviews. The old planner tick 'iso|drills' becomes 'iso|zetamac' and 'iso|anki'. Logs made by ticking a task carry auto: 'iso|taskKey'.
 *   Saves from before version 11 load unchanged otherwise. The theme (own localStorage key 'artemis1.theme') and the last page ('artemis1.lastRoute') are not in this file.
 *   Version 10 added: settings.goals {gate, quant, aiml, swe} (false = switched off, all on by default), settings.holidayWeeks [{start: Monday iso, label}],
 *   settings.hiddenViews [view ids] (navigation only; data stays), priorities {itemId: {tag: 'essential'|'stretch'|'optional'|'skip', reason}} (your override of
 *   a chapter's priority; the original tag stays in books.js), customItems [{id: 'cu1', title, unit, lane, priority, goals, chapters: [{name, total}]}] (your own
 *   resources) and testScores [{id, date, kind: 'exit'|'mock', blockId?, label?, score 0-100, note}]. Older saves get empty values, so nothing changes for them.
 *   The optional alternative probability book (id prefix bh) left the app: its saved progress, topics and log links move to archived.entries (log hours stay). settings.capacity.holiday keeps your value,
 *   except the old unused default 38, which becomes the new default 35.
 *   Version 9 added the soft mastery gate: progress[itemId].weak ('concepts'|'mechanism'|'standard'|'unfamiliar'|'timed'|'retention', optional, the weakest
 *   of the six checks) and progress[itemId].carry (iso, optional, the day "Carry forward" was tapped; it ends with a change of score). Older saves load unchanged:
 *   both fields are absent, which means "not recorded" and "not carried". Nothing is rewritten or dropped.
 *   Version 8 added settings.gateTarget (2030 or 2029): the main GATE attempt. Older saves get 2030, the new default. Nothing else changes.
 *   Version 7 moved the order-book project out of the study lanes into the Projects view (blocks P7 and P14 are gone; P11 is GATE OS only).
 *   Nothing is deleted. P7's done mark (blocksDone or a done P7-a) becomes Stage 1 done; a done P11-b becomes extension X1 done; study logs on
 *   the project's learncpp chapters (data.projects.learnItems) become project logs of Stage 1 (their lessons are added to the chapter's progress);
 *   the 'Project 1' milestone status keeps its value under its new name. Everything else tied to P7, P11-b and P14 (exit-test ticks,
 *   syllabus statuses, P14 marks, the moved logs as they were) is kept in `archived`. See moveProjects.
 *   projects: {done: {stageId: iso}, ticks: {'S1:add': true}, ext: {X1: iso}, logs: [{id, date, stage, hours, note}]}   the Projects view
 *   settings.projectHours: hours per week for projects (default 5). Extra to the study hours, used only inside project stage windows.
 *   Version 6 removed GATE subject books (CLRS, Mano, COA, OSTEP, Korth, Kurose, Sipser, Aho), ISLP, d2l.ai and Harris, and blocks M18-M20.
 *   GATE subjects are studied from PW lectures (books.js 'pw'). Saved data of removed books is never deleted: ticks that map cleanly move onto the
 *   official GATE topic under PW lectures, logs keep their hours and move to the PW row (or lose only their item link), and everything else is
 *   kept in `archived` (included in the export). See archiveRemoved.
 *   archived: {entries: [{kind, id, ...}], moved: [{kind, from, to}]}   entries = kept as they were, moved = remapped to the PW rows
 *   Version 5 moved Rosen to the 8th edition: Rosen rows count printed pages (progress and logs in chapters become pages), the
 *   7th Global chapter 12 moves to Applied Discrete Structures, and settings.rosenEdition becomes '8'.
 *   Version 4 moved the Syllabus from grouped rows to one row per real chapter (books.js legacyIds) and added topics.
 *   settings: {planStart: iso | '' (auto), capacity: {college: hours per week | '' (not set), holiday, exam},
 *              busyPeriods: [{start, end, label, estimate}],   defaults: empty
 *              examsAsked: iso | '',   date the user said no exams are due before X1
 *              examWeeks: [{start: Monday iso, buffer: bool, label}],  exam weeks (pace.examBusy)
 *              rosenEdition: '8' by default | '7' | 'unknown' (the app's data is for the 8th edition), scope: 'essential'|'core'|'all',
 *              startHours: number | '', sem5EndSems: iso | '',
 *              gateTarget: 2030 (default) | 2029   the main GATE attempt; the other year is a practice attempt}
 *   progress: {itemId: {pagesRead, exercisesDone, unitsDone, mastery 0-12 | '', notes, startDate,
 *              doneDate, total, pageStart, pageEnd, weak?, carry?}}   what the user entered for a chapter (books.js ids); logged sessions add to it.
 *              Nothing is pre-filled: a fresh state has no progress entries and every chapter reads zero.
 *   topics: {topicId: {done: iso | '', skip: bool, reason}}   ticked topics and topics the user marked not needed (or needed again)
 *   customTopics: {itemId: [{id, title}]}                      topics the user added to a chapter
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
  var VERSION = 14;
  var RECOVERY_KEY = 'artemis1.v2.recovery';   // raw copies of saved data that could not be read (at most RECOVERY_MAX); save() never writes it
  var RECOVERY_MAX = 2;
  var OLD_DEFAULT_START = '2026-12-21';
  var WEAK_CHECKS = ['concepts', 'mechanism', 'standard', 'unfamiliar', 'timed', 'retention'];   // the six mastery checks (pace.CHECKS)
  var UNIT_FIELDS = ['pages', 'exercises', 'problems', 'lectures', 'chapters'];
  var ARRAYS = ['logs', 'problems', 'customDeadlines', 'metrics', 'reviews', 'exams', 'scoreTracks', 'ownProjects', 'ownMilestones', 'noteMeta'];
  var HIDEABLE = ['targets', 'planner', 'metrics', 'reports', 'milestones', 'risks', 'timeline', 'projects', 'syllabus', 'deadlines', 'log', 'problems', 'review', 'checkin', 'exam', 'notes'];   // problems and review stay accepted: old saves list them   // Dashboard and Settings cannot be hidden
  var HABIT_IDS = ['zetamac', 'anki', 'review', 'ga'];
  var OBJECTS = ['blocksDone', 'blocksAuto', 'blocksOpen', 'syllabus', 'deadlines', 'milestones', 'progress', 'ticks', 'topics', 'customTopics'];

  function isObj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
  function num(v, d) { var n = Number(v); return isFinite(n) ? n : d; }
  function copyPeriod(p) { return { start: p.start, end: p.end, label: String(p.label || ''), estimate: !!p.estimate }; }
  // Keep only keys whose value passes ok().
  function filterValues(obj, ok) {
    Object.keys(obj).forEach(function (k) { if (!ok(obj[k])) delete obj[k]; });
  }

  function defaultHabits() { return { zetamac: [0, 1, 2, 3, 4, 5, 6], anki: [0, 1, 2, 3, 4, 5, 6], review: [6], ga: [6] }; }
  function defaultUnits() { return ['Whole exercise sets', 'Sets']; }
  function cleanUnits(v, d) {
    if (!Array.isArray(v)) return d;
    var out = [];
    v.forEach(function (x) { var t = typeof x === 'string' ? x.trim().slice(0, 30) : ''; if (t && out.indexOf(t) < 0 && out.length < 8) out.push(t); });
    return out;
  }
  function cleanCounts(v) {
    if (!isObj(v)) return null;
    var o = {}, n = 0;
    Object.keys(v).forEach(function (k) { var x = Number(v[k]); if (k.trim() && k.length <= 30 && v[k] !== '' && v[k] !== null && isFinite(x) && x >= 0 && n < 8) { o[k] = x; n++; } });
    return n ? o : null;
  }
  function cleanDays(v, d) {
    if (!Array.isArray(v)) return d;
    var out = [];
    v.forEach(function (x) { var n = Number(x); if (isFinite(n) && n >= 0 && n <= 6 && n === Math.floor(n) && out.indexOf(n) < 0) out.push(n); });
    return out.sort(function (a, b) { return a - b; });
  }
  function str(v, n) { return typeof v === 'string' ? v.slice(0, n) : ''; }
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
        rosenEdition: '8',
        scope: 'core',
        startHours: '',
        sem5EndSems: '',
        gateTarget: 2030,
        projectHours: A1.data.projects.hoursPerWeek,
        goals: { gate: true, quant: true, aiml: true, swe: true },
        holidayWeeks: [],
        hiddenViews: [],
        density: 'comfortable',
        habits: defaultHabits(),
        studyDays: [0, 1, 2, 3, 4, 5],
        units: defaultUnits(),
        setup: { goals: false, dismissed: false }
      },
      blocksDone: {},
      blocksAuto: {},
      blocksOpen: {},
      syllabus: {},
      planner: { tasks: {}, checks: {}, over: {} },
      checkins: [],
      logs: [],
      problems: [],
      deadlines: {},
      customDeadlines: [],
      metrics: [],
      reviews: [],
      milestones: {},
      progress: {},
      ticks: {},
      topics: {},
      customTopics: {},
      priorities: {},
      customItems: [],
      plan: A1.plan.emptyOverlay(),
      testScores: [],
      projects: { done: {}, ticks: {}, ext: {}, logs: [] },
      archived: { entries: [], moved: [] },
      exams: [],
      scoreTracks: [],
      ownProjects: [],
      ownMilestones: [],
      noteMeta: []
    };
  }

  // Coerce any parsed object into a safe state. Throws on wrong top-level shape.
  function normalize(raw) {
    if (!isObj(raw)) throw new Error('File is not a JSON object.');
    if ([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14].indexOf(raw.version) < 0) throw new Error('Unsupported version: ' + raw.version + ' (expected ' + VERSION + ').');
    var st = defaults();
    var rs = isObj(raw.settings) ? raw.settings : {};
    // '' = automatic. Earlier versions stored the hard-coded default 2026-12-21; it was never a user choice, so it becomes automatic.
    if (S.isISO(rs.planStart) && rs.planStart !== OLD_DEFAULT_START) st.settings.planStart = rs.planStart;
    if (isObj(rs.capacity)) {
      if (rs.capacity.college !== '' && rs.capacity.college !== null && isFinite(Number(rs.capacity.college)) && Number(rs.capacity.college) > 0) st.settings.capacity.college = Number(rs.capacity.college);
      ['holiday', 'exam'].forEach(function (k) {
        st.settings.capacity[k] = num(rs.capacity[k], st.settings.capacity[k]);
      });
      if (raw.version < 10 && st.settings.capacity.holiday === 38) st.settings.capacity.holiday = A1.data.settings.capacity.holiday;   // 38 was the old unused default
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
    if (isObj(rs.goals)) ['gate', 'quant', 'aiml', 'swe'].forEach(function (g) { if (rs.goals[g] === false) st.settings.goals[g] = false; });
    if (Array.isArray(rs.holidayWeeks)) {
      var hseen = {};
      st.settings.holidayWeeks = rs.holidayWeeks.filter(function (w) {
        return isObj(w) && S.isISO(w.start) && S.weekStart(w.start) === w.start && !hseen[w.start] && (hseen[w.start] = true);
      }).map(function (w) { return { start: w.start, label: String(w.label || '').slice(0, 100) }; }).sort(function (a, b) { return a.start < b.start ? -1 : 1; });
    }
    if (Array.isArray(rs.hiddenViews)) st.settings.hiddenViews = rs.hiddenViews.filter(function (v, i, a) { return HIDEABLE.indexOf(v) >= 0 && a.indexOf(v) === i; });
    if (rs.density === 'compact') st.settings.density = 'compact';
    if (raw.version >= 12) {
      var sd = cleanDays(rs.studyDays, st.settings.studyDays);
      st.settings.studyDays = sd.length ? sd : st.settings.studyDays;   // at least one study day
      st.settings.units = cleanUnits(rs.units, st.settings.units);
    }
    if (isObj(rs.habits)) HABIT_IDS.forEach(function (h) { st.settings.habits[h] = cleanDays(rs.habits[h], st.settings.habits[h]); });
    if (isObj(rs.setup)) { st.settings.setup.goals = rs.setup.goals === true; st.settings.setup.dismissed = rs.setup.dismissed === true; }
    if (raw.version < 11) st.settings.setup.goals = true;   // an existing save already has its goals: no set-up nag
    if (['7', '8', 'unknown'].indexOf(String(rs.rosenEdition)) >= 0) st.settings.rosenEdition = String(rs.rosenEdition);
    if (['essential', 'core', 'all'].indexOf(rs.scope) >= 0) st.settings.scope = rs.scope;
    if (rs.startHours !== '' && rs.startHours !== null && isFinite(Number(rs.startHours)) && Number(rs.startHours) > 0) st.settings.startHours = Number(rs.startHours);
    if (S.isISO(rs.sem5EndSems)) st.settings.sem5EndSems = rs.sem5EndSems;
    // Version 8: the main GATE attempt. Saves from before it, and any value that is not 2029 or 2030, get 2030.
    st.settings.gateTarget = raw.version >= 8 && Number(rs.gateTarget) === 2029 ? 2029 : 2030;
    if (rs.projectHours !== '' && rs.projectHours !== null && isFinite(Number(rs.projectHours)) && Number(rs.projectHours) > 0 && Number(rs.projectHours) <= 40) st.settings.projectHours = Number(rs.projectHours);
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
      var cn = cleanCounts(l.counts);
      if (cn) l.counts = cn; else delete l.counts;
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
      // Version 9 (soft mastery gate): weak = the weakest of the six checks, carry = the day the user tapped "Carry forward". Both are optional.
      if (typeof p.weak === 'string' && WEAK_CHECKS.indexOf(p.weak) >= 0) o.weak = p.weak;
      if (S.isISO(p.carry) && o.mastery !== '') o.carry = p.carry;
      st.progress[k] = o;
    });
    filterValues(st.topics, isObj);
    Object.keys(st.topics).forEach(function (k) {
      var t = st.topics[k], o = { done: S.isISO(t.done) ? t.done : '' };
      if (typeof t.skip === 'boolean') { o.skip = t.skip; o.reason = typeof t.reason === 'string' ? t.reason.slice(0, 200) : ''; }
      if (o.done === '' && o.skip === undefined) delete st.topics[k]; else st.topics[k] = o;
    });
    filterValues(st.customTopics, Array.isArray);
    Object.keys(st.customTopics).forEach(function (k) {
      var seen = {};
      st.customTopics[k] = st.customTopics[k].filter(function (t) { return isObj(t) && typeof t.id === 'string' && typeof t.title === 'string' && t.title.trim() && !seen[t.id] && (seen[t.id] = true); })
        .map(function (t) { return { id: t.id, title: t.title.trim().slice(0, 150) }; });
      if (!st.customTopics[k].length) delete st.customTopics[k];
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
    readV11(st, raw);
    readV10(st, raw);
    // Version 13: your plan overlay (plan.js). Older saves have none and get the empty one, so nothing changes for them.
    if (raw.version >= 13) st.plan = A1.plan.cleanOverlay(raw.plan);
    // Version 14: exams, scoreTracks, ownProjects, ownMilestones, noteMeta. Older saves get empty arrays; the ARRAYS loop already applied.
    if (raw.version >= 14) {
      st.exams = cleanExams(raw.exams || []);
      st.scoreTracks = cleanScoreTracks(raw.scoreTracks || []);
      st.ownProjects = cleanOwnProjects(raw.ownProjects || []);
      st.ownMilestones = cleanOwnMilestones(raw.ownMilestones || []);
      st.noteMeta = cleanNoteMeta(raw.noteMeta || []);
    }
    if (raw.version < 4) moveToChapters(st);
    if (raw.version < 5) { st.settings.rosenEdition = '8'; moveRosenTo8(st); }
    dropEmptyProgress(st);
    if (isObj(raw.archived)) {
      ['entries', 'moved'].forEach(function (k) {
        if (Array.isArray(raw.archived[k])) st.archived[k] = raw.archived[k].filter(function (e) { return isObj(e) && typeof e.kind === 'string'; });
      });
    }
    if (raw.version < 6) archiveRemoved(st, A1.books.removed);
    if (raw.version < 10) archiveRemoved(st, A1.books.removed.v10);
    if (raw.version >= 7) readProjects(st, raw.projects);
    else moveProjects(st);
    return st;
  }

  /* ---- v14 cleaner helpers ---- */
  function cleanExams(arr) {
    if (!Array.isArray(arr)) return [];
    var seen = {};
    return arr.filter(isObj).filter(function (e) { return typeof e.id === 'string' && e.id && !seen[e.id] && (seen[e.id] = true); }).map(function (e) {
      return {
        id: e.id,
        title: str(e.title, 100) || 'Untitled',
        style: typeof e.style === 'string' ? e.style : null,
        questions: Array.isArray(e.questions) ? e.questions.filter(isObj).map(function (q) { return { id: str(q.id, 20), num: str(q.num, 20), label: str(q.label, 80), body: Array.isArray(q.body) ? q.body.map(String) : [], parts: Array.isArray(q.parts) ? q.parts : [] }; }) : [],
        answers: Array.isArray(e.answers) ? e.answers.map(function (a) { return String(a || ''); }) : [],
        history: Array.isArray(e.history) ? e.history.filter(isObj).map(function (h) { return { id: str(h.id, 30), date: S.isISO(h.date) ? h.date : '', score: num(h.score, 0), total: num(h.total, 0), mode: str(h.mode, 20), trackId: str(h.trackId, 30) }; }) : []
      };
    });
  }
  function cleanScoreTracks(arr) {
    if (!Array.isArray(arr)) return [];
    var seen = {};
    return arr.filter(isObj).filter(function (t) { return typeof t.id === 'string' && t.id && !seen[t.id] && (seen[t.id] = true); }).map(function (t) {
      return {
        id: t.id, name: str(t.name, 80) || 'Track', type: ['percentage', 'number', 'rating'].indexOf(t.type) >= 0 ? t.type : 'number',
        note: str(t.note, 200), preset: t.preset === true,
        entries: Array.isArray(t.entries) ? t.entries.filter(isObj).filter(function (e) { return S.isISO(e.date); }).map(function (e) { return { id: str(e.id, 30), date: e.date, value: num(e.value, 0), note: str(e.note, 200) }; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; }) : []
      };
    });
  }
  function cleanOwnProjects(arr) {
    if (!Array.isArray(arr)) return [];
    var seen = {};
    return arr.filter(isObj).filter(function (p) { return typeof p.id === 'string' && p.id && !seen[p.id] && (seen[p.id] = true); }).map(function (p) {
      return {
        id: p.id, name: str(p.name, 100) || 'Project', note: str(p.note, 500), preset: p.preset === true,
        stages: Array.isArray(p.stages) ? p.stages.filter(isObj).map(function (s) {
          return {
            id: str(s.id, 30), name: str(s.name, 100), start: S.isISO(s.start) ? s.start : '', end: S.isISO(s.end) ? s.end : '',
            budgetH: num(s.budgetH, 0), items: Array.isArray(s.items) ? s.items.map(function (i) { return { id: str(i.id, 30), text: str(i.text, 200), done: i.done === true }; }) : [],
            learn: str(s.learn, 1000), interview: str(s.interview, 1000), measure: str(s.measure, 1000), mistakes: str(s.mistakes, 1000),
            logs: Array.isArray(s.logs) ? s.logs.filter(isObj).filter(function (l) { return S.isISO(l.date); }).map(function (l) { return { id: str(l.id, 30), date: l.date, hours: num(l.hours, 0), note: str(l.note, 200) }; }) : []
          };
        }) : []
      };
    });
  }
  function cleanOwnMilestones(arr) {
    if (!Array.isArray(arr)) return [];
    var seen = {};
    return arr.filter(isObj).filter(function (m) { return typeof m.id === 'string' && m.id && !seen[m.id] && (seen[m.id] = true); }).map(function (m) {
      return {
        id: m.id, name: str(m.name, 100) || 'Milestone', metric: str(m.metric, 80), goal: num(m.goal, 0), unit: str(m.unit, 40),
        date: S.isISO(m.date) ? m.date : '', hidden: m.hidden === true, preset: m.preset === true,
        bestValue: m.bestValue !== undefined ? num(m.bestValue, 0) : undefined,
        prevGoal: m.prevGoal !== undefined ? num(m.prevGoal, 0) : undefined
      };
    });
  }
  function cleanNoteMeta(arr) {
    if (!Array.isArray(arr)) return [];
    var seen = {};
    return arr.filter(isObj).filter(function (n) { return typeof n.id === 'string' && n.id && !seen[n.id] && (seen[n.id] = true); }).map(function (n) {
      var o = { id: n.id, title: str(n.title, 150) || 'Untitled', folder: str(n.folder, 100), createdAt: n.createdAt || '', updatedAt: n.updatedAt || '' };
      if (n.linkedTo) o.linkedTo = { type: str(n.linkedTo.type, 30), id: str(n.linkedTo.id, 50) };
      return o;
    });
  }

  // Version 6: GATE subjects are studied from PW lectures, and the books and blocks listed in books.removed are gone. Nothing is deleted.
  //  - A removed chapter or section that was finished or ticked moves to the official GATE topic it was mapped to (gate.retired), as a tick of
  //    the same-numbered topic of the PW row ('pw-AL:2'), when every removed-book entry of that topic is finished. Part-done topics are archived.
  //  - A log keeps its hours. Its item link moves to the PW row of its subject when that is clear (the chapter maps to one subject, else the
  //    book has one subject), otherwise only the link is cleared. fromItem keeps the old id either way.
  //  - Your own topics of a removed chapter move to the same PW row when the subject is clear.
  //  - Progress records, other topic ticks and skips, custom topics without a clear subject, ticks and marks of the removed blocks, and
  //    old syllabus statuses of those blocks go to st.archived.entries as they were. Settings shows how many.
  function archiveRemoved(st, what) {
    var B = A1.books, G = A1.gate;
    if (!B || !B.removed || !G || !G.retired || !what) return;
    var RB = {}, RBL = what.blocks, entries = st.archived.entries, moved = st.archived.moved;
    what.books.forEach(function (b) { RB[b] = true; });
    function bookOf(id) { return String(id).split('-')[0]; }
    function isRemoved(id) { return typeof id === 'string' && !!RB[bookOf(id)]; }
    function pwRow(topicId) { return 'pw-' + topicId.split('-')[0]; }
    function pwTopic(topicId) { return pwRow(topicId) + ':' + topicId.split('-')[1]; }
    function copy(o) { return JSON.parse(JSON.stringify(o)); }
    // The PW row a removed chapter belongs to, or null when it is not clear.
    function target(itemId) {
      var rows = {}, ref = String(itemId), n = 0;
      (G.retired[ref] || []).forEach(function (tid) { if (!rows[pwRow(tid)]) { rows[pwRow(tid)] = true; n++; } });
      if (n === 1) return Object.keys(rows)[0];
      return (B.removed.pwSubject && B.removed.pwSubject[bookOf(itemId)]) || null;
    }
    // 1. Finished chapters and ticked sections of removed books.
    var done = {};
    Object.keys(st.progress).forEach(function (id) { if (isRemoved(id) && st.progress[id].doneDate) done[id] = st.progress[id].doneDate; });
    Object.keys(st.topics).forEach(function (id) { if (isRemoved(id) && st.topics[id].done && st.topics[id].skip !== true) done[id] = st.topics[id].done; });
    var refsOf = {}, used = {};
    Object.keys(G.retired).forEach(function (ref) { G.retired[ref].forEach(function (tid) { (refsOf[tid] = refsOf[tid] || []).push(ref); }); });
    Object.keys(refsOf).sort().forEach(function (tid) {
      var refs = refsOf[tid];
      if (!refs.every(function (r) { return !!done[r]; })) return;
      var date = refs.reduce(function (m, r) { return done[r] > m ? done[r] : m; }, '');
      var to = pwTopic(tid), cur = st.topics[to];
      if (!cur || !cur.done) st.topics[to] = Object.assign({}, cur, { done: date });
      moved.push({ kind: 'topic', from: refs.join(' '), to: to, date: date });
      refs.forEach(function (r) { used[r] = true; });
    });
    // 2. Logs keep their hours.
    st.logs.forEach(function (l) {
      if (!isRemoved(l.itemId)) return;
      var old = l.itemId, to = target(old);
      l.fromItem = l.fromItem || old;
      if (to) { l.itemId = to; moved.push({ kind: 'log', id: String(l.id || ''), from: old, to: to }); }
      else { delete l.itemId; entries.push({ kind: 'log', id: String(l.id || ''), itemId: old, date: l.date, hours: l.hours }); }
    });
    // 3. Your own topics of removed chapters.
    Object.keys(st.customTopics).forEach(function (iid) {
      if (!isRemoved(iid)) return;
      var to = target(iid);
      st.customTopics[iid].forEach(function (c) {
        if (to) {
          var list = st.customTopics[to] = st.customTopics[to] || [];
          if (!list.some(function (x) { return x.id === c.id; })) list.push({ id: c.id, title: c.title });
          moved.push({ kind: 'customTopic', from: iid, to: to, id: c.id });
        } else {
          entries.push({ kind: 'customTopic', id: c.id, itemId: iid, title: c.title, data: st.topics[c.id] ? copy(st.topics[c.id]) : null });
          delete st.topics[c.id];
        }
      });
      if (to) { /* the chapter's own list is gone; the topics (and their ticks, same ids) now belong to the PW row */ }
      delete st.customTopics[iid];
    });
    // 4. Progress records and the remaining topic ticks, skips.
    Object.keys(st.progress).forEach(function (id) {
      if (!isRemoved(id)) return;
      var p = st.progress[id], onlyDate = !p.pagesRead && !p.exercisesDone && !p.unitsDone && p.mastery === '' && !p.notes && !p.startDate &&
        p.total === undefined && p.pageStart === undefined && p.pageEnd === undefined;
      if (!(onlyDate && p.doneDate && used[id])) entries.push({ kind: 'progress', id: id, data: copy(p) });
      delete st.progress[id];
    });
    Object.keys(st.topics).forEach(function (id) {
      if (!isRemoved(id)) return;
      var t = st.topics[id];
      if (!(used[id] && t.skip === undefined)) entries.push({ kind: 'topic', id: id, data: copy(t) });
      delete st.topics[id];
    });
    // 5. Removed blocks: done marks, exit-test ticks and old syllabus statuses.
    RBL.forEach(function (b) {
      ['blocksDone', 'blocksAuto', 'blocksOpen'].forEach(function (k) {
        if (st[k][b] !== undefined) { entries.push({ kind: k, id: b, data: st[k][b] }); delete st[k][b]; }
      });
      Object.keys(st.ticks).forEach(function (k) {
        if (k.slice(-(b.length + 1)) === ':' + b) { entries.push({ kind: 'tick', id: k, data: true }); delete st.ticks[k]; }
      });
      Object.keys(st.syllabus).forEach(function (k) {
        if (k.indexOf(b + '-') === 0) { entries.push({ kind: 'syllabus', id: k, data: copy(st.syllabus[k]) }); delete st.syllabus[k]; }
      });
    });
  }

  // Version 10 fields: priorities, your own resources and test scores. Anything malformed is dropped.
  // Version 11: per-day planner changes, check-ins (old reviews are copied in), habit ticks.
  function readV11(st, raw) {
    var checks = st.planner.checks;
    if (raw.version < 11) {
      Object.keys(checks).forEach(function (k) {
        var m = /^(.+)\|drills$/.exec(k);
        if (m && checks[k]) { checks[m[1] + '|zetamac'] = true; checks[m[1] + '|anki'] = true; }
        if (m) delete checks[k];
      });
    }
    if (isObj(raw.planner) && isObj(raw.planner.over)) {
      Object.keys(raw.planner.over).forEach(function (d) {
        var o = raw.planner.over[d];
        if (!S.isISO(d) || !isObj(o)) return;
        var rec = { rest: o.rest === true, hide: [], add: [] };
        ['hide', 'add'].forEach(function (k) {
          if (Array.isArray(o[k])) o[k].forEach(function (x) { if (typeof x === 'string' && x && rec[k].indexOf(x) < 0) rec[k].push(x.slice(0, 120)); });
        });
        if (rec.rest || rec.hide.length || rec.add.length) st.planner.over[d] = rec;
      });
    }
    var seen = {};
    if (raw.version >= 11 && Array.isArray(raw.checkins)) {
      st.checkins = raw.checkins.filter(function (c) { return isObj(c) && typeof c.id === 'string' && !seen[c.id] && (seen[c.id] = true); }).map(function (c) {
        var o = { id: c.id, date: S.isISO(c.date) ? c.date : '', quarter: str(c.quarter, 40), went: str(c.went, 2000), focus: str(c.focus, 2000), drop: str(c.drop, 2000) };
        if (isObj(c.old)) { o.old = {}; Object.keys(c.old).forEach(function (k) { if (typeof c.old[k] === 'string') o.old[k.slice(0, 80)] = c.old[k].slice(0, 2000); }); }
        return o;
      });
    } else if (Array.isArray(raw.reviews)) {
      // Old quarterly reviews keep their text under old and still show on the Check-in page. The reviews array itself is not touched.
      raw.reviews.filter(isObj).forEach(function (r, i) {
        var id = typeof r.id === 'string' && r.id && !seen[r.id] ? r.id : 'rv' + i;
        seen[id] = true;
        var c = { id: id, date: S.isISO(r.date) ? r.date : '', quarter: str(r.quarter, 40), went: '', focus: '', drop: '', old: {} };
        if (isObj(r.fields)) Object.keys(r.fields).forEach(function (k) { if (r.fields[k] !== '' && r.fields[k] !== null && r.fields[k] !== undefined) c.old[k.slice(0, 80)] = String(r.fields[k]).slice(0, 2000); });
        st.checkins.push(c);
      });
    }
  }

  function readV10(st, raw) {
    var P = A1.pace;
    if (isObj(raw.priorities)) Object.keys(raw.priorities).forEach(function (id) {
      var o = raw.priorities[id];
      if (isObj(o) && ['essential', 'stretch', 'optional', 'skip'].indexOf(o.tag) >= 0) st.priorities[id] = { tag: o.tag, reason: typeof o.reason === 'string' ? o.reason.slice(0, 200) : '' };
    });
    if (Array.isArray(raw.customItems) && P && P.cleanCustomItem) {
      var seen = {};
      st.customItems = raw.customItems.map(P.cleanCustomItem).filter(function (r) { return r && !seen[r.id] && (seen[r.id] = true); });
    }
    if (Array.isArray(raw.testScores)) {
      var ids = {};
      st.testScores = raw.testScores.filter(function (t) {
        var sc = Number(t && t.score);
        return isObj(t) && S.isISO(t.date) && t.score !== '' && t.score !== null && isFinite(sc) && sc >= 0 && sc <= 100 && (t.kind === 'mock' || (t.kind === 'exit' && typeof t.blockId === 'string'));
      }).map(function (t, i) {
        var o = { id: typeof t.id === 'string' && t.id && !ids[t.id] ? t.id : 'T' + t.date + '-' + (i + 1), date: t.date, kind: t.kind, score: Number(t.score), note: typeof t.note === 'string' ? t.note.slice(0, 200) : '' };
        ids[o.id] = true;
        if (t.kind === 'exit') o.blockId = t.blockId; else o.label = typeof t.label === 'string' && t.label ? t.label.slice(0, 80) : 'Mock test';
        return o;
      });
    }
  }

  // Version 7 state: the Projects data, cleaned. Unknown stages, bad dates and out-of-range hours are dropped.
  function readProjects(st, raw) {
    if (!isObj(raw)) return;
    var PR = A1.data.projects, stages = {}, exts = {};
    PR.stages.forEach(function (x) { stages[x.id] = x; });
    PR.extensions.forEach(function (x) { exts[x.id] = true; });
    var out = st.projects;
    if (isObj(raw.done)) Object.keys(raw.done).forEach(function (k) { if (stages[k] && S.isISO(raw.done[k])) out.done[k] = raw.done[k]; });
    if (isObj(raw.ext)) Object.keys(raw.ext).forEach(function (k) { if (exts[k] && S.isISO(raw.ext[k])) out.ext[k] = raw.ext[k]; });
    if (isObj(raw.ticks)) Object.keys(raw.ticks).forEach(function (k) {
      var m = /^(S\d):(.+)$/.exec(k);
      if (raw.ticks[k] === true && m && stages[m[1]] && stages[m[1]].items.some(function (i) { return i.key === m[2]; })) out.ticks[k] = true;
    });
    if (Array.isArray(raw.logs)) {
      var seen = {};
      out.logs = raw.logs.filter(function (l) {
        var h = Number(l && l.hours);
        return isObj(l) && S.isISO(l.date) && stages[l.stage] && isFinite(h) && h >= 0 && h <= 24 && typeof l.id === 'string' && l.id && !seen[l.id] && (seen[l.id] = true);
      }).map(function (l) { return { id: l.id, date: l.date, stage: l.stage, hours: Number(l.hours), note: String(l.note || '').slice(0, 200) }; });
    }
  }

  // Version 7: project work leaves the study lanes (blocks P7 and P14, the project half of P11). Nothing is deleted.
  //  - P7 done (blocksDone, or P7-a marked done with a date) -> Stage 1 done. P11-b marked done with a date -> extension X1 done.
  //  - Study logs on the project's learncpp chapters move to project logs of Stage 1 (hours and date kept); the lessons they logged are added to
  //    the chapter's progress so the Books view still shows them; the original log is kept in archived.entries.
  //  - The 'Project 1' year milestone keeps its status under its new name.
  //  - Everything else tied to P7, P11-b or P14 is kept as it was in archived.entries: other done marks, exit-test ticks, syllabus
  //    statuses (with mastery), and P14 entirely (its backtester idea is Stage 4 and extension X2; open source is a later note).
  function moveProjects(st) {
    var PR = A1.data.projects, P = st.projects, entries = st.archived.entries, moved = st.archived.moved;
    function copy(o) { return JSON.parse(JSON.stringify(o)); }
    var GONE = ['P7', 'P14'];
    // Done marks of the removed blocks.
    ['blocksDone', 'blocksAuto', 'blocksOpen'].forEach(function (k) {
      GONE.forEach(function (b) {
        if (st[k][b] === undefined) return;
        if (k === 'blocksDone' && b === 'P7' && S.isISO(st[k][b])) {
          if (!P.done.S1 || st[k][b] < P.done.S1) P.done.S1 = st[k][b];
          moved.push({ kind: 'project', from: 'block P7 done', to: 'S1', date: st[k][b] });
        } else if (k !== 'blocksAuto') entries.push({ kind: k, id: b, data: st[k][b] });
        delete st[k][b];
      });
    });
    // Exit-test and milestone ticks of the removed blocks.
    GONE.forEach(function (b) {
      Object.keys(st.ticks).forEach(function (k) {
        if (k.slice(-(b.length + 1)) === ':' + b) { entries.push({ kind: 'tick', id: k, data: true }); delete st.ticks[k]; }
      });
    });
    // Syllabus statuses of the removed items.
    var MAP = { 'P7-a': ['done', 'S1'], 'P11-b': ['ext', 'X1'], 'P14-a': [null, null] };
    Object.keys(MAP).forEach(function (id) {
      var sy = st.syllabus[id];
      if (!sy) return;
      var to = MAP[id][0], target = MAP[id][1], ok = to && sy.status === 'done' && S.isISO(sy.doneDate);
      if (ok) {
        var bag = P[to];
        if (!bag[target] || sy.doneDate < bag[target]) bag[target] = sy.doneDate;
        moved.push({ kind: 'project', from: 'syllabus ' + id, to: target, date: sy.doneDate });
      }
      if (!ok || sy.mastery !== '') entries.push({ kind: 'syllabus', id: id, data: copy(sy) });
      delete st.syllabus[id];
    });
    // Milestone status: same goal, new name.
    var oldKey = 'End Y2 (Aug 2028)|Project 1', newKey = 'End Y2 (Aug 2028)|Order-book project (Stages 0-2)';
    if (st.milestones[oldKey] !== undefined) {
      if (st.milestones[newKey] === undefined) st.milestones[newKey] = st.milestones[oldKey];
      moved.push({ kind: 'milestone', from: oldKey, to: newKey });
      delete st.milestones[oldKey];
    }
    // Study logs on the project's learncpp chapters become Stage 1 project logs.
    var learn = {};
    PR.learnItems.forEach(function (id) { learn[id] = true; });
    var keep = [], used = {};
    st.logs.forEach(function (l) {
      if (!l.itemId || !learn[l.itemId]) { keep.push(l); return; }
      var id = 'PL-' + String(l.id || l.date + '-' + P.logs.length);
      while (used[id]) id += 'x';
      used[id] = true;
      P.logs.push({ id: id, date: l.date, stage: 'S1', hours: num(l.hours, 0), note: String(l.topic || l.itemId).slice(0, 200) });
      var lessons = num(l.lectures, 0);
      if (lessons > 0) {
        var p = st.progress[l.itemId] || (st.progress[l.itemId] = { pagesRead: 0, exercisesDone: 0, unitsDone: 0, mastery: '', notes: '', startDate: '', doneDate: '' });
        p.unitsDone = num(p.unitsDone, 0) + lessons;
      }
      entries.push({ kind: 'log', id: String(l.id || ''), itemId: l.itemId, date: l.date, hours: l.hours, data: copy(l) });
      moved.push({ kind: 'log', id: String(l.id || ''), from: l.itemId, to: 'S1' });
    });
    st.logs = keep;
  }

  // A progress record the user never filled in (all zero or blank) carries no information. Versions before 4 could leave
  // such records behind by merely typing and clearing a field; they are dropped so nothing looks pre-filled.
  function dropEmptyProgress(st) {
    Object.keys(st.progress).forEach(function (k) {
      var p = st.progress[k];
      if (!p.pagesRead && !p.exercisesDone && !p.unitsDone && p.mastery === '' && !p.notes && !p.startDate && !p.doneDate && !p.weak && !p.carry &&
          p.total === undefined && p.pageStart === undefined && p.pageEnd === undefined) delete st.progress[k];
    });
  }

  // Version 3 and older tracked grouped rows (Rosen "ch 2-4" and so on). Move logs, progress and finished marks onto the real
  // chapters in books.legacyIds. Nothing is dropped: the units you entered are filled into the chapters in order, and a log
  // goes to the chapter where its running total falls. Rows whose meaning changed (ISLP) are converted.
  function moveToChapters(st) {
    var B = A1.books;
    if (!B || !B.legacyIds) return;
    var L = B.legacyIds, by = B.byId;
    function cap(id) {
      var it = by[id];
      if (!it) return 1;
      return it.unit === 'problems' && it.total ? it.total : 1;
    }
    // Logs: assign each old-id log to a chapter of its group by running units, in date order.
    var groups = {};
    st.logs.forEach(function (l, i) { if (l.itemId && L[l.itemId]) (groups[l.itemId] = groups[l.itemId] || []).push({ l: l, i: i }); });
    Object.keys(groups).forEach(function (oid) {
      var T = L[oid], run = 0;
      groups[oid].sort(function (a, b) { return a.l.date < b.l.date ? -1 : a.l.date > b.l.date ? 1 : a.i - b.i; });
      groups[oid].forEach(function (g) {
        var l = g.l, at = 0, acc = 0;
        if (T.length > 1 && T.every(function (t) { return !!by[t]; }) && by[T[0]].track !== true) {
          for (var k = 0; k < T.length; k++) { if (run < acc + cap(T[k]) || k === T.length - 1) { at = k; break; } acc += cap(T[k]); }
        }
        var units = num(l.chapters, 0) + num(l.pages, 0) / 60 + num(l.lectures, 0) + num(l.problems, 0) + num(l.exercises, 0) * 0;
        if (oid.indexOf('rosen-') === 0 || oid === 'bh-all') units = num(l.chapters, 0) + num(l.pages, 0) / 60;
        else if (oid === 'stat110-all') units = num(l.lectures, 0);
        else if (oid === 'mit6006-psets') units = 0;
        else if (oid === 'leetcode-150') units = num(l.problems, 0);
        else units = 0;
        l.fromItem = oid; l.itemId = T[at];
        run += units;
      });
    });
    // Progress: records of old ids move to their chapters; others stay.
    var moved = {}, old = {};
    Object.keys(st.progress).forEach(function (k) { if (L[k]) { old[k] = st.progress[k]; delete st.progress[k]; } });
    Object.keys(old).forEach(function (oid) {
      var p = old[oid], T = L[oid], left = num(p.unitsDone, 0), track = by[T[0]] && by[T[0]].track === true;
      T.forEach(function (t, k) {
        var q = { pagesRead: 0, exercisesDone: 0, unitsDone: 0, mastery: '', notes: '', startDate: '', doneDate: p.doneDate || '' };
        if (k === 0) { q.exercisesDone = p.exercisesDone; q.mastery = p.mastery; q.notes = p.notes; q.startDate = p.startDate; if (p.pagesRead) q.pagesRead = p.pagesRead; }
        if (!track) { var c = cap(t), take = k === T.length - 1 ? left : Math.min(c, left); q.unitsDone = Math.max(0, take); left -= take; }
        var m = moved[t];
        if (!m) moved[t] = q;
        else { // two old rows landed on one chapter: keep the larger amounts and any date or note
          ['pagesRead', 'exercisesDone', 'unitsDone'].forEach(function (f) { m[f] = Math.max(m[f], q[f]); });
          if (m.mastery === '') m.mastery = q.mastery;
          if (!m.notes) m.notes = q.notes; if (!m.startDate) m.startDate = q.startDate; if (!m.doneDate) m.doneDate = q.doneDate;
        }
      });
    });
    Object.keys(moved).forEach(function (t) {
      var m = moved[t], ex = st.progress[t];
      if (ex) { ['pagesRead', 'exercisesDone', 'unitsDone'].forEach(function (f) { m[f] = Math.max(m[f], ex[f]); }); m.mastery = ex.mastery === '' ? m.mastery : ex.mastery; m.notes = ex.notes || m.notes; m.startDate = ex.startDate || m.startDate; m.doneDate = ex.doneDate || m.doneDate; }
      st.progress[t] = m;
    });
    // ISLP rows counted chapters; they now count printed pages (a logged chapter becomes that chapter's pages).
    st.logs.forEach(function (l) {
      var it = l.itemId && l.itemId.indexOf('islp-') === 0 ? by[l.itemId] : null;
      if (it && it.unit === 'pages' && num(l.chapters, 0) > 0) { l.pages = num(l.pages, 0) + Math.round(Math.min(1, l.chapters) * it.total); delete l.chapters; }
    });
    // ISLP rows counted a fraction of a chapter; they now count printed pages.
    Object.keys(st.progress).forEach(function (k) {
      if (k.indexOf('islp-') !== 0) return;
      var it = by[k], p = st.progress[k];
      if (!it || it.unit !== 'pages') return;
      if (p.unitsDone) { p.pagesRead = Math.max(p.pagesRead, Math.round(Math.min(1, p.unitsDone) * it.total)); p.unitsDone = 0; }
      delete p.total;
    });
  }

  // Version 5: Rosen is the 8th edition and counts printed pages. Nothing is dropped.
  //  - Rosen chapter rows (rosen-1 .. rosen-13) counted chapters; progress.unitsDone and logs' chapters become pages of that chapter.
  //    A page range you typed that equals the real one is dropped (it adds nothing); a different one is kept and still wins.
  //  - Section numbers and titles of the 7th (US) edition equal the 8th, so topic ids and ticks stay as they are.
  //  - The 7th Global chapter 12 (rosen-g12) moves to Applied Discrete Structures ch 11 (books.legacyItems, legacyTopics).
  function moveRosenTo8(st) {
    var B = A1.books;
    if (!B || !B.byId) return;
    var by = B.byId, i, k;
    function pagesOf(id) {
      var it = by[id], p = st.progress[id];
      if (p && p.pageStart !== undefined && p.pageEnd !== undefined && p.pageEnd >= p.pageStart) return p.pageEnd - p.pageStart + 1;
      return it && it.unit === 'pages' && it.total ? it.total : 0;
    }
    // 1. Global chapter 12 first, so its data lands on ads-11 as chapters.
    var LI = B.legacyItems || {}, LT = B.legacyTopics || {};
    Object.keys(LI).forEach(function (oid) {
      var nid = LI[oid];
      if (st.progress[oid]) {
        var q = st.progress[oid], m = st.progress[nid];
        if (!m) st.progress[nid] = q;
        else {
          ['pagesRead', 'exercisesDone', 'unitsDone'].forEach(function (f) { m[f] = Math.max(m[f], q[f]); });
          if (m.mastery === '') m.mastery = q.mastery;
          if (!m.notes) m.notes = q.notes; if (!m.startDate) m.startDate = q.startDate; if (!m.doneDate) m.doneDate = q.doneDate;
        }
        delete st.progress[oid];
      }
      st.logs.forEach(function (l) { if (l.itemId === oid) { l.fromItem = l.fromItem || oid; l.itemId = nid; } });
      if (st.syllabus[oid]) { if (!st.syllabus[nid]) st.syllabus[nid] = st.syllabus[oid]; delete st.syllabus[oid]; }
      if (st.customTopics[oid]) { st.customTopics[nid] = (st.customTopics[nid] || []).concat(st.customTopics[oid]); delete st.customTopics[oid]; }
    });
    Object.keys(LT).forEach(function (oldId) {
      var t = st.topics[oldId], to = LT[oldId].to;
      if (!t) return;
      if (to && by[to.split(':')[0]]) {
        var d = st.topics[to];
        if (!d) st.topics[to] = t;
        else { if (!d.done && t.done) d.done = t.done; if (d.skip === undefined && t.skip !== undefined) { d.skip = t.skip; d.reason = t.reason; } }
        delete st.topics[oldId];
      } else {
        // No counterpart: keep it as a topic you added to ads-11, same id, same tick.
        var list = st.customTopics['ads-11'] = st.customTopics['ads-11'] || [];
        if (!list.some(function (c) { return c.id === oldId; })) list.push({ id: oldId, title: LT[oldId].title });
      }
    });
    Object.keys(st.customTopics).forEach(function (k2) { if (!st.customTopics[k2].length) delete st.customTopics[k2]; });
    // 2. Rosen chapters: chapters -> pages.
    for (i = 1; i <= 13; i++) {
      var id = 'rosen-' + i, it = by[id], p = st.progress[id];
      if (!it || it.unit !== 'pages') continue;
      var real = it.total;
      if (p) {
        if (p.pageStart === it.pageStart && p.pageEnd === it.pageEnd) { delete p.pageStart; delete p.pageEnd; }
        var n = pagesOf(id), fromUnits = p.unitsDone ? Math.round(Math.min(1, p.unitsDone) * n) : 0;
        p.pagesRead = Math.max(p.pagesRead, fromUnits);
        p.unitsDone = 0;
        delete p.total;
      }
      var ppc = pagesOf(id) || real;
      st.logs.forEach(function (l) {
        if (l.itemId !== id || l.chapters === undefined) return;
        l.pages = (l.pages === undefined ? 0 : l.pages) + Math.round(l.chapters * ppc);
        delete l.chapters;
      });
    }
  }

  function readRecovery() {
    try {
      var list = JSON.parse(root.localStorage.getItem(RECOVERY_KEY) || '[]');
      return Array.isArray(list) ? list.filter(function (c) { return isObj(c) && typeof c.raw === 'string'; }) : [];
    } catch (e) { return []; }
  }
  // Stores the raw text of saved data that could not be read, newest first, at most RECOVERY_MAX copies.
  // The same text is not stored twice (a reload before the next save would otherwise push out the older copy).
  function keepRecovery(raw, error) {
    try {
      var list = readRecovery();
      if (list.length && list[0].raw === raw) return true;
      list.unshift({ at: new Date().toISOString(), error: String(error || '').slice(0, 200), raw: raw });
      root.localStorage.setItem(RECOVERY_KEY, JSON.stringify(list.slice(0, RECOVERY_MAX)));
      return true;
    } catch (e) { return false; }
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
      keepRecovery(text, e.message);
      store.lastError = 'Old saved data was unreadable and was not migrated (' + e.message + ').';
      return defaults();
    }
  }

  var store = {
    KEY: KEY,
    RECOVERY_KEY: RECOVERY_KEY,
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
        // Keep the unreadable text before the defaults can be saved over it.
        var kept = keepRecovery(text, e.message);
        store.lastError = 'Saved data was unreadable and has been replaced with defaults (' + e.message + ').' + (kept ? ' A copy was kept.' : ' The copy could not be kept.');
        return defaults();
      }
    },

    // Recovery copies: [{at, error, raw}], newest first. Empty when none.
    recoveryCopies: function () { return readRecovery(); },
    hasRecovery: function () { return readRecovery().length > 0; },
    deleteRecovery: function () {
      try { root.localStorage.removeItem(RECOVERY_KEY); return true; } catch (e) { return false; }
    },
    // Downloads the newest recovery copy as a text file.
    downloadRecovery: function (today) {
      var c = readRecovery()[0];
      if (!c) return false;
      var blob = new Blob([c.raw], { type: 'text/plain' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'artemis1-recovery-' + (today || 'copy') + '.txt';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      return true;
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
