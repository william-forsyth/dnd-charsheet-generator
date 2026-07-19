// Grimoire app: roster + live form editor + printable sheet renderer.
import { loadSrd } from "./srd.js";
import {
  derive, parseCharacter, serializeCharacter, mod, spellPrimer, classFeatures, stripSuffix,
  SKILL_ABILITY, ABILITIES,
} from "./calc.mjs";
import { groupByCampaign } from "./campaign.mjs";
import { groupByFamily, familyKey } from "./family.mjs";

let srd = null;
let current = null;      // character data object
let currentBody = "";    // markdown body
let currentSlug = null;
let dirty = false;
let campaignNames = []; // distinct campaign names seen in the roster (for the datalist)
let rosterFamilies = []; // roster grouped into one row per character, with sibling level files

// base slug of the currently-open sheet — the roster/pip active-state is keyed off this,
// since a level-up sibling (wren-l2) still belongs to the base family row (wren).
const activeFamilyKey = () => familyKey(currentSlug || "");

const $ = (id) => document.getElementById(id);
const el = { editor: $("editor"), sheet: $("sheet"), roster: $("roster-list"),
  tbName: $("tb-name"), tbSub: $("tb-sub"), saveState: $("save-state") };

const ABIL_NAMES = { str: "Strength", dex: "Dexterity", con: "Constitution", int: "Intelligence", wis: "Wisdom", cha: "Charisma" };
const SKILL_NAMES = Object.fromEntries(Object.keys(SKILL_ABILITY).map((k) =>
  [k, k.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())]));

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const slugify = (s) => (s || "character").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "character";

function blankCharacter() {
  return {
    name: "New Adventurer", campaign: "", class: "Fighter", subclass: null, level: 1,
    species: "Human", subspecies: null, background: "Soldier", alignment: "",
    abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
    backgroundAsi: {}, originFeat: "", saveProficiencies: ["str", "con"],
    skillProficiencies: [], expertise: [], armor: null, shield: false,
    acOverride: null, speed: 30, bonusHpPerLevel: 0, maxHpOverride: null,
    spellcastingAbility: null, attacks: [], spells: [], equipment: [],
    currency: { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 },
    personality: "", ideals: "", bonds: "", flaws: "",
    classFeatures: [], speciesTraits: [], feats: [], languages: ["Common"],
  };
}

// ------------------------------------------------------------------ roster
async function loadRoster() {
  const list = await (await fetch("/api/characters")).json();
  rosterFamilies = groupByFamily(list);
  const groups = groupByCampaign(rosterFamilies);
  campaignNames = groups.map(([name]) => name).filter((n) => n !== "Unassigned");
  el.roster.innerHTML = groups.map(([name, items]) => `
    <details class="camp" open>
      <summary>${esc(name)} <span class="camp-count">${items.length}</span></summary>
      <div class="roster-group">${items.map((c) => `
        <button type="button" class="roster-item${activeFamilyKey() === c.slug ? " active" : ""}" data-slug="${esc(c.slug)}">
          <div class="ri-name">${esc(c.name || c.slug)}</div>
          <div class="ri-sub">${esc([("Lv " + (c.level || "?")), c.species, c.class].filter(Boolean).join(" · "))}</div>
        </button>`).join("")}</div>
    </details>`).join("");
  el.roster.querySelectorAll(".roster-item").forEach((b) =>
    b.onclick = () => {
      const family = rosterFamilies.find((f) => f.slug === b.dataset.slug);
      selectCharacter(family.levels.at(-1).slug);
    });
}

async function selectCharacter(slug) {
  if (dirty && !confirm("Discard unsaved changes?")) return;
  const text = await (await fetch(`/characters/${slug}.md`)).text();
  const { data, body } = parseCharacter(text);
  current = { ...blankCharacter(), ...data };
  currentBody = body;
  currentSlug = slug;
  setDirty(false);
  renderEditor();
  renderSheet();
  markActive();
}
function markActive() {
  el.roster.querySelectorAll(".roster-item").forEach((b) =>
    b.classList.toggle("active", b.dataset.slug === activeFamilyKey()));
}

function newCharacter() {
  if (dirty && !confirm("Discard unsaved changes?")) return;
  const inheritedCampaign = current?.campaign || "";
  current = blankCharacter();
  current.campaign = inheritedCampaign;
  currentBody = "";
  currentSlug = null;
  setDirty(true);
  renderEditor();
  renderSheet();
}

function setDirty(v) {
  dirty = v;
  el.saveState.textContent = v ? "Unsaved" : (currentSlug ? "Saved" : "");
  el.saveState.className = "save-state" + (v ? "" : " ok");
}

// ------------------------------------------------------------------ editor
const opts = (values, selected, blank) => {
  const set = new Set(values);
  if (selected != null && selected !== "" && !set.has(selected)) values = [selected, ...values];
  const head = blank ? `<option value="">${blank}</option>` : "";
  return head + values.map((v) => `<option${v === selected ? " selected" : ""}>${esc(v)}</option>`).join("");
};

function renderEditor() {
  const c = current;
  const classes = Object.keys(srd.classes).sort();
  const species = Object.keys(srd.species).sort();
  const backgrounds = Object.keys(srd.backgrounds).sort();
  const armors = Object.keys(srd.armor).sort();
  const feats = Object.keys(srd.feats).sort();

  const abilityInputs = ABILITIES.map((a) => `
    <label class="field abil"><span>${a}</span>
      <input type="number" data-abil="${a}" value="${c.abilities[a] ?? 10}" min="1" max="30" />
      <div class="mod" data-mod="${a}"></div>
    </label>`).join("");

  const saveRows = ABILITIES.map((a) => `
    <label class="checkrow">
      <input type="checkbox" data-save="${a}" ${c.saveProficiencies?.includes(a) ? "checked" : ""} aria-label="${ABIL_NAMES[a]} save proficiency" />
      <span></span><span class="cr-name">${ABIL_NAMES[a]}</span><span class="cr-ability">${a}</span>
    </label>`).join("");

  const skillRows = Object.keys(SKILL_ABILITY).map((sk) => `
    <label class="checkrow">
      <input type="checkbox" data-skill="${sk}" ${c.skillProficiencies?.includes(sk) ? "checked" : ""} aria-label="${SKILL_NAMES[sk]} proficiency" />
      <input type="checkbox" data-exp="${sk}" ${c.expertise?.includes(sk) ? "checked" : ""} title="Expertise" aria-label="${SKILL_NAMES[sk]} expertise" />
      <span class="cr-name">${SKILL_NAMES[sk]}</span><span class="cr-ability">${SKILL_ABILITY[sk]}</span>
    </label>`).join("");

  el.editor.innerHTML = `
    <fieldset class="fs"><legend>Identity</legend>
      <div class="grid c2">
        <label class="field"><span>Name</span><input data-f="name" value="${esc(c.name)}" /></label>
        <label class="field"><span>Alignment</span><input data-f="alignment" value="${esc(c.alignment)}" /></label>
        <label class="field"><span>Class</span><select data-f="class">${opts(classes, c.class)}</select></label>
        <label class="field"><span>Subclass</span><input data-f="subclass" value="${esc(c.subclass || "")}" /></label>
        <label class="field"><span>Level</span><input type="number" data-f="level" value="${c.level}" min="1" max="20" /></label>
        <label class="field"><span>Species</span><select data-f="species">${opts(species, c.species)}</select></label>
        <label class="field"><span>Background</span><select data-f="background">${opts(backgrounds, c.background)}</select></label>
        <label class="field"><span>Origin Feat</span><select data-f="originFeat">${opts(feats, c.originFeat, "—")}</select></label>
        <label class="field"><span>Campaign</span>
          <input data-f="campaign" list="campaign-names" value="${esc(c.campaign || "")}" placeholder="Unassigned" />
        </label>
        <datalist id="campaign-names">${campaignNames.map((n) => `<option value="${esc(n)}"></option>`).join("")}</datalist>
      </div>
    </fieldset>

    <fieldset class="fs"><legend>Ability Scores</legend>
      <div class="grid c6">${abilityInputs}</div>
    </fieldset>

    <fieldset class="fs"><legend>Saving Throws</legend>
      <div class="checks">${saveRows}</div>
    </fieldset>

    <fieldset class="fs"><legend>Skills · ☑ proficient · second box = expertise</legend>
      <div class="checks">${skillRows}</div>
    </fieldset>

    <fieldset class="fs"><legend>Defense &amp; Vitals</legend>
      <div class="grid c3">
        <label class="field"><span>Armor</span><select data-f="armor">${opts(armors, c.armor, "None")}</select></label>
        <label class="field"><span>Shield</span><select data-f="shield">${opts(["No", "Yes"], c.shield ? "Yes" : "No")}</select></label>
        <label class="field"><span>Speed (ft)</span><input type="number" data-f="speed" value="${c.speed}" /></label>
        <label class="field"><span>AC override</span><input type="number" data-f="acOverride" value="${c.acOverride ?? ""}" placeholder="auto" /></label>
        <label class="field"><span>Bonus HP / level</span><input type="number" data-f="bonusHpPerLevel" value="${c.bonusHpPerLevel || 0}" /></label>
        <label class="field"><span>Max HP override</span><input type="number" data-f="maxHpOverride" value="${c.maxHpOverride ?? ""}" placeholder="auto" /></label>
        <label class="field"><span>Spellcasting ability</span><select data-f="spellcastingAbility">${opts(["int", "wis", "cha"], c.spellcastingAbility || "", "None")}</select></label>
      </div>
    </fieldset>

    <fieldset class="fs"><legend>Attacks &amp; Weapons</legend>
      <div id="attack-list"></div>
      <button type="button" class="mini-btn" id="add-attack">＋ Add attack</button>
    </fieldset>

    <fieldset class="fs"><legend>Class Features, Species Traits &amp; Feats</legend>
      <label class="field"><span>Class Features (one per line)</span><textarea data-f="classFeatures" rows="4">${esc((c.classFeatures || []).join("\n"))}</textarea></label>
      <label class="field"><span>Species Traits (one per line)</span><textarea data-f="speciesTraits" rows="4">${esc((c.speciesTraits || []).join("\n"))}</textarea></label>
      <label class="field"><span>Feats (one per line)</span><textarea data-f="feats" rows="2">${esc((c.feats || []).join("\n"))}</textarea></label>
    </fieldset>

    <fieldset class="fs"><legend>Spells</legend>
      <label class="field"><span>One per line (name)</span><textarea data-f="spells" rows="3">${esc((c.spells || []).map((s) => s.name || s).join("\n"))}</textarea></label>
    </fieldset>

    <fieldset class="fs"><legend>Equipment &amp; Coin</legend>
      <label class="field"><span>Items (one per line)</span><textarea data-f="equipment" rows="4">${esc((c.equipment || []).join("\n"))}</textarea></label>
      <div class="grid c6" style="margin-top:10px">
        ${["cp", "sp", "ep", "gp", "pp"].map((k) => `<label class="field abil"><span>${k}</span><input type="number" data-coin="${k}" value="${c.currency?.[k] ?? 0}" /></label>`).join("")}
      </div>
    </fieldset>

    <fieldset class="fs"><legend>Languages</legend>
      <label class="field"><span>One per line</span><textarea data-f="languages" rows="2">${esc((c.languages || []).join("\n"))}</textarea></label>
    </fieldset>

    <fieldset class="fs"><legend>Roleplay</legend>
      <div class="grid c2">
        <label class="field"><span>Personality</span><textarea data-f="personality" rows="2">${esc(c.personality)}</textarea></label>
        <label class="field"><span>Ideals</span><textarea data-f="ideals" rows="2">${esc(c.ideals)}</textarea></label>
        <label class="field"><span>Bonds</span><textarea data-f="bonds" rows="2">${esc(c.bonds)}</textarea></label>
        <label class="field"><span>Flaws</span><textarea data-f="flaws" rows="2">${esc(c.flaws)}</textarea></label>
      </div>
    </fieldset>

    <fieldset class="fs"><legend>Backstory &amp; Notes (markdown)</legend>
      <label class="field"><span>Printed below the sheet</span><textarea data-f="__body" rows="6">${esc(currentBody)}</textarea></label>
    </fieldset>`;

  el.editor.hidden = false;
  renderAttacks();
  updateMods();
  $("add-attack").onclick = () => { current.attacks.push({ name: "", ability: "str", proficient: true, damage: "", mastery: "" }); renderAttacks(); onEdit(); };
}

function renderAttacks() {
  const box = $("attack-list");
  box.innerHTML = current.attacks.map((a, i) => `
    <div class="attack-row">
      <input data-atk="${i}" data-k="name" value="${esc(a.name)}" placeholder="Weapon" aria-label="Attack name" />
      <select data-atk="${i}" data-k="ability" aria-label="Attack ability">${opts(["str", "dex", "con", "int", "wis", "cha"], a.ability)}</select>
      <input data-atk="${i}" data-k="damage" value="${esc(a.damage)}" placeholder="1d8 slashing" aria-label="Damage" />
      <input data-atk="${i}" data-k="mastery" value="${esc(a.mastery || "")}" placeholder="Mastery" aria-label="Weapon mastery" />
      <button type="button" class="mini-btn rm" data-rm="${i}" aria-label="Remove attack">✕</button>
    </div>`).join("");
  box.querySelectorAll("[data-rm]").forEach((b) =>
    b.onclick = () => { current.attacks.splice(+b.dataset.rm, 1); renderAttacks(); onEdit(); });
}

function updateMods() {
  ABILITIES.forEach((a) => {
    const m = mod(current.abilities[a] ?? 10);
    const node = el.editor.querySelector(`[data-mod="${a}"]`);
    if (node) node.textContent = (m >= 0 ? "+" : "") + m;
  });
}

// read all form controls back into `current`
function readForm() {
  const q = (sel) => [...el.editor.querySelectorAll(sel)];
  q("[data-f]").forEach((n) => {
    const f = n.dataset.f, v = n.value;
    if (f === "__body") { currentBody = v; return; }
    if (["level", "speed", "bonusHpPerLevel"].includes(f)) current[f] = Number(v) || 0;
    else if (["acOverride", "maxHpOverride"].includes(f)) current[f] = v === "" ? null : Number(v);
    else if (f === "shield") current[f] = v === "Yes";
    else if (f === "armor") current[f] = v || null;
    else if (f === "spellcastingAbility") current[f] = v || null;
    else if (["classFeatures", "speciesTraits", "feats", "equipment", "languages"].includes(f)) current[f] = v.split("\n").map((s) => s.trim()).filter(Boolean);
    else if (f === "spells") current[f] = v.split("\n").map((s) => s.trim()).filter(Boolean).map((name) => ({ name }));
    else if (f === "subclass" || f === "originFeat") current[f] = v || null;
    else current[f] = v;
  });
  q("[data-abil]").forEach((n) => current.abilities[n.dataset.abil] = Number(n.value) || 0);
  q("[data-coin]").forEach((n) => current.currency[n.dataset.coin] = Number(n.value) || 0);
  current.saveProficiencies = q("[data-save]:checked").map((n) => n.dataset.save);
  current.skillProficiencies = q("[data-skill]:checked").map((n) => n.dataset.skill);
  current.expertise = q("[data-exp]:checked").map((n) => n.dataset.exp)
    .filter((sk) => current.skillProficiencies.includes(sk));
  q("[data-atk]").forEach((n) => {
    const a = current.attacks[+n.dataset.atk]; if (!a) return;
    a[n.dataset.k] = n.value;
  });
}

function onEdit() {
  readForm();
  updateMods();
  setDirty(true);
  renderSheet();
}

// ------------------------------------------------------------------ sheet
function renderSheet() {
  const c = current, d = derive(c, srd);
  el.tbName.textContent = c.name || "Untitled";
  el.tbSub.textContent = [("Level " + d.level), c.species, c.class + (c.subclass ? ` (${c.subclass})` : "")].filter(Boolean).join(" · ");

  const stones = ABILITIES.map((a) => `
    <div class="stone">
      <div class="st-lab">${a}</div>
      <div class="st-mod">${d.mods[a] >= 0 ? "+" : ""}${d.mods[a]}</div>
      <div class="st-score">${c.abilities[a] ?? 10}</div>
    </div>`).join("");

  const saves = ABILITIES.map((a) => `
    <div class="ll"><span class="dot ${d.saves[a].prof ? "on" : ""}"></span>
      <span class="ll-name">${ABIL_NAMES[a]}</span>
      <span class="ll-val">${d.saves[a].text}</span></div>`).join("");

  const skills = Object.keys(SKILL_ABILITY).map((sk) => {
    const s = d.skills[sk];
    return `<div class="ll">
      <span class="dot ${s.expertise ? "exp" : s.prof ? "on" : ""}"></span>
      <span class="ll-name">${SKILL_NAMES[sk]} <span class="ll-ability">${s.ability}</span></span>
      <span class="ll-val">${s.text}</span></div>`;
  }).join("");

  const tile = (lab, val) => `<div class="tile"><div class="t-lab">${lab}</div><div class="t-val">${val}</div></div>`;
  const combatTiles = [["Armor Class", d.ac], ["Initiative", d.initiativeText], ["Speed", (c.speed || 30) + " ft"]]
    .map(([l, v]) => tile(l, v)).join("");
  const hpTiles = [["Max HP", d.maxHp], ["Current", "&nbsp;"], ["Temp", "&nbsp;"]]
    .map(([l, v]) => tile(l, v)).join("");
  const hitDiceTiles = tile("Hit Dice Max", d.hitDice) + tile("Hit Dice Used", "&nbsp;");

  const attacks = d.attacks.length ? `
    <table class="atk"><thead><tr><th>Attack</th><th>Atk</th><th>Damage</th><th>Mastery</th></tr></thead>
    <tbody>${d.attacks.map((a) => `<tr><td class="a-name">${esc(a.name)}</td><td>${a.bonusText}</td>
        <td>${esc(a.damageText)}</td><td>${esc(a.mastery || "—")}</td></tr>`).join("")}</tbody></table>` : `<p class="ll-ability">No attacks recorded.</p>`;

  const spellBlock = d.spell ? `
    <div class="sub-lab">Spellcasting · ${d.spell.ability.toUpperCase()}</div>
    <div class="tiles">${tile("Save DC", d.spell.saveDC)}${tile("Atk Bonus", d.spell.attack)}</div>` : "";

  const chipBox = (label, arr, titlesOnly = false) => (arr || []).length
    ? `<section class="box"><h3>${label}</h3><div class="chips">${arr.map((f) => {
      const title = titlesOnly ? stripSuffix(f) : f;
      return `<span class="chip" title="${esc(f)}">${esc(title)}</span>`;
    }).join("")}</div></section>` : "";
  const features = classFeatures(c, srd, d.level);
  const classFeatureBox = (features) => {
    const entries = features.map((f) => `<li>${esc(f.label)}</li>`).join("");
    return entries ? `<section class="box"><h3>Class Features</h3><ul class="feature-titles">${entries}</ul></section>` : "";
  };
  const classFeatureDetails = features.some((f) => f.description) ? `<section class="box feature-details"><h3>Class Feature Details</h3>
    <table class="feature-table"><thead><tr><th>Feature</th><th>Details</th></tr></thead><tbody>
      ${features.filter((f) => f.description).map((f) => `<tr><th>${esc(f.label)}</th><td>${esc(f.description).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")}</td></tr>`).join("")}
    </tbody></table>
  </section>` : "";
  const blankLines = (n) => `<div class="write-lines">${Array.from({ length: n }, () => `<div class="wl"></div>`).join("")}</div>`;
  const equip = `<div class="prose">${(c.equipment || []).length ? `<ul>${c.equipment.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>` : ""}${blankLines(3)}</div>`;
  const coin = c.currency || {};
  const coinLine = `<div class="currency">${["pp", "gp", "ep", "sp", "cp"].map((k) => `<span><b>${coin[k] || 0}</b> ${k}</span>`).join("")}</div>
    <div class="gold-blank"><span>New Total</span><div class="wl"></div></div>`;

  const primer = d.spell && (c.spells || []).length ? spellPrimer(c, srd) : [];
  const spellPrimerSection = primer.length ? `<section class="box full spell-primer"><h3>Spell Sheet</h3>
    <div class="spell-sheet-summary">${d.spell.ability.toUpperCase()} spellcasting · Save DC ${d.spell.saveDC} · Attack ${d.spell.attack}</div>
    ${primer.map((s) => `
      <div class="sp-entry">
        <div class="sp-head"><b>${esc(s.name)}</b><span>${esc(s.levelLabel)}${s.school ? " · " + esc(s.school) : ""}${s.ritual ? " · Ritual" : ""}</span></div>
        <div class="sp-meta">
          <span><b>Casting</b>${esc(s.castingTime)}</span>
          <span><b>Range</b>${esc(s.range)}</span>
          <span><b>Components</b>${esc(s.components)}</span>
          <span><b>Duration</b>${esc(s.duration)}${s.concentration ? " (C)" : ""}</span>
          ${s.dc ? `<span><b>DC</b>${esc(s.dc)}</span>` : ""}
        </div>
        <div class="prose spell-effect"><b>Effect</b>${s.description.split("\n\n").map((p) => `<p>${esc(p)}</p>`).join("")}</div>
      </div>`).join("")}
    </section>` : "";

  const rp = [["Personality", c.personality], ["Ideals", c.ideals], ["Bonds", c.bonds], ["Flaws", c.flaws]]
    .filter(([, v]) => v).map(([k, v]) => `<div class="rp"><b>${k}</b>${esc(v)}</div>`).join("");

  const deathSaves = `<div class="death">
    <div class="ll"><span class="ll-name">Successes</span><span class="pips">○ ○ ○</span></div>
    <div class="ll"><span class="ll-name">Failures</span><span class="pips">○ ○ ○</span></div></div>`;

  const notes = currentBody.trim() ? `<section class="box full"><h3>Backstory &amp; Notes</h3><div class="prose">${md(currentBody)}</div></section>` : "";

  const meta = (lab, val) => `<div class="hf"><span>${lab}</span><b>${val || "—"}</b></div>`;

  const family = rosterFamilies.find((f) => f.slug === activeFamilyKey());
  const levels = family ? family.levels : [{ level: c.level, slug: currentSlug }];
  const pips = Array.from({ length: 20 }, (_, i) => i + 1).map((n) => {
    const sheet = levels.find((lv) => lv.level === n);
    if (!sheet) return `<span class="pip placeholder">${n}</span>`;
    if (!sheet.slug) return `<span class="pip active">${n}</span>`; // unsaved character, no file to link to yet
    return `<button type="button" class="pip${sheet.slug === currentSlug ? " active" : ""}" data-slug="${esc(sheet.slug)}">${n}</button>`;
  }).join("");

  el.sheet.innerHTML = `<article class="sheet">
    <header class="sh-head">
      <div class="sh-title-row">
        <div class="sh-name">${esc(c.name || "Unnamed")}</div>
        <div class="sh-title-meta">${esc(c.species || "")} ${esc(c.class || "")}${c.subclass ? ` (${esc(c.subclass)})` : ""}</div>
      </div>
      <div class="sh-levels">${pips}</div>
      <div class="sh-headfields">
        ${meta("Level", d.level)}
        ${meta("Background", esc(c.background || ""))}
        ${meta("Alignment", esc(c.alignment || ""))}
        ${meta("Prof. Bonus", "+" + d.profBonus)}
        ${meta("Origin Feat", esc(c.originFeat || ""))}
      </div>
    </header>

    <div class="sh-grid">
      <div class="sh-col">
        <section class="box"><h3>Ability Scores</h3><div class="abilities">${stones}</div></section>
        <section class="box"><h3>Saving Throws</h3><div class="line-list">${saves}</div></section>
        <section class="box"><h3>Skills</h3><div class="line-list">${skills}</div></section>
        <section class="box pp"><h3>Passive Perception</h3><div class="pp-val">${d.passivePerception}</div></section>
      </div>
      <div class="sh-col">
        <section class="box"><h3>Defenses</h3><div class="tiles">${combatTiles}</div></section>
        <section class="box"><h3>Hit Points</h3><div class="tiles">${hpTiles}</div></section>
        <section class="box"><h3>Hit Dice &amp; Death Saves</h3><div class="tiles t2">${hitDiceTiles}</div>${deathSaves}</section>
        <section class="box"><h3>Attacks &amp; Spellcasting</h3>${attacks}${spellBlock}</section>
        <section class="box"><h3>Equipment</h3>${equip}${coinLine}</section>
      </div>
      <div class="sh-col">
        ${classFeatureBox(features)}
        ${chipBox("Species Traits", c.speciesTraits, true)}
        ${chipBox("Feats", c.feats, true)}
        ${chipBox("Languages", c.languages)}
      </div>
    </div>

    ${classFeatureDetails}
    ${rp ? `<section class="box feature-roleplay"><h3>Roleplay</h3><div class="rp-grid">${rp}</div></section>` : ""}
    ${spellPrimerSection}
    ${notes}
  </article>`;
  el.sheet.querySelectorAll(".pip[data-slug]").forEach((b) =>
    b.onclick = () => selectCharacter(b.dataset.slug));
}

// minimal markdown -> HTML for the notes body (headings, bold/italic, lists, paragraphs)
function md(src) {
  const lines = esc(src).split("\n");
  let html = "", inList = false;
  const inline = (t) => t.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\*(.+?)\*/g, "<em>$1</em>");
  const closeList = () => { if (inList) { html += "</ul>"; inList = false; } };
  for (const raw of lines) {
    const line = raw.trim();
    let m;
    if ((m = line.match(/^(#{1,3})\s+(.*)/))) { closeList(); html += `<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`; }
    else if ((m = line.match(/^[-*]\s+(.*)/))) { if (!inList) { html += "<ul>"; inList = true; } html += `<li>${inline(m[1])}</li>`; }
    else if (line === "") { closeList(); }
    else { closeList(); html += `<p>${inline(line)}</p>`; }
  }
  closeList();
  return html;
}

// ------------------------------------------------------------------ save / delete / print
async function save() {
  readForm();
  const isNew = currentSlug === null;
  const slug = currentSlug || slugify(current.name);
  const text = serializeCharacter(current, currentBody);
  const res = await fetch(`/api/characters/${slug}${isNew ? "?new=1" : ""}`, { method: "PUT", body: text });
  if (!res.ok) {
    el.saveState.textContent = res.status === 409 ? `Name already taken (${slug}) — rename first` : "Save failed";
    el.saveState.className = "save-state err";
    return false;
  }
  currentSlug = slug;
  setDirty(false);
  await loadRoster();
  markActive();
  return true;
}

async function del() {
  if (!currentSlug) { newCharacter(); return; }
  if (!confirm(`Delete "${current.name}"? This removes characters/${currentSlug}.md`)) return;
  await fetch(`/api/characters/${currentSlug}`, { method: "DELETE" });
  currentSlug = null; current = null; dirty = false;
  el.editor.hidden = true; el.editor.innerHTML = "";
  el.sheet.innerHTML = `<div class="empty-state"><span aria-hidden="true">✦</span><p>Character deleted. Pick another or create a new one.</p></div>`;
  el.tbName.textContent = "No character selected"; el.tbSub.textContent = ""; el.saveState.textContent = "";
  await loadRoster();
}

// ------------------------------------------------------------------ init
async function init() {
  srd = await loadSrd();
  el.editor.addEventListener("input", onEdit);
  el.editor.addEventListener("change", onEdit);
  $("new-btn").onclick = newCharacter;
  $("save-btn").onclick = save;
  $("delete-btn").onclick = del;
  const printMenu = $("print-menu");
  printMenu.querySelectorAll(".print-opt").forEach((b) => b.onclick = async () => {
    printMenu.open = false;
    if (!(await save())) return;
    if (b.dataset.mode === "classic") { window.open(`/api/characters/${currentSlug}/pdf`, "_blank"); return; }
    const prev = document.title;
    document.title = `${current.name} - Character Sheet`;
    window.addEventListener("afterprint", () => { document.title = prev; }, { once: true });
    window.print();
  });
  window.addEventListener("beforeunload", (e) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } });
  await loadRoster();
  const first = el.roster.querySelector(".roster-item");
  if (first) first.click();
}
init();
