# 08. Design direction

Step 1a of the redesign. The look follows the user's older tracker ("Guide"): a soft, rounded, light interface that is easy to move around and shows more visually.
Nothing was copied from it; only the general feel was used.

## Look

- Very light lavender page with two soft pastel colour patches (one fixed layer of two radial gradients; no blur filter).
- Big rounded cards (24 px radius) with a soft shadow. A centred column, about 960 px wide, two cards across on a desktop, one on a phone.
- Large bold page titles with a grey subtitle. Small uppercase section labels.
- Round progress rings, purple-to-blue gradient main buttons, a round gradient **+** Log button at the bottom right, pill-shaped segmented controls.
- A floating pill navigation at the bottom centre. From 900 px up it lists all 14 pages (Home, Targets, Planner, Timeline, Syllabus, Projects, Milestones, Metrics, Risks, Deadlines, Study log, Reports, Check-in, Settings). Below 900 px it shows Home, Targets, Planner, Timeline, Syllabus and More, which lists the rest. A gear in every page title opens Settings. The old left rail is gone.
- Line icons drawn as inline SVG. No emojis, no photos, no web fonts (system font stack).

## Themes

Every colour is a CSS variable, so a theme is only a set of variables (`app/themes.css`): Violet (default), Ocean, Forest, Rose, Amber, Mono and Paper (the earlier technical-drawing look: square corners, no shadow, monospace labels).
Light, Dark or System is a separate switch. Settings, Look has a Theme picker sheet with a preview card per theme and a Done button.
The choice is stored under its own key (`artemis1.theme`) and applied by a tiny inline script in `index.html` before the first paint, so there is no flash.
`tests/ui1a.test.js` reads `themes.css` and checks that every theme defines every variable and that every text and background pair is AA (4.5:1) in light and dark.

## Cost

- No `backdrop-filter`, no images, no web fonts, subtle transitions only, and nothing animates under `prefers-reduced-motion`.
- Zero network requests except the service worker's own same-origin fetches (checked in the browser with request interception on every page).
- Render times on desktop Chromium: about 30 to 40 ms for Home, Targets and Risks, under 15 ms for Timeline, Syllabus and Settings. The slow risk calculation is cached between redraws.

## Words

Short labels, with explanations behind an (i) popover (keyboard accessible; closes on Escape or an outside click). The word map is in `12-wording.md`.

## Pages in this step

Home shows where you are now (set-up card, status chips with a what-if hours field, this week, hours chart, score trends, risk line, next deadline, tiles).
Targets is one week, day by day, with tick-to-log, per-day remove, move and rest day, and a What's left list.
Risks is one line each with a popup. Timeline is the chart only; its tables moved to Syllabus, Parts.
Settings has six tabs. Mistakes is removed from the menu (its data stays). Review became Check-in.
Study log, Syllabus, Projects and Deadlines keep their structure and are restyled through the same variables; their restructuring is a later step.

## Step 1b

Planner, Reports and Metrics are pages again (Mistakes stays removed). Log session is one popup with a single row of number fields. Study log shows the month as a ring with day dots, speed as sparklines and units this week; entries sit in a collapsed list. Syllabus opens with one ring card per subject. Projects shows summary rows (a row opens its stage in a popup) and a calendar of project hours. Weekly targets are spread over the study days, at most 4 hours a task.

## Step 2a

Editors are popups with plain labels and the same wireframe-free Guide look (no new colours). Row tools are small round buttons and text buttons. Delete asks twice in the same popup. The paste preview is a short scrolling tree. Screenshots: `desktop-syllabus-edit`, `desktop-paste-syllabus`.
