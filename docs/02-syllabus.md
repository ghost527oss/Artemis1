# 02 Syllabus

Subject -> block -> sections. Block dates and exit tests: [01-roadmap-timeline.md](01-roadmap-timeline.md). Section titles for books are from recent editions; where marked, verify in your edition.

## Exercise selection rules

| Source | Rule |
|---|---|
| Rosen | Exercise numbers differ by edition, so pick by type. Per section: do the first odd exercise of each family (same skill, rising difficulty). Solved fast: skip the rest of that family. Slow or wrong: do the next odd one. Starred exercises in focus families, 20-min cap each. Usually about 1/3 of a section, 10-15 problems. Chapter Review Questions closed-book. Supplementary Exercises as a timed chapter test. |
| MIT OCW Scholar (18.01SC, 18.06SC, 18.02SC) | Every problem set in the unit. Then the unit exam timed and closed-book, before looking at solutions. |
| Stat 110 / B&H | Strategic practice + homework for the chapter, then past exam questions timed. |
| CPH + CSES | Read the chapter, then the matching CSES problems in list order. Stuck rule from [05-study-method.md](05-study-method.md). |
| GATE subjects | Book chapters for concepts, then GATE Overflow PYQs topic-wise, then a timed subject set. |

## Discrete maths (Rosen)

| Block | Sections | Focus families |
|---|---|---|
| M1 | Week 1: 1.1-1.5 recap, cold pre-test only. Then 1.6 Rules of inference, 1.7 Introduction to proofs, 1.8 Proof methods and strategy | Direct proof, contraposition, contradiction, cases, existence/uniqueness |
| M4 | 2.1 Sets, 2.2 Set operations, 2.3 Functions, 2.4 Sequences and summations; 5.1 Mathematical induction, 5.2 Strong induction and well-ordering, 5.3 Recursive definitions and structural induction; 6.1 Basics of counting, 6.2 Pigeonhole principle, 6.3 Permutations and combinations, 6.4 Binomial coefficients and identities, 6.5 Generalized permutations and combinations | Induction proofs, sum formulas, counting with and without repetition, pigeonhole |
| M10 | 8.1 Applications of recurrence relations, 8.2 Solving linear recurrence relations, generating functions (8.4 in 7th and 8th ed; verify in your edition); 9.1 Relations and their properties, 9.5 Equivalence relations, 9.6 Partial orderings (incl. lattices); 10.1-10.8 Graphs (connectivity, Euler and Hamilton paths, planarity, colouring); 11.1 Introduction to trees; groups, monoids, semigroups from GATE Overflow material | GATE PYQ topics |

M4 is 12 sections in 5 weeks: tight. Use the mastery rule (+3 weeks max) if needed.

## Calculus (from scratch)

Prerequisite: high-school algebra and trigonometry (18.01SC states this). In week 1 of M2, take a cold pre-test with Unit 1 Problem Set 1; fix algebra/trig gaps from your school textbook, no new source.

| Block | 18.01SC unit | Parts |
|---|---|---|
| M2 | Unit 1 Differentiation | A Definition and basic rules; B Implicit differentiation and inverse functions; Exam 1 |
| M2 | Unit 2 Applications of Differentiation | A Approximation and curve sketching; B Optimization, related rates, Newton's method; C Mean value theorem, antiderivatives, differential equations; Exam 2 |
| M3 | Unit 3 The Definite Integral and its Applications | A Definite integral and first fundamental theorem; B Second fundamental theorem, areas, volumes; C Average value, probability, numerical integration; Exam 3 |
| M3 | Unit 4 Techniques of Integration | A Trig powers, trig substitution, completing the square; B Partial fractions, integration by parts, arc length, surface area; C Parametric equations and polar coordinates; Exam 4 |
| M6 | Unit 5 Exploring the Infinite | A L'Hospital's rule and improper integrals; B Taylor series; final exam (3 h) |
| M11 | 18.02SC Unit 2 Partial Derivatives; Unit 3 Part A double integrals | Partial derivatives, gradient, Lagrange multipliers, double integrals only. Skip line/surface integrals. |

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
| M13 (last 4 wk) | Zhou | Brain teaser and probability chapters (verify chapter titles in your edition) |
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
| P6 | CLRS selected: asymptotics, recurrences, sorting, heaps, DP, greedy, graph algorithms (chapter numbers differ between 3rd and 4th ed; verify); CPH ch 14 Tree algorithms, 15 Spanning trees (union-find), 9.2-9.3 BIT and segment tree | GATE PYQs: Programming and DS, Algorithms; CF Div 2 |
| P7 | Morris Mano (digital logic); Hamacher or Patterson and Hennessy (COA) | GATE PYQs |
| P8 | OSTEP; learncpp/cppreference for threads and atomics | GATE OS PYQs; Project 1 |
| P9 | NeetCode 150 list | 150 problems; mocks |
| P10 | Korth (DBMS), Kurose and Ross (networks), Aho (compilers) | GATE PYQs; full mocks |

Project 1 scope (P8): C++ limit order book and matching engine; price-time priority; add/cancel/modify; unit tests; replay of a synthetic order stream; latency benchmark (median and p99) with a short write-up of what you optimised.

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

Fail: follow the mastery rule in [05-study-method.md](05-study-method.md).
