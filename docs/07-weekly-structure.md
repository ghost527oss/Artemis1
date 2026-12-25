# 07 Weekly structure

Capacity figures are starting estimates. Edit them in the app (Settings) after 4 weeks of real logs. Load rules: [05-study-method.md](05-study-method.md).

## Rules

- Max 2 main subjects at any time: the current Lane M block and the current Lane P block ([01-roadmap-timeline.md](01-roadmap-timeline.md)). Two-part blocks run their parts in order, never in parallel.
- Weekly hours are your TOTAL study time: lane M + lane P + daily drills + the Sunday review. The lanes get the weekly hours minus about 2.9 h of drills (25 min a day) minus 1 h of review, split 55% lane M and 45% lane P while both lanes have work they can start (a lane that is finished, or waits for a fixed start date, hands all its hours to the other), so 22 h = about 18 h for lanes + 3 h drills + 1 h review (the app shows this line next to the hours field in Settings). Fewer or more hours in Settings lengthen or shorten every projected block. Exam weeks are drills only. Holiday and exam hours are shown only; finish blocks early in holidays and tick them done, and later blocks move earlier.
- Project hours are extra. Your weekly hours are for study only; the order-book project (Projects view, docs/11) uses its own "Hours per week for projects" setting (default 5 h), and only inside a project stage window. Project hours never count toward the study plan or the GATE check.
- Hard subject first in each session; H-hours before easy hours.
- Sessions of 60-90 min with a break.

## College week (~22 h in total)

At 22 h the example below is lane M 10 h + lane P 8 h + drills about 3 h + review 1 h. Extra hours go to the lanes. How other totals split (printed by `scripts/gen-doc-tables.js`):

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

| Item | Hours | When |
|---|---|---|
| Lane M | about 10 (more with more hours) | 5-6 sessions, mostly weekday mornings or evenings |
| Lane P | about 8 (more with more hours) | Includes 1-2 contests (CF and/or AtCoder ABC on weekends) |
| Daily drills | ~3 (25 min/day) | Zetamac 10 min + Anki 15 min, phone is fine |
| Sunday review | 1 | Log totals, top 2 mistake tags, opportunity check on clist and job boards |
| GATE General Aptitude, from 2 Sep 2029 (3 Sep 2028 if GATE 2029 is the main attempt) | 0.75 | One timed GA section from a past paper on Sunday, inside the Lane P hours |

Example (the pattern the app's "This week, day by day" on Targets follows):

| Day | Lane M | Lane P | Drills |
|---|---|---|---|
| Mon | 2 h | | 25 min |
| Tue | | 2 h | 25 min |
| Wed | 2 h | | 25 min |
| Thu | | 1.5 h | 25 min |
| Fri | 2 h | | 25 min |
| Sat | 2 h | 2.5 h (contest + upsolve) | 25 min |
| Sun | 2 h | 2 h + 1 h review | 25 min |

## Holiday week (35-40 h)

| Item | Hours |
|---|---|
| Lane M | 16-18 |
| Lane P | 14-16 incl. 2 contests |
| Drills | ~3 |
| Sunday review | 1 |

Use holidays to finish blocks early or clear the revision queue, not to add a third subject.

In the app: Settings, Weeks, type "Holiday week" (Monday to Sunday, several allowed, each removable) and "Hours per holiday week" (default 35). Those weeks use that figure in the projection, the weekly targets and the Dashboard chart, and they stay out of your term-week average. An exam week stays drills only.

## How to mark progress

Every done state comes from logged work or one tick, never typed twice. Log session updates targets, chapters and blocks. A study task on Targets opens Log session already filled in and shows done once the logged units cover it. A test score logged in Log session ticks the exit test when it reaches the pass mark (manual tick stays as an override). Numeric year goals take their level from your scores; text goals stay manual.

## Exam week (0-5 h)

| Item | Hours |
|---|---|
| Anki + mental maths only | 0-5 |

Starts 1 week before mid-sems and 2 weeks before end-sems. The app holds no exam weeks by default; add the real ones so blocks shift correctly.

## Deload week (every 6-8 weeks, ~60% of normal)

| Item | Change |
|---|---|
| New material | None |
| Retests and revision queue | Main work |
| Contests | Optional |

In the app, the drills, the Sunday review and the GATE aptitude set are Habits: Settings, Habits has weekday chips for each, and Targets shows them on those days. Any suggested task can be removed or moved for one day, and a day can be marked Rest day.
