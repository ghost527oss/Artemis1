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
 *            tag: 'essential'|'stretch'|'optional', tagReason, verified, source, note?, goals, skip, track,
 *            topics: [{id, key, title, page|null, tag, skip, reason}], topicsVerified, atomic, topicsSource}]
 *     atomic:true marks a row that is one unit with no sections by nature (a lecture, a problem set, open-ended practice).
 *     One item per real chapter (or unit, section, lecture, problem set) of a resource, in book order. total is null only
 *     when it could not be verified; pageStart/pageEnd are null unless printed page numbers were read from a source.
 *     topics are the sections of the chapter. topicsVerified:false means the section list was not read from a source:
 *     topics is empty and the app asks the user to add topics from their own copy.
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

  var TOC;
  if (typeof require === 'function' && typeof module !== 'undefined') TOC = require('./toc.js'); else TOC = root.A1.toc;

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
    islp: 'https://www.statlearning.com/',
    islpPdf: 'https://hastie.su.domains/ISLP/ISLP_website.pdf.download.html',
    d2l: 'https://d2l.ai/',
    harris: 'https://global.oup.com/academic/product/trading-and-exchanges-9780195144703',
    stat110: 'https://www.youtube.com/playlist?list=PL2SOU6wwxB0uwwH80KTQ6ht66KWxbzTIo',
    o6006: 'https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/pages/assignments/',
    neetcode: 'https://neetcode.io/practice',
    neetcodeData: 'https://github.com/neetcode-gh/leetcode/blob/main/.problemSiteData.json',
    cf: 'https://codeforces.com/',
    clrs: 'https://mitpress.mit.edu/9780262046305/introduction-to-algorithms/',
    clrsToc: 'https://github.com/whikwon/CLRS-1/blob/master/SUMMARY.md',
    clrsMan: 'https://cs.ucf.edu/~sharma/Algorithms_notes.pdf',
    mano: 'https://www.pearson.de/media/muster/toc/toc_9780273775461.pdf',
    hamacher: 'https://www.mheducation.com/highered/product/computer-organization-and-embedded-systems-hamacher.toc.html',
    ostep: 'https://pages.cs.wisc.edu/~remzi/OSTEP/',
    korth: 'https://www.db-book.com/toc-dir/toc.pdf',
    kurose: 'https://gaia.cs.umass.edu/kurose_ross/Kurose_Ross_TOC_8E.pdf',
    sipser: 'https://www.gbv.de/dms/ilmenau/toc/726897930.PDF',
    aho: 'https://www.pearson.de/media/muster/toc/toc_9781292037233.pdf',
    gateoverflow: 'https://gateoverflow.in/',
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
  Object.keys(TOC.learncpp).forEach(function (k) {
    var c = LC[k], lessons = TOC.learncpp[k].s.length;
    chapter('learncpp', k, { title: 'Ch ' + k.toUpperCase() + ' ' + TOC.learncpp[k].t, unit: 'lectures', total: lessons, tag: c[0], why: c[1], skip: c[0] === 'optional', source: URL.learncpp, note: 'Lessons read from the chapter list on the checked date (numbering as of that date; the site is updated).' });
  });

  /* ---- Stat 110: one row per lecture (optional companion to Ross) ---- */
  Object.keys(TOC.stat110).forEach(function (k) {
    chapter('stat110', k, { atomic: true, unit: 'lectures', total: 1, tag: 'optional', why: 'Companion to Ross. Watch the lecture that matches the Ross chapter you are on.', skip: false, source: URL.stat110, note: 'Lecture titles read from the YouTube playlist page (Lectures 1-34).' });
  });
  /* ---- Blitzstein and Hwang: chapter titles come from the plan (docs/02), not from a source ---- */
  ['Probability and counting', 'Conditional probability', 'Random variables and their distributions', 'Expectation', 'Continuous random variables', 'Moments', 'Joint distributions', 'Transformations', 'Conditional expectation', 'Inequalities and limit theorems'].forEach(function (t, i) {
    chapter('bh', String(i + 1), { title: 'Ch ' + (i + 1) + ' ' + t, tag: 'optional', why: 'Optional alternative explanation; Ross is the tracked book.', skip: true, verified: false, topicsVerified: false, source: 'http://probabilitybook.net/', note: 'Chapter titles come from your plan (docs/02). The book is a Google Drive PDF the checker could not read.' });
  });

  /* ---- MIT 6.006 (Spring 2020): problem sets 0-8 from the OCW assignments page ---- */
  for (var ps = 0; ps <= 8; ps++) {
    chapter('mit6006', 'ps' + ps, { title: 'Problem Set ' + ps, unit: 'exercises', total: 1, tag: ps === 0 ? 'optional' : 'essential', why: ps === 0 ? 'A warm-up on the course tools and LaTeX; the algorithms start at Problem Set 1.' : 'Core algorithms practice for GATE and interviews.', skip: ps === 0, source: URL.o6006, atomic: true, note: 'Problem Sets 0-8 are listed on the Spring 2020 OCW page; the offering you use may differ. The plan needs about 6 of them.' });
  }
  /* ---- LeetCode: the NeetCode 150 list, 18 patterns, problems as topics ---- */
  Object.keys(TOC.leetcode).forEach(function (k) {
    chapter('leetcode', k, { unit: 'problems', total: TOC.leetcode[k].s.length, tag: 'stretch', why: 'Interview practice; do after the CSES core. The NeetCode 150 list is your target.', source: URL.neetcode, topicsSource: URL.neetcodeData, note: 'Pattern names and problems read from the NeetCode data file (neetcode150 flag, 150 problems).' });
  });
  /* ---- Codeforces: no chapters ---- */
  chapter('codeforces', 'all', { id: 'codeforces', title: 'Codeforces practice', unit: 'problems', total: null, tag: 'essential', why: 'Open-ended contest practice. No fixed total, so the pace engine counts solved problems only.', source: URL.cf, verified: false, atomic: true, note: 'Open-ended: there are no chapters. Tick it when you reach your rating goal.' });

  /* ---- MIT 18.650: ten lecture topics, sessions as topics ---- */
  [
    ['intro', 'essential', 'The base for every later statistics topic.'], ['param', 'essential', 'Estimators, bias and variance: used in quant and ML.'],
    ['mle', 'essential', 'The standard way to fit a model; ML losses come from it.'], ['mom', 'stretch', 'A second estimation method; one lecture, useful but secondary to MLE.'],
    ['ht', 'essential', 'Tests and p-values come up in quant interviews and in judging backtests.'], ['gof', 'stretch', 'Useful for checking a model fits data; less common in interviews.'],
    ['reg', 'essential', 'Linear regression is the base of quant research and of ML.'], ['bayes', 'stretch', 'Bayesian thinking helps in quant and ML; not needed for GATE.'],
    ['pca', 'essential', 'PCA is a core ML and quant tool and uses your linear algebra.'], ['glm', 'stretch', 'Logistic and Poisson regression; the ML depth block covers the basics.']
  ].forEach(function (u) {
    chapter('o18650', u[0], { title: TOC.o18650[u[0]].t, unit: 'lectures', total: TOC.o18650[u[0]].s.length, tag: u[1], why: u[2], source: URL.o18650, note: 'Sessions 1-24 from the OCW lecture-slide page, grouped by its topics. The page gives no title per session.' });
  });

  /* ---- ISLP: 13 chapters with printed pages and sections from the free PDF ---- */
  var ISLP_NOTE = 'Chapter titles, sections and start pages read from the contents of the free PDF (Python edition, 2023). A chapter runs to the page before the next; chapter 13 ends at p 596, before the Index (p 597). Exercises are not listed as topics.';
  [
    ['essential', 'Short; sets the vocabulary.'], ['essential', 'Bias-variance and the train/test idea.'], ['essential', 'The base model for quant research and ML.'],
    ['essential', 'Logistic regression, LDA and Naive Bayes.'], ['essential', 'Cross-validation and the bootstrap decide whether a model is real.'],
    ['essential', 'Ridge and lasso: standard for noisy financial data and ML.'], ['stretch', 'Splines and GAMs; useful, not needed first.'], ['essential', 'Random forests and boosting win on tabular data.'],
    ['stretch', 'Less used now; read after trees.'], ['stretch', 'A short first look at neural networks; d2l.ai goes deeper.'], ['optional', 'Not needed for your goals.'],
    ['essential', 'PCA and clustering.'], ['optional', 'Useful when you try many strategies; read if time allows.']
  ].forEach(function (c, i) {
    chapter('islp', String(i + 1), { title: 'Ch ' + (i + 1) + ' ' + TOC.islp[String(i + 1)].t, tag: c[0], why: c[1], skip: i === 10, source: URL.islp, topicsSource: URL.islpPdf, note: ISLP_NOTE });
  });

  /* ---- Harris: 29 chapters with printed pages (Oxford ebook preview); sections not read ---- */
  var HARRIS_NOTE = 'Chapter titles and start pages read from the contents of the Oxford University Press ebook preview. A chapter runs to the page before the next; chapter 29 ends at p 600, before the Bibliography (p 601). Sections were not listed there.';
  var HARRIS = [
    ['Introduction', 3, 'stretch', 'Short framing of what markets do.'], ['Trading Stories', 11, 'stretch', 'Readable cases that show the vocabulary in use.'],
    ['The Trading Industry', 32, 'stretch', 'Who trades and who sells what: needed context for HFT interviews.'],
    ['Orders and Order Properties', 68, 'essential', 'Limit and market orders: the exact things your Project 1 order book handles.'],
    ['Market Structures', 89, 'essential', 'Order-driven versus quote-driven markets; quant developers are asked about this.'],
    ['Order-driven Markets', 112, 'essential', 'Matching rules and priority: the core of the matching engine.'],
    ['Brokers', 139, 'optional', 'Not needed for a developer role.', true], ['Why People Trade', 176, 'optional', 'Background economics; skip.', true],
    ['Good Markets', 202, 'optional', 'Background economics; skip.', true], ['Informed Traders and Market Efficiency', 222, 'stretch', 'Adverse selection is the key idea behind spreads.'],
    ['Order Anticipators', 245, 'stretch', 'Front-running and queue priority, close to HFT work.'], ['Bluffers and Market Manipulation', 259, 'optional', 'Not needed for a developer role.', true],
    ['Dealers', 278, 'stretch', 'Market makers: the business of the firms you apply to.'], ['Bid/Ask Spreads', 297, 'essential', 'Spread components are standard market-making interview material.'],
    ['Block Traders', 322, 'optional', 'Institutional detail; skip.', true], ['Value Traders', 338, 'optional', 'Long-horizon investing; skip.', true],
    ['Arbitrageurs', 347, 'optional', 'Useful if you like it; not needed first.'], ['Buy-Side Traders', 380, 'optional', 'Asset-manager detail; skip.', true],
    ['Liquidity', 394, 'stretch', 'Defines the quantity market makers sell.'], ['Volatility', 410, 'optional', 'Covered better in your statistics block.'],
    ['Liquidity and Transaction Cost Measurement', 420, 'stretch', 'How execution cost is measured: relevant to backtests.'],
    ['Performance Evaluation and Prediction', 442, 'optional', 'Asset-manager detail; skip.', true], ['Index and Portfolio Markets', 484, 'optional', 'Index detail; skip for your goals.', true],
    ['Specialists', 494, 'optional', 'Mostly historical exchange detail; skip.', true], ['Internalization, Preferencing, and Crossing', 514, 'optional', 'Broker routing detail; skip.', true],
    ['Competition Within and Among Markets', 524, 'optional', 'Index detail; skip for your goals.', true], ['Floor Versus Automated Trading Systems', 543, 'optional', 'Historical; skip.', true],
    ['Bubbles, Crashes, and Circuit Breakers', 555, 'optional', 'Interesting, not needed.'], ['Insider Trading', 584, 'optional', 'Legal topic; skip.', true]
  ];
  HARRIS.forEach(function (c, i) {
    var e = i + 1 < HARRIS.length ? HARRIS[i + 1][1] - 1 : 600;
    chapter('harris', String(i + 1), { title: 'Ch ' + (i + 1) + ' ' + c[0], pages: [c[1], e], tag: c[2], why: c[3], skip: !!c[4], source: URL.harris, topicsVerified: false, note: HARRIS_NOTE });
  });

  /* ---- d2l.ai: Basics chapters 1-8 with sections ---- */
  [
    ['optional', 'Tensors, calculus and probability recap; your maths blocks already cover it.'], ['stretch', 'Training loop from scratch; overlaps ISLP ch 3 but in code.'],
    ['stretch', 'Softmax and cross-entropy: the last layer of most networks.'], ['stretch', 'Your first deep network and backpropagation.'],
    ['optional', 'Framework internals; skip unless you build models.'], ['stretch', 'Images; the standard first architecture.'],
    ['optional', 'Architecture history; skip unless you work on vision.'], ['optional', 'Language-model basics; read if you aim at ML roles.']
  ].forEach(function (c, i) {
    chapter('d2l', String(i + 1), { title: 'Ch ' + (i + 1) + ' ' + TOC.d2l[String(i + 1)].t, tag: c[0], why: c[1], source: URL.d2l, note: 'Chapter titles and sections read from the d2l.ai sidebar (checked 20 Dec 2026; the site renumbers between versions). Pages do not apply to a web book, so the app assumes a size per chapter.' });
  });

  /* ---- Quant puzzle sets: the plan's four sets; no source lists their contents ---- */
  [
    ['Brainstellar easy, medium and probability puzzles', 'brainstellar'], ['Mosteller, Fifty Challenging Problems in Probability', 'mosteller'],
    ['Zhou, brain teaser and probability chapters', 'zhou'], ['Brainstellar hard puzzles and timed mental maths', 'brainstellar']
  ].forEach(function (t, i) {
    chapter('quantpz', String(i + 1), { title: t[0], tag: 'essential', why: 'Quant interview practice.', track: true, verified: false, topicsVerified: false, source: URL.brainstellar, note: 'The set comes from your plan (docs/02). The problem lists were not read from a source.' });
  });

  /* ---- GATE books: only the chapters the plan needs. Chapter titles read from a contents page where noted ---- */
  var GATE_ESS = 'Core GATE topic.';
  var CLRS_ROWS = [
    ['2', 'essential', 'Insertion sort and analysis: the first algorithm-analysis steps for GATE Algorithms.'], ['3', 'essential', 'Asymptotic notation is tested in every GATE paper.'],
    ['4', 'essential', 'Divide and conquer and the master theorem are tested directly.'], ['6', 'essential', 'Heaps and heapsort: GATE Algorithms and Programming and DS.'],
    ['7', 'essential', 'Quicksort analysis is a GATE staple.'], ['8', 'essential', 'Lower bound for comparison sorting, counting and radix sort.'],
    ['10', 'essential', 'Stacks, queues and linked lists: GATE Programming and DS.'], ['11', 'essential', 'Hashing is named in the GATE syllabus.'],
    ['12', 'essential', 'Binary search trees are named in the GATE syllabus.'], ['13', 'stretch', 'Red-black trees are rarely asked; read the idea, skip the proofs.'],
    ['15', 'essential', 'Dynamic programming is named in the GATE syllabus.'], ['16', 'essential', 'Greedy algorithms are named in the GATE syllabus.'],
    ['17', 'stretch', 'Amortized analysis: occasional GATE questions.'], ['21', 'stretch', 'Union-find supports Kruskal.'],
    ['22', 'essential', 'Graph traversals are named in the GATE syllabus.'], ['23', 'essential', 'Minimum spanning trees are named in the GATE syllabus.'],
    ['24', 'essential', 'Shortest paths are named in the GATE syllabus.'], ['25', 'stretch', 'All-pairs shortest paths: Floyd-Warshall and matrix methods.'],
    ['34', 'optional', 'NP-completeness is not in the GATE 2027 syllabus; useful background for interviews.']
  ];
  CLRS_ROWS.forEach(function (c) {
    chapter('clrs', c[0], { title: 'Ch ' + c[0] + ' ' + TOC.clrs[c[0]].t, tag: c[1], why: c[2], skip: c[1] === 'optional', track: true, source: URL.clrs, topicsSource: URL.clrsToc, note: 'Chapter numbers are those of the 3rd edition (titles checked against the MIT Press instructor\'s manual contents; sections from a GitHub mirror of the 3rd edition contents). The 4th edition renumbers and adds chapters: match them to your copy.' });
  });
  var MANO_ROWS = [
    ['1', 'essential', 'Number systems, complements and codes (1.2-1.7) are tested; the rest is intro.', { '1.1': 'stretch', '1.8': 'stretch', '1.9': 'stretch' }],
    ['2', 'essential', 'Boolean algebra is tested directly.', { '2.9': 'optional' }], ['3', 'essential', 'K-maps and minimization are tested directly.', { '3.9': 'optional' }],
    ['4', 'essential', 'Adders, decoders and multiplexers are tested every year.', { '4.12': 'optional' }], ['5', 'essential', 'Flip-flops and sequential circuit analysis are tested directly.', { '5.6': 'optional' }],
    ['6', 'essential', 'Counters and registers are tested directly.', { '6.5': 'optional' }], ['7', 'stretch', 'Memory and programmable logic: needed for memory interfacing questions.', {}]
  ];
  MANO_ROWS.forEach(function (c) {
    var skip = {};
    Object.keys(c[3]).forEach(function (k) { if (c[3][k] === 'optional') skip[k] = 'HDL modelling is not in the GATE syllabus.'; });
    chapter('mano', c[0], { title: 'Ch ' + c[0] + ' ' + TOC.mano[c[0]].t, tag: c[1], why: c[2], topicTags: c[3], topicSkip: skip, track: true, source: URL.mano, note: 'Chapters and sections read from the Pearson contents of the 5th edition (International Edition). Other editions number chapters differently.' });
  });
  [
    ['1', 'Basic Structure of Computers', 'stretch', 'Background: functional units and performance.'], ['2', 'Instruction Set Architecture', 'essential', 'Instruction sets and addressing modes are named in the GATE syllabus.'],
    ['5', 'Basic Processing Unit', 'essential', 'ALU, datapath and control unit (hardwired and microprogrammed) are named in the GATE syllabus.'],
    ['6', 'Pipelining', 'essential', 'Pipelining and hazards are named in the GATE syllabus.'], ['7', 'Input/output Organization', 'essential', 'Interrupts and DMA are named in the GATE syllabus.'],
    ['8', 'The Memory System', 'essential', 'Memory hierarchy and cache mapping are tested every year.'], ['9', 'Arithmetic', 'essential', 'ALU design and floating point are named in the GATE syllabus.']
  ].forEach(function (c) {
    chapter('coa', c[0], { title: 'Ch ' + c[0] + ' ' + c[1], tag: c[2], why: c[3], track: true, topicsVerified: false, source: URL.hamacher, note: 'Chapter titles read from the McGraw-Hill contents of Hamacher, Computer Organization and Embedded Systems, 6th edition. Sections were not listed. If you use Patterson and Hennessy instead, add its chapters as topics.' });
  });
  var OSTEP_ROWS = {
    '2': ['stretch', 'The big picture of the book.'], '4': ['essential', 'Processes and states are named in the GATE syllabus.'], '5': ['essential', 'fork, wait and exec are tested in C-code questions.'],
    '6': ['essential', 'System calls and context switches are named in the GATE syllabus.'], '7': ['essential', 'CPU scheduling is named in the GATE syllabus.'], '8': ['essential', 'Priority scheduling is tested.'],
    '10': ['stretch', 'Multiprocessor scheduling is rarely asked.'], '13': ['essential', 'Address spaces are the base of virtual memory.'], '14': ['stretch', 'malloc and free are C background.'],
    '15': ['essential', 'Base and bounds translation.'], '16': ['essential', 'Segmentation is tested.'], '17': ['stretch', 'Allocation strategies; occasionally asked.'],
    '18': ['essential', 'Paging is tested every year.'], '19': ['essential', 'TLB access time is a standard numerical question.'], '20': ['essential', 'Multi-level page tables are tested.'],
    '21': ['essential', 'Page faults and swapping.'], '22': ['essential', 'Page replacement policies are tested every year.'],
    '26': ['essential', 'Concurrency is named in the GATE syllabus.'], '27': ['stretch', 'pthread API; background for the lock chapters.'], '28': ['essential', 'Locks and atomic primitives are tested.'],
    '29': ['stretch', 'Concurrent data structures; rarely asked.'], '30': ['essential', 'Condition variables and producer/consumer.'], '31': ['essential', 'Semaphores are tested every year.'],
    '32': ['essential', 'Deadlock is named in the GATE syllabus.'], '36': ['essential', 'I/O devices, polling, interrupts and DMA.'], '37': ['essential', 'Disk scheduling and seek time are tested.'],
    '38': ['stretch', 'RAID levels are occasionally asked.'], '39': ['stretch', 'File system interface; C-code background.'], '40': ['essential', 'Inodes and file allocation are tested.'],
    '41': ['stretch', 'FFS; occasionally asked.'], '42': ['essential', 'Journaling and crash consistency are tested.'], '45': ['optional', 'Checksums and data integrity are not in the GATE syllabus.']
  };
  Object.keys(OSTEP_ROWS).sort(function (a, b) { return a - b; }).forEach(function (k) {
    var r = OSTEP_ROWS[k];
    chapter('ostep', k, { title: 'Ch ' + k + ' ' + TOC.ostep[k].t, tag: r[0], why: r[1], skip: r[0] === 'optional', track: true, source: URL.ostep, note: 'Chapters read from the OSTEP table of contents (free online, version 1.10). Sections are the numbered headings read from each chapter PDF.' });
  });
  var KORTH_ROWS = [
    ['2', 'essential', 'Relational model and relational algebra are named in the GATE syllabus.'], ['3', 'essential', 'SQL is named in the GATE syllabus.'],
    ['4', 'essential', 'Joins, views and integrity constraints are named in the GATE syllabus.'], ['5', 'optional', 'Triggers, recursion and OLAP are not in the GATE syllabus.'],
    ['6', 'essential', 'The E-R model is named in the GATE syllabus.'], ['7', 'essential', 'Normal forms and functional dependencies are tested every year.'],
    ['13', 'essential', 'File organization is named in the GATE syllabus.'], ['14', 'essential', 'B and B+ trees are named in the GATE syllabus.'],
    ['17', 'essential', 'Transactions and schedules are named in the GATE syllabus.'], ['18', 'essential', 'Concurrency control is named in the GATE syllabus.'],
    ['19', 'stretch', 'Recovery is occasionally asked.'], ['27', 'essential', 'Tuple calculus is named in the GATE syllabus.']
  ];
  KORTH_ROWS.forEach(function (c) {
    chapter('korth', c[0], { title: 'Ch ' + c[0] + ' ' + TOC.korth[c[0]].t, tag: c[1], why: c[2], skip: c[1] === 'optional', track: true, source: URL.korth, note: c[0] === '27' ? 'Online chapter of the 7th edition; its sections were not listed in the printed contents.' : 'Chapters and sections read from the 7th edition contents on db-book.com.' });
  });
  [
    ['1', 'essential', 'Layering, switching and delay are named in the GATE syllabus.', { '1.1': 'stretch', '1.2': 'stretch', '1.6': 'optional', '1.7': 'optional' }],
    ['2', 'essential', 'DNS, HTTP and the socket API are named in the GATE syllabus.', { '2.3': 'stretch', '2.5': 'stretch', '2.6': 'optional' }],
    ['3', 'essential', 'TCP flow and congestion control are named in the GATE syllabus.', {}],
    ['4', 'essential', 'IPv4, fragmentation, CIDR and NAT are named in the GATE syllabus.', { '4.1': 'stretch', '4.2': 'stretch', '4.6': 'optional' }],
    ['5', 'essential', 'Distance vector and link state routing are named in the GATE syllabus.', { '5.1': 'stretch', '5.3': 'stretch', '5.4': 'optional', '5.5': 'optional', '5.6': 'optional', '5.7': 'optional' }],
    ['6', 'essential', 'Error detection, MAC and Ethernet are named in the GATE syllabus.', { '6.5': 'stretch', '6.6': 'stretch', '6.7': 'optional' }]
  ].forEach(function (c) {
    var skip = {};
    Object.keys(c[3]).forEach(function (k) { if (c[3][k] === 'optional') skip[k] = 'Not in the GATE syllabus.'; });
    chapter('kurose', c[0], { title: 'Ch ' + c[0] + ' ' + TOC.kurose[c[0]].t, tag: c[1], why: c[2], topicTags: c[3], topicSkip: skip, track: true, source: URL.kurose, note: 'Chapters and sections read from the official 8th edition contents on the authors\' site. The 9th edition adds HTTP/3 and QUIC; titles are close.' });
  });
  [
    ['0', 'stretch', 'Maths notation and proof types; a recap of Rosen ch 1-5.'], ['1', 'essential', 'Finite automata, regular expressions and the pumping lemma are named in the GATE syllabus.'],
    ['2', 'essential', 'Context-free grammars and pushdown automata are named in the GATE syllabus.'], ['3', 'essential', 'Turing machines are named in the GATE syllabus.'],
    ['4', 'essential', 'Decidability is named in the GATE syllabus.'], ['5', 'essential', 'Reductions show undecidability; tested directly.']
  ].forEach(function (c) {
    chapter('sipser', c[0], { title: 'Ch ' + c[0] + ' ' + TOC.sipser[c[0]].t, tag: c[1], why: c[2], topicTags: c[0] === '2' ? { '2.4': 'optional' } : {}, topicSkip: c[0] === '2' ? { '2.4': 'Deterministic CFLs are not in the GATE syllabus.' } : {}, track: true, source: URL.sipser, note: 'Chapters, sections and printed pages read from the 3rd edition contents (library record). Chapters 6-10 (advanced computability and complexity) are not in the plan. If you use Linz instead, map its chapters to these topics.' });
  });
  [
    ['3', 'essential', 'Lexical analysis is named in the GATE syllabus.'], ['4', 'essential', 'Parsing (LL and LR) is named in the GATE syllabus.'], ['5', 'essential', 'Syntax-directed translation is named in the GATE syllabus.'],
    ['6', 'essential', 'Intermediate code is named in the GATE syllabus.'], ['7', 'essential', 'Run-time environments are named in the GATE syllabus.'],
    ['9', 'essential', 'Local optimisation and data flow analysis are named in the GATE syllabus.']
  ].forEach(function (c) {
    chapter('aho', c[0], { title: 'Ch ' + c[0] + ' ' + TOC.aho[c[0]].t, tag: c[1], why: c[2], track: true, topicsVerified: false, source: URL.aho, note: 'Chapter titles read from the Pearson contents of the 2nd edition. Sections were not listed there. Chapters 1, 2, 8, 10 and 11 are not in the plan.' });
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
    cph: ['swe'], cses: ['swe', 'quant'], learncpp: ['swe', 'quant'], stat110: ['quant', 'aiml'], bh: ['quant'],
    mit6006: ['gate', 'swe'], leetcode: ['swe'], codeforces: ['swe', 'quant'],
    o18650: ['quant', 'aiml'], islp: ['aiml', 'quant'], d2l: ['aiml'], harris: ['quant'],
    o1802: ['gate', 'aiml'], clrs: ['gate', 'swe'], mano: ['gate'], coa: ['gate'], ostep: ['gate', 'swe'], korth: ['gate', 'swe'], kurose: ['gate', 'swe'],
    sipser: ['gate'], aho: ['gate'], gateoverflow: ['gate'], quantpz: ['quant']
  };
  var GOAL_OVERRIDE = {
    'rosen-1': ['gate', 'quant'], 'rosen-2': ['gate', 'quant'], 'rosen-4': ['gate', 'quant'], 'rosen-5': ['gate', 'swe'], 'rosen-6': ['gate', 'quant'], 'rosen-7': ['gate', 'quant'], 'rosen-8': ['gate', 'quant'],
    'rosen-10': ['gate', 'swe'], 'rosen-11': ['gate', 'swe'],
    'ross-9': ['quant'], 'ross-4': ['gate', 'quant', 'aiml'], 'strang-4': ['gate'], 'strang-7': ['aiml'], 'strang-8': ['quant'],
    'o1801-u4': ['gate', 'quant'], 'o1801-u5': ['quant', 'aiml'], 'o1806-u3': ['aiml', 'quant'],
    'o18650-pca': ['aiml', 'quant'], 'o18650-glm': ['aiml'], 'o1802-u3': ['quant', 'aiml'],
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
    { id: 'bh', title: 'Introduction to Probability', author: 'Blitzstein and Hwang', edition: '2nd', unit: 'chapters', pageStart: null, pageEnd: null, role: 'companion', verified: false, source: 'http://probabilitybook.net/', topicsSource: 'http://probabilitybook.net/', topicsVerified: false },
    { id: 'mit6006', title: 'MIT 6.006 Introduction to Algorithms', author: 'MIT', edition: 'Spring 2020', unit: 'exercises', pageStart: null, pageEnd: null, role: 'practice', verified: true, source: URL.o6006, topicsSource: URL.o6006, topicsVerified: true },
    { id: 'leetcode', title: 'LeetCode interview problems (NeetCode 150)', author: 'LeetCode, NeetCode', edition: 'NeetCode 150', unit: 'problems', pageStart: null, pageEnd: null, role: 'practice', verified: true, source: URL.neetcode, topicsSource: URL.neetcodeData, topicsVerified: true },
    { id: 'codeforces', title: 'Codeforces', author: 'Codeforces', edition: 'ongoing', unit: 'problems', pageStart: null, pageEnd: null, role: 'practice', verified: false, source: URL.cf, topicsSource: URL.cf, topicsVerified: false },
    { id: 'o1802', title: 'MIT OCW 18.02SC Multivariable Calculus', author: 'MIT', edition: 'Fall 2010', unit: 'chapters', pageStart: null, pageEnd: null, role: 'companion', verified: true, source: URL.o1802, topicsSource: URL.o1802, topicsVerified: true, note: 'Four units and their parts verified on the OCW course page. The plan uses Unit 2 and the double-integral part of Unit 3.' },
    { id: 'clrs', title: 'CLRS, Introduction to Algorithms (selected)', author: 'Cormen et al.', edition: '3rd', unit: 'chapters', pageStart: null, pageEnd: null, role: 'primary', verified: true, source: URL.clrs, topicsSource: URL.clrsToc, topicsVerified: true },
    { id: 'mano', title: 'Morris Mano, Digital Design', author: 'M. Morris Mano, Michael D. Ciletti', edition: '5th', unit: 'chapters', pageStart: null, pageEnd: null, role: 'primary', verified: true, source: URL.mano, topicsSource: URL.mano, topicsVerified: true },
    { id: 'coa', title: 'Hamacher, Computer Organization and Embedded Systems', author: 'Hamacher, Vranesic, Zaky, Manjikian', edition: '6th (or Patterson and Hennessy)', unit: 'chapters', pageStart: null, pageEnd: null, role: 'primary', verified: true, source: URL.hamacher, topicsSource: URL.hamacher, topicsVerified: false },
    { id: 'ostep', title: 'OSTEP, Operating Systems: Three Easy Pieces', author: 'Arpaci-Dusseau', edition: 'free online, v1.10', unit: 'chapters', pageStart: null, pageEnd: null, role: 'primary', verified: true, source: URL.ostep, topicsSource: URL.ostep, topicsVerified: true },
    { id: 'korth', title: 'Korth, Database System Concepts', author: 'Silberschatz, Korth, Sudarshan', edition: '7th', unit: 'chapters', pageStart: null, pageEnd: null, role: 'primary', verified: true, source: URL.korth, topicsSource: URL.korth, topicsVerified: true },
    { id: 'kurose', title: 'Kurose and Ross, Computer Networking', author: 'Kurose and Ross', edition: '8th', unit: 'chapters', pageStart: null, pageEnd: null, role: 'primary', verified: true, source: URL.kurose, topicsSource: URL.kurose, topicsVerified: true },
    { id: 'sipser', title: 'Sipser, Introduction to the Theory of Computation', author: 'Michael Sipser', edition: '3rd (or Linz)', unit: 'chapters', pageStart: null, pageEnd: null, role: 'primary', verified: true, source: URL.sipser, topicsSource: URL.sipser, topicsVerified: true },
    { id: 'aho', title: 'Aho et al., Compilers (the Dragon Book)', author: 'Aho, Lam, Sethi, Ullman', edition: '2nd', unit: 'chapters', pageStart: null, pageEnd: null, role: 'primary', verified: true, source: URL.aho, topicsSource: URL.aho, topicsVerified: false },
    { id: 'gateoverflow', title: 'GATE Overflow past questions', author: 'GATE Overflow', edition: 'ongoing', unit: 'chapters', pageStart: null, pageEnd: null, role: 'practice', verified: false, source: URL.gateoverflow, topicsSource: URL.gateoverflow, topicsVerified: false },
    { id: 'quantpz', title: 'Quant interview puzzles (Brainstellar, Mosteller, Zhou)', author: 'various', edition: 'your copies', unit: 'chapters', pageStart: null, pageEnd: null, role: 'practice', verified: false, source: URL.brainstellar, topicsSource: URL.brainstellar, topicsVerified: false },
    { id: 'o18650', title: 'MIT OCW 18.650 Statistics for Applications', author: 'MIT', edition: 'Fall 2016', unit: 'lectures', pageStart: null, pageEnd: null, role: 'primary', verified: true, source: URL.o18650, topicsSource: URL.o18650, topicsVerified: true, note: '24 sessions in 10 topics, verified on the OCW lecture-slide page.' },
    { id: 'islp', title: 'ISLP, An Introduction to Statistical Learning with Python', author: 'James, Witten, Hastie, Tibshirani, Taylor', edition: 'Python edition, 2023 (free PDF)', unit: 'pages', pageStart: 1, pageEnd: 596, role: 'primary', verified: true, source: URL.islp, topicsSource: URL.islpPdf, topicsVerified: true, note: '13 chapters and 69 sections with printed pages, read from the free PDF.' },
    { id: 'harris', title: 'Harris, Trading and Exchanges', author: 'Larry Harris', edition: 'Oxford University Press, 2003', unit: 'pages', pageStart: 3, pageEnd: 600, role: 'primary', verified: true, source: URL.harris, topicsSource: URL.harris, topicsVerified: false, note: '29 chapters, printed pp 3-600, read from the contents of the Oxford ebook preview.' },
    { id: 'd2l', title: 'Dive into Deep Learning (Basics, chapters 1-8)', author: 'Zhang, Lipton, Li, Smola', edition: 'free online, checked 2026-12-20', unit: 'chapters', pageStart: null, pageEnd: null, role: 'companion', verified: true, source: URL.d2l, topicsSource: URL.d2l, topicsVerified: true, note: 'Eight Basics chapters and their sections read from d2l.ai.' }
  ];

  // Word for one row in "X of Y ___ done", and a note shown inside the expanded book where it matters.
  var ROW_WORD = { cses: 'sections', o1801: 'units', o1806: 'units', o1802: 'units', stat110: 'lectures', mit6006: 'problem sets', leetcode: 'patterns', codeforces: 'goals', gateoverflow: 'subjects', quantpz: 'sets', o18650: 'topics' };
  var PAGES_NOTE = 'Chapter pages not checked for your edition: enter yours. The app assumes a size per chapter until you do, so dates for this book are a guess.';
  var CAUTION = {
    ads: 'Added because Rosen 8th has no monoids or groups. Chapters and sections are verified; the hours per chapter are an estimate until you log sessions.',
    d2l: PAGES_NOTE,
    clrs: 'Only the chapters your plan needs are listed. Chapter numbers are those of the 3rd edition; the 4th edition renumbers them.',
    mano: 'Only the chapters your plan needs are listed (5th edition numbering).', ostep: 'Only the chapters your plan needs are listed.', korth: 'Only the chapters your plan needs are listed (7th edition numbering).',
    kurose: 'Only the chapters your plan needs are listed (8th edition numbering).', sipser: 'Only the chapters your plan needs are listed (3rd edition numbering).',
    coa: 'Chapter titles come from Hamacher 6th edition; sections were not checked. Add topics from your copy.', aho: 'Chapter titles come from the 2nd edition contents; sections were not checked. Add topics from your copy.',
    harris: 'Sections were not checked. Add topics from your copy if you want them.',
    quantpz: 'These sets come from your plan; no source lists their contents. Add the puzzles you solve as topics.',
    gateoverflow: 'One timed past-question set per subject. There is no fixed total, so tick a subject when its set passes.',
    bh: 'The chapter titles come from your plan and were not checked: the book is a Google Drive PDF the checker could not read. It is only an optional alternative to Ross.',
    mit6006: 'The Spring 2020 OCW page lists Problem Sets 0 to 8. The plan needs about 6 of them: skip the ones your offering lacks.',
    leetcode: 'The NeetCode 150 list: 18 patterns, 150 problems.',
    codeforces: 'Open-ended: there are no chapters and no total, so tick it when you reach your rating goal.',
    stat110: 'One row per lecture. The playlist page lists lectures 1 to 34.'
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
    { from: 'Blitzstein and Hwang', to: 'Ross', note: 'Kept as an optional alternative. Its chapters 1-10 cover similar ground in a different order; the plan tracks Ross.', verified: false },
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
    'stat110-all': Object.keys(TOC.stat110).map(function (k) { return 'stat110-' + k; }), 'bh-all': ['bh-1'],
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
  // gateoverflow-N, quantpz-N, o1802-*, ross, strang, cph, cses, learncpp, o1801, o1806, o18650, islp, harris, d2l keep their ids.
  // Old sipser-3 (Turing machines and undecidability) becomes Ch 3, 4 and 5.

  function topicsOf(itemId) { return byId[itemId] ? byId[itemId].topics : []; }

  var books_ = { checkedOn: '2026-12-20', books: books, items: items, mappings: mappings, editions: editions, legacyIds: legacyIds, legacyTopics: legacyTopics, legacyItems: legacyItems, byId: byId, topicsOf: topicsOf };
  root.A1 = root.A1 || {};
  root.A1.books = books_;
  if (typeof module !== 'undefined' && module.exports) module.exports = books_;
})(typeof window !== 'undefined' ? window : globalThis);
