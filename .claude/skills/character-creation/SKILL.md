---
name: character-creation
description: Use when building a D&D 2024 (5.5e) character for this repo — a level 1 (or higher) character.md file from a class/species/background/generation-method request. Walks the SRD's 5-step process in the order that keeps ability-score assignment and background ASI correct (the step people get wrong: generate scores, assign by class, THEN add the background bonus). Triggers on "make/build/create a character", "generate a level N <class>", "roll me a character sheet".
---

# Character Creation

Source: SRD 5.2.1 pp. 18-26 ("Character Creation" chapter). Everything past
p.26 (Classes, Feats, Equipment) is already vendored verbatim in `data/*.json`
— see "Where things live" at the bottom instead of re-deriving it here.

**Core invariant (from CLAUDE.md): never hand-write a mechanical number.**
Every score, bonus, and modifier below is either looked up from `data/*.json`
or computed by `public/calc.mjs`. This skill's job is the *procedure* — what
order to do things in and which choice depends on which — not the arithmetic.

## The 6 steps, in order

### 1. Choose class
Read `data/classes.json` for the chosen class: `primary_ability`, `hit_die`,
`saving_throws` (→ `saveProficiencies`, must match exactly), `proficiency_choices`.

### 2. Choose origin — background, species, languages
- **Background** (`data/backgrounds.json`): gives an Origin Feat (`originFeat`),
  2 skill proficiencies + 1 tool, starting equipment, and **3 abilities eligible
  for the background ASI** (e.g. Soldier → str/dex/con).
- **Background ASI rule** (not in any JSON — SRD p.20-21 "Adjust Ability
  Scores"): from the background's 3 listed abilities, either
  - increase **one** by **+2** and a **different one** by **+1**, or
  - increase **all three** by **+1** each.

  Total is always +3. No score may exceed 20. Record the split in
  `backgroundAsi` (e.g. `{"str": 2, "con": 1}`) — this is what
  `scripts/validate-character.mjs` checks sums to 3. Prefer boosting the
  class's primary ability unless the character concept calls for something else.
- **Species** (`data/species.json`): size, speed, traits. **2024 rules give no
  ability-score bonus from species** — only the background grants ASI. Don't
  carry over the 2014 "+2 from race" habit.
- **Languages**: Common + 2 more (from the SRD's Standard/Rare language lists,
  or per class/background features). Roleplay-only — no mechanical effect. Store
  as `languages: string[]`, e.g. `["Common", "Orc"]`.

### 3. Ability scores — generate, assign, *then* add the background ASI

This ordering is the crux: generate six numbers, place them by class, and
only after that's settled do you layer the step-2 background bonus on top.

**a. Generate six scores**, using whichever method was requested:

| Method | Rule |
|---|---|
| Standard Array | Use `15, 14, 13, 12, 10, 8` |
| Random | Roll 4d6, drop the lowest die, sum the rest. Repeat 6 times. |
| Point Buy | 27 points to spend. Cost per score: 8=0, 9=1, 10=2, 11=3, 12=4, 13=5, 14=7, 15=9. |

**b. Assign the six scores to str/dex/con/int/wis/cha** using the class's
suggested placement (SRD "Standard Array by Class" table — used as placement
guidance regardless of which generation method was used):

| Class | Str | Dex | Con | Int | Wis | Cha |
|---|---|---|---|---|---|---|
| Barbarian | 15 | 13 | 14 | 10 | 12 | 8 |
| Bard | 8 | 14 | 12 | 13 | 10 | 15 |
| Cleric | 14 | 8 | 13 | 10 | 15 | 12 |
| Druid | 8 | 12 | 14 | 13 | 15 | 10 |
| Fighter | 15 | 14 | 13 | 8 | 10 | 12 |
| Monk | 12 | 15 | 13 | 10 | 14 | 8 |
| Paladin | 15 | 10 | 13 | 8 | 12 | 14 |
| Ranger | 12 | 15 | 13 | 8 | 14 | 10 |
| Rogue | 12 | 15 | 13 | 14 | 10 | 8 |
| Sorcerer | 10 | 13 | 14 | 8 | 12 | 15 |
| Warlock | 8 | 14 | 13 | 12 | 10 | 15 |
| Wizard | 8 | 12 | 13 | 15 | 10 | 14 |

For Random/Point Buy results (which won't be exactly 15/14/13/12/10/8), use
this table's *rank order* per class — highest generated score to that class's
highest-ranked ability, and so on down — rather than the literal numbers.

**c. Add the background ASI from step 2** on top of the assigned scores.
**d. Store the final (post-ASI) values in `abilities`**; keep the applied
bonus in `backgroundAsi` for provenance. Cap every score at 20.
Ability modifiers are computed, not stored — `mod()` in `public/calc.mjs`.

### 4. Choose alignment
Roleplay field only (`alignment`), no mechanical effect. The nine:
LG, NG, CG, LN, N, CN, LE, NE, CE (Lawful/Neutral/Chaotic × Good/Neutral/Evil).
Player characters are assumed non-evil by default.

### 5. Fill in details
- Proficiencies: saves from the class (`saveProficiencies`), skills from class
  + background (`skillProficiencies`), tool from background.
- Starting equipment from class + background (`equipment`, `currency`); armor
  name must match `data/equipment.json` (`armor`, `shield`).
- Class features at level 1 → `classFeatures` (display text; pull from
  `data/features.json` / `data/subclasses.json`, don't paraphrase from memory).
- Species traits → `speciesTraits` (display text; pull from `data/species.json`).
- Feats held, including the background's Origin Feat → `feats` (display text;
  pull from `data/feats.json`, don't paraphrase from memory).
- Languages → `languages` (Common + 2 more, creative choice — see step 2).
- Spellcasters: set `spellcastingAbility`; everything derived from it (spell
  save DC, spell attack bonus) is computed by `derive()`, not hand-written.
- **Do not hand-compute** proficiency bonus, HP, AC, save/skill bonuses,
  passive perception, or spell DC/attack — `derive()` in `public/calc.mjs`
  does all of it from the fields above.

### 6. Write + verify
Write `characters/<slug>.md` per the schema in
[`../../../docs/character-file-format.md`](../../../docs/character-file-format.md)
(worked example: `characters/example-thorin.md`). Then run:

```
npm run validate characters/<slug>.md
```

Fix everything it flags before considering the character done — it's the
verification step, not optional polish.

## Worked example: Fighter, Standard Array, Soldier background

1. Class = Fighter → primary ability Str, saves str+con (`data/classes.json`).
2. Background = Soldier → ASI-eligible str/dex/con, origin feat Savage
   Attacker, 2 skills + gaming set (`data/backgrounds.json`).
3. Standard Array `15,14,13,12,10,8` → Fighter row assigns
   Str15 Dex14 Con13 Int8 Wis10 Cha12. Add Soldier ASI, e.g. Str+2/Con+1 →
   final `abilities: {str:17, dex:14, con:14, int:8, wis:10, cha:12}`,
   `backgroundAsi: {str:2, con:1}`.
4. Alignment: player's choice, e.g. Lawful Good.
5. HP/AC/PB/attack bonuses: computed by `derive()`, not written by hand.
6. Validate: `npm run validate characters/<slug>.md`.

## Where things live (don't re-derive these — look them up)

| Content | File |
|---|---|
| Class hit die, primary ability, saves, proficiency choices | `data/classes.json` |
| Class/subclass features by level | `data/features.json`, `data/subclasses.json`, `data/levels.json` |
| Backgrounds (ASI-eligible abilities, feat, proficiencies, equipment) | `data/backgrounds.json` |
| Species (size, speed, traits — no ASI in 2024) | `data/species.json` |
| Feats (full text, all categories) | `data/feats.json` |
| Weapons, armor, gear, weapon properties/mastery | `data/equipment.json`, `data/weapon-properties.json`, `data/weapon-mastery-properties.json` |
| Spells | `data/spells-2014.json` (2024 SRD has no spell chapter; 5.1 spells used instead) |
| All derived numbers (mods, PB, HP, AC, DCs) | `public/calc.mjs` → `derive()` |
| Character file schema | `docs/character-file-format.md` |
