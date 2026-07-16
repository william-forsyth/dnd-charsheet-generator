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
