# Artemis1

A study plan from high-school maths to quant trading / quant developer internship applications, written for a tier-4 B.Tech student with a 4 GB laptop and a phone.
Possible but hard: the plan is built around fixed application deadlines and gives fallback routes at every stage.
The `docs/` folder is the plan. The `app/` folder is an offline planner that reads the same plan and predicts your dates from what you actually log: pace, risks, weekly and monthly targets, exam weeks and a book-first syllabus.

## Docs

| File | Contents |
|---|---|
| [00 Assessment and strategy](docs/00-assessment-and-strategy.md) | Starting point, odds, routes A-E ranked by realism |
| [01 Roadmap and timeline](docs/01-roadmap-timeline.md) | Exam weeks note, blocks M1-M17, M21 and P1-P15 with dates from the one effort model, the hours split, the main GATE attempt, checkpoints, slip tolerance, feeder deadlines |
| [02 Syllabus](docs/02-syllabus.md) | Item-by-item syllabus per block with sources and targets |
| [03 Resources](docs/03-resources.md) | Core, GATE (PW lectures) and optional resources, spending |
| [04 Competitions, applications, deadlines](docs/04-competitions-deadlines.md) | Contests, programs, internships, GATE, with links |
| [05 Study method](docs/05-study-method.md) | Exercise rules, S/S*/M/T log, mistake tags, mastery rubric, stuck rule |
| [06 Milestones, reviews, decisions](docs/06-milestones-reviews-decisions.md) | Milestones by year, quarterly review, decision rules |
| [07 Weekly structure](docs/07-weekly-structure.md) | College, holiday, exam and deload week templates |
| [08 Design direction](docs/08-design-direction.md) | Visual choices for the app and why |
| [09 Book verification](docs/09-book-verification.md) | Which book chapters, page counts and course units were checked against sources, and which were not |
| [10 GATE fit](docs/10-gate-fit.md) | Does the plan fit before GATE 2030 (main) and GATE 2029 (practice) at 22 h and 26 h; what changed; what is cut and why |
| [11 Projects](docs/11-projects.md) | The order-book lab: six stages, hours, data sources, honest limits |

## Books and courses

- Maths: Rosen, Discrete Mathematics (8th edition); Applied Discrete Structures (free, groups and monoids only); Ross, A First Course in Probability (10th); Strang, Linear Algebra and Its Applications (4th); MIT OCW 18.01SC, 18.06SC and 18.02SC. Optional: Harvard Stat 110 (free lectures if Ross feels dry).
- Statistics (after GATE): MIT OCW 18.650 Statistics for Applications (Fall 2016; 11 problem sets, no exams) with one book, Wasserman, All of Statistics (Springer, 2004). The book is not free legally: buy or borrow it. 18.650 problem sets are free.
- Programming: Competitive Programmer's Handbook, CSES, learncpp, MIT 6.006 problem sets, NeetCode 150, Codeforces.
- GATE CS subjects: PW lectures (Physics Wallah), one row per subject with the official GATE 2027 topics, and GATE Overflow past questions as the exit test. No subject textbooks. PW's lecture list is not verified and the app assumes no lecture count: enter yours.
- Removed in version 6: CLRS, Morris Mano, Hamacher, OSTEP, Korth, Kurose and Ross, Sipser, Aho, ISLP, Dive into Deep Learning, Harris. Your saved data for them is archived, not deleted.

Details and sources: [docs/03](docs/03-resources.md) and [docs/09](docs/09-book-verification.md).

## Planner app

Open [app/index.html](app/index.html), or install it as an app (see Install as an app below). No internet, no account, no network calls. Plain HTML, CSS and JavaScript, dependency free.

![Home](docs/screenshots/desktop-dashboard-seeded.jpg)

### How it looks and works (UI step 1a)

- A light, rounded interface with a floating pill menu (Home, Targets, Timeline, Syllabus, More) and a round **+** Log session button. Seven themes (Violet, Ocean, Forest, Rose, Amber, Mono, Paper) in Light, Dark or System: Settings, Look, Theme. See [docs/08](docs/08-design-direction.md).
- Short words everywhere; explanations sit behind an (i) button. The word map is in [docs/12](docs/12-wording.md).
- Home shows where you are now: a Set up card until done, one status chip per GATE attempt with a "What if I study N h/week" field (tries it without saving, "Use this" saves it), this week, hours by week (tap a bar to edit, delete or add sessions), score trends, one risk line, the next deadline and four tiles.
- Targets is one week, day by day. Tick a study task and it is logged at once (a toast offers Edit and Undo; un-ticking removes that log). Each task can be removed for that day, moved to another day, or you can add your own and mark a rest day. Drills and the review are Habits with weekday chips in Settings.
- The app opens on the page you used last (a link with an address after `#` wins).
- Mistakes is no longer in the menu (its data stays and is exported). Review became Check-in.

![Home on a phone](docs/screenshots/mobile-dashboard.jpg)

### What it does

- **One model.** Every date, margin and conflict (Dashboard, Timeline chart and tables, Risks, the Study log summary, Targets with its week by day, Milestones, Syllabus months, Projects HFT28 link) comes from one effort model in `app/js/pace.js`. There is no second fixed-week calendar. `scripts/gen-doc-tables.js` prints the docs tables from it and `tests/data.test.js` checks the docs against it.
- **Pace-based projection.** Every block end date is computed from your logged hours and units (pages, exercises, lectures, problems), not from a fixed calendar. A chapter that takes 3 hours for 9 pages simply stretches its own dates. The estimate gets a range (optimistic to pessimistic) that narrows as you log more weeks.
- **Main GATE attempt.** GATE 2030 is the default main attempt and GATE 2029 is a practice attempt (Settings, "Main GATE attempt"). The Dashboard says how far before or after GATE 2030 the plan ends, with a small line for GATE 2029 (practice). Two estimated checkpoints (a full mock about Oct 2028, a content check about 1 Sep 2029) replace the old rule.
- **Risks.** The Risks view lists deadlines you are on course to miss, the GATE 2029 checkpoint when 2029 is the main attempt, falling pace, low sleep or high fatigue, and stalled items. Each risk is one line (name, days late, short fix such as +4 h/week); tap it for the numbers. Risks clear when your logs improve.
- **Your hours, your start.** Enter the hours you can study per week (the Set up card on Home, or Settings). Weekly hours are your total study time: lanes + drills + Sunday review (22 h = about 18 h for lanes + 3 h drills + 1 h review; Settings shows the split). Every projection, weekly target and the GATE check comes from that number, blended with your logged hours after about 2 completed weeks. The plan starts on your first logged session (or today until you log one); you can set a date in Settings.
- **Targets.** The week's tasks by day, what is left per book, and the Revise later list when it has chapters. The weekly hours are the ones you set; an optional ramp-up starts lower and rises 10% after two good weeks. Weeks before the plan start are not graded, the current week is "in progress" in its first days, and only finished weeks can be "behind". A test is a task chip with a "+ Score" button. Month and year goals are on Milestones.
- **Score (soft gate).** Score a chapter out of 12. Below 8 adds 25% of that chapter's time to its block (at most 3 weeks of the lane's hours, stopping 3 weeks after the block ends or when you carry it forward); 8-9 only lists it for revision. Chips show on the Timeline, Syllabus and Dashboard, the Targets and Syllabus pages list the revision queue, and Risks flags "Low score in N chapters". Nothing blocks you from moving on; see docs/05.
- **Lane hours.** Lane M and lane P split the content hours 55/45 only while both have work they can start; a finished lane, or one waiting for a fixed start date, hands all its hours to the other (docs/01). Companion resources (18.06SC, Stat 110) add no hours of their own (docs/02).
- **Exam weeks.** Settings has one-click "Add this week as exam week" (Monday to Sunday, optional 7 buffer days). Exam weeks have zero target hours and push projected dates out. Until you add them, the app says dates are optimistic and shows the typical added days.
- **Book, chapter, topic syllabus.** Everything starts at zero. One row per book (chapters done, a progress bar, how many are essential); open it for one row per real chapter (number, name, priority, goals, scheduled month, status, progress bar); open a chapter for its topics with a tick each, a small "Skip" button (an optional reason; the row then reads "Skipped" with an "Undo" button), your own topics, and the pages and notes editor. A chapter's progress is its topics ticked or its pages read, whichever is higher. A GATE CS 2027 section lists the official subjects and topics and where each is studied, with no second tracking. Old saved data (grouped rows) moves onto the real chapters when you open the app.
- **Not needed.** Optional chapters the plan skips sit under "Not needed" with a one-line reason; skipped topics stay in their chapter marked "Skipped". The plan runs to mid 2030: statistics, ML, market microstructure, a second project, interview prep and the final GATE 2030 revision.
- **Book verification.** A note appears inside a book only where it matters (for example pages not checked for your edition). Rosen 8th, Ross 10th and Strang 4th are verified, with printed pages. Rosen 8th has no groups or monoids, so that GATE topic uses the free Applied Discrete Structures (ch 11, 15). See [docs/09](docs/09-book-verification.md).
- **Summary.** Weekly and monthly reports sit at the top of the Study log. Fit tables for both GATE years at Must-do only, Must-do + extra and Everything are on Risks.
- **Projects.** Its own view for the order-book lab (six stages from Sep 2027): overall progress, hours used against budget, a stage timeline with a today marker and the HFT28 internship flag, a tickable checklist and a Done button per stage, notes on what to learn, interview questions, how to measure and mistakes to avoid, and a project-hours log. It is not mixed into the study lanes, syllabus, targets or study log. Project hours are extra: "Hours per week for projects" in Settings (default 5) is separate from your study hours and is used only inside a stage window, so it never changes the GATE 2029 check. Stage 2 (replay and benchmark) is what the HFT28 postings depend on; if it is projected late, Risks says so.

Every main page puts visuals on top (rings, bars, level bars). The Timeline is the chart only; its part tables are in Syllabus, Parts.

| | |
|---|---|
| ![Targets: rings and hours bars on top, the week by day below](docs/screenshots/desktop-targets.jpg) | ![Risks: one line per risk, tap for numbers](docs/screenshots/desktop-risks.jpg) |
| ![Timeline: one chart of projected block dates](docs/screenshots/desktop-timeline.jpg) | ![Syllabus: one row per book with chapters done, a progress bar and essential count](docs/screenshots/desktop-syllabus.jpg) |
| ![Study log: month ring, speed, units this week](docs/screenshots/desktop-study-log.jpg) | ![Mobile dashboard](docs/screenshots/mobile-dashboard.jpg) |
| ![Planner: this week, day by day](docs/screenshots/desktop-planner.jpg) | ![Reports](docs/screenshots/desktop-reports.jpg) |
| ![Metrics](docs/screenshots/desktop-metrics.jpg) | ![More sheet on a phone](docs/screenshots/mobile-nav-more.jpg) |
| ![Projects on a phone](docs/screenshots/mobile-projects.jpg) | |
| ![Mobile targets](docs/screenshots/mobile-targets.jpg) | ![Syllabus on a phone: Rosen expanded](docs/screenshots/mobile-syllabus.jpg) |
| ![Syllabus with Rosen open and chapter 1 expanded to its topics 1.1 to 1.8](docs/screenshots/desktop-syllabus-expanded.jpg) | ![GATE CS 2027 syllabus: official topics and where each is studied](docs/screenshots/desktop-syllabus-gate.jpg) |

Log session has a Test score form (the exit test with its pass mark, or a mock). Settings has six tabs (Plan, Weeks, Habits, Reminders, Look, Data) and the Theme picker:

| | |
|---|---|
| ![Log session, Test score](docs/screenshots/desktop-log-session.jpg) | ![Settings](docs/screenshots/desktop-settings.jpg) |
| ![Theme picker](docs/screenshots/desktop-theme-picker.jpg) | ![Check-in](docs/screenshots/desktop-checkin.jpg) |
| ![Syllabus, Parts tab](docs/screenshots/desktop-syllabus-parts.jpg) | ![Home in Ocean](docs/screenshots/desktop-dashboard-ocean.jpg) |

![Settings on a phone](docs/screenshots/mobile-settings.jpg)

Milestones: this month's rings and year-end level bars on top, month and year goals below.

![Milestones](docs/screenshots/desktop-milestones.jpg)

Screenshots show 13 sample study sessions logged between 21 Dec 2026 and 18 Jan 2027, viewed on 20 Jan 2027 with 20 h per week set. 

![Dashboard in dark mode](docs/screenshots/desktop-dashboard-dark.jpg)

Projects: overall progress, hours against budget, the stage timeline with the HFT28 flag, then one card per stage with its checklist.

![Projects: stage rows with live numbers and the project hours calendar](docs/screenshots/desktop-projects.jpg)

The Projects screenshot is viewed on 10 Apr 2028 with Stage 0 and Stage 1 done and 25 sample project-hour entries. The other screenshots are from 20 Jan 2027.

Light, Dark or System is a switch in Settings, Look.

### How to mark progress

Every "done" state comes from logged work or from one explicit tick. Nothing is typed in two places.

- Log session (the round + button) updates this week's targets, chapter progress and block status in one step. Topic ticks in the Syllabus feed chapter progress too.
- Study tasks in Targets: tick one and it is logged at once with the suggested units and hours. A toast offers Edit (the Log session form, filled in) and Undo; un-ticking removes that log. The task also shows done when your own logs cover it. Habits (Zetamac, Anki, the weekly review, the GATE aptitude set) and your own tasks are plain ticks.
- Exit tests: Log session, "Test score" (the block's exit test, or a mock) takes the score in %. A score at or above the pass mark ticks the exit test by itself; you can still tick it by hand. Mock scores also feed the mock chart.
- Year goals on Milestones with a number (Codeforces rating, Zetamac, CSES, the Ross and 18.01SC test scores) get their level (not set, min, ambitious, exceptional) from your scores, with a manual override. Goals without a number stay manual. Log a score is on the same page.
- Month goals with a count (CSES, contests) fill from your logs. Tick the others on Milestones. The order-book project goal reads its status from Projects.
- Projects: tick each checklist item in its stage card, log project hours in the Projects hours log (not the study log), and press Done when the stage is finished. Tick an optional extension in the same view.

### Make it yours (Settings and Syllabus)

- **My goals.** Switch GATE, Quant, AI/ML or SWE off. A chapter whose goal tags are all off leaves the plan (Syllabus, "Not needed: goal off"); a chapter shared with a goal that is still on stays. A block with no work left shows "Skipped (goals)". Fixed dates of a switched-off goal are hidden. With GATE off, the Dashboard line uses the HFT postings date (Quant on) or the expected end of the plan.
- **Priority.** In a chapter, set Must-do, Extra, Optional or Skip (Skip asks for a reason). "Changed by you" shows; "Reset to default" restores the plan's tag.
- **Holiday weeks.** "Add holiday week" next to "Add exam week". Those weeks use "Hours per holiday week" (default 35).
- **Edit anything (Syllabus).** Add a resource (name, what you count, subject, source note). Every chapter has Edit, Move up, Move down, Add above, Add below and Delete: name, how many pages, lectures or exercises, a page range, priority, goals, the part it sits in, and the resource it belongs to. Topics have Edit (rename, move up or down, delete). Parts (Syllabus, Parts) can be added, inserted between two parts, renamed, moved up or down, given chapters, and given a fixed start date. "Work left" is the hours you type for a part; "Use calculated" goes back to the figure the app works out, and the Timeline uses yours.
- **Delete asks twice** ("Delete X? It has N chapters and Y hours logged", then "Really delete?"). Nothing is erased: it is hidden, and Settings, Data, Restore deleted brings it back. Logged hours and progress stay in your data.
- **Paste syllabus** (Books and Parts). Paste an outline (`1. Title`, `1) Title`, `Chapter 1: Title`, `Unit 2 - Title`, `1.1 Topic`, `- Topic`, indented lines). A preview tree lets you rename, merge a chapter into the one above, split at a topic, move a topic, or delete a row. Add it as a new resource or at the end of an existing one, in a new or existing part. No AI.
- **Shift plan** (Timeline and Settings, Plan). Moves every part that can move by whole weeks (+2 weeks, -1 week). Exams, competitions and other fixed dates never move; a part with a fixed start date stays. Your own deadlines move only if "Moves with the plan" is ticked. Home, Risks and the Timeline use the shifted dates. Reset shift undoes it.
- **Which chapters are needed.** "Why needed" in each chapter lists its GATE topics, goals and reason. Syllabus, "Check these" lists Must-do chapters that no GATE topic needs (advice only: Mark as Extra or Keep). Syllabus, Parts says "N chapters are in no part" and lists them with "Add to a part".
- **Menu.** Settings, Look: switch off pages you do not use. Only the menu changes; the pages still open and the data stays. Planner, Reports and Metrics are their own pages again. On screens 900 px wide and up the bar shows every page; narrower, five pages and More.

### Reading the GATE line

The plan content is sized for about 22 h of total study time per week (about 18 h of it for the lanes). The card uses the hours per week you entered (a reference 22 h until you do), then your logged hours once about 2 weeks are logged. At 8.8 h per week the plain proportion (22 / 8.8 x 2 years) is about 5 years of study instead of 2. Home shows the exact end date computed from your remaining content, which will differ from this rule of thumb. It is a gauge, not a prediction of failure: the card also shows the h/week that would meet the deadline, and Reports lists what to cut. See [docs/10](docs/10-gate-fit.md).

If you set an optional ramp-up start below your weekly hours, targets rise 10% only after two passing weeks in a row (hard hours, retention, and sleep or fatigue when you log them), up to your weekly hours. Sleep and fatigue left blank are ignored, not counted as failures.

### Laptop

1. Download the repo (Code > Download ZIP) or `git clone` it.
2. Open `app/index.html` in Chrome, Firefox or Edge.

### Android phone

- Option 1: download the ZIP, extract it, and open `app/index.html` with a browser from a file manager. Some file managers block local pages; if so, use option 2.
- Option 2: use GitHub Pages (below) and bookmark the page.

### Optional: GitHub Pages

Use Settings > Pages > Source: "GitHub Actions" (see Install as an app, below). The app is then at `https://<your-username>.github.io/Artemis1/`.

### First steps in the app

1. Home, Set up card: your hours per week, your exam weeks (or "Add current week"), your goals. Settings, Plan has the plan start date. Projected block dates move; deadlines do not.
2. Log session (the round + button): pick the item you studied and enter pages, exercises, problems or lectures. It updates this week's targets, chapter progress and block status. Pace and projections need about 2 to 4 logged weeks to settle.
3. Syllabus: open a book, then a chapter. Tick topics as you finish them, and enter the first and last page of the chapter in your copy. The GATE CS 2027 section shows your coverage per official topic.
4. Timeline: tick a block as done when its exit test is passed. An unticked block past its end is extended to today, so the Conflicts table shows when you are late for a deadline.
5. Every Monday, look at Home and Risks; each quarter write a short Check-in.
6. Projects: project work is tracked there, not in the study log. Check "Hours per week for projects" in Settings (default 5, extra to your study hours).

### Your data

- Data is stored in this browser's localStorage only. Clearing browser data, or opening the app in another browser or device, starts empty.
- Export a JSON backup from Settings every week. Import it to restore or to move between laptop and phone.
- If saved data cannot be read, the app starts from defaults, keeps the unreadable text as a recovery copy under a separate key (`artemis1.v2.recovery`, at most the 2 newest), and shows a notice at the top: Settings > Download recovery copy. Normal saves never overwrite the recovery copy; Settings can delete it.
- Data saved by the first version (key `artemis1.v1`) is migrated on load and the old key is kept. Estimated exam windows from that version are dropped because they were guesses.
- Version 7 (project work leaves the study lanes) never deletes saved data. A done P7 block or done P7-a row becomes Stage 1 done; a dated done P11-b row becomes extension X1 done; study logs on the project's learncpp chapters 9 to 18 become Stage 1 project logs (hours kept, lessons added to the chapter progress, original log archived); the "Project 1" milestone status keeps its value. Everything else tied to P7, P11-b and P14 (exit-test ticks, other statuses, P14 marks) goes to the archive that Export JSON includes. Block ids are not renumbered, so P7 and P14 no longer exist.
- Version 9 adds the soft mastery gate: an optional `weak` (the weakest of the six checks) and `carry` (the day you tapped "Carry forward") on a chapter's progress. Older saves load unchanged: both are absent, meaning not recorded and not carried. Nothing is rewritten or dropped.
- Version 8 adds settings.gateTarget (the main GATE attempt). Older saves get 2030, the new default; every other field, log, tick, progress entry, project and archive entry is kept. Choose 2029 in Settings to get the earlier layout back.
- Version 6 (PW lectures replace the GATE subject books; ISLP, d2l.ai and Harris are gone) never deletes saved data. A tick or finished mark of a removed GATE chapter moves to the official GATE topic under PW lectures when every removed chapter that topic used is done. A study log keeps its hours and moves to the PW row of its subject when that is clear, or loses only its item link. Your own topics move the same way. Everything else (progress records, other ticks and skips, marks of blocks M18 to M20) goes to an archive that Export JSON includes, and Settings shows "N entries from removed books and blocks archived".

### Install as an app

The app is a PWA: it installs to a home screen or desktop and works offline. Icon sheet (the mark at every size, on light and dark, and under a circle and a rounded-square mask):

![Icon sheet](docs/screenshots/pwa-icon-sheet.png)

1. The live address will be https://ghost527oss.github.io/Artemis1/ once Settings > Pages > Source is set to "GitHub Actions" in the repo (a one-time step; the workflow in `.github/workflows/pages.yml` then publishes the `app/` folder after each push to `main` that passes the tests).
2. Windows, Mac, Linux (Chrome or Edge): open the address, click the install icon in the address bar (or menu > Install), or use Settings > Install as an app > Install app.
3. Android (Chrome): menu > Install app (or Add to Home screen).
4. iPhone and iPad (Safari): Share > Add to Home Screen.
5. Service workers need https or localhost, so the copy opened from a file (`app/index.html`) cannot install. It keeps working as before.
6. Installed-app data is separate from the file copy and the browser copy. Move it with Settings > Export JSON / Import JSON.

When a new version is published, Settings shows "Update available" and an "Update and reload" button. No data is sent anywhere.

## Verify yearly

Dates and resources marked `verify` or `[VERIFY]` come from past cycles or estimates. Recheck every link and date each year (start with docs/04) and edit the date in the app's Deadlines view.

## What is unverified

- Rosen 8th, Ross, Strang and CPH pages are read from contents pages. Rosen pages are for the US print (ISBN 978-1-259-67651-2); a reprint may differ. Wasserman's chapter titles and page ranges come from Springer's chapter records (the Springer book page itself blocked the checker), and its section titles were not read. PW lecture lists and counts are unverified: the GATE subject rows hold the official GATE 2027 topics, and you enter your own number of lectures. See [docs/09](docs/09-book-verification.md) for each source.
- Reading and solving rates for items you have not logged yet are assumptions, shown with an `ESTIMATE` chip.
- The GATE 2029 and GATE 2030 exam and registration dates are estimates by the GATE 2027 pattern (official: registration 2 Sep to 5 Oct 2026, extended to 12 Oct, exam 6 to 21 Feb 2027). The two GATE checkpoint dates are estimates too. If GATE 2029 is the main attempt, its old checkpoint date is assumed (27 Nov 2028) until you add your exam weeks.
- Hours you log are compared with your weekly total, which includes drills and review, so log your whole study time.
- Tested in headless Chromium on a laptop only. Not tested on a real Android browser or on GitHub Pages.

## Tests

`node scripts/gen-doc-tables.js --write` regenerates every docs table that shows dates, margins or hours from the engine (`--check` fails when a doc is stale). `node --test tests/` checks the schedule logic, the pace, risk and target engine, storage migration and import validation, deadline margins of the default plan, book data, and that app data matches the docs tables. `for f in app/js/*.js; do node --check $f; done` checks syntax.
