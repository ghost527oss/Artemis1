# 01 Roadmap and timeline

## Date rules

- Default plan start: Mon 21 Dec 2026. Weeks run Mon-Sun. Dates below assume no exam or busy periods.
- Within a lane, blocks run in order: start = later of (previous block end + 1 day) and the block's "not before" date. The gaps marked "slack" absorb shifts.
- Exam or busy periods entered in the app push the current and later blocks of that lane. The app recomputes; this file shows defaults only.
- Hard external deadlines ([04-competitions-deadlines.md](04-competitions-deadlines.md)) never move.
- College exam dates are unknown. Add them in the app (Settings) as soon as each semester's timetable is out.
- Sections, units and exercise rules per block: [02-syllabus.md](02-syllabus.md). Books and links: [03-resources.md](03-resources.md).

## Lane M: maths and theory (10-12 h per college week)

| Id | Title | Weeks | Start | End | Not before | Sources | Exit test |
|---|---|---|---|---|---|---|---|
| M1 | Proofs: recap Rosen 1.1-1.5, then 1.6-1.8 | 5 | 2026-12-21 | 2027-01-24 | | Rosen | Ch 1 Supplementary Exercises timed, >=70%; mastery >=9/12 |
| M2 | Calculus I: differentiation and its applications | 5 | 2027-01-25 | 2027-02-28 | | 18.01SC Units 1-2 | Unit 1 and Unit 2 exams timed, >=70% |
| M3 | Calculus II: definite integral, techniques of integration | 5 | 2027-03-01 | 2027-04-04 | | 18.01SC Units 3-4 | Unit 3 and Unit 4 exams timed, >=70% |
| M4 | Sets, functions, sums, induction, counting | 5 | 2027-04-05 | 2027-05-09 | | Rosen 2.1-2.4, 5.1-5.3, 6.1-6.5 | Ch 2, 5, 6 Supplementary sets timed, >=70% each |
| M5 | Probability I | 6 | 2027-05-10 | 2027-06-20 | | B&H ch 1-4, Stat 110 | Stat 110 past exam questions on ch 1-4, timed, >=70% |
| M6 | Calculus III (series, Taylor; 2 wk) then Probability II (4 wk) | 6 | 2027-06-21 | 2027-08-01 | | 18.01SC Unit 5; B&H ch 5-7 | 18.01SC final exam (3 h) >=70%; B&H ch 5-7 exam questions >=65% |
| M7 | Linear algebra I | 6 | 2027-08-02 | 2027-09-12 | | Strang ch 1-4, 18.06SC Unit I + start of Unit II | 18.06SC Unit I exam timed, >=70% |
| M8 | Linear algebra II | 6 | 2027-09-13 | 2027-10-24 | | Strang ch 5-7, 18.06SC Units II-III | Unit II and Unit III exams timed, >=70% |
| M9 | Probability III | 5 | 2027-10-25 | 2027-11-28 | | B&H ch 8-10, Stat 110 | Stat 110 final-exam questions timed, >=65% |
| slack | Retests, college exams, deload | 5 | 2027-11-29 | 2028-01-02 | | | |
| M10 | GATE discrete maths completion | 6 | 2028-01-03 | 2028-02-13 | 2028-01-03 | Rosen 8, 9, 10, 11.1; GATE Overflow PYQs | GATE DM PYQ set timed, >=70% |
| M11 | Multivariable (selective) + GATE engineering maths PYQs | 4 | 2028-02-14 | 2028-03-12 | | 18.02SC Unit 2, Unit 3 Part A | GATE engineering-maths PYQ set timed, >=70% |
| M12 | Quant probability I (entry: M9 done, Stat 110 topics >=9/12) | 6 | 2028-03-13 | 2028-04-23 | | Brainstellar, Mosteller | 20 unseen Brainstellar medium in 3 h, >=60% |
| slack | College exams, retests | 5 | 2028-04-24 | 2028-05-28 | | | |
| M13 | TOC for GATE (5 wk), then Zhou probability and brain teasers (4 wk) | 9 | 2028-05-29 | 2028-07-30 | 2028-05-29 | Sipser or Linz; Zhou | GATE TOC PYQ set timed >=70%; 15 unseen Zhou problems >=60% |

## Lane P: programming, CS, CP (8-10 h per college week, incl. 1-2 contests)

| Id | Title | Weeks | Start | End | Not before | Sources | Exit test |
|---|---|---|---|---|---|---|---|
| P1 | C++ foundations | 5 | 2026-12-21 | 2027-01-24 | | learncpp (selected), CSES Introductory | 10 CSES solved; 3 unseen easy problems in C++ in 90 min |
| P2 | STL and complexity | 6 | 2027-01-25 | 2027-03-07 | | CPH ch 1-4, CSES Introductory + Sorting and Searching | CSES total ~34; 2 CF Div 4/3 contests with >=3 solves |
| P3 | Complete search, greedy, binary search, two pointers, prefix sums | 8 | 2027-03-08 | 2027-05-02 | | CPH ch 5-6, 3.3, 8.1, 9.1; CSES S&S | CSES total ~44; CF rating trend up over last 4 contests |
| P4 | Recursion, backtracking, DP intro | 6 | 2027-05-03 | 2027-06-13 | | CPH 5.3, ch 7; CSES DP | 8 CSES DP solved; 2 unseen DP problems in 60 min |
| P5 | Graphs, number theory basics | 7 | 2027-06-14 | 2027-08-01 | | CPH ch 11-13, ch 21; CSES Graph, Mathematics; AtCoder ABC | CSES total >=60; ABC A-C in 60 min |
| P6 | GATE Programming and DS + Algorithms; trees, DSU, MST, segment tree | 16 | 2027-08-02 | 2027-11-21 | | CLRS (selected), CPH ch 14-15, 9.2-9.3; CF Div 2 | GATE DS + Algo PYQ set timed >=70% |
| slack | ICPC prelim window, college exams | 6 | 2027-11-22 | 2028-01-02 | | | |
| P7 | GATE Digital Logic + Computer Organization | 10 | 2028-01-03 | 2028-03-12 | 2028-01-03 | Morris Mano; Hamacher or Patterson and Hennessy; PYQs | DL and COA PYQ sets timed >=70% |
| P8 | GATE OS + C++ concurrency basics + Project 1 (limit order book / matching engine) | 14 | 2028-03-13 | 2028-06-18 | | OSTEP, learncpp, cppreference | OS PYQs >=70%; Project 1 public with tests and latency benchmarks |
| slack | Project 1 polish, HFT applications open | 6 | 2028-06-19 | 2028-07-30 | | | |
| P9 | Interview sprint: DSA patterns + mock interviews | 11 | 2028-07-31 | 2028-10-15 | 2028-07-31 | NeetCode 150 | 150 done; 6 mock interviews logged |
| P10 | GATE DBMS, Networks, Compilers, then full mocks | 15 | 2028-10-16 | 2029-01-28 | 2028-10-16 | Korth, Kurose and Ross, Aho; mock series | 10 full mocks; last 3 averaging the target rank band |

Daily drills (both lanes): Zetamac 10 min + Anki 15 min. Sunday: review + opportunity check, 1 h. Templates: [07-weekly-structure.md](07-weekly-structure.md).

## Blocks that feed hard deadlines

| Deadline (id in 04) | Should be done before | Reason |
|---|---|---|
| PROS27, Apr 2027 | none (practice run) | Python is enough to take part |
| QF27, ~Aug 2027 | M5 | Probability questions |
| ICPC27, ~Oct-Nov 2027 | P5 | Graphs, DP |
| PROS28, Apr 2028 | M9; M12 in progress | Probability and expected value |
| HFT28, ~Jul-Aug 2028 | P8 (Project 1 shipped) | The quant dev signal |
| GATE29REG, ~Sep 2028 | none | Register; do not miss |
| GATE29, ~Feb 2029 | M10, M11, M13, P6, P7, P8, P10 | All GATE subjects |

The app warns when a block's projected end passes the deadline it feeds.

## Year 3 and year 4 outline (no block ids)

| Period | Lane M | Lane P | Notes |
|---|---|---|---|
| Aug-Oct 2028 | Quant interview set: Zhou, Brainstellar hard, mental maths | P9 | Apply to every eligible HFT/quant/SWE intern posting within 72 h |
| Oct 2028-Feb 2029 | GATE maths, DM, TOC revision | P10 | Full mocks weekly from Dec 2028 |
| Feb 2029 | GATE 2029 (attempt 1) | | |
| Mar-Jul 2029 | Statistics (18.650), ML depth (ISLP), market microstructure basics | Project 2 or open-source work | Summer 2029 internship if obtained |
| Aug 2029-Jun 2030 | Full-time recruiting | | GATE 2030 (attempt 2) only if attempt 1 is weak; M.Tech counselling ~Mar-Jun 2030 |
