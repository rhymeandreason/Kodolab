/* Temperature and light on a bench, with no THREE: a container's temperature at clock t from where it
 * has stood and what was poured into it, and the light a lamp puts on it. spec.js and gen/replay.js
 * run these on their own benches and check-lab.mjs asserts them, so the page, node replay and the
 * checks agree. Pure in t: replayed from the acts, never accumulated frame to frame.
 *
 *   thermal({ env, volume, inflows, edges, real, clockAt, own, heater, version })
 *                          → { tempAt(box, t), crossings(box, level, lim) }
 *   approach(T0, target, secs, tau) · ramped(T0, A, k, secs, tau) · tauOf(mL, coupling) · mixed(V0, T0, V1, T1)
 *   setting(heats, state)  → { target, coupling } a heat source applies, or null while off
 *   standIn(heats, state, source)   what env() returns for a box standing in that source
 *   HEAT_CLIPS · LIGHT_CLIPS   the on / off clips (props/behaviours.js heats, lights)
 *   RUN · runOf(caps, { to, on })   the run verb's settings as the clip it plays
 *   stateAt(born, plays, t) a source's state from its clips, for a bench with no prop objects (replay)
 *   lightAt(lamp, point) · isLit(v) · beamWorld(beam, at, ry)
 *
 * TEMPERATURE: Newton's law of cooling. Between events a container's liquid relaxes toward what it
 * stands in, first order: T(t) = target + (T0 - target) e^(-s/tau), s in real seconds. A container
 * stands in a heat source when the source is anywhere down its chain of supports (a tube in a rack
 * in a water bath) and the source is on; else it stands in room air at ROOM_C, in the hand too.
 * tau = mcp / hA, and for vessels of one shape mass goes as V and area as V^(2/3), so
 * tau = COUPLING x V^(1/3) (V in mL, 1 mL at least). COUPLING is seconds per mL^(1/3):
 *   bath  60: a 10 mL tube in a water or ice bath has tau 130 s, 95% of the way in 6.5 min
 *   air  280: a 250 mL beaker of boiling water on the bench falls to 50 °C in about 30 min; a hot
 *        plate couples through the same air and glass, so one set to 300 °C boils 250 mL in about
 *        10 min (the plate's setpoint is the liquid's target, a simplification)
 * A liquid caps at BOIL_C; boiling away is not modelled, nor freezing (an ice bath's target is 0 °C).
 * Liquid poured in mixes by volume (every aqueous liquid taken as water's heat capacity), at the
 * flow's end, at the temperature its source held as the flow began; pouring out changes nothing.
 * A heat source's own temperature is its setpoint while on, else room temperature, unless it says how
 * fast it warms (heats.ramp, °C per minute): then its water starts at its setpoint if it is on as the
 * bench starts (preheated) and room temperature if not, climbs at ramp while on and below the
 * setpoint (a heater of fixed power into a fixed mass of water), and relaxes toward room temperature
 * with time constant heats.cools (minutes) while off or above the setpoint, there being no chiller.
 * What stands in it relaxes toward the water as it is, on or off: a ramp target's exact solution,
 * T = A + k s - k tau + (T0 - A + k tau) e^(-s/tau), on pieces where the water is linear in real time
 * (a climb exactly, a cooling stretch cut every PIECE s, near enough against hours of cooling).
 *
 * LIGHT: a lamp is a spot of half-angle `angle` from `head` along `aim`, softened over `penumbra` of
 * it as three.js's SpotLight is, falling off as the inverse square of distance: light = 1 at
 * LIGHT_REF cm on the beam's axis. A container is lit at LIT_MIN or more (on the axis, within 40 cm).
 * Nothing shades anything. */
import { ROOM_C } from './substances.js';

export { ROOM_C };
export const BOIL_C = 100;
export const HEATED_C = 60;   // IF.heat's 'heated': hot enough to denature most proteins, a hot water bath
export const COUPLING = { bath: 60, air: 280 };
export const LIGHT_REF = 20;
export const LIT_MIN = 0.25;

const ROOM = { target: ROOM_C, coupling: 'air' };
export const tauOf = (mL, coupling = 'air') => (COUPLING[coupling] ?? COUPLING.air) * Math.cbrt(Math.max(1, mL || 0));
export const approach = (T0, target, secs, tau) => Math.min(BOIL_C, target + (T0 - target) * Math.exp(-Math.max(0, secs) / tau));
/** First order toward a target that starts at A and moves k °C per real second. */
export const ramped = (T0, A, k, secs, tau) => { const s = Math.max(0, secs); return Math.min(BOIL_C, A + k * s - k * tau + (T0 - A + k * tau) * Math.exp(-s / tau)); };
export const mixed = (V0, T0, V1, T1) => (V0 + V1 > 0 ? (V0 * T0 + V1 * T1) / (V0 + V1) : T1);

/** What a heat source applies at this state: its setpoint while on. heats: the behaviour's data. */
export const setting = (heats, s) => (heats && s && s.on >= 0.5 && Number.isFinite(s.setpoint) ? { target: s.setpoint, coupling: heats.coupling || 'bath' } : null);

/** What a container standing in a source stands in: the source itself where its water warms and cools
 *  (thermal() follows it, on or off), else its setting, or null (room air) while it is off. */
export const standIn = (heats, s, source) => (heats?.ramp > 0 ? { coupling: heats.coupling || 'bath', source } : setting(heats, s));

/* Clips: each switches at its middle, so a scrub through it lands on one side or the other. on takes
   C, the °C to set it to (the run verb passes its `to`). */
const flip = (to) => ({ dur: 0.6, stages: { switch: [0, 1] }, at: (u, s0, { C } = {}) => (u >= 0.5 ? { on: to, ...(to && Number.isFinite(C) ? { setpoint: C } : {}) } : {}) });
export const HEAT_CLIPS = { on: flip(1), off: flip(0) };
export const LIGHT_CLIPS = { on: flip(1), off: flip(0) };

/** The run verb: a device operated with settings, by the capability it declares, as the clip that
 *  does it. { to } sets a heat source to that °C and on; { to } spins a centrifuge at that many x g;
 *  { on: false } switches any of them off. A later device (shakes, cycles, powers) is another row. */
export const RUN = {
  heats: ({ to, on }) => (on === false ? { clip: 'off' } : { clip: 'on', opts: Number.isFinite(to) ? { C: to } : {} }),
  lights: ({ on }) => ({ clip: on === false ? 'off' : 'on' }),
  spins: ({ to, on }) => (on === false ? { clip: 'stop' } : { clip: 'spin', opts: Number.isFinite(to) ? { g: to } : {} }),
};
export const runOf = (caps = [], args = {}) => { for (const c of caps) if (RUN[c]) return RUN[c](args); return null; };

/** A prop's state at clock t from its state as built and the clips played on it: plays [{ clip, t0,
 *  t1, opts }] with clip one of HEAT_CLIPS or LIGHT_CLIPS. spec.js replays real clips the same way. */
export function stateAt(born, plays, t) {
  const st = { ...born };
  for (const p of [...plays].sort((a, b) => a.t0 - b.t0)) {
    if (t < p.t0) continue;
    const u = p.t1 > p.t0 ? Math.min(1, (t - p.t0) / (p.t1 - p.t0)) : 1;
    Object.assign(st, p.clip.at(u, st, p.opts || {}));
  }
  return st;
}

/** A bench's temperatures. The host supplies:
 *    env(box, t)        { target, coupling } of the source box stands in at t, or null: room air
 *    volume(box, t)     its liquid mL (flows alone, no rules)
 *    inflows(box)       [{ from, start, end, mL }]: liquid poured in; from null is off the bench
 *    edges()            clock times anything else may change (moves, clips), shared by every box
 *    real(t), clockAt(r)   clock to real seconds and back
 *    own(box, t)        a heat source's own temperature, else null
 *    heater(source)     { heats, state(t) } for a source env() names (standIn), whose water thermal()
 *                       follows when heats.ramp says how fast it warms
 *    version()          changes when the bench does, so nothing kept goes stale */
export const PIECE = 600;
export function thermal({ env, volume, inflows, edges, real, clockAt, own = () => null, heater = () => null, version = () => 0 }) {
  let seen = null, kept = new Map(), waters = new Map();
  const fresh = () => { const v = version(); if (v !== seen) { seen = v; kept = new Map(); waters = new Map(); } };
  /* A warming source's water: checkpoints B, T, cut where it reaches its setpoint and every PIECE s
     while it cools, so between two the water is linear in real time or near enough. */
  const waterOf = (src) => {
    fresh();
    if (waters.has(src)) return waters.get(src);
    const H = heater(src), s0 = H.state(0);
    const w = { H, up: H.heats.ramp / 60, tau: (H.heats.cools ?? 120) * 60, B: [...new Set([0, ...edges()])].filter((x) => x >= 0 && Number.isFinite(x)).sort((a, b) => a - b), T: [s0.on >= 0.5 ? Math.min(BOIL_C, s0.setpoint) : ROOM_C] };
    waters.set(src, w);
    return w;
  };
  const stOf = (w, a, b) => { const st = w.H.state(Number.isFinite(b) ? (a + b) / 2 : a + 1e-6); return { on: st.on >= 0.5, sp: Math.min(BOIL_C, st.setpoint) }; };
  const rising = (st, T) => st.on && T < st.sp - 1e-9;
  const steady = (st, T) => !rising(st, T) && Math.abs(T - (st.on ? Math.max(st.sp, ROOM_C) : ROOM_C)) < 0.01;
  const waterStep = (w, st, T, ds) => {
    if (rising(st, T)) return Math.min(st.sp, T + w.up * ds);
    const c = ROOM_C + (T - ROOM_C) * Math.exp(-Math.max(0, ds) / w.tau);
    return st.on ? Math.max(Math.min(st.sp, Math.max(T, ROOM_C)), c) : c;
  };
  /* Checkpoint j from j-1, cutting the stretch first where the water stops being linear. Nothing
     past clock t is read (a lapse there may be sizing itself): false once the stretch holding t has
     no cut before it. */
  const waterNext = (w, j, t) => {
    const a = w.B[j - 1], b = w.B[j] ?? Infinity, T = w.T[j - 1], st = stOf(w, a, b), ra = real(a);
    const cut = rising(st, T) ? ra + (st.sp - T) / w.up : steady(st, T) ? Infinity : ra + PIECE;
    const lim = b <= t ? real(b) : Number.isFinite(t) ? real(t) : Infinity;
    if (cut < lim - 1e-6) { w.B.splice(j, 0, clockAt(cut)); w.T[j] = rising(st, T) ? st.sp : waterStep(w, st, T, cut - ra); return true; }
    if (b > t) return false;
    w.T[j] = waterStep(w, st, T, lim - ra);
    return true;
  };
  /* Checkpoints filled through clock t; returns the index of the last at or before it. */
  const waterTo = (w, t) => {
    for (let j = w.T.length; w.B[j - 1] <= t; j++) if (!waterNext(w, j, t)) break;
    let i = Math.min(w.T.length, w.B.length) - 1;
    while (i > 0 && w.B[i] > t) i--;
    return i;
  };
  const waterAt = (src, t) => {
    const w = waterOf(src), i = waterTo(w, Math.max(0, t)), a = w.B[i];
    return t <= a ? w.T[i] : waterStep(w, stOf(w, a, w.B[i + 1] ?? Infinity), w.T[i], real(t) - real(a));
  };
  const waterBreaks = (src, a, b) => { const w = waterOf(src); waterTo(w, b); return w.B.filter((x) => x > a + 1e-9 && x < b - 1e-9); };
  /* A box from T0 at clock a to b, standing in e (env, read at the stretch's middle) the whole way. */
  const advance = (box, e, T0, a, b, mL) => {
    const tau = tauOf(mL, e.coupling);
    if (!e.source) return approach(T0, e.target, real(b) - real(a), tau);
    const pts = [a, ...waterBreaks(e.source, a, b), b];
    let T = T0;
    for (let j = 0; j + 1 < pts.length; j++) {
      const A = waterAt(e.source, pts[j]), s = real(pts[j + 1]) - real(pts[j]);
      T = ramped(T, A, s > 0 ? (waterAt(e.source, pts[j + 1]) - A) / s : 0, s, tau);
    }
    return T;
  };
  /* Each box's checkpoints: its breakpoints and the temperature at each, filled as far as asked. */
  const recordOf = (box) => {
    fresh();
    if (kept.has(box)) return kept.get(box);
    const ins = inflows(box).filter((f) => f.mL > 0);
    const B = [...new Set([0, ...edges(), ...ins.flatMap((f) => [f.start, f.end])])].filter((x) => x >= 0 && Number.isFinite(x)).sort((a, b) => a - b);
    const r = { B, T: [ROOM_C], pre: [ROOM_C], ins };
    kept.set(box, r);
    return r;
  };
  /* What the stretch [B[i], B[i+1]] stands in, read at its middle, and the liquid then. */
  const segment = (box, r, i) => {
    const a = r.B[i], b = r.B[i + 1] ?? a + 1, mid = (a + b) / 2;
    const e = env(box, mid) || ROOM;
    const mL = volume(box, mid);
    return { e, target: e.target, mL, tau: tauOf(mL, e.coupling) };
  };
  const fill = (box, r, n) => {
    for (let i = r.T.length; i <= n; i++) {
      const s = segment(box, r, i - 1);
      let T = advance(box, s.e, r.T[i - 1], r.B[i - 1], r.B[i], s.mL);
      r.pre[i] = T;
      for (const f of r.ins) if (Math.abs(f.end - r.B[i]) < 1e-9) {
        const V1 = volume(box, f.end), Tin = f.from != null ? tempAt(f.from, f.start) : ROOM_C;
        T = mixed(Math.max(0, V1 - f.mL), T, f.mL, Tin);
      }
      r.T[i] = T;
    }
  };
  const indexOf = (r, t) => { let lo = 0, hi = r.B.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (r.B[m] <= t) lo = m; else hi = m - 1; } return lo; };
  function tempAt(box, t) {
    if (heater(box)?.heats?.ramp > 0) return waterAt(box, t);
    const o = own(box, t);
    if (o != null) return o;
    const r = recordOf(box), i = indexOf(r, Math.max(0, t));
    fill(box, r, i);
    if (t <= r.B[i]) return r.T[i];
    const s = segment(box, r, i);
    return advance(box, s.e, r.T[i], r.B[i], t, s.mL);
  }
  /** Clock times, in order, up to lim, at which box's temperature crosses level, each just past it,
   *  so a condition tested there holds (rules.js reactor's edges). Nothing past lim is read: a lapse
   *  starting there may be sizing itself from the rules this answers for. */
  function crossings(box, level, lim = Infinity) {
    const just = (t) => t + 1e-6;
    if (heater(box)?.heats?.ramp > 0) return [];
    if (own(box, 0) != null) return [];
    const r = recordOf(box), out = [];
    const n = Number.isFinite(lim) ? indexOf(r, Math.max(0, lim)) : r.B.length - 1;
    fill(box, r, n);
    for (let i = 0; i <= n; i++) {
      if (i > 0 && (r.pre[i] - level) * (r.T[i] - level) < 0) out.push(just(r.B[i]));   // a pour stepped across it
      const s = segment(box, r, i), T0 = r.T[i], open = i + 1 >= r.B.length;
      let t1 = Math.min(open ? Infinity : r.B[i + 1], lim);
      if (s.e.source) {   // the water moves: test each piece where it is linear, by bisection
        if (!Number.isFinite(t1)) { const w = waterOf(s.e.source); waterTo(w, Infinity); t1 = Math.max(r.B[i] + 1, w.B[w.B.length - 1]) + 1; }
        const at = (x) => advance(box, s.e, T0, r.B[i], x, s.mL) - level;
        const pts = [r.B[i], ...waterBreaks(s.e.source, r.B[i], t1), t1];
        for (let j = 0; j + 1 < pts.length; j++) {
          const f0 = at(pts[j]), f1 = j + 2 === pts.length && t1 === r.B[i + 1] ? r.pre[i + 1] - level : at(pts[j + 1]);
          if (f0 * f1 >= 0 && !(f1 === 0 && f0 !== 0)) continue;
          let lo = pts[j], hi = pts[j + 1];
          for (let k = 0; k < 50; k++) { const m = (lo + hi) / 2; if (at(m) * f0 > 0) lo = m; else hi = m; }
          out.push(just(hi));
          break;
        }
        continue;
      }
      const end = Number.isFinite(t1) ? (t1 === r.B[i + 1] ? r.pre[i + 1] : approach(T0, s.target, real(t1) - real(r.B[i]), s.tau)) : Math.min(BOIL_C, s.target);
      if ((T0 - level) * (end - level) >= 0 && !(end === level && T0 !== level)) continue;
      if ((level - s.target) * (T0 - s.target) <= 0) continue;
      const at = real(r.B[i]) + s.tau * Math.log((T0 - s.target) / (level - s.target));
      if (!Number.isFinite(t1)) { out.push(just(clockAt(at))); continue; }
      let lo = r.B[i], hi = t1;   // real() inverted on this stretch alone
      for (let k = 0; k < 60; k++) { const m = (lo + hi) / 2; if (real(m) < at) lo = m; else hi = m; }
      out.push(just(hi));
    }
    return out;
  }
  return { tempAt, crossings };
}

/* ---------- light ---------- */

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const smoothstep = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

/** The light at a point from a lamp { head, aim (unit), angle, penumbra, on } in one frame. */
export function lightAt(L, p) {
  if (!L || !(L.on >= 0.5)) return 0;
  const d = sub(p, L.head), r = Math.hypot(...d);
  if (r < 1e-6) return (LIGHT_REF / 2) ** 2;
  const cone = smoothstep(Math.cos(L.angle), Math.cos(L.angle * (1 - (L.penumbra ?? 0.5))), dot(d, L.aim) / r);
  return cone * (LIGHT_REF / Math.max(2, r)) ** 2;
}
/** Share of a beam photosynthesis uses through each coloured film: chlorophyll takes in red and blue, and
 *  lets most green by. */
const USED = { red: 0.9, blue: 0.8, green: 0.2 };
export const usable = (filter) => USED[filter] ?? 1;
export const isLit = (v) => (v || 0) >= LIT_MIN;

/** A lamp's beam (local { head, aim, angle, penumbra }) in bench space, for a lamp standing at `at`
 *  turned ry radians about vertical. spec.js reads the posed group instead. */
export function beamWorld(beam, at, ry = 0) {
  const c = Math.cos(ry), s = Math.sin(ry), turn = ([x, y, z]) => [c * x + s * z, y, -s * x + c * z];
  const h = turn(beam.head);
  return { ...beam, head: [h[0] + at[0], h[1] + at[1], h[2] + at[2]], aim: turn(beam.aim) };
}
