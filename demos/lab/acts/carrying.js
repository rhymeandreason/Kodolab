/* move, attach, release and discard: a prop carried, held by another, let go, or dropped in the bin.
 *
 * What a move or a release leaves its prop in or on is told to the bench (B.moved), so a rule, a
 * balance and the acts after it know where it is. */
import * as THREE from 'three';
import * as V from '../verbs.js';
import { isBox, holeAt, ownBox } from './shared.js';
import { idOf } from './words.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/* ---------- move ---------- */

/** What rides on, as the bench records it: the prop whose group g is, and it again if it is a container. */
const ridesOn = (B, g, rec) => { const on = B.allProps().find((q) => q.group === g) || null; return { into: on && isBox(on) ? on : null, on, rec }; };

export const move = {
  /* support() → the group it is set down on or in, asked with the prop at its end; it rides that */
  build(obj, to, { support, ...o }) {
    const v = V.move(obj, to, o);
    v.pose(1);
    const into = support();
    v.pose(0);
    return into ? V.move(obj, to, { ...o, into }) : v;
  },
  roles: ['obj', 'to'],
  carried: true,
  setup({ rest, pos, opts, t0, self }, B) {
    const g = self.group, from = B.restsIn(self, t0);
    if (rest.to != null) B.poseBench(t0);   // its host where the acts before it left it (a beaker moved into a bath)
    const landed = B.landing(self, rest.to, t0);
    B.leave(self, t0);
    if (landed) pos[1] = landed.pose;
    if (rest.to != null && rest.clear == null && (landed || !B.generated)) lift(self, from, landed, rest, pos, opts, B, t0);
    let on = null;
    opts.support = () => (on = landed ? landed.host?.group ?? null : B.supportOf(g, rest.to));
    return (rec) => { B.moved(self, ridesOn(B, on, rec)); if (landed) B.lands(self, landed, rec); };
  },
  caption(rec, C) {
    const { props, nameOf, places } = C, id = rec.act.obj, last = C.run[C.run.length - 1], to = idOf(last.act.to);
    const seated = C.defOf(id)?.seat, seat = seated && !places.has(id) ? idOf(seated) : null;
    const p0 = posAt(C, id, last.t0), p1 = posAt(C, id, last.t1);   // the last leg says which way it goes
    const dy = p1[1] - p0[1], dxz = Math.hypot(p1[0] - p0[0], p1[2] - p0[2]);
    const held = C.attachedTo(id, rec.t0), from = places.get(id);
    let text;
    if (seat) text = `Take the ${nameOf(id)} off the ${nameOf(seat)}.`;
    else if (isBox(props[to]) && typeof last.act.to === 'string') text = `Put the ${nameOf(id)} in the ${nameOf(to)}.`;
    else if (dy > 1 && dxz < 4 && held.length) text = `Lift out the ${nameOf(held[0])} on the ${nameOf(id)}.`;
    else if (dy > 1 && dxz < 4 && from) text = `Lift the ${nameOf(id)} out of the ${nameOf(from)}.`;
    else if (dy < -1 && dxz < 4 && to) text = `Lower the ${nameOf(id)} to the ${nameOf(to)}.`;
    else text = to ? `Move the ${nameOf(id)} to the ${nameOf(to)}.` : `Move the ${nameOf(id)}.`;
    if (to && to !== id) places.set(id, to);
    C.say(rec.t0, text);
    // a read act on a balance, next in the step, says the reading itself
    const read = C.after.some((x) => x.verb === 'read' && props[x.act.obj]?.reads) ? null : weighed(C, last.t0, last.t1);
    if (read) C.say(last.t1, read);   // the reading is what the step is for: shown once the sample rests
  },
};

/** Where a prop is at t, in the world. It poses the bench there; captions.js puts it back. */
function posAt({ bench, props }, id, t) {
  bench.pose(t);
  const e = props[id].group.matrixWorld.elements;
  return [e[12], e[13], e[14]];
}

/** What a balance whose reading changed between t0 and t1 then reads, said; null when none did. */
function weighed({ bench, props, nameOf }, t0, t1) {
  const scales = Object.keys(props).filter((k) => props[k].state && 'load' in props[k].state);
  if (!scales.length || !bench.state) return null;
  const S0 = bench.state(t0), S1 = bench.state(t1 + 1e-6);
  for (const k of scales) {
    const net = (st) => (st.load || 0) - (st.tare || 0), d = props[k].d ?? 0.1, dp = d < 0.1 ? 2 : 1;
    if (Math.abs(net(S1[k]) - net(S0[k])) >= d / 2) return `The ${nameOf(k, { short: true })} reads ${net(S1[k]).toFixed(dp)} g.`;
  }
  return null;
}

const GAP = 0.6;   // cm between what is carried and what it passes over

/** The container g stands in, by what it is parented to, or null. */
function holderOf(g, B) {
  for (let o = g.parent; o; o = o.parent) { const q = B.allProps().find((p) => p.group === o); if (q) return B.walled(q) ? q : null; }
  return null;
}

/** A carry over the rim of the container it leaves and the one it enters (opts.over, verbs.js
 *  archOver), no higher than what hangs below the prop's origin needs, and on a generated bench over
 *  what stands in its path (a tile, a rack's plate). A hand-built lab's own arc is kept. */
function lift(self, from, landed, rest, pos, opts, B, t0) {
  if (!B.generated && rest.arc != null) return;
  const g = self.group, to = pos[1];
  if (!landed && typeof to === 'function') return;   // a target that moves
  B.root.updateMatrixWorld(true);
  const p0 = g.getWorldPosition(V3()), q0 = g.getWorldQuaternion(new THREE.Quaternion()), p1 = to.isVector3 ? to : to.pos, q1 = (!to.isVector3 && to.quat) || q0;
  const box = B.sampleBox(self, t0).union(B.boxIn(g, g, true));
  const q = new THREE.Quaternion(), below = (k) => -box.clone().applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(q.copy(q0).slerp(q1, k))).min.y;
  const hang = Math.max(...Array.from({ length: 11 }, (_, i) => below(i / 10)));
  const half = Math.max(...[box.min, box.max].map((v) => v.length()));
  /* Its rim, if p (its origin, turned as at k) is in h and the other end is not. */
  const wallAt = (h, p, other, k) => {
    if (!h || h === self || !B.walled(h)) return null;
    const rim = B.worldAt(h, h.anchors.top || h.anchors.floor), R = B.innerR(h);
    const mid = box.getCenter(V3()).applyQuaternion(q.copy(q0).slerp(q1, k)), off = (v, m) => Math.hypot(v.x + m.x - rim.x, v.z + m.z - rim.z);
    return off(p, mid) < R && off(other, V3()) >= R && p.y - below(k) < rim.y ? { y: rim.y + GAP + hang, reach: R + half } : null;
  };
  const known = (rim, h) => (rim != null ? { y: rim + GAP + hang, reach: ((h && B.innerR(h)) || 1.5) + half } : null);   // a landing knows its rim
  const holder = holderOf(g, B), host = landed ? landed.host : B.hostOf(rest.to);
  const over = { from: known(from && from.rim, holder) || wallAt(holder, p0, p1, 0), to: known(landed && landed.rim, host) || wallAt(host, p1, p0, 1) };
  if (B.generated && rest.arc == null) {
    const a0 = new THREE.Box3().setFromObject(g), lane = a0.clone().union(a0.clone().translate(p1.clone().sub(p0)));
    let top = -Infinity;
    for (const x of B.allProps()) {
      if (x === self || B.benchProps.has(x) || (over.to && x === host)) continue;
      let mine = false;
      for (let o = x.group; o; o = o.parent) if (o === g) mine = true;
      for (let o = g.parent; o; o = o.parent) if (o === x.group) mine = true;   // what it stands in now
      if (mine) continue;
      const b = new THREE.Box3().setFromObject(x.group);
      if (b.isEmpty() || b.max.x < lane.min.x || b.min.x > lane.max.x || b.max.z < lane.min.z || b.min.z > lane.max.z) continue;
      top = Math.max(top, b.max.y);
    }
    if (top > -Infinity) for (const end of ['from', 'to']) over[end] = { y: Math.max(top + GAP + hang, over[end]?.y ?? -Infinity), reach: over[end]?.reach ?? 0 };
    else if (!over.from && !over.to) opts.arc = 1.5;
  }
  if (over.from || over.to) opts.over = over;
}

/* ---------- attach, release, discard ---------- */

export const attach = {
  build: V.attach,
  roles: ['obj', 'to'],
  raw: ['to'],   // 'id.anchor', held in that prop's own space
  late: true,
  aim({ rest, pos, opts, self }, B) {
    const [id, anchor] = rest.to.split('.'), host = B.objOf(id);
    pos[1] = B.space(host);
    if (anchor) opts.at = host.anchors[anchor];
    if (!B.generated) return;
    const at = holeAt(host, anchor);
    if (at) opts.at = at;   // in the hole, on the tier the rack's holes[] says
    if (!self) return;
    // carried onto the anchor and held by its neck or top, not its base
    if (/jaw|clamp|grip/.test(anchor || '')) opts.grip ??= self.anchors?.grip || self.anchors?.neck || self.anchors?.top || null;   // a clamp holds the neck; a seat (a rack hole) takes the base
    if (rest.len == null) opts.dur ??= 0.8;
  },
  caption: ({ act, t0 }, { say, nameOf }) => say(t0, `The ${nameOf(act.obj)} catches on the ${nameOf(idOf(act.to))}.`, true),
};

export const release = {
  build: V.release,
  atStart: true,
  late: true,
  setup({ rest, opts, self }, B) {
    opts.into = rest.onto ? B.objOf(rest.onto).group : B.root;
    return (rec) => B.moved(self, ridesOn(B, opts.into, rec));
  },
  caption: ({ act, t0 }, { say, nameOf }) => say(t0, `Let go of the ${nameOf(act.obj)}.`),
};

/* It drops into the bin in bench space (a tube taken from a rack would read the bin's points in the
   rack's), and a long prop leans in at the angle the bin's width allows. */
export const discard = {
  build: V.discard,
  aim({ rest, opts, self }, B) {
    if (!B.generated || !self) return;
    opts.parent ??= B.root;
    const binId = B.idOf(rest.floor) || B.idOf(rest.over), bin = binId && B.props[binId];
    if (!bin || opts.within != null) return;
    const lb = ownBox(self.group), size = lb.getSize(V3()), len = Math.max(size.x, size.y, size.z);
    const R = Math.max(0.5, (B.innerR(bin) || new THREE.Box3().setFromObject(bin.group).getSize(V3()).x / 2) - 0.3);
    const thick = [size.x, size.y, size.z].sort((p, q) => q - p)[1];
    if (len < 2 * thick) { Object.assign(opts, { within: Math.max(0, R - Math.hypot(size.x, size.z) / 2), len: 0, tip: [0.05, 0.2], spread: 0 }); return; }   // squat: dropped near upright, all of it inside
    const c = lb.getCenter(V3()), k = ['x', 'y', 'z'].find((a) => size[a] === len);
    const body = V3(); body[k] = c[k] < 0 ? -1 : 1;   // its long way, toward where most of it is
    const rz = Math.asin(Math.min(1, (1.6 * R) / len));   // tipped from upright as far as the bin is wide
    /* dropPlan centres a span that starts at the origin; a prop whose origin is mid-way (a core)
       spans less from it, and its far half eats into the room to scatter */
    const off = 2 * Math.abs(c[k]), reach = len * Math.sin(rz);
    Object.assign(opts, { within: Math.max(0, R - reach / 2) + (off * Math.sin(rz)) / 2, len: off, body, tip: [rz * 0.8, rz], spread: 0 });
  },
  caption: ({ act, t0 }, { say, nameOf }) => say(t0, `Throw away the ${nameOf(act.obj)}.`),
};
