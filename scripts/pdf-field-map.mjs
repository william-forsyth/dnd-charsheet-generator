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
