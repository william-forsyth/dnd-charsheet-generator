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
  const features = {};
  for (const feature of raw.features || []) {
    const className = feature.class?.name;
    if (!className) continue;
    ((features[className] ||= {})[feature.name] ||= []).push(feature);
  }
  return {
    classes: byName(raw.classes),
    species: byName(raw.species),
    backgrounds: byName(raw.backgrounds),
    feats: byName(raw.feats),
    features,
    armor: byName((raw.equipment || []).filter((e) => e.armor_class)),
    weapons: byName((raw.equipment || []).filter((e) => e.damage)),
    spells: byName(raw.spells),
  };
}

// spellSummary: an SRD spell entry -> the strings the PDF's spell-table row shows.
// Everything here is read from the vendored spell data or composed from it — the Notes
// column is a formula over dc/damage/heal/area/concentration, never authored text.
// `level` is the character's level (picks the cantrip damage tier), `spellMod` the
// spellcasting modifier (substituted into the SRD's literal "MOD" in heal strings).
export function spellSummary(spell, { level = 1, spellMod = 0 } = {}) {
  if (!spell) return null;

  const dmg = spell.damage;
  // Cantrips scale by character level, leveled spells by the slot used (= their own level).
  const byCharLevel = dmg?.damage_at_character_level;
  const dice = byCharLevel
    ? byCharLevel[Object.keys(byCharLevel).map(Number).filter((k) => k <= level).sort((a, b) => b - a)[0]]
    : dmg?.damage_at_slot_level?.[Math.max(spell.level, 1)];
  const heal = spell.heal_at_slot_level?.[Math.max(spell.level, 1)];
  const aoe = spell.area_of_effect;

  // The SRD writes the caster's modifier as a literal "MOD" in both damage and heal
  // strings (e.g. Spiritual Weapon "1d8 + MOD", Cure Wounds "1d8 + MOD").
  const resolveMod = (s) => s.replace(/\s*\+\s*MOD/, sign(spellMod));

  // Most useful first: the Notes column only fits ~24 characters, so parts that don't
  // fit are dropped whole rather than clipped into a meaningless fragment.
  const parts = [
    dice && [resolveMod(dice), dmg.damage_type?.name.toLowerCase()].filter(Boolean).join(" "),
    heal && `heals ${resolveMod(heal)}`,
    spell.dc && `${spell.dc.dc_type.name} save`,
    aoe && `${aoe.size}-ft ${aoe.type}`,
    spell.concentration && "Conc",
  ].filter(Boolean);

  let notes = "";
  for (const p of parts) {
    const next = notes ? `${notes}, ${p}` : p;
    if (next.length <= NOTES_MAX_CHARS) notes = next;
  }

  return {
    level: spell.level === 0 ? "C" : String(spell.level),
    castingTime: CASTING_TIME_ABBR[spell.casting_time] ?? spell.casting_time,
    range: (spell.range || "").replace(/\bfeet\b/, "ft"),
    notes,
    concentration: !!spell.concentration,
    ritual: !!spell.ritual,
    material: (spell.components || []).includes("M"),
  };
}

// The Casting Time column is 31pt wide — "1 bonus action" does not fit at 9pt.
const CASTING_TIME_ABBR = { "1 action": "A", "1 bonus action": "BA", "1 reaction": "R" };
// Notes column is 92pt; 24 chars of 8pt Helvetica ≈ 88pt (measured). See NOTES_FONT_SIZE
// in fill-pdf.mjs — the two must stay in step.
const NOTES_MAX_CHARS = 24;

// spellPrimer: ch.spells (name refs) -> full-detail SRD spell entries for the print/preview
// "primer" page. Unlike spellSummary (lossy, PDF-column-width-bound), this keeps everything.
export function spellPrimer(ch, srd) {
  return (ch.spells || [])
    .map((s) => srd.spells?.[s.name || s])
    .filter(Boolean)
    .map((spell) => ({
      name: spell.name,
      level: spell.level,
      levelLabel: spell.level === 0 ? "Cantrip" : `Level ${spell.level}`,
      school: spell.school?.name || "",
      castingTime: spell.casting_time || "",
      range: (spell.range || "").replace(/\bfeet\b/, "ft"),
      components: [...(spell.components || []), spell.material ? `(${spell.material})` : null].filter(Boolean).join(", "),
      duration: spell.duration || "",
      ritual: !!spell.ritual,
      concentration: !!spell.concentration,
      dc: spell.dc ? `${spell.dc.dc_type.name} save` : null,
      description: [...(spell.desc || []), ...(spell.higher_level || [])].join("\n\n"),
    }))
    .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
}

// stripSuffix: "Sneak Attack (extra dice)" / "Fighting Style: Defense" -> bare display title.
export const stripSuffix = (s) => String(s).replace(/\s*(?:\([^)]*\)|:.*)$/, "").trim();

// classFeatures: ch.classFeatures (label strings) -> [{label, description}], resolving each
// label's prose from SRD feature data (subclass- and level-gated). Like spellPrimer, this is
// an SRD lookup/derivation and so lives here, not inline in the UI render.
export function classFeatures(ch, srd, level) {
  return (ch.classFeatures || []).map((label) => {
    const name = stripSuffix(label);
    const feature = (srd.features?.[ch.class]?.[name] || [])
      .filter((f) => !f.subclass || f.subclass.name === ch.subclass)
      .filter((f) => Number(f.level?.name.match(/\d+$/)?.[0]) <= level)
      .at(-1);
    return { label: name || String(label), description: feature?.description.replace(/\s+/g, " ").trim() };
  });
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

  const attacks = (ch.attacks || []).map((a) => {
    const abMod = mods[a.ability] ?? 0;
    const bonus = abMod + (a.proficient ? pb : 0);
    const damageText = a.damage ? a.damage + (abMod ? " " + sign(abMod) : "") : "";
    return { ...a, bonus, bonusText: sign(bonus), damageText };
  });

  return {
    level, profBonus: pb, mods, saves, skills, hitDie, maxHp, hitDice: `${level}d${hitDie}`,
    ac, passivePerception, initiative, initiativeText: sign(initiative), spell, attacks, sign,
  };
}
