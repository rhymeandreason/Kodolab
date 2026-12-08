/* Enzymes as substance data, and how fast each works in a container at clock t. A substance carries
 * its enzyme ({ enzyme: { kind, strength, Topt, Tm, pHopt, active } }, or a kind named in `has`);
 * rules.js's reactor builds enzymeHistory() over its containers, and a rule with `enzyme: kind`
 * reads the dose from it. No THREE here; check-lab.mjs asserts the shapes.
 *
 *   ENZYMES.catalase                   a kind: its reaction, and its reference source's parameters
 *   enzymeOf(key) · paramsOf(e)        a substance's enzyme, and its parameters with the kind's defaults
 *   tempFactor(P, °C) · denatureRate(P, °C) · pHFactor(P, pH) · pHOf(contents)
 *   enzymeHistory({ boxes, flows, base, temp, breaks, real, version })
 *                                      → { active(box, key, t), dose(box, kind, t), rate(box, kind, t), at(box, kind, t) }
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
 *   pKa2 pHspan apart around pHopt. There is no pH model yet: pHOf reads only liquids that state a pH
 *   (a declared vinegar or buffer; alkaline Benedict's and biuret), averaged by volume, a placeholder for the pH rule; with none, pH
 *   is unknown and the factor is 1, as at the optimum.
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
import { substance, ROOM_C } from './substances.js';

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
     (6.5-7) near body temperature and is heat-labile above about 45-50 °C. */
export const ENZYMES = {
  catalase: { name: 'catalase', Topt: 37, Tm: 55, pHopt: 7, pHspan: 5, reads: 'h2o2', substrate: 'hydrogen peroxide', product: 'water and oxygen', rule: 'catalase' },
  amylase: { name: 'amylase', Topt: 37, Tm: 60, pHopt: 6.8, pHspan: 3, reads: 'starch', substrate: 'starch', product: 'maltose', rule: 'amylase' },
  chymosin: { name: 'chymosin (rennet)', Topt: 41, Tm: 55, pHopt: 6, pHspan: 2.5, reads: 'casein', substrate: 'kappa-casein in milk', product: 'para-casein curd', rule: null, needs: 'milk, and a curd state on a container' },
  protease: { name: 'protease', Topt: 55, Tm: 65, pHopt: 7, pHspan: 4, reads: 'protein', substrate: 'protein (gelatin, egg white)', product: 'peptides: gelatin that will not set', rule: null, needs: 'gelatin, and a set or liquid state on a container' },
  lactase: { name: 'lactase', Topt: 37, Tm: 50, pHopt: 6.8, pHspan: 2.5, reads: 'lactose', substrate: 'lactose in milk', product: 'glucose and galactose', rule: null, needs: 'milk, and a glucose test strip that reads it' },
};
/** What a source substance may give of its own, and the range each may take. */
export const OWN = { strength: [0, 100], Topt: [0, 100], Tm: [0, 120], pHopt: [0, 14], active: [0, 1] };

/** The enzyme a substance carries, or null: its `enzyme`, else a kind named in its `has`. */
export function enzymeOf(key) {
  const s = substance(key);
  if (s.enzyme && ENZYMES[s.enzyme.kind]) return s.enzyme;
  const k = (s.has || []).find((h) => ENZYMES[h]);
  return k ? { kind: k } : null;
}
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
const bell = (P, pH) => 1 / (1 + 10 ** (P.pHopt - P.pHspan / 2 - pH) + 10 ** (pH - P.pHopt - P.pHspan / 2));
/** Relative rate at pH, 1 at the optimum and where pH is unknown (null). */
export const pHFactor = (P, pH) => (pH == null || !Number.isFinite(pH) ? 1 : bell(P, pH) / bell(P, P.pHopt));
/** A container's pH where its liquids state one (declared substances), averaged by volume; else null. */
export function pHOf(contents) {
  let v = 0, s = 0;
  for (const [k, x] of Object.entries(contents || {})) {
    if (!(x > 1e-9)) continue;
    const d = substance(k);
    if (d.phase === 'liquid' && Number.isFinite(d.pH)) { v += x; s += x * d.pH; }
  }
  return v > 0 ? s / v : null;
}

/** A bench's enzymes over time. The host supplies what the reactor has (boxes, flows with start and
 *  end, base(t) contents from flows alone, real, version) and:
 *    temp(box, t)   its °C at clock t (lab/thermal.js tempAt); room temperature without one
 *    breaks()       clock times anything may change (act edges), shared by every box
 *  active(box, key, t): key's active fraction there, 0..1; dose(box, kind, t): the integral from 0 of
 *  f(T) f(pH) x (g of each source x strength x active fraction) / mL of liquid, in g s/mL, so a
 *  first-order rule's extent is 1 - exp(-rate x dose); rate(box, kind, t): the dose's growth per real
 *  second at t; at(box, kind, t): { temp, factor, active }
 *  now, factor and active averaged over the kind's sources by amount. */
export function enzymeHistory({ boxes = [], flows = [], base, temp = () => ROOM_C, breaks = () => [], real = (t) => t, version = () => 0 }) {
  let seen = null, kept = new Map(), memo = new Map();
  const fresh = () => { const v = version(); if (v !== seen) { seen = v; kept = new Map(); memo = new Map(); } };
  const sourcesIn = (c) => Object.entries(c || {}).filter(([k, v]) => v > 1e-12 && enzymeOf(k)).map(([k, v]) => [k, v, paramsOf(enzymeOf(k))]);
  const recordOf = (box) => {
    fresh();
    if (kept.has(box)) return kept.get(box);
    const mine = flows.filter((f) => f.into === box || f.from === box);
    const B = [...new Set([0, ...breaks(), ...mine.flatMap((f) => [f.start, f.end ?? f.start])])].filter((x) => x >= 0 && Number.isFinite(x)).sort((a, b) => a - b);
    const r = { B, cp: [{ a: new Map(), D: {} }], mine };
    kept.set(box, r);
    return r;
  };
  const copy = (s) => ({ a: new Map(s.a), D: { ...s.D } });
  /* From state s at clock t0 to t1, no mixing: the grid anchored at t0. */
  const run = (box, r, s, t0, t1) => {
    const out = copy(s), R0 = real(t0), span = real(t1) - R0;
    if (!(span > 0)) return out;
    const clock = (x) => t0 + (x * (t1 - t0)) / span;
    const flowing = r.mine.some((f) => f.start <= t0 + 1e-12 && (f.end ?? f.start) > t0 + 1e-12);
    const c0 = flowing ? null : base(t0).get(box);
    for (let x = 0, h = H0; x < span - 1e-12; x += h, h *= GROW) {
      const ds = Math.min(h, span - x), at = clock(x), T = temp(box, at), c = c0 || base(at).get(box) || {};
      const L = liquidNet(c), pH = pHOf(c);
      for (const [k, v, P] of sourcesIn(c)) {
        const kd = denatureRate(P, T), a0 = out.a.get(k) ?? P.active, e = kd * ds;
        const mean = e > 1e-12 ? (a0 * -Math.expm1(-e)) / e : a0;
        out.a.set(k, a0 * Math.exp(-e));
        if (L > 0) out.D[P.kind] = (out.D[P.kind] || 0) + (tempFactor(P, T) * pHFactor(P, pH) * v * substance(k).density * P.strength * mean * ds) / L;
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
        const e = m > 1e-12 && enzymeOf(k);
        if (!e) continue;
        const P = paramsOf(e), old = Math.max(0, before[k] || 0), src = f.from != null ? active(f.from, k, f.start) : P.active;
        s.a.set(k, (old * (s.a.get(k) ?? P.active) + m * src) / (old + m));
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
  function active(box, key, t) {
    const s = stateAt(box, t);
    if (s.a.has(key)) return s.a.get(key);
    const e = enzymeOf(key);
    return e ? paramsOf(e).active : 0;
  }
  const dose = (box, kind, t) => stateAt(box, t).D[kind] || 0;
  function at(box, kind, t) {
    const c = base(t).get(box) || {}, T = temp(box, t), pH = pHOf(c);
    let g = 0, f = 0, a = 0;
    for (const [k, v, P] of sourcesIn(c)) {
      if (P.kind !== kind) continue;
      const w = v * substance(k).density * P.strength;
      g += w; f += w * tempFactor(P, T) * pHFactor(P, pH); a += w * active(box, k, t);
    }
    return { temp: T, factor: g > 0 ? f / g : 0, active: g > 0 ? a / g : 0 };
  }
  function rate(box, kind, t) {
    const c = base(t).get(box) || {}, L = liquidNet(c);
    if (!(L > 0)) return 0;
    const T = temp(box, t), pH = pHOf(c);
    let r = 0;
    for (const [k, v, P] of sourcesIn(c)) if (P.kind === kind) r += (tempFactor(P, T) * pHFactor(P, pH) * v * substance(k).density * P.strength * active(box, k, t)) / L;
    return r;
  }
  return { active, dose, rate, at };
}
