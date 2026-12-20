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
 *            tagReason, verified, source, note?, goals: ['gate'|'quant'|'aiml'|'swe'],
 *            skip: bool, track: bool}]
 *     Chapter or section level rows, in book order. total is null only when
 *     it could not be verified; pageStart/pageEnd are null unless printed
 *     page numbers were read from a source. Unverified rows keep verified:false.
 *   mappings: [{from, to, note, verified}]   where two sources do not line up
 *   editions: [{book, edition, verified, note}]   Rosen 7th and 8th
 *
 * An item with unit 'pages' has total === pageEnd - pageStart + 1.
 * track:true marks a topic row the pace engine ignores (the block uses its planned weeks).
 * skip:true marks an optional item the plan does not need (shown under "Not needed").
 * goals say which of your goals the item serves (GATE CS, quant, AI/ML, SWE).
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
    ross: 'https://www.pearsonhighered.com/assets/preface/0/1/3/4/0134753119.pdf',
    o1802: 'https://ocw.mit.edu/courses/18-02sc-multivariable-calculus-fall-2010/',
    o18650: 'https://ocw.mit.edu/courses/18-650-statistics-for-applications-fall-2016/pages/lecture-slides/',
    islp: 'https://www.statlearning.com/',
    d2l: 'https://d2l.ai/',
    harris: 'https://global.oup.com/academic/product/trading-and-exchanges-9780195144703',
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
      note: o.note || '', skip: !!o.skip, track: !!o.track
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

  /* ---- Ross, A First Course in Probability, 10th ed.: titles and pages from the Pearson front matter ---- */
  var ROSS_NOTE = 'Chapter titles and start pages read from the contents of the 10th edition (Pearson front matter). A chapter runs from its start page to the page before the next one; chapter 10 ends at p 467, before Answers to Selected Problems (p 468).';
  // [title, first printed page, tag, reason]
  var ROSS = [
    ['Combinatorial Analysis', 1, 'essential', 'Counting is the base for every later chapter and for quant interviews.'],
    ['Axioms of Probability', 22, 'essential', 'Core definitions; GATE probability and all interview questions use them.'],
    ['Conditional Probability and Independence', 58, 'essential', 'Bayes and conditioning are the most tested ideas in GATE and quant interviews.'],
    ['Random Variables', 119, 'essential', 'Distributions, expectation and variance are tested everywhere.'],
    ['Continuous Random Variables', 189, 'essential', 'Needed for normal, exponential and uniform questions.'],
    ['Jointly Distributed Random Variables', 237, 'essential', 'Joint, marginal and conditional distributions appear in quant and ML work.'],
    ['Properties of Expectation', 303, 'essential', 'Linearity, covariance and conditional expectation are the main interview tools.'],
    ['Limit Theorems', 394, 'essential', 'Law of large numbers and CLT; short chapter, high return.'],
    ['Additional Topics in Probability', 430, 'stretch', 'Poisson process and Markov chains matter for quant, but not for GATE CS. Do after ch 1-8.'],
    ['Simulation', 450, 'optional', 'Not tested in GATE; the same ideas come from coding practice, so skip until spare time.']
  ];
  var ROSS_END = 467;
  ROSS.forEach(function (c, i) {
    var e = (i + 1 < ROSS.length ? ROSS[i + 1][1] - 1 : ROSS_END);
    add({ id: 'ross-' + (i + 1), book: 'ross', title: 'Ch ' + (i + 1) + ' ' + c[0], unit: 'pages', total: e - c[1] + 1, pageStart: c[1], pageEnd: e, tag: c[2], tagReason: c[3], verified: true, source: URL.ross, note: ROSS_NOTE });
  });

  /* ---- Strang, Linear Algebra and Its Applications, 4th ed.: titles from the publisher, pages from the book's contents ---- */
  var STRANG_NOTE = 'Chapter titles checked at the publisher page and a library catalogue. Start pages read from the contents of a 4th edition PDF copy (printed page = PDF page - 10, checked on every chapter start). A chapter runs to the page before the next; chapter 8 ends at p 458, before Appendix A (p 459).';
  // [title, first printed page, tag, reason]
  var STRANG = [
    ['Matrices and Gaussian Elimination', 1, 'essential', 'Elimination, LU and inverses underlie everything after.'],
    ['Vector Spaces', 77, 'essential', 'Four subspaces and rank are the heart of the course and of GATE linear algebra.'],
    ['Orthogonality', 159, 'essential', 'Projections, least squares and Gram-Schmidt are used in ML and quant.'],
    ['Determinants', 225, 'essential', 'Short chapter and tested in GATE.'],
    ['Eigenvalues and Eigenvectors', 260, 'essential', 'Eigenvalues are tested in GATE and used in Markov chains and PCA.'],
    ['Positive Definite Matrices', 345, 'essential', 'SVD and positive definiteness are needed for ML and covariance work.'],
    ['Computations with Matrices', 390, 'stretch', 'Norms, condition number and iterative methods: useful for numerics, not for GATE.'],
    ['Linear Programming and Game Theory', 417, 'optional', 'Not in GATE CS. Read only when a quant interview topic needs it.']
  ];
  var STRANG_END = 458;
  STRANG.forEach(function (c, i) {
    var e = (i + 1 < STRANG.length ? STRANG[i + 1][1] - 1 : STRANG_END);
    add({ id: 'strang-' + (i + 1), book: 'strang', title: 'Ch ' + (i + 1) + ' ' + c[0], unit: 'pages', total: e - c[1] + 1, pageStart: c[1], pageEnd: e, tag: c[2], tagReason: c[3], verified: true, source: URL.strang, note: STRANG_NOTE });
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

  /* ---- After GATE: MIT 18.650, ISLP, Harris, d2l.ai ---- */
  // MIT 18.650 Fall 2016: the lecture-slide page groups the 24 sessions into 10 topics.
  [
    ['intro', 'Introduction to Statistics', 2, 'essential', 'The base for every later statistics topic.'],
    ['param', 'Parametric Inference', 1, 'essential', 'Estimators, bias and variance: used in quant and ML.'],
    ['mle', 'Maximum Likelihood Estimation', 2, 'essential', 'The standard way to fit a model; ML losses come from it.'],
    ['mom', 'The Method of Moments', 1, 'stretch', 'A second estimation method; one lecture, useful but secondary to MLE.'],
    ['ht', 'Parametric Hypothesis Testing', 4, 'essential', 'Tests and p-values come up in quant interviews and in judging backtests.'],
    ['gof', 'Testing Goodness of Fit', 2, 'stretch', 'Useful for checking a model fits data; less common in interviews.'],
    ['reg', 'Regression', 4, 'essential', 'Linear regression is the base of quant research and of ML.'],
    ['bayes', 'Bayesian Statistics', 2, 'stretch', 'Bayesian thinking helps in quant and ML; not needed for GATE.'],
    ['pca', 'Principal Component Analysis', 2, 'essential', 'PCA is a core ML and quant tool and uses your linear algebra.'],
    ['glm', 'Generalized Linear Models', 4, 'stretch', 'Logistic and Poisson regression; the ML depth block covers the basics.']
  ].forEach(function (u) {
    add({ id: 'o18650-' + u[0], book: 'o18650', title: u[1], unit: 'lectures', total: u[2], tag: u[3], tagReason: u[4], verified: true, source: URL.o18650, note: 'Lecture counts from the OCW lecture-slide page (sessions 1-24 grouped by topic).' });
  });

  // ISLP, An Introduction to Statistical Learning with Python (free PDF): the 13 topics listed on statlearning.com.
  var ISLP_NOTE = 'Chapter list checked on statlearning.com and the ISLP lab list (Python edition, 2023); the titles of ch 1 and 2 are the book\'s standard titles. Page counts per chapter were not read from a source, so the app assumes pages per chapter. Enter yours.';
  [
    ['Introduction', 'essential', 'Short; sets the vocabulary.'],
    ['Statistical Learning', 'essential', 'Bias-variance and the train/test idea.'],
    ['Linear Regression', 'essential', 'The base model for quant research and ML.'],
    ['Classification', 'essential', 'Logistic regression, LDA and Naive Bayes.'],
    ['Resampling Methods', 'essential', 'Cross-validation and the bootstrap decide whether a model is real.'],
    ['Linear Model Selection and Regularization', 'essential', 'Ridge and lasso: standard for noisy financial data and ML.'],
    ['Moving Beyond Linearity', 'stretch', 'Splines and GAMs; useful, not needed first.'],
    ['Tree-Based Methods', 'essential', 'Random forests and boosting win on tabular data.'],
    ['Support Vector Machines', 'stretch', 'Less used now; read after trees.'],
    ['Deep Learning', 'stretch', 'A short first look at neural networks; d2l.ai goes deeper.'],
    ['Survival Analysis and Censored Data', 'optional', 'Not needed for your goals.'],
    ['Unsupervised Learning', 'essential', 'PCA and clustering.'],
    ['Multiple Testing', 'optional', 'Useful when you try many strategies; read if time allows.']
  ].forEach(function (c, i) {
    add({ id: 'islp-' + (i + 1), book: 'islp', title: 'Ch ' + (i + 1) + ' ' + c[0], unit: 'chapters', total: 1, tag: c[1], tagReason: c[2], verified: true, source: URL.islp, note: ISLP_NOTE });
  });

  // Harris, Trading and Exchanges (Oxford, 2003): 29 chapters with start pages from the contents of the Oxford ebook preview.
  var HARRIS_NOTE = 'Chapter titles and start pages read from the contents of the Oxford University Press ebook preview. A chapter runs to the page before the next; chapter 29 ends at p 600, before the Bibliography (p 601).';
  // [title, first printed page, tag, reason]
  var HARRIS = [
    ['Introduction', 3, 'stretch', 'Short framing of what markets do.'],
    ['Trading Stories', 11, 'stretch', 'Readable cases that show the vocabulary in use.'],
    ['The Trading Industry', 32, 'stretch', 'Who trades and who sells what: needed context for HFT interviews.'],
    ['Orders and Order Properties', 68, 'essential', 'Limit and market orders: the exact things your Project 1 order book handles.'],
    ['Market Structures', 89, 'essential', 'Order-driven versus quote-driven markets; quant developers are asked about this.'],
    ['Order-driven Markets', 112, 'essential', 'Matching rules and priority: the core of the matching engine.'],
    ['Brokers', 139, 'optional', 'Not needed for a developer role.', true],
    ['Why People Trade', 176, 'optional', 'Background economics; skip.', true],
    ['Good Markets', 202, 'optional', 'Background economics; skip.', true],
    ['Informed Traders and Market Efficiency', 222, 'stretch', 'Adverse selection is the key idea behind spreads.'],
    ['Order Anticipators', 245, 'stretch', 'Front-running and queue priority, close to HFT work.'],
    ['Bluffers and Market Manipulation', 259, 'optional', 'Not needed for a developer role.', true],
    ['Dealers', 278, 'stretch', 'Market makers: the business of the firms you apply to.'],
    ['Bid/Ask Spreads', 297, 'essential', 'Spread components are standard market-making interview material.'],
    ['Block Traders', 322, 'optional', 'Institutional detail; skip.', true],
    ['Value Traders', 338, 'optional', 'Long-horizon investing; skip.', true],
    ['Arbitrageurs', 347, 'optional', 'Useful if you like it; not needed first.'],
    ['Buy-Side Traders', 380, 'optional', 'Asset-manager detail; skip.', true],
    ['Liquidity', 394, 'stretch', 'Defines the quantity market makers sell.'],
    ['Volatility', 410, 'optional', 'Covered better in your statistics block.'],
    ['Liquidity and Transaction Cost Measurement', 420, 'stretch', 'How execution cost is measured: relevant to backtests.'],
    ['Performance Evaluation and Prediction', 442, 'optional', 'Asset-manager detail; skip.', true],
    ['Index and Portfolio Markets', 484, 'optional', 'Index detail; skip for your goals.', true],
    ['Specialists', 494, 'optional', 'Mostly historical exchange detail; skip.', true],
    ['Internalization, Preferencing, and Crossing', 514, 'optional', 'Broker routing detail; skip.', true],
    ['Competition Within and Among Markets', 524, 'optional', 'Index detail; skip for your goals.', true],
    ['Floor Versus Automated Trading Systems', 543, 'optional', 'Historical; skip.', true],
    ['Bubbles, Crashes, and Circuit Breakers', 555, 'optional', 'Interesting, not needed.'],
    ['Insider Trading', 584, 'optional', 'Legal topic; skip.', true]
  ];
  var HARRIS_END = 600;
  HARRIS.forEach(function (c, i) {
    var e = (i + 1 < HARRIS.length ? HARRIS[i + 1][1] - 1 : HARRIS_END);
    add({ id: 'harris-' + (i + 1), book: 'harris', title: 'Ch ' + (i + 1) + ' ' + c[0], unit: 'pages', total: e - c[1] + 1, pageStart: c[1], pageEnd: e, tag: c[2], tagReason: c[3], skip: !!c[4], verified: true, source: URL.harris, note: HARRIS_NOTE });
  });

  // d2l.ai, Dive into Deep Learning (free, 2nd edition, Basics part): chapter titles read from each chapter page.
  var D2L_NOTE = 'Chapter titles checked on d2l.ai (version 2026.12.02). Pages per chapter do not apply to a web book, so the app assumes a size per chapter. Optional: only if you want deep learning beyond the ISLP chapter.';
  [
    ['Preliminaries', 'optional', 'Tensors, calculus and probability recap; your maths blocks already cover it.'],
    ['Linear Regression', 'stretch', 'Training loop from scratch; overlaps ISLP ch 3 but in code.'],
    ['Linear Classification', 'stretch', 'Softmax and cross-entropy: the last layer of most networks.'],
    ['Multilayer Perceptrons', 'stretch', 'Your first deep network and backpropagation.'],
    ['Computation', 'optional', 'Framework internals; skip unless you build models.'],
    ['Convolutional Neural Networks', 'stretch', 'Images; the standard first architecture.'],
    ['Modern Convolutional Neural Networks', 'optional', 'Architecture history; skip unless you work on vision.'],
    ['Sequence Models', 'optional', 'Language-model basics; read if you aim at ML roles.']
  ].forEach(function (c, i) {
    add({ id: 'd2l-' + (i + 1), book: 'd2l', title: 'Ch ' + (i + 1) + ' ' + c[0], unit: 'chapters', total: 1, tag: c[1], tagReason: c[2], verified: true, source: URL.d2l, note: D2L_NOTE });
  });

  /* ---- MIT 18.02SC: 4 units verified from the OCW syllabus; the plan uses Unit 2 and Unit 3 Part A only ---- */
  [
    ['u1', 'Unit 1 Vectors and Matrices', 'optional', 'Your linear algebra blocks cover vectors and matrices.', true],
    ['u2', 'Unit 2 Partial Derivatives', 'essential', 'Gradient and constrained optimisation are tested in GATE engineering maths and used in ML.', false],
    ['u3', 'Unit 3 Double Integrals and Line Integrals in the Plane (Part A, double integrals only)', 'stretch', 'Double integrals are needed for joint distributions; line integrals are not needed.', false],
    ['u4', 'Unit 4 Triple Integrals and Surface Integrals in 3-Space', 'optional', 'Not needed for your goals.', true]
  ].forEach(function (u) {
    add({ id: 'o1802-' + u[0], book: 'o1802', title: u[1], unit: 'chapters', total: 1, tag: u[2], tagReason: u[3], skip: u[4], track: true, verified: true, source: URL.o1802, note: 'Unit names verified on the OCW syllabus page. Parts per unit were not counted.' });
  });

  /* ---- GATE subject books and quant puzzle sets: topic rows from the plan, not chapter lists from a book edition ---- */
  var GATE_NOTE = 'Topic list taken from your plan (docs/02), not a chapter list read from a book edition. Match it to the contents of your own copy.';
  function topics(book, prefix, src, tag, list, reason) {
    list.forEach(function (t, i) {
      add({ id: book + '-' + (i + 1), book: book, title: prefix ? prefix + ' ' + t : t, unit: 'chapters', total: null, tag: tag, tagReason: reason, verified: false, source: src, track: true, note: GATE_NOTE });
    });
  }
  var GO = 'https://gateoverflow.in/';
  topics('clrs', '', GO, 'essential', ['Asymptotics and recurrences', 'Sorting and heaps', 'Dynamic programming and greedy algorithms', 'Graph algorithms'], 'GATE Algorithms and interview basics.');
  topics('mano', '', GO, 'essential', ['Boolean algebra and minimisation', 'Combinational circuits', 'Sequential circuits', 'Number representation'], 'GATE Digital Logic.');
  topics('coa', '', GO, 'essential', ['Machine instructions and addressing', 'ALU and datapath', 'Pipelining', 'Memory hierarchy and cache', 'I/O'], 'GATE Computer Organization.');
  topics('ostep', '', 'https://pages.cs.wisc.edu/~remzi/OSTEP/', 'essential', ['Processes and scheduling', 'Memory management and virtual memory', 'Concurrency and synchronisation', 'File systems and I/O'], 'GATE Operating Systems.');
  topics('korth', '', GO, 'essential', ['ER and relational model', 'SQL and relational algebra', 'Normalisation', 'Transactions and concurrency control', 'Indexing and file organisation'], 'Core GATE DBMS topic: sets the pace for the DBMS block.');
  topics('kurose', '', GO, 'essential', ['Application layer', 'Transport layer', 'Network layer and routing', 'Link layer and LANs'], 'GATE Computer Networks.');
  topics('sipser', '', GO, 'essential', ['Regular languages', 'Context-free languages', 'Turing machines and undecidability'], 'GATE Theory of Computation.');
  topics('aho', '', GO, 'essential', ['Lexical analysis and parsing', 'Syntax-directed translation', 'Runtime environments and intermediate code', 'Optimisation and data flow'], 'GATE Compilers.');
  // GATE Overflow previous-year questions, one timed set per subject.
  ['Programming and data structures', 'Algorithms', 'Discrete mathematics', 'Engineering mathematics', 'Theory of computation', 'Compilers', 'Digital logic', 'Computer organization', 'Operating systems', 'DBMS', 'Computer networks', 'General Aptitude'].forEach(function (t, i) {
    add({ id: 'gateoverflow-' + (i + 1), book: 'gateoverflow', title: t + ' past questions', unit: 'chapters', total: null, tag: 'essential', tagReason: 'The timed past-question set is the exit test for the subject.', verified: false, source: GO, track: true, note: 'Past-question sets by subject; no fixed total, tick when your timed set passes.' });
  });
  topics('quantpz', '', 'https://brainstellar.com/', 'essential', ['Brainstellar easy, medium and probability puzzles', 'Mosteller, Fifty Challenging Problems in Probability', 'Zhou, brain teaser and probability chapters', 'Brainstellar hard puzzles and timed mental maths'], 'Quant interview practice.');

  /* ---- Stat 110 and Blitzstein/Hwang: optional companions ---- */
  add({ id: 'stat110-all', book: 'stat110', title: 'Stat 110 lecture videos', unit: 'lectures', total: 35, tag: 'optional', tagReason: 'Companion to Ross. The playlist has 35 videos (checked); the course covers Ross ch 1-8 and part of ch 9, with a different order and more stories and Markov chains.', verified: true, source: URL.stat110 });
  add({ id: 'bh-all', book: 'bh', title: 'Blitzstein and Hwang, Introduction to Probability', unit: 'chapters', total: 10, tag: 'optional', tagReason: 'Optional alternative explanation; Ross is the tracked book. Chapter count not verified.', verified: false, source: 'http://probabilitybook.net/', note: 'The site redirects to a Google Drive PDF that could not be machine-read.' });

  /* ---- Practice sets without a verified page structure ---- */
  add({ id: 'mit6006-psets', book: 'mit6006', title: 'MIT 6.006 problem sets', unit: 'exercises', total: 6, tag: 'essential', tagReason: 'Core algorithms practice for GATE and interviews.', verified: false, source: URL.o6006, note: 'You track 6 psets. The Spring 2020 OCW page lists Problem Sets 0 to 8, so the offering you use may differ. Confirm the list.' });
  add({ id: 'leetcode-150', book: 'leetcode', title: 'LeetCode interview list (about 150 problems)', unit: 'problems', total: 150, tag: 'stretch', tagReason: 'Interview practice; do after the CSES core. The figure is your target, not a checked list.', verified: false, source: URL.neetcode, note: 'About 150 matches the NeetCode 150 list; the exact count was not verified.' });
  add({ id: 'codeforces', book: 'codeforces', title: 'Codeforces practice', unit: 'problems', total: null, tag: 'essential', tagReason: 'Open-ended contest practice. No fixed total, so the pace engine counts solved problems only.', verified: false, source: URL.cf });

  // Optional items the plan does not need. Shown under "Not needed" in the Syllabus; still tracked.
  ['ross-10', 'cph-27', 'cph-29', 'cph-30', 'cses-geometry', 'bh-all', 'islp-11'].concat(
    [19, 20, 21, 22, 23, 24, 25, 26, 27, 28].map(function (n) { return 'learncpp-' + n; })
  ).forEach(function (id) { items.forEach(function (i) { if (i.id === id) i.skip = true; }); });

  // Goals each item serves: gate (GATE CS), quant, aiml (AI/ML), swe (software engineering).
  var BOOK_GOALS = {
    rosen: ['gate'], ross: ['gate', 'quant', 'aiml'], strang: ['gate', 'aiml', 'quant'], o1801: ['gate', 'aiml', 'quant'], o1806: ['gate', 'aiml', 'quant'],
    cph: ['swe'], cses: ['swe', 'quant'], learncpp: ['swe', 'quant'], stat110: ['quant', 'aiml'], bh: ['quant'],
    mit6006: ['gate', 'swe'], leetcode: ['swe'], codeforces: ['swe', 'quant'],
    o18650: ['quant', 'aiml'], islp: ['aiml', 'quant'], d2l: ['aiml'], harris: ['quant'],
    o1802: ['gate', 'aiml'], clrs: ['gate', 'swe'], mano: ['gate'], coa: ['gate'], ostep: ['gate', 'swe'], korth: ['gate', 'swe'], kurose: ['gate', 'swe'],
    sipser: ['gate'], aho: ['gate'], gateoverflow: ['gate'], quantpz: ['quant']
  };
  var GOAL_OVERRIDE = {
    'rosen-logic': ['gate', 'quant'], 'rosen-structures': ['gate', 'quant'], 'rosen-induction': ['gate', 'swe'], 'rosen-counting': ['gate', 'quant'], 'rosen-graphs': ['gate', 'swe'],
    'ross-9': ['quant'], 'ross-4': ['gate', 'quant', 'aiml'], 'strang-4': ['gate'], 'strang-7': ['aiml'], 'strang-8': ['quant'],
    'o1801-u4': ['gate', 'quant'], 'o1801-u5': ['quant', 'aiml'], 'o1806-u3': ['aiml', 'quant'],
    'o18650-pca': ['aiml', 'quant'], 'o18650-glm': ['aiml'], 'o1802-u3': ['quant', 'aiml'],
    'gateoverflow-1': ['gate', 'swe'], 'gateoverflow-2': ['gate', 'swe']
  };
  // CPH chapters by number: 'gate' for algorithm topics GATE tests, 'quant' for maths-heavy ones.
  var CPH_GATE = [2, 3, 4, 5, 6, 7, 11, 12, 13, 14, 15, 16, 17], CPH_QUANT = [2, 7, 21, 22, 23, 24];
  items.forEach(function (i) {
    var g = GOAL_OVERRIDE[i.id] || BOOK_GOALS[i.book] || [];
    if (i.book === 'cph') {
      var n = Number(i.id.slice(4));
      g = ['swe'].concat(CPH_GATE.indexOf(n) >= 0 ? ['gate'] : [], CPH_QUANT.indexOf(n) >= 0 ? ['quant'] : []);
    }
    i.goals = g.slice();
  });

  var books = [
    { id: 'rosen', title: 'Discrete Mathematics and Its Applications', author: 'Kenneth H. Rosen', edition: 'unknown (7th or 8th)', unit: 'chapters', total: 13, pageStart: null, pageEnd: null, role: 'primary', verified: true, source: URL.rosen7, note: 'You own a physical copy and the edition is unknown. Defaults follow the 7th edition (verified). The 8th edition has the same 13 chapter titles in the author\'s published list, but that page could not be fetched, so it is flagged unverified.' },
    { id: 'ross', title: 'A First Course in Probability', author: 'Sheldon M. Ross', edition: '10th', unit: 'pages', total: 467, pageStart: 1, pageEnd: 467, role: 'primary', verified: true, source: URL.ross, note: 'Verified against the contents of the 10th edition: 10 chapters, body pp 1-467 (matches your tracker; solutions and index follow).' },
    { id: 'strang', title: 'Linear Algebra and Its Applications', author: 'Gilbert Strang', edition: '4th', unit: 'pages', total: 458, pageStart: 1, pageEnd: 458, role: 'primary', verified: true, source: URL.strang, note: 'Verified against the contents of the 4th edition: 8 chapters, body pp 1-458. Your tracker says 459; Appendix A starts on p 459, so the last chapter ends on p 458.' },
    { id: 'o1801', title: 'MIT OCW 18.01SC Single Variable Calculus', author: 'MIT', edition: 'Fall 2010', unit: 'lectures', total: 13, pageStart: null, pageEnd: null, role: 'primary', verified: true, source: URL.o1801 },
    { id: 'o1806', title: 'MIT OCW 18.06SC Linear Algebra', author: 'MIT', edition: 'Fall 2011', unit: 'lectures', total: 32, pageStart: null, pageEnd: null, role: 'companion', verified: true, source: URL.o1806, note: 'Companion to Strang. The course follows the author\'s other textbook, so units do not map one to one to LAIA chapters (see mappings).' },
    { id: 'cph', title: 'Competitive Programmer\'s Handbook', author: 'Antti Laaksonen', edition: 'draft PDF', unit: 'pages', total: 278, pageStart: 3, pageEnd: 280, role: 'primary', verified: true, source: URL.cph, note: 'Printed pages 3-280 across 30 chapters (PDF page - 10).' },
    { id: 'cses', title: 'CSES Problem Set (first 10 sections)', author: 'CSES', edition: 'checked 2026-12-19', unit: 'problems', total: 258, pageStart: null, pageEnd: null, role: 'practice', verified: true, source: URL.cses },
    { id: 'learncpp', title: 'learncpp.com', author: 'Alex', edition: 'site as of 2026-12-19', unit: 'lectures', total: 0, pageStart: null, pageEnd: null, role: 'primary', verified: true, source: URL.learncpp },
    { id: 'stat110', title: 'Harvard Stat 110', author: 'Joe Blitzstein', edition: 'YouTube playlist', unit: 'lectures', total: 35, pageStart: null, pageEnd: null, role: 'companion', verified: true, source: URL.stat110 },
    { id: 'bh', title: 'Introduction to Probability', author: 'Blitzstein and Hwang', edition: '2nd', unit: 'chapters', total: 10, pageStart: null, pageEnd: null, role: 'companion', verified: false, source: 'http://probabilitybook.net/' },
    { id: 'mit6006', title: 'MIT 6.006 Introduction to Algorithms', author: 'MIT', edition: 'unknown offering', unit: 'exercises', total: 6, pageStart: null, pageEnd: null, role: 'practice', verified: false, source: URL.o6006 },
    { id: 'leetcode', title: 'LeetCode interview problems', author: 'LeetCode', edition: 'about 150', unit: 'problems', total: 150, pageStart: null, pageEnd: null, role: 'practice', verified: false, source: URL.neetcode },
    { id: 'codeforces', title: 'Codeforces', author: 'Codeforces', edition: 'ongoing', unit: 'problems', total: null, pageStart: null, pageEnd: null, role: 'practice', verified: false, source: URL.cf },
    { id: 'o1802', title: 'MIT OCW 18.02SC Multivariable Calculus', author: 'MIT', edition: 'Fall 2010', unit: 'chapters', total: 4, pageStart: null, pageEnd: null, role: 'companion', verified: true, source: URL.o1802, note: 'Four units verified on the OCW syllabus. The plan uses Unit 2 and the double-integral part of Unit 3.' },
    { id: 'clrs', title: 'CLRS, Introduction to Algorithms (selected)', author: 'Cormen et al.', edition: 'your copy', unit: 'chapters', total: null, pageStart: null, pageEnd: null, role: 'primary', verified: false, source: 'https://gateoverflow.in/' },
    { id: 'mano', title: 'Morris Mano, Digital Design', author: 'M. Morris Mano', edition: 'your copy', unit: 'chapters', total: null, pageStart: null, pageEnd: null, role: 'primary', verified: false, source: 'https://gateoverflow.in/' },
    { id: 'coa', title: 'Hamacher or Patterson and Hennessy', author: 'Computer organization', edition: 'your copy', unit: 'chapters', total: null, pageStart: null, pageEnd: null, role: 'primary', verified: false, source: 'https://gateoverflow.in/' },
    { id: 'ostep', title: 'OSTEP, Operating Systems: Three Easy Pieces', author: 'Arpaci-Dusseau', edition: 'free online', unit: 'chapters', total: null, pageStart: null, pageEnd: null, role: 'primary', verified: false, source: 'https://pages.cs.wisc.edu/~remzi/OSTEP/' },
    { id: 'korth', title: 'Korth, Database System Concepts', author: 'Silberschatz, Korth, Sudarshan', edition: 'your copy', unit: 'chapters', total: null, pageStart: null, pageEnd: null, role: 'primary', verified: false, source: 'https://gateoverflow.in/' },
    { id: 'kurose', title: 'Kurose and Ross, Computer Networking', author: 'Kurose and Ross', edition: 'your copy', unit: 'chapters', total: null, pageStart: null, pageEnd: null, role: 'primary', verified: false, source: 'https://gateoverflow.in/' },
    { id: 'sipser', title: 'Sipser or Linz, Theory of Computation', author: 'Sipser or Linz', edition: 'your copy', unit: 'chapters', total: null, pageStart: null, pageEnd: null, role: 'primary', verified: false, source: 'https://gateoverflow.in/' },
    { id: 'aho', title: 'Aho et al., Compilers', author: 'Aho, Lam, Sethi, Ullman', edition: 'your copy', unit: 'chapters', total: null, pageStart: null, pageEnd: null, role: 'primary', verified: false, source: 'https://gateoverflow.in/' },
    { id: 'gateoverflow', title: 'GATE Overflow past questions', author: 'GATE Overflow', edition: 'ongoing', unit: 'chapters', total: null, pageStart: null, pageEnd: null, role: 'practice', verified: false, source: 'https://gateoverflow.in/' },
    { id: 'quantpz', title: 'Quant interview puzzles (Brainstellar, Mosteller, Zhou)', author: 'various', edition: 'your copies', unit: 'chapters', total: null, pageStart: null, pageEnd: null, role: 'practice', verified: false, source: 'https://brainstellar.com/' },
    { id: 'o18650', title: 'MIT OCW 18.650 Statistics for Applications', author: 'MIT', edition: 'Fall 2016', unit: 'lectures', total: 24, pageStart: null, pageEnd: null, role: 'primary', verified: true, source: URL.o18650, note: '24 sessions in 10 topics, verified on the OCW lecture-slide page.' },
    { id: 'islp', title: 'ISLP, An Introduction to Statistical Learning with Python', author: 'James, Witten, Hastie, Tibshirani, Taylor', edition: 'Python edition, 2023 (free PDF)', unit: 'chapters', total: 13, pageStart: null, pageEnd: null, role: 'primary', verified: true, source: URL.islp, note: '13 chapter titles verified on statlearning.com, which also links the free PDF.' },
    { id: 'harris', title: 'Harris, Trading and Exchanges', author: 'Larry Harris', edition: 'Oxford University Press, 2003', unit: 'pages', total: 598, pageStart: 3, pageEnd: 600, role: 'primary', verified: true, source: URL.harris, note: '29 chapters, printed pp 3-600, read from the contents of the Oxford ebook preview.' },
    { id: 'd2l', title: 'Dive into Deep Learning (Basics, chapters 1-8)', author: 'Smola (2nd ed.); Zhang, Lipton, Li, Smola (1st ed.)', edition: '2nd edition, version 2026.12.02 (free online)', unit: 'chapters', total: 8, pageStart: null, pageEnd: null, role: 'companion', verified: true, source: URL.d2l, note: 'Eight Basics chapter titles read from d2l.ai.' }
  ];

  // Word for one row in "X of Y ___ done", and a note shown inside the expanded book where it matters.
  var ROW_WORD = { cses: 'sections', o1801: 'units', o1806: 'units', o1802: 'units', stat110: 'sets', mit6006: 'problem sets', leetcode: 'lists', codeforces: 'sets', clrs: 'topics', mano: 'topics', coa: 'topics', ostep: 'topics', korth: 'topics', kurose: 'topics', sipser: 'topics', aho: 'topics', gateoverflow: 'subjects', quantpz: 'sets', o18650: 'topics' };
  var PAGES_NOTE = 'Chapter pages not checked for your edition: enter yours. The app assumes a size per chapter until you do, so dates for this book are a guess.';
  var TOPIC_NOTE = 'These rows are topics from your plan, not a chapter list read from a book. Match them to the contents of your copy.';
  var CAUTION = {
    rosen: PAGES_NOTE + ' Chapter titles are verified for the 7th edition only.',
    islp: PAGES_NOTE, d2l: PAGES_NOTE,
    clrs: TOPIC_NOTE + ' Chapter numbers differ between the 3rd and 4th editions.', mano: TOPIC_NOTE, coa: TOPIC_NOTE, ostep: TOPIC_NOTE, korth: TOPIC_NOTE, kurose: TOPIC_NOTE, sipser: TOPIC_NOTE, aho: TOPIC_NOTE, quantpz: TOPIC_NOTE,
    gateoverflow: 'One timed past-question set per subject. There is no fixed total, so tick a subject when its set passes.',
    bh: 'The chapter count was not checked: the book is a Google Drive PDF the checker could not read. It is only an optional alternative to Ross.',
    mit6006: 'You track 6 problem sets, but the Spring 2020 OCW page lists 0 to 8. Confirm which list you use and enter the total.',
    leetcode: 'About 150 is your target, matching the NeetCode 150 list; the count was not checked.',
    codeforces: 'Open-ended: there is no total, so tick it when you reach your rating goal.'
  };
  books.forEach(function (b) { b.rowWord = ROW_WORD[b.id] || 'chapters'; b.caution = CAUTION[b.id] || ''; });

  // Book totals that are sums of their items are computed so they cannot drift.
  books.forEach(function (b) {
    if (b.id === 'learncpp' || b.id === 'cses' || b.id === 'o1801' || b.id === 'o1806' || b.id === 'cph' || b.id === 'o18650') {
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
