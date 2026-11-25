/* Paper chromatography of spinach pigments: the numbers the bench, the zoom levels and the panel
 * all read, so a strip, a micrograph and an Rf table cannot disagree.
 *
 * Lengths are cm along the strip, measured up from the tip of its point. The solvent is 9:1
 * petroleum ether : acetone, nonpolar; the paper is cellulose, polar. A pigment's Rf is the
 * fraction of the time its molecules spend dissolved and moving rather than held on the paper,
 * so a band's centre sits at ORIGIN + Rf × (front − ORIGIN).
 *
 * Rf values are classroom ones for this solvent on chromatography paper (β-carotene runs near
 * the front, then xanthophyll, chlorophyll a, chlorophyll b). Real strips also show faint
 * neoxanthin and violaxanthin bands near the origin; the four the lab names are drawn.
 * "Xanthophyll" here is lutein, most of spinach's xanthophyll. */
import { clamp } from '../core/math.js';

export const STRIP = { len: 16, w: 1.8, point: 1.0 };   // the bottom 1 cm tapers to a point
export const ORIGIN = 1.5;          // the pencil line
export const DIP = 0.6;             // the solvent surface on a hung strip: the point dips 6 mm in
export const STOP = STRIP.len - 1;  // pull the strip when the front is 1 cm from the top
export const PASSES = 10;           // coin rolls over the leaf along the line

/* Lucas-Washburn: a wetting front in paper climbs as (h − DIP)² = K·t. K is set so the front
 * reaches STOP in DEV_MIN minutes, a classroom run's length. */
export const DEV_MIN = 18;
const K = (STOP - DIP) ** 2 / (DEV_MIN * 60);
export const frontAt = (sec) => DIP + Math.sqrt(K * Math.max(0, sec));
export const secAt = (front) => ((Math.max(DIP, front) - DIP) ** 2) / K;

/* key, Rf, colour of the band on white paper, relative density on the strip (spinach has about
 * three chlorophyll a to one b; the carotenoids read paler), O atoms in the molecule. */
export const PIGMENTS = [
  { key: 'carotene', rf: 0.95, color: '#f0a020', amount: 0.32, O: 0 },
  { key: 'xanthophyll', rf: 0.71, color: '#e2cc22', amount: 0.42, O: 2 },
  { key: 'chlA', rf: 0.55, color: '#1e8c63', amount: 1.0, O: 5 },
  { key: 'chlB', rf: 0.41, color: '#8aa43a', amount: 0.38, O: 6 },
];
/* The leaf's own colour: the unseparated mix at the origin line, and the brown-green debris
 * (cell walls, denatured protein) that stays there. */
export const LEAF_GREEN = '#2f6b2a';
export const RESIDUE = { color: '#6b7040', amount: 0.12 };

/** This session's Rf values: each jittered a little, order kept. `gauss` is the lesson's. */
export function drawRf(gauss) {
  const rf = PIGMENTS.map((p) => clamp(p.rf + 0.015 * clamp(gauss(), -2, 2), 0.2, 0.97));
  for (let i = 1; i < rf.length; i++) rf[i] = Math.min(rf[i], rf[i - 1] - 0.06);
  return rf;
}

/** Fraction of the time a pigment's molecules are moving with the solvent: its Rf. */
export const mobileFraction = (rf) => rf;

/**
 * The bands on a strip whose front is at `front` (cm), with this session's `rf`, and the origin
 * loaded to `line` (0..1). Returns [{ key, color, y, sigma, amount }]: y the band's centre in cm,
 * sigma its half-height (a Gaussian's σ, in cm), amount its density 0..1. Before the solvent
 * reaches the origin every pigment sits on the line together. Bands widen with the distance they
 * have run, and more for a pigment held longer on the paper (slow exchange between paper and
 * solvent spreads it), so β-carotene near the front stays a tight line.
 */
export function bandsAt(front, rf, line = 1) {
  const run = Math.max(0, front - ORIGIN);
  return PIGMENTS.map((p, i) => {
    const d = rf[i] * run;
    return { key: p.key, color: p.color, y: ORIGIN + d, sigma: 0.05 + 0.035 * Math.sqrt(d) * (1.3 - rf[i]), amount: p.amount * line };
  });
}
