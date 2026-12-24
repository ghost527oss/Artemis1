/*
 * books.js - verified book, course and problem-set content for the planner.
 * Source of truth for what was checked and what was not: docs/09-book-verification.md.
 *
 * Classic script. In the browser it sets window.A1.books; in Node,
 * require('./app/js/books.js') returns the same object. Needs toc.js (loaded first).
 *
 * Shape of A1.books
 *   checkedOn: iso                       date the sources were fetched
 *   books: [{id, title, author, edition, unit, total|null, pageStart|null, pageEnd|null, role: 'primary'|'companion'|'practice',
 *            verified, source, topicsSource, topicsVerified, note?, caution, rowWord, chaptersNote?}]
 *   items: [{id, book, key, title, unit: 'pages'|'chapters'|'lectures'|'problems'|'exercises', total|null, pageStart|null, pageEnd|null,
 *            hoursPer?: estimated hours for one unit (rows of the Python/ML and interview-sprint blocks; the engine uses it instead of the book rate),
 *            tag: 'essential'|'stretch'|'optional', tagReason, verified, source, note?, goals, skip, track,
 *            topics: [{id, key, title, page|null, tag, skip, reason, judgment?}], topicsVerified, atomic, topicsSource}]
 *     atomic:true marks a row that is one unit with no sections by nature (a lecture, a problem set, open-ended practice).
 *     One item per real chapter (or unit, section, lecture, problem set) of a resource, in book order. total is null only
 *     when it could not be verified; pageStart/pageEnd are null unless printed page numbers were read from a source.
 *     topics are the sections of the chapter. topicsVerified:false means the section list was not read from a source:
 *     topics is empty and the app asks the user to add topics from their own copy.
 *     judgment (learncpp lessons only): why the lesson is marked Stretch for the order book. It is the author's judgment from the lesson title.
 *   removed: {books, blocks, pwSubject}   version 6 removals, used by store.js to archive saved data
 *   mappings, editions, legacyIds (old item id -> [new item ids], used by store.js to migrate saved data),
 *   legacyTopics (old topic id -> {to: new topic id | null, title}) and legacyItems (old item id -> new item id) for Rosen 7th Global ch 12
 *
 * An item with unit 'pages' has total === pageEnd - pageStart + 1.
 * track:true marks a row the pace engine ignores (the block uses its planned weeks).
 * skip:true marks a row the plan does not need (shown under "Not needed"). A topic with skip:true is not needed either.
 * Tags describe the author's plan (docs/00, docs/02), not the book's own ordering. tagReason always says why.
 */
(function (root) {
  'use strict';

  var TOC, GATE;
  if (typeof require === 'function' && typeof module !== 'undefined') { TOC = require('./toc.js'); GATE = require('./gate.js'); } else { TOC = root.A1.toc; GATE = root.A1.gate; }

  var URL = {
    cph: 'https://cses.fi/book/book.pdf',
    cses: 'https://cses.fi/problemset/',
    learncpp: 'https://www.learncpp.com/',
    o1801: 'https://ocw.mit.edu/courses/18-01sc-single-variable-calculus-fall-2010/',
    o1806: 'https://ocw.mit.edu/courses/18-06sc-linear-algebra-fall-2011/',
    rosen8: 'https://www.mheducation.com/unitas/highered/changes/rosen-dm-8e.pdf',
    ads: 'https://discretemath.org/',
    strang: 'https://www.cengage.com/c/linear-algebra-and-its-applications-4e-strang/9780030105678/',
    strangToc: 'https://rksmvv.ac.in/wp-content/uploads/2021/04/Gilbert_Strang_Linear_Algebra_and_Its_Applicatio_230928_225121.pdf',
    ross: 'https://www.pearsonhighered.com/assets/preface/0/1/3/4/0134753119.pdf',
    o1802: 'https://ocw.mit.edu/courses/18-02sc-multivariable-calculus-fall-2010/',
    o18650: 'https://ocw.mit.edu/courses/18-650-statistics-for-applications-fall-2016/pages/lecture-slides/',
    stat110: 'https://www.youtube.com/playlist?list=PL2SOU6wwxB0uwwH80KTQ6ht66KWxbzTIo',
    o6006: 'https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/pages/assignments/',
    neetcode: 'https://neetcode.io/practice',
    neetcodeData: 'https://github.com/neetcode-gh/leetcode/blob/main/.problemSiteData.json',
    cf: 'https://codeforces.com/',
    gateoverflow: 'https://gateoverflow.in/',
    gateSyllabus: 'https://gate2027.iitm.ac.in/exam_papers_and_syllabus',
    wasser: 'https://link.springer.com/book/10.1007/978-0-387-21736-9',
    brainstellar: 'https://brainstellar.com/'
  };

  var items = [];
  var byId = {};
  var UNVERIFIED_TOPICS = 'Section list not checked. Add topics from your copy.';

  /*
   * One chapter row. o: {tag, why, skip, unit, total, pages: [a, b], track, source, note, verified (title), topicsVerified (default: true when
   * the section list in toc.js is not empty), topicTags: {key: tag}, topicSkip: {key: reason}, title}.
   */
  function chapter(book, key, o) {
    var t = (TOC[book] && TOC[book][key]) || { t: o.title || key, s: [] };
    var id = o.id || book + '-' + key, secs = t.s || [];
    var p = o.pages || t.p || null;
    var unit = o.unit || (p ? 'pages' : 'chapters');
    var total = o.total !== undefined ? o.total : (p ? p[1] - p[0] + 1 : (unit === 'chapters' ? 1 : null));
    var topicsVerified = o.atomic ? true : (o.topicsVerified !== undefined ? o.topicsVerified : secs.length > 0);
    var tags = o.topicTags || {}, skips = o.topicSkip || {};
    var topics = topicsVerified ? secs.map(function (s) {
      var skip = !!skips[s[0]];
      return { id: id + ':' + s[0], key: s[0], title: s[1], page: s[2] || null, tag: skip ? 'optional' : (tags[s[0]] || o.tag), skip: skip, reason: skip ? skips[s[0]] : '' };
    }) : [];
    var it = {
      id: id, book: book, key: key, title: o.title || t.t, unit: unit, total: total,
      pageStart: p ? p[0] : null, pageEnd: p ? p[1] : null,
      tag: o.tag, tagReason: o.why, verified: o.verified !== false, source: o.source, note: o.note || '', skip: !!o.skip, track: !!o.track,
      topics: topics, topicsVerified: o.atomic ? true : topicsVerified && secs.length > 0, atomic: !!o.atomic, topicsSource: o.topicsSource || o.source
    };
    if (o.hoursPer) it.hoursPer = o.hoursPer;
    if (byId[id]) throw new Error('duplicate item ' + id);
    byId[id] = it; items.push(it);
    return it;
  }

  /* ---- Rosen, 8th edition (McGraw-Hill 2019, ISBN 978-1-259-67651-2): 13 chapters, printed pp 1-942, chapter and section pages read from the contents ---- */
  var ROSEN_NOTE = 'Chapters, sections and start pages read from the contents pages of the 8th edition (a copy examined; not linked) and checked against the printed page of every chapter and section start. A chapter runs to the page before the next one; chapter 13 ends on p 942, before Appendix 1. The McGraw-Hill list of changes confirms the ISBN and the new edition. This edition has no chapter on groups or monoids: see Applied Discrete Structures below.';
  var ROSEN = [
    ['1', 'essential', 'GATE discrete maths and every proof in the maths lane start here.', {}, {}],
    ['2', 'essential', 'Sets and functions are GATE DM core.', { '2.6': 'stretch' }, {}],
    ['3', 'essential', 'Growth of functions (3.2) and complexity (3.3) feed GATE Algorithms.', { '3.1': 'stretch' }, {}],
    ['4', 'essential', 'Modular arithmetic and primes feed contest maths and GATE.', { '4.5': 'stretch', '4.6': 'stretch' }, {}],
    ['5', 'essential', 'Induction is the main proof tool in GATE DM and algorithm analysis.', { '5.4': 'stretch' }, { '5.5': 'Formal program correctness is not tested in GATE CS.' }],
    ['6', 'essential', 'Counting is tested in GATE and in quant interviews.', {}, { '6.6': 'Generating permutations in code is a programming topic, not tested.' }],
    ['7', 'stretch', 'Overlaps Ross ch 1-4, so read it only as a recap.', {}, {}],
    ['8', 'essential', 'Recurrences, generating functions and inclusion-exclusion are in the GATE syllabus.', { '8.6': 'stretch' }, {}],
    ['9', 'essential', 'GATE DM tests relations, equivalence relations and partial orders directly.', { '9.2': 'stretch', '9.3': 'stretch' }, {}],
    ['10', 'essential', 'GATE DM tests graph connectivity, colouring and paths directly.', { '10.1': 'stretch', '10.6': 'stretch' }, {}],
    ['11', 'essential', 'Trees and spanning trees are tested in GATE DM and Algorithms.', { '11.2': 'stretch' }, {}],
    ['12', 'stretch', 'Overlaps digital logic (P8). Skim unless a gap shows up there.', {}, {}],
    ['13', 'stretch', 'Overlaps TOC (M13). Skim unless a gap shows up there.', {}, {}]
  ];
  ROSEN.forEach(function (r) {
    chapter('rosen', r[0], { title: 'Ch ' + r[0] + ' ' + TOC.rosen[r[0]].t, tag: r[1], why: r[2], topicTags: r[3], topicSkip: r[4], source: URL.rosen8, topicsSource: URL.rosen8, note: ROSEN_NOTE });
  });

  /* ---- Applied Discrete Structures (Doerr and Levasseur, free): the GATE topic "Monoids, Groups" is not in Rosen 8th ---- */
  var ADS_NOTE = 'Needed because Rosen 8th does not cover monoids or groups (only a one-line remark on p 258). Free book, version 3-14 (Chapters 11-16 PDF), chapters and sections read from its contents. Read it online or from the PDF; section numbers are the same in both.';
  var ADS = [
    ['11', 'essential', 'Needed because Rosen 8th has no monoids or groups. 11.2 defines monoids and groups, 11.3 gives the first theorems, 11.5 subgroups.', { '11.4': 'stretch', '11.6': 'stretch', '11.7': 'stretch' }, {}],
    ['15', 'essential', 'Needed because Rosen 8th has no groups. Read 15.1 (cyclic groups) and 15.2 (cosets, Lagrange); the rest is not in GATE.', { '15.3': 'stretch', '15.4': 'optional', '15.5': 'optional' }, { '15.4': 'Normal subgroups and homomorphisms are beyond the GATE syllabus.', '15.5': 'Coding theory is not in the GATE syllabus.' }]
  ];
  ADS.forEach(function (r) {
    chapter('ads', r[0], { title: 'Ch ' + r[0] + ' ' + TOC.ads[r[0]].t, unit: 'chapters', total: 1, tag: r[1], why: r[2], topicTags: r[3], topicSkip: r[4], source: URL.ads, note: ADS_NOTE });
  });

  /* ---- Ross, A First Course in Probability, 10th ed.: titles, sections and pages from the Pearson front matter ---- */
  var ROSS_NOTE = 'Chapter titles, sections and start pages read from the contents of the 10th edition (Pearson front matter). A chapter runs from its start page to the page before the next one; chapter 10 ends at p 467, before Answers to Selected Problems (p 468).';
  var ROSS = [
    ['essential', 'Counting is the base for every later chapter and for quant interviews.', {}, {}],
    ['essential', 'Core definitions; GATE probability and all interview questions use them.', { '2.6': 'stretch' }, { '2.7': 'Philosophy of probability; no exercises are tested.' }],
    ['essential', 'Bayes and conditioning are the most tested ideas in GATE and quant interviews.', {}, {}],
    ['essential', 'Distributions, expectation and variance are tested everywhere.', { '4.8': 'stretch', '4.10': 'stretch' }, {}],
    ['essential', 'Needed for normal, exponential and uniform questions.', { '5.6': 'stretch', '5.7': 'stretch' }, {}],
    ['essential', 'Joint, marginal and conditional distributions appear in quant and ML work.', { '6.6': 'stretch', '6.7': 'stretch', '6.8': 'optional' }, { '6.8': 'Exchangeable variables are not tested in GATE or interviews.' }],
    ['essential', 'Linearity, covariance and conditional expectation are the main interview tools.', { '7.7': 'stretch', '7.8': 'stretch', '7.9': 'optional' }, { '7.9': 'Measure-theoretic expectation; not needed.' }],
    ['essential', 'Law of large numbers and CLT; short chapter, high return.', { '8.4': 'stretch', '8.5': 'stretch' }, { '8.6': 'Error bound for the Poisson approximation; not needed.', '8.7': 'The Lorenz curve is economics, not tested.' }],
    ['stretch', 'Poisson process and Markov chains matter for quant, but not for GATE CS. Do after ch 1-8.', { '9.3': 'optional', '9.4': 'optional' }, { '9.3': 'Information theory is not in your goals.', '9.4': 'Coding theory is not in your goals.' }],
    ['optional', 'Not tested in GATE; the same ideas come from coding practice, so skip until spare time.', {}, {}]
  ];
  ROSS.forEach(function (r, i) {
    chapter('ross', String(i + 1), { title: 'Ch ' + (i + 1) + ' ' + TOC.ross[String(i + 1)].t, tag: r[0], why: r[1], topicTags: r[2], topicSkip: r[3], source: URL.ross, note: ROSS_NOTE });
  });

  /* ---- Strang, Linear Algebra and Its Applications, 4th ed. ---- */
  var STRANG_NOTE = 'Chapter titles checked at the publisher page and a library catalogue; sections and start pages read from the contents of a 4th edition PDF copy (printed page = PDF page - 10, checked on every chapter start). A chapter runs to the page before the next; chapter 8 ends at p 458, before Appendix A (p 459).';
  var STRANG = [
    ['essential', 'Elimination, LU and inverses underlie everything after.', { '1.7': 'stretch' }, {}],
    ['essential', 'Four subspaces and rank are the heart of the course and of GATE linear algebra.', { '2.5': 'stretch', '2.6': 'stretch' }, {}],
    ['essential', 'Projections, least squares and Gram-Schmidt are used in ML and quant.', { '3.5': 'optional' }, { '3.5': 'FFT is not in GATE; 18.06SC Unit III has it if you want it.' }],
    ['essential', 'Short chapter and tested in GATE.', { '4.4': 'stretch' }, {}],
    ['essential', 'Eigenvalues are tested in GATE and used in Markov chains and PCA.', { '5.4': 'stretch', '5.5': 'stretch', '5.6': 'stretch' }, {}],
    ['essential', 'SVD and positive definiteness are needed for ML and covariance work.', { '6.1': 'stretch', '6.4': 'optional', '6.5': 'optional' }, { '6.4': 'Minimum principles are not needed.', '6.5': 'The finite element method is not needed.' }],
    ['stretch', 'Norms, condition number and iterative methods: useful for numerics, not for GATE.', {}, {}],
    ['optional', 'Not in GATE CS. Read only when a quant interview topic needs it.', {}, {}]
  ];
  STRANG.forEach(function (r, i) {
    chapter('strang', String(i + 1), { title: 'Ch ' + (i + 1) + ' ' + TOC.strang[String(i + 1)].t, tag: r[0], why: r[1], topicTags: r[2], topicSkip: r[3], source: URL.strang, topicsSource: URL.strangToc, note: STRANG_NOTE });
  });

  /* ---- MIT 18.01SC: 5 units; topics are the parts and the unit exam ---- */
  [
    ['u1', 2, 'essential', 'Foundation for every later unit.'],
    ['u2', 3, 'essential', 'Optimization and approximation are used in GATE engineering maths and ML.'],
    ['u3', 3, 'essential', 'Integration appears in continuous probability (Ross ch 5).'],
    ['u4', 3, 'stretch', 'Parts A and B are needed for continuous probability; Part C (parametric and polar) is rarely needed for GATE CS or quant interviews, so skip it first.'],
    ['u5', 2, 'essential', 'Taylor series and improper integrals are used in probability and analysis.']
  ].forEach(function (u) {
    var skip = u[0] === 'u4' ? { '3': 'Parametric equations and polar coordinates are rarely needed for GATE CS or quant interviews.' } : {};
    chapter('o1801', u[0], { title: 'Unit ' + u[0].slice(1) + ' ' + TOC.o1801[u[0]].t, unit: 'lectures', total: u[1], tag: u[2], why: u[3], topicSkip: skip, source: URL.o1801, note: 'Progress counts the Part A/B/C pages of the unit. Each unit also has a timed exam, listed as a topic.' });
  });

  /* ---- MIT 18.06SC: 3 units; topics are the lecture sessions, reviews and exams ---- */
  [
    ['u1', 13, 'essential', 'Elimination, subspaces and rank: GATE core.'],
    ['u2', 11, 'essential', 'Projections, determinants and eigenvalues: GATE core.'],
    ['u3', 8, 'stretch', 'SVD and positive definite matrices matter for ML; FFT, Jordan form and change of basis are not in GATE.']
  ].forEach(function (u) {
    var skip = u[0] === 'u3' ? { '2': 'FFT is not in GATE.', '4': 'Jordan form is not in GATE.', '7': 'Change of basis and image compression: not in GATE.' } : {};
    chapter('o1806', u[0], { title: 'Unit ' + ({ u1: 'I', u2: 'II', u3: 'III' })[u[0]] + ' ' + TOC.o1806[u[0]].t, unit: 'lectures', total: u[1], tag: u[2], why: u[3], topicSkip: skip, source: URL.o1806, note: 'Lecture sessions are counted; each unit also lists a review and an exam page as topics.' });
  });

  /* ---- MIT 18.02SC: the plan uses Unit 2 and Unit 3 Part A only ---- */
  [
    ['u1', 'optional', 'Your linear algebra blocks cover vectors and matrices.', true, {}],
    ['u2', 'essential', 'Gradient and constrained optimisation are tested in GATE engineering maths and used in ML.', false, {}],
    ['u3', 'stretch', 'Double integrals are needed for joint distributions; line integrals are not needed.', false, { '2': 'Line integrals are not needed.', '3': 'Green\'s theorem is not needed.' }],
    ['u4', 'optional', 'Not needed for your goals.', true, {}]
  ].forEach(function (u) {
    chapter('o1802', u[0], { title: 'Unit ' + u[0].slice(1) + ' ' + TOC.o1802[u[0]].t, tag: u[1], why: u[2], skip: u[3], track: true, topicSkip: u[4], source: URL.o1802, note: 'Unit names and parts read from the OCW course page. The block runs on planned weeks, so ticking topics is the only progress.' });
  });

  /* ---- Competitive Programmer's Handbook: 30 chapters, sections and printed pages from the free PDF ---- */
  var CPH = [
    ['essential', 'Input, output and C++ habits for every contest.'], ['essential', 'Decides which solution fits the limits.'], ['essential', 'Sorting and binary search appear in most contest problems.'],
    ['essential', 'STL sets, maps and iterators are used constantly.'], ['essential', 'Subsets, permutations and backtracking.'], ['essential', 'Common in Div2 B and C.'],
    ['essential', 'The largest topic in contests and in interviews.'], ['essential', 'Two pointers and sliding window.'], ['essential', 'Prefix sums, BIT and segment tree.'],
    ['essential', 'Bitmask DP and CSES Bitwise problems.'], ['essential', 'Graph representation.'], ['essential', 'DFS and BFS.'], ['essential', 'Dijkstra, Bellman-Ford, Floyd-Warshall.'],
    ['essential', 'Tree traversal and diameter.'], ['essential', 'Kruskal and union-find.'], ['essential', 'Topological sort and cycle detection.'],
    ['stretch', 'Kosaraju and 2SAT are less frequent than shortest paths.'], ['essential', 'Ancestor queries and LCA are common in the CSES Tree section.'],
    ['stretch', 'Eulerian and Hamiltonian paths show up in a few problems.'], ['stretch', 'Needed for matching problems (GATE graph matching too); harder, later.'],
    ['essential', 'Modular arithmetic and primes in the CSES Mathematics section.'], ['essential', 'Binomials and inclusion-exclusion, also in quant interviews.'],
    ['stretch', 'Matrix exponentiation for linear recurrences.'], ['essential', 'Expected value and Markov chains, also for quant interviews.'],
    ['stretch', 'Nim and Sprague-Grundy appear in a few problems.'], ['stretch', 'Hashing and Z-algorithm for the CSES String section.'],
    ['optional', 'Niche; skip until the main topics are solid.'], ['stretch', 'Lazy propagation after the basic segment tree.'],
    ['optional', 'Rare in the contests targeted; skip first.'], ['optional', 'Rare; skip first.']
  ];
  CPH.forEach(function (c, i) {
    chapter('cph', String(i + 1), { title: 'Ch ' + (i + 1) + ' ' + TOC.cph[String(i + 1)].t, tag: c[0], why: c[1], source: URL.cph, note: 'Titles, sections and printed pages read from the contents of the free PDF (draft of 3 July 2018). Your copy may be a newer draft: if the pages differ, enter yours.' });
  });

  /* ---- CSES problem set: the first 10 sections; topics are the problems ---- */
  [
    ['intro', 'essential', 'Warm-up and implementation; fast to clear.'], ['sorting', 'essential', 'Sorting, binary search and two pointers.'],
    ['dp', 'essential', 'Highest return per problem for contests and interviews.'], ['graph', 'essential', 'DFS, BFS, shortest paths and DSU.'],
    ['range', 'essential', 'Prefix sums, BIT and segment tree.'], ['tree', 'essential', 'Rerooting, LCA and tree DP.'],
    ['math', 'essential', 'Number theory and combinatorics; also feeds quant interviews.'], ['string', 'stretch', 'Hashing, Z and suffix structures; useful but narrower.'],
    ['geometry', 'optional', 'Rare in the contests targeted.'], ['advanced', 'stretch', 'Harder mixed techniques; do after the core sections.']
  ].forEach(function (s) {
    chapter('cses', s[0], { unit: 'problems', total: TOC.cses[s[0]].s.length, tag: s[1], why: s[2], skip: s[0] === 'geometry', source: URL.cses, note: 'Problem names and counts read from the problem set page. The problem set has more sections (Sliding Window, Bitwise, Counting and others) that are not in these 10.' });
  });

  /* ---- learncpp: chapters and lessons from the chapter list ---- */
  var LC = {
    '0': ['essential', 'Toolchain and compile-link basics.'], '1': ['essential', 'Syntax, I/O and variables.'], '2': ['essential', 'Functions and headers.'],
    '3': ['stretch', 'Useful, but contests need little beyond print debugging.'], '4': ['essential', 'Integer overflow and types matter in contests.'],
    '5': ['essential', 'std::string is used constantly.'], '6': ['essential', 'Bitwise and arithmetic operators.'], 'o': ['stretch', 'Overlaps CPH ch 10; read only if it feels weak.'],
    '7': ['essential', 'Skim for C background; needed for C++ projects.'], '8': ['essential', 'Loops and branching.'], '9': ['stretch', 'Not needed for contests; useful for projects.'],
    '10': ['stretch', 'auto and conversions help, but can be picked up in use.'], '11': ['stretch', 'Templates help for generic contest code.'],
    'f': ['optional', 'constexpr is not needed for contests or the order-book project at first.'],
    '12': ['essential', 'References and pointers are core C++.'], '13': ['stretch', 'Structs are used in contests; the rest can wait.'],
    '14': ['stretch', 'Needed for the projects lane, not for contests.'], '15': ['stretch', 'Needed for the projects lane, not for contests.'],
    '16': ['essential', 'std::vector is the contest workhorse.'], '17': ['essential', 'Arrays are used in every contest.'],
    '18': ['stretch', 'Maps to STL algorithms; chapter still under construction.'], '19': ['optional', 'Contests rarely need manual allocation.'],
    '20': ['optional', 'Lambdas and function pointers, not needed early.'], '21': ['optional', 'Class design topic for later projects.'], '22': ['optional', 'Class design topic for later projects.'],
    '23': ['optional', 'Class design topic for later projects.'], '24': ['optional', 'Class design topic for later projects.'], '25': ['optional', 'Class design topic for later projects.'],
    '26': ['optional', 'Class design topic for later projects.'], '27': ['optional', 'Contests do not use exceptions.'], '28': ['optional', 'Fast contest I/O is covered in CPH ch 1.']
  };
  // Lessons of the project chapters (Projects, Stage 1) that the order book does not need, judged from the lesson titles alone. This is MY JUDGMENT,
  // not learncpp's: each lesson is marked Stretch (read it if time allows) and its hours are left out of the Stage 1 reading budget.
  // The order book uses: classes, references and pointers, std::vector and std::array, templates basics, STL algorithms and iterators, move semantics
  // (16.5), smart pointers and exceptions only at a basic level. Everything not listed here stays needed.
  var LC_STRETCH = {
    '9': { '9.2': 'Code coverage tools are a testing metric, not a C++ feature the order book uses.', '9.5': 'Handling invalid keyboard input; the order book reads files, not std::cin.' },
    '10': { '10.9': 'Type deduction for return types is a convenience; write the types out.' },
    '11': { '11.4': 'Deleting functions is rarely used in a small order book.', '11.9': 'Non-type template parameters go beyond the templates basics the order book needs.' },
    '13': { '13.3': 'Enumerator integral conversions: use scoped enums (13.6) instead.', '13.4': 'Converting an enum to and from a string is not needed for the book.', '13.5': 'Overloading the I/O operators is optional; print with member functions.',
      '13.14': 'Class template argument deduction and deduction guides go beyond templates basics.', '13.15': 'Alias templates are not needed for the order book.', '13.y': 'Using a language reference is a study tip, not a language feature.' },
    '14': { '14.17': 'Constexpr aggregates and classes are not needed (constexpr is optional for the project).' },
    '15': { '15.8': 'Friend functions are not needed: keep data private and use member functions.', '15.9': 'Friend classes are not needed for the order book.', '15.10': 'Ref qualifiers are advanced and rare.' },
    '16': { '16.9': 'Indexing arrays with enumerators is a style point, not needed.', '16.12': 'std::vector<bool> is a known oddity; the order book uses other containers.' },
    '17': { '17.5': 'Arrays of references (reference_wrapper) are rarely needed.', '17.10': 'C-style strings: the order book uses std::string.', '17.11': 'C-style string constants: the order book uses std::string.',
      '17.12': 'Multidimensional C-style arrays are not used by the order book.', '17.13': 'Multidimensional std::array is not used by the order book.' },
    '18': { '18.1': 'Selection sort is a teaching example; the order book uses std::sort and the standard algorithms (18.3).' }
  };
  Object.keys(TOC.learncpp).forEach(function (k) {
    var c = LC[k], lessons = TOC.learncpp[k].s.length, js = LC_STRETCH[k] || {}, tags = {};
    Object.keys(js).forEach(function (key) { tags[key] = 'stretch'; });
    var it = chapter('learncpp', k, { title: 'Ch ' + k.toUpperCase() + ' ' + TOC.learncpp[k].t, unit: 'lectures', total: lessons, tag: c[0], why: c[1], skip: c[0] === 'optional', topicTags: tags, source: URL.learncpp, note: 'Lessons read from the chapter list on the checked date (numbering as of that date; the site is updated).' });
    it.topics.forEach(function (t) { if (js[t.key]) t.judgment = js[t.key]; });
  });

  /* ---- Stat 110: one row per lecture (optional companion to Ross) ---- */
  Object.keys(TOC.stat110).forEach(function (k) {
    chapter('stat110', k, { atomic: true, unit: 'lectures', total: 1, tag: 'optional', why: 'Optional companion, not needed for the plan. Free lectures if Ross feels dry; its strategic practice sets are free extra problems. Watch the lecture that matches the Ross chapter you are on.', skip: false, source: URL.stat110, note: 'Lecture titles read from the YouTube playlist page (Lectures 1-34).' });
  });
  /* ---- MIT 6.006 (Spring 2020): problem sets 0-8 from the OCW assignments page ---- */
  for (var ps = 0; ps <= 8; ps++) {
    chapter('mit6006', 'ps' + ps, { title: 'Problem Set ' + ps, unit: 'exercises', total: 1, tag: ps === 0 ? 'optional' : 'essential', why: ps === 0 ? 'A warm-up on the course tools and LaTeX; the algorithms start at Problem Set 1.' : 'Core algorithms practice for GATE and interviews.', skip: ps === 0, source: URL.o6006, atomic: true, note: 'Problem Sets 0-8 are listed on the Spring 2020 OCW page; the offering you use may differ. The plan needs about 6 of them.' });
  }
  /* ---- LeetCode: the NeetCode 150 list, 18 patterns, problems as topics ---- */
  Object.keys(TOC.leetcode).forEach(function (k) {
    chapter('leetcode', k, { unit: 'problems', total: TOC.leetcode[k].s.length, tag: 'optional', why: 'Practise only the patterns you miss; promote one to Essential when a mock shows a gap. The plan\'s interview sprint is about 40 h, not the whole list.', source: URL.neetcode, topicsSource: URL.neetcodeData, note: 'Pattern names and problems read from the NeetCode data file (neetcode150 flag, 150 problems).' });
  });
  /* ---- Python for data and ML basics (block P16): Kaggle Learn courses and scikit-learn user guide sections. Hours are estimates (hoursPer = hours for one row). ---- */
  var KAGGLE_NOTE = 'Course title and one-line description checked on the course page (kaggle.com/learn, checked 2026-12-24). The lesson list and the course hours are drawn by JavaScript, so the checker could not read them: the hours here are an estimate and the topic list is empty. Add lessons from your own view of the course.';
  [['pandas', 11, 'Pandas course: the data skills every later step uses. About 10-15 h is the plan estimate.'],
   ['intro-ml', 5, 'First models, validation and overfitting. Part of the 15-25 h ML basics estimate.'],
   ['intermediate-ml', 6, 'Missing values, categorical data, pipelines and leakage. Part of the 15-25 h ML basics estimate.']].forEach(function (c) {
    chapter('pyml', c[0], { title: TOC.pyml[c[0]].t, unit: 'lectures', total: 1, tag: 'essential', why: c[2], hoursPer: c[1], verified: false, source: 'https://www.kaggle.com/learn/' + ({ pandas: 'pandas', 'intro-ml': 'intro-to-machine-learning', 'intermediate-ml': 'intermediate-machine-learning' })[c[0]], note: KAGGLE_NOTE });
  });
  var SK_NOTE = 'Section numbers and titles read from the scikit-learn 1.10 user guide pages (checked 2026-12-24). The hours are an estimate.';
  [['logreg', 3, 'Logistic regression: the baseline classifier for Projects Stage 3 and for ML interviews.', 'https://scikit-learn.org/stable/modules/linear_model.html#logistic-regression'],
   ['gbm', 3, 'Gradient-boosted trees: the second model of Projects Stage 3.', 'https://scikit-learn.org/stable/modules/ensemble.html#gradient-boosted-trees'],
   ['tss', 2, 'Time-ordered validation: why random splits leak the future (Projects Stage 3).', 'https://scikit-learn.org/stable/modules/cross_validation.html#cross-validation-of-time-series-data']].forEach(function (c) {
    chapter('sklearn', c[0], { title: TOC.sklearn[c[0]].t, unit: 'lectures', total: 1, tag: 'essential', why: c[2], hoursPer: c[1], source: c[3], note: SK_NOTE });
  });
  /* ---- Interview sprint (block P10): the tracked items that make the 4-week sprint real. Hours per set and per mock are estimates. ---- */
  var SPRINT_NOTE = 'The plan\'s interview sprint (docs/06: 8 timed online-assessment sets and 4 mock interviews). About 2.5 h per set including the review and 1 h per mock are estimates: log sessions and the rate follows your own pace.';
  chapter('sprint', 'oa', { title: 'Timed online-assessment sets (8)', unit: 'exercises', total: 8, tag: 'essential', why: 'The sprint needs real timed practice, not the whole NeetCode list. Use Codeforces Div 2 virtual contests or any timed set.', hoursPer: 2.5, atomic: true, verified: false, source: URL.cf, note: SPRINT_NOTE });
  chapter('sprint', 'mock', { title: 'Mock interviews (4)', unit: 'exercises', total: 4, tag: 'essential', why: 'Talking through solutions aloud is the skill the sprint trains. Use a friend or a recorded session.', hoursPer: 1, atomic: true, verified: false, source: URL.cf, note: SPRINT_NOTE });
  /* ---- Codeforces: no chapters ---- */
  chapter('codeforces', 'all', { id: 'codeforces', title: 'Codeforces practice', unit: 'problems', total: null, tag: 'essential', why: 'Open-ended contest practice. No fixed total, so the pace engine counts solved problems only.', source: URL.cf, verified: false, atomic: true, note: 'Open-ended: there are no chapters. Tick it when you reach your rating goal.' });

  /* ---- MIT 18.650: ten lecture topics, sessions as topics ---- */
  [
    ['intro', 'essential', 'The base for every later statistics topic.'], ['param', 'essential', 'Estimators, bias and variance: used in quant and ML.'],
    ['mle', 'essential', 'The standard way to fit a model; ML losses come from it.'], ['mom', 'stretch', 'A second estimation method; one lecture, useful but secondary to MLE.'],
    ['ht', 'essential', 'Tests and p-values come up in quant interviews and in judging backtests.'], ['gof', 'stretch', 'Useful for checking a model fits data; less common in interviews.'],
    ['reg', 'essential', 'Linear regression is the base of quant research and of ML.'], ['bayes', 'stretch', 'Bayesian thinking helps in quant and ML; not needed for GATE.'],
    ['pca', 'essential', 'PCA is a core ML and quant tool and uses your linear algebra.'], ['glm', 'stretch', 'Logistic and Poisson regression; Wasserman ch 13 covers the logistic part.']
  ].forEach(function (u) {
    chapter('o18650', u[0], { title: TOC.o18650[u[0]].t, unit: 'lectures', total: TOC.o18650[u[0]].s.length, tag: u[1], why: u[2], source: URL.o18650, note: 'Sessions 1-24 from the OCW lecture-slide page, grouped by its topics. The page gives no title per session.' });
  });

  /* ---- Quant puzzle sets: the plan's four sets; no source lists their contents ---- */
  [
    ['Brainstellar easy, medium and probability puzzles', 'brainstellar'], ['Mosteller, Fifty Challenging Problems in Probability', 'mosteller'],
    ['Zhou, brain teaser and probability chapters', 'zhou'], ['Brainstellar hard puzzles and timed mental maths', 'brainstellar']
  ].forEach(function (t, i) {
    chapter('quantpz', String(i + 1), { title: t[0], tag: 'essential', why: 'Quant interview practice.', track: true, verified: false, topicsVerified: false, source: URL.brainstellar, note: 'The set comes from your plan (docs/02). The problem lists were not read from a source.' });
  });

  /* ---- PW lectures (Physics Wallah GATE CS): one row per GATE subject. The topics are the official GATE 2027 topics (gate.js), not a PW list ---- */
  // PW content is paid and its playlist was never checked, so the rows are unverified and no lecture count is assumed: you enter it.
  // Engineering Mathematics has no PW row: every one of its official topics is already studied in Rosen, Applied Discrete Structures, Ross, Strang or 18.01SC.
  TOC.pw = {};
  var PW_SUBJECTS = GATE.sections.filter(function (s) { return s.id !== 'EM'; });
  PW_SUBJECTS.forEach(function (sec) {
    TOC.pw[sec.id] = { t: sec.title, s: sec.topics.map(function (t, i) { return [String(i + 1), t.title]; }) };
  });
  PW_SUBJECTS.forEach(function (sec) {
    chapter('pw', sec.id, { title: sec.title, unit: 'lectures', total: null, tag: 'essential', why: 'Your PW lectures for this subject. The topics are the official GATE 2027 topics, so ticking them fills the GATE syllabus view.',
      track: true, verified: false, source: URL.gateSyllabus, topicsSource: URL.gateSyllabus,
      note: 'The topic list is the official GATE 2027 syllabus for this subject. PW lecture titles and counts were not checked: enter your own number of lectures.' });
  });


  /* ---- Wasserman, All of Statistics (Springer Texts in Statistics, 2004): 24 chapters, titles and printed pages from the Springer chapter records ---- */
  // The statistics book. The plan pairs it with 18.650: the 18.650 sessions are the lectures and are counted by the pace engine (4 h per
  // session including the problem sets); the Wasserman chapters are reading and exercises inside those hours, so they are track rows and the work is counted once.
  var WASSER_NOTE = 'Chapter titles and printed page ranges read from the Springer records of the 24 chapter DOIs (10.1007/978-0-387-21736-9_1 to _24). Section titles were not read. A gap between two ranges is a part title page or a blank page.';
  var WASSER = [
    ['optional', 'Not needed (covered by Ross). Probability basics are Ross ch 1-3.', true],
    ['optional', 'Not needed (covered by Ross). Random variables and distributions are Ross ch 4-6.', true],
    ['optional', 'Not needed (covered by Ross). Expectation and variance are Ross ch 4 and 7.', true],
    ['optional', 'Not needed (covered by Ross). Markov and Chebyshev inequalities are in Ross ch 8.', true],
    ['stretch', 'Convergence in probability and in distribution is the language 18.650 uses for estimators and the CLT. Ross ch 8 covers only the law of large numbers and the CLT. Pairs with 18.650 introduction and parametric inference.', false],
    ['essential', 'Introduction and inference basics: models, estimators, bias and variance. Pairs with 18.650 introduction and parametric inference.', false],
    ['stretch', 'The empirical CDF supports the goodness-of-fit lectures of 18.650. Pairs with 18.650 goodness of fit.', false],
    ['optional', 'Not one of the ten 18.650 topics. Useful for standard errors on real data.', false],
    ['essential', 'Parametric inference: estimation by maximum likelihood and method of moments. Pairs with 18.650 maximum likelihood and method of moments.', false],
    ['essential', 'Hypothesis tests and p-values. Pairs with 18.650 hypothesis testing and goodness of fit.', false],
    ['stretch', 'Bayesian inference. Pairs with 18.650 Bayesian statistics.', false],
    ['optional', 'Risk and decision rules go beyond 18.650. Read it after the Bayesian chapter if you want the theory.', false],
    ['essential', 'Linear and logistic regression. Pairs with 18.650 regression and the logistic part of generalized linear models.', false],
    ['optional', 'Not one of the ten 18.650 topics. Read it only if the regression lectures need more multivariate background.', false],
    ['optional', 'Not needed. Tests of independence are beyond the ten 18.650 topics.', true],
    ['optional', 'Not needed. Causal inference is not in 18.650 or in your goals.', true],
    ['optional', 'Not needed. Graphical models are not in 18.650 or in your goals.', true],
    ['optional', 'Not needed. Graphical models are not in 18.650 or in your goals.', true],
    ['optional', 'Log-linear models for counts are close to the Poisson regression in the 18.650 GLM lecture, but the plan does not need them.', false],
    ['optional', 'Not needed. Nonparametric curve estimation is beyond 18.650.', true],
    ['optional', 'Not needed. Smoothing with orthogonal functions is beyond 18.650.', true],
    ['optional', 'A short introduction to classifiers for ML context. Not in 18.650.', false],
    ['optional', 'Not needed. Markov chains and the Poisson process are in Ross ch 9 if you want them.', true],
    ['optional', 'Not needed. Simulation and MCMC are not in 18.650 or in your goals.', true]
  ];
  WASSER.forEach(function (r, i) {
    var k = String(i + 1);
    chapter('wasser', k, { title: 'Ch ' + k + ' ' + TOC.wasser[k].t, tag: r[0], why: r[1], skip: r[2], track: true, source: 'https://link.springer.com/chapter/10.1007/978-0-387-21736-9_' + k, topicsVerified: false, topicsSource: URL.wasser, note: WASSER_NOTE });
  });

  // GATE Overflow past-question sets: one timed set per subject, no fixed total.
  ['Programming and data structures', 'Algorithms', 'Discrete mathematics', 'Engineering mathematics', 'Theory of computation', 'Compilers', 'Digital logic', 'Computer organization', 'Operating systems', 'DBMS', 'Computer networks', 'General Aptitude'].forEach(function (t, i) {
    chapter('gateoverflow', String(i + 1), { title: t + ' past questions', unit: 'chapters', total: null, tag: 'essential', why: 'The timed past-question set is the exit test for the subject.', track: true, verified: false, topicsVerified: false, source: URL.gateoverflow, note: 'Past-question sets by subject; no fixed total, tick when your timed set passes.' });
  });

  // Rows the plan does not need beyond those marked in their own section.
  ['ross-10', 'cph-27', 'cph-29', 'cph-30'].forEach(function (id) { byId[id].skip = true; });

  /* ---- goals: gate (GATE CS), quant, aiml (AI/ML), swe (software engineering) ---- */
  var BOOK_GOALS = {
    rosen: ['gate'], ads: ['gate'], ross: ['gate', 'quant', 'aiml'], strang: ['gate', 'aiml', 'quant'], o1801: ['gate', 'aiml', 'quant'], o1806: ['gate', 'aiml', 'quant'],
    cph: ['swe'], cses: ['swe', 'quant'], learncpp: ['swe', 'quant'], stat110: ['quant', 'aiml'], pyml: ['quant', 'aiml'], sklearn: ['quant', 'aiml'], sprint: ['swe', 'quant'],
    mit6006: ['gate', 'swe'], leetcode: ['swe'], codeforces: ['swe', 'quant'],
    o18650: ['quant', 'aiml'], wasser: ['quant', 'aiml'],
    o1802: ['gate', 'aiml'], pw: ['gate'], gateoverflow: ['gate'], quantpz: ['quant']
  };
  var GOAL_OVERRIDE = {
    'rosen-1': ['gate', 'quant'], 'rosen-2': ['gate', 'quant'], 'rosen-4': ['gate', 'quant'], 'rosen-5': ['gate', 'swe'], 'rosen-6': ['gate', 'quant'], 'rosen-7': ['gate', 'quant'], 'rosen-8': ['gate', 'quant'],
    'rosen-10': ['gate', 'swe'], 'rosen-11': ['gate', 'swe'],
    'ross-9': ['quant'], 'ross-4': ['gate', 'quant', 'aiml'], 'strang-4': ['gate'], 'strang-7': ['aiml'], 'strang-8': ['quant'],
    'o1801-u4': ['gate', 'quant'], 'o1801-u5': ['quant', 'aiml'], 'o1806-u3': ['aiml', 'quant'],
    'o18650-pca': ['aiml', 'quant'], 'o18650-glm': ['aiml'], 'o1802-u3': ['quant', 'aiml'],
    'pw-PD': ['gate', 'swe'], 'pw-AL': ['gate', 'swe'], 'pw-OS': ['gate', 'swe'], 'pw-DB': ['gate', 'swe'], 'pw-CN': ['gate', 'swe'],
    'gateoverflow-1': ['gate', 'swe'], 'gateoverflow-2': ['gate', 'swe']
  };
  var CPH_GATE = [2, 3, 4, 5, 6, 7, 11, 12, 13, 14, 15, 16, 17, 20], CPH_QUANT = [2, 7, 21, 22, 23, 24];
  items.forEach(function (i) {
    var g = GOAL_OVERRIDE[i.id] || BOOK_GOALS[i.book] || [];
    if (i.book === 'cph') {
      var n = Number(i.key);
      g = ['swe'].concat(CPH_GATE.indexOf(n) >= 0 ? ['gate'] : [], CPH_QUANT.indexOf(n) >= 0 ? ['quant'] : []);
    }
    i.goals = g.slice();
  });

  var books = [
    { id: 'rosen', title: 'Discrete Mathematics and Its Applications', author: 'Kenneth H. Rosen', edition: '8th (McGraw-Hill, ISBN 978-1-259-67651-2)', unit: 'pages', pageStart: 1, pageEnd: 942, role: 'primary', verified: true, source: URL.rosen8, topicsSource: URL.rosen8, topicsVerified: true, note: 'Verified against the contents pages of the 8th edition: 13 chapters, 72 sections, body pp 1-942 (Appendix 1 starts after p 942). Page numbers are those of the printed ISBN 978-1-259-67651-2 book; an international or reprint copy may differ.' },
    { id: 'ads', title: 'Applied Discrete Structures (groups and monoids)', author: 'Alan Doerr, Kenneth Levasseur', edition: 'free, version 3-14 (Chapters 11-16 PDF)', unit: 'chapters', pageStart: null, pageEnd: null, role: 'companion', verified: true, source: URL.ads, topicsSource: URL.ads, topicsVerified: true, note: 'Only ch 11 and ch 15 are in the plan, for the GATE topic Monoids, Groups. Rosen 8th does not cover it.' },
    { id: 'ross', title: 'A First Course in Probability', author: 'Sheldon M. Ross', edition: '10th', unit: 'pages', pageStart: 1, pageEnd: 467, role: 'primary', verified: true, source: URL.ross, topicsSource: URL.ross, topicsVerified: true, note: 'Verified against the contents of the 10th edition: 10 chapters, 67 sections, body pp 1-467 (solutions and index follow).' },
    { id: 'strang', title: 'Linear Algebra and Its Applications', author: 'Gilbert Strang', edition: '4th', unit: 'pages', pageStart: 1, pageEnd: 458, role: 'primary', verified: true, source: URL.strang, topicsSource: URL.strangToc, topicsVerified: true, note: 'Verified against the contents of the 4th edition: 8 chapters, 42 sections, body pp 1-458. Your tracker says 459; Appendix A starts on p 459, so the last chapter ends on p 458.' },
    { id: 'o1801', title: 'MIT OCW 18.01SC Single Variable Calculus', author: 'MIT', edition: 'Fall 2010', unit: 'lectures', pageStart: null, pageEnd: null, role: 'primary', verified: true, source: URL.o1801, topicsSource: URL.o1801, topicsVerified: true },
    { id: 'o1806', title: 'MIT OCW 18.06SC Linear Algebra', author: 'MIT', edition: 'Fall 2011', unit: 'lectures', pageStart: null, pageEnd: null, role: 'companion', verified: true, source: URL.o1806, topicsSource: URL.o1806, topicsVerified: true, note: 'Companion to Strang. The course follows the author\'s other textbook, so units do not map one to one to LAIA chapters (see mappings).' },
    { id: 'cph', title: 'Competitive Programmer\'s Handbook', author: 'Antti Laaksonen', edition: 'draft PDF (3 July 2018)', unit: 'pages', pageStart: 3, pageEnd: 280, role: 'primary', verified: true, source: URL.cph, topicsSource: URL.cph, topicsVerified: true, note: 'Printed pages 3-280 across 30 chapters and 118 sections.' },
    { id: 'cses', title: 'CSES Problem Set (first 10 sections)', author: 'CSES', edition: 'checked 2026-12-20', unit: 'problems', pageStart: null, pageEnd: null, role: 'practice', verified: true, source: URL.cses, topicsSource: URL.cses, topicsVerified: true },
    { id: 'learncpp', title: 'learncpp.com', author: 'Alex', edition: 'site as of 2026-12-20', unit: 'lectures', pageStart: null, pageEnd: null, role: 'primary', verified: true, source: URL.learncpp, topicsSource: URL.learncpp, topicsVerified: true },
    { id: 'stat110', title: 'Harvard Stat 110', author: 'Joe Blitzstein', edition: 'YouTube playlist', unit: 'lectures', pageStart: null, pageEnd: null, role: 'companion', verified: true, source: URL.stat110, topicsSource: URL.stat110, topicsVerified: true },
    { id: 'pyml', title: 'Kaggle Learn: Pandas and machine learning courses', author: 'Kaggle', edition: 'free micro-courses, titles checked 2026-12-24', unit: 'lectures', pageStart: null, pageEnd: null, role: 'primary', verified: false, source: 'https://www.kaggle.com/learn', topicsSource: 'https://www.kaggle.com/learn', topicsVerified: false, note: 'Block: Python for data and ML. The three course titles were read from their pages; lessons and hours are drawn by JavaScript and could not be read, so the hours are estimates.' },
    { id: 'sklearn', title: 'scikit-learn user guide (three sections)', author: 'scikit-learn developers', edition: 'version 1.10, checked 2026-12-24', unit: 'lectures', pageStart: null, pageEnd: null, role: 'primary', verified: true, source: 'https://scikit-learn.org/stable/user_guide.html', topicsSource: 'https://scikit-learn.org/stable/user_guide.html', topicsVerified: true, note: 'Block: Python for data and ML. Logistic regression (1.1.11), gradient-boosted trees (1.11.1) and cross validation of time series data (3.1.2.6), read from the guide.' },
    { id: 'sprint', title: 'Interview sprint (timed sets and mock interviews)', author: 'your plan', edition: 'docs/06', unit: 'exercises', pageStart: null, pageEnd: null, role: 'practice', verified: false, source: URL.cf, topicsSource: URL.cf, topicsVerified: true, note: 'Block: Interview sprint. 8 timed online-assessment sets and 4 mock interviews; the hours are estimates.' },
    { id: 'mit6006', title: 'MIT 6.006 Introduction to Algorithms', author: 'MIT', edition: 'Spring 2020', unit: 'exercises', pageStart: null, pageEnd: null, role: 'practice', verified: true, source: URL.o6006, topicsSource: URL.o6006, topicsVerified: true },
    { id: 'leetcode', title: 'LeetCode interview problems (NeetCode 150)', author: 'LeetCode, NeetCode', edition: 'NeetCode 150', unit: 'problems', pageStart: null, pageEnd: null, role: 'practice', verified: true, source: URL.neetcode, topicsSource: URL.neetcodeData, topicsVerified: true },
    { id: 'codeforces', title: 'Codeforces', author: 'Codeforces', edition: 'ongoing', unit: 'problems', pageStart: null, pageEnd: null, role: 'practice', verified: false, source: URL.cf, topicsSource: URL.cf, topicsVerified: false },
    { id: 'o1802', title: 'MIT OCW 18.02SC Multivariable Calculus', author: 'MIT', edition: 'Fall 2010', unit: 'chapters', pageStart: null, pageEnd: null, role: 'companion', verified: true, source: URL.o1802, topicsSource: URL.o1802, topicsVerified: true, note: 'Four units and their parts verified on the OCW course page. The plan uses Unit 2 and the double-integral part of Unit 3.' },
    { id: 'pw', title: 'PW lectures (Physics Wallah GATE CS)', author: 'Physics Wallah', edition: 'your lectures; topics from the official GATE 2027 syllabus', unit: 'lectures', pageStart: null, pageEnd: null, role: 'primary', verified: false, source: URL.gateSyllabus, topicsSource: URL.gateSyllabus, topicsVerified: true, note: 'One row per GATE subject. PW content is paid and its lecture list was not checked, so the rows are unverified. The topics are the official GATE 2027 topics.' },
    { id: 'gateoverflow', title: 'GATE Overflow past questions', author: 'GATE Overflow', edition: 'ongoing', unit: 'chapters', pageStart: null, pageEnd: null, role: 'practice', verified: false, source: URL.gateoverflow, topicsSource: URL.gateoverflow, topicsVerified: false },
    { id: 'quantpz', title: 'Quant interview puzzles (Brainstellar, Mosteller, Zhou)', author: 'various', edition: 'your copies', unit: 'chapters', pageStart: null, pageEnd: null, role: 'practice', verified: false, source: URL.brainstellar, topicsSource: URL.brainstellar, topicsVerified: false },
    { id: 'wasser', title: 'All of Statistics: A Concise Course in Statistical Inference', author: 'Larry Wasserman', edition: 'Statistics book, paired with 18.650. Springer Texts in Statistics, 2004 (eBook ISBN 978-0-387-21736-9, DOI 10.1007/978-0-387-21736-9)', unit: 'pages', pageStart: null, pageEnd: null, role: 'companion', verified: true, source: URL.wasser, topicsSource: URL.wasser, topicsVerified: false, note: 'The statistics book next to 18.650: 24 chapters with printed pages. Chapter titles and pages were read from the Springer chapter records; section titles were not.' },
    { id: 'o18650', title: 'MIT OCW 18.650 Statistics for Applications', author: 'MIT', edition: 'Fall 2016', unit: 'lectures', pageStart: null, pageEnd: null, role: 'primary', verified: true, source: URL.o18650, topicsSource: URL.o18650, topicsVerified: true, note: '24 sessions in 10 topics, verified on the OCW lecture-slide page.' },
  ];

  // Word for one row in "X of Y ___ done", and a note shown inside the expanded book where it matters.
  var ROW_WORD = { cses: 'sections', o1801: 'units', o1806: 'units', o1802: 'units', stat110: 'lectures', pyml: 'courses', sklearn: 'sections', sprint: 'items', mit6006: 'problem sets', leetcode: 'patterns', codeforces: 'goals', gateoverflow: 'subjects', pw: 'subjects', quantpz: 'sets', o18650: 'topics' };
  var CAUTION = {
    ads: 'Added because Rosen 8th has no monoids or groups. Chapters and sections are verified; the hours per chapter are an estimate until you log sessions.',
    pw: 'PW lecture lists were not checked, and no lecture count is assumed. Enter your own number of lectures for each subject; until you do, the plan uses the block\'s planned weeks. The topics are the official GATE 2027 topics.',
    wasser: 'Not free legally: buy or borrow from a library. 18.650 problem sets are free.',
    o18650: 'The OCW course lists 11 problem sets, with no solutions, and no exams. The plan counts the problem sets inside the assumed 4 h per session, so there is no exam to sit.',
    quantpz: 'These sets come from your plan; no source lists their contents. Add the puzzles you solve as topics.',
    gateoverflow: 'One timed past-question set per subject. There is no fixed total, so tick a subject when its set passes.',
    mit6006: 'The Spring 2020 OCW page lists Problem Sets 0 to 8. The plan needs about 6 of them: skip the ones your offering lacks.',
    leetcode: 'The NeetCode 150 list: 18 patterns, 150 problems. Optional by default: practise only the patterns you miss, and promote one to Essential (Priority, in its chapter) when a mock shows a gap.',
    codeforces: 'Open-ended: there are no chapters and no total, so tick it when you reach your rating goal.',
    pyml: 'Kaggle titles were read from the course pages, but the lessons and course hours load by JavaScript and could not be read. The hours are estimates, and you add the lessons from the course page yourself.',
    sprint: 'The hours (about 2.5 h per timed set, 1 h per mock interview) are estimates. Log sessions and the plan follows your own pace.',
    stat110: 'Optional companion, not needed for the plan: free lectures if Ross feels dry; its strategic practice sets are free extra problems. One row per lecture; the playlist page lists lectures 1 to 34.'
  };
  books.forEach(function (b) {
    var its = items.filter(function (i) { return i.book === b.id; });
    b.rowWord = ROW_WORD[b.id] || 'chapters'; b.caution = CAUTION[b.id] || '';
    // Book totals are the sums of their rows so they cannot drift.
    b.total = its.every(function (i) { return i.total !== null; }) ? its.reduce(function (a, i) { return a + i.total; }, 0) : null;
    if (b.unit === 'pages' && b.pageStart !== null) b.total = b.pageEnd - b.pageStart + 1;
  });

  var mappings = [
    { from: 'Stat 110 lectures', to: 'Ross ch 1-9', note: 'Stat 110 runs about ch 1-8 of Ross in a different order (story proofs, Bayes and LOTUS early, Markov chains last). Ross ch 9 (Poisson process) is only partly covered and ch 10 (Simulation) not at all. Use Stat 110 per topic, not per lecture number.', verified: false },
    { from: '18.06SC units', to: 'Strang LAIA ch 1-6', note: 'OCW readings follow the author\'s Introduction to Linear Algebra, whose chapter order differs from LAIA. Unit I is about LAIA ch 1-2, Unit II about ch 3-5, Unit III about ch 5-6 plus FFT and Jordan form in the appendix. LAIA ch 7-8 have no lectures.', verified: false },
    { from: 'Wasserman chapters', to: '18.650 sessions', note: '18.650 sessions are the lectures and are counted by the pace engine (4 h per session, problem sets included). Wasserman chapters are reading and exercises inside those hours, so they are tracked but not counted twice. Pairs: ch 5 and 6 with introduction and parametric inference; ch 7 and 10 with goodness of fit and hypothesis testing; ch 9 with maximum likelihood and method of moments; ch 11 with Bayesian statistics; ch 13 with regression and the logistic part of GLMs. Wasserman has no chapter for PCA or Poisson regression.', verified: false },
    { from: 'Rosen ch 6-8', to: 'Ross ch 1-3', note: 'Counting and discrete probability overlap. Do Ross; use Rosen for counting exercises.', verified: false }
  ];

  var editions = [
    { book: 'rosen', edition: '8th', verified: true, note: 'Chapters, sections and start pages read from the contents pages of the 8th edition (ISBN 978-1-259-67651-2) and checked against the printed pages; ISBN and edition confirmed by the McGraw-Hill list of changes. This is the only Rosen dataset in the app.' },
    { book: 'rosen', edition: '7th', verified: false, note: 'Not kept. The 7th US edition has the same 13 chapters and the same 72 section numbers and titles, so saved 7th-edition ticks map one to one; its page numbers were never verified. The 7th Global Edition chapter 12 (algebraic structures) is replaced by Applied Discrete Structures.' }
  ];

  // Old item id -> new item ids. store.js uses it to move saved logs, progress and ticks onto real chapters.
  var legacyIds = {
    'rosen-logic': ['rosen-1'], 'rosen-structures': ['rosen-2', 'rosen-3', 'rosen-4'], 'rosen-induction': ['rosen-5'], 'rosen-counting': ['rosen-6', 'rosen-7', 'rosen-8'],
    'rosen-graphs': ['rosen-9', 'rosen-10', 'rosen-11'], 'rosen-boolean': ['rosen-12', 'rosen-13'],
    'stat110-all': Object.keys(TOC.stat110).map(function (k) { return 'stat110-' + k; }),
    'mit6006-psets': ['mit6006-ps1', 'mit6006-ps2', 'mit6006-ps3', 'mit6006-ps4', 'mit6006-ps5', 'mit6006-ps6', 'mit6006-ps7', 'mit6006-ps8'],
    'leetcode-150': Object.keys(TOC.leetcode).map(function (k) { return 'leetcode-' + k; }),
    'clrs-1': ['clrs-3', 'clrs-4'], 'clrs-2': ['clrs-6', 'clrs-7', 'clrs-8'], 'clrs-3': ['clrs-15', 'clrs-16'], 'clrs-4': ['clrs-22', 'clrs-23', 'clrs-24', 'clrs-25'],
    'mano-1': ['mano-2', 'mano-3'], 'mano-2': ['mano-4'], 'mano-3': ['mano-5', 'mano-6'], 'mano-4': ['mano-1'],
    'coa-1': ['coa-2'], 'coa-2': ['coa-5', 'coa-9'], 'coa-3': ['coa-6'], 'coa-4': ['coa-8'], 'coa-5': ['coa-7'],
    'ostep-1': ['ostep-4', 'ostep-5', 'ostep-6', 'ostep-7', 'ostep-8'], 'ostep-2': ['ostep-13', 'ostep-15', 'ostep-16', 'ostep-18', 'ostep-19', 'ostep-20', 'ostep-21', 'ostep-22'],
    'ostep-3': ['ostep-26', 'ostep-28', 'ostep-30', 'ostep-31', 'ostep-32'], 'ostep-4': ['ostep-36', 'ostep-37', 'ostep-40', 'ostep-42'],
    'korth-1': ['korth-6', 'korth-2'], 'korth-2': ['korth-3', 'korth-4', 'korth-27'], 'korth-3': ['korth-7'], 'korth-4': ['korth-17', 'korth-18'], 'korth-5': ['korth-13', 'korth-14'],
    'kurose-1': ['kurose-2'], 'kurose-2': ['kurose-3'], 'kurose-3': ['kurose-4', 'kurose-5'], 'kurose-4': ['kurose-6'],
    'sipser-1': ['sipser-1'], 'sipser-2': ['sipser-2'], 'sipser-3': ['sipser-3', 'sipser-4', 'sipser-5'],
    'aho-1': ['aho-3', 'aho-4'], 'aho-2': ['aho-5'], 'aho-3': ['aho-6', 'aho-7'], 'aho-4': ['aho-9']
  };
  // Rosen 7th Global Edition ch 12 (id rosen-g12) is gone: Rosen 8th has no such chapter. store.js moves its progress and logs to
  // ads-11 and each section to the Applied Discrete Structures section with the same subject (by title). A section with no counterpart
  // (to: null) becomes a topic you added to ads-11, with the same id and the same tick, so nothing is lost.
  var legacyTopics = {
    'rosen-g12:12.1': { to: 'ads-11:11.1', title: 'The Structure of Algebras' },
    'rosen-g12:12.2': { to: 'ads-11:11.2', title: 'Semigroups, Monoids, and Groups' },
    'rosen-g12:12.3': { to: 'ads-15:15.4', title: 'Homomorphisms, Normal Subgroups, and Congruence Relations' },
    'rosen-g12:12.4': { to: null, title: 'Rosen Global ed. 12.4 Rings, Integral Domains, and Fields' },
    'rosen-g12:12.5': { to: null, title: 'Rosen Global ed. 12.5 Quotient and Product Algebras' },
    'rosen-g12:12.6': { to: null, title: 'Rosen Global ed. 12.6 Coding Theory' },
    'rosen-g12:12.7': { to: null, title: 'Rosen Global ed. 12.7 Polynomial Rings and Polynomial Codes' }
  };
  var legacyItems = { 'rosen-g12': 'ads-11' };
  // These old ids stay valid (same meaning, same chapter): they are not remapped.
  var SAME = { 'sipser-1': 1, 'sipser-2': 1 };
  Object.keys(SAME).forEach(function (k) { delete legacyIds[k]; });
  // gateoverflow-N, quantpz-N, o1802-*, ross, strang, cph, cses, learncpp, o1801, o1806, o18650 keep their ids.
  // Old sipser-3 (Turing machines and undecidability) becomes Ch 3, 4 and 5.

  // Version 6 removed these (docs/09). store.js archives saved data that belongs to them.
  var removed = {
    books: ['clrs', 'mano', 'coa', 'ostep', 'korth', 'kurose', 'sipser', 'aho', 'islp', 'harris', 'd2l'],
    blocks: ['M18', 'M19', 'M20'],
    // GATE books whose subject is one PW row: a saved log of such a book moves to that row.
    // Version 10 removed the optional alternative probability book (id prefix bh). store.js archives its saved progress, topics and log links.
    v10: { books: ['bh'], blocks: [] },
    pwSubject: { mano: 'pw-DL', coa: 'pw-CO', ostep: 'pw-OS', korth: 'pw-DB', kurose: 'pw-CN', sipser: 'pw-TC', aho: 'pw-CD' }
  };

  function topicsOf(itemId) { return byId[itemId] ? byId[itemId].topics : []; }

  var books_ = { checkedOn: '2026-12-20', books: books, items: items, mappings: mappings, editions: editions, legacyIds: legacyIds, legacyTopics: legacyTopics, legacyItems: legacyItems, removed: removed, byId: byId, topicsOf: topicsOf };
  root.A1 = root.A1 || {};
  root.A1.books = books_;
  if (typeof module !== 'undefined' && module.exports) module.exports = books_;
})(typeof window !== 'undefined' ? window : globalThis);
