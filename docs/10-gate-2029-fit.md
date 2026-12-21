# 10 Does the plan fit before GATE 2029?

Computed with the app's pace engine (`app/js/pace.js`, `pace.fitReport`) from an example plan start of Mon 21 Dec 2026, with nothing logged yet. The app uses your own start and weekly hours instead. GATE 2029 is 3 Feb 2029. "Margin" is the days between the likely end of the last GATE-linked block (M16 and P13, the revision and mock blocks) and the exam. A block never ends later than its anchor allows: M16 and P13 start on 21 Dec 2028, so the best possible margin is 17 days.

## Assumptions (all estimates)

- Weekly hours: 22 h in every non-exam week (the plan's college week), split 55% lane M and 45% lane P. Also run at 26 h.
- Study rates are the defaults in `pace.js` (`RATES`). Rosen uses your measured 9 pages in 3 h and 10 pages in 4 h (about 2.75 pages/hour) on its **real printed pages** (8th edition, 942 pages in 13 chapters, docs/09), plus about 25 exercises per 60 pages. Earlier runs assumed 60 pages per chapter (780 pages); real chapters run from 38 pages (ch 12) to 120 pages (ch 1), so Rosen takes 21% more reading time. The two Applied Discrete Structures chapters (groups and monoids, needed because Rosen 8th has none) are assumed at 8 h each in block M10. Every other rate is a guess until you log units.
- Blocks without content items (GATE subject blocks studied from PW lectures, quant prep) keep their plan hours. PW lecture rows are tracked rows: until you enter a number of lectures for a subject, its block keeps the planned weeks, and no PW lecture count is assumed. Blocks with content items take as long as their remaining effort needs, plus 3 h for the exit test.
- Two exam cases: no exam weeks (earliest possible), and the 8 reference windows from docs/01 (about 10 exam weeks a year, entered as busy periods). The real answer sits between them until you enter your timetable.
- Holiday weeks are not given extra hours, so results are slightly pessimistic for that reason. Illness and slips are not modelled; the pessimistic band covers a lower-hours spread.
- Project hours are separate from study hours. The 22 h (or 26 h) here are study only. The order-book project now has its own hours (Settings, default 5 h a week, docs/11) and is not in these numbers.
- The numbers were re-run for this version (project work moved out of the study lanes) and compared with the previous version (main, commit 065dbc6) with the same script. What changed: block P7 (Project 1 MVP, 6 weeks) and P14 are gone, P11 is GATE OS only (5 weeks instead of 7), and learncpp ch 9 to 18 (the project's reading, the old P7 content items) no longer count as study effort. Lane M, the checkpoint margins and the essential-only rows are identical. Lane P is shorter, so only the cases limited by lane P changed (see the table below and "What changed").

## Result at 22 h per week

Scope = which tags are kept: essential, essential + stretch (core), all three tags. Margin is in days before GATE 2029 (negative = late). Computed 21 Dec 2026 with `pace.fitReport`, start Mon 21 Dec 2026, nothing logged.

| Exam weeks | Scope | Margin now | Optimistic / pessimistic now | GATE 2030 checkpoint now |
|---|---|---|---|---|
| None | All tags | 201 days late | 110 late / 443 late | Trips |
| None | Essential + stretch | 22 days late | 20 days of margin / 220 late | Trips (M15 ends 28 Jan 2029, P12 ends 24 Oct 2028) |
| None | Essential only | 17 days of margin | 20 / 118 late | Does not trip (22 days of margin) |
| Reference windows | All tags | 337 days late | 246 late / 579 late | Trips |
| Reference windows | Essential + stretch | 158 days late | 84 late / 356 late | Trips |
| Reference windows | Essential only | 74 days late | 8 late / 254 late | Trips |

Weekly hours the likely case needs for a 0-day margin: essential only 20.5 h with no exam weeks or 25 h with the reference windows; essential + stretch 23 h or 28 h; all tags 28 h or 33.5 h. At 26 h with no exam weeks, essential + stretch fits with 21 days of margin; with the reference windows only essential fits, with 21 days of margin.

## What this says

- Replacing the GATE subject books with PW lectures does not move any GATE 2029 number. The removed books (CLRS, Mano, Hamacher, OSTEP, Korth, Kurose and Ross, Sipser, Aho) were tracked rows, which the engine never counted, and the PW rows are tracked rows too. Those blocks (M13, M15, P8, P9, P11, P12) still run on their planned weeks, so the margins, the checkpoint and the hours needed are as before.
- Essential only fits at 22 h with no exam weeks (17 days of margin: the margin is capped by the revision blocks anchored on 21 Dec 2028), and the GATE 2030 checkpoint has 22 days of slack. With the reference windows essential only is 74 days late.
- Essential + stretch (the default) is now 22 days late at 22 h with no exam weeks (it was 65). It needs 23 h a week for a 0-day margin (it was 24.5). The full plan is still late at 22 h: its margin is set by lane M (Strang, Ross, Rosen) and lane P books (CPH).
- The full plan does not fit at 22 h with or without exam weeks. It needs 28 to 33.5 h every non-exam week.
- The pessimistic band (a spread of 20% of the plan hours, since nothing is logged) misses in every case except essential only at 26 h with no exam weeks. The estimate narrows once you log a few weeks of hours and units.
- With typical exam weeks, expect GATE 2030 as the main attempt unless pace or scope changes. This matches the rule in docs/06.
- "Typical exam weeks" means about 19% extra calendar days on the time left to the end of the maths lane, computed by one shared function (`typicalExamDays` in `app/js/pace.js`).

## What is cut, and why

The app's default scope is essential + stretch. To make GATE 2029 fit at 22 h with no exam weeks, the engine drops stretch items, latest first, until the margin is 0 or better. It now needs only these 2 chapter rows (margin 2 days afterwards; it was 19 rows before the project work moved out):

| Item | Tag | Reason |
|---|---|---|
| Rosen ch 7, 12 (`rosen-7`, `rosen-12`) | stretch | Probability overlaps Ross; Boolean algebra overlaps digital logic (P8). Skim unless a gap shows up there |

The 17 rows that used to be on the list (Ross ch 9, Strang ch 7, 18.01SC unit 4, 18.06SC unit III, CPH ch 17 to 28, CSES String and Advanced Techniques, learncpp ch 3, 9, 10 and Rosen ch 13) are no longer needed for the fit at 22 h. They stay Stretch. Applied Discrete Structures ch 11 and 15 (groups and monoids) are Essential and are never cut: they are the only source for a GATE topic.

Cut before any of these (already outside the default scope, tag `optional`): Ross ch 10, Strang ch 8, CPH ch 27, 29, 30, CSES Geometry, learncpp chapters 19 to 28, Stat 110 and B&H. These are not planned. The Syllabus lists the ones the plan does not need under "Not needed".

Not cut but at risk: the quant prep blocks (M12, M14) keep their plan hours because the app has no content items for them. They carry no tags, so the engine cannot trim them. If you want more slack, decide that yourself; the app will not.

## What cutting does not fix

- With the reference exam windows even the essential-only plan is 74 days late at 22 h, and cutting every stretch item still leaves it late. The honest options are more weekly hours (about 25 h or more), a later start of the GATE-only blocks, or GATE 2030 as the main attempt.
- All results assume you actually log 22 h a week. Check the Dashboard risks view after a month: the engine replaces these defaults with your real hours and rates.

Re-run this report any time: `node -e "const P=require('./app/js/pace.js'); console.log(P.fitReport(state, today))"` with a state object (see `tests/pace.test.js` for a minimal one).

The Syllabus view has a GATE CS 2027 section with the official subjects and topics and where the plan covers each (all 67 topics map to a chapter, a section, or the "PW lectures" row of their subject; "Monoids, Groups" maps to the free Applied Discrete Structures ch 11 and 15 because Rosen 8th has no such section). Its coverage figures are read from the chapter rows, so they show the same progress as the books.

## What changed with this version

Compared with main 065dbc6, same script, same example start (21 Dec 2026), nothing logged. Only the rows below changed; every other margin, checkpoint figure and the essential-only rows at 22 h are identical.

| Case | Before | Now |
|---|---|---|
| None, 22 h, essential + stretch: margin | 65 days late | 22 days late |
| None, 22 h, essential + stretch: best / worst case | 12 days of margin / 274 late | 20 days of margin / 220 late |
| Reference windows, 22 h, essential + stretch: margin | 201 days late | 158 days late |
| Reference windows, 22 h, essential + stretch: best / worst case | 124 late / 410 late | 84 late / 356 late |
| None, 26 h, essential + stretch: worst case | 114 late | 69 late |
| Reference windows, 26 h, essential + stretch: margin | 72 days late | 37 days late (best case 6 late became 23 days of margin) |
| Hours for a 0-day margin, essential + stretch | 24.5 h (none), 29.5 h (reference windows) | 23 h, 28 h |
| Chapters to cut at 22 h, none | 19 rows | 2 rows |
| Checkpoint, 22 h, none, essential + stretch | Trips, P12 ends 19 Jan 2029 | Trips, P12 ends 24 Oct 2028 |

The GATE 2029 verdict is unchanged: essential + stretch still misses at 22 h and still trips the GATE 2030 checkpoint. It is closer, because the project hours (6 weeks of P7, 2 weeks of P11, and the learncpp 9 to 18 reading) no longer come out of the 22 study hours. Those hours are now the separate project hours, so total weekly load is the 22 study hours plus about 5 project hours inside a stage window.

## After GATE 2029 (blocks M17, M21, P15)

The post-GATE blocks do not enter any number above: lane ends, margins and the checkpoint use the last block before GATE (M16, P13). After GATE, lane M is M17 statistics (18.650 with Wasserman, 10 weeks from 5 Feb 2029, ends 15 Apr 2029) and the conditional M21 GATE 2030 block (from 3 Sep 2029, 18 weeks). Lane P is only P15 interview prep (1 Aug to 9 Oct 2029): P14 Project 2 is gone, and the post-GATE project work is Projects Stage 4 and Stage 5 (docs/11), on project hours. May to July 2029 is free in both lanes for the summer internship and slack.

These are the `fullEnd` of each lane in `pace.project` at 22 h, essential + stretch (the default scope), lane M then lane P:

| Exam weeks | Lane M ends | Lane P ends | Before this change (main 065dbc6) |
|---|---|---|---|
| None | 6 Jan 2030 | 9 Oct 2029 | Lane M 6 Jan 2030, lane P 9 Oct 2029 |
| Reference windows | 10 Jan 2030 | 9 Oct 2029 | Lane M 10 Jan 2030, lane P 10 Jan 2030 |

Lane M now ends with M21, which is anchored on 3 Sep 2029 and runs about 18 weeks; the wait before it is the free summer. M17 is the 18.650 course (24 sessions at an assumed 4 h each including problem sets). The Wasserman chapters are reading and exercises inside those hours, so they add no time to the pace engine.
