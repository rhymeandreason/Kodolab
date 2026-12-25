/* An egg in liquids over time: acid takes its shell, and once the shell is thin, water crosses the
 * membranes under it. An egg keeps what each container did to it, so this follows every egg through
 * all of them; rules.js's reactor builds one eggHistory() and its shell and swell rules read it. No
 * THREE here; check-lab.mjs asserts the shapes, which are the egg lab's (lab/egg/main.js).
 *
 *   eggOf(id)                     one egg: { mass, shell } g, body g without shell, and its variation
 *   takes(contents)               mol/L of calcium carbonate the liquid's acid could still dissolve
 *   egged(e, s)                   the prop state { shell, water, slack, mass } of egg e in state s
 *   THIN                          share of the shell left when water starts to cross
 *   eggHistory({ boxes, stays, contents, equilibrium, breaks, real, version })
 *                                 → { at(id, t), made(box, t), k(box, t), left(box, t), since(box, t), thinned(box, lim) }
 *
 * An egg's state: s the share of its shell left, o its load (what it has taken up with acid, 1 fresh)
 * and m the mass of its body, both relative to the fresh body.
 *
 * SHELL. A tenth of an egg's mass, about 95% calcium carbonate, counted here as all of it. It goes at a
 * rate set by the acid left (substances.js settle) and by s^0.375, so in plenty of vinegar
 * s = (1 - t/T)^1.6: fastest at first, gone in about 40 h in 250 mL of vinegar. The acid is used up two
 * for each calcium carbonate, so a weak or scant one stops with shell to spare.
 *
 * WATER. The membranes and the white hold back sugar and salt but let water and small acids through.
 * In acid the egg fills with the acid solution itself, near its own osmotic strength, to about 1.3 of
 * its fresh body in two days. After that it is an osmometer: water goes toward the lower water
 * potential, about +12% in water over a day, near 0 in saline, -40% in corn syrup (class data run
 * +10 to 15% and -35 to 45%). The water it takes is not drawn from the container's level. */
import { settle, liquidML, waterPotential, SUBSTANCES } from './substances.js';

const CC = 'calcium-carbonate', MW = SUBSTANCES[CC].mw;
export const THIN = 0.9;
/* psiS, psiP, eps, inactive: rules.js equilibrium()'s constants, fitted to the day-long changes above;
   psiS + psiP is egg white's 0.3 osmol/L. water: the share of the body that is water. */
export const EGG = { density: 1.08, shell: 0.105, load: 1.3, water: 0.75, inactive: 0.36, psiS: -0.72, psiP: 0.05, eps: 0.765, tau: 7 * 3600, tauLoad: 12 * 3600 };
const RATE = 1.6 / (25 * 3600);   // share of a shell per real second in fresh vinegar, at s = 1
const VINEGAR = 0.49;             // takes() of white vinegar
const ISO = 0.3;                  // mol/L of acid as strong, osmotically, as the egg

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const eggs = new Map();
/** The egg with this spec id: the same one every time, a large hen's egg of 51 to 65 g. null: the
 *  average egg. */
export function eggOf(id) {
  if (!eggs.has(id)) {
    let h = 2166136261;
    for (const c of `egg ${id}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
    const u = () => { h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0; h = Math.imul(h ^ (h >>> 13), 3266489917) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    const g = () => (id == null ? 0 : (u() + u() + u() - 1.5) * 2);   // sd 1, never past 3
    u();
    const mass = clamp(57.5 + 3.2 * g(), 51, 65), shell = EGG.shell * mass, near = () => clamp(g(), -1.8, 1.8);
    eggs.set(id, { id, mass, shell, body: mass - shell, mmol: (shell * 1000) / MW, pace: 1 + 0.05 * near(), load: EGG.load + 0.03 * near(), vary: { psiS: 1 + 0.03 * near(), eps: 1 + 0.08 * near() } });
  }
  return eggs.get(id);
}
/** What the prop shows and a balance reads. slack: how far the membrane bag is from full, 0 taut. */
export const egged = (e, { s, o, m }) => ({ shell: s, water: 1 + (m - 1) / EGG.water, slack: 1 - m / o, mass: e.body * m + e.shell * s });

export function takes(contents) {
  const L = liquidML(contents);
  return L > 1e-9 ? (settle({ ...contents, [CC]: (contents[CC] || 0) + 1000 })?.calcium || 0) / L : 0;
}
/** mol/L of acid the liquid holds or has given up to calcium, the shell's own carbon dioxide aside. */
const sour = (c) => { const L = liquidML(c), Ca = Math.max(0, c['calcium-bicarbonate'] || 0); return L > 1e-9 ? Math.max(0, settle({ ...c, 'co2-off': (c['co2-off'] || 0) + Ca })?.acid || 0) + (2 * Ca) / L : 0; };

const H0 = 60, GROW = 1.3, HMAX = 1200, SPENT = 1e-3;   // substeps, real s; and the takes() that counts as no acid
export function eggHistory({ boxes = [], stays = () => [], contents, equilibrium, breaks = () => [], real = (t) => t, version = () => 0 }) {
  let seen = null, R = null, memo = new Map();
  const record = () => {
    const v = version();
    if (v === seen) return R;
    seen = v; memo = new Map();
    const list = stays().map((x) => ({ ...x, t1: x.t1 ?? Infinity }));
    const B = [...new Set([0, ...breaks(), ...list.flatMap((x) => [x.t0, x.t1])])].filter((x) => x >= 0 && Number.isFinite(x)).sort((a, b) => a - b);
    const ids = [...new Set(list.map((x) => x.id))];
    return (R = { list, B, ids, grid: new Map(), cp: [{ egg: Object.fromEntries(ids.map((id) => [id, { s: 1, o: 1, m: 1 }])), n: new Map(), thin: [] }] });
  };
  const copy = (S) => ({ egg: Object.fromEntries(Object.entries(S.egg).map(([k, e]) => [k, { ...e }])), n: new Map(S.n), thin: S.thin.slice() });
  /** What box holds at t with what its eggs' shells have put in. contents() comes before the fizz rule, so
   *  gas poured off with a liquid shows as owed there: it left, and is not carbonic acid in the next one. */
  const mixed = (S, box, t) => { const c = { ...contents(box, t) }, n = S.n.get(box) || 0; if (c['co2-off'] < 0) c['co2-off'] = 0; if (n) c['calcium-bicarbonate'] = (c['calcium-bicarbonate'] || 0) + n; return c; };
  const inAt = (t) => { const by = new Map(); for (const x of R.list) if (x.t0 <= t + 1e-12 && t < x.t1 - 1e-12) by.set(x.box, [...(by.get(x.box) || []), x.id]); return by; };
  /* One box's eggs for ds real seconds in c. */
  const step = (S, box, ids, c, ds, clock) => {
    const L = liquidML(c);
    if (!(L > 1e-9)) return;
    const eaters = ids.filter((id) => S.egg[id].s > 0), can = eaters.length ? takes(c) : 0;
    if (can > SPENT) {
      const want = eaters.map((id) => { const e = eggOf(id); return Math.min(S.egg[id].s, RATE * e.pace * S.egg[id].s ** 0.375 * (can / VINEGAR) * ds); });
      const need = want.reduce((a, w, i) => a + w * eggOf(eaters[i]).mmol, 0), k = Math.min(1, ((can - SPENT) * L) / need);
      eaters.forEach((id, i) => {
        const E = S.egg[id], was = E.s;
        E.s = Math.max(0, was - want[i] * k);
        if (E.s < 1e-4) E.s = 0;
        if (was > THIN && E.s <= THIN) S.thin.push({ box, t: clock });
        S.n.set(box, (S.n.get(box) || 0) + (was - E.s) * eggOf(id).mmol);
      });
    }
    const wet = ids.filter((id) => S.egg[id].s < THIN);
    if (!wet.length) return;
    const acid = clamp(sour(c) / ISO), psi = waterPotential(c) + acid * (EGG.psiS + EGG.psiP);
    for (const id of wet) {
      const e = eggOf(id), E = S.egg[id], open = clamp((THIN - E.s) / 0.4);
      E.o += Math.max(0, e.load - E.o) * -Math.expm1((-ds * open * acid) / EGG.tauLoad);
      const to = E.o * (1 + EGG.water * (equilibrium(EGG, psi, e.vary) - 1));
      E.m += (to - E.m) * -Math.expm1((-ds * open) / EGG.tau);
    }
  };
  /* From R.cp[i] to t, before the next boundary. The substeps are anchored at the boundary, so the whole
     ones are kept (grid): a clock running through a wait of days adds only the ones it has not reached. */
  const run = (i, t) => {
    const t0 = R.B[i], R0 = real(t0), span = real(t) - R0, by = inAt(t0), clock = (x) => t0 + (x * (t - t0)) / span;
    if (!(span > 0) || !by.size) return R.cp[i];
    const G = R.grid.get(i) || R.grid.set(i, [{ x: 0, h: H0, S: R.cp[i] }]).get(i);
    const on = (g, ds) => { const S = copy(g.S); for (const [box, ids] of by) step(S, box, ids, mixed(S, box, clock(g.x)), ds, clock(g.x + ds)); return S; };
    let g = G[G.length - 1];
    while (g.x + g.h <= span) G.push(g = { x: g.x + g.h, h: Math.min(HMAX, g.h * GROW), S: on(g, g.h) });
    if (g.x > span) { let lo = 0, hi = G.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (G[m].x <= span) lo = m; else hi = m - 1; } g = G[lo]; }
    return span - g.x > 1e-9 ? on(g, span - g.x) : g.S;
  };
  const stateAt = (t) => {
    const r = record();
    if (!r.ids.length) return r.cp[0];
    if (memo.has(t)) return memo.get(t);
    let i = 0;
    while (i + 1 < r.B.length && r.B[i + 1] <= t) i++;
    for (let j = r.cp.length; j <= i; j++) r.cp[j] = run(j - 1, r.B[j]);
    const S = t <= r.B[i] ? r.cp[i] : run(i, t);
    if (memo.size > 4000) memo.clear();
    memo.set(t, S);
    return S;
  };
  const eggsIn = (box, t) => { record(); return inAt(t).get(box) || []; };
  return {
    /** Egg id's state at t as its prop takes it; a fresh egg's for one never put in anything. */
    at: (id, t) => egged(eggOf(id), stateAt(t).egg[id] || { s: 1, o: 1, m: 1 }),
    /** mmol of shell dissolved in box up to t. */
    made: (box, t) => stateAt(t).n.get(box) || 0,
    /** How much of what the acid in box could take of its eggs' shells it has taken, 0..1. */
    k(box, t) {
      const S = stateAt(t), n = S.n.get(box) || 0, left = eggsIn(box, t).reduce((a, id) => a + S.egg[id].s * eggOf(id).mmol, 0);
      if (!(left > 0)) return n > 0 ? 1 : 0;
      const c = mixed(S, box, t), can = takes(c), more = Math.min(left, Math.max(0, can - SPENT) * liquidML(c));
      return n + more > 0 ? n / (n + more) : 0;
    },
    /** Real seconds from t until box's eggs stop changing in what it holds then: shells gone or the acid
     *  spent, then masses within a percent of where they are heading. */
    left(box, t) {
      const ids = eggsIn(box, t);
      if (!ids.length) return 0;
      const S = copy(stateAt(t)), MAX = 10 * 86400;
      let x = 0;
      for (let h = 1200; x < MAX; x += h) {
        const c = mixed(S, box, t), m0 = ids.map((id) => ({ ...S.egg[id] }));
        step(S, box, ids, c, h, t);
        // a slow approach with time constant ~tau is within 1% once a step moves it 1% x h/tau
        const still = ids.every((id, i) => { const E = S.egg[id]; return Math.abs(E.m - m0[i].m) < (0.01 * h) / EGG.tau && m0[i].s - E.s < 2e-4; });
        if (still) break;
      }
      return x;
    },
    /** Real seconds the longest-soaking of box's eggs has been in it at t. */
    since: (box, t) => { record(); return Math.max(0, ...R.list.filter((x) => x.box === box && x.t0 <= t && t < x.t1).map((x) => real(t) - real(x.t0))); },
    /** Clock times up to lim at which a shell in box got thin enough for water to cross. */
    thinned(box, lim) {
      const r = record();
      if (!r.ids.length) return [];
      return stateAt(Math.min(lim, r.B[r.B.length - 1])).thin.filter((x) => x.box === box && x.t <= lim).map((x) => x.t);
    },
  };
}
