# 02 Syllabus

Subject -> block -> sections. Block dates and exit tests: [01-roadmap-timeline.md](01-roadmap-timeline.md). Section titles for books are from recent editions; where marked, verify in your edition. Rosen numbers are for the 8th edition (McGraw-Hill, ISBN 978-1-259-67651-2), verified against its contents pages: [09-book-verification.md](09-book-verification.md).

## Exercise selection rules

| Source | Rule |
|---|---|
| Rosen | Exercise numbers differ by edition, so pick by type. Per section: do the first odd exercise of each family (same skill, rising difficulty). Solved fast: skip the rest of that family. Slow or wrong: do the next odd one. Starred exercises in focus families, 20-min cap each. Usually about 1/3 of a section, 10-15 problems. Chapter Review Questions closed-book. Supplementary Exercises as a timed chapter test. |
| MIT OCW Scholar (18.01SC, 18.06SC, 18.02SC) | Every problem set in the unit. Then the unit exam timed and closed-book, before looking at solutions. |
| Stat 110 / B&H | Strategic practice + homework for the chapter, then past exam questions timed. |
| CPH + CSES | Read the chapter, then the matching CSES problems in list order. Stuck rule from [05-study-method.md](05-study-method.md). |
| GATE subjects | Book chapters for concepts, then GATE Overflow PYQs topic-wise, then a timed subject set. |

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

Note: B&H ch 7 (continuous joint distributions, in M6) uses double integrals before M11. Learn just enough from 18.02SC Unit 3 Part A when you reach it, or do the discrete parts of ch 7 first and revisit the continuous parts after M11.

## Linear algebra (from scratch)

| Block | Strang chapters (5th ed titles; verify in your edition) | 18.06SC |
|---|---|---|
| M7 | 1 Introduction to vectors, 2 Solving linear equations, 3 Vector spaces and subspaces, 4 Orthogonality | Unit I Ax = b and the Four Subspaces; start of Unit II (projections, least squares) |
| M8 | 5 Determinants, 6 Eigenvalues and eigenvectors, 7 The singular value decomposition | Rest of Unit II (determinants, eigenvalues); Unit III Positive Definite Matrices and Applications (symmetric and positive definite matrices, SVD) |

Watch 3Blue1Brown "Essence of Linear Algebra" in week 1 of M7 if vectors feel abstract (optional).

## Probability and statistics

| Block | Source | Chapters (B&H 2nd ed; verify in your edition) |
|---|---|---|
| M5 | B&H + Stat 110 lectures | 1 Probability and counting, 2 Conditional probability, 3 Random variables and their distributions, 4 Expectation (indicators, linearity) |
| M6 | B&H + Stat 110 | 5 Continuous random variables, 6 Moments, 7 Joint distributions |
| M9 | B&H + Stat 110 | 8 Transformations, 9 Conditional expectation, 10 Inequalities and limit theorems |
| M12 | Brainstellar, Mosteller | Brainstellar Easy then Medium and Probability albums; Mosteller, 30 problems unaided |
| M14 (wk 1-3) | Zhou | Brain teaser and probability chapters (verify chapter titles in your edition). Entry: M12 exit test passed |
| M14 (wk 4-5) | Brainstellar, Zetamac | Hard problems, solved aloud as in an interview; timed mental maths to >=40 |
| Year 3 | MIT 18.650 | Estimation, hypothesis tests, regression |
| Year 2-3 | ISLP | Linear regression, classification, resampling, regularisation chapters |

## Programming and CP

| Block | Reading | Practice |
|---|---|---|
| P1 | learncpp (numbering as of 19 Dec 2026): ch 0-2, 4-8 (skim what C already covers; std::string is in ch 5), ch 12 References and Pointers, ch 16 std::vector, ch 17 std::array | CSES Introductory, first 10 |
| P2 | CPH ch 1 Introduction, 2 Time complexity, 3 Sorting, 4 Data structures | Rest of CSES Introductory; CSES Sorting and Searching first 10; CF Div 4/3 weekly |
| P3 | CPH ch 5 Complete search, 6 Greedy, 3.3 Binary search, 8.1 Two pointers, 9.1 Static array queries (prefix sums) | CSES Sorting and Searching to ~20; CF weekly |
| P4 | CPH 5.3 Backtracking (revisit), ch 7 Dynamic programming | CSES Dynamic Programming, 8 |
| P5 | CPH ch 11 Basics of graphs, 12 Graph traversal, 13 Shortest paths; ch 21 Number theory | CSES Graph Algorithms 10, CSES Mathematics 6; AtCoder ABC weekly |
| P6 | Wk 1-7: CLRS selected: asymptotics, recurrences, sorting, heaps, DP, greedy, graph algorithms (chapter numbers differ between 3rd and 4th ed; verify). Wk 11-14: CPH ch 14 Tree algorithms, 15 Spanning trees (union-find), 9.2-9.3 BIT and segment tree | Wk 8-10: GATE PYQs, Programming and DS, Algorithms. Wk 11-14: CF Div 2 |
| P7 | learncpp/cppreference as needed | Project 1 MVP (scope below) |
| P8 | Morris Mano (digital logic) | GATE PYQs |
| P9 | Hamacher or Patterson and Hennessy (COA) | GATE PYQs |
| P10 | NeetCode 150 (only patterns you miss); learncpp for C++ questions | 8 timed OA-style sets (CF Div 2 virtuals); 4 mock interviews |
| P11 | Wk 1-5: OSTEP. Wk 6-7: cppreference std::thread, std::atomic | GATE OS PYQs; Project 1 v2 |
| P12 | Wk 1-4: Korth (DBMS). Wk 5-9: Kurose and Ross (networks) | GATE PYQs |
| P13 | Own error log | 8 full mocks (2 per week), each reviewed the next day |

Project 1 MVP scope (P7, 6 weeks, single-threaded): C++ limit order book and matching engine; price-time priority; add/cancel/modify; unit tests; replay of a synthetic order stream; latency benchmark (median and p99); README with what you measured and optimised. Ship at the block end even if rough: it must be public before HFT28 postings open.

Project 1 v2 (last 2 weeks of P11, after OS concurrency): feed thread and matching thread over a lock-free single-producer single-consumer queue; benchmark again and add the numbers to the README.

## Other GATE subjects

| Block | Subject | Topics |
|---|---|---|
| M13 | TOC (Sipser or Linz) | Regular languages, context-free languages, Turing machines, undecidability |
| M15 | Compilers (Aho et al.) | Lexical analysis, parsing (LL, LR), syntax-directed translation, runtime environments, intermediate code, local optimisation, data flow |
| M16 | Revision | Before the sem 5 end-sems (slack): first pass, mixed timed PYQ sets in every GATE subject. Wk 1-3: second pass, engineering maths, DM, TOC, compilers. Wk 4: General Aptitude and weak topics |
| Sundays from 3 Sep 2028, M16, P13 | General Aptitude (15 marks) | One timed GA section from a past paper per week (45 min); GA in every full mock. Target >=11/15 |

## Target counts

| Item | End Y1 (Aug 2027) min / ambitious | End Y2 (Aug 2028) min / ambitious |
|---|---|---|
| CSES solved | 60 / 100 | 150 / 200 |
| CSES cumulative by block end (min path) | P1 10, P2 34, P3 44, P4 52, P5 68 | |
| Rosen per section | 10-15 problems (family rule) | |
| OCW units | All problem sets + timed unit exam | |
| Stat 110 per chapter | Strategic practice + HW + exam questions | |

Other milestone numbers: [06-milestones-reviews-decisions.md](06-milestones-reviews-decisions.md).

## Block exit test format

| Subject | Format | Pass |
|---|---|---|
| Rosen chapter | Supplementary Exercises, timed, closed-book, unseen | >=70% and mastery >=9/12 |
| OCW unit | Unit exam, 1 h (final 3 h), closed-book | >=70% |
| Probability | Stat 110 past exam questions, timed | >=70% (M5), >=65% (M6, M9) |
| CP | Unseen problems at block level, timed | As listed in 01 |
| GATE subject | PYQ set, timed, unseen years | >=70% |
| GATE revision (M16) | Mixed PYQ sets, timed | >=75% |

Fail: follow the mastery rule in [05-study-method.md](05-study-method.md).

## Chapters you need, book by book (whole degree)

The Syllabus view has three levels for every subject: book, then one row per real chapter (its own number and name, never a range like "ch 2-4"), then the chapter's topics (sections). Each chapter shows priority, goals and the month it is scheduled at your pace. Topics come from the contents pages listed in [09](09-book-verification.md); a section list that could not be read is flagged unverified and left for you to fill in. A chapter's progress is its topics ticked or its pages read, whichever is higher, and everything starts at zero. GATE CS has its own section in the Syllabus: the official GATE 2027 subjects and topics, each showing the chapters where you study it (ticking a topic in a book counts for GATE too). Counts are the chapters the plan needs; "not needed" are optional chapters it skips (reason in the app). Priority: Essential, Stretch, Optional. Goals: GATE, Quant, AI/ML, SWE.

| Book | Chapters needed | Essential | Stretch | Optional | Not needed | Topics (sections) | Scheduled in |
|---|---|---|---|---|---|---|---|
| Discrete Mathematics and Its Applications | 14 chapters | 10 | 4 | 0 | 0 | 79 | M1, M4, M10, M-extra |
| A First Course in Probability | 9 chapters | 8 | 1 | 0 | 1 | 63 | M5, M6, M9 |
| Linear Algebra and Its Applications | 8 chapters | 6 | 1 | 1 | 0 | 42 | M7, M8, M-extra |
| MIT OCW 18.01SC Single Variable Calculus | 5 units | 4 | 1 | 0 | 0 | 17 | M2, M3, M6 |
| MIT OCW 18.06SC Linear Algebra | 3 units | 2 | 1 | 0 | 0 | 38 | M7, M8 |
| MIT OCW 18.02SC Multivariable Calculus | 2 units | 1 | 1 | 0 | 2 | 8 | M11 |
| Competitive Programmer's Handbook | 27 chapters | 20 | 7 | 0 | 3 | 108 | P2, P3, P4, P6, P5, P-extra |
| CSES Problem Set (first 10 sections) | 9 sections | 7 | 2 | 0 | 1 | 242 | P1, P2, P4, P5, P6, P-extra |
| learncpp.com | 20 chapters | 11 | 9 | 0 | 11 | 238 | P1, P7 |
| Harvard Stat 110 | 34 lectures | 0 | 0 | 34 | 0 | 0 | M5 |
| MIT 6.006 Introduction to Algorithms | 8 problem sets | 8 | 0 | 0 | 1 | 0 | P6 |
| LeetCode interview problems (NeetCode 150) | 18 patterns | 0 | 18 | 0 | 0 | 150 | P10 |
| Codeforces | 1 goals | 1 | 0 | 0 | 0 | 0 | P10 |
| CLRS, Introduction to Algorithms (selected) | 18 chapters | 14 | 4 | 0 | 1 | 74 | P6 |
| Morris Mano, Digital Design | 7 chapters | 6 | 1 | 0 | 0 | 61 | P8 |
| Hamacher, Computer Organization and Embedded Systems | 7 chapters | 6 | 1 | 0 | 0 | unverified | P9 |
| OSTEP, Operating Systems: Three Easy Pieces | 31 chapters | 22 | 9 | 0 | 1 | 204 | P11 |
| Korth, Database System Concepts | 11 chapters | 10 | 1 | 0 | 1 | 90 (some unverified) | P12 |
| Kurose and Ross, Computer Networking | 6 chapters | 6 | 0 | 0 | 0 | 41 | P12 |
| Sipser, Introduction to the Theory of Computation | 6 chapters | 5 | 1 | 0 | 0 | 20 | M13 |
| Aho et al., Compilers (the Dragon Book) | 6 chapters | 6 | 0 | 0 | 0 | unverified | M15 |
| GATE Overflow past questions | 12 subjects | 12 | 0 | 0 | 0 | unverified | P6, M10, M11, M13, M15, P8, P9, P11, P12, M16 |
| Quant interview puzzles (Brainstellar, Mosteller, Zhou) | 4 sets | 4 | 0 | 0 | 0 | unverified | M12, M14 |
| MIT OCW 18.650 Statistics for Applications | 10 topics | 6 | 4 | 0 | 0 | 24 | M17 |
| ISLP, An Introduction to Statistical Learning with Python | 12 chapters | 8 | 3 | 1 | 1 | 61 (some unverified) | M18 |
| Harris, Trading and Exchanges | 15 chapters | 4 | 8 | 3 | 14 | unverified | M19 |
| Dive into Deep Learning (Basics, chapters 1-8) | 8 chapters | 0 | 4 | 4 | 0 | 54 | M20 |
| Introduction to Probability | 0 chapters | 0 | 0 | 0 | 10 | 0 |  |

Total: 311 chapter rows the plan needs across 28 books and sets, with 1614 topics. Rows with block id `M-extra` or `P-extra` run in the extras slot before the GATE revision blocks.

## After GATE 2029

| Block | Sections | Notes |
|---|---|---|
| M17 | MIT 18.650: introduction, parametric inference, maximum likelihood, method of moments, hypothesis testing, goodness of fit, regression, Bayesian statistics, PCA, generalized linear models (24 sessions in 10 topics) | Essential: introduction, inference, MLE, testing, regression, PCA. Goals: Quant, AI/ML |
| M18 | ISLP ch 1-13 (Python edition). Essential: 1-6, 8, 12. Stretch: 7, 9, 10. Optional: 13. Skipped: 11 Survival Analysis | Run every Python lab. Goals: AI/ML, Quant |
| M19 | Harris, Trading and Exchanges. Essential: ch 4, 5, 6, 14. Stretch: 1, 2, 3, 10, 11, 13, 19, 21 | Ties to your Project 1 order book. Goal: Quant |
| M20 | d2l.ai Basics ch 2, 3, 4, 6 (stretch); ch 1, 5, 7, 8 optional | Optional block: dropped first when time is short. ISLP ch 10 already gives a first look at deep learning. Goal: AI/ML |
| M21 | GATE 2030 attempt 2 prep (conditional) | Decide by Aug 2029. Skip if the GATE 2029 result is good enough |
| P14 | Project 2 or open-source contributions | Public repo or merged pull requests |
| P15 | Interview prep for full-time recruiting (Aug-Oct 2029) | Timed OA sets, mock interviews |
