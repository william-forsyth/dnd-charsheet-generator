# PDF fill — programmatically filling the official 2024 sheet

_Added 2026-07-15._

## What this is

`npm run fill characters/<slug>.md` writes `out/<slug>.pdf`: the official 2024 D&D
character sheet, filled with the character's derived numbers. Same `derive()` engine that
drives the app, so the PDF and the web sheet always agree (no hallucinated values).

## Why it exists

The HTML sheet printed badly. Filling the real WotC PDF sidesteps print CSS entirely and
produces an authentic-looking sheet.

## The two template PDFs (know the difference)

- `templates/2024-character-sheet-static.pdf` (8 MB) — **image-only, NOT fillable.** No
  AcroForm, no fields. 2591 image refs. Do not try to fill it.
- `templates/2024-dnd-character-sheet-fillable.pdf` (16 MB) — **real AcroForm, 400 fields**
  (249 text + 151 checkboxes) inside 49 compressed object streams. This is the one we fill.

## The catch: opaque field names

Every field has an auto-generated name (`text_100zmbl`, `checkbox_119phvx`) — no semantics.
The name→meaning mapping was built **by position on the page**, and lives in
`scripts/pdf-field-map.mjs`. If a value lands in the wrong box, fix the entry there.

Proficiency checkboxes are **NOT** in the map — `fill-pdf.mjs` pairs each save/skill value
field with the checkbox immediately to its left (~12pt, same row) by geometry. Verified: that
pairing is unambiguous on this sheet.

Header quirk: this sheet uses **one wide field** for the "Background / Class" row
(`text_2qgox`) and one for "Species / Subclass" (`text_3bfkv`) — so those are filled as
combined strings (`"Soldier  ·  Fighter"`), not separate fields.

## Files

- `scripts/fill-pdf.mjs` — the filler. Loads char via `parseCharacter` + `derive` (same
  pattern as `validate-character.mjs`), sets fields, sets `NeedAppearances`, writes `out/`.
- `scripts/pdf-field-map.mjs` — opaque name → meaning (TEXT, ABILITY, SAVE, SKILL). ~45 fields.
- `scripts/pdf-fields.mjs` — `npm run pdf-fields`: dumps `out/fields.json` (name/type/page/rect)
  and `out/fields-labeled.pdf` (each field's name stamped at its box). **Use this to map new
  fields**: open the labeled PDF, see which opaque name sits in which box.

## Dependency note

`pdf-lib` is a **devDependency** — used only by these CLI scripts. The browser app and
`server.js` never import it, so the served app stays zero-runtime-dependency. Run
`npm install` once. `out/` and `node_modules/` are gitignored (base template is 16 MB).

## How to build the map for new fields (e.g. page 2 spells/inventory)

1. `npm run pdf-fields` → open `out/fields-labeled.pdf`.
2. To render pages to PNG for eyeballing: `pip install pymupdf` then
   `python -c "import pymupdf; [pymupdf.open('out/fields-labeled.pdf')[i].get_pixmap(dpi=150).save(f'out/p{i}.png') for i in range(2)]"`.
   (PyMuPDF is a throwaway rendering aid, not a project dep — uninstall after.)
3. Read the opaque names off the render, add entries to `pdf-field-map.mjs`, extend
   `fill-pdf.mjs` to set them from `derive()`/`ch`.

## Not done

Page 2 spell-name rows and the equipment box ARE now mapped and filled:
- `SPELL_ROWS` in `pdf-field-map.mjs` — 30 "Name" column fields in the CANTRIPS & PREPARED
  SPELLS table, filled from `ch.spells` (name only, truncated past 30).
- `INVENTORY_FIELD` in `pdf-field-map.mjs` — the EQUIPMENT box is a single multiline text
  field on this template (not per-line rows like the spell table), filled from
  `ch.equipment.join("\n")` — nothing is truncated, it's free text.

Still unmapped on page 2 (no structured character data for these yet, so nothing to fill):
spellcasting ability/modifier/save DC/attack bonus, spell slots (total/expended), the spell
table's Level/Casting Time/Range/Concentration-Ritual-Material/Notes columns, Magic Item
Attunement lines, coins (CP/SP/EP/GP/PP), Appearance/Backstory/Languages boxes.

## Verify

`npm run fill characters/example-thorin.md`, open `out/example-thorin.pdf`. Confirmed for
Thorin (L3 Fighter/Champion, Dwarf, Soldier): name, class/background/species/subclass, level,
AC 18, HP 31/31, all 6 scores+mods, prof +2, init +1, speed 30, passive perception 13, every
save/skill bonus, prof checkboxes (STR+CON saves, Athletics, Perception, Survival,
Intimidation), and hit dice all correct.

**Page 2 (spell rows + equipment box):** rendered to PNG via PyMuPDF
(`doc[1].get_pixmap(dpi=150)`) and read directly, for two characters:
- Thorin (no spells; 6-item equipment list) — equipment box shows all 6 lines
  (Chain Mail, Shield, Longsword, Handaxe x2, Explorer's Pack, Dungeoneer's Pack), legible,
  well within the box.
- A throwaway L5 Wizard with 18 spells and a 15-item equipment list (including one long,
  wrapping item name) — all 18 spell names land in the correct top-to-bottom rows of the
  CANTRIPS & PREPARED SPELLS table in input order, and all 15 equipment lines fit inside the
  box without clipping.

Both render at a fixed 9pt (`PAGE2_FONT_SIZE` in `fill-pdf.mjs`), confirmed legible in both
cases. Root cause of the earlier ~22-28pt/clipped auto-size bug: these fields carry an
auto-size DA (`/Helv 0 Tf`) at **both** the field level and each widget's own DA;
`PDFTextField.setFontSize()` only rewrites the field-level DA, so the widget-level "0 Tf"
override was still winning during appearance generation. Fix pins the same DA string onto
the widget too (see `pinSize` in `fill-pdf.mjs`).
