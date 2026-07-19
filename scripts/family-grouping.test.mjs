// Self-check for the character-family grouping helper. Run: node scripts/family-grouping.test.mjs
import assert from "node:assert/strict";
import { familyKey, groupByFamily } from "../public/family.mjs";

// familyKey strips a trailing "-lN" suffix
assert.equal(familyKey("wren"), "wren");
assert.equal(familyKey("wren-l2"), "wren");
assert.equal(familyKey("wren-l12"), "wren");

const list = [
  { slug: "wren", name: "Wren", class: "Cleric", level: 1, species: "Human", campaign: "Strahd" },
  { slug: "wren-l2", name: "Wren", class: "Cleric", level: 2, species: "Human", campaign: "Strahd" },
  { slug: "ash", name: "Ash", class: "Monk", level: 1, species: "Elf", campaign: "" },
];

const families = groupByFamily(list);

// one row per family (2 families: wren, ash)
assert.deepEqual(families.map((f) => f.slug).sort(), ["ash", "wren"]);

// levels within a family are sorted ascending
const wren = families.find((f) => f.slug === "wren");
assert.deepEqual(wren.levels, [{ level: 1, slug: "wren" }, { level: 2, slug: "wren-l2" }]);

// summary fields come from the highest-level sibling
assert.equal(wren.level, 2);
assert.equal(wren.name, "Wren");

// a character with no level-up siblings is a family of one, unchanged shape
const ash = families.find((f) => f.slug === "ash");
assert.deepEqual(ash.levels, [{ level: 1, slug: "ash" }]);
assert.equal(ash.level, 1);

// empty input -> empty output, no crash
assert.deepEqual(groupByFamily([]), []);

console.log("family-grouping: ok");
