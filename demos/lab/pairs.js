/* What a Bio 101 student would expect of two substances in one tube, written from the science and not
 * from lab/rules.js. tools/check-chemistry.mjs --pairs mixes every pair on the shelf and compares.
 *
 *   PAIRS    [these, with these, what shows, { when, rule, gap }]
 *              when   'hot' (boiling bath) or 'lit'; without, at room temperature
 *              rule   the one that must run, where any wet pair sets off another (osmosis)
 *              gap    true: the library does not do it yet. The checker fails when it starts to
 *   NOTHING  [these, with these, why, { gap }]: pairs that must set nothing off
 *
 * A pair in neither list is one nobody has an opinion on: --all prints those that react. */
const ACIDS = ['vinegar', 'lemon-juice', 'hcl-0.1M'], PINEAPPLE = ['pineapple-juice', 'pineapple-juice-canned'];
const YEAST = ['yeast', 'yeast-suspension'], INDICATORS = ['cabbage-juice', 'bromothymol-blue', 'phenolphthalein', 'universal-indicator'];
const HOT = { when: 'hot' };

export const PAIRS = [
  // acids and bases
  [[...ACIDS, ...PINEAPPLE], ['baking-soda', 'calcium-carbonate'], 'fizzes'],
  [['juice'], ['baking-soda', 'calcium-carbonate'], 'fizzes: strawberry juice is about pH 3.5'],
  [INDICATORS, [...ACIDS, 'ammonia', 'naoh-0.1M', 'baking-soda', 'water', 'milk', 'phosphate-buffer'], 'takes the colour of its pH'],
  [['egg'], [...ACIDS, ...PINEAPPLE], 'loses shell'],
  [['dpip'], ['vinegar', 'hcl-0.1M'], 'turns pink in acid'],

  // enzymes and yeast
  [['peroxide'], YEAST, 'foams'],
  [['peroxide'], ['pulp', 'banana-pulp', 'kiwi-pulp', 'potato core'], 'foams: living tissue has catalase'],
  [YEAST, ['glucose', 'fructose', 'sucrose', 'maltose', 'glucose-solution', 'maltose-solution', 'sucrose-0.5M', 'corn-syrup', ...PINEAPPLE], 'ferments'],
  [YEAST, ['juice'], 'ferments: strawberry juice has sugar'],
  [['saliva', 'amylase-solution'], ['starch-solution'], 'digests the starch'],
  [['lactase-drops'], ['milk', 'lactose'], 'frees glucose'],
  [['milk'], ['rennet'], 'sets to curd'],

  // food tests, and what a few drops of a dye show
  [['lugol'], ['starch', 'starch-solution'], 'blue-black'],
  [['lugol'], ['potato core'], 'blue-black', { rule: 'stain' }],
  [['lugol', 'dpip'], ['lemon-juice', 'pineapple-juice', 'juice', 'pulp'], 'loses its colour: vitamin C'],
  [['dpip'], ['chloroplasts'], 'loses its blue', { when: 'lit' }],
  [['benedicts'], ['glucose', 'fructose', 'maltose', 'lactose', 'glucose-solution', 'maltose-solution', 'milk'], 'green to brick red', HOT],
  [['benedicts'], ['corn-syrup', 'juice', 'pulp', 'cabbage-juice', ...PINEAPPLE], 'green to brick red: glucose and fructose', { when: 'hot', rule: 'benedicts' }],
  [['biuret'], ['egg-white', 'milk', 'gelatin-solution'], 'violet'],
  [['bradford-reagent'], ['egg-white', 'milk', 'gelatin-solution'], 'turns blue'],
  [['sudan'], ['vegetable-oil', 'milk'], 'stains the fat red'],

  // proteins, starch and fat changing form
  [['milk'], [...ACIDS, ...PINEAPPLE, 'isopropanol', 'ethanol-95'], 'curdles'],
  [['egg-white'], [...ACIDS, 'isopropanol', 'ethanol-95'], 'turns white and clumps'],
  [['gelatin-solution'], ['pineapple-juice'], 'will not set: its protease cuts the gelatin'],
  [['water'], ['egg-white'], 'cooks white', { when: 'hot' }],
  [['water'], ['starch'], 'thickens', { when: 'hot' }],
  [['vegetable-oil'], ['dish-soap', 'extraction-buffer'], 'the oil mixes in'],

  // cells
  [['extraction-buffer'], ['pulp'], 'frees the DNA'],
  [['dish-soap', 'extraction-buffer'], ['banana-pulp', 'kiwi-pulp'], 'frees the DNA'],
  [['potato core'], ['water', 'nacl-0.5M', 'sucrose-0.5M', 'corn-syrup'], 'gains or loses water', { rule: 'osmosis' }],
];

export const NOTHING = [
  [['calcium-carbonate'], ['milk', 'saliva'], 'takes up a trace, with no gas'],
  [['egg'], ['milk'], 'takes 1% of a shell in three days'],
  [['egg'], ['water', 'corn-syrup', 'nacl-0.5M'], 'no acid'],
  [['peroxide'], ['water', 'salt', 'sucrose', 'glucose', 'baking-soda', 'vinegar'], 'no enzyme'],
  [YEAST, ['lactose', 'starch', 'starch-solution', 'milk', 'salt', 'water'], 'no sugar yeast can use'],
  [['gelatin-solution'], ['pineapple-juice-canned', 'water'], 'no live protease'],
  [['bradford-reagent'], ['water', 'glucose', 'starch-solution'], 'no protein'],
  [['lactase-drops'], ['sucrose', 'maltose', 'water'], 'no lactose'],
  [['saliva', 'amylase-solution'], ['sucrose', 'lactose', 'glucose', 'egg-white', 'vegetable-oil', 'water'], 'no starch'],
  [['lugol'], ['water', 'glucose', 'sucrose', 'egg-white', 'vegetable-oil'], 'no starch'],
  [['benedicts'], ['water', 'sucrose', 'starch-solution', 'vegetable-oil'], 'no reducing sugar'],
  [['biuret'], ['water', 'glucose', 'sucrose', 'starch-solution', 'vegetable-oil'], 'no protein'],
  [['sudan'], ['water', 'glucose', 'egg-white', 'starch-solution'], 'no fat'],
  [['baking-soda'], ['water', 'salt', 'sucrose', 'ammonia', 'naoh-0.1M', 'milk'], 'no acid'],
  [['dpip'], ['water', 'chloroplasts-boiled'], 'nothing to reduce it'],
];
