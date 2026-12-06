/* Temperature and light on a bench, with no THREE: a container's temperature at clock t from where it
 * has stood and what was poured into it, and the light a lamp puts on it. spec.js and gen/replay.js
 * run these on their own benches and check-lab.mjs asserts them, so the page, node replay and the
 * checks agree. Pure in t: replayed from the acts, never accumulated frame to frame.
 *
 *   thermal({ env, volume, inflows, edges, real, clockAt, own, version })
 *                          → { tempAt(box, t), crossings(box, level, lim) }
 *   approach(T0, target, secs, tau) · tauOf(mL, coupling) · mixed(V0, T0, V1, T1)
 *   setting(heats, state)  → { target, coupling } a heat source applies, or null while off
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
 * A heat source's own water is at its setpoint while on (a preheated bath), else room temperature.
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
export const mixed = (V0, T0, V1, T1) => (V0 + V1 > 0 ? (V0 * T0 + V1 * T1) / (V0 + V1) : T1);

/** What a heat source applies at this state: its setpoint while on. heats: the behaviour's data. */
export const setting = (heats, s) => (heats && s && s.on >= 0.5 && Number.isFinite(s.setpoint) ? { target: s.setpoint, coupling: heats.coupling || 'bath' } : null);

/* Clips: each switches at its middle, so a scrub through it lands on one side or the other. on takes
   C, the °C to set it to (the run verb passes its `to`). */
const flip = (to) => ({ dur: 0.6, stages: { switch: [0, 1] }, at: (u, s0, { C } = {}) => (u >= 0.5 ? { on: to, ...(to && Number.isFinite(C) ? { setpoint: C } : {}) } : {}) });
export const HEAT_CLIPS = { on: flip(1), off: flip(0) };
export const LIGHT_CLIPS = { on: flip(1), off: flip(0) };

/** The run verb: a device operated with settings, by the capability it declares, as the clip that
 *  does it. { to } sets a heat source to that °C and on; { on: false } switches either off. A later
 *  device (spins, shakes, cycles, powers) is another row. */
export const RUN = {
  heats: ({ to, on }) => (on === false ? { clip: 'off' } : { clip: 'on', opts: Number.isFinite(to) ? { C: to } : {} }),
  lights: ({ on }) => ({ clip: on === false ? 'off' : 'on' }),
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
 *    version()          changes when the bench does, so nothing kept goes stale */
export function thermal({ env, volume, inflows, edges, real, clockAt, own = () => null, version = () => 0 }) {
  let seen = null, kept = new Map();
  const fresh = () => { const v = version(); if (v !== seen) { seen = v; kept = new Map(); } };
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
    return { target: e.target, tau: tauOf(volume(box, mid), e.coupling) };
  };
  const fill = (box, r, n) => {
    for (let i = r.T.length; i <= n; i++) {
      const s = segment(box, r, i - 1);
      let T = approach(r.T[i - 1], s.target, real(r.B[i]) - real(r.B[i - 1]), s.tau);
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
    const o = own(box, t);
    if (o != null) return o;
    const r = recordOf(box), i = indexOf(r, Math.max(0, t));
    fill(box, r, i);
    if (t <= r.B[i]) return r.T[i];
    const s = segment(box, r, i);
    return approach(r.T[i], s.target, real(t) - real(r.B[i]), s.tau);
  }
  /** Clock times, in order, up to lim, at which box's temperature crosses level, each just past it,
   *  so a condition tested there holds (rules.js reactor's edges). Nothing past lim is read: a lapse
   *  starting there may be sizing itself from the rules this answers for. */
  function crossings(box, level, lim = Infinity) {
    if (own(box, 0) != null) return [];
    const r = recordOf(box), out = [], just = (t) => t + 1e-6;
    const n = Number.isFinite(lim) ? indexOf(r, Math.max(0, lim)) : r.B.length - 1;
    fill(box, r, n);
    for (let i = 0; i <= n; i++) {
      if (i > 0 && (r.pre[i] - level) * (r.T[i] - level) < 0) out.push(just(r.B[i]));   // a pour stepped across it
      const s = segment(box, r, i), T0 = r.T[i], open = i + 1 >= r.B.length;
      const t1 = Math.min(open ? Infinity : r.B[i + 1], lim);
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
export const isLit = (v) => (v || 0) >= LIT_MIN;

/** A lamp's beam (local { head, aim, angle, penumbra }) in bench space, for a lamp standing at `at`
 *  turned ry radians about vertical. spec.js reads the posed group instead. */
export function beamWorld(beam, at, ry = 0) {
  const c = Math.cos(ry), s = Math.sin(ry), turn = ([x, y, z]) => [c * x + s * z, y, -s * x + c * z];
  const h = turn(beam.head);
  return { ...beam, head: [h[0] + at[0], h[1] + at[1], h[2] + at[2]], aim: turn(beam.aim) };
}
