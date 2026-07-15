// Pure roster-grouping helper, no DOM — kept separate from app.js so it can be
// imported and self-checked directly under plain node (app.js touches `document`
// at module scope and can't be imported outside a browser).
// Group characters by campaign, alphabetical (case-insensitive), "Unassigned" always last.
// Within a group, input order is preserved (the API already returns name-sorted lists).
export function groupByCampaign(list) {
  const groups = new Map();
  for (const c of list) {
    const key = c.campaign || "Unassigned";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(c);
  }
  const names = [...groups.keys()].filter((n) => n !== "Unassigned")
    .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
  if (groups.has("Unassigned")) names.push("Unassigned");
  return names.map((name) => [name, groups.get(name)]);
}
