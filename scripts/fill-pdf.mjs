// Fills the 2024 D&D fillable PDF from a character .md, using the same calc engine that
// drives the app so the PDF shows identical derived numbers (single source of truth).
// Usage: npm run fill characters/example-thorin.md   ->   out/<slug>.pdf
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, basename } from "node:path";
import { PDFDocument, PDFName, PDFBool } from "pdf-lib";
import { parseCharacter, buildSrd, derive } from "../public/calc.mjs";
import { TEXT, ABILITY, SAVE, SKILL, SPELL_ROWS, INVENTORY_FIELD } from "./pdf-field-map.mjs";

const dir = join(dirname(fileURLToPath(import.meta.url)), "..");
const J = (f) => JSON.parse(readFileSync(join(dir, "data", f), "utf8"));
const srd = buildSrd({
  classes: J("classes.json"), species: J("species.json"),
  backgrounds: J("backgrounds.json"), feats: J("feats.json"), equipment: J("equipment.json"),
});

const file = process.argv[2];
if (!file) { console.error("usage: node scripts/fill-pdf.mjs <path.md>"); process.exit(2); }
const { data: ch } = parseCharacter(readFileSync(file, "utf8"));
const d = derive(ch, srd);

const TEMPLATE = join(dir, "templates", "2024-dnd-character-sheet-fillable.pdf");
const doc = await PDFDocument.load(readFileSync(TEMPLATE));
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
set(TEXT.hpCurrent, d.maxHp);
set(TEXT.initiative, d.initiativeText ?? d.sign?.(d.initiative) ?? d.initiative);
set(TEXT.speed, ch.speed);
set(TEXT.size, ch.size);
set(TEXT.passivePerception, d.passivePerception);
set(TEXT.profBonus, d.sign ? d.sign(d.profBonus) : d.profBonus);
set(TEXT.hitDiceMax, d.level);

// --- abilities: modifier + score ---
for (const [ab, f] of Object.entries(ABILITY)) {
  set(f.mod, d.sign(d.mods[ab]));
  set(f.score, ch.abilities?.[ab]);
}

// --- saving throws (bonus + proficiency checkbox) ---
const p0Checkboxes = pageZeroCheckboxes(doc);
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

// --- page 2: spell names (one per row, truncated to available rows) and equipment
// (one multiline box, all items joined by newline — see pdf-field-map.mjs) ---
(ch.spells || []).slice(0, SPELL_ROWS.length).forEach((s, i) => {
  pinSize(SPELL_ROWS[i], PAGE2_FONT_SIZE);
  set(SPELL_ROWS[i], s.name || s);
});
pinSize(INVENTORY_FIELD, PAGE2_FONT_SIZE);
set(INVENTORY_FIELD, (ch.equipment || []).join("\n"));

// pair a value field with the proficiency checkbox immediately to its left (same row)
function checkProfLeftOf(fieldName) {
  const w = fieldRect(fieldName);
  if (!w) return;
  const cy = w.y + w.h / 2;
  const cand = p0Checkboxes
    .filter((c) => Math.abs(c.y + c.h / 2 - cy) < 8 && c.x < w.x)
    .sort((a, b) => w.x - a.x - (w.x - b.x));
  if (cand[0]) check(cand[0].name);
}
function fieldRect(fieldName) {
  try {
    const r = form.getField(fieldName).acroField.getWidgets()[0].getRectangle();
    return { x: r.x, y: r.y, w: r.width, h: r.height };
  } catch { return null; }
}
function pageZeroCheckboxes(doc) {
  const page = doc.getPages()[0];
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
