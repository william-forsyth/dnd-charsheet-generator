// Pure D&D 5e (2024) calc engine. No I/O — every function takes primitives or
// vendored SRD data, so results are deterministic and identical in browser + Node.
// Shared by public/app.js (browser) and scripts/validate-character.mjs (Node).

// The 18-skill -> ability map. Canonical and edition-stable; verified against
// data/skills.json (see fetch-srd.mjs). Kept here so calc has no I/O dependency.
export const SKILL_ABILITY = {
  acrobatics: "dex", "animal-handling": "wis", arcana: "int", athletics: "str",
  deception: "cha", history: "int", insight: "wis", intimidation: "cha",
  investigation: "int", medicine: "wis", nature: "int", perception: "wis",
  performance: "cha", persuasion: "cha", religion: "int",
  "sleight-of-hand": "dex", stealth: "dex", survival: "wis",
};

export const ABILITIES = ["str", "dex", "con", "int", "wis", "cha"];

// --- .md file format: JSON frontmatter (---\n{...}\n---) + markdown body ---
export function parseCharacter(text) {
  const m = text.match(/^---\s*\n([\s\S]*?)\n---\s*\n?([\s\S]*)$/);
  if (!m) return { data: JSON.parse(text), body: "" };
  return { data: JSON.parse(m[1]), body: m[2] };
}
export function serializeCharacter(data, body = "") {
  return `---\n${JSON.stringify(data, null, 2)}\n---\n\n${body.trim()}\n`;
}

export const mod = (score) => Math.floor((score - 10) / 2);
export const profBonus = (level) => 2 + Math.floor((level - 1) / 4);

// 2024 fixed-average HP: max die at L1, then (die/2 + 1) per later level; CON mod every level.
export function maxHpFromDie(hitDie, level, conMod) {
  const perLevel = hitDie / 2 + 1 + conMod;
  return hitDie + conMod + (level - 1) * perLevel;
}

// armorClass from a vendored armor_class object {base, dex_bonus, max_bonus}.
// No armor -> base 10 unarmored (class Unarmored Defense is an acOverride case).
export function armorClass(armorAC, dexMod, shield) {
  let ac;
  if (!armorAC) {
    ac = 10 + dexMod;
  } else {
    let dex = 0;
    if (armorAC.dex_bonus) {
      dex = armorAC.max_bonus != null ? Math.min(dexMod, armorAC.max_bonus) : dexMod;
    }
    ac = armorAC.base + dex;
  }
  return ac + (shield ? 2 : 0);
}

const sign = (n) => (n >= 0 ? `+${n}` : `${n}`);

// buildSrd indexes the raw JSON arrays into fast lookups. Pure — the caller
// supplies the parsed files (browser fetches them, Node reads them from disk).
export function buildSrd(raw) {
  const byName = (arr) => Object.fromEntries((arr || []).map((x) => [x.name, x]));
  return {
    classes: byName(raw.classes),
    species: byName(raw.species),
    backgrounds: byName(raw.backgrounds),
    feats: byName(raw.feats),
    armor: byName((raw.equipment || []).filter((e) => e.armor_class)),
    weapons: byName((raw.equipment || []).filter((e) => e.damage)),
  };
}

// derive: given a character + indexed srd, return everything the sheet displays.
// Mechanical numbers are looked up (hit die, armor) or computed here — never guessed.
export function derive(ch, srd) {
  const level = ch.level || 1;
  const pb = profBonus(level);
  const abilities = ch.abilities || {};
  const mods = Object.fromEntries(ABILITIES.map((a) => [a, mod(abilities[a] ?? 10)]));

  const saves = Object.fromEntries(ABILITIES.map((a) => {
    const prof = (ch.saveProficiencies || []).includes(a);
    return [a, { bonus: mods[a] + (prof ? pb : 0), prof, text: sign(mods[a] + (prof ? pb : 0)) }];
  }));

  const skillProf = new Set(ch.skillProficiencies || []);
  const expertise = new Set(ch.expertise || []);
  const skills = Object.fromEntries(Object.entries(SKILL_ABILITY).map(([sk, ab]) => {
    const prof = skillProf.has(sk);
    const exp = expertise.has(sk);
    const bonus = mods[ab] + (prof ? pb : 0) + (exp ? pb : 0);
    return [sk, { ability: ab, bonus, prof, expertise: exp, text: sign(bonus) }];
  }));

  const cls = srd.classes?.[ch.class];
  const hitDie = cls?.hit_die ?? 8;
  // bonusHpPerLevel captures flat per-level HP from traits/feats (e.g. Dwarven
  // Toughness +1, Tough feat +2). maxHpOverride wins for rolled HP.
  const maxHp = ch.maxHpOverride ??
    maxHpFromDie(hitDie, level, mods.con) + level * (ch.bonusHpPerLevel || 0);

  const armorObj = ch.armor ? srd.armor?.[ch.armor] : null;
  const ac = ch.acOverride ?? armorClass(armorObj?.armor_class, mods.dex, !!ch.shield);

  const passivePerception = 10 + skills.perception.bonus;
  const initiative = mods.dex;

  let spell = null;
  if (ch.spellcastingAbility) {
    const m = mods[ch.spellcastingAbility];
    spell = { ability: ch.spellcastingAbility, saveDC: 8 + pb + m, attack: sign(pb + m) };
  }

  return {
    level, profBonus: pb, mods, saves, skills, hitDie, maxHp, hitDice: `${level}d${hitDie}`,
    ac, passivePerception, initiative, initiativeText: sign(initiative), spell, sign,
  };
}
