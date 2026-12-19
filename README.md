# Artemis1

A study plan from high-school maths to quant trading / quant developer internship applications, written for a tier-4 B.Tech student with a 4 GB laptop and a phone.
Possible but hard: the plan is built around fixed application deadlines and gives fallback routes at every stage.
The `docs/` folder is the plan. The `app/` folder is an offline planner (timeline, syllabus, weekly planner, study log, problem log, deadlines, metrics, reviews) that reads the same plan.

## Docs

| File | Contents |
|---|---|
| [00 Assessment and strategy](docs/00-assessment-and-strategy.md) | Starting point, odds, routes A-E ranked by realism |
| [01 Roadmap and timeline](docs/01-roadmap-timeline.md) | Exam weeks note, blocks M1-M16 and P1-P13 with dates, slip tolerance, feeder deadlines, outline after Feb 2029 |
| [02 Syllabus](docs/02-syllabus.md) | Item-by-item syllabus per block with sources and targets |
| [03 Resources](docs/03-resources.md) | Core, GATE and optional resources, spending |
| [04 Competitions, applications, deadlines](docs/04-competitions-deadlines.md) | Contests, programs, internships, GATE, with links |
| [05 Study method](docs/05-study-method.md) | Exercise rules, S/S*/M/T log, mistake tags, mastery rubric, stuck rule |
| [06 Milestones, reviews, decisions](docs/06-milestones-reviews-decisions.md) | Milestones by year, quarterly review, decision rules |
| [07 Weekly structure](docs/07-weekly-structure.md) | College, holiday, exam and deload week templates |
| [10 GATE 2029 fit](docs/10-gate-2029-fit.md) | Does the full plan fit before GATE 2029; what is cut and why |

## Planner app

Open [app/index.html](app/index.html). No install, no internet, no account. Plain HTML, CSS and JavaScript.

### Laptop

1. Download the repo (Code > Download ZIP) or `git clone` it.
2. Open `app/index.html` in Chrome, Firefox or Edge.

### Android phone

- Option 1: download the ZIP, extract it, and open `app/index.html` with a browser from a file manager. Some file managers block local pages; if so, use option 2.
- Option 2: use GitHub Pages (below) and bookmark the page.

### Optional: GitHub Pages

1. Repo Settings > Pages.
2. Source: Deploy from a branch. Branch: `main`, folder `/ (root)`. Save.
3. After a minute, open `https://<your-username>.github.io/Artemis1/app/`.

### First steps in the app

1. Settings: check the plan start date. The app starts with no exam weeks; add your real exam dates when the timetable is out. If your current semester's exams are still ahead, add them first. Projected block dates move; deadlines do not.
2. Settings: after 4 weeks of logs, set college-week hours to your real average. Fewer than 22 h stretches every projected block.
3. Timeline: tick a block as done when its exit test is passed. An unticked block past its end is extended to today, so the Conflicts table shows when you are late for a deadline.
4. Log every study session (Study log) and every problem (Problems). M results get re-solve dates at +3 and +14 days.

### Your data

- Data is stored in this browser's localStorage only. Clearing browser data, or opening the app in another browser or device, starts empty.
- Export a JSON backup from Settings every week. Import it to restore or to move between laptop and phone.
- If saved data is corrupted, the app starts from defaults and shows a message.

## Verify yearly

Dates and resources marked `verify` or `[VERIFY]` come from past cycles or estimates. Recheck every link and date each year (start with docs/04) and edit the date in the app's Deadlines view.

## Tests

`node --test tests/` checks the schedule logic, the storage and import validation, deadline margins of the default plan, and that app data matches the docs tables.
