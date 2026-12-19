# 01 Roadmap and timeline

## Date rules

- Default plan start: Mon 21 Dec 2026. Weeks run Mon-Sun.
- Dates below include the 8 estimated college exam windows listed next. Exam days count as zero study days (drills only).
- Within a lane, blocks run in order: start = later of (previous block end + 1 day) and the block's "not before" date. "Slack" rows are the gaps before an anchored block; they absorb slips.
- Replace the estimates with your real timetable in the app (Settings) as soon as each one is out. The app recomputes; this file shows defaults only.
- An unfinished block past its end is extended to today in the app, so later blocks and deadline warnings show the slip at once.
- Hard external deadlines ([04-competitions-deadlines.md](04-competitions-deadlines.md)) never move.
- Sections, units and exercise rules per block: [02-syllabus.md](02-syllabus.md). Books and links: [03-resources.md](03-resources.md).

## Estimated college exam windows

Mid-sem window: 1 week before the first paper to the last paper (10 days). End-sem window: 2 weeks before to the last paper (24 days). About 10 weeks per year. If your semester 1 exams are still ahead (Dec 2026 or Jan 2027), add them too; the app asks on the Dashboard until you answer.

| Id | Exams | Start | End |
|---|---|---|---|
| X1 | Sem 2 mid-sems | 2027-03-08 | 2027-03-17 |
| X2 | Sem 2 end-sems | 2027-05-10 | 2027-06-02 |
| X3 | Sem 3 mid-sems | 2027-09-27 | 2027-10-06 |
| X4 | Sem 3 end-sems | 2027-11-29 | 2027-12-22 |
| X5 | Sem 4 mid-sems | 2028-03-06 | 2028-03-15 |
| X6 | Sem 4 end-sems | 2028-05-08 | 2028-05-31 |
| X7 | Sem 5 mid-sems | 2028-09-25 | 2028-10-04 |
| X8 | Sem 5 end-sems | 2028-11-27 | 2028-12-20 |

## How much slip the plan absorbs

| Situation (checked with the app's scheduler) | Result |
|---|---|
| Estimated windows as above | No deadline conflicts. Last content blocks end in Oct 2028, 4-5 weeks before the end-sems. M16 and P13 end 17 days before GATE 2029 |
| Each window 5 days longer (+40 days in total) | Still no conflicts; P13's margin drops to 5 days |
| Each window 7 days longer (+56 days) | GATE 2029 conflicts (M16 4 days late, P13 11 days late) |
| Sem 5 end-sems (X8) end up to 17 days later | No conflicts. 18 days later: M16 and P13 1 day late |
| Up to 17 days lost (illness, family) between 21 Dec 2028 and GATE | No conflicts. More: M16 and P13 late |
| Sem 1 exams 21 Dec 2026-13 Jan 2027 (if still ahead) | M5 misses QF27 by 2 days; nothing else |
| 21 h college weeks instead of 22 | No conflicts; margin 16 days |
| 20 h college weeks | GATE 2029 conflicts (M16 9 days late, P13 15 days late) |
| 18 h college weeks | QF27, ICPC27, PROS28 and GATE 2029 all conflict |

The slack before the end-sems absorbs slips in content blocks. It cannot absorb anything after 20 Dec 2028: there the only buffer is the 17 days before GATE 2029. Possible but hard: the plan needs about 22 h in every non-exam week. The checkpoint rule in [06-milestones-reviews-decisions.md](06-milestones-reviews-decisions.md) moves the main GATE attempt to 2030 only if content (M15 or P12) runs into the sem 5 end-sems (about 4 weeks of total slip) or a GATE 2029 conflict shows.

## Lane M: maths and theory (10-12 h per college week)

| Id | Title | Weeks | Start | End | Not before | Sources | Exit test |
|---|---|---|---|---|---|---|---|
| M1 | Proofs: recap Rosen 1.1-1.5, then 1.6-1.8 | 5 | 2026-12-21 | 2027-01-24 | | Rosen | Ch 1 Supplementary Exercises timed, >=70%; mastery >=9/12 |
| M2 | Calculus I: differentiation and its applications | 5 | 2027-01-25 | 2027-02-28 | | 18.01SC Units 1-2 | Unit 1 and Unit 2 exams timed, >=70% |
| M3 | Calculus II: definite integral, techniques of integration | 5 | 2027-03-01 | 2027-04-14 | | 18.01SC Units 3-4 | Unit 3 and Unit 4 exams timed, >=70% |
| M4 | Sets, functions, sums, induction, counting | 6 | 2027-04-15 | 2027-06-19 | | Rosen 2.1-2.4, 5.1-5.3, 6.1-6.5 | Ch 2, 5, 6 Supplementary sets timed, >=70% each |
| M5 | Probability I | 6 | 2027-06-20 | 2027-07-31 | | B&H ch 1-4, Stat 110 | Stat 110 past exam questions on ch 1-4, timed, >=70% |
| M6 | Calculus III (series, Taylor; 2 wk) then Probability II (4 wk) | 6 | 2027-08-01 | 2027-09-11 | | 18.01SC Unit 5; B&H ch 5-7 | 18.01SC final exam (3 h) >=70%; B&H ch 5-7 exam questions >=65% |
| M7 | Linear algebra I | 6 | 2027-09-12 | 2027-11-02 | | Strang ch 1-4, 18.06SC Unit I + start of Unit II | 18.06SC Unit I exam timed, >=70% |
| M8 | Linear algebra II | 6 | 2027-11-03 | 2028-01-07 | | Strang ch 5-7, 18.06SC Units II-III | Unit II and Unit III exams timed, >=70% |
| M9 | Probability III | 5 | 2028-01-08 | 2028-02-11 | | B&H ch 8-10, Stat 110 | Stat 110 final-exam questions timed, >=65% |
| M10 | GATE discrete maths completion | 6 | 2028-02-12 | 2028-04-03 | | Rosen 8, 9, 10, 11.1; GATE Overflow PYQs | GATE DM PYQ set timed, >=70% |
| M11 | Multivariable, selective (2 wk), then GATE engineering maths PYQs (2 wk) | 4 | 2028-04-04 | 2028-05-01 | | 18.02SC Unit 2, Unit 3 Part A; GATE Overflow | GATE engineering-maths PYQ set timed, >=70% |
| M12 | Quant probability I (entry: M9 done, Stat 110 topics >=9/12) | 6 | 2028-05-02 | 2028-07-06 | | Brainstellar, Mosteller | 20 unseen Brainstellar medium in 3 h, >=60% |
| M13 | TOC for GATE | 5 | 2028-07-07 | 2028-08-10 | | Sipser or Linz; GATE Overflow | GATE TOC PYQ set timed, >=70% |
| M14 | Quant interview set: Zhou (3 wk), then Brainstellar hard and timed mental maths (2 wk) | 5 | 2028-08-11 | 2028-09-14 | | Zhou; Brainstellar; Zetamac | 15 unseen Zhou problems >=60%; Zetamac >=40 |
| M15 | Compilers for GATE | 4 | 2028-09-15 | 2028-10-22 | | Aho et al.; GATE Overflow | GATE compilers PYQ set timed, >=70% |
| slack | First GATE revision pass (mixed PYQ sets), retests, end-sems | ~8 | 2028-10-23 | 2028-12-20 | | | |
| M16 | GATE revision: maths, DM, TOC, compilers (3 wk), then GA and weak topics (1 wk) | 4 | 2028-12-21 | 2029-01-17 | 2028-12-21 | GATE Overflow; own error log | Mixed timed PYQ sets >=75% |

## Lane P: programming, CS, CP (8-10 h per college week, incl. 1-2 contests)

| Id | Title | Weeks | Start | End | Not before | Sources | Exit test |
|---|---|---|---|---|---|---|---|
| P1 | C++ foundations | 5 | 2026-12-21 | 2027-01-24 | | learncpp (selected), CSES Introductory | 10 CSES solved; 3 unseen easy problems in C++ in 90 min |
| P2 | STL and complexity | 6 | 2027-01-25 | 2027-03-07 | | CPH ch 1-4, CSES Introductory + Sorting and Searching | CSES total ~34; 2 CF Div 4/3 contests with >=3 solves |
| P3 | Complete search, greedy, binary search, two pointers, prefix sums | 7 | 2027-03-18 | 2027-05-05 | | CPH ch 5-6, 3.3, 8.1, 9.1; CSES S&S | CSES total ~44; CF rating trend up over last 4 contests |
| P4 | Recursion, backtracking, DP intro | 6 | 2027-05-06 | 2027-07-10 | | CPH 5.3, ch 7; CSES DP | 8 CSES DP solved; 2 unseen DP problems in 60 min |
| P5 | Graphs, number theory basics | 7 | 2027-07-11 | 2027-08-28 | | CPH ch 11-13, ch 21; CSES Graph, Mathematics; AtCoder ABC | CSES total >=60; ABC A-C in 60 min |
| P6 | GATE Programming and DS + Algorithms (10 wk), then trees, DSU, MST, segment tree (4 wk) | 14 | 2027-08-29 | 2028-01-07 | | CLRS (selected), GATE Overflow; CPH ch 14-15, 9.2-9.3; CF Div 2 | GATE DS + Algo PYQ set timed >=70% |
| P7 | Project 1 MVP: C++ limit order book and matching engine (single-threaded) | 6 | 2028-01-08 | 2028-02-18 | | learncpp, cppreference | Public repo with unit tests, replay test and latency benchmark (median, p99) |
| P8 | GATE Digital Logic | 4 | 2028-02-19 | 2028-03-27 | | Morris Mano; GATE Overflow | DL PYQ set timed >=70% |
| P9 | GATE Computer Organization and Architecture | 6 | 2028-03-28 | 2028-06-01 | | Hamacher or Patterson and Hennessy; GATE Overflow | COA PYQ set timed >=70% |
| P10 | Interview sprint: timed OA sets, C++ questions, mock interviews | 4 | 2028-06-02 | 2028-06-29 | | CF virtual contests; NeetCode 150 (missed patterns only); learncpp | 8 timed OA-style sets; 4 mock interviews logged |
| P11 | GATE OS (5 wk), then Project 1 v2: threads and a lock-free queue (2 wk) | 7 | 2028-06-30 | 2028-08-17 | | OSTEP; cppreference (std::thread, std::atomic) | OS PYQ set timed >=70%; v2 benchmark published |
| P12 | GATE DBMS (4 wk), then Computer Networks (5 wk) | 9 | 2028-08-18 | 2028-10-29 | | Korth; Kurose and Ross; GATE Overflow | DBMS and CN PYQ sets timed >=70% |
| slack | First GATE revision pass (mixed PYQ sets), retests, end-sems | ~7 | 2028-10-30 | 2028-12-20 | | | |
| P13 | GATE full mocks and CS revision | 4 | 2028-12-21 | 2029-01-17 | 2028-12-21 | Paid mock series (only spend); own error log | 8 full mocks; last 3 in the target rank band |

One main subject per lane at a time. Blocks with two parts run them in the order and weeks given in the title. Daily drills (both lanes): Zetamac 10 min + Anki 15 min. Sunday: review + opportunity check, 1 h; from Sep 2028 also one GATE General Aptitude set. Templates: [07-weekly-structure.md](07-weekly-structure.md).

## Blocks that feed hard deadlines

| Deadline (id in 04) | Should be done before | Margin with estimates | Reason |
|---|---|---|---|
| PROS27, Apr 2027 | none (practice run) | | Python is enough to take part |
| QF27, ~Aug 2027 | M5 | 22 days | Probability questions |
| ICPC27, ~Oct-Nov 2027 | P5 | 48 days | Graphs, DP |
| PROS28, Apr 2028 | M9 | 63 days | Probability and expected value |
| HFT28, ~Jul-Aug 2028 | P7 (Project 1 MVP shipped) | 134 days | The quant dev signal; P10 sprint runs in June, just before postings |
| GATE29REG, ~Sep 2028 | none | | Register; do not miss |
| GATE29, ~Feb 2029 | M10, M11, M13, M15, M16, P6, P8, P9, P11, P12, P13 | content 97+ days; M16 and P13 17 days | All GATE subjects done before the Nov-Dec 2028 end-sems |

The app warns when a block's projected end passes the deadline it feeds.

## After the scheduled blocks (outline, no block ids)

| Period | Lane M | Lane P | Notes |
|---|---|---|---|
| Feb 2029 | GATE 2029 (attempt 1) | | |
| Mar-Jul 2029 | Statistics (18.650), ML depth (ISLP), market microstructure basics | Project 2 or open-source work | Summer 2029 internship if obtained |
| Aug 2029-Jun 2030 | Full-time recruiting | | GATE 2030 (attempt 2) only if attempt 1 is weak; M.Tech counselling ~Mar-Jun 2030 |
