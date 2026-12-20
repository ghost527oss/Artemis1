# 08. Design direction for the planner app

## What was studied

Fetched on the build date (the pages are public, the app itself makes no network calls):

- Awwwards: the Sites of the Day, Honorable Mention and Data Visualization collections. The listings (for example Zajno, Instinctor, Fuselab Creative in the data visualization set) are mostly marketing and agency sites. They win on typography, scale contrast, restrained palettes and purposeful motion, and many depend on WebGL, video and large images.
- Linear, "How we redesigned the Linear UI" (March 2024): the product team reduced visual noise, increased hierarchy and density of navigation, and picked colours in the LCH space so that equal lightness looks equal. Their stated goal was a "cohesive, timeless" interface, not novelty.

## What transfers and what does not

| Observation | Decision for this app |
|---|---|
| Award sites use huge type, big imagery, WebGL. | Not used. A 4 GB Pentium laptop and a mid-range phone cannot afford it, and a cockpit you open daily should not show off. |
| Award sites keep a tight palette with one strong accent. | One accent, paper and ink neutrals, three status colours reserved for meaning only. |
| Scale contrast in type creates hierarchy without boxes. | Large tabular numerals for the key figures, small uppercase labels, hairline rules instead of nested cards. |
| Linear: lower noise, higher density, aligned grid, perceptually even colours. | One left rail on desktop, one content column, 8 px spacing grid, status colours chosen at similar lightness and checked for AA contrast. |
| Dashboards that earn trust show uncertainty. | Projection charts draw the optimistic to pessimistic band, not a single date. Estimates are labelled. |

## Chosen direction: technical drawing sheet

The app is a study and quant-prep cockpit, so the look is an engineer's drawing sheet: warm paper background, ink text, hairline rules, a vermilion accent, monospaced tabular figures for every number. A dark variant follows `prefers-color-scheme`. Reasons: it suits a serious, numbers-first tool, needs no images, and stays readable for long sessions.

- Type: system UI font stack for text, system monospace for numbers and labels. No remote fonts and no font files, so no extra load.
- Colour: paper `#f5f3ee`, ink `#16191f`, accent `#b3361b`; status green, amber and red are used only for state. Body text and chips meet WCAG AA (4.5:1) in both themes. Colour is never the only signal: every chip also carries text.
- Charts: inline SVG only. Weekly hours bars with the target line, rate sparklines, projection bands (optimistic to pessimistic) for each lane against GATE 2029, and a timeline with the checkpoint date line. Each chart has a text equivalent in a table or caption.
- Page pattern: Dashboard, Targets and Milestones follow the same order. Visuals first (rings, hours bars, level bars, one timeline strip), then the table or list to act on, then an "About this goal" block at the bottom with the goal and how the numbers work. The dashboard fits one screen (about 800 px tall at 1440x900) instead of a long scroll.
- Layout: left rail at 900 px and wider; a bottom tab bar with a "More" sheet below that. One content column up to 1120 px. Tables scroll inside their own container, never the page.
- Motion: a 120 ms fade on view change and bar growth on charts. All of it is removed under `prefers-reduced-motion`.
- Cost: no blur, no shadows beyond one 1 px border, no images, no animation loops. The whole stylesheet is plain CSS variables.
- States: every async or data view has a loading, empty and error state. Empty states say what to do next.
- Accessibility: visible 2 px focus ring on every control, skip link, `aria-current` on navigation, labels on every input, 44 px touch targets on phone.

## Not done on purpose

No emojis, no icon font, no third-party library, no build step, no ES modules (the app must open from `file://`).
