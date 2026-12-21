# 01 Roadmap and timeline

## Date rules

- Plan start: set by you in the app (default: your first logged session, or today until you log one). The dates in the tables below are computed from an example start of Mon 21 Dec 2026 and shift with your real start. Weeks run Mon-Sun.
- Dates below assume no exam weeks (the earliest case). Exam days you add count as zero study days (drills only).
- Within a lane, blocks run in order: start = later of (previous block end + 1 day) and the block's "not before" date. "Slack" rows are the gaps before an anchored block; they absorb slips.
- Add your real exam weeks in the app as soon as each timetable is out. The app recomputes; this file shows defaults only.
- An unfinished block past its end is extended to today in the app, so later blocks and deadline warnings show the slip at once.
- Hard external deadlines ([04-competitions-deadlines.md](04-competitions-deadlines.md)) never move.
- Sections, units and exercise rules per block: [02-syllabus.md](02-syllabus.md). Books and links: [03-resources.md](03-resources.md).

## Exam weeks

No exam windows are assumed. The projected dates below are the plan with no exam weeks at all, so they are the earliest possible dates. Add your exam weeks in the app (Settings, or the exam-week shortcut): days inside them are not study days, blocks after them move later, and deadlines never move.

## How much slip the plan absorbs

| Situation (reference scenario checked with the app's scheduler: about 10 exam weeks a year, sem 2-5 mid-sems of 10 days and end-sems of 24 days) | Result |
|---|---|
| Reference scenario windows | No deadline conflicts. Last content blocks end in Oct 2028, 4-5 weeks before the end-sems. M16 and P13 end 17 days before GATE 2029 |
| Each window 3 days longer (+24 days in total) | No conflicts, checkpoint does not trip (M15 ends 12 Nov 2028, P12 ends 19 Nov 2028) |
| Each window 4 days longer (+32 days in total) | No GATE 2029 conflict, but the GATE 2030 checkpoint trips: P12 ends 24 Dec 2028, after the assumed start of the sem 5 end-sems (27 Nov 2028) |
| Each window 5 days longer (+40 days in total) | No GATE 2029 conflict, checkpoint tripped (P12 ends 1 Jan 2029); P13's margin drops to 5 days |
| Each window 7 days longer (+56 days) | GATE 2029 conflicts (M16 4 days late, P13 11 days late) |
| Sem 5 end-sems (X8) end up to 17 days later | No conflicts. 18 days later: M16 and P13 1 day late |
| Up to 17 days lost (illness, family) between 21 Dec 2028 and GATE | No conflicts. More: M16 and P13 late |
| Sem 1 exams 21 Dec 2026-13 Jan 2027 (if still ahead) | M5 misses QF27 by 2 days; nothing else |
| 21 h college weeks instead of 22 | No conflicts; margin 16 days |
| 20 h college weeks | GATE 2029 conflicts (M16 9 days late, P13 15 days late) |
| 18 h college weeks | QF27, ICPC27, PROS28 and GATE 2029 all conflict |

The slack before the end-sems absorbs slips in content blocks. It cannot absorb anything after 20 Dec 2028: there the only buffer is the 17 days before GATE 2029. Possible but hard: the plan needs about 22 h in every non-exam week. The checkpoint rule in [06-milestones-reviews-decisions.md](06-milestones-reviews-decisions.md) moves the main GATE attempt to 2030 if M15 or P12 is projected to end on or after the first day of the sem 5 end-semester exams, or a GATE 2029 conflict shows. In the table that trips at about 4 days of extra exam time per window (32 days in total), before any GATE 2029 conflict does. The app computes the checkpoint date from your exam weeks (assumed 27 Nov 2028 until you enter them).

## Lane M: maths and theory (10-12 h per college week)

| Id | Title | Weeks | Start | End | Not before | Sources | Exit test |
|---|---|---|---|---|---|---|---|
| M1 | Proofs: recap Rosen 1.1-1.5, then 1.6-1.8 | 5 | 2026-12-21 | 2027-01-24 | | Rosen | Ch 1 Supplementary Exercises timed, >=70%; mastery >=9/12 |
| M2 | Calculus I: differentiation and its applications | 5 | 2027-01-25 | 2027-02-28 | | 18.01SC Units 1-2 | Unit 1 and Unit 2 exams timed, >=70% |
| M3 | Calculus II: definite integral, techniques of integration | 5 | 2027-03-01 | 2027-04-04 | | 18.01SC Units 3-4 | Unit 3 and Unit 4 exams timed, >=70% |
| M4 | Sets, functions, sums, induction, counting | 6 | 2027-04-05 | 2027-05-16 | | Rosen 2.1-2.4, 5.1-5.3, 6.1-6.5 | Ch 2, 5, 6 Supplementary sets timed, >=70% each |
| M5 | Probability I | 6 | 2027-05-17 | 2027-06-27 | | B&H ch 1-4, Stat 110 | Stat 110 past exam questions on ch 1-4, timed, >=70% |
| M6 | Calculus III (series, Taylor; 2 wk) then Probability II (4 wk) | 6 | 2027-06-28 | 2027-08-08 | | 18.01SC Unit 5; B&H ch 5-7 | 18.01SC final exam (3 h) >=70%; B&H ch 5-7 exam questions >=65% |
| M7 | Linear algebra I | 6 | 2027-08-09 | 2027-09-19 | | Strang ch 1-4, 18.06SC Unit I + start of Unit II | 18.06SC Unit I exam timed, >=70% |
| M8 | Linear algebra II | 6 | 2027-09-20 | 2027-10-31 | | Strang ch 5-7, 18.06SC Units II-III | Unit II and Unit III exams timed, >=70% |
| M9 | Probability III | 5 | 2027-11-01 | 2027-12-05 | | B&H ch 8-10, Stat 110 | Stat 110 final-exam questions timed, >=65% |
| M10 | GATE discrete maths completion | 6 | 2027-12-06 | 2028-01-16 | | Rosen 8, 9, 10, 11.1; Applied Discrete Structures ch 11, 15; GATE Overflow PYQs | GATE DM PYQ set timed, >=70% |
| M11 | Multivariable, selective (2 wk), then GATE engineering maths PYQs (2 wk) | 4 | 2028-01-17 | 2028-02-13 | | 18.02SC Unit 2, Unit 3 Part A; GATE Overflow | GATE engineering-maths PYQ set timed, >=70% |
| M12 | Quant probability I (entry: M9 done, Stat 110 topics >=9/12) | 6 | 2028-02-14 | 2028-03-26 | | Brainstellar, Mosteller | 20 unseen Brainstellar medium in 3 h, >=60% |
| M13 | TOC for GATE | 5 | 2028-03-27 | 2028-04-30 | | PW lectures (Theory of Computation) + GATE Overflow PYQs | GATE TOC PYQ set timed, >=70% |
| M14 | Quant interview set: Zhou (3 wk), then Brainstellar hard and timed mental maths (2 wk) | 5 | 2028-05-01 | 2028-06-04 | | Zhou; Brainstellar; Zetamac | 15 unseen Zhou problems >=60%; Zetamac >=40 |
| M15 | Compilers for GATE | 4 | 2028-06-05 | 2028-07-02 | | PW lectures (Compiler Design) + GATE Overflow PYQs | GATE compilers PYQ set timed, >=70% |
| slack | First GATE revision pass (mixed PYQ sets), retests, end-sems | ~8 | 2028-10-23 | 2028-12-20 | | | |
| M16 | GATE revision: maths, DM, TOC, compilers (3 wk), then GA and weak topics (1 wk) | 4 | 2028-12-21 | 2029-01-17 | 2028-12-21 | GATE Overflow; own error log | Mixed timed PYQ sets >=75% |
| M17 | Statistics: MIT 18.650 Statistics for Applications, with Wasserman, All of Statistics | 10 | 2029-02-05 | 2029-04-15 | 2029-02-05 | 18.650 lecture slides and free problem sets; Wasserman, All of Statistics (ch 5-7, 9-11, 13) | 18.650 problem sets done; Wasserman ch 10 and 13 exercises, regression and hypothesis-testing questions timed, >=70% |
| M21 | GATE 2030 attempt 2 preparation (only if attempt 1 is weak) | 18 | 2029-09-03 | 2030-01-06 | 2029-09-03 | GATE Overflow; own error log from GATE 2029 | Mixed timed PYQ sets >=75% |

## Lane P: programming, CS, CP (8-10 h per college week, incl. 1-2 contests)

| Id | Title | Weeks | Start | End | Not before | Sources | Exit test |
|---|---|---|---|---|---|---|---|
| P1 | C++ foundations | 5 | 2026-12-21 | 2027-01-24 | | learncpp (selected), CSES Introductory | 10 CSES solved; 3 unseen easy problems in C++ in 90 min |
| P2 | STL and complexity | 6 | 2027-01-25 | 2027-03-07 | | CPH ch 1-4, CSES Introductory + Sorting and Searching | CSES total ~34; 2 CF Div 4/3 contests with >=3 solves |
| P3 | Complete search, greedy, binary search, two pointers, prefix sums | 7 | 2027-03-08 | 2027-04-25 | | CPH ch 5-6, 3.3, 8.1, 9.1; CSES S&S | CSES total ~44; CF rating trend up over last 4 contests |
| P4 | Recursion, backtracking, DP intro | 6 | 2027-04-26 | 2027-06-06 | | CPH 5.3, ch 7; CSES DP | 8 CSES DP solved; 2 unseen DP problems in 60 min |
| P5 | Graphs, number theory basics | 7 | 2027-06-07 | 2027-07-25 | | CPH ch 11-13, ch 21; CSES Graph, Mathematics; AtCoder ABC | CSES total >=60; ABC A-C in 60 min |
| P6 | GATE Programming and DS + Algorithms (10 wk), then trees, DSU, MST, segment tree (4 wk) | 14 | 2027-07-26 | 2027-10-31 | | PW lectures (Programming and DS, Algorithms) + GATE Overflow PYQs; CPH ch 14-15, 9.2-9.3; CF Div 2 | GATE DS + Algo PYQ set timed >=70% |
| P7 | Project 1 MVP: C++ limit order book and matching engine (single-threaded) | 6 | 2027-11-01 | 2027-12-12 | | learncpp, cppreference | Public repo with unit tests, replay test and latency benchmark (median, p99) |
| P8 | GATE Digital Logic | 4 | 2027-12-13 | 2028-01-09 | | PW lectures (Digital Logic) + GATE Overflow PYQs | DL PYQ set timed >=70% |
| P9 | GATE Computer Organization and Architecture | 6 | 2028-01-10 | 2028-02-20 | | PW lectures (Computer Organization and Architecture) + GATE Overflow PYQs | COA PYQ set timed >=70% |
| P10 | Interview sprint: timed OA sets, C++ questions, mock interviews | 4 | 2028-02-21 | 2028-03-19 | | CF virtual contests; NeetCode 150 (missed patterns only); learncpp | 8 timed OA-style sets; 4 mock interviews logged |
| P11 | GATE OS (5 wk), then Project 1 v2: threads and a lock-free queue (2 wk) | 7 | 2028-03-20 | 2028-05-07 | | PW lectures (Operating System) + GATE Overflow PYQs; cppreference (std::thread, std::atomic) | OS PYQ set timed >=70%; v2 benchmark published |
| P12 | GATE DBMS (4 wk), then Computer Networks (5 wk) | 9 | 2028-05-08 | 2028-07-09 | | PW lectures (Databases, Computer Networks) + GATE Overflow PYQs | DBMS and CN PYQ sets timed >=70% |
| slack | First GATE revision pass (mixed PYQ sets), retests, end-sems | ~7 | 2028-10-30 | 2028-12-20 | | | |
| P13 | GATE full mocks and CS revision | 4 | 2028-12-21 | 2029-01-17 | 2028-12-21 | Paid mock series (only spend); own error log | 8 full mocks; last 3 in the target rank band |
| P14 | Project 2 or open-source contributions | 10 | 2029-02-05 | 2029-04-15 | 2029-02-05 | Own project; cppreference or the project's own docs | Public repo or merged pull requests, with a README that says what you measured |
| P15 | Interview prep for full-time recruiting | 10 | 2029-08-01 | 2029-10-09 | 2029-08-01 | CF virtual contests; NeetCode 150 (missed patterns only); Brainstellar; Zetamac | 8 timed OA-style sets; 6 mock interviews logged |

One main subject per lane at a time. Blocks with two parts run them in the order and weeks given in the title. Daily drills (both lanes): Zetamac 10 min + Anki 15 min. Sunday: review + opportunity check, 1 h; from Sep 2028 also one GATE General Aptitude set. Templates: [07-weekly-structure.md](07-weekly-structure.md).

## Blocks that feed hard deadlines

| Deadline (id in 04) | Should be done before | Margin with no exam weeks | Reason |
|---|---|---|---|
| PROS27, Apr 2027 | none (practice run) | | Python is enough to take part |
| QF27, ~Aug 2027 | M5 | 56 days | Probability questions |
| ICPC27, ~Oct-Nov 2027 | P5 | 82 days | Graphs, DP |
| PROS28, Apr 2028 | M9 | 131 days | Probability and expected value |
| HFT28, ~Jul-Aug 2028 | P7 (Project 1 MVP shipped) | 202 days | The quant dev signal; P10 sprint runs in June, just before postings |
| GATE29REG, ~Sep 2028 | none | | Register; do not miss |
| GATE29, ~Feb 2029 | M10, M11, M13, M15, M16, P6, P8, P9, P11, P12, P13 | content 209+ days; M16 and P13 17 days | All GATE subjects done before the Nov-Dec 2028 end-sems |

The app warns when a block's projected end passes the deadline it feeds.

## After GATE 2029 (blocks M17, M21, P14 and P15)

These blocks use the same engine as the rest: hours come from the content units (lectures, chapters, pages) at your pace, or from the planned weeks where there are no units. They never count toward the GATE 2029 checks or the checkpoint. Dates in the tables above are the no-exam-weeks example; the app shows your own projection.

| Period | Lane M | Lane P | Notes |
|---|---|---|---|
| Feb 2029 | GATE 2029 (attempt 1) | | Blocks below start after the exam |
| Feb-Apr 2029 | M17 Statistics (18.650 with Wasserman, All of Statistics) | P14 Project 2 or open source | Both run side by side, 10 weeks each, 5 Feb to 15 Apr 2029 |
| May-Jul 2029 | Free | Free | Summer 2029 internship if obtained, slack, GATE 2029 result |
| Aug-Oct 2029 | M21 GATE 2030 prep from 3 Sep 2029, only if attempt 1 is weak (decide by Aug 2029) | P15 Interview prep for full-time recruiting, 1 Aug to 9 Oct | Full-time recruiting runs Aug 2029-Jun 2030 |
| Jan-Jun 2030 | GATE 2030 (attempt 2) only if needed, Feb 2030 | | M.Tech counselling ~Mar-Jun 2030 |

Priority order across the whole degree: GATE essentials and core maths, probability and DSA first; quant interview probability and C++ systems next; statistics after GATE; optional chapters last. Which chapters of which book are needed, and when each is scheduled, is in [02-syllabus.md](02-syllabus.md).

The app starts with no progress: every chapter, topic, block and target reads zero until you log a session or tick a topic. Block items in the app are real chapters (for example M4 covers Rosen ch 2 to 8, one row each), so the timeline's per-block progress follows the chapter and topic ticks.

GATE subject blocks (M13, M15, P6, P8, P9, P11, P12, M16) study from PW lectures, one row per subject, with the official GATE 2027 topics as its topics. Those blocks run on their planned weeks. Once you enter a number of lectures for a subject, that subject's share of its block shrinks as you tick topics and log lectures; until then nothing changes. M17 is the 18.650 course with the Wasserman chapters as reading and exercises inside the same hours, so the work is counted once.
