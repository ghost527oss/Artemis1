# Artemis1 progress tracker

Last updated: 2026-12-25. Read this first when resuming. Say "continue from docs/PROGRESS.md".

## Where things stand
- Live site (GitHub Pages, installable PWA): https://ghost527oss.github.io/Artemis1/ . It deploys from `main` only.
- `main` has: roadmap docs, pace-based planner, Projects, goals/customisation, PWA with icon, Pages workflow.
- PR #9 (step 1a) is merged. **Step 1b (branch `step-1b`) is in a PR:** restored tabs plus Study log, Syllabus, Projects, Milestones and the rough edges. Store version 12. Step 2a (branch `step-2a`) adds the plan overlay: store version 13.
- Check before any PR: `node --test tests/`, `node --check app/js/*.js app/sw.js`, `node scripts/gen-doc-tables.js --check`.
- Workflow files and Pages settings: only through a PR; the user turned Pages on (Source: GitHub Actions).

## Rules from the user (always apply)
- Short, plain words. No jargon. Long explanations go behind an (i) popover (see docs/12-wording.md).
- Whole app has Guide's look (soft cards, floating bar, themes, dark mode). Fully offline, light on a 4 GB laptop. No AI features.
- Everything the user sees must be editable: add, edit, delete (with a confirm), reorder. Hours must be editable. The user types things in; do not pre-write everything for them.
- Do not remove pages unless asked. Remember the last page. Fewer clicks, more visuals, faster.
- Keep notes in plain Markdown so Obsidian can open them. Exam mode is rule-based (no AI/OCR).

## Pages today (step 1b)
Routes: `dashboard` (Home), `targets`, `planner`, `timeline`, `syllabus`, `projects`, `milestones`, `metrics`, `risks`, `deadlines`, `log` (Study log), `reports`, `checkin`, `settings`. Old links `#review` and `#problems` still work (to Check-in and Home).
- On screens 900 px and wider the floating bar shows all 14 pages. Narrower: Home, Targets, Planner, Timeline, Syllabus and **More** (all the rest, Settings included). Settings > Look > "Pages in the menu" hides any page except Home and Settings. A small gear in every page title opens Settings.
- Mistakes stays removed (the user asked for that; its data is kept). Planner, Reports and Metrics are their own pages again; Targets, Study log and Milestones link to them instead of repeating them.

## Done
- Step 1b: Log session is one popup (notes, searchable chapter picker, one row of number fields, Enter moves on and saves on the last, your own units in Settings > Habits); Study log is a month ring with dots, speed sparklines, units this week with one-click ticks and a collapsible entry list; Syllabus has one card per subject; Projects has summary rows, a stage popup and a GitHub-style hours calendar (the internship line moved to a thin bar on Home and Risks); Milestones use bars; weekly targets spread over your study days (Settings > Habits) with at most 4 h per task; Rest day is in each day's menu.
- Merged: roadmap docs; pace-based planner and risks; Projects (order-book lab); goal switches, per-chapter priority, holiday weeks, own resources, hide pages; Python and ML basics block; GATE 2030 main attempt; one schedule model; mastery soft gate; PWA, icon, Pages deploy.
- In PR #9: 7 themes plus light/dark/system; floating bar; Home summary (status chips, what-if hours, rings, clickable hours chart with edit/add/delete, score trends, one risk line, tiles); Targets by day (tick logs and can Undo; remove/add/move task; rest day; habits by weekday; what's left); Risks one line each; Timeline chart only (key in an (i), deadline flags open a popup); Settings in tabs with Reminders and Decision rules; Check-in; last page remembered.

## Remaining, in order (one PR each)
### Step 1b: DONE (see the PR). It was: Study log, layouts, rough edges
- (done) Log session: one popup, a single row of number fields, Enter moves to the next field, notes on top and short, searchable chapter picker, your own units (questions, whole exercise sets, sets).
- Study log page: remove the duplicate weekly totals and entries tables; hide weeks before the plan start; show rate against plan as small charts; month as a circle or dots; "units this week" shows chapters/topics done with one click.
- Syllabus: one block per subject on the first screen with visible progress (GATE with PW lectures and past questions, Statistics, and so on); popups instead of long text; Revise card only when it has items.
- Projects: summary rows with live numbers; calendar of project hours like GitHub (click a day, popup for stage, hours, note); the internship line becomes one thin bar on Home/Risks; key in an (i).
- Milestones: visual layout. Deadlines: keep as is.
- (done) Rough edges: Home risk line cut off with "..."; "Rest day" on all 7 cards; tasks only on some days (spread evenly or let the user pick days); odd suggested hours (12 h for one lecture at 26 h/week); text in books.js/data.js still says "stretch" and "lane"; what-if placeholder differs from saved hours; no risk badge on the bar.

### Step 2a: DONE (PR step-2a). Your own plan: add, edit, move, delete, paste a syllabus, shift plan, needed-chapters review. Store version 13 (state.plan overlay, plan.js, outline.js).
### Step 2: your own plan (biggest). Left for 2b: own milestones, score tracks, timeline following what you did, own projects.
- Add, edit, delete, reorder parts, books, chapters, topics (confirm on delete, insert in between); edit the work left in a part.
- Paste a syllabus (numbered lines or indents) and build chapters and topics; preview and fix by hand. Add-resource form: chapter name plus amount (pages, lectures or exercises).
- Own milestones (e.g. "finish 10 chapters", "solve 1000 questions") counting any tracked unit, several at once; goal ladder continues past "exceptional" and adapts: ahead means a higher next goal, behind means a smaller step.
- Own score tracks (any name: "Ross mock", "Rosen ch 1 test", Codeforces) with dated entries; Home shows small circles with % change and a graph popup; "not improving" badge; "+ Score" is obvious in every subject.
- Timeline: a Shift plan control; the plan follows what you have done; fixed external deadlines stay fixed (ask the user how own deadlines should move).
- Projects: your own projects and stages (order-book lab is a template); project hours inside the project view.
- Review which chapters are really needed (show why: GATE topic, quant, project); warn about chapters in no part. Note: Applied Discrete Structures has only ch 11 and 15 because it covers just GATE groups/monoids.

### Step 3: exam mode (rule-based)
- Paste text (or a PDF with selectable text). Pick the numbering style (1., 1), (1), Q1, Ques 1, chapter-style 2.36; sub-parts a)/(A) stay inside the question). Preview the questions as blocks, merge/split/edit, confirm.
- Paste answers in the same way and match by number; fix by hand.
- Take in order or shuffled, with a timer; or practice mode that shows the answer at once. Score goes to the score tracks. No photos or scans (needs OCR).

### Step 4: notes and Obsidian
- Built-in notes editor: auto-continuing bullets and numbers, headings, checkboxes, ==highlight==, text colours, [[links]], Word-style toolbar, folders; stored as Markdown; notes on each chapter, test, project.
- Obsidian: "Open in Obsidian" and "New note" buttons; on Chrome/Edge desktop pick the vault folder and show/sync .md files (folder access may ask permission each session). Not possible on phones.
- Move notes to the browser's bigger database (IndexedDB, works offline); ask the browser for persistent storage; optional desktop folder with backups.

## Later or declined
- APK/EXE builds: the user chose the PWA instead.
- Photo wallpapers: skipped (heavy).
