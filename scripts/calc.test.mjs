// Self-check for the calc engine. Run: node scripts/calc.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { mod, profBonus, maxHpFromDie, armorClass, buildSrd, derive, spellSummary, spellPrimer } from "../public/calc.mjs";

const dir = join(dirname(fileURLToPath(import.meta.url)), "..");
const J = (f) => JSON.parse(readFileSync(join(dir, "data", f), "utf8"));

// --- primitives ---
assert.equal(mod(16), 3);
assert.equal(mod(8), -1);
assert.equal(mod(10), 0);
assert.equal(profBonus(1), 2);
assert.equal(profBonus(3), 2);
assert.equal(profBonus(5), 3);
assert.equal(profBonus(17), 6);

// --- 2024 HP: Fighter d10, level 3, CON 15 (+2) -> 12 + 2*8 = 28 ---
assert.equal(maxHpFromDie(10, 3, 2), 28);
assert.equal(maxHpFromDie(6, 1, 0), 6); // Wizard L1, no CON

// --- armored AC: chain mail (16, no dex) + shield ---
assert.equal(armorClass({ base: 16, dex_bonus: false, max_bonus: 0 }, 3, true), 18);
// leather (11 + full dex) ---
assert.equal(armorClass({ base: 11, dex_bonus: true, max_bonus: null }, 3, false), 14);
// half plate (medium, cap +2) with dex +3 ---
assert.equal(armorClass({ base: 15, dex_bonus: true, max_bonus: 2 }, 3, false), 17);
// unarmored ---
assert.equal(armorClass(null, 2, false), 12);

// --- derive against real vendored data (deterministic grounding) ---
const srd = buildSrd({
  classes: J("classes.json"),
  species: J("species.json"),
  backgrounds: J("backgrounds.json"),
  feats: J("feats.json"),
  features: J("features.json"),
  equipment: J("equipment.json"),
  spells: J("spells-2014.json"),
});
assert.ok(srd.classes["Fighter"], "Fighter present in vendored data");
assert.equal(srd.classes["Fighter"].hit_die, 10);
assert.ok(srd.features.Rogue["Sneak Attack"]?.length, "class features are indexed from vendored data");

const thorin = {
  name: "Thorin", class: "Fighter", level: 3, species: "Dwarf",
  abilities: { str: 16, dex: 12, con: 15, int: 10, wis: 13, cha: 8 },
  saveProficiencies: ["str", "con"],
  skillProficiencies: ["athletics", "perception"],
  expertise: ["athletics"],
  armor: "Chain Mail", shield: true,
  attacks: [{ name: "Longsword", ability: "str", proficient: true, damage: "1d8 slashing" }],
};
const d = derive(thorin, srd);
assert.equal(d.profBonus, 2);
assert.equal(d.mods.str, 3);
assert.equal(d.maxHp, 28, "HP from class hit die");
assert.equal(d.ac, 18, "AC from vendored chain mail + shield");
assert.equal(d.saves.str.text, "+5"); // 3 + prof 2
assert.equal(d.saves.dex.text, "+1"); // no prof
assert.equal(d.skills.athletics.text, "+7"); // str 3 + prof 2 + expertise 2
assert.equal(d.skills.perception.text, "+3"); // wis 1 + prof 2
assert.equal(d.passivePerception, 13); // 10 + 3
assert.equal(d.initiativeText, "+1"); // dex mod
assert.equal(d.attacks[0].bonusText, "+5"); // str 3 + prof 2
assert.equal(d.attacks[0].damageText, "1d8 slashing +3"); // str mod appended

// spellcaster DC: Wizard-like, INT 16 (+3), level 3 (pb +2) -> 8+2+3 = 13
const mage = derive(
  { class: "Wizard", level: 3, abilities: { int: 16, con: 12 }, spellcastingAbility: "int" },
  srd
);
assert.equal(mage.spell.saveDC, 13);
assert.equal(mage.spell.attack, "+5");

// --- spellSummary: the PDF spell-table row, composed from vendored spell data ---
const row = (name, opts) => spellSummary(srd.spells[name], opts);

// cantrip: save + damage tier picked by character level
const flame = row("Sacred Flame", { level: 1 });
assert.deepEqual(
  [flame.level, flame.castingTime, flame.range, flame.notes],
  ["C", "A", "60 ft", "1d8 radiant, DEX save"]
);
assert.equal(row("Sacred Flame", { level: 11 }).notes, "3d8 radiant, DEX save"); // 11th tier
// heal: SRD's literal "MOD" resolved to the caster's modifier
assert.deepEqual(
  [row("Cure Wounds", { spellMod: 3 }).level, row("Cure Wounds", { spellMod: 3 }).notes],
  ["1", "heals 1d8+3"]
);
assert.equal(row("Healing Word", { spellMod: -1 }).castingTime, "BA");
assert.equal(row("Healing Word", { spellMod: -1 }).notes, "heals 1d4-1");
// the SRD's literal "MOD" appears in damage strings too, not just heals
assert.equal(row("Spiritual Weapon", { spellMod: 3 }).notes, "1d8+3 force");
// concentration + material component (no dice of its own)
const bless = row("Bless");
assert.deepEqual([bless.notes, bless.concentration, bless.material, bless.ritual], ["Conc", true, true, false]);
// leveled damage comes from the slot level; the area doesn't fit, so it's dropped whole
assert.equal(row("Fireball", { level: 5 }).notes, "8d6 fire, DEX save");
assert.ok(row("Fireball", { level: 5 }).notes.length <= 24, "notes stay inside the column");
// no dice, no save, no concentration -> nothing to say
assert.equal(row("Thaumaturgy").notes, "");
assert.equal(spellSummary(undefined), null, "unknown spell -> null, caller still prints the name");

// --- spellPrimer: full-detail spell join for the print/preview primer page ---
const primer = spellPrimer({ spells: [{ name: "Fireball" }, { name: "Thaumaturgy" }, { name: "Nonexistent Spell" }] }, srd);
assert.equal(primer.length, 2, "unknown spell names are dropped");
assert.equal(primer[0].name, "Thaumaturgy", "cantrips (level 0) sort before leveled spells");
assert.equal(primer[1].name, "Fireball");
assert.ok(primer[1].description.length > 0, "description is a non-empty joined string");

console.log("calc.test: all assertions passed ✓");
