/* Enzymes as substance data, and how fast each works in a container at clock t. A substance carries
 * its enzyme ({ enzyme: { kind, strength, Topt, Tm, pHopt, active } }, or a kind named in `has`);
 * rules.js's reactor builds enzymeHistory() over its containers, and a rule with `enzyme: kind`
 * reads the dose from it. No THREE here; check-lab.mjs asserts the shapes.
 *
 *   ENZYMES.catalase                   a kind: its reaction, and its reference source's parameters
 *   enzymesOf(key) · enzymeOf(key) · paramsOf(e)   a substance's enzymes, its first, and one's parameters
 *                                      with the kind's defaults
 *   tempFactor(P, °C) · denatureRate(P, °C) · pHFactor(P, pH)
 *   enzymeHistory({ boxes, flows, base, temp, breaks, real, version })
 *                                      → { active(box, key, t, kind), dose(box, kind, t), work(box, kind, t),
 *                                          rate(box, kind, t), at(box, kind, t) }
 *
 * RATE. Activity = rate x f(T) x f(pH) x active fraction, f(T) and f(pH) 1 at room temperature
 * (ROOM_C) and the optimum pH, so a rule's rate constant is the one fitted at room temperature.
 *   f(T): Daniel and Danson's Equilibrium Model (Trends Biochem Sci 35:584, 2010; Peterson et al.,
 *   Biochem J 402:331, 2007): kcat rises by Arrhenius with EA, while a fast, reversible equilibrium
 *   E_act <-> E_inact (enthalpy DH_EQ, midpoint Teq) takes enzyme out of play as it warms. The product
 *   peaks at Topt and falls steeply past it. EA comes from Q10 = 2 between 20 and 30 °C, the textbook
 *   figure for enzyme-catalysed reactions (51 kJ/mol); DH_EQ is a mid-range value of the fits those
 *   papers report. Teq is solved from Topt: at the optimum the inactive share is EA / DH_EQ.
 *   f(pH): the two-ionisation (Michaelis) bell, 1 / (1 + 10^(pKa1 - pH) + 10^(pH - pKa2)), pKa1 and
 *   pKa2 pHspan apart around pHopt. The pH is substances.js settle()'s, over what the flows have put
 *   there: baking soda or an antacid counts from the moment it lands, and what a rule makes does not
 *   feed back. Where nothing in the container states an acid or a base the factor is 1, as at the optimum.
 * DENATURATION. Irreversible, first order: the active fraction decays at
 *   k(T) = ln 2 / T50_SECS x exp((ED / R)(1 / Tm - 1 / T)),
 * so Tm is the temperature at which ten minutes cost half the activity (the T50 of a heat-inactivation
 * assay), and each 10 °C past it is about 25 times faster (ED, a few hundred kJ/mol as measured for
 * mesophilic enzymes). At room temperature it is negligible; at 100 °C it is gone in a fraction of a
 * second. The fraction is read from the container's temperature history (lab/thermal.js), integrated
 * from the acts at every pose and never accumulated frame to frame, and it travels with the substance:
 * a pour mixes the active fractions by amount as it starts, so boiled yeast poured into cold peroxide
 * stays dead.
 *
 * Integration runs on a grid anchored at each breakpoint (an act's edge, a flow's start or end), steps
 * growing from H0 by GROW since a temperature settles exponentially, each step read at its left end:
 * so a value at t never depends on acts after t, and the dose never falls. */
import { substance, settle, ROOM_C, SOLUTES, alcoholIn, osmolarity, grams } from './substances.js';

const R = 8.314e-3;                 // kJ/(mol K)
const K = (c) => c + 273.15;
export const Q10 = 2;
export const EA = (R * Math.log(Q10) * K(20) * K(30)) / 10;   // kJ/mol, about 51
export const DH_EQ = 300;           // kJ/mol
export const ED = 300;              // kJ/mol
export const T50_SECS = 600;
/* mL of liquid in contents from flows alone, net: a product a rule made and an outflow took shows there
   as a negative entry (rules.js aliquots), and the liquid it took is gone all the same */
const liquidNet = (c) => Math.max(0, Object.entries(c || {}).reduce((a, [k, v]) => a + (substance(k).phase === 'liquid' ? v : 0), 0));
const H0 = 0.5, GROW = 1.03;        // real s: the first step after a breakpoint, and how fast steps grow

/* Kinds. Parameters are the reference source's (the one named first); a source substance may give
   its own. `reads` is the substance field its rule consumes, `rule` the RULES entry that runs it, or
   null where nothing the library has can show it yet (`needs` says what is missing).
   catalase: yeast and potato catalase in class labs rise to a peak near 35-45 °C and are gone by
     60-70 °C; catalases are active across a broad pH plateau around neutral (BRENDA, EC 1.11.1.6).
   amylase: human salivary alpha-amylase works best at body temperature and pH 6.7-7.0 and is lost
     above about 60 °C; fungal alpha-amylase (Aspergillus oryzae, the supply-house powder) peaks
     nearer 50 °C and pH 5-5.5 (BRENDA, EC 3.2.1.1).
   chymosin: calf rennet clots milk fastest at 40-42 °C, faster as milk acidifies from 6.7 toward 6,
     and is destroyed above about 55-60 °C (Fox et al., Fundamentals of Cheese Science, 2017).
   protease: fruit bromelain (pineapple) peaks near 50-60 °C at a neutral pH and is denatured by
     the heat of canning, which is why canned pineapple lets gelatin set (EC 3.4.22.33).
   lactase: Kluyveromyces lactis beta-galactosidase, the drops sold for milk, works at milk's pH
     (6.5-7) near body temperature and is heat-labile above about 45-50 °C.
   fermentation: a living yeast cell's whole pathway from sugar to ethanol, counted as one enzyme.
     Baker's yeast makes gas fastest near 35-38 °C and dies between 50 and 55 °C, sooner than its
     catalase is lost; it keeps its own cytoplasm near neutral, so it works across a wide band of
     medium pH, best at 4-6. living: alcohol and strong solutions slow it (stressOf), and alcohol past
     about a quarter of the liquid kills it (killRate).
   electron-transport: thylakoids pass electrons from water when lit, so its pace is also the light's
     (lightFactor). Spinach thylakoids lose photosystem II within minutes past 45-50 °C. */
export const ENZYMES = {
  catalase: { name: 'catalase', Topt: 37, Tm: 55, pHopt: 7, pHspan: 5, reads: 'h2o2', substrate: 'hydrogen peroxide', product: 'water and oxygen', rule: 'catalase' },
  amylase: { name: 'amylase', Topt: 37, Tm: 60, pHopt: 6.8, pHspan: 3, reads: 'starch', substrate: 'starch', product: 'maltose', rule: 'amylase' },
  chymosin: { name: 'chymosin (rennet)', Topt: 41, Tm: 55, pHopt: 6, pHspan: 2.5, reads: 'casein', substrate: 'kappa-casein in milk', product: 'para-casein curd', rule: 'rennet' },
  protease: { name: 'protease', Topt: 55, Tm: 65, pHopt: 7, pHspan: 4, reads: 'protein', substrate: 'protein (gelatin, egg white)', product: 'peptides: gelatin that will not set', rule: 'protease' },
  lactase: { name: 'lactase', Topt: 37, Tm: 50, pHopt: 6.8, pHspan: 2.5, reads: 'lactose', substrate: 'lactose in milk', product: 'glucose and galactose', rule: 'lactase' },
  fermentation: { name: 'yeast fermentation', Topt: 36, Tm: 52, pHopt: 5, pHspan: 5, reads: 'sugar', substrate: 'glucose, fructose, sucrose or maltose', product: 'ethanol and carbon dioxide', rule: 'ferment', living: true },
  'electron-transport': { name: 'photosynthetic electron transport', Topt: 30, Tm: 48, pHopt: 7.5, pHspan: 4, reads: 'dpip', substrate: 'water, in light', product: 'electrons, which reduce DPIP', rule: 'dpip', lit: true },
};
/** What a source substance may give of its own, and the range each may take. */
export const OWN = { strength: [0, 100], Topt: [0, 100], Tm: [0, 120], pHopt: [0, 14], active: [0, 1] };

/** The enzymes a substance carries, one a kind: its `enzyme`, its `cells`, any kind named in its `has`. */
export function enzymesOf(key) {
  const s = substance(key), out = [s.enzyme, s.cells].filter((e) => e && ENZYMES[e.kind]);
  for (const h of s.has || []) if (ENZYMES[h] && !out.some((e) => e.kind === h)) out.push({ kind: h });
  return out;
}
/** The first of them, or null. */
export const enzymeOf = (key) => enzymesOf(key)[0] || null;
/** The kind's parameters with a source's own over them: { kind, Topt, Tm, pHopt, pHspan, strength, active }. */
export const paramsOf = (e) => (e && ENZYMES[e.kind] ? { strength: 1, active: 1, ...ENZYMES[e.kind], ...Object.fromEntries(Object.keys(OWN).filter((k) => Number.isFinite(e[k])).map((k) => [k, e[k]])), kind: e.kind } : null);

const teq = new Map();   // Topt → 1 / Teq
const invTeq = (Topt) => {
  if (!teq.has(Topt)) { const x = EA / DH_EQ; teq.set(Topt, 1 / K(Topt) + (R / DH_EQ) * Math.log(x / (1 - x))); }
  return teq.get(Topt);
};
const raw = (P, c) => Math.exp(-EA / (R * K(c))) / (1 + Math.exp((DH_EQ / R) * (invTeq(P.Topt) - 1 / K(c))));
/** Relative rate at c °C, 1 at room temperature. */
export const tempFactor = (P, c) => raw(P, c) / raw(P, ROOM_C);
/** First-order denaturation rate, per real second, at c °C. */
export const denatureRate = (P, c) => (Math.LN2 / T50_SECS) * Math.exp(Math.min(700, (ED / R) * (1 / K(P.Tm) - 1 / K(c))));
/* Yeast and its surroundings. Baker's yeast slows as alcohol builds and stops near 12% by mass (15% by
   volume). It loses water to a strong solution: a little sugar is nothing to it, 1 osmol/L costs a few
   percent, and 15 g of salt in 100 mL all but stops it. */
const osmolIn = (c) => { const L = liquidNet(c); return L > 0 ? osmolarity(c) + Object.entries(c).reduce((a, [k, v]) => { const S = v > 0 && SOLUTES[substance(k).dissolves]; return a + (S ? Math.min((grams(k, v) * 1000) / S.mw / L, S.sat) * S.i : 0); }, 0) : 0; };
export const stressOf = (c) => Math.max(0, 1 - alcoholIn(c) / 0.12) / (1 + (osmolIn(c) / 2) ** 4);
/** First-order death in alcohol, per real second: half in ten minutes at a quarter alcohol by mass. */
export const killRate = (c) => { const a = alcoholIn(c); return a > 0.1 ? (Math.LN2 / T50_SECS) * 10 ** Math.min(3, (a - 0.25) / 0.05) : 0; };
/** Photosynthesis against light, 1 at 1 (LIGHT_REF): steep when dim, levelling off when bright. */
export const lightFactor = (light) => (light > 0 ? (1.5 * light) / (light + 0.5) : 0);
const bell = (P, pH) => 1 / (1 + 10 ** (P.pHopt - P.pHspan / 2 - pH) + 10 ** (pH - P.pHopt - P.pHspan / 2));
/** Relative rate at pH, 1 at the optimum and where pH is unknown (null). */
export const pHFactor = (P, pH) => (pH == null || !Number.isFinite(pH) ? 1 : bell(P, pH) / bell(P, P.pHopt));
const pHIn = (contents) => settle(contents)?.pH ?? null;

/** A bench's enzymes over time. The host supplies what the reactor has (boxes, flows with start and
 *  end, base(t) contents from flows alone, real, version) and:
 *    temp(box, t)   its °C at clock t (lab/thermal.js tempAt); room temperature without one
 *    light(box, t)  the light on it (lab/thermal.js lightAt), for a kind that runs on it
 *    breaks()       clock times anything may change (act edges), shared by every box
 *  active(box, key, t, kind): key's active fraction there, 0..1 (its first enzyme's with no kind);
 *  work(box, kind, t): the integral from 0 of f(T) f(pH) x (g of each source x strength x active
 *  fraction), in g s, for a rule whose rate no dilution slows; dose(box, kind, t): the integral from 0 of
 *  f(T) f(pH) x (g of each source x strength x active fraction) / mL of liquid, in g s/mL, so a
 *  first-order rule's extent is 1 - exp(-rate x dose); rate(box, kind, t): the dose's growth per real
 *  second at t; at(box, kind, t): { temp, factor, active }
 *  now, factor and active averaged over the kind's sources by amount. */
export function enzymeHistory({ boxes = [], flows = [], base, temp = () => ROOM_C, light = () => 0, breaks = () => [], real = (t) => t, version = () => 0 }) {
  /* f(T) f(pH), and what a living cell or a lit membrane adds to them */
  const speed = (P, T, pH, c, box, t) => tempFactor(P, T) * pHFactor(P, pH) * (P.living ? stressOf(c) : 1) * (P.lit ? lightFactor(light(box, t)) : 1);
  let seen = null, kept = new Map(), memo = new Map();
  const fresh = () => { const v = version(); if (v !== seen) { seen = v; kept = new Map(); memo = new Map(); } };
  const sourcesIn = (c) => Object.entries(c || {}).flatMap(([k, v]) => (v > 1e-12 ? enzymesOf(k).map((e) => [k, v, paramsOf(e)]) : []));
  const slot = (key, kind) => `${key}|${kind}`;
  const recordOf = (box) => {
    fresh();
    if (kept.has(box)) return kept.get(box);
    const mine = flows.filter((f) => f.into === box || f.from === box);
    const B = [...new Set([0, ...breaks(), ...mine.flatMap((f) => [f.start, f.end ?? f.start])])].filter((x) => x >= 0 && Number.isFinite(x)).sort((a, b) => a - b);
    const r = { B, cp: [{ a: new Map(), D: {}, W: {} }], mine };
    kept.set(box, r);
    return r;
  };
  const copy = (s) => ({ a: new Map(s.a), D: { ...s.D }, W: { ...s.W } });
  /* From state s at clock t0 to t1, no mixing: the grid anchored at t0. */
  const run = (box, r, s, t0, t1) => {
    const out = copy(s), R0 = real(t0), span = real(t1) - R0;
    if (!(span > 0)) return out;
    const clock = (x) => t0 + (x * (t1 - t0)) / span;
    const flowing = r.mine.some((f) => f.start <= t0 + 1e-12 && (f.end ?? f.start) > t0 + 1e-12);
    const c0 = flowing ? null : base(t0).get(box) || {}, pH0 = c0 && sourcesIn(c0).length ? pHIn(c0) : null;
    for (let x = 0, h = H0; x < span - 1e-12; x += h, h *= GROW) {
      const ds = Math.min(h, span - x), at = clock(x), T = temp(box, at), c = c0 || base(at).get(box) || {};
      const L = liquidNet(c), src = sourcesIn(c), pH = c0 ? pH0 : src.length ? pHIn(c) : null;
      for (const [k, v, P] of src) {
        const id = slot(k, P.kind), kd = denatureRate(P, T) + (P.living ? killRate(c) : 0), a0 = out.a.get(id) ?? P.active, e = kd * ds;
        const mean = e > 1e-12 ? (a0 * -Math.expm1(-e)) / e : a0;
        out.a.set(id, a0 * Math.exp(-e));
        if (!(L > 0)) continue;
        const w = speed(P, T, pH, c, box, at) * v * substance(k).density * P.strength * mean * ds;
        out.D[P.kind] = (out.D[P.kind] || 0) + w / L;
        out.W[P.kind] = (out.W[P.kind] || 0) + w;
      }
    }
    return out;
  };
  /* At B[i]: what starts flowing in then mixes its active fraction with what is there, by amount, as
     the pour begins, so a dead enzyme never counts as live on its way in. */
  const mix = (box, r, s, i) => {
    const t = r.B[i];
    for (const f of r.mine) {
      if (f.into !== box || Math.abs(f.start - t) > 1e-9) continue;
      const before = base(t).get(box) || {};
      for (const [k, m] of Object.entries(f.moves || {})) {
        for (const e of m > 1e-12 ? enzymesOf(k) : []) {
          const P = paramsOf(e), id = slot(k, P.kind), old = Math.max(0, before[k] || 0), src = f.from != null ? active(f.from, k, f.start, P.kind) : P.active;
          s.a.set(id, (old * (s.a.get(id) ?? P.active) + m * src) / (old + m));
        }
      }
    }
    return s;
  };
  const fill = (box, r, n) => { for (let i = r.cp.length; i <= n; i++) r.cp[i] = mix(box, r, run(box, r, r.cp[i - 1], r.B[i - 1], r.B[i]), i); };
  const indexOf = (r, t) => { let lo = 0, hi = r.B.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (r.B[m] <= t) lo = m; else hi = m - 1; } return lo; };
  function stateAt(box, t) {
    const r = recordOf(box), key = r.B.length + ':' + t;
    let m = memo.get(box);
    if (!m) memo.set(box, (m = new Map()));
    if (m.has(key)) return m.get(key);
    const i = indexOf(r, Math.max(0, t));
    fill(box, r, i);
    const s = t <= r.B[i] ? r.cp[i] : run(box, r, r.cp[i], r.B[i], t);
    if (m.size > 4000) m.clear();
    m.set(key, s);
    return s;
  }
  function active(box, key, t, kind = enzymeOf(key)?.kind) {
    const s = stateAt(box, t), id = slot(key, kind);
    if (s.a.has(id)) return s.a.get(id);
    const e = enzymesOf(key).find((x) => x.kind === kind);
    return e ? paramsOf(e).active : 0;
  }
  const dose = (box, kind, t) => stateAt(box, t).D[kind] || 0;
  const work = (box, kind, t) => stateAt(box, t).W[kind] || 0;
  function at(box, kind, t) {
    const c = base(t).get(box) || {}, T = temp(box, t), pH = pHIn(c);
    let g = 0, f = 0, a = 0;
    for (const [k, v, P] of sourcesIn(c)) {
      if (P.kind !== kind) continue;
      const w = v * substance(k).density * P.strength;
      g += w; f += w * speed(P, T, pH, c, box, t); a += w * active(box, k, t, kind);
    }
    return { temp: T, factor: g > 0 ? f / g : 0, active: g > 0 ? a / g : 0 };
  }
  function rate(box, kind, t) {
    const c = base(t).get(box) || {}, L = liquidNet(c);
    if (!(L > 0)) return 0;
    const T = temp(box, t), pH = pHIn(c);
    let r = 0;
    for (const [k, v, P] of sourcesIn(c)) if (P.kind === kind) r += (speed(P, T, pH, c, box, t) * v * substance(k).density * P.strength * active(box, k, t, kind)) / L;
    return r;
  }
  return { active, dose, work, rate, at };
}
