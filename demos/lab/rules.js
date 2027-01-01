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
 *   curdles(contents) · clotted(contents, x) · unfolds(contents) · setWhite(contents, x) · gelatinised(contents, k) ·
 *   split(contents, sugar, k) · bleached(contents, k) · emulsified(contents, k) · shielded(contents) ·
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
 *                            tissue(): { dose, rate } of the catalase in the tissues it holds, as dose(kind),
 *                            heat(C, f): the integral since onset of f(°C, at) over the real seconds the
 *                            container spent at C or hotter, at() its contents from flows alone then }.
 *                            Default: secs / this.secs, or u for a triggered rule
 *   enzyme                   the kind (lab/enzymes.js ENZYMES) whose activity drives it: its pace follows
 *                            the container's temperature, pH and the enzyme's active fraction
 *   escapes(contents, k)     grams that leave as gas by progress k, from contents before it
 *   heat(contents, k)        kJ given off by progress k, negative for taken in: what a thermometer reads over
 *                            the container's own temperature (warmed). No rule's pace reads it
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
import { SOLUTES, substance, solutionKey, molarityOf, layers, has, liquidML, waterPotential, TISSUES, ROOM_C, gramsOf, pctOf, grams, settle, mmolOf, carries, CO2_SAT, SUBSTANCES, CLOT, alcoholIn, cationsIn, osmolarity } from './substances.js';
import { HEATED_C, tauOf } from './thermal.js';
import { eggHistory, takes, THIN, EGG } from './eggs.js';
import { enzymeHistory, enzymeOf, paramsOf, ENZYMES, Q10, denatureRate, tempFactor, lightFactor } from './enzymes.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (k) => { k = clamp(k); return k < 0.5 ? 4 * k * k * k : 1 - (2 - 2 * k) ** 3 / 2; };   // core/math.js's Ease.inOut
const addTo = (c, moves, k = 1) => { for (const [s, v] of Object.entries(moves)) c[s] = (c[s] || 0) + v * k; };
const AFTER = 1e-6;   // just past a flow's start, where its first drop has moved

/* ---------- proteins that clump or set ---------- */

/* Casein stays in milk as charged micelles. Acid takes the charge: they start to clump near pH 5.3 and
   all have by 4.6, casein's isoelectric point. Alcohol strips their water instead, from about a fifth of
   the liquid up. Baking soda raises the pH and stops it. */
const pHIn = (c) => settle(c)?.pH ?? 7;
const milks = (c) => Object.entries(c || {}).filter(([s, v]) => v > 1e-9 && substance(s).phase === 'liquid' && (substance(s).has || []).includes('casein'));
/** Share of the milk in contents that acid or alcohol would curdle. */
export const curdles = (c) => (milks(c).length ? Math.max(clamp((5.3 - pHIn(c)) / 0.7), clamp((alcoholIn(c) - 0.15) / 0.15)) : 0);
/** At share x of the milk: curd and whey, mass for mass. */
export function clotted(c, x) {
  const out = {};
  for (const [s, v] of milks(c)) {
    const g = v * x * substance(s).density, y = CLOT.share * Math.min(2, pctOf(s, 'casein') / CLOT.casein);
    addTo(out, { [s]: -v * x, [CLOT.solid]: (g * y) / substance(CLOT.solid).density, [CLOT.liquid]: (g * (1 - y)) / substance(CLOT.liquid).density });
  }
  return out;
}
/* rennet: kappa-casein must be about four fifths cut before micelles clump, so a clot comes late and
   fast (the power). rate: 0.5 mL of liquid rennet sets 100 mL of warm milk in 10 to 15 min. */
export const RENNET = { rate: 0.27, lag: 4 };

const settable = (c) => Object.entries(c || {}).filter(([s, v]) => v > 1e-9 && substance(s).sets);
/** Share of the egg white in contents whose protein acid (ovomucin and ovalbumin near pH 4.5, a haze of
 *  strands) or alcohol (most of it) unfolds at room temperature. */
export const unfolds = (c) => (settable(c).length ? Math.max(0.15 * clamp((5.5 - pHIn(c)) / 1.5), 0.6 * clamp((alcoholIn(c) - 0.15) / 0.2)) : 0);
/** At share x of it: white solid and thin liquid, mass for mass. */
export function setWhite(c, x) {
  const out = {};
  for (const [s, v] of settable(c)) {
    const T = substance(s).sets, g = v * x * substance(s).density;
    addTo(out, { [s]: -v * x, [T.solid]: (g * T.share) / substance(T.solid).density, [T.liquid]: (g * (1 - T.share)) / substance(T.liquid).density });
  }
  return out;
}
/* Cooking: first order, by the law lab/enzymes.js gives denaturation. Ovotransferrin sets at 61-65 °C and
   ovalbumin near 80; cornstarch granules swell and burst at 62-72 °C. Tm: half done in ten minutes. */
export const COOK = { white: { Tm: 66 }, starch: { Tm: 66 }, from: 50 };
const cooked = (time, P) => -Math.expm1(-time.heat(COOK.from, (T) => denatureRate(P, T)));

/** At progress k: that share of the starch powder swollen and burst into the liquid. */
export function gelatinised(c, k) {
  const out = {}, powders = Object.entries(c || {}).filter(([s, v]) => v > 1e-9 && substance(s).powder && pctOf(s, 'starch') > 0);
  const mw = SUBSTANCES['starch-cooked'].mw, all = powders.reduce((a, [s, v]) => a + (grams(s, v) * 1000) / mw, 0), o = owed(c, 'starch-cooked');
  if (!(all > 0)) return o > 0 ? { 'starch-cooked': o } : out;
  const n = Math.min(all, o + k * Math.max(0, all - o));
  for (const [s, v] of powders) addTo(out, { [s]: (-v * n) / all });
  addTo(out, { 'starch-cooked': n });
  return out;
}

/* ---------- gelatin ---------- */

/* Below about 20 °C gelatin's strands wind back into collagen's triple helix and join into a mesh: an
   ice bath or a fridge sets a 2.5% solution in tens of minutes. Strands cut short cannot span it, so
   once most are cut nothing sets, and a set gel turns runny where a protease reaches it. Melting a gel
   again by warming it is not modelled. rate: fresh pineapple juice, a fifth of the liquid, keeps
   gelatin liquid within minutes at room temperature. */
export const GELATIN = { rate: 0.1, secs: 2400, min: 0.5 };
const swap = (c, from, to, x) => (c[from] > 0 ? { [from]: -c[from] * x, [to]: c[from] * x } : {});
const intact = (c) => { const a = Math.max(0, c['gelatin-solution'] || 0), b = Math.max(0, c['gelatin-cut'] || 0); return a + b > 0 ? a / (a + b) : 0; };

/* ---------- double sugars split ---------- */

/* lactase: first order in the lactose; 1 mL of drops in 100 mL of milk splits about a third of it in
   half an hour at room temperature and nearly all in a few hours warm. */
export const LACTASE = { rate: 0.02 };
/* Sucrose in acid: first order in sucrose and in H+. 3.5e-3 /(M min) at 25 °C with 108 kJ/mol
   (textbook values for the HCl inversion), so a boiling bath does in minutes what the bench takes days to. */
export const INVERT = { k25: 3.5e-3 / 60, EA: 108, from: 40 };
const inverting = (T) => INVERT.k25 * Math.exp((INVERT.EA / 8.314e-3) * (1 / 298.15 - 1 / (T + 273.15)));
/** At progress k: that share of a dissolved sugar split, counted beside it ('<sugar>-split'). */
export function split(c, sugar, k) {
  const key = `${sugar}-split`, { [key]: had = 0, ...rest } = c || {}, n = Math.max(0, mmolOf(rest, sugar)) * k + Math.max(0, -had);
  return n > 0 ? { [key]: n } : {};
}

/* ---------- vitamin C ---------- */

const vitC = (c) => Object.entries(c || {}).reduce((a, [s, v]) => a + (v > 0 ? v * (substance(s).vitC || 0) : 0), 0);   // mmol
/** Each dye vitamin C reduces, one for one, until one of them runs out. */
export function bleached(c, k) {
  const out = {};
  let left = vitC(c);
  for (const [s, v] of Object.entries(c || {})) {
    const X = v > 1e-9 && substance(s).oxidant;
    if (!X || !(left > 0)) continue;
    const mL = Math.min(v, left / X.mmol);
    left -= mL * X.mmol;
    addTo(out, { [s]: -mL, [X.to]: mL }, k);
  }
  return out;
}

/* ---------- soap and oil ---------- */

/* Soap's tails sit in the oil and its heads in the water, so shaken oil stays as droplets: a gram of
   dish soap holds about 3 g. */
const OIL_PER_SOAP = 3;
export function emulsified(c, k) {
  const oils = Object.entries(c || {}).filter(([s, v]) => v > 1e-9 && substance(s).phase === 'liquid' && !['aqueous', 'alcohol'].includes(substance(s).blend) && pctOf(s, 'lipid') > 0);
  const g = oils.reduce((a, [s, v]) => a + grams(s, v), 0), x = g > 0 ? Math.min(1, (OIL_PER_SOAP * gramsOf(c, 'detergent')) / g) * k : 0, out = {};
  for (const [s, v] of x > 0 ? oils : []) addTo(out, { [s]: -v * x, 'oil-droplets': (grams(s, v) * x) / substance('oil-droplets').density });
  return out;
}

/* ---------- samples carried from one liquid to the next ---------- */

/** Props a liquid works on: each keeps what it has become as it moves on. */
export const soaks = (p) => !!(p && (p.egg || p.tissue || p.agar || p.leaf || p.paper || p.sample || p.membrane));
const perLitre = (c, sol) => { const L = liquidML(c); return L > 0 ? mmolOf(c, sol) / L : 0; };

/* Acid into agar: a sharp front, its depth growing as the square root of time (the shrinking core).
   D in cm²/s is between acetic acid's and H+'s; held, the alkali the gel takes up, mol/L, is set so vinegar
   clears about 4 mm in ten minutes, a class result. */
const AGAR = { D: 1.5e-5, held: 0.1 };
const sourness = (c) => Math.max(0, settle(c)?.acid || 0);

/* A punched leaf disk floats once its air spaces hold enough oxygen: about ten minutes at 20 cm from a
   lamp in 0.2% baking soda. half: mol/L of bicarbonate at half pace. */
const DISK = { secs: 600, half: 0.006, usual: 0.024 };
const fed = (c) => { const b = perLitre(c, 'bicarb'); return (b / (b + DISK.half)) * ((DISK.usual + DISK.half) / DISK.usual); };

/* An Elodea cell's protoplast shrinks to where its sap matches what is outside, in about a minute:
   it lets go of the wall past limit (MPa), and is drawn balled up once `most` of its volume is gone. */
const ELODEA = { limit: 0.7, tau: 40, most: 0.75 };
const shrunk = (c) => { const out = -waterPotential(c); return out > ELODEA.limit ? clamp((1 - ELODEA.limit / out) / ELODEA.most) : 0; };

/* Stains take in seconds; ten seconds of alcohol is a proper rinse, and twenty strips everything. */
const GRAM = { tau: 12, rinse: 10 };
/** Violet left in a smear, 0 to 1, by its states: what the microscope shows (props/fieldview.js). Alcohol strips
 *  gram-negative cells, and gram-positive ones where iodine has not fixed the dye or the wash ran over. */
export function violetLeft(positive, s) {
  const washed = clamp(s.washed || 0, 0, 2), once = Math.min(1, washed), over = washed - once;
  return clamp(s.crystal || 0) * (positive ? (1 - once * (1 - clamp(s.fixed || 0))) * (1 - over) : 1 - once);
}
const dyeIn = (c, key) => (c[key] > 0 ? Math.min(1, (5 * c[key]) / liquidML(c)) : 0);

/* Solvent climbs paper as the square root of time: the strip's run in 15 minutes. */
const WICK = 900;

/* ---------- breathing seeds ---------- */

const BREATH = { Topt: 35, Tm: 50 };
const breath = (c) => Object.entries(c || {}).reduce((a, [s, v]) => a + (v > 0 ? (grams(s, v) * (substance(s).breathes || 0)) / 3600 : 0), 0);   // mL O2 a second

/* ---------- freezing ---------- */

/* Ice grows in the cells as they freeze and tears them, so a thawed berry drips about a third of its
   juice. Sugar soaked in keeps more of the water liquid: leak falls by e with each `spare` osmol/L of
   it, which is an estimate; its direction is what syrup-packed fruit shows. */
const ICE = { from: -3, leak: 0.33, spare: 0.5, soak: 1200, thaw: 1200 };

/* ---------- spinning ---------- */

/* Pellets come down by how hard and how long they are spun: 95% of the nuclei in 600 x g for 10 min,
   and of the mitochondria and peroxisomes in 10,000 x g for 20. g s. */
const SPIN = { nuclei: 3.6e5, organelles: 1.2e7, packs: { nuclei: 0.04, organelles: 0.05 } };
/** At a dose of D g s: the homogenate's nuclei, then its organelles, packed in the tip. */
export function spunDown(c, D) {
  const out = {}, n = -Math.expm1((-3 * D) / SPIN.nuclei), o = -Math.expm1((-3 * D) / SPIN.organelles);
  const drop = (from, to, pellet, share, x) => {   // mass for mass
    const g = from * substance('cytosol').density, p = from * share;
    addTo(out, { [pellet]: p * x, [to]: ((g - p * substance(pellet).density) / substance(to).density) * x });
    return ((g - p * substance(pellet).density) / substance(to).density) * x;
  };
  const H = Math.max(0, c['liver-homogenate'] || 0), S1 = Math.max(0, c['homogenate-spun'] || 0);
  const made = H > 0 ? drop(H, 'homogenate-spun', 'nuclei-pellet', SPIN.packs.nuclei, n) : 0, all = S1 + made;
  if (H > 0) addTo(out, { 'liver-homogenate': -H * n });
  if (all > 0) { drop(all, 'cytosol', 'organelle-pellet', SPIN.packs.organelles, o); addTo(out, { 'homogenate-spun': -all * o }); }
  return out;
}

/* ---------- dialysis ---------- */

/* A membrane's pores pass small molecules (sugars, salt, iodine) and stop starch and protein. tau: how
   fast sugars and salt even out, s, and iodine, which is smaller; water: mL drawn in per mL of bag, per osmol/L of difference, a second,
   for a gram or two in a 15 mL bag in half an hour. grip: how much more iodine a side with starch holds. */
const PORES = { tau: 3600, iodine: 900, mw: 400, water: 1e-4, grip: 6 };
const THROUGH = Object.entries(SOLUTES).filter(([, s]) => !s.ions && s.mw < PORES.mw).map(([k]) => k);
/** What dt real seconds move from contents a (the bag) to b (the bath): [change in a, change in b]. */
export function dialysed(a, b, dt) {
  const A = {}, B = {}, Va = liquidML(a), Vb = liquidML(b), x = -Math.expm1(-dt / PORES.tau);
  if (!(Va > 0 && Vb > 0)) return [A, B];
  for (const sol of THROUGH) {
    const na = mmolOf(a, sol), nb = mmolOf(b, sol), n = ((na * Vb - nb * Va) / (Va + Vb)) * x;
    if (Math.abs(n) < 1e-12) continue;
    const [from, to] = n > 0 ? [A, B] : [B, A];
    addTo(from, { [`${sol}-out`]: Math.abs(n) }); addTo(to, { [`${sol}-dissolved`]: Math.abs(n) });
  }
  const grip = (c) => (gramsOf(c, 'starch') > 0 ? PORES.grip : 1), la = a.lugol || 0, lb = b.lugol || 0, wa = Va * grip(a), wb = Vb * grip(b);
  if (la + lb > 1e-9) { const m = ((la + lb) * (wa / (wa + wb)) - la) * -Math.expm1(-dt / PORES.iodine); addTo(A, { lugol: m }); addTo(B, { lugol: -m }); }
  const w = PORES.water * Va * (osmolarity(a) - osmolarity(b)) * dt, m = w > 0 ? Math.min(w, 0.5 * (b.water || 0)) : -Math.min(-w, 0.5 * (a.water || 0));
  if (m) { addTo(A, { water: m }); addTo(B, { water: -m }); }
  return [A, B];
}
/** base(t) with what membranes have let through: each bag and its bath, evened out step by step
 *  between the times anything on the bench changes. */
function throughMembranes({ membranes, base, breaks, real, version }) {
  let seen = null, kept = [], memo = new Map();
  const on = (C, D) => { for (const [box, d] of D) addTo(C.get(box), d); return C; };
  const step = (D, from, to) => {
    const out = new Map([...D].map(([b, d]) => [b, { ...d }])), N = Math.min(40, Math.max(4, Math.ceil((real(to) - real(from)) / 60))), dt = (real(to) - real(from)) / N;
    const live = membranes().filter((m) => m.t0 <= from && (m.t1 == null || m.t1 > from));
    if (!live.length || !(dt > 0)) return out;
    for (let n = 0; n < N; n++) {
      const C = on(new Map([...base(from + ((to - from) * (n + 0.5)) / N)].map(([b, c]) => [b, { ...c }])), out);
      for (const m of live) [m.bag, m.bath].forEach((box, i, pair) => { if (i) return; const ch = dialysed(C.get(pair[0]), C.get(pair[1]), dt); pair.forEach((b, j) => { if (!out.has(b)) out.set(b, {}); addTo(out.get(b), ch[j]); addTo(C.get(b), ch[j]); }); });
    }
    return out;
  };
  return (t) => {
    const M = membranes();
    if (!M.length) return base(t);
    const v = version();
    if (v !== seen) { seen = v; kept = [[Math.min(...M.map((m) => m.t0)), new Map()]]; memo = new Map(); }
    if (!memo.has(t)) {
      if (t > kept[0][0]) for (const b of [...new Set([...breaks(), ...M.flatMap((m) => [m.t0, m.t1 ?? Infinity])])].filter((x) => x > kept.at(-1)[0] && x <= t).sort((p, q) => p - q)) kept.push([b, step(kept.at(-1)[1], kept.at(-1)[0], b)]);
      const k = kept.filter(([b]) => b <= t).at(-1);
      memo.set(t, k ? (k[0] === t ? k[1] : step(k[1], k[0], t)) : new Map());
    }
    return on(base(t), memo.get(t));
  };
}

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
    if (a.blend === 'aqueous' && b.blend === 'alcohol' && (a.subs.dna || 0) > 0 && shielded(a.subs) > 0) return true;
  }
  return false;
}
/** Share of the DNA alcohol brings out, by the cations that shield it: all from about 0.1 mol/L, a little
 *  with only a fruit's own potassium. */
export const shielded = (contents) => clamp(cationsIn(Object.fromEntries(Object.entries(contents || {}).filter(([k]) => (substance(k).blend || 'aqueous') === 'aqueous'))) / 0.1);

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
   detergent; the rest escapes; `soapy` the share with detergent, whose films hold (elephant toothpaste). The foam is modelled as standing, not draining. */
/** Real seconds until a first-order extent 1 - exp(-rate x dose) reaches DONE, at the dose rate it
 *  has now: 0 once there, or with no live enzyme to get it there. */
export const DONE = 0.99;
export const leftOf = (rate, dose, perSec) => (perSec > 0 ? Math.max(0, (-Math.log(1 - DONE) / rate - dose) / perSec) : 0);
export const CATALASE = { rate: 0.67, trap: 0.25, soapy: 0.9, gas: 24.2, secs: 180 };
const H2O2_KJ = 98;   // given off per mol split
const O2_MG = 16;   // mg of O2 given off per mmol of H2O2 (32 g/mol, two H2O2 to one O2)

const h2o2In = (c) => Object.entries(c || {}).reduce((a, [k, v]) => a + (v > 0 ? v * (substance(k).h2o2 || 0) : 0), 0);   // mmol
/** Grams of catalase source per container, by strength and starting active fraction. */
const catalaseIn = (c) => Object.entries(c || {}).reduce((a, [k, v]) => {
  const P = v > 0 && paramsOf(enzymeOf(k));
  return P && P.kind === 'catalase' ? a + v * substance(k).density * P.strength * P.active : a;
}, 0);
/** mL of foam once a share k of the peroxide in contents has split. */
export const frothOf = (contents, k) => (has(contents, 'detergent') ? CATALASE.soapy : CATALASE.trap) * (h2o2In(contents) / 2) * CATALASE.gas * clamp(k);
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
const FIZZ_KJ = 35;   // taken in per mol of CO2 as baking soda dissolves and reacts with a weak acid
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
  /* milk and saliva take up a trace of chalk and give off nothing: with no real acid, a trace does not count */
  const sour = () => pHIn(Object.fromEntries(Object.entries(contents).filter(([k]) => !(k in (S.lime || {})) && !(k in (S.soda || {}))))) < 5;
  return S.gas > 2e-3 * L || S.calcium > (S.calcium > 1e-2 * L || sour() ? 1e-3 : 1e-2) * L || (S.acid > CO2_SAT && Object.keys({ ...S.soda, ...S.lime }).length > 0);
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
   `lag`: dried cells take minutes to rehydrate and start; most of the first gas also stays dissolved, less
   as the liquid fills with it. `trap`: the share of the gas that stands as froth. `wait`: the real seconds a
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
  const made = gasIn(c) * clamp(k), room = Math.max(0, CO2_SAT * liquidML(c) - (c.co2 || 0)), stays = room > 0 ? -room * Math.expm1(-made / room) : 0;   // bubbles leave from round the cells before the whole liquid is full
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
  const out = {}, by = new Map(), n = Math.max(0, contents['starch-cooked'] || 0), gone = owed(contents, 'starch-digested');
  if (n > 0 || gone > 0) { const left = Math.max(0, n - 2 * gone); addTo(out, { 'starch-cooked': left * (1 - k) - n, 'starch-digested': (left * k) / 2 + gone }); }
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
   bradford: the standard assay, 5 mL of reagent to 0.1 mL of sample, levels off near 0.15 mg of protein.
   benedicts: the semi-quantitative chart for 5 mL of reagent and 0.5 mL of sample reads green near
   0.5% glucose, orange at 1-1.5% and brick red at 2%: 1 mg of glucose per mL of reagent reduces all its
   copper to yellow-orange grains, 2 mg coarsens them all to brick red. The reduction needs heat:
   rate Q10 2.5 to a 30 s time constant at 100 °C, so a boiling water bath, which brings a tube near
   boiling in 3 to 4 min (lab/thermal.js), finishes it in the 5 min the protocol gives; below
   HEATED_C it is too slow to see in a class period.
   sudan: the dye partitions into lipid almost entirely, so any oil layer takes all of it. */
export const FOOD = { iodineBinds: 0.05, iodineMg: 10, biuretMg: 2.5, benedictMg: 1, bradfordMg: 0.03, tau: 30, Q10: 2.5 };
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
const DPIP_RATE = 3 / (1200 * 0.17);   // per g/mL of suspension, s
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
    inputs: (c, held, egg) => held.some((p) => p.egg && (egg?.(p)?.shell ?? 1) > 0) && takes(c) > 6e-3,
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
    heat: (c, k) => (-FIZZ_KJ * Math.max(0, (fizzed(c, k)['co2-off'] || 0) - (settle(c)?.calcium || 0) * k)) / 1000,   // chalk's reaction gives off a little instead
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
    needs: 'detergent (extraction-buffer, or a recipe with dish-soap) with pulp that holds DNA; in a container a mix act works, it waits until it is mixed', makes: 'dissolved DNA, and the pulp lysed',
    inputs: (c) => has(c, 'detergent') && dnaIn(c) > 0,
    // a container no mix act works leaves mixed unset: its labs mix some other way (strawberry's bag is kneaded)
    conditions: { mixed: (v) => v == null || v > 0 },
    secs: 60,
    product: lysed,
    why: 'detergent dissolves the lipid membranes of the cells and their nuclei, freeing the DNA into the buffer; mixing for about a minute is the protocol',
  },
  precipitate: {
    needs: 'an aqueous layer holding dissolved DNA, with alcohol (isopropanol, ethanol-95) layered on top (poured gently, not mixed)', makes: 'DNA fibres where the layers meet, all of it with salt in the buffer and much less with only the fruit\'s own salts, shown by a prop whose of names the container',
    inputs: precipitates,
    waits: 'lysis',
    secs: 300,
    product: (c, k) => { const n = (c.dna > 0 ? c.dna : 0) * k * shielded(c); return n > 0 ? { dna: -n, 'dna-fibres': n } : {}; },
    state: (k, ctx) => ({ of: { formed: k * (ctx?.input ? shielded(ctx.input()) : 1) } }),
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
  emulsify: {
    needs: 'detergent (dish-soap) with an oil and water; where a mix act works the container, it waits until it is mixed', makes: 'the oil broken into droplets that stay in the water (oil-droplets): one cloudy layer where there were two, for about 3 g of oil a gram of soap',
    inputs: (c) => has(c, 'detergent') && Object.keys(emulsified(c, 1)).length > 0 && layers(c).some((L) => L.blend === 'aqueous'),
    conditions: { mixed: (v) => v == null || v > 0 },
    secs: 60,
    product: emulsified,
    why: 'a soap molecule has one end that dissolves in oil and one that dissolves in water, so soap coats each droplet and keeps it from joining the next. Bile does the same to fat in the gut',
  },
  catalase: {
    needs: 'hydrogen peroxide and a catalase source (dry yeast scooped in, or a declared substance with enzyme catalase) in one container; its pace follows the container\'s temperature', makes: 'oxygen foam standing on the liquid (froth, mL) on a container that shows it, as the peroxide turns to water; a balloon fitted over the container catches the oxygen',
    enzyme: 'catalase',
    inputs: (c) => liquidML(c) > 0 && has(c, 'catalase') && h2o2In(c) > 0,
    secs: CATALASE.secs,
    progress: (time) => -Math.expm1(-CATALASE.rate * time.dose('catalase')),
    left: (time) => leftOf(CATALASE.rate, time.dose('catalase'), time.rate('catalase')),
    product: decomposed,
    heat: (c, k) => (H2O2_KJ * h2o2In(c) * k) / 1000,
    gas: 'o2',
    escapes: escaped,
    state: (k, { box, input }) => ({ box: { froth: (box.froth || 0) + frothOf(input ? input() : box.contents, k) } }),
    why: `catalase, one of the fastest enzymes known, splits hydrogen peroxide into water and oxygen; the oxygen bubbles up through the yeast and stands as foam. More yeast means more enzyme and a faster rise; more peroxide means more gas in the end. Cold slows it, about ${Q10} times for every 10 °C cooler; it is fastest near ${ENZYMES.catalase.Topt} °C; heat past about ${ENZYMES.catalase.Tm} °C unfolds it for good, so boiled yeast gives no foam even once it has cooled`,
  },
  'tissue-catalase': {
    needs: 'a living tissue prop (a potato core) in hydrogen peroxide', makes: 'oxygen bubbles at its surface, as the peroxide turns to water. A core boiled first gives none',
    inputs: (c, held) => h2o2In(c) > 0 && held.some((p) => p.tissue?.catalase),
    secs: 600,
    progress: (time) => -Math.expm1(-CATALASE.rate * time.tissue().dose),
    left: (time) => leftOf(CATALASE.rate, time.tissue().dose, time.tissue().rate),
    product: decomposed,
    gas: 'o2',
    escapes: escaped,
    heat: (c, k) => (H2O2_KJ * h2o2In(c) * k) / 1000,
    state: (k, { box, input }) => ({ box: { froth: (box.froth || 0) + frothOf(input ? input() : box.contents, k) } }),
    fx: ['bubbles'],
    why: 'nearly every cell makes some peroxide as waste and keeps catalase to split it. Potato is the plant classes use, since it has plenty. Boiling unfolds the enzyme',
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
  cook: {
    needs: 'egg-white in a container heated past about 60 °C (a hot water bath, a hot plate)', makes: 'its protein set white and solid (egg-white-set) in a thin liquid. Cooling does not bring it back',
    inputs: (c) => settable(c).length > 0,
    conditions: { temp: ranged((v) => (v ?? ROOM_C) >= COOK.from, { min: COOK.from }) },
    secs: 600,
    progress: (time) => cooked(time, COOK.white),
    product: setWhite,
    particles: { appear: (k) => smooth(k), spread: () => 1 },
    why: 'heat shakes the folded proteins open, and their sticky insides join into a solid mesh that scatters light: white. They do not refold on cooling',
  },
  denature: {
    needs: 'egg-white with an acid (lemon-juice, vinegar) or an alcohol (isopropanol, ethanol-95)', makes: 'white strands of set protein (egg-white-set): a haze in acid, clumps in alcohol',
    inputs: (c) => unfolds(c) > 0.01,
    secs: 600,
    progress(time) { return firstOrder(time.secs, this.secs); },
    product: (c, k) => setWhite(c, unfolds(c) * k),
    particles: { appear: (k) => smooth(k), spread: () => 1 },
    why: 'acid changes the charges that hold a protein folded, and alcohol gets between its water-fearing parts. Either way it opens, sticks to its neighbours and turns white, with no heat',
  },
  gelatinise: {
    needs: 'cornstarch (starch) in water heated past about 65 °C', makes: 'cooked starch spread through the liquid (starch-cooked), which amylase can reach. Raw starch it can hardly touch',
    inputs: (c) => liquidML(c) > 0 && Object.keys(gelatinised(c, 1)).length > 0,
    conditions: { temp: ranged((v) => (v ?? ROOM_C) >= COOK.from, { min: COOK.from }) },
    aliquots: true,
    secs: 600,
    progress: (time) => cooked(time, COOK.starch),
    product: gelatinised,
    why: 'hot water pushes into starch granules until they swell and burst, and their chains spill out and thicken the liquid. That is why gravy thickens, and why cooked starch is easier to digest',
  },
  rennet: {
    needs: 'milk and rennet in one container; its pace follows the container\'s temperature', makes: 'curd and whey, at first nothing and then all at once: 10 to 15 minutes warm, hardly at all cold, never with boiled rennet',
    enzyme: 'chymosin',
    inputs: (c) => milks(c).length > 0 && has(c, 'chymosin'),
    secs: 1800,
    progress: (time) => (-Math.expm1(-RENNET.rate * time.dose('chymosin'))) ** RENNET.lag,
    left: (time) => leftOf(RENNET.rate, time.dose('chymosin'), time.rate('chymosin')),
    product: clotted,
    particles: { appear: (k) => smooth(k), spread: () => 1 },
    why: `chymosin cuts the hairy casein that keeps milk's protein clusters apart, and once most is cut they clump, trapping the fat: cheese curd. It is fastest near ${ENZYMES.chymosin.Topt} °C, and boiling destroys it`,
  },
  curdle: {
    needs: 'milk with enough acid (vinegar, lemon-juice) to bring it near pH 4.6, or with a lot of alcohol', makes: 'curd and whey, more the closer the pH comes to 4.6',
    inputs: (c) => curdles(c) > 0.01,
    secs: 120,
    progress(time) { return firstOrder(time.secs, this.secs); },
    product: (c, k) => clotted(c, curdles(c) * k),
    particles: { appear: (k) => smooth(k), spread: () => 1 },
    why: 'casein floats in milk because its clusters all carry a negative charge and push each other away. Acid takes the charge, and near pH 4.6 they clump into curd. Lactose and the other proteins stay in the whey',
  },
  protease: {
    needs: 'gelatin-solution and a protease source (fresh pineapple-juice; the canned has lost it to heat)', makes: 'gelatin cut too short to set (gelatin-cut)',
    enzyme: 'protease',
    inputs: (c) => (c['gelatin-solution'] || 0) > 0 && has(c, 'protease'),
    secs: 1800,
    progress: (time) => -Math.expm1(-GELATIN.rate * time.dose('protease')),
    left: (time) => leftOf(GELATIN.rate, time.dose('protease'), time.rate('protease')),
    product: (c, k) => swap(c, 'gelatin-solution', 'gelatin-cut', k),
    why: 'bromelain cuts gelatin\'s long protein strands into pieces. Canned pineapple was heated, which unfolded the enzyme, so it sets in a jelly where fresh will not',
  },
  jell: {
    needs: 'gelatin-solution chilled below about 15 °C (an ice bath), its strands not cut by a protease', makes: 'a set gel (gelatin-set) that stays put when the container is tipped',
    inputs: (c) => intact(c) > GELATIN.min,
    conditions: { temp: ranged((v) => (v ?? ROOM_C) <= 15, { max: 15 }) },
    secs: GELATIN.secs,
    product: (c, k) => swap(c, 'gelatin-solution', 'gelatin-set', k * clamp((intact(c) - GELATIN.min) / 0.2)),
    why: 'gelatin is collagen with its strands unwound. Cold lets them wind together again in places, and the joins make a mesh that holds the water',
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
    state(k, { box, prop, id, self, secs, heat }) {
      if (!prop?.tissue || !self || !(self.mass > 0)) return {};
      // water crosses faster warm: Q10 about 1.5, between diffusion's and a membrane's
      const felt = heat ? heat(-50, (T) => 1.5 ** ((T - ROOM_C) / 10)) : secs;
      const { water, gain } = soaked(prop.tissue, waterPotential(box.contents), felt, { diameter: self.diameter, vary: tissueVary(id), alive: self.alive ?? 1 });
      return { held: { water: (self.water ?? 1) * water, mass: self.mass * (1 + gain) } };
    },
    why: 'water crosses the cell membranes toward the lower water potential: into the cells from a dilute solution, until the stretched walls push back, and out to a concentrated one, until the membranes pull away from the walls (plasmolysis). Where the solution matches the cells, the mass does not change. A 1 cm core makes most of its change in the first hour or two. Cells killed by heat have leaky membranes and barely change',
  },
  diffuse: {
    needs: 'an agar cube with phenolphthalein (agarcube) in an acid (vinegar, hcl-0.1M)', makes: 'the pink gone from the outside in, to the same depth in a cube of any size (its cleared state, cm)',
    inputs: (c, held) => held.some((p) => p.agar) && sourness(c) > 1e-3,
    each: true,
    secs: 600,
    state(k, { box, prop, self, secs, heat }) {
      if (!prop?.agar || !self) return {};
      const felt = heat ? heat(-50, (T) => 1.25 ** ((T - ROOM_C) / 10)) : secs, x2 = (self.cleared || 0) ** 2 + 2 * AGAR.D * (sourness(box.contents) / AGAR.held) * felt;
      return { held: { cleared: Math.min(prop.agar.size / 2, Math.sqrt(x2)) } };
    },
    why: 'the acid gets in by diffusion, as far in a small cube as in a big one in the same time. That depth is most of a small cube and little of a big one, which is why cells stay small: a big one\'s middle would wait too long for what it needs',
  },
  photosynthesise: {
    needs: 'leaf disks (leafdisk, their air drawn out) in baking soda water (bicarb-0.02M) under a lamp', makes: 'oxygen in the disks (gas, 0 to 1): they float at 1, sooner the brighter the light. Green light does little',
    inputs: (c, held) => liquidML(c) > 0 && held.some((p) => p.leaf) && perLitre(c, 'bicarb') > 1e-4,
    conditions: { light: (v) => v > 0.01 },
    each: true,
    secs: DISK.secs,
    state(k, { box, prop, self, light }) {
      if (!prop?.leaf || !self || !light) return {};
      return { held: { gas: Math.min(1, (self.gas || 0) + (fed(box.contents) * light(lightFactor)) / DISK.secs) } };
    },
    why: 'light splits water in the chloroplasts and oxygen comes off, filling the air spaces until the disk floats. The baking soda supplies the carbon dioxide that keeps the Calvin cycle taking up what the light reactions make',
  },
  wick: {
    needs: 'chromatography paper spotted with leaf extract (pigmentstrip) standing in chroma-solvent', makes: 'the solvent climbing the paper (front, 0 to 1), fast and then slower, carrying each pigment its own share of the way',
    inputs: (c, held) => (c['chroma-solvent'] || 0) > 0 && held.some((p) => p.paper),
    each: true,
    secs: WICK,
    state: (k, { prop, self, secs }) => (prop?.paper && self ? { held: { front: Math.min(1, Math.sqrt((self.front || 0) ** 2 + secs / WICK)) } } : {}),
    why: 'a pigment moves while it is dissolved and waits while it clings to the paper. Carotene dissolves best in this solvent and clings least, so it runs with the front; chlorophyll b clings most',
  },
  plasmolyse: {
    needs: 'an Elodea leaf on a slide (sampleslide) in a solution', makes: 'its cells\' protoplasts pulled off the walls in strong salt or sugar (plasmolysed, 0 to 1), and filled out again in water',
    inputs: (c, held) => liquidML(c) > 0 && held.some((p) => p.sample?.kind === 'elodea'),
    each: true,
    secs: 180,
    state(k, { box, prop, self, secs }) {
      if (prop?.sample?.kind !== 'elodea' || !self) return {};
      const to = shrunk(box.contents), now = self.plasmolysed || 0;
      return { held: { plasmolysed: to + (now - to) * Math.exp(-secs / ELODEA.tau) } };
    },
    why: 'water leaves the cell toward the saltier side, and the membrane shrinks away from a wall that keeps its shape. In fresh water it flows back in',
  },
  gram: {
    needs: 'a fixed smear (sampleslideGram) dipped in turn into crystal-violet, lugol, ethanol-95 and safranin, rinsed in water between', makes: 'gram-positive cells purple and gram-negative ones pink (its states crystal, fixed, washed, counter). Without the iodine, or with the alcohol left on, both lose the violet',
    inputs: (c, held) => held.some((p) => /^gram/.test(p.sample?.kind || '')) && (dyeIn(c, 'crystal-violet') > 0 || dyeIn(c, 'safranin') > 0 || dyeIn(c, 'lugol') > 0 || alcoholIn(c) > 0.5),
    each: true,
    secs: 60,
    state(k, { box, prop, self, secs }) {
      if (!/^gram/.test(prop?.sample?.kind || '') || !self) return {};
      const c = box.contents, toward = (now, to) => now + (Math.max(now, to) - now) * -Math.expm1(-secs / GRAM.tau), S = {};
      const dye = dyeIn(c, 'crystal-violet'), iodine = dyeIn(c, 'lugol'), red = dyeIn(c, 'safranin');
      if (dye > 0) S.crystal = toward(self.crystal || 0, dye);
      if (iodine > 0) S.fixed = toward(self.fixed || 0, iodine * (self.crystal || 0));   // iodine has nothing to lock in before the dye
      if (alcoholIn(c) > 0.5) S.washed = Math.min(2, (self.washed || 0) + secs / GRAM.rinse);
      if (red > 0) S.counter = toward(self.counter || 0, red);
      return { held: S };
    },
    why: 'iodine joins crystal violet into clumps too big to leave a thick peptidoglycan wall once alcohol has dried it. A gram-negative cell\'s wall is thin, and alcohol dissolves the membrane over it, so the clumps wash out and the pink safranin shows',
  },
  respire: {
    needs: 'a respirometer of living peas (peas-germinating) standing in a water bath', makes: 'oxygen taken up, which its pipette reads in mL (uptake, to 1): faster warm, almost none from dry peas, none from boiled ones',
    inputs: (c) => breath(c) > 0,
    secs: 1200,
    progress: (time) => clamp(time.breathed()),   // mL, of the pipette's 1
    state: (k) => ({ box: { uptake: k } }),
    why: 'mitochondria use oxygen and give off as much carbon dioxide, which the KOH takes up, so the gas in the vial shrinks by the oxygen used. Warmth speeds the enzymes. A dry seed is dormant, and a boiled one is dead',
  },
  thaw: {
    needs: 'strawberries frozen in a container (a freezer) and then left to thaw in it; soaked in sucrose syrup first, they leak less', makes: 'juice leaked from the torn cells',
    inputs: (c, held, eggs, frozen) => held.some((p) => p.becomes?.juice) && frozen().leak > 0,
    conditions: { temp: ranged((v) => (v ?? ROOM_C) >= 0, { min: 0 }) },
    secs: 3600,
    progress: (time) => time.frozen().leak * -Math.expm1(-time.secs / ICE.thaw),
    product: (c, k, held) => { const all = held.reduce((a, p) => a + (p.becomes?.juice || 0), 0), n = Math.max(0, all * k - Math.max(0, c.juice || 0)); return n > 0 ? { juice: n } : {}; },   // juice already squeezed out is not leaked too
    why: 'ice crystals tear the cells as they grow, and the juice runs out once they melt. Sugar soaked into the fruit keeps more of its water from freezing',
  },
  sediment: {
    needs: 'liver-homogenate in a tube spun in a centrifuge: 600 x g for 10 min, then its supernatant at 10,000 x g for 20', makes: 'a pellet of nuclei (nuclei-pellet), then one of mitochondria and peroxisomes (organelle-pellet), which a pour leaves behind; the liquid left is cytosol',
    inputs: (c) => (c['liver-homogenate'] || 0) > 0 || (c['homogenate-spun'] || 0) > 0,
    conditions: { g: (v) => v > 50 },
    secs: 600,
    progress: (time) => clamp(time.spun() / (4 * SPIN.organelles)),
    left: () => 0,   // it runs only as long as the centrifuge does
    product: (c, k) => spunDown(c, 4 * SPIN.organelles * k),
    why: 'spinning pulls everything outward, and big, dense parts reach the tip first. Nuclei come down in a slow spin, and the smaller mitochondria and peroxisomes need a fast one. Ribosomes and dissolved proteins stay up',
  },
  resuspend: {
    needs: 'a pellet (nuclei-pellet, organelle-pellet) in liquid, shaken', makes: 'the pellet back in suspension (nuclei, organelles), so it pours',
    on: ['shake'],
    inputs: (c) => liquidML(c) > 0 && ((c['nuclei-pellet'] || 0) > 0 || (c['organelle-pellet'] || 0) > 0),
    product: (c, k) => ({ ...swap(c, 'nuclei-pellet', 'nuclei', k), ...swap(c, 'organelle-pellet', 'organelles', k) }),
    why: 'packed cells and organelles are only pressed together, so shaking them in buffer spreads them again',
  },
  ascorbate: {
    needs: 'DPIP or Lugol\'s iodine with fruit or juice that has vitamin C (lemon-juice, pineapple-juice, juice, pulp, kiwi-pulp)', makes: 'the dye bleached (dpip-reduced, lugol-spent), as much of it as the vitamin C can reduce: the fewer drops of juice it takes, the more vitamin C',
    inputs: (c) => vitC(c) > 0 && Object.keys(c).some((s) => c[s] > 1e-9 && substance(s).oxidant),
    secs: 5,
    product: bleached,
    why: 'vitamin C gives up electrons easily. DPIP takes two and loses its colour, and iodine takes two and becomes colourless iodide, so either one measures the vitamin',
  },
  dpip: {
    needs: 'DPIP solution and a chloroplast suspension in one container, lit', makes: 'reduced (colourless) DPIP, faster with more light or more chloroplasts; none with boiled ones',
    enzyme: 'electron-transport',
    inputs: (c) => (c.dpip || 0) > 0 && has(c, 'electron-transport'),
    conditions: { lit: (v) => !!v },
    secs: 1200,
    /* first order in the dye, at the pace of the live, lit thylakoids in each mL: one part suspension to
       five of dye, lit at 1, is 95% done in 20 min */
    progress: (time) => -Math.expm1(-DPIP_RATE * time.dose('electron-transport')),
    left: (time) => Math.min(3600, leftOf(DPIP_RATE, time.dose('electron-transport'), time.rate('electron-transport'))),
    product: (c, k) => (c.dpip > 0 ? { dpip: -c.dpip * k, 'dpip-reduced': c.dpip * k } : {}),
    why: 'light excites photosystem II, which splits water and passes electrons down the transport chain; DPIP takes them in place of NADP⁺ (the Hill reaction) and turns from blue to colourless as it is reduced. Boiled chloroplasts\' photosystems are denatured and pass no electrons, and in the dark nothing excites them, so DPIP stays blue',
  },
  amylase: {
    needs: 'a starch solution (starch-solution, a liquid with has starch, or cornstarch cooked in water) and an amylase source (saliva, amylase-solution) in one container with no iodine in it; its pace follows the container\'s temperature', makes: 'maltose (maltose-solution, a reducing sugar) from the starch, so iodine on a sample taken later reads less starch and Benedict\'s turns positive. Sample it as often as you like: it keeps going in what is left',
    enzyme: 'amylase',
    inputs: (c) => (starchLiquids(c).length > 0 || c['starch-cooked'] > 1e-9) && has(c, 'amylase') && !reagents(c, 'iodine').length,
    aliquots: true,
    secs: AMYLASE.secs,
    progress: (time) => -Math.expm1(-AMYLASE.rate * time.dose('amylase')),
    left: (time) => leftOf(AMYLASE.rate, time.dose('amylase'), time.rate('amylase')),
    product: digested,
    why: `amylase in saliva cuts starch's long chains into maltose, a sugar two glucoses long. Starch is gone in minutes; ${ENZYMES.amylase.Topt} °C is its best temperature, about ${Q10} times slower for every 10 °C cooler, and heat past about ${ENZYMES.amylase.Tm} °C destroys it for good, so boiled saliva leaves the starch as it was`,
  },
  lactase: {
    needs: 'lactose (milk, or lactose in water) and lactase (lactase-drops); its pace follows the container\'s temperature', makes: 'glucose and galactose from the lactose, which a glucose strip reads and yeast can ferment',
    enzyme: 'lactase',
    inputs: (c) => has(c, 'lactase') && mmolOf(c, 'lactose') > 1e-12,
    aliquots: true,
    secs: 1800,
    progress: (time) => -Math.expm1(-LACTASE.rate * time.dose('lactase')),
    left: (time) => Math.min(7200, leftOf(LACTASE.rate, time.dose('lactase'), time.rate('lactase'))),
    product: (c, k) => split(c, 'lactose', k),
    why: 'lactose is two sugars joined, too big to cross the gut wall. Lactase cuts the join. People who stop making it in childhood leave the lactose to their gut bacteria, and lactose-free milk has had it cut already',
  },
  hydrolyse: {
    needs: 'sucrose dissolved in an acid, heated (a boiling water bath, a few minutes)', makes: 'glucose and fructose from the sucrose, so Benedict\'s turns positive once baking soda has taken up the acid',
    inputs: (c) => mmolOf(c, 'sucrose') > 1e-12 && pHIn(c) < 4.5,
    conditions: { temp: ranged((v) => (v ?? ROOM_C) >= INVERT.from, { min: INVERT.from }) },
    aliquots: true,
    secs: 600,
    progress: (time) => -Math.expm1(-time.heat(INVERT.from, (T, at) => inverting(T) * 10 ** -pHIn(at()))),
    product: (c, k) => split(c, 'sucrose', k),
    why: 'acid helps water break the bond between the two halves of sucrose. Each half then has a free end that reduces copper, which sucrose itself has not. Heat speeds it thousands of times',
  },
  ferment: {
    needs: 'living yeast (yeast scooped in, or yeast-suspension) and a sugar it can use (glucose, fructose, sucrose, or maltose, more slowly; not lactose or starch) in one container of liquid; its pace follows the container\'s temperature', makes: 'carbon dioxide (bubbles, and froth in mL on a container that shows it), ethanol dissolved in the liquid, and less sugar for a Benedict\'s test to find. The first gas dissolves, so bubbles start after a few minutes. A balloon fitted over the container catches the gas and swells',
    enzyme: 'fermentation',
    inputs: (c) => liquidML(c) > 0 && has(c, 'fermentation') && (gasIn(c) > 1e-6 || c['lactose-split'] > 0),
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
    why: `with no oxygen to spare, yeast gets its ATP from glycolysis alone, and turns the pyruvate into ethanol and carbon dioxide to free up NAD⁺ for more. More yeast works faster; more sugar only lasts longer. It has no enzyme to split lactose or starch. Cold slows it, it is fastest near ${ENZYMES.fermentation.Topt} °C, and past about ${ENZYMES.fermentation.Tm} °C the cells die, so boiled yeast makes no gas. Alcohol slows it and stops it near 15%, which is as strong as wine gets by itself, and strong salt draws the water out of it`,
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
  stain: {
    needs: 'a starchy tissue prop (a potato core) in Lugol\'s iodine', makes: 'the tissue stained blue-black',
    inputs: (c, held) => reagentML(c, 'iodine') > 0 && held.some((p) => p.tissue?.starch),
    each: true,
    secs: 30,
    state: (k, { self }) => (self ? { held: { stained: Math.max(self.stained || 0, k) } } : {}),
    why: 'a potato stores its food as starch grains, and iodine turns them blue-black where it reaches them',
  },
  biuret: {
    needs: 'biuret reagent mixed with a sample', makes: 'violet (biuret-violet) as deep as the protein present; with no protein it stays blue',
    inputs: (c) => reagentML(c, 'biuret') > 0 && gramsOf(c, 'protein') > 0,
    secs: 300,
    progress(time) { return firstOrder(time.secs, this.secs, 5); },
    product: biuretTest,
    why: 'in alkali, copper ions bind the nitrogens of the peptide bonds that join amino acids in a protein, and the complex is violet. Free amino acids and sugars have no peptide bonds, so the reagent stays blue. It shows within a minute and deepens over a few',
  },
  bradford: {
    needs: 'Bradford reagent (bradford-reagent) and a small sample', makes: 'blue (bradford-blue) as deep as the protein present, from far less protein than biuret needs; with none it stays brown',
    inputs: (c) => reagentML(c, 'bradford') > 0 && gramsOf(c, 'protein') > 0,
    secs: 300,
    progress(time) { return firstOrder(time.secs, this.secs, 5); },
    product: (c, k) => turn(c, 'bradford', clamp(share(c, 'protein', 'bradford', FOOD.bradfordMg)) * k, { 'bradford-blue': 1 }),
    why: 'the dye is brown in acid and blue when it is held against a protein, so the colour counts protein. A spectrophotometer reads it at 595 nm',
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

/** The catalase in tissues standing in containers: (box, t) → { dose, rate } in g s/mL, as enzymes.js's
 *  dose. Each tissue keeps what heat has left of its enzyme as it goes from container to container. */
function tissueHistory({ stays, base, temp, breaks, real, version }) {
  let seen = null, memo = new Map();
  return (box, t) => {
    const v = version();
    if (v !== seen) { seen = v; memo = new Map(); }
    const key = `${box.id ?? boxKey(box)}:${t}`;
    if (memo.has(key)) return memo.get(key);
    const list = stays().filter((x) => x.tissue?.catalase && x.t0 < t), out = { dose: 0, rate: 0 };
    for (const id of new Set(list.map((x) => x.id))) {
      let dead = 0;
      for (const x of list.filter((y) => y.id === id).sort((a, b) => a.t0 - b.t0)) {
        const end = Math.min(t, x.t1 ?? Infinity), P = { ...ENZYMES.catalase, Tm: x.tissue.Tm };
        const pts = [x.t0, ...new Set(breaks().filter((b) => b > x.t0 && b < end).sort((a, b) => a - b)), end];
        for (let j = 0; j + 1 < pts.length; j++) {
          const ds = (real(pts[j + 1]) - real(pts[j])) / 12;
          for (let n = 0; n < 12 && ds > 0; n++) {
            const at = pts[j] + ((pts[j + 1] - pts[j]) * (n + 0.5)) / 12, T = temp(x.box, at);
            dead += denatureRate(P, T) * ds;
            const L = x.box === box ? liquidML(base(at).get(box) || {}) : 0;
            if (!(L > 0)) continue;
            out.rate = ((x.mass ?? 2) * x.tissue.catalase * tempFactor(P, T) * Math.exp(-dead)) / L;
            out.dose += out.rate * ds;
          }
        }
      }
    }
    memo.set(key, out);
    return out;
  };
}
const boxKeys = new WeakMap();
let boxN = 0;
const boxKey = (box) => { if (typeof box !== 'object') return box; if (!boxKeys.has(box)) boxKeys.set(box, `box${++boxN}`); return boxKeys.get(box); };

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
 *    membranes()           [{ bag, bath, t0, t1 }]: each dialysis bag's time in each container
 *    stays()               [{ id, box, t0, t1, prop, tissue, mass }]: each egg's, and each tissue's, time in each
 *                          container (t1 null: still there); tissue, mass: a tissue prop's own
 *    cond(box, name, t)    a condition's value
 *    temp(box, t), breaks()   its °C (lab/thermal.js; room temperature without), and clock times
 *                          anything may change: what enzyme rules read (lab/enzymes.js enzymeHistory)
 *    real(t), clockAt(r)   clock to real seconds and back
 *    version()             changes whenever flows, clips or moves are added, so onsets are kept between
 *  → { contentsAt(t), occurrences(), made(o), untilDone(box, t), enzyme, egg(id, t), shelled(box, t) }. An occurrence is one rule
 *  under way in one box: { key, rule, box, on, held, k(t), input(t), enzyme(t) }: input its contents
 *  before the rule acts, enzyme an enzyme rule's { temp, factor, active } there (lab/enzymes.js). */
export function reactor({ rules = RULES, boxes, base, flows, triggers = () => [], moments = () => [], edges = () => [], held = () => [], stays = () => [], membranes = () => [], cond = () => undefined, idOf = (p) => p.id, temp = () => ROOM_C, breaks = () => [], real = (t) => t, clockAt = (r) => r, version = () => 0 }) {
  const list = Object.entries(rules).map(([key, rule], i) => ({ key, rule, i }));
  const index = Object.fromEntries(list.map(({ key, i }) => [key, i]));
  for (const { key, rule, i } of list) {
    if (rule.waits != null && !(index[rule.waits] < i)) throw new Error(`rules: '${key}' waits for '${rule.waits}', which must come before it in the table`);
    if (!rule.on && !(rule.secs > 0) && !rule.progress) throw new Error(`rules: continuous '${key}' needs secs`);
  }
  const progressOf = (rule, time) => (rule.progress ? rule.progress(time) : rule.on ? time.u : clamp(time.secs / rule.secs));
  const lightOn = (box, t) => { const L = cond(box, 'light', t); return Number.isFinite(L) ? L : cond(box, 'lit', t) ? 1 : 0; };
  base = throughMembranes({ membranes, base, breaks: () => [...breaks(), ...flows.flatMap((f) => [f.start, f.end ?? f.start])], real, version });
  const E = enzymeHistory({ boxes, flows, base, temp, light: lightOn, breaks, real, version });
  const tissueDose = tissueHistory({ stays, base, temp, breaks, real, version });

  /* Every contents query shares one memo for a version of the bench; callers outside get copies. */
  let shared = new Map(), sharedV = null;
  const memo = () => {
    const v = version();
    if (v !== sharedV || shared.size > 50000) { shared = new Map(); sharedV = v; }
    return shared;
  };
  /* An egg reads its containers as the rules before its shell's leave them. */
  const X = eggHistory({ boxes, stays: () => stays().filter((x) => !x.prop || x.prop.egg), contents: (box, t) => upTo(index.shell ?? 0, t, memo()).get(box) || {}, equilibrium, breaks: () => [...breaks(), ...flows.flatMap((f) => [f.start, f.end ?? f.start])], real, version });
  const eggIn = (t) => (p) => X.at(p.id ?? idOf(p), t);
  /** What freezing did by t to the fruit held in box: { leak }, the share of its juice it will drip, by the
   *  sugar it had soaked up (osmol/L) before the box first froze. */
  const frozen = (box, fruit, t) => {
    const when = [...new Set([...breaks(), ...flows.map((f) => f.start)])].filter((b) => b < t && temp(box, b) < ICE.from).sort((a, b) => a - b)[0];
    const ids = fruit.filter((p) => p.becomes?.juice).map((p) => p.id ?? idOf(p));
    if (when == null || !ids.length) return { leak: 0 };
    const sweet = (id) => stays().filter((x) => x.id === id && x.t0 < when).reduce((a, x) => a + osmolarity(base(x.t0 + AFTER).get(x.box) || {}) * -Math.expm1(-(real(Math.min(when, x.t1 ?? when)) - real(x.t0)) / ICE.soak), 0);
    return { leak: ids.reduce((a, id) => a + ICE.leak * Math.exp(-sweet(id) / ICE.spare), 0) / ids.length };
  };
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
      0, ...flows.filter((f) => f.into === box).flatMap((f) => [f.start + AFTER, ...(f.end > f.start ? [f.end] : [])]), ...trig.map((e) => e.t0), ...moments(box),
      ...membranes().filter((m) => m.bag === box || m.bath === box).flatMap((m) => [1, 60, 600].map((s) => clockAt(real(m.t0) + s)).filter((c) => m.t1 == null || c < m.t1)),   /* what seeps in sets rules off a little after */
       ...(key === 'swell' ? X.thinned(box, lim) : []), ...(rule.conditions ? edges(box, rule, lim) : []),
      ...earlier.flatMap((o) => [o.on + AFTER, ...o.events.map((e) => e.t1)]),
    ])].filter((c) => c <= lim).sort((a, b) => a - b);
    // a trigger a flow's first drop set off counts from the flow's start
    const from = (c) => (rule.on ? trig.find((e) => e.on === 'pour-in' && e.t0 + AFTER === c)?.t0 ?? c : c);
    const pass = (c) => rule.inputs(upTo(i, c, memo()).get(box) || {}, held(box, c), eggIn(c), () => frozen(box, held(box, c), c))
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
      if (rb > ra) for (let n = 0; n < N; n++) { const T = temp(box, clockAt(ra + ((rb - ra) * (n + 0.5)) / N)); if (T >= C) sum += (f(T, () => base(clockAt(ra + ((rb - ra) * (n + 0.5)) / N)).get(box) || {}) * (rb - ra)) / N; }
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
      tissue: () => { const a = tissueDose(box, on), b = tissueDose(box, t); return { dose: Math.max(0, b.dose - a.dose), rate: b.rate }; },
      heat: (C, f) => heat(t, C, f),
      light: (f) => over(t, (at) => f(lightOn(box, at))),
      spun: () => over(t, (at) => cond(box, 'g', at) || 0),
      breathed: () => over(t, (at) => breath(base(at).get(box)) * tempFactor(BREATH, temp(box, at))),
      frozen: () => frozen(box, o.held, t),
    });
    /* ∫ f(clock) real ds over [on, t], between the bench's breaks */
    const over = (t, f) => {
      const pts = [on, ...new Set(breaks().filter((x) => x > on && x < t).sort((a, b) => a - b)), t];
      let sum = 0;
      for (let j = 0; j + 1 < pts.length; j++) { const d = (real(pts[j + 1]) - real(pts[j])) / 8; for (let n = 0; n < 8; n++) sum += f(pts[j] + ((pts[j + 1] - pts[j]) * (n + 0.5)) / 8) * d; }
      return sum;
    };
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
    /** °C that reactions have warmed (or cooled) box by at t: each rule's heat as it came, leaking away as the
     *  container cools in air. */
    warmed(box, t) {
      let dT = 0;
      for (const { rule, i } of list) {
        const o = rule.heat ? occOf(i, box, t) : null;
        if (!o || !(t > o.on)) continue;
        const r0 = real(o.on), span = Math.min(real(t), real(Math.min(o.stop, t))) - r0, now = real(t);
        let was = 0;
        for (let n = 1; n <= 24 && span > 0; n++) {   // finer at the start, where it is fastest
          const at = span * (n / 24) ** 2, c = Math.min(t, clockAt(r0 + at)), q = rule.heat(o.input(c), o.k(c)), mL = liquidML(o.input(c));
          if (mL > 0) dT += ((q - was) / (4.18e-3 * mL)) * Math.exp(-(now - r0 - at) / tauOf(mL));
          was = q;
        }
      }
      return dT;
    },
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
