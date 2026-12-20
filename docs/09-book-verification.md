# 09 Book and course verification

First pass 19 Dec 2026, second pass 20 Dec 2026 (Ross, Strang and the post-GATE resources), both with page fetches. App data: `app/js/books.js` (checked by `tests/books.test.js`). Rule: a page number or total is stored only if it was read from a source; everything else has `verified: false`.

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
| ISLP (Python edition, 2023) | 13 chapters: the site's slide list runs Chapter 1 to 13, its topic list gives Regression, Classification, Resampling methods, Linear model selection and regularization, Moving beyond linearity, Tree-based methods, Support vector machines, Deep learning, Survival analysis, Unsupervised learning, Multiple testing, and the lab list (islp.readthedocs.io) runs Ch02 to Ch13 with the same topics. The titles of ch 1 and 2 (Introduction, Statistical Learning) are the book's standard titles; the site calls that topic "What is statistical learning?". The PDF is offered free. Per-chapter pages not read, so the app assumes pages per chapter | [statlearning.com](https://www.statlearning.com/), [ISLP labs](https://islp.readthedocs.io/en/latest/labs.html) |
| Harris, Trading and Exchanges (Oxford, 2003) | 29 chapters and start pages from the contents of the Oxford ebook preview; body pp 3-600 (Bibliography p 601). Part VII is misprinted "VIII" in the preview | [OUP product page](https://global.oup.com/academic/product/trading-and-exchanges-9780195144703) |
| d2l.ai Dive into Deep Learning, Basics | Chapters 1 to 8 read from each chapter page (version 2026.12.02, second edition): Preliminaries, Linear Regression, Linear Classification, Multilayer Perceptrons, Computation, Convolutional Neural Networks, Modern Convolutional Neural Networks, Sequence Models. The first edition (2023) has different chapters | [d2l.ai](https://d2l.ai/) |
| Rosen, 7th edition | 13 chapter titles | [McGraw-Hill information center](https://highered.mheducation.com/sites/0073383090/information_center_view0/table_of_contents.html) |
| Stat 110 | 35 videos in the playlist | [YouTube playlist](https://www.youtube.com/playlist?list=PL2SOU6wwxB0uwwH80KTQ6ht66KWxbzTIo) |

## Unverified (flagged `verified: false` in the app)

- Items: `clrs-1`, `clrs-2`, `clrs-3`, `clrs-4`, `mano-1`, `mano-2`, `mano-3`, `mano-4`, `coa-1`, `coa-2`, `coa-3`, `coa-4`, `coa-5`, `ostep-1`, `ostep-2`, `ostep-3`, `ostep-4`, `korth-1`, `korth-2`, `korth-3`, `korth-4`, `korth-5`, `kurose-1`, `kurose-2`, `kurose-3`, `kurose-4`, `sipser-1`, `sipser-2`, `sipser-3`, `aho-1`, `aho-2`, `aho-3`, `aho-4`, `gateoverflow-1`, `gateoverflow-2`, `gateoverflow-3`, `gateoverflow-4`, `gateoverflow-5`, `gateoverflow-6`, `gateoverflow-7`, `gateoverflow-8`, `gateoverflow-9`, `gateoverflow-10`, `gateoverflow-11`, `gateoverflow-12`, `quantpz-1`, `quantpz-2`, `quantpz-3`, `quantpz-4`, `bh-all`, `mit6006-psets`, `leetcode-150`, `codeforces`.
- Books: `bh`, `mit6006`, `leetcode`, `codeforces`, `clrs`, `mano`, `coa`, `ostep`, `korth`, `kurose`, `sipser`, `aho`, `gateoverflow`, `quantpz`.

| Group | Why unverified |
|---|---|
| `bh`, `bh-all` | The site redirects to a Google Drive PDF that could not be read. Optional alternative to Ross, listed under Not needed. |
| `mit6006`, `mit6006-psets` | You track 6 psets; the Spring 2020 OCW page lists Problem Sets 0 to 8, so confirm which offering you use. |
| `leetcode`, `leetcode-150` | About 150 is your target (matches the NeetCode 150 list); count not checked. |
| `codeforces` | Open-ended; no total. |
| GATE subject books: `clrs`, `mano`, `coa`, `ostep`, `korth`, `kurose`, `sipser`, `aho` | The rows are topics taken from the plan (docs/02), not chapter lists read from a book edition. Editions differ (CLRS 3rd and 4th number chapters differently). Match them to your copy. |
| `gateoverflow` | One timed past-question set per subject; no fixed total. |
| `quantpz` | Brainstellar, Mosteller and Zhou rows are plan items; no chapter list or count was checked. |

## Editions

- Rosen: the edition of your physical copy is unknown. Defaults follow the 7th edition, whose 13 chapter titles were verified. The 8th edition is listed too but its publisher page returned Access Denied, so it is unverified (assumed to keep 13 chapters). The app tracks Rosen by chapter, not by page, until you tell it the edition. In the Syllabus the Rosen book shows a note that chapter pages are not checked for your edition.
- Ross 10th and Strang LAIA 4th: the editions named in your tracker, now verified. Blitzstein and Hwang and Stat 110 are optional companions; Strang's Introduction to Linear Algebra, used by the 18.06SC readings, is a different book from LAIA.
- ISLP is the Python edition (2023). The R edition (2nd, 2021) has the same 13 chapter titles but different labs.

## Where sources do not line up

- **Stat 110 lectures to Ross ch 1-9.** Stat 110 runs about ch 1-8 of Ross in a different order (story proofs, Bayes and LOTUS early, Markov chains last). Ross ch 9 (Poisson process) is only partly covered and ch 10 (Simulation) not at all. Use Stat 110 per topic, not per lecture number. (unverified)
- **18.06SC units to Strang LAIA ch 1-6.** OCW readings follow the author's Introduction to Linear Algebra, whose chapter order differs from LAIA. Unit I is about LAIA ch 1-2, Unit II about ch 3-5, Unit III about ch 5-6 plus FFT and Jordan form in the appendix. LAIA ch 7-8 have no lectures. (unverified)
- **Blitzstein and Hwang to Ross.** Kept as an optional alternative. Its chapters 1-10 cover similar ground in a different order; the plan tracks Ross. (unverified)
- **Rosen ch 6-8 to Ross ch 1-3.** Counting and discrete probability overlap. Do Ross; use Rosen for counting exercises. (unverified)
- **ISLP ch 10 and d2l.ai.** ISLP's Deep Learning chapter is a short first look. d2l.ai goes further and is optional.

## Reading pace data points (estimates)

You reported 9 pages in 3 hours and 10 pages in 4 hours, about 2.5 to 3 pages per hour when reading only. These are two observations, not a measured rate. The app should treat them as a starting estimate and replace them with your logged sessions. Rates for 18.650, ISLP, d2l.ai and Harris are plain assumptions (4 h per lecture, 12 h per chapter, 6 pages per hour) until you log sessions.

## Tags, goals and "Not needed"

Each item is tagged essential, stretch or optional with a reason in `app/js/books.js`, and with the goals it serves (GATE, Quant, AI/ML, SWE). Optional items the plan does not need are marked `skip` and shown under "Not needed" in the Syllabus. Tags and goals are the plan author's judgment against GATE CS, quant-interview, ML and SWE needs, not facts about the books. Change them if your goals change.
