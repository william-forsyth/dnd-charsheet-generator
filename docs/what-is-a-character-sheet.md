# What Is a D&D Character Sheet? (2024 rules)

A **character sheet** is the single page (or few pages) that records everything
about a Dungeons & Dragons player character: who they are, what they can do, and
the numbers the game uses to resolve dice rolls. This document explains every
section for the **2024 Player's Handbook** ruleset, so both a human and this tool
know what each field means and how the numbers relate.

> Reference read for the general layout:
> https://tabletopjoab.com/the-ultimate-beginners-guide-to-reading-your-dd-5e-character-sheet/
> (that guide predates the 2024 revision; the 2024-specific differences are called
> out in the **"2024 vs 2014"** box below.)

---

## The core loop the sheet supports

Almost everything you roll in D&D is:

```
d20 + ability modifier + (proficiency bonus if you're proficient) vs. a target number
```

The sheet exists so that every one of those modifiers is pre-computed and easy to
find. Get the ability modifiers and proficiency bonus right and most of the sheet
falls out automatically — which is exactly what this tool does.

---

## 1. Character identity (top of the sheet)

| Field | Meaning |
|---|---|
| **Character Name** | The character's name. |
| **Class** | Fighter, Wizard, etc. Determines hit die, saving-throw proficiencies, and features. |
| **Subclass** | Specialization chosen within the class (in 2024, usually at level 3). |
| **Level** | 1–20. Drives proficiency bonus, HP, and which features you have. |
| **Species** | (2024 term for "Race") Dwarf, Elf, Human… Grants size, speed, and traits. |
| **Background** | Soldier, Sage… In 2024 this grants your **ability score increases**, an **Origin Feat**, skill proficiencies, a tool, and a language. |
| **Alignment** | Moral/ethical leaning (e.g. Lawful Good). Roleplay only. |
| **XP / Milestone** | Experience toward the next level (many one-shots ignore this). |

---

## 2. Ability scores & modifiers

Six abilities, each with a **score** (typically 8–20 for PCs) and a **modifier**:

**Strength, Dexterity, Constitution, Intelligence, Wisdom, Charisma.**

- **Modifier = ⌊(score − 10) / 2⌋.** So 10–11 → +0, 12–13 → +1, 16–17 → +3, 8 → −1.
- The modifier is what you actually add to rolls. The score mostly just produces
  the modifier (plus a few checks like carrying capacity).

Scores usually come from the **standard array** (15, 14, 13, 12, 10, 8) or point
buy, **then** the background's ability-score increases are added.

---

## 3. Proficiency bonus

A single number tied to **level**, shared by everything you're "proficient" in:

| Level | 1–4 | 5–8 | 9–12 | 13–16 | 17–20 |
|---|---|---|---|---|---|
| **Proficiency bonus** | +2 | +3 | +4 | +5 | +6 |

Formula: `2 + ⌊(level − 1) / 4⌋`.

---

## 4. Saving throws

One per ability. A saving throw resists something happening *to* you (a fireball,
a poison, being charmed).

- **Save bonus = ability modifier + (proficiency bonus if proficient).**
- Your **class** decides which two saves you're proficient in (e.g. Fighter =
  Strength & Constitution). This tool reads that from the SRD data, so the
  proficient saves are never guessed.

---

## 5. Skills (18 of them)

Each skill is tied to one ability. A skill check is `d20 + skill bonus`.

- **Skill bonus = its ability's modifier + (proficiency bonus if proficient) +
  (proficiency bonus *again* if you have Expertise).**
- The 18 skills and their abilities:

| Ability | Skills |
|---|---|
| **STR** | Athletics |
| **DEX** | Acrobatics, Sleight of Hand, Stealth |
| **INT** | Arcana, History, Investigation, Nature, Religion |
| **WIS** | Animal Handling, Insight, Medicine, Perception, Survival |
| **CHA** | Deception, Intimidation, Performance, Persuasion |

- **Passive Perception = 10 + your Perception skill bonus.** The DM uses it to
  decide what you notice without rolling.

Proficiencies come from your class, background, and sometimes species.

---

## 6. Combat block

| Field | Meaning |
|---|---|
| **Armor Class (AC)** | How hard you are to hit. From armor (+ Dexterity, capped by armor type) + shield, or an Unarmored Defense feature. |
| **Initiative** | Turn order. Equals your **Dexterity modifier** (plus bonuses). |
| **Speed** | Movement per turn in feet (from your species). |
| **Hit Points (HP)** | Your health. **Current** and **Maximum**. |
| **Temporary HP** | A separate buffer that absorbs damage first; not real HP. |
| **Hit Dice** | Dice you spend on a short rest to heal. You have one per level, of your class's die size (e.g. Fighter = d10). |
| **Death Saves** | When at 0 HP: track 3 successes / 3 failures. 3 successes → stable; 3 failures → dead. |
| **Heroic Inspiration** | (2024 term) A yes/no token; spend it to reroll a d20. |

**How max HP is calculated (2024 "fixed" method):**
- **Level 1:** the maximum of your class hit die + your Constitution modifier.
- **Each later level:** a fixed value (half the die + 1) + your Constitution modifier.
- Some traits/feats add flat HP (e.g. **Dwarven Toughness** = +1 per level, **Tough** feat = +2 per level).

**How AC is calculated:**
- **No armor:** 10 + Dexterity modifier (some classes have a better Unarmored Defense).
- **Light armor:** base + full Dexterity modifier.
- **Medium armor:** base + Dexterity modifier (max +2).
- **Heavy armor:** base only (no Dexterity).
- **Shield:** +2.

---

## 7. Attacks & spellcasting

For each weapon or attack cantrip:

- **Attack bonus = ability modifier + (proficiency bonus if proficient).**
  Melee usually uses STR; finesse/ranged uses DEX.
- **Damage** = the weapon's dice + the ability modifier (e.g. Longsword `1d8 + STR`).
- **2024 Weapon Mastery:** each weapon has a mastery property (Sap, Vex, Topple,
  Cleave, Push, Slow, Nick, Graze) that martial classes can use.

For spellcasters:

- **Spell Save DC = 8 + proficiency bonus + spellcasting-ability modifier.**
- **Spell Attack Bonus = proficiency bonus + spellcasting-ability modifier.**
- The **spellcasting ability** is fixed by class (Wizard = INT, Cleric/Druid = WIS,
  Bard/Sorcerer/Warlock/Paladin = CHA).

---

## 8. Personality (roleplay)

Four short prompts that guide how you play the character:

- **Personality Traits** — habits, quirks, mannerisms.
- **Ideals** — what the character believes in.
- **Bonds** — people, places, or things they care about.
- **Flaws** — a weakness or vice.

---

## 9. Features & Traits

The big text area. Everything you *can do* that isn't a raw number:

- **Species traits** (e.g. Darkvision, Dwarven Resilience).
- **Class & subclass features** gained by level (e.g. Second Wind, Action Surge).
- **Feats** (including the 2024 Origin Feat from your background).

---

## 10. Proficiencies & Equipment

- **Proficiencies:** armor, weapons, tools, and languages you can use without penalty.
- **Equipment:** what you're carrying — weapons, armor, gear, consumables.
- **Currency:** Copper (cp), Silver (sp), Electrum (ep), Gold (gp), Platinum (pp).
  10 cp = 1 sp, 10 sp = 1 gp, 10 gp = 1 pp; ep is a rarely-used 5 sp.

---

## 2024 vs 2014 — what changed on the sheet

| Thing | 2014 | 2024 |
|---|---|---|
| "Race" | Grants ability score increases + traits | Renamed **Species**; grants traits only (**no** ability bonuses) |
| Ability score increases | From race | From **background** (+2/+1 or +1/+1/+1) |
| Origin Feat | — | Every **background** grants one |
| Weapon Mastery | — | Each weapon has a **mastery** property |
| Inspiration | "Inspiration" | "**Heroic** Inspiration" |
| Subclass timing | Varies (often level 1–3) | Standardized (usually **level 3**) |

---

## How this tool uses all of the above

- **Grounded facts** (hit die, class saving throws, species traits, background
  ASI + Origin Feat, armor AC, weapon damage/mastery) are read from the **vendored
  2024 SRD data** in [`../data/`](../data/) — never recalled from memory.
- **Derived numbers** (modifiers, proficiency bonus, saves, skills, passive
  perception, initiative, HP, AC, spell DC/attack) are computed by the calc engine
  in [`../public/calc.mjs`](../public/calc.mjs).
- The result is a printable sheet where every mechanical value is either looked up
  or calculated — see [`character-file-format.md`](character-file-format.md) for
  the file schema.
