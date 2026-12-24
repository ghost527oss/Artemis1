# 02 Syllabus

Subject -> block -> sections. Block dates and exit tests: [01-roadmap-timeline.md](01-roadmap-timeline.md). Section titles for books are from recent editions; where marked, verify in your edition. Rosen numbers are for the 8th edition (McGraw-Hill, ISBN 978-1-259-67651-2), verified against its contents pages: [09-book-verification.md](09-book-verification.md).

## Exercise selection rules

| Source | Rule |
|---|---|
| Rosen | Exercise numbers differ by edition, so pick by type. Per section: do the first odd exercise of each family (same skill, rising difficulty). Solved fast: skip the rest of that family. Slow or wrong: do the next odd one. Starred exercises in focus families, 20-min cap each. Usually about 1/3 of a section, 10-15 problems. Chapter Review Questions closed-book. Supplementary Exercises as a timed chapter test. |
| MIT OCW Scholar (18.01SC, 18.06SC, 18.02SC) | Every problem set in the unit. Then the unit exam timed and closed-book, before looking at solutions. |
| Ross (probability) | Self-test problems and exercises for the chapter, then a timed set. Stat 110 strategic practice sets are optional free extra problems. |
| CPH + CSES | Read the chapter, then the matching CSES problems in list order. Stuck rule from [05-study-method.md](05-study-method.md). |
| GATE subjects | PW lectures for concepts, then GATE Overflow PYQs topic-wise, then a timed subject set (the exit test). |
| 18.650 + Wasserman | Each week: the 18.650 sessions, the paired Wasserman chapter and its exercises, then the 18.650 problem set. The 18.650 hours include the Wasserman work, so the pace engine counts them once. |

## Discrete maths (Rosen, 8th edition)

| Block | Sections | Focus families |
|---|---|---|
| M1 | Week 1: 1.1-1.5 recap, cold pre-test only. Then 1.6 Rules of inference, 1.7 Introduction to proofs, 1.8 Proof methods and strategy | Direct proof, contraposition, contradiction, cases, existence/uniqueness |
| M4 | 2.1 Sets, 2.2 Set operations, 2.3 Functions, 2.4 Sequences and summations; 5.1 Mathematical induction, 5.2 Strong induction and well-ordering, 5.3 Recursive definitions and structural induction; 6.1 Basics of counting, 6.2 Pigeonhole principle, 6.3 Permutations and combinations, 6.4 Binomial coefficients and identities, 6.5 Generalized permutations and combinations | Induction proofs, sum formulas, counting with and without repetition, pigeonhole |
| M10 | 8.1 Applications of recurrence relations, 8.2 Solving linear recurrence relations, 8.4 Generating functions, 8.5 Inclusion-exclusion; 9.1 Relations and their properties, 9.5 Equivalence relations, 9.6 Partial orderings (incl. lattices); 10.1-10.8 Graphs (connectivity, Euler and Hamilton paths, planarity, colouring); 11.1 Introduction to trees; groups, monoids, semigroups from Applied Discrete Structures (below) | GATE PYQ topics |

M4 is 12 sections in 6 weeks: about 2 per week.

Rosen 8th is 942 printed pages in 13 chapters (ch 1 pp 1-120, ch 2 pp 121-200, ch 3 pp 201-250, ch 4 pp 251-330, ch 5 pp 331-404, ch 6 pp 405-468, ch 7 pp 469-526, ch 8 pp 527-598, ch 9 pp 599-672, ch 10 pp 673-780, ch 11 pp 781-846, ch 12 pp 847-884, ch 13 pp 885-942). The section numbers and titles are the same as in the 7th edition (US).

### Groups and monoids (not in Rosen 8th)

The GATE topic "Monoids, Groups" is not in the printed 8th edition of Rosen. Use the free Applied Discrete Structures (Doerr and Levasseur, [discretemath.org](https://discretemath.org/)), in M10:

| Chapter | Sections | Tag |
|---|---|---|
| 11 Algebraic Structures | 11.1 Operations, 11.2 Algebraic Systems (monoids, groups), 11.3 Some General Properties of Groups, 11.5 Subsystems (subgroups) | Essential |
| 11 Algebraic Structures | 11.4 GCD and the integers modulo n, 11.6 Direct products, 11.7 Isomorphisms | Stretch |
| 15 Group Theory and Applications | 15.1 Cyclic Groups, 15.2 Cosets and Factor Groups (Lagrange) | Essential |
| 15 Group Theory and Applications | 15.3 Permutation Groups | Stretch |
| 15 Group Theory and Applications | 15.4 Normal subgroups and homomorphisms, 15.5 Coding theory | Optional, skipped |

Then GATE Overflow group-theory past questions topic-wise. A semigroup is a monoid without the identity: the book has no section on it.

## Calculus (from scratch)

Prerequisite: high-school algebra and trigonometry (18.01SC states this). In week 1 of M2, take a cold pre-test with Unit 1 Problem Set 1; fix algebra/trig gaps from your school textbook, no new source.

| Block | 18.01SC unit | Parts |
|---|---|---|
| M2 | Unit 1 Differentiation | A Definition and basic rules; B Implicit differentiation and inverse functions; Exam 1 |
| M2 | Unit 2 Applications of Differentiation | A Approximation and curve sketching; B Optimization, related rates, Newton's method; C Mean value theorem, antiderivatives, differential equations; Exam 2 |
| M3 | Unit 3 The Definite Integral and its Applications | A Definite integral and first fundamental theorem; B Second fundamental theorem, areas, volumes; C Average value, probability, numerical integration; Exam 3 |
| M3 | Unit 4 Techniques of Integration | A Trig powers, trig substitution, completing the square; B Partial fractions, integration by parts, arc length, surface area; C Parametric equations and polar coordinates; Exam 4 |
| M6 (first 2 wk) | Unit 5 Exploring the Infinite | A L'Hospital's rule and improper integrals; B Taylor series; final exam (3 h) |
| M11 (first 2 wk) | 18.02SC Unit 2 Partial Derivatives; Unit 3 Part A double integrals | Partial derivatives, gradient, Lagrange multipliers, double integrals only. Skip line/surface integrals. Then 2 wk of GATE engineering maths PYQs. |

Note: Ross ch 6 (jointly distributed random variables, in M6) uses double integrals before M11. Learn just enough from 18.02SC Unit 3 Part A when you reach it, or do the discrete parts of ch 6 first and revisit the continuous parts after M11.

## Linear algebra (from scratch)

| Block | Strang, Linear Algebra and Its Applications, 4th ed. | 18.06SC (the lectures) |
|---|---|---|
| M7 | 1 Matrices and Gaussian Elimination, 2 Vector Spaces, 3 Orthogonality, 4 Determinants | Unit I Ax = b and the Four Subspaces; start of Unit II (projections, least squares) |
| M8 | 5 Eigenvalues and Eigenvectors, 6 Positive Definite Matrices, 7 Computations with Matrices | Rest of Unit II (determinants, eigenvalues); Unit III Positive Definite Matrices and Applications (symmetric and positive definite matrices, SVD) |

Watch 3Blue1Brown "Essence of Linear Algebra" in week 1 of M7 if vectors feel abstract (optional).

## Probability and statistics

| Block | Source | Chapters (Ross, A First Course in Probability, 10th ed.) |
|---|---|---|
| M5 | Ross; Stat 110 lectures optional | 1 Combinatorial Analysis, 2 Axioms of Probability, 3 Conditional Probability and Independence, 4 Random Variables |
| M6 | Ross; Stat 110 optional | 5 Continuous Random Variables, 6 Jointly Distributed Random Variables |
| M9 | Ross; Stat 110 optional | 7 Properties of Expectation, 8 Limit Theorems, 9 Additional Topics in Probability |
| M12 | Brainstellar, Mosteller | Brainstellar Easy then Medium and Probability albums; Mosteller, 30 problems unaided |
| M14 (wk 1-3) | Zhou | Brain teaser and probability chapters (verify chapter titles in your edition). Entry: M12 exit test passed |
| M14 (wk 4-5) | Brainstellar, Zetamac | Hard problems, solved aloud as in an interview; timed mental maths to >=40 |
| M17 (after GATE) | MIT 18.650 + Wasserman, All of Statistics | Estimation, hypothesis tests, regression (see below) |

## Programming and CP

| Block | Reading | Practice |
|---|---|---|
| P1 | learncpp (numbering as of 19 Dec 2026): ch 0-2, 4-8 (skim what C already covers; std::string is in ch 5), ch 12 References and Pointers, ch 16 std::vector, ch 17 std::array | CSES Introductory, first 10 |
| P2 | CPH ch 1 Introduction, 2 Time complexity, 3 Sorting, 4 Data structures | Rest of CSES Introductory; CSES Sorting and Searching first 10; CF Div 4/3 weekly |
| P3 | CPH ch 5 Complete search, 6 Greedy, 3.3 Binary search, 8.1 Two pointers, 9.1 Static array queries (prefix sums) | CSES Sorting and Searching to ~20; CF weekly |
| P4 | CPH 5.3 Backtracking (revisit), ch 7 Dynamic programming | CSES Dynamic Programming, 8 |
| P5 | CPH ch 11 Basics of graphs, 12 Graph traversal, 13 Shortest paths; ch 21 Number theory | CSES Graph Algorithms 10, CSES Mathematics 6; AtCoder ABC weekly |
| P16 | Kaggle Learn: Pandas (about 11 h); Intro to Machine Learning and Intermediate Machine Learning (about 5 h and 6 h); scikit-learn user guide: logistic regression (1.1.11), gradient-boosted trees (1.11.1), cross validation of time series data (3.1.2.6) | Logistic regression and gradient boosting fitted with TimeSeriesSplit on a public dataset, one-page write-up. About 33 h with the exit test; every hour is an estimate |
| P6 | Wk 1-7: PW lectures (Programming and DS, Algorithms): asymptotics, recurrences, sorting, heaps, DP, greedy, graph algorithms. Wk 11-14: CPH ch 14 Tree algorithms, 15 Spanning trees (union-find), 9.2-9.3 BIT and segment tree | Wk 8-10: GATE PYQs, Programming and DS, Algorithms. Wk 11-14: CF Div 2 |
| P8 | PW lectures (Digital Logic) | GATE PYQs |
| P9 | PW lectures (Computer Organization and Architecture) | GATE PYQs |
| P10 | NeetCode 150 (Optional by default: only the patterns you miss; promote one to Essential in the Syllabus when a mock shows a gap); learncpp for C++ questions | 8 timed OA-style sets (CF Div 2 virtuals, about 2.5 h each); 4 mock interviews (about 1 h each). Both are tracked rows: about 27 h with the exit test, estimates |
| P11 | Wk 1-5: PW lectures (Operating System) | GATE OS PYQs |
| P12 | Wk 1-4: PW lectures (Databases). Wk 5-9: PW lectures (Computer Networks) | GATE PYQs |
| P13 | Own error log | 8 full mocks (2 per week), each reviewed the next day |

The order-book project is not a study block. Its stages, deliverables and checklists are in [11-projects.md](11-projects.md) and the Projects view. The learncpp chapters 9 to 18 it needs stay in the Books view, but their hours count as project hours.

## Other GATE subjects

| Block | Subject | Topics |
|---|---|---|
| M13 | TOC (PW lectures) | Regular languages, context-free languages, Turing machines, undecidability |
| M15 | Compilers (PW lectures) | Lexical analysis, parsing (LL, LR), syntax-directed translation, runtime environments, intermediate code, local optimisation, data flow |
| M16 | Revision | Before the final window (slack): first pass, mixed timed PYQ sets in every GATE subject. Wk 1-3: second pass, engineering maths, DM, TOC, compilers. Wk 4: General Aptitude and weak topics |
| Sundays from 2 Sep 2029 (3 Sep 2028 if GATE 2029 is the main attempt), M16, P13 | General Aptitude (15 marks) | One timed GA section from a past paper per week (45 min); GA in every full mock. Target >=11/15 |

## Companion resources: counted once

A resource with the role "companion" (books.js) tracks your progress but adds no study hours of its own, because the primary book or course already covers the same topics and counting both counted the work twice. The exceptions are its problem sets and unit exams, which stay as exit-test time, and a companion that is the only source of a GATE or plan topic, which keeps its hours.

| Resource | Role | Hours in the plan | Why |
|---|---|---|---|
| Strang, Linear Algebra and Its Applications | primary | all its reading and exercises (about 153 h in "all tags") | The linear algebra book. |
| MIT 18.06SC | companion to Strang | 3 h per unit (unit exam, its review and the unit's problem sets); the lectures add none. 160 h removed in "all tags" except 9 h kept (151 h removed; 114 h at essential only) | Same topics as Strang ch 1-6. The block exit test (3 h) is separate. |
| Ross | primary | all | The probability book. |
| Harvard Stat 110 | optional companion to Ross | none (85 h removed, "all tags" only) | Same topics as Ross ch 1-9. Free lectures if Ross feels dry; its strategic practice sets are free extra problems. Every lecture is Optional and the book stays collapsed in the Syllabus. It adds no exit-test time because Ross self-test problems are the exit tests. |
| Applied Discrete Structures ch 11 and 15 | companion, only source | kept (16 h) | Only source for monoids and groups; Rosen 8th has none. |
| MIT 18.02SC units 2 and 3 Part A | companion, only source | kept (the block runs on its planned weeks) | Only source for multivariable calculus. |
| Wasserman | companion to 18.650 | none of its own (already inside the 18.650 hours) | A tracked row; its work is counted once, in 18.650. |

The kept 3 h per 18.06SC unit is an assumption (about 1 h exam, 1 h exam review, 1 h for the unit's problem sets).

## Target counts

| Item | End Y1 (Aug 2027) min / ambitious | End Y2 (Aug 2028) min / ambitious |
|---|---|---|
| CSES solved | 60 / 100 | 150 / 200 |
| CSES cumulative by block end (min path) | P1 10, P2 34, P3 44, P4 52, P5 68 | |
| Rosen per section | 10-15 problems (family rule) | |
| OCW units | All problem sets + timed unit exam | |
| Ross per chapter | Self-test problems + exercises, timed | |

Other milestone numbers: [06-milestones-reviews-decisions.md](06-milestones-reviews-decisions.md).

## Block exit test format

| Subject | Format | Pass |
|---|---|---|
| Rosen chapter | Supplementary Exercises, timed, closed-book, unseen | >=70% and mastery >=9/12 |
| OCW unit | Unit exam, 1 h (final 3 h), closed-book | >=70% |
| Probability | Ross chapter self-test problems and exercises, timed | >=70% (M5), >=65% (M6, M9) |
| CP | Unseen problems at block level, timed | As listed in 01 |
| GATE subject | PYQ set, timed, unseen years | >=70% |
| GATE revision (M16) | Mixed PYQ sets, timed | >=75% |

Fail: follow the mastery rule in [05-study-method.md](05-study-method.md).

## Chapters you need, book by book (whole degree)

The Syllabus view has three levels for every subject: book, then one row per real chapter (its own number and name, never a range like "ch 2-4"), then the chapter's topics (sections). Each chapter shows priority, goals and the month it is scheduled at your pace. Topics come from the contents pages listed in [09](09-book-verification.md); a section list that could not be read is flagged unverified and left for you to fill in. A chapter's progress is its topics ticked or its pages read, whichever is higher, and everything starts at zero. GATE CS has its own section in the Syllabus: the official GATE 2027 subjects and topics, each showing the chapters where you study it (ticking a topic in a book counts for GATE too). Counts are the chapters the plan needs; "not needed" are optional chapters it skips (reason in the app). Priority: Essential, Stretch, Optional. Goals: GATE, Quant, AI/ML, SWE.

| Book | Chapters needed | Essential | Stretch | Optional | Not needed | Topics (sections) | Scheduled in |
|---|---|---|---|---|---|---|---|
| Discrete Mathematics and Its Applications | 13 chapters | 10 | 3 | 0 | 0 | 70 | M1, M4, M10 |
| Applied Discrete Structures (groups and monoids) | 2 chapters | 2 | 0 | 0 | 0 | 10 | M10 |
| A First Course in Probability | 9 chapters | 8 | 1 | 0 | 1 | 56 | M5, M6, M9 |
| Linear Algebra and Its Applications | 8 chapters | 6 | 1 | 1 | 0 | 39 | M7, M8, M-extra |
| MIT OCW 18.01SC Single Variable Calculus | 5 units | 4 | 1 | 0 | 0 | 16 | M2, M3, M6 |
| MIT OCW 18.06SC Linear Algebra | 3 units | 2 | 1 | 0 | 0 | 35 | M7, M8 |
| MIT OCW 18.02SC Multivariable Calculus | 2 units | 1 | 1 | 0 | 2 | 6 | M11 |
| Competitive Programmer's Handbook | 27 chapters | 20 | 7 | 0 | 3 | 108 | P2, P3, P4, P6, P5, P-extra |
| CSES Problem Set (first 10 sections) | 9 sections | 7 | 2 | 0 | 1 | 242 | P1, P2, P4, P5, P6, P-extra |
| learncpp.com | 20 chapters | 11 | 9 | 0 | 11 | 238 | P1, Projects |
| Kaggle Learn: Pandas and machine learning courses | 3 courses | 3 | 0 | 0 | 0 | unverified | P16 |
| scikit-learn user guide (three sections) | 3 sections | 3 | 0 | 0 | 0 | 6 | P16 |
| Harvard Stat 110 | 34 lectures | 0 | 0 | 34 | 0 | 0 | M5 |
| MIT 6.006 Introduction to Algorithms | 8 problem sets | 8 | 0 | 0 | 1 | 0 | P6 |
| LeetCode interview problems (NeetCode 150) | 18 patterns | 0 | 0 | 18 | 0 | 150 | P10 |
| Interview sprint (timed sets and mock interviews) | 2 items | 2 | 0 | 0 | 0 | 0 | P10 |
| Codeforces | 1 goals | 1 | 0 | 0 | 0 | 0 | P10 |
| PW lectures (Physics Wallah GATE CS) | 10 subjects | 10 | 0 | 0 | 0 | 52 | P8, P9, P6, M13, M15, P11, P12, M16 |
| GATE Overflow past questions | 12 subjects | 12 | 0 | 0 | 0 | unverified | P6, M10, M11, M13, M15, P8, P9, P11, P12, M16 |
| Quant interview puzzles (Brainstellar, Mosteller, Zhou) | 4 sets | 4 | 0 | 0 | 0 | unverified | M12, M14 |
| MIT OCW 18.650 Statistics for Applications | 10 topics | 6 | 4 | 0 | 0 | 24 | M17 |
| All of Statistics: A Concise Course in Statistical Inference | 12 chapters | 4 | 3 | 5 | 12 | unverified | M17 |

Total: 215 chapter rows the plan needs across 22 books and sets, with 1052 topics. Rows with block id `M-extra` or `P-extra` run in the extras slot before the GATE revision blocks.

## GATE subjects: PW lectures

Each GATE subject has one study source: PW lectures (Physics Wallah GATE CS), one row per subject in the app: Digital Logic, Computer Organization and Architecture, Programming and Data Structures, Algorithms, Theory of Computation, Compiler Design, Operating System, Databases, Computer Networks, and General Aptitude. The topics of each row are the official GATE 2027 CS topics for that subject (all 52 of them, from [the organizing institute's syllabus](https://gate2027.iitm.ac.in/exam_papers_and_syllabus)); the PW lecture list itself is not verified (PW content is paid and its playlist structure was not checked), and the app assumes no lecture count.

- Engineering Mathematics has no PW row. Each of its 15 official topics already maps to Rosen, Applied Discrete Structures (groups and monoids), Ross, Strang or 18.01SC, and keeps that mapping.
- GATE Overflow past questions stay as the question source and the exit test of every subject.
- Progress is by topics ticked. Enter your number of lectures per subject in the app (Syllabus, PW lectures, the subject row). Until you do, the pace engine uses the block's planned weeks; after, that subject's part of the block shrinks as you tick topics and log lectures.
- Every official topic still maps to at least one source: "PW lectures: <subject>" or a book chapter (the GATE view in the Syllabus, `tests/chapters.test.js`).
- Books removed in this version: CLRS, Morris Mano, Hamacher (COA), OSTEP, Korth, Kurose and Ross, Sipser, Aho, ISLP, Dive into Deep Learning (d2l.ai), Harris, Trading and Exchanges. Blocks M18 (ML depth), M19 (market microstructure) and M20 (deep learning basics) are removed with them. Your saved ticks, logs and notes for them are archived, not deleted (docs/09).

## Statistics: 18.650 with Wasserman

MIT 18.650 Statistics for Applications (Fall 2016) is unchanged: 24 sessions in 10 topics, block M17. Its OCW page lists 11 problem sets, no solutions and no exams, so the plan does the problem sets and times itself on questions from them and from the Wasserman exercises; there is no exam to sit.

The statistics book is Larry Wasserman, All of Statistics: A Concise Course in Statistical Inference (Springer Texts in Statistics, 2004; eBook ISBN 978-0-387-21736-9, DOI 10.1007/978-0-387-21736-9). It is not free legally: buy it or borrow it from a library. Chapter titles and printed pages come from the Springer chapter records (docs/09). The model: the 18.650 sessions are the lectures and are the only thing the pace engine counts (4 h per session, problem sets included); the Wasserman chapters are reading and exercises done inside those hours, so they are tracked in the Syllabus but never counted twice.

| Ch | Title | Pages | Status | Pairs with (18.650) or reason |
|---|---|---|---|---|
| 1 | Probability | 3-17 | Not needed | Covered by Ross ch 1-3 |
| 2 | Random Variables | 19-46 | Not needed | Covered by Ross ch 4-6 |
| 3 | Expectation | 48-61 | Not needed | Covered by Ross ch 4 and 7 |
| 4 | Inequalities | 63-69 | Not needed | Covered by Ross ch 8 |
| 5 | Convergence of Random Variables | 71-84 | Stretch | Introduction and parametric inference: the language of estimators and the CLT |
| 6 | Models, Statistical Inference and Learning | 87-96 | Essential | Introduction and parametric inference |
| 7 | Estimating the CDF and Statistical Functionals | 97-105 | Stretch | Goodness of fit |
| 8 | The Bootstrap | 107-118 | Optional | Not one of the ten 18.650 topics; useful for standard errors on real data |
| 9 | Parametric Inference | 119-148 | Essential | Maximum likelihood and method of moments |
| 10 | Hypothesis Testing and p-values | 149-173 | Essential | Hypothesis testing and goodness of fit |
| 11 | Bayesian Inference | 175-192 | Stretch | Bayesian statistics |
| 12 | Statistical Decision Theory | 193-205 | Optional | Beyond 18.650; read after the Bayesian chapter if you want the theory |
| 13 | Linear and Logistic Regression | 209-229 | Essential | Regression and the logistic part of generalized linear models |
| 14 | Multivariate Models | 231-238 | Optional | Not one of the ten 18.650 topics |
| 15 | Inference About Independence | 239-249 | Not needed | Beyond the ten 18.650 topics |
| 16 | Causal Inference | 251-262 | Not needed | Not in 18.650 or your goals |
| 17 | Directed Graphs and Conditional Independence | 263-279 | Not needed | Graphical models are not in 18.650 or your goals |
| 18 | Undirected Graphs | 281-289 | Not needed | Same as ch 17 |
| 19 | Log-Linear Models | 291-301 | Optional | Close to the Poisson regression in the 18.650 GLM lecture, but not needed |
| 20 | Nonparametric Curve Estimation | 303-326 | Not needed | Beyond 18.650 |
| 21 | Smoothing Using Orthogonal Functions | 327-348 | Not needed | Beyond 18.650 |
| 22 | Classification | 349-379 | Optional | A short introduction to classifiers for ML context; not in 18.650 |
| 23 | Probability Redux: Stochastic Processes | 381-401 | Not needed | Markov chains and the Poisson process are in Ross ch 9 |
| 24 | Simulation Methods | 403-433 | Not needed | Simulation and MCMC are not in 18.650 or your goals |

18.650 has no matching Wasserman chapter for PCA or Poisson regression. The section titles inside each chapter were not read, so the app marks the topics unverified and lets you add your own.

## After the GATE content (statistics and interview prep)

| Block | Sections | Notes |
|---|---|---|
| M17 | MIT 18.650: introduction, parametric inference, maximum likelihood, method of moments, hypothesis testing, goodness of fit, regression, Bayesian statistics, PCA, generalized linear models (24 sessions in 10 topics), with the Wasserman chapters above as reading and exercises | Essential: introduction, inference, MLE, testing, regression, PCA. Goals: Quant, AI/ML |
| M21 | GATE 2030 weak-topic repair from your GATE 2029 error log, then mixed PYQ sets and full mocks | Folded into M16 (the final revision, 21 Dec 2029 to 17 Jan 2030) while GATE 2030 is the main attempt. It is a separate conditional block only if you choose GATE 2029 as the main attempt |
| P15 | Interview prep for full-time recruiting (Aug-Oct 2029) | Timed OA sets, mock interviews |
