// Fills the 2024 D&D fillable PDF from a character .md, using the same calc engine that
// drives the app so the PDF shows identical derived numbers (single source of truth).
// Usage: npm run fill characters/example-thorin.md   ->   out/<slug>.pdf
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, basename } from "node:path";
import { PDFDocument, PDFName, PDFBool } from "pdf-lib";
import { parseCharacter, buildSrd, derive, spellSummary } from "../public/calc.mjs";
import {
  TEXT, ABILITY, SAVE, SKILL, SPELL_ROWS, INVENTORY_FIELD, SPELL_LEVEL_ROWS,
  SPELL_CASTING_TIME_ROWS, SPELL_RANGE_ROWS, SPELL_NOTES_ROWS,
  ATTACK_ROWS, CLASS_FEATURES_FIELD, SPECIES_TRAITS_FIELD, FEATS_FIELD,
  SPELL_MOD_FIELD, SPELL_DC_FIELD, SPELL_ATTACK_FIELD, COIN, ALIGNMENT_FIELD, BACKSTORY_FIELD,
  LANGUAGES_FIELD, ARMOR_TRAINING, WEAPONS_FIELD, TOOLS_FIELD,
} from "./pdf-field-map.mjs";

const dir = join(dirname(fileURLToPath(import.meta.url)), "..");
const J = (f) => JSON.parse(readFileSync(join(dir, "data", f), "utf8"));
const srd = buildSrd({
  classes: J("classes.json"), species: J("species.json"),
  backgrounds: J("backgrounds.json"), feats: J("feats.json"), equipment: J("equipment.json"),
  spells: J("spells-2014.json"),
});

const file = process.argv[2];
if (!file) { console.error("usage: node scripts/fill-pdf.mjs <path.md>"); process.exit(2); }
const { data: ch } = parseCharacter(readFileSync(file, "utf8"));
const d = derive(ch, srd);

const TEMPLATE = join(dir, "templates", "2024-dnd-character-sheet-fillable.pdf");
const doc = await PDFDocument.load(readFileSync(TEMPLATE));
doc.setTitle(`${ch.name} - Character Sheet`);
const form = doc.getForm();

const set = (fieldName, value) => {
  if (value === undefined || value === null || value === "") return;
  try { form.getTextField(fieldName).setText(String(value)); }
  catch (e) { console.warn(`  ! text field ${fieldName}: ${e.message}`); }
};
const check = (fieldName) => {
  try { form.getCheckBox(fieldName).check(); }
  catch (e) { console.warn(`  ! checkbox ${fieldName}: ${e.message}`); }
};
// Page-2 fields (spell rows, equipment box) default to auto-size (/Helv 0 Tf) at BOTH
// the field level and each widget's own DA. Under NeedAppearances that renders
// inconsistently (confirmed ~22-28pt, clipped/overflowing). pdf-lib's setFontSize()
// only rewrites the field-level DA; the widget-level "0 Tf" override still wins during
// appearance generation, so auto-size sneaks back in. Pin the same size on the widget
// DA too so it actually sticks.
const PAGE2_FONT_SIZE = 9;
// The spell Notes column is only 92pt wide — a point smaller keeps calc.mjs's 24-char
// summaries inside it (24 chars of 8pt Helvetica ≈ 88pt). Keep in step with NOTES_MAX_CHARS.
const NOTES_FONT_SIZE = 8;
const pinSize = (fieldName, size) => {
  try {
    const field = form.getTextField(fieldName);
    field.setFontSize(size);
    const da = field.acroField.getDefaultAppearance();
    for (const w of field.acroField.getWidgets()) w.setDefaultAppearance(da);
  } catch (e) { console.warn(`  ! font size ${fieldName}: ${e.message}`); }
};

// --- identity + top-line values ---
const idTop = [ch.background, ch.class].filter(Boolean).join("  ·  ");
const idBot = [ch.species, ch.subclass].filter(Boolean).join("  ·  ");
set(TEXT.name, ch.name);
set(TEXT.identityTop, idTop);
set(TEXT.identityBot, idBot);
set(TEXT.level, d.level);
set(TEXT.ac, d.ac);
set(TEXT.hpMax, d.maxHp);
// hpCurrent left blank: current HP fluctuates during play, players fill it in by hand.
set(TEXT.initiative, d.initiativeText ?? d.sign?.(d.initiative) ?? d.initiative);
set(TEXT.speed, ch.speed);
set(TEXT.size, srd.species?.[ch.species]?.size);
set(TEXT.passivePerception, d.passivePerception);
set(TEXT.profBonus, d.sign ? d.sign(d.profBonus) : d.profBonus);
set(TEXT.hitDiceMax, d.level);

// --- abilities: modifier + score ---
for (const [ab, f] of Object.entries(ABILITY)) {
  set(f.mod, d.sign(d.mods[ab]));
  set(f.score, ch.abilities?.[ab]);
}

// --- saving throws (bonus + proficiency checkbox) ---
const p0Checkboxes = pageCheckboxes(doc, 0);
for (const [ab, f] of Object.entries(SAVE)) {
  set(f, d.saves[ab]?.text);
  if (d.saves[ab]?.prof) checkProfLeftOf(f);
}
// --- skills (bonus + proficiency checkbox) ---
for (const [sk, f] of Object.entries(SKILL)) {
  const s = d.skills[sk];
  if (!s) continue;
  set(f, s.text);
  if (s.prof) checkProfLeftOf(f);
}

// --- page 2: spell table (one row per spell, truncated to available rows) and equipment
// (one multiline box, all items joined by newline — see pdf-field-map.mjs).
// Character files store only a name; level/casting time/range/notes are looked up from the
// vendored SRD spell data and summarised by calc.mjs (never hand-authored). ---
const p1Checkboxes = pageCheckboxes(doc, 1);
(ch.spells || []).slice(0, SPELL_ROWS.length).forEach((s, i) => {
  const name = s.name || s;
  pinSize(SPELL_ROWS[i], PAGE2_FONT_SIZE);
  set(SPELL_ROWS[i], name);

  // Spell data is SRD 5.1; a 2024-only spell won't be found. Print the name, skip the rest.
  const sp = spellSummary(srd.spells[name], { level: d.level, spellMod: d.mods[d.spell?.ability] });
  if (!sp) { console.warn(`  ! no SRD data for spell "${name}" — name only`); return; }

  for (const [rows, value] of [
    [SPELL_LEVEL_ROWS, sp.level], [SPELL_CASTING_TIME_ROWS, sp.castingTime],
    [SPELL_RANGE_ROWS, sp.range], [SPELL_NOTES_ROWS, sp.notes],
  ]) {
    pinSize(rows[i], rows === SPELL_NOTES_ROWS ? NOTES_FONT_SIZE : PAGE2_FONT_SIZE);
    set(rows[i], value);
  }

  // C / R / M boxes: the three between the Range and Notes columns, left-to-right.
  const crm = rowCheckboxes(p1Checkboxes, SPELL_ROWS[i], 230, 295);
  [sp.concentration, sp.ritual, sp.material].forEach((on, j) => { if (on && crm[j]) check(crm[j]); });
});
pinSize(INVENTORY_FIELD, PAGE2_FONT_SIZE);
set(INVENTORY_FIELD, (ch.equipment || []).join("\n"));

// --- page 1: weapons & damage table (6 rows) ---
(ch.attacks || []).slice(0, ATTACK_ROWS.length).forEach((a, i) => {
  const row = ATTACK_ROWS[i];
  const da = d.attacks[i];
  set(row.name, a.name);
  set(row.atk, da?.bonusText);
  set(row.dmg, da?.damageText);
  set(row.notes, a.mastery);
});

// --- page 1: equipment training & proficiencies (armor checkboxes, weapons, tools) ---
// Sourced from class + background SRD proficiency lists (never hallucinated).
const profNames = [
  ...(srd.classes?.[ch.class]?.proficiencies || []),
  ...(srd.backgrounds?.[ch.background]?.proficiencies || []),
].map((p) => p.name);
if (profNames.some((n) => /^(all armor|light armor)$/i.test(n))) check(ARMOR_TRAINING.light);
if (profNames.some((n) => /^(all armor|medium armor)$/i.test(n))) check(ARMOR_TRAINING.medium);
if (profNames.some((n) => /^(all armor|heavy armor)$/i.test(n))) check(ARMOR_TRAINING.heavy);
if (profNames.some((n) => /^shields$/i.test(n))) check(ARMOR_TRAINING.shields);
const weapons = [...new Set(profNames.filter((n) => !/armor|^shields$|^tool:|^saving throw|^skill:/i.test(n)))];
const tools = [...new Set(profNames.filter((n) => /^tool:/i.test(n)).map((n) => n.replace(/^tool:\s*/i, "")))];
pinSize(WEAPONS_FIELD, PAGE2_FONT_SIZE);
set(WEAPONS_FIELD, weapons.join("\n"));
pinSize(TOOLS_FIELD, PAGE2_FONT_SIZE);
set(TOOLS_FIELD, tools.join("\n"));

// --- page 1: class features / species traits / feats ---
pinSize(CLASS_FEATURES_FIELD, PAGE2_FONT_SIZE);
set(CLASS_FEATURES_FIELD, (ch.classFeatures || []).join("\n"));
pinSize(SPECIES_TRAITS_FIELD, PAGE2_FONT_SIZE);
set(SPECIES_TRAITS_FIELD, (ch.speciesTraits || []).join("\n"));
pinSize(FEATS_FIELD, PAGE2_FONT_SIZE);
set(FEATS_FIELD, (ch.feats || []).join("\n"));

// --- page 2: spellcasting header ---
if (d.spell) {
  set(SPELL_MOD_FIELD, d.sign(d.mods[d.spell.ability]));
  set(SPELL_DC_FIELD, d.spell.saveDC);
  set(SPELL_ATTACK_FIELD, d.spell.attack);
}

// --- page 2: coins, alignment, backstory & personality ---
for (const [k, f] of Object.entries(COIN)) set(f, ch.currency?.[k]);
set(ALIGNMENT_FIELD, ch.alignment);
set(LANGUAGES_FIELD, (ch.languages || []).join(", "));
pinSize(BACKSTORY_FIELD, PAGE2_FONT_SIZE);
set(BACKSTORY_FIELD, [
  ["Personality", ch.personality], ["Ideals", ch.ideals], ["Bonds", ch.bonds], ["Flaws", ch.flaws],
].filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join("\n"));

// pair a value field with the proficiency checkbox immediately to its left (same row)
function checkProfLeftOf(fieldName) {
  const w = fieldRect(fieldName);
  if (!w) return;
  const cand = rowCheckboxes(p0Checkboxes, fieldName, -Infinity, w.x);
  if (cand.length) check(cand[cand.length - 1]); // nearest to the left
}
// checkboxes sharing a row with `fieldName`, within [minX, maxX), ordered left-to-right
function rowCheckboxes(boxes, fieldName, minX, maxX) {
  const w = fieldRect(fieldName);
  if (!w) return [];
  const cy = w.y + w.h / 2;
  return boxes
    .filter((c) => Math.abs(c.y + c.h / 2 - cy) < 8 && c.x >= minX && c.x < maxX)
    .sort((a, b) => a.x - b.x)
    .map((c) => c.name);
}
function fieldRect(fieldName) {
  try {
    const r = form.getField(fieldName).acroField.getWidgets()[0].getRectangle();
    return { x: r.x, y: r.y, w: r.width, h: r.height };
  } catch { return null; }
}
function pageCheckboxes(doc, pageIndex) {
  const page = doc.getPages()[pageIndex];
  const dicts = new Set();
  const annots = page.node.Annots();
  if (annots) for (const ref of annots.asArray()) dicts.add(page.node.context.lookup(ref));
  const out = [];
  for (const field of form.getFields()) {
    if (field.constructor.name !== "PDFCheckBox") continue;
    for (const wdg of field.acroField.getWidgets()) {
      if (!dicts.has(wdg.dict)) continue;
      const r = wdg.getRectangle();
      out.push({ name: field.getName(), x: r.x, y: r.y, w: r.width, h: r.height });
    }
  }
  return out;
}

// let PDF viewers render field appearances we didn't generate
form.acroForm.dict.set(PDFName.of("NeedAppearances"), PDFBool.True);

mkdirSync(join(dir, "out"), { recursive: true });
const outPath = join(dir, "out", basename(file).replace(/\.md$/, "") + ".pdf");
writeFileSync(outPath, await doc.save());
console.log(`filled -> ${outPath}`);
