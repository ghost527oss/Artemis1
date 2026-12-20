# 10 Does the plan fit before GATE 2029?

Computed with the app's pace engine (`app/js/pace.js`, `pace.fitReport`) from an example plan start of Mon 21 Dec 2026, with nothing logged yet. The app uses your own start and weekly hours instead. GATE 2029 is 3 Feb 2029. "Margin" is the days between the likely end of the last GATE-linked block (M16 and P13, the revision and mock blocks) and the exam. A block never ends later than its anchor allows: M16 and P13 start on 21 Dec 2028, so the best possible margin is 17 days.

## Assumptions (all estimates)

- Weekly hours: 22 h in every non-exam week (the plan's college week), split 55% lane M and 45% lane P. Also run at 26 h.
- Study rates are the defaults in `pace.js` (`RATES`). Rosen uses your measured 9 pages in 3 h and 10 pages in 4 h (about 2.75 pages/hour) on its **real printed pages** (8th edition, 942 pages in 13 chapters, docs/09), plus about 25 exercises per 60 pages. Earlier runs assumed 60 pages per chapter (780 pages); real chapters run from 38 pages (ch 12) to 120 pages (ch 1), so Rosen takes 21% more reading time. The two Applied Discrete Structures chapters (groups and monoids, needed because Rosen 8th has none) are assumed at 8 h each in block M10. Every other rate is a guess until you log units.
- Blocks without content items (GATE PYQ blocks, quant, projects) keep their plan hours. Blocks with content items take as long as their remaining effort needs, plus 3 h for the exit test.
- Two exam cases: no exam weeks (earliest possible), and the 8 reference windows from docs/01 (about 10 exam weeks a year, entered as busy periods). The real answer sits between them until you enter your timetable.
- Holiday weeks are not given extra hours, so results are slightly pessimistic for that reason. Illness and slips are not modelled; the pessimistic band covers a lower-hours spread.
- The "before" column was re-run on the previous commit (400e06d: Rosen 7th data, 60 pages per chapter assumed) with the same script. The numbers printed in the previous version of this file were older than that commit and are replaced.

## Result at 22 h per week

Scope = which tags are kept: essential, essential + stretch (core), all three tags. Margin is in days before GATE 2029 (negative = late). Computed 20 Dec 2026 with `pace.fitReport`, start Mon 21 Dec 2026, nothing logged.

| Exam weeks | Scope | Margin now | Margin before (7th, assumed pages) | Optimistic / pessimistic now | GATE 2030 checkpoint now |
|---|---|---|---|---|---|
| None | All tags | 201 days late | 165 late | 110 late / 443 late | Trips |
| None | Essential + stretch | 65 days late | 65 late | 12 days of margin / 274 late | Trips (M15 ends 28 Jan 2029, P12 ends 19 Jan 2029) |
| None | Essential only | 17 days of margin | 17 | 20 / 118 late | Does not trip (22 days of margin) |
| Reference windows | All tags | 337 days late | 301 late | 246 late / 579 late | Trips |
| Reference windows | Essential + stretch | 201 days late | 201 late | 124 late / 410 late | Trips |
| Reference windows | Essential only | 74 days late | 18 late | 8 late / 254 late | Trips |

Weekly hours the likely case needs for a 0-day margin (before in brackets): essential only 20.5 h (19) with no exam weeks or 25 h (23) with the reference windows; essential + stretch 24.5 h (24.5) or 29.5 h (29.5); all tags 28 h (27) or 33.5 h (32.5). At 26 h with no exam weeks, essential + stretch fits with 21 days of margin (same as before); with the reference windows only essential fits, with 21 days of margin.

## What this says

- The real Rosen page counts matter most for the essential-only plan with exam weeks: it moves from 18 days late to 74 days late at 22 h, because the maths lane now carries more Rosen reading (real chapter sizes) and the two groups chapters. Essential only still fits at 22 h with no exam weeks (17 days of margin: the margin is capped by the revision blocks anchored on 21 Dec 2028), but the checkpoint now has 22 days of slack instead of 78.
- Essential + stretch and the full plan are unchanged or slightly later: their margin is set by other books (CPH, Strang, Ross), not by Rosen.
- The full plan does not fit at 22 h with or without exam weeks. It needs 28 to 33.5 h every non-exam week.
- The pessimistic band (a spread of 20% of the plan hours, since nothing is logged) misses in every case except essential only at 26 h with no exam weeks. The estimate narrows once you log a few weeks of hours and units.
- With typical exam weeks, expect GATE 2030 as the main attempt unless pace or scope changes. This matches the rule in docs/06.
- "Typical exam weeks" means about 19% extra calendar days on the time left to the end of the maths lane, computed by one shared function (`typicalExamDays` in `app/js/pace.js`).

## What is cut, and why

The app's default scope is essential + stretch. To make GATE 2029 fit at 22 h with no exam weeks, the engine drops stretch items, latest first, until the margin is 0 or better. It now needs these 19 chapter rows (margin 4 days afterwards; it was 20 rows before):

| Item | Tag | Reason |
|---|---|---|
| Rosen ch 7, 12, 13 (`rosen-7`, `rosen-12`, `rosen-13`) | stretch | Probability overlaps Ross; Boolean algebra overlaps digital logic (P8); modeling computation overlaps TOC (M13). Skim unless a gap shows up there |
| Ross ch 9 (`ross-9`) | stretch | Poisson and Markov chains matter for quant, not GATE CS |
| Strang ch 7 (`strang-7`) | stretch | Numerics, not GATE |
| 18.01SC unit 4 (`o1801-u4`) | stretch | Part C (parametric and polar) rarely needed for GATE CS or quant; Parts A and B are needed for continuous probability, so this cut is risky for Ross ch 5 and 7 |
| 18.06SC unit III (`o1806-u3`) | stretch | SVD and positive definite matrices matter for ML; FFT and Jordan form are not in GATE. Costs ML groundwork |
| CPH ch 17, 19, 20, 23, 25, 26, 28 | stretch | Less frequent contest topics (strong connectivity, Euler paths, matching, matrix power, game theory, strings, lazy segment trees). CPH ch 20 also carries GATE graph matching, which Rosen 10.2 covers too |
| CSES String and Advanced Techniques (`cses-string`, `cses-advanced`) | stretch | Narrower and harder sets; this removes 46 problems and makes the CSES milestone (150 by Aug 2028) harder to reach |
| learncpp ch 3, 9, 10 (`learncpp-3`, `learncpp-9`, `learncpp-10`) | stretch | Debugging, operator and type-conversion chapters: useful, not needed first |

Applied Discrete Structures ch 11 and 15 (groups and monoids) are Essential and are never cut: they are the only source for a GATE topic.

Cut before any of these (already outside the default scope, tag `optional`): Ross ch 10, Strang ch 8, CPH ch 27, 29, 30, CSES Geometry, learncpp chapters 19 to 28, Stat 110 and B&H. These are not planned. The Syllabus lists the ones the plan does not need under "Not needed".

Not cut but at risk: the quant prep blocks (M12, M14) and projects (P7, P11) keep their plan hours because the app has no content items for them. They carry no tags, so the engine cannot trim them. If you want more slack, decide that yourself; the app will not.

## What cutting does not fix

- With the reference exam windows even the essential-only plan is 74 days late at 22 h, and the cut list above is not enough (cutting every stretch item still leaves it late). The honest options are more weekly hours (about 25 h or more), a later start of the GATE-only blocks, or GATE 2030 as the main attempt.
- All results assume you actually log 22 h a week. Check the Dashboard risks view after a month: the engine replaces these defaults with your real hours and rates.

Re-run this report any time: `node -e "const P=require('./app/js/pace.js'); console.log(P.fitReport(state, today))"` with a state object (see `tests/pace.test.js` for a minimal one).

The Syllabus view has a GATE CS 2027 section with the official subjects and topics and where the plan covers each (all 67 topics map to a chapter or section; "Monoids, Groups" maps to the free Applied Discrete Structures ch 11 and 15 because Rosen 8th has no such section). Its coverage figures are read from the chapter rows, so they show the same progress as the books.

## After GATE 2029 (blocks M17-M21, P14-P15)

The post-GATE blocks do not enter any number above: lane ends, margins and the checkpoint use the last block before GATE (M16, P13). At 22 h with no exam weeks and the default scope, the extra blocks end: lane M on 1 Feb 2030 (M17 statistics to M20 deep learning basics, then the conditional GATE 2030 block), lane P on 9 Oct 2029 (Project 2, then interview prep). (Not re-run with exam weeks after this change.) These dates are the `fullEnd` of each lane in `pace.project`.
