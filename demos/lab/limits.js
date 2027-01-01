/* Sizes and ranges that the props, the verbs, the bench and the generated-lab checker all read. No
 * THREE and no imports, so gen/schema.js checks an act in node by the numbers the bench uses. */

/** Each micropipette's settable range, µL. */
export const PIPETTE_RANGES = { P10: [0.5, 10], P20: [2, 20], P200: [20, 200], P1000: [100, 1000] };

/** Rubber stoppers by number: top and bottom diameter, mm. All are 25 mm long. */
export const STOPPER_SIZES = { 0: [17, 13], 1: [19, 14], 2: [20, 16], 3: [24, 18], 4: [26, 20], 5: [27, 23], 6: [32, 26], 7: [37, 30], 8: [41, 33] };
/** The same as a taper: { number: [narrow, wide] } radii, cm. */
export const STOPPER_TAPERS = Object.fromEntries(Object.entries(STOPPER_SIZES).map(([n, [t, b]]) => [n, [b / 20, t / 20]]));

/** Test tubes by outer diameter (mm): standard lengths (mm, first is the default) and wall (cm). */
export const TUBE_SIZES = {
  10: { len: [75, 100], wall: 0.07 },
  13: { len: [100], wall: 0.09 },
  16: { len: [125, 150], wall: 0.1 },
  18: { len: [150], wall: 0.11 },
  20: { len: [150], wall: 0.12 },
  25: { len: [150, 200], wall: 0.13 },
};
/** The tubes a lab with no size reaches for, smallest first: 16 x 150 is the class test tube. */
export const STOCK_TUBES = [[16, 150], [18, 150], [20, 150], [25, 150], [25, 200]];
/** Inner radius (cm) of an od mm tube's mouth. */
export const tubeMouth = (od) => od / 20 - TUBE_SIZES[od].wall;
/** Inner radii (cm) of the stock tubes' mouths, each once, to 0.1 mm. */
export const STOCK_MOUTHS = [...new Set(STOCK_TUBES.map(([od]) => Math.round(tubeMouth(od) * 100) / 100))];

/** Each way of mixing: seconds a stroke takes, and the strokes by default. */
export const MIX = { shake: { stroke: 0.22, n: 8 }, invert: { stroke: 1.0, n: 5 }, swirl: { stroke: 0.6, n: 4 }, flick: { stroke: 0.35, n: 3 } };
export const MIX_HOW = Object.keys(MIX);

/** Characters a marker writes on a prop's tape. */
export const LABEL_MAX = 12;
