// Grimoire app: roster + live form editor + printable sheet renderer.
import { loadSrd } from "./srd.js";
import {
  derive, parseCharacter, serializeCharacter, mod,
  SKILL_ABILITY, ABILITIES,
} from "./calc.mjs";

let srd = null;
let current = null;      // character data object
let currentBody = "";    // markdown body
let currentSlug = null;
let dirty = false;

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
    name: "New Adventurer", class: "Fighter", subclass: null, level: 1,
    species: "Human", subspecies: null, background: "Soldier", alignment: "",
    abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
    backgroundAsi: {}, originFeat: "", saveProficiencies: ["str", "con"],
    skillProficiencies: [], expertise: [], armor: null, shield: false,
    acOverride: null, speed: 30, bonusHpPerLevel: 0, maxHpOverride: null,
    spellcastingAbility: null, attacks: [], spells: [], equipment: [],
    currency: { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 },
    personality: "", ideals: "", bonds: "", flaws: "", features: [],
  };
}

// ------------------------------------------------------------------ roster
async function loadRoster() {
  const list = await (await fetch("/api/characters")).json();
  el.roster.innerHTML = "";
  for (const c of list) {
    const b = document.createElement("button");
    b.className = "roster-item" + (c.slug === currentSlug ? " active" : "");
    b.type = "button";
    b.innerHTML = `<div class="ri-name">${esc(c.name || c.slug)}</div>
      <div class="ri-sub">${esc([("Lv " + (c.level || "?")), c.species, c.class].filter(Boolean).join(" · "))}</div>`;
    b.onclick = () => selectCharacter(c.slug);
    el.roster.appendChild(b);
  }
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
  [...el.roster.children].forEach((c) => c.classList.remove("active"));
  markActive();
}
function markActive() {
  [...el.roster.children].forEach((c) => {
    const sub = c.querySelector(".ri-name")?.textContent;
    c.classList.toggle("active", sub === current?.name);
  });
}

function newCharacter() {
  if (dirty && !confirm("Discard unsaved changes?")) return;
  current = blankCharacter();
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

    <fieldset class="fs"><legend>Features &amp; Traits</legend>
      <label class="field"><span>One per line</span><textarea data-f="features" rows="5">${esc((c.features || []).join("\n"))}</textarea></label>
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
    else if (f === "features" || f === "equipment") current[f] = v.split("\n").map((s) => s.trim()).filter(Boolean);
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
const sgn = (n) => (n >= 0 ? "+" + n : "" + n);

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

  const tiles = [
    ["Armor Class", d.ac], ["Max HP", d.maxHp], ["Hit Dice", d.hitDice],
    ["Initiative", d.initiativeText], ["Speed", (c.speed || 30) + " ft"], ["Passive Perc.", d.passivePerception],
  ].map(([lab, val]) => `<div class="tile"><div class="t-lab">${lab}</div><div class="t-val">${val}</div></div>`).join("");

  const attacks = (c.attacks || []).length ? `
    <table class="atk"><thead><tr><th>Attack</th><th>Atk</th><th>Damage</th><th>Mastery</th></tr></thead>
    <tbody>${c.attacks.map((a) => {
      const bonus = mod(c.abilities[a.ability] ?? 10) + (a.proficient ? d.profBonus : 0);
      const dmgMod = mod(c.abilities[a.ability] ?? 10);
      return `<tr><td class="a-name">${esc(a.name)}</td><td>${sgn(bonus)}</td>
        <td>${esc(a.damage)}${dmgMod ? " " + sgn(dmgMod) : ""}</td><td>${esc(a.mastery || "—")}</td></tr>`;
    }).join("")}</tbody></table>` : `<p class="ll-ability">No attacks recorded.</p>`;

  const spellBlock = d.spell ? `
    <div class="sh-block"><h3>Spellcasting · ${d.spell.ability.toUpperCase()}</h3>
      <div class="tiles"><div class="tile"><div class="t-lab">Save DC</div><div class="t-val">${d.spell.saveDC}</div></div>
      <div class="tile"><div class="t-lab">Atk Bonus</div><div class="t-val">${d.spell.attack}</div></div></div>
      ${(c.spells || []).length ? `<div class="chips" style="margin-top:8px">${c.spells.map((s) => `<span class="chip">${esc(s.name || s)}</span>`).join("")}</div>` : ""}
    </div>` : "";

  const feats = (c.features || []).length ? `<div class="chips">${c.features.map((f) => `<span class="chip">${esc(f)}</span>`).join("")}</div>` : "";
  const equip = (c.equipment || []).length ? `<div class="prose"><ul>${c.equipment.map((i) => `<li>${esc(i)}</li>`).join("")}</ul></div>` : "";
  const coin = c.currency || {};
  const coinLine = `<div class="currency">${["pp", "gp", "ep", "sp", "cp"].map((k) => `<span><b>${coin[k] || 0}</b> ${k}</span>`).join("")}</div>`;

  const rp = [["Personality", c.personality], ["Ideals", c.ideals], ["Bonds", c.bonds], ["Flaws", c.flaws]]
    .filter(([, v]) => v).map(([k, v]) => `<div class="rp"><b>${k}</b>${esc(v)}</div>`).join("");

  const deathSaves = `<div class="sh-block"><h3>Death Saves</h3>
    <div class="line-list"><div class="ll"><span class="ll-name">Successes</span><span>○ ○ ○</span></div>
    <div class="ll"><span class="ll-name">Failures</span><span>○ ○ ○</span></div></div></div>`;

  const notes = currentBody.trim() ? `<div class="sh-block full"><h3>Backstory &amp; Notes</h3><div class="prose">${md(currentBody)}</div></div>` : "";

  el.sheet.innerHTML = `<article class="sheet">
    <header class="sh-head">
      <div class="sh-name">${esc(c.name || "Unnamed")}</div>
      <div class="sh-meta">
        <div><strong>${esc(c.class)}${c.subclass ? " · " + esc(c.subclass) : ""}</strong> · Level ${d.level}</div>
        <div>${esc(c.species || "")}${c.background ? " · " + esc(c.background) : ""}</div>
        <div>${esc(c.alignment || "")} · Prof +${d.profBonus}${c.originFeat ? " · Feat: " + esc(c.originFeat) : ""}</div>
      </div>
    </header>

    <div class="sh-grid">
      <div>
        <div class="sh-block"><h3>Ability Scores</h3><div class="abilities">${stones}</div></div>
        <div class="sh-block"><h3>Saving Throws</h3><div class="line-list">${saves}</div></div>
      </div>
      <div>
        <div class="sh-block"><h3>Skills</h3><div class="line-list">${skills}</div></div>
      </div>
      <div>
        <div class="sh-block"><h3>Combat</h3><div class="tiles">${tiles}</div></div>
        <div class="sh-block"><h3>Attacks</h3>${attacks}</div>
        ${spellBlock}
        ${deathSaves}
      </div>
    </div>

    <div class="sh-grid" style="grid-template-columns:1fr 1fr">
      ${feats ? `<div class="sh-block"><h3>Features &amp; Traits</h3>${feats}</div>` : ""}
      <div class="sh-block"><h3>Equipment</h3>${equip}${coinLine}</div>
    </div>

    ${rp ? `<div class="sh-block full"><h3>Roleplay</h3><div class="rp-grid">${rp}</div></div>` : ""}
    ${notes}
  </article>`;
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
    return;
  }
  currentSlug = slug;
  setDirty(false);
  await loadRoster();
  markActive();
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
  $("print-btn").onclick = () => window.print();
  window.addEventListener("beforeunload", (e) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } });
  await loadRoster();
  const first = el.roster.querySelector(".roster-item");
  if (first) first.click();
}
init();
