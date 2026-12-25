/*
 * data.js - all plan content for the Artemis1 planner. Source of truth: docs/.
 *
 * Classic script. In the browser it sets window.A1.data; in Node,
 * require('./app/js/data.js') returns the same object. It does not depend on
 * schedule.js. Dates are ISO 'YYYY-MM-DD'.
 *
 * Shape of A1.data
 *   version: number
 *   asOf: iso                                  date the docs were written
 *   profile: [{area, level, fix}]              docs/00 starting point
 *   lanes: [{id: 'M'|'P', title, hoursPerCollegeWeek}]
 *   blocks: [{id, lane, short, title, weeks, notBefore|null, sources, exitTest, exitMin (number, % needed; only where the exit test has one: a logged test score at or above it ticks the exit test),
 *             dependsDeadline: [deadlineId], note?, post?, conditional?, goals? (only blocks with no rows of their own: the goals that need them)}]
 *     `weeks` is NOT a schedule. Dates come from one place, the effort model (pace.js project()). `weeks` is used only as the
 *     effort fallback of a block with no tracked items: weeks x content hours of a plan week (planHoursPerWeek minus drills and review) x lane share.
 *     This list is the GATE 2029 layout (GATE29 is the deadline the GATE blocks feed). blocksFor(2030), the default, derives the GATE 2030 layout.
 *     short: display name (at most 30 characters) used in charts and prose; title is the full name.
 *     post: true marks blocks after GATE 2029; they never count toward lane ends or GATE checks.
 *     conditional: true marks a block that runs only if needed (GATE 2030 prep).
 *     In lane order. Dates: pace.project(); docs/01-roadmap-timeline.md lists them from `node scripts/gen-doc-tables.js` (no exam weeks, 22 h).
 *   gateVariants: {2030: {...}}                 how the block list changes when GATE 2030 is the main attempt (see blocksFor)
 *   blocksFor(target) -> blocks                 the block list for the main attempt (2030 default | 2029)
 *   outlineFor(target), gaFromFor(target), deadlineTitle(id, target), syllabusBlock(item, target)
 *   outline: [{period, laneM, laneP, notes}]   years 3-4, not scheduled
 *   syllabus: [{id, blockId, title, source, guidance, target}]   docs/02
 *   exerciseRules: [{source, rule}]
 *   targets: [{item, min, ambitious}]
 *   deadlines: [{id, goal?: 'gate'|'quant' (hidden when that goal is switched off in Settings), title, date|null, kind: 'hard'|'expected'|'recurring',
 *                verify: true, url|null, links: [{label, url}], action, note}]
 *     docs/04. Dates never shift with busy periods.
 *   milestones: [{period, metric, min, ambitious, exceptional}]   docs/06
 *   reviewFields: [{field, how}]
 *   decisionRules: [{trigger, rule}]
 *   mistakeTags: [12 strings]                  docs/05, fixed list
 *   classifications: [{code, meaning, record}] S, S*, M, T
 *   rubric: [{criterion, levels: [l0, l1, l2]}]  mastery /12
 *   masteryThresholds: {advance: 10, revise: 8}
 *   stuckRule: [{type, alone, then}]
 *   weekly: [{kind: 'college'|'holiday'|'exam'|'deload', hours, items: [{item, hours}]}]
 *   resources: {core: [...], gate: [...], optional: [...]}   docs/03
 *   collegeDays: [{day, M, P}]                 docs/07 example week; planner uses it
 *   gaFrom: iso                                weekly GA set on Sundays until GATE29
 *   planHoursPerWeek: number                   total study hours in a plan week (lanes + drills + review); the reference figure until the user sets hours
 *   projects: {title, hoursPerWeek, learnItems, stages: [{id: 'S0'..'S5', name, short, when, start, end, hoursMin, hoursMax, dependsDeadline?: [deadlineId] (S2: HFT28),
 *             deliverable, items: [{key, text}], learn, interview, measure, mistakes}], extensions: [{id, name, note}],
 *             mistakes: [{tag, stages}], honestNote, sources}   docs/11; tracked in the Projects view, not in the study lanes
 *   settings: {planStart, capacity: {college, holiday (default 35: hours per holiday week), exam}, gateTarget: 2030 | 2029 (main GATE attempt),
 *              busyPeriods: [{start, end, label, estimate}]}
 *     busyPeriods default to an empty list: the user adds real exam weeks.
 */
(function (root) {
  'use strict';

  var GATE = 'GATE29';

  var data = {
    version: 1,
    asOf: '2026-12-19',

    profile: [
      { area: 'Calculus', level: 'High-school only', fix: 'From scratch: M2, M3, M6, M11' },
      { area: 'Linear algebra', level: 'High-school only', fix: 'From scratch: M7, M8' },
      { area: 'Discrete maths', level: 'Rosen 1.1-1.5 read, no proofs', fix: 'M1, M4, M10' },
      { area: 'Probability, statistics', level: 'School only', fix: 'M5, M6, M9, M12, 18.650 in year 3' },
      { area: 'Python', level: 'Fundamentals, OOP, NumPy, MIT 6.0001 to about PS4', fix: 'Enough for IMC Prosperity 2027 as practice' },
      { area: 'C', level: 'Pointers, structs, dynamic memory', fix: 'Fast start on C++ (P1)' },
      { area: 'DSA / CP', level: 'Arrays only, no rating', fix: 'P1-P6' },
      { area: 'College', level: 'Tier-4 private, JEE Main 80th percentile', fix: 'Pedigree filter is the main obstacle' },
      { area: 'Hardware', level: '4 GB Pentium laptop, phone', fix: 'Online judges and g++; no heavy tools' }
    ],

    lanes: [
      { id: 'M', title: 'Maths and theory', hoursPerCollegeWeek: '10-12' },
      { id: 'P', title: 'Programming, CS, CP', hoursPerCollegeWeek: '8-10 incl. 1-2 contests' }
    ],

    blocks: [
      { id: 'M1', lane: 'M', short: 'Proofs (Rosen ch 1)', title: 'Proofs: recap Rosen 1.1-1.5, then 1.6-1.8', weeks: 5, notBefore: null, sources: 'Rosen', exitTest: 'Ch 1 Supplementary Exercises timed, >=70%; mastery >=9/12', exitMin: 70, dependsDeadline: [] },
      { id: 'M2', lane: 'M', short: 'Calculus I', title: 'Calculus I: differentiation and its applications', weeks: 5, notBefore: null, sources: '18.01SC Units 1-2', exitTest: 'Unit 1 and Unit 2 exams timed, >=70%', exitMin: 70, dependsDeadline: [] },
      { id: 'M3', lane: 'M', short: 'Calculus II', title: 'Calculus II: definite integral, techniques of integration', weeks: 5, notBefore: null, sources: '18.01SC Units 3-4', exitTest: 'Unit 3 and Unit 4 exams timed, >=70%', exitMin: 70, dependsDeadline: [] },
      { id: 'M4', lane: 'M', short: 'Sets, induction, counting', title: 'Sets, functions, sums, induction, counting', weeks: 6, notBefore: null, sources: 'Rosen 2.1-2.4, 5.1-5.3, 6.1-6.5', exitTest: 'Ch 2, 5, 6 Supplementary sets timed, >=70% each', exitMin: 70, dependsDeadline: [] },
      { id: 'M5', lane: 'M', short: 'Probability I', title: 'Probability I', weeks: 6, notBefore: null, sources: 'Ross ch 1-4 (Stat 110 lectures optional)', exitTest: 'Ross ch 1-4 self-test problems and exercises, timed, >=70%', exitMin: 70, dependsDeadline: ['QF27'] },
      { id: 'M6', lane: 'M', short: 'Calculus III + Probability II', title: 'Calculus III (series, Taylor; 2 wk) then Probability II (4 wk)', weeks: 6, notBefore: null, sources: '18.01SC Unit 5; Ross ch 5-6 (Stat 110 lectures optional)', exitTest: '18.01SC final exam (3 h) >=70%; Ross ch 5-6 self-test problems and exercises, timed, >=65%', exitMin: 70, dependsDeadline: [] },
      { id: 'M7', lane: 'M', short: 'Linear algebra I', title: 'Linear algebra I', weeks: 6, notBefore: null, sources: 'Strang (Linear Algebra and Its Applications, 4th ed.) ch 1-4; 18.06SC Unit I + start of Unit II as the lectures', exitTest: '18.06SC Unit I exam timed, >=70%', exitMin: 70, dependsDeadline: [] },
      { id: 'M8', lane: 'M', short: 'Linear algebra II', title: 'Linear algebra II', weeks: 6, notBefore: null, sources: 'Strang (Linear Algebra and Its Applications, 4th ed.) ch 5-7; 18.06SC Units II-III as the lectures', exitTest: 'Unit II and Unit III exams timed, >=70%', exitMin: 70, dependsDeadline: [] },
      { id: 'M9', lane: 'M', short: 'Probability III', title: 'Probability III', weeks: 5, notBefore: null, sources: 'Ross ch 7-9 (Stat 110 lectures optional)', exitTest: 'Ross ch 7-9 self-test problems and exercises, timed, >=65%', exitMin: 65, dependsDeadline: ['PROS28'] },
      { id: 'M10', lane: 'M', short: 'GATE discrete maths', title: 'GATE discrete maths completion', weeks: 6, notBefore: null, sources: 'Rosen 8, 9, 10, 11.1; Applied Discrete Structures ch 11, 15; GATE Overflow PYQs', exitTest: 'GATE DM PYQ set timed, >=70%', exitMin: 70, dependsDeadline: [GATE] },
      { id: 'M11', lane: 'M', short: 'Multivariable + GATE maths', title: 'Multivariable, selective (2 wk), then GATE engineering maths PYQs (2 wk)', weeks: 4, notBefore: null, sources: '18.02SC Unit 2, Unit 3 Part A; GATE Overflow', exitTest: 'GATE engineering-maths PYQ set timed, >=70%', exitMin: 70, dependsDeadline: [GATE] },
      { id: 'M12', lane: 'M', short: 'Quant probability I', title: 'Quant probability I (entry: M9 done, Ross ch 1-9 mastery >=9/12)', weeks: 6, notBefore: null, sources: 'Brainstellar, Mosteller', exitTest: '20 unseen Brainstellar medium in 3 h, >=60%', exitMin: 60, dependsDeadline: [] },
      { id: 'M13', lane: 'M', short: 'TOC for GATE', title: 'TOC for GATE', weeks: 5, notBefore: null, sources: 'PW lectures (Theory of Computation) + GATE Overflow PYQs', exitTest: 'GATE TOC PYQ set timed, >=70%', exitMin: 70, dependsDeadline: [GATE] },
      { id: 'M14', lane: 'M', short: 'Quant interview set', title: 'Quant interview set: Zhou (3 wk), then Brainstellar hard and timed mental maths (2 wk)', weeks: 5, notBefore: null, sources: 'Zhou; Brainstellar; Zetamac', exitTest: '15 unseen Zhou problems >=60%; Zetamac >=40', exitMin: 60, dependsDeadline: [] },
      { id: 'M15', lane: 'M', short: 'Compilers for GATE', title: 'Compilers for GATE', weeks: 4, notBefore: null, sources: 'PW lectures (Compiler Design) + GATE Overflow PYQs', exitTest: 'GATE compilers PYQ set timed, >=70%', exitMin: 70, dependsDeadline: [GATE] },
      { id: 'M16', lane: 'M', short: 'GATE maths revision', title: 'GATE revision: maths, DM, TOC, compilers (3 wk), then GA and weak topics (1 wk)', weeks: 4, notBefore: '2028-12-21', sources: 'GATE Overflow; own error log', exitTest: 'Mixed timed PYQ sets >=75%', exitMin: 75, dependsDeadline: [GATE], note: 'Slack before: first GATE revision pass (mixed PYQ sets), retests, end-sem exams' },

      { id: 'M17', lane: 'M', short: 'Statistics (MIT 18.650)', title: 'Statistics: MIT 18.650 Statistics for Applications, with Wasserman, All of Statistics', weeks: 10, notBefore: '2029-02-05', sources: '18.650 lecture slides and free problem sets; Wasserman, All of Statistics (ch 5-7, 9-11, 13)', exitTest: '18.650 problem sets done; Wasserman ch 10 and 13 exercises, regression and hypothesis-testing questions timed, >=70%', exitMin: 70, dependsDeadline: [], post: true },
      { id: 'M21', lane: 'M', goals: ['gate'], short: 'GATE 2030 prep (if needed)', title: 'GATE 2030 attempt 2 preparation (only if attempt 1 is weak)', weeks: 18, notBefore: '2029-09-03', sources: 'GATE Overflow; own error log from GATE 2029', exitTest: 'Mixed timed PYQ sets >=75%', exitMin: 75, dependsDeadline: [], post: true, conditional: true, note: 'Conditional: decide by Aug 2029. Skip this block if the GATE 2029 result is good enough.' },

      { id: 'P1', lane: 'P', short: 'C++ foundations', title: 'C++ foundations', weeks: 5, notBefore: null, sources: 'learncpp (selected), CSES Introductory', exitTest: '10 CSES solved; 3 unseen easy problems in C++ in 90 min', dependsDeadline: [] },
      { id: 'P2', lane: 'P', short: 'STL and complexity', title: 'STL and complexity', weeks: 6, notBefore: null, sources: 'CPH ch 1-4, CSES Introductory + Sorting and Searching', exitTest: 'CSES total ~34; 2 CF Div 4/3 contests with >=3 solves', dependsDeadline: [] },
      { id: 'P3', lane: 'P', short: 'Search, greedy, two pointers', title: 'Complete search, greedy, binary search, two pointers, prefix sums', weeks: 7, notBefore: null, sources: 'CPH ch 5-6, 3.3, 8.1, 9.1; CSES S&S', exitTest: 'CSES total ~44; CF rating trend up over last 4 contests', dependsDeadline: [] },
      { id: 'P4', lane: 'P', short: 'Recursion, backtracking, DP', title: 'Recursion, backtracking, DP intro', weeks: 6, notBefore: null, sources: 'CPH 5.3, ch 7; CSES DP', exitTest: '8 CSES DP solved; 2 unseen DP problems in 60 min', dependsDeadline: [] },
      { id: 'P5', lane: 'P', short: 'Graphs and number theory', title: 'Graphs, number theory basics', weeks: 7, notBefore: null, sources: 'CPH ch 11-13, ch 21; CSES Graph, Mathematics; AtCoder ABC', exitTest: 'CSES total >=60; ABC A-C in 60 min', dependsDeadline: ['ICPC27'] },
      { id: 'P16', lane: 'P', short: 'Python for data and ML', title: 'Python for data and ML basics: pandas, then scikit-learn models and time-ordered validation', weeks: 6, notBefore: null, sources: 'Kaggle Learn (Pandas, Intro to Machine Learning, Intermediate Machine Learning); scikit-learn user guide (logistic regression, gradient boosting, TimeSeriesSplit)', exitTest: 'Logistic regression and gradient boosting fitted on a public dataset with TimeSeriesSplit, results written up on one page', dependsDeadline: [], goals: ['quant', 'aiml'], note: 'Needed before IMC Prosperity 2028 (Apr 2028). About 33 h: pandas about 11 h, ML basics about 19 h, exit test 3 h. All hours are estimates.' },
      { id: 'P6', lane: 'P', short: 'GATE DS + Algorithms', title: 'GATE Programming and DS + Algorithms (10 wk), then trees, DSU, MST, segment tree (4 wk)', weeks: 14, notBefore: null, sources: 'PW lectures (Programming and DS, Algorithms) + GATE Overflow PYQs; CPH ch 14-15, 9.2-9.3; CF Div 2', exitTest: 'GATE DS + Algo PYQ set timed >=70%', exitMin: 70, dependsDeadline: [GATE] },
      { id: 'P8', lane: 'P', short: 'GATE Digital Logic', title: 'GATE Digital Logic', weeks: 4, notBefore: null, sources: 'PW lectures (Digital Logic) + GATE Overflow PYQs', exitTest: 'DL PYQ set timed >=70%', exitMin: 70, dependsDeadline: [GATE] },
      { id: 'P9', lane: 'P', short: 'GATE Computer Organization', title: 'GATE Computer Organization and Architecture', weeks: 6, notBefore: null, sources: 'PW lectures (Computer Organization and Architecture) + GATE Overflow PYQs', exitTest: 'COA PYQ set timed >=70%', exitMin: 70, dependsDeadline: [GATE] },
      { id: 'P10', lane: 'P', short: 'Interview sprint', title: 'Interview sprint: timed OA sets, C++ questions, mock interviews', weeks: 4, notBefore: null, sources: 'CF virtual contests; NeetCode 150 (missed patterns only); learncpp', exitTest: '8 timed OA-style sets; 4 mock interviews logged', dependsDeadline: [] },
      { id: 'P11', lane: 'P', short: 'GATE OS', title: 'GATE OS', weeks: 5, notBefore: null, sources: 'PW lectures (Operating System) + GATE Overflow PYQs', exitTest: 'OS PYQ set timed >=70%', exitMin: 70, dependsDeadline: [GATE] },
      { id: 'P12', lane: 'P', short: 'GATE DBMS + Networks', title: 'GATE DBMS (4 wk), then Computer Networks (5 wk)', weeks: 9, notBefore: null, sources: 'PW lectures (Databases, Computer Networks) + GATE Overflow PYQs', exitTest: 'DBMS and CN PYQ sets timed >=70%', exitMin: 70, dependsDeadline: [GATE] },
      { id: 'P13', lane: 'P', goals: ['gate'], short: 'GATE mocks and revision', title: 'GATE full mocks and CS revision', weeks: 4, notBefore: '2028-12-21', sources: 'Paid mock series (only spend); own error log', exitTest: '8 full mocks; last 3 in the target rank band', dependsDeadline: [GATE], note: 'Slack before: first GATE revision pass (mixed PYQ sets), retests, end-sem exams' },
      { id: 'P15', lane: 'P', goals: ['swe', 'quant'], short: 'Full-time interview prep', title: 'Interview prep for full-time recruiting', weeks: 10, notBefore: '2029-08-01', sources: 'CF virtual contests; NeetCode 150 (missed patterns only); Brainstellar; Zetamac', exitTest: '8 timed OA-style sets; 6 mock interviews logged', dependsDeadline: [], post: true }
    ],

    // Years 3-4, not scheduled. This is the GATE 2029 layout; outlineFor(2030), the default, is below.
    outline: [
      { period: 'Feb 2029', laneM: 'GATE 2029 (attempt 1)', laneP: '', notes: 'Blocks M17, M21 and P15 start after the exam. Projects Stage 4 (backtester) starts after it too' },
      { period: 'Feb-Apr 2029', laneM: 'M17 Statistics (18.650 with Wasserman)', laneP: '', notes: 'May-Jul 2029 is left free for a summer internship, slack and the GATE 2029 result' },
      { period: 'Aug-Oct 2029', laneM: 'M21 GATE 2030 prep, only if attempt 1 is weak (decide by Aug 2029)', laneP: 'P15 Interview prep for full-time recruiting', notes: 'Full-time recruiting runs Aug 2029-Jun 2030' },
      { period: 'Jan-Jun 2030', laneM: 'GATE 2030 (attempt 2) only if needed, Feb 2030', laneP: '', notes: 'M.Tech counselling ~Mar-Jun 2030' }
    ],
    outline2030: [
      { period: 'Feb 2029', laneM: 'GATE 2029 (optional practice attempt)', laneP: '', notes: 'Sit it as a real try only if the Oct 2028 full mock says so (Settings, Main GATE attempt). Projects Stage 4 (backtester) starts after it' },
      { period: 'Feb-Apr 2029', laneM: 'M17 Statistics (18.650 with Wasserman)', laneP: '', notes: 'May-Jul 2029 is left free for a summer internship and slack' },
      { period: 'Aug-Oct 2029', laneM: '', laneP: 'P15 Interview prep for full-time recruiting', notes: 'Full-time recruiting runs Aug 2029-Jun 2030. On 1 Sep 2029 check that the essential GATE content is done' },
      { period: 'Dec 2029-Jan 2030', laneM: 'M16 GATE revision, maths and weak topics from your GATE 2029 error log', laneP: 'P13 GATE full mocks and CS revision', notes: 'Fixed 21 Dec 2029 to 17 Jan 2030, just before the exam' },
      { period: 'Feb-Jun 2030', laneM: 'GATE 2030 (main attempt), Feb 2030', laneP: '', notes: 'M.Tech counselling ~Mar-Jun 2030' }
    ],

    exerciseRules: [
      { source: 'Rosen', rule: 'Pick by type. Per section: first odd exercise of each family. Fast: skip the rest of that family. Slow or wrong: next odd one. Starred exercises in focus families, 20-min cap. About 1/3 of a section, 10-15 problems. Review Questions closed-book. Supplementary Exercises as a timed chapter test.' },
      { source: 'MIT OCW Scholar (18.01SC, 18.06SC, 18.02SC)', rule: 'Every problem set in the unit, then the unit exam timed and closed-book before looking at solutions.' },
      { source: 'Ross (probability)', rule: 'Self-test problems and exercises for the chapter, then a timed set. Stat 110 strategic practice sets are optional free extra problems.' },
      { source: 'CPH + CSES', rule: 'Read the chapter, then the matching CSES problems in list order. Stuck rule applies.' },
      { source: 'GATE subjects', rule: 'PW lectures for concepts, then GATE Overflow PYQs topic-wise, then a timed subject set (the exit test).' },
      { source: '18.650 + Wasserman', rule: 'Each week: the 18.650 sessions, the paired Wasserman chapter and its exercises, then the 18.650 problem set. The 18.650 hours include the Wasserman work, so the pace engine counts them once.' }
    ],

    syllabus: [
      { id: 'M1-a', blockId: 'M1', title: 'Week 1: Rosen 1.1-1.5 recap, cold pre-test only', source: 'Rosen', guidance: 'Pre-test only, no full exercise sets', target: 'Gaps listed' },
      { id: 'M1-b', blockId: 'M1', title: '1.6 Rules of inference, 1.7 Introduction to proofs, 1.8 Proof methods and strategy', source: 'Rosen', guidance: 'Family rule; focus: direct proof, contraposition, contradiction, cases, existence/uniqueness', target: '10-15 problems per section' },

      { id: 'M2-a', blockId: 'M2', title: '18.01SC Unit 1 Differentiation: A Definition and basic rules; B Implicit differentiation and inverse functions; Exam 1', source: '18.01SC', guidance: 'Week 1 cold pre-test with Unit 1 Problem Set 1; fix algebra/trig gaps from the school textbook. All problem sets, then exam timed', target: 'Exam 1 >=70%' },
      { id: 'M2-b', blockId: 'M2', title: '18.01SC Unit 2 Applications of Differentiation: A Approximation and curve sketching; B Optimization, related rates, Newton\'s method; C Mean value theorem, antiderivatives, differential equations; Exam 2', source: '18.01SC', guidance: 'All problem sets, then exam timed and closed-book', target: 'Exam 2 >=70%' },

      { id: 'M3-a', blockId: 'M3', title: '18.01SC Unit 3 The Definite Integral and its Applications: A Definite integral and first fundamental theorem; B Second fundamental theorem, areas, volumes; C Average value, probability, numerical integration; Exam 3', source: '18.01SC', guidance: 'All problem sets, then exam timed', target: 'Exam 3 >=70%' },
      { id: 'M3-b', blockId: 'M3', title: '18.01SC Unit 4 Techniques of Integration: A Trig powers, trig substitution, completing the square; B Partial fractions, integration by parts, arc length, surface area; C Parametric equations and polar coordinates; Exam 4', source: '18.01SC', guidance: 'All problem sets, then exam timed', target: 'Exam 4 >=70%' },

      { id: 'M4-a', blockId: 'M4', title: '2.1 Sets, 2.2 Set operations, 2.3 Functions, 2.4 Sequences and summations', source: 'Rosen', guidance: 'Family rule; focus: sum formulas', target: '10-15 problems per section' },
      { id: 'M4-b', blockId: 'M4', title: '5.1 Mathematical induction, 5.2 Strong induction and well-ordering, 5.3 Recursive definitions and structural induction', source: 'Rosen', guidance: 'Family rule; focus: induction proofs', target: '10-15 problems per section' },
      { id: 'M4-c', blockId: 'M4', title: '6.1 Basics of counting, 6.2 Pigeonhole principle, 6.3 Permutations and combinations, 6.4 Binomial coefficients and identities, 6.5 Generalized permutations and combinations', source: 'Rosen', guidance: 'Family rule; focus: counting with and without repetition, pigeonhole. 12 sections in 6 weeks: about 2 per week', target: '10-15 problems per section' },

      { id: 'M5-a', blockId: 'M5', title: 'Ross 1 Combinatorial Analysis, 2 Axioms of Probability, 3 Conditional Probability and Independence, 4 Random Variables (Ross, A First Course in Probability, 10th ed.)', source: 'Ross; Stat 110 lectures optional', guidance: 'Self-test problems and exercises per chapter, then timed; Stat 110 strategic practice is an optional extra', target: 'Timed self-test >=70%' },

      { id: 'M6-a', blockId: 'M6', title: '18.01SC Unit 5 Exploring the Infinite: A L\'Hospital\'s rule and improper integrals; B Taylor series; final exam (3 h)', source: '18.01SC', guidance: 'First 2 weeks. All problem sets, then the 3 h final', target: 'Final >=70%' },
      { id: 'M6-b', blockId: 'M6', title: 'Ross 5 Continuous Random Variables, 6 Jointly Distributed Random Variables', source: 'Ross; Stat 110 optional', guidance: 'Last 4 weeks. Ch 6 uses double integrals: learn just enough from 18.02SC Unit 3 Part A, or do the discrete parts first and revisit after M11', target: 'Timed self-test >=65%' },

      { id: 'M7-a', blockId: 'M7', title: 'Strang 1 Matrices and Gaussian Elimination, 2 Vector Spaces, 3 Orthogonality, 4 Determinants', source: 'Strang, Linear Algebra and Its Applications, 4th ed.', guidance: 'Optional: 3Blue1Brown Essence of Linear Algebra in week 1', target: 'Chapter exercises per OCW rule' },
      { id: 'M7-b', blockId: 'M7', title: '18.06SC Unit I Ax = b and the Four Subspaces; start of Unit II (projections, least squares)', source: '18.06SC', guidance: 'All problem sets, then Unit I exam timed', target: 'Unit I exam >=70%' },

      { id: 'M8-a', blockId: 'M8', title: 'Strang 5 Eigenvalues and Eigenvectors, 6 Positive Definite Matrices, 7 Computations with Matrices', source: 'Strang, Linear Algebra and Its Applications, 4th ed.', guidance: 'Read alongside 18.06SC', target: 'Chapter exercises per OCW rule' },
      { id: 'M8-b', blockId: 'M8', title: '18.06SC rest of Unit II (determinants, eigenvalues); Unit III Positive Definite Matrices and Applications (symmetric and positive definite matrices, SVD)', source: '18.06SC', guidance: 'All problem sets, then unit exams timed', target: 'Unit II and III exams >=70%' },

      { id: 'M9-a', blockId: 'M9', title: 'Ross 7 Properties of Expectation, 8 Limit Theorems, 9 Additional Topics in Probability', source: 'Ross; Stat 110 optional', guidance: 'Self-test problems and exercises, then a timed set', target: 'Timed self-test >=65%' },

      { id: 'M10-a', blockId: 'M10', title: 'Rosen 8.1 Applications of recurrence relations, 8.2 Solving linear recurrence relations, 8.4 Generating functions, 8.5 Inclusion-exclusion (Rosen 8th edition numbering)', source: 'Rosen', guidance: 'Book for concepts, then GATE PYQs', target: 'GATE PYQ topics' },
      { id: 'M10-b', blockId: 'M10', title: 'Rosen 9.1 Relations and their properties, 9.5 Equivalence relations, 9.6 Partial orderings (incl. lattices)', source: 'Rosen', guidance: 'Book for concepts, then GATE PYQs', target: 'GATE PYQ topics' },
      { id: 'M10-c', blockId: 'M10', title: 'Rosen 10.1-10.8 Graphs (connectivity, Euler and Hamilton paths, planarity, colouring); 11.1 Introduction to trees', source: 'Rosen', guidance: 'Book for concepts, then GATE PYQs', target: 'GATE PYQ topics' },
      { id: 'M10-d', blockId: 'M10', title: 'Groups, monoids, semigroups: Applied Discrete Structures 11.1-11.3, 11.5, 15.1, 15.2 (needed because Rosen 8th does not cover them)', source: 'Applied Discrete Structures (free); GATE Overflow', guidance: 'Read the free book first, then GATE Overflow group-theory PYQs topic-wise (the site blocked the link checker, so its tag page is unverified)', target: 'GATE DM PYQ set >=70%' },

      { id: 'M11-a', blockId: 'M11', title: '18.02SC Unit 2 Partial Derivatives; Unit 3 Part A double integrals (weeks 1-2)', source: '18.02SC', guidance: 'Partial derivatives, gradient, Lagrange multipliers, double integrals only. Skip line/surface integrals', target: 'Problem sets done' },
      { id: 'M11-b', blockId: 'M11', title: 'GATE engineering maths PYQs (weeks 3-4)', source: 'GATE Overflow', guidance: 'Topic-wise, then timed set', target: 'PYQ set >=70%' },

      { id: 'M12-a', blockId: 'M12', title: 'Brainstellar Easy then Medium and Probability albums', source: 'Brainstellar', guidance: 'Entry: M9 done and Ross ch 1-9 mastery >=9/12', target: '20 unseen medium in 3 h >=60%' },
      { id: 'M12-b', blockId: 'M12', title: 'Mosteller, Fifty Challenging Problems in Probability', source: 'Mosteller', guidance: 'Unaided; if no copy, more Brainstellar', target: '30 problems unaided' },

      { id: 'M13-a', blockId: 'M13', title: 'TOC: regular languages, context-free languages, Turing machines and undecidability', source: 'PW lectures (Theory of Computation)', guidance: 'Lectures, then GATE PYQs', target: 'TOC PYQ set >=70%' },

      { id: 'M14-a', blockId: 'M14', title: 'Zhou brain teaser and probability chapters (weeks 1-3)', source: 'Zhou (verify chapter titles in your edition)', guidance: 'Unseen problems, timed; entry: M12 exit test passed', target: '15 unseen problems >=60%' },
      { id: 'M14-b', blockId: 'M14', title: 'Brainstellar hard; timed mental maths (weeks 4-5)', source: 'Brainstellar, Zetamac', guidance: 'Talk through each solution aloud as in an interview', target: 'Zetamac >=40' },

      { id: 'M15-a', blockId: 'M15', title: 'Compilers: lexical analysis, parsing (LL, LR), syntax-directed translation, runtime environments, intermediate code, local optimisation, data flow', source: 'PW lectures (Compiler Design)', guidance: 'Lectures, then GATE PYQs. Uses M13 (TOC)', target: 'Compilers PYQ set >=70%' },

      { id: 'M16-a', blockId: 'M16', title: 'Revision: engineering maths, DM, TOC, compilers (weeks 1-3)', source: 'GATE Overflow; own error log', guidance: 'Mixed timed PYQ sets; redo every M-tagged problem', target: 'Mixed sets >=75%' },
      { id: 'M16-b', blockId: 'M16', title: 'General Aptitude (15 marks) and weak topics (week 4)', source: 'GATE Overflow GA PYQs', guidance: 'Timed GA sections from past papers', target: 'GA >=11/15' },

      { id: 'M17-a', blockId: 'M17', title: '18.650 topics: introduction, parametric inference, maximum likelihood, method of moments, hypothesis testing, goodness of fit, regression, Bayesian statistics, PCA, generalized linear models (24 sessions). Wasserman reading and exercises alongside: ch 5-6 with introduction and parametric inference, ch 9 with maximum likelihood and method of moments, ch 7 and 10 with goodness of fit and hypothesis testing, ch 11 with Bayesian statistics, ch 13 with regression and the logistic part of GLMs', source: '18.650 lecture slides; Wasserman, All of Statistics', guidance: '18.650 sessions are the lectures; read the paired Wasserman chapter and do its exercises in the same week, then the 18.650 problem sets, then timed questions', target: 'Problem sets done; timed set >=70%' },
      { id: 'M21-a', blockId: 'M21', title: 'GATE 2030 attempt 2: weak-topic repair from the GATE 2029 error log, then mixed PYQ sets and full mocks', source: 'GATE Overflow; own error log', guidance: 'Only if you decide on attempt 2 by Aug 2029', target: 'Mixed sets >=75%' },

      { id: 'P1-a', blockId: 'P1', title: 'learncpp ch 0-2, 4-8 (skim what C covers; std::string in ch 5), ch 12 References and Pointers, ch 16 std::vector, ch 17 std::array', source: 'learncpp (numbering as of 19 Dec 2026)', guidance: 'Code every example', target: 'Chapters read' },
      { id: 'P1-b', blockId: 'P1', title: 'CSES Introductory, first 10', source: 'CSES', guidance: 'List order; stuck rule', target: 'CSES total 10' },

      { id: 'P2-a', blockId: 'P2', title: 'CPH ch 1 Introduction, 2 Time complexity, 3 Sorting, 4 Data structures', source: 'CPH', guidance: 'Read, then matching CSES', target: 'Chapters read' },
      { id: 'P2-b', blockId: 'P2', title: 'Rest of CSES Introductory; CSES Sorting and Searching first 10; CF Div 4/3 weekly', source: 'CSES, Codeforces', guidance: 'List order; stuck rule', target: 'CSES total ~34' },

      { id: 'P3-a', blockId: 'P3', title: 'CPH ch 5 Complete search, 6 Greedy, 3.3 Binary search, 8.1 Two pointers, 9.1 Static array queries (prefix sums)', source: 'CPH', guidance: 'Read, then matching CSES', target: 'Chapters read' },
      { id: 'P3-b', blockId: 'P3', title: 'CSES Sorting and Searching to ~20; CF weekly', source: 'CSES, Codeforces', guidance: 'List order; upsolve every contest', target: 'CSES total ~44' },

      { id: 'P4-a', blockId: 'P4', title: 'CPH 5.3 Backtracking (revisit), ch 7 Dynamic programming', source: 'CPH', guidance: 'Read, then CSES DP', target: 'Chapters read' },
      { id: 'P4-b', blockId: 'P4', title: 'CSES Dynamic Programming, 8 problems', source: 'CSES', guidance: 'List order', target: 'CSES total ~52' },

      { id: 'P5-a', blockId: 'P5', title: 'CPH ch 11 Basics of graphs, 12 Graph traversal, 13 Shortest paths; ch 21 Number theory', source: 'CPH', guidance: 'Read, then CSES', target: 'Chapters read' },
      { id: 'P5-b', blockId: 'P5', title: 'CSES Graph Algorithms 10, CSES Mathematics 6; AtCoder ABC weekly', source: 'CSES, AtCoder', guidance: 'List order', target: 'CSES total >=60 (min path 68)' },

      { id: 'P16-a', blockId: 'P16', title: 'Kaggle Learn: Pandas (about 11 h, an estimate)', source: 'Kaggle Learn', guidance: 'Do the lessons and every exercise in a notebook', target: 'Course finished' },
      { id: 'P16-b', blockId: 'P16', title: 'Kaggle Learn: Intro to Machine Learning and Intermediate Machine Learning; scikit-learn user guide: logistic regression, gradient-boosted trees, cross validation of time series data (TimeSeriesSplit); about 19 h, an estimate', source: 'Kaggle Learn; scikit-learn user guide', guidance: 'Time-ordered splits only; never shuffle time series', target: 'Models fitted with TimeSeriesSplit' },

      { id: 'P6-a', blockId: 'P6', title: 'PW lectures: Programming and DS, Algorithms (weeks 1-7): asymptotics, recurrences, sorting, heaps, DP, greedy, graph algorithms', source: 'PW lectures', guidance: 'Lectures for concepts, then GATE PYQs', target: 'Topics covered' },
      { id: 'P6-b', blockId: 'P6', title: 'GATE PYQs: Programming and DS, Algorithms (weeks 8-10)', source: 'GATE Overflow', guidance: 'Topic-wise, then timed set', target: 'PYQ set >=70%' },
      { id: 'P6-c', blockId: 'P6', title: 'CPH ch 14 Tree algorithms, 15 Spanning trees (union-find), 9.2-9.3 BIT and segment tree (weeks 11-14)', source: 'CPH', guidance: 'Read, then CF Div 2 problems', target: 'Chapters read' },


      { id: 'P8-a', blockId: 'P8', title: 'Digital logic: Boolean algebra, minimisation, combinational and sequential circuits, number representation', source: 'PW lectures (Digital Logic)', guidance: 'Lectures, then GATE PYQs', target: 'DL PYQ set >=70%' },

      { id: 'P9-a', blockId: 'P9', title: 'Computer organization: machine instructions, addressing, ALU, pipelining, memory hierarchy, cache, I/O', source: 'PW lectures (Computer Organization and Architecture)', guidance: 'Lectures, then GATE PYQs', target: 'COA PYQ set >=70%' },

      { id: 'P10-a', blockId: 'P10', title: 'Timed OA-style sets (CF Div 2 virtuals); missed NeetCode patterns; C++ questions (memory, STL internals, move semantics)', source: 'Codeforces, NeetCode, learncpp', guidance: 'Run alongside applications; see the 72 h rule in docs/06', target: '8 sets; 4 mocks logged' },

      { id: 'P11-a', blockId: 'P11', title: 'Operating systems (weeks 1-5)', source: 'PW lectures (Operating System)', guidance: 'Lectures, then GATE OS PYQs', target: 'OS PYQs >=70%' },

      { id: 'P12-a', blockId: 'P12', title: 'DBMS (weeks 1-4)', source: 'PW lectures (Databases)', guidance: 'Lectures, then GATE PYQs', target: 'PYQ set >=70%' },
      { id: 'P12-b', blockId: 'P12', title: 'Computer networks (weeks 5-9)', source: 'PW lectures (Computer Networks)', guidance: 'Lectures, then GATE PYQs', target: 'PYQ set >=70%' },

      { id: 'P13-a', blockId: 'P13', title: 'Full-length GATE mocks, 2 per week, each reviewed the next day', source: 'Paid mock series (only spend)', guidance: 'Include the GA section every time', target: '8 full mocks' },
      { id: 'P13-b', blockId: 'P13', title: 'CS subject revision from the mock error log', source: 'Own error log; GATE Overflow', guidance: 'Weakest 2 subjects each week', target: 'Last 3 mocks in the target band' },

      { id: 'P15-a', blockId: 'P15', title: 'Timed OA-style sets (CF Div 2 virtuals), missed NeetCode patterns, C++ and probability questions aloud, mock interviews', source: 'Codeforces, NeetCode, Brainstellar, Zetamac', guidance: 'Aug-Oct 2029, alongside applications; see the 72 h rule in docs/06', target: '8 sets; 6 mocks logged' }
    ],

    targets: [
      { item: 'CSES solved, end Y1 (Aug 2027)', min: '60', ambitious: '100' },
      { item: 'CSES solved, end Y2 (Aug 2028)', min: '150', ambitious: '200' },
      { item: 'CSES cumulative by block end (min path)', min: 'P1 10, P2 34, P3 44, P4 52, P5 68', ambitious: '' },
      { item: 'Rosen per section', min: '10-15 problems (family rule)', ambitious: '' },
      { item: 'OCW units', min: 'All problem sets + timed unit exam', ambitious: '' },
      { item: 'Ross per chapter', min: 'Self-test problems + exercises, timed', ambitious: '' }
    ],

    deadlines: [
      { id: 'WEEKLY', title: 'Codeforces, AtCoder ABC', date: null, kind: 'recurring', verify: true, url: 'https://clist.by/', links: [{ label: 'clist.by', url: 'https://clist.by/' }], action: '1-2 contests per week from P2', note: 'Weekly' },
      { id: 'JSPROG', title: 'Jane Street student programs (FTTP, Portal, SEE)', date: '2026-12-27', kind: 'expected', verify: true, url: 'https://www.janestreet.com/join-jane-street/programs-and-events/', links: [{ label: 'Jane Street programs', url: 'https://www.janestreet.com/join-jane-street/programs-and-events/' }], action: 'Open each program page; apply if eligible', note: 'Rolling. Listed accepting applications on 19 Dec 2026; location and India eligibility not stated' },
      { id: 'CODEFEST27', title: 'IICPC CodeFest 2027 registration', date: '2027-01-15', kind: 'expected', verify: true, url: 'https://talent.iicpc.com/', links: [{ label: 'CF blog 149511', url: 'https://codeforces.com/blog/entry/149511' }, { label: 'IICPC talent', url: 'https://talent.iicpc.com/' }], action: 'Register; enter every year', note: '2026: deadline 15 Jan; prelims 31 Jan, offline, screen-proctored; top 600 Indian students + 20 women to Regionals' },
      { id: 'OPTSTU', title: 'Optiver student programs', date: '2027-01-31', kind: 'expected', verify: true, url: 'https://www.optiver.com/join-us/students/', links: [{ label: 'Optiver students', url: 'https://www.optiver.com/join-us/students/' }], action: 'Check programs and eligibility', note: 'Rolling' },
      { id: 'GSOC27', title: 'GSoC 2027 contributor applications', date: '2027-03-15', kind: 'hard', verify: true, url: 'https://developers.google.com/open-source/gsoc/faq', links: [{ label: 'Masai guide', url: 'https://www.masaischool.com/resources/google-summer-of-code-2027-guide' }, { label: 'GSoC FAQ', url: 'https://developers.google.com/open-source/gsoc/faq' }], action: 'Watch only; target is 2028', note: 'Published: 15-30 Mar 2027' },
      { id: 'PROS27', goal: 'quant', title: 'IMC Prosperity 2027', date: '2027-04-14', kind: 'expected', verify: true, url: 'https://prosperity.imc.com/', links: [{ label: 'IMC news', url: 'https://www.imc.com/us/corporate-news/prosperity-4' }, { label: 'prosperity.imc.com', url: 'https://prosperity.imc.com/' }], action: 'Practice run; form a team in March', note: '2026: 14-30 Apr, tutorial from 16 Mar; teams up to 5; Python' },
      { id: 'QF27', goal: 'quant', title: 'IICPC QuantFest 2027', date: '2027-08-22', kind: 'expected', verify: true, url: 'https://quantfest.iicpc.com/', links: [{ label: 'quantfest.iicpc.com', url: 'https://quantfest.iicpc.com/' }, { label: 'CF blog 144623', url: 'https://codeforces.com/blog/entry/144623' }], action: 'Register when announced', note: '2026 prelims 23 Aug, offline, screen-proctored' },
      { id: 'ICPC27', title: 'ICPC India preliminary', date: '2027-10-15', kind: 'expected', verify: true, url: 'https://codeforces.com/blog/entry/121763', links: [{ label: 'CF blog 121763', url: 'https://codeforces.com/blog/entry/121763' }], action: 'Recruit 2 teammates by Jun 2027; register', note: 'Historically Oct-Nov (not confirmed by the linked page); teams of 3 from the same college' },
      { id: 'SRFP28', title: 'IAS-INSA-NASI SRFP 2028', date: '2027-11-30', kind: 'expected', verify: true, url: 'https://www.ias.ac.in/public/Resources/News/SRFP2027_Announcement.pdf', links: [{ label: 'SRFP 2027 notice (unverified)', url: 'https://www.ias.ac.in/public/Resources/News/SRFP2027_Announcement.pdf' }], action: 'Apply', note: '2027 edition deadline was 30 Nov 2026' },
      { id: 'CODEFEST28', title: 'IICPC CodeFest 2028 registration', date: '2028-01-15', kind: 'expected', verify: true, url: 'https://talent.iicpc.com/', links: [{ label: 'IICPC talent', url: 'https://talent.iicpc.com/' }], action: 'Register', note: 'See CODEFEST27' },
      { id: 'SRIP28', title: 'IIT Gandhinagar SRIP 2028', date: '2028-02-10', kind: 'expected', verify: true, url: 'https://srip.iitgn.ac.in/info/wp-content/uploads/2025/01/SRIP-2025.pdf', links: [{ label: 'SRIP 2025 PDF', url: 'https://srip.iitgn.ac.in/info/wp-content/uploads/2025/01/SRIP-2025.pdf' }], action: 'Apply', note: '2025: applications from 10 Feb; 8 weeks May-Jul; bachelor\'s eligible' },
      { id: 'GSOC28', title: 'GSoC 2028 contributor applications', date: '2028-03-15', kind: 'expected', verify: true, url: 'https://developers.google.com/open-source/gsoc/faq', links: [{ label: 'GSoC FAQ', url: 'https://developers.google.com/open-source/gsoc/faq' }], action: 'Start contributing to one org by Nov 2027', note: '2026: 16-31 Mar; 2027: 15-30 Mar' },
      { id: 'PROS28', goal: 'quant', title: 'IMC Prosperity 2028', date: '2028-04-14', kind: 'expected', verify: true, url: 'https://prosperity.imc.com/', links: [{ label: 'prosperity.imc.com', url: 'https://prosperity.imc.com/' }], action: 'Serious attempt', note: 'See PROS27' },
      { id: 'HFT28', goal: 'quant', title: 'Indian HFT intern postings for 2030 graduates', date: '2028-07-01', kind: 'expected', verify: true, url: 'https://job-boards.greenhouse.io/gravitonresearchcapital', links: [{ label: 'Graviton posting', url: 'https://builtin.com/job/intern-software-engineer-2027/10151980' }, { label: 'Graviton board', url: 'https://job-boards.greenhouse.io/gravitonresearchcapital' }, { label: 'Quadeye', url: 'https://www.quadeye.com/jobs' }, { label: 'Tower', url: 'https://tower-research.com/internships/' }], action: 'Check boards weekly from Jun 2028; apply within 72 h', note: 'Graviton 2028-grad intern posting open 13-22 Jul 2026; Quadeye ~Aug 2026' },
      { id: 'GATE29REG', goal: 'gate', title: 'GATE 2029 registration (practice attempt)', date: '2028-09-01', kind: 'expected', verify: true, url: 'https://gate2027.iitm.ac.in/', links: [{ label: 'GATE 2027 official site', url: 'https://gate2027.iitm.ac.in/' }, { label: 'PW GATE 2027 brochure', url: 'https://www.pw.live/gate/exams/gate-2027-information-brochure' }], action: 'Register in the first week if you will sit it', note: 'Expected, verify yearly: opens about 1 Sep, regular close about the first week of Oct. GATE 2027 (official): opened 2 Sep 2026, regular close 5 Oct, extended close with late fee 12 Oct, special window 15-16 Oct 2026' },
      { id: 'CODEFEST29', title: 'IICPC CodeFest 2029 registration', date: '2029-01-15', kind: 'expected', verify: true, url: 'https://talent.iicpc.com/', links: [{ label: 'IICPC talent', url: 'https://talent.iicpc.com/' }], action: 'Register', note: 'See CODEFEST27' },
      { id: 'GATE29', goal: 'gate', title: 'GATE 2029 exam (practice attempt)', date: '2029-02-03', kind: 'expected', verify: true, url: 'https://gate2027.iitm.ac.in/', links: [{ label: 'GATE 2027 official site', url: 'https://gate2027.iitm.ac.in/' }, { label: 'PW score validity', url: 'https://www.pw.live/gate/exams/gate-score-validity' }], action: 'Optional practice or insurance attempt; sit it as a real try only if the Oct 2028 full mock is strong. Score valid 3 years', note: 'Expected, verify yearly. GATE 2027 (official): admit card 4 Jan 2027; exam 6, 7, 13, 14, 20, 21 Feb 2027; result about 19 Mar 2027; the GATE 2027 syllabi were revised, so check each year' },
      { id: 'GATE30REG', goal: 'gate', title: 'GATE 2030 registration', date: '2029-09-01', kind: 'expected', verify: true, url: 'https://gate2027.iitm.ac.in/', links: [{ label: 'GATE 2027 official site', url: 'https://gate2027.iitm.ac.in/' }], action: 'Register in the first week', note: 'Expected, verify yearly: opens about 1 Sep, regular close about the first week of Oct. Same pattern as GATE 2027' },
      { id: 'GATE30', goal: 'gate', title: 'GATE 2030 exam (main attempt)', date: '2030-02-02', kind: 'expected', verify: true, url: 'https://gate2027.iitm.ac.in/', links: [{ label: 'GATE 2027 official site', url: 'https://gate2027.iitm.ac.in/' }, { label: 'PW score validity', url: 'https://www.pw.live/gate/exams/gate-score-validity' }], action: 'Sit the exam; score valid 3 years, so it is in time for 2030 M.Tech admission', note: 'Expected (about the first weekends of Feb), verify yearly. See GATE29' },
      { id: 'MTECH30', title: 'M.Tech admissions and counselling', date: '2030-03-15', kind: 'expected', verify: true, url: null, links: [], action: 'Track IISc/IIT admission portals from Jan 2030', note: 'No source checked' },
      { id: 'STEP', title: 'Google STEP', date: '2027-10-01', kind: 'expected', verify: true, url: 'https://www.extern.com/post/google-step-program-guide', links: [{ label: 'Extern', url: 'https://www.extern.com/post/google-step-program-guide' }], action: 'Watch only', note: 'No summer 2027 posting as of 2 Nov 2026' }
    ],

    milestones: [
      { period: 'End Y1 (Aug 2027)', metric: 'Codeforces rating', min: '1100', ambitious: '1400', exceptional: '1600' },
      { period: 'End Y1 (Aug 2027)', metric: 'CSES solved', min: '60', ambitious: '100', exceptional: '150' },
      { period: 'End Y1 (Aug 2027)', metric: 'Rosen ch 1, 2, 5, 6 mastery', min: 'each >=9/12', ambitious: 'each >=10/12', exceptional: 'each 12/12' },
      { period: 'End Y1 (Aug 2027)', metric: '18.01SC final exam', min: '>=70%', ambitious: '>=80%', exceptional: '>=90%' },
      { period: 'End Y1 (Aug 2027)', metric: 'Ross ch 1-4 self-test problems', min: '>=70%', ambitious: '>=80%', exceptional: '>=90%' },
      { period: 'End Y1 (Aug 2027)', metric: 'Zetamac score (community benchmarks, not official)', min: '25', ambitious: '35', exceptional: '45' },
      { period: 'End Y1 (Aug 2027)', metric: 'Competitions', min: 'Prosperity 2027 and CodeFest 2027 entered', ambitious: '', exceptional: '' },
      { period: 'End Y2 (Aug 2028)', metric: 'Codeforces rating', min: '1500', ambitious: '1800', exceptional: '2000' },
      { period: 'End Y2 (Aug 2028)', metric: 'CSES solved', min: '150', ambitious: '200', exceptional: '250' },
      { period: 'End Y2 (Aug 2028)', metric: 'ICPC India', min: 'Prelim attempted', ambitious: 'Regional qualified', exceptional: 'Strong regional rank' },
      { period: 'End Y2 (Aug 2028)', metric: 'IMC Prosperity (2 entries)', min: 'Entered', ambitious: 'Top 30%', exceptional: 'Top 10%' },
      { period: 'End Y2 (Aug 2028)', metric: 'GATE subjects done', min: 'DM, maths, DSA, algorithms, DL, COA, OS, TOC', ambitious: '', exceptional: '' },
      { period: 'End Y2 (Aug 2028)', metric: 'Order-book project (Stages 0-2)', min: 'Order book, replay and benchmark shipped', ambitious: '', exceptional: '', projects: ['S0', 'S1', 'S2'] },
      { period: 'End Y2 (Aug 2028)', metric: 'Zetamac', min: '40', ambitious: '50', exceptional: '60' },
      { period: 'End Y3 (Aug 2029)', metric: 'Codeforces rating', min: '1700', ambitious: '1900', exceptional: '2100' },
      { period: 'End Y3 (Aug 2029)', metric: 'GATE 2029', min: 'Valid score (practice attempt, or main if you chose 2029)', ambitious: 'Rank for an IIT M.Tech', exceptional: 'Rank for IISc / top IIT CS' },
      { period: 'End Y3 (Aug 2029)', metric: 'Summer 2029 internship', min: 'Any', ambitious: 'HFT or strong SWE', exceptional: 'Quant firm' },
      { period: 'Y4 (2030)', metric: 'GATE 2030', min: 'Valid score (main attempt)', ambitious: 'Rank for an IIT M.Tech', exceptional: 'Rank for IISc / top IIT CS' },
      { period: 'Y4 (2030)', metric: 'Outcome', min: 'Full-time job or M.Tech admission', ambitious: 'Strong SWE or HFT dev offer', exceptional: 'Quant firm offer' }
    ],

    reviewFields: [
      { field: 'Actual hours', how: 'Sum from study log' },
      { field: 'H-hours', how: 'Sum from study log' },
      { field: 'Mastery scores', how: 'All topics scored this quarter' },
      { field: 'CF rating', how: 'Average of last 10 contests' },
      { field: 'CSES count', how: 'Total solved' },
      { field: 'Zetamac', how: 'Median of last 10 runs' },
      { field: 'Applications and outcomes', how: 'Count by status' },
      { field: 'Sleep and fatigue', how: 'Weekly averages' },
      { field: 'Next quarter', how: 'One main focus; what to drop' }
    ],

    decisionRules: [
      { trigger: 'An application opens and you are eligible', rule: 'Apply within 72 h (Graviton\'s 2026 intern posting was open 9 days)' },
      { trigger: 'Interview invite', rule: '1-2 week sprint; about 70% of study time on it' },
      { trigger: 'Probability weak', rule: 'No quant interview prep until Ross ch 1-9 score >=9/12' },
      { trigger: 'CF rating flat for 2 quarters', rule: 'Change the practice method first (problem band, upsolving, timing), not the hours' },
      { trigger: 'College exams', rule: 'Drills only (Anki + mental maths) from 1 week before mid-sems and 2 weeks before end-sems until the last paper. Replace the estimated window in the app with the real dates' },
      { trigger: 'Checkpoint 1, about Oct 2028 (estimate)', rule: 'Sit a full-length GATE mock. If the score is in your target band, sit GATE 2029 as a real attempt (Settings, Main GATE attempt: 2029). If not, keep GATE 2029 as practice and aim at GATE 2030' },
      { trigger: 'Checkpoint 2, about 1 Sep 2029 (estimate)', rule: 'If the essential GATE content is not done, trim extra items or accept the margin the app shows before GATE 2030. GATE 2030 is the main attempt: a score from Feb 2030 is in time for 2030 M.Tech admission' },
      { trigger: 'If you chose GATE 2029 as the main attempt', rule: 'Compare the projected end of M15 and P12 with the first day of your sem 5 end-semester exams (the app takes it from your exam weeks starting on or after 1 Nov 2028, or the setting you enter; 27 Nov 2028 is assumed until then). If either ends on or after that date, or any GATE 2029 conflict shows: switch the main attempt back to GATE 2030' },
      { trigger: 'Block fails its exit test', rule: 'Mastery rule: max +3 weeks, then advance and carry the topic as weak' },
      { trigger: 'Strong GATE rank vs average SWE offer', rule: 'M.Tech at IISc / top IIT is likely better' },
      { trigger: 'Elite quant offer', rule: 'Take it' }
    ],

    mistakeTags: [
      'misread', 'missed-observation', 'wrong-method', 'proof-gap',
      'unjustified-assumption', 'edge-case', 'off-by-one', 'overflow',
      'implementation-bug', 'arithmetic', 'no-testing', 'time-management'
    ],

    classifications: [
      { code: 'S', meaning: 'Clean solve', record: 'Log line only' },
      { code: 'S*', meaning: 'Solved, slow or messy', record: 'One line: trigger -> idea' },
      { code: 'M', meaning: 'Missed or needed help', record: 'Trigger missed, key idea (<=2 sentences), mistake tag, check-next-time. One Anki card. Re-solve at +3 days (outline). Sibling problem at +14 to +21 days' },
      { code: 'T', meaning: 'New technique', record: 'Update the technique note' }
    ],

    rubric: [
      { criterion: 'Concepts', levels: ['Cannot state', 'States with errors', 'States and explains'] },
      { criterion: 'Mechanism', levels: ['Cannot derive', 'Partial derivation', 'Derives why it works'] },
      { criterion: 'Standard problems', levels: ['<50%', '50-79%', '>=80%'] },
      { criterion: 'Unfamiliar problems', levels: ['<25%', '25-49%', '>=50%'] },
      { criterion: 'Timed', levels: ['<50%', '50-74%', '>=75%'] },
      { criterion: 'Retention (2-3 wk retest)', levels: ['<50%', '50-74%', '>=75%'] }
    ],

    masteryThresholds: { advance: 10, revise: 8 },

    stuckRule: [
      { type: 'At your level', alone: '20-30 min', then: 'Hint -> 15 more min -> editorial -> re-implement or re-write without looking' },
      { type: 'Above your level', alone: '45-60 min', then: 'Same' },
      { type: 'Proof', alone: '20 min', then: 'Same' }
    ],

    weekly: [
      { kind: 'college', hours: '~22', items: [{ item: 'Maths', hours: '10-12' }, { item: 'Programming (incl. 1-2 contests)', hours: '8-10' }, { item: 'Daily drills: Zetamac 10 min + Anki 15 min', hours: '~3' }, { item: 'Sunday review', hours: '1' }] },
      { kind: 'holiday', hours: '35-40', items: [{ item: 'Maths', hours: '16-18' }, { item: 'Programming (incl. 2 contests)', hours: '14-16' }, { item: 'Drills', hours: '~3' }, { item: 'Sunday review', hours: '1' }] },
      { kind: 'exam', hours: '0-5', items: [{ item: 'Anki + mental maths only (from 1 week before mid-sems, 2 weeks before end-sems)', hours: '0-5' }] },
      { kind: 'deload', hours: '~60% of normal', items: [{ item: 'No new material; retests and revision queue', hours: '' }, { item: 'Contests optional', hours: '' }] }
    ],

    resources: {
      core: [
        { subject: 'Python for data and ML', name: 'Kaggle Learn: Pandas, Intro to Machine Learning, Intermediate Machine Learning; scikit-learn user guide (logistic regression, gradient-boosted trees, cross validation of time series data)', cost: 'Free', links: [{ label: 'Kaggle Learn', url: 'https://www.kaggle.com/learn' }, { label: 'scikit-learn user guide', url: 'https://scikit-learn.org/stable/user_guide.html' }], blocks: 'P16' },
        { subject: 'Discrete maths', name: 'Rosen, Discrete Mathematics and Its Applications, 8th edition', cost: 'Owned', links: [], blocks: 'M1, M4, M10' },
        { subject: 'Discrete maths: groups and monoids', name: 'Doerr and Levasseur, Applied Discrete Structures, ch 11 and 15 (Rosen 8th has no groups or monoids)', cost: 'Free', links: [{ label: 'discretemath.org', url: 'https://discretemath.org/' }], blocks: 'M10' },
        { subject: 'Calculus, single variable', name: 'MIT 18.01SC Single Variable Calculus', cost: 'Free', links: [{ label: 'OCW 18.01SC', url: 'https://ocw.mit.edu/courses/18-01sc-single-variable-calculus-fall-2010/' }], blocks: 'M2, M3, M6' },
        { subject: 'Linear algebra', name: 'Strang, Linear Algebra and Its Applications (4th ed.), with MIT 18.06SC as the lectures', cost: 'Book: library or used; course free', links: [{ label: 'OCW 18.06SC', url: 'https://ocw.mit.edu/courses/18-06sc-linear-algebra-fall-2011/' }], blocks: 'M7, M8' },
        { subject: 'Probability', name: 'Ross, A First Course in Probability (10th ed.). Optional companion: Harvard Stat 110 lectures (free, with strategic practice sets as extra problems), if Ross feels dry', cost: 'Ross: library or buy used; Stat 110 free', links: [{ label: 'Stat 110 lectures', url: 'https://www.youtube.com/playlist?list=PL2SOU6wwxB0uwwH80KTQ6ht66KWxbzTIo' }, { label: 'stat110.net (unverified)', url: 'https://www.stat110.net/' }], blocks: 'M5, M6, M9' },
        { subject: 'Multivariable (selective)', name: 'MIT 18.02SC Multivariable Calculus', cost: 'Free', links: [{ label: 'OCW 18.02SC', url: 'https://ocw.mit.edu/courses/18-02sc-multivariable-calculus-fall-2010/' }], blocks: 'M11' },
        { subject: 'Statistics', name: 'MIT 18.650 Statistics for Applications (lectures and problem sets) + Wasserman, All of Statistics (book)', cost: 'Course and problem sets free; book not free legally: buy or borrow from a library', links: [{ label: 'OCW 18.650', url: 'https://ocw.mit.edu/courses/18-650-statistics-for-applications-fall-2016/' }, { label: 'All of Statistics (Springer)', url: 'https://link.springer.com/book/10.1007/978-0-387-21736-9' }], blocks: 'M17' },
        { subject: 'C++', name: 'learncpp.com (selected chapters) + cppreference', cost: 'Free', links: [{ label: 'learncpp.com', url: 'https://www.learncpp.com/' }, { label: 'cppreference (unverified)', url: 'https://en.cppreference.com/' }], blocks: 'P1, Projects' },
        { subject: 'CP / DSA', name: 'Laaksonen, Competitive Programmer\'s Handbook (CPH)', cost: 'Free', links: [{ label: 'CPH PDF', url: 'https://cses.fi/book/book.pdf' }], blocks: 'P2-P6' },
        { subject: 'CP practice', name: 'CSES Problem Set, Codeforces, AtCoder ABC', cost: 'Free', links: [{ label: 'CSES', url: 'https://cses.fi/problemset/' }, { label: 'Codeforces', url: 'https://codeforces.com/' }, { label: 'AtCoder', url: 'https://atcoder.jp/' }], blocks: 'P1-P6, ongoing' },
        { subject: 'Contest calendar', name: 'clist.by', cost: 'Free', links: [{ label: 'clist.by', url: 'https://clist.by/' }], blocks: 'Sunday check' },
        { subject: 'GATE PYQs', name: 'GATE Overflow', cost: 'Free', links: [{ label: 'gateoverflow.in (unverified)', url: 'https://gateoverflow.in/' }], blocks: 'M10, M11, M13, M15, M16, P6, P8, P9, P11-P13' },
        { subject: 'Quant puzzles', name: 'Brainstellar', cost: 'Free', links: [{ label: 'brainstellar.com', url: 'https://brainstellar.com/' }], blocks: 'M12, M14' },
        { subject: 'Mental maths', name: 'Zetamac', cost: 'Free', links: [{ label: 'arithmetic.zetamac.com', url: 'https://arithmetic.zetamac.com/' }], blocks: 'Daily' },
        { subject: 'Flashcards', name: 'Anki', cost: 'Free (desktop, Android)', links: [{ label: 'apps.ankiweb.net', url: 'https://apps.ankiweb.net/' }], blocks: 'Daily' },
        { subject: 'Interview DSA', name: 'NeetCode 150 list', cost: 'Free', links: [{ label: 'neetcode.io/practice', url: 'https://neetcode.io/practice' }], blocks: 'P10' }
      ],
      gate: [
        { subject: 'Programming and DS, Algorithms', name: 'PW lectures (Physics Wallah GATE CS)', links: [], blocks: 'P6' },
        { subject: 'Digital logic', name: 'PW lectures (Physics Wallah GATE CS)', links: [], blocks: 'P8' },
        { subject: 'Computer organization', name: 'PW lectures (Physics Wallah GATE CS)', links: [], blocks: 'P9' },
        { subject: 'Operating systems', name: 'PW lectures (Physics Wallah GATE CS)', links: [], blocks: 'P11' },
        { subject: 'DBMS', name: 'PW lectures (Physics Wallah GATE CS)', links: [], blocks: 'P12' },
        { subject: 'Networks', name: 'PW lectures (Physics Wallah GATE CS)', links: [], blocks: 'P12' },
        { subject: 'TOC', name: 'PW lectures (Physics Wallah GATE CS)', links: [], blocks: 'M13' },
        { subject: 'Compilers', name: 'PW lectures (Physics Wallah GATE CS)', links: [], blocks: 'M15' },
        { subject: 'General Aptitude', name: 'PW lectures (Physics Wallah GATE CS) + GATE Overflow GA past-paper sections', links: [], blocks: 'Sundays from Sep 2028, M16' },
        { subject: 'Lectures', name: 'NPTEL (optional, per subject)', links: [], blocks: 'any' }
      ],
      optional: [
        { name: '3Blue1Brown, Essence of Calculus', use: 'Intuition before M2', links: [{ label: '3b1b calculus', url: 'https://www.3blue1brown.com/topics/calculus' }] },
        { name: '3Blue1Brown, Essence of Linear Algebra', use: 'Intuition before M7', links: [{ label: '3b1b linear algebra', url: 'https://www.3blue1brown.com/topics/linear-algebra' }] },
        { name: 'Strang, Calculus (free textbook)', use: 'Second explanation for 18.01SC', links: [{ label: 'OCW RES.18-001', url: 'https://ocw.mit.edu/courses/res-18-001-calculus-fall-2023/' }] },
        { name: 'Mosteller, Fifty Challenging Problems in Probability', use: 'M12; if no copy, more Brainstellar', links: [] },
        { name: 'Xinfeng Zhou, A Practical Guide to Quantitative Finance Interviews', use: 'M14, year 3', links: [] },
        { name: 'CodeChef', use: 'Extra contests', links: [{ label: 'codechef.com', url: 'https://www.codechef.com/' }] }
      ],
      spending: 'Only recommended spend: one paid GATE full-length mock series in 2028-29 (P13). Everything else is free, owned, or from the library.'
    },

    // docs/07 college-week example. Planner suggestions follow it.
    collegeDays: [
      { day: 'Mon', M: '2 h', P: '' },
      { day: 'Tue', M: '', P: '2 h' },
      { day: 'Wed', M: '2 h', P: '' },
      { day: 'Thu', M: '', P: '1.5 h' },
      { day: 'Fri', M: '2 h', P: '' },
      { day: 'Sat', M: '2 h', P: '2.5 h (contest + upsolve)' },
      { day: 'Sun', M: '2 h', P: '2 h + 1 h review' }
    ],
    // Weekly GATE General Aptitude set on Sundays from this date until the main attempt's exam (gaFromFor gives the date for 2030).
    gaFrom: '2028-09-03',

    // Total study hours in a plan week (docs/07): lanes + drills + Sunday review. The block weeks above assume the lane part of it.
    planHoursPerWeek: 22,

    // Dates in docs/01 and docs/10 are computed from this example start (Mon 21 Dec 2026). The app does
    // not use it: the real plan start is the user's first logged session (or this week) unless set in Settings.
    docsExampleStart: '2026-12-21',

    // Projects: the order-book lab, tracked apart from the study lanes (docs/11-projects.md). Project hours are extra:
    // settings.projectHours h/week, used only inside a stage's window, never taken from the study hours.
    projects: {
      title: 'Order-book lab',
      hoursPerWeek: 5,                  // default for settings.projectHours
      // learncpp chapters (books.js ids) for Stage 1. They stay in the Books view; their hours count as project hours, not study hours.
      learnItems: ['learncpp-9', 'learncpp-10', 'learncpp-11', 'learncpp-f', 'learncpp-12', 'learncpp-13', 'learncpp-14', 'learncpp-15', 'learncpp-16', 'learncpp-17', 'learncpp-18'],
      stages: [
        { id: 'S0', name: 'Stage 0: Setup', short: 'Setup', when: 'Sep 2027 - Feb 2028', start: '2027-09-06', end: '2028-02-29', hoursMin: 10, hoursMax: 10,
          deliverable: 'Repo, CMake, unit tests (GoogleTest), CI',
          items: [
            { key: 'repo', text: 'Public repo with a README that says what the project is' },
            { key: 'cmake', text: 'CMake builds a library and a test program' },
            { key: 'gtest', text: 'One GoogleTest unit test runs and passes' },
            { key: 'ci', text: 'CI (GitHub Actions) runs the tests on every push' }
          ],
          learn: ['CMake: targets, a library plus a test executable, Debug and Release builds', 'GoogleTest: TEST, EXPECT_EQ, test fixtures', 'A basic GitHub Actions workflow that builds and runs the tests'],
          interview: ['How do you build and test a C++ project?', 'What is the difference between a Debug and a Release build?'],
          measure: ['The build passes from a clean clone on one command', 'CI is green on the main branch'],
          mistakes: ['Starting every stage and finishing none: finish this small stage first, then move on'] },
        { id: 'S1', name: 'Stage 1: Order book', short: 'Order book', when: 'Sep 2027 - Feb 2028', start: '2027-09-06', end: '2028-02-29', hoursMin: 60, hoursMax: 80,
          deliverable: 'C++ add/cancel/modify, price-time matching, unit tests',
          items: [
            { key: 'add', text: 'Add an order (limit orders, buy and sell)' },
            { key: 'cancel', text: 'Cancel an order by id' },
            { key: 'modify', text: 'Modify an order (and say what happens to its place in the queue)' },
            { key: 'match', text: 'Price-time matching: best price first, oldest order first at the same price' },
            { key: 'tests', text: 'Unit tests for partial fills, an empty book, many orders at one price, and cancel after fill' },
            { key: 'readme', text: 'README explains the design and the data structures chosen' }
          ],
          learn: ['learncpp chapters 9 to 18 (the Books view lists them)', 'Order books: bids, asks, price levels, price-time priority', 'Data structures for a book: map of price levels, queue per level, hash map from order id'],
          interview: ['Design a limit order book: which data structures, and the cost of add, cancel and match?', 'What happens to queue priority when an order is modified?', 'Why is cancel the most common message?'],
          measure: ['Unit tests pass, including the edge cases', 'Time complexity of add, cancel and match written down and checked with a quick timing run'],
          mistakes: ['Tutorial copies: write your own and be able to explain every line', 'Starting every stage and finishing none: ship the book with tests before touching replay'] },
        { id: 'S2', name: 'Stage 2: Replay and benchmark', short: 'Replay + benchmark', when: 'Mar - Jun 2028', start: '2028-03-01', end: '2028-06-30', hoursMin: 30, hoursMax: 40, dependsDeadline: ['HFT28'],
          deliverable: 'Replay LOBSTER sample data, compare with its snapshots, benchmark in a release build. Ship by end Jun 2028',
          items: [
            { key: 'parse', text: 'Read a LOBSTER free sample message file' },
            { key: 'rebuild', text: 'Rebuild the book from the messages' },
            { key: 'compare', text: 'Compare with LOBSTER\'s orderbook snapshots and report the % match' },
            { key: 'bench', text: 'Release-build benchmark: median and p99 latency, messages per second' },
            { key: 'repeat', text: 'Benchmark repeated several times (not one run), with the spread shown' },
            { key: 'ship', text: 'README with the numbers, published before the internship applications (Jul 2028)' }
          ],
          learn: ['The LOBSTER message file format (event types: new, cancel, delete, execute) and the matching snapshot file', 'Release builds (-O2), warm-up, and timing with a steady clock', 'Percentiles: median and p99'],
          interview: ['How did you check that your book is correct?', 'How did you measure latency, and what did you leave out of the timer?', 'What does p99 tell you that the average does not?'],
          measure: ['% of snapshot levels that match, over the whole file', 'Median and p99 latency per message in a release build', 'Messages per second, with several runs and their spread'],
          mistakes: ['Debug-build latency: only quote release-build numbers', 'Timing that includes I/O: read and parse the file first, then time only the book', 'Single-run numbers: repeat and show the spread'] },
        { id: 'S3', name: 'Stage 3: Features and ML', short: 'Features + ML', when: 'Aug 2028 onward (3rd year, alongside college ML)', start: '2028-08-01', end: '2028-12-20', hoursMin: 50, hoursMax: 60,
          deliverable: 'Order-flow imbalance, spread and depth features; next mid-price move; baseline, logistic regression, gradient boosting; walk-forward splits; repeat on FI-2010',
          items: [
            { key: 'features', text: 'Features: order-flow imbalance, spread and depth' },
            { key: 'label', text: 'Label: the next mid-price move (up, down, flat)' },
            { key: 'baseline', text: 'Baseline model (for example always predict the most common move)' },
            { key: 'logreg', text: 'Logistic regression' },
            { key: 'gbm', text: 'Gradient boosting' },
            { key: 'walk', text: 'Walk-forward (time-ordered) splits, never random' },
            { key: 'fi2010', text: 'Repeat on FI-2010 and compare' },
            { key: 'table', text: 'Results table over several runs, with the spread' }
          ],
          learn: ['Order-flow imbalance, spread, depth and mid-price', 'Logistic regression and gradient boosting, from your college ML course', 'Walk-forward validation, and why random splits leak the future', 'The FI-2010 dataset (arXiv 1705.03233)'],
          interview: ['Why not split time series at random?', 'What is look-ahead bias, and where could it hide in your features?', 'Why does gradient boosting beat the baseline, or why not?', 'How would you know the signal is real and not noise?'],
          measure: ['Accuracy and F1 against the baseline, on later data only', 'The same table on FI-2010', 'Several runs or folds, with the spread'],
          mistakes: ['Look-ahead bias: a feature may only use data up to the prediction time', 'Random time-series splits: train on the past, test on the future', 'Single-run numbers: show several folds', 'Tutorial copies: change the features and explain why'] },
        { id: 'S4', name: 'Stage 4: Backtester', short: 'Backtester', when: 'After Stage 3 (likely after GATE Feb 2029)', start: '2029-02-05', end: '2029-04-15', hoursMin: 40, hoursMax: 50,
          deliverable: 'Event-driven backtester with spread-crossing costs, position limits, P&L and drawdown, out-of-sample only',
          items: [
            { key: 'events', text: 'Event-driven loop: market event in, order out, fill back' },
            { key: 'costs', text: 'Costs: crossing the spread on every trade' },
            { key: 'limits', text: 'Position limits' },
            { key: 'pnl', text: 'P&L and maximum drawdown' },
            { key: 'oos', text: 'Run on out-of-sample data only' },
            { key: 'nocost', text: 'Show results with and without costs side by side' }
          ],
          learn: ['Event-driven backtesting', 'Why crossing the spread costs money on every trade', 'P&L, drawdown, and position limits'],
          interview: ['How do you avoid look-ahead bias in a backtest?', 'What costs did you include, and what did you leave out?', 'What does maximum drawdown tell you?'],
          measure: ['P&L and drawdown out-of-sample, with and without costs', 'Number of trades and the average gain per trade compared with the spread'],
          mistakes: ['Look-ahead bias: the strategy may only see what was known at that moment', 'Ignoring costs: a signal that pays before costs often loses after them', 'Claiming profitable HFT: a backtest on free sample data is not evidence of a profitable strategy'] },
        { id: 'S5', name: 'Stage 5: Write-up', short: 'Write-up', when: 'After Stage 4', start: '2029-04-16', end: '2029-05-06', hoursMin: 15, hoursMax: 15,
          deliverable: 'README with results, limitations and next steps',
          items: [
            { key: 'results', text: 'README with the results of every stage' },
            { key: 'limits', text: 'Limitations section: what the data and the method cannot show' },
            { key: 'next', text: 'Next steps' }
          ],
          learn: ['Writing a short, honest README: what you built, what you measured, what you did not'],
          interview: ['Walk me through your project in two minutes.', 'What would you do next, and what are the limits of your results?'],
          measure: ['A reader can rerun your results from the README alone'],
          mistakes: ['Claiming profitable HFT: say what the numbers show and no more', 'Single-run numbers: report several runs', 'Starting every stage and finishing none: link only to stages that are finished'] }
      ],
      extensions: [
        { id: 'X1', name: 'Multithreaded feed to book over a lock-free SPSC queue', note: 'Optional. Best after Stage 2, once the OS concurrency chapters are done. Benchmark again and add the numbers to the README.' },
        { id: 'X2', name: 'Market-making simulation with inventory risk', note: 'Optional. Needs the backtester (Stage 4). Later idea: open-source contributions to one organisation.' }
      ],
      // The nine mistakes the plan warns about, each tied to the stage(s) where it bites (every one appears in a stage's notes).
      mistakes: [
        { tag: 'Look-ahead bias', stages: ['S3', 'S4'] },
        { tag: 'Random time-series splits', stages: ['S3'] },
        { tag: 'Ignoring costs', stages: ['S4'] },
        { tag: 'Claiming profitable HFT', stages: ['S4', 'S5'] },
        { tag: 'Debug-build latency', stages: ['S2'] },
        { tag: 'Timing that includes I/O', stages: ['S2'] },
        { tag: 'Single-run numbers', stages: ['S2', 'S3', 'S5'] },
        { tag: 'Tutorial copies', stages: ['S1', 'S3'] },
        { tag: 'Starting every stage and finishing none', stages: ['S0', 'S1', 'S5'] }
      ],
      honestNote: 'Without Stage 3, the 2028 internship applications show C++ and systems work but no ML. That is fine for quant developer and software roles, and weaker for AI/ML internships.',
      sources: [
        { name: 'LOBSTER free samples', cost: 'Free', note: 'One trading day per ticker', url: 'https://php.lobsterdata.com/info/DataSamples.php' },
        { name: 'FI-2010 limit order book benchmark', cost: 'Free', note: 'Public benchmark, arXiv 1705.03233', url: 'https://arxiv.org/abs/1705.03233' },
        { name: 'Kaggle Optiver "Trading at the Close"', cost: 'Free', note: 'Needs a free Kaggle account', url: '' },
        { name: 'GoogleTest, CMake, GitHub Actions', cost: 'Free', note: 'Open source or free for public repos', url: '' }
      ]
    },

    settings: {
      planStart: '',                                  // '' = automatic (first logged session, else this week's Monday)
      gateTarget: 2030,                                // main GATE attempt: 2030 (default) or 2029 (then 2030 is the second try)
      capacity: { college: '', holiday: 35, exam: 3 }, // college '' = not set yet: the user enters hours per week",
      // No default exam windows. Add real exam weeks in the app; projected dates move with them.
      busyPeriods: []
    }
  };


  // ---- GATE main attempt ----
  // How the block list changes when GATE 2030 is the main attempt (the default). The base list above is the GATE 2029 layout.
  //   deadline: block dependsDeadline ids that change.   drop: blocks that go away (M21 is folded into the final revision).
  //   override: fields replaced.   after: block moves to sit after another block of its lane (the final revision is last).
  //   syllabusMove: syllabus rows that move to another block (no content is dropped).
  data.gateVariants = {
    2030: {
      deadline: { GATE29: 'GATE30' },
      drop: ['M21'],
      override: {
        M16: { notBefore: '2029-12-21', title: 'GATE revision for the main attempt: maths, DM, TOC, compilers (3 wk), then GA and weak topics from your GATE 2029 error log (1 wk)', note: 'Fixed window before the exam. Slack before it: statistics, interview prep, the first GATE revision pass (mixed PYQ sets), retests, end-sem exams' },
        P13: { notBefore: '2029-12-21', note: 'Fixed window before the exam. Slack before it: statistics, interview prep, the first GATE revision pass (mixed PYQ sets), retests, end-sem exams' },
        M17: { notBefore: '2029-08-13', post: false, note: 'Starts after the free summer 2029 (internship), before the final GATE revision' },
        P15: { post: false }
      },
      after: { M16: 'M17', P13: 'P15' },
      syllabusMove: { 'M21-a': 'M16' }
    }
  };
  function target(t) { return Number(t) === 2029 ? 2029 : 2030; }
  data.blocksFor = function (t) {
    if (target(t) === 2029) return data.blocks;
    var v = data.gateVariants[2030], out = [];
    data.blocks.forEach(function (b) {
      if (v.drop.indexOf(b.id) >= 0) return;
      var c = Object.assign({}, b, v.override[b.id] || {});
      c.dependsDeadline = (b.dependsDeadline || []).map(function (d) { return v.deadline[d] || d; });
      out.push(c);
    });
    Object.keys(v.after).forEach(function (id) {
      var i = out.findIndex(function (b) { return b.id === id; }), blk = out.splice(i, 1)[0];
      var j = out.findIndex(function (b) { return b.id === v.after[id]; });
      out.splice(j + 1, 0, blk);
    });
    return out;
  };
  data.outlineFor = function (t) { return target(t) === 2029 ? data.outline : data.outline2030; };
  data.gaFromFor = function (t) { return target(t) === 2029 ? data.gaFrom : '2029-09-02'; };
  // Block that holds a syllabus row for the chosen main attempt.
  data.syllabusBlock = function (item, t) {
    return target(t) === 2030 && data.gateVariants[2030].syllabusMove[item.id] || item.blockId;
  };
  // The deadline id the GATE blocks feed, and the practice one.
  data.mainGate = function (t) { return target(t) === 2029 ? 'GATE29' : 'GATE30'; };
  data.practiceGate = function (t) { return target(t) === 2029 ? 'GATE30' : 'GATE29'; };
  var TITLES = {
    2030: {},
    2029: { GATE29: 'GATE 2029 exam (main attempt)', GATE29REG: 'GATE 2029 registration', GATE30: 'GATE 2030 exam (second attempt, only if needed)', GATE30REG: 'GATE 2030 registration (second attempt)' }
  };
  // Informational checkpoints while GATE 2030 is the main attempt. Both dates are estimates (shown as such). contentBlocks: the blocks
  // whose projected end is compared with the date.
  data.gateCheckpoints = [
    { id: 'mock29', date: '2028-10-15', title: 'Full-length GATE mock: decide whether to sit GATE 2029 as a real attempt', action: 'If the score is in your target band, switch Main GATE attempt to 2029 in Settings. If not, keep GATE 2029 as practice.' },
    { id: 'content30', date: '2029-09-01', title: 'Check the essential GATE content is done before the final year', action: 'If it is not, trim extra items or accept the margin shown before GATE 2030.', contentBlocks: ['M15', 'P12'] }
  ];
  data.deadlineTitle = function (id, t, fallback) { return TITLES[target(t)][id] || fallback; };

  root.A1 = root.A1 || {};
  root.A1.data = data;
  if (typeof module !== 'undefined' && module.exports) module.exports = data;
})(typeof window !== 'undefined' ? window : globalThis);
