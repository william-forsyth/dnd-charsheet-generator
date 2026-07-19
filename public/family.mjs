// Pure character-family grouping helper, no DOM — mirrors campaign.mjs so it
// can be imported and self-checked directly under plain node.
// A character's level-up sheets are separate sibling files, e.g. wren.md
// (level 1) and wren-l2.md, wren-l3.md. familyKey strips the "-lN" suffix to
// recover the shared base slug those siblings are grouped under.
// ponytail: a base slug that itself ends "-l<digits>" collides with a real
// sibling — accepted ceiling, not solved here.
export function familyKey(slug) {
  return slug.replace(/-l\d+$/, "");
}

// Group a flat roster list ({slug,name,class,level,species,campaign}) into
// one row per character family: { slug: baseSlug, name, class, level,
// species, campaign, levels: [{level, slug}, ...] } (levels ascending).
// Summary fields are taken from the highest-level sibling — the character's
// current state.
export function groupByFamily(list) {
  const groups = new Map(); // baseSlug -> items[]
  for (const c of list) {
    const key = familyKey(c.slug);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(c);
  }
  return [...groups.entries()].map(([slug, items]) => {
    const sorted = items.sort((a, b) => (a.level || 0) - (b.level || 0));
    const latest = sorted[sorted.length - 1];
    return { ...latest, slug, levels: sorted.map((c) => ({ level: c.level, slug: c.slug })) };
  });
}
