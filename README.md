# Grimoire — D&D 2024 Character Sheet Generator

A local, zero-dependency web tool to **quickly build, manage, and print** D&D
character sheets for one-shot adventures, using the **2024 Player's Handbook**
rules. Characters are plain `.md` files you can edit in the browser **or** have
Claude generate for you.

The point: every mechanical number is **looked up from vendored 2024 SRD data or
computed by formula — never hallucinated.**

## Run it

```bash
npm run fetch-data   # one time: download 2024 SRD data into data/
npm run dev          # then open http://127.0.0.1:8787
```

Requires Node 18+ (tested on Node 24). No `npm install` needed (zero dependencies),
no build step. Set `PORT` to change the port, e.g. `PORT=3000 npm run dev`.

## How it works

- **`characters/*.md`** — one file per character: a JSON data block between `---`
  fences, then freeform markdown backstory/notes. This is the source of truth.
- **`data/*.json`** — vendored 2024 SRD reference (classes, species, backgrounds,
  feats, equipment, …). Content is OGL/SRD from
  [`5e-bits/5e-database`](https://github.com/5e-bits/5e-database).
- **`public/`** — the browser app: roster, live form editor, and the printable
  sheet. `calc.mjs` is the pure calc engine (shared with the validator).
- **`server.js`** — tiny local server: serves the app + data, and reads/writes
  the `.md` files (browsers can't write to disk on their own).

## Two ways to make a character

**In the browser:** click **＋ New character**, fill the form. Class/species/
background/armor are dropdowns from the SRD data and auto-drive the derived stats
(hit die → HP, class → save proficiencies, armor → AC). Hit **Save** to write the
`.md`; **Print** for a clean sheet.

**By asking Claude:** e.g. *"build me a level 3 half-orc barbarian for a one-shot."*
Claude reads the SRD data in `data/`, picks legal options, writes
`characters/<name>.md`, and runs the validator. Refresh the app and it appears.

See [`docs/character-file-format.md`](docs/character-file-format.md) for the schema
and [`docs/what-is-a-character-sheet.md`](docs/what-is-a-character-sheet.md) for a
2024-accurate explanation of every field.

## Verify a character is rules-legal

```bash
npm run validate characters/example-thorin.md
npm test                             # calc engine self-check
```

The validator checks choices against the SRD data (class/species/background
exist, save proficiencies match the class, skills are real, background ASI totals
3) and recomputes the derived stats.

## Notes & limits

- **Spells** use SRD **5.1** (2014) data — the 2024 dataset has no spells file yet.
  Most spells are mechanically unchanged; treat spell text as 5.1.
- Printing is browser-native: **Print → Save as PDF** for a PDF.
- Out of scope (for now): spell-slot/level-up automation, magic items, dice roller.
