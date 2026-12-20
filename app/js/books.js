/*
 * books.js - verified book, course and problem-set content for the planner.
 * Source of truth for what was checked and what was not: docs/09-book-verification.md.
 *
 * Classic script. In the browser it sets window.A1.books; in Node,
 * require('./app/js/books.js') returns the same object. No dependencies.
 *
 * Shape of A1.books
 *   checkedOn: iso                       date the sources were fetched
 *   books: [{id, title, author, edition, editionNote?, unit, total|null, pageStart|null,
 *            pageEnd|null, role: 'primary'|'companion'|'practice', verified, source, note?}]
 *     One row per book/course/problem set. total is in `unit`. For page books,
 *     pageStart/pageEnd is the printed-page range of the whole tracked body.
 *   items: [{id, book, title, unit: 'pages'|'chapters'|'lectures'|'problems'|'exercises',
 *            total|null, pageStart|null, pageEnd|null, tag: 'essential'|'stretch'|'optional',
 *            tagReason, verified, source, note?}]
 *     Chapter or section level rows, in book order. total is null only when
 *     it could not be verified; pageStart/pageEnd are null unless printed
 *     page numbers were read from a source. Unverified rows keep verified:false.
 *   mappings: [{from, to, note, verified}]   where two sources do not line up
 *   editions: [{book, edition, verified, note}]   Rosen 7th and 8th
 *
 * An item with unit 'pages' has total === pageEnd - pageStart + 1.
 * Tags describe the author's plan (docs/00, docs/02), not the book's own
 * ordering. tagReason always says why.
 */
(function (root) {
  'use strict';

  var URL = {
    cph: 'https://cses.fi/book/book.pdf',
    cses: 'https://cses.fi/problemset/',
    learncpp: 'https://www.learncpp.com/',
    o1801: 'https://ocw.mit.edu/courses/18-01sc-single-variable-calculus-fall-2010/',
    o1806: 'https://ocw.mit.edu/courses/18-06sc-linear-algebra-fall-2011/',
    rosen7: 'https://highered.mheducation.com/sites/0073383090/information_center_view0/table_of_contents.html',
    strang: 'https://www.cengage.com/c/linear-algebra-and-its-applications-4e-strang/9780030105678/',
    ross: 'https://www.pearson.com/us/higher-education/program/Ross-First-Course-in-Probability-A-10th-Edition/PGM1164457.html',
    stat110: 'https://www.youtube.com/playlist?list=PL2SOU6wwxB0uwwH80KTQ6ht66KWxbzTIo',
    o6006: 'https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/pages/assignments/',
    neetcode: 'https://neetcode.io/practice',
    cf: 'https://codeforces.com/'
  };

  var items = [];

  function add(o) {
    items.push({
      id: o.id, book: o.book, title: o.title, unit: o.unit,
      total: o.total == null ? null : o.total,
      pageStart: o.pageStart == null ? null : o.pageStart,
      pageEnd: o.pageEnd == null ? null : o.pageEnd,
      tag: o.tag, tagReason: o.tagReason, verified: !!o.verified, source: o.source,
      note: o.note || ''
    });
  }

  /* ---- Rosen: 6 major topics, grouped from the verified 7th edition chapter list ---- */
  var ROSEN_NOTE = 'Chapter titles verified for the 7th edition only. Page numbers not verified: edition unknown, so the app counts chapters, not pages.';
  [
    ['logic', 'Logic and proofs (ch 1)', 1, 'essential', 'GATE discrete maths and every proof in the maths lane start here.', true],
    ['structures', 'Sets, functions, algorithms, number theory (ch 2-4)', 3, 'essential', 'Sets and functions are GATE DM core; number theory feeds contest maths and RSA-style questions.', true],
    ['induction', 'Induction and recursion (ch 5)', 1, 'essential', 'Induction is the main proof tool in GATE DM and algorithm analysis.', true],
    ['counting', 'Counting, discrete probability, advanced counting (ch 6-8)', 3, 'essential', 'Counting and recurrences are tested in GATE and in quant interviews; ch 7 overlaps Ross ch 1-3, so read it only as a recap.', true],
    ['graphs', 'Relations, graphs, trees (ch 9-11)', 3, 'essential', 'GATE DM tests relations, graph theory and trees directly.', true],
    ['boolean', 'Boolean algebra and modeling computation (ch 12-13)', 2, 'stretch', 'Boolean algebra overlaps digital logic (P8) and ch 13 overlaps TOC (M13). Skim unless a gap shows up there.', true]
  ].forEach(function (r) {
    add({ id: 'rosen-' + r[0], book: 'rosen', title: r[1], unit: 'chapters', total: r[2], tag: r[3], tagReason: r[4], verified: r[5], source: URL.rosen7, note: ROSEN_NOTE });
  });

  /* ---- Ross, A First Course in Probability, 10th ed.: chapter titles, pages not verified ---- */
  var ROSS_NOTE = 'Chapter title from the published table of contents, not machine-checked. Per-chapter pages not verified; the body range pp 1-467 comes from your tracker.';
  [
    ['Combinatorial Analysis', 'essential', 'Counting is the base for every later chapter and for quant interviews.'],
    ['Axioms of Probability', 'essential', 'Core definitions; GATE probability and all interview questions use them.'],
    ['Conditional Probability and Independence', 'essential', 'Bayes and conditioning are the most tested ideas in GATE and quant interviews.'],
    ['Random Variables', 'essential', 'Distributions, expectation and variance are tested everywhere.'],
    ['Continuous Random Variables', 'essential', 'Needed for normal, exponential and uniform questions.'],
    ['Jointly Distributed Random Variables', 'essential', 'Joint, marginal and conditional distributions appear in quant and ML work.'],
    ['Properties of Expectation', 'essential', 'Linearity, covariance and conditional expectation are the main interview tools.'],
    ['Limit Theorems', 'essential', 'Law of large numbers and CLT; short chapter, high return.'],
    ['Additional Topics in Probability', 'stretch', 'Poisson process and Markov chains matter for quant, but not for GATE CS. Do after ch 1-8.'],
    ['Simulation', 'optional', 'Not tested in GATE; the same ideas come from coding practice, so skip until spare time.']
  ].forEach(function (c, i) {
    add({ id: 'ross-' + (i + 1), book: 'ross', title: 'Ch ' + (i + 1) + ' ' + c[0], unit: 'pages', total: null, tag: c[1], tagReason: c[2], verified: false, source: URL.ross, note: ROSS_NOTE });
  });

  /* ---- Strang, Linear Algebra and Its Applications, 4th ed.: titles verified, pages not ---- */
  var STRANG_NOTE = 'Chapter title verified at the publisher page. Per-chapter pages not verified; the body range pp 1-459 comes from your tracker.';
  [
    ['Matrices and Gaussian Elimination', 'essential', 'Elimination, LU and inverses underlie everything after.', true],
    ['Vector Spaces', 'essential', 'Four subspaces and rank are the heart of the course and of GATE linear algebra.', true],
    ['Orthogonality', 'essential', 'Projections, least squares and Gram-Schmidt are used in ML and quant.', true],
    ['Determinants', 'essential', 'Short chapter and tested in GATE.', true],
    ['Eigenvalues and Eigenvectors', 'essential', 'Eigenvalues are tested in GATE and used in Markov chains and PCA.', true],
    ['Positive Definite Matrices', 'essential', 'SVD and positive definiteness are needed for ML and covariance work.', true],
    ['Computations with Matrices', 'stretch', 'Norms, condition number and iterative methods: useful for numerics, not for GATE.', true],
    ['Linear Programming and Game Theory', 'optional', 'Not in GATE CS. Read only when a quant interview topic needs it.', true]
  ].forEach(function (c, i) {
    add({ id: 'strang-' + (i + 1), book: 'strang', title: 'Ch ' + (i + 1) + ' ' + c[0], unit: 'pages', total: null, tag: c[1], tagReason: c[2], verified: false, source: URL.strang, note: STRANG_NOTE });
  });

  /* ---- MIT 18.01SC: 13 parts in 5 units, verified from the OCW course page ---- */
  [
    ['1', 'Unit 1 Differentiation', 2, 'essential', 'Foundation for every later unit.'],
    ['2', 'Unit 2 Applications of Differentiation', 3, 'essential', 'Optimization and approximation are used in GATE engineering maths and ML.'],
    ['3', 'Unit 3 The Definite Integral and its Applications', 3, 'essential', 'Integration appears in continuous probability (Ross ch 5).'],
    ['4', 'Unit 4 Techniques of Integration', 3, 'stretch', 'Parts A and B are needed for continuous probability; Part C (parametric and polar) is rarely needed for GATE CS or quant interviews, so skip it first.'],
    ['5', 'Unit 5 Exploring the Infinite', 2, 'essential', 'Taylor series and improper integrals are used in probability and analysis.']
  ].forEach(function (u) {
    add({ id: 'o1801-u' + u[0], book: 'o1801', title: u[1], unit: 'lectures', total: u[2], tag: u[3], tagReason: u[4], verified: true, source: URL.o1801, note: 'Counted as the Part A/B/C pages listed in the unit. Each unit also has a timed exam, not counted here.' });
  });

  /* ---- MIT 18.06SC: 13 + 11 + 8 lecture sessions, verified from the OCW course page ---- */
  [
    ['1', 'Unit I Ax = b and the Four Subspaces', 13, 'essential', 'Elimination, subspaces and rank: GATE core.'],
    ['2', 'Unit II Least Squares, Determinants and Eigenvalues', 11, 'essential', 'Projections, determinants and eigenvalues: GATE core.'],
    ['3', 'Unit III Positive Definite Matrices and Applications', 8, 'stretch', 'SVD and positive definite matrices matter for ML; FFT, Jordan form and change of basis are not in GATE.']
  ].forEach(function (u) {
    add({ id: 'o1806-u' + u[0], book: 'o1806', title: u[1], unit: 'lectures', total: u[2], tag: u[3], tagReason: u[4], verified: true, source: URL.o1806, note: 'Lecture session pages counted; each unit also has a review and an exam page.' });
  });

  /* ---- Competitive Programmer's Handbook: 30 chapters; page numbers are printed pages (PDF page - 10) ---- */
  // [title, first PDF page, tag, reason]. A chapter ends the page before the next
  // outline entry; the last ends before the Bibliography (PDF 291).
  var CPH = [
    ['Introduction', 13, 'essential', 'Input, output and C++ habits for every contest.'],
    ['Time complexity', 27, 'essential', 'Decides which solution fits the limits.'],
    ['Sorting', 35, 'essential', 'Sorting and binary search appear in most contest problems.'],
    ['Data structures', 45, 'essential', 'STL sets, maps and iterators are used constantly.'],
    ['Complete search', 57, 'essential', 'Subsets, permutations and backtracking.'],
    ['Greedy algorithms', 67, 'essential', 'Common in Div2 B and C.'],
    ['Dynamic programming', 75, 'essential', 'The largest topic in contests and in interviews.'],
    ['Amortized analysis', 87, 'essential', 'Two pointers and sliding window.'],
    ['Range queries', 93, 'essential', 'Prefix sums, BIT and segment tree.'],
    ['Bit manipulation', 105, 'essential', 'Bitmask DP and CSES Bitwise problems.'],
    ['Basics of graphs', 119, 'essential', 'Graph representation.'],
    ['Graph traversal', 127, 'essential', 'DFS and BFS.'],
    ['Shortest paths', 133, 'essential', 'Dijkstra, Bellman-Ford, Floyd-Warshall.'],
    ['Tree algorithms', 143, 'essential', 'Tree traversal and diameter.'],
    ['Spanning trees', 151, 'essential', 'Kruskal and union-find.'],
    ['Directed graphs', 159, 'essential', 'Topological sort and cycle detection.'],
    ['Strong connectivity', 167, 'stretch', 'Kosaraju and 2SAT are less frequent than shortest paths.'],
    ['Tree queries', 173, 'essential', 'Ancestor queries and LCA are common in the CSES Tree section.'],
    ['Paths and circuits', 183, 'stretch', 'Eulerian and Hamiltonian paths show up in a few problems.'],
    ['Flows and cuts', 191, 'stretch', 'Needed for matching problems; harder, later.'],
    ['Number theory', 207, 'essential', 'Modular arithmetic and primes in the CSES Mathematics section.'],
    ['Combinatorics', 217, 'essential', 'Binomials and inclusion-exclusion, also in quant interviews.'],
    ['Matrices', 227, 'stretch', 'Matrix exponentiation for linear recurrences.'],
    ['Probability', 235, 'essential', 'Expected value and Markov chains, also for quant interviews.'],
    ['Game theory', 245, 'stretch', 'Nim and Sprague-Grundy appear in a few problems.'],
    ['String algorithms', 253, 'stretch', 'Hashing and Z-algorithm for the CSES String section.'],
    ['Square root algorithms', 261, 'optional', 'Niche; skip until the main topics are solid.'],
    ['Segment trees revisited', 267, 'stretch', 'Lazy propagation after the basic segment tree.'],
    ['Geometry', 275, 'optional', 'Rare in the contests targeted; skip first.'],
    ['Sweep line algorithms', 285, 'optional', 'Rare; skip first.']
  ];
  var CPH_BIB = 291; // PDF page of the Bibliography
  var CPH_OFFSET = 10; // printed page = PDF page - 10 (checked on chapters 1, 2 and the Bibliography)
  CPH.forEach(function (c, i) {
    var endPdf = (i + 1 < CPH.length ? CPH[i + 1][1] : CPH_BIB) - 1;
    var s = c[1] - CPH_OFFSET, e = endPdf - CPH_OFFSET;
    add({
      id: 'cph-' + (i + 1), book: 'cph', title: 'Ch ' + (i + 1) + ' ' + c[0], unit: 'pages', total: e - s + 1,
      pageStart: s, pageEnd: e, tag: c[2], tagReason: c[3], verified: true, source: URL.cph,
      note: 'Start from the PDF outline (PDF page ' + c[1] + '); the end is the page before the next entry, so a part divider or blank page at a part boundary is counted.'
    });
  });

  /* ---- CSES problem set: the first 10 sections, counts read from the problem set page ---- */
  [
    ['intro', 'Introductory Problems', 24, 'essential', 'Warm-up and implementation; fast to clear.'],
    ['sorting', 'Sorting and Searching', 35, 'essential', 'Sorting, binary search and two pointers.'],
    ['dp', 'Dynamic Programming', 23, 'essential', 'Highest return per problem for contests and interviews.'],
    ['graph', 'Graph Algorithms', 36, 'essential', 'DFS, BFS, shortest paths and DSU.'],
    ['range', 'Range Queries', 25, 'essential', 'Prefix sums, BIT and segment tree.'],
    ['tree', 'Tree Algorithms', 16, 'essential', 'Rerooting, LCA and tree DP.'],
    ['math', 'Mathematics', 37, 'essential', 'Number theory and combinatorics; also feeds quant interviews.'],
    ['string', 'String Algorithms', 21, 'stretch', 'Hashing, Z and suffix structures; useful but narrower.'],
    ['geometry', 'Geometry', 16, 'optional', 'Rare in the contests targeted.'],
    ['advanced', 'Advanced Techniques', 25, 'stretch', 'Harder mixed techniques; do after the core sections.']
  ].forEach(function (s) {
    add({ id: 'cses-' + s[0], book: 'cses', title: s[1], unit: 'problems', total: s[2], tag: s[3], tagReason: s[4], verified: true, source: URL.cses, note: 'Count read from the page on the checked date. The problem set has more sections (Sliding Window, Bitwise, Counting and others) that are not in these 10.' });
  });

  /* ---- learncpp: lesson counts per chapter, verified from the chapter list ---- */
  var LC = [
    ['0', 'Introduction / Getting Started', 13, 'essential', 'Toolchain and compile-link basics.'],
    ['1', 'C++ Basics', 11, 'essential', 'Syntax, I/O and variables.'],
    ['2', 'C++ Basics: Functions and Files', 13, 'essential', 'Functions and headers.'],
    ['3', 'Debugging C++ Programs', 10, 'stretch', 'Useful, but contests need little beyond print debugging.'],
    ['4', 'Fundamental Data Types', 12, 'essential', 'Integer overflow and types matter in contests.'],
    ['5', 'Constants and Strings', 9, 'essential', 'std::string is used constantly.'],
    ['6', 'Operators', 8, 'essential', 'Bitwise and arithmetic operators.'],
    ['O', 'Bit Manipulation (optional chapter)', 4, 'stretch', 'Overlaps CPH ch 10; read only if it feels weak.'],
    ['7', 'Scope, Duration, and Linkage', 14, 'essential', 'Skim for C background; needed for C++ projects.'],
    ['8', 'Control Flow', 15, 'essential', 'Loops and branching.'],
    ['9', 'Error Detection and Handling', 6, 'stretch', 'Not needed for contests; useful for projects.'],
    ['10', 'Type Conversion, Type Aliases, and Type Deduction', 9, 'stretch', 'auto and conversions help, but can be picked up in use.'],
    ['11', 'Function Overloading and Function Templates', 10, 'stretch', 'Templates help for generic contest code.'],
    ['12', 'Compound Types: References and Pointers', 15, 'essential', 'References and pointers are core C++.'],
    ['13', 'Compound Types: Enums and Structs', 15, 'stretch', 'Structs are used in contests; the rest can wait.'],
    ['14', 'Introduction to Classes', 17, 'stretch', 'Needed for the projects lane, not for contests.'],
    ['15', 'More on Classes', 10, 'stretch', 'Needed for the projects lane, not for contests.'],
    ['16', 'Dynamic arrays: std::vector', 12, 'essential', 'std::vector is the contest workhorse.'],
    ['17', 'Fixed-size arrays: std::array and C-style arrays', 13, 'essential', 'Arrays are used in every contest.'],
    ['18', 'Iterators and Algorithms (under construction)', 4, 'stretch', 'Maps to STL algorithms; chapter still under construction.'],
    ['19', 'Dynamic Allocation (under construction)', 5, 'optional', 'Contests rarely need manual allocation.'],
    ['20', 'Functions', 7, 'optional', 'Lambdas and function pointers, not needed early.'],
    ['21', 'Operator Overloading', 14, 'optional', 'Class design topic for later projects.'],
    ['22', 'Move Semantics and Smart Pointers', 7, 'optional', 'Class design topic for later projects.'],
    ['23', 'Object Relationships', 7, 'optional', 'Class design topic for later projects.'],
    ['24', 'Inheritance', 9, 'optional', 'Class design topic for later projects.'],
    ['25', 'Virtual Functions', 11, 'optional', 'Class design topic for later projects.'],
    ['26', 'Templates and Classes', 6, 'optional', 'Class design topic for later projects.'],
    ['27', 'Exceptions', 10, 'optional', 'Contests do not use exceptions.'],
    ['28', 'Input and Output (I/O)', 7, 'optional', 'Fast contest I/O is covered in CPH ch 1.']
  ];
  LC.forEach(function (c) {
    add({ id: 'learncpp-' + c[0].toLowerCase(), book: 'learncpp', title: 'Ch ' + c[0] + ' ' + c[1], unit: 'lectures', total: c[2], tag: c[3], tagReason: c[4], verified: true, source: URL.learncpp, note: 'Lesson count from the chapter list on the checked date (numbering as of that date; the site is updated).' });
  });

  /* ---- Stat 110 and Blitzstein/Hwang: optional companions ---- */
  add({ id: 'stat110-all', book: 'stat110', title: 'Stat 110 lecture videos', unit: 'lectures', total: 35, tag: 'optional', tagReason: 'Companion to Ross. The playlist has 35 videos (checked); the course covers Ross ch 1-8 and part of ch 9, with a different order and more stories and Markov chains.', verified: true, source: URL.stat110 });
  add({ id: 'bh-all', book: 'bh', title: 'Blitzstein and Hwang, Introduction to Probability', unit: 'chapters', total: 10, tag: 'optional', tagReason: 'Optional alternative explanation; Ross is the tracked book. Chapter count not verified.', verified: false, source: 'http://probabilitybook.net/', note: 'The site redirects to a Google Drive PDF that could not be machine-read.' });

  /* ---- Practice sets without a verified page structure ---- */
  add({ id: 'mit6006-psets', book: 'mit6006', title: 'MIT 6.006 problem sets', unit: 'exercises', total: 6, tag: 'essential', tagReason: 'Core algorithms practice for GATE and interviews.', verified: false, source: URL.o6006, note: 'You track 6 psets. The Spring 2020 OCW page lists Problem Sets 0 to 8, so the offering you use may differ. Confirm the list.' });
  add({ id: 'leetcode-150', book: 'leetcode', title: 'LeetCode interview list (about 150 problems)', unit: 'problems', total: 150, tag: 'stretch', tagReason: 'Interview practice; do after the CSES core. The figure is your target, not a checked list.', verified: false, source: URL.neetcode, note: 'About 150 matches the NeetCode 150 list; the exact count was not verified.' });
  add({ id: 'codeforces', book: 'codeforces', title: 'Codeforces practice', unit: 'problems', total: null, tag: 'essential', tagReason: 'Open-ended contest practice. No fixed total, so the pace engine counts solved problems only.', verified: false, source: URL.cf });

  var books = [
    { id: 'rosen', title: 'Discrete Mathematics and Its Applications', author: 'Kenneth H. Rosen', edition: 'unknown (7th or 8th)', unit: 'chapters', total: 13, pageStart: null, pageEnd: null, role: 'primary', verified: true, source: URL.rosen7, note: 'You own a physical copy and the edition is unknown. Defaults follow the 7th edition (verified). The 8th edition has the same 13 chapter titles in the author\'s published list, but that page could not be fetched, so it is flagged unverified.' },
    { id: 'ross', title: 'A First Course in Probability', author: 'Sheldon M. Ross', edition: '10th', unit: 'pages', total: 467, pageStart: 1, pageEnd: 467, role: 'primary', verified: false, source: URL.ross, note: 'Body range pp 1-467 and 10 chapters from your tracker; PDF has 848 pages including solutions and index. Page numbers per chapter not verified.' },
    { id: 'strang', title: 'Linear Algebra and Its Applications', author: 'Gilbert Strang', edition: '4th', unit: 'pages', total: 459, pageStart: 1, pageEnd: 459, role: 'primary', verified: false, source: URL.strang, note: 'Body range pp 1-459 and 8 chapters from your tracker; PDF has 545 pages. Chapter titles verified, per-chapter pages not.' },
    { id: 'o1801', title: 'MIT OCW 18.01SC Single Variable Calculus', author: 'MIT', edition: 'Fall 2010', unit: 'lectures', total: 13, pageStart: null, pageEnd: null, role: 'primary', verified: true, source: URL.o1801 },
    { id: 'o1806', title: 'MIT OCW 18.06SC Linear Algebra', author: 'MIT', edition: 'Fall 2011', unit: 'lectures', total: 32, pageStart: null, pageEnd: null, role: 'companion', verified: true, source: URL.o1806, note: 'Companion to Strang. The course follows the author\'s other textbook, so units do not map one to one to LAIA chapters (see mappings).' },
    { id: 'cph', title: 'Competitive Programmer\'s Handbook', author: 'Antti Laaksonen', edition: 'draft PDF', unit: 'pages', total: 278, pageStart: 3, pageEnd: 280, role: 'primary', verified: true, source: URL.cph, note: 'Printed pages 3-280 across 30 chapters (PDF page - 10).' },
    { id: 'cses', title: 'CSES Problem Set (first 10 sections)', author: 'CSES', edition: 'checked 2026-12-19', unit: 'problems', total: 258, pageStart: null, pageEnd: null, role: 'practice', verified: true, source: URL.cses },
    { id: 'learncpp', title: 'learncpp.com', author: 'Alex', edition: 'site as of 2026-12-19', unit: 'lectures', total: 0, pageStart: null, pageEnd: null, role: 'primary', verified: true, source: URL.learncpp },
    { id: 'stat110', title: 'Harvard Stat 110', author: 'Joe Blitzstein', edition: 'YouTube playlist', unit: 'lectures', total: 35, pageStart: null, pageEnd: null, role: 'companion', verified: true, source: URL.stat110 },
    { id: 'bh', title: 'Introduction to Probability', author: 'Blitzstein and Hwang', edition: '2nd', unit: 'chapters', total: 10, pageStart: null, pageEnd: null, role: 'companion', verified: false, source: 'http://probabilitybook.net/' },
    { id: 'mit6006', title: 'MIT 6.006 Introduction to Algorithms', author: 'MIT', edition: 'unknown offering', unit: 'exercises', total: 6, pageStart: null, pageEnd: null, role: 'practice', verified: false, source: URL.o6006 },
    { id: 'leetcode', title: 'LeetCode interview problems', author: 'LeetCode', edition: 'about 150', unit: 'problems', total: 150, pageStart: null, pageEnd: null, role: 'practice', verified: false, source: URL.neetcode },
    { id: 'codeforces', title: 'Codeforces', author: 'Codeforces', edition: 'ongoing', unit: 'problems', total: null, pageStart: null, pageEnd: null, role: 'practice', verified: false, source: URL.cf }
  ];

  // Book totals that are sums of their items are computed so they cannot drift.
  books.forEach(function (b) {
    if (b.id === 'learncpp' || b.id === 'cses' || b.id === 'o1801' || b.id === 'o1806' || b.id === 'cph') {
      b.total = items.filter(function (i) { return i.book === b.id; }).reduce(function (a, i) { return a + i.total; }, 0);
    }
  });

  var mappings = [
    { from: 'Stat 110 lectures', to: 'Ross ch 1-9', note: 'Stat 110 runs about ch 1-8 of Ross in a different order (story proofs, Bayes and LOTUS early, Markov chains last). Ross ch 9 (Poisson process) is only partly covered and ch 10 (Simulation) not at all. Use Stat 110 per topic, not per lecture number.', verified: false },
    { from: '18.06SC units', to: 'Strang LAIA ch 1-6', note: 'OCW readings follow the author\'s Introduction to Linear Algebra, whose chapter order differs from LAIA. Unit I is about LAIA ch 1-2, Unit II about ch 3-5, Unit III about ch 5-6 plus FFT and Jordan form in the appendix. LAIA ch 7-8 have no lectures.', verified: false },
    { from: 'Blitzstein and Hwang', to: 'Ross', note: 'Kept as an optional alternative. Its chapters 1-10 cover similar ground in a different order; the plan tracks Ross.', verified: false },
    { from: 'Rosen ch 6-8', to: 'Ross ch 1-3', note: 'Counting and discrete probability overlap. Do Ross; use Rosen for counting exercises.', verified: false }
  ];

  var editions = [
    { book: 'rosen', edition: '7th', verified: true, note: 'Chapter list verified at the McGraw-Hill 7th edition information center.' },
    { book: 'rosen', edition: '8th', verified: false, note: 'Publisher table of contents returned Access Denied or no chapter text; assumed to keep the same 13 chapters.' }
  ];

  var books_ = { checkedOn: '2026-12-19', books: books, items: items, mappings: mappings, editions: editions };
  root.A1 = root.A1 || {};
  root.A1.books = books_;
  if (typeof module !== 'undefined' && module.exports) module.exports = books_;
})(typeof window !== 'undefined' ? window : globalThis);
