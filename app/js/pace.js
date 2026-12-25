/*
 * pace.js - deterministic pace, projection, risk and target engine for the Artemis1 planner.
 *
 * Classic script. In the browser it sets window.A1.pace; in Node,
 * require('./app/js/pace.js') returns the same object. Needs schedule.js,
 * data.js and books.js (loaded first). No DOM, no Date.now(), no network, no
 * randomness: every function takes `state` and `today` (ISO) as arguments and
 * is plain arithmetic. There is no AI or machine learning here: rates are a
 * weighted mean of a default and your own logged units per hour.
 *
 * State (store.js, version 2) fields used
 *   settings: {planStart ('' = auto), capacity: {college ('' = not set), ...}, busyPeriods, examWeeks, rosenEdition,
 *              scope: 'essential'|'core'|'all', startHours, sem5EndSems}
 *   progress: {itemId: {pagesRead, exercisesDone, unitsDone, mastery, total, pageStart, pageEnd, ...}}
 *   topics: {topicId: {done: iso|'', skip: bool, reason}}   customTopics: {itemId: [{id, title}]}
 *   logs: [{date, itemId, hours, hHours, pages, exercises, problems, lectures, fatigue, sleep, ...}]
 *   blocksDone: {blockId: iso}   ticks: {'key': true}   problems, metrics
 *   Chapter progress (one rule, chapterFraction): the larger of topics ticked / topics needed, your entered amount plus logged units / total,
 *   and 1 when the chapter is marked finished. Nothing starts above zero: the entered amount and ticks come only from the user.
 *
 * Exported
 *   Constants: RATES, BLOCK_ITEMS, LANE_OF, LANE_SHARE, K
 *   Hours: hoursSplit(total) -> {total, content, drills, review}; contentHours(total). Weekly hours are the TOTAL; lanes get content only.
 *   GATE attempt: gateTarget(settings) -> 2030|2029, gateIds(settings) -> {main, practice, mainYear, practiceYear}, blocksOf(settings)
 *   One model: project() is the only source of block dates, margins and conflicts. schedule(state, today, opts) and conflicts(state, today, opts)
 *   are thin views of it for the Timeline tables and Planner; fitReport and gateMargins run the same function for each GATE year.
 *   Exam weeks: mondayOf(iso), addExamWeek(list, iso, opts), removeExamWeek(list, start),
 *     examBusy(settings), allBusy(settings), checkpointDate(settings)
 *   Items and rates: itemList(state, today, opts), rateFor(state, book, today)
 *   weeklyBase(settings) -> the user's hours/week (or the reference figure while unset); hoursSetting(settings) -> number|null
 *   planStartOf(state, today) -> user's plan start, else first logged session, else today
 *   weeklyHoursBand(state, today) -> {planned, likely, optimistic, pessimistic, weeksLogged, sd, source}
 *   project(state, today, opts) -> projections (see below)
 *   gate2030Checkpoint(state, today, opts) -> {tripped, date, ...}
 *   fitReport(state, today, opts) -> per scope: does the plan fit before a deadline
 *   risks(state, today) -> [{id, severity, title, evidence, marginDays, fix}]
 *   weeklyReport(state, mon, today), monthlyReport(state, month, today)
 *   loadProgression(state, mon, today) -> {hours, factor, held, reasons}
 *   weeklyTargets(state, mon, today) -> {targets, tests, hours, status, ...}
 *   monthlyMilestones(state, month, today) -> [{key, text, actual, target, status, manual}]
 *
 * project() result
 *   {today, start, scope, hours, blocks: [{id, lane, hours, done, likely|optimistic|pessimistic:
 *     {start, end}, items: [{id, end: {optimistic, likely, pessimistic}}]}],
 *    lanes: {M: {end: {...}}, P: {...}}, deadlines: [{deadlineId, blockId, date, end: {...},
 *     margin: {...}, marginWithTypicalExams}], exam: {entered, typicalAddedDays}, notices: [string]}
 *   Block length = remaining effort hours / lane hours per week, never a fixed number of weeks.
 *   Blocks that have no content items in BLOCK_ITEMS keep their plan hours (weeks x plan
 *   hours per week x lane share). Item end dates inside a block are interpolated by effort.
 */
(function (root) {
  'use strict';

  var A1 = root.A1 = root.A1 || {};
  var S, D, B, PL;
  if (typeof require === 'function' && typeof module !== 'undefined') {
    S = require('./schedule.js'); D = require('./data.js'); B = require('./books.js'); PL = require('./plan.js');
  } else { S = A1.schedule; D = A1.data; B = A1.books; PL = A1.plan; }

  // Every number here is an estimate or an assumption, flagged where it is shown.
  var K = {
    fullWeightSessions: 6,    // logged sessions for an item's book until the default rate is fully replaced
    minWeeks: 2,              // completed logged weeks before your own hours replace the plan default
    recentWeeks: 4,           // completed non-exam weeks used for the weekly-hours band
    exitHours: 3,             // timed exit test per content block
    hShare: 0.4,              // assumed H-hours share of weekly hours (docs/05 gives no number)
    hFull: 0.9,               // >=90% of H-blocks for a load step (docs/05)
    retentionMin: 0.8, sleepMin: 7, fatigueMax: 3, step: 1.1,
    examDayShare: 0.186,      // typical exam days per calendar day: (10 + 24 days) x 2 semesters / 365
    contestsPerMonth: 4,      // docs/07: 1-2 contests per college week, lower end
    // Weekly hours are the TOTAL study time (docs/07). Lanes get what is left after the drills and the Sunday review.
    drillMinPerDay: 25,       // docs/07: Zetamac 10 min + Anki 15 min every day
    reviewHours: 1,           // docs/07: Sunday review, 1 h
    revisionShare: 0.25,      // extra time for a chapter scored below 8/12: this share of that chapter's effort hours (docs/05)
    revisionCapWeeks: 3,      // the extra time added to one block never exceeds this many weeks of the lane's content hours (docs/05)
    revisionWindowDays: 21,   // extra time stops 3 calendar weeks after the block ended (docs/05)
    minContentShare: 0.25     // below about 4 h a week the lanes keep at least this share of the hours, so a tiny figure still moves the plan
  };
  var DRILL_HOURS = K.drillMinPerDay * 7 / 60;   // about 2.9 h a week
  // How a weekly total splits: {total, content (lanes M + P), drills, review}. Exam weeks are drills-only and never call this.
  function hoursSplit(total) {
    var t = Math.max(0, Number(total) || 0);
    var full = t - DRILL_HOURS - K.reviewHours;
    if (full >= t * K.minContentShare) return { total: t, content: full, drills: DRILL_HOURS, review: K.reviewHours };
    var content = t * K.minContentShare, rest = t - content;   // very small totals: drills and review share what is left, drills first
    var drills = Math.min(DRILL_HOURS, rest), review = rest - drills;
    return { total: t, content: content, drills: drills, review: review };
  }
  function contentHours(total) { return hoursSplit(total).content; }
  // The one place for the lane split. It applies only in weeks when BOTH lanes have started-able work; a lane with nothing to do
  // (finished, or waiting for a fixed start date) hands all its content hours to the other lane (laneShares).
  var LANE_SHARE = { M: 0.55, P: 0.45 };   // docs: lane M 10-12 h, lane P 8-10 h of ~22 h
  // Share of the content hours each lane gets, given which lanes have active work: {M: 0.55, P: 0.45} when both do, all to one otherwise.
  function laneShares(activeM, activeP) {
    if (activeM && activeP) return { M: LANE_SHARE.M, P: LANE_SHARE.P };
    return { M: activeM ? 1 : 0, P: activeP ? 1 : 0 };
  }
  // Companion resources (books.js role 'companion') track progress but add no effort of their own: the primary book or course already
  // covers the same topics, so counting both would count the work twice. Exceptions: a companion that is the ONLY source of a GATE or plan
  // topic keeps its effort (COMPANION_SOLE); and a companion's problem sets and unit exams stay as exit-test time (COMPANION_KEEP hours per row).
  var COMPANION_SOLE = {
    ads: 'only source for monoids and groups (GATE discrete maths); Rosen 8th has no groups',
    o1802: 'only source for multivariable calculus (GATE engineering maths); Strang and 18.01SC do not cover it',
    wasser: 'statistics book paired with 18.650; its hours are inside the 18.650 hours (track rows, no effort of their own)'
  };
  // 18.06SC: each unit ends with a unit exam (review session plus exam) and has problem sets. Assumed 3 h per unit
  // (about 1 h exam, 1 h exam review, 1 h for the unit's problem sets); the 3 h timed exit test of the block is separate.
  var COMPANION_KEEP = { o1806: 3 };
  var LANE_OF = {
    rosen: 'M', ads: 'M', ross: 'M', strang: 'M', o1801: 'M', o1806: 'M', stat110: 'M',
    cph: 'P', cses: 'P', learncpp: 'P', mit6006: 'P', leetcode: 'P', codeforces: 'P', pyml: 'P', sklearn: 'P', sprint: 'P',
    o1802: 'M', o18650: 'M', wasser: 'M', gateoverflow: 'M', quantpz: 'M', pw: 'P'
  };
  var BOOK_LABEL = {
    rosen: 'Rosen', ads: 'Applied Discrete Structures', ross: 'Ross', strang: 'Strang', o1801: '18.01SC', o1806: '18.06SC', stat110: 'Stat 110',
    pyml: 'Kaggle', sklearn: 'scikit-learn', sprint: 'Sprint', cph: 'CPH', cses: 'CSES', learncpp: 'learncpp', mit6006: '6.006', leetcode: 'LeetCode', codeforces: 'Codeforces',
    o1802: '18.02SC', o18650: '18.650', wasser: 'Wasserman', pw: 'PW lectures', gateoverflow: 'GATE Overflow', quantpz: 'Quant puzzles'
  };
  // Defaults in the item's unit per hour of study (reading plus working through it), and planned
  // exercises per unit with minutes each. All flagged estimates. Rosen: your 9 pages in 3 h and
  // 10 pages in 4 h give 2.5-3 pages/h. Rosen rows count printed pages (8th edition, verified), so the rate is pages per hour.
  var RATES = {
    rosen: { perHour: 2.75, exPerUnit: 0.42, minPerEx: 8, basis: 'your 9 pages in 3 h and 10 pages in 4 h; about 25 exercises per 60 pages' },
    ads: { perHour: 0.125, exPerUnit: 0, minPerEx: 0, basis: 'assumed 8 h per chapter including exercises (ch 11 is 7 sections, ch 15 is 5; only the needed sections are read)' },
    ross: { perHour: 2.5, exPerUnit: 0.25, minPerEx: 10, basis: 'assumed from your Rosen rate, probability reading is slower per page' },
    strang: { perHour: 3, exPerUnit: 0.25, minPerEx: 8, basis: 'assumed from your Rosen rate' },
    o1801: { perHour: 0.15, exPerUnit: 0, minPerEx: 0, basis: 'assumed 6-7 h per OCW part including problem sets' },
    o1806: { perHour: 0.2, exPerUnit: 0, minPerEx: 0, basis: 'assumed 5 h per OCW session including problems' },
    stat110: { perHour: 0.4, exPerUnit: 0, minPerEx: 0, basis: 'assumed 2.5 h per lecture with strategic practice' },
    cph: { perHour: 3.5, exPerUnit: 0, minPerEx: 0, basis: 'assumed; dense pages, exercises counted in CSES' },
    cses: { perHour: 0.8, exPerUnit: 0, minPerEx: 0, basis: 'assumed 75 min per problem for a beginner' },
    learncpp: { perHour: 1.2, exPerUnit: 0, minPerEx: 0, basis: 'assumed 50 min per lesson with the quiz' },
    mit6006: { perHour: 0.1, exPerUnit: 0, minPerEx: 0, basis: 'assumed 10 h per problem set' },
    leetcode: { perHour: 0.7, exPerUnit: 0, minPerEx: 0, basis: 'assumed' },
    codeforces: { perHour: 0.5, exPerUnit: 0, minPerEx: 0, basis: 'assumed' },
    o18650: { perHour: 0.25, exPerUnit: 0, minPerEx: 0, basis: 'assumed 4 h per lecture including the problem sets; the paired Wasserman reading and exercises are inside those hours' }
  };
  ['pyml', 'sklearn', 'sprint'].forEach(function (id) {
    RATES[id] = { perHour: 1, exPerUnit: 0, minPerEx: 0, basis: 'estimate per row (books.js hoursPer)' };
  });
  // Topic rows are not counted by the engine; their blocks run on planned weeks. A neutral rate keeps rateFor total.
  ['o1802', 'pw', 'wasser', 'gateoverflow', 'quantpz'].forEach(function (id) {
    RATES[id] = { perHour: 1, exPerUnit: 0, minPerEx: 0, basis: 'not used: the block runs on its planned weeks' };
  });
  // Which content items feed which block (docs/02 sources). Items not listed run before the
  // anchored revision block as a tail, essential first.
  function range(prefix, a, b) { var r = []; for (var i = a; i <= b; i++) r.push(prefix + i); return r; }
  var BLOCK_ITEMS = {
    M1: ['rosen-1'],
    M2: ['o1801-u1', 'o1801-u2'],
    M3: ['o1801-u3', 'o1801-u4'],
    M4: range('rosen-', 2, 8),
    M5: ['ross-1', 'ross-2', 'ross-3', 'ross-4'].concat(range('stat110-', 1, 34)),
    M6: ['o1801-u5', 'ross-5', 'ross-6'],
    M7: ['strang-1', 'strang-2', 'strang-3', 'strang-4', 'o1806-u1'],
    M8: ['strang-5', 'strang-6', 'strang-7', 'o1806-u2', 'o1806-u3'],
    M9: ['ross-7', 'ross-8', 'ross-9'],
    M10: range('rosen-', 9, 13).concat(['ads-11', 'ads-15']),
    P1: ['learncpp-0', 'learncpp-1', 'learncpp-2', 'learncpp-3', 'learncpp-4', 'learncpp-5', 'learncpp-6', 'learncpp-o', 'learncpp-7', 'learncpp-8', 'cses-intro'],
    P2: ['cph-1', 'cph-2', 'cph-3', 'cph-4', 'cses-sorting'],
    P3: ['cph-5', 'cph-6', 'cph-8'],
    P4: ['cph-7', 'cses-dp'],
    P5: ['cph-11', 'cph-12', 'cph-13', 'cph-21', 'cph-22', 'cph-24', 'cses-graph', 'cses-math'],
    P6: ['cph-9', 'cph-10', 'cph-14', 'cph-15', 'cph-16', 'cph-17', 'cph-18', 'cses-range', 'cses-tree'].concat(range('mit6006-ps', 0, 8)),
    P10: range('leetcode-', 1, 18).concat(['codeforces', 'sprint-oa', 'sprint-mock']),
    P16: ['pyml-pandas', 'pyml-intro-ml', 'pyml-intermediate-ml', 'sklearn-logreg', 'sklearn-gbm', 'sklearn-tss'],
    M17: ['o18650-intro', 'o18650-param', 'o18650-mle', 'o18650-mom', 'o18650-ht', 'o18650-gof', 'o18650-reg', 'o18650-bayes', 'o18650-pca', 'o18650-glm']
  };
  // learncpp chapters for the order-book project (Projects, Stage 1). They stay in the Books view for ticking, but their hours
  // belong to the project hours, so the study lanes (and the GATE 2029 check) do not count them.
  var PROJECT_ITEMS = {};
  D.projects.learnItems.forEach(function (id) { PROJECT_ITEMS[id] = true; });
  // Rows with track: true are not counted by the pace engine: their block runs on its planned weeks.
  // This map says which block each one belongs to, so every syllabus row has a scheduled time.
  var TRACK_BLOCK = {};
  B.items.forEach(function (it) {
    var m = { o1802: 'M11', wasser: 'M17' }[it.book];
    if (m) TRACK_BLOCK[it.id] = m;
  });
  // PW lectures: one row per GATE subject, scheduled in that subject's block.
  var PW_BLOCK = { 'pw-DL': 'P8', 'pw-CO': 'P9', 'pw-PD': 'P6', 'pw-AL': 'P6', 'pw-TC': 'M13', 'pw-CD': 'M15', 'pw-OS': 'P11', 'pw-DB': 'P12', 'pw-CN': 'P12', 'pw-GA': 'M16' };
  Object.keys(PW_BLOCK).forEach(function (id) { TRACK_BLOCK[id] = PW_BLOCK[id]; });
  // Planned weeks of each PW subject inside a block that has no counted items (the block's weeks in data.js: P11 is 5 wk of OS,
  // P12 is 4 wk DBMS + 5 wk networks). Only used once you enter a lecture count (blockHours).
  var PW_WEEKS = { P8: { 'pw-DL': 4 }, P9: { 'pw-CO': 6 }, M13: { 'pw-TC': 5 }, M15: { 'pw-CD': 4 }, P11: { 'pw-OS': 5 }, P12: { 'pw-DB': 4, 'pw-CN': 5 } };
  ['M12', 'M12', 'M14', 'M14'].forEach(function (b, i) { TRACK_BLOCK['quantpz-' + (i + 1)] = b; });
  ['P6', 'P6', 'M10', 'M11', 'M13', 'M15', 'P8', 'P9', 'P11', 'P12', 'P12', 'M16'].forEach(function (b, i) { TRACK_BLOCK['gateoverflow-' + (i + 1)] = b; });
  // The built-in maps, kept as they were so the plan layer (state.plan) can rebuild BLOCK_ITEMS and TRACK_BLOCK from them.
  var BLOCK_ITEMS_BASE = {}, TRACK_BASE = {};
  Object.keys(BLOCK_ITEMS).forEach(function (k) { BLOCK_ITEMS_BASE[k] = BLOCK_ITEMS[k].slice(); });
  Object.keys(TRACK_BLOCK).forEach(function (k) { TRACK_BASE[k] = TRACK_BLOCK[k]; });
  // The main GATE attempt (settings.gateTarget, 2030 by default) decides the block list and which deadline the GATE blocks feed.
  function gateTarget(st) { return Number(st && st.gateTarget) === 2029 ? 2029 : 2030; }
  function gateIds(st) {
    var t = gateTarget(st);
    return { main: D.mainGate(t), practice: D.practiceGate(t), mainYear: t, practiceYear: t === 2029 ? 2030 : 2029 };
  }
  function blocksOf(st) { return PLAN.blocksFor(gateTarget(st)); }
  // One block by id (built-in or yours), from the plan last synced. Falls back to the built-in list.
  function blockDefOf(id) {
    var l = PLAN.blocksFor(2029).concat(PLAN.blocksFor(2030)), i;
    for (i = 0; i < l.length; i++) if (l[i].id === String(id)) return l[i];
    return D.blocks.filter(function (x) { return x.id === String(id); })[0];
  }
  var TAG_ORDER = { essential: 0, stretch: 1, optional: 2 };
  var SCOPES = { essential: ['essential'], core: ['essential', 'stretch'], all: ['essential', 'stretch', 'optional'] };

  function num(v, d) { var n = Number(v); return v !== '' && v !== null && v !== undefined && isFinite(n) ? n : d; }
  function sum(a) { var t = 0; a.forEach(function (x) { t += x; }); return t; }
  function round1(x) { return Math.round(x * 10) / 10; }
  // Mean of one numeric field over the entries that actually have it. Blank ('' / null / undefined / not a number) entries are skipped,
  // not counted as 0. null when no entry has a value. Used for fatigue and sleep averages (Study log, Review, weekly stats).
  function averageOf(list, key) {
    var vals = [];
    (list || []).forEach(function (x) {
      var v = x ? x[key] : undefined;
      if (v === '' || v === null || v === undefined || typeof v === 'boolean') return;
      var n = Number(v);
      if (isFinite(n)) vals.push(n);
    });
    return vals.length ? sum(vals) / vals.length : null;
  }
  function avg(a) { return a.length ? sum(a) / a.length : null; }
  function sd(a) {
    if (a.length < 2) return 0;
    var m = avg(a);
    return Math.sqrt(sum(a.map(function (x) { return (x - m) * (x - m); })) / (a.length - 1));
  }
  // Built once: books.js data does not change while the app runs.
  var ITEM_BY_ID = {};
  B.items.forEach(function (i) { ITEM_BY_ID[i.id] = i; });
  function itemById() { return ITEM_BY_ID; }
  function isCompanion(book) { return !!BOOKS_BY_ID[book] && BOOKS_BY_ID[book].role === 'companion' && !COMPANION_SOLE[book]; }
  // Human-readable name for an item id, e.g. 'Ross Ch 9 Additional Topics in Probability'. Unknown ids come back as-is.
  function itemLabel(id) {
    var it = itemById()[id];
    if (it && it.book === 'pw') return 'PW lectures: ' + it.title;
    return it ? BOOK_LABEL[it.book] + ' ' + it.title.replace(/\s*\(.*$/, '') : String(id);
  }
  // Up to `max` labels (default 5), then '+N more'.
  function itemLabels(ids, max) {
    var m = max === undefined ? 5 : max, names = ids.slice(0, m).map(itemLabel);
    return names.join(', ') + (ids.length > m ? ' +' + (ids.length - m) + ' more' : '');
  }
  // One definition of the risk counts shown in the sidebar, dashboard card and link. It counts the
  // merged rows (mergeRisks), so the number always equals the rows shown.
  // open = every risk except info notes; high = open risks of high severity; info = notes.
  function riskCounts(list) {
    list = mergeRisks(list);
    var open = list.filter(function (r) { return r.severity !== 'info'; });
    return { open: open.length, high: open.filter(function (r) { return r.severity === 'high'; }).length, info: list.length - open.length };
  }
  var BOOKS = {};
  B.books.forEach(function (b) { BOOKS[b.id] = b; });
  var BOOKS_BY_ID = BOOKS;

  /* ---------------- your own resources, goals, priorities, holiday weeks, test scores ---------------- */

  // state.customItems: [{id: 'cu1', title, unit: 'pages'|'lectures'|'exercises'|'problems', lane: 'M'|'P', priority, goals: [goal ids],
  // chapters: [{name, total}]}]. Each resource acts as a book and each chapter as a row, registered here so every engine function sees them.
  // Rows with no block are scheduled by the existing tail rule (after the lane's last movable block). Rates are assumed per unit.
  var CUSTOM_UNITS = ['pages', 'lectures', 'exercises', 'problems'];
  var CUSTOM_RATE = { pages: 3, lectures: 0.5, exercises: 0.4, problems: 0.7 };   // units per hour, assumed (flagged as an estimate)
  var GOAL_IDS = ['gate', 'quant', 'aiml', 'swe'];
  var PRIORITY_VALUES = ['essential', 'stretch', 'optional', 'skip'];
  var CUSTOM_SIG = '[]', CUSTOM = { books: [], items: [] };

  function cleanCustomItem(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    var id = String(raw.id || ''), title = String(raw.title || '').trim().slice(0, 80);
    if (!/^cu\d+$/.test(id) || !title || CUSTOM_UNITS.indexOf(raw.unit) < 0) return null;
    var chapters = (Array.isArray(raw.chapters) ? raw.chapters : []).map(function (c) {
      var t = Number(c && c.total), n = String((c && c.name) || '').trim().slice(0, 100);
      return n && isFinite(t) && t > 0 && t <= 100000 ? { name: n, total: t } : null;
    }).filter(Boolean).slice(0, 60);
    if (!chapters.length) return null;
    var goals = (Array.isArray(raw.goals) ? raw.goals : []).filter(function (g, i, a) { return GOAL_IDS.indexOf(g) >= 0 && a.indexOf(g) === i; });
    return { id: id, title: title, unit: raw.unit, lane: raw.lane === 'P' ? 'P' : 'M', priority: ['essential', 'stretch', 'optional'].indexOf(raw.priority) >= 0 ? raw.priority : 'stretch', goals: goals, chapters: chapters };
  }
  function nextCustomId(list) {
    var n = 0;
    (list || []).forEach(function (r) { var m = /^cu(\d+)$/.exec(String(r && r.id)); if (m && Number(m[1]) > n) n = Number(m[1]); });
    return 'cu' + (n + 1);
  }
  // Register the user's own resources (idempotent: nothing is rebuilt while customItems is unchanged). Returns {books, items}.
  function syncCustomBase(state) {
    var list = (state && Array.isArray(state.customItems)) ? state.customItems : [];
    var sig = JSON.stringify(list);
    if (sig === CUSTOM_SIG) return CUSTOM;
    CUSTOM.items.forEach(function (i) { delete ITEM_BY_ID[i.id]; });
    CUSTOM.books.forEach(function (b) { delete BOOKS[b.id]; delete LANE_OF[b.id]; delete BOOK_LABEL[b.id]; delete RATES[b.id]; });
    var books = [], items = [];
    list.map(cleanCustomItem).filter(Boolean).forEach(function (r) {
      var rows = r.chapters.map(function (c, i) {
        return { id: r.id + '-' + (i + 1), book: r.id, key: String(i + 1), title: c.name, unit: r.unit, total: c.total, pageStart: null, pageEnd: null,
          tag: r.priority, tagReason: 'Your own resource.', verified: false, source: '', note: 'Added by you. The hours use a plan estimate until you log sessions.', skip: false, track: false,
          topics: [], topicsVerified: true, atomic: true, topicsSource: '', goals: r.goals.slice(), custom: true };
      });
      var b = { id: r.id, title: r.title, author: 'You', edition: 'your own resource', unit: r.unit, pageStart: null, pageEnd: null, role: 'practice', verified: false, source: '', topicsSource: '',
        topicsVerified: true, note: 'Added by you. Hours use an assumed rate (' + CUSTOM_RATE[r.unit] + ' ' + r.unit + ' per hour) until you log sessions.', caution: '', rowWord: 'chapters', custom: true, lane: r.lane,
        total: rows.reduce(function (a, x) { return a + x.total; }, 0) };
      books.push(b); BOOKS[b.id] = b; LANE_OF[b.id] = r.lane; BOOK_LABEL[b.id] = r.title;
      RATES[b.id] = { perHour: CUSTOM_RATE[r.unit], exPerUnit: 0, minPerEx: 0, basis: 'assumed for your own resource' };
      rows.forEach(function (x) { items.push(x); ITEM_BY_ID[x.id] = x; });
    });
    CUSTOM = { books: books, items: items }; CUSTOM_SIG = sig;
    return CUSTOM;
  }
  // The plan layer (state.plan, plan.js): your added, edited, moved and deleted books, chapters, parts. PLAN is the effective plan; with an empty
  // overlay it is the built-in plan plus your older own resources, exactly as before. It is rebuilt only when the overlay (or those resources) change.
  var PLAN_SIG = null, PLAN_OWN = { books: [], items: [] };
  var PLAN = { empty: true, items: B.items, books: B.books, blocksFor: function (t) { return D.blocksFor(t); }, shiftWeeks: 0, blockItems: BLOCK_ITEMS, trackBlock: TRACK_BLOCK, bookOrder: null, topicOrder: {}, overlay: null, version: 0 };
  function replaceKeys(target, src) { Object.keys(target).forEach(function (k) { delete target[k]; }); Object.keys(src).forEach(function (k) { target[k] = src[k]; }); }
  function syncPlan(state) {
    var ov = state && state.plan ? state.plan : null, sig = (ov ? PL.signature(ov) : '') + '|' + CUSTOM_SIG;
    if (sig === PLAN_SIG) return PLAN;
    var oldVersion = PLAN.version;
    var baseItems = B.items.concat(CUSTOM.items), baseBooks = B.books.concat(CUSTOM.books);
    var eff = PL.effectivePlan(D, { books: baseBooks, items: baseItems }, ov, { blockItems: BLOCK_ITEMS_BASE, trackBlock: TRACK_BASE, project: PROJECT_ITEMS });
    PLAN_OWN.items.forEach(function (i) { delete ITEM_BY_ID[i.id]; });
    PLAN_OWN.books.forEach(function (b) { delete LANE_OF[b.id]; delete BOOK_LABEL[b.id]; delete RATES[b.id]; });
    // registries: every effective row and book, in place (other code holds these objects)
    replaceKeys(ITEM_BY_ID, {}); eff.items.forEach(function (i) { ITEM_BY_ID[i.id] = i; });
    var bk = {}; eff.books.forEach(function (b) { bk[b.id] = b; }); replaceKeys(BOOKS, bk);
    var ownB = eff.empty ? [] : eff.books.filter(function (b) { return b.own; });
    ownB.forEach(function (b) { LANE_OF[b.id] = b.lane; BOOK_LABEL[b.id] = b.title; RATES[b.id] = { perHour: CUSTOM_RATE[b.unit] || 1, exPerUnit: 0, minPerEx: 0, basis: 'assumed for your own resource' }; });
    // renamed or re-laned built-in books; anything not renamed gets its built-in label back
    Object.keys(BOOK_LABEL_BASE).forEach(function (k) { BOOK_LABEL[k] = BOOK_LABEL_BASE[k]; if (LANE_OF_BASE[k]) LANE_OF[k] = LANE_OF_BASE[k]; });
    if (!eff.empty) eff.books.forEach(function (b) { if (!b.own && BASE_TITLE[b.id] !== undefined) { if (b.title !== BASE_TITLE[b.id]) BOOK_LABEL[b.id] = b.title; if (b.lane) LANE_OF[b.id] = b.lane; } });
    if (!eff.empty) eff.books.forEach(function (b) { if (!b.own) { if (b.lane) LANE_OF[b.id] = b.lane; BOOK_LABEL[b.id] = BOOK_LABEL[b.id] && BOOK_LABEL_BASE[b.id] === BOOK_LABEL[b.id] && b.title === BASE_TITLE[b.id] ? BOOK_LABEL[b.id] : (b.title !== BASE_TITLE[b.id] ? b.title : BOOK_LABEL[b.id]); } });
    PLAN_OWN = { items: eff.empty ? [] : eff.items.filter(function (i) { return i.own; }), books: ownB };
    replaceKeys(BLOCK_ITEMS, eff.blockItems); replaceKeys(TRACK_BLOCK, eff.trackBlock);
    eff.version = oldVersion + 1; PLAN = eff; PLAN_SIG = sig;
    return PLAN;
  }
  var BOOK_LABEL_BASE = {}, BASE_TITLE = {}, LANE_OF_BASE = {};
  Object.keys(LANE_OF).forEach(function (k) { LANE_OF_BASE[k] = LANE_OF[k]; });
  Object.keys(BOOK_LABEL).forEach(function (k) { BOOK_LABEL_BASE[k] = BOOK_LABEL[k]; });
  B.books.forEach(function (b) { BASE_TITLE[b.id] = b.title; });
  function syncCustom(state) { var c = syncCustomBase(state); syncPlan(state); return c; }
  function planOf(state) { syncCustom(state); return PLAN; }
  // Built-in rows plus the user's own, in plan order (own rows last).
  function allItems(state) { syncCustom(state); return PLAN.items; }
  function customBooks(state) { syncCustom(state); return PLAN.books.filter(function (b) { return b.custom; }); }
  // Remove one own resource. Its logs keep their hours (the item link is cleared); its progress, topics and the resource itself go to
  // state.archived.entries so nothing is lost. Returns a new partial state {customItems, logs, progress, topics, customTopics, priorities, archived}.
  function removeCustomItem(state, id) {
    var rec = (state.customItems || []).filter(function (r) { return r.id === id; })[0];
    if (!rec) return null;
    var pre = id + '-', arch = { entries: ((state.archived && state.archived.entries) || []).slice(), moved: ((state.archived && state.archived.moved) || []).slice() };
    function mine(k) { return String(k).indexOf(pre) === 0; }
    var progress = Object.assign({}, state.progress || {}), topics = Object.assign({}, state.topics || {}), ct = Object.assign({}, state.customTopics || {}), pri = Object.assign({}, state.priorities || {});
    Object.keys(progress).forEach(function (k) { if (mine(k)) { arch.entries.push({ kind: 'progress', id: k, data: JSON.parse(JSON.stringify(progress[k])) }); delete progress[k]; } });
    Object.keys(topics).forEach(function (k) { if (mine(k)) { arch.entries.push({ kind: 'topic', id: k, data: JSON.parse(JSON.stringify(topics[k])) }); delete topics[k]; } });
    Object.keys(ct).forEach(function (k) { if (mine(k)) delete ct[k]; });
    Object.keys(pri).forEach(function (k) { if (mine(k)) delete pri[k]; });
    var logs = (state.logs || []).map(function (l) {
      if (!l || !mine(l.itemId)) return l;
      var c = Object.assign({}, l); c.fromItem = c.fromItem || c.itemId; delete c.itemId; return c;
    });
    arch.entries.push({ kind: 'customItem', id: id, data: JSON.parse(JSON.stringify(rec)) });
    return { customItems: state.customItems.filter(function (r) { return r.id !== id; }), logs: logs, progress: progress, topics: topics, customTopics: ct, priorities: pri, archived: arch };
  }

  // Goals: settings.goals {gate, quant, aiml, swe}, all on unless set to false. An item whose goal tags are all off is not needed.
  function goalsOn(st) {
    var g = (st && st.goals) || {}, out = {};
    GOAL_IDS.forEach(function (k) { out[k] = g[k] !== false; });
    return out;
  }
  function goalOffItem(it, on) { return !!it.goals && it.goals.length > 0 && it.goals.every(function (g) { return on[g] === false; }); }
  function gateOn(st) { return goalsOn(st).gate; }
  function deadlineGoal(id) { var d = D.deadlines.filter(function (x) { return x.id === id; })[0]; return d && d.goal ? d.goal : ''; }
  // A fixed deadline tied to a goal that is switched off (data.deadlines[].goal) is hidden from lists, margins and risks.
  function deadlineHidden(st, id) { var g = deadlineGoal(id); return !!g && goalsOn(st)[g] === false; }

  // Priority overrides: state.priorities {itemId: {tag: 'essential'|'stretch'|'optional'|'skip', reason}}. The original tag stays in books.js.
  // Setting the original tag again removes the override. Skip needs a short reason. Returns {ok, priorities} or {ok: false, error}.
  function setPriority(state, itemId, tag, reason) {
    var it = itemById()[itemId], pri = Object.assign({}, state.priorities || {});
    if (!it) return { ok: false, error: 'Unknown chapter.' };
    if (PRIORITY_VALUES.indexOf(tag) < 0) return { ok: false, error: 'Choose Essential, Stretch, Optional or Skip.' };
    var why = String(reason || '').trim().slice(0, 200);
    if (tag === 'skip' && !why) return { ok: false, error: 'Say in a few words why you skip it.' };
    if (tag === it.tag && !(it.skip && tag !== 'skip')) delete pri[itemId];
    else pri[itemId] = tag === 'skip' ? { tag: tag, reason: why } : { tag: tag, reason: why };
    return { ok: true, priorities: pri };
  }
  function resetPriority(state, itemId) {
    var pri = Object.assign({}, state.priorities || {});
    delete pri[itemId];
    return pri;
  }

  // Holiday weeks: settings.holidayWeeks [{start: Monday iso, label}], Monday to Sunday. They use settings.capacity.holiday hours (default 35).
  function holidayHours(st) {
    var n = Number(st && st.capacity ? st.capacity.holiday : NaN);
    return isFinite(n) && n > 0 ? n : 35;
  }
  function weekIsHoliday(settings, mon) {
    return !weekIsExam(settings, mon) && ((settings && settings.holidayWeeks) || []).some(function (w) { return w && w.start === mon; });
  }
  function addHolidayWeek(list, iso, opts) {
    if (!S.isISO(iso)) return (list || []).slice();
    var start = mondayOf(iso), out = (list || []).filter(function (w) { return w.start !== start; });
    out.push({ start: start, label: String((opts && opts.label) || '') });
    out.sort(function (a, b) { return a.start < b.start ? -1 : 1; });
    return out;
  }
  function removeHolidayWeek(list, start) { return (list || []).filter(function (w) { return w.start !== start; }); }
  // Exam weeks and holiday weeks are not term weeks: they stay out of the weekly-hours average.
  function weekIsOff(settings, mon) { return weekIsExam(settings, mon) || weekIsHoliday(settings, mon); }

  // Test scores: state.testScores [{id, date, kind: 'exit'|'mock', blockId (exit), label (mock), score 0-100, note}]. A score at or above the block's
  // exitMin (data.js) ticks its exit test by itself; the manual tick stays as an override. Mock scores also feed the mock % chart.
  function exitMinOf(blockId) {
    var b = blockDefOf(blockId);
    return b && typeof b.exitMin === 'number' ? b.exitMin : null;
  }
  function testScoresOf(state) {
    return ((state && state.testScores) || []).filter(function (t) { return t && S.isISO(t.date) && isFinite(Number(t.score)); });
  }
  function bestScore(state, blockId) {
    var v = testScoresOf(state).filter(function (t) { return t.kind === 'exit' && t.blockId === blockId; }).map(function (t) { return Number(t.score); });
    return v.length ? Math.max.apply(null, v) : null;
  }
  function scorePassed(state, blockId) {
    var min = exitMinOf(blockId), best = bestScore(state, blockId);
    return min !== null && best !== null && best >= min;
  }
  // Newest score for a block (by date), or null.
  function latestScore(state, blockId) {
    var l = testScoresOf(state).filter(function (t) { return t.kind === 'exit' && t.blockId === blockId; }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; }).pop();
    return l ? Number(l.score) : null;
  }
  function addTestScore(state, input) {
    var e = input || {}, score = Number(e.score);
    if (!S.isISO(e.date)) return { ok: false, error: 'Enter a valid date.' };
    if (e.score === '' || e.score === null || e.score === undefined || !isFinite(score) || score < 0 || score > 100) return { ok: false, error: 'The score is a percentage from 0 to 100.' };
    var entry = { id: '', date: e.date, kind: e.kind === 'mock' ? 'mock' : 'exit', score: score, note: String(e.note || '').trim().slice(0, 200) };
    if (entry.kind === 'exit') {
      if (exitMinOf(String(e.blockId)) === null) return { ok: false, error: 'Choose a test from the list.' };
      entry.blockId = String(e.blockId);
    } else entry.label = String(e.label || 'Mock test').trim().slice(0, 80) || 'Mock test';
    var list = (state.testScores || []).slice(), n = list.length + 1, ids = {};
    list.forEach(function (t) { ids[t.id] = true; });
    entry.id = 'T' + e.date + '-' + n; while (ids[entry.id]) entry.id = 'T' + e.date + '-' + (++n);
    return { ok: true, entry: entry, state: Object.assign({}, state, { testScores: list.concat([entry]) }), passed: entry.kind === 'exit' ? entry.score >= exitMinOf(entry.blockId) : null };
  }
  // The Metrics series of one kind ('cf', 'zetamac', 'mock') sorted by date. Mock includes the mock tests logged in Log session.
  function metricSeries(state, kind) {
    var out = ((state && state.metrics) || []).filter(function (x) { return x && x.kind === kind && S.isISO(x.date) && isFinite(Number(x.value)); })
      .map(function (x) { return { id: x.id, date: x.date, value: Number(x.value), note: x.note || '', source: 'metric', ref: x }; });
    if (kind === 'mock') testScoresOf(state).filter(function (t) { return t.kind === 'mock'; }).forEach(function (t) {
      out.push({ id: t.id, date: t.date, value: Number(t.score), note: (t.label || 'Mock test') + (t.note ? ': ' + t.note : ''), source: 'test', ref: t });
    });
    return out.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
  }

  // The estimate that replaces the book rate for a row with a fixed hours-per-unit (books.js hoursPer).
  function fixedRate(it) {
    return { book: it.book, perHour: 1 / it.hoursPer, defaultRate: 1 / it.hoursPer, logRate: null, sessions: 0, weight: 0, estimate: true, exPerUnit: 0, minPerEx: 0, basis: 'estimate: ' + it.hoursPer + ' h per ' + String(it.unit).replace(/s$/, '') };
  }
  function rateOfItem(state, it, today) { return it.hoursPer ? fixedRate(it) : rateFor(state, it.book, today); }

  /* ---------------- exam weeks ---------------- */

  function mondayOf(iso) { return S.weekStart(iso); }

  // Add the Monday-Sunday week holding `iso`. opts: {buffer: bool, label}. Returns a new list.
  function addExamWeek(list, iso, opts) {
    if (!S.isISO(iso)) return (list || []).slice();
    var start = mondayOf(iso), o = opts || {};
    var out = (list || []).filter(function (w) { return w.start !== start; });
    out.push({ start: start, buffer: !!o.buffer, label: String(o.label || '') });
    out.sort(function (a, b) { return a.start < b.start ? -1 : 1; });
    return out;
  }
  function removeExamWeek(list, start) {
    return (list || []).filter(function (w) { return w.start !== start; });
  }
  // Exam weeks as busy periods: Monday to Sunday, plus 7 buffer days when asked.
  function examBusy(settings) {
    return ((settings && settings.examWeeks) || []).filter(function (w) { return w && S.isISO(w.start); }).map(function (w) {
      return { start: w.start, end: S.addDays(w.start, w.buffer ? 13 : 6), label: w.label || 'Exam week' };
    });
  }
  // Busy periods the scheduler uses: your own real periods (estimates are ignored) plus exam weeks.
  function allBusy(settings) {
    var own = ((settings && settings.busyPeriods) || []).filter(function (p) { return p && !p.estimate; });
    return own.concat(examBusy(settings));
  }
  // First day of the sem 5 end-semester exams, the day the 1 Sep 2028 checkpoint compares against.
  // Entered: settings.sem5EndSems, else the first exam week starting on or after 2028-11-01.
  // Otherwise the reference estimate 2028-11-27, flagged as assumed.
  function checkpointDate(settings) {
    var st = settings || {};
    if (S.isISO(st.sem5EndSems)) return { date: st.sem5EndSems, source: 'entered', assumed: false };
    var wk = ((st.examWeeks) || []).filter(function (w) { return w.start >= '2028-11-01' && w.start <= '2029-01-15'; })[0];
    if (wk) return { date: wk.start, source: 'exam week', assumed: false };
    return { date: '2028-11-27', source: 'assumed reference estimate, enter your exam weeks', assumed: true };
  }

  /* ---------------- logs, rates, items ---------------- */

  // Pages per chapter for rows counted in chapters: the pages you entered, else the book's assumed size.
  function pagesPerChapter(item, p) {
    var r = RATES[item.book];
    if (p && num(p.pageStart, null) !== null && num(p.pageEnd, null) !== null && p.pageEnd >= p.pageStart) return p.pageEnd - p.pageStart + 1;
    return (r && r.pagesPerUnit) || 50;
  }

  function logUnits(entry, item, ppc) {
    if (!entry || entry.itemId !== item.id) return 0;
    switch (item.unit) {
      case 'pages': return num(entry.pages, 0);
      case 'chapters': return num(entry.chapters, 0) + num(entry.pages, 0) / (ppc || 50);
      case 'lectures': return num(entry.lectures, 0);
      case 'problems': return num(entry.problems, 0);
      case 'exercises': return num(entry.exercises, 0);
      default: return 0;
    }
  }

  // Effective total: your edit, else the verified total, else an equal share of what the book total
  // leaves after the known chapters (flagged assumed), else null (excluded from projections).
  function totalsFor(state) {
    var prog = state.progress || {}, out = {}, byBook = {}, all = allItems(state);
    all.forEach(function (it) {
      var p = prog[it.id] || {}, t = null, assumed = false, ps = it.pageStart, pe = it.pageEnd;
      if (it.unit === 'pages' && num(p.pageStart, null) !== null && num(p.pageEnd, null) !== null && p.pageEnd >= p.pageStart) {
        ps = p.pageStart; pe = p.pageEnd; t = pe - ps + 1;
      } else if (num(p.total, 0) > 0 && it.unit !== 'chapters') t = Number(p.total);
      else if (it.total !== null) t = it.total;
      out[it.id] = { total: t, assumed: false, pageStart: ps, pageEnd: pe };
      if (t === null) (byBook[it.book] = byBook[it.book] || []).push(it.id);
    });
    Object.keys(byBook).forEach(function (book) {
      var b = BOOKS[book], ids = byBook[book];
      if (!b || b.total === null || b.unit !== 'pages') return;
      var known = 0;
      all.forEach(function (it) { if (it.book === book && out[it.id].total !== null) known += out[it.id].total; });
      var share = Math.max(0, b.total - known) / ids.length;
      ids.forEach(function (id) { out[id].total = Math.round(share * 10) / 10; out[id].assumed = true; });
    });
    return out;
  }

  // Blended rate for a book: weight = min(1, sessions / N); default fades into your own logs.
  function rateFor(state, book, today) {
    var r = RATES[book] || { perHour: 1, exPerUnit: 0, minPerEx: 0, basis: 'generic' };
    var def = r.perHour, units = 0, hours = 0, sessions = 0;
    var its = allItems(state).filter(function (i) { return i.book === book; });
    (state.logs || []).forEach(function (l) {
      if (!l || !S.isISO(l.date) || l.date > today || !(num(l.hours, 0) > 0)) return;
      var it = its.filter(function (i) { return i.id === l.itemId; })[0];
      if (!it) return;
      var u = logUnits(l, it, pagesPerChapter(it, null));
      if (u > 0) { units += u; hours += Number(l.hours); sessions++; }
    });
    var logRate = hours > 0 ? units / hours : null;
    var w = Math.min(1, sessions / K.fullWeightSessions);
    // Chapters are stored per chapter: convert the pages/hour default.
    var d = r.pagesPerUnit ? def / r.pagesPerUnit : def;
    var perHour = logRate === null ? d : w * logRate + (1 - w) * d;
    return {
      book: book, perHour: perHour, defaultRate: d, logRate: logRate, sessions: sessions, weight: w,
      estimate: w < 1, exPerUnit: r.exPerUnit || 0, minPerEx: r.minPerEx || 0, basis: r.basis
    };
  }

  /* ---------------- topics and chapter progress ---------------- */

  // The topics of one chapter row with their state. Official topics come from books.js, yours from state.customTopics.
  // A chapter marked finished (progress.doneDate) counts every topic as ticked. state.topics[id] = {done: iso, skip: bool, reason}.
  // Returns [{id, key, title, tag, priority, official, skip, reason, done, doneDate}].
  function topicList(state, itemId) {
    syncCustom(state);
    var it = itemById()[itemId], st = (state && state.topics) || {}, p = ((state && state.progress) || {})[itemId] || {};
    var marked = !!p.doneDate, out = [];
    function row(t, official) {
      var s = st[t.id] || {};
      var skip = typeof s.skip === 'boolean' ? s.skip : !!t.skip;
      out.push({
        id: t.id, key: t.key || '', title: t.title, tag: t.tag, priority: PRIORITY_NAME[t.tag], official: official, skip: skip,
        reason: skip ? (s.reason || t.reason || '') : '', done: !skip && (!!s.done || marked), doneDate: S.isISO(s.done) ? s.done : ''
      });
    }
    ((it && it.topics) || []).forEach(function (t) { row(t, true); });
    (((state && state.customTopics) || {})[itemId] || []).forEach(function (t) { row({ id: t.id, key: '', title: t.title, tag: it ? it.tag : 'essential', skip: false, reason: '' }, false); });
    var ord = PLAN.topicOrder && PLAN.topicOrder[itemId];
    if (ord && ord.length) {
      var pos = {}; ord.forEach(function (id, i) { pos[id] = i; });
      out = out.map(function (t, i) { return { t: t, i: i }; }).sort(function (a, b) {
        var x = pos[a.t.id], y = pos[b.t.id];
        return x === undefined && y === undefined ? a.i - b.i : x === undefined ? 1 : y === undefined ? -1 : x - y;
      }).map(function (z) { return z.t; });
    }
    return out;
  }

  // Chapter progress, one rule. fraction = the larger of: topics ticked / topics needed, work done / total (pages, lectures,
  // problems or chapters, from your entered amount plus logged sessions), and 1 when the chapter is marked finished.
  // Every number shown for the chapter (percent, status, topics x of y, pages) comes from this.
  function chapterFraction(workDone, total, topics, marked) {
    var needed = topics.filter(function (t) { return !t.skip; });
    var ticked = needed.filter(function (t) { return t.done; }).length;
    var workFrac = total ? Math.min(1, workDone / total) : 0;
    var topicFrac = needed.length ? ticked / needed.length : 0;
    var frac = Math.max(workFrac, topicFrac, marked ? 1 : 0);
    return { frac: frac, workFrac: workFrac, topicFrac: topicFrac, topicsNeeded: needed.length, topicsDone: ticked };
  }

  // Items in plan order with totals, progress, remaining effort and inclusion by scope.
  function itemList(state, today, opts) {
    var o = opts || {}, st = state.settings || {};
    var scope = SCOPES[o.scope || st.scope] ? (o.scope || st.scope) : 'core';
    var tags = SCOPES[scope], excl = o.exclude || {};
    var totals = totalsFor(state), prog = state.progress || {}, rates = {}, logsOf = {};
    (state.logs || []).forEach(function (l) { if (l && l.itemId) (logsOf[l.itemId] = logsOf[l.itemId] || []).push(l); });
    var on = goalsOn(st), pri = state.priorities || {};
    return allItems(state).map(function (it) {
      var tt = totals[it.id], p = prog[it.id] || {};
      var rate = it.hoursPer ? fixedRate(it) : (rates[it.book] || (rates[it.book] = rateFor(state, it.book, today)));
      var ov = pri[it.id] && PRIORITY_VALUES.indexOf(pri[it.id].tag) >= 0 ? pri[it.id] : null;
      var userSkip = !!ov && ov.tag === 'skip', effTag = ov && !userSkip ? ov.tag : it.tag, goalOff = goalOffItem(it, on);
      var ppc = pagesPerChapter(it, p);
      var base = it.unit === 'pages' ? num(p.pagesRead, 0) : num(p.unitsDone, 0);
      var logged = 0, exLogged = 0, loggedPages = 0;
      (logsOf[it.id] || []).forEach(function (l) {
        if (S.isISO(l.date) && l.date <= today) { logged += logUnits(l, it, ppc); exLogged += num(l.exercises, 0); loggedPages += num(l.pages, 0); }
      });
      var total = tt.total, marked = !!p.doneDate;
      var topics = topicList(state, it.id);
      var cf = chapterFraction(base + logged, total, topics, marked);
      var done = total === null ? base + logged : cf.frac * total;
      var frac = total ? done / total : (!cf.topicsNeeded ? (marked ? 1 : 0) : cf.frac);
      var exPlanned = total ? total * rate.exPerUnit : 0;
      var exDone = num(p.exercisesDone, 0) + (it.unit === 'exercises' ? 0 : exLogged);
      var exRem = Math.max(0, exPlanned - Math.max(exDone, exPlanned * frac));
      var remaining = total === null ? null : Math.max(0, total - done);
      var effort = remaining === null ? 0 : remaining / rate.perHour + exRem * rate.minPerEx / 60;
      var effortTotal = total === null ? 0 : total / rate.perHour + exPlanned * rate.minPerEx / 60;
      var finished = total === null && !cf.topicsNeeded ? marked : cf.frac >= 1;
      var frac2 = finished ? 1 : cf.frac, fullEffort = effort, companion = isCompanion(it.book), removed = 0;
      if (companion) {
        // Only the problem sets and unit exams remain, and only for the part not yet done.
        var keepAll = total === null ? 0 : (COMPANION_KEEP[it.book] || 0);
        effort = keepAll * (1 - frac2); effortTotal = keepAll; removed = Math.max(0, fullEffort - effort);
      }
      var inc = !it.track && !PROJECT_ITEMS[it.id] && tags.indexOf(effTag) >= 0 && !excl[it.id] && total !== null && !goalOff && !userSkip;
      var score = num(p.mastery, null), carried = S.isISO(p.carry);
      var low = score !== null && score < D.masteryThresholds.revise;
      return {
        id: it.id, book: it.book, lane: LANE_OF[it.book], title: it.title, unit: it.unit, tag: effTag, defaultTag: it.tag, override: ov ? ov.tag : '', overrideReason: ov ? (ov.reason || '') : '', goalOff: goalOff, userSkip: userSkip,
        verified: it.verified, total: total, assumedTotal: tt.assumed, pageStart: tt.pageStart, pageEnd: tt.pageEnd,
        done: done, remaining: remaining, exPlanned: exPlanned, exRemaining: exRem, perHour: rate.perHour,
        rateEstimate: rate.estimate, effortHours: effort, effortTotal: effortTotal, fullEffortHours: fullEffort, companion: companion, removedHours: removed,
        mastery: score, weak: typeof p.weak === 'string' ? p.weak : '', carried: carried, carryDate: carried ? p.carry : '',
        revisionHours: inc && low && !carried ? K.revisionShare * effortTotal : 0,
        included: inc, excludedUnknown: total === null && !it.track && !PROJECT_ITEMS[it.id] && !goalOff && !userSkip, project: !!PROJECT_ITEMS[it.id],
        goals: it.goals || [], skip: ov ? userSkip : !!it.skip, track: !!it.track, finished: finished, custom: !!it.custom,
        frac: frac2, pct: Math.round(100 * frac2),
        workFrac: cf.workFrac, topicFrac: cf.topicFrac, topicsNeeded: cf.topicsNeeded, topicsDone: cf.topicsDone, marked: marked,
        entered: base, logged: logged, loggedPages: loggedPages, exDone: exDone, exEntered: num(p.exercisesDone, 0), pagesPerChapter: it.unit === 'chapters' ? ppc : null
      };
    });
  }

  // GATE 2027 CS syllabus view: every official topic with where it is studied and its progress, read from the same chapter
  // and topic rows (nothing is stored twice). A topic mapped to a whole chapter counts that chapter's fraction; a topic mapped
  // to one section counts 1 when that section is ticked. Progress = mean over the mapped rows that are needed.
  function gateTopics(state, today, opts) {
    var items = (opts && opts.items) || itemList(state, today, {}), by = {}, lists = {};
    items.forEach(function (i) { by[i.id] = i; });
    function list(id) { return lists[id] || (lists[id] = topicList(state, id)); }
    return A1gate().sections.map(function (sec) {
      var topics = sec.topics.map(function (t) {
        var where = [], fr = [];
        t.map.forEach(function (ref) {
          var parts = ref.split(':'), it = by[parts[0]];
          if (!it) return;
          var f, name;
          if (parts[1]) {
            var tp = list(parts[0]).filter(function (x) { return x.key === parts[1]; })[0];
            if (!tp) return;
            name = parts[1].indexOf('.') > 0 ? BOOK_LABEL[it.book] + ' ' + parts[1] + ' ' + tp.title : itemLabel(it.id) + ': ' + tp.title;
            if (tp.skip) { where.push({ ref: ref, name: name, pct: 0, skip: true }); return; }
            f = tp.done ? 1 : 0;
          } else { f = it.frac; name = itemLabel(it.id); }
          where.push({ ref: ref, name: name, pct: Math.round(100 * f), skip: false });
          fr.push(f);
        });
        var frac = fr.length ? avg(fr) : 0;
        return { id: t.id, area: t.area, title: t.title, where: where, frac: frac, pct: Math.round(100 * frac), done: fr.length > 0 && fr.every(function (f) { return f >= 1; }) };
      });
      var n = topics.length, d = topics.filter(function (t) { return t.done; }).length;
      return { id: sec.id, title: sec.title, topics: topics, done: d, count: n, pct: n ? Math.round(avg(topics.map(function (t) { return t.frac; })) * 100) : 0 };
    });
  }
  function A1gate() { return (typeof require === 'function' && typeof module !== 'undefined') ? require('./gate.js') : A1.gate; }


  /* ---------------- ticking topics, your own topics ---------------- */

  // Tick or untick one topic. A chapter marked finished counts every topic as ticked; unticking one topic then ticks the
  // others by hand and drops the finished mark, so the chapter percentage stays honest. Returns new {topics, progress}.
  function setTopicDone(state, itemId, topicId, isDone, date) {
    var topics = Object.assign({}, state.topics || {}), progress = Object.assign({}, state.progress || {});
    var p = progress[itemId];
    if (p && p.doneDate && !isDone) {
      topicList(state, itemId).forEach(function (t) {
        if (t.skip || t.id === topicId) return;
        var cur = topics[t.id] || {};
        topics[t.id] = Object.assign({}, cur, { done: S.isISO(cur.done) ? cur.done : p.doneDate });
      });
      progress[itemId] = Object.assign({}, p, { doneDate: '' });
    }
    topics[topicId] = Object.assign({}, topics[topicId], { done: isDone ? date : '' });
    return { topics: topics, progress: progress };
  }

  // Mark a topic as not needed (with a reason) or needed again. Returns the new topics map.
  function setTopicSkip(state, topicId, skip, reason) {
    var topics = Object.assign({}, state.topics || {});
    topics[topicId] = Object.assign({}, topics[topicId], { skip: !!skip, reason: skip ? String(reason || '').trim().slice(0, 200) : '' });
    return topics;
  }

  // Your own topics for a chapter (kept in state.customTopics). Returns the new map or null when the title is empty.
  function addCustomTopic(state, itemId, title) {
    var t = String(title || '').trim().slice(0, 150);
    if (!t) return null;
    var all = Object.assign({}, state.customTopics || {}), list = (all[itemId] || []).slice(), n = 0;
    list.forEach(function (x) { var m = /:(\d+)$/.exec(x.id); if (m) n = Math.max(n, Number(m[1])); });
    list.push({ id: 'u:' + itemId + ':' + (n + 1), title: t });
    all[itemId] = list;
    return all;
  }
  function renameCustomTopic(state, itemId, topicId, title) {
    var t = String(title || '').trim().slice(0, 150);
    if (!t) return null;
    var all = Object.assign({}, state.customTopics || {});
    all[itemId] = (all[itemId] || []).map(function (x) { return x.id === topicId ? { id: x.id, title: t } : x; });
    return all;
  }
  // Removes the topic and its tick.
  function removeCustomTopic(state, itemId, topicId) {
    var all = Object.assign({}, state.customTopics || {}), topics = Object.assign({}, state.topics || {});
    all[itemId] = (all[itemId] || []).filter(function (x) { return x.id !== topicId; });
    if (!all[itemId].length) delete all[itemId];
    delete topics[topicId];
    return { customTopics: all, topics: topics };
  }

  /* ---------------- weekly hours and bands ---------------- */

  function weekIsExam(settings, mon) {
    var n = 0, busy = allBusy(settings);
    for (var i = 0; i < 7; i++) {
      var d = S.addDays(mon, i);
      if (busy.some(function (p) { return p.start <= d && d <= p.end; })) n++;
    }
    return n >= 4;
  }

  function weekStats(state, mon) {
    var end = S.addDays(mon, 6), h = 0, hh = 0, sl = [], fa = [], n = 0;
    (state.logs || []).forEach(function (l) {
      if (!l || !S.isISO(l.date) || l.date < mon || l.date > end) return;
      n++; h += num(l.hours, 0); hh += num(l.hHours, 0);
      if (num(l.sleep, null) !== null && l.sleep !== '') sl.push(Number(l.sleep));
      if (num(l.fatigue, null) !== null && l.fatigue !== '') fa.push(Number(l.fatigue));
    });
    return { start: mon, hours: h, hHours: hh, sessions: n, sleep: avg(sl), fatigue: avg(fa), sleepN: sl.length, fatigueN: fa.length };
  }

  function firstLogDate(state) {
    var d = null;
    (state.logs || []).forEach(function (l) { if (l && S.isISO(l.date) && (d === null || l.date < d)) d = l.date; });
    return d;
  }

  // The user's own "hours I can study per week" (settings.capacity.college), or null while not set.
  function hoursSetting(st) {
    var v = st && st.capacity ? st.capacity.college : null;
    var n = Number(v);
    return v !== '' && v !== null && v !== undefined && isFinite(n) && n > 0 ? n : null;
  }

  // Baseline weekly hours for every projection and target: the user's setting; until it is set, the
  // plan's reference figure (D.planHoursPerWeek), and the app asks for the real number.
  function weeklyBase(st) {
    var h = hoursSetting(st);
    return h === null ? D.planHoursPerWeek : h;
  }

  // Plan start: the user's date if set, else the first logged session, else today (nothing is graded before it).
  function planStartOf(state, today) {
    var st = state.settings || {};
    if (S.isISO(st.planStart)) return st.planStart;
    return firstLogDate(state) || today;
  }

  function weeklyHoursBand(state, today) {
    var st = state.settings || {};
    var planned = weeklyBase(st);
    var first = firstLogDate(state), cur = mondayOf(today), weeks = [];
    if (first) {
      var mon = S.addDays(cur, -7), floor = mondayOf(first);
      for (var guard = 0; mon >= floor && weeks.length < K.recentWeeks && guard < 60; guard++) {
        if (!weekIsOff(st, mon)) weeks.push(weekStats(state, mon));
        mon = S.addDays(mon, -7);
      }
    }
    var hs = weeks.map(function (w) { return w.hours; });
    // Fewer than K.minWeeks completed weeks are too noisy: the plan default is used until then.
    var usingPlan = hs.length < K.minWeeks;
    var w = usingPlan ? 0 : Math.min(1, hs.length / K.recentWeeks);
    var actual = avg(hs);
    var likely = usingPlan ? planned : w * actual + (1 - w) * planned;
    var spread = hs.length >= 2 ? Math.max(sd(hs), 0.1 * likely) : 0.2 * planned;
    return {
      planned: planned, likely: likely,
      optimistic: Math.max(likely, Math.min(likely + spread, planned * 1.1)),
      pessimistic: Math.min(likely, Math.max(likely - spread, likely * 0.5)),
      weeksLogged: hs.length, usingPlan: usingPlan, sd: spread, weight: w,
      hoursSet: hoursSetting(st) !== null,
      source: usingPlan ? (hoursSetting(st) !== null ? 'your ' + planned + ' h/week' : 'reference ' + planned + ' h/week (set your own hours in Settings)') + ' until about ' + K.minWeeks + ' completed weeks are logged (' + hs.length + ' so far)' : 'blend of your ' + planned + ' h/week and your last ' + hs.length + ' week(s): ' + round1(actual) + ' h/week'
    };
  }

  /* ---------------- projection ---------------- */

  // Every row that feeds a block: counted items plus tracked rows (PW lectures, GATE Overflow, quant sets, 18.02SC, Wasserman).
  function blockRows(b) {
    var ids = (BLOCK_ITEMS[b.id] || []).slice();
    Object.keys(TRACK_BLOCK).forEach(function (id) { if (TRACK_BLOCK[id] === b.id) ids.push(id); });
    return ids;
  }
  // A block whose rows are all switched off by goals (or, with no rows, whose own goals are all off) has no work: "skipped (goals)".
  function blockSkipped(b, ctx) {
    var on = goalsOn(ctx.state.settings), ids = blockRows(b);
    if (ids.length) return ids.every(function (id) { var it = ctx.byId[id]; return !it || it.goalOff; }) && ids.some(function (id) { return !!ctx.byId[id]; });
    return !!(b.goals && b.goals.length) && b.goals.every(function (g) { return on[g] === false; });
  }
  function blockHours(b, ctx) {
    if (blockSkipped(b, ctx)) return 0;
    // Work left that you typed for this part (Syllabus, Parts) replaces the calculated hours.
    if (typeof b.hoursOverride === 'number' && b.hoursOverride >= 0) return b.hoursOverride;
    var ids = BLOCK_ITEMS[b.id];
    if (!ids) {
      // Planned weeks are the fallback only: weeks of a plan week's lane hours (the plan hours minus drills and review).
      var plan = contentHours(D.planHoursPerWeek) * LANE_SHARE[b.lane];
      var h0 = b.weeks * plan, pw = PW_WEEKS[b.id] || {};
      // Once you enter a lecture count for a PW subject, its share of the planned weeks shrinks with your progress.
      // Until then (the default) the block keeps its planned weeks, exactly as for every other tracked row.
      Object.keys(pw).forEach(function (id) {
        var it = ctx.byId[id];
        if (it && it.total !== null) h0 -= pw[id] * plan * it.frac;
      });
      return Math.max(0, h0);
    }
    var h = K.exitHours;
    ids.forEach(function (id) { var it = ctx.byId[id]; if (it && it.included) h += it.effortHours; });
    return h;
  }

  // The hours a part would need with no "work left" typed by you (Syllabus, Parts shows it next to your number).
  function calculatedHours(state, today, blockId) {
    var ctx = makeCtx(state, today, {}), b = blockDefOf(blockId);
    if (!b) return 0;
    var c = Object.assign({}, b); delete c.hoursOverride;
    return round1(blockHours(c, ctx));
  }

  // Revision time still being added for a block: 25% of the effort of each included chapter scored below 8/12 that is not carried forward
  // (itemList revisionHours). It stops 3 calendar weeks after the block ended (doneIso) and once the chapter is carried forward.
  function blockRevision(ctx, ids, doneIso) {
    if (doneIso && S.diffDays(ctx.today, doneIso) > K.revisionWindowDays) return 0;
    var h = 0;
    ids.forEach(function (id) { var it = ctx.byId[id]; if (it) h += it.revisionHours; });
    return h;
  }

  // Lane sequence of {id, hours, rev, notBefore, dependsDeadline, itemIds}: plan blocks, with tail items
  // (not in any block) inserted before the first anchored block. rev = revision hours before the 3-week cap (applied per scenario).
  function laneSequence(ctx, lane) {
    var seq = [], tail = [], mapped = {};
    Object.keys(BLOCK_ITEMS).forEach(function (k) { BLOCK_ITEMS[k].forEach(function (id) { mapped[id] = true; }); });
    ctx.items.forEach(function (it) { if (it.lane === lane && !mapped[it.id] && it.included) tail.push(it); });
    tail.sort(function (a, b) { return TAG_ORDER[a.tag] - TAG_ORDER[b.tag]; });
    var tailDone = false;
    function pushTail() {
      if (tailDone) return;
      tailDone = true;
      if (!tail.length) return;
      seq.push({ id: lane + '-extra', lane: lane, hours: sum(tail.map(function (i) { return i.effortHours; })), rev: sum(tail.map(function (i) { return i.revisionHours; })), notBefore: null,
        dependsDeadline: [], itemIds: tail.map(function (i) { return i.id; }), done: false });
    }
    ctx.blocks.filter(function (b) { return b.lane === lane; }).forEach(function (b) {
      if (b.notBefore) pushTail();
      var doneIso = ctx.state.blocksDone && ctx.state.blocksDone[b.id], done = !!doneIso, skipped = !done && blockSkipped(b, ctx);
      var ids = (BLOCK_ITEMS[b.id] || []).filter(function (id) { return ctx.byId[id] && ctx.byId[id].included; });
      seq.push({ id: b.id, lane: lane, hours: done || skipped ? 0 : blockHours(b, ctx), rev: skipped ? 0 : blockRevision(ctx, ids, done ? doneIso : ''), notBefore: b.notBefore, dependsDeadline: b.dependsDeadline || [],
        itemIds: skipped ? [] : ids, done: done, skipped: skipped });
    });
    pushTail();
    return seq;
  }

  function makeCtx(state, today, opts) {
    var items = itemList(state, today, opts), byId = {};
    items.forEach(function (i) { byId[i.id] = i; });
    var st = state.settings || {};
    var target = opts && Number(opts.gateTarget) === 2029 ? 2029 : (opts && Number(opts.gateTarget) === 2030 ? 2030 : gateTarget(st));
    var blocks = PLAN.blocksFor(target), post = {};
    blocks.forEach(function (b) { if (b.post) post[b.id] = true; });
    return { state: state, today: today, items: items, byId: byId, busy: allBusy(st), start: S.maxISO(planStartOf(state, today), today),
      target: target, blocks: blocks, post: post };
  }

  // Joint day-by-day model of both lanes (the one place dates come from). Each free day (not in a busy period or exam week) the weekly
  // content hours / 7 go to the lanes that have active work: the lane's next unfinished block, if its start date has been reached.
  // Both active: LANE_SHARE (55/45). One active: it gets all of it (laneShares). A block ends on the day its hours are used up (rounded to
  // the nearest day, as before). Exam and busy days carry no content hours (drills only). Revision hours of chapters scored below 8/12
  // are added to their block, capped at K.revisionCapWeeks weeks of the lane's nominal content hours.
  function runScenario(ctx, hours) {
    var content = Math.max(contentHours(hours), 0.01), perDay = content / 7;
    var hst = ctx.state.settings || {}, perDayHol = Math.max(contentHours(holidayHours(hst)), 0.01) / 7;
    var hol = (hst.holidayWeeks || []).filter(function (w) { return w && S.isISO(w.start); }).map(function (w) { return [S.parseISO(w.start), S.parseISO(S.addDays(w.start, 6))]; });
    function isHol(d) { for (var i = 0; i < hol.length; i++) if (hol[i][0] <= d && d <= hol[i][1]) return true; return false; }
    var res = { lanes: {}, full: {}, blocks: {} }, L = {};
    var busy = S.mergePeriods(ctx.busy).map(function (p) { return [S.parseISO(p.start), S.parseISO(p.end)]; });
    function isBusy(d) { for (var i = 0; i < busy.length; i++) { if (busy[i][0] > d) return false; if (d <= busy[i][1]) return true; } return false; }
    ['M', 'P'].forEach(function (lane) {
      var seq = laneSequence(ctx, lane), cap = K.revisionCapWeeks * Math.max(content * LANE_SHARE[lane], 0.01), live = [];
      seq.forEach(function (b) {
        var rev = Math.min(b.rev || 0, cap);
        if (b.skipped) return;
        if (b.done) { if (rev > 0) live.push({ id: b.id + ':rev', ghost: true, hours: rev, rev: rev, nb: null, got: 0, days: 0 }); return; }
        live.push({ id: b.id, hours: b.hours + rev, rev: rev, nb: b.notBefore ? S.parseISO(b.notBefore) : null, post: !!ctx.post[b.id], got: 0, days: 0 });
      });
      L[lane] = { seq: seq, live: live, i: 0 };
    });
    var d0 = S.parseISO(ctx.start), d = d0, limit = d0 + 3650 * 2;
    function pending() { return L.M.i < L.M.live.length || L.P.i < L.P.live.length; }
    while (d < limit && pending()) {
      if (isBusy(d)) { d++; continue; }
      var act = {};
      ['M', 'P'].forEach(function (lane) {
        var q = L[lane];
        // A block with no hours left to do starts and ends at once (nothing to schedule).
        while (q.i < q.live.length && q.live[q.i].hours <= 1e-9 && (q.live[q.i].nb === null || q.live[q.i].nb <= d)) {
          var z = q.live[q.i]; z.start = S.toISO(d); z.end = S.toISO(d - 1); q.i++;
        }
        act[lane] = q.i < q.live.length && (q.live[q.i].nb === null || q.live[q.i].nb <= d);
      });
      var sh = laneShares(act.M, act.P);
      ['M', 'P'].forEach(function (lane) {
        if (!act[lane]) return;
        var q = L[lane], blk = q.live[q.i], r = (isHol(d) ? perDayHol : perDay) * sh[lane];
        if (blk.start === undefined) blk.start = S.toISO(d);
        blk.got += r; blk.days++;
        if (blk.got > blk.hours - 0.5 * r + 1e-9) { blk.end = S.toISO(d); q.i++; }
      });
      d++;
    }
    var capIso = S.toISO(limit), shiftDays = (PLAN.shiftWeeks || 0) * 7;
    // Shift plan: every part that can move (no fixed start date) moves by the whole weeks you chose; fixed parts and finished parts stay.
    if (shiftDays) ['M', 'P'].forEach(function (lane) {
      L[lane].live.forEach(function (blk) {
        if (blk.nb !== null || blk.ghost || blk.start === undefined || blk.start === capIso) return;
        blk.start = S.addDays(blk.start, shiftDays); blk.end = S.addDays(blk.end, shiftDays);
      });
    });
    ['M', 'P'].forEach(function (lane) {
      var q = L[lane], byId = {};
      q.live.forEach(function (blk) { if (blk.start === undefined) { blk.start = capIso; } if (blk.end === undefined) blk.end = capIso; byId[blk.id] = blk; });
      q.seq.forEach(function (b) {
        var e = byId[b.id], done = ctx.state.blocksDone && ctx.state.blocksDone[b.id];
        res.blocks[b.id] = { seq: b, start: e ? e.start : (b.skipped ? ctx.start : done), end: e ? e.end : (b.skipped ? ctx.start : done), rev: e ? e.rev : 0, days: e ? e.days : 0 };
      });
      // The lane end is the end of the last block before the post-GATE blocks, so exam allowances and the GATE
      // checkpoint keep their meaning. full covers every block.
      var core = q.live.filter(function (blk) { return !blk.post; });
      res.lanes[lane] = core.length ? core[core.length - 1].end : ctx.today;
      res.full[lane] = q.live.length ? q.live[q.live.length - 1].end : ctx.today;
    });
    return res;
  }

  function interpolate(start, end, frac) {
    return S.addDays(start, Math.round(S.diffDays(end, start) * frac));
  }

  function bandOf(x) { return { optimistic: x.optimistic, likely: x.likely, pessimistic: x.pessimistic }; }

  // Typical exam time added to a plan end date: examDayShare of the calendar span after the last entered
  // exam week (or after today when none is entered). The dashboard banner, the Risks notice and docs/10 all use this.
  function typicalExamDays(end, today, lastExam) {
    var from = lastExam && lastExam > today ? lastExam : today;
    return Math.max(0, Math.round(K.examDayShare * S.diffDays(end, from)));
  }
  // One sentence for the dashboard banner and the Risks notice (exam = project().exam).
  function examAllowanceText(exam) {
    return 'Typical exam weeks would push the end of the maths content back by about ' + exam.typicalAddedDays + ' days.';
  }

  // A plan deadline with the date the user may have edited (state.deadlines[id].date) and its title for the chosen main attempt.
  function deadlineOf(state, id, target) {
    var d = D.deadlines.filter(function (x) { return x.id === id; })[0];
    if (!d) return null;
    var o = (state.deadlines || {})[id] || {};
    return Object.assign({}, d, { date: S.isISO(o.date) ? o.date : d.date, title: D.deadlineTitle(id, target, d.title) });
  }

  function project(state, today, opts) {
    var o = opts || {}, st = state.settings || {};
    var ctx = makeCtx(state, today, o);
    var band = weeklyHoursBand(state, today);
    var names = ['optimistic', 'likely', 'pessimistic'];
    var runs = {};
    names.forEach(function (n) { runs[n] = runScenario(ctx, o.hours && n === 'likely' ? o.hours : (o.hours ? o.hours * band[n] / band.likely : band[n])); });
    var noExams = !(st.examWeeks && st.examWeeks.length);
    var lastExam = (st.examWeeks || []).reduce(function (m, w) { return S.maxISO(m, S.addDays(w.start, w.buffer ? 13 : 6)); }, null);
    var blocks = [];
    ['M', 'P'].forEach(function (lane) {
      laneSequence(ctx, lane).forEach(function (b) {
        var lk = runs.likely.blocks[b.id];
        var rec = { id: b.id, lane: lane, hours: round1(b.hours + lk.rev), revisionHours: round1(lk.rev), workDays: lk.days, done: b.done, skipped: !!b.skipped, items: [] };
        names.forEach(function (n) { rec[n] = { start: runs[n].blocks[b.id].start, end: runs[n].blocks[b.id].end }; });
        var total = sum(b.itemIds.map(function (id) { return ctx.byId[id].effortHours; })) || 1, cum = 0;
        b.itemIds.forEach(function (id) {
          cum += ctx.byId[id].effortHours;
          var end = {};
          names.forEach(function (n) { end[n] = b.done ? rec[n].end : interpolate(rec[n].start, rec[n].end, cum / total); });
          rec.items.push({ id: id, end: end });
        });
        blocks.push(rec);
      });
    });
    var lanes = {};
    ['M', 'P'].forEach(function (l) {
      lanes[l] = { end: { optimistic: runs.optimistic.lanes[l], likely: runs.likely.lanes[l], pessimistic: runs.pessimistic.lanes[l] },
        fullEnd: { optimistic: runs.optimistic.full[l], likely: runs.likely.full[l], pessimistic: runs.pessimistic.full[l] } };
    });
    var byBlock = {}, shift = {};
    blocks.forEach(function (b) { byBlock[b.id] = b; });
    var blockDef = {};
    ctx.blocks.forEach(function (b) { blockDef[b.id] = b; });
    // Typical exam weeks that are not entered yet can only push a block that can move. A block with a fixed start date (the final GATE
    // revision blocks, interview prep) moves only if the delay carried in from the blocks before it is larger than the slack it has before
    // its date. So along each lane: a movable block gets the allowance on its own span (typicalExamDays); a fixed block gets
    // max(0, the shift of the block before it - the days between that block's end and its own start).
    ['M', 'P'].forEach(function (lane) {
      var prev = null;
      blocks.filter(function (b) { return b.lane === lane; }).forEach(function (b) {
        var def = blockDef[b.id];
        if (b.done || b.skipped) shift[b.id] = 0;
        else if (!def || !def.notBefore) shift[b.id] = typicalExamDays(b.likely.end, today, lastExam);
        else {
          var slack = Math.max(0, S.diffDays(b.likely.start, prev ? prev.likely.end : today) - 1);
          shift[b.id] = Math.max(0, (prev ? shift[prev.id] : 0) - slack);
        }
        prev = b;
      });
    });
    function added(blockId) { return shift[blockId] || 0; }
    var deadlines = [];
    ctx.blocks.forEach(function (b) {
      (b.dependsDeadline || []).forEach(function (id) {
        var d = deadlineOf(state, id, ctx.target), r = byBlock[b.id];
        if (!d || !S.isISO(d.date) || !r || r.skipped || deadlineHidden(st, id)) return;
        var end = {}, margin = {};
        names.forEach(function (n) { end[n] = r[n].end; margin[n] = S.diffDays(d.date, r[n].end); });
        deadlines.push({
          deadlineId: id, title: d.title, blockId: b.id, date: d.date, end: end, margin: margin,
          marginWithTypicalExams: margin.likely - added(b.id)
        });
      });
    });
    // The banner figure: the allowance on the last block of lane M that can move (the GATE content), since the fixed final revision after it absorbs it.
    var coreM = blocks.filter(function (b) { return b.lane === 'M' && !b.skipped && !ctx.post[b.id] && !(blockDef[b.id] && blockDef[b.id].notBefore); }).pop();
    var exam = { entered: !noExams, count: (st.examWeeks || []).length, typicalAddedDays: coreM ? added(coreM.id) : 0, coveredUntil: lastExam };
    return {
      today: today, start: ctx.start, scope: SCOPES[o.scope || st.scope] ? (o.scope || st.scope) : 'core', gateTarget: ctx.target,
      hours: band, blocks: blocks, lanes: lanes, deadlines: deadlines, exam: exam, notices: notices(state, ctx, exam), items: ctx.items
    };
  }

  function notices(state, ctx, exam) {
    var out = [], st = state.settings || {};
    var assumed = ctx.items.filter(function (i) { return i.assumedTotal && i.included; });
    if (assumed.length) out.push('Page totals assumed (equal share of the book total) for ' + assumed.length + ' item(s): ' + itemLabels(assumed.map(function (i) { return i.id; })) + '. Enter the real pages from your copy.');
    var unknown = ctx.items.filter(function (i) { return i.excludedUnknown && i.tag !== 'optional'; });
    if (unknown.length) out.push('No known total, left out of projections: ' + itemLabels(unknown.map(function (i) { return i.id; })) + '. Enter a total to include them.');
    if (!exam.entered) out.push('No exam weeks entered, so dates are too early. ' + examAllowanceText(exam) + ' (about ' + Math.round(K.examDayShare * 100) + '% of the time left to the end of the maths part.)');
    else if (exam.typicalAddedDays > 0) out.push('Exam weeks are entered up to ' + exam.coveredUntil + '. Later exam weeks are still unknown, so a typical allowance of about ' + exam.typicalAddedDays + ' days is added after that to the end of the maths part in the "with typical exams" margins.');
    if (st.rosenEdition !== '8') out.push('Rosen edition is set to ' + (st.rosenEdition === '7' ? '7th' : 'not set') + '. The app\'s chapters, sections and pages are verified for the 8th edition only; check them against your copy.');
    var def = ctx.items.filter(function (i) { return i.included && i.rateEstimate && i.remaining > 0; }).map(function (i) { return i.book; });
    if (def.length) out.push('Rates are estimates until you log units (pages, problems) with your hours for: ' + uniq(def).join(', ') + '.');
    return out;
  }
  function uniq(a) { return a.filter(function (x, i) { return a.indexOf(x) === i; }); }

  function gate2030Checkpoint(state, today, opts) {
    var p = (opts && opts.projection) || project(state, today, opts);
    var cp = checkpointDate(state.settings);
    var rec = {};
    p.blocks.forEach(function (b) { rec[b.id] = b; });
    var out = { date: cp.date, source: cp.source, assumed: cp.assumed, review: '2028-09-01', tripped: false, trippedPessimistic: false, reasons: [], marginDays: null, applies: p.gateTarget === 2029 };
    // This rule is for GATE 2029 as the main attempt: it asks whether to fall back to 2030. With 2030 as the main attempt the two
    // informational checkpoints (checkpoints()) replace it.
    if (!out.applies) return out;
    ['M15', 'P12'].forEach(function (id) {
      var b = rec[id];
      if (!b) return;
      var m = S.diffDays(cp.date, b.likely.end), mp = S.diffDays(cp.date, b.pessimistic.end);
      if (out.marginDays === null || m < out.marginDays) out.marginDays = m;
      if (m <= 0) { out.tripped = true; out.reasons.push(id + ' ends ' + b.likely.end + ', on or after ' + cp.date); }
      if (mp <= 0) out.trippedPessimistic = true;
    });
    p.deadlines.forEach(function (d) {
      if (d.deadlineId !== 'GATE29') return;
      if (d.margin.likely < 0) { out.tripped = true; out.reasons.push(d.blockId + ' ends ' + d.end.likely + ', ' + (-d.margin.likely) + ' days after GATE 2029'); }
      if (d.margin.pessimistic < 0) out.trippedPessimistic = true;
    });
    return out;
  }

  // Needed weekly hours (the total, drills and review included) so every block feeding the deadline likely finishes with margin >= 0;
  // null if 80 h is not enough. opts.gateTarget picks the layout (default: the saved main attempt).
  function hoursNeeded(state, today, deadlineId, opts) {
    var lo = 1, hi = 80;
    function ok(h) {
      var p = project(state, today, { scope: opts && opts.scope, exclude: opts && opts.exclude, hours: h, gateTarget: opts && opts.gateTarget });
      return p.deadlines.filter(function (d) { return d.deadlineId === deadlineId; }).every(function (d) { return d.margin.likely >= 0; });
    }
    if (!ok(hi)) return null;
    while (hi - lo > 0.5) { var mid = (lo + hi) / 2; if (ok(mid)) hi = mid; else lo = mid; }
    return Math.ceil(hi * 2) / 2;
  }

  // Items to drop (optional first, then stretch, latest first) until a deadline fits at the given hours.
  function dropToFit(state, today, deadlineId, opts) {
    var o = opts || {}, exclude = {}, dropped = [];
    var base = { scope: o.scope || 'all', hours: o.hours, gateTarget: o.gateTarget };
    function margin() {
      var p = project(state, today, { scope: base.scope, exclude: exclude, hours: base.hours, gateTarget: base.gateTarget });
      return Math.min.apply(null, p.deadlines.filter(function (d) { return d.deadlineId === deadlineId; }).map(function (d) { return d.margin.likely; }));
    }
    var cands = itemList(state, today, { scope: base.scope }).filter(function (i) { return i.included && i.tag !== 'essential' && i.remaining > 0; });
    cands.sort(function (a, b) { return TAG_ORDER[b.tag] - TAG_ORDER[a.tag]; });
    // Dropping more never makes a date later, so the smallest count that fits is found by bisection
    // (one row per chapter makes the candidate list long; a linear scan re-projected the plan per chapter).
    function marginWith(k) { exclude = {}; for (var j = 0; j < k; j++) exclude[cands[j].id] = true; return margin(); }
    var k = 0;
    if (marginWith(0) < 0) {
      if (marginWith(cands.length) < 0) k = cands.length;
      else { var lo = 0, hi = cands.length; while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (marginWith(mid) >= 0) hi = mid; else lo = mid; } k = hi; }
    }
    for (var i = 0; i < k; i++) dropped.push(cands[i].id);
    var m = marginWith(k);
    return { dropped: dropped, fits: m >= 0, margin: m };
  }

  // Fit of the main GATE attempt per scope (essential, core, all) at given weekly hours. opts: {hours, gateTarget}. gateTarget
  // picks the year (default: the saved main attempt), so the same engine reports 2029 and 2030. Each row carries its year.
  function fitReport(state, today, opts) {
    var o = opts || {}, out = [];
    var year = o.gateTarget ? (Number(o.gateTarget) === 2029 ? 2029 : 2030) : gateTarget(state.settings), id = D.mainGate(year);
    ['all', 'core', 'essential'].forEach(function (scope) {
      var p = project(state, today, { scope: scope, hours: o.hours, gateTarget: year });
      var g = p.deadlines.filter(function (d) { return d.deadlineId === id; });
      var worst = Math.min.apply(null, g.map(function (d) { return d.margin.likely; }));
      var worstOpt = Math.min.apply(null, g.map(function (d) { return d.margin.optimistic; }));
      var worstPes = Math.min.apply(null, g.map(function (d) { return d.margin.pessimistic; }));
      var cp = gate2030Checkpoint(state, today, { projection: p });
      var m15 = p.blocks.filter(function (b) { return b.id === 'M15' || b.id === 'P12'; });
      out.push({
        year: year, deadlineId: id, scope: scope, fits: worst >= 0, marginDays: worst, optimistic: worstOpt, pessimistic: worstPes,
        checkpointMargin: cp.applies ? cp.marginDays : null, checkpointTripped: cp.applies ? cp.tripped : false,
        contentEnds: m15.map(function (b) { return b.id + ' ' + b.likely.end; }),
        laneEnds: p.lanes
      });
    });
    return out;
  }
  // Both GATE years from the same engine: {mainYear, practiceYear, main: [rows], practice: [rows]}.
  function fitBoth(state, today, opts) {
    var ids = gateIds(state.settings), o = opts || {};
    return {
      mainYear: ids.mainYear, practiceYear: ids.practiceYear,
      main: fitReport(state, today, { hours: o.hours, gateTarget: ids.mainYear }),
      practice: fitReport(state, today, { hours: o.hours, gateTarget: ids.practiceYear })
    };
  }
  // Margin before the exam for the main and the practice attempt (standard scope unless opts.scope): {main, practice}, each
  // {year, deadlineId, date, likely, optimistic, pessimistic}. opts.projection reuses a projection already made for the main year.
  function gateMargins(state, today, opts) {
    var o = opts || {}, ids = gateIds(state.settings);
    function one(year, p) {
      var id = D.mainGate(year), g = p.deadlines.filter(function (d) { return d.deadlineId === id; });
      if (!g.length) return null;
      var w = g.reduce(function (a, b) { return b.margin.likely < a.margin.likely ? b : a; });
      return { year: year, deadlineId: id, date: w.date, blockId: w.blockId, likely: w.margin.likely,
        optimistic: Math.min.apply(null, g.map(function (d) { return d.margin.optimistic; })),
        pessimistic: Math.min.apply(null, g.map(function (d) { return d.margin.pessimistic; })) };
    }
    var pm = o.projection && o.projection.gateTarget === ids.mainYear ? o.projection : project(state, today, { scope: o.scope, gateTarget: ids.mainYear });
    return { main: one(ids.mainYear, pm), practice: one(ids.practiceYear, project(state, today, { scope: o.scope, gateTarget: ids.practiceYear })) };
  }

  // The two informational checkpoints that apply while GATE 2030 is the main attempt (data.gateCheckpoints). Dates are estimates.
  // Each: {id, date, title, action, estimate: true, daysLeft, marginDays?}. marginDays is set for the second one: how far before it the
  // GATE content blocks are projected to end (null when no data). Empty while GATE 2029 is the main attempt (gate2030Checkpoint applies then).
  function checkpoints(state, today, opts) {
    var p = (opts && opts.projection) || project(state, today, {});
    if (p.gateTarget !== 2030) return [];
    var rec = {};
    p.blocks.forEach(function (b) { rec[b.id] = b; });
    return D.gateCheckpoints.map(function (c) {
      var out = { id: c.id, date: c.date, title: c.title, action: c.action, estimate: true, daysLeft: S.diffDays(c.date, today), marginDays: null };
      if (c.contentBlocks) {
        c.contentBlocks.forEach(function (id) {
          var b = rec[id];
          if (!b) return;
          var m = S.diffDays(c.date, b.likely.end);
          if (out.marginDays === null || m < out.marginDays) out.marginDays = m;
        });
      }
      return out;
    });
  }

  // ---- the single model, as views ----
  // Per-block view of project(): one entry per plan block (in lane order), with the same dates the Dashboard, Risks and Reports read.
  // entry: {id, lane, hours, weeks, notBefore, dependsDeadline, done, doneDate, projectedStart, projectedEnd, optimistic, pessimistic}
  // `weeks` = remaining effort / the lane's content hours per week at the likely pace (how long it takes, not a calendar).
  function schedule(state, today, opts) {
    var p = (opts && opts.projection) || project(state, today, {}), by = {};
    p.blocks.forEach(function (b) { by[b.id] = b; });
    var done = state.blocksDone || {};
    return PLAN.blocksFor(p.gateTarget).filter(function (b) { return by[b.id]; }).map(function (b) {
      var r = by[b.id];
      return {
        id: b.id, lane: b.lane, hours: r.hours, weeks: round1(r.workDays / 7), revisionHours: r.revisionHours, notBefore: b.notBefore || null, dependsDeadline: b.dependsDeadline || [],
        done: !!r.done, skipped: !!r.skipped, doneDate: done[b.id] || '', projectedStart: r.likely.start, projectedEnd: r.likely.end, optimistic: r.optimistic, pessimistic: r.pessimistic,
        busyDays: 0, shiftDays: 0, lateDays: 0
      };
    });
  }
  // Blocks that end after a deadline they feed, from the same projection: [{blockId, deadlineId, title, projectedEnd, deadlineDate, daysLate}].
  function conflicts(state, today, opts) {
    var p = (opts && opts.projection) || project(state, today, {});
    return p.deadlines.filter(function (d) { return d.margin.likely < 0; }).map(function (d) {
      return { blockId: d.blockId, deadlineId: d.deadlineId, title: d.title, projectedEnd: d.end.likely, deadlineDate: d.date, daysLate: -d.margin.likely };
    });
  }

  /* ---------------- reports ---------------- */

  function unitsInRange(state, from, to, today) {
    var by = {}, items = itemById();
    (state.logs || []).forEach(function (l) {
      if (!l || !S.isISO(l.date) || l.date < from || l.date > to || l.date > today || !items[l.itemId]) return;
      var it = items[l.itemId];
      by[it.id] = (by[it.id] || 0) + logUnits(l, it);
    });
    return by;
  }

  function weeklyReport(state, mon, today) {
    var w = weekStats(state, mon), tg = weeklyTargets(state, mon, today);
    var units = unitsInRange(state, mon, S.addDays(mon, 6), today);
    return {
      week: mon, hours: round1(w.hours), hHours: round1(w.hHours), sessions: w.sessions, sleep: w.sleep, fatigue: w.fatigue,
      units: units, targetHours: tg.hours, hoursPct: tg.hours > 0 ? Math.round(100 * w.hours / tg.hours) : null, status: tg.status, exam: tg.exam
    };
  }

  function monthWeeks(month) {
    var first = month + '-01', weeks = [], mon = mondayOf(first);
    for (var i = 0; i < 6; i++) {
      var m = S.addDays(mon, 7 * i);
      if (m.slice(0, 7) > month) break;
      if (S.addDays(m, 6).slice(0, 7) >= month) weeks.push(m);
    }
    return weeks;
  }

  function monthlyReport(state, month, today) {
    var weeks = monthWeeks(month).map(function (m) { return weeklyReport(state, m, today); });
    return {
      month: month, weeks: weeks, hours: round1(sum(weeks.map(function (w) { return w.hours; }))), hHours: round1(sum(weeks.map(function (w) { return w.hHours; }))),
      targetHours: round1(sum(weeks.map(function (w) { return w.targetHours; }))), milestones: monthlyMilestones(state, month, today)
    };
  }


  /* ---------------- Projects Stage 1 reading (learncpp chapters 9-18) ---------------- */

  // The learncpp chapters of the order-book project are not study effort (PROJECT_ITEMS); their hours belong to Projects Stage 1.
  // Hours use the same rate as every learncpp lesson (rateFor, 1.2 lessons an hour, blended with your own logs). Lessons the author marked
  // Stretch for the order book (books.js, a judgment from the titles) and the optional constexpr chapter are left out of the budget and shown apart.
  // Returns {rows: [{id, title, lessons, needed, stretch, hours, remaining, stretchHours}], hours, remaining, done, stretchLessons, stretchHours, lessons, needed}.
  function projectReading(state, today, opts) {
    var items = (opts && opts.items) || itemList(state, today, {}), by = {};
    items.forEach(function (i) { by[i.id] = i; });
    var out = { rows: [], hours: 0, remaining: 0, done: 0, stretchLessons: 0, stretchHours: 0, lessons: 0, needed: 0, optionalHours: 0, optionalLessons: 0 };
    D.projects.learnItems.forEach(function (id) {
      var it = by[id], meta = itemById()[id];
      if (!it || !meta || it.total === null) return;
      var tp = meta.topics || [], lessons = it.total, judged = tp.filter(function (t) { return t.judgment; }).length;
      var share = function (n) { return lessons ? n / lessons : 0; };
      var fullH = it.effortTotal, remH = it.effortHours;
      if (meta.skip) {
        out.optionalLessons += lessons; out.optionalHours += fullH; out.lessons += lessons;
        out.rows.push({ id: id, title: it.title, lessons: lessons, needed: 0, stretch: 0, optional: true, hours: 0, remaining: 0, stretchHours: round1(fullH) });
        return;
      }
      var needed = lessons - judged;
      out.rows.push({ id: id, title: it.title, lessons: lessons, needed: needed, stretch: judged, optional: false, hours: round1(fullH * share(needed)), remaining: round1(remH * share(needed)), stretchHours: round1(fullH * share(judged)) });
      out.lessons += lessons; out.needed += needed; out.stretchLessons += judged;
      out.hours += fullH * share(needed); out.remaining += remH * share(needed); out.stretchHours += fullH * share(judged);
    });
    out.done = Math.max(0, out.hours - out.remaining);
    ['hours', 'remaining', 'done', 'stretchHours', 'optionalHours'].forEach(function (k) { out[k] = round1(out[k]); });
    return out;
  }

  /* ---------------- mastery: a soft gate (docs/05) ---------------- */

  // The six checks of the 0-12 score, 0-2 each (data.rubric). weak = the one the user records as the weakest.
  var CHECKS = [
    { id: 'concepts', name: 'Concepts', reason: 'cannot yet state and explain the ideas' },
    { id: 'mechanism', name: 'Mechanism', reason: 'cannot yet derive why it works' },
    { id: 'standard', name: 'Standard problems', reason: 'standard problems are under 80% right' },
    { id: 'unfamiliar', name: 'Unfamiliar problems', reason: 'unfamiliar problems are under 50% right' },
    { id: 'timed', name: 'Timed', reason: 'timed tests are under 75%' },
    { id: 'retention', name: 'Retention', reason: 'the 2-3 week retest is under 75%' }
  ];
  var CHECK_BY_ID = {};
  CHECKS.forEach(function (c) { CHECK_BY_ID[c.id] = c; });
  // 'ok' (10-12), 'revise' (8-9), 'low' (0-7), 'unscored' (no score).
  function masteryClass(score) {
    if (score === null || score === undefined || score === '' || !isFinite(Number(score))) return 'unscored';
    var v = Number(score);
    return v >= D.masteryThresholds.advance ? 'ok' : v >= D.masteryThresholds.revise ? 'revise' : 'low';
  }
  function plural(n, word) { return n + ' ' + word + (n === 1 ? '' : 's'); }
  // Short plain chip text of a block or chapter status. count = chapters behind it (blocks).
  function masteryChipText(status, count, score) {
    if (score !== undefined && score !== null) return status === 'ok' ? 'Score ' + score + '/12' : status === 'revise' ? 'Revise (' + score + '/12)' : 'Low (' + score + '/12)';
    return status === 'ok' ? 'Score ok' : status === 'revise' ? 'Revise ' + plural(count, 'chapter') : status === 'low' ? 'Low score in ' + plural(count, 'chapter') : 'Not scored';
  }
  // Has the user ticked the exit test of this block (weekly Targets tick or monthly milestone tick)?
  function exitTestPassed(state, blockId) {
    var t = (state && state.ticks) || {}, a = '|test:' + blockId, b = '|exit:' + blockId;
    if (scorePassed(state, blockId)) return true;
    return Object.keys(t).some(function (k) { return t[k] && (k.slice(-a.length) === a || k.slice(-b.length) === b); });
  }
  // Everything the soft gate shows, from one pass over the chapter list. opts.items reuses an itemList (project().items).
  //   byItem[id]  {id, title, score, status, weak, weakName, reason, carried, block, extra: {state: 'adding'|'carried'|'ended'|'none', hours}}
  //   byBlock[id] {status, min, scored, total, low, revise, ok, text, exitPending}   (essential chapters of the block)
  //   queue       chapters scored below 10, lowest first: the Revision queue
  //   low         chapters scored below 8 (they add revision time while not carried and inside the 3-week window)
  //   notScored   finished chapters that have no score yet (a gentle prompt, never a time cost)
  function masteryReport(state, today, opts) {
    var items = (opts && opts.items) || itemList(state, today, {}), done = state.blocksDone || {};
    var order = {}; BOOK_ORDER.forEach(function (b, i) { order[b] = i; });
    var byItem = {}, queue = [], notScored = 0, rowOf = {}, pos = {};
    items.forEach(function (i, n) { rowOf[i.id] = i; pos[i.id] = n; });
    items.forEach(function (i) {
      var st = masteryClass(i.mastery), block = blockOfItem(i.id);
      var d = done[block], windowOver = !!d && S.diffDays(today, d) > K.revisionWindowDays;
      var extra = { state: 'none', hours: 0 };
      if (st === 'low' && i.included) {
        extra = i.carried ? { state: 'carried', hours: 0 } : windowOver ? { state: 'ended', hours: 0 } : { state: 'adding', hours: round1(i.revisionHours) };
      } else if (st === 'low') extra = { state: i.carried ? 'carried' : 'none', hours: 0 };
      var chk = CHECK_BY_ID[i.weak];
      var rec = { id: i.id, title: itemLabel(i.id), score: i.mastery, status: st, weak: chk ? chk.id : '', weakName: chk ? chk.name : '',
        reason: chk ? 'Weakest check: ' + chk.name + ' (' + chk.reason + ')' : '', carried: i.carried, block: block, blockName: blockName(block), extra: extra, skip: i.skip };
      byItem[i.id] = rec;
      if (i.mastery !== null && i.mastery < D.masteryThresholds.advance && !i.skip) queue.push(rec);
      if (i.finished && i.mastery === null && !i.skip && !i.track) notScored++;
    });
    queue.sort(function (a, b) {
      var ia = rowOf[a.id], ib = rowOf[b.id];
      return (a.score - b.score) || ((order[ia.book] || 0) - (order[ib.book] || 0)) || (pos[a.id] - pos[b.id]);
    });
    var byBlock = {};
    Object.keys(BLOCK_ITEMS).forEach(function (bid) {
      var ess = BLOCK_ITEMS[bid].map(function (id) { return rowOf[id]; })
        .filter(function (x) { return x && x.tag === 'essential' && !x.skip && !x.goalOff; });
      var scored = ess.filter(function (x) { return x.mastery !== null; }), low = scored.filter(function (x) { return x.mastery < D.masteryThresholds.revise; }).length;
      var rev = scored.filter(function (x) { return x.mastery >= D.masteryThresholds.revise && x.mastery < D.masteryThresholds.advance; }).length;
      var min = scored.length ? Math.min.apply(null, scored.map(function (x) { return x.mastery; })) : null, st = masteryClass(min);
      byBlock[bid] = { status: st, min: min, scored: scored.length, total: ess.length, low: low, revise: rev, ok: scored.length - low - rev,
        text: masteryChipText(st, st === 'low' ? low : rev), exitPending: false };
    });
    return { byItem: byItem, byBlock: byBlock, queue: queue, low: queue.filter(function (q) { return q.status === 'low'; }).length, notScored: notScored };
  }
  // Exit test shown as pending: a content block that is current or done and whose exit test is not ticked. Never blocks anything.
  function exitTestPending(state, blockId, blockDone, blockCurrent) {
    return !!BLOCK_ITEMS[blockId] && (blockDone || blockCurrent) && !exitTestPassed(state, blockId);
  }
  // Save a score (0-12 or '' to clear). Changing the score ends a carry-forward: it belonged to the old score. Returns the new progress map.
  function setMastery(state, itemId, score) {
    var progress = Object.assign({}, state.progress || {}), cur = Object.assign({ pagesRead: 0, exercisesDone: 0, unitsDone: 0, mastery: '', notes: '', startDate: '', doneDate: '' }, progress[itemId]);
    var v = score === '' || score === null || score === undefined ? '' : Math.max(0, Math.min(12, Math.round(Number(score))));
    var prev = progress[itemId] && progress[itemId].mastery !== undefined ? progress[itemId].mastery : '';
    cur.mastery = isFinite(v) ? v : '';
    if (prev !== cur.mastery) cur.carry = '';
    progress[itemId] = cur;
    return progress;
  }
  // "Carry forward": stop adding revision time for this chapter; it stays in the revision queue until its score reaches 8. Returns the new progress map.
  function carryForward(state, itemId, date) {
    var progress = Object.assign({}, state.progress || {}), cur = Object.assign({ pagesRead: 0, exercisesDone: 0, unitsDone: 0, mastery: '', notes: '', startDate: '', doneDate: '' }, progress[itemId]);
    cur.carry = S.isISO(date) ? date : '';
    progress[itemId] = cur;
    return progress;
  }
  // Which of the six checks is the weakest (a plain id or '' to clear). Returns the new progress map.
  function setWeakCheck(state, itemId, check) {
    var progress = Object.assign({}, state.progress || {}), cur = Object.assign({ pagesRead: 0, exercisesDone: 0, unitsDone: 0, mastery: '', notes: '', startDate: '', doneDate: '' }, progress[itemId]);
    cur.weak = CHECK_BY_ID[check] ? check : '';
    progress[itemId] = cur;
    return progress;
  }

  /* ---------------- risks ---------------- */

  var SEV = { high: 0, medium: 1, low: 2, info: 3 };

  // One short fix for a risk row: '+4 h/week' or 'drop 3 extra chapters'.
  function shortFix(margin, need, drop, nowHours) {
    if (margin >= 0) return 'keep ' + round1(nowHours) + ' h/week';
    if (need !== null && need !== undefined) return '+' + Math.max(0.5, Math.ceil((need - round1(nowHours)) * 2) / 2) + ' h/week';
    if (drop && drop.dropped.length) return 'drop ' + drop.dropped.length + ' extra ' + (drop.dropped.length === 1 ? 'chapter' : 'chapters');
    return 'more hours alone will not fix it';
  }
  var SHORT_BY = { 'gate2030-checkpoint': 'consider GATE 2030', 'no-log': 'log a session', 'no-log-days': 'log a session', 'pace-falling': 'hold hours steady', wellness: 'check sleep and load',
    'h-hours-falling': 'hard problems first', 'low-mastery': 'revise these chapters', 'no-exam-weeks': 'add exam weeks' };
  function risks(state, today) {
    var out = [], st = state.settings || {}, fixes = {};
    var p = project(state, today, {});
    var cur = mondayOf(today);
    function add(id, severity, title, evidence, margin, fix, extra) {
      var row = { id: id, severity: severity, title: title, evidence: evidence, marginDays: margin === undefined ? null : margin, fix: fix };
      if (extra) Object.keys(extra).forEach(function (k) { row[k] = extra[k]; });
      out.push(row);
    }
    // Deadlines at risk.
    var seen = {};
    p.deadlines.forEach(function (d) {
      if (d.date < today || d.margin.pessimistic >= 0 && d.marginWithTypicalExams >= 0) return;
      var key = d.deadlineId + ':' + d.blockId;
      if (seen[key]) return;
      seen[key] = true;
      var sev = d.margin.likely < 0 ? 'high' : 'medium';
      // The same date is often fed by several parts: search for the fixing hours and the items to drop once per date, per call.
      var fixKey = d.deadlineId;
      if (d.margin.likely < 0 && !fixes[fixKey]) fixes[fixKey] = { need: hoursNeeded(state, today, d.deadlineId, {}), drop: dropToFit(state, today, d.deadlineId, { scope: 'core' }) };
      var need = d.margin.likely < 0 ? fixes[fixKey].need : null;
      var drop = d.margin.likely < 0 ? fixes[fixKey].drop : null;
      var fix = d.margin.likely >= 0 ? 'Margin is thin: keep at least ' + round1(p.hours.likely) + ' h/week and log every session so the estimate tightens.'
        : (need !== null ? 'About ' + need + ' h/week (now ' + round1(p.hours.likely) + ') would close it' : 'More hours alone cannot close it')
          + (drop && drop.dropped.length ? '; or drop ' + drop.dropped.length + ' extra item(s): ' + itemLabels(drop.dropped) + (drop.fits ? '' : ' (still not enough)') : '.');
      add('deadline-' + key, sev, blockName(d.blockId) + ' vs ' + d.title,
        blockName(d.blockId) + ' likely ends ' + d.end.likely + ' (best case ' + d.end.optimistic + ', worst case ' + d.end.pessimistic + '), deadline ' + d.date + (d.margin.likely - d.marginWithTypicalExams <= 0 ? '' : (p.exam.entered ? '; exam weeks not yet entered after ' + p.exam.coveredUntil : '; without exam weeks') + ', typical exam time adds about ' + (d.margin.likely - d.marginWithTypicalExams) + ' days'),
        d.margin.likely, fix, {
          deadlineId: d.deadlineId, blockId: d.blockId, deadlineTitle: d.title,
          hoursNeeded: d.margin.likely < 0 ? need : undefined, dropCount: drop ? drop.dropped.length : 0, dropFits: drop ? drop.fits : true,
          hoursDelta: d.margin.likely < 0 && need !== null ? Math.max(0.5, Math.ceil((need - round1(p.hours.likely)) * 2) / 2) : undefined,
          short: shortFix(d.margin.likely, need, drop, p.hours.likely)
        });
    });
    // GATE 2029 as the main attempt: the old rule asks whether to fall back to 2030.
    var cp = gate2030Checkpoint(state, today, { projection: p });
    if (gateOn(st) && cp.applies && (cp.tripped || cp.trippedPessimistic || (cp.marginDays !== null && cp.marginDays < 14))) {
      add('gate2030-checkpoint', cp.tripped ? 'high' : 'medium', 'GATE 2030 checkpoint (docs/06)',
        (cp.reasons.length ? cp.reasons.join('; ') : 'M15 or P12 within ' + cp.marginDays + ' days of the checkpoint') + '. Checkpoint date ' + cp.date + ' (' + cp.source + '), reviewed ' + cp.review,
        cp.marginDays, cp.tripped ? 'Rule: switch the main attempt to GATE 2030 (Settings) and sit GATE 2029 as practice, or close the gap with more hours or fewer extra items.' : 'Watch it at the ' + cp.review + ' review.');
    }
    // GATE 2030 as the main attempt: GATE 2029 is practice, so it is a note, never a risk. Two informational checkpoints, shown within 30 days.
    if (gateOn(st) && p.gateTarget === 2030) {
      var gm = gateMargins(state, today, { projection: p });
      if (gm.practice) {
        add('gate-practice', 'info', 'GATE 2029 is a practice attempt',
          'At this pace the content for a GATE 2029 try would finish ' + marginText(gm.practice.likely) + ' (date ' + gm.practice.date + '). GATE 2030 is the main attempt: ' + marginText(gm.main ? gm.main.likely : null),
          undefined, 'Sit GATE 2029 for practice. Switch the main attempt to 2029 in Settings only if the full-length mock in about Oct 2028 is strong.');
      }
      checkpoints(state, today, { projection: p }).forEach(function (c) {
        if (c.daysLeft > 30 || c.daysLeft < -30) return;
        add('checkpoint-' + c.id, 'info', c.title, 'Estimated date ' + c.date + (c.marginDays === null ? '' : '; margin of the GATE content before it: ' + marginText(c.marginDays)), undefined, c.action);
      });
    }
    // No log recently.
    var last = null;
    (state.logs || []).forEach(function (l) { if (l && S.isISO(l.date) && l.date <= today && (last === null || l.date > last)) last = l.date; });
    if (last === null && today >= planStartOf(state, today)) {
      add('no-log', 'low', 'No study sessions logged yet', 'Rates and projections use the default estimates only', undefined, 'Log each session with pages, problems or lectures done and the hours spent.');
    } else if (last !== null) {
      var gap = S.diffDays(today, last);
      if (gap >= 3) add('no-log-days', gap >= 14 ? 'high' : gap >= 7 ? 'medium' : 'low', 'No log for ' + gap + ' days', 'Last entry ' + last, undefined, 'Log what you did, even a short session. Missing days are read as no study.');
    }
    // Pace falling: last 2 vs previous 2 completed non-exam weeks.
    var wk = [], m = S.addDays(cur, -7);
    for (var g = 0; g < 12 && wk.length < 4; g++) { if (!weekIsOff(st, m)) wk.push(weekStats(state, m)); m = S.addDays(m, -7); }
    if (wk.length === 4) {
      var recent = (wk[0].hours + wk[1].hours) / 2, prior = (wk[2].hours + wk[3].hours) / 2;
      if (prior > 0 && recent < 0.75 * prior) {
        add('pace-falling', recent < 0.5 * prior ? 'high' : 'medium', 'Weekly hours falling', 'Last 2 weeks ' + round1(recent) + ' h/week, the 2 before ' + round1(prior) + ' h/week',
          undefined, 'Check the cause below before adding hours.');
      }
    }
    // Sleep, fatigue and H-hours trends, with cause analysis.
    var nowW = [weekStats(state, S.addDays(cur, -7)), weekStats(state, S.addDays(cur, -14))];
    var sl = nowW.filter(function (w) { return w.sleep !== null; }), fa = nowW.filter(function (w) { return w.fatigue !== null; });
    var sleepAvg = sl.length ? avg(sl.map(function (w) { return w.sleep; })) : null, fatAvg = fa.length ? avg(fa.map(function (w) { return w.fatigue; })) : null;
    var hrs = avg(nowW.map(function (w) { return w.hours; }));
    if ((sleepAvg !== null && sleepAvg < K.sleepMin) || (fatAvg !== null && fatAvg > K.fatigueMax)) {
      var cause, fix2;
      if (hrs > 1.1 * p.hours.planned) { cause = 'hours (' + round1(hrs) + ' h/week) are above plan (' + p.hours.planned + ' h)'; fix2 = 'Volume is the likely cause: hold hours at plan or take a deload week (about 60%).'; }
      else if (sleepAvg !== null && sleepAvg < K.sleepMin) { cause = 'sleep is low (' + round1(sleepAvg) + ' h) while hours are at or below plan'; fix2 = 'Volume is not the cause. Fix sleep first (earlier stop time); cutting study hours would not address it.'; }
      else { cause = 'fatigue is high with hours at or below plan'; fix2 = 'Volume is not the cause. Look at non-study load (college, travel, illness); keep study sessions short and hard-first.'; }
      add('wellness', fatAvg !== null && fatAvg >= 4.5 ? 'high' : 'medium', 'Sleep or fatigue off target',
        'Last 2 weeks: sleep ' + (sleepAvg === null ? 'n/a' : round1(sleepAvg) + ' h') + ', fatigue ' + (fatAvg === null ? 'n/a' : round1(fatAvg) + '/5') + '; ' + cause, undefined, fix2);
    }
    var hNow = nowW[0].hHours, hPrev = nowW[1].hHours;
    if (hPrev > 0 && hNow < 0.6 * hPrev) add('h-hours-falling', 'low', 'Hard hours dropping', 'Last week ' + round1(hNow) + ' h, week before ' + round1(hPrev) + ' h', undefined, 'Put hard problems first in each session; easy review is not H-hours.');
    // Low score chapters.
    var mr = masteryReport(state, today, { items: p.items });
    if (mr.low) {
      var lows = mr.queue.filter(function (q) { return q.status === 'low'; });
      add('low-mastery', 'medium', 'Low score in ' + plural(mr.low, 'chapter'), itemLabels(lows.map(function (q) { return q.id; })) + ' (scored below ' + D.masteryThresholds.revise + '/12)', undefined,
        'Stay on them for up to ' + K.revisionCapWeeks + ' extra weeks (the plan adds ' + Math.round(K.revisionShare * 100) + '% of each chapter\'s time), then carry them forward and retest. See the revision queue.',
        { href: '#targets' });
    }
    // Missing set-up.
    if (!(st.examWeeks && st.examWeeks.length)) add('no-exam-weeks', 'low', 'No exam weeks entered', 'All projections ignore exam time; a typical year adds about ' + Math.round(K.examDayShare * 100) + '% extra days', undefined, 'Use "Add exam week" for each exam week; the plan shifts at once.');
    var unk = p.items.filter(function (i) { return i.excludedUnknown && i.tag !== 'optional'; });
    if (unk.length) add('unknown-totals', 'info', unk.length + ' item(s) without a known total', itemLabels(unk.map(function (i) { return i.id; })), undefined, 'Enter the total (open-ended practice stays out of projections).');
    var ass = p.items.filter(function (i) { return i.assumedTotal && i.included; });
    if (ass.length) add('assumed-pages', 'info', ass.length + ' chapter page total(s) are assumed', 'No chapter pages are known for these items, so an equal share of the book total is used', undefined, 'Enter chapter pages from your copy (item edit).');
    out.forEach(function (r) { if (r.short === undefined) r.short = SHORT_BY[r.id] || ''; });
    out.sort(function (a, b) { return SEV[a.severity] - SEV[b.severity]; });
    return out;
  }

  /* ---------------- load progression and targets ---------------- */

  function retentionOfWeek(state, mon) {
    var due = 0, done = 0, end = S.addDays(mon, 6);
    (state.problems || []).forEach(function (p) {
      if (!p || !S.isISO(p.date)) return;
      S.resolveDates(p.date, p.result).forEach(function (d, i) {
        if (d >= mon && d <= end) { due++; if (p.resolveDone && p.resolveDone[i]) done++; }
      });
    });
    return due ? done / due : null;
  }

  function weekPass(state, w, target) {
    var reasons = [];
    if (!(w.hHours >= K.hFull * K.hShare * target)) reasons.push('Hard hours ' + round1(w.hHours) + ' h below ' + round1(K.hFull * K.hShare * target) + ' h');
    var r = retentionOfWeek(state, w.start);
    if (r !== null && r < K.retentionMin) reasons.push('retention ' + Math.round(r * 100) + '% below 80%');
    if (w.sleep !== null && w.sleep < K.sleepMin) reasons.push('sleep ' + round1(w.sleep) + ' h below 7');
    if (w.fatigue !== null && w.fatigue > K.fatigueMax) reasons.push('fatigue ' + round1(w.fatigue) + ' above 3');
    return reasons;
  }

  // Weekly hour target for the week starting `mon`. It is the user's weekly hours (one source of truth,
  // weeklyBase). Only if the user sets an optional lower "ramp-up start" (settings.startHours) does it
  // start there and rise 10% after 2 consecutive passing non-exam weeks, up to their weekly hours.
  // Exam weeks: 0 and neither count nor break the streak.
  function loadProgression(state, mon, today) {
    var st = state.settings || {}, cap = weeklyBase(st);
    var first = firstLogDate(state);
    if (first && mondayOf(first) >= mon) first = null; // this week's own log must not move this week's goal
    var base = num(st.startHours, 0) > 0 ? Math.min(Number(st.startHours), cap) : cap;
    var begin = first ? mondayOf(first) : mon;
    var startMon = mondayOf(planStartOf(state, today));
    if (begin < startMon) begin = startMon;
    var target = base, streak = 0, held = false, failed = false, reasons = [];
    for (var w = begin; w < mon; w = S.addDays(w, 7)) {
      if (weekIsOff(st, w)) continue;
      var ws = weekStats(state, w), why = weekPass(state, ws, target);
      if (w >= S.addDays(mondayOf(today), 0)) break;
      if (!why.length) { streak++; reasons = []; } else { streak = 0; reasons = why; failed = true; }
      if (streak >= 2) { target = Math.min(cap, target * K.step); streak = 0; reasons = []; failed = false; }
    }
    held = target < cap && failed;
    return { hours: round1(target), base: round1(base), cap: cap, ramp: base < cap, factor: round1(target / base * 100) / 100, held: held, streak: streak, reasons: reasons };
  }

  // `early` (first days of the week in progress): falling short is "in progress", not "behind".
  function statusFor(frac, elapsed, past, early) {
    if (frac >= 1) return 'done';
    if (past) return 'behind';
    if (!(elapsed > 0)) return 'open';
    if (frac >= elapsed * 1.15) return 'ahead';
    if (frac >= elapsed * 0.7) return 'on track';
    return early ? 'in progress' : 'behind';
  }

  function weeklyTargets(state, mon, today) {
    var st = state.settings || {}, end = S.addDays(mon, 6);
    var exam = weekIsExam(st, mon);
    var prog = loadProgression(state, mon, today);
    var start = planStartOf(state, today);
    // Weeks that end before the plan starts are never graded and carry no target.
    if (end < start) {
      return { week: mon, exam: false, beforeStart: true, hours: 0, laneHours: { M: 0, P: 0 }, load: prog, targets: [], tests: [], status: 'before plan start' };
    }
    // The week the plan starts in may be partial (start mid-week): target and pro-rata run from the start day.
    var from = mon > start ? mon : start, span = S.diffDays(end, from) + 1;
    var hol = weekIsHoliday(st, mon), wkHours = hol ? holidayHours(st) : prog.hours;
    var hours = exam ? 0 : round1(wkHours * span / 7);
    // Lane targets use the content hours: the total minus drills and review (exam weeks are drills only: 0).
    var laneTotal = exam ? 0 : contentHours(wkHours) * span / 7;
    var beforeWeek = S.addDays(mon, -1);
    // Remaining effort at the start of the week, so the target stays fixed while you work.
    var ctx = makeCtx(state, beforeWeek, {});
    var targets = [], units = unitsInRange(state, mon, end, today);
    var daysIn = Math.max(0, Math.min(span, S.diffDays(today, from) + 1)), elapsed = daysIn / span, past = today > end;
    var early = daysIn < 3, notStarted = !past && !(state.logs || []).length;
    function grade(frac) { return notStarted && frac < 1 && elapsed > 0 ? 'not started' : statusFor(frac, elapsed, past, early); }
    // Same split as the projection: both lanes 55/45, all to one lane when the other has nothing it can start this week.
    var seqs = { M: laneSequence(ctx, 'M'), P: laneSequence(ctx, 'P') };
    function laneActive(lane) {
      var cur = seqs[lane].filter(function (b) { return !b.done && b.hours > 0; })[0];
      return !!cur && (!cur.notBefore || cur.notBefore <= end);
    }
    var shares = laneShares(laneActive('M'), laneActive('P'));
    ['M', 'P'].forEach(function (lane) {
      var left = laneTotal * shares[lane];
      seqs[lane].forEach(function (blk) {
        blk.itemIds.forEach(function (id) {
          var it = ctx.byId[id];
          if (left < 0.25 || !it || it.remaining === null || it.remaining <= 0 || blk.done) return;
          var rate = rateOfItem(state, it, beforeWeek);
          var perUnit = 1 / rate.perHour + (it.total ? it.exPlanned / it.total : 0) * rate.minPerEx / 60;
          var n = Math.min(it.remaining, left / perUnit);
          if (n <= 0) return;
          left -= n * perUnit;
          var pagesNote = '', amount, label;
          if (it.unit === 'chapters') {
            var ppu = (RATES[it.book] && RATES[it.book].pagesPerUnit) || 50;
            amount = Math.max(1, Math.round(n * ppu)); label = 'about ' + amount + ' pages (assumed ' + ppu + ' pages per chapter)';
          } else if (it.unit === 'pages') {
            amount = Math.max(1, Math.floor(n));
            var a = (it.pageStart !== null ? it.pageStart : 1) + Math.floor(it.done);
            label = 'pp. ' + a + '-' + (a + amount - 1) + (it.pageStart === null ? ' of the chapter (chapter-relative)' : '');
          } else {
            amount = Math.max(1, Math.floor(n)); label = amount + ' ' + it.unit.replace(/s$/, amount === 1 ? '' : 's');
            if (amount !== 1 || it.unit === 'lectures') label = amount + ' ' + it.unit;
          }
          var ex = it.total ? Math.round(n * it.exPlanned / it.total) : 0;
          var logged = units[id] || 0;
          var goalUnits = it.unit === 'chapters' ? amount / ((RATES[it.book] && RATES[it.book].pagesPerUnit) || 50) : amount;
          var frac = goalUnits > 0 ? logged / goalUnits : 0;
          targets.push({
            key: mon + '|' + id, itemId: id, lane: lane, blockId: blk.id, unit: it.unit, units: goalUnits, amount: amount, exercises: ex, hours: round1(n * perUnit),
            text: BOOK_LABEL[it.book] + ' ' + it.title.replace(/\s*\(.*$/, '') + ': ' + label + (ex ? ' and ' + ex + ' exercises' : ''),
            done: round1(logged), status: grade(frac), estimate: it.rateEstimate
          });
        });
      });
    });
    // Manual tests: exit tests of blocks projected to end this week.
    var tests = [];
    var proj = project(state, beforeWeek, {});
    proj.blocks.forEach(function (b) {
      if (!b.done && !b.skipped && b.likely.end >= mon && b.likely.end <= end && BLOCK_ITEMS[b.id]) {
        var key = mon + '|test:' + b.id, blk = blockDefOf(b.id);
        tests.push({ key: key, blockId: b.id, text: 'Exit test ' + blockName(b.id) + ': ' + (blk ? blk.exitTest : ''), done: !!(state.ticks && state.ticks[key]) || scorePassed(state, b.id), byScore: scorePassed(state, b.id), score: bestScore(state, b.id), min: exitMinOf(b.id), manual: true });
      }
    });
    var open = targets.length ? targets : [];
    var pct = open.length ? avg(open.map(function (t) { return Math.min(1, t.done / t.units); })) : null;
    var status = exam ? 'exam week' : !open.length ? 'no targets' : past ? (pct >= 1 ? 'done' : 'behind') : grade(pct);
    var hoursPct = hours > 0 ? weekStats(state, mon).hours / hours : null;
    if (!past && !exam && open.length && hoursPct !== null) status = statusFor(Math.max(pct, 0), elapsed, false) === 'done' ? 'done' : status;
    return { week: mon, exam: exam, holiday: hol, hours: hours, laneHours: { M: round1(laneTotal * shares.M), P: round1(laneTotal * shares.P) }, shares: shares, split: hoursSplit(wkHours), load: prog, targets: targets, tests: tests, status: status };
  }

  /* ---------------- monthly milestones ---------------- */

  function monthEnd(month) {
    var y = +month.slice(0, 4), m = +month.slice(5, 7);
    return S.addDays(S.toISO(Math.round(Date.UTC(y, m, 1) / 86400000)), -1);
  }

  // Interpolate a cumulative target between plan start (0) and the milestone-table minima (docs/06).
  function cumulativeTarget(metric, date, planStart) {
    var pts = [{ d: planStart, v: 0 }];
    var stops = { 'End Y1 (Aug 2027)': '2027-08-31', 'End Y2 (Aug 2028)': '2028-08-31', 'End Y3 (Aug 2029)': '2029-08-31' };
    D.milestones.forEach(function (m) {
      if (m.metric !== metric) return;
      var key = Object.keys(stops).filter(function (k) { return m.period.indexOf(k.slice(0, 6)) === 0; })[0];
      var v = parseInt(m.min, 10);
      if (key && isFinite(v)) pts.push({ d: stops[key], v: v });
    });
    pts.sort(function (a, b) { return a.d < b.d ? -1 : 1; });
    for (var i = 1; i < pts.length; i++) {
      if (date <= pts[i].d) {
        var span = S.diffDays(pts[i].d, pts[i - 1].d) || 1;
        return Math.round(pts[i - 1].v + (pts[i].v - pts[i - 1].v) * Math.max(0, S.diffDays(date, pts[i - 1].d)) / span);
      }
    }
    return pts[pts.length - 1].v;
  }

  function monthlyMilestones(state, month, today) {
    var out = [], from = month + '-01', to = monthEnd(month);
    var st = state.settings || {}, planStart = planStartOf(state, today);
    if (to < planStart) return out; // months that end before the plan starts are not graded
    var asOf = to < today ? to : today;
    var mfrom = planStart > from ? planStart : from;
    var elapsedFrac = today >= mfrom && today <= to ? (S.diffDays(today, mfrom) + 1) / (S.diffDays(to, mfrom) + 1) : 1;
    var p = project(state, today, {});
    p.blocks.forEach(function (b) {
      if (!BLOCK_ITEMS[b.id] || b.done || b.skipped) return;
      if (b.likely.end >= from && b.likely.end <= to) {
        var key = month + '|exit:' + b.id, blk = blockDefOf(b.id) || {};
        out.push({ key: key, text: 'Finish ' + b.id + ' and pass its exit test: ' + blk.exitTest, actual: !!(state.ticks && state.ticks[key]) || scorePassed(state, b.id), byScore: scorePassed(state, b.id), target: true, status: (state.ticks && state.ticks[key]) || scorePassed(state, b.id) ? 'done' : (to < today ? 'behind' : 'open'), manual: true });
      }
    });
    var cses = B.items.filter(function (i) { return i.book === 'cses'; });
    var solved = 0, items = itemList(state, asOf, { scope: 'all' });
    items.forEach(function (i) { if (i.book === 'cses') solved += i.done; });
    cses.length && out.push(trackStatus(month + '|cses', 'CSES problems solved by end of month', Math.round(solved), cumulativeTarget('CSES solved', to, planStart), to < today, from > today, elapsedFrac));
    var contests = (state.metrics || []).filter(function (m) { return m && m.kind === 'cf' && S.isISO(m.date) && m.date >= from && m.date <= to && m.date <= today; }).length;
    out.push(trackStatus(month + '|contests', 'Contests this month (lower end of docs/07)', contests, K.contestsPerMonth, to < today, from > today, elapsedFrac));
    var scored = items.filter(function (i) { return i.mastery !== null; });
    var ok = scored.filter(function (i) { return i.mastery >= 9; }).length;
    if (scored.length) out.push(trackStatus(month + '|mastery', 'Chapters scored 9/12 or more (of ' + scored.length + ' scored)', ok, scored.length, to < today, from > today));
    // Nothing logged yet: nothing can be behind.
    if (!(state.logs || []).length && planStart >= from) out.forEach(function (m) { if (m.status === 'behind' && to >= today) m.status = 'not started'; });
    return out;
  }

  function trackStatus(key, text, actual, target, past, opts_future, elapsed) {
    var frac = target > 0 ? actual / target : 1;
    var scale = elapsed > 0 && elapsed < 1 ? elapsed : 1; // pro-rate inside the current month
    if (!past && scale < 1 && frac < 1 && target * scale < 1) return { key: key, text: text, actual: actual, target: target, manual: false, status: 'open' };
    if (!past && actual === 0 && opts_future) return { key: key, text: text, actual: actual, target: target, manual: false, status: 'open' };
    return { key: key, text: text, actual: actual, target: target, manual: false, status: frac >= 1 ? 'done' : past ? 'behind' : frac >= 0.7 * scale ? 'on track' : 'behind' };
  }

  /* ---------------- simplified view helpers (pure) ---------------- */

  var LANE_NAME = { M: 'Maths', P: 'Programming' };
  function laneName(lane) { return LANE_NAME[lane] || String(lane); }
  // Short subject name of a block title: the part before the first '(' or ':', cut at a comma or space
  // when still longer than 36 characters. 'Calculus III (series, Taylor; 2 wk) then ...' -> 'Calculus III'.
  function shortBlockTitle(title) {
    var t = String(title).split(/\s*[(:]/)[0].replace(/\s+/g, ' ').trim();
    if (t.length <= 36) return t;
    var cut = t.slice(0, 36), c = cut.lastIndexOf(',');
    return (c > 12 ? cut.slice(0, c) : cut.slice(0, cut.lastIndexOf(' ')).replace(/[,\s]+$/, '').replace(/(\s+(and|or|of|the|for|to|with|\+))+$/i, ''));
  }
  // 'M5' -> 'Probability I', 'P13' -> 'GATE full mocks and CS revision', 'M-extra' -> 'Maths extras'. Ids stay M1/P1 internally.
  function blockName(id) {
    var b = blockDefOf(id);
    if (b) return b.short || shortBlockTitle(b.title);
    if (id === 'PROJECT') return 'Projects';
    var x = /^([MP])-extra$/.exec(String(id));
    return x ? LANE_NAME[x[1]] + ' extras' : String(id);
  }
  // Replace whole block ids (M5, P13, M-extra) in prose with block names. A bare id followed by a number
  // ('P1 10, P2 34' cumulative CSES counts) is data, not a block, and is left alone. Also words docs/NN and scope names.
  function plainNames(text) {
    return String(text === undefined || text === null ? '' : text)
      .replace(/\s*\((?:[a-z ]+ )?docs\/\d+\)/gi, '').replace(/,\s*docs\/\d+/g, '').replace(/\bdocs\/\d+\b/g, 'the plan notes')
      .replace(/\b([MP])-extra\b/g, function (m) { return blockName(m); })
      .replace(/\b([MP])(\d{1,2})\b(?!\s+\d)/g, function (m) { return blockDefOf(m) ? blockName(m) : m; })
      .replace(/\bscope (essential|core|all)\b/gi, function (m, sc) { return 'covering ' + scopeName(sc).toLowerCase(); })
      .replace(/\bH-hours\b/g, 'Hard hours')
      .replace(/\b(Stretch|stretch)(es)?(\/optional)?\b/g, function (m, w) { return w === 'Stretch' ? 'Extra' : 'extra'; })
      .replace(/\b(Mastery|mastery)\b/g, function (m, w) { return w === 'Mastery' ? 'Score' : 'score'; })
      .replace(/\b(maths|programming) lane\b/gi, '$1')
      .replace(/\blanes\b/gi, 'subjects').replace(/\blane\b/gi, 'subject')
      .replace(/\bpessimistic\b/gi, 'worst case').replace(/\boptimistic\b/gi, 'best case')
      .replace(/\bprojected\b/gi, 'expected');
  }
  var SCOPE_NAME = { all: 'Everything', core: 'Must-do + extra', essential: 'Must-do only' };
  function scopeName(scope) { return SCOPE_NAME[scope] || String(scope); }
  // Days margin as words: 12 -> '12 days to spare', -1 -> '1 day late', 0 -> 'on the day', null -> ''.
  function marginText(days) {
    if (days === null || days === undefined || !isFinite(days)) return '';
    var n = Math.abs(Math.round(days)), u = n === 1 ? 'day' : 'days';
    return n === 0 ? 'on the day' : days > 0 ? n + ' ' + u + ' to spare' : n + ' ' + u + ' late';
  }

  /* ---------------- book-first syllabus (pure) ---------------- */

  var GOAL_NAME = { gate: 'GATE', quant: 'Quant', aiml: 'AI/ML', swe: 'SWE' };
  var PRIORITY_NAME = { essential: 'Must-do', stretch: 'Extra', optional: 'Optional' };
  // Order of the book rows: your main books first, then GATE subject books, then the later resources.
  var BOOK_ORDER = ['rosen', 'ads', 'ross', 'strang', 'o1801', 'o1806', 'o1802', 'cph', 'cses', 'learncpp', 'pyml', 'sklearn', 'stat110', 'mit6006', 'leetcode', 'sprint', 'codeforces',
    'pw', 'gateoverflow', 'quantpz', 'o18650', 'wasser'];
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  // '2027-02-14' -> 'Feb 2027'.
  function monthYear(iso) {
    return S.isISO(iso) ? MONTHS[Number(iso.slice(5, 7)) - 1] + ' ' + iso.slice(0, 4) : '';
  }
  // The block that schedules an item: its engine block, its topic block, or the lane's extras block.
  function blockOfItem(id) {
    if (PROJECT_ITEMS[id]) return 'PROJECT';
    if (TRACK_BLOCK[id]) return TRACK_BLOCK[id];
    var found = null;
    Object.keys(BLOCK_ITEMS).forEach(function (k) { if (BLOCK_ITEMS[k].indexOf(id) >= 0) found = k; });
    if (found) return found;
    var it = itemById()[id];
    return (it && LANE_OF[it.book] ? LANE_OF[it.book] : 'M') + '-extra';
  }
  // Books with their chapter rows for the Syllabus view. Each row: priority, goals, scheduled block and month,
  // status and progress. Rows the plan does not need (skip) are kept apart in `skipped`.
  function syllabusBooks(state, today, opts) {
    var p = (opts && opts.projection) || project(state, today, {});
    var rec = {}, endOf = {};
    p.blocks.forEach(function (b) { rec[b.id] = b; b.items.forEach(function (i) { endOf[i.id] = i.end.likely; }); });
    var byBook = {};
    p.items.forEach(function (i) {
      var block = blockOfItem(i.id), r = rec[block], when, whenISO = null;
      if (block === 'PROJECT') when = 'Projects, Stage 1 (project hours)';
      else if (r) {
        whenISO = endOf[i.id] || r.likely.end;
        when = blockName(block) + (r.done ? ', done' : r.skipped ? ', skipped (goals)' : ', by ' + monthYear(whenISO));
      } else when = blockName(block) + ', if time allows';
      var meta = itemById()[i.id];
      var row = {
        id: i.id, book: i.book, title: i.title, tag: i.tag, priority: PRIORITY_NAME[i.tag], goals: i.goals.slice(), goalNames: i.goals.map(function (g) { return GOAL_NAME[g]; }),
        skip: i.skip, goalOff: i.goalOff, override: i.override, overrideReason: i.overrideReason, defaultTag: i.defaultTag, defaultPriority: PRIORITY_NAME[i.defaultTag], custom: i.custom, track: i.track, block: block, blockName: blockName(block), when: when, whenISO: whenISO, finished: i.finished, pct: i.pct,
        status: i.finished ? 'Done' : (i.frac > 0 || i.logged > 0 || i.entered > 0 ? 'In progress' : 'Not started'),
        total: i.total, unit: i.unit, verified: i.verified, pagesAssumed: i.assumedTotal || (i.unit === 'chapters' && !i.track && i.total !== null && !!(RATES[i.book] && RATES[i.book].pagesPerUnit)),
        topicsNeeded: i.topicsNeeded, topicsDone: i.topicsDone, topicsVerified: !!(meta && meta.topicsVerified), item: i
      };
      (byBook[i.book] = byBook[i.book] || []).push(row);
    });
    PLAN.books.forEach(function (b) { if (b.own && !byBook[b.id]) byBook[b.id] = []; });   // your own resource with no chapter yet still shows
    var ordered = PLAN.bookOrder && PLAN.bookOrder.length ? PLAN.bookOrder : BOOK_ORDER;
    var ids = ordered.filter(function (id) { return byBook[id]; }).concat(Object.keys(byBook).filter(function (id) { return ordered.indexOf(id) < 0; }));
    return ids.map(function (id) {
      var b = BOOKS[id], all = byBook[id], off = all.filter(function (r) { return r.goalOff; });
      all = all.filter(function (r) { return !r.goalOff; });
      var needed = all.filter(function (r) { return !r.skip; });
      var done = needed.filter(function (r) { return r.finished; }).length;
      return {
        id: id, title: b.title, author: b.author, edition: b.edition, source: b.source, verified: b.verified, note: b.note || '', caution: b.caution || '', rowWord: b.rowWord || 'chapters',
        rows: needed, skipped: all.filter(function (r) { return r.skip; }), goalOff: off, custom: !!b.custom,
        counts: { needed: needed.length, done: done, essential: needed.filter(function (r) { return r.tag === 'essential'; }).length, skipped: all.length - needed.length, goalOff: off.length },
        pct: needed.length ? Math.round(needed.reduce(function (a, r) { return a + r.pct; }, 0) / needed.length) : 0
      };
    });
  }

  // Collapse every row that shares a deadlineId (one per block feeding that deadline) into one row
  // with the worst severity, the smallest margin and a single fix. Rows without a deadlineId, and
  // deadlines with a single row, pass through unchanged. Input order of first appearance is kept,
  // then rows are sorted by severity as risks() does.
  function mergeRisks(list) {
    var groups = {}, order = [];
    list.forEach(function (r) {
      if (r && r.deadlineId) { (groups[r.deadlineId] = groups[r.deadlineId] || []).push(r); }
    });
    var emitted = {};
    list.forEach(function (r) {
      if (!r.deadlineId || groups[r.deadlineId].length < 2) { order.push(r); return; }
      if (emitted[r.deadlineId]) return;
      emitted[r.deadlineId] = true;
      var g = groups[r.deadlineId];
      var worst = g.reduce(function (a, b) { return SEV[b.severity] < SEV[a.severity] ? b : a; });
      var tight = g.reduce(function (a, b) { return (b.marginDays !== null && (a.marginDays === null || b.marginDays < a.marginDays)) ? b : a; });
      var neg = g.filter(function (x) { return x.marginDays !== null && x.marginDays < 0; });
      var fix, short, hoursDelta;
      if (neg.length) {
        var needs = neg.map(function (x) { return x.hoursNeeded; }), unreachable = needs.some(function (n) { return n === null || n === undefined; });
        var drop = Math.max.apply(null, neg.map(function (x) { return x.dropCount || 0; }));
        var parts = [];
        parts.push(unreachable ? 'More hours alone cannot close it' : 'Need ' + Math.max.apply(null, needs) + ' h/week');
        if (drop > 0) parts.push((unreachable ? '; drop ' : ' or drop ') + drop + (drop === 1 ? ' chapter' : ' chapters'));
        fix = parts.join('') + '.';
        var deltas = neg.map(function (x) { return x.hoursDelta; }).filter(function (x) { return x !== undefined; });
        short = !unreachable && deltas.length ? '+' + Math.max.apply(null, deltas) + ' h/week' : drop > 0 ? 'drop ' + drop + ' extra ' + (drop === 1 ? 'chapter' : 'chapters') : 'more hours alone will not fix it';
        hoursDelta = !unreachable && deltas.length ? Math.max.apply(null, deltas) : undefined;
      } else { fix = g[0].fix; short = g[0].short; }
      order.push({
        id: 'deadline-' + r.deadlineId, severity: worst.severity, title: r.deadlineTitle || r.title,
        evidence: g.length + ' blocks feed this date. Tightest: ' + blockName(tight.blockId) + ', ' + marginText(tight.marginDays),
        marginDays: tight.marginDays, fix: fix, short: short, hoursDelta: hoursDelta, deadlineId: r.deadlineId, blockIds: g.map(function (x) { return x.blockId; }), count: g.length
      });
    });
    return order.map(function (r, i) { return { r: r, i: i }; })
      .sort(function (a, b) { return (SEV[a.r.severity] - SEV[b.r.severity]) || (a.i - b.i); })
      .map(function (x) { return x.r; });
  }

  // Essential items of a block inside the current scope are all finished (total known and reached).
  // Blocks with no essential item in scope, or no items, are never auto-done.
  function blockAutoDone(state, today, blockId) {
    var ids = BLOCK_ITEMS[blockId];
    if (!ids) return false;
    var items = itemList(state, today, {}), byId = {};
    items.forEach(function (i) { byId[i.id] = i; });
    var ess = ids.map(function (id) { return byId[id]; }).filter(function (i) { return i && i.tag === 'essential' && !i.goalOff && !i.userSkip; });
    if (!ess.length) return false;
    return ess.every(function (i) { return i.total !== null && i.remaining === 0; });
  }

  function lastLogDate(state, today, itemIds) {
    var set = {}; itemIds.forEach(function (x) { set[x] = true; });
    return (state.logs || []).reduce(function (m, l) {
      return l && set[l.itemId] && S.isISO(l.date) && l.date <= today && (!m || l.date > m) ? l.date : m;
    }, null);
  }

  // blocksDone stays {blockId: iso} (what the schedule reads). Two small maps record intent:
  //   blocksAuto {id: iso}  entries of blocksDone that were set automatically (removed again if the items are no longer finished)
  //   blocksOpen {id: true} blocks the user unticked by hand; auto never marks these done again
  // Entries in blocksDone that are not in blocksAuto are manual and are never removed here.
  // Returns {blocksDone, blocksAuto, changed: [ids newly auto-done], reopened: [ids]} without touching state.
  function syncBlocks(state, today, doneDate) {
    var done = Object.assign({}, state.blocksDone || {}), auto = Object.assign({}, state.blocksAuto || {}), open = state.blocksOpen || {};
    var changed = [], reopened = [];
    var items = itemList(state, today, {}), byId = {};
    items.forEach(function (i) { byId[i.id] = i; });
    Object.keys(BLOCK_ITEMS).forEach(function (id) {
      var ess = BLOCK_ITEMS[id].map(function (x) { return byId[x]; }).filter(function (i) { return i && i.tag === 'essential' && !i.goalOff && !i.userSkip; });
      var auto_ = ess.length > 0 && ess.every(function (i) { return i.total !== null && i.remaining === 0; });
      // Done date = last log that contributed to this block's items. Blocks finished by baseline progress alone
      // get no done date: stamping today would move projections without any logging.
      var date = lastLogDate(state, today, BLOCK_ITEMS[id]);
      if (auto_ && !open[id] && !done[id]) { if (date) { done[id] = date; auto[id] = date; changed.push(id); } }
      else if (!auto_ && auto[id]) { delete done[id]; delete auto[id]; reopened.push(id); }
      else if (auto[id] && !done[id]) delete auto[id];
    });
    return { blocksDone: done, blocksAuto: auto, changed: changed, reopened: reopened };
  }

  // Manual tick or untick of a block. Returns new {blocksDone, blocksAuto, blocksOpen}.
  function setBlockDone(state, blockId, isDone, date) {
    var done = Object.assign({}, state.blocksDone || {}), auto = Object.assign({}, state.blocksAuto || {}), open = Object.assign({}, state.blocksOpen || {});
    delete auto[blockId];
    if (isDone) { done[blockId] = date; delete open[blockId]; } else { delete done[blockId]; open[blockId] = true; }
    return { blocksDone: done, blocksAuto: auto, blocksOpen: open };
  }

  function optNum(v) { return v === '' || v === null || v === undefined ? null : Number(v); }

  // One session entry. Targets, chapter progress and block progress all read the log, so adding the
  // entry updates them; blocks whose essential items are now finished are marked done (see syncBlocks).
  // Returns {ok: true, state, entry, newlyDone} with a new state object (input untouched) or {ok: false, error}.
  function logSession(state, input, today) {
    syncCustom(state);
    var e = input || {}, it = e.itemId ? itemById()[e.itemId] : null;
    if (!S.isISO(e.date)) return { ok: false, error: 'Enter a valid date.' };
    if (e.itemId && !it) return { ok: false, error: 'Unknown item: ' + e.itemId };
    var hours = optNum(e.hours);
    if (hours === null || !isFinite(hours) || hours < 0 || hours > 24) return { ok: false, error: 'Hours must be between 0 and 24.' };
    var entry = { id: e.id || 'L' + e.date + '-' + ((state.logs || []).length + 1), date: e.date, lane: it ? LANE_OF[it.book] : (e.lane === 'P' ? 'P' : e.lane === 'other' ? 'other' : 'M'),
      topic: String(e.topic || (it ? itemLabel(it.id) : '')).trim().slice(0, 200), hours: hours };
    var ids = {}; (state.logs || []).forEach(function (l) { ids[l.id] = true; });
    var n = 1; while (ids[entry.id]) entry.id = 'L' + e.date + '-' + ((state.logs || []).length + (++n));
    var h = optNum(e.hHours);
    if (h !== null && (!isFinite(h) || h < 0 || h > hours)) return { ok: false, error: 'Hard hours must be between 0 and the total hours.' };
    entry.hHours = h === null ? 0 : h;
    var fat = optNum(e.fatigue), sl = optNum(e.sleep);
    if (fat !== null && (!isFinite(fat) || fat < 1 || fat > 5)) return { ok: false, error: 'Fatigue is 1 to 5.' };
    if (sl !== null && (!isFinite(sl) || sl < 0 || sl > 24)) return { ok: false, error: 'Sleep is 0 to 24 hours.' };
    entry.fatigue = fat === null ? '' : fat;   // skipped stays blank: it is not a 3
    entry.sleep = sl === null ? '' : sl;
    entry.notes = String(e.notes || '').trim().slice(0, 1000);
    entry.attempted = 0; entry.solved = 0;
    if (it) entry.itemId = it.id;
    var topicId = e.topicId ? String(e.topicId) : '';
    if (topicId) {
      if (!it || !topicList(state, it.id).some(function (t) { return t.id === topicId; })) return { ok: false, error: 'That topic is not in this chapter.' };
      entry.topicId = topicId;
    }
    var units = ['pages', 'exercises', 'problems', 'lectures', 'chapters'];
    for (var i = 0; i < units.length; i++) {
      var v = optNum(e[units[i]]);
      if (v === null) continue;
      if (!isFinite(v) || v < 0) return { ok: false, error: 'Enter zero or more for ' + units[i] + '.' };
      entry[units[i]] = v;
    }
    // Your own units (Settings, Log session): {name: amount}. They are kept on the entry and listed; they do not move chapter progress.
    if (e.counts && typeof e.counts === 'object') {
      var counts = {}, any = false;
      Object.keys(e.counts).forEach(function (k) {
        var c = optNum(e.counts[k]);
        if (c === null) return;
        if (!isFinite(c) || c < 0) { any = null; return; }
        counts[String(k).slice(0, 30)] = c; any = any === null ? null : true;
      });
      if (any === null) return { ok: false, error: 'Enter zero or more for your own units.' };
      if (any) entry.counts = counts;
    }
    var next = Object.assign({}, state, { logs: (state.logs || []).concat([entry]) });
    if (topicId && e.topicDone) { var tt = setTopicDone(next, it.id, topicId, true, e.date); next.topics = tt.topics; next.progress = tt.progress; }
    var sync = syncBlocks(next, today || e.date, e.date);
    next.blocksDone = sync.blocksDone; next.blocksAuto = sync.blocksAuto;
    return { ok: true, state: next, entry: entry, newlyDone: sync.changed };
  }

  // Parse a milestone cell like '1100', '>=70%' or '25' into a number; text cells give null.
  function milestoneNumber(cell) {
    var m = /^\s*(?:>=\s*)?(\d+(?:\.\d+)?)\s*%?\s*$/.exec(String(cell === undefined || cell === null ? '' : cell));
    return m ? Number(m[1]) : null;
  }

  // Min / ambitious / exceptional against the current value. row = a data.milestones entry.
  // Numeric rows give {numeric: true, levels: [{name, text, target, reached}], reachedName, next, toNext, frac}
  // where frac (0..1) is current over the exceptional target (the bar's full width). Text rows give numeric: false.
  function milestoneLevels(row, current) {
    var names = ['min', 'ambitious', 'exceptional'];
    var levels = names.map(function (n) { var t = milestoneNumber(row[n]); return { name: n, text: row[n] || '', target: t, reached: false }; });
    var numeric = levels[0].target !== null && levels.every(function (l) { return l.text === '' || l.target !== null; });
    var cur = current === null || current === undefined || current === '' ? null : Number(current);
    if (cur !== null && !isFinite(cur)) cur = null;
    if (!numeric) return { numeric: false, metric: row.metric, current: cur, levels: levels, reachedName: null, next: null, toNext: null, frac: 0 };
    levels = levels.filter(function (l) { return l.target !== null; });
    var reachedName = null, next = null;
    levels.forEach(function (l) { l.reached = cur !== null && cur >= l.target; if (l.reached) reachedName = l.name; });
    for (var i = 0; i < levels.length; i++) if (!levels[i].reached) { next = levels[i].name; break; }
    var top = levels[levels.length - 1].target;
    var nl = levels.filter(function (l) { return l.name === next; })[0];
    return {
      numeric: true, metric: row.metric, current: cur, levels: levels, reachedName: reachedName, next: next,
      toNext: nl && cur !== null ? round1(nl.target - cur) : (nl ? nl.target : null),
      frac: cur === null || top <= 0 ? 0 : Math.max(0, Math.min(1, cur / top))
    };
  }

  // Current value for the milestone metrics the app can read (docs/06 review fields); others give null (tick by hand).
  function milestoneCurrent(state, today, metric) {
    var m = String(metric);
    function last(kind, n) {
      return (state.metrics || []).filter(function (x) { return x && x.kind === kind && S.isISO(x.date) && x.date <= today && isFinite(Number(x.value)); })
        .sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; }).slice(-n).map(function (x) { return Number(x.value); });
    }
    if (m === 'Codeforces rating') { var c = last('cf', 10); return c.length ? Math.round(avg(c)) : null; }
    if (/^Zetamac/.test(m)) {
      var z = last('zetamac', 10).sort(function (a, b) { return a - b; });
      return z.length ? (z.length % 2 ? z[(z.length - 1) / 2] : (z[z.length / 2 - 1] + z[z.length / 2]) / 2) : null;
    }
    var SC = { '18.01SC final exam': 'M6', 'Ross ch 1-4 self-test problems': 'M5' };
    if (SC[m]) return latestScore(state, SC[m]);
    if (m === 'CSES solved') {
      var t = 0; itemList(state, today, { scope: 'all' }).forEach(function (i) { if (i.book === 'cses') t += i.done; });
      return Math.round(t);
    }
    return null;
  }


  // The date the Dashboard status line is about: the GATE main attempt while GATE is on; else the HFT postings date while Quant is on;
  // else the projected end of the plan. Returns {kind: 'gate'|'hft'|'plan', id?, title?, date, daysLeft?}.
  function statusAnchor(state, today, projection) {
    var st = state.settings || {};
    if (gateOn(st)) { var id = gateIds(st).main, d = deadlineOf(state, id, gateTarget(st)); return { kind: 'gate', id: id, title: d ? d.title : id, date: d ? d.date : null, daysLeft: d && S.isISO(d.date) ? S.diffDays(d.date, today) : null }; }
    if (goalsOn(st).quant) { var h = deadlineOf(state, 'HFT28', gateTarget(st)); if (h && S.isISO(h.date)) return { kind: 'hft', id: 'HFT28', title: h.title, date: h.date, daysLeft: S.diffDays(h.date, today) }; }
    var p = projection || project(state, today, {}), end = p.lanes.M.fullEnd.likely > p.lanes.P.fullEnd.likely ? p.lanes.M.fullEnd.likely : p.lanes.P.fullEnd.likely;
    return { kind: 'plan', date: end, daysLeft: S.diffDays(end, today) };
  }
  // Year milestone status. Numeric rows (with a value the app can read) are worked out from it: 'not set', 'min', 'ambitious' or 'exceptional'.
  // override is what the user chose by hand ('' = automatic). Returns {numeric, auto, override, status, manual}.
  function milestoneStatus(state, today, row, override) {
    var cur = milestoneCurrent(state, today, row.metric), info = milestoneLevels(row, cur), ov = override || '';
    if (!info.numeric) return { numeric: false, current: cur, auto: '', override: ov, status: ov || 'not set', manual: true };
    var auto = info.reachedName || 'not set';
    return { numeric: true, current: cur, info: info, auto: auto, override: ov, status: ov || auto, manual: !!ov };
  }

  var pace = {
    K: K, RATES: RATES, BLOCK_ITEMS: BLOCK_ITEMS, PROJECT_ITEMS: PROJECT_ITEMS, PW_WEEKS: PW_WEEKS, LANE_OF: LANE_OF, LANE_SHARE: LANE_SHARE,
    mondayOf: mondayOf, addExamWeek: addExamWeek, removeExamWeek: removeExamWeek, examBusy: examBusy, allBusy: allBusy,
    statusFor: statusFor, checkpointDate: checkpointDate, itemList: itemList, rateFor: rateFor, weeklyHoursBand: weeklyHoursBand, weeklyBase: weeklyBase, hoursSetting: hoursSetting, planStartOf: planStartOf,
    averageOf: averageOf, hoursSplit: hoursSplit, contentHours: contentHours, gateTarget: gateTarget, gateIds: gateIds, blocksOf: blocksOf, deadlineOf: deadlineOf,
    schedule: schedule, conflicts: conflicts, fitBoth: fitBoth, gateMargins: gateMargins, checkpoints: checkpoints,
    project: project, typicalExamDays: typicalExamDays, examAllowanceText: examAllowanceText, gate2030Checkpoint: gate2030Checkpoint, hoursNeeded: hoursNeeded, dropToFit: dropToFit, fitReport: fitReport,
    risks: risks, riskCounts: riskCounts, mergeRisks: mergeRisks, logSession: logSession, syncBlocks: syncBlocks, setBlockDone: setBlockDone, blockAutoDone: blockAutoDone,
    projectReading: projectReading, masteryReport: masteryReport, masteryClass: masteryClass, masteryChipText: masteryChipText, exitTestPassed: exitTestPassed, exitTestPending: exitTestPending,
    setMastery: setMastery, carryForward: carryForward, setWeakCheck: setWeakCheck, CHECKS: CHECKS, laneShares: laneShares, COMPANION_KEEP: COMPANION_KEEP, COMPANION_SOLE: COMPANION_SOLE, isCompanion: isCompanion,
    syllabusBooks: syllabusBooks, blockOfItem: blockOfItem, topicList: topicList, chapterFraction: chapterFraction, gateTopics: gateTopics, setTopicDone: setTopicDone, setTopicSkip: setTopicSkip, addCustomTopic: addCustomTopic, renameCustomTopic: renameCustomTopic, removeCustomTopic: removeCustomTopic, pagesPerChapter: pagesPerChapter, monthYear: monthYear, GOAL_NAME: GOAL_NAME, PRIORITY_NAME: PRIORITY_NAME, TRACK_BLOCK: TRACK_BLOCK,
    milestoneLevels: milestoneLevels, milestoneCurrent: milestoneCurrent, milestoneNumber: milestoneNumber, laneName: laneName, blockName: blockName, shortBlockTitle: shortBlockTitle, plainNames: plainNames, scopeName: scopeName, marginText: marginText, itemLabel: itemLabel, itemLabels: itemLabels, weeklyReport: weeklyReport, monthlyReport: monthlyReport, loadProgression: loadProgression,
    weeklyTargets: weeklyTargets, monthlyMilestones: monthlyMilestones, monthEnd: monthEnd,
    syncCustom: syncCustom, planOf: planOf, blockDefOf: blockDefOf, calculatedHours: calculatedHours, allItems: allItems, customBooks: customBooks, cleanCustomItem: cleanCustomItem, nextCustomId: nextCustomId, removeCustomItem: removeCustomItem, CUSTOM_UNITS: CUSTOM_UNITS, CUSTOM_RATE: CUSTOM_RATE,
    goalsOn: goalsOn, gateOn: gateOn, GOAL_IDS: GOAL_IDS, GOAL_NAME: GOAL_NAME, deadlineHidden: deadlineHidden, setPriority: setPriority, resetPriority: resetPriority, PRIORITY_VALUES: PRIORITY_VALUES,
    holidayHours: holidayHours, weekIsHoliday: weekIsHoliday, weekIsExam: weekIsExam, addHolidayWeek: addHolidayWeek, removeHolidayWeek: removeHolidayWeek,
    exitMinOf: exitMinOf, testScoresOf: testScoresOf, bestScore: bestScore, latestScore: latestScore, scorePassed: scorePassed, addTestScore: addTestScore, metricSeries: metricSeries,
    rateOfItem: rateOfItem, statusAnchor: statusAnchor, milestoneStatus: milestoneStatus
  };

  A1.pace = pace;
  if (typeof module !== 'undefined' && module.exports) module.exports = pace;
})(typeof window !== 'undefined' ? window : globalThis);
