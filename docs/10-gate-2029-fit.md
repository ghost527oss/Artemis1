# 10 Does the plan fit before GATE 2029?

Computed with the app's pace engine (`app/js/pace.js`, `pace.fitReport`) from an example plan start of Mon 21 Dec 2026, with nothing logged yet. The app uses your own start and weekly hours instead. GATE 2029 is 3 Feb 2029. "Margin" is the days between the likely end of the last GATE-linked block (M16 and P13, the revision and mock blocks) and the exam. A block never ends later than its anchor allows: M16 and P13 start on 21 Dec 2028, so the best possible margin is 17 days.

## Assumptions (all estimates)

- Weekly hours: 22 h in every non-exam week (the plan's college week), split 55% lane M and 45% lane P. Also run at 26 h.
- Study rates are the defaults in `pace.js` (`RATES`). Rosen uses your measured 9 pages in 3 h and 10 pages in 4 h (about 2.75 pages/hour) with 60 pages per chapter assumed. Ross and Strang chapter pages are now verified (second pass, docs/09), which makes the essential-only plan about 24 days slower with exam weeks than the first run. Every other rate is a guess until you log units.
- Blocks without content items (GATE PYQ blocks, quant, projects) keep their plan hours. Blocks with content items take as long as their remaining effort needs, plus 3 h for the exit test.
- Two exam cases: no exam weeks (earliest possible), and the 8 reference windows from docs/01 (about 10 exam weeks a year). The real answer sits between them until you enter your timetable.
- Holiday weeks are not given extra hours, so results are slightly pessimistic for that reason. Illness and slips are not modelled; the pessimistic band covers a lower-hours spread.

## Result at 22 h per week

Scope = which tags are kept: essential, essential + stretch (core), all three tags.

| Exam weeks | Scope | Margin before GATE 2029 | Optimistic / pessimistic margin | GATE 2030 checkpoint |
|---|---|---|---|---|
| None | All tags | 152 days late | 67 late / 383 late | Trips |
| None | Essential + stretch | 42 days late | 20 days of margin / 243 late | Trips (M15 ends 9 Dec 2028, P12 ends 27 Dec 2028) |
| None | Essential only | 17 days of margin | 20 / 66 late | Does not trip |
| Reference windows | All tags | 288 days late | 203 late / 519 late | Trips |
| Reference windows | Essential + stretch | 178 days late | 102 late / 379 late | Trips |
| Reference windows | Essential only | 33 days late | 20 days of margin / 202 late | Trips |

Weekly hours the likely case needs for a 0-day margin: essential only 19.5 h (none) or 23.5 h (reference windows); essential + stretch 23.5 h or 28.5 h; all tags 26.5 h or 32 h. At 26 h with no exam weeks, essential + stretch fits with 21 days of margin; with the reference windows only essential fits.

## What this says

- The full plan (every tag) does not fit under default slow rates, with or without exam weeks. It would need 26.5 to 32 h every non-exam week.
- Essential + stretch fits only if you hold about 23.5 h with no exam weeks, or 28.5 h with typical exam weeks. At 22 h it misses by 42 days (no exams) to 178 days (reference windows).
- Essential only fits at 22 h with no exam weeks, with the full 17-day margin. With typical exam weeks it misses by 33 days at 22 h and needs about 23.5 h.
- The pessimistic band (a spread of 20% of the plan hours, since nothing is logged) misses in every scope. The estimate narrows once you log a few weeks of hours and units.
- "Typical exam weeks" means about 19% extra calendar days on the time left to the end of the maths lane, computed by one shared function (`typicalExamDays` in `app/js/pace.js`) that the dashboard banner and the Risks notice also use. At the plan pace that is about 4 to 5 months; at a slow pace the span is longer, so the figure grows with it.
- The sem 5 checkpoint trips in every scope except essential-only without exam weeks. With typical exam weeks, expect GATE 2030 as the main attempt unless pace or scope changes. This matches the rule in docs/06.

## What is cut, and why

The app's default scope is essential + stretch. To make GATE 2029 fit at 22 h with no exam weeks, the engine drops stretch items, latest first, until the margin is 0 or better. It needs these 14 (margin 11 days afterwards):

| Item | Tag | Reason |
|---|---|---|
| Rosen ch 12-13 (`rosen-boolean`) | stretch | Overlaps digital logic (P8) and TOC (M13); skim unless a gap shows up there |
| Ross ch 9 (`ross-9`) | stretch | Poisson and Markov chains matter for quant, not GATE CS |
| Strang ch 7 (`strang-7`) | stretch | Numerics, not GATE |
| 18.01SC unit 4 (`o1801-u4`) | stretch | Part C (parametric and polar) rarely needed for GATE CS or quant; Parts A and B are needed for continuous probability, so this cut is risky for Ross ch 5 and 7 |
| 18.06SC unit III (`o1806-u3`) | stretch | SVD and positive definite matrices matter for ML; FFT and Jordan form are not in GATE. Costs ML groundwork |
| CPH ch 17, 19, 20, 23, 25, 26, 28 | stretch | Less frequent contest topics (strong connectivity, Euler paths, flows, matrix power, game theory, strings, lazy segment trees); this lowers the ceiling for Codeforces ratings above about 1600 |
| CSES String and Advanced Techniques (`cses-string`, `cses-advanced`) | stretch | Narrower and harder sets; this removes 46 problems and makes the CSES milestone (150 by Aug 2028) harder to reach |

Cut before any of these (already outside the default scope, tag `optional`): Ross ch 10, Strang ch 8, CPH ch 27, 29, 30, CSES Geometry, learncpp chapters 19 to 28, Stat 110 and B&H. These are not planned. The Syllabus lists the ones the plan does not need under "Not needed".

Not cut but at risk: the quant prep blocks (M12, M14) and projects (P7, P11) keep their plan hours because the app has no content items for them. They carry no tags, so the engine cannot trim them. If you want more slack, decide that yourself; the app will not.

## What cutting does not fix

- With the reference exam windows even the essential-only plan is 33 days late at 22 h, and the cut list above is not enough (cutting every stretch item still leaves it 33 days late). The honest options are more weekly hours (about 23 h or more), a later start of the GATE-only blocks, or GATE 2030 as the main attempt.
- All results assume you actually log 22 h a week. Check the Dashboard risks view after a month: the engine replaces these defaults with your real hours and rates.

Re-run this report any time: `node -e "const P=require('./app/js/pace.js'); console.log(P.fitReport(state, today))"` with a state object (see `tests/pace.test.js` for a minimal one).

The Syllabus view has a GATE CS 2027 section with the official subjects and topics and where the plan covers each (all 67 topics map to a chapter or section; "Monoids, Groups" needs the Rosen Global Edition chapter on algebraic structures). Its coverage figures are read from the chapter rows, so they show the same progress as the books.

## After GATE 2029 (blocks M17-M21, P14-P15)

The post-GATE blocks do not enter any number above: lane ends, margins and the checkpoint use the last block before GATE (M16, P13). At 22 h with no exam weeks and the default scope, the extra blocks end: lane M on 6 Jan 2030 (M17 statistics to M20 deep learning basics, then the conditional GATE 2030 block), lane P on 9 Oct 2029 (Project 2, then interview prep). With typical exam weeks lane M ends 14 Jan 2030. These dates are the `fullEnd` of each lane in `pace.project`.
