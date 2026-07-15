// Self-check for the roster campaign-grouping helper. Run: node scripts/campaign-grouping.test.mjs
import assert from "node:assert/strict";
import { groupByCampaign } from "../public/campaign.mjs";

const list = [
  { slug: "b", name: "Bruenor", campaign: "Curse of Strahd" },
  { slug: "a", name: "Aramil", campaign: "Curse of Strahd" },
  { slug: "c", name: "Cassra" }, // no campaign -> Unassigned
  { slug: "d", name: "Delgo", campaign: "avernus" }, // lowercase, sorts before "Curse..." case-insensitively? no: a < c
];

const groups = groupByCampaign(list);

// group names: alphabetical case-insensitive, "Unassigned" always last
assert.deepEqual(groups.map(([name]) => name), ["avernus", "Curse of Strahd", "Unassigned"]);

// within a group, input order is preserved
const strahd = groups.find(([name]) => name === "Curse of Strahd")[1];
assert.deepEqual(strahd.map((c) => c.slug), ["b", "a"]);

// Unassigned bucket catches missing/empty campaign
const unassigned = groups.find(([name]) => name === "Unassigned")[1];
assert.deepEqual(unassigned.map((c) => c.slug), ["c"]);

// empty input -> empty groups, no crash
assert.deepEqual(groupByCampaign([]), []);

// all-unassigned input still produces the single "Unassigned" bucket
assert.deepEqual(groupByCampaign([{ slug: "x", name: "X" }]).map(([n]) => n), ["Unassigned"]);

// case-collision: campaigns differing only by case land in one group, display uses
// the first-seen casing
const caseList = [
  { slug: "e", name: "Elminster", campaign: "avernus" },
  { slug: "f", name: "Frulam", campaign: "Avernus" },
];
const caseGroups = groupByCampaign(caseList);
assert.deepEqual(caseGroups.map(([name]) => name), ["avernus"]);
assert.deepEqual(caseGroups[0][1].map((c) => c.slug), ["e", "f"]);

console.log("campaign-grouping: ok");
