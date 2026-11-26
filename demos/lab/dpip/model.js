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

/* The protocol: which classroom version this is, chosen here and nowhere else. Everything that
 * varies between versions (the cuvettes, the steps, the words naming them) derives from it.
 * `?controls=dark,none` in the URL turns on only the controls it lists; `?controls=` turns all off.
 * prep: 'filter' makes the chloroplasts on the bench (blend, filter, boil, store), 'ready' starts
 * with them on ice; `?prep=ready` overrides. lamp: 'led' or 'desk'; `?lamp=desk` overrides. */
const DEFAULT = { prep: 'filter', controls: { dark: true, boiled: true, none: true }, lamp: 'led' };
function fromUrl(p) {
  const u = typeof location === 'undefined' ? new URLSearchParams() : new URLSearchParams(location.search);
  const q = u.get('controls'), on = new Set((q || '').split(',').map((s) => s.trim()));
  return {
    ...p,
    ...(u.get('prep') ? { prep: u.get('prep') } : {}),
    ...(u.get('lamp') ? { lamp: u.get('lamp') } : {}),
    controls: q == null ? p.controls : Object.fromEntries(Object.keys(p.controls).map((k) => [k, on.has(k)])),
  };
}
export const PROTOCOL = fromUrl(DEFAULT);
/** The controls this protocol runs, in bench order. */
export const CONTROLS = Object.keys(DEFAULT.controls).filter((k) => PROTOCOL.controls[k]);

export const READ_MIN = [0, 5, 10, 15];   // when the cuvettes are read
/* The lab's steps in order: main.js builds them, and the zoom levels look their views up by id.
 * Foil only wraps a dark control; the question needs a control to answer from. */
export const STEP_IDS = [
  ...(PROTOCOL.prep === 'filter' ? ['blend', 'filter', ...(PROTOCOL.controls.boiled ? ['boil'] : []), 'store'] : []),
  'fill', ...(PROTOCOL.controls.dark ? ['foil'] : []), 'blank', 'start',
  ...READ_MIN.flatMap((m, k) => (k ? [`run${m}`, `read${m}`] : [`read${m}`])),
  ...(CONTROLS.length ? ['ask'] : []),
];
export const RUN_MIN = READ_MIN[READ_MIN.length - 1];
export const NM = 605;                    // DPIP's absorbance peak at pH 7 is near 600 nm
export const A_DPIP = 0.52;               // 1 mL DPIP stock in 5 mL, at 605 nm
export const A_CHL = 0.08;                // 3 drops of chloroplast suspension: chlorophyll and scatter at 605 nm
export const DROPS = 3;

/* The chloroplast prep: spinach blended in cold isolation buffer, filtered through cheesecloth.
 * Sucrose at 0.5 M keeps the buffer near isotonic with the chloroplast stroma; short bursts keep
 * the blade from warming it. The boiled control is filtrate held at 100 °C. */
export const PREP = { isoMl: 100, sucroseM: 0.5, bursts: 3, burstS: 10, filtrateMl: 60, boilC: 100, boilMin: 5 };

/* Each cuvette's recipe in mL (drops of suspension separate), and what it tests. */
const RECIPE = {
  blank: { buffer: 1, water: 4, dpip: 0, chl: 'live', light: true },
  light: { buffer: 1, water: 3, dpip: 1, chl: 'live', light: true },
  dark: { buffer: 1, water: 3, dpip: 1, chl: 'live', light: false },
  boiled: { buffer: 1, water: 3, dpip: 1, chl: 'boiled', light: true },
  none: { buffer: 1, water: 3, dpip: 1, chl: 'none', light: true },
};
/* The cuvettes on the bench: the blank and light always, then the controls on. n is the number on
 * its label, the one students see. */
export const CUVETTES = ['blank', 'light', ...CONTROLS].map((key, i) => ({ key, n: i + 1, ...RECIPE[key] }));
/** Index of the cuvette with this key, or -1 when the protocol leaves it out. */
export const cuvIndex = (key) => CUVETTES.findIndex((c) => c.key === key);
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

/** Words as one list, "a, b or c": `last` is text.js's join for the final pair ('{a} or {b}'). */
export function joinList(items, last, sep = ', ') {
  if (items.length < 2) return items.join('');
  return last.replace('{a}', items.slice(0, -1).join(sep)).replace('{b}', items[items.length - 1]);
}
