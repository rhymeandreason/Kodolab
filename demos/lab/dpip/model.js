/* The DPIP assay of the light reactions: the numbers the bench, the zoom levels and the panel all
 * read, so a cuvette's colour, a micrograph and a %T reading cannot disagree.
 *
 * DPIP (2,6-dichlorophenolindophenol) is blue when oxidized and colourless when reduced. Isolated
 * chloroplasts in light pass electrons from water through the photosystems; DPIP takes them in
 * place of NADP⁺ (the Hill reaction), so the blue fades and more 605 nm light gets through.
 *
 * Absorbance at 605 nm adds: A = A_dpip · (fraction still oxidized) + A_chl. The spectrophotometer
 * is zeroed (100 %T) on the blank, chloroplasts with no DPIP, so a reading is
 * %T = 100 · 10^−(A − A_blank). Reduction is taken as first order in DPIP with a rate per
 * condition; classroom curves (about 30 %T rising to 70-80 % in 15 min in light) bend the same way. */
import { clamp } from '../core/math.js';

export const READ_MIN = [0, 5, 10, 15];   // when the cuvettes are read
/* The lab's steps in order: main.js builds them, and the zoom levels index their views by them. */
export const STEP_IDS = ['heat', 'fill', 'foil', 'blank', 'start', ...READ_MIN.flatMap((m, k) => (k ? [`run${m}`, `read${m}`] : [`read${m}`])), 'ask'];
export const RUN_MIN = READ_MIN[READ_MIN.length - 1];
export const NM = 605;                    // DPIP's absorbance peak at pH 7 is near 600 nm
export const A_DPIP = 0.52;               // 1 mL DPIP stock in 5 mL, at 605 nm
export const A_CHL = 0.08;                // 3 drops of chloroplast suspension: chlorophyll and scatter at 605 nm
export const DROPS = 3;

/* The five cuvettes, the recipe in mL (drops of suspension separate), and what each tests. */
export const CUVETTES = [
  { key: 'blank', buffer: 1, water: 4, dpip: 0, chl: 'live', light: true },
  { key: 'light', buffer: 1, water: 3, dpip: 1, chl: 'live', light: true },
  { key: 'dark', buffer: 1, water: 3, dpip: 1, chl: 'live', light: false },
  { key: 'boiled', buffer: 1, water: 3, dpip: 1, chl: 'boiled', light: true },
  { key: 'none', buffer: 1, water: 3, dpip: 1, chl: 'none', light: true },
];
export const TOTAL_ML = 5;

/* First-order rates per minute. Light with live chloroplasts: fast. Dark: a trace, from light the
 * tube caught while being filled and read. Boiled: the photosystems are denatured, the pigments
 * still there; a trace. No chloroplasts: nothing to pass electrons. */
const K = { light: 0.085, dark: 0.004, boiled: 0.0015, none: 0 };

/** This session's rates: the light rate varies between preparations, the controls barely. */
export function drawRates(gauss) {
  return { ...K, light: K.light * Math.exp(0.1 * clamp(gauss(), -2, 2)) };
}
const kOf = (i, rates) => (CUVETTES[i].dpip ? rates[CUVETTES[i].key] : 0);

/** Fraction of cuvette i's DPIP still oxidized (blue) after `min` minutes of the run. */
export const oxidized = (i, min, rates) => (CUVETTES[i].dpip ? Math.exp(-kOf(i, rates) * Math.max(0, min)) : 0);

/** Absorbance of cuvette i at 605 nm. */
export function absorbance(i, min, rates) {
  const c = CUVETTES[i];
  return A_DPIP * (c.dpip ? oxidized(i, min, rates) : 0) + (c.chl === 'none' ? 0 : A_CHL);
}

/** The true %T against the blank; a reading adds the instrument's noise on top. */
export const transmittance = (i, min, rates) => 100 * Math.pow(10, -(absorbance(i, min, rates) - A_CHL));

/* Colours a cuvette is drawn in: DPIP blue over the suspension's green, at full strength. */
export const COLORS = { dpip: '#2f52c9', live: '#7fae4a', boiled: '#9a9a52', water: '#eef4f8' };
