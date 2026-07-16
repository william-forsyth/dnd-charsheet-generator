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
  // Sort by the lowercased key so the "Unassigned always last" rule holds even
  // if a character's campaign is a case-variant of "unassigned" (grouping is
  // case-insensitive, so the sentinel check must be too).
  const named = [...groups.entries()].filter(([key]) => key !== "unassigned")
    .sort(([, a], [, b]) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
  const result = named.map(([, g]) => [g.name, g.items]);
  const unassigned = groups.get("unassigned");
  if (unassigned) result.push([unassigned.name, unassigned.items]);
  return result;
}
