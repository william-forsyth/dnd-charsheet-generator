// Downloads the 2024 SRD JSON we need to build a PC (+ 2014 spells, since the
// 2024 dataset has no spells file yet) into ../data/. Idempotent; re-run to refresh.
// Source: github.com/5e-bits/5e-database (content OGL 1.0a / SRD, code MIT).
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const REF = "main"; // ponytail: track main; pin to a tag/SHA if reproducibility bites
const base = (year) =>
  `https://raw.githubusercontent.com/5e-bits/5e-database/${REF}/src/${year}/en`;

// 2024 files needed for character building. Spells fall back to 2014 (5.1).
const files2024 = [
  "Classes", "Subclasses", "Species", "Subspecies", "Backgrounds", "Feats",
  "Skills", "Features", "Levels", "Proficiencies", "Traits", "Equipment",
  "Weapon-Properties", "Weapon-Mastery-Properties", "Languages", "Alignments",
  "Ability-Scores",
];
const files2014 = ["Spells"];

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "..", "data");

async function grab(year, name) {
  const url = `${base(year)}/5e-SRD-${name}.json`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} fetching ${url}`);
  const text = await res.text();
  JSON.parse(text); // fail fast on corrupt download
  const suffix = year === "2014" ? "-2014" : "";
  const out = join(dataDir, `${name.toLowerCase()}${suffix}.json`);
  await writeFile(out, text);
  console.log(`  ${name}${suffix} (${(text.length / 1024).toFixed(0)} KB)`);
}

await mkdir(dataDir, { recursive: true });
console.log("Fetching 2024 SRD data:");
for (const f of files2024) await grab("2024", f);
console.log("Fetching 2014 spells (fallback):");
for (const f of files2014) await grab("2014", f);
console.log("Done -> data/");
