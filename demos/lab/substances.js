/* What can be in a container. A container's `contents` is { substance: amount }, mL for liquids
 * and solids, µg for solutes, and its look follows from them: liquids of one blend group mix into
 * one layer, groups stack by density, tinted liquids colour their layer, solids with a `look` are
 * drawn as particles (props/particles.js). No THREE here, so node checkers load it.
 *
 *   SUBSTANCES.juice                          { phase, color, tint, opacity, density, blend, filterable, has }
 *   liquidML(contents)                        mL of liquid: what a level shows
 *   layers(contents)                          [{ blend, mL, subs, density }], bottom up
 *   layerColor(subs, { clear, depth })        a raw hex (linear) for liquid.setColor
 *   cloudOf(contents, { mixed, depth })       { k, color } for liquid.setCloud, or null: how cloudy cells make it
 *   streamColor(contents)                     layerColor with that cloud in it: what pours out
 *   has(contents, 'salt')                     a property any substance present carries
 *   powderML(key, g) · scoopOf(contents, g)   a powder's grams as mL, and what a scoop of g takes
 *   'sucrose-0.4M'                            a solution named by solute and molarity (SOLUTES)
 *   amountOf(contents, 'salt', 'g')           how much of a substance or solute, in g, mg, mL, M or mM
 *   osmolarity(contents) · waterPotential(contents, °C)   osmol/L of the liquid, and its ψ in MPa
 *   'buffer-pH4' · 'hcl-0.1M'                 a pH buffer named by its pH; an acid or a base is a solution too
 *   pHOf(contents) · readPH(contents)         the pH of what is dissolved, or null where nothing states an acid
 *                                             or a base; what a meter shows (plain water 7)
 *   settle(contents)                          acid-base equilibrium with its powders in and spare CO2 gone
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
 *   clouds      { color, share }: it hangs in water and scatters light, so the liquid turns toward color
 *               and opaque with how much is in it (cloudOf); share: g of it in a g (1)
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
 *   pH, acids      a liquid's pH, and mol/L of each weak acid system in it (lab/acids.js SYSTEMS), which is
 *                  how hard it is to move: its strong ions are solved from the two. A pH alone is unbuffered
 *   ions           mol/L of { sid, acetate, ... } given outright; per mol for a SOLUTES entry or a solute
 *   indicator      [[pH, '#hex', strength]]: its colour by the pH of what it is in (strength 0..1 of its tint)
 *   mw, mol        a solute counted in mmol: g/mol, and mol of each SOLUTES entry a mol of it adds. Negative
 *                  for what has left a solution that keeps its own key (CO2 given off, sugar used up)
 *   cells          { kind, ... }: a second enzyme, or living cells' whole pathway (yeast ferments, and has catalase)
 *   h2o2, vitC     mmol of hydrogen peroxide, or of vitamin C, in a mL
 *   oxidant        { mmol, to }: a dye vitamin C reduces, mmol of it in a mL, and what it becomes
 *   salts          mol/L of a juice's own cations (mostly potassium), which shield DNA as added salt does
 *   sets           { solid, liquid, share }: what heat, acid or alcohol turns a protein into, share by mass solid
 *   adds           { property: g } a mmol of a solute adds, for one that changes what a solution is made of and
 *                  not its mass (mw 0): sugars split in place
 *   gel            true: it has set and does not pour
 *   declared       a declared substance's mark: student-defined, unchecked
 *   recipe, over   a prepped reagent's ingredients [{ of, mL | g }], and any solute past its solubility
 *                  that did not go in [{ solute, g }] */

import { solvePH, sidFor, neutralised, ventedAt, co2Share, chargeOf, PH_COLORS } from './acids.js';

/* What each of these liquids turns into carries the same acids, so a colour test moves no pH. */
const BENEDICTS = { pH: 10.5, acids: { carbonate: 0.94, citrate: 0.59 } }, BIURET = { pH: 13 };
// citric and malic acid counted as citric; sugars as USDA FoodData Central gives them, per litre
const PINEAPPLE = { pH: 3.5, acids: { citrate: 0.05 }, molar: { sucrose: 0.18, glucose: 0.1, fructose: 0.12 }, has: ['reducing-sugar'] };
/* Milk's protein clumps with its fat into curd, about 15% of its mass, and leaves the lactose in the whey. */
export const CLOT = { solid: 'curd', liquid: 'whey', share: 0.15, casein: 2.6 };

export const SUBSTANCES = {
  water: { name: 'water', phase: 'liquid', color: 0xcfe3f5, density: 1.0, blend: 'aqueous', filterable: true },
  /* Blue dish soap, about 1.03 g/mL (dish detergents run 1.02-1.06). Untinted, so a buffer made
     with it stays clear; its raw colour gives the extraction buffer the pale blue it was drawn in. */
  'dish-soap': { name: 'dish soap', phase: 'liquid', color: 0x2ed9f5, density: 1.03, blend: 'aqueous', filterable: true, has: ['detergent'], pct: { detergent: 100 }, pH: 9, acids: { pair9: 0.02 } },
  // USDA FoodData Central, strawberries, raw: 2.0% glucose, 2.4% fructose, 0.5% sucrose, 59 mg vitamin C and 153 mg potassium in 100 g
  juice: { name: 'strawberry juice', phase: 'liquid', color: '#c8284a', tint: 1, opacity: 0.9, density: 1.04, blend: 'aqueous', filterable: true, pH: 3.5, acids: { citrate: 0.05 }, molar: { glucose: 0.11, fructose: 0.135, sucrose: 0.014 }, has: ['reducing-sugar'], salts: 0.04, vitC: 0.0033 },
  // dna: µg per mL, an order of magnitude for the ledger, not a measured yield
  pulp: { name: 'strawberry pulp', phase: 'solid', color: '#c9304d', density: 1.05, filterable: false, look: 'pulp', dna: 30, lyses: 'debris', has: ['reducing-sugar'], pct: { 'reducing-sugar': 4 }, vitC: 0.0033, enzyme: { kind: 'catalase', strength: 0.0005 } },
  debris: { name: 'lysed pulp', phase: 'solid', color: '#c9304d', density: 1.05, filterable: false, look: 'pulp', has: ['reducing-sugar'], pct: { 'reducing-sugar': 4 } },
  'banana-pulp': { name: 'mashed banana', phase: 'solid', color: '#ecd98e', density: 1.05, filterable: false, look: 'banana', dna: 15, lyses: 'banana-debris', has: ['reducing-sugar'], pct: { 'reducing-sugar': 10 }, enzyme: { kind: 'catalase', strength: 0.001 } },
  'banana-debris': { name: 'lysed banana', phase: 'solid', color: '#ecd98e', density: 1.05, filterable: false, look: 'banana', has: ['reducing-sugar'], pct: { 'reducing-sugar': 10 } },
  'kiwi-pulp': { name: 'mashed kiwi', phase: 'solid', color: '#8fb63c', density: 1.05, filterable: false, look: 'kiwi', dna: 25, lyses: 'kiwi-debris', has: ['reducing-sugar'], pct: { 'reducing-sugar': 8 }, vitC: 0.005, enzyme: { kind: 'catalase', strength: 0.0005 } },
  'kiwi-debris': { name: 'lysed kiwi', phase: 'solid', color: '#8fb63c', density: 1.05, filterable: false, look: 'kiwi', has: ['reducing-sugar'], pct: { 'reducing-sugar': 8 } },
  /* Isopropanol is miscible with water. Poured gently down the side of the tube, cold, it floats on
     the denser salty filtrate and stays a layer for the minutes the protocol needs, because mixing
     across the boundary is slow diffusion; stirring would mix it. Its own blend group says that. */
  isopropanol: { name: 'isopropyl alcohol 91%', phase: 'liquid', color: 0xc9e3fb, opacity: 0.42, density: 0.79, blend: 'alcohol', filterable: true, has: ['alcohol'], pct: { alcohol: 87 } },
  'ethanol-95': { name: 'ethanol 95%', phase: 'liquid', color: 0xc9e3fb, opacity: 0.42, density: 0.81, blend: 'alcohol', filterable: true, has: ['alcohol'], pct: { alcohol: 92 } },
  dna: { name: 'DNA, dissolved', phase: 'solute', unit: 'µg', filterable: true },
  'dna-fibres': { name: 'DNA, precipitated', phase: 'solid', unit: 'µg', color: '#eef0f8', density: 1.7, filterable: false },

  /* DPIP (2,6-dichlorophenolindophenol) is blue oxidized, absorbing near 600 nm, and colourless
     once reduced; rules.js's dpip reduces it with electrons from lit chloroplasts. The two forms are
     the same solution, so they share a blend group and a density. */
  // blue above its pKa, 5.7, and pink in acid
  dpip: { name: 'DPIP solution', phase: 'liquid', color: '#2c4fc4', tint: 1, opacity: 0.85, density: 1.0, blend: 'aqueous', filterable: true, indicator: [[4.7, '#d0508a', 0.8], [5.7, '#8a4fb4'], [6.5, '#2c4fc4']], oxidant: { mmol: 0.001, to: 'dpip-reduced' } },
  'dpip-reduced': { name: 'DPIP solution, reduced', phase: 'liquid', color: 0xd6e6f2, density: 1.0, blend: 'aqueous', filterable: true },
  /* Chloroplasts isolated from spinach, suspended in buffer. 'electron-transport' says their
     thylakoid membranes can pass electrons from water when lit. Boiling denatures the photosystems'
     proteins and turns some chlorophyll to olive pheophytin: the same suspension, no transport. */
  chloroplasts: { name: 'chloroplast suspension', phase: 'liquid', color: '#3d8a2c', tint: 0.8, opacity: 0.9, density: 1.02, blend: 'aqueous', filterable: true, has: ['electron-transport'] },
  'chloroplasts-boiled': { name: 'boiled chloroplast suspension', phase: 'liquid', color: '#6f7a34', tint: 0.8, opacity: 0.9, density: 1.02, blend: 'aqueous', filterable: true },

  /* 3% w/v hydrogen peroxide, the drugstore strength: 30 g/L over 34.01 g/mol is 0.88 mol/L
     (h2o2). rules.js's catalase decomposes it. */
  peroxide: { name: 'hydrogen peroxide 3%', phase: 'liquid', color: 0xd3e5f3, density: 1.01, blend: 'aqueous', filterable: true, h2o2: 0.88 },
  'peroxide-6': { name: 'hydrogen peroxide 6%', phase: 'liquid', color: 0xd3e5f3, density: 1.02, blend: 'aqueous', filterable: true, h2o2: 1.76 },

  /* Powders, as a scoop carries them: density is bulk density (loose-poured, g/mL), so grams and
     the ledger's mL convert through it. Active dry yeast 0.8 (granules), table salt 1.2, cornstarch
     0.55, granulated sucrose 0.85, baking soda 1.0: food-engineering bulk density tables. Not
     dissolved: what lands in a liquid stays a solid in the ledger. Yeast cells carry catalase and
     ferment sugar: dry yeast is both rules' reference source (strength 1). The sugars' bulk densities
     run 0.5-0.8 by grind. */
  yeast: { name: 'dry yeast', phase: 'solid', powder: true, color: '#c9a25a', density: 0.8, filterable: false, clouds: { color: '#d4b068' }, enzyme: { kind: 'catalase' }, cells: { kind: 'fermentation' } },
  salt: { name: 'table salt', phase: 'solid', powder: true, color: '#f2f0ec', density: 1.2, filterable: false, dissolves: 'nacl' },
  // cornstarch is about 88% starch, the rest moisture (USDA FoodData Central, cornstarch)
  starch: { name: 'cornstarch', phase: 'solid', powder: true, color: '#f6f3ea', density: 0.55, filterable: false, has: ['starch'], pct: { starch: 88 } },
  sucrose: { name: 'sucrose crystals', phase: 'solid', powder: true, color: '#f7f5ef', density: 0.85, filterable: false, dissolves: 'sucrose' },
  glucose: { name: 'glucose powder', phase: 'solid', powder: true, color: '#f8f7f3', density: 0.65, filterable: false, dissolves: 'glucose' },
  fructose: { name: 'fructose crystals', phase: 'solid', powder: true, color: '#f7f6f0', density: 0.8, filterable: false, dissolves: 'fructose' },
  lactose: { name: 'lactose powder', phase: 'solid', powder: true, color: '#f8f6ee', density: 0.6, filterable: false, dissolves: 'lactose' },
  maltose: { name: 'maltose powder', phase: 'solid', powder: true, color: '#f6f3e8', density: 0.55, filterable: false, dissolves: 'maltose' },
  'baking-soda': { name: 'baking soda', phase: 'solid', powder: true, color: '#f4f4f0', density: 1.0, filterable: false, dissolves: 'bicarb' },
  /* Calcium carbonate, an antacid tablet crushed (about 0.5 g in one), chalk or eggshell. It all but
     does not dissolve in water; acid takes it (rules.js fizz) until the liquid is neutral. */
  'calcium-carbonate': { name: 'antacid powder (calcium carbonate)', phase: 'solid', powder: true, color: '#f7f4ee', density: 0.9, filterable: false, mw: 100.09 },
  /* 10 g of dry yeast stirred into 100 mL of water. */
  'yeast-suspension': { name: 'yeast suspension 10%', phase: 'liquid', color: '#d4b068', clouds: { color: '#d4b068', share: 0.1 }, opacity: 0.92, density: 1.03, blend: 'aqueous', filterable: true, enzyme: { kind: 'catalase', strength: 0.1 }, cells: { kind: 'fermentation', strength: 0.1 } },

  /* Acids, bases and buffers. White vinegar is 5% acetic acid (50 g/L over 60.05 g/mol, 0.83 M).
     Lemon juice is about 48 g/L citric acid (0.25 M; Penniston et al., J Endourol 22:567, 2008),
     partly neutralised by its potassium, so pH 2.3 where the pure acid would be 1.9. Household
     ammonia is about 5% NH3. The phosphate buffer is 0.1 M. */
  vinegar: { name: 'white vinegar', phase: 'liquid', color: 0xdfe6e8, density: 1.006, blend: 'aqueous', filterable: true, pH: 2.4, acids: { acetate: 0.83 } },
  'lemon-juice': { name: 'lemon juice', phase: 'liquid', color: '#f3ea9e', tint: 0.25, opacity: 0.7, density: 1.03, blend: 'aqueous', filterable: true, pH: 2.3, acids: { citrate: 0.25 }, vitC: 0.0025 },
  /* Light corn syrup, 1.37 g/mL: 24% water, the rest sugars, a fifth of them glucose and a seventh
     maltose (grocery syrup of about 42 DE). Its longer chains, a third of its osmotic pull, are left out. */
  'corn-syrup': { name: 'light corn syrup', phase: 'liquid', color: '#f0c45c', tint: 0.5, opacity: 0.55, density: 1.37, blend: 'aqueous', filterable: true, molar: { glucose: 1.1, maltose: 0.43 }, has: ['reducing-sugar'] },
  ammonia: { name: 'household ammonia', phase: 'liquid', color: 0xd3e5f3, density: 0.98, blend: 'aqueous', filterable: true, pH: 11.8, acids: { ammonium: 2.9 } },
  'phosphate-buffer': { name: 'phosphate buffer, pH 7', phase: 'liquid', color: 0xd3e5f3, density: 1.01, blend: 'aqueous', filterable: true, pH: 7, acids: { phosphate: 0.1 } },

  /* pH indicators: colour follows the pH of the liquid they are in (indicator). Red cabbage's
     anthocyanins run red, pink, violet, blue, green, yellow from acid to base; the juice is used by
     the mL, the dye solutions by the drop, so their tints differ. Turning ranges: bromothymol blue
     6.0-7.6, phenolphthalein 8.2-10 (CRC Handbook). */
  'cabbage-juice': { name: 'red cabbage juice', phase: 'liquid', color: '#6a3fae', tint: 8, opacity: 0.85, density: 1.01, blend: 'aqueous', filterable: true, has: ['ph-indicator', 'reducing-sugar'], pH: 6.8, acids: { citrate: 0.002 }, molar: { glucose: 0.09, fructose: 0.08 },
    indicator: [[2, '#e0243f'], [4, '#d94f93'], [6, '#9148b8'], [7, '#6240b4'], [8, '#3c5cc0'], [9, '#2a80b4'], [10, '#22988a'], [11, '#3aa455'], [12, '#8dbb3c'], [13, '#dccb38']] },
  'bromothymol-blue': { name: 'bromothymol blue', phase: 'liquid', color: '#4f9a4a', tint: 100, opacity: 0.8, density: 1.0, blend: 'aqueous', filterable: true, has: ['ph-indicator'], indicator: [[6, '#f2c81e'], [6.6, '#b9c42c'], [7.1, '#4f9a4a'], [7.6, '#2468b8']] },
  phenolphthalein: { name: 'phenolphthalein', phase: 'liquid', color: '#e0218a', tint: 100, opacity: 0.8, density: 0.93, blend: 'aqueous', filterable: true, has: ['ph-indicator'], indicator: [[8.2, '#f5b6da', 0], [9, '#ee6cb4', 0.35], [10, '#e0218a', 1]] },
  'universal-indicator': { name: 'universal indicator', phase: 'liquid', color: '#4db848', tint: 100, opacity: 0.8, density: 0.95, blend: 'aqueous', filterable: true, has: ['ph-indicator'], indicator: PH_COLORS.map((c, pH) => [pH, c]) },

  /* What acids, bases and yeast leave dissolved, in mmol ('<solute>-dissolved' and '<sugar>-used' come
     from SOLUTES, below). A solution keeps its own key while carbon
     dioxide or sugar goes out of it, so what has gone rides with it as a negative (mw, mol, ions). */
  'calcium-bicarbonate': { name: 'calcium, dissolved', phase: 'solute', unit: 'mmol', filterable: true, mw: 100.09, ions: { sid: 2, carbonate: 1 } },
  co2: { name: 'carbon dioxide, dissolved', phase: 'solute', unit: 'mmol', filterable: true, mw: 44.01, ions: { carbonate: 1 } },
  'co2-off': { name: 'carbon dioxide given off', phase: 'solute', unit: 'mmol', filterable: true, mw: -44.01, ions: { carbonate: -1 } },
  ethanol: { name: 'ethanol, dissolved', phase: 'solute', unit: 'mmol', filterable: true, mw: 46.07, has: ['alcohol'], pct: { alcohol: 100 } },
  /* A double sugar split in place by lactase or by hot acid, in mmol. Its solution keeps its key, so the
     split trades one sugar for two and, mw 0, leaves the mass alone (the water it takes is in the liquid). */
  'lactose-split': { name: 'lactose split by lactase', phase: 'solute', unit: 'mmol', filterable: true, mw: 0, mol: { lactose: -1, glucose: 1, galactose: 1 }, has: ['reducing-sugar'], adds: { 'reducing-sugar': 0.089 } },
  'sucrose-split': { name: 'sucrose split by acid', phase: 'solute', unit: 'mmol', filterable: true, mw: 0, mol: { sucrose: -1, glucose: 1, fructose: 1 }, has: ['reducing-sugar'], adds: { 'reducing-sugar': 0.36 } },
  /* Cornstarch cooked into the liquid, in mmol of its glucose units, each counted with its share of the
     water digestion takes up, so 2 of them make a maltose and no mass moves. density: g a mmol (cloudOf). */
  'starch-cooked': { name: 'cooked starch', phase: 'solute', unit: 'mmol', filterable: true, mw: 171.15, density: 0.17115, has: ['starch'], pct: { starch: 88 }, clouds: { color: '#eceee8', share: 0.5 } },
  'starch-digested': { name: 'maltose from starch', phase: 'solute', unit: 'mmol', filterable: true, mw: 342.3, mol: { maltose: 1 }, has: ['reducing-sugar'], pct: { 'reducing-sugar': 64 } },

  /* What milk, egg white and oil turn into. curd and whey: CLOT. Egg white sets white and opaque, its
     protein in the solid. An emulsion is the oil's own droplets, held in the water by soap. */
  curd: { name: 'milk curd', phase: 'solid', color: '#fbf5e2', density: 1.05, filterable: false, look: 'curd', has: ['protein', 'lipid'], pct: { protein: 17, lipid: 21 }, clouds: { color: '#f8f4e6', share: 0.006 } },
  whey: { name: 'whey', phase: 'liquid', color: '#e3e2a6', tint: 0.15, opacity: 0.65, density: 1.025, blend: 'aqueous', filterable: true, has: ['protein', 'reducing-sugar'], pct: { protein: 0.8, 'reducing-sugar': 4.3 }, pH: 6.7, acids: { phosphate: 0.024, citrate: 0.011 }, molar: { lactose: 0.18 } },
  'egg-white-set': { name: 'set egg white', phase: 'solid', color: '#fffdf4', density: 1.05, filterable: false, look: 'eggwhite', has: ['protein'], pct: { protein: 25 }, clouds: { color: '#fdfcf4', share: 0.1 } },
  'egg-white-thin': { name: 'egg white, its protein set', phase: 'liquid', color: '#f3f1e2', opacity: 0.6, density: 1.025, blend: 'aqueous', filterable: true, has: ['protein', 'reducing-sugar'], pct: { protein: 1.5, 'reducing-sugar': 1.15 }, pH: 8.8, acids: { carbonate: 0.033 } },
  'oil-droplets': { name: 'oil held in droplets by soap', phase: 'liquid', color: '#f7f2de', opacity: 0.95, density: 0.92, blend: 'aqueous', filterable: true, has: ['lipid'], pct: { lipid: 100 }, clouds: { color: '#f7f2de', share: 0.06 } },

  /* Gelatin, 2.5% in warm water (a packet in about 300 mL): collagen's strands, which cold sets into a
     mesh and a protease cuts too short to. */
  /* Liver blended in cold buffer, and what spinning it sorts (rules.js sediment). Most of the cell's
     catalase is in peroxisomes, which come down with the mitochondria; some break in the blender and
     leave theirs in the cytosol. pellet: packed in the tip, so a pour leaves it behind. */
  'liver-homogenate': { name: 'liver homogenate', phase: 'liquid', color: '#a5523f', tint: 3, opacity: 0.92, density: 1.03, blend: 'aqueous', filterable: true, has: ['protein', 'catalase'], pct: { protein: 3 }, enzyme: { kind: 'catalase', strength: 0.02 } },
  'homogenate-spun': { name: 'supernatant, nuclei spun out', phase: 'liquid', color: '#b06a50', tint: 2, opacity: 0.85, density: 1.03, blend: 'aqueous', filterable: true, has: ['protein', 'catalase'], pct: { protein: 2.6 }, enzyme: { kind: 'catalase', strength: 0.0175 } },
  cytosol: { name: 'cytosol, organelles spun out', phase: 'liquid', color: '#d98f78', tint: 1, opacity: 0.6, density: 1.03, blend: 'aqueous', filterable: true, has: ['protein', 'catalase'], pct: { protein: 1.8 }, enzyme: { kind: 'catalase', strength: 0.005 } },
  'nuclei-pellet': { name: 'pellet of nuclei', phase: 'solid', color: '#cfa98a', density: 1.1, filterable: false, pellet: true, has: ['protein'], enzyme: { kind: 'catalase', strength: 0.07 } },
  'organelle-pellet': { name: 'pellet of mitochondria and peroxisomes', phase: 'solid', color: '#7d4a33', density: 1.1, filterable: false, pellet: true, has: ['protein', 'catalase'], enzyme: { kind: 'catalase', strength: 0.27 } },
  nuclei: { name: 'nuclei, resuspended', phase: 'solid', color: '#cfa98a', density: 1.1, filterable: false, has: ['protein'], enzyme: { kind: 'catalase', strength: 0.07 } },
  organelles: { name: 'mitochondria and peroxisomes, resuspended', phase: 'solid', color: '#7d4a33', density: 1.1, filterable: false, has: ['protein', 'catalase'], enzyme: { kind: 'catalase', strength: 0.27 } },

  /* What is in a respirometer's vial. breathes: mL of O2 a gram takes up in an hour at room temperature. */
  'peas-germinating': { name: 'germinating peas', phase: 'solid', color: '#8fc24a', density: 1.05, filterable: false, breathes: 0.24 },
  'peas-dry': { name: 'dry peas', phase: 'solid', color: '#d3c98c', density: 1.3, filterable: false, breathes: 0.004 },
  'peas-boiled': { name: 'boiled peas', phase: 'solid', color: '#a3a466', density: 1.05, filterable: false },
  'glass-beads': { name: 'glass beads', phase: 'solid', color: '#bfe0ea', density: 2.5, filterable: false },

  'crystal-violet': { name: 'crystal violet', phase: 'liquid', color: '#4b1f9e', tint: 12, opacity: 0.95, density: 1.0, blend: 'aqueous', filterable: true },
  safranin: { name: 'safranin', phase: 'liquid', color: '#e0264f', tint: 8, opacity: 0.92, density: 1.0, blend: 'aqueous', filterable: true },
  'chroma-solvent': { name: 'chromatography solvent (petroleum ether and acetone)', phase: 'liquid', color: 0xe6edee, density: 0.67, blend: 'organic', filterable: true },

  'gelatin-solution': { name: 'gelatin, dissolved warm', phase: 'liquid', color: '#f0dc9c', tint: 0.12, opacity: 0.6, density: 1.007, blend: 'aqueous', filterable: true, has: ['protein', 'gelatin'], pct: { protein: 2.5, gelatin: 2.5 } },
  'gelatin-set': { name: 'set gelatin', phase: 'liquid', color: '#f2d680', tint: 0.18, opacity: 0.8, density: 1.007, blend: 'aqueous', filterable: false, gel: true, has: ['protein'], pct: { protein: 2.5 } },
  'gelatin-cut': { name: 'gelatin, cut up by protease', phase: 'liquid', color: '#f0dc9c', tint: 0.12, opacity: 0.6, density: 1.007, blend: 'aqueous', filterable: true, has: ['protein'], pct: { protein: 2.5 } },

  /* Enzyme sources (lab/enzymes.js has each kind's parameters and what its reaction still lacks).
     Saliva, about 1.004 g/mL, carries salivary amylase. The supply-house amylase is fungal
     (Aspergillus oryzae), 1% w/v in water, with its own optimum. Pineapple juice, about 1.05 g/mL
     (12-14 °Brix), carries bromelain; canned juice has been heated in the can, so its bromelain starts
     denatured. Liquid rennet is calf chymosin in brine, about 1.1 g/mL; lactase drops are K. lactis
     beta-galactosidase in glycerol, about 1.15 g/mL. */
  saliva: { name: 'saliva', phase: 'liquid', color: '#eef0ec', opacity: 0.6, density: 1.004, blend: 'aqueous', filterable: true, enzyme: { kind: 'amylase' }, pH: 6.8, acids: { carbonate: 0.01, phosphate: 0.005 } },
  'amylase-solution': { name: 'amylase solution 1%', phase: 'liquid', color: 0xe4e8dc, density: 1.0, blend: 'aqueous', filterable: true, enzyme: { kind: 'amylase', Topt: 50, Tm: 62, pHopt: 5.5 } },
  'pineapple-juice': { name: 'fresh pineapple juice', phase: 'liquid', color: '#f0cc5a', tint: 0.4, opacity: 0.85, density: 1.05, blend: 'aqueous', filterable: true, enzyme: { kind: 'protease' }, ...PINEAPPLE, vitC: 0.0025 },
  'pineapple-juice-canned': { name: 'canned pineapple juice', phase: 'liquid', color: '#eec85a', tint: 0.4, opacity: 0.85, density: 1.05, blend: 'aqueous', filterable: true, enzyme: { kind: 'protease', active: 0 }, ...PINEAPPLE, vitC: 0.0006 },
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
  'maltose-solution': { name: 'digested starch (maltose)', phase: 'liquid', color: 0xd6e6f2, density: 1.004, blend: 'aqueous', filterable: true, has: ['reducing-sugar'], pct: { 'reducing-sugar': 0.68 }, molar: { maltose: 0.031 } },
  'glucose-solution': { name: '1% glucose solution', phase: 'liquid', color: 0xd3e5f3, density: 1.004, blend: 'aqueous', filterable: true, has: ['reducing-sugar'], pct: { 'reducing-sugar': 1 }, molar: { glucose: 0.0557 } },
  'egg-white': { name: 'egg white', phase: 'liquid', color: '#f1eed6', opacity: 0.6, density: 1.035, blend: 'aqueous', filterable: true, has: ['protein', 'reducing-sugar'], pct: { protein: 10.9, 'reducing-sugar': 0.7 }, pH: 8.8, acids: { carbonate: 0.02 }, sets: { solid: 'egg-white-set', liquid: 'egg-white-thin', share: 0.4 } },
  milk: { name: 'whole milk', phase: 'liquid', color: '#f7f5ee', opacity: 0.97, density: 1.03, blend: 'aqueous', filterable: true, has: ['protein', 'casein', 'lipid', 'reducing-sugar'], pct: { protein: 3.2, casein: 2.6, lipid: 3.3, 'reducing-sugar': 3.7 }, pH: 6.7, acids: { phosphate: 0.02, citrate: 0.009 }, molar: { lactose: 0.15 }, clouds: { color: '#f7f5ee', share: 0.06 } },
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
  lugol: { name: "Lugol's iodine", phase: 'liquid', color: '#9a4f12', tint: 2, opacity: 0.85, density: 1.02, blend: 'aqueous', filterable: true, has: ['iodine'], oxidant: { mmol: 0.039, to: 'lugol-spent' } },
  'lugol-spent': { name: "Lugol's iodine, bleached by vitamin C", phase: 'liquid', color: 0xd9e4ec, density: 1.02, blend: 'aqueous', filterable: true },
  'starch-iodine': { name: 'starch-iodine complex', phase: 'liquid', color: '#2a2f8a', tint: 30, opacity: 0.95, density: 1.02, blend: 'aqueous', filterable: true },
  benedicts: { name: "Benedict's reagent", phase: 'liquid', color: '#1268c8', tint: 0.8, opacity: 0.8, density: 1.05, blend: 'aqueous', filterable: true, has: ['benedicts'], ...BENEDICTS },
  'benedicts-reduced': { name: "Benedict's reagent, copper reduced", phase: 'liquid', color: '#d9861a', tint: 0.8, opacity: 0.9, density: 1.05, blend: 'aqueous', filterable: true, ...BENEDICTS },
  'benedicts-red': { name: "Benedict's reagent, brick-red precipitate", phase: 'liquid', color: '#8c2c14', tint: 0.8, opacity: 0.95, density: 1.05, blend: 'aqueous', filterable: true, ...BENEDICTS },
  biuret: { name: 'biuret reagent', phase: 'liquid', color: '#5b9de0', tint: 0.6, opacity: 0.66, density: 1.04, blend: 'aqueous', filterable: true, has: ['biuret'], ...BIURET },
  'biuret-violet': { name: 'biuret reagent, violet (protein)', phase: 'liquid', color: '#5a2096', tint: 0.6, opacity: 0.75, density: 1.04, blend: 'aqueous', filterable: true, ...BIURET },
  /* Bradford: Coomassie dye in phosphoric acid, red-brown, blue once it binds protein. Its own acid is left unstated. */
  'bradford-reagent': { name: 'Bradford reagent', phase: 'liquid', color: '#8a4a2a', tint: 1, opacity: 0.8, density: 1.03, blend: 'aqueous', filterable: true, has: ['bradford'] },
  'bradford-blue': { name: 'Bradford reagent, blue (protein)', phase: 'liquid', color: '#2244b8', tint: 1.4, opacity: 0.88, density: 1.03, blend: 'aqueous', filterable: true },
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
/** Grams of `amount` of substance k on a balance: mL x density, a µg amount as µg, a solute with a
 *  mw by its mmol, any other solute nothing (its solution's density already carries it). */
export function grams(k, amount) {
  const s = substance(k);
  if (s.phase === 'solute' && s.mw) return (amount * s.mw) / 1000;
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
   carries for the rules (Na⁺ for precipitation and lysis buffers; glucose, a reducing sugar).
   reducing: grams of glucose a gram of it reduces copper as (the Fehling's factors above).
   ferments: mol of CO2 (and of ethanol) yeast makes from a mol, at `pace` of its rate on glucose (1).
   Yeast splits sucrose outside the cell at once; maltose needs a transporter it must first make, so
   it lags; lactose it cannot split at all.
   ions: what a mol of an acid, a base or baking soda adds (lab/acids.js). bicarb: 96 g/kg at 25 °C. */
export const SOLUTES = {
  sucrose: { name: 'sucrose', i: 1, mw: 342.3, density: 0.13, sat: 5.84, ferments: 4 },
  glucose: { name: 'glucose', i: 1, mw: 180.2, density: 0.066, sat: 5.04, has: ['reducing-sugar'], ferments: 2 },
  fructose: { name: 'fructose', i: 1, mw: 180.2, density: 0.066, sat: 22, has: ['reducing-sugar'], ferments: 2 },
  maltose: { name: 'maltose', i: 1, mw: 342.3, density: 0.13, sat: 3, has: ['reducing-sugar'], reducing: 0.64, ferments: 4, pace: 0.3 },
  lactose: { name: 'lactose', i: 1, mw: 342.3, density: 0.13, sat: 0.63, has: ['reducing-sugar'], reducing: 0.74 },
  galactose: { name: 'galactose', i: 1, mw: 180.2, density: 0.066, sat: 3.8, has: ['reducing-sugar'], reducing: 0.9 },
  nacl: { name: 'NaCl', i: 1.85, mw: 58.44, density: 0.04, sat: 6.16, has: ['salt'] },
  hcl: { name: 'hydrochloric acid', i: 1.9, mw: 36.46, density: 0.018, sat: 15, ions: { sid: -1 } },
  naoh: { name: 'sodium hydroxide', i: 1.85, mw: 40.0, density: 0.042, sat: 25, ions: { sid: 1 } },
  bicarb: { name: 'baking soda', i: 1.85, mw: 84.01, density: 0.059, sat: 1.14, ions: { sid: 1, carbonate: 1 } },
};
/* A powder dissolved in a liquid that is not plain water (sugar in a yeast suspension, baking soda in
   vinegar) rides in it as a solute, in mmol, since that liquid keeps its own name. */
for (const [k, S] of Object.entries(SOLUTES)) SUBSTANCES[`${k}-dissolved`] = { name: `${S.name}, dissolved`, phase: 'solute', unit: 'mmol', filterable: true, mw: S.mw, mol: { [k]: 1 }, ...(S.ions ? { ions: S.ions } : {}), ...(S.has ? { has: S.has, ...(S.has.includes('reducing-sugar') ? { pct: { 'reducing-sugar': 100 * (S.reducing ?? 1) } } : {}) } : {}) };
/* A sugar yeast has used, counted with the water that splits a double sugar, so its mass is the
   ethanol's and the carbon dioxide's: 90.08 g for each mol of CO2. */
/* '<solute>-out', in mmol: what a container has lost through a membrane (rules.js dialysed), where it is '<solute>-dissolved'. */
for (const [k, S] of Object.entries(SOLUTES)) if (!S.ions) { const d = SUBSTANCES[`${k}-dissolved`]; SUBSTANCES[`${k}-out`] = { ...d, name: `${S.name}, gone through a membrane`, mw: -S.mw, mol: { [k]: -1 }, ...(d.pct ? { pct: Object.fromEntries(Object.entries(d.pct).map(([p, v]) => [p, -v])) } : {}) }; }
for (const [k, S] of Object.entries(SOLUTES)) if (S.ferments) SUBSTANCES[`${k}-used`] = { name: `${S.name} used by yeast`, phase: 'solute', unit: 'mmol', filterable: true, mw: -90.08 * S.ferments, mol: { [k]: -1 }, ...(S.has ? { has: S.has, pct: { 'reducing-sugar': (100 * (S.reducing ?? 1) * S.mw) / (90.08 * S.ferments) } } : {}) };
/** The key of a solution of solute at M mol/L, to six figures: few enough that keys made along a
 *  dissolve repeat, enough that the rounding moves a balance reading by well under a milligram. */
export const solutionKey = (solute, M) => { const r = +(+M).toPrecision(6); return `${solute}-${r < 1e-6 ? 0 : r}M`; };
const SOLUTION = /^([a-z]+)-(\d*\.?\d+)M$/;
/** mol/L of n mol of solute in g grams of its solution: V = g / (0.998 + a M) mL solved for M. */
export const molarityOf = (solute, n, g) => (998 * n) / (g - 1000 * n * SOLUTES[solute].density);
const solutions = new Map();
/* 'buffer-pH4': a universal (Britton-Robinson) buffer, 0.04 M each of acetic, phosphoric and boric acid
   brought to the pH with sodium hydroxide, so one name covers pH 2 to 12. */
const BUFFER = /^buffer-pH(\d+\.?\d*)$/;
export const BUFFER_PH = [2, 12];
function buffer(key) {
  const m = BUFFER.exec(key), pH = m && +m[1];
  if (!m || pH < BUFFER_PH[0] || pH > BUFFER_PH[1]) return null;
  if (!solutions.has(key)) solutions.set(key, { name: `pH ${pH} buffer`, phase: 'liquid', color: SUBSTANCES.water.color, density: 1.01, blend: 'aqueous', filterable: true, pH, acids: { acetate: 0.04, phosphate: 0.04, borate: 0.04 } });
  return solutions.get(key);
}
function solution(key) {
  const m = SOLUTION.exec(key);
  if (!m) return buffer(key);
  if (!SOLUTES[m[1]]) return null;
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
  acid: 'an acid: any liquid of pH 5 or less (vinegar, lemon-juice, a declared one), hcl-<M>M. Known from its pH, never listed in has',
  base: 'a base: any liquid of pH 9 or more (ammonia), naoh-<M>M, baking soda. Known from its pH, never listed in has',
  detergent: 'dissolves lipid membranes (lysis), breaks oil into droplets, holds a foam; pct its % soap (10)',
  salt: 'Na⁺ in solution, which lets DNA clump in alcohol (precipitation); the more of it, the more DNA comes out',
  dna: 'a mashed tissue with DNA in its cells (a declared solid: pea-pulp), which detergent frees and alcohol brings out',
  alcohol: 'ethanol or isopropanol: stops yeast, curdles milk, sets egg white. A liquid with blend alcohol layers on water; an aqueous one (mouthwash) mixes in; its strength is 20%, or a recipe\'s',
  catalase: 'the enzyme that splits hydrogen peroxide (catalase foam), or enzyme: { kind: catalase } for a source with its own strength or optimum',
  amylase: 'the enzyme that digests starch to maltose (the amylase rule), which the iodine and Benedict\'s tests then read',
  chymosin: 'rennet\'s enzyme, which clots milk to curd (the rennet rule)',
  protease: 'an enzyme that digests protein, as bromelain cuts gelatin so it will not set (the protease rule)',
  lactase: 'the enzyme that splits lactose into glucose and galactose (the lactase rule)',
  'electron-transport': 'thylakoids that pass electrons when lit (DPIP)',
  starch: 'starch, which iodine turns blue-black and amylase digests to maltose; pct: { starch } its % (1)',
  'reducing-sugar': 'a reducing sugar (glucose, maltose, lactose; not sucrose), which turns Benedict\'s green to brick red when heated; pct its % as glucose (1)',
  protein: 'protein, which turns biuret violet and Bradford reagent blue; pct its % (1)',
  casein: 'milk protein, which acid, alcohol or rennet clumps into curd and whey',
  gelatin: 'gelatin in warm water, which sets when it is chilled',
  bradford: 'Bradford reagent: the sensitive protein test',
  lipid: 'fat or oil, which Sudan III stains red: a liquid with its own blend group (an oil) floats as a red layer, an aqueous one (an emulsion like milk) turns orange-red',
  iodine: 'Lugol\'s iodine: the starch test',
  benedicts: 'Benedict\'s reagent: the reducing-sugar test, heated',
  biuret: 'biuret reagent: the protein test',
  sudan: 'Sudan III: the lipid test',
  fermentation: 'living yeast, which ferments sugar to ethanol and carbon dioxide (the ferment rule), or enzyme: { kind: fermentation } for a culture with its own strength',
  'ph-indicator': 'a pH indicator: with indicator: [[pH, color], ...] it takes the colour of the pH it is in',
};
/* How much of a property a substance carries where it says no pct: a typical class sample. */
export const PCT = { starch: 1, 'reducing-sugar': 1, protein: 1, lipid: 100, casein: 2.6, detergent: 10, alcohol: 20 };
function pctIn(s, prop) {
  if (!s || !(s.has || []).includes(prop)) return 0;
  if (s.pct && Number.isFinite(s.pct[prop])) return s.pct[prop];
  const molar = Object.entries(s.molar || {}).reduce((a, [sol, M]) => a + ((SOLUTES[sol]?.has || []).includes(prop) ? (M * SOLUTES[sol].mw * (prop === 'reducing-sugar' ? SOLUTES[sol].reducing ?? 1 : 1)) / 10 / (s.density || 1) : 0), 0);
  return molar || PCT[prop] || 0;
}
/** g per 100 g of prop in substance key: its pct, else from a solution's molarity, else PCT's; 0 if it has none. */
export const pctOf = (key, prop) => pctIn(substance(key), prop);
/** Grams of prop present in contents, its positive entries. */
export const gramsOf = (contents, prop) => amounts(contents).reduce((a, [k, v]) => a + (grams(k, v) * pctOf(k, prop)) / 100 + v * (substance(k).adds?.[prop] || 0), 0);
/** Alcohol's share of the liquid by mass, 0..1. */
export const alcoholIn = (contents) => { const m = amounts(contents).reduce((a, [k, v]) => a + (substance(k).phase === 'solid' ? 0 : grams(k, v)), 0); return m > 0 ? gramsOf(contents, 'alcohol') / m : 0; };
/** mol/L of cations that shield DNA: salt, and a juice's own. */
export const cationsIn = (contents) => { const L = liquidML(contents); return L > 0 ? (mmolOf(contents, 'nacl') + amounts(contents).reduce((a, [k, v]) => { const s = substance(k); return a + v * (s.salts ?? ((s.has || []).includes('salt') && s.phase === 'liquid' && !s.molar?.nacl ? 0.15 : 0)); }, 0)) / L : 0; };
/** Whether a pour leaves a substance behind: a set gel, or a packed pellet. */
export const stuck = (key) => !!(substance(key).gel || substance(key).pellet);
/** Whether contents have set: a gel that holds its shape and does not pour. */
export const isSet = (contents) => { const L = liquidML(contents); return L > 0 && amounts(contents).reduce((a, [k, v]) => a + (substance(k).gel ? v : 0), 0) > 0.25 * L; };
export const PHASES = ['liquid', 'solid', 'powder'];

/* A generated spec's own substances (schema.js checks them): { id, name, phase: liquid | solid |
   powder, color, density, pH, buffer, has, enzyme, indicator, blend, tint }, or { id, name, recipe } (mixed, below). One bench at a time, so declare() replaces the
   last bench's. A declared liquid is aqueous unless it names another blend group, and tints its
   layer by `tint` (0 clear … 1 strong, default 0.5); a powder is a scoopable solid whose density is
   its bulk density. `buffer` is mol/L of one conjugate pair at its best, its pKa the stated pH: an acid
   or a base off the shelf holds its pH (0.05), a liquid near neutral hardly does (0). Marked declared: a claim the library did not check. Declared in order, so a
   recipe may use a substance declared before it. */
const DECLARED = new Map();
export const DECLARED_BUFFER = 0.05;
const declaredBuffer = (d) => { const C = d.buffer ?? (d.pH < 6 || d.pH > 8 ? DECLARED_BUFFER : 0); return C > 0 ? { acids: { [`pair${d.pH}`]: C } } : {}; };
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
      ...(Array.isArray(d.has) && d.has.length ? { has: d.has.slice() } : {}), ...(d.pH != null ? { pH: d.pH, ...declaredBuffer(d) } : {}),
      ...(liquid && Array.isArray(d.indicator) && d.indicator.length ? { indicator: d.indicator.map((x) => x.slice()).sort((a, b) => a[0] - b[0]) } : {}),
      ...(d.enzyme && typeof d.enzyme.kind === 'string' ? { enzyme: { ...d.enzyme } } : {}), declared: true,
      ...(!liquid && (d.has || []).includes('dna') ? { dna: 20, lyses: `${d.id}-lysed` } : {}),
    });
    const made = DECLARED.get(d.id);
    if (made.lyses) { const { dna, lyses, ...rest } = made; DECLARED.set(lyses, { ...rest, name: `lysed ${made.name}`, has: (made.has || []).filter((x) => x !== 'dna') }); }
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
   - ions: every ingredient's, added by mol, less the CO2 an acid and baking soda would have fizzed off
     as it was made up. Its pH follows (pHOf), so a pH buffer can be a recipe.
   - cells: as enzyme.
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
  const has = [...new Set(parts.flatMap((p) => p.s.has || []))], h2o2 = sum((s) => s.h2o2 || 0), vitC = sum((s) => s.vitC || 0), salts = sum((s) => s.salts || 0);
  const mass = parts.reduce((a, p) => a + p.mL * p.s.density, 0);
  const pct = Object.fromEntries(has.filter((h) => PCT[h] != null).map((h) => [h, (100 * parts.reduce((a, p) => a + (p.mL * p.s.density * pctIn(p.s, h)) / 100, 0)) / mass]));
  const diluted = (field) => {
    const carriers = parts.filter((p) => p.s[field]), kind = carriers[0]?.s[field].kind;
    return kind ? { ...carriers[0].s[field], strength: carriers.filter((p) => p.s[field].kind === kind).reduce((a, p) => a + p.mL * p.s.density * (p.s[field].strength ?? 1), 0) / (L * sum((s) => s.density)) } : null;
  };
  const enzyme = diluted('enzyme'), cells = diluted('cells');
  let ions = null;
  for (const p of parts) for (const [k, C] of Object.entries(ionsOf(p.s) || {})) { ions ||= {}; ions[k] = (ions[k] || 0) + (p.mL * C) / L; }
  if (ions?.carbonate && ions.carbonate * co2Share(solvePH(ions)) > CO2_SAT) ions.carbonate = ventedAt(ions, CO2_SAT).carbonate;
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
    ...(Object.keys(molar).length ? { molar } : {}), ...(h2o2 ? { h2o2 } : {}), ...(vitC ? { vitC } : {}), ...(salts ? { salts } : {}), ...(has.length ? { has } : {}), ...(Object.keys(pct).length ? { pct } : {}), ...(enzyme ? { enzyme } : {}), ...(cells ? { cells } : {}), ...(ions ? { ions } : {}),
    recipe: recipe.map((r) => ({ ...r })), ...(over.length ? { over } : {}), ...(declared ? { declared: true } : {}),
  };
  return { sub, problems };
}

/* ---------- pH ---------- */

const known = new WeakMap();   // substance → its ions
/** mol/L of { sid, <weak acid>: ... } a liquid carries (lab/acids.js), per mol for a solute; null if it
 *  states none. */
export function ionsOf(s) {
  if (s.ions) return s.ions;
  if (known.has(s)) return known.get(s);
  let ions = null;
  if (s.pH != null) ions = { ...s.acids, sid: sidFor(s.acids || {}, s.pH) };
  for (const [sol, M] of Object.entries(s.molar || {})) for (const [k, n] of Object.entries(SOLUTES[sol].ions || {})) { ions ||= {}; ions[k] = (ions[k] || 0) + n * M; }
  known.set(s, ions);
  return ions;
}
/* What is dissolved in contents' aqueous liquid: { L (mL), n: { sid, ... } in mmol, or null if nothing
   there states an acid or a base }. Signed: what a rule made and an outflow took counts against it. */
function dissolved(contents) {
  let L = 0, n = null;
  for (const [k, v] of Object.entries(contents || {})) {
    if (Math.abs(v) <= 1e-9) continue;
    const s = substance(k);
    if (s.phase === 'solid' || (s.blend || 'aqueous') !== 'aqueous') continue;
    if (s.phase === 'liquid') L += v;
    for (const [i, C] of Object.entries(ionsOf(s) || {})) { n ||= {}; n[i] = (n[i] || 0) + v * C; }
  }
  return { L, n };
}
const perL = (n, L) => Object.fromEntries(Object.entries(n).map(([k, x]) => [k, k === 'sid' ? x / L : Math.max(0, x / L)]));
/** The pH of contents' aqueous liquid from everything dissolved in it, or null where nothing there
 *  states an acid or a base. */
export function pHOf(contents) {
  const { L, n } = dissolved(contents);
  return n && L > 1e-9 ? solvePH(perL(n, L)) : null;
}
/** What a pH meter or strip shows: plain water 7; null with no watery liquid to dip in. */
export const readPH = (contents) => pHOf(contents) ?? (dissolved(contents).L > 1e-9 ? 7 : null);

/** mol/L of dissolved CO2 that water holds under its own gas at 1 atm, 25 °C (Henry's law). */
export const CO2_SAT = 0.034;
const LIME_PH = 7;   // acid takes calcium carbonate until about here; past it the powder just sits
/** Contents' acid-base equilibrium: baking soda in solution up to its solubility, calcium carbonate
 *  taken up to LIME_PH, and dissolved CO2 above what water holds given off.
 *  { pH, soda: { key: mL }, bicarb, lime: { key: mL }, calcium, gas, acid }: the powders that go in, the
 *  mmol they make, the mmol of CO2 given off, and the mol/L of acid the liquid had to neutralise first. null with no aqueous liquid, or nothing acid or basic. */
export function settle(contents) {
  const { L, n: had } = dissolved(contents), soda = {}, lime = {};
  const S = SOLUTES.bicarb, solids = amounts(contents).map(([k, v]) => [k, v, substance(k)]).filter(([, , s]) => s.dissolves === 'bicarb' || (s.phase === 'solid' && s.mw === SUBSTANCES['calcium-carbonate'].mw));
  if (!(L > 1e-9) || !(had || solids.length)) return null;
  const n = { sid: 0, carbonate: 0, ...had }, acid = neutralised(perL(n, L), LIME_PH), mmol = (k, v, mw) => (grams(k, v) * 1000) / mw;
  const of = (test) => solids.filter(([, , s]) => test(s)).map(([k, v]) => [k, v]);
  const S1 = of((s) => s.dissolves), S2 = of((s) => !s.dissolves), C = SUBSTANCES['calcium-carbonate'].mw;
  const all = S1.reduce((a, [k, v]) => a + mmol(k, v, S.mw), 0), bicarb = all > 0 ? Math.min(all, Math.max(0, S.sat * L - mmolOf(contents, 'bicarb'))) : 0;
  for (const [k, v] of S1) soda[k] = (v * bicarb) / all;
  n.sid += bicarb; n.carbonate += bicarb;
  const chalk = S2.reduce((a, [k, v]) => a + mmol(k, v, C), 0);
  let calcium = 0;
  if (chalk > 0) {
    // charge at LIME_PH with x mmol in: 2x + short + z min(carbonate + x, pool) = 0
    const { carbonate, ...rest } = perL(n, L), short = -sidFor(rest, LIME_PH) * L + n.sid, z = chargeOf('carbonate', LIME_PH), pool = (CO2_SAT / co2Share(LIME_PH)) * L;
    let x = -(short + z * n.carbonate) / (2 + z);
    if (n.carbonate + x > pool) x = -(short + z * pool) / 2;
    calcium = Math.min(chalk, Math.max(0, x));
    for (const [k, v] of S2) lime[k] = (v * calcium) / chalk;
    n.sid += 2 * calcium; n.carbonate += calcium;
  }
  const ions = perL(n, L);
  let pH = solvePH(ions), gas = 0;
  if (ions.carbonate * co2Share(pH) > CO2_SAT) { const V = ventedAt(ions, CO2_SAT); pH = V.pH; gas = Math.max(0, (ions.carbonate - V.carbonate) * L); }
  return { pH, soda, bicarb, lime, calcium, gas, acid };
}

/** An indicator's colour and tint at pH: { color: linear 0..1 channels, tint }. */
function shownAt(s, pH) {
  const st = s.indicator, i = st.findIndex(([p]) => p > pH);
  const a = i < 0 ? st[st.length - 1] : st[Math.max(0, i - 1)], b = i < 0 ? a : st[i];
  const x = b[0] > a[0] ? Math.min(1, Math.max(0, (pH - a[0]) / (b[0] - a[0]))) : 0, A = linear(a[1]), B = linear(b[1]);
  return { color: A.map((c, j) => c + (B[j] - c) * x), tint: s.tint * ((a[2] ?? 1) + ((b[2] ?? 1) - (a[2] ?? 1)) * x) };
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
    for (const [sol, n] of Object.entries(s.mol || {})) osm += v * n * SOLUTES[sol].i;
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
   for an hour is unharmed.
   catalase: strength per gram against dry yeast's (lab/enzymes.js), for a core bubbling in 3% peroxide:
   some 10 to 20 mL of oxygen from 2 g in ten minutes, an order of magnitude. */
export const TISSUES = {
  potato: { name: 'potato tuber', density: 1.08, water: 0.79, inactive: 0.35, psiS: -0.95, psiP: 0.2, eps: 1.5, tau: 35 * 60, Tm: 55, starch: true, catalase: 0.002 },
};

const amounts = (contents) => Object.entries(contents || {}).filter(([, v]) => v > 1e-9);

export const liquidML = (contents) => amounts(contents).reduce((a, [k, v]) => a + (substance(k).phase === 'liquid' ? v : 0), 0);

/** The SOLUTES key `of` names: itself, or the solute a powder dissolves into ('salt' → 'nacl'). */
export const soluteOf = (of) => (SOLUTES[of] ? of : (SUBSTANCES[of] || DECLARED.get(of))?.dissolves || null);
/** Units amountOf answers in: a solute's, and any other substance's. */
export const AMOUNT_UNITS = { solute: ['g', 'mg', 'M', 'mM'], other: ['mL', 'g', 'mg'] };
/** mmol of a SOLUTES entry dissolved in contents, signed as `dissolved` is. */
export const mmolOf = (contents, sol) => Object.entries(contents || {}).reduce((a, [k, v]) => { const s = substance(k); return a + v * ((s.phase === 'liquid' && s.molar?.[sol]) || s.mol?.[sol] || 0); }, 0);
/** How much of `of` contents hold, in unit (a spec table column's `of`). A solute counts dissolved and
 *  still powder in g or mg, and only dissolved in M or mM, per litre of the liquid; any other
 *  substance its own amount in mL, or its mass. */
export function amountOf(contents, of, unit) {
  const sol = soluteOf(of), k = unit === 'mg' || unit === 'mM' ? 1000 : 1;
  if (sol) {
    let L = 0, powder = 0;
    const dissolved = mmolOf(Object.fromEntries(amounts(contents)), sol) / 1000;
    for (const [key, v] of amounts(contents)) {
      const s = substance(key);
      if (s.phase === 'liquid') L += v;
      if (s.dissolves === sol) powder += grams(key, v) / SOLUTES[sol].mw;
    }
    if (unit === 'M' || unit === 'mM') return L > 0 ? (dissolved / (L / 1000)) * k : 0;
    return (dissolved + powder) * SOLUTES[sol].mw * k;
  }
  const v = amounts(contents).reduce((a, [key, x]) => a + (key === of ? x : 0), 0);
  return unit === 'mL' ? v : grams(of, v) * k;
}

/* An acid or a base by what it is, never tagged: its own pH, or the charge its solute brings. */
const sour = (s) => (s.pH != null ? (s.pH <= 5 ? 'acid' : s.pH >= 9 ? 'base' : null) : (() => { const q = [s.dissolves, ...Object.keys(s.molar || {}), ...Object.keys(s.mol || {})].reduce((a, k) => a + (SOLUTES[k]?.ions?.sid || 0), 0); return q < 0 ? 'acid' : q > 0 ? 'base' : null; })());
/** Whether a substance is or carries prop (PROPERTIES). */
export const carries = (key, prop) => { const s = substance(key); return (s.has || []).includes(prop) || s.enzyme?.kind === prop || s.cells?.kind === prop || ((prop === 'acid' || prop === 'base') && sour(s) === prop); };
export const has = (contents, prop) => amounts(contents).some(([k]) => carries(k, prop));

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

const DYE_FULL = 1.6;   // an indicator is strong enough to show in drops; past this depth of colour more of it reads no darker, so its hue stays legible undiluted
/** A layer's colour. Tinted substances absorb by Beer-Lambert: each channel transmits
 *  colour^(fraction × tint × depth), so a dye diluted into clear buffer fades toward the clear
 *  colour, and a deeper vessel reads darker. Clear ones show `clear` (the vessel's own colour for a
 *  clear liquid) or, with none, their own, mixed by volume. An indicator takes the colour of the
 *  layer's pH, so subs carries the layer's solutes too. */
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
  const out = [1, 1, 1], pH = tinted.some(([k]) => substance(k).indicator) ? readPH(subs) ?? 7 : 7;
  for (const [k, v] of tinted) {
    const s = substance(k), I = s.indicator ? shownAt(s, pH) : { color: linear(s.color), tint: s.tint }, x = (v / total) * I.tint * depth, e = (s.has || []).includes('ph-indicator') ? DYE_FULL * -Math.expm1(-x / DYE_FULL) : x;
    I.color.forEach((c, i) => { out[i] *= Math.max(c, 1e-4) ** e; });
  }
  return toHex(out);
}

const MURK = 55, SHED = 0.02;   // per g/mL per cm: 0.1 g of yeast in 100 mL is hazy across a bottle, 1 g opaque. SHED: the share granules give up unstirred
/** What hangs in a container's liquid: k 0 clear … 1 opaque, by grams per mL, the depth looked through and
 *  how mixed it is (powder nobody has stirred sheds a little; a ready suspension needs no mixing). */
export function cloudOf(contents, { mixed = 1, depth = 1 } = {}) {
  const mL = liquidML(contents), mix = [0, 0, 0];
  let x = 0;
  if (!(mL > 0)) return null;
  for (const [k, v] of amounts(contents)) {
    const s = substance(k), C = s.clouds;
    if (!C) continue;
    const g = v * s.density * (C.share ?? 1) * (s.phase === 'solid' ? SHED + (1 - SHED) * mixed : 1);
    x += g;
    linear(C.color).forEach((c, i) => { mix[i] += c * g; });
  }
  return x > 0 ? { k: -Math.expm1((-MURK * depth * x) / mL), color: toHex(mix.map((c) => c / x)) } : null;
}
export function streamColor(contents) {
  const base = layerColor(contents), C = cloudOf(contents);
  if (!C) return base;
  const a = linear(base), b = linear(C.color);
  return toHex(a.map((v, i) => v + (b[i] - v) * C.k));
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
