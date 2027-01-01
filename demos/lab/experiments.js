/* Experiments and their textbook results: what a student should see, with no lab, page or model in
 * the way. tools/check-chemistry.mjs runs each on lab/rules.js and compares. Data only.
 *
 * Write `expect` from the science, never from what the code prints. A row that fails because the
 * library lacks the chemistry gets `gap`, saying what is missing; the checker fails when a gap row
 * starts to pass, so the note is taken off with the fix.
 *
 * A ROW  { id, from, read, at, arms, expect, why, gap }
 *   from     the requests (gen/requests/<slug>.md) it comes from; none: a standard class experiment
 *   read     what is measured, a key of READS in the checker
 *   at       real seconds after the last thing is added
 *   arms     { name: ARM }: the conditions compared
 *   expect   'cold < warm'   by a difference a student would notice (READS says how much)
 *            'a ~ b'         no such difference        'a = 0' · 'a > 5' · 'a < 5' · 'a 70..130'
 *            'a is red|pink' · 'a not blue'            for a colour
 *   missing  in place of arms and expect: what the bench cannot set up at all, with `result` in words
 * AN ARM  { in, add, C, lit, soak }
 *   in       contents at the start: a number is mL, '2 g' grams
 *   add      [[secs, contents], ...] added later
 *   C        °C held: a number, or [[from secs, °C], ...]. 22 without
 *   lit      a lamp on it: 1, or its brightness against that
 *   soak     [{ secs, in, C }, ...]: an egg or a potato core moved through these containers; `at` is unused
 */
const MIN = 60, HR = 3600, DAY = 86400;
/* Boiled ten minutes, cooled, then the rest added. */
const boiled = (first, then, more = {}) => ({ in: first, C: [[0, 100], [600, more.C ?? 22]], add: [[900, then]] });
/* Left to react, then tested in the same tube. */
const thenTest = (first, secs, reagent, more = {}) => ({ in: first, add: [[secs, reagent]], ...more });
/* Tested with Benedict's in a boiling bath. */
const hot = (c) => ({ in: { ...c, benedicts: 5 }, C: 100 });
const BUFFER = { 'dish-soap': 1, salt: '0.15 g', water: 9 }, BERRY = { pulp: 2, juice: 10 };
/* Mashed fruit, buffer, ten minutes, then alcohol on top. */
const extract = (buffer, alcohol = { isopropanol: 20 }) => ({ in: { ...BERRY, ...buffer }, add: [[600, alcohol]] });

/* What these requests' labs declare, as a generated spec writes it. */
export const DECLARED = [
  { id: 'cola', name: 'cola', phase: 'liquid', color: '#2c1509', density: 1.04, pH: 2.5 },
  { id: 'orange-juice', name: 'orange juice', phase: 'liquid', color: '#f2a22c', density: 1.04, pH: 3.8 },
];

export const EXPERIMENTS = [
  /* ---------- catalase ---------- */
  { id: 'catalase-temperature', from: ['catalase-temperature', 'brody-enzymes-temperature', 'edit-catalase-yeast-ben-boiled'], read: 'gas', at: 30,
    arms: { ice: { in: { peroxide: 10 }, C: 0, add: [[60, { yeast: '0.5 g' }]] }, room: { in: { peroxide: 10 }, add: [[60, { yeast: '0.5 g' }]] }, warm: { in: { peroxide: 10 }, C: 37, add: [[60, { yeast: '0.5 g' }]] }, boiled: boiled({ water: 5, yeast: '0.5 g' }, { peroxide: 10 }) },
    expect: ['ice < room < warm', 'boiled = 0'], why: 'molecules collide faster warm; boiling unfolds the enzyme for good' },
  { id: 'catalase-amount', from: ['edit-catalase-yeast-rosa-three-amounts'], read: 'gas', at: 20,
    arms: { small: { in: { peroxide: 10 }, add: [[1, { yeast: '0.25 g' }]] }, medium: { in: { peroxide: 10 }, add: [[1, { yeast: '0.5 g' }]] }, big: { in: { peroxide: 10 }, add: [[1, { yeast: '1 g' }]] } },
    expect: ['small < medium < big'], why: 'more enzyme, faster' },
  { id: 'catalase-amount-end', read: 'gas', at: 2 * HR,
    arms: { small: { in: { peroxide: 10 }, add: [[1, { yeast: '0.25 g' }]] }, big: { in: { peroxide: 10 }, add: [[1, { yeast: '1 g' }]] } },
    expect: ['small ~ big', 'big 90..120'], why: 'an enzyme is not used up; 8.8 mmol of peroxide makes 4.4 mmol of oxygen, about 107 mL' },
  { id: 'catalase-substrate', read: 'gas', at: 2 * HR,
    arms: { none: { in: { water: 10, yeast: '0.5 g' } }, half: { in: { water: 5, peroxide: 5, yeast: '0.5 g' } }, full: { in: { peroxide: 10, yeast: '0.5 g' } } },
    expect: ['none = 0', 'none < half < full', 'half 45..60'], why: 'the oxygen comes from the peroxide' },
  { id: 'catalase-6-percent', from: ['dylan-elephant-toothpaste'], read: 'gas', at: HR,
    arms: { three: { in: { peroxide: 10, yeast: '1 g' } }, six: { in: { 'peroxide-6': 10, yeast: '1 g' } } },
    expect: ['three < six', 'six 190..230'], why: 'twice the peroxide, twice the oxygen', gap: 'no peroxide stronger than 3%, and a spec cannot declare one' },
  { id: 'catalase-pH', from: ['kenji-catalase-ph'], read: 'gas', at: 20,
    arms: { vinegar: { in: { vinegar: 5, peroxide: 5 }, add: [[1, { yeast: '0.5 g' }]] }, water: { in: { water: 5, peroxide: 5 }, add: [[1, { yeast: '0.5 g' }]] }, pH11: { in: { 'buffer-pH11': 5, peroxide: 5 }, add: [[1, { yeast: '0.5 g' }]] } },
    expect: ['vinegar < water', 'pH11 < water'], why: 'catalase works best near pH 7' },
  { id: 'catalase-controls', from: ['daniela-catalase-foods'], read: 'gas', at: HR,
    arms: { alone: { in: { peroxide: 10 } }, salt: { in: { peroxide: 10, salt: '1 g' } }, sugar: { in: { peroxide: 10, sucrose: '1 g' } }, saltwater: { in: { 'nacl-0.1M': 10, yeast: '0.5 g' } } },
    expect: ['alone = 0', 'salt = 0', 'sugar = 0', 'saltwater = 0'], why: 'no enzyme or no peroxide, no foam' },
  { id: 'catalase-potato', from: ['daniela-catalase-foods'], read: 'gasOff', arms: { peroxide: { soak: [{ secs: 10 * MIN, in: { peroxide: 10 } }] }, water: { soak: [{ secs: 10 * MIN, in: { water: 10 } }] } },
    expect: ['water < peroxide', 'water = 0'], why: 'potato is the classic plant source of catalase', gap: 'a potato core carries no catalase' },
  { id: 'catalase-strawberry', from: ['daniela-catalase-foods'], read: 'gas', at: 10 * MIN, arms: { fruit: { in: { peroxide: 10, pulp: 3 } } },
    expect: ['fruit > 1'], why: 'nearly every living tissue has catalase, and mashing lets it out', gap: 'pulp carries no catalase' },
  { id: 'catalase-soap', from: ['dylan-elephant-toothpaste'], read: 'froth', at: 5 * MIN,
    arms: { plain: { in: { peroxide: 10, yeast: '1 g' } }, soap: { in: { peroxide: 10, 'dish-soap': 1, yeast: '1 g' } } },
    expect: ['plain < soap'], why: 'soap holds the oxygen as bubbles, which is what makes it toothpaste', gap: 'foam does not read detergent' },
  { id: 'catalase-warms', from: ['dylan-elephant-toothpaste'], read: 'warmth', at: 5 * MIN, arms: { tube: { in: { peroxide: 50, yeast: '4 g' } } },
    expect: ['tube > 5'], why: 'splitting peroxide gives off 98 kJ a mole, enough to warm 3% by about 20 °C', gap: 'no reaction gives off heat' },

  /* ---------- amylase ---------- */
  { id: 'amylase-iodine', from: ['fatima-amylase-saliva'], read: 'colour', at: 10,
    arms: { start: thenTest({ 'starch-solution': 5, 'amylase-solution': 1 }, 1, { lugol: 0.2 }), digested: thenTest({ 'starch-solution': 5, 'amylase-solution': 1 }, 20 * MIN, { lugol: 0.2 }), control: thenTest({ 'starch-solution': 5, water: 1 }, 20 * MIN, { lugol: 0.2 }) },
    expect: ['start is blue|violet|black', 'digested is yellow|orange|brown', 'control is blue|violet|black'], why: 'iodine is blue-black only with starch, and amylase has cut it up' },
  { id: 'amylase-temperature', from: ['brody-enzymes-temperature'], read: 'sugar', at: 2 * MIN,
    arms: { ice: { in: { 'starch-solution': 10 }, C: 0, add: [[60, { saliva: 1 }]] }, room: { in: { 'starch-solution': 10 }, add: [[60, { saliva: 1 }]] }, body: { in: { 'starch-solution': 10 }, C: 37, add: [[60, { saliva: 1 }]] }, boiled: boiled({ saliva: 1 }, { 'starch-solution': 10 }, { C: 37 }) },
    expect: ['ice < room < body', 'boiled = 0'], why: 'salivary amylase is best at 37 °C and boiling denatures it' },
  { id: 'amylase-pH', read: 'sugar', at: 3 * MIN,
    arms: { pH3: { in: { 'starch-solution': 5, 'buffer-pH3': 5 }, add: [[1, { saliva: 1 }]] }, pH7: { in: { 'starch-solution': 5, 'buffer-pH7': 5 }, add: [[1, { saliva: 1 }]] }, pH10: { in: { 'starch-solution': 5, 'buffer-pH10': 5 }, add: [[1, { saliva: 1 }]] } },
    expect: ['pH3 < pH7', 'pH10 < pH7'], why: 'it works in the mouth and stops in the stomach' },
  { id: 'amylase-makes-sugar', read: 'colour', at: 5 * MIN,
    arms: { digested: { in: { 'starch-solution': 5, saliva: 1 }, C: [[0, 37], [1800, 100]], add: [[1800, { benedicts: 5 }]] }, control: { in: { 'starch-solution': 5, water: 1 }, C: [[0, 37], [1800, 100]], add: [[1800, { benedicts: 5 }]] } },
    expect: ['digested is green|yellow|orange|brown|red', 'control is blue'], why: 'the maltose it makes is a reducing sugar' },
  { id: 'amylase-specific', read: 'sugar', at: 30 * MIN, arms: { starch: { in: { 'starch-solution': 10, saliva: 1 } }, sucrose: { in: { 'sucrose-0.1M': 10, saliva: 1 } } },
    expect: ['sucrose = 0', 'sucrose < starch'], why: 'an enzyme fits one substrate' },
  { id: 'amylase-cooked-starch', read: 'sugar', at: 10 * MIN,
    arms: { raw: { in: { water: 20, starch: '0.5 g' }, add: [[900, { saliva: 1 }]] }, cooked: { in: { water: 20, starch: '0.5 g' }, C: [[0, 95], [600, 22]], add: [[900, { saliva: 1 }]] } },
    expect: ['raw < cooked'], why: 'cooking bursts the granules and lets amylase in', gap: 'cornstarch does not cook' },

  /* ---------- yeast ---------- */
  { id: 'yeast-sugars', from: ['diego-yeast-sugars'], read: 'gas', at: 40 * MIN,
    arms: Object.fromEntries(['glucose', 'sucrose', 'fructose', 'maltose', 'lactose', 'starch'].map((s) => [s, { in: { water: 100, yeast: '7 g', [s]: '10 g' }, C: 36 }]).concat([['none', { in: { water: 100, yeast: '7 g' }, C: 36 }]])),
    expect: ['lactose = 0', 'none = 0', 'starch = 0', 'glucose > 100', 'sucrose > 100', 'fructose > 100', 'maltose < glucose'], why: 'yeast has no lactase, and no amylase' },
  { id: 'yeast-temperature', read: 'gas', at: 40 * MIN,
    arms: { fridge: { in: { water: 100, yeast: '7 g', sucrose: '10 g' }, C: 5 }, room: { in: { water: 100, yeast: '7 g', sucrose: '10 g' } }, warm: { in: { water: 100, yeast: '7 g', sucrose: '10 g' }, C: 36 }, boiled: boiled({ water: 100, yeast: '7 g' }, { sucrose: '10 g' }, { C: 36 }) },
    expect: ['fridge < room < warm', 'boiled = 0'], why: 'its enzymes speed up with warmth, and boiled yeast is dead' },
  { id: 'yeast-ethanol', read: 'ethanol', at: DAY, arms: { sugar: { in: { water: 100, yeast: '7 g', glucose: '5 g' }, C: 30 }, none: { in: { water: 100, yeast: '7 g' }, C: 30 } },
    expect: ['none = 0', 'sugar 50..58'], why: 'two ethanol for each glucose: 27.7 mmol makes 55.5' },
  { id: 'yeast-mouthwash', from: ['lily-mouthwash-yeast'], read: 'gas', at: HR,
    arms: { water: { in: { water: 150, yeast: '3 g', sucrose: '4 g' }, C: 36 }, alcohol: { in: { water: 90, isopropanol: 60, yeast: '3 g', sucrose: '4 g' }, C: 36 } },
    expect: ['alcohol < water'], why: 'a third alcohol kills yeast', gap: 'alcohol does not harm yeast' },
  { id: 'yeast-foams-soon', from: ['lily-mouthwash-yeast'], read: 'gas', at: 20 * MIN, arms: { cup: { in: { water: 150, yeast: '3 g', sucrose: '4 g' }, C: 36 } },
    expect: ['cup > 5'], why: 'a teaspoon of yeast in warm sugar water foams within 10 to 20 minutes: how a baker proofs it', gap: 'the first gas all stays dissolved, so a dilute cup shows none for over 20 minutes' },
  { id: 'yeast-salt', read: 'gas', at: 40 * MIN,
    arms: { plain: { in: { water: 100, yeast: '7 g', sucrose: '10 g' }, C: 36 }, salty: { in: { water: 100, yeast: '7 g', sucrose: '10 g', salt: '15 g' }, C: 36 } },
    expect: ['salty < plain'], why: 'strong salt draws water out of the cells, which is why bakers keep it off the yeast', gap: 'salt does not slow yeast' },
  { id: 'yeast-indicator', read: 'colour', at: HR,
    arms: { fed: { in: { water: 50, yeast: '2 g', glucose: '2 g', 'bromothymol-blue': 1 }, C: 36 }, unfed: { in: { water: 50, glucose: '2 g', 'bromothymol-blue': 1 }, C: 36 } },
    expect: ['fed is yellow', 'unfed is green|blue'], why: 'the carbon dioxide it makes turns the water acid' },
  { id: 'yeast-foods', read: 'gas', at: HR, arms: { juice: { in: { 'pineapple-juice-canned': 50, yeast: '3 g' }, C: 36 }, syrup: { in: { 'corn-syrup': 10, water: 90, yeast: '3 g' }, C: 36 }, milk: { in: { milk: 50, yeast: '3 g' }, C: 36 } },
    expect: ['juice > 10', 'syrup > 10', 'milk = 0'], why: 'fruit and syrup hold sugars yeast can use, milk only lactose' },
  { id: 'yeast-strawberry', read: 'gas', at: HR, arms: { berries: { in: { juice: 50, yeast: '3 g' }, C: 36 } }, expect: ['berries > 10'], why: 'strawberries are about 4% glucose and fructose', gap: 'strawberry juice states no sugar' },
  { id: 'yeast-lactase', read: 'gas', at: 2 * HR, arms: { milk: { in: { milk: 50, yeast: '3 g' }, C: 36 }, treated: { in: { milk: 50, yeast: '3 g', 'lactase-drops': 1 }, C: 36 } },
    expect: ['milk < treated'], why: 'lactase splits lactose into sugars yeast can use', gap: 'no lactase rule' },

  /* ---------- other enzymes and proteins ---------- */
  { id: 'lactase-milk', from: ['aisha-lactase-milk'], read: 'glucose', at: 30 * MIN, arms: { control: { in: { milk: 100 } }, lactase: { in: { milk: 100, 'lactase-drops': 1 } }, boiled: boiled({ 'lactase-drops': 1 }, { milk: 100 }) },
    expect: ['control = 0', 'control < lactase', 'boiled < lactase'], why: 'a glucose strip reads the glucose lactase frees, and not lactose', gap: 'no lactase rule, and milk states its lactose only to Benedict\'s' },
  { id: 'milk-acids', from: ['marcus-milk-acids'], read: 'curds', at: 10 * MIN,
    arms: { lemon: { in: { milk: 250 }, C: 60, add: [[1, { 'lemon-juice': 30 }]] }, vinegar: { in: { milk: 250 }, C: 60, add: [[1, { vinegar: 30 }]] }, water: { in: { milk: 250 }, C: 60, add: [[1, { water: 30 }]] }, soda: { in: { milk: 250, 'baking-soda': '2 g' }, C: 60 } },
    expect: ['water = 0', 'soda = 0', 'lemon > 3', 'vinegar > 3'], why: 'casein clumps near pH 4.6', gap: 'no curdling' },
  { id: 'milk-rennet', read: 'curds', at: 30 * MIN, arms: { cold: { in: { milk: 100 }, C: 4, add: [[60, { rennet: 0.5 }]] }, warm: { in: { milk: 100 }, C: 37, add: [[60, { rennet: 0.5 }]] }, boiled: boiled({ rennet: 0.5 }, { milk: 100 }, { C: 37 }) },
    expect: ['cold < warm', 'boiled = 0', 'warm > 1'], why: 'chymosin cuts the casein that keeps milk proteins apart', gap: 'no curdling' },
  { id: 'egg-white-denatures', from: ['priya-egg-white-acid'], read: 'curds', at: 30 * MIN,
    arms: { water: { in: { 'egg-white': 15, water: 30 } }, lemon: { in: { 'egg-white': 15, 'lemon-juice': 30 } }, vinegar: { in: { 'egg-white': 15, vinegar: 30 } }, alcohol: { in: { 'egg-white': 15, isopropanol: 30 } }, heat: { in: { 'egg-white': 15, water: 30 }, C: 90 } },
    expect: ['water = 0', 'lemon > 0.1', 'vinegar > 0.1', 'alcohol > 0.1', 'heat > 0.5'], why: 'acid, alcohol and heat all unfold its proteins, which then clump and turn white', gap: 'no protein denatures visibly' },
  { id: 'gelatin-pineapple', from: ['leilani-pineapple-gelatin'], missing: 'gelatin, and a set or runny state', result: 'fresh pineapple and kiwi: runny; canned, microwaved and none: set' },
  { id: 'bradford', from: ['arjun-bradford-assay'], read: 'colour', at: 5 * MIN, arms: { protein: { in: { 'bradford-reagent': 5, 'egg-white': 0.1 } }, water: { in: { 'bradford-reagent': 5, water: 0.1 } } },
    expect: ['protein is blue', 'water is brown|red|orange'], why: 'the dye turns from brown to blue when it binds protein', gap: 'no Bradford reagent' },

  /* ---------- food tests ---------- */
  { id: 'test-iodine', from: ['noah-macromolecule-unknowns'], read: 'colour', at: MIN,
    arms: { starch: { in: { 'starch-solution': 2, lugol: 0.15 } }, cornstarch: { in: { water: 10, starch: '0.5 g', lugol: 0.5 } }, glucose: { in: { 'glucose-solution': 2, lugol: 0.15 } }, egg: { in: { 'egg-white': 2, lugol: 0.15 } }, water: { in: { water: 2, lugol: 0.15 } } },
    expect: ['starch is blue|violet|black', 'cornstarch is blue|violet|black', 'glucose is yellow|orange|brown', 'egg is yellow|orange|brown', 'water is yellow|orange|brown'], why: 'iodine sits in starch\'s coil' },
  { id: 'test-benedicts', from: ['noah-macromolecule-unknowns', 'jasmine-lunch-sugar'], read: 'colour', at: 5 * MIN,
    arms: { glucose: hot({ 'glucose-solution': 2 }), fructose: hot({ 'fructose-0.1M': 2 }), maltose: hot({ 'maltose-0.1M': 2 }), milk: hot({ milk: 2 }), sucrose: hot({ 'sucrose-0.1M': 2 }), starch: hot({ 'starch-solution': 2 }), water: hot({ water: 2 }), unheated: { in: { 'glucose-solution': 2, benedicts: 5 } } },
    expect: ['glucose not blue', 'fructose not blue', 'maltose not blue', 'milk not blue', 'sucrose is blue', 'starch is blue', 'water is blue', 'unheated is blue'], why: 'a free aldehyde or ketone reduces the copper; sucrose has none, and lactose does' },
  { id: 'test-benedicts-fruit', from: ['jasmine-lunch-sugar'], read: 'colour', at: 5 * MIN, arms: { syrup: hot({ 'corn-syrup': 1 }), pineapple: hot({ 'pineapple-juice-canned': 2 }), strawberry: hot({ juice: 2 }) },
    expect: ['syrup not blue|violet', 'pineapple not blue|violet', 'strawberry is green|yellow|orange|brown|red'], why: 'fruit juice is full of glucose and fructose', gap: 'corn syrup and pineapple state their glucose but not as a reducing sugar; strawberry juice states none' },
  { id: 'test-benedicts-hydrolysis', read: 'sugar', at: 10 * MIN, arms: { plain: { in: { 'sucrose-0.1M': 10, water: 5 }, C: 100 }, acid: { in: { 'sucrose-0.1M': 10, 'hcl-1M': 5 }, C: 100 } },
    expect: ['plain = 0', 'plain < acid'], why: 'boiled in acid, sucrose splits into glucose and fructose, which do react', gap: 'acid does not split sucrose' },
  { id: 'test-biuret', from: ['noah-macromolecule-unknowns'], read: 'colour', at: 10 * MIN, arms: { egg: { in: { 'egg-white': 1, biuret: 2 } }, milk: { in: { milk: 1, biuret: 2 } }, glucose: { in: { 'glucose-solution': 2, biuret: 2 } }, water: { in: { water: 2, biuret: 2 } } },
    expect: ['egg is violet', 'milk is violet', 'glucose is blue', 'water is blue'], why: 'copper binds peptide bonds' },
  { id: 'test-sudan', read: 'top', at: 5 * MIN, arms: { oil: { in: { water: 5, 'vegetable-oil': 2, sudan: 0.2 } } }, expect: ['oil is red|orange|pink'], why: 'the dye dissolves in the oil, which floats' },
  { id: 'oil-water', read: 'layers', at: 10 * MIN, arms: { water: { in: { water: 10, 'vegetable-oil': 5 } }, soap: { in: { water: 10, 'vegetable-oil': 5, 'dish-soap': 2 } } },
    expect: ['water 2..2', 'soap 1..1'], why: 'soap breaks oil into droplets that stay mixed in, as bile does', gap: 'soap does not emulsify oil' },

  /* ---------- acids, bases, buffers ---------- */
  { id: 'buffer-acid', from: ['chloe-buffers-antacid'], read: 'pH', at: 5 * MIN,
    arms: { water: { in: { water: 25, 'hcl-0.1M': 1.5 } }, buffer: { in: { 'phosphate-buffer': 25, 'hcl-0.1M': 1.5 } }, tums: { in: { water: 25, 'calcium-carbonate': '0.5 g', 'hcl-0.1M': 1.5 } } },
    expect: ['water < buffer', 'water < tums', 'water 2..2.6', 'buffer 6.5..7'], why: 'a buffer takes up the H⁺; water has nothing that does' },
  { id: 'buffer-base', read: 'pH', at: MIN, arms: { water: { in: { water: 25, 'naoh-0.1M': 1.5 } }, buffer: { in: { 'phosphate-buffer': 25, 'naoh-0.1M': 1.5 } } },
    expect: ['buffer < water', 'water 11.4..12', 'buffer 7..7.5'], why: 'a buffer works both ways' },
  { id: 'neutralise', read: 'pH', at: MIN, arms: { equal: { in: { 'hcl-0.1M': 10, 'naoh-0.1M': 10 } }, acid: { in: { 'hcl-0.1M': 10, 'naoh-0.1M': 5 } }, base: { in: { 'hcl-0.1M': 5, 'naoh-0.1M': 10 } } },
    expect: ['acid < equal < base', 'equal 6.5..7.5'], why: 'H⁺ and OH⁻ make water' },
  { id: 'household-pH', from: ['isabel-water-quality'], read: 'pH', at: MIN, arms: { lemon: { in: { 'lemon-juice': 20 } }, vinegar: { in: { vinegar: 20 } }, water: { in: { water: 20 } }, soda: { in: { water: 100, 'baking-soda': '2 g' } }, ammonia: { in: { ammonia: 20 } } },
    expect: ['lemon 2..2.6', 'vinegar 2.2..3', 'water 6.5..7.5', 'soda 8..8.6', 'ammonia 11..12'], why: 'the values on every pH chart' },
  { id: 'cabbage', from: ['camila-cabbage-indicator'], read: 'colour', at: MIN,
    arms: Object.fromEntries([['lemon', { 'lemon-juice': 50 }], ['vinegar', { vinegar: 50 }], ['water', { water: 50 }], ['soda', { water: 50, 'baking-soda': '2 g' }], ['ammonia', { ammonia: 50 }]].map(([k, c]) => [k, { in: { ...c, 'cabbage-juice': 30 } }])),
    expect: ['lemon is red|pink', 'vinegar is red|pink', 'water is violet|blue', 'soda is blue|green', 'ammonia is green|yellow'], why: 'its pigment gains and loses H⁺' },
  { id: 'bromothymol', read: 'colour', at: MIN, arms: { acid: { in: { vinegar: 10, 'bromothymol-blue': 0.3 } }, neutral: { in: { 'buffer-pH7': 10, 'bromothymol-blue': 0.3 } }, base: { in: { ammonia: 10, 'bromothymol-blue': 0.3 } } },
    expect: ['acid is yellow', 'neutral is green', 'base is blue'], why: 'it turns between pH 6 and 7.6' },
  { id: 'phenolphthalein', read: 'colour', at: MIN, arms: { acid: { in: { 'hcl-0.1M': 10, phenolphthalein: 0.2 } }, base: { in: { 'naoh-0.1M': 10, phenolphthalein: 0.2 } } },
    expect: ['acid is clear', 'base is pink|red'], why: 'colourless below pH 8.2' },
  { id: 'fizz', from: ['edit-salt-fizz-luca-lemon'], read: 'gas', at: 5 * MIN,
    arms: { vinegar: { in: { vinegar: 50, 'baking-soda': '2 g' } }, lemon: { in: { 'lemon-juice': 50, 'baking-soda': '2 g' } }, water: { in: { water: 50, 'baking-soda': '2 g' } }, salt: { in: { vinegar: 50, salt: '2 g' } } },
    expect: ['vinegar > 300', 'lemon > 300', 'water = 0', 'salt = 0'], why: 'acid and bicarbonate make carbon dioxide: 24 mmol is 580 mL, less what stays dissolved' },
  { id: 'fizz-limiting', read: 'gas', at: 5 * MIN, arms: { one: { in: { vinegar: 30, 'baking-soda': '1 g' } }, two: { in: { vinegar: 30, 'baking-soda': '2 g' } }, four: { in: { vinegar: 30, 'baking-soda': '4 g' } }, six: { in: { vinegar: 30, 'baking-soda': '6 g' } } },
    expect: ['one < two', 'four ~ six'], why: '30 mL of vinegar holds 25 mmol of acid, used up by 2.1 g of soda' },
  { id: 'fizz-cools', read: 'warmth', at: MIN, arms: { cup: { in: { vinegar: 50, 'baking-soda': '3 g' } } }, expect: ['cup < -1'], why: 'the reaction takes in heat, and the cup feels cold', gap: 'no reaction takes in heat' },
  { id: 'antacid', read: 'gas', at: 10 * MIN, arms: { acid: { in: { 'hcl-0.1M': 100, 'calcium-carbonate': '0.5 g' } }, water: { in: { water: 100, 'calcium-carbonate': '0.5 g' } } },
    expect: ['acid > 20', 'water = 0'], why: 'stomach acid dissolves chalk and frees carbon dioxide' },
  { id: 'dpip-vitamin-c', read: 'dye', at: 5 * MIN, arms: { water: { in: { dpip: 2, water: 2 } }, lemon: { in: { dpip: 2, 'lemon-juice': 2 } } },
    expect: ['lemon < water'], why: 'vitamin C reduces DPIP: the standard test for it', gap: 'no vitamin C' },

  /* ---------- DNA ---------- */
  { id: 'dna-buffer', from: ['omar-strawberry-no-salt'], read: 'dna', at: 10 * MIN,
    arms: { full: extract(BUFFER), 'no salt': extract({ 'dish-soap': 1, water: 9 }), 'no soap': extract({ salt: '0.15 g', water: 9 }), 'no alcohol': extract(BUFFER, { water: 20 }) },
    expect: ['no salt < full', 'no soap < full', 'no alcohol = 0', 'full > 20'], why: 'soap opens the membranes, salt lets the strands clump, alcohol brings them out' },
  { id: 'dna-no-salt-some', from: ['omar-strawberry-no-salt'], read: 'dna', at: 10 * MIN, arms: { 'no salt': extract({ 'dish-soap': 1, water: 9 }) }, expect: ['no salt > 1'], why: 'fruit carries some salts of its own: less DNA, not none', gap: 'pulp carries no salts, so no salt gives no DNA at all' },
  { id: 'dna-ethanol', read: 'dna', at: 10 * MIN, arms: { ethanol: extract(BUFFER, { 'ethanol-95': 20 }) }, expect: ['ethanol > 20'], why: 'ethanol is the other alcohol every protocol names', gap: 'no bottle of ethanol' },
  { id: 'dna-banana', from: ['destiny-banana-dna', 'edit-strawberry-paolo-kiwi'], read: 'dna', at: 10 * MIN, arms: { banana: { in: { 'banana-pulp': 10, ...BUFFER }, add: [[600, { isopropanol: 20 }]] } }, expect: ['banana > 1'], why: 'every cell has DNA', gap: 'only strawberry pulp holds DNA, and a spec cannot declare another' },

  /* ---------- light ---------- */
  { id: 'dpip-light', from: ['yuki-dpip-light-colour'], read: 'dye', at: 10 * MIN,
    arms: { light: { in: { dpip: 2, chloroplasts: 2 }, lit: 1 }, dark: { in: { dpip: 2, chloroplasts: 2 } }, boiled: { in: { dpip: 2, 'chloroplasts-boiled': 2 }, lit: 1 }, none: { in: { dpip: 2, water: 2 }, lit: 1 } },
    expect: ['light < dark', 'dark ~ none', 'boiled ~ none'], why: 'lit photosystems pass electrons to the dye' },
  { id: 'dpip-brightness', read: 'dye', at: 5 * MIN, arms: { near: { in: { dpip: 2, chloroplasts: 2 }, lit: 1 }, far: { in: { dpip: 2, chloroplasts: 2 }, lit: 0.25 } }, expect: ['near < far'], why: 'more light, more electrons', gap: 'light is on or off' },
  { id: 'dpip-amount', read: 'dye', at: 5 * MIN, arms: { little: { in: { dpip: 2, water: 1.5, chloroplasts: 0.5 }, lit: 1 }, lots: { in: { dpip: 2, chloroplasts: 2 }, lit: 1 } }, expect: ['lots < little'], why: 'more chloroplasts, more photosystems', gap: 'its pace does not read how much chloroplast there is' },
  { id: 'dpip-heated', read: 'dye', at: 10 * MIN, arms: { fresh: { in: { chloroplasts: 2 }, add: [[900, { dpip: 2 }]], lit: 1 }, boiled: { in: { chloroplasts: 2 }, C: [[0, 100], [600, 22]], add: [[900, { dpip: 2 }]], lit: 1 } }, expect: ['fresh < boiled'], why: 'boiling in the lab wrecks the photosystems as surely as a bottle marked boiled', gap: 'heating chloroplasts does nothing: only the bottle marked boiled is' },
  { id: 'dpip-light-colour', from: ['yuki-dpip-light-colour'], missing: 'the colour of a light', result: 'red and blue light reduce DPIP fast, green slowly' },

  /* ---------- osmosis ---------- */
  { id: 'potato-sucrose', from: ['amara-potato-sucrose', 'edit-osmosis-gemini-aaliyah-weigh-all'], read: 'core',
    arms: Object.fromEntries([0, 0.2, 0.3, 0.4, 0.6, 0.8].map((M) => [`${M} M`, { soak: [{ secs: 40 * MIN, in: M ? { [`sucrose-${M}M`]: 50 } : { water: 50 } }] }])),
    expect: ['0.8 M < 0.6 M < 0.4 M < 0.2 M < 0 M', '0 M > 2', '0.3 M -2..2', '0.8 M < -5'], why: 'water moves toward the lower water potential; potato balances near 0.3 M' },
  { id: 'potato-salt', from: ['potato-simple', 'potato-student', 'hannah-potato-salt', 'edit-osmosis-gemini-felix-salt', 'edit-potato-student-gemini-esther-graph'], read: 'core',
    arms: Object.fromEntries([0, 3, 6, 10].map((g) => [`${g} g`, { soak: [{ secs: 30 * MIN, in: { water: 100, ...(g ? { salt: `${g} g` } : {}) } }] }])),
    expect: ['10 g < 6 g < 3 g < 0 g', '0 g > 2', '3 g < -2'], why: 'salt pulls water out, and a gram of it counts for far more than a gram of sugar' },
  { id: 'potato-overnight', from: ['edit-potato-simple-gemini-imani-overnight'], read: 'core', arms: { half: { soak: [{ secs: 30 * MIN, in: { water: 100 } }] }, day: { soak: [{ secs: DAY, in: { water: 100 } }] }, 'two days': { soak: [{ secs: 2 * DAY, in: { water: 100 } }] } },
    expect: ['half < day', 'day ~ two days'], why: 'it stops changing at equilibrium' },
  { id: 'potato-boiled', from: ['luis-potato-boiled'], read: 'core', arms: { raw: { soak: [{ secs: HR, in: { 'sucrose-0.6M': 50 } }] }, boiled: { soak: [{ secs: 10 * MIN, in: { water: 200 }, C: 100 }, { secs: HR, in: { 'sucrose-0.6M': 50 } }] } },
    expect: ['raw < boiled'], why: 'boiled cells have no working membranes to hold solutes back' },
  { id: 'potato-solute', read: 'core', arms: { sucrose: { soak: [{ secs: HR, in: { 'sucrose-0.5M': 50 } }] }, glucose: { soak: [{ secs: HR, in: { 'glucose-0.5M': 50 } }] }, salt: { soak: [{ secs: HR, in: { 'nacl-0.5M': 50 } }] } },
    expect: ['sucrose ~ glucose', 'salt < sucrose'], why: 'osmosis counts particles, and salt splits into two' },
  { id: 'potato-warm', read: 'core', arms: { cold: { soak: [{ secs: 15 * MIN, in: { water: 100 }, C: 5 }] }, warm: { soak: [{ secs: 15 * MIN, in: { water: 100 }, C: 35 }] } },
    expect: ['cold < warm'], why: 'water moves faster warm', gap: 'osmosis does not read temperature' },
  { id: 'egg-drinks', from: ['nia-eggshell-soda'], read: 'shell', egg: true, arms: Object.fromEntries(['vinegar', 'cola', 'orange-juice', 'water'].map((k) => [k, { soak: [{ secs: 3 * DAY, in: { [k]: 250 } }] }])),
    expect: ['vinegar < cola < water', 'orange-juice < water', 'vinegar < 5', 'water > 99'], why: 'acid dissolves the shell, as far as there is acid to do it' },
  { id: 'egg-osmosis', read: 'eggMass', egg: true, arms: Object.fromEntries([['water', { water: 250 }], ['saline', { 'nacl-0.15M': 250 }], ['syrup', { 'corn-syrup': 250 }]].map(([k, c]) => [k, { soak: [{ secs: 2 * DAY, in: { vinegar: 250 } }, { secs: DAY, in: c }] }])),
    expect: ['syrup < saline < water', 'syrup < -20'], why: 'with the shell gone, its membrane lets only water through' },

  /* ---------- solutions ---------- */
  { id: 'salt-saturates', from: ['hannah-potato-salt'], read: 'undissolved', at: HR, arms: { ten: { in: { water: 100, salt: '10 g' } }, fifty: { in: { water: 100, salt: '50 g' } } },
    expect: ['ten = 0', 'fifty 11..17'], why: '100 mL of water holds about 36 g' },
  { id: 'starch-stays', read: 'undissolved', at: HR, arms: { starch: { in: { water: 100, starch: '5 g' } }, sugar: { in: { water: 100, sucrose: '5 g' } } }, expect: ['starch 4.9..5.1', 'sugar = 0'], why: 'starch grains do not dissolve in cold water' },

  /* ---------- what the bench cannot set up ---------- */
  { id: 'dialysis', from: ['rafael-dialysis-tubing'], missing: 'a bag whose membrane passes small molecules', result: 'bag blue-black, glucose in the beaker, no starch out, the bag heavier' },
  { id: 'agar-cubes', from: ['samuel-agar-cubes'], missing: 'agar an acid diffuses into', result: 'the same depth clears in each, so a smaller share of the big cube' },
  { id: 'elodea', from: ['mei-elodea-salt'], missing: 'a leaf whose cells plasmolyse', result: 'cytoplasm pulls off the wall in 5% salt and comes back in water' },
  { id: 'leaf-disks', from: ['andre-leaf-disks-lamp'], missing: 'leaf tissue that makes oxygen in light', result: 'the nearer the lamp, the sooner the disks float' },
  { id: 'pea-respiration', from: ['grace-pea-respiration'], missing: 'living seeds that use oxygen, and KOH', result: 'germinating at 25 °C > at 10 °C > dry and boiled, near none' },
  { id: 'berry-freezing', from: ['maya-strawberry-freezing'], missing: 'ice that breaks cells', result: 'the stronger the syrup, the less juice leaks' },
  { id: 'fraction-catalase', from: ['olivia-cell-fractionation'], missing: 'a centrifuge that sorts organelles', result: 'most foam from the fraction with the peroxisomes' },
  { id: 'spinach-pigments', from: ['ravi-spinach-pigments'], missing: 'pigments a solvent carries up paper (the pigments lab has its own)', result: 'carotene furthest, then xanthophyll, chlorophyll a, chlorophyll b' },
  { id: 'gram-stain', from: ['ingrid-gram-stain'], missing: 'cell walls that hold or lose a stain', result: 'S. epidermidis purple, E. coli pink' },
];

/* Requests with no chemistry in a container to check, and what each rests on. */
export const ELSEWHERE = {
  'anya-daphnia-caffeine': 'a living animal', 'jamal-exercise-heart-rate': 'a body', 'ethan-brine-shrimp-salt': 'a living animal',
  'carlos-aspirin-seeds': 'growing seeds', 'tyler-bean-seed-coat': 'a seed coat', 'jake-banana-ripening': 'ripening fruit', 'nadia-potometer': 'a transpiring plant', 'sofia-celery-fan': 'a transpiring plant',
  'elena-serial-dilution': 'growing colonies', 'jordan-streak-plate': 'growing colonies', 'kwame-antibiotic-disks': 'growing colonies', 'tariq-swab-plates': 'growing colonies',
  'malik-gel-food-dye': 'a gel', 'minh-pcr': 'a thermocycler', 'wei-meselson-stahl': 'an ultracentrifuge', 'tomas-cheek-onion-cells': 'a microscope', 'zoe-pond-water': 'a microscope',
};
