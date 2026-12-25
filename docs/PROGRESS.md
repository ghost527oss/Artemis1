# Artemis1 progress tracker

Last updated: 2026-12-26. Read this first when resuming. Say "continue from docs/PROGRESS.md".

## Where things stand
- Live site (GitHub Pages, installable PWA): https://ghost527oss.github.io/Artemis1/ . It deploys from `main` only.
- `main` has: roadmap docs, pace-based planner, Projects, goals/customisation, PWA with icon, Pages workflow. Store version 14 (branch step-2b-3-4 in PR).
- PR #12 (step-2b-3-4): own milestones, score tracks, own projects (Steps 2b), Exam page with rule-based question parser (Step 3), Notes page with IndexedDB and Obsidian vault link (Step 4). 329 tests.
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
### Step 2b: DONE (PR step-2b-3-4). Own milestones, score tracks, own projects. Store version 14.
- Own milestones on the Milestones page ("+ New milestone"), with goal bar, goal-raised / step-down chips, tick-when-done mode.
- Own score tracks on Metrics page ("Add track"), dated entries, line chart, "not improving" badge, auto-tracks from Exam results.
- Own projects on Projects page ("+ New project"), stages with budget/dates/notes, per-stage logs.
- Home score trends include custom track circles.
### Step 3: DONE (PR step-2b-3-4). Exam mode (rule-based).
- New Exam page. Paste text; auto-detects style (1. 1) (1) Q1 Ques 1 Question 1 2.36-ch.q). Live preview list; confirm questions.
- Optional answer paste; match by number.
- Test mode (order or shuffle), practice mode (answer shown at once). Timer display.
- Score goes to an auto-created score track named after the exam.
- Pure qparse.js module with 22 node tests covering all numbering styles, Windows endings, ch.q disambiguation, sub-parts.
### Step 4: DONE (PR step-2b-3-4). Notes and Obsidian.
- New Notes page. IndexedDB (notes.js) for note bodies; metadata in state.noteMeta.
- Folder tree, inline editor (contenteditable), floating Bold/Italic/Underline toolbar on selection.
- Auto-list continuation on Enter. Export note as Markdown.
- Vault linking via showDirectoryPicker (desktop Chrome/Edge only). Vault section lists .md files; "Copy to Notes" imports them.
- One-time migration from old state.notes if any.
- Store version 14 (exams, scoreTracks, ownProjects, ownMilestones, noteMeta arrays; notes bodies in IndexedDB).
- 329 tests pass.

## Later or declined
- APK/EXE builds: the user chose the PWA instead.
- Photo wallpapers: skipped (heavy).
