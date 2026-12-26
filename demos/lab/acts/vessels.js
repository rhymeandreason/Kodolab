/* What is done to a container's opening and to what is in it.
 *
 * lid: its own cap or lid, open or shut.
 * mix: shaken, inverted, swirled or flicked. Sets the container's `mixed`, 0 to 1.
 * fit: a stopper in the neck, film over the mouth or a balloon stretched over it, and off again.
 * Sets the container's `closed`, 0 to 1, and `fitting`, what closes it. A balloon keeps the gas
 * its container gives off while it is on (`gas`, mL), and its mass. */
import * as THREE from 'three';
import { clamp, lerp } from '../core/math.js';
import * as V from '../verbs.js';
import { MIXING } from '../ledger.js';
import { round } from '../measure.js';
import { STOPPER_SIZES } from '../props/separation.js';
import { isBox, linHex } from './shared.js';
import { idOf } from './words.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

export const mix = {
  build: V.mix,
  carried: true,
  atStart: true,
  begins: { mixed: 0 },   // so a rule that waits for mixing waits there; on a container no mix act works, mixed is unset
  setup({ rest, pos: [box], t0 }, B) {
    if (!isBox(box)) throw new Error(`spec: mix '${rest.obj}': not a container`);
    const how = rest.how ?? 'shake';
    if (!V.MIX_HOW.includes(how)) throw new Error(`spec: mix how is ${V.MIX_HOW.join(', ')}, not '${how}'`);
    if ((how === 'invert' || how === 'shake') && !B.shut(box, t0)) throw new Error(`spec: mix '${rest.obj}' (${how}): it is open then; fit a stopper or film, or close its cap, first`);
    return (rec) => {
      const [a0, a1] = rec.v.agitate, u = (t) => clamp((rec.u(t) - a0) / (a1 - a0));
      // under way from the moment it is picked up, worked up to 1 across the strokes
      B.event(box, { t0: rec.t0, rec, u, ...(how === 'shake' ? { clip: 'shake' } : {}), at: (t, st) => ({ mixed: Math.max(st.mixed || 0, MIXING + (1 - MIXING) * u(t)) }) });
    };
  },
  caption({ act: a, t0 }, { say, nameOf }) {
    const how = a.how ?? 'shake', n = a.n ? ` ${a.n} times` : '';
    say(t0, { shake: `Shake the ${nameOf(a.obj)}${n} to mix.`, invert: `Invert the ${nameOf(a.obj)} gently${n} to mix.`, swirl: `Swirl the ${nameOf(a.obj)}${n}.`, flick: `Flick the ${nameOf(a.obj)}${n} to mix.` }[how] || `Mix the ${nameOf(a.obj)}.`);
  },
};
/* ---------- lid ---------- */

/* A prop with an open or close clip of its own plays that, which the state replay keeps (a plain
   setOpen would be overwritten by it); one with a loose cap has it lifted off. */
export const lid = {
  build: (prop, { clip, ...o }) => (clip ? V.play(prop, { clip, ...o }) : V.lid(prop, o)),
  aim({ rest, opts, self }, B) {
    if (B.generated) opts.aside = true;
    const clip = rest.open === false ? 'close' : 'open';
    if (!rest.to && self?.clips?.[clip]) { opts.clip = clip; delete opts.open; }
  },
  caption: ({ act, t0 }, { say, nameOf }) => say(t0, `${act.open === false ? 'Close' : 'Open'} the ${nameOf(act.obj)}.`),
};

/* ---------- fit ---------- */

const BALLOON_ROOM = 5;   // cm each side of a container a balloon goes over, to swell beside the next one's

/** Whether a mouth of inner radius r (cm) takes stopper n: its taper passes through r. */
const seats = (n, r) => !!STOPPER_SIZES[n] && STOPPER_SIZES[n][1] / 20 < r && r < STOPPER_SIZES[n][0] / 20;
const stoppersFor = (r) => Object.keys(STOPPER_SIZES).filter((n) => seats(n, r));

/* films: { host, kind, g, skirt }, shown from the host's closed state. worn: balloon → its fit acts in
   order, { box, rec, off }. home: balloon → { pos, quat } on the bench before it was first fitted. */
const mine = (B) => {
  const m = B.own('fit');
  if (!m.films) Object.assign(m, { films: [], worn: new Map(), home: new Map() });
  return m;
};

/* One function a kind of fitting: it fills opts with where the part goes, and may return what else
   the act sets once it has its clock, (rec, u, from) with u(t) 0..1 as it closes, from from(). */

function plug({ rest, part, box, opts, off }, B) {
  const r = box.radius, y = r > 0 ? part.seatY(r) : null;
  if (y == null) {
    const ok = r > 0 ? stoppersFor(r) : [];
    throw new Error(`spec: fit '${rest.obj}' (stopper #${part.number}) into '${rest.into}': ${!(r > 0) ? 'its mouth has no inner radius' : `its ${round(20 * r, 0)} mm neck takes ${ok.length ? `${ok.map((n) => '#' + n).join(' or ')} (opts { number: ${ok[ok.length - 1]} })` : 'no stopper'}`}`);
  }
  const neck = B.space(box);
  neck.updateWorldMatrix(true, false);
  if (off) Object.assign(opts, { to: { pos: B.worldAt(box, V3(0, 0, 0)).add(V3(4.5, 0, 2)).setY(0.05), quat: new THREE.Quaternion() }, into: B.root });
  else Object.assign(opts, { seat: { pos: B.worldAt(box, box.anchors.top.clone().sub(V3(0, y, 0))), quat: neck.getWorldQuaternion(new THREE.Quaternion()) }, into: neck });
}

function cover({ part, box, off }, B) {
  const { films } = mine(B), F = part.sealer;
  if (off || films.some((x) => x.host === box && x.kind === F.kind)) return;
  const r = (box.outerRadius ?? box.radius + 0.15) + 0.2, m = B.mat.make.standard({ color: linHex(F.color), roughness: 0.5, transparent: F.opacity < 1, opacity: F.opacity, side: THREE.DoubleSide });
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.04, 40), m), skirt = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.02, r + 0.02, 1, 40, 1, true), m);
  cap.renderOrder = skirt.renderOrder = 4;
  skirt.position.y = -0.5;
  const g = new THREE.Group();
  g.add(cap, skirt);
  g.position.copy(box.anchors.top).add(V3(0, 0.03, 0));
  g.visible = false;
  B.space(box).add(g);
  films.push({ host: box, kind: F.kind, g, skirt });
}

function stretch({ rest, part, box, opts, off }, B) {
  const { worn, home } = mine(B), S = part.stretches, neck = B.space(box), rim = box.outerRadius;
  if (!(rim >= S.min && rim <= S.max)) throw new Error(`spec: fit '${rest.obj}' into '${rest.into}': a balloon's neck goes over a round mouth ${round(2 * S.min, 1)} to ${round(2 * S.max, 1)} cm across, a bottle's, flask's or test tube's${rim > 0 ? `, not one ${round(2 * rim, 1)} cm across` : ''}`);
  const last = (worn.get(part) || []).slice(-1)[0];
  if (!off && last && !last.off) throw new Error(`spec: fit '${rest.obj}' into '${rest.into}': it is on another container already`);
  neck.updateWorldMatrix(true, false);
  if (off) {   // back where it was picked up, which the layout keeps clear
    Object.assign(opts, { to: home.get(part) || { pos: B.worldAt(box, V3(0, 0, 0)).add(V3(4.5, 0, 8)).setY(0.12), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -Math.PI / 2)) }, into: B.root });
  } else {
    const g = part.group;
    g.updateWorldMatrix(true, false);
    if (!home.has(part)) home.set(part, { pos: g.getWorldPosition(V3(0, 0, 0)), quat: g.getWorldQuaternion(new THREE.Quaternion()) });
    Object.assign(opts, { seat: { pos: B.worldAt(box, box.anchors.top), quat: neck.getWorldQuaternion(new THREE.Quaternion()) }, into: neck });
  }
  return (rec, u, from) => {
    if (!worn.has(part)) worn.set(part, []);
    worn.get(part).push({ box, rec, off });
    B.event(part, { get t0() { return from(); }, rec, at: (t) => ({ rim, fitted: off ? 1 - u(t) : u(t) }) });
  };
}

export const fit = {
  build: (fitting, into, o) => V.fit(fitting, o),
  roles: ['obj', 'into'],
  carried: true,
  atStart: true,
  neck(a, d) {
    if (a.off || d?.prop !== 'stopper') return undefined;
    const n = d.opts.number;
    return n != null ? (r) => seats(n, r) : null;
  },
  suits(a, d, r) {   // a stopper given no number: the middle size of those the neck takes
    if (a.off || d.prop !== 'stopper') return undefined;
    const ns = d.opts.number == null && r != null ? stoppersFor(r) : [];
    return ns.length ? { number: +ns[Math.floor((ns.length - 1) / 2)] } : {};
  },
  room: (a, p) => (V.can(p, 'balloon') ? BALLOON_ROOM : 0),
  setup({ rest, pos: [part, box], opts, t0 }, B) {
    if (!isBox(box) || !box.anchors.top) throw new Error(`spec: fit into '${rest.into}': not a container with a mouth`);
    const film = V.can(part, 'film'), balloon = V.can(part, 'balloon'), off = !!rest.off, kind = film ? part.sealer.kind : balloon ? 'balloon' : 'stopper';
    if (!film && !balloon && !V.can(part, 'stopper')) throw new Error(`spec: fit '${rest.obj}': not a stopper, parafilm, tape or balloon`);
    if ('open' in B.bornWith(box)) throw new Error(`spec: fit into '${rest.into}': it has its own cap; close it (lid)`);
    const st = B.stateNow(box, t0);
    if (!off && st.closed > 0.5) throw new Error(`spec: fit into '${rest.into}': it is closed already (${st.fitting})`);
    if (off && !(st.closed > 0.5 && st.fitting === kind)) throw new Error(`spec: fit off '${rest.into}': no ${kind} on it then`);
    const also = (film ? cover : balloon ? stretch : plug)({ rest, part, box, opts, off }, B);
    return (rec) => {
      const [c0, c1] = rec.v.closes, u = (t) => clamp((rec.u(t) - c0) / (c1 - c0)), from = () => lerp(rec.t0, rec.t1, c0);
      B.event(box, { get t0() { return from(); }, rec, at: (t, s) => (off ? { closed: Math.min(s.closed ?? 1, 1 - u(t)), ...(u(t) >= 1 ? { fitting: '' } : {}) } : { closed: u(t), fitting: kind }) });
      if (also) also(rec, u, from);
      if (!film) B.moved(part, { into: null, on: off ? null : box, rec });
    };
  },
  /* What a balloon has caught by t: from when it closed over a mouth until it is taken off. */
  state(B, p, t, st) {
    const acts = mine(B).worn.get(p);
    if (!acts) return;
    let on = null, end = t;
    for (const f of acts) {
      if (f.off) { if (on && f.rec.t0 <= t) end = f.rec.t0; } else if (f.rec.edge('press')[1] <= t) { on = f; end = t; }
    }
    const G = on ? B.caught(on.box, on.rec.edge('press')[1], end) : { mL: 0, g: 0 };
    st.gas = G.mL * st.fitted;
    st.mass += G.g * st.fitted;
  },
  draw(B, t, S) {
    for (const F of mine(B).films) {
      const st = S.get(F.host) || {}, k = st.fitting === F.kind ? st.closed || 0 : 0;
      F.g.visible = k > 0.02;
      F.skirt.scale.y = Math.max(0.01, k);
      F.skirt.position.y = -0.5 * k;
    }
  },
  caption({ act, t0 }, { say, nameOf, props }) {
    const box = nameOf(idOf(act.into)), part = props[act.obj], kind = part?.sealer?.kind, off = act.off;
    if (part?.stretches) say(t0, off ? `Pull the ${nameOf(act.obj)} off the ${box}.` : `Stretch the ${nameOf(act.obj)} over the mouth of the ${box}.`);
    else if (!kind) say(t0, off ? `Take the ${nameOf(act.obj)} out of the ${box}.` : `Push the ${nameOf(act.obj)} into the ${box}.`);
    else say(t0, off ? `Peel the ${kind === 'tape' ? 'tape' : 'film'} off the ${box}.` : `${kind === 'tape' ? 'Tape' : 'Stretch film'} over the mouth of the ${box}.`);
  },
};
