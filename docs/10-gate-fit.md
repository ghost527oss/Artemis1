# 10 Does the plan fit before GATE 2030 (main) and GATE 2029 (practice)?

Computed with the app's effort model (`app/js/pace.js`, `pace.fitReport`) from an example plan start of Mon 21 Dec 2026, with nothing logged. The app uses your own start and weekly hours instead. GATE 2030 is the default main attempt (expected 2 Feb 2030) and GATE 2029 is a practice attempt (expected 3 Feb 2029). "Margin" is the days between the likely end of the last GATE-linked block and the exam. With GATE 2030 the last blocks are the final revision and mocks (M16 and P13), fixed from 21 Dec 2029 to 17 Jan 2030, so the best possible margin is 16 days. With GATE 2029 chosen they are fixed from 21 Dec 2028 (best possible margin 17 days).

All tables below are printed from the engine by `node scripts/gen-doc-tables.js` and checked against it by `tests/data.test.js`. Do not edit them by hand. The dates and numbers are the single projection the whole app uses (docs/01).

## Assumptions (all estimates)

- Weekly hours are the TOTAL study time: 22 h = about 18 h for lanes + 3 h drills (25 min a day, docs/07) + 1 h Sunday review. The lanes get the hours left after drills and review, split 55% lane M and 45% lane P while both lanes have work they can start; a lane with nothing to start hands all its hours to the other. Exam weeks are drills only. Companion resources (18.06SC, Stat 110) add no hours of their own, only the problem sets and unit exams of 18.06SC (3 h a unit); see docs/02. The tables run at 22 h and at 26 h.
- Study rates are the defaults in `pace.js` (`RATES`). Rosen uses your measured 9 pages in 3 h and 10 pages in 4 h (about 2.75 pages/hour) on its real printed pages (8th edition, 942 pages in 13 chapters, docs/09), plus about 25 exercises per 60 pages. The two Applied Discrete Structures chapters (groups and monoids, needed because Rosen 8th has none) are assumed at 8 h each in block M10. Every other rate is a guess until you log units.
- Blocks without content items (GATE subject blocks studied from PW lectures, quant prep) keep their planned weeks, counted as weeks of a plan week's lane hours (22 h minus drills and review). PW lecture rows are tracked rows: until you enter a number of lectures for a subject, its block keeps the planned weeks. Blocks with content items take as long as their remaining effort needs, plus 3 h for the exit test.
- Two exam cases: no exam weeks (earliest possible), and the 8 reference windows (about 10 exam weeks a year, entered as busy periods). The real answer sits between them until you enter your timetable.
- Holiday weeks are not given extra hours, so results are slightly pessimistic for that reason. Illness and slips are not modelled; the pessimistic band covers a lower-hours spread.
- Hours you log are compared with your weekly total, so log your whole study time (drills and review too) if you want the blend with your own pace to be fair.
- Project hours are separate from study hours (Settings, default 5 h a week, docs/11) and are not in these numbers.

## Fit by attempt, hours and exam weeks

Scope = which tags are kept: essential only, essential + stretch (the default), all three tags. Margin is days before the exam (negative = late). Best / worst case are the optimistic and pessimistic bands (a spread of 20% of the plan hours, since nothing is logged).

<!-- gen:fit -->
GATE 2030 (main attempt), 22 h a week:

| Exam weeks | Scope | Margin before the exam (likely) | Best case / worst case |
|---|---|---|---|
| no exam weeks | All tags | 16 days of margin | 19 days of margin / 168 days late |
| no exam weeks | Essential + stretch (default) | 16 days of margin | 19 days of margin / 7 days of margin |
| no exam weeks | Essential only | 16 days of margin | 19 days of margin / 7 days of margin |
| reference exam windows | All tags | 15 days of margin | 19 days of margin / 304 days late |
| reference exam windows | Essential + stretch (default) | 16 days of margin | 19 days of margin / 125 days late |
| reference exam windows | Essential only | 16 days of margin | 19 days of margin / 7 days late |

GATE 2030 (main attempt), 26 h a week:

| Exam weeks | Scope | Margin before the exam (likely) | Best case / worst case |
|---|---|---|---|
| no exam weeks | All tags | 21 days of margin | 23 days of margin / 14 days of margin |
| no exam weeks | Essential + stretch (default) | 21 days of margin | 23 days of margin / 14 days of margin |
| no exam weeks | Essential only | 21 days of margin | 23 days of margin / 14 days of margin |
| reference exam windows | All tags | 21 days of margin | 23 days of margin / 53 days late |
| reference exam windows | Essential + stretch (default) | 21 days of margin | 23 days of margin / 14 days of margin |
| reference exam windows | Essential only | 21 days of margin | 23 days of margin / 14 days of margin |

GATE 2029 (practice attempt; the main attempt if you choose 2029), 22 h a week:

| Exam weeks | Scope | Margin before the exam (likely) | Best case / worst case |
|---|---|---|---|
| no exam weeks | All tags | 182 days late | 77 days late / 572 days late |
| no exam weeks | Essential + stretch (default) | 7 days late | 20 days of margin / 302 days late |
| no exam weeks | Essential only | 17 days of margin | 20 days of margin / 160 days late |
| reference exam windows | All tags | 379 days late | 216 days late / 708 days late |
| reference exam windows | Essential + stretch (default) | 143 days late | 59 days late / 438 days late |
| reference exam windows | Essential only | 69 days late | 10 days of margin / 339 days late |

GATE 2029 (practice attempt; the main attempt if you choose 2029), 26 h a week:

| Exam weeks | Scope | Margin before the exam (likely) | Best case / worst case |
|---|---|---|---|
| no exam weeks | All tags | 22 days of margin | 24 days of margin / 293 days late |
| no exam weeks | Essential + stretch (default) | 22 days of margin | 24 days of margin / 61 days late |
| no exam weeks | Essential only | 22 days of margin | 24 days of margin / 15 days of margin |
| reference exam windows | All tags | 144 days late | 63 days late / 451 days late |
| reference exam windows | Essential + stretch (default) | 3 days late | 24 days of margin / 214 days late |
| reference exam windows | Essential only | 22 days of margin | 24 days of margin / 117 days late |
<!-- /gen:fit -->

## Weekly hours (total) for a 0-day margin

The smallest weekly total at which the likely case ends on or before the exam, per attempt, exam case and scope.

<!-- gen:need -->
| Attempt | Exam weeks | All tags | Essential + stretch (default) | Essential only |
|---|---|---|---|---|
| GATE 2030 | no exam weeks | 20 h | 18 h | 16.5 h |
| GATE 2030 | reference exam windows | 22 h | 20 h | 18 h |
| GATE 2029 | no exam weeks | 25.5 h | 22.5 h | 20.5 h |
| GATE 2029 | reference exam windows | 30.5 h | 26.5 h | 24.5 h |
<!-- /gen:need -->

## What changed, and why

Two things changed at once, so they are shown apart. "Before" is main 89f350c (the old fixed-week and effort models, with the lanes getting the full weekly hours), measured with the same script. "After the hours fix only" is the new engine with GATE 2029 still the main attempt: only drills and the Sunday review now come out of the weekly hours. "Now" also moves the main attempt to GATE 2030.

<!-- gen:changed -->
| Case | Before (main 89f350c) | After the hours fix only (GATE 2029 as main) | Now (GATE 2030 as main, the default) |
|---|---|---|---|
| No exam weeks, 22 h, All tags | GATE 2029: 201 days late | GATE 2029: 182 days late | GATE 2030: 16 days of margin |
| No exam weeks, 22 h, Essential + stretch (default) | GATE 2029: 22 days late | GATE 2029: 7 days late | GATE 2030: 16 days of margin |
| No exam weeks, 22 h, Essential only | GATE 2029: 17 days of margin | GATE 2029: 17 days of margin | GATE 2030: 16 days of margin |
| No exam weeks, 26 h, All tags | GATE 2029: 52 days late | GATE 2029: 22 days of margin | GATE 2030: 21 days of margin |
| No exam weeks, 26 h, Essential + stretch (default) | GATE 2029: 21 days of margin | GATE 2029: 22 days of margin | GATE 2030: 21 days of margin |
| No exam weeks, 26 h, Essential only | GATE 2029: 21 days of margin | GATE 2029: 22 days of margin | GATE 2030: 21 days of margin |
| Reference windows, 22 h, All tags | GATE 2029: 337 days late | GATE 2029: 379 days late | GATE 2030: 15 days of margin |
| Reference windows, 22 h, Essential + stretch (default) | GATE 2029: 158 days late | GATE 2029: 143 days late | GATE 2030: 16 days of margin |
| Reference windows, 22 h, Essential only | GATE 2029: 74 days late | GATE 2029: 69 days late | GATE 2030: 16 days of margin |
| Reference windows, 26 h, All tags | GATE 2029: 188 days late | GATE 2029: 144 days late | GATE 2030: 21 days of margin |
| Reference windows, 26 h, Essential + stretch (default) | GATE 2029: 37 days late | GATE 2029: 3 days late | GATE 2030: 21 days of margin |
| Reference windows, 26 h, Essential only | GATE 2029: 21 days of margin | GATE 2029: 22 days of margin | GATE 2030: 21 days of margin |
| No exam weeks, hours for a 0-day margin, All tags | GATE 2029: 28 h | GATE 2029: 25.5 h | GATE 2030: 20 h |
| No exam weeks, hours for a 0-day margin, Essential + stretch (default) | GATE 2029: 23 h | GATE 2029: 22.5 h | GATE 2030: 18 h |
| No exam weeks, hours for a 0-day margin, Essential only | GATE 2029: 20.5 h | GATE 2029: 20.5 h | GATE 2030: 16.5 h |
| Reference windows, hours for a 0-day margin, All tags | GATE 2029: 33.5 h | GATE 2029: 30.5 h | GATE 2030: 22 h |
| Reference windows, hours for a 0-day margin, Essential + stretch (default) | GATE 2029: 28 h | GATE 2029: 26.5 h | GATE 2030: 20 h |
| Reference windows, hours for a 0-day margin, Essential only | GATE 2029: 25 h | GATE 2029: 24.5 h | GATE 2030: 18 h |
<!-- /gen:changed -->

- Moved because of the drills and review fix: every GATE 2029 number got worse. The lanes now get about 18 h of 22 h (and about 22 h of 26 h), so blocks take about 22% longer at 22 h. A 22 h week now behaves like the old 18 h week. The old 26 h numbers are close to the new 26 h numbers only because 26 h now gives the lanes about 22 h.
- Moved because of the 2030 target: the same blocks now feed the date of 2 Feb 2030 instead of 3 Feb 2029, which is about a year later, so the margins turn positive. The revision and mock blocks moved to 21 Dec 2029, which caps the margin at 16 days.
- The old GATE 2030 checkpoint (compare M15 and P12 with the sem 5 end-sems) applies only when GATE 2029 is the main attempt. It is replaced by two informational checkpoints (below).
- Moved by the NeetCode trim, the interview-sprint items and the Python for data and ML block (24 Dec 2026). At 22 h, no exam weeks, essential + stretch, the GATE 2029 practice margin went from 97 days late to 7 days late: the 18 NeetCode patterns are Optional by default, so the interview sprint (P10) fell from 217 h to 27 h (+113 days); its two tracked items, 8 timed sets (about 20 h) and 4 mock interviews (about 4 h), cost 9 days; the new block (about 33 h, lane P, placed before the GATE Programming and DS and Algorithms block) costs 11 days. With the 8 reference exam windows at 26 h it went from 77 days late to 3 days late. Hours for a 0-day margin (GATE 2029, essential + stretch) went from 24 to 22.5 h (no exam weeks) and from 28 to 26.5 h (reference windows). Essential only also gets a little worse with the reference windows at 22 h (47 to 69 days late), because the sprint items and the new block are Essential and the NeetCode patterns were never in that size. "All tags" gets worse (160 to 182 days late at 22 h, no exam weeks), because it still counts the whole NeetCode list and now adds the sprint items and the new block. The GATE 2030 margins did not move (16 days at 22 h, 21 days at 26 h): the fixed final revision window sets them, and every lane P block that feeds GATE ends months earlier. All of these are estimates built on assumed rates.
- Moved because of the lane split and the companion rule (this round): when a lane has nothing to start, the other lane gets all content hours (GATE 2030 "all tags" at 22 h went from 74 days late to 4 days of margin by that alone), and 18.06SC lectures and Stat 110 no longer add hours on top of Strang and Ross (a further 12 days for "all tags"; GATE 2029 essential + stretch at 22 h went from 152 to 97 days late). Hours for a 0-day margin fell by 1 to 7 h.
- The old fixed-week model (blocks with a fixed length in weeks) is gone. It gave different dates and conflicts from the effort model, for example "None" in the Timeline conflicts box while the Dashboard said the plan was late. Every view now reads the effort model.

## What this says

- At 22 h GATE 2029 fits only for essential items with no exam weeks (17 days). Essential + stretch is 97 days late and all tags 160 days late; with the reference windows none of them fits. GATE 2029 needs about 24 h (essential + stretch) to 25.5 h (all tags) with no exam weeks, and 28 h to 29.5 h with the reference windows. That is why GATE 2029 is a practice attempt.
- GATE 2030 fits at 22 h for every scope, with or without the reference windows, and at 26 h as well.
- The margin for GATE 2030 is capped by the fixed final revision, so a margin of 16 days means "on time", not "16 days of extra slack". Use the hours-needed table to see how much room there is.
- The pessimistic band is wide because nothing is logged. It narrows once you log a few weeks of hours and units.
- "Typical exam weeks" means about 19% extra calendar days on the time left, computed by one shared function (`typicalExamDays` in `app/js/pace.js`). It is applied only to blocks that can move, and to the spread before the first fixed start date. A block with a fixed start date (the final GATE revision and mocks, interview prep) moves only if the delay carried in from the blocks before it is larger than the slack it has before its date, so its margin with typical exams equals its margin.

## What is cut, and why

The default scope is essential + stretch. When a deadline does not fit, the engine drops stretch items, latest first, until the margin is 0 or better:

<!-- gen:drop -->
GATE 2030, 22 h, no exam weeks: nothing to drop, margin: 16 days of margin.

GATE 2029, 22 h, no exam weeks: drop 1 chapter row (Rosen Ch 7 Discrete Probability), margin 2 days of margin.
<!-- /gen:drop -->

Applied Discrete Structures ch 11 and 15 (groups and monoids) are Essential and are never cut: they are the only source for a GATE topic. Cut before any stretch item (already outside the default scope, tag `optional`): Ross ch 10, Strang ch 8, CPH ch 27, 29, 30, CSES Geometry, learncpp chapters 19 to 28, Stat 110 and the 18 NeetCode patterns. The Syllabus lists the ones the plan does not need under "Not needed".

Not cut but at risk: the quant prep blocks (M12, M14) keep their plan hours because the app has no content items for them. They carry no tags, so the engine cannot trim them.

## Checkpoints with GATE 2030 as the main attempt (estimates)

<!-- gen:checkpoints -->
| Checkpoint (estimate) | Date | What to do | Margin of the GATE content (22 h, no exam weeks) |
|---|---|---|---|
| Full-length GATE mock: decide whether to sit GATE 2029 as a real attempt | 15 Oct 2028 | If the score is in your target band, switch Main GATE attempt to 2029 in Settings. If not, keep GATE 2029 as practice. |  |
| Check the essential GATE content is done before the final year | 1 Sep 2029 | If it is not, trim stretch items or accept the margin shown before GATE 2030. | 231 days of margin |
<!-- /gen:checkpoints -->

## After the final GATE blocks

With GATE 2030 as the main attempt statistics (M17, 18.650 with Wasserman, from 13 Aug 2029) and interview prep (P15, from 1 Aug 2029) run before the final revision and do not feed any GATE number. Summer 2029 (internship) stays free. The conditional GATE 2030 block (M21) is folded into the final revision (M16), so there is no duplicated work. M17 is the 18.650 course (24 sessions at an assumed 4 h each including problem sets); the Wasserman chapters are reading and exercises inside those hours, so they add no time. The block dates are in docs/01.

Re-run this report any time: `node scripts/gen-doc-tables.js`, or `node -e "const P=require('./app/js/pace.js'); console.log(P.fitBoth(state, today))"` with a state object (see `tests/pace.test.js` for a minimal one).

The Syllabus view has a GATE CS 2027 section with the official subjects and topics and where the plan covers each (all 67 topics map to a chapter, a section, or the "PW lectures" row of their subject; "Monoids, Groups" maps to the free Applied Discrete Structures ch 11 and 15 because Rosen 8th has no such section). The official GATE 2027 syllabi were revised after this mapping was made; check them against the plan yearly.
