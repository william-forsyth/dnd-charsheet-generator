// Maps the fillable sheet's auto-generated opaque field names to meanings.
// Built by eye from the labeled overlay (`npm run pdf-fields` -> out/fields-labeled.pdf).
// Proficiency checkboxes are NOT listed here — fill-pdf.mjs pairs each save/skill value
// field with the checkbox immediately to its left (see out/fields.json geometry).
//
// Note: this sheet uses a single wide field for the "Background / Class" and
// "Species / Subclass" header rows, so those two lines are combined strings.

// Simple one-value text fields. Values resolved against derive()/character in fill-pdf.mjs.
export const TEXT = {
  name: "text_1imkp",
  identityTop: "text_2qgox", // Background · Class row (one field)
  identityBot: "text_3bfkv", // Species · Subclass row (one field)
  level: "text_4deth",
  ac: "text_6agjh",
  hpCurrent: "text_8bjml",
  hpMax: "text_9efgi",
  initiative: "text_13wrft",
  speed: "text_14lvnq",
  size: "text_15cqja",
  passivePerception: "text_16wgea",
  profBonus: "text_427aebp",
  hitDiceMax: "text_12kvai", // total hit dice count
};

// ability -> { mod: <modifier field>, score: <score field> }
export const ABILITY = {
  str: { mod: "text_17vpmg", score: "text_23ewgq" },
  dex: { mod: "text_18ruyf", score: "text_26ccgh" },
  con: { mod: "text_21kabi", score: "text_28owjh" },
  int: { mod: "text_19lqwv", score: "text_24rqar" },
  wis: { mod: "text_20zbar", score: "text_25blbj" },
  cha: { mod: "text_22bxjy", score: "text_27jhio" },
};

// ability -> saving-throw bonus field
export const SAVE = {
  str: "text_60zpuk", dex: "text_68bipd", con: "text_72gnbq",
  int: "text_54bfgy", wis: "text_62yaan", cha: "text_73cwxt",
};

// skill key (calc.mjs SKILL_ABILITY) -> bonus field
export const SKILL = {
  athletics: "text_61knsn",
  acrobatics: "text_69srmm", "sleight-of-hand": "text_70obrk", stealth: "text_71pflk",
  arcana: "text_55nptn", history: "text_56ksru", investigation: "text_57bjob",
  nature: "text_58zoel", religion: "text_59mfqs",
  "animal-handling": "text_63uhiv", insight: "text_64odvk", medicine: "text_65hnhb",
  perception: "text_66djlf", survival: "text_67cr",
  deception: "text_74rkfi", intimidation: "text_75pauh",
  performance: "text_76vfsc", persuasion: "text_77nads",
};

// Page 2 (index 1) "CANTRIPS & PREPARED SPELLS" table, Name column, top-to-bottom.
// Mapped by rendering out/fields-labeled.pdf page 2 to PNG and reading the stamped
// opaque names in the Name column (x=41, w=110 in out/fields.json); 30 rows on the
// template, so lists longer than that are truncated in fill-pdf.mjs.
export const SPELL_ROWS = [
  "text_306noh", "text_307kiz", "text_308oany", "text_309vlmr", "text_310iatm",
  "text_311eska", "text_312trhs", "text_313jros", "text_314gyue", "text_315plkl",
  "text_316ndrn", "text_317gkbw", "text_318ogf", "text_319huqd", "text_320kzak",
  "text_321ucnv", "text_322wcdj", "text_323kmpj", "text_324jzvi", "text_325xpvz",
  "text_326ydhp", "text_327kpws", "text_328uom", "text_329yurm", "text_330jyte",
  "text_331jfme", "text_332xoqp", "text_333ekrb", "text_334zias", "text_335znlw",
];

// Page 2 "EQUIPMENT" box: unlike the spell table, this is ONE multiline text field
// (confirmed via out/fields.json — only one field, isMultiline() true, inside that
// box), not per-line rows. fill-pdf.mjs joins ch.equipment with newlines into it.
export const INVENTORY_FIELD = "textarea_260nudr";

// Page 2 cantrip-table extra columns, index-aligned to SPELL_ROWS rows (verified by
// matching row y-coordinates against SPELL_ROWS for all 30 rows).
export const SPELL_LEVEL_ROWS = [
  "text_276tnnb", "text_277ozpu", "text_278naaw", "text_279pbow", "text_280sjlk",
  "text_281pirp", "text_282ncxo", "text_283dvfl", "text_284xpfb", "text_285hhix",
  "text_286sxcn", "text_287swf", "text_288woyc", "text_289qjuu", "text_290yetj",
  "text_291kfeq", "text_292feom", "text_293caxd", "text_294mbxc", "text_295mhkj",
  "text_296nuzy", "text_297ormh", "text_298dend", "text_299jfya", "text_300sbgt",
  "text_301jjge", "text_302sawd", "text_303lxiz", "text_304nwpr", "text_305gycb",
];
export const SPELL_CASTING_TIME_ROWS = [
  "text_336ipws", "text_337wzyu", "text_338ytza", "text_339arfm", "text_340ccjc",
  "text_341ifjx", "text_342porh", "text_343pgkv", "text_344avnr", "text_345dqn",
  "text_346kmra", "text_347zdgy", "text_348rbre", "text_349jhxa", "text_350bvre",
  "text_351cwtu", "text_352kpni", "text_353ealo", "text_354rrdf", "text_355thdu",
  "text_356jgbg", "text_357fywm", "text_358ttbz", "text_359sdzx", "text_360qkby",
  "text_361zakc", "text_362lmcs", "text_363wmjv", "text_364cpss", "text_365zoza",
];
export const SPELL_RANGE_ROWS = [
  "text_366kvbn", "text_367lrli", "text_368gjzj", "text_369ncpf", "text_370fitk",
  "text_371nwgj", "text_372pdui", "text_373ldhy", "text_374zkkr", "text_375zhpt",
  "text_376igdr", "text_377akvu", "text_378ongo", "text_379isil", "text_380vqyg",
  "text_381ozpu", "text_382pvih", "text_383fvoy", "text_384nbpp", "text_385otxt",
  "text_386cqq", "text_387rwzj", "text_388fzpy", "text_389njna", "text_390xssq",
  "text_391ujd", "text_392jwxs", "text_393yigx", "text_394kcfb", "text_395sjli",
];

export const SPELL_NOTES_ROWS = [
  "text_396fpbx", "text_397ytaj", "text_398joio", "text_399zzff", "text_400jtrv",
  "text_401evaj", "text_402rmvx", "text_403alrh", "text_404cd", "text_405dpvo",
  "text_406wdqh", "text_407rgml", "text_408ekxz", "text_409bfis", "text_410ntrj",
  "text_411ozsg", "text_412awsp", "text_413nmfu", "text_414zrqc", "text_415wftz",
  "text_416aaoo", "text_417ssbh", "text_418ffqz", "text_419cgqy", "text_420inil",
  "text_421kyai", "text_422beva", "text_423zfql", "text_424reea", "text_425sosz",
];

// The Concentration/Ritual/Material (C/R/M) checkboxes on each spell row are NOT listed
// here — like the page-1 proficiency boxes, fill-pdf.mjs pairs them to their row by
// position: the three checkboxes between the Range and Notes columns, left-to-right.

// Page 1 (index 0) "WEAPONS & DAMAGE" table: 6 rows x {name, atk bonus/DC, damage & type, notes}.
export const ATTACK_ROWS = [
  { name: "text_95mtme", atk: "text_101ohoi", dmg: "text_107qvwl", notes: "text_113tpwa" },
  { name: "text_96nzoa", atk: "text_102yibj", dmg: "text_108aybq", notes: "text_114lhuk" },
  { name: "text_97iydj", atk: "text_103rlae", dmg: "text_109slbn", notes: "text_115pcxn" },
  { name: "text_98wnad", atk: "text_104qwkw", dmg: "text_110lbdh", notes: "text_116sohv" },
  { name: "text_99bdzl", atk: "text_105gvuz", dmg: "text_111ubex", notes: "text_117fabc" },
  { name: "text_100zmbl", atk: "text_106vkdo", dmg: "text_112omg", notes: "text_118cokl" },
];

// Page 1 "CLASS FEATURES" box is visually split into two side-by-side textareas.
// We only fill the left column; the right stays free as visual overflow space.
export const CLASS_FEATURES_FIELD = "textarea_93szqe";
export const CLASS_FEATURES_OVERFLOW_FIELD = "textarea_94ci"; // unused by fill-pdf.mjs
export const SPECIES_TRAITS_FIELD = "textarea_91jawi";
export const FEATS_FIELD = "textarea_92aaks";

// Page 2 spellcasting header block, top-to-bottom order.
export const SPELL_MOD_FIELD = "text_270axdp";
export const SPELL_DC_FIELD = "text_271dmmw";
export const SPELL_ATTACK_FIELD = "text_272rsuk";

// Page 2 "COINS" row.
export const COIN = {
  cp: "text_265qztg", sp: "text_266ykte", ep: "text_267yykj", gp: "text_268lycv", pp: "text_269bzjf",
};

export const ALIGNMENT_FIELD = "text_275cexd";
export const BACKSTORY_FIELD = "textarea_274seuz";

export const LANGUAGES_FIELD = "textarea_259fnwq";

// Not yet populated by fill-pdf.mjs — no schema field for appearance/physical
// description exists in the character file format. Exported so a future pass
// can wire it without repeating the out/fields.json geometry hunt.
export const APPEARANCE_FIELD = "textarea_273pluw";

// Page 1 "EQUIPMENT TRAINING & PROFICIENCIES" box: armor training checkboxes
// (diamond-shaped, left-to-right Light/Medium/Heavy/Shields) + weapons/tools lists.
export const ARMOR_TRAINING = {
  light: "checkbox_78ywrl", medium: "checkbox_79gwxi", heavy: "checkbox_80xjpq", shields: "checkbox_81xqwc",
};
export const WEAPONS_FIELD = "textarea_89gsxf";
export const TOOLS_FIELD = "textarea_90mfnr";
