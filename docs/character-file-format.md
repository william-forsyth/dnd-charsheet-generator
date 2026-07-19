# Character File Format

Each character is one `.md` file in [`../characters/`](../characters/). The file
has two parts:

1. **JSON frontmatter** between `---` fences — the structured data the tool reads.
2. A **markdown body** below — freeform backstory / notes, rendered and printed
   under the sheet.

```
---
{ ...JSON object... }
---

# Backstory / notes in markdown
```

The tool parses this with `parseCharacter()` in
[`../public/calc.mjs`](../public/calc.mjs): everything between the first pair of
`---` lines is `JSON.parse`d; the rest is the markdown body.

---

## Multiple files per character (leveling up)

A character's first file keeps its slug (e.g. `characters/wren.md`, whatever
level it was created at — usually 1). Leveling up doesn't edit that file — it
writes a new sibling `characters/<baseSlug>-l<N>.md`, e.g. `characters/wren-l2.md`.
Each file is a complete, independently valid character in this same format;
`validate-character.mjs` and `fill-pdf.mjs` need no awareness of siblings.

The app groups siblings back into one roster entry by stripping a trailing
`-l<digits>` suffix from the slug (`wren-l2` → `wren`) — see
[`../public/family.mjs`](../public/family.mjs). Never overwrite an existing
lower-level sibling when leveling up. (Ceiling: a base slug that itself ends
in `-l<digits>` would collide with this convention — not handled.)

---

## Fields

Only `name`, `class`, `level`, and `abilities` are strictly required; the rest
default sensibly. **Values that must match the SRD data** (class, species,
background, armor names, skill/ability keys) are validated by
[`../scripts/validate-character.mjs`](../scripts/validate-character.mjs).

| Field | Type | Notes |
|---|---|---|
| `name` | string | Character name. **Required.** |
| `class` | string | Must match a class in `data/classes.json` (e.g. `"Fighter"`). Drives hit die + save proficiencies. **Required.** |
| `subclass` | string \| null | e.g. `"Champion"`. |
| `level` | number | 1–20. **Required.** |
| `species` | string | 2024 term for race; matches `data/species.json` (e.g. `"Dwarf"`). |
| `subspecies` | string \| null | e.g. an Elf lineage, if any. |
| `background` | string | Grants ASI + Origin Feat (matches `data/backgrounds.json`). |
| `alignment` | string | Roleplay only. |
| `abilities` | object | **Final** scores after background ASI: `{ str, dex, con, int, wis, cha }`. **Required.** |
| `backgroundAsi` | object | The ASI applied, for provenance, e.g. `{ "str": 2, "con": 1 }` (should total 3). |
| `originFeat` | string | From the background (matches `data/feats.json` where possible). |
| `saveProficiencies` | string[] | Ability keys, e.g. `["str","con"]`. **Must equal the class's saves** (validated). |
| `skillProficiencies` | string[] | Skill keys (kebab-case, e.g. `"animal-handling"`). See the skill list below. |
| `expertise` | string[] | Subset of `skillProficiencies` that get double proficiency. |
| `armor` | string \| null | Armor name from `data/equipment.json` (e.g. `"Chain Mail"`). Drives AC. |
| `shield` | boolean | +2 AC. |
| `acOverride` | number \| null | Set only for a special case the formula can't derive; otherwise leave `null`. |
| `speed` | number | Walking speed in feet (from species). |
| `bonusHpPerLevel` | number | Flat per-level HP from traits/feats (Dwarven Toughness = 1, Tough feat = 2). Default 0. |
| `maxHpOverride` | number \| null | Set to use rolled HP instead of the fixed-average formula. |
| `spellcastingAbility` | string \| null | `"int"`/`"wis"`/`"cha"` for casters; enables spell DC/attack. `null` for non-casters. |
| `attacks` | object[] | `{ name, ability, proficient, damage, mastery }`. `ability` is `"str"`/`"dex"`; `mastery` is a 2024 weapon-mastery name. |
| `spells` | object[] | `{ name, level }` (or richer). Optional; spell reference data is SRD 5.1 (see README). |
| `equipment` | string[] | Free list of carried items. |
| `currency` | object | `{ cp, sp, ep, gp, pp }`. |
| `personality`, `ideals`, `bonds`, `flaws` | string | Roleplay prompts. |
| `languages` | string[] | Languages spoken, e.g. `["Common", "Orc"]`. Free creative choice (Common + 2 more per the 2024 rules) — not derived from SRD data. |
| `classFeatures` | string[] | Class/subclass features at the character's level — display text (from `data/classes.json` + subclass data). |
| `speciesTraits` | string[] | Species traits (e.g. Darkvision, Dwarven Resilience) — display text (from `data/species.json`). |
| `feats` | string[] | Feats held, including the background's 2024 Origin Feat — display text (from `data/feats.json`). |
| `campaign` | string | Groups the character under a campaign folder in the app sidebar. Free text; empty = Unassigned. |

### Ability keys
`str`, `dex`, `con`, `int`, `wis`, `cha`

### Skill keys (kebab-case)
`acrobatics`, `animal-handling`, `arcana`, `athletics`, `deception`, `history`,
`insight`, `intimidation`, `investigation`, `medicine`, `nature`, `perception`,
`performance`, `persuasion`, `religion`, `sleight-of-hand`, `stealth`, `survival`

### Weapon mastery names (2024)
`Cleave`, `Graze`, `Nick`, `Push`, `Sap`, `Slow`, `Topple`, `Vex`

---

## What is computed vs. stored

**Stored** (looked up from SRD data when building, then written into the file):
final ability scores, save/skill proficiencies, armor, weapon damage, classFeatures,
speciesTraits, feats.

**Computed by the tool at display time** (never stored, never hallucinated):
ability modifiers, proficiency bonus, saving throw bonuses, skill bonuses,
passive perception, initiative, max HP, AC, spell save DC, spell attack bonus.

---

## How Claude builds a character (deterministic workflow)

When you ask Claude to make a character, it:

1. Reads the relevant files in [`../data/`](../data/) for the requested class,
   species, background, feat, and equipment — pulling hit die, save proficiencies,
   species traits, background ASI + Origin Feat, weapon stats, and armor AC.
2. Makes only *creative* choices (name, which legal option to pick) and applies
   the background ASI to the base scores.
3. Writes `characters/<slug>.md` in this format.
4. Runs `node scripts/validate-character.mjs characters/<slug>.md` and fixes
   anything it flags — so the character is **verified**, not asserted.

See a complete worked example in
[`../characters/example-thorin.md`](../characters/example-thorin.md).

---

## How Claude levels up a character (deterministic workflow)

When asked to level a character up (e.g. "level up Ash"), it:

1. Finds the character's current highest-level file (the highest existing
   `-lN` sibling, or the base file if none exist yet) and reads its JSON.
2. For each level from current+1 up to the target, reads
   [`../data/levels.json`](../data/levels.json)'s `<class>-<n>` entry for that
   level's new `features[]`, `prof_bonus`, and (for casters) `spellcasting`.
3. Resolves each new feature's prose via
   [`../data/features.json`](../data/features.json) by `index` and appends it
   to `classFeatures[]` — except the "Ability Score Improvement" and
   subclass-unlock markers, handled below.
4. On an Ability Score Improvement feature: applies the 2024 +2/+1, +1/+1/+1,
   or feat choice to `abilities` (and `feats[]` if a feat is chosen) — a
   creative choice within the rules, same as the background ASI at creation.
5. On the class's subclass-unlock level: sets `subclass`, and appends that
   subclass's features (gated `level <= target`) from
   [`../data/subclasses.json`](../data/subclasses.json) to `classFeatures[]`.
6. For casters (existing or newly gained): sets `spellcastingAbility` if not
   already set, and adds newly available `spells[]` (a creative choice,
   capped by the new level's `cantrips_known`/`prepared_spells` — not itself a
   stored field).
7. Bumps `level` to the target.
8. Writes `characters/<baseSlug>-l<N>.md` as a new sibling file — never
   overwrites an existing lower-level sibling.
9. Runs `node scripts/validate-character.mjs characters/<baseSlug>-l<N>.md`
   and fixes anything flagged.

Spell slot counts and class-specific resource pools (rage uses, channel
divinity charges, etc.) are **not stored** — like proficiency bonus, they're
derivable from class + level, and nothing renders them today. If a display
surface for these is added later, extend `derive()` with a `data/levels.json`
lookup rather than adding a stored field.
