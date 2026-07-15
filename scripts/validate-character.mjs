// Validates a character .md against the vendored 2024 SRD data and the calc
// engine, so a generated character is verified rather than asserted.
// Usage: node scripts/validate-character.mjs characters/example-thorin.md
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { parseCharacter, buildSrd, derive, SKILL_ABILITY, ABILITIES } from "../public/calc.mjs";

const dir = join(dirname(fileURLToPath(import.meta.url)), "..");
const J = (f) => JSON.parse(readFileSync(join(dir, "data", f), "utf8"));

const srd = buildSrd({
  classes: J("classes.json"), species: J("species.json"),
  backgrounds: J("backgrounds.json"), feats: J("feats.json"), equipment: J("equipment.json"),
});

const file = process.argv[2];
if (!file) { console.error("usage: node scripts/validate-character.mjs <path.md>"); process.exit(2); }

const { data: ch } = parseCharacter(readFileSync(file, "utf8"));
const errors = [];
const warn = [];

// --- existence of chosen options in SRD data ---
if (!ch.name) errors.push("missing name");
if (!srd.classes[ch.class]) errors.push(`unknown class: ${ch.class}`);
if (ch.species && !srd.species[ch.species]) errors.push(`unknown species: ${ch.species}`);
if (ch.background && !srd.backgrounds[ch.background]) warn.push(`background not in SRD: ${ch.background}`);
if (ch.originFeat) {
  const feats = Object.keys(srd.feats).map((n) => n.toLowerCase());
  if (!feats.includes(String(ch.originFeat).toLowerCase())) warn.push(`origin feat not in SRD: ${ch.originFeat}`);
}
if (ch.armor && !srd.armor[ch.armor]) errors.push(`unknown armor: ${ch.armor}`);

// --- level + abilities sanity ---
if (!(ch.level >= 1 && ch.level <= 20)) errors.push(`level out of range: ${ch.level}`);
for (const a of ABILITIES) {
  const v = ch.abilities?.[a];
  if (typeof v !== "number") errors.push(`ability ${a} not a number`);
  else if (v < 1 || v > 30) warn.push(`ability ${a}=${v} unusual`);
}

// --- save proficiencies must match the class ---
const cls = srd.classes[ch.class];
if (cls) {
  const classSaves = (cls.saving_throws || []).map((s) => s.index).sort();
  const chSaves = [...(ch.saveProficiencies || [])].sort();
  if (JSON.stringify(classSaves) !== JSON.stringify(chSaves))
    errors.push(`save proficiencies ${JSON.stringify(chSaves)} != class ${ch.class} saves ${JSON.stringify(classSaves)}`);
}

// --- skills must be real skills ---
for (const sk of ch.skillProficiencies || [])
  if (!SKILL_ABILITY[sk]) errors.push(`unknown skill: ${sk}`);
for (const sk of ch.expertise || []) {
  if (!SKILL_ABILITY[sk]) errors.push(`unknown expertise skill: ${sk}`);
  if (!(ch.skillProficiencies || []).includes(sk)) errors.push(`expertise without proficiency: ${sk}`);
}

// --- background ASI recorded and applied ---
if (ch.backgroundAsi) {
  const total = Object.values(ch.backgroundAsi).reduce((a, b) => a + b, 0);
  if (total !== 3) warn.push(`background ASI totals ${total}, expected 3 (2024: +2/+1 or +1/+1/+1)`);
}

// --- recompute derived stats (surface them for eyeballing) ---
const d = derive(ch, srd);

const name = ch.name || file;
if (errors.length) {
  console.error(`✗ ${name}: ${errors.length} error(s)`);
  errors.forEach((e) => console.error("   ERROR " + e));
  warn.forEach((w) => console.error("   warn  " + w));
  process.exit(1);
}
console.log(`✓ ${name} (${ch.species} ${ch.class} ${ch.level}) valid`);
console.log(`   HP ${d.maxHp}  AC ${d.ac}  PB +${d.profBonus}  Init ${d.initiativeText}  PassivePerc ${d.passivePerception}` +
  (d.spell ? `  SpellDC ${d.spell.saveDC}` : ""));
warn.forEach((w) => console.log("   warn  " + w));
