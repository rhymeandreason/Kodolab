/* What can be in a container. A container's `contents` is { substance: amount }, mL for liquids
 * and solids, µg for solutes, and its look follows from them: liquids of one blend group mix into
 * one layer, groups stack by density, tinted liquids colour their layer, solids with a `look` are
 * drawn as particles (props/particles.js). No THREE here, so node checkers load it.
 *
 *   SUBSTANCES.juice                          { phase, color, tint, opacity, density, blend, filterable, has }
 *   liquidML(contents)                        mL of liquid: what a level shows
 *   layers(contents)                          [{ blend, mL, subs, density }], bottom up
 *   layerColor(subs, { clear, depth })        a raw hex (linear) for liquid.setColor
 *   has(contents, 'salt')                     a property any substance present carries
 *   powderML(key, g) · scoopOf(contents, g)   a powder's grams as mL, and what a scoop of g takes
 *   'sucrose-0.4M'                            a solution named by solute and molarity (SOLUTES)
 *   amountOf(contents, 'salt', 'g')           how much of a substance or solute, in g, mg, mL, M or mM
 *   osmolarity(contents) · waterPotential(contents, °C)   osmol/L of the liquid, and its ψ in MPa
 *   TISSUES.potato                            a plant tissue's water relations, for rules.js's osmosis
 *   declare(list) · declared(key)             a generated spec's own substances, for this bench; whether one is
 *   mixed(name, recipe)                       a reagent prepped before the lab, its properties from its ingredients
 *   PROPERTIES                                every `has` a rule reads, and what it means
 *   pctOf(key, prop) · gramsOf(contents, prop)   how much of a property a substance carries, and grams present
 *   FOOD_TEST_STOPS                           the food tests' colour ramps (props/effects.js draws them; some
 *                                             reagents and products take their ends)
 *
 * Fields
 *   phase       'liquid' | 'solid' (suspended pieces) | 'solute' (dissolved, rides with its liquid)
 *   color       '#hex' as picked, or a number already raw (linear), as spec.js reads colours
 *   tint        how strongly it colours a mix (Beer-Lambert absorbance per unit depth); 0 or
 *               absent: clear, it dilutes and shows the vessel's own clear colour
 *   opacity     the layer's opacity where this is the most tinted thing in it (0.5)
 *   density     g/mL: what stacks under what
 *   blend       liquids that mix into one layer share a blend group
 *   filterable  passes a paper filter (liquids and solutes do; solids do not)
 *   has         properties a rule reads: 'detergent', 'salt', 'electron-transport'; an enzyme kind
 *               here is that enzyme with its kind's parameters
 *   pct         { property: g per 100 g } of what a `has` names, where a rule reads how much (the food
 *               tests): 1% starch, 10.9% protein. A solution's comes from its molarity; with neither,
 *               PCT's default
 *   digests     what amylase turns a starch-carrying liquid into, volume for volume
 *   enzyme      { kind, strength, Topt, Tm, pHopt, active }: the enzyme it carries (lab/enzymes.js
 *               ENZYMES, OWN): strength per gram relative to the kind's reference source, active its
 *               starting active fraction (canned juice: 0); the rest overrides the kind's own
 *   look        a particle preset (props/particles.js PRESETS) for a solid
 *   powder      a dry solid a scoop carries (verbs.js scoop); its density is its bulk density, so
 *               a scoop's grams and a balance's reading agree with the mL the ledger holds
 *   dna, lyses  µg of DNA a mL of it holds, and what it becomes once lysis has released it
 *   molar       { solute: mol/L } a solution carries (SOLUTES), read by osmolarity()
 *   dissolves   a powder that goes into solution in water: the SOLUTES key it becomes (rules.js dissolve)
 *   pH, declared   its pH (lab/enzymes.js pHOf reads it, until a pH rule: alkaline Benedict's and biuret
 *                  stop amylase), and a declared substance's
 *                  mark: student-defined, unchecked
 *   recipe, over   a prepped reagent's ingredients [{ of, mL | g }], and any solute past its solubility
 *                  that did not go in [{ solute, g }] */

export const SUBSTANCES = {
  water: { name: 'water', phase: 'liquid', color: 0xcfe3f5, density: 1.0, blend: 'aqueous', filterable: true },
  /* Blue dish soap, about 1.03 g/mL (dish detergents run 1.02-1.06). Untinted, so a buffer made
     with it stays clear; its raw colour gives the extraction buffer the pale blue it was drawn in. */
  'dish-soap': { name: 'dish soap', phase: 'liquid', color: 0x2ed9f5, density: 1.03, blend: 'aqueous', filterable: true, has: ['detergent'] },
  juice: { name: 'strawberry juice', phase: 'liquid', color: '#c8284a', tint: 1, opacity: 0.9, density: 1.04, blend: 'aqueous', filterable: true },
  // dna: µg per mL, an order of magnitude for the ledger, not a measured yield
  pulp: { name: 'strawberry pulp', phase: 'solid', color: '#c9304d', density: 1.05, filterable: false, look: 'pulp', dna: 30, lyses: 'debris' },
  debris: { name: 'lysed pulp', phase: 'solid', color: '#c9304d', density: 1.05, filterable: false, look: 'pulp' },
  /* Isopropanol is miscible with water. Poured gently down the side of the tube, cold, it floats on
     the denser salty filtrate and stays a layer for the minutes the protocol needs, because mixing
     across the boundary is slow diffusion; stirring would mix it. Its own blend group says that. */
  isopropanol: { name: 'isopropyl alcohol 91%', phase: 'liquid', color: 0xc9e3fb, opacity: 0.42, density: 0.79, blend: 'alcohol', filterable: true },
  dna: { name: 'DNA, dissolved', phase: 'solute', unit: 'µg', filterable: true },
  'dna-fibres': { name: 'DNA, precipitated', phase: 'solid', unit: 'µg', color: '#eef0f8', density: 1.7, filterable: false },

  /* DPIP (2,6-dichlorophenolindophenol) is blue oxidized, absorbing near 600 nm, and colourless
     once reduced; rules.js's dpip reduces it with electrons from lit chloroplasts. The two forms are
     the same solution, so they share a blend group and a density. */
  dpip: { name: 'DPIP solution', phase: 'liquid', color: '#2c4fc4', tint: 1, opacity: 0.85, density: 1.0, blend: 'aqueous', filterable: true },
  'dpip-reduced': { name: 'DPIP solution, reduced', phase: 'liquid', color: 0xd6e6f2, density: 1.0, blend: 'aqueous', filterable: true },
  /* Chloroplasts isolated from spinach, suspended in buffer. 'electron-transport' says their
     thylakoid membranes can pass electrons from water when lit. Boiling denatures the photosystems'
     proteins and turns some chlorophyll to olive pheophytin: the same suspension, no transport. */
  chloroplasts: { name: 'chloroplast suspension', phase: 'liquid', color: '#3d8a2c', tint: 0.8, opacity: 0.9, density: 1.02, blend: 'aqueous', filterable: true, has: ['electron-transport'] },
  'chloroplasts-boiled': { name: 'boiled chloroplast suspension', phase: 'liquid', color: '#6f7a34', tint: 0.8, opacity: 0.9, density: 1.02, blend: 'aqueous', filterable: true },

  /* 3% w/v hydrogen peroxide, the drugstore strength: 30 g/L over 34.01 g/mol is 0.88 mol/L
     (h2o2). rules.js's catalase decomposes it. */
  peroxide: { name: 'hydrogen peroxide 3%', phase: 'liquid', color: 0xd3e5f3, density: 1.01, blend: 'aqueous', filterable: true, h2o2: 0.88 },

  /* Powders, as a scoop carries them: density is bulk density (loose-poured, g/mL), so grams and
     the ledger's mL convert through it. Active dry yeast 0.8 (granules), table salt 1.2, cornstarch
     0.55, granulated sucrose 0.85, baking soda 1.0: food-engineering bulk density tables. Not
     dissolved: what lands in a liquid stays a solid in the ledger. Yeast cells carry catalase: dry
     yeast is the catalase rule's reference source (strength 1). */
  yeast: { name: 'dry yeast', phase: 'solid', powder: true, color: '#c9a25a', density: 0.8, filterable: false, enzyme: { kind: 'catalase' } },
  salt: { name: 'table salt', phase: 'solid', powder: true, color: '#f2f0ec', density: 1.2, filterable: false, dissolves: 'nacl' },
  // cornstarch is about 88% starch, the rest moisture (USDA FoodData Central, cornstarch)
  starch: { name: 'cornstarch', phase: 'solid', powder: true, color: '#f6f3ea', density: 0.55, filterable: false, has: ['starch'], pct: { starch: 88 } },
  sucrose: { name: 'sucrose crystals', phase: 'solid', powder: true, color: '#f7f5ef', density: 0.85, filterable: false, dissolves: 'sucrose' },
  'baking-soda': { name: 'baking soda', phase: 'solid', powder: true, color: '#f4f4f0', density: 1.0, filterable: false },

  /* Enzyme sources (lab/enzymes.js has each kind's parameters and what its reaction still lacks).
     Saliva, about 1.004 g/mL, carries salivary amylase. The supply-house amylase is fungal
     (Aspergillus oryzae), 1% w/v in water, with its own optimum. Pineapple juice, about 1.05 g/mL
     (12-14 °Brix), carries bromelain; canned juice has been heated in the can, so its bromelain starts
     denatured. Liquid rennet is calf chymosin in brine, about 1.1 g/mL; lactase drops are K. lactis
     beta-galactosidase in glycerol, about 1.15 g/mL. */
  saliva: { name: 'saliva', phase: 'liquid', color: '#eef0ec', opacity: 0.6, density: 1.004, blend: 'aqueous', filterable: true, enzyme: { kind: 'amylase' } },
  'amylase-solution': { name: 'amylase solution 1%', phase: 'liquid', color: 0xe4e8dc, density: 1.0, blend: 'aqueous', filterable: true, enzyme: { kind: 'amylase', Topt: 50, Tm: 62, pHopt: 5.5 } },
  'pineapple-juice': { name: 'fresh pineapple juice', phase: 'liquid', color: '#f0cc5a', tint: 0.4, opacity: 0.85, density: 1.05, blend: 'aqueous', filterable: true, enzyme: { kind: 'protease' } },
  'pineapple-juice-canned': { name: 'canned pineapple juice', phase: 'liquid', color: '#eec85a', tint: 0.4, opacity: 0.85, density: 1.05, blend: 'aqueous', filterable: true, enzyme: { kind: 'protease', active: 0 } },
  rennet: { name: 'liquid rennet', phase: 'liquid', color: '#e6d6b0', tint: 0.2, density: 1.1, blend: 'aqueous', filterable: true, enzyme: { kind: 'chymosin' } },
  'lactase-drops': { name: 'lactase drops', phase: 'liquid', color: '#efe3bf', tint: 0.2, density: 1.15, blend: 'aqueous', filterable: true, enzyme: { kind: 'lactase' } },

  /* Food-test samples. pct is g per 100 g of what rules.js's food tests read. Starch solution is
     cooked (gelatinised) cornstarch, slightly opalescent; amylase digests it to maltose (digests).
     Reducing sugar is counted as glucose: maltose reduces copper at 0.64 of glucose's mass and lactose
     at 0.74 (Fehling's tables: 10 mL of Fehling's solution takes 50 mg glucose, 78 mg maltose,
     68 mg lactose), so 1% starch digested, 1.06% maltose with the water hydrolysis adds, is 0.68%.
     Sucrose is not reducing. Egg white: 10.9% protein and 0.7% free glucose (USDA FoodData Central,
     egg white, raw), the glucose dried egg white is desugared of. Whole milk: 3.2% protein, 3.3% fat
     as an emulsion (an aqueous liquid that has lipid), 5.0% lactose (USDA FoodData Central, whole
     milk 3.25%). Vegetable oil: 0.92 g/mL, immiscible, so it floats as its own layer (blend oil). */
  'starch-solution': { name: '1% starch solution', phase: 'liquid', color: '#e9ece8', opacity: 0.55, density: 1.004, blend: 'aqueous', filterable: true, has: ['starch'], pct: { starch: 1 }, digests: 'maltose-solution' },
  'maltose-solution': { name: 'digested starch (maltose)', phase: 'liquid', color: 0xd6e6f2, density: 1.004, blend: 'aqueous', filterable: true, has: ['reducing-sugar'], pct: { 'reducing-sugar': 0.68 } },
  'glucose-solution': { name: '1% glucose solution', phase: 'liquid', color: 0xd3e5f3, density: 1.004, blend: 'aqueous', filterable: true, has: ['reducing-sugar'], pct: { 'reducing-sugar': 1 } },
  'egg-white': { name: 'egg white', phase: 'liquid', color: '#f1eed6', opacity: 0.6, density: 1.035, blend: 'aqueous', filterable: true, has: ['protein', 'reducing-sugar'], pct: { protein: 10.9, 'reducing-sugar': 0.7 } },
  milk: { name: 'whole milk', phase: 'liquid', color: '#f7f5ee', opacity: 0.97, density: 1.03, blend: 'aqueous', filterable: true, has: ['protein', 'lipid', 'reducing-sugar'], pct: { protein: 3.2, lipid: 3.3, 'reducing-sugar': 3.7 } },
  'vegetable-oil': { name: 'vegetable oil', phase: 'liquid', color: '#e8c650', tint: 0.08, opacity: 0.7, density: 0.92, blend: 'oil', filterable: true, has: ['lipid'], pct: { lipid: 100 } },

  /* Food-test reagents, each with the property its test reads, and what it turns into (rules.js).
     A test's negative is the reagent's own colour diluted into the sample, so its tint is set for a
     few drops or an equal volume in a test tube to read as the textbook colour. The coloured products
     keep their reagent's volume and density, so a test conserves mass.
     Lugol's: 1% iodine in 2% potassium iodide, dark brown, amber when dropped into a sample. The
     starch-iodine complex absorbs far more strongly than free iodine, so a few drops' worth of it
     turns a tube blue-black.
     Benedict's: 17.3 g/L copper(II) sulfate in sodium carbonate and citrate, pH about 10.5, blue.
     Heated with a reducing sugar the copper falls out as copper(I) oxide: fine yellow-orange grains
     that make the blue look green, then yellow, then orange; brick red where the sugar is in excess
     and the grains grow. The grains are drawn as a suspension, not settled.
     Biuret: copper(II) in sodium hydroxide, pH about 13, pale blue; peptide bonds take the copper
     into a violet complex.
     Sudan III: a red lipid dye in alcohol. In water it has nothing to dissolve in and disperses as a
     pale red haze; with an oil layer it moves into the oil and stains it red; with fat emulsified in
     the sample (milk) it stains the droplets and the whole tube reads orange-red. */
  lugol: { name: "Lugol's iodine", phase: 'liquid', color: '#9a4f12', tint: 2, opacity: 0.85, density: 1.02, blend: 'aqueous', filterable: true, has: ['iodine'] },
  'starch-iodine': { name: 'starch-iodine complex', phase: 'liquid', color: '#2a2f8a', tint: 30, opacity: 0.95, density: 1.02, blend: 'aqueous', filterable: true },
  benedicts: { name: "Benedict's reagent", phase: 'liquid', color: '#1268c8', tint: 0.8, opacity: 0.8, density: 1.05, blend: 'aqueous', filterable: true, has: ['benedicts'], pH: 10.5 },
  'benedicts-reduced': { name: "Benedict's reagent, copper reduced", phase: 'liquid', color: '#d9861a', tint: 0.8, opacity: 0.9, density: 1.05, blend: 'aqueous', filterable: true },
  'benedicts-red': { name: "Benedict's reagent, brick-red precipitate", phase: 'liquid', color: '#8c2c14', tint: 0.8, opacity: 0.95, density: 1.05, blend: 'aqueous', filterable: true },
  biuret: { name: 'biuret reagent', phase: 'liquid', color: '#5b9de0', tint: 0.6, opacity: 0.66, density: 1.04, blend: 'aqueous', filterable: true, has: ['biuret'], pH: 13 },
  'biuret-violet': { name: 'biuret reagent, violet (protein)', phase: 'liquid', color: '#5a2096', tint: 0.6, opacity: 0.75, density: 1.04, blend: 'aqueous', filterable: true },
  sudan: { name: 'Sudan III stain', phase: 'liquid', color: '#c81e1e', tint: 0.4, opacity: 0.6, density: 0.87, blend: 'aqueous', filterable: true, has: ['sudan'] },
  'sudan-oil': { name: 'Sudan III, dissolved in the oil', phase: 'liquid', color: '#b01010', tint: 1.5, opacity: 0.9, density: 0.87, blend: 'oil', filterable: true },
  'sudan-fat': { name: 'Sudan III, staining fat droplets', phase: 'liquid', color: '#d8401c', tint: 2, opacity: 0.9, density: 0.87, blend: 'aqueous', filterable: true },
};

/* The food tests' colour ramps, as picked: [at, '#hex', cloud] from reagent (0) to strongest positive
   (1). props/effects.js draws a tube along one by hand (makeFoodTest); a spec's tube gets its colour
   from the reagents and products above: Benedict's and biuret take these ends. */
export const FOOD_TEST_STOPS = {
  benedict: { opacity: 0.78, cloudColor: '#8c2c14', stops: [[0, '#1268c8', 0], [0.25, '#4e8a2c', 0.35], [0.5, '#c9a417', 0.55], [0.75, '#d0661a', 0.75], [1, '#8c2c14', 0.95]] },
  iodine: { opacity: 0.6, cloudColor: '#12132a', stops: [[0, '#d4922a', 0], [0.3, '#84482a', 0.2], [0.6, '#352466', 0.55], [1, '#14162e', 0.95]] },
  biuret: { opacity: 0.66, cloudColor: '#4a1a80', stops: [[0, '#5b9de0', 0], [0.35, '#8a86d6', 0.04], [0.65, '#8550c0', 0.12], [1, '#5a2096', 0.25]] },
};

/** mL of a powder in g grams, through its bulk density. */
export const powderML = (key, g) => g / substance(key).density;
/** Grams of `amount` of substance k on a balance: mL x density, a µg amount as µg, a solute
 *  nothing (its solution's density already carries it). */
export function grams(k, amount) {
  const s = substance(k);
  if (!(amount > 0) || s.phase === 'solute') return 0;
  return s.unit === 'µg' ? amount * 1e-6 : amount * s.density;
}
/** What a scoop of g grams takes from a source's contents: { key: mL } of its most plentiful powder,
 *  no more than it holds; {} if it holds none. */
export function scoopOf(contents, g) {
  const [key, has] = Object.entries(contents || {}).filter(([k, v]) => v > 0 && substance(k).powder).sort((a, b) => b[1] - a[1])[0] || [];
  return key ? { [key]: Math.min(has, powderML(key, g)) } : {};
}

/* Solutions by molarity: a key '<solute>-<M>M' ('sucrose-0.4M', 'nacl-0.15M') names a clear aqueous
   solution of that solute, so a spec writes any concentration without a table row per molarity.
   i: the van 't Hoff factor (ions per formula unit, less ion pairing: NaCl measures about 1.8-1.9
   at these strengths). density: g/mL gained per mol/L over water (sucrose 1.0 M is 1.13 g/mL, NaCl
   1.0 M 1.04 g/mL, CRC Handbook concentrative-property tables). sat: solubility at 20-25 °C in mol
   per kg of water (NaCl 360 g/kg, sucrose 2000 g/kg, glucose 909 g/kg; CRC). has: what its solution
   carries for the rules (Na⁺ for precipitation and lysis buffers; glucose, a reducing sugar). */
export const SOLUTES = {
  sucrose: { name: 'sucrose', i: 1, mw: 342.3, density: 0.13, sat: 5.84 },
  glucose: { name: 'glucose', i: 1, mw: 180.2, density: 0.066, sat: 5.04, has: ['reducing-sugar'] },
  nacl: { name: 'NaCl', i: 1.85, mw: 58.44, density: 0.04, sat: 6.16, has: ['salt'] },
};
/** The key of a solution of solute at M mol/L, to six figures: few enough that keys made along a
 *  dissolve repeat, enough that the rounding moves a balance reading by well under a milligram. */
export const solutionKey = (solute, M) => { const r = +(+M).toPrecision(6); return `${solute}-${r < 1e-6 ? 0 : r}M`; };
const SOLUTION = /^([a-z]+)-(\d*\.?\d+)M$/;
/** mol/L of n mol of solute in g grams of its solution: V = g / (0.998 + a M) mL solved for M. */
export const molarityOf = (solute, n, g) => (998 * n) / (g - 1000 * n * SOLUTES[solute].density);
const solutions = new Map();
function solution(key) {
  const m = SOLUTION.exec(key);
  if (!m || !SOLUTES[m[1]]) return null;
  if (!solutions.has(key)) {
    const S = SOLUTES[m[1]], M = +m[2];
    solutions.set(key, { name: `${M} M ${S.name}`, phase: 'liquid', color: SUBSTANCES.water.color, density: 0.998 + S.density * M, blend: 'aqueous', filterable: true, molar: { [m[1]]: M }, ...(S.has ? { has: S.has } : {}) });
  }
  return solutions.get(key);
}

export const substance = (key) => {
  const s = SUBSTANCES[key] || DECLARED.get(key) || solution(key);
  if (!s) throw new Error(`substances: no substance '${key}'`);
  return s;
};

/* ---------- declared substances ---------- */

/** Every property a rule reads in `has`, and what carries it. A declared substance may claim any of
 *  these; one outside the list is carried but no rule reads it. */
export const PROPERTIES = {
  detergent: 'dissolves lipid membranes (lysis, with salt)',
  salt: 'Na⁺ in solution (lysis buffer; DNA precipitation)',
  catalase: 'the enzyme that splits hydrogen peroxide (catalase foam), or enzyme: { kind: catalase } for a source with its own strength or optimum',
  amylase: 'the enzyme that digests starch to maltose (the amylase rule), which the iodine and Benedict\'s tests then read',
  chymosin: 'rennet\'s enzyme, which clots milk (data only: no library rule shows it yet)',
  protease: 'an enzyme that digests protein, as bromelain digests gelatin (data only: no library rule shows it yet)',
  lactase: 'the enzyme that splits lactose (data only: no library rule shows it yet)',
  'electron-transport': 'thylakoids that pass electrons when lit (DPIP)',
  starch: 'starch, which iodine turns blue-black and amylase digests to maltose; pct: { starch } its % (1)',
  'reducing-sugar': 'a reducing sugar (glucose, maltose, lactose; not sucrose), which turns Benedict\'s green to brick red when heated; pct its % as glucose (1)',
  protein: 'protein, which turns biuret violet; pct its % (1)',
  lipid: 'fat or oil, which Sudan III stains red: a liquid with its own blend group (an oil) floats as a red layer, an aqueous one (an emulsion like milk) turns orange-red',
  iodine: 'Lugol\'s iodine: the starch test',
  benedicts: 'Benedict\'s reagent: the reducing-sugar test, heated',
  biuret: 'biuret reagent: the protein test',
  sudan: 'Sudan III: the lipid test',
};
/* How much of a property a substance carries where it says no pct: a typical class sample. */
export const PCT = { starch: 1, 'reducing-sugar': 1, protein: 1, lipid: 100 };
function pctIn(s, prop) {
  if (!s || !(s.has || []).includes(prop)) return 0;
  if (s.pct && Number.isFinite(s.pct[prop])) return s.pct[prop];
  const molar = Object.entries(s.molar || {}).reduce((a, [sol, M]) => a + ((SOLUTES[sol]?.has || []).includes(prop) ? (M * SOLUTES[sol].mw) / 10 / (s.density || 1) : 0), 0);
  return molar || PCT[prop] || 0;
}
/** g per 100 g of prop in substance key: its pct, else from a solution's molarity, else PCT's; 0 if it has none. */
export const pctOf = (key, prop) => pctIn(substance(key), prop);
/** Grams of prop present in contents, its positive entries. */
export const gramsOf = (contents, prop) => amounts(contents).reduce((a, [k, v]) => a + (grams(k, v) * pctOf(k, prop)) / 100, 0);
export const PHASES = ['liquid', 'solid', 'powder'];

/* A generated spec's own substances (schema.js checks them): { id, name, phase: liquid | solid |
   powder, color, density, pH, has, enzyme, blend, tint }, or { id, name, recipe } (mixed, below). One bench at a time, so declare() replaces the
   last bench's. A declared liquid is aqueous unless it names another blend group, and tints its
   layer by `tint` (0 clear … 1 strong, default 0.5); a powder is a scoopable solid whose density is
   its bulk density. Marked declared: a claim the library did not check. Declared in order, so a
   recipe may use a substance declared before it. */
const DECLARED = new Map();
export function declare(list = []) {
  DECLARED.clear();
  for (const d of list || []) {
    if (!d || !d.id || SUBSTANCES[d.id]) continue;
    if (Array.isArray(d.recipe)) { const m = mixed(d.name || d.id, d.recipe); if (m.sub) DECLARED.set(d.id, m.sub); continue; }
    const liquid = d.phase === 'liquid', tint = liquid ? clamp01(d.tint ?? 0.5) : 0;
    DECLARED.set(d.id, {
      name: d.name || d.id, phase: liquid ? 'liquid' : 'solid', ...(d.phase === 'powder' ? { powder: true } : {}),
      color: d.color || '#e8e8e8', ...(tint ? { tint, opacity: 0.6 + 0.3 * tint } : {}), density: d.density > 0 ? d.density : 1,
      ...(liquid ? { blend: d.blend || 'aqueous' } : {}), filterable: liquid,
      ...(Array.isArray(d.has) && d.has.length ? { has: d.has.slice() } : {}), ...(d.pH != null ? { pH: d.pH } : {}),
      ...(d.enzyme && typeof d.enzyme.kind === 'string' ? { enzyme: { ...d.enzyme } } : {}), declared: true,
    });
  }
  return [...DECLARED.keys()];
}
export const declared = (key) => DECLARED.has(key);
const clamp01 = (x) => Math.min(1, Math.max(0, +x || 0));

/* ---------- recipes: reagents prepped before the lab ---------- */

/* A reagent made up before the lab (the extraction buffer, a salt solution) is its recipe, and its
   properties follow from what went in, so a student's buffer with no salt lyses nothing.
   recipe: [{ of, mL | g }]: a liquid substance in mL; a powder that dissolves, or a SOLUTES key
   (the pure solute), in g.
   - Powders dissolve into the recipe's water as rules.js dissolve does on the bench: each solute
     takes a share of the water by its moles, joins any solution of itself among the ingredients,
     and makes molarityOf()'s mol per litre of solution, up to its solubility (sat). What would not
     dissolve is left out and listed in `over`. So grams in a recipe give the molarity and
     osmolarity the same grams scooped into the same liquids would.
   - Liquids add by volume, as osmolarity() treats a mix: molarities, h2o2 and mass are summed and
     divided by the total volume, so density is mass over volume.
   - has: every ingredient's and every dissolved solute's, and pct of each by mass. blend: the most plentiful liquid's.
   - enzyme: the first enzyme-carrying ingredient's, its strength diluted by mass into the reagent
     (lab/enzymes.js reads strength per gram); a second kind is dropped.
   - Colour: clear ingredients mix by volume, as layerColor mixes clear liquids; tinted ones combine
     into one colour and tint by Beer-Lambert, so the reagent colours a mix as its ingredients would.
   - pH is not derived. A mix's pH is no volume average (pH is logarithmic, and a pH buffer's is
     set by a weak acid and its conjugate base, Henderson-Hasselbalch), and nothing here models
     acids, bases or pKa yet, so a pH buffer cannot be a recipe until the pH rule brings them.
   - declared: when any ingredient is; a recipe of library substances is the library's own claim.
   → { sub, problems }: sub null when no liquid is left to make it of. */
export function mixed(name, recipe) {
  const problems = [], over = [], liquids = [], want = new Map();   // [[key, mL]]; solute → mol
  let declared = false;
  for (const r of recipe || []) {
    const key = r && r.of, s = typeof key === 'string' ? SUBSTANCES[key] || DECLARED.get(key) || solution(key) : null;
    const sol = s ? s.dissolves : SOLUTES[key] ? key : null;
    if (s?.declared) declared = true;
    if (s && s.phase === 'liquid' && r.mL > 0) liquids.push([key, r.mL]);
    else if (sol && r.g > 0) want.set(sol, (want.get(sol) || 0) + r.g / SOLUTES[sol].mw);
    else problems.push(`${key}: ${!s && !sol ? 'no such substance or solute' : 'a liquid in mL, or a powder that dissolves in g'}`);
  }
  const water = want.size ? liquids.reduce((a, [k, v]) => a + (k === 'water' ? v : 0), 0) : 0;
  const nAll = [...want.values()].reduce((a, n) => a + n, 0), joined = new Set(), parts = [];   // [{ s, mL }]
  for (const [sol, nP] of want) {
    const S = SOLUTES[sol], W = (water * nP) / nAll;
    let n = 0, g = W, kg = W / 1000;
    for (const [k, v] of liquids) {
      const m = SOLUTION.exec(k);
      if (!m || m[1] !== sol) continue;
      const ni = (v * +m[2]) / 1000, gi = v * solution(k).density;
      n += ni; g += gi; kg += (gi - ni * S.mw) / 1000;
      joined.add(k);
    }
    const nAdd = Math.min(nP, Math.max(0, S.sat * kg - n));
    if (nP - nAdd > 1e-9) over.push({ solute: sol, g: (nP - nAdd) * S.mw });
    n += nAdd; g += nAdd * S.mw;
    if (!(n > 0)) continue;
    const M = molarityOf(sol, n, g), mL = (1000 * n) / M;
    parts.push({ mL, s: { color: SUBSTANCES.water.color, density: g / mL, blend: 'aqueous', molar: { [sol]: M }, ...(S.has ? { has: S.has } : {}) } });
  }
  for (const [k, v] of liquids) if (!joined.has(k) && !(k === 'water' && water)) parts.push({ mL: v, s: substance(k) });
  const L = parts.reduce((a, p) => a + p.mL, 0);
  if (!(L > 0)) return { sub: null, problems: [...problems, 'a recipe needs a liquid to make it of'] };
  const sum = (f) => parts.reduce((a, p) => a + p.mL * f(p.s), 0) / L;
  const molar = {};
  for (const p of parts) for (const [k, M] of Object.entries(p.s.molar || {})) molar[k] = (molar[k] || 0) + (p.mL * M) / L;
  const has = [...new Set(parts.flatMap((p) => p.s.has || []))], h2o2 = sum((s) => s.h2o2 || 0);
  const mass = parts.reduce((a, p) => a + p.mL * p.s.density, 0);
  const pct = Object.fromEntries(has.filter((h) => PCT[h] != null).map((h) => [h, (100 * parts.reduce((a, p) => a + (p.mL * p.s.density * pctIn(p.s, h)) / 100, 0)) / mass]));
  const carriers = parts.filter((p) => p.s.enzyme), kindOf = carriers[0]?.s.enzyme.kind;
  const enzyme = kindOf ? { ...carriers[0].s.enzyme, strength: carriers.filter((p) => p.s.enzyme.kind === kindOf).reduce((a, p) => a + p.mL * p.s.density * (p.s.enzyme.strength ?? 1), 0) / (L * sum((s) => s.density)) } : null;
  const tinted = parts.filter((p) => p.s.tint).sort((a, b) => b.s.tint - a.s.tint);
  let color, tint = 0;
  if (!tinted.length) {
    const mix = [0, 0, 0];
    for (const p of parts) linear(p.s.color).forEach((c, i) => { mix[i] += (c * p.mL) / L; });
    color = toHex(mix);
  } else {
    // Π cᵢ^(fᵢ tᵢ) = c^t, with t = Σ fᵢ tᵢ: one colour and tint absorbing as the ingredients do
    const ln = [0, 0, 0];
    for (const p of tinted) { const e = (p.mL / L) * p.s.tint; tint += e; linear(p.s.color).forEach((c, i) => { ln[i] += e * Math.log(Math.max(c, 1e-4)); }); }
    color = toHex(ln.map((x) => Math.exp(x / tint)));
  }
  const sub = {
    name, phase: 'liquid', color, ...(tint ? { tint, opacity: tinted[0].s.opacity ?? 0.5 } : {}), density: sum((s) => s.density),
    blend: parts.slice().sort((a, b) => b.mL - a.mL)[0].s.blend || 'aqueous', filterable: true,
    ...(Object.keys(molar).length ? { molar } : {}), ...(h2o2 ? { h2o2 } : {}), ...(has.length ? { has } : {}), ...(Object.keys(pct).length ? { pct } : {}), ...(enzyme ? { enzyme } : {}),
    recipe: recipe.map((r) => ({ ...r })), ...(over.length ? { over } : {}), ...(declared ? { declared: true } : {}),
  };
  return { sub, problems };
}

/* ---------- water potential ---------- */

export const ROOM_C = 22;           // the room a bench lab stands in, °C
const R_MPA = 0.008314;             // gas constant, L·MPa/(mol·K)

/** Osmol per litre of a container's liquid: each solution's molarity times its solute's i, diluted
 *  by every other liquid in the mix (water carries none). */
export function osmolarity(contents) {
  let L = 0, osm = 0;
  for (const [k, v] of amounts(contents)) {
    const s = substance(k);
    if (s.phase !== 'liquid') continue;
    L += v;
    for (const [sol, M] of Object.entries(s.molar || {})) osm += (v * M * SOLUTES[sol].i);
  }
  return L > 0 ? osm / L : 0;
}

/** A liquid's water potential in MPa: its osmotic potential ψs = -iCRT (van 't Hoff, ideal; open
 *  to the air, so no pressure term). 0 for pure water, about -0.74 for 0.3 M sucrose at 22 °C. */
export const waterPotential = (contents, tempC = ROOM_C) => -osmolarity(contents) * R_MPA * (tempC + 273.15);

/* Plant tissues' water relations, a Höfler model the osmosis rule solves. Fresh tissue holds `water`
   of its mass as water; `inactive` of that water (walls, intercellular space, the protoplasts'
   non-osmotic volume: 0.2-0.4 in Boyle-van 't Hoff plots of plant tissue) does not follow the
   gradient. Cell sap starts at osmotic potential psiS and turgor psiP (MPa); eps is the wall's bulk
   elastic modulus at that turgor, and turgor falls exponentially as the cells lose water, since a
   relaxing wall softens. tau: seconds for a core 1 cm across to make 63% of its change, scaling with
   diameter² (water moves by diffusion through the tissue).
   potato: ψw = psiS + psiP = -0.75 MPa, which ideal van 't Hoff matches with 0.31 M sucrose at 22 °C,
   inside the 0.25-0.35 M where class core series cross zero. Stored tubers measure -0.5 to -0.6 MPa
   after five to seven weeks (Am. Potato J., doi:10.1007/BF02852927) and fall further in storage, so
   supermarket tubers sit lower. With these constants a core at equilibrium gains about 14% in water
   and loses about 32% in 1.0 M, the spread class data show after a long soak.
   Tuber flesh is about 79% water and 1.08 g/mL (USDA FoodData Central, raw potato flesh; specific
   gravity 1.06-1.10 by cultivar). tau: protocols soak cores at least 90 min and find most of the
   change within the first one or two hours (S. Saupe, CSB/SJU plant physiology lab, gravimetric
   water potential), so 35 min for a 1 cm core.
   Tm: heat kills the cells by breaking their membranes, first order on the law lab/enzymes.js gives
   denaturation, so Tm is the °C at which ten minutes leave half the cells intact. Plant membranes
   leak as they pass 50-60 °C (the beetroot pigment-leakage class lab; electrolyte leakage from heated
   tuber discs), so 55: a core in boiling water is dead within a minute of reaching it, one at 40 °C
   for an hour is unharmed. */
export const TISSUES = {
  potato: { name: 'potato tuber', density: 1.08, water: 0.79, inactive: 0.35, psiS: -0.95, psiP: 0.2, eps: 1.5, tau: 35 * 60, Tm: 55 },
};

const amounts = (contents) => Object.entries(contents || {}).filter(([, v]) => v > 1e-9);

export const liquidML = (contents) => amounts(contents).reduce((a, [k, v]) => a + (substance(k).phase === 'liquid' ? v : 0), 0);

/** The SOLUTES key `of` names: itself, or the solute a powder dissolves into ('salt' → 'nacl'). */
export const soluteOf = (of) => (SOLUTES[of] ? of : (SUBSTANCES[of] || DECLARED.get(of))?.dissolves || null);
/** Units amountOf answers in: a solute's, and any other substance's. */
export const AMOUNT_UNITS = { solute: ['g', 'mg', 'M', 'mM'], other: ['mL', 'g', 'mg'] };
/** How much of `of` contents hold, in unit (a spec table column's `of`). A solute counts dissolved and
 *  still powder in g or mg, and only dissolved in M or mM, per litre of the liquid; any other
 *  substance its own amount in mL, or its mass. */
export function amountOf(contents, of, unit) {
  const sol = soluteOf(of), k = unit === 'mg' || unit === 'mM' ? 1000 : 1;
  if (sol) {
    let L = 0, dissolved = 0, powder = 0;
    for (const [key, v] of amounts(contents)) {
      const s = substance(key);
      if (s.phase === 'liquid') L += v;
      if (s.molar?.[sol]) dissolved += (v / 1000) * s.molar[sol];
      if (s.dissolves === sol) powder += grams(key, v) / SOLUTES[sol].mw;
    }
    if (unit === 'M' || unit === 'mM') return L > 0 ? (dissolved / (L / 1000)) * k : 0;
    return (dissolved + powder) * SOLUTES[sol].mw * k;
  }
  const v = amounts(contents).reduce((a, [key, x]) => a + (key === of ? x : 0), 0);
  return unit === 'mL' ? v : grams(of, v) * k;
}

export const has = (contents, prop) => amounts(contents).some(([k]) => { const s = substance(k); return (s.has || []).includes(prop) || s.enzyme?.kind === prop; });

/** Liquid layers, densest first. A solute stays with the layer of its blend (aqueous, unless it says). */
export function layers(contents) {
  const by = new Map();
  for (const [k, v] of amounts(contents)) {
    const s = substance(k);
    if (s.phase !== 'liquid') continue;
    const L = by.get(s.blend) || { blend: s.blend, mL: 0, subs: {}, mass: 0 };
    L.mL += v; L.mass += v * s.density; L.subs[k] = v;
    by.set(s.blend, L);
  }
  for (const [k, v] of amounts(contents)) {
    const s = substance(k);
    if (s.phase === 'solute') { const L = by.get(s.blend || 'aqueous'); if (L) L.subs[k] = v; }
  }
  return [...by.values()].map((L) => ({ ...L, density: L.mass / L.mL })).sort((a, b) => b.density - a.density);
}

/* colour arithmetic in linear light, on 0..1 channels */
const fromSRGB = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
export function linear(color) {
  if (typeof color === 'number') return [(color >> 16) & 255, (color >> 8) & 255, color & 255].map((c) => c / 255);
  const h = color.replace('#', '');
  return [0, 2, 4].map((i) => fromSRGB(parseInt(h.slice(i, i + 2), 16) / 255));
}
export const toHex = ([r, g, b]) => [r, g, b].reduce((a, c) => (a << 8) | Math.round(Math.min(1, Math.max(0, c)) * 255), 0);

/** A layer's colour. Tinted substances absorb by Beer-Lambert: each channel transmits
 *  colour^(fraction × tint × depth), so a dye diluted into clear buffer fades toward the clear
 *  colour, and a deeper vessel reads darker. Clear ones show `clear` (the vessel's own colour for a
 *  clear liquid) or, with none, their own, mixed by volume. */
export function layerColor(subs, { clear = null, depth = 1 } = {}) {
  const liq = amounts(subs).filter(([k]) => substance(k).phase === 'liquid');
  const total = liq.reduce((a, [, v]) => a + v, 0);
  if (!total) return clear != null ? clear : toHex(linear(0xcfe3f5));
  const tinted = liq.filter(([k]) => substance(k).tint);
  if (!tinted.length) {
    if (clear != null) return clear;
    const mix = [0, 0, 0];
    for (const [k, v] of liq) linear(substance(k).color).forEach((c, i) => { mix[i] += (c * v) / total; });
    return toHex(mix);
  }
  const out = [1, 1, 1];
  for (const [k, v] of tinted) {
    const s = substance(k), e = (v / total) * s.tint * depth;
    linear(s.color).forEach((c, i) => { out[i] *= Math.max(c, 1e-4) ** e; });
  }
  return toHex(out);
}

/** The opacity a layer is drawn at: its most tinted substance's, else the most plentiful's. */
export function layerOpacity(subs) {
  const liq = amounts(subs).filter(([k]) => substance(k).phase === 'liquid');
  if (!liq.length) return 0.5;
  liq.sort((a, b) => (substance(b[0]).tint || 0) - (substance(a[0]).tint || 0) || b[1] - a[1]);
  return substance(liq[0][0]).opacity ?? 0.5;
}

/** What crosses a filter: everything filterable. */
export const passes = (key) => !!substance(key).filterable;

/* Reagents the library preps by recipe (mixed). The extraction buffer is the usual classroom
   strawberry-DNA mix: about 10% dish soap and a quarter teaspoon (1.5 g) of table salt in 100 mL. */
const PRESETS = {
  'extraction-buffer': { name: 'extraction buffer', recipe: [{ of: 'water', mL: 90 }, { of: 'dish-soap', mL: 10 }, { of: 'salt', g: 1.5 }] },
};
for (const [k, p] of Object.entries(PRESETS)) {
  const { sub, problems } = mixed(p.name, p.recipe);
  if (!sub || problems.length || sub.over) throw new Error(`substances: preset '${k}' does not mix: ${problems.join('; ') || 'over solubility'}`);
  SUBSTANCES[k] = sub;
}
