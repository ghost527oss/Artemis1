# 01 Roadmap and timeline

## One model: the effort model is the single authority

Every date, margin and conflict in the app and in this file comes from one calculation, the effort model (`app/js/pace.js`, `project()`). A block's length is the work left in it (chapters, pages, exercises, lectures, an exit test) divided by the lane's weekly hours, with your exam weeks taken out. The Dashboard, Timeline (chart, block tables and the "Blocks that end after a deadline" box), Planner, Risks, Reports, Targets, Milestones, the Syllabus "scheduled by" months and the Projects HFT28 link all read that same projection. There is no second, fixed-week calendar. The tables below are printed from the engine by `node scripts/gen-doc-tables.js` and checked against it by `tests/data.test.js`; do not edit them by hand.

The "weeks" numbers in `app/js/data.js` are not a schedule. They are used only as the work estimate of a block that has no tracked items (the GATE subject blocks studied from PW lectures, quant prep): weeks x the lane hours of a plan week.

Weekly hours are your TOTAL study time (docs/07): lane M + lane P + daily drills (Zetamac 10 min + Anki 15 min = 25 min a day, about 2.9 h a week) + the Sunday review (1 h). The lanes get the rest: weekly hours minus drills minus review. When both lanes have work they can start, the split is 55% lane M and 45% lane P (one constant, `LANE_SHARE` in `app/js/pace.js`). When one lane has nothing it can start (it is finished, or its next block waits for a fixed start date), the other lane gets all of the content hours, week by week. So finishing maths blocks early moves lane P's dates earlier, and the other way round. Exam weeks are drills only. Project hours (docs/11) are extra and separate.

<!-- gen:split -->
| Weekly hours (total) | For lanes | Lane M | Lane P | Drills (25 min a day) | Sunday review |
|---|---|---|---|---|---|
| 10 h | 6.1 h | 3.3 h | 2.7 h | 2.9 h | 1 h |
| 15 h | 11.1 h | 6.1 h | 5 h | 2.9 h | 1 h |
| 18 h | 14.1 h | 7.7 h | 6.3 h | 2.9 h | 1 h |
| 22 h | 18.1 h | 9.9 h | 8.1 h | 2.9 h | 1 h |
| 26 h | 22.1 h | 12.1 h | 9.9 h | 2.9 h | 1 h |
| 30 h | 26.1 h | 14.3 h | 11.7 h | 2.9 h | 1 h |
<!-- /gen:split -->

## Date rules

- Plan start: set by you in the app (default: your first logged session, or today until you log one). The dates in the tables below are computed from an example start of Mon 21 Dec 2026, 22 h a week, nothing logged, the standard plan size, and they shift with your real start. Weeks run Mon-Sun.
- Dates below assume no exam weeks (the earliest case). Exam days you add count as zero study days (drills only).
- Within a lane, blocks run in order: start = later of (previous block end + 1 day) and the block's "not before" date. Blocks with a "not before" date (the final GATE revision, statistics, interview prep) are fixed anchors; the gap before them is slack that absorbs slips.
- Add your real exam weeks in the app as soon as each timetable is out. The app recomputes; this file shows defaults only.
- Hard external deadlines ([04-competitions-deadlines.md](04-competitions-deadlines.md)) never move.
- Sections, units and exercise rules per block: [02-syllabus.md](02-syllabus.md). Books and links: [03-resources.md](03-resources.md).

## Main GATE attempt

GATE 2030 is the default main attempt and GATE 2029 is a practice (insurance) attempt. A GATE score is valid for 3 years and you graduate in 2030, so a Feb 2030 score is in time for 2030 M.Tech admission. The plan does not fit GATE 2029 at realistic hours (docs/10), and squeezing all GATE content into 2028 would displace the 2028 internship and project work. Settings, "Main GATE attempt", switches the plan to GATE 2029 as the main attempt; then the layout is the earlier one (see the table of changed blocks below).

With GATE 2030 as the main attempt the GATE content blocks feed the GATE 2030 date. The final revision and full-mock blocks (M16, P13) are fixed from 21 Dec 2029 to 17 Jan 2030, 16 days before the exam. Statistics (M17) and interview prep (P15) run before them, and the old conditional GATE 2030 block (M21) is folded into the final revision (its weak-topic repair from your GATE 2029 error log is part of M16), so nothing is done twice. Summer 2029 stays free for an internship.

<!-- gen:layout-diff -->
| Block | GATE 2030 main attempt (default) | GATE 2029 main attempt |
|---|---|---|
| M16 | 2029-12-21 to 2030-01-17 | 2029-01-27 to 2029-02-10 |
| M17 | 2029-08-13 to 2029-10-09 | 2029-02-11 to 2029-03-20 |
| M21 | not a block | 2029-09-03 to 2029-11-10 |
| P13 | 2029-12-21 to 2030-01-17 | 2028-12-21 to 2029-01-17 |
| P15 | 2029-08-01 to 2029-09-24 | 2029-08-01 to 2029-09-01 |
<!-- /gen:layout-diff -->

## Checkpoints (estimates)

Two informational checkpoints replace the old "1 Sep 2028: make GATE 2030 the main attempt" rule. Both dates are estimates and are shown as such in the app (Timeline, and a Risks note within 30 days).

<!-- gen:checkpoints -->
| Checkpoint (estimate) | Date | What to do | Margin of the GATE content (22 h, no exam weeks) |
|---|---|---|---|
| Full-length GATE mock: decide whether to sit GATE 2029 as a real attempt | 15 Oct 2028 | If the score is in your target band, switch Main GATE attempt to 2029 in Settings. If not, keep GATE 2029 as practice. |  |
| Check the essential GATE content is done before the final year | 1 Sep 2029 | If it is not, trim stretch items or accept the margin shown before GATE 2030. | 231 days of margin |
<!-- /gen:checkpoints -->

If you choose GATE 2029 as the main attempt, the old rule applies again: compare the end of M15 and P12 with the start of the sem 5 end-sems (docs/06).

## Exam weeks

No exam windows are assumed. The projected dates below are the plan with no exam weeks at all, so they are the earliest possible dates. Add your exam weeks in the app (Settings, or the exam-week shortcut): days inside them are not study days, blocks after them move later, and deadlines never move.

## How the plan reacts to hours and exam weeks

Margin before the exam, from the same engine, at the weekly hours shown. "Reference exam windows" are the 8 windows used by the tests (about 10 exam weeks a year: sem 2-5 mid-sems of 10 days and end-sems of 24 days). The GATE 2030 margin is capped at 16 days by the fixed final revision (it ends 17 Jan 2030, the exam is 2 Feb 2030). The GATE 2029 column is the same engine with GATE 2029 chosen as the main attempt.

<!-- gen:slip -->
| Weekly hours (total) | Exam weeks | GATE 2030 (main), likely | GATE 2029 (practice), likely | Other deadlines late |
|---|---|---|---|---|
| 18 h | no exam weeks | 8 days of margin | 271 days late | QF27, PROS28, ICPC27 |
| 18 h | reference exam windows | 93 days late | 407 days late | QF27, PROS28, ICPC27 |
| 20 h | no exam weeks | 13 days of margin | 104 days late | QF27, PROS28, ICPC27 |
| 20 h | reference exam windows | 13 days of margin | 275 days late | QF27, PROS28, ICPC27 |
| 22 h | no exam weeks | 16 days of margin | 7 days late | QF27, PROS28 |
| 22 h | reference exam windows | 16 days of margin | 143 days late | QF27, PROS28, ICPC27 |
| 26 h | no exam weeks | 21 days of margin | 22 days of margin | none |
| 26 h | reference exam windows | 21 days of margin | 3 days late | QF27, PROS28 |
| 30 h | no exam weeks | 25 days of margin | 26 days of margin | none |
| 30 h | reference exam windows | 25 days of margin | 26 days of margin | none |
<!-- /gen:slip -->

## Lane M: maths and theory (about 10 h a week at 22 h in total)

Hours = work left in the block (effort model). Start and End = projected dates, GATE 2030 layout, no exam weeks, 22 h.

<!-- gen:lane-m -->
| Id | Title | Hours | Start | End | Not before | Sources | Exit test |
|---|---|---|---|---|---|---|---|
| M1 | Proofs: recap Rosen 1.1-1.5, then 1.6-1.8 | 53.4 | 2026-12-21 | 2027-01-27 |  | Rosen | Ch 1 Supplementary Exercises timed, >=70%; mastery >=9/12 |
| M2 | Calculus I: differentiation and its applications | 36.3 | 2027-01-28 | 2027-02-22 |  | 18.01SC Units 1-2 | Unit 1 and Unit 2 exams timed, >=70% |
| M3 | Calculus II: definite integral, techniques of integration | 43 | 2027-02-23 | 2027-03-24 |  | 18.01SC Units 3-4 | Unit 3 and Unit 4 exams timed, >=70% |
| M4 | Sets, functions, sums, induction, counting | 203.6 | 2027-03-25 | 2027-08-14 |  | Rosen 2.1-2.4, 5.1-5.3, 6.1-6.5 | Ch 2, 5, 6 Supplementary sets timed, >=70% each |
| M5 | Probability I | 86 | 2027-08-15 | 2027-10-14 |  | Ross ch 1-4 (Stat 110 lectures optional) | Ross ch 1-4 self-test problems and exercises, timed, >=70% |
| M6 | Calculus III (series, Taylor; 2 wk) then Probability II (4 wk) | 66.7 | 2027-10-15 | 2027-11-30 |  | 18.01SC Unit 5; Ross ch 5-6 (Stat 110 lectures optional) | 18.01SC final exam (3 h) >=70%; Ross ch 5-6 self-test problems and exercises, timed, >=65% |
| M7 | Linear algebra I | 101 | 2027-12-01 | 2028-02-09 |  | Strang (Linear Algebra and Its Applications, 4th ed.) ch 1-4; 18.06SC Unit I + start of Unit II as the lectures | 18.06SC Unit I exam timed, >=70% |
| M8 | Linear algebra II | 66.6 | 2028-02-10 | 2028-03-27 |  | Strang (Linear Algebra and Its Applications, 4th ed.) ch 5-7; 18.06SC Units II-III as the lectures | Unit II and Unit III exams timed, >=70% |
| M9 | Probability III | 67.9 | 2028-03-28 | 2028-05-14 |  | Ross ch 7-9 (Stat 110 lectures optional) | Ross ch 7-9 self-test problems and exercises, timed, >=65% |
| M10 | GATE discrete maths completion | 163.4 | 2028-05-15 | 2028-09-06 |  | Rosen 8, 9, 10, 11.1; Applied Discrete Structures ch 11, 15; GATE Overflow PYQs | GATE DM PYQ set timed, >=70% |
| M11 | Multivariable, selective (2 wk), then GATE engineering maths PYQs (2 wk) | 39.8 | 2028-09-07 | 2028-10-04 |  | 18.02SC Unit 2, Unit 3 Part A; GATE Overflow | GATE engineering-maths PYQ set timed, >=70% |
| M12 | Quant probability I (entry: M9 done, Ross ch 1-9 mastery >=9/12) | 59.7 | 2028-10-05 | 2028-11-15 |  | Brainstellar, Mosteller | 20 unseen Brainstellar medium in 3 h, >=60% |
| M13 | TOC for GATE | 49.7 | 2028-11-16 | 2028-12-10 |  | PW lectures (Theory of Computation) + GATE Overflow PYQs | GATE TOC PYQ set timed, >=70% |
| M14 | Quant interview set: Zhou (3 wk), then Brainstellar hard and timed mental maths (2 wk) | 49.7 | 2028-12-11 | 2028-12-29 |  | Zhou; Brainstellar; Zetamac | 15 unseen Zhou problems >=60%; Zetamac >=40 |
| M15 | Compilers for GATE | 39.8 | 2028-12-30 | 2029-01-13 |  | PW lectures (Compiler Design) + GATE Overflow PYQs | GATE compilers PYQ set timed, >=70% |
| M17 | Statistics: MIT 18.650 Statistics for Applications, with Wasserman, All of Statistics | 99 | 2029-08-13 | 2029-10-09 | 2029-08-13 | 18.650 lecture slides and free problem sets; Wasserman, All of Statistics (ch 5-7, 9-11, 13) | 18.650 problem sets done; Wasserman ch 10 and 13 exercises, regression and hypothesis-testing questions timed, >=70% |
| M16 | GATE revision for the main attempt: maths, DM, TOC, compilers (3 wk), then GA and weak topics from your GATE 2029 error log (1 wk) | 39.8 | 2029-12-21 | 2030-01-17 | 2029-12-21 | GATE Overflow; own error log | Mixed timed PYQ sets >=75% |
<!-- /gen:lane-m -->

## Lane P: programming, CS, CP (about 8 h a week at 22 h in total, incl. 1-2 contests)

<!-- gen:lane-p -->
| Id | Title | Hours | Start | End | Not before | Sources | Exit test |
|---|---|---|---|---|---|---|---|
| P1 | C++ foundations | 130.5 | 2026-12-21 | 2027-04-11 |  | learncpp (selected), CSES Introductory | 10 CSES solved; 3 unseen easy problems in C++ in 90 min |
| P2 | STL and complexity | 59.3 | 2027-04-12 | 2027-06-01 |  | CPH ch 1-4, CSES Introductory + Sorting and Searching | CSES total ~34; 2 CF Div 4/3 contests with >=3 solves |
| P3 | Complete search, greedy, binary search, two pointers, prefix sums | 9.9 | 2027-06-02 | 2027-06-09 |  | CPH ch 5-6, 3.3, 8.1, 9.1; CSES S&S | CSES total ~44; CF rating trend up over last 4 contests |
| P4 | Recursion, backtracking, DP intro | 35.2 | 2027-06-10 | 2027-07-09 |  | CPH 5.3, ch 7; CSES DP | 8 CSES DP solved; 2 unseen DP problems in 60 min |
| P5 | Graphs, number theory basics | 109.7 | 2027-07-10 | 2027-10-11 |  | CPH ch 11-13, ch 21; CSES Graph, Mathematics; AtCoder ABC | CSES total >=60; ABC A-C in 60 min |
| P16 | Python for data and ML basics: pandas, then scikit-learn models and time-ordered validation | 33 | 2027-10-12 | 2027-11-08 |  | Kaggle Learn (Pandas, Intro to Machine Learning, Intermediate Machine Learning); scikit-learn user guide (logistic regression, gradient boosting, TimeSeriesSplit) | Logistic regression and gradient boosting fitted on a public dataset with TimeSeriesSplit, results written up on one page |
| P6 | GATE Programming and DS + Algorithms (10 wk), then trees, DSU, MST, segment tree (4 wk) | 153.1 | 2027-11-09 | 2028-03-19 |  | PW lectures (Programming and DS, Algorithms) + GATE Overflow PYQs; CPH ch 14-15, 9.2-9.3; CF Div 2 | GATE DS + Algo PYQ set timed >=70% |
| P8 | GATE Digital Logic | 32.6 | 2028-03-20 | 2028-04-16 |  | PW lectures (Digital Logic) + GATE Overflow PYQs | DL PYQ set timed >=70% |
| P9 | GATE Computer Organization and Architecture | 48.8 | 2028-04-17 | 2028-05-28 |  | PW lectures (Computer Organization and Architecture) + GATE Overflow PYQs | COA PYQ set timed >=70% |
| P10 | Interview sprint: timed OA sets, C++ questions, mock interviews | 27 | 2028-05-29 | 2028-06-20 |  | CF virtual contests; NeetCode 150 (missed patterns only); learncpp | 8 timed OA-style sets; 4 mock interviews logged |
| P11 | GATE OS | 40.7 | 2028-06-21 | 2028-07-25 |  | PW lectures (Operating System) + GATE Overflow PYQs | OS PYQ set timed >=70% |
| P12 | GATE DBMS (4 wk), then Computer Networks (5 wk) | 73.2 | 2028-07-26 | 2028-09-26 |  | PW lectures (Databases, Computer Networks) + GATE Overflow PYQs | DBMS and CN PYQ sets timed >=70% |
| P-extra | Items that sit in no block (essential first); they run before the next fixed block | 73.5 | 2028-09-27 | 2028-11-28 |  | Syllabus rows with no block |  |
| P15 | Interview prep for full-time recruiting | 81.4 | 2029-08-01 | 2029-09-24 | 2029-08-01 | CF virtual contests; NeetCode 150 (missed patterns only); Brainstellar; Zetamac | 8 timed OA-style sets; 6 mock interviews logged |
| P13 | GATE full mocks and CS revision | 32.6 | 2029-12-21 | 2030-01-17 | 2029-12-21 | Paid mock series (only spend); own error log | 8 full mocks; last 3 in the target rank band |
<!-- /gen:lane-p -->

Project work is not in these lanes. The order-book lab (stages 0 to 5) is tracked in the Projects view on its own project hours, see [11-projects.md](11-projects.md). Block ids keep their old numbers, so P7 and P14 no longer exist and P11 is GATE OS only (5 weeks).

One main subject per lane at a time. Blocks with two parts run them in the order and weeks given in the title. Daily drills (both lanes): Zetamac 10 min + Anki 15 min. Sunday: review + opportunity check, 1 h; from Sep 2028 also one GATE General Aptitude set. Templates: [07-weekly-structure.md](07-weekly-structure.md).

## Blocks that feed hard deadlines

Margin in days, no exam weeks / reference windows, at 22 h a week. Negative = the block ends after the deadline. These come from the same projection as the Dashboard and the Risks view.

<!-- gen:feeders -->
| Deadline (id in 04) | Blocks that feed it | Margin in days, no exam weeks / reference windows, 22 h | Reason |
|---|---|---|---|
| QF27, 2027-08-22 | M5 | -53 / -97 | Probability questions |
| ICPC27, 2027-10-15 | P5 | 4 / -40 | Graphs, DP |
| PROS28, 2028-04-14 | M9 | -30 / -132 | Probability and expected value |
| HFT28, 2028-07-01 | Projects Stage 2 (project hours, docs/11) | 25 / -43 | The quant dev signal; tracked in the Projects view, not in the study lanes |
| GATE30, 2030-02-02 (main attempt, default) | M10, M11, M13, M15, P6, P8, P9, P11, P12; final: M16, P13 | 385 / 249 (content); 16 / 16 (final) | All GATE subjects, then the fixed final revision from 21 Dec 2029 |
| GATE29, 2029-02-03 (practice attempt; main if you choose 2029) | M10, M11, M13, M15, P6, P8, P9, P11, P12; final: M16, P13 | 8 / -128 (content); -7 / -143 (final) | Same engine with the GATE 2029 layout (final revision fixed from 21 Dec 2028) |
<!-- /gen:feeders -->

PROS27 (Apr 2027) has no feeder block: Python is enough to take part. GATE29REG and GATE30REG (registration) feed nothing; do not miss them. The app warns when a block's projected end passes the deadline it feeds.

## After the final GATE blocks

Statistics (M17) and interview prep (P15) use the same engine as the rest: hours come from the content units (lectures, chapters, pages) at your pace, or from the planned weeks where there are no units. They do not feed the GATE checks. Dates in the tables above are the no-exam-weeks example; the app shows your own projection.

| Period | Lane M | Lane P | Notes |
|---|---|---|---|
| Feb 2029 | GATE 2029 (optional practice attempt) | | Sit it as a real try only if the Oct 2028 full mock is strong. Projects Stage 4 (backtester) runs on project hours after it |
| Feb-Jul 2029 | Content blocks, then free from the end of lane M | Items that sit in no block, then free | Summer 2029 internship if obtained, and slack |
| Aug-Oct 2029 | M17 Statistics (18.650 with Wasserman, All of Statistics), from 13 Aug 2029 | P15 Interview prep for full-time recruiting, from 1 Aug 2029 | Full-time recruiting runs Aug 2029-Jun 2030. On 1 Sep 2029 check the essential GATE content is done |
| 21 Dec 2029-17 Jan 2030 | M16 GATE revision | P13 GATE full mocks and CS revision | Fixed window, 16 days before the exam |
| Feb 2030 | GATE 2030 (main attempt) | | M.Tech counselling ~Mar-Jun 2030 |

Priority order across the whole degree: GATE essentials and core maths, probability and DSA first; quant interview probability and C++ systems next; statistics after GATE; optional chapters last. Which chapters of which book are needed, and when each is scheduled, is in [02-syllabus.md](02-syllabus.md).

The app starts with no progress: every chapter, topic, block and target reads zero until you log a session or tick a topic. Block items in the app are real chapters (for example M4 covers Rosen ch 2 to 8, one row each), so the timeline's per-block progress follows the chapter and topic ticks.

GATE subject blocks (M13, M15, P6, P8, P9, P11, P12, M16) study from PW lectures, one row per subject, with the official GATE 2027 topics as its topics. Those blocks run on their planned weeks. Once you enter a number of lectures for a subject, that subject's share of its block shrinks as you tick topics and log lectures; until then nothing changes. M17 is the 18.650 course with the Wasserman chapters as reading and exercises inside the same hours, so the work is counted once.
