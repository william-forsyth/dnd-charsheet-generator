// Dumps every AcroForm field in the fillable sheet with its page + rectangle, and
// writes a labeled overlay PDF that stamps each opaque field name onto the sheet — so the
// gibberish names (text_100zmbl, checkbox_119phvx) can be mapped to meanings by eye.
// Usage: npm run pdf-fields   ->   out/fields.json + out/fields-labeled.pdf
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";

const dir = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = join(dir, "templates", "2024-dnd-character-sheet-fillable.pdf");
const outDir = join(dir, "out");
mkdirSync(outDir, { recursive: true });

const doc = await PDFDocument.load(readFileSync(SRC));
const pages = doc.getPages();
const form = doc.getForm();

// map each widget dict -> its page index, by walking every page's /Annots once
const widgetPage = new Map();
pages.forEach((p, i) => {
  const annots = p.node.Annots();
  if (!annots) return;
  for (const ref of annots.asArray()) {
    const d = p.node.context.lookup(ref);
    if (d) widgetPage.set(d, i);
  }
});

const rows = [];
for (const field of form.getFields()) {
  const name = field.getName();
  const type = field.constructor.name; // PDFTextField / PDFCheckBox / ...
  for (const w of field.acroField.getWidgets()) {
    const r = w.getRectangle();
    const page = widgetPage.has(w.dict) ? widgetPage.get(w.dict) : -1;
    rows.push({ name, type, page, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) });
  }
}
// reading order: page, then top->bottom (y desc), then left->right
rows.sort((a, b) => a.page - b.page || b.y - a.y || a.x - b.x);
writeFileSync(join(outDir, "fields.json"), JSON.stringify(rows, null, 2));
console.log(`${rows.length} widgets -> out/fields.json`);

// labeled overlay: stamp the (short) field name at each rectangle
const font = await doc.embedFont(StandardFonts.Helvetica);
for (const row of rows) {
  if (row.page < 0) continue;
  const p = pages[row.page];
  const short = row.name.replace(/^text_|^checkbox_/, "");
  p.drawText(short, { x: row.x + 1, y: row.y + 1, size: 5, font, color: rgb(0.85, 0, 0) });
}
writeFileSync(join(outDir, "fields-labeled.pdf"), await doc.save());
console.log("labeled overlay -> out/fields-labeled.pdf (open it to map names to boxes)");
