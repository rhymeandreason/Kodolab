/* Reaction rules: what happens in a container because of what is in it, so a spec says "pour
 * 17 mL of alcohol" and the precipitate follows. Each rule is inputs, conditions, a product and a
 * rate in real seconds (a spec's run durations, or a time-lapse's seconds, say how real seconds map
 * onto its clock). spec.js finds when each rule's inputs first meet and poses the product from
 * there; lab/check-lab.mjs asserts every rule. No THREE here.
 *
 *   RULES.precipitate                        the table entry: what it needs, makes, how fast
 *   precipitates(contents)                   do the conditions hold
 *   precipitated(secs)                       0..1 of the dissolved DNA out of solution, secs after they met
 *   lyses(contents) · lysed(contents, secs)  what lysis has changed: pulp to debris, its DNA dissolved
 *   MASH · mashCurve(phase) · mashed(curve, u)   a transformation's product, 0..1, at clip progress u
 *   foam(secs, agitations)                   0..1 of a detergent's lather at real time secs */
import { SUBSTANCES, substance, layers, has } from './substances.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (k) => { k = clamp(k); return k < 0.5 ? 4 * k * k * k : 1 - (2 - 2 * k) ** 3 / 2; };   // core/math.js's Ease.inOut

export const RULES = {
  mash: {
    kind: 'transform',
    needs: 'a prop with `becomes` inside a squeezable container',
    when: "the container plays 'squish'",
    makes: "the prop's contents (a berry: pulp and juice)",
    rate: 'mechanical: across the squish clip, liquid running from a third of the way in, pieces from a quarter',
  },
  lysis: {
    needs: ['a solid holding DNA (pulp)', 'detergent', 'salt'],
    makes: 'dna (dissolved)',
    secs: 60,
    why: 'detergent dissolves the lipid membranes of the cells and their nuclei, freeing the DNA into the buffer; mixing for about a minute is the protocol',
  },
  precipitate: {
    needs: ['dna dissolved in an aqueous layer', 'salt in that layer', 'an alcohol layer resting on it'],
    makes: 'dna-fibres at the boundary',
    secs: 300,
    why: "Na⁺ shields the phosphate backbone's negative charges; alcohol lowers the solvent's dielectric constant, so the shielded strands aggregate where alcohol meets the filtrate. Strands show within a minute; most has gathered in about five",
  },
  lather: {
    needs: ['detergent', 'agitation (liquid poured in, a squish)'],
    makes: 'foam on the surface',
    lag: 1.3, rise: 2, linger: 0.5, collapse: 1.8,
    why: 'detergent lowers surface tension, so agitation traps air as bubbles; a head takes a moment to build, and with nothing stirring it the bubbles drain and pop within seconds',
  },
};

/* ---------- mash: a prop becomes contents ---------- */

/** Across the squish clip's progress: liquid runs once the flesh has split, pieces appear a little
 *  sooner and spread through the bag, and the prop shrinks away as its last third goes. */
export const MASH = { liquid: [1 / 3, 1], solid: [1 / 4, 0.9], spread: [1 / 3, 1], gone: [2 / 3, 1] };
export const mashCurve = (phase) => (phase === 'liquid' ? MASH.liquid : MASH.solid);
export const mashed = ([a, b], u) => smooth((u - a) / (b - a));

/* ---------- lysis ---------- */

const dnaIn = (contents) => Object.entries(contents || {}).reduce((a, [k, v]) => a + v * (substance(k).dna || 0), 0);

export const lyses = (contents) => has(contents, 'detergent') && has(contents, 'salt') && dnaIn(contents) > 0;

/** What lysis has changed, secs after detergent, salt and the cells met (linear over the minute
 *  of mixing): each solid holding DNA turns into its `lyses` product, its DNA dissolved. */
export function lysed(contents, secs) {
  const out = {};
  if (!lyses(contents)) return out;
  const f = clamp(secs / RULES.lysis.secs);
  for (const [k, v] of Object.entries(contents)) {
    const s = substance(k);
    if (!s.dna || !(v > 0)) continue;
    out[k] = (out[k] || 0) - v * f;
    out[s.lyses] = (out[s.lyses] || 0) + v * f;
    out.dna = (out.dna || 0) + v * f * s.dna;
  }
  return out;
}

/* ---------- precipitation ---------- */

/** An aqueous layer holding DNA and salt, with an alcohol layer straight above it. */
export function precipitates(contents) {
  const L = layers(contents);
  for (let i = 0; i + 1 < L.length; i++) {
    const a = L[i], b = L[i + 1];
    const salty = Object.keys(a.subs).some((k) => (SUBSTANCES[k].has || []).includes('salt'));
    if (a.blend === 'aqueous' && b.blend === 'alcohol' && (a.subs.dna || 0) > 0 && salty) return true;
  }
  return false;
}

export const precipitated = (secs) => clamp(secs / RULES.precipitate.secs);

/* ---------- lather ---------- */

/** Foam 0..1 at real time `secs`, from agitation intervals [[s0, s1], ...] in real seconds, eased.
 *  From nothing, a head starts `lag` s into agitation and builds over `rise` s; agitation keeps it
 *  up; `linger` s after the last it collapses over `collapse` s. */
export function foam(secs, agitations) {
  const { lag, rise, linger, collapse } = RULES.lather;
  const list = agitations.filter(([a]) => a < secs).sort((x, y) => x[0] - y[0]);
  let f = 0, end = -Infinity;
  const settle = (to) => { const idle = to - end - linger; if (idle > 0) f = Math.max(0, f - idle / collapse); };
  for (const [a0, b0] of list) {
    if (a0 > end) settle(a0);
    const a = Math.max(a0, end) + (f > 0 ? 0 : lag), b = Math.min(b0, secs);
    f = Math.min(1, f + Math.max(0, b - a) / rise);
    end = Math.max(end, Math.min(b0, secs));
  }
  if (secs > end) settle(secs);
  return smooth(f);
}
