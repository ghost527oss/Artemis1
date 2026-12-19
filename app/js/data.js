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
 *   blocks: [{id, lane, title, weeks, notBefore|null, sources, exitTest,
 *             dependsDeadline: [deadlineId], note?}]
 *     In lane order. Default dates come from schedule.computeSchedule(blocks,
 *     settings.planStart, settings.busyPeriods). Expected defaults are in
 *     docs/01-roadmap-timeline.md.
 *   outline: [{period, laneM, laneP, notes}]   years 3-4, not scheduled
 *   syllabus: [{id, blockId, title, source, guidance, target}]   docs/02
 *   exerciseRules: [{source, rule}]
 *   targets: [{item, min, ambitious}]
 *   deadlines: [{id, title, date|null, kind: 'hard'|'expected'|'recurring',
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
 *   settings: {planStart, capacity: {college, holiday, exam}, busyPeriods: []}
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
      { id: 'M1', lane: 'M', title: 'Proofs: recap Rosen 1.1-1.5, then 1.6-1.8', weeks: 5, notBefore: null, sources: 'Rosen', exitTest: 'Ch 1 Supplementary Exercises timed, >=70%; mastery >=9/12', dependsDeadline: [] },
      { id: 'M2', lane: 'M', title: 'Calculus I: differentiation and its applications', weeks: 5, notBefore: null, sources: '18.01SC Units 1-2', exitTest: 'Unit 1 and Unit 2 exams timed, >=70%', dependsDeadline: [] },
      { id: 'M3', lane: 'M', title: 'Calculus II: definite integral, techniques of integration', weeks: 5, notBefore: null, sources: '18.01SC Units 3-4', exitTest: 'Unit 3 and Unit 4 exams timed, >=70%', dependsDeadline: [] },
      { id: 'M4', lane: 'M', title: 'Sets, functions, sums, induction, counting', weeks: 5, notBefore: null, sources: 'Rosen 2.1-2.4, 5.1-5.3, 6.1-6.5', exitTest: 'Ch 2, 5, 6 Supplementary sets timed, >=70% each', dependsDeadline: [] },
      { id: 'M5', lane: 'M', title: 'Probability I', weeks: 6, notBefore: null, sources: 'B&H ch 1-4, Stat 110', exitTest: 'Stat 110 past exam questions on ch 1-4, timed, >=70%', dependsDeadline: ['QF27'] },
      { id: 'M6', lane: 'M', title: 'Calculus III (series, Taylor; 2 wk) then Probability II (4 wk)', weeks: 6, notBefore: null, sources: '18.01SC Unit 5; B&H ch 5-7', exitTest: '18.01SC final exam (3 h) >=70%; B&H ch 5-7 exam questions >=65%', dependsDeadline: [] },
      { id: 'M7', lane: 'M', title: 'Linear algebra I', weeks: 6, notBefore: null, sources: 'Strang ch 1-4, 18.06SC Unit I + start of Unit II', exitTest: '18.06SC Unit I exam timed, >=70%', dependsDeadline: [] },
      { id: 'M8', lane: 'M', title: 'Linear algebra II', weeks: 6, notBefore: null, sources: 'Strang ch 5-7, 18.06SC Units II-III', exitTest: 'Unit II and Unit III exams timed, >=70%', dependsDeadline: [] },
      { id: 'M9', lane: 'M', title: 'Probability III', weeks: 5, notBefore: null, sources: 'B&H ch 8-10, Stat 110', exitTest: 'Stat 110 final-exam questions timed, >=65%', dependsDeadline: ['PROS28'] },
      { id: 'M10', lane: 'M', title: 'GATE discrete maths completion', weeks: 6, notBefore: '2028-01-03', sources: 'Rosen 8, 9, 10, 11.1; GATE Overflow PYQs', exitTest: 'GATE DM PYQ set timed, >=70%', dependsDeadline: [GATE], note: 'Slack before: retests, college exams, deload' },
      { id: 'M11', lane: 'M', title: 'Multivariable (selective) + GATE engineering maths PYQs', weeks: 4, notBefore: null, sources: '18.02SC Unit 2, Unit 3 Part A', exitTest: 'GATE engineering-maths PYQ set timed, >=70%', dependsDeadline: [GATE] },
      { id: 'M12', lane: 'M', title: 'Quant probability I (entry: M9 done, Stat 110 topics >=9/12)', weeks: 6, notBefore: null, sources: 'Brainstellar, Mosteller', exitTest: '20 unseen Brainstellar medium in 3 h, >=60%', dependsDeadline: [] },
      { id: 'M13', lane: 'M', title: 'TOC for GATE (5 wk), then Zhou probability and brain teasers (4 wk)', weeks: 9, notBefore: '2028-05-29', sources: 'Sipser or Linz; Zhou', exitTest: 'GATE TOC PYQ set timed >=70%; 15 unseen Zhou problems >=60%', dependsDeadline: [GATE], note: 'Slack before: college exams, retests' },

      { id: 'P1', lane: 'P', title: 'C++ foundations', weeks: 5, notBefore: null, sources: 'learncpp (selected), CSES Introductory', exitTest: '10 CSES solved; 3 unseen easy problems in C++ in 90 min', dependsDeadline: [] },
      { id: 'P2', lane: 'P', title: 'STL and complexity', weeks: 6, notBefore: null, sources: 'CPH ch 1-4, CSES Introductory + Sorting and Searching', exitTest: 'CSES total ~34; 2 CF Div 4/3 contests with >=3 solves', dependsDeadline: [] },
      { id: 'P3', lane: 'P', title: 'Complete search, greedy, binary search, two pointers, prefix sums', weeks: 8, notBefore: null, sources: 'CPH ch 5-6, 3.3, 8.1, 9.1; CSES S&S', exitTest: 'CSES total ~44; CF rating trend up over last 4 contests', dependsDeadline: [] },
      { id: 'P4', lane: 'P', title: 'Recursion, backtracking, DP intro', weeks: 6, notBefore: null, sources: 'CPH 5.3, ch 7; CSES DP', exitTest: '8 CSES DP solved; 2 unseen DP problems in 60 min', dependsDeadline: [] },
      { id: 'P5', lane: 'P', title: 'Graphs, number theory basics', weeks: 7, notBefore: null, sources: 'CPH ch 11-13, ch 21; CSES Graph, Mathematics; AtCoder ABC', exitTest: 'CSES total >=60; ABC A-C in 60 min', dependsDeadline: ['ICPC27'] },
      { id: 'P6', lane: 'P', title: 'GATE Programming and DS + Algorithms; trees, DSU, MST, segment tree', weeks: 16, notBefore: null, sources: 'CLRS (selected), CPH ch 14-15, 9.2-9.3; CF Div 2', exitTest: 'GATE DS + Algo PYQ set timed >=70%', dependsDeadline: [GATE] },
      { id: 'P7', lane: 'P', title: 'GATE Digital Logic + Computer Organization', weeks: 10, notBefore: '2028-01-03', sources: 'Morris Mano; Hamacher or Patterson and Hennessy; PYQs', exitTest: 'DL and COA PYQ sets timed >=70%', dependsDeadline: [GATE], note: 'Slack before: ICPC prelim window, college exams' },
      { id: 'P8', lane: 'P', title: 'GATE OS + C++ concurrency basics + Project 1 (limit order book / matching engine)', weeks: 14, notBefore: null, sources: 'OSTEP, learncpp, cppreference', exitTest: 'OS PYQs >=70%; Project 1 public with tests and latency benchmarks', dependsDeadline: ['HFT28', GATE] },
      { id: 'P9', lane: 'P', title: 'Interview sprint: DSA patterns + mock interviews', weeks: 11, notBefore: '2028-07-31', sources: 'NeetCode 150', exitTest: '150 done; 6 mock interviews logged', dependsDeadline: [], note: 'Slack before: Project 1 polish, HFT applications open' },
      { id: 'P10', lane: 'P', title: 'GATE DBMS, Networks, Compilers, then full mocks', weeks: 15, notBefore: '2028-10-16', sources: 'Korth, Kurose and Ross, Aho; mock series', exitTest: '10 full mocks; last 3 averaging the target rank band', dependsDeadline: [GATE] }
    ],

    outline: [
      { period: 'Aug-Oct 2028', laneM: 'Quant interview set: Zhou, Brainstellar hard, mental maths', laneP: 'P9', notes: 'Apply to every eligible HFT/quant/SWE intern posting within 72 h' },
      { period: 'Oct 2028-Feb 2029', laneM: 'GATE maths, DM, TOC revision', laneP: 'P10', notes: 'Full mocks weekly from Dec 2028' },
      { period: 'Feb 2029', laneM: 'GATE 2029 (attempt 1)', laneP: '', notes: '' },
      { period: 'Mar-Jul 2029', laneM: 'Statistics (18.650), ML depth (ISLP), market microstructure basics', laneP: 'Project 2 or open-source work', notes: 'Summer 2029 internship if obtained' },
      { period: 'Aug 2029-Jun 2030', laneM: 'Full-time recruiting', laneP: '', notes: 'GATE 2030 (attempt 2) only if attempt 1 is weak; M.Tech counselling ~Mar-Jun 2030' }
    ],

    exerciseRules: [
      { source: 'Rosen', rule: 'Pick by type. Per section: first odd exercise of each family. Fast: skip the rest of that family. Slow or wrong: next odd one. Starred exercises in focus families, 20-min cap. About 1/3 of a section, 10-15 problems. Review Questions closed-book. Supplementary Exercises as a timed chapter test.' },
      { source: 'MIT OCW Scholar (18.01SC, 18.06SC, 18.02SC)', rule: 'Every problem set in the unit, then the unit exam timed and closed-book before looking at solutions.' },
      { source: 'Stat 110 / B&H', rule: 'Strategic practice + homework for the chapter, then past exam questions timed.' },
      { source: 'CPH + CSES', rule: 'Read the chapter, then the matching CSES problems in list order. Stuck rule applies.' },
      { source: 'GATE subjects', rule: 'Book chapters for concepts, then GATE Overflow PYQs topic-wise, then a timed subject set.' }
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
      { id: 'M4-c', blockId: 'M4', title: '6.1 Basics of counting, 6.2 Pigeonhole principle, 6.3 Permutations and combinations, 6.4 Binomial coefficients and identities, 6.5 Generalized permutations and combinations', source: 'Rosen', guidance: 'Family rule; focus: counting with and without repetition, pigeonhole. 12 sections in 5 weeks is tight: mastery rule (+3 weeks max) if needed', target: '10-15 problems per section' },

      { id: 'M5-a', blockId: 'M5', title: 'B&H 1 Probability and counting, 2 Conditional probability, 3 Random variables and their distributions, 4 Expectation (indicators, linearity)', source: 'B&H + Stat 110 lectures', guidance: 'Strategic practice + HW per chapter, then past exam questions timed', target: 'Exam questions >=70%' },

      { id: 'M6-a', blockId: 'M6', title: '18.01SC Unit 5 Exploring the Infinite: A L\'Hospital\'s rule and improper integrals; B Taylor series; final exam (3 h)', source: '18.01SC', guidance: 'First 2 weeks. All problem sets, then the 3 h final', target: 'Final >=70%' },
      { id: 'M6-b', blockId: 'M6', title: 'B&H 5 Continuous random variables, 6 Moments, 7 Joint distributions', source: 'B&H + Stat 110', guidance: 'Last 4 weeks. Ch 7 uses double integrals: learn just enough from 18.02SC Unit 3 Part A, or do the discrete parts first and revisit after M11', target: 'Exam questions >=65%' },

      { id: 'M7-a', blockId: 'M7', title: 'Strang 1 Introduction to vectors, 2 Solving linear equations, 3 Vector spaces and subspaces, 4 Orthogonality', source: 'Strang (5th ed; verify in your edition)', guidance: 'Optional: 3Blue1Brown Essence of Linear Algebra in week 1', target: 'Chapter exercises per OCW rule' },
      { id: 'M7-b', blockId: 'M7', title: '18.06SC Unit I Ax = b and the Four Subspaces; start of Unit II (projections, least squares)', source: '18.06SC', guidance: 'All problem sets, then Unit I exam timed', target: 'Unit I exam >=70%' },

      { id: 'M8-a', blockId: 'M8', title: 'Strang 5 Determinants, 6 Eigenvalues and eigenvectors, 7 The singular value decomposition', source: 'Strang (verify in your edition)', guidance: 'Read alongside 18.06SC', target: 'Chapter exercises per OCW rule' },
      { id: 'M8-b', blockId: 'M8', title: '18.06SC rest of Unit II (determinants, eigenvalues); Unit III Positive Definite Matrices and Applications (symmetric and positive definite matrices, SVD)', source: '18.06SC', guidance: 'All problem sets, then unit exams timed', target: 'Unit II and III exams >=70%' },

      { id: 'M9-a', blockId: 'M9', title: 'B&H 8 Transformations, 9 Conditional expectation, 10 Inequalities and limit theorems', source: 'B&H + Stat 110', guidance: 'Strategic practice + HW, then final-exam questions timed', target: 'Exam questions >=65%' },

      { id: 'M10-a', blockId: 'M10', title: 'Rosen 8.1 Applications of recurrence relations, 8.2 Solving linear recurrence relations, generating functions (8.4 in 7th and 8th ed; verify in your edition)', source: 'Rosen', guidance: 'Book for concepts, then GATE PYQs', target: 'GATE PYQ topics' },
      { id: 'M10-b', blockId: 'M10', title: 'Rosen 9.1 Relations and their properties, 9.5 Equivalence relations, 9.6 Partial orderings (incl. lattices)', source: 'Rosen', guidance: 'Book for concepts, then GATE PYQs', target: 'GATE PYQ topics' },
      { id: 'M10-c', blockId: 'M10', title: 'Rosen 10.1-10.8 Graphs (connectivity, Euler and Hamilton paths, planarity, colouring); 11.1 Introduction to trees', source: 'Rosen', guidance: 'Book for concepts, then GATE PYQs', target: 'GATE PYQ topics' },
      { id: 'M10-d', blockId: 'M10', title: 'Groups, monoids, semigroups', source: 'GATE Overflow material', guidance: 'PYQs topic-wise', target: 'GATE DM PYQ set >=70%' },

      { id: 'M11-a', blockId: 'M11', title: '18.02SC Unit 2 Partial Derivatives; Unit 3 Part A double integrals', source: '18.02SC', guidance: 'Partial derivatives, gradient, Lagrange multipliers, double integrals only. Skip line/surface integrals', target: 'Problem sets done' },
      { id: 'M11-b', blockId: 'M11', title: 'GATE engineering maths PYQs', source: 'GATE Overflow', guidance: 'Topic-wise, then timed set', target: 'PYQ set >=70%' },

      { id: 'M12-a', blockId: 'M12', title: 'Brainstellar Easy then Medium and Probability albums', source: 'Brainstellar', guidance: 'Entry: M9 done and Stat 110 topics >=9/12', target: '20 unseen medium in 3 h >=60%' },
      { id: 'M12-b', blockId: 'M12', title: 'Mosteller, Fifty Challenging Problems in Probability', source: 'Mosteller', guidance: 'Unaided; if no copy, more Brainstellar', target: '30 problems unaided' },

      { id: 'M13-a', blockId: 'M13', title: 'TOC for GATE (5 weeks)', source: 'Sipser or Linz', guidance: 'Book for concepts, then GATE PYQs', target: 'TOC PYQ set >=70%' },
      { id: 'M13-b', blockId: 'M13', title: 'Zhou brain teaser and probability chapters (4 weeks)', source: 'Zhou (verify chapter titles in your edition)', guidance: 'Unseen problems, timed', target: '15 unseen problems >=60%' },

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

      { id: 'P6-a', blockId: 'P6', title: 'CLRS selected: asymptotics, recurrences, sorting, heaps, DP, greedy, graph algorithms', source: 'CLRS (chapter numbers differ between 3rd and 4th ed; verify)', guidance: 'Book for concepts, then GATE PYQs', target: 'Topics covered' },
      { id: 'P6-b', blockId: 'P6', title: 'CPH ch 14 Tree algorithms, 15 Spanning trees (union-find), 9.2-9.3 BIT and segment tree', source: 'CPH', guidance: 'Read, then CF Div 2 problems', target: 'Chapters read' },
      { id: 'P6-c', blockId: 'P6', title: 'GATE PYQs: Programming and DS, Algorithms', source: 'GATE Overflow', guidance: 'Topic-wise, then timed set', target: 'PYQ set >=70%' },

      { id: 'P7-a', blockId: 'P7', title: 'Digital logic', source: 'Morris Mano', guidance: 'Book, then GATE PYQs', target: 'DL PYQ set >=70%' },
      { id: 'P7-b', blockId: 'P7', title: 'Computer organization', source: 'Hamacher or Patterson and Hennessy', guidance: 'Book, then GATE PYQs', target: 'COA PYQ set >=70%' },

      { id: 'P8-a', blockId: 'P8', title: 'Operating systems', source: 'OSTEP', guidance: 'Book, then GATE OS PYQs', target: 'OS PYQs >=70%' },
      { id: 'P8-b', blockId: 'P8', title: 'C++ threads and atomics basics', source: 'learncpp, cppreference', guidance: 'Small programs', target: 'Used in Project 1' },
      { id: 'P8-c', blockId: 'P8', title: 'Project 1: C++ limit order book and matching engine', source: 'Own project', guidance: 'Price-time priority; add/cancel/modify; unit tests; replay of a synthetic order stream; latency benchmark (median, p99); write-up of what you optimised', target: 'Public repo with tests and benchmarks' },

      { id: 'P9-a', blockId: 'P9', title: 'NeetCode 150 list + mock interviews', source: 'NeetCode', guidance: 'Pattern by pattern', target: '150 done; 6 mocks logged' },

      { id: 'P10-a', blockId: 'P10', title: 'DBMS', source: 'Korth', guidance: 'Book, then GATE PYQs', target: 'PYQ set >=70%' },
      { id: 'P10-b', blockId: 'P10', title: 'Computer networks', source: 'Kurose and Ross', guidance: 'Book, then GATE PYQs', target: 'PYQ set >=70%' },
      { id: 'P10-c', blockId: 'P10', title: 'Compilers', source: 'Aho et al.', guidance: 'Book, then GATE PYQs', target: 'PYQ set >=70%' },
      { id: 'P10-d', blockId: 'P10', title: 'Full-length GATE mocks', source: 'Paid mock series (only spend)', guidance: 'Weekly from Dec 2028', target: '10 full mocks' }
    ],

    targets: [
      { item: 'CSES solved, end Y1 (Aug 2027)', min: '60', ambitious: '100' },
      { item: 'CSES solved, end Y2 (Aug 2028)', min: '150', ambitious: '200' },
      { item: 'CSES cumulative by block end (min path)', min: 'P1 10, P2 34, P3 44, P4 52, P5 68', ambitious: '' },
      { item: 'Rosen per section', min: '10-15 problems (family rule)', ambitious: '' },
      { item: 'OCW units', min: 'All problem sets + timed unit exam', ambitious: '' },
      { item: 'Stat 110 per chapter', min: 'Strategic practice + HW + exam questions', ambitious: '' }
    ],

    deadlines: [
      { id: 'WEEKLY', title: 'Codeforces, AtCoder ABC', date: null, kind: 'recurring', verify: true, url: 'https://clist.by/', links: [{ label: 'clist.by', url: 'https://clist.by/' }], action: '1-2 contests per week from P2', note: 'Weekly' },
      { id: 'JSPROG', title: 'Jane Street student programs (FTTP, Portal, SEE)', date: '2026-12-27', kind: 'expected', verify: true, url: 'https://www.janestreet.com/join-jane-street/programs-and-events/', links: [{ label: 'Jane Street programs', url: 'https://www.janestreet.com/join-jane-street/programs-and-events/' }], action: 'Open each program page; apply if eligible', note: 'Rolling. Listed accepting applications on 19 Dec 2026; location and India eligibility not stated' },
      { id: 'CODEFEST27', title: 'IICPC CodeFest 2027 registration', date: '2027-01-15', kind: 'expected', verify: true, url: 'https://talent.iicpc.com/', links: [{ label: 'CF blog 149511', url: 'https://codeforces.com/blog/entry/149511' }, { label: 'IICPC talent', url: 'https://talent.iicpc.com/' }], action: 'Register; enter every year', note: '2026: deadline 15 Jan; prelims 31 Jan, offline, screen-proctored; top 600 Indian students + 20 women to Regionals' },
      { id: 'OPTSTU', title: 'Optiver student programs', date: '2027-01-31', kind: 'expected', verify: true, url: 'https://www.optiver.com/join-us/students/', links: [{ label: 'Optiver students', url: 'https://www.optiver.com/join-us/students/' }], action: 'Check programs and eligibility', note: 'Rolling' },
      { id: 'GSOC27', title: 'GSoC 2027 contributor applications', date: '2027-03-15', kind: 'hard', verify: true, url: 'https://developers.google.com/open-source/gsoc/faq', links: [{ label: 'Masai guide', url: 'https://www.masaischool.com/resources/google-summer-of-code-2027-guide' }, { label: 'GSoC FAQ', url: 'https://developers.google.com/open-source/gsoc/faq' }], action: 'Watch only; target is 2028', note: 'Published: 15-30 Mar 2027' },
      { id: 'PROS27', title: 'IMC Prosperity 2027', date: '2027-04-14', kind: 'expected', verify: true, url: 'https://prosperity.imc.com/', links: [{ label: 'IMC news', url: 'https://www.imc.com/us/corporate-news/prosperity-4' }, { label: 'prosperity.imc.com', url: 'https://prosperity.imc.com/' }], action: 'Practice run; form a team in March', note: '2026: 14-30 Apr, tutorial from 16 Mar; teams up to 5; Python' },
      { id: 'QF27', title: 'IICPC QuantFest 2027', date: '2027-08-22', kind: 'expected', verify: true, url: 'https://quantfest.iicpc.com/', links: [{ label: 'quantfest.iicpc.com', url: 'https://quantfest.iicpc.com/' }, { label: 'CF blog 144623', url: 'https://codeforces.com/blog/entry/144623' }], action: 'Register when announced', note: '2026 prelims 23 Aug, offline, screen-proctored' },
      { id: 'ICPC27', title: 'ICPC India preliminary', date: '2027-10-15', kind: 'expected', verify: true, url: 'https://codeforces.com/blog/entry/121763', links: [{ label: 'CF blog 121763', url: 'https://codeforces.com/blog/entry/121763' }], action: 'Recruit 2 teammates by Jun 2027; register', note: 'Historically Oct-Nov (not confirmed by the linked page); teams of 3 from the same college' },
      { id: 'SRFP28', title: 'IAS-INSA-NASI SRFP 2028', date: '2027-11-30', kind: 'expected', verify: true, url: 'https://www.ias.ac.in/public/Resources/News/SRFP2027_Announcement.pdf', links: [{ label: 'SRFP 2027 notice (unverified)', url: 'https://www.ias.ac.in/public/Resources/News/SRFP2027_Announcement.pdf' }], action: 'Apply', note: '2027 edition deadline was 30 Nov 2026' },
      { id: 'CODEFEST28', title: 'IICPC CodeFest 2028 registration', date: '2028-01-15', kind: 'expected', verify: true, url: 'https://talent.iicpc.com/', links: [{ label: 'IICPC talent', url: 'https://talent.iicpc.com/' }], action: 'Register', note: 'See CODEFEST27' },
      { id: 'SRIP28', title: 'IIT Gandhinagar SRIP 2028', date: '2028-02-10', kind: 'expected', verify: true, url: 'https://srip.iitgn.ac.in/info/wp-content/uploads/2025/01/SRIP-2025.pdf', links: [{ label: 'SRIP 2025 PDF', url: 'https://srip.iitgn.ac.in/info/wp-content/uploads/2025/01/SRIP-2025.pdf' }], action: 'Apply', note: '2025: applications from 10 Feb; 8 weeks May-Jul; bachelor\'s eligible' },
      { id: 'GSOC28', title: 'GSoC 2028 contributor applications', date: '2028-03-15', kind: 'expected', verify: true, url: 'https://developers.google.com/open-source/gsoc/faq', links: [{ label: 'GSoC FAQ', url: 'https://developers.google.com/open-source/gsoc/faq' }], action: 'Start contributing to one org by Nov 2027', note: '2026: 16-31 Mar; 2027: 15-30 Mar' },
      { id: 'PROS28', title: 'IMC Prosperity 2028', date: '2028-04-14', kind: 'expected', verify: true, url: 'https://prosperity.imc.com/', links: [{ label: 'prosperity.imc.com', url: 'https://prosperity.imc.com/' }], action: 'Serious attempt', note: 'See PROS27' },
      { id: 'HFT28', title: 'Indian HFT intern postings for 2030 graduates', date: '2028-07-01', kind: 'expected', verify: true, url: 'https://job-boards.greenhouse.io/gravitonresearchcapital', links: [{ label: 'Graviton posting', url: 'https://builtin.com/job/intern-software-engineer-2027/10151980' }, { label: 'Graviton board', url: 'https://job-boards.greenhouse.io/gravitonresearchcapital' }, { label: 'Quadeye', url: 'https://www.quadeye.com/jobs' }, { label: 'Tower', url: 'https://tower-research.com/internships/' }], action: 'Check boards weekly from Jun 2028; apply within 72 h', note: 'Graviton 2028-grad intern posting open 13-22 Jul 2026; Quadeye ~Aug 2026' },
      { id: 'GATE29REG', title: 'GATE 2029 registration', date: '2028-09-01', kind: 'expected', verify: true, url: 'https://www.pw.live/gate/exams/gate-2027-information-brochure', links: [{ label: 'PW GATE 2027 brochure', url: 'https://www.pw.live/gate/exams/gate-2027-information-brochure' }, { label: 'Careers360 (unverified)', url: 'https://engineering.careers360.com/articles/gate-2027' }], action: 'Register in the first week', note: 'GATE 2027: 2-27 Sep 2026 without late fee' },
      { id: 'CODEFEST29', title: 'IICPC CodeFest 2029 registration', date: '2029-01-15', kind: 'expected', verify: true, url: 'https://talent.iicpc.com/', links: [{ label: 'IICPC talent', url: 'https://talent.iicpc.com/' }], action: 'Register', note: 'See CODEFEST27' },
      { id: 'GATE29', title: 'GATE 2029 exam (attempt 1)', date: '2029-02-03', kind: 'expected', verify: true, url: 'https://www.pw.live/gate/exams/gate-2027-information-brochure', links: [{ label: 'PW GATE 2027 brochure', url: 'https://www.pw.live/gate/exams/gate-2027-information-brochure' }, { label: 'PW score validity', url: 'https://www.pw.live/gate/exams/gate-score-validity' }], action: 'Sit the exam; score valid 3 years', note: 'GATE 2027: 6, 7, 13, 14, 20, 21 Feb 2027; result 19 Mar 2027' },
      { id: 'GATE30', title: 'GATE 2030 exam (attempt 2, only if needed)', date: '2030-02-02', kind: 'expected', verify: true, url: 'https://www.pw.live/gate/exams/gate-score-validity', links: [{ label: 'PW score validity', url: 'https://www.pw.live/gate/exams/gate-score-validity' }], action: 'Decide by Aug 2029', note: 'See GATE29' },
      { id: 'MTECH30', title: 'M.Tech admissions and counselling', date: '2030-03-15', kind: 'expected', verify: true, url: null, links: [], action: 'Track IISc/IIT admission portals from Jan 2030', note: 'No source checked' },
      { id: 'STEP', title: 'Google STEP', date: '2027-10-01', kind: 'expected', verify: true, url: 'https://www.extern.com/post/google-step-program-guide', links: [{ label: 'Extern', url: 'https://www.extern.com/post/google-step-program-guide' }], action: 'Watch only', note: 'No summer 2027 posting as of 2 Nov 2026' }
    ],

    milestones: [
      { period: 'End Y1 (Aug 2027)', metric: 'Codeforces rating', min: '1100', ambitious: '1400', exceptional: '1600' },
      { period: 'End Y1 (Aug 2027)', metric: 'CSES solved', min: '60', ambitious: '100', exceptional: '150' },
      { period: 'End Y1 (Aug 2027)', metric: 'Rosen ch 1, 2, 5, 6 mastery', min: 'each >=9/12', ambitious: 'each >=10/12', exceptional: 'each 12/12' },
      { period: 'End Y1 (Aug 2027)', metric: '18.01SC final exam', min: '>=70%', ambitious: '>=80%', exceptional: '>=90%' },
      { period: 'End Y1 (Aug 2027)', metric: 'B&H ch 1-4 exam questions', min: '>=70%', ambitious: '>=80%', exceptional: '>=90%' },
      { period: 'End Y1 (Aug 2027)', metric: 'Zetamac score (community benchmarks, not official)', min: '25', ambitious: '35', exceptional: '45' },
      { period: 'End Y1 (Aug 2027)', metric: 'Competitions', min: 'Prosperity 2027 and CodeFest 2027 entered', ambitious: '', exceptional: '' },
      { period: 'End Y2 (Aug 2028)', metric: 'Codeforces rating', min: '1500', ambitious: '1800', exceptional: '2000' },
      { period: 'End Y2 (Aug 2028)', metric: 'CSES solved', min: '150', ambitious: '200', exceptional: '250' },
      { period: 'End Y2 (Aug 2028)', metric: 'ICPC India', min: 'Prelim attempted', ambitious: 'Regional qualified', exceptional: 'Strong regional rank' },
      { period: 'End Y2 (Aug 2028)', metric: 'IMC Prosperity (2 entries)', min: 'Entered', ambitious: 'Top 30%', exceptional: 'Top 10%' },
      { period: 'End Y2 (Aug 2028)', metric: 'GATE subjects done', min: 'DM, maths, DSA, algorithms, DL, COA, OS, TOC', ambitious: '', exceptional: '' },
      { period: 'End Y2 (Aug 2028)', metric: 'Project 1', min: 'Shipped with tests and benchmarks', ambitious: '', exceptional: '' },
      { period: 'End Y2 (Aug 2028)', metric: 'Zetamac', min: '40', ambitious: '50', exceptional: '60' },
      { period: 'End Y3 (Aug 2029)', metric: 'Codeforces rating', min: '1700', ambitious: '1900', exceptional: '2100' },
      { period: 'End Y3 (Aug 2029)', metric: 'GATE 2029', min: 'Valid score', ambitious: 'Rank for an IIT M.Tech', exceptional: 'Rank for IISc / top IIT CS' },
      { period: 'End Y3 (Aug 2029)', metric: 'Summer 2029 internship', min: 'Any', ambitious: 'HFT or strong SWE', exceptional: 'Quant firm' },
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
      { trigger: 'Probability weak', rule: 'No quant interview prep until Stat 110 topics score >=9/12' },
      { trigger: 'CF rating flat for 2 quarters', rule: 'Change the practice method first (problem band, upsolving, timing), not the hours' },
      { trigger: 'College exams', rule: '2 weeks before: drop to Anki + mental maths only. Add the period in the app' },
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
      { type: 'Stretch', alone: '45-60 min', then: 'Same' },
      { type: 'Proof', alone: '20 min', then: 'Same' }
    ],

    weekly: [
      { kind: 'college', hours: '~22', items: [{ item: 'Lane M', hours: '10-12' }, { item: 'Lane P (incl. 1-2 contests)', hours: '8-10' }, { item: 'Daily drills: Zetamac 10 min + Anki 15 min', hours: '~3' }, { item: 'Sunday review', hours: '1' }] },
      { kind: 'holiday', hours: '35-40', items: [{ item: 'Lane M', hours: '16-18' }, { item: 'Lane P (incl. 2 contests)', hours: '14-16' }, { item: 'Drills', hours: '~3' }, { item: 'Sunday review', hours: '1' }] },
      { kind: 'exam', hours: '0-5', items: [{ item: 'Anki + mental maths only (starts 2 weeks before exams)', hours: '0-5' }] },
      { kind: 'deload', hours: '~60% of normal', items: [{ item: 'No new material; retests and revision queue', hours: '' }, { item: 'Contests optional', hours: '' }] }
    ],

    resources: {
      core: [
        { subject: 'Discrete maths', name: 'Rosen, Discrete Mathematics and Its Applications', cost: 'Owned', links: [], blocks: 'M1, M4, M10' },
        { subject: 'Calculus, single variable', name: 'MIT 18.01SC Single Variable Calculus', cost: 'Free', links: [{ label: 'OCW 18.01SC', url: 'https://ocw.mit.edu/courses/18-01sc-single-variable-calculus-fall-2010/' }], blocks: 'M2, M3, M6' },
        { subject: 'Linear algebra', name: 'Strang, Introduction to Linear Algebra + MIT 18.06SC', cost: 'Book: library or used; course free', links: [{ label: 'OCW 18.06SC', url: 'https://ocw.mit.edu/courses/18-06sc-linear-algebra-fall-2011/' }], blocks: 'M7, M8' },
        { subject: 'Probability', name: 'Blitzstein and Hwang, Introduction to Probability + Harvard Stat 110', cost: 'Free', links: [{ label: 'probabilitybook.net', url: 'http://probabilitybook.net/' }, { label: 'stat110.net (unverified)', url: 'https://www.stat110.net/' }, { label: 'Stat 110 lectures', url: 'https://www.youtube.com/playlist?list=PL2SOU6wwxB0uwwH80KTQ6ht66KWxbzTIo' }], blocks: 'M5, M6, M9' },
        { subject: 'Multivariable (selective)', name: 'MIT 18.02SC Multivariable Calculus', cost: 'Free', links: [{ label: 'OCW 18.02SC', url: 'https://ocw.mit.edu/courses/18-02sc-multivariable-calculus-fall-2010/' }], blocks: 'M11' },
        { subject: 'Statistics', name: 'MIT 18.650 Statistics for Applications', cost: 'Free', links: [{ label: 'OCW 18.650', url: 'https://ocw.mit.edu/courses/18-650-statistics-for-applications-fall-2016/' }], blocks: 'Year 3' },
        { subject: 'C++', name: 'learncpp.com (selected chapters) + cppreference', cost: 'Free', links: [{ label: 'learncpp.com', url: 'https://www.learncpp.com/' }, { label: 'cppreference (unverified)', url: 'https://en.cppreference.com/' }], blocks: 'P1, P8' },
        { subject: 'CP / DSA', name: 'Laaksonen, Competitive Programmer\'s Handbook (CPH)', cost: 'Free', links: [{ label: 'CPH PDF', url: 'https://cses.fi/book/book.pdf' }], blocks: 'P2-P6' },
        { subject: 'CP practice', name: 'CSES Problem Set, Codeforces, AtCoder ABC', cost: 'Free', links: [{ label: 'CSES', url: 'https://cses.fi/problemset/' }, { label: 'Codeforces', url: 'https://codeforces.com/' }, { label: 'AtCoder', url: 'https://atcoder.jp/' }], blocks: 'P1-P6, ongoing' },
        { subject: 'Contest calendar', name: 'clist.by', cost: 'Free', links: [{ label: 'clist.by', url: 'https://clist.by/' }], blocks: 'Sunday check' },
        { subject: 'GATE PYQs', name: 'GATE Overflow', cost: 'Free', links: [{ label: 'gateoverflow.in (unverified)', url: 'https://gateoverflow.in/' }], blocks: 'M10, M11, M13, P6-P10' },
        { subject: 'Quant puzzles', name: 'Brainstellar', cost: 'Free', links: [{ label: 'brainstellar.com', url: 'https://brainstellar.com/' }], blocks: 'M12' },
        { subject: 'Mental maths', name: 'Zetamac', cost: 'Free', links: [{ label: 'arithmetic.zetamac.com', url: 'https://arithmetic.zetamac.com/' }], blocks: 'Daily' },
        { subject: 'Flashcards', name: 'Anki', cost: 'Free (desktop, Android)', links: [{ label: 'apps.ankiweb.net', url: 'https://apps.ankiweb.net/' }], blocks: 'Daily' },
        { subject: 'Interview DSA', name: 'NeetCode 150 list', cost: 'Free', links: [{ label: 'neetcode.io/practice', url: 'https://neetcode.io/practice' }], blocks: 'P9' },
        { subject: 'ML', name: 'ISLP, An Introduction to Statistical Learning with Python', cost: 'Free', links: [{ label: 'statlearning.com', url: 'https://www.statlearning.com/' }], blocks: 'Year 2-3' }
      ],
      gate: [
        { subject: 'Algorithms', name: 'CLRS, Introduction to Algorithms', links: [], blocks: 'P6' },
        { subject: 'Digital logic', name: 'Morris Mano, Digital Design', links: [], blocks: 'P7' },
        { subject: 'Computer organization', name: 'Hamacher, Computer Organization, or Patterson and Hennessy, Computer Organization and Design', links: [], blocks: 'P7' },
        { subject: 'Operating systems', name: 'OSTEP, Operating Systems: Three Easy Pieces', links: [{ label: 'OSTEP', url: 'https://pages.cs.wisc.edu/~remzi/OSTEP/' }], blocks: 'P8' },
        { subject: 'DBMS', name: 'Korth, Database System Concepts', links: [], blocks: 'P10' },
        { subject: 'Networks', name: 'Kurose and Ross, Computer Networking: A Top-Down Approach', links: [], blocks: 'P10' },
        { subject: 'TOC', name: 'Sipser, Introduction to the Theory of Computation, or Linz', links: [], blocks: 'M13' },
        { subject: 'Compilers', name: 'Aho et al., Compilers', links: [], blocks: 'P10' },
        { subject: 'Lectures', name: 'NPTEL (optional, per subject)', links: [], blocks: 'any' }
      ],
      optional: [
        { name: '3Blue1Brown, Essence of Calculus', use: 'Intuition before M2', links: [{ label: '3b1b calculus', url: 'https://www.3blue1brown.com/topics/calculus' }] },
        { name: '3Blue1Brown, Essence of Linear Algebra', use: 'Intuition before M7', links: [{ label: '3b1b linear algebra', url: 'https://www.3blue1brown.com/topics/linear-algebra' }] },
        { name: 'Strang, Calculus (free textbook)', use: 'Second explanation for 18.01SC', links: [{ label: 'OCW RES.18-001', url: 'https://ocw.mit.edu/courses/res-18-001-calculus-fall-2023/' }] },
        { name: 'Mosteller, Fifty Challenging Problems in Probability', use: 'M12; if no copy, more Brainstellar', links: [] },
        { name: 'Xinfeng Zhou, A Practical Guide to Quantitative Finance Interviews', use: 'M13, year 3', links: [] },
        { name: 'Harris, Trading and Exchanges', use: 'Microstructure, year 3', links: [] },
        { name: 'CodeChef', use: 'Extra contests', links: [{ label: 'codechef.com', url: 'https://www.codechef.com/' }] }
      ],
      spending: 'Only recommended spend: one paid GATE full-length mock series in 2028-29 (P10). Everything else is free, owned, or from the library.'
    },

    settings: {
      planStart: '2026-12-21',
      capacity: { college: 22, holiday: 38, exam: 3 },
      busyPeriods: []
    }
  };

  root.A1 = root.A1 || {};
  root.A1.data = data;
  if (typeof module !== 'undefined' && module.exports) module.exports = data;
})(typeof window !== 'undefined' ? window : globalThis);
