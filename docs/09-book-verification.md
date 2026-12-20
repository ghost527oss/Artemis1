# 09 Book and course verification

Checked on 19 Dec 2026 with page fetches. App data: `app/js/books.js` (checked by `tests/books.test.js`). Rule: a page number or total is stored only if it was read from a source; everything else has `verified: false`.

## Verified

| Item | What was checked | Source |
|---|---|---|
| Competitive Programmer's Handbook | 30 chapters and their start pages from the PDF outline (296 PDF pages). Printed page = PDF page - 10, checked on chapter 1, chapter 2 and the Bibliography. Chapters in the app run from the start page to the page before the next outline entry, so part-divider pages count inside the last chapter of a part. Tracked body: printed pp 3-280 | [book.pdf](https://cses.fi/book/book.pdf) |
| CSES problem set | Problems per section from the problem set page: Introductory 24, Sorting and Searching 35, Dynamic Programming 23, Graph 36, Range Queries 25, Tree 16, Mathematics 37, String 21, Geometry 16, Advanced Techniques 25 (258 in the 10 sections). The page also lists more sections (for example Sliding Window 11, Bitwise Operations 11, Counting Problems 18) that are not in your 10 | [cses.fi/problemset](https://cses.fi/problemset/) |
| learncpp | Lesson counts per chapter 0 to 28 from the chapter list (303 lessons, chapter O has 4). Chapters 18 and 19 are marked under construction on the site | [learncpp.com](https://www.learncpp.com/) |
| MIT OCW 18.01SC | 5 units with 2, 3, 3, 3, 2 parts (13), plus an exam per unit and a final | [OCW](https://ocw.mit.edu/courses/18-01sc-single-variable-calculus-fall-2010/) |
| MIT OCW 18.06SC | Unit I 13 sessions, Unit II 11, Unit III 8 (32), plus review and exam pages | [OCW](https://ocw.mit.edu/courses/18-06sc-linear-algebra-fall-2011/) |
| Rosen, 7th edition | 13 chapter titles | [McGraw-Hill information center](https://highered.mheducation.com/sites/0073383090/information_center_view0/table_of_contents.html) |
| Strang, Linear Algebra and Its Applications, 4th ed. | 8 chapter titles and section titles for chapters 1, 2, 4, 5, 7 | [Cengage](https://www.cengage.com/c/linear-algebra-and-its-applications-4e-strang/9780030105678/) |
| Stat 110 | 35 videos in the playlist | [YouTube playlist](https://www.youtube.com/playlist?list=PL2SOU6wwxB0uwwH80KTQ6ht66KWxbzTIo) |

## Unverified (flagged `verified: false` in the app)

Page numbers per chapter for Ross and Strang could not be read from any accessible source. Publisher pages list titles only, Open Library gives total page counts only (Ross 10th: 528 pages, Strang 4th: 544 pages), and Internet Archive full text is lending-only. The chapter ranges you gave (Ross pp 1-467 in 10 chapters, Strang pp 1-459 in 8 chapters) are used as the book totals. Enter chapter pages from your own copy in the app; do not trust any number here for a chapter.

| Id | Why unverified |
|---|---|
| `ross-1` | Chapter title from the published list, not machine-checked; no per-chapter pages. |
| `ross-2` | Chapter title from the published list, not machine-checked; no per-chapter pages. |
| `ross-3` | Chapter title from the published list, not machine-checked; no per-chapter pages. |
| `ross-4` | Chapter title from the published list, not machine-checked; no per-chapter pages. |
| `ross-5` | Chapter title from the published list, not machine-checked; no per-chapter pages. |
| `ross-6` | Chapter title from the published list, not machine-checked; no per-chapter pages. |
| `ross-7` | Chapter title from the published list, not machine-checked; no per-chapter pages. |
| `ross-8` | Chapter title from the published list, not machine-checked; no per-chapter pages. |
| `ross-9` | Chapter title from the published list, not machine-checked; no per-chapter pages. |
| `ross-10` | Chapter title from the published list, not machine-checked; no per-chapter pages. |
| `strang-1` | Title verified; no per-chapter pages. |
| `strang-2` | Title verified; no per-chapter pages. |
| `strang-3` | Title verified; no per-chapter pages. |
| `strang-4` | Title verified; no per-chapter pages. |
| `strang-5` | Title verified; no per-chapter pages. |
| `strang-6` | Title verified; no per-chapter pages. |
| `strang-7` | Title verified; no per-chapter pages. |
| `strang-8` | Title verified; no per-chapter pages. |
| `bh-all` | Site redirects to a Google Drive PDF that could not be read. |
| `mit6006-psets` | You track 6 psets; the Spring 2020 OCW page lists Problem Sets 0 to 8, so confirm which offering you use. |
| `leetcode-150` | About 150 is your target (matches the NeetCode 150 list); count not checked. |
| `codeforces` | Open-ended; no total. |
| `ross` | Chapter title from the published list, not machine-checked; no per-chapter pages. |
| `strang` | Title verified; no per-chapter pages. |
| `bh` | Site redirects to a Google Drive PDF that could not be read. |
| `mit6006` | You track 6 psets; the Spring 2020 OCW page lists Problem Sets 0 to 8, so confirm which offering you use. |
| `leetcode` | About 150 is your target (matches the NeetCode 150 list); count not checked. |

## Editions

- Rosen: the edition of your physical copy is unknown. Defaults follow the 7th edition, whose 13 chapter titles were verified. The 8th edition is listed too but its publisher page returned Access Denied, so it is unverified (assumed to keep 13 chapters). The app tracks Rosen by chapter, not by page, until you tell it the edition.
- Ross 10th and Strang LAIA 4th: the editions named in your tracker. Blitzstein and Hwang and Stat 110 are optional companions; Strang's Introduction to Linear Algebra, used by the 18.06SC readings, is a different book from LAIA.

## Where sources do not line up

- **Stat 110 lectures to Ross ch 1-9.** Stat 110 runs about ch 1-8 of Ross in a different order (story proofs, Bayes and LOTUS early, Markov chains last). Ross ch 9 (Poisson process) is only partly covered and ch 10 (Simulation) not at all. Use Stat 110 per topic, not per lecture number. (unverified)
- **18.06SC units to Strang LAIA ch 1-6.** OCW readings follow the author's Introduction to Linear Algebra, whose chapter order differs from LAIA. Unit I is about LAIA ch 1-2, Unit II about ch 3-5, Unit III about ch 5-6 plus FFT and Jordan form in the appendix. LAIA ch 7-8 have no lectures. (unverified)
- **Blitzstein and Hwang to Ross.** Kept as an optional alternative. Its chapters 1-10 cover similar ground in a different order; the plan tracks Ross. (unverified)
- **Rosen ch 6-8 to Ross ch 1-3.** Counting and discrete probability overlap. Do Ross; use Rosen for counting exercises. (unverified)

## Reading pace data points (estimates)

You reported 9 pages in 3 hours and 10 pages in 4 hours, about 2.5 to 3 pages per hour when reading only. These are two observations, not a measured rate. The app should treat them as a starting estimate and replace them with your logged sessions.

## Tags

Each item is tagged essential, stretch or optional with a reason in `app/js/books.js`. Tags are the plan author's judgment against GATE CS and quant-interview needs, not facts about the books. Change them if your goals change.
