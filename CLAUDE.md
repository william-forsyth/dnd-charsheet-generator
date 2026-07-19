# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run fetch-data                          # one-time: download SRD JSON into data/ (needs network)
npm run dev                                 # serve at http://127.0.0.1:8787 (PORT env overrides)
npm test                                    # calc engine self-check (scripts/calc.test.mjs)
npm run validate characters/<slug>.md       # validate one character against SRD data
npm run fill characters/<slug>.md            # fill the official PDF -> out/<slug>.pdf (needs pdf-lib)
npm run pdf-fields                           # dump PDF field coords + labeled overlay (map-building aid)
```

Node 18+, zero runtime dependencies for the served app, no build step. Tests are plain
`node:assert` scripts run directly by node — there is no test framework; a single check is
just another `assert` line in `scripts/calc.test.mjs`.

**PDF fill (`npm run fill`) is the exception to zero-dep:** it needs `pdf-lib`, a
`devDependency` used only by the CLI scripts (`scripts/fill-pdf.mjs`, `scripts/pdf-fields.mjs`) —
run `npm install` once. The browser app and `server.js` never import it, so the served app
stays dependency-free. It fills `templates/2024-dnd-character-sheet-fillable.pdf` (a real
AcroForm; the fields have opaque auto-generated names mapped in `scripts/pdf-field-map.mjs`).
Proficiency checkboxes are paired to their save/skill value field by position, not by name.
Output lands in `out/` (gitignored — the base template is 16 MB).

## Core invariant

**Mechanical numbers are looked up from vendored SRD data or computed by formula — never
hallucinated.** Anything a rulebook fixes (hit die, armor AC, class saves, ASI) is read from
`data/*.json`; anything derivable (modifiers, PB, HP, AC, save/skill bonuses, spell DC) is
computed in `calc.mjs`. When adding a mechanic, extend `derive()` or add a lookup — do not
write a literal number into a character file that the engine could compute.

## Architecture

Data flows: **SRD JSON → indexed lookups → `derive()` → sheet**, with character `.md` files
as the editable source of truth.

- **`public/calc.mjs`** — the pure, I/O-free calc engine. Every function takes primitives or
  parsed SRD data, so results are identical in browser and Node. This is the shared heart:
  imported by the browser app, the validator, and the test. `parseCharacter`/`serializeCharacter`
  define the `.md` format; `buildSrd` indexes raw JSON arrays into name-keyed lookups;
  `derive(ch, srd)` returns everything the sheet displays. Changing this file affects all three
  consumers — keep it side-effect-free.
- **`characters/*.md`** — one file per character: JSON block between `---` fences + markdown
  body. Written by the browser app or by Claude. Schema in `docs/character-file-format.md`.
- **`data/*.json`** — vendored 2024 SRD (from `5e-bits/5e-database`), refreshed by
  `scripts/fetch-srd.mjs`. Spells are 2014 (5.1) — `spells-2014.json` — because the 2024
  dataset has no spells file. `fetch-srd.mjs` tracks `main`; pin `REF` for reproducibility.
- **`server.js`** — zero-dep local server. Serves static files + `/data/`, and exposes a tiny
  character API (`GET /api/characters`, `PUT`/`DELETE /api/characters/:slug`) so the browser
  can read/write `.md` files. Filenames are gated by `safeSlug` (`^[a-z0-9-]+$`) and static
  paths are normalized against `ROOT` to block traversal — preserve both when touching routing.
- **`public/app.js`** — browser app (roster, live form editor, printable sheet). Imports
  `calc.mjs` for all math and `srd.js` (which fetches `data/` and calls `buildSrd`). The Print
  toolbar button offers two modes: "Classic D&D Sheet" fills the official WotC PDF server-side
  (`GET /api/characters/:slug/pdf` -> `scripts/fill-pdf.mjs`) and opens it in a new tab; "Custom
  Sheet" calls `window.print()` on the on-screen `.sheet` preview, styled standalone by the
  `@media print` rules in `style.css`.

## Building a character (the deterministic workflow)

When asked to make a character: read the relevant `data/*.json` for class/species/background/
feat/equipment, make only *creative* choices, apply the background ASI to base scores, write
`characters/<slug>.md`, then run `npm run validate characters/<slug>.md` and fix whatever it
flags. The character is verified, not asserted. `saveProficiencies` **must** equal the class's
SRD saves (the validator errors otherwise). Worked example: `characters/example-thorin.md`.

## Leveling up a character

When asked to level up a character (e.g. "level up Ash"): find their highest existing level
file, then follow the deterministic level-up workflow in `docs/character-file-format.md`
(`data/levels.json` for new features/ASI/subclass markers per level, `data/features.json`/
`data/subclasses.json` for prose). Write the result as a new sibling file
`characters/<baseSlug>-l<N>.md` — never overwrite a lower level — and run
`npm run validate characters/<baseSlug>-l<N>.md`. The app groups sibling level files into one
roster entry with a clickable level-pip track; see `public/family.mjs`.

## PR Review Workflow

When asked to review an open PR:

1. List open PRs: `gh pr list --state open --json number,title,labels`
2. Filter for PRs that are **unlabeled** or have the `changes-made` label (skip `needs-changes` and `approved`)
3. For each PR to review:
   - Fetch metadata: `gh pr view <number> --json title,body,files,commits`
   - Fetch the diff: `gh pr diff <number>`
   - Read any existing review comments: `gh pr view <number> --comments`
4. Post a structured review comment via `gh pr comment <number> --body "..."` with:
   - **Summary** — one sentence on what the PR does
   - **Findings** — numbered list of issues, concerns, or questions (omit section if none)
   - **Recommendations** — numbered list of suggested changes (omit section if none)
   - **Verdict** — `Approved` or `Changes requested`
5. Apply a label based on verdict:
   - `Approved` → `gh pr edit <number> --add-label approved`
   - `Changes requested` → `gh pr edit <number> --add-label needs-changes`

**PR label reference:** `needs-changes` = review found issues | `changes-made` = feedback actioned, ready for re-review | `approved` = signed off, ready to merge

## PR Cleanup Workflow

When asked to action PR review comments:

1. List open PRs with `needs-changes` label: `gh pr list --state open --label needs-changes --json number,title`
2. For each PR:
   - Check out the branch: `gh pr checkout <number>`
   - Read the full review comment thread: `gh pr view <number> --comments`
   - Action each finding from the review comment (make code changes, verify with lint/build)
   - If the build passes, push to `dev`: `git push origin dev`
   - Post a follow-up comment via `gh pr comment <number> --body "..."` with:
     - **Changes made** — bulleted list of what was addressed, mapped to original finding numbers
     - Closing line: "Ready for re-review."
   - Swap labels: `gh pr edit <number> --remove-label needs-changes --add-label changes-made`
