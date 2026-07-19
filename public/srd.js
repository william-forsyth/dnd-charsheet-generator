// Browser-side loader for the vendored SRD data. Fetches the JSON files and
// hands them to calc.buildSrd so the app and validator share one index shape.
import { buildSrd } from "./calc.mjs";

const files = {
  classes: "classes.json", species: "species.json", subspecies: "subspecies.json",
  subclasses: "subclasses.json", backgrounds: "backgrounds.json", feats: "feats.json",
  features: "features.json", equipment: "equipment.json", spells: "spells-2014.json",
};

let cache = null;

export async function loadSrd() {
  if (cache) return cache;
  const entries = await Promise.all(
    Object.entries(files).map(async ([k, f]) => [k, await (await fetch(`/data/${f}`)).json()])
  );
  const raw = Object.fromEntries(entries);
  cache = { ...buildSrd(raw), raw };
  return cache;
}
