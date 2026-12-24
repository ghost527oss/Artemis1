# 09 Book and course verification

First pass 19 Dec 2026, second pass 20 Dec 2026 (Ross, Strang and the post-GATE resources), third pass 20 Dec 2026 (chapter and section lists, GATE syllabus), fourth pass 20 Dec 2026 (Rosen 8th), fifth pass 21 Dec 2026 (PW lectures, Wasserman, removals), all with page fetches. App data: `app/js/books.js` (checked by `tests/books.test.js`). Rule: a page number or total is stored only if it was read from a source; everything else has `verified: false`.

## Second pass: Ross 10th edition and Strang 4th edition

Both books are now verified: titles, chapter start pages and the end of the body. Earlier the pages were unreadable (publisher pages list titles only, Open Library gives total page counts only, Internet Archive full text is lending-only). Two sources with real contents pages turned up.

**Ross, A First Course in Probability, 10th edition.** Source: the Pearson front-matter PDF for ISBN 0134753119 ([pearsonhighered.com](https://www.pearsonhighered.com/assets/preface/0/1/3/4/0134753119.pdf)), contents on printed pages vii to ix. Chapters run from the printed start page to the page before the next chapter; Answers to Selected Problems starts on p 468, so the body is pp 1-467. That matches the range in your tracker.

| Ch | Title | Pages | Count |
|---|---|---|---|
| 1 | Combinatorial Analysis | 1-21 | 21 |
| 2 | Axioms of Probability | 22-57 | 36 |
| 3 | Conditional Probability and Independence | 58-118 | 61 |
| 4 | Random Variables | 119-188 | 70 |
| 5 | Continuous Random Variables | 189-236 | 48 |
| 6 | Jointly Distributed Random Variables | 237-302 | 66 |
| 7 | Properties of Expectation | 303-393 | 91 |
| 8 | Limit Theorems | 394-429 | 36 |
| 9 | Additional Topics in Probability | 430-449 | 20 |
| 10 | Simulation | 450-467 | 18 |

**Strang, Linear Algebra and Its Applications, 4th edition.** Titles: the Cengage product page and the UC San Diego library catalogue record (8 parts). Start pages: the contents pages of a 4th edition PDF copy (545 PDF pages) hosted on an Indian college site (rksmvv.ac.in). The copy's rights status is unknown, so it is not linked in the app; it was read only for the contents. Printed page = PDF page - 10, and the first page of every chapter and of Appendix A was opened and checked.

| Ch | Title | Pages | Count |
|---|---|---|---|
| 1 | Matrices and Gaussian Elimination | 1-76 | 76 |
| 2 | Vector Spaces | 77-158 | 82 |
| 3 | Orthogonality | 159-224 | 66 |
| 4 | Determinants | 225-259 | 35 |
| 5 | Eigenvalues and Eigenvectors | 260-344 | 85 |
| 6 | Positive Definite Matrices | 345-389 | 45 |
| 7 | Computations with Matrices | 390-416 | 27 |
| 8 | Linear Programming and Game Theory | 417-458 | 42 |

The body ends on p 458 (Appendix A starts on p 459). Your tracker says pp 1-459, one page more, so the app uses 458. A Strang copy of another printing may differ by a few pages; if your copy does, enter your pages in the app and they win.

## Verified

| Item | What was checked | Source |
|---|---|---|
| Ross, 10th edition | 10 chapters, start pages and body range pp 1-467 (see above) | [Pearson front matter](https://www.pearsonhighered.com/assets/preface/0/1/3/4/0134753119.pdf) |
| Strang LAIA, 4th edition | 8 chapter titles (Cengage, UCSD catalogue); chapter start pages and body range pp 1-458 (see above) | [Cengage](https://www.cengage.com/c/linear-algebra-and-its-applications-4e-strang/9780030105678/) |
| Competitive Programmer's Handbook | 30 chapters and their start pages from the PDF outline (296 PDF pages). Printed page = PDF page - 10, checked on chapter 1, chapter 2 and the Bibliography. Chapters in the app run from the start page to the page before the next outline entry, so part-divider pages count inside the last chapter of a part. Tracked body: printed pp 3-280 | [book.pdf](https://cses.fi/book/book.pdf) |
| CSES problem set | Problems per section from the problem set page: Introductory 24, Sorting and Searching 35, Dynamic Programming 23, Graph 36, Range Queries 25, Tree 16, Mathematics 37, String 21, Geometry 16, Advanced Techniques 25 (258 in the 10 sections). The page also lists more sections (for example Sliding Window 11, Bitwise Operations 11, Counting Problems 18) that are not in your 10 | [cses.fi/problemset](https://cses.fi/problemset/) |
| learncpp | Lesson counts per chapter 0 to 28 from the chapter list (303 lessons, chapter O has 4). Chapters 18 and 19 are marked under construction on the site | [learncpp.com](https://www.learncpp.com/) |
| MIT OCW 18.01SC | 5 units with 2, 3, 3, 3, 2 parts (13), plus an exam per unit and a final | [OCW](https://ocw.mit.edu/courses/18-01sc-single-variable-calculus-fall-2010/) |
| MIT OCW 18.06SC | Unit I 13 sessions, Unit II 11, Unit III 8 (32), plus review and exam pages | [OCW](https://ocw.mit.edu/courses/18-06sc-linear-algebra-fall-2011/) |
| MIT OCW 18.02SC | 4 unit names (Vectors and Matrices; Partial Derivatives; Double Integrals and Line Integrals in the Plane; Triple Integrals and Surface Integrals in 3-Space). Parts per unit not counted | [OCW syllabus](https://ocw.mit.edu/courses/18-02sc-multivariable-calculus-fall-2010/pages/syllabus/) |
| MIT OCW 18.650 (Fall 2016) | 24 sessions in 10 topics from the lecture-slide page: Introduction to Statistics 2, Parametric Inference 1, Maximum Likelihood Estimation 2, The Method of Moments 1, Parametric Hypothesis Testing 4, Testing Goodness of Fit 2, Regression 4, Bayesian Statistics 2, Principal Component Analysis 2, Generalized Linear Models 4 | [OCW lecture slides](https://ocw.mit.edu/courses/18-650-statistics-for-applications-fall-2016/pages/lecture-slides/) |
| Rosen, 8th edition | 13 chapters, 72 sections, start pages and body range pp 1-942 (see the fourth pass) | [McGraw-Hill list of changes](https://www.mheducation.com/unitas/highered/changes/rosen-dm-8e.pdf) and the 8th-edition contents pages (copy examined) |
| Stat 110 | Lectures 1 to 34 with titles (see the third pass) | [YouTube playlist](https://www.youtube.com/playlist?list=PL2SOU6wwxB0uwwH80KTQ6ht66KWxbzTIo) |

## Third pass: one row per chapter, topics from contents pages (20 Dec 2026)

The Syllabus now has three levels: book, one row per real chapter, topics (sections). Chapter and section titles come from the sources below and are stored in `app/js/toc.js` (generated from the fetched contents; not edited by hand). `app/js/books.js` adds the priority, reason, goals and the sources per book. Rule: a section list that could not be read is not guessed. Its chapter is flagged `topicsVerified: false` (shown as "topics unverified"), holds no topics, and asks you to add topics from your copy (stored in your browser).

| Book | Title | Chapter rows | Topics | Chapters verified | Sections verified | Sources |
|---|---|---|---|---|---|---|
| `rosen` | Discrete Mathematics and Its Applications | 13 | 72 | yes | yes | [chapters](https://www.mheducation.com/unitas/highered/changes/rosen-dm-8e.pdf), [sections](https://www.mheducation.com/unitas/highered/changes/rosen-dm-8e.pdf) (contents pages: copy examined, not linked) |
| `ads` | Applied Discrete Structures (groups and monoids) | 2 | 12 | yes | yes | [chapters](https://discretemath.org/), [sections](https://discretemath.org/) |
| `ross` | A First Course in Probability | 10 | 67 | yes | yes | [chapters](https://www.pearsonhighered.com/assets/preface/0/1/3/4/0134753119.pdf), [sections](https://www.pearsonhighered.com/assets/preface/0/1/3/4/0134753119.pdf) |
| `strang` | Linear Algebra and Its Applications | 8 | 42 | yes | yes | [chapters](https://www.cengage.com/c/linear-algebra-and-its-applications-4e-strang/9780030105678/), [sections](https://rksmvv.ac.in/wp-content/uploads/2021/04/Gilbert_Strang_Linear_Algebra_and_Its_Applicatio_230928_225121.pdf) |
| `o1801` | MIT OCW 18.01SC Single Variable Calculus | 5 | 17 | yes | yes | [chapters](https://ocw.mit.edu/courses/18-01sc-single-variable-calculus-fall-2010/), [sections](https://ocw.mit.edu/courses/18-01sc-single-variable-calculus-fall-2010/) |
| `o1806` | MIT OCW 18.06SC Linear Algebra | 3 | 38 | yes | yes | [chapters](https://ocw.mit.edu/courses/18-06sc-linear-algebra-fall-2011/), [sections](https://ocw.mit.edu/courses/18-06sc-linear-algebra-fall-2011/) |
| `cph` | Competitive Programmer's Handbook | 30 | 118 | yes | yes | [chapters](https://cses.fi/book/book.pdf), [sections](https://cses.fi/book/book.pdf) |
| `cses` | CSES Problem Set | 10 | 258 | yes | yes | [chapters](https://cses.fi/problemset/), [sections](https://cses.fi/problemset/) |
| `learncpp` | learncpp.com | 31 | 335 | yes | yes | [chapters](https://www.learncpp.com/), [sections](https://www.learncpp.com/) |
| `stat110` | Harvard Stat 110 | 34 | 0 | yes | yes | [chapters](https://www.youtube.com/playlist?list=PL2SOU6wwxB0uwwH80KTQ6ht66KWxbzTIo), [sections](https://www.youtube.com/playlist?list=PL2SOU6wwxB0uwwH80KTQ6ht66KWxbzTIo) |
| `pyml` | Kaggle Learn: Pandas and machine learning courses | 3 | 0 | no (lessons and hours not readable) | no | [Kaggle Learn](https://www.kaggle.com/learn) |
| `sklearn` | scikit-learn user guide (three sections) | 3 | 6 | yes | yes | [user guide](https://scikit-learn.org/stable/user_guide.html) |
| `sprint` | Interview sprint (timed sets and mock interviews) | 2 | 0 | no (plan rows) | yes | [Codeforces](https://codeforces.com/) |
| `mit6006` | MIT 6.006 Introduction to Algorithms | 9 | 0 | yes | yes | [chapters](https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/pages/assignments/), [sections](https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/pages/assignments/) |
| `leetcode` | LeetCode interview problems | 18 | 150 | yes | yes | [chapters](https://neetcode.io/practice), [sections](https://github.com/neetcode-gh/leetcode/blob/main/.problemSiteData.json) |
| `codeforces` | Codeforces | 1 | 0 | no | no | [chapters](https://codeforces.com/), [sections](https://codeforces.com/) |
| `o1802` | MIT OCW 18.02SC Multivariable Calculus | 4 | 17 | yes | yes | [chapters](https://ocw.mit.edu/courses/18-02sc-multivariable-calculus-fall-2010/), [sections](https://ocw.mit.edu/courses/18-02sc-multivariable-calculus-fall-2010/) |
| `pw` | PW lectures (Physics Wallah GATE CS) | 10 | 52 | no (PW lecture list not checked) | yes (official GATE 2027 topics) | [GATE 2027 syllabus](https://gate2027.iitm.ac.in/exam_papers_and_syllabus) |
| `gateoverflow` | GATE Overflow past questions | 12 | 0 | no | no | [chapters](https://gateoverflow.in/), [sections](https://gateoverflow.in/) |
| `quantpz` | Quant interview puzzles | 4 | 0 | no | no | [chapters](https://brainstellar.com/), [sections](https://brainstellar.com/) |
| `o18650` | MIT OCW 18.650 Statistics for Applications | 10 | 24 | yes | yes | [chapters](https://ocw.mit.edu/courses/18-650-statistics-for-applications-fall-2016/pages/lecture-slides/), [sections](https://ocw.mit.edu/courses/18-650-statistics-for-applications-fall-2016/pages/lecture-slides/) |
| `wasser` | All of Statistics: A Concise Course in Statistical Inference | 24 | 0 | yes (titles and pages from the Springer chapter records, see the fifth pass) | no | [chapters](https://link.springer.com/book/10.1007/978-0-387-21736-9), [sections](https://link.springer.com/book/10.1007/978-0-387-21736-9) |

Source notes:

- **Rosen.** 8th edition (McGraw-Hill 2019, ISBN 978-1-259-67651-2): chapters, sections and printed start pages read from the contents pages of a copy of the 8th edition (examined for verification only; it is not linked here or in the app, because its rights status is unknown). Every chapter and section start was then checked against the printed page. The ISBN and the new edition are confirmed by the official [McGraw-Hill list of changes](https://www.mheducation.com/unitas/highered/changes/rosen-dm-8e.pdf). Details in the fourth pass below. The 7th edition and the 7th Global Edition are no longer in the app.
- **Applied Discrete Structures (ADS).** Doerr and Levasseur, free open textbook, version 3-14 (June 2026). Chapters and sections of ch 11 and 15 read from the contents of the "Chapters 11-16" PDF from [discretemath.org](https://discretemath.org/) (ads-2.pdf). It is used for the GATE topic "Monoids, Groups" because Rosen 8th has none. See the fourth pass.
- **Ross 10th.** Chapters, 67 sections and pages from the Pearson front-matter PDF (as before).
- **Strang LAIA 4th.** 42 sections from the contents of a 4th edition PDF copy; start pages checked on every chapter start as before.
- **CPH.** 30 chapters, 118 sections and printed pages from the free PDF (draft 3 July 2018, 296 PDF pages).
- **CSES.** Problem names from the problem set page: 258 problems in the first 10 sections.
- **learncpp.** 31 chapter rows (0 to 28, plus the optional chapters O and F) and 335 lessons from the home page chapter list on 20 Dec 2026. The site had grown since the first pass (303 lessons); the new numbers replace the old.
- **MIT OCW.** 18.01SC (5 units, parts and exams), 18.06SC (3 units, 32 sessions plus reviews and exams), 18.02SC (4 units, parts) from the course pages. 18.650: sessions 1 to 24 grouped into the 10 topics of the lecture-slide page (the page gives no title per session). 6.006 (Spring 2020): Problem Sets 0 to 8 from the assignments page.
- **Stat 110.** Lectures 1 to 34 with titles from the playlist page. The playlist data holds 35 video entries, but only lectures 1 to 34 carry a title, so the app lists 34 (the earlier "35" counted video entries).
- **LeetCode.** The NeetCode 150 list: 18 patterns and 150 problems from the `neetcode150` flag in the [neetcode-gh data file](https://github.com/neetcode-gh/leetcode/blob/main/.problemSiteData.json).
- **Wasserman, All of Statistics.** Chapter titles and printed page ranges of all 24 chapters, from the Springer chapter records (fifth pass). Sections not read, so topics are unverified.
- **PW lectures.** One row per GATE subject; topics are the official GATE 2027 topics (below). The PW lecture list was not checked (fifth pass).
- **Not read from any source:** the Kaggle lesson lists and course hours, the interview-sprint hours, Codeforces (open-ended), GATE Overflow subject sets, Brainstellar, Mosteller and Zhou sets, the Wasserman section titles, the PW lecture lists.

### GATE syllabus

The GATE view uses the official GATE 2027 syllabus PDFs from the organizing institute (IIT Madras): [CS_GATE2027_Syllabus.pdf](https://gate2027.iitm.ac.in/static/doc/GATE2027_Syllabus/CS_GATE2027_Syllabus.pdf) (10 sections) and [GA_GATE2027_Syllabus.pdf](https://gate2027.iitm.ac.in/static/doc/GATE2027_Syllabus/GA_GATE2027_Syllabus.pdf). The topic text follows the PDF. `app/js/gate.js` maps each topic to where the plan studies it: the PW lectures row of its subject (`pw-DL:1` is the first Digital Logic topic) or a book chapter or section. Every one of the 67 topics maps to at least one row (tested). Two mappings need care: "Monoids, Groups" maps to Applied Discrete Structures ch 11 and 15 (`ads-11`, `ads-15`), because the 8th edition of Rosen has no section on them (fourth pass); the four General Aptitude topics map to the PW lectures row `pw-GA` and the GATE Overflow GA past-question set (`gateoverflow-12`).

Rows that are one unit with no sections by nature (Stat 110 lectures, MIT 6.006 problem sets, Codeforces) are marked `atomic` in the data: they have no topic level, and you can still add your own topics.

## Fourth pass: Rosen 8th edition and groups (20 Dec 2026)

You own Rosen, Discrete Mathematics and Its Applications, 8th edition (McGraw-Hill, ISBN 978-1-259-67651-2, MHID 1-259-67651-X). The earlier passes could not read it, so Rosen used 7th-edition (US) titles and an assumed 60 pages per chapter. This pass replaces that.

### Sources

| Source | Used for | Status |
|---|---|---|
| 8th-edition contents pages (copy examined) | Chapter and section titles and start pages; page checks; text search for monoids, groups, matching and the other mapped topics | Examined for verification only. Not linked in the app or here (its rights status is unknown). Front matter shows "Eighth Edition", copyright 2019, ISBN 978-1-259-67651-2, MHID 1-259-67651-X |
| [McGraw-Hill, List of Changes, 8th ed.](https://www.mheducation.com/unitas/highered/changes/rosen-dm-8e.pdf) | ISBN 125967651X / 9781259676512, copyright 2019, and what is new in the 8th edition | Official, read in full (2 pages) |
| A university library catalogue record (found by search; the page itself could not be fetched) | Lists the same 13 chapter titles in the same order. Edition not shown in the snippet | Weak corroboration only |
| McGraw-Hill product page for the ISBN | Not usable: the page that loads is the current online edition (ISBN 9781265833336, 13 chapters plus appendices), not the 8th print edition | Not used |

### Chapters and printed pages

Body pp 1-942. A chapter runs from its start page to the page before the next chapter's start. Chapter 13 ends on p 942: Appendix 1 starts on the next page (printed "A-1"), after the Writing Projects. Printed page = PDF page - 22 (PDF page 23 is printed page 1); front matter uses roman numerals.

| Ch | Title | Pages | Pages in chapter | Sections | End-of-chapter material starts |
|---|---|---|---|---|---|
| 1 | The Foundations: Logic and Proofs | 1-120 | 120 | 8 | 115 |
| 2 | Basic Structures: Sets, Functions, Sequences, Sums, and Matrices | 121-200 | 80 | 6 | 195 |
| 3 | Algorithms | 201-250 | 50 | 3 | 244 |
| 4 | Number Theory and Cryptography | 251-330 | 80 | 6 | 324 |
| 5 | Induction and Recursion | 331-404 | 74 | 5 | 398 |
| 6 | Counting | 405-468 | 64 | 6 | 461 |
| 7 | Discrete Probability | 469-526 | 58 | 4 | 520 |
| 8 | Advanced Counting Techniques | 527-598 | 72 | 6 | 592 |
| 9 | Relations | 599-672 | 74 | 6 | 665 |
| 10 | Graphs | 673-780 | 108 | 8 | 771 |
| 11 | Trees | 781-846 | 66 | 5 | 841 |
| 12 | Boolean Algebra | 847-884 | 38 | 4 | 879 |
| 13 | Modeling Computation | 885-942 | 58 | 5 | 938 |
| | Total | 1-942 | 942 | 72 | |

Sections and their start pages:

- **Ch 1.** 1.1 Propositional Logic (p 1); 1.2 Applications of Propositional Logic (p 17); 1.3 Propositional Equivalences (p 26); 1.4 Predicates and Quantifiers (p 40); 1.5 Nested Quantifiers (p 60); 1.6 Rules of Inference (p 73); 1.7 Introduction to Proofs (p 84); 1.8 Proof Methods and Strategy (p 96); end-of-chapter material p 115.
- **Ch 2.** 2.1 Sets (p 121); 2.2 Set Operations (p 133); 2.3 Functions (p 147); 2.4 Sequences and Summations (p 165); 2.5 Cardinality of Sets (p 179); 2.6 Matrices (p 188); end-of-chapter material p 195.
- **Ch 3.** 3.1 Algorithms (p 201); 3.2 The Growth of Functions (p 216); 3.3 Complexity of Algorithms (p 231); end-of-chapter material p 244.
- **Ch 4.** 4.1 Divisibility and Modular Arithmetic (p 251); 4.2 Integer Representations and Algorithms (p 260); 4.3 Primes and Greatest Common Divisors (p 271); 4.4 Solving Congruences (p 290); 4.5 Applications of Congruences (p 303); 4.6 Cryptography (p 310); end-of-chapter material p 324.
- **Ch 5.** 5.1 Mathematical Induction (p 331); 5.2 Strong Induction and Well-Ordering (p 354); 5.3 Recursive Definitions and Structural Induction (p 365); 5.4 Recursive Algorithms (p 381); 5.5 Program Correctness (p 393); end-of-chapter material p 398.
- **Ch 6.** 6.1 The Basics of Counting (p 405); 6.2 The Pigeonhole Principle (p 420); 6.3 Permutations and Combinations (p 428); 6.4 Binomial Coefficients and Identities (p 437); 6.5 Generalized Permutations and Combinations (p 445); 6.6 Generating Permutations and Combinations (p 457); end-of-chapter material p 461.
- **Ch 7.** 7.1 An Introduction to Discrete Probability (p 469); 7.2 Probability Theory (p 477); 7.3 Bayes' Theorem (p 494); 7.4 Expected Value and Variance (p 503); end-of-chapter material p 520.
- **Ch 8.** 8.1 Applications of Recurrence Relations (p 527); 8.2 Solving Linear Recurrence Relations (p 540); 8.3 Divide-and-Conquer Algorithms and Recurrence Relations (p 553); 8.4 Generating Functions (p 563); 8.5 Inclusion–Exclusion (p 579); 8.6 Applications of Inclusion–Exclusion (p 585); end-of-chapter material p 592.
- **Ch 9.** 9.1 Relations and Their Properties (p 599); 9.2 n-ary Relations and Their Applications (p 611); 9.3 Representing Relations (p 621); 9.4 Closures of Relations (p 628); 9.5 Equivalence Relations (p 638); 9.6 Partial Orderings (p 650); end-of-chapter material p 665.
- **Ch 10.** 10.1 Graphs and Graph Models (p 673); 10.2 Graph Terminology and Special Types of Graphs (p 685); 10.3 Representing Graphs and Graph Isomorphism (p 703); 10.4 Connectivity (p 714); 10.5 Euler and Hamilton Paths (p 728); 10.6 Shortest-Path Problems (p 743); 10.7 Planar Graphs (p 753); 10.8 Graph Coloring (p 762); end-of-chapter material p 771.
- **Ch 11.** 11.1 Introduction to Trees (p 781); 11.2 Applications of Trees (p 793); 11.3 Tree Traversal (p 808); 11.4 Spanning Trees (p 821); 11.5 Minimum Spanning Trees (p 835); end-of-chapter material p 841.
- **Ch 12.** 12.1 Boolean Functions (p 847); 12.2 Representing Boolean Functions (p 855); 12.3 Logic Gates (p 858); 12.4 Minimization of Circuits (p 864); end-of-chapter material p 879.
- **Ch 13.** 13.1 Languages and Grammars (p 885); 13.2 Finite-State Machines with Output (p 897); 13.3 Finite-State Machines with No Output (p 904); 13.4 Language Recognition (p 917); 13.5 Turing Machines (p 927); end-of-chapter material p 938.

### Checks

- All 13 chapter openers (page 1, 121, 201, 251, 331, 405, 469, 527, 599, 673, 781, 847, 885) are the "CHAPTER" title page with the right number and title, and show the matching printed page number.
- All 72 section starts: the section heading and number appear on the printed page the contents gives, and that page carries that printed number. No mismatch was found.
- All 13 "End-of-Chapter Material" start pages (115, 195, 244, 324, 398, 461, 520, 592, 665, 771, 841, 879, 938) are the Key Terms page of that chapter.
- Appendix 1 starts on the page after p 942; the answers to odd-numbered exercises start after the appendices and the suggested reading.
- Chapter 7 ends at p 526, which the contents confirm is the page before chapter 8 (p 527).

### What changed from the 7th edition (US)

- **Chapters and sections:** none. The 7th US edition has the same 13 chapters and the same 72 section numbers and titles (the only difference in the app is the en dash in "Inclusion-Exclusion" in 8.5 and 8.6, as printed). Saved ticks and notes by topic id therefore carry over unchanged.
- **Pages:** the 7th edition's pages were never verified. The app now counts printed pages (942 in the body) instead of "13 chapters of an assumed 60 pages" (780).
- **Content (McGraw-Hill list of changes):** multisets in the text (Ch 2), string matching and the brute-force algorithm (Ch 3), the extended Euclidean algorithm in the text (Ch 4), homomorphic encryption (Ch 4), a longer induction template (Ch 5), a longer division rule (Ch 6), association rules in 9.2, a semantic-network example (Ch 10), new logic puzzles, new biographies and several hundred new exercises. None of these changes a section title.
- **The 7th Global Edition** (the Indian print you may have seen) has a different chapter 1 (1.7 Normal Forms) and a chapter 12 "Algebraic Structures and Coding Theory". The US 8th edition has neither. The Global chapter 12 row (`rosen-g12`) is removed; a saved tick on one of its sections moves to Applied Discrete Structures (below).
- **Abstract algebra:** the list of changes says fundamental concepts of abstract algebra (groups, rings, fields) were added "in a new chapter ... available as a separate on-line resource", which can be added to custom versions. It is not in the printed book. Searching the 942 body pages finds no use of the words "monoid", "semigroup", "abelian", "subgroup" or "cyclic group". The only mention of groups is a remark on p 258 (section 4.1) that Z_m with addition is a commutative group, followed by "Groups and rings are studied in courses that cover abstract algebra."

### Monoids, Groups (GATE)

Rosen 8th does not cover it. The app maps the topic to **Applied Discrete Structures** (Doerr and Levasseur), a free open textbook, in two rows:

| Row | Sections | Why |
|---|---|---|
| `ads-11` Algebraic Structures | 11.1 Operations; 11.2 Algebraic Systems (11.2.1 Monoids at Two Levels, 11.2.3 Groups); 11.3 Some General Properties of Groups; 11.4 Greatest Common Divisors and the Integers Modulo n; 11.5 Subsystems (subgroups); 11.6 Direct Products; 11.7 Isomorphisms | 11.1, 11.2, 11.3 and 11.5 are essential: they define monoids, groups and abelian groups, and give subgroups and the first theorems. 11.4, 11.6 and 11.7 are stretch |
| `ads-15` Group Theory and Applications | 15.1 Cyclic Groups; 15.2 Cosets and Factor Groups; 15.3 Permutation Groups; 15.4 Normal Subgroups and Group Homomorphisms; 15.5 Coding Theory, Linear Codes | 15.1 and 15.2 (cyclic groups, cosets, Lagrange) are essential; 15.3 is stretch; 15.4 and 15.5 are optional and skipped |

Verification: the section lists were read from the PDF outline of ads-2.pdf (Chapters 11-16) and each heading was found on its page (for example 11.2 on PDF page 28, 11.3 on p 33, 11.5 on p 47, 15.1 on p 151, 15.2 on p 157). The book defines a monoid in 11.2.1, a group in Definition 11.2.3 and an abelian group in Definition 11.2.6. The word "semigroup" appears once, in Exercise 4 of ch 14 ("an algebraic system with the only axiom that the operation is associative"); there is no section on semigroups, so semigroup needs a line from you: a semigroup is a monoid without the identity requirement. The page numbers of this PDF are per chapter, so the app counts chapters, not pages, for these two rows, at an assumed 8 hours per chapter (a flagged estimate). Judson's "Abstract Algebra: Theory and Applications" was also read and rejected as the main source: it has groups, cyclic groups and Lagrange's theorem (ch 3, 4, 6) but the words "monoid" and "semigroup" do not occur in it.

GATE Overflow group-theory past questions: the plan already lists them as part of M10-d ("PYQs topic-wise"). The site blocks the link checker (Cloudflare, 403), so its tag page was not read and no new item was added for it. The GATE Overflow Discrete mathematics set (`gateoverflow-3`) stays the timed exit test.

### GATE mapping against the 8th edition

All 67 official topics still map to at least one section (tested). Sections checked by text search against the 8th edition:

| Topic | Rosen 8th sections | Evidence |
|---|---|---|
| EM-1 Propositional and first order logic | 1.1, 1.3, 1.4, 1.5, 1.6 | Truth tables, equivalences, quantifiers (pp 40-72), rules of inference (p 73) |
| EM-2 Sets, relations, functions, partial orders, lattices | 2.1, 2.2, 2.3, 9.1, 9.4, 9.5, 9.6 | Lattices are defined in 9.6.5 (p 658); closures in 9.4 (p 628); 9.4 added |
| EM-3 Monoids, Groups | none in Rosen; ADS 11.1, 11.2, 11.3, 11.5, 15.1, 15.2 | See above |
| EM-4 Graphs: connectivity, matching, colouring | 10.2, 10.4, 10.8 (and CPH 20.3) | Matchings: 10.2.5 Bipartite Graphs and Matchings (pp 692-702); 10.2 added |
| EM-5 Combinatorics | Ch 6, 8.1, 8.2, 8.4, 8.5 | Generating functions 8.4 (p 563); inclusion-exclusion 8.5 (p 579); 8.5 added |
| PD-2 Recursion | 5.3, 5.4 | Recursive definitions and algorithms |
| PD-4 Trees | 11.1, 11.3 | Introduction to trees; traversal |
| PD-5 Graphs | 10.1, 10.2, 10.3 | |
| AL-2 Asymptotic complexity | 3.2, 3.3 | Growth of functions; complexity |
| AL-3 Divide and conquer | 8.3 | Master theorem (pp 558-562); 8.3 added |
| DL-1 Boolean algebra and minimization | 12.4 | Karnaugh maps and Quine-McCluskey (pp 865-876) |
| TC-1 Regular expressions and finite automata | 13.3, 13.4 | Kleene's theorem and regular expressions (pp 917-921); 13.4 added |
| TC-2 CFGs and push-down automata | 13.1 | Context-free grammars (pp 889-892). Push-down automata are only mentioned (p 917, p 925), so use your PW lectures (Theory of Computation) for them |
| TC-4 Turing machines and undecidability | 13.5 | Turing machines (pp 927-937) |

Everything else was already mapped to other books and is unchanged.

## Fifth pass: PW lectures, Wasserman, removals (21 Dec 2026)

### Statistics: 18.650 stays, Wasserman is the book

MIT 18.650 (Fall 2016) is unchanged: same 24 sessions, same 10 topics, same block (M17). Re-read on 21 Dec 2026: the OCW [assignments page](https://ocw.mit.edu/courses/18-650-statistics-for-applications-fall-2016/pages/assignments/) says "There are 11 problem sets. No solutions are available." The course menu has Syllabus, Lecture Slides, Lecture Videos and Assignments; no exams are listed. So the plan does the problem sets and sits no exam.

The book: Larry Wasserman, All of Statistics: A Concise Course in Statistical Inference, Springer Texts in Statistics, 2004. eBook ISBN 978-0-387-21736-9, DOI 10.1007/978-0-387-21736-9, [Springer book page](https://link.springer.com/book/10.1007/978-0-387-21736-9). It is not free legally, and no unofficial PDF copy is linked or used.

**How the chapter list was read.** The Springer book page returned a "Client Challenge" bot check (a JavaScript page, no contents) to the checker, so the chapter list was not read from that page. It was read instead from Springer's own chapter records for the same DOIs, as registered with Crossref (`https://api.crossref.org/works/10.1007/978-0-387-21736-9_N` for N = 1 to 24, each with the chapter title, the book title "All of Statistics" and the printed page range). `10.1007/978-0-387-21736-9_25` does not exist, so the book has 24 chapters. The Springer page itself, which also lists the chapters, should be checked by eye once. Section titles inside chapters are not in these records, so topics are unverified.

| Ch | Title | Printed pages |
|---|---|---|
| 1 | Probability | 3-17 |
| 2 | Random Variables | 19-46 |
| 3 | Expectation | 48-61 |
| 4 | Inequalities | 63-69 |
| 5 | Convergence of Random Variables | 71-84 |
| 6 | Models, Statistical Inference and Learning | 87-96 |
| 7 | Estimating the CDF and Statistical Functionals | 97-105 |
| 8 | The Bootstrap | 107-118 |
| 9 | Parametric Inference | 119-148 |
| 10 | Hypothesis Testing and p-values | 149-173 |
| 11 | Bayesian Inference | 175-192 |
| 12 | Statistical Decision Theory | 193-205 |
| 13 | Linear and Logistic Regression | 209-229 |
| 14 | Multivariate Models | 231-238 |
| 15 | Inference About Independence | 239-249 |
| 16 | Causal Inference | 251-262 |
| 17 | Directed Graphs and Conditional Independence | 263-279 |
| 18 | Undirected Graphs | 281-289 |
| 19 | Log-Linear Models | 291-301 |
| 20 | Nonparametric Curve Estimation | 303-326 |
| 21 | Smoothing Using Orthogonal Functions | 327-348 |
| 22 | Classification | 349-379 |
| 23 | Probability Redux: Stochastic Processes | 381-401 |
| 24 | Simulation Methods | 403-433 |

The ranges increase and never overlap. Where one chapter ends and the next starts more than one page later (1 to 2, 5 to 6, 12 to 13, 22 to 23), the gap is a part title page or a blank page (at most 3 pages; `tests/books.test.js` checks it). The app's total for the book is the sum of the 24 ranges, 413 pages.

Which chapters the plan needs, and why, is in docs/02 ("Statistics: 18.650 with Wasserman"). The pairing of Wasserman chapters with 18.650 topics is the author's judgement from chapter titles, not read from either source (`mappings` in `books.js`, unverified).

### PW lectures

The five GATE subjects' books were replaced by one study source per subject: PW lectures (Physics Wallah GATE CS). Verified: the topic wording, which is the official GATE 2027 syllabus (see "GATE syllabus"). Not verified: PW's lecture titles, counts and order. PW content is paid and its playlist structure was not checked, so no lecture count is assumed and every `pw-*` row is `verified: false`. You enter your number of lectures per subject in the app.

### Removed in this version

Books: CLRS (`clrs`), Morris Mano (`mano`), Hamacher (`coa`), OSTEP (`ostep`), Korth (`korth`), Kurose and Ross (`kurose`), Sipser (`sipser`), Aho (`aho`), ISLP (`islp`), Dive into Deep Learning (`d2l`), Harris, Trading and Exchanges (`harris`). Blocks: M18 (ML depth), M19 (market microstructure), M20 (deep learning basics). Their chapter lists, section lists and page ranges in the earlier passes no longer apply. Saved progress, logs, topic ticks, skips and your own topics for them are archived, not deleted (store version 6, see README).

## Sixth pass: Python for data and ML basics, interview sprint, removals (24 Dec 2026)

Checked on 24 Dec 2026 with page fetches.

- **Kaggle Learn** ([kaggle.com/learn](https://www.kaggle.com/learn)). All four pages answer. Titles read from the page titles: "Learn Pandas Tutorials" ([pandas](https://www.kaggle.com/learn/pandas), "Solve short hands-on challenges to perfect your data manipulation skills"), "Learn Intro to Machine Learning Tutorials" ([intro-to-machine-learning](https://www.kaggle.com/learn/intro-to-machine-learning), "Learn the core ideas in machine learning, and build your first models") and "Learn Intermediate Machine Learning Tutorials" ([intermediate-machine-learning](https://www.kaggle.com/learn/intermediate-machine-learning), "Handle missing values, non-numeric values, data leakage, and more"). The lesson lists and the hours of each course are drawn by JavaScript and were not in the page the checker received, so those rows are marked unverified and use estimates: Pandas about 11 h (plan range 10-15 h), Intro to Machine Learning about 5 h and Intermediate Machine Learning about 6 h.
- **scikit-learn user guide** (version 1.10, [scikit-learn.org/stable](https://scikit-learn.org/stable/)). Section numbers and titles read from the pages: 1.1.11 Logistic regression ([linear_model](https://scikit-learn.org/stable/modules/linear_model.html#logistic-regression); 1.1.11.1 Binary Case, 1.1.11.2 Multinomial Case, 1.1.11.3 Solvers), 1.11.1 Gradient-boosted trees ([ensemble](https://scikit-learn.org/stable/modules/ensemble.html#gradient-boosted-trees); 1.11.1.1 Histogram-Based Gradient Boosting, 1.11.1.2 GradientBoostingClassifier and GradientBoostingRegressor) and 3.1.2.6 Cross validation of time series data ([cross_validation](https://scikit-learn.org/stable/modules/cross_validation.html#cross-validation-of-time-series-data); 3.1.2.6.1 Time Series Split). The guide gives no hours: 3 h, 3 h and 2 h are estimates.
- **Block hours.** The Python for data and ML block is about 33 h: Pandas 11 h, ML basics 19 h (intro 5, intermediate 6, logistic regression 3, gradient boosting 3, time-series split 2) and the 3 h exit test. The plan range is 25-35 h.
- **Interview sprint.** Timed online-assessment sets (8) at about 2.5 h each and mock interviews (4) at about 1 h each: about 24 h plus the 3 h exit test, so about 27 h. Estimates.
- **Removed.** The optional alternative probability book (`bh`) left the app. Saved progress for it goes to the archive (Settings shows the count). Harvard Stat 110 stays as an optional companion: every lecture is Optional and the book stays collapsed in the Syllabus.

## Unverified (flagged `verified: false` or `topicsVerified: false` in the app)

- `pyml` (titles checked, lessons and hours not readable): `pyml-pandas`, `pyml-intro-ml`, `pyml-intermediate-ml`
- `sprint` (plan rows, hours are estimates): `sprint-oa`, `sprint-mock`
- `codeforces`: `codeforces`
- `quantpz`: `quantpz-1`, `quantpz-2`, `quantpz-3`, `quantpz-4`
- `gateoverflow`: `gateoverflow-1`, `gateoverflow-2`, `gateoverflow-3`, `gateoverflow-4`, `gateoverflow-5`, `gateoverflow-6`, `gateoverflow-7`, `gateoverflow-8`, `gateoverflow-9`, `gateoverflow-10`, `gateoverflow-11`, `gateoverflow-12`
- `pw`: `pw-DL`, `pw-CO`, `pw-PD`, `pw-AL`, `pw-TC`, `pw-CD`, `pw-OS`, `pw-DB`, `pw-CN`, `pw-GA` (the lecture list is unverified; the topics inside are official)
- `wasser` (chapters verified, sections not read): `wasser-1`, `wasser-2`, `wasser-3`, `wasser-4`, `wasser-5`, `wasser-6`, `wasser-7`, `wasser-8`, `wasser-9`, `wasser-10`, `wasser-11`, `wasser-12`, `wasser-13`, `wasser-14`, `wasser-15`, `wasser-16`, `wasser-17`, `wasser-18`, `wasser-19`, `wasser-20`, `wasser-21`, `wasser-22`, `wasser-23`, `wasser-24`

Books: `pyml`, `sprint`, `codeforces`, `pw`, `gateoverflow`, `quantpz`, `wasser`.

| Group | Why unverified |
|---|---|
| `pyml` | The Kaggle Learn pages answer (checked 24 Dec 2026) and carry the course title and a one-line description, but the lesson list and the course hours are drawn by JavaScript, so the checker could not read them. Hours are estimates (Pandas about 11 h, Intro and Intermediate ML about 5 h and 6 h). |
| `sprint` | The 8 timed online-assessment sets and 4 mock interviews come from the plan (docs/06). About 2.5 h per set and 1 h per mock are estimates. |
| `codeforces` | Open-ended; no chapters and no total. |
| `pw` | PW content is paid; its lecture list and counts were not checked. The topics are the official GATE 2027 topics. No lecture count is assumed: you enter it. |
| `wasser` | Chapter titles and pages read from Springer's chapter records; the section titles inside each chapter were not read. |
| `gateoverflow` | One timed past-question set per subject; no fixed total. |
| `quantpz` | Brainstellar, Mosteller and Zhou rows are plan items; no problem list was checked. |

## Editions

- Rosen: you own the 8th edition (McGraw-Hill, ISBN 978-1-259-67651-2), and all Rosen data is for it (fourth pass). A reprint or an international copy may paginate differently: if so, change the first and last page of a chapter in its "Pages, exercises, mastery, dates, notes" editor. Settings has a Rosen edition choice; anything other than 8th only adds a notice that the data is for the 8th.
- Ross 10th and Strang LAIA 4th: the editions named in your tracker, now verified. Stat 110 is an optional companion; Strang's Introduction to Linear Algebra, used by the 18.06SC readings, is a different book from LAIA.

## Where sources do not line up

- **Stat 110 lectures to Ross ch 1-9.** Stat 110 runs about ch 1-8 of Ross in a different order (story proofs, Bayes and LOTUS early, Markov chains last). Ross ch 9 (Poisson process) is only partly covered and ch 10 (Simulation) not at all. Use Stat 110 per topic, not per lecture number. (unverified)
- **18.06SC units to Strang LAIA ch 1-6.** OCW readings follow the author's Introduction to Linear Algebra, whose chapter order differs from LAIA. Unit I is about LAIA ch 1-2, Unit II about ch 3-5, Unit III about ch 5-6 plus FFT and Jordan form in the appendix. LAIA ch 7-8 have no lectures. (unverified)
- **Rosen ch 6-8 to Ross ch 1-3.** Counting and discrete probability overlap. Do Ross; use Rosen for counting exercises. (unverified)

## Reading pace data points (estimates)

You reported 9 pages in 3 hours and 10 pages in 4 hours, about 2.5 to 3 pages per hour when reading only. These are two observations, not a measured rate. The app should treat them as a starting estimate and replace them with your logged sessions. The rate for 18.650 is a plain assumption (4 h per lecture, problem sets included) until you log sessions. PW lecture rows have no rate: no lecture count is assumed.

## Tags, goals and "Not needed"

Each item is tagged essential, stretch or optional with a reason in `app/js/books.js`, and with the goals it serves (GATE, Quant, AI/ML, SWE). Optional items the plan does not need are marked `skip` and shown under "Not needed" in the Syllabus. Tags and goals are the plan author's judgment against GATE CS, quant-interview, ML and SWE needs, not facts about the books. Change them if your goals change.
