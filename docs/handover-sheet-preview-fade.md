# Handover: sheet preview fades/darkens near the bottom (unresolved)

## Symptom

In the main app (`http://127.0.0.1:8787`), the right-hand character-sheet preview pane
(`.sheet` inside `.sheet-wrap`) renders correctly for most of its content, but the
lower portion — starting around the "Passive Perception" box and worsening through the
"Backstory & Notes" box — visibly fades toward the dark page background, becoming
low-contrast to unreadable. User describes it as looking like a forced/clipped A4 page.

Two screenshots were provided (character "Ash", Level 1 Human Monk):

1. First screenshot: tight crop on the "Backstory & Notes" box only — heading "Ash" and
   body paragraphs visibly dim/faded, with a hard dark bar at the very bottom of the crop.
2. Second screenshot: full app window. Left sidebar (roster) and editor form both render
   correctly the whole way down — fully legible, correct dark theme, no fading. The
   `.sheet` card (right pane) renders correctly from the top (ability scores, hit points,
   skills, attacks, equipment, feats, languages all fully legible) but starting at
   "Passive Perception" and through "Backstory & Notes" the content visibly fades to
   near-invisible. There are also large dark empty gutters left and right of the `.sheet`
   card — see "Probably NOT a bug" below.

User confirmed (via clarifying questions) that:
- This is the live on-screen editor's sheet preview pane, **not** print preview and
  **not** the PDF (Print button opens a real generated PDF via
  `/api/characters/:slug/pdf`, a completely separate code path — see `public/app.js:431-433`
  and `server.js:69-82`).
- The pane **does scroll** with the mouse wheel — it is not scroll-locked or clipped by
  `overflow: hidden`. It "looks wrong" (fades/darkens) while scrolling.

## Already ruled out

- **A4 / print pagination.** The only `A4` reference in the whole repo is
  `@page { size: A4 portrait; margin: 12mm; }` inside `@media print`
  (`public/style.css:312-329`), which only applies to an actual browser print job
  (Ctrl+P), never on-screen. Confirmed via full-file grep — no other page-size,
  `aspect-ratio`, or mm/in sizing exists anywhere in `public/style.css`.
- **Fixed height / `overflow: hidden` clipping.** `.sheet-wrap` (`public/style.css:200`)
  has `overflow-y: auto` with no fixed height or `max-height`. `.sheet`
  (`public/style.css:204-210`) has no height cap either. The only `overflow: hidden` is
  on `.split` (`public/style.css:137`), the outer two-column container — its children
  (`.editor`, `.sheet-wrap`) each have their own `overflow-y: auto` and stretch to fill
  the row height by default grid behavior. User's confirmation that the pane *does*
  scroll is consistent with this.
- **No mask/gradient/opacity effect authored in CSS.** Grepped
  `opacity|mask|filter|blur|gradient|shadow` across the whole of `public/style.css`.
  Nothing is scoped to `.box`, `.full`, `.prose`, or any element near the bottom of the
  sheet. The only `opacity` keyframe is `@keyframes rise` (`public/style.css:295`),
  which animates the **entire** `.sheet` element as one block (`opacity: 0 → 1` over
  `.5s`, `animation: rise .5s ease both;` on `.sheet` itself, `public/style.css:209`) —
  this cannot produce a spatial top-solid/bottom-faded gradient within a single static
  screenshot, since it's a single uniform opacity value applied to the whole card, not
  per-child. (Still worth checking live: `renderSheet()` in `public/app.js` replaces
  `el.sheet.innerHTML` wholesale on every `onEdit`, so if `onEdit` fires very
  frequently — e.g. no debounce — the animation restarts on every keystroke. This
  affects the *whole card's* opacity uniformly though, not just the tail end, so it
  doesn't obviously explain the top-fine/bottom-fading pattern, but rule it out with
  DevTools before moving on.)

## Attempted fix (did NOT resolve it)

Hypothesized the browser/OS might be auto-dark-inverting the intentionally light
`.sheet` card (neither `index.html` nor `style.css` declared `color-scheme` anywhere —
confirmed via grep, zero matches, before the fix). Added:

- `public/index.html:6` — `<meta name="color-scheme" content="dark light" />`
- `public/style.css:28` — `color-scheme: dark;` on `body`
- `public/style.css:206` — `color-scheme: light;` on `.sheet`

User confirmed this did **not** fix the issue. This makes a simple forced-dark-mode
re-coloring theory much less likely (though not fully eliminated — some third-party
dark-mode browser extensions ignore `color-scheme` and use their own heuristics
regardless). These changes are harmless/correct to keep regardless of root cause, but
do not explain the bug.

## Probably NOT a bug (but worth a sanity check)

The dark empty gutters left/right of the `.sheet` card in the second screenshot are
most likely just `.sheet-wrap { display: flex; justify-content: center; }`
(`public/style.css:200`) centering the `max-width: 900px` `.sheet` card
(`public/style.css:206`) within a wide viewport, with the dark page background showing
through on either side — i.e. intentional, not related to the fade bug. Worth a quick
confirm but not the priority.

## Ranked hypotheses for next investigation

Needs a live browser + DevTools, which this environment doesn't have (no ability to
launch/inspect a real browser session). In priority order:

1. **GPU compositing/paint artifact.** `.sheet` has a large blurred `box-shadow`
   (`--shadow: 0 18px 50px -20px rgba(0,0,0,0.7)`, `public/style.css:20,209`) and an
   `animation` (`rise`) that runs on every re-render. Heavy shadows + repeated
   animation restarts + scrolling are a known trigger for partial-repaint/tile
   artifacts on some Windows GPU drivers in Chromium. Test: open DevTools → Rendering
   tab → enable "Paint flashing", scroll through the sheet, see if the fading region
   correlates with paint boundaries; also try toggling
   `chrome://flags/#ignore-gpu-blocklist` / disabling hardware acceleration
   (`chrome://settings` → System) to see if the fade disappears.
2. **A dark-mode/theming browser extension** (e.g. Dark Reader) that ignores
   `color-scheme` and applies its own per-element heuristic recoloring, which can
   produce exactly this kind of "some elements dim, gradient-like" look, especially on
   elements it judges "low confidence" for its recoloring heuristic (long text blocks
   near the end of a tall page are a common miscategorized case). Test: reproduce in an
   Incognito/clean profile with all extensions disabled.
3. **Actual computed-style investigation.** Live-inspect the `<section class="box
   full">` (Backstory & Notes) and its child `<div class="prose">` in DevTools →
   Elements → Computed, specifically for `opacity`, `filter`, `mask`, `mix-blend-mode`,
   or `color` values that don't match the source in `public/style.css` — would reveal
   an injected stylesheet (extension) vs. something in our own CSS cascade we haven't
   spotted (e.g. via `!important` from an unexpected selector — full-file grep didn't
   surface one, but worth re-verifying live against the actual computed values rather
   than only the source).
4. **Re-render churn from `onEdit`.** Check `public/app.js` around `onEdit()` /
   `renderSheet()` (~line 273 onward) for how often `el.sheet.innerHTML` is replaced —
   if it fires on every keystroke with no debounce, and DevTools "Paint flashing" shows
   the fade region correlating with the animation's `.5s` window rather than being
   static, that's the smoking gun (would need to add a debounce or drop the
   re-triggering animation on same-content re-renders).

## Relevant files

- `public/style.css` — `.sheet-wrap` (200), `.sheet` (204-211), `.box`/`.full` (229,
  291), `.prose` (283-285), `@keyframes rise` (295), `@media print` (312-329,
  unrelated), `color-scheme` additions (28, 206, this session).
- `public/app.js` — `renderSheet()` (~276-373) builds and assigns `el.sheet.innerHTML`;
  `onEdit()` (~273) triggers re-renders; `md()` (~376) converts backstory markdown to
  HTML for the `.prose` block.
- `public/index.html` — `color-scheme` meta (6, this session).
