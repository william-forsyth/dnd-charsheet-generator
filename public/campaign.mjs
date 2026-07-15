// Pure roster-grouping helper, no DOM — kept separate from app.js so it can be
// imported and self-checked directly under plain node (app.js touches `document`
// at module scope and can't be imported outside a browser).
// Group characters by campaign, alphabetical (case-insensitive), "Unassigned" always last.
// Within a group, input order is preserved (the API already returns name-sorted lists).
export function groupByCampaign(list) {
  const groups = new Map(); // lowercased key -> { name: <first-seen casing>, items: [] }
  for (const c of list) {
    const name = c.campaign || "Unassigned";
    const key = name.toLowerCase();
    if (!groups.has(key)) groups.set(key, { name, items: [] });
    groups.get(key).items.push(c);
  }
  const entries = [...groups.values()];
  const names = entries.filter((g) => g.name !== "Unassigned")
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
  const unassigned = entries.find((g) => g.name === "Unassigned");
  if (unassigned) names.push(unassigned);
  return names.map((g) => [g.name, g.items]);
}
