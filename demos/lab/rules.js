/* Reaction rules: what happens in a container because of what is in it, so a spec says "pour
 * 17 mL of alcohol" and the precipitate follows. RULES is the table and the code: spec.js runs
 * every entry through reactor() below and names none of them, and lab/check-lab.mjs asserts each.
 * Adding a rule is an entry here plus its assertions there. No THREE here.
 *
 *   RULES.lysis                         a rule (fields below)
 *   reactor({ boxes, base, flows, ... })   runs the table over a bench's containers (spec.js, check-lab)
 *   rulesFor(spec)                      the table a bench runs: RULES, then the spec's declared rules
 *   declaredRules(list) · SHOWS · IF    a generated spec's own rules as table entries, the effect
 *                                       presets they may show, the conditions they may name
 *   caught(occurrences, box, t0, t1)    { mL, g } of gas a container's rules give off from t0 to t1: what a
 *                                       balloon fitted over it holds
 *   lysed(contents, k) · precipitates(contents) · mashed(curve, u) · foam(secs, agitations) ·
 *   equilibrium(tissue, psi, vary) · soaked(tissue, psi, secs, { diameter, vary, alive }) · survived(dose) · froth(contents, secs, f) ·
 *   frothOf(contents, k) · decomposed(contents, k) · escaped(contents, k) · dissolution(contents, k) ·
 *   fizzed(contents, k) · sugars(contents) · fermented(contents, k) · fermentGas(contents, k) ·
 *   digested(contents, k) · iodineTest · biuretTest · benedictTest · sudanTest (contents, k)
 *                                       the pure pieces the entries are made of, exported for checks
 *
 * A RULE
 *   inputs(contents, held, egg)   true when the container's contents (as the rules before this one in the
 *                            table have left them) and the props it holds (spec.js's holds()) can react;
 *                            egg(prop): an egg's state then (lab/eggs.js), where the reactor runs it
 *   conditions               { name: (value) => bool }: lab or prop state that must hold too. lit,
 *                            light, temp and heated are the bench's (lab/thermal.js: lamps, heat
 *                            sources) where it has a lamp or a heat source; else spec.js reads the
 *                            name from the container's state, else the spec's `state` expressions
 *   waits                    a rule earlier in the table that must finish in this container first
 *   on                       ['squish', 'pour-in', ...]: a triggered rule, driven by those clips of
 *                            the container or by liquid arriving in it. Without: continuous, running
 *                            from the moment inputs and conditions first hold
 *   secs                     a continuous rule's length in real seconds (spec.js's real(t))
 *   left(time)               real seconds from time until it is done, where its pace is not fixed (an
 *                            enzyme's, read at that moment): what a lapse with no secs waits for in
 *                            place of secs
 *   progress(time)           0..1 at time = { secs: real s since onset, at: real s now, u: progress
 *                            of the first trigger since onset, events: [[r0, r1]] trigger windows in
 *                            real s, dose(kind): the enzyme dose since onset (lab/enzymes.js),
 *                            rate(kind): the dose per real second now,
 *                            work(kind): the enzyme work since onset, which dilution does not slow,
 *                            input(): the container's contents now, before this rule acts,
 *                            eggs: { k, left() } for the container (lab/eggs.js),
 *                            heat(C, f): the integral since onset of f(°C) over the real seconds the
 *                            container spent at C or hotter }.
 *                            Default: secs / this.secs, or u for a triggered rule
 *   enzyme                   the kind (lab/enzymes.js ENZYMES) whose activity drives it: its pace follows
 *                            the container's temperature, pH and the enzyme's active fraction
 *   escapes(contents, k)     grams that leave as gas by progress k, from contents before it
 *   gas                      which gas that is, a key of GASES: a balloon over the container keeps it (caught)
 *   product(contents, k, held)   the change to contents at progress k, from contents before it.
 *                            Once something it consumes is poured out, it stops where it was
 *   eggs                     true: it reads the reactor's egg history (lab/eggs.js), which says what it has made
 *                            (product then only says what it could) and how long its eggs have been in
 *   aliquots                 true: it keeps running after an outflow, since an aliquot takes made and
 *                            unmade alike and leaves the share k unchanged (a digest sampled every
 *                            minute). Its product nets what left: a product it made shows as a negative
 *                            entry in contents, the share of it that was poured out
 *   state(k, ctx)            prop state it sets: { box: {...}, held: {...}, of: {...} }, the
 *                            container, the props it holds, a prop showing it (spec `of`); only keys
 *                            the prop already has. ctx: { box } the container's state, input() its
 *                            contents before this rule acts (where the host gives it); for a held
 *                            prop also prop (the prop), id (its spec id), self (its state as the acts
 *                            leave it, before this rule), egg (an egg's state now) and, with `each`, secs and heat(C, f), as
 *                            progress's time.heat over that prop's stay alone
 *   each                     true: held props are taken one at a time, each from the moment it went
 *                            in (or the rule began) to the moment it was lifted out, so ctx.secs is
 *                            the real seconds that prop has spent in the container and what the rule
 *                            set stays when it leaves. Without: the props held at onset, for as long
 *                            as the rule runs
 *   particles                { appear(k), spread(k) }: how the solids it makes show as pieces
 *   fx                       effect presets (SHOWS) lab/rule-fx.js draws on the container while it runs
 *   declared                 true: written by a generated spec, a claim nothing here checks
 *   why                      the science
 *   needs, makes             what it takes and what it gives, in words: the generated reference
 *                            (tools/lab-reference.js) prints them for the model writing a spec */
import { SOLUTES, substance, solutionKey, molarityOf, layers, has, liquidML, waterPotential, TISSUES, ROOM_C, gramsOf, pctOf, grams, settle, mmolOf, carries, CO2_SAT, SUBSTANCES } from './substances.js';
import { HEATED_C } from './thermal.js';
import { eggHistory, takes, THIN, EGG } from './eggs.js';
import { enzymeHistory, enzymeOf, paramsOf, ENZYMES, Q10, denatureRate } from './enzymes.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (k) => { k = clamp(k); return k < 0.5 ? 4 * k * k * k : 1 - (2 - 2 * k) ** 3 / 2; };   // core/math.js's Ease.inOut
const addTo = (c, moves, k = 1) => { for (const [s, v] of Object.entries(moves)) c[s] = (c[s] || 0) + v * k; };
const AFTER = 1e-6;   // just past a flow's start, where its first drop has moved

/* ---------- mash: a prop becomes contents ---------- */

/** Across the squish clip's progress: liquid runs once the flesh has split, pieces appear a little
 *  sooner and spread through the bag, and the prop shrinks away as its last third goes. */
export const MASH = { liquid: [1 / 3, 1], solid: [1 / 4, 0.9], spread: [1 / 3, 1], gone: [2 / 3, 1] };
export const mashCurve = (phase) => (phase === 'liquid' ? MASH.liquid : MASH.solid);
export const mashed = ([a, b], u) => smooth((u - a) / (b - a));

/* ---------- lysis ---------- */

const dnaIn = (contents) => Object.entries(contents || {}).reduce((a, [k, v]) => a + (v > 0 ? v * (substance(k).dna || 0) : 0), 0);

/** At progress k: each solid holding DNA turned into its `lyses` product, its DNA dissolved. */
export function lysed(contents, k) {
  const out = {};
  for (const [s, v] of Object.entries(contents)) {
    const d = substance(s);
    if (!d.dna || !(v > 0)) continue;
    addTo(out, { [s]: -v, [d.lyses]: v, dna: v * d.dna }, k);
  }
  return out;
}

/* ---------- precipitation ---------- */

/** An aqueous layer holding DNA and salt, with an alcohol layer straight above it. */
export function precipitates(contents) {
  const L = layers(contents);
  for (let i = 0; i + 1 < L.length; i++) {
    const a = L[i], b = L[i + 1];
    const salty = Object.keys(a.subs).some((k) => (substance(k).has || []).includes('salt'));
    if (a.blend === 'aqueous' && b.blend === 'alcohol' && (a.subs.dna || 0) > 0 && salty) return true;
  }
  return false;
}

/* ---------- lather ---------- */

const LATHER = { lag: 1.3, rise: 2, linger: 0.5, collapse: 1.8 };

/** Foam 0..1 at real time `secs`, from agitation intervals [[s0, s1], ...] in real seconds, eased.
 *  From nothing, a head starts `lag` s into agitation and builds over `rise` s; agitation keeps it
 *  up; `linger` s after the last it collapses over `collapse` s. */
export function foam(secs, agitations) {
  const { lag, rise, linger, collapse } = LATHER;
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

/* ---------- catalase: peroxide on an enzyme source ---------- */

/* 2 H2O2 → 2 H2O + O2: each mL of peroxide gives off half its H2O2 as O2, at 24.2 mL per mmol
   (RT/P at 22 °C, 1 atm), about 10.7 mL of gas per mL of 3% peroxide. First order in the peroxide,
   at a rate proportional to the active enzyme per mL of liquid (lab/enzymes.js: grams of source x
   strength x f(T) f(pH) x active fraction): `rate` (mL/g/s at room temperature) puts 0.5 g of dry
   yeast in 10 mL at a 30 s time constant, an order-of-magnitude fit to a class tube frothing up
   within a minute, not a measured kcat. `trap`: the share of the oxygen that stays as foam with no
   detergent; the rest escapes. The foam is modelled as standing, not draining. */
/** Real seconds until a first-order extent 1 - exp(-rate x dose) reaches DONE, at the dose rate it
 *  has now: 0 once there, or with no live enzyme to get it there. */
export const DONE = 0.99;
export const leftOf = (rate, dose, perSec) => (perSec > 0 ? Math.max(0, (-Math.log(1 - DONE) / rate - dose) / perSec) : 0);
export const CATALASE = { rate: 0.67, trap: 0.25, gas: 24.2, secs: 180 };
const O2_MG = 16;   // mg of O2 given off per mmol of H2O2 (32 g/mol, two H2O2 to one O2)

const h2o2In = (c) => Object.entries(c || {}).reduce((a, [k, v]) => a + (v > 0 ? v * (substance(k).h2o2 || 0) : 0), 0);   // mmol
/** Grams of catalase source per container, by strength and starting active fraction. */
const catalaseIn = (c) => Object.entries(c || {}).reduce((a, [k, v]) => {
  const P = v > 0 && paramsOf(enzymeOf(k));
  return P && P.kind === 'catalase' ? a + v * substance(k).density * P.strength * P.active : a;
}, 0);
/** mL of foam once a share k of the peroxide in contents has split. */
export const frothOf = (contents, k) => CATALASE.trap * (h2o2In(contents) / 2) * CATALASE.gas * clamp(k);
/** mL of foam `secs` real seconds after peroxide met the enzyme, at a steady temperature whose
 *  factor (lab/enzymes.js tempFactor) is f: the rule's closed form at constant conditions. */
export function froth(contents, secs, f = 1) {
  const L = liquidML(contents), g = catalaseIn(contents);
  if (!(L > 0 && g > 0 && secs > 0)) return 0;
  return frothOf(contents, -Math.expm1(-CATALASE.rate * f * (g / L) * secs));
}
/** At progress k: that share of each liquid carrying H2O2 is water, less the oxygen's mass, which
 *  leaves as gas (escaped). A recipe's other ingredients go with its peroxide. */
export function decomposed(contents, k) {
  const out = {}, w = substance('water').density;
  for (const [s, v] of Object.entries(contents || {})) {
    const d = v > 0 && substance(s);
    if (!d || !d.h2o2 || d.phase !== 'liquid') continue;
    addTo(out, { [s]: -v, water: (v * (d.density - (d.h2o2 * O2_MG) / 1000)) / w }, k);
  }
  return out;
}
/** Grams of oxygen that leave as a share k of the peroxide in contents splits. */
export const escaped = (contents, k) => (h2o2In(contents) * O2_MG * clamp(k)) / 1000;

/* ---------- osmosis: tissue in a solution ---------- */

/** Tissue water at equilibrium with a solution of water potential psi (MPa), relative to fresh (1):
 *  where the cells' own ψ (osmotic ψs diluted or concentrated, plus turgor from the stretched wall)
 *  equals the solution's. The stretched wall pushes back harder the more it takes up, so gain is capped;
 *  losing water, turgor falls away and the protoplasts shrink as osmometers (plasmolysis), down to the
 *  water that never follows the gradient. vary: { psiS, eps } factors. */
export function equilibrium(T, psi, vary = {}) {
  const psiS = T.psiS * (vary.psiS ?? 1), eps = T.eps * (vary.eps ?? 1), b = T.inactive;
  const f = (x) => (psiS * (1 - b)) / (x - b) + T.psiP * Math.exp(((x - 1) * eps) / T.psiP) - psi;
  let lo = b + 1e-3, hi = 1.6;
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (f(m) < 0) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

/** A piece of tissue `secs` real seconds into a solution of ψ psi: { water, gain }, water relative to
 *  fresh and gain the fraction its mass has changed. It approaches equilibrium exponentially with a
 *  time constant that grows with the square of its diameter (cm), since water diffuses through it.
 *  alive: the share of cells whose membranes are intact. A dead cell's membrane lets solute through
 *  as freely as water, so it neither swells nor plasmolyses; the small change a cooked core shows
 *  as sugar soaks into its walls and starch takes up water is left out. */
export function soaked(T, psi, secs, { diameter = 1, vary = {}, alive = 1 } = {}) {
  const x = equilibrium(T, psi, vary), tau = T.tau * diameter * diameter * (vary.tau ?? 1);
  const k = secs > 0 ? 1 - Math.exp(-secs / tau) : 0;
  const water = 1 + (x - 1) * k * alive;
  return { water, gain: T.water * (water - 1) };
}

/* Each piece of tissue varies a little, as cores from one tuber do: a few percent in its cells'
   solute content, more in wall stiffness and in how fast water moves through it. Seeded by the
   prop's id, so a class's data are the same on every load. */
const hash = (str) => { let h = 2166136261 >>> 0; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
export function tissueVary(id) {
  let h = hash(String(id ?? ''));
  const u = () => { h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0; h = Math.imul(h ^ (h >>> 13), 3266489917) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const g = () => (u() + u() + u() - 1.5) * 2;   // about -1..1, centred
  return { psiS: 1 + 0.04 * g(), eps: 1 + 0.15 * g(), tau: 1 + 0.15 * g() };
}
const TAU_REF = TISSUES.potato.tau;   // a 1 cm potato core: what a lapse with no secs waits for

/* ---------- dissolving: a powder into its solution ---------- */

const SOLN = /^([a-z]+)-(\d*\.?\d+)M$/;
const solutionOf = (key) => { const m = SOLN.exec(key); return m && SOLUTES[m[1]] ? { solute: m[1], M: +m[2] } : null; };

/** A tissue's surviving share after `dose`, the integral over real seconds of its membranes' first-order
 *  death rate (enzymes.js denatureRate at the tissue's Tm). */
export const survived = (dose) => Math.exp(-Math.max(0, dose));
const SCALD_C = 40;   // below this a tissue's membranes last days; the integral starts here

/** What a rule made of key that has since been poured off: its flow left contents below zero, and the
 *  rule still has to make it. */
const owed = (c, key) => Math.max(0, -((c || {})[key] || 0));

/** The same where there is no plain water: in any other watery liquid (juice, vinegar, a yeast
 *  suspension) a powder becomes its solute ('<solute>-dissolved', mmol), up to its solubility. A liquid
 *  that is a solution of the powder's own solute is left to dissolution(), which makes it stronger. */
function dissolvedIn(c, k) {
  const liquids = Object.entries(c).filter(([s]) => substance(s).phase === 'liquid' && substance(s).blend === 'aqueous');
  const L = liquids.reduce((a, [, v]) => a + v, 0), out = {}, by = new Map();
  for (const [s, v] of Object.entries(c)) {
    const sol = v > 1e-9 && substance(s).dissolves;
    if (sol && SOLUTES[sol] && !liquids.some(([l]) => solutionOf(l)?.solute === sol)) by.set(sol, [...(by.get(sol) || []), [s, v]]);
  }
  for (const [sol, powders] of by) {
    const S = SOLUTES[sol], all = powders.reduce((a, [s, v]) => a + grams(s, v), 0) / S.mw * 1000;
    const n = Math.min(all, Math.max(owed(c, `${sol}-dissolved`), S.sat * L - mmolOf(c, sol)));
    if (!(n > 1e-9)) continue;
    const now = Math.min(all, Math.max(n * clamp(k), owed(c, `${sol}-dissolved`)));   // never less than has been poured off
    for (const [s, v] of powders) addTo(out, { [s]: (-v * now) / all });
    addTo(out, { [`${sol}-dissolved`]: now });
  }
  return out;
}

/** At progress k: the share k of each powder that dissolves (substances.js `dissolves`) gone into
 *  the container's water and any solution of its own solute already there, as one solution at the
 *  molarity they make. Molarity is mol per litre of solution, and the solution's volume comes from
 *  its mass and density (SOLUTES density), so 13.7 g of sucrose in 100 mL of water is 0.37 M, not
 *  0.40: sucrose adds volume. No more dissolves than the water's solubility limit (sat, mol/kg); the
 *  rest stays solid. Two solutes in one container split the water by their moles, each its own
 *  solution, which osmolarity() sums. test: true answers only whether any would dissolve. */
export function dissolution(contents, k, test = false) {
  const out = {}, c = contents || {}, pos = (v) => v > 1e-9;
  if (!pos(c.water)) { const other = dissolvedIn(c, k); if (Object.keys(other).length) return test ? true : other; }
  const want = new Map();   // solute → { powders: [[key, mL]], n: mol at full progress }
  for (const [s, v] of Object.entries(c)) {
    const d = pos(v) && substance(s), S = d && d.dissolves && SOLUTES[d.dissolves];
    if (!S) continue;
    const w = want.get(d.dissolves) || { powders: [], n: 0 };
    w.powders.push([s, v]); w.n += (v * d.density) / S.mw;
    want.set(d.dissolves, w);
  }
  if (!want.size) return test ? false : out;
  const water = pos(c.water) ? c.water : 0, nAll = [...want.values()].reduce((a, w) => a + w.n, 0);
  for (const [solute, w] of want) {
    const S = SOLUTES[solute], W = (water * w.n) / nAll;   // its share of the water, mL = g
    let n = 0, g = W, kg = W / 1000;   // mol, grams of solution, kg of water
    // a solution it made and that has since been poured off shows as a negative entry here: netted in, so what left is not made again
    const had = Object.entries(c).filter(([key, v]) => Math.abs(v) > 1e-9 && solutionOf(key)?.solute === solute);
    for (const [key, v] of had) {
      const ni = (v * solutionOf(key).M) / 1000, gi = v * substance(key).density;
      n += ni; g += gi; kg += (gi - ni * S.mw) / 1000;
    }
    const gPowder = w.powders.reduce((a, [s, v]) => a + v * substance(s).density, 0) * k;
    const nAdd = Math.min(gPowder / S.mw, Math.max(0, S.sat * kg - n));
    if (!(nAdd > 0)) continue;
    if (test) return true;
    const share = (nAdd * S.mw) / gPowder;   // of the powder's k-portion, what goes in
    n += nAdd; g += nAdd * S.mw;
    const drop = () => { if (W > 0) addTo(out, { water: -W }); for (const [h, v] of had) addTo(out, { [h]: -v }); for (const [p, v] of w.powders) addTo(out, { [p]: -v * k * share }); };
    if (n < 1e-9 || g < 1e-6) { drop(); continue; }   // all of what it made has been poured off: nothing left to name
    const key = solutionKey(solute, molarityOf(solute, n, g));
    if (!(solutionOf(key).M > 0)) continue;   // too little yet to name
    drop();
    addTo(out, { [key]: (1000 * n) / solutionOf(key).M });   // mL at the key's own (rounded) molarity, so it holds n mol
  }
  return test ? false : out;
}

/* ---------- fizz: acid on baking soda or calcium carbonate ---------- */

const GAS = 24.2;   // mL of gas per mmol at 22 °C, 1 atm
const CO2_G = 0.04401;   // g per mmol
/** The gases rules give off, g per mmol: any of them takes GAS mL per mmol at room temperature. */
export const GASES = { co2: CO2_G, o2: 0.032 };
/** Gas the rules running in box give off between clock times t0 and t1, all of it: { mL, g }. What foam
 *  holds counts, since it pushes as much air out of the headspace. */
export function caught(occurrences, box, t0, t1) {
  const out = { mL: 0, g: 0 };
  for (const o of occurrences) {
    if (o.box !== box || !o.rule.gas || !o.rule.escapes || !(t1 > o.on)) continue;
    const off = (t) => { const u = Math.min(t, o.stop); return u > o.on ? o.rule.escapes(o.input(u), o.k(u)) : 0; };
    const g = Math.max(0, off(t1) - off(t0));
    out.g += g;
    out.mL += (g / GASES[o.rule.gas]) * GAS;
  }
  return out;
}
/** Whether acid and a carbonate in contents react: gas to give off, chalk to take, or the first grain of
 *  either powder in a liquid with acid enough to raise more CO2 than it holds. */
export function fizzes(contents) {
  const S = settle(contents), L = liquidML(contents);
  if (!S || !(L > 0)) return false;
  return S.gas > 2e-3 * L || S.calcium > 1e-3 * L || (S.acid > CO2_SAT && Object.keys({ ...S.soda, ...S.lime }).length > 0);
}
/** At progress k: the powders an acid takes gone into solution, and the carbon dioxide the liquid
 *  cannot hold given off (substances.js settle). */
export function fizzed(contents, k) {
  const S = settle(contents), out = {};
  if (!S) {   // all the liquid poured off: what left with it was still made here, from the powder
    const off = owed(contents, 'co2-off');
    if (off > 0) out['co2-off'] = off;
    for (const [key, test] of [['bicarb-dissolved', (d) => d.dissolves === 'bicarb'], ['calcium-bicarbonate', (d) => d.phase === 'solid' && d.mw]]) {
      const n = owed(contents, key), from = n > 0 ? Object.entries(contents).filter(([s, v]) => v > 0 && test(substance(s))) : [];
      const all = from.reduce((a, [s, v]) => a + (grams(s, v) * 1000) / (substance(s).mw || SOLUTES.bicarb.mw), 0);
      if (all > 0) { addTo(out, { [key]: n }); for (const [s, v] of from) addTo(out, { [s]: (-v * n) / all }); }
    }
    return out;
  }
  for (const [key, n, powders] of [['bicarb-dissolved', S.bicarb, S.soda], ['calcium-bicarbonate', S.calcium, S.lime]]) {
    if (!(n > 0)) continue;
    const share = Math.max(clamp(k), owed(contents, key) / n);   // never less than has been poured off
    addTo(out, { [key]: n }, share);
    for (const [s, v] of Object.entries(powders)) addTo(out, { [s]: -v }, share);
  }
  const off = Math.max(S.gas * clamp(k), owed(contents, 'co2-off'));
  if (off > 0) addTo(out, { 'co2-off': off });
  return out;
}

/* ---------- fermentation: sugar to ethanol and carbon dioxide ---------- */

/* Yeast turns each hexose into 2 ethanol and 2 CO2. A culture fed sugar works flat out until the sugar
   is nearly gone, so the gas comes at a steady rate set by the live yeast, its warmth and pH
   (lab/enzymes.js work), and the sugar only sets where it ends. `rate`: mmol of CO2 per g of dry yeast
   per second at room temperature, 2 mmol (50 mL) an hour, about twice that at 36 °C: an
   order-of-magnitude fit to the class balloon (a 7 g packet in warm sugar water fills one within the
   hour), not a measured rate constant.
   `lag`: dried cells take minutes to rehydrate and start; the first gas also stays dissolved until the
   liquid is saturated. `trap`: the share of the gas that stands as froth. `wait`: the real seconds a
   lapse with no length of its own gives it. */
export const FERMENT = { rate: 0.56e-3, lag: 300, trap: 0.3, wait: 1800 };
/** Sugars yeast can use in contents: { solute: mmol }, dissolved and still powder, less what is used. */
export function sugars(contents) {
  const out = {};
  for (const [k, v] of Object.entries(contents || {})) {
    if (Math.abs(v) <= 1e-9) continue;
    const s = substance(k), add = (sol, n) => { if (SOLUTES[sol]?.ferments) out[sol] = (out[sol] || 0) + n; };
    if (s.phase === 'liquid') for (const [sol, M] of Object.entries(s.molar || {})) add(sol, v * M);
    for (const [sol, n] of Object.entries(s.mol || {})) add(sol, v * n);
    if (s.dissolves && v > 0) add(s.dissolves, (grams(k, v) * 1000) / SOLUTES[s.dissolves].mw);
  }
  return Object.fromEntries(Object.entries(out).filter(([, n]) => n > 1e-9));
}
const gasIn = (c) => Object.entries(sugars(c)).reduce((a, [sol, n]) => a + n * SOLUTES[sol].ferments, 0);   // mmol of CO2 its sugars could make
const paceIn = (c) => { const all = gasIn(c); return all > 0 ? Object.entries(sugars(c)).reduce((a, [sol, n]) => a + n * SOLUTES[sol].ferments * (SOLUTES[sol].pace ?? 1), 0) / all : 0; };
const splitCO2 = (c, k) => {   // of the CO2 made: what stays dissolved, up to saturation, and what leaves
  const made = gasIn(c) * clamp(k), stays = Math.min(made, Math.max(0, CO2_SAT * liquidML(c) - (c.co2 || 0)));
  return { made, stays, leaves: made - stays };
};
/** mL of carbon dioxide that has left the liquid at progress k. */
export const fermentGas = (contents, k) => splitCO2(contents, k).leaves * GAS;
/** At progress k: that share of each sugar used, its ethanol and CO2 in the liquid. */
export function fermented(contents, k) {
  const { made, stays } = splitCO2(contents, k), out = {};
  if (!(made > 0)) return out;
  // what has been poured off was used first; the rest of the gas comes from every sugar alike
  const S = Object.entries(sugars(contents)).map(([sol, n]) => [sol, n, Math.min(n, owed(contents, `${sol}-used`)), SOLUTES[sol].ferments]);
  const gone = S.reduce((a, [, , o, f]) => a + o * f, 0), left = gasIn(contents) - gone, share = left > 1e-12 ? clamp((made - gone) / left) : 0;
  for (const [sol, n, o] of S) addTo(out, { [`${sol}-used`]: o + (n - o) * share });
  addTo(out, { ethanol: made, co2: stays });
  return out;
}

/* ---------- amylase: starch to maltose ---------- */

/* Alpha-amylase cuts starch's alpha-1,4 bonds, leaving maltose (with some maltotriose and limit
   dextrins, counted here as maltose). First order in the starch, at a rate proportional to the active
   enzyme per mL of liquid (lab/enzymes.js), as catalase is: `rate` (per g s/mL at room temperature)
   takes 1 mL of saliva in 5 mL of 1% starch past the iodine test's end point (5% of the starch left)
   in about 5 min at room temperature and 2 at body temperature, an order-of-magnitude fit to class
   achromic-point timings, not a measured kcat. Raw starch granules resist it until cooked, so it
   digests starch in a liquid (a starch solution), not scooped cornstarch. Iodine inhibits it and a
   spot test is read at once, so it does not run where iodine is: a sample keeps the colour it was
   taken at. */
export const AMYLASE = { rate: 0.06, secs: 600 };
const starchLiquids = (c) => Object.entries(c || {}).filter(([s, v]) => v > 1e-9 && substance(s).phase === 'liquid' && pctOf(s, 'starch') > 0);
/** At progress k: that share of each starch-carrying liquid turned into what it digests to (maltose
 *  solution unless it says), volume for volume. A product entry below zero is the share of it an
 *  aliquot took: netted from what is left, so sampling never makes or loses starch. */
export function digested(contents, k) {
  const out = {}, by = new Map();
  for (const [s, v] of starchLiquids(contents)) { const d = substance(s).digests || 'maltose-solution'; by.set(d, [...(by.get(d) || []), [s, v]]); }
  for (const [d, list] of by) {
    const tot = list.reduce((a, [, v]) => a + v, 0), neg = Math.min(0, contents[d] || 0);
    for (const [s, v] of list) {
      const n = (neg * v) / tot, left = Math.max(0, v + n);
      addTo(out, { [s]: left * (1 - k) - v, [d]: left * k - n });
    }
  }
  return out;
}

/* ---------- the food tests: indicators, by property ---------- */

/* Each test turns its reagent, volume for volume, into a coloured product (substances.js), the share
   it turns set by how much of what it detects there is for the reagent present: a weak sample gives a
   weak colour, and a negative is the reagent's own colour diluted. None uses up what it detects.
   iodine: amylose takes up about 20% of its mass in iodine and cornstarch is about a quarter amylose,
   so starch binds about 5% of its mass (iodine affinity, the standard amylose assay); Lugol's 1%
   carries 10 mg of iodine a mL. Three drops on 2 mL of 1% starch complex two thirds of it.
   biuret: the Gornall biuret assay is linear to about 10 mg of protein in 4 mL of reagent, so a mL of
   reagent saturates at 2.5 mg.
   benedicts: the semi-quantitative chart for 5 mL of reagent and 0.5 mL of sample reads green near
   0.5% glucose, orange at 1-1.5% and brick red at 2%: 1 mg of glucose per mL of reagent reduces all its
   copper to yellow-orange grains, 2 mg coarsens them all to brick red. The reduction needs heat:
   rate Q10 2.5 to a 30 s time constant at 100 °C, so a boiling water bath, which brings a tube near
   boiling in 3 to 4 min (lab/thermal.js), finishes it in the 5 min the protocol gives; below
   HEATED_C it is too slow to see in a class period.
   sudan: the dye partitions into lipid almost entirely, so any oil layer takes all of it. */
export const FOOD = { iodineBinds: 0.05, iodineMg: 10, biuretMg: 2.5, benedictMg: 1, tau: 30, Q10: 2.5 };
const reagents = (c, prop) => Object.entries(c || {}).filter(([s, v]) => v > 1e-9 && substance(s).phase === 'liquid' && (substance(s).has || []).includes(prop));
const reagentML = (c, prop) => reagents(c, prop).reduce((a, [, v]) => a + v, 0);
/** Each reagent liquid with prop turned, at share x, into products { key: share of the turned volume }. */
const turn = (c, prop, x, products) => {
  const out = {};
  for (const [s, v] of reagents(c, prop)) { addTo(out, { [s]: -v }, x); for (const [p, f] of Object.entries(products)) addTo(out, { [p]: v * f }, x); }
  return out;
};
const share = (c, analyte, prop, mgPerML) => { const L = reagentML(c, prop); return L > 0 ? (gramsOf(c, analyte) * 1000) / (L * mgPerML) : 0; };
/** At progress k: Lugol's turned blue-black by the starch present. */
export const iodineTest = (c, k) => turn(c, 'iodine', clamp(share(c, 'starch', 'iodine', FOOD.iodineMg / FOOD.iodineBinds)) * k, { 'starch-iodine': 1 });
/** At progress k: biuret turned violet by the protein present. */
export const biuretTest = (c, k) => turn(c, 'biuret', clamp(share(c, 'protein', 'biuret', FOOD.biuretMg)) * k, { 'biuret-violet': 1 });
/** At progress k (its heating): Benedict's copper reduced by the reducing sugar present, yellow-orange
 *  grains, coarsening to brick red where the sugar is in excess. */
export function benedictTest(c, k) {
  const r = share(c, 'reducing-sugar', 'benedicts', FOOD.benedictMg), y = clamp(r - 1);
  return turn(c, 'benedicts', clamp(r) * k, { 'benedicts-reduced': 1 - y, 'benedicts-red': y });
}
/** At progress k: Sudan III moved into an oil layer, or staining emulsified fat where there is none. */
export function sudanTest(c, k) {
  const layer = Object.entries(c || {}).some(([s, v]) => v > 1e-9 && substance(s).phase === 'liquid' && substance(s).blend !== 'aqueous' && pctOf(s, 'lipid') > 0);
  return turn(c, 'sudan', k, { [layer ? 'sudan-oil' : 'sudan-fat']: 1 });
}
const firstOrder = (secs, span, n = 4) => clamp((1 - Math.exp((-n * secs) / span)) / (1 - Math.exp(-n)));

/** Conditions a declared rule may name in `if`, and the library's own heat test: a test carries
 *  `range`, the °C its outcome turns at, so a bench can offer the reactor the moment a warming
 *  container crosses it. */
const ranged = (fn, range) => Object.assign(fn, { range });

/* ---------- the table ---------- */

export const RULES = {
  dissolve: {
    needs: 'a powder that dissolves (table salt, a sugar, baking soda) scooped into water or another watery liquid', makes: 'in water, a clear solution at the molarity its grams and the water make (salt is nacl-<M>M, sucrose sucrose-<M>M), which the osmosis rule reads like a poured one; in any other liquid, that liquid with the powder dissolved in it',
    inputs: (c) => dissolution(c, 1, true),
    secs: 60,
    product: (c, k) => dissolution(c, k),
    why: 'water molecules pull ions or sugar molecules off the crystal surface and surround them; stirred, a few grams of table salt or sugar are gone in about a minute. Molarity is moles (grams over the molar mass: 58.44 g/mol for NaCl, 342.3 for sucrose) per litre of the solution made',
  },
  shell: {
    needs: 'an egg in a container of an acid (vinegar, lemon-juice, a declared liquid of pH 5 or less), whichever goes in first', makes: 'carbon dioxide bubbles and a shell eaten away in patches: gone in about 2 days in 150 mL or more of vinegar an egg, only partly in a soda, whose little acid runs out, untouched in water. A soda egg then reads a little lighter, by the shell it lost; a vinegar egg reads heavier, since it takes in more liquid than it lost shell. The pH rises',
    inputs: (c, held, egg) => held.some((p) => p.egg && (egg?.(p)?.shell ?? 1) > 0) && takes(c) > 2e-3,
    each: true, aliquots: true, eggs: true,
    progress: (time) => time.eggs?.k ?? 0,
    left: (time) => time.eggs?.left() ?? 0,
    product: (c, k, held) => { const n = Math.min(held.filter((p) => p.egg).length * (EGG.shell * 57500) / SUBSTANCES['calcium-carbonate'].mw, takes(c) * liquidML(c)) * k; return n > 0 ? { 'calcium-bicarbonate': n } : {}; },
    state: (k, { egg }) => (egg ? { held: egg } : {}),
    fx: ['bubbles'],
    why: 'an eggshell is calcium carbonate. Two acetic acids turn one carbonate into carbon dioxide and water and leave its calcium dissolved, and the egg stays whole in the membranes that lined the shell. How much goes depends on how much acid there is, more than on pH: a cola\'s pH is near vinegar\'s, but it holds far less acid',
  },
  fizz: {
    needs: 'an acid (vinegar, lemon-juice, hcl-0.1M) and baking soda or calcium-carbonate, powder or solution, in one container', makes: 'carbon dioxide bubbling off until one of them runs out, a froth on a tube, and a pH between the two: with soda to spare it ends near 7 to 8, with acid to spare it stays acid. The container loses the mass of the gas, unless a balloon fitted over it catches it',
    inputs: (c, held = []) => fizzes(c) || (held.some((p) => p.egg) && (settle(c)?.acid || 0) > CO2_SAT),   // a shell raises the gas later than any act
    aliquots: true,
    secs: 30,
    progress(time) { return firstOrder(time.secs, this.secs, 5); },
    product: fizzed,
    gas: 'co2',
    escapes: (c, k) => (fizzed(c, k)['co2-off'] || 0) * CO2_G,
    state: (k, { box, input }) => { const c = input ? input() : box.contents; return { box: { froth: (box.froth || 0) + Math.min(0.6 * liquidML(c), 0.1 * GAS * (settle(c)?.gas || 0)) * 4 * k * (1 - k) } }; },
    fx: ['bubbles', 'gas'],
    why: 'an acid gives H⁺ to bicarbonate or carbonate, making carbonic acid, which falls apart into water and carbon dioxide. Water holds only so much of the gas; the rest bubbles off. An antacid tablet is calcium carbonate doing this to stomach acid',
  },
  mash: {
    needs: 'a prop that becomes contents (a strawberry) in the container, then the container squished (play squish)', makes: 'the prop\'s contents (pulp and juice)',
    on: ['squish'],
    inputs: (c, held) => held.some((p) => p.becomes),
    product: (c, u, held) => {
      const out = {};
      for (const p of held) for (const [s, v] of Object.entries(p.becomes || {})) addTo(out, { [s]: v }, mashed(mashCurve(substance(s).phase), u));
      return out;
    },
    state: (u, { box }) => ({ held: { mashed: u, whole: 1 - mashed(MASH.gone, u), pressed: box.squash || 0 } }),
    particles: { appear: (u) => mashed(MASH.solid, u), spread: (u) => mashed(MASH.spread, u) },
    why: 'squeezing tears the fruit\'s flesh apart: juice runs once it splits, and what is left is pulp, cells broken loose but with their membranes, and the DNA inside them, still whole',
  },
  lysis: {
    needs: 'detergent and salt (extraction-buffer, or a recipe with dish-soap and salt) with pulp that holds DNA; in a container a mix act works, it waits until it is mixed', makes: 'dissolved DNA, and the pulp lysed',
    inputs: (c) => has(c, 'detergent') && has(c, 'salt') && dnaIn(c) > 0,
    // a container no mix act works leaves mixed unset: its labs mix some other way (strawberry's bag is kneaded)
    conditions: { mixed: (v) => v == null || v > 0 },
    secs: 60,
    product: lysed,
    why: 'detergent dissolves the lipid membranes of the cells and their nuclei, freeing the DNA into the buffer; mixing for about a minute is the protocol',
  },
  precipitate: {
    needs: 'a salty aqueous layer holding dissolved DNA, with alcohol layered on top (poured gently, not mixed)', makes: 'DNA fibres where the layers meet, shown by a prop whose of names the container',
    inputs: precipitates,
    waits: 'lysis',
    secs: 300,
    product: (c, k) => (c.dna > 0 ? { dna: -c.dna * k, 'dna-fibres': c.dna * k } : {}),
    state: (k) => ({ of: { formed: k } }),
    why: "Na⁺ shields the phosphate backbone's negative charges; alcohol lowers the solvent's dielectric constant, so the shielded strands aggregate where alcohol meets the filtrate. Strands show within a minute; most has gathered in about five",
  },
  lather: {
    needs: 'detergent, then liquid poured in, the container squished or shaken', makes: 'foam on a container that shows it, which drains when agitation stops',
    on: ['pour-in', 'squish', 'shake'],
    inputs: (c) => has(c, 'detergent'),
    progress: (time) => foam(time.at, time.events),
    state: (f) => ({ box: { foam: f } }),
    ...LATHER,
    why: 'detergent lowers surface tension, so agitation traps air as bubbles; a head takes a moment to build, and with nothing stirring it the bubbles drain and pop within seconds',
  },
  catalase: {
    needs: 'hydrogen peroxide and a catalase source (dry yeast scooped in, or a declared substance with enzyme catalase) in one container; its pace follows the container\'s temperature', makes: 'oxygen foam standing on the liquid (froth, mL) on a container that shows it, as the peroxide turns to water; a balloon fitted over the container catches the oxygen',
    enzyme: 'catalase',
    inputs: (c) => liquidML(c) > 0 && has(c, 'catalase') && h2o2In(c) > 0,
    secs: CATALASE.secs,
    progress: (time) => -Math.expm1(-CATALASE.rate * time.dose('catalase')),
    left: (time) => leftOf(CATALASE.rate, time.dose('catalase'), time.rate('catalase')),
    product: decomposed,
    gas: 'o2',
    escapes: escaped,
    state: (k, { box, input }) => ({ box: { froth: (box.froth || 0) + frothOf(input ? input() : box.contents, k) } }),
    why: `catalase, one of the fastest enzymes known, splits hydrogen peroxide into water and oxygen; the oxygen bubbles up through the yeast and stands as foam. More yeast means more enzyme and a faster rise; more peroxide means more gas in the end. Cold slows it, about ${Q10} times for every 10 °C cooler; it is fastest near ${ENZYMES.catalase.Topt} °C; heat past about ${ENZYMES.catalase.Tm} °C unfolds it for good, so boiled yeast gives no foam even once it has cooled`,
  },
  scald: {
    needs: `a tissue prop (a potato core) in a container of hot liquid (${SCALD_C} °C or more: boiling water on a hot plate, a hot water bath)`, makes: `dead cells: heat breaks the membranes for good, about half in ten minutes at ${TISSUES.potato.Tm} °C and all within a minute of boiling, so the osmosis rule no longer moves water in or out of it, even once it has cooled`,
    inputs: (c, held) => liquidML(c) > 0 && held.some((p) => p.tissue),
    conditions: { temp: ranged((v) => (v ?? ROOM_C) >= SCALD_C, { min: SCALD_C }) },
    each: true,
    secs: 600,
    state(k, { prop, self, heat }) {
      if (!prop?.tissue?.Tm || !self || !heat) return {};
      const P = { Tm: prop.tissue.Tm };
      return { held: { alive: (self.alive ?? 1) * survived(heat(SCALD_C, (T) => denatureRate(P, T))) } };
    },
    why: 'heat unfolds the proteins and melts the lipids of the cell membranes, which then leak: a cooked potato cell can no longer keep sugar out while letting water in, so it is no osmometer any more. The cell walls stay, which is why a boiled core keeps its shape',
  },
  swell: {
    needs: 'an egg whose shell an acid has eaten (the shell rule) in a container of liquid: water, a solution such as sucrose-1M or nacl-0.15M, corn-syrup, or the acid itself', makes: 'an egg that swells and firms, or shrinks and wrinkles, toward the liquid\'s water potential, and a balance reads it: about +30% on the shell-less egg while in vinegar, then over a day +12% in water, near 0 in nacl-0.15M, -40% in corn-syrup. An egg with its shell on does not change',
    inputs: (c, held, egg) => liquidML(c) > 0 && held.some((p) => p.egg && (egg?.(p)?.shell ?? 0) <= THIN + 1e-6),
    each: true, eggs: true,
    secs: 24 * 3600,
    progress: (time) => clamp(-Math.expm1(-time.secs / EGG.tau) / -Math.expm1((-24 * 3600) / EGG.tau)),
    left: (time) => time.eggs?.left() ?? 0,
    state: (k, { box, egg }) => ({ held: egg || { water: equilibrium(EGG, waterPotential(box.contents)) } }),
    why: 'the membranes under the shell let water through but hold back sugar and protein, so water moves toward the lower water potential: into the egg from water, out of it into corn syrup. In vinegar the acid goes in with its water, and the egg fills',
  },
  osmosis: {
    needs: 'a tissue prop (a potato core) resting in a container of liquid (water, or a solution such as sucrose-0.4M)', makes: 'the tissue gains or loses mass toward the solution\'s water potential, firm and swollen or limp and shrunk',
    inputs: (c, held) => liquidML(c) > 0 && held.some((p) => p.tissue),
    each: true,
    secs: 4 * TAU_REF,
    progress: (time) => clamp((1 - Math.exp(-time.secs / TAU_REF)) / (1 - Math.exp(-4))),
    state(k, { box, prop, id, self, secs }) {
      if (!prop?.tissue || !self || !(self.mass > 0)) return {};
      const { water, gain } = soaked(prop.tissue, waterPotential(box.contents), secs, { diameter: self.diameter, vary: tissueVary(id), alive: self.alive ?? 1 });
      return { held: { water: (self.water ?? 1) * water, mass: self.mass * (1 + gain) } };
    },
    why: 'water crosses the cell membranes toward the lower water potential: into the cells from a dilute solution, until the stretched walls push back, and out to a concentrated one, until the membranes pull away from the walls (plasmolysis). Where the solution matches the cells, the mass does not change. A 1 cm core makes most of its change in the first hour or two. Cells killed by heat have leaky membranes and barely change',
  },
  dpip: {
    needs: 'DPIP solution and a chloroplast suspension in one container, lit', makes: 'reduced (colourless) DPIP',
    inputs: (c) => (c.dpip || 0) > 0 && has(c, 'electron-transport'),
    conditions: { lit: (v) => !!v },
    secs: 1200,
    // first order in the dye (the rate falls as oxidized DPIP runs out), scaled to finish at secs
    progress(time) { return clamp((1 - Math.exp((-3 * time.secs) / this.secs)) / (1 - Math.exp(-3))); },
    product: (c, k) => (c.dpip > 0 ? { dpip: -c.dpip * k, 'dpip-reduced': c.dpip * k } : {}),
    why: 'light excites photosystem II, which splits water and passes electrons down the transport chain; DPIP takes them in place of NADP⁺ (the Hill reaction) and turns from blue to colourless as it is reduced. Boiled chloroplasts\' photosystems are denatured and pass no electrons, and in the dark nothing excites them, so DPIP stays blue',
  },
  amylase: {
    needs: 'a starch solution (starch-solution, or a liquid with has starch) and an amylase source (saliva, amylase-solution) in one container with no iodine in it; its pace follows the container\'s temperature', makes: 'maltose (maltose-solution, a reducing sugar) from the starch, so iodine on a sample taken later reads less starch and Benedict\'s turns positive. Sample it as often as you like: it keeps going in what is left',
    enzyme: 'amylase',
    inputs: (c) => starchLiquids(c).length > 0 && has(c, 'amylase') && !reagents(c, 'iodine').length,
    aliquots: true,
    secs: AMYLASE.secs,
    progress: (time) => -Math.expm1(-AMYLASE.rate * time.dose('amylase')),
    left: (time) => leftOf(AMYLASE.rate, time.dose('amylase'), time.rate('amylase')),
    product: digested,
    why: `amylase in saliva cuts starch's long chains into maltose, a sugar two glucoses long. Starch is gone in minutes; ${ENZYMES.amylase.Topt} °C is its best temperature, about ${Q10} times slower for every 10 °C cooler, and heat past about ${ENZYMES.amylase.Tm} °C destroys it for good, so boiled saliva leaves the starch as it was`,
  },
  ferment: {
    needs: 'living yeast (yeast scooped in, or yeast-suspension) and a sugar it can use (glucose, fructose, sucrose, or maltose, more slowly; not lactose or starch) in one container of liquid; its pace follows the container\'s temperature', makes: 'carbon dioxide (bubbles, and froth in mL on a container that shows it), ethanol dissolved in the liquid, and less sugar for a Benedict\'s test to find. The first gas dissolves, so bubbles start after a few minutes. A balloon fitted over the container catches the gas and swells',
    enzyme: 'fermentation',
    inputs: (c) => liquidML(c) > 0 && has(c, 'fermentation') && gasIn(c) > 1e-6,
    aliquots: true,
    secs: FERMENT.wait,
    // the sugar used is the gas the live yeast has had time to make, over the gas the sugar can make
    progress(time) {
      const c = time.input(), all = gasIn(c), x = time.secs / FERMENT.lag;
      return all > 0 && x > 0 ? clamp((FERMENT.rate * time.work('fermentation') * paceIn(c) * (1 + Math.expm1(-x) / x)) / all) : 0;
    },
    left(time) {
      const c = time.input(), rate = FERMENT.rate * time.rate('fermentation') * liquidML(c) * paceIn(c);
      return rate > 0 ? Math.min(FERMENT.wait, ((1 - this.progress(time)) * gasIn(c)) / rate) : 0;
    },
    product: fermented,
    gas: 'co2',
    escapes: (c, k) => splitCO2(c, k).leaves * CO2_G,
    state: (k, { box, input }) => { const c = input ? input() : box.contents, H = 1.2 * liquidML(c); return { box: { froth: (box.froth || 0) + (H > 0 ? H * -Math.expm1((-FERMENT.trap * fermentGas(c, k)) / H) : 0) } }; },
    fx: ['bubbles'],
    why: `with no oxygen to spare, yeast gets its ATP from glycolysis alone, and turns the pyruvate into ethanol and carbon dioxide to free up NAD⁺ for more. More yeast works faster; more sugar only lasts longer. It has no enzyme to split lactose or starch. Cold slows it, it is fastest near ${ENZYMES.fermentation.Topt} °C, and past about ${ENZYMES.fermentation.Tm} °C the cells die, so boiled yeast makes no gas`,
  },
  indicator: {
    needs: 'a pH indicator (cabbage-juice, bromothymol-blue, phenolphthalein, universal-indicator) and another liquid in one container', makes: 'the indicator\'s colour at the pH of the mix, which follows as more acid or base goes in',
    inputs: (c) => has(c, 'ph-indicator') && Object.entries(c).some(([s, v]) => v > 1e-9 && substance(s).phase === 'liquid' && !substance(s).indicator),
    secs: 2,
    why: 'an indicator is a weak acid whose two forms have different colours; H⁺ in the liquid decides which form there is more of. A buffer holds its pH, so its colour hardly moves when a little acid goes in',
  },
  iodine: {
    needs: 'Lugol\'s iodine (lugol) dropped into a sample', makes: 'blue-black (starch-iodine) as deep as the starch present; with no starch the sample stays the iodine\'s own amber',
    inputs: (c) => reagentML(c, 'iodine') > 0 && gramsOf(c, 'starch') > 0,
    secs: 3,
    product: iodineTest,
    why: 'iodine slides inside the coiled amylose chains of starch, and the chain of iodine in the coil absorbs most visible light: blue-black. Sugars and short chains cannot coil round it, so with no starch the iodine stays amber',
  },
  biuret: {
    needs: 'biuret reagent mixed with a sample', makes: 'violet (biuret-violet) as deep as the protein present; with no protein it stays blue',
    inputs: (c) => reagentML(c, 'biuret') > 0 && gramsOf(c, 'protein') > 0,
    secs: 300,
    progress(time) { return firstOrder(time.secs, this.secs, 5); },
    product: biuretTest,
    why: 'in alkali, copper ions bind the nitrogens of the peptide bonds that join amino acids in a protein, and the complex is violet. Free amino acids and sugars have no peptide bonds, so the reagent stays blue. It shows within a minute and deepens over a few',
  },
  benedicts: {
    needs: 'Benedict\'s reagent (benedicts) and a sample in one container, heated (a boiling water bath: waterbath run to 100, the tube in it, a few minutes)', makes: 'green, yellow, orange or brick red by how much reducing sugar there is (benedicts-reduced, benedicts-red); with none, or never heated, it stays blue',
    inputs: (c) => reagentML(c, 'benedicts') > 0 && gramsOf(c, 'reducing-sugar') > 0,
    conditions: { heated: ranged((v) => !!v, { min: HEATED_C }) },
    secs: 300,
    progress: (time) => -Math.expm1(-time.heat(HEATED_C, (T) => FOOD.Q10 ** ((T - 100) / 10)) / FOOD.tau),
    product: benedictTest,
    why: 'a reducing sugar\'s free aldehyde (or ketone) group gives electrons to the blue copper(II) ions, which fall out as copper(I) oxide, red-orange grains. A little sugar leaves blue showing through: green. More gives yellow, then orange, then brick red. It only goes fast near boiling. Sucrose has no free reducing end and stays blue, as does starch until amylase cuts it into maltose',
  },
  sudan: {
    needs: 'Sudan III stain (sudan) and a sample in one container; where a mix act works the container, it waits until it is mixed', makes: 'a red-stained oil layer floating on top (sudan-oil), or with fat emulsified in the sample, like milk, an orange-red tube (sudan-fat); with no lipid the dye disperses pale red',
    inputs: (c) => reagentML(c, 'sudan') > 0 && gramsOf(c, 'lipid') > 0,
    conditions: { mixed: (v) => v == null || v > 0 },
    secs: 30,
    product: sudanTest,
    why: 'Sudan III is a fat-soluble dye and barely dissolves in water, so shaken with a sample it moves into any oil there: oil floats on water, so the red layer is on top. With no lipid it has nowhere to go and hangs in the water as a pale haze',
  },
};

/* ---------- declared rules: a generated spec's own reactions ---------- */

/** Effect presets a declared rule shows, and how. Those that follow from contents need only the
 *  product's own properties; lab/rule-fx.js draws the rest on the container while the rule runs,
 *  and foam sets a container's foam or froth where it has one. */
export const SHOWS = {
  colour: 'the liquid turns the colour of what it makes (give the product a color and tint)',
  layers: 'what it makes floats or sinks as its own layer (give the product its own blend group and density)',
  dissolving: 'a solid it uses goes into what it makes, a liquid',
  precipitate: 'grains of what it makes, a solid, settle to the bottom',
  bubbles: 'bubbles rise through the liquid while it runs',
  gas: 'bubbles rise and wisps leave the top while it runs',
  foam: 'foam stands on the liquid, in a container that shows foam (a test tube, a bag)',
  glow: 'the liquid glows, fading as it finishes',
  warming: 'a haze of warmth rises off the top while it runs',
};
/** Conditions a declared rule may name in `if`: the container state it reads (lab/thermal.js sets
 *  it), and what passes. */
export const IF = {
  light: { state: 'lit', is: `true: runs only while lit, in a switched-on lamp's beam (lab/thermal.js)`, test: () => (v) => !!v },
  heat: { state: 'heated', is: `true: runs only while the container is at ${HEATED_C} °C or more (a hot water bath, a hot plate); for a milder warmth give temp`, test: () => ranged((v) => !!v, { min: HEATED_C }) },
  temp: { state: 'temp', is: `{ min, max } °C: runs only while the container's temperature is in that range (room temperature, ${ROOM_C} °C, unless it stands in or on a heat source)`, test: ({ min = -Infinity, max = Infinity } = {}) => ranged((v) => (v ?? ROOM_C) >= min && (v ?? ROOM_C) <= max, { min, max }) },
};
const known = (key) => { try { substance(key); return true; } catch { return false; } };

/** The library rule that already does what declared rule d says: the one that runs on just its `when`
 *  substances or properties (with water if they are dry) and stops if any one is missing; null if none does. Such a
 *  rule is left out: both would use the same reactants. dissolve never counts, since a declared rule
 *  often says what a powder does once it is in. */
export function coveredBy(d) {
  // a property stands for the first listed substance that carries it
  const when = (Array.isArray(d?.when) ? d.when : []).map((w) => (known(w) ? w : Object.keys(SUBSTANCES).find((k) => carries(k, w))));
  if (when.length < 2 || !when.every(Boolean)) return null;
  const some = (list) => Object.fromEntries(list.map((s) => [s, substance(s).phase === 'liquid' ? 10 : 1]));
  const wet = when.some((s) => substance(s).phase === 'liquid') ? {} : { water: 10 };
  const runs = (rule, list) => { try { return !!rule.inputs({ ...wet, ...some(list) }, []); } catch { return false; } };
  return Object.keys(RULES).find((k) => k !== 'dissolve' && !RULES[k].on && runs(RULES[k], when) && when.every((w) => w === 'water' || !runs(RULES[k], when.filter((x) => x !== w)))) || null;
}

/** A generated spec's rules as table entries, run by the reactor like RULES:
 *    { id, when: [substance or property, ...], if: { light, heat, temp }, secs,
 *      makes: 'substance' | { substance: share }, keeps: [when entries it does not use up], shows: [SHOWS keys] }
 *  It runs where every `when` is present (a substance key, or a property something present has),
 *  over `secs` real seconds (60). The substances it uses (every `when` that is a substance, less
 *  `keeps`) turn into `makes`, volume for volume, split by share. One the library already runs is left
 *  out (coveredBy). Declare the spec's substances
 *  (substances.js declare) first. */
export function declaredRules(list = []) {
  const out = {};
  for (const d of list || []) {
    if (!d || !d.id || RULES[d.id] || !Array.isArray(d.when) || !d.when.length || coveredBy(d)) continue;
    const when = d.when.slice(), keeps = d.keeps || [];
    const uses = when.filter((w) => known(w) && !keeps.includes(w));
    const makes = typeof d.makes === 'string' ? { [d.makes]: 1 } : d.makes && typeof d.makes === 'object' ? d.makes : {};
    const total = Object.values(makes).reduce((a, v) => a + (v > 0 ? v : 0), 0);
    const rule = {
      declared: true, fx: (d.shows || []).filter((x) => SHOWS[x]),
      needs: when.join(' and '), makes: Object.keys(makes).join(', ') || 'nothing (an effect only)',
      inputs: (c) => when.every((w) => (known(w) ? (c[w] || 0) > 1e-9 : has(c, w))),
      secs: d.secs > 0 ? d.secs : 60,
      why: 'student-defined: a reaction the lab declared, which nothing in the library checks',
    };
    if (d.if) rule.conditions = Object.fromEntries(Object.entries(d.if).filter(([k]) => IF[k]).map(([k, v]) => [IF[k].state, IF[k].test(v)]));
    if (uses.length && total > 0) rule.product = (c, k) => {
      const delta = {};
      let mL = 0;
      for (const s of uses) { const v = c[s] || 0; if (!(v > 0)) continue; delta[s] = -v * k; if (substance(s).phase !== 'solute') mL += v * k; }
      for (const [s, share] of Object.entries(makes)) if (share > 0) delta[s] = (delta[s] || 0) + (mL * share) / total;
      return delta;
    };
    if (rule.fx.includes('foam')) rule.state = (k, { box }) => ({ box: { foam: k, froth: 0.5 * k * liquidML(box?.contents) } });   // a head half the liquid's volume: the student's claim, unscaled
    out[d.id] = rule;
  }
  return out;
}

/** The table a bench runs: the library's rules, then its spec's own. */
export const rulesFor = (spec) => (spec && Array.isArray(spec.rules) && spec.rules.length ? { ...RULES, ...declaredRules(spec.rules) } : RULES);

/* ---------- the reactor ---------- */

/** The table run over a bench's containers, from what spec.js knows of its clock:
 *    boxes                 the containers
 *    base(t)               Map box → contents at clock t from flows alone, a fresh copy
 *    flows                 [{ from, into, moves, start, end }] (read live: it grows as acts are built); a
 *                          rule is tried at a flow's first drop and again when it is all in
 *    triggers(box)         [{ on, t0, t1, u(t) }]: clips played on it ('squish'), liquid arriving ('pour-in')
 *    moments(box)          more clock times its inputs or conditions may change (a prop put in it)
 *    edges(box, rule, lim) clock times, to lim, one of rule's conditions may change (an act's start or end, a
 *                          lamp switched, a warming container crossing a test's range), tried only
 *                          for rules with conditions
 *    held(box, t)          the props it holds at t
 *    stays()               [{ id, box, t0, t1 }]: each egg's time in each container (t1 null: still there)
 *    cond(box, name, t)    a condition's value
 *    temp(box, t), breaks()   its °C (lab/thermal.js; room temperature without), and clock times
 *                          anything may change: what enzyme rules read (lab/enzymes.js enzymeHistory)
 *    real(t), clockAt(r)   clock to real seconds and back
 *    version()             changes whenever flows, clips or moves are added, so onsets are kept between
 *  → { contentsAt(t), occurrences(), made(o), untilDone(box, t), enzyme, egg(id, t), shelled(box, t) }. An occurrence is one rule
 *  under way in one box: { key, rule, box, on, held, k(t), input(t), enzyme(t) }: input its contents
 *  before the rule acts, enzyme an enzyme rule's { temp, factor, active } there (lab/enzymes.js). */
export function reactor({ rules = RULES, boxes, base, flows, triggers = () => [], moments = () => [], edges = () => [], held = () => [], stays = () => [], cond = () => undefined, idOf = (p) => p.id, temp = () => ROOM_C, breaks = () => [], real = (t) => t, clockAt = (r) => r, version = () => 0 }) {
  const list = Object.entries(rules).map(([key, rule], i) => ({ key, rule, i }));
  const index = Object.fromEntries(list.map(({ key, i }) => [key, i]));
  for (const { key, rule, i } of list) {
    if (rule.waits != null && !(index[rule.waits] < i)) throw new Error(`rules: '${key}' waits for '${rule.waits}', which must come before it in the table`);
    if (!rule.on && !(rule.secs > 0) && !rule.progress) throw new Error(`rules: continuous '${key}' needs secs`);
  }
  const progressOf = (rule, time) => (rule.progress ? rule.progress(time) : rule.on ? time.u : clamp(time.secs / rule.secs));
  const E = enzymeHistory({ boxes, flows, base, temp, breaks, real, version });

  /* Every contents query shares one memo for a version of the bench; callers outside get copies. */
  let shared = new Map(), sharedV = null;
  const memo = () => {
    const v = version();
    if (v !== sharedV || shared.size > 50000) { shared = new Map(); sharedV = v; }
    return shared;
  };
  /* An egg reads its containers as the rules before its shell's leave them. */
  const X = eggHistory({ boxes, stays, contents: (box, t) => upTo(index.shell ?? 0, t, memo()).get(box) || {}, equilibrium, breaks: () => [...breaks(), ...flows.flatMap((f) => [f.start, f.end ?? f.start])], real, version });
  const eggIn = (t) => (p) => X.at(p.id ?? idOf(p), t);
  const copy = (C) => new Map([...C].map(([b, c]) => [b, { ...c }]));

  /** Contents with the first n rules applied, at t. */
  const upTo = (n, t, memo) => {
    const key = n + ':' + t;
    if (memo.has(key)) return memo.get(key);
    let C;
    if (n === 0) C = base(t);
    else {
      const prev = upTo(n - 1, t, memo), { rule } = list[n - 1];
      C = new Map([...prev].map(([b, c]) => [b, { ...c }]));
      if (rule.product) for (const box of boxes) {
        const o = occOf(n - 1, box, t);
        if (!o) continue;
        if (rule.eggs && rule.product) { const n = X.made(box, t); if (n > 0) addTo(C.get(box), { 'calcium-bicarbonate': n }); continue; }
        const u = Math.min(t, o.stop + AFTER);   // the instant an outflow took what it consumes
        addTo(C.get(box), rule.product((u === t ? prev : upTo(n - 1, u, memo)).get(box), o.k(u), o.held));
      }
    }
    memo.set(key, C);
    return C;
  };

  /* onsets: the first clock time, up to lim, that rule i's inputs and conditions hold in box */
  let kept = new Map(), seen = null;   // `${i}` → Map box → { lim, o }, for one version of the bench
  const occOf = (i, box, lim = Infinity) => {
    const v = version();
    if (v !== seen) { kept = new Map(); seen = v; }
    const m = kept.get(i)?.get(box);
    if (m && (m.o ? true : m.lim >= lim)) return m.o && m.o.on <= lim ? m.o : null;
    const o = find(i, box, lim);
    if (!kept.has(i)) kept.set(i, new Map());
    kept.get(i).set(box, { lim, o });
    return o;
  };
  const doneAt = (o) => {
    if (o.rule.on) return o.events.length ? o.events[0].t1 : o.on;
    return o.rule.secs > 0 ? clockAt(real(o.on) + o.rule.secs) : o.on;
  };
  function find(i, box, lim) {
    const { key, rule } = list[i];
    const trig = triggers(box);
    const earlier = list.slice(0, i).map((x) => occOf(x.i, box, lim)).filter(Boolean);   // their products may complete its inputs
    const at = [...new Set([
      0, ...flows.filter((f) => f.into === box).flatMap((f) => [f.start + AFTER, ...(f.end > f.start ? [f.end] : [])]), ...trig.map((e) => e.t0), ...moments(box), ...(key === 'swell' ? X.thinned(box, lim) : []), ...(rule.conditions ? edges(box, rule, lim) : []),
      ...earlier.flatMap((o) => [o.on + AFTER, ...o.events.map((e) => e.t1)]),
    ])].filter((c) => c <= lim).sort((a, b) => a - b);
    // a trigger a flow's first drop set off counts from the flow's start
    const from = (c) => (rule.on ? trig.find((e) => e.on === 'pour-in' && e.t0 + AFTER === c)?.t0 ?? c : c);
    const pass = (c) => rule.inputs(upTo(i, c, memo()).get(box) || {}, held(box, c), eggIn(c))
      && Object.entries(rule.conditions || {}).every(([name, test]) => test(cond(box, name, c)));
    let ready = null;
    for (let j = 0; j < at.length; j++) {
      const c = at[j];
      if (ready != null && c < ready) continue;
      if (!pass(c)) continue;
      if (rule.waits != null && ready == null) {
        const w = occOf(index[rule.waits], box, c);
        /* not done by lim, compared in real seconds: turning that back into clock time would read
           a lapse sizing itself from this very search */
        const late = w && !w.rule.on && w.rule.secs > 0 && Number.isFinite(lim) && real(w.on) + w.rule.secs > real(lim);
        ready = !w ? -Infinity : late ? Infinity : doneAt(w);
        if (c < ready) { if (ready <= lim) { at.push(ready); at.sort((a, b) => a - b); } continue; }
      }
      return make(i, key, rule, box, from(c), trig);
    }
    return null;
  }
  function make(i, key, rule, box, on, trig) {
    const o = { key, rule, box, on, held: held(box, on), stop: Infinity };
    const heatMemo = new Map(), segMemo = new Map();
    let edgeLim = -Infinity, edgeList = [];
    /* ∫ f(°C) real ds over [on, t] where the container is at C or hotter: segments between the clock
       times its temperature may turn (act edges, crossings of the rule's ranges), each read at 12
       points evenly spread in real seconds. A whole segment's integral is kept, so a later t adds
       only its last, partial one; the edges are found once out to twice the furthest t asked. */
    const segment = (a, b, C, f) => {
      const k = `${a}:${b}:${C}`;
      if (segMemo.has(k)) return segMemo.get(k);
      const ra = real(a), rb = real(b), N = 12;
      let sum = 0;
      if (rb > ra) for (let n = 0; n < N; n++) { const T = temp(box, clockAt(ra + ((rb - ra) * (n + 0.5)) / N)); if (T >= C) sum += (f(T) * (rb - ra)) / N; }
      segMemo.set(k, sum);
      return sum;
    };
    const heat = (t, C, f) => {
      const memo = `${t}:${C}`;
      if (heatMemo.has(memo)) return heatMemo.get(memo);
      if (t > edgeLim) { edgeLim = Math.max(t, 2 * edgeLim, on + 60); edgeList = [...new Set(edges(box, rule, edgeLim))].sort((a, b) => a - b); }
      const pts = [on, ...edgeList.filter((x) => x > on && x < t), t];
      let sum = 0;
      if (segMemo.size > 20000) segMemo.clear();
      for (let j = 0; j + 1 < pts.length; j++) sum += segment(pts[j], pts[j + 1], C, f);
      if (heatMemo.size > 4000) heatMemo.clear();
      heatMemo.set(memo, sum);
      return sum;
    };
    o.events = rule.on ? trig.filter((e) => rule.on.includes(e.on) && e.t1 > on).map((e) => ({ ...e, t0: Math.max(e.t0, on) })).sort((a, b) => a.t0 - b.t0) : [];
    o.time = (t) => ({
      secs: real(t) - real(on), at: real(t),
      u: o.events.length ? o.events[0].u(t) : 0,
      events: o.events.filter((e) => e.t0 < t).map((e) => [real(e.t0), real(Math.min(e.t1, t))]),
      dose: (kind) => Math.max(0, E.dose(box, kind, t) - E.dose(box, kind, on)),
      rate: (kind) => E.rate(box, kind, t),
      work: (kind) => Math.max(0, E.work(box, kind, t) - E.work(box, kind, on)),
      input: () => o.input(t),
      eggs: { get k() { return X.k(box, t); }, left: () => X.left(box, t) },
      heat: (C, f) => heat(t, C, f),
    });
    o.k = (t) => (t < on ? 0 : progressOf(rule, o.time(t)));
    o.input = (t) => ({ ...upTo(i, t, memo()).get(box) });
    if (rule.enzyme) o.enzyme = (t) => E.at(box, rule.enzyme, t);
    if (rule.product && !rule.aliquots) {   // it stops at the first outflow carrying something it consumes
      const used = Object.entries(rule.product({ ...upTo(i, on, memo()).get(box) }, 1, o.held)).filter(([, v]) => v < 0).map(([s]) => s);
      for (const f of flows) if (f.from === box && f.start >= on && used.some((s) => f.moves[s] > 0)) o.stop = Math.min(o.stop, f.start);
    }
    return o;
  }

  return {
    enzyme: E,
    egg: (id, t) => X.at(id, t),
    shelled: (box, t) => X.made(box, t),
    contentsAt: (t) => copy(upTo(list.length, t, memo())),
    occurrences: () => list.flatMap(({ i }) => boxes.map((b) => occOf(i, b)).filter(Boolean)),
    /** What an occurrence makes, at full progress from the contents it started on. */
    made: (o) => Object.fromEntries(Object.entries(o.rule.product ? o.rule.product({ ...upTo(index[o.key], o.on, memo()).get(o.box) }, 1, o.held) : {}).filter(([, v]) => v > 0)),
    /** Real seconds from t until every continuous rule under way in box at t (begun by t, a core put
     *  in as the wait starts included) has finished, and how long the slowest has already run: what a
     *  lapse stands for. */
    untilDone(box, t) {
      let left = 0, since = 0;
      for (const { rule, i } of list) {
        if (rule.on || !(rule.secs > 0 || rule.left)) continue;
        const o = occOf(i, box, t);
        if (!o) continue;
        const l = rule.left ? rule.left(o.time(t)) : real(o.on) + rule.secs - real(t);
        if (l > left) { left = l; since = rule.eggs ? X.since(box, t) : real(t) - real(o.on); }
      }
      return { left, since };
    },
  };
}
