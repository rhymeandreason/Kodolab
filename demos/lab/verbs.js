/* Verbs: an action on props, as a pose function of progress. One verb serves Hands-on (run it),
 * Watch (scrub it) and a bake (pose it), so a lab never writes the same action twice.
 *
 *   const v = pour(bottle, beaker, { mL: 20, stream });   // build once, after the bench is set
 *   v.pose(0.4);                // pure in u ∈ [0, 1]: same u, same frame, either direction
 *   await v.run({ onPose });    // tweens u 0 → 1 over v.dur s (core/tween.js, so replays work); onPose(u, stage)
 *   v.stage(u)                  // 'approach' | 'tip' | 'flow' | 'untip' | 'return': captions key off it
 *   v.stages                    // { name: [u0, u1] }
 *   v.along(x, marks)           // pose from a lab's own number: marks = x at each stage edge
 *
 * A verb captures where everything starts when it is built: build it at rebuild, or just before
 * running it. Callbacks (onFlow, onDraw, onSeat, and onPose(u, stage, seconds) for channels the
 * verb does not own: a cap, a caption) are setters, called on every pose with the
 * current progress, never events, so lab state follows a scrub backwards as well as forwards.
 *
 * Capabilities are what a verb reads off a prop, checked before it builds (can()):
 *   spout    anchors.spout                         pour from it
 *   volume   liquid with a wall profile (levelAt)  amounts in mL
 *   liquid   liquid                                receive a pour
 *   pipette  setPlunger, setFill, setTip           micropipette (props/micropipette.js)
 *   bulb     setSqueeze                            drops: a dropper, transfer pipette, nozzle bottle
 * Amounts are real units (mL; a pipette's own set volume). A pour's tilt comes from the source's
 * liquid level: the angle at which the surface reaches the spout, so it tips further as it empties. */
import * as THREE from 'three';
import { clamp, lerp, Ease } from './core/math.js';
import { anim } from './core/tween.js';
import { rand } from './core/random.js';

const UP = new THREE.Vector3(0, 1, 0);
const _v = new THREE.Vector3();

const CAPS = {
  spout: (p) => !!(p.anchors && p.anchors.spout),
  liquid: (p) => !!p.liquid,
  volume: (p) => !!(p.liquid && p.liquid.levelAt && p.liquid.volumeAt(1e3) > 0),
  bulb: (p) => typeof p.setSqueeze === 'function',
  pipette: (p) => typeof p.setPlunger === 'function' && typeof p.setFill === 'function' && typeof p.setTip === 'function',
};
export const can = (prop, cap) => !!prop && CAPS[cap](prop);
function need(verb, prop, caps, role) {
  const miss = caps.filter((c) => !can(prop, c));
  if (miss.length) throw new Error(`${verb}: ${role} has no ${miss.join(', ')}`);
}

/* A verb from timed segments: [{ stage, dur, apply(e, k), ease? }] and reset(), which puts every
   channel the segments touch back to its start. A lab with an action no verb covers yet writes one
   with this. Each pose resets every channel to its start, then applies each
   past segment at k = 1 and the current one at k, so a pose depends on u alone. */
export function makeVerb(name, segs, reset, after = null) {   // after(u, stage, seconds) ends every pose
  const dur = segs.reduce((s, g) => s + g.dur, 0);
  const stages = {};
  let t = 0;
  for (const g of segs) {
    g.t0 = t; t += g.dur; g.t1 = t;
    const r = stages[g.stage];
    stages[g.stage] = r ? [r[0], t / dur] : [g.t0 / dur, t / dur];
  }
  const stage = (u) => { const tt = clamp(u) * dur; return (segs.find((g) => tt <= g.t1) || segs[segs.length - 1]).stage; };
  const pose = (u) => {
    const tt = clamp(u) * dur;
    reset();
    for (const g of segs) {
      if (tt < g.t0 && g.t0 > 0) break;
      const k = g.dur ? clamp((tt - g.t0) / g.dur) : 1;
      g.apply((g.ease || Ease.inOut)(k), k);
    }
    after?.(u, stage(u), tt);
  };
  const run = ({ from = 0, to = 1, onPose = null } = {}) => anim(dur * Math.abs(to - from), (e, k) => {
    const u = lerp(from, to, k);
    pose(u); onPose?.(u, stage(u));
  }, Ease.linear);
  /* Pose from a lab's own number x: marks are x at each stage edge, in order (stages + 1 values). */
  const names = Object.keys(stages);
  const along = (x, marks) => {
    let k = 0;
    while (k < names.length - 1 && x > marks[k + 1]) k++;
    const [u0, u1] = stages[names[k]];
    pose(lerp(u0, u1, clamp((x - marks[k]) / (marks[k + 1] - marks[k]))));
  };
  return { name, dur, stages, pose, stage, run, along };
}

/* Object3D pose channel: lerp position (with an arc) and slerp rotation between two poses. */
export const tween = (obj, a, b, arc = 0) => (e) => {
  obj.position.lerpVectors(a.pos, b.pos, e);
  if (arc) obj.position.y += Math.sin(Math.PI * e) * arc;
  obj.quaternion.copy(a.quat).slerp(b.quat, e);
};
export const poseOf = (obj) => ({ pos: obj.position.clone(), quat: obj.quaternion.clone() });

/* ---------- pour ---------- */

/** Pour mL from src (spout, volume) into dst (liquid). Options:
 *   at        world point the spout goes to (default: over dst's rim, on src's side)
 *   above     cm over dst's top for the default `at` (2.6)
 *   axis      tilt axis, world (default: horizontal, square to the spout's lean)
 *   tilt      a fixed pour angle, radians, instead of the one read from the level
 *   arc       cm the carry rises (4)
 *   clear     offset from `at` (parent space) where the spout waits upright, high and back enough
 *             that the body clears every rim; the tip and untip then run between there and `at`
 *   home, to  start and end poses ({ pos, quat }; both default to where src is); back: false
 *             stays upright at the end, for chain()
 *   flow      seconds of pouring (from mL); durs: { approach, tip, untip, return } seconds, to fit a
 *             posed lab's window; stream: props/effects makeStream
 *   onFlow(f) the fraction poured, every pose (for lab state that is not a liquid level)
 * With no mL the levels are left to the lab (onFlow still runs). */
export function pour(src, dst, { mL = null, at = null, above = 2.6, axis = null, tilt = null, arc = 4, clear = null, home = null, to = null, back = true, flow = null, durs = {}, stream = null, onFlow = null, onPose = null } = {}) {
  need('pour', src, ['spout'], 'source');
  if (mL != null) { need('pour', src, ['volume'], 'source'); need('pour', dst, ['volume'], 'target'); }
  const g = src.group, h0 = home || poseOf(g), spout = src.anchors.spout;

  const parentInv = (o) => { o.parent?.updateMatrixWorld(true); return o.parent ? o.parent.matrixWorld.clone().invert() : new THREE.Matrix4(); };
  const toLocal = parentInv(g);
  let target = at ? at.clone() : null;
  if (!target) {
    dst.group.updateMatrixWorld(true);
    const top = dst.group.localToWorld((dst.anchors.top || new THREE.Vector3(0, dst.h || 5, 0)).clone());
    const toward = _v.copy(h0.pos).applyMatrix4(g.parent ? g.parent.matrixWorld : new THREE.Matrix4()).sub(top).setY(0).normalize();
    target = top.add(toward.multiplyScalar(Math.min(1.2, (dst.radius || dst.r || 3) * 0.4))).add(new THREE.Vector3(0, above, 0));
  }
  target.applyMatrix4(toLocal);   // work in src's parent space from here

  const lean = spout.clone().setY(0).applyQuaternion(h0.quat);
  const rim = lean.length() > 0.3;      // spout on the rim (a beaker) vs a central neck (a bottle)
  if (!rim) lean.copy(target).sub(h0.pos).setY(0);
  lean.normalize();
  const ax = axis ? axis.clone().normalize() : new THREE.Vector3().crossVectors(UP, lean).normalize();

  const floorY = (src.anchors.floor || new THREE.Vector3()).y, rs = Math.hypot(spout.x, spout.z);
  const v0 = mL != null ? src.liquid.volume : null, w0 = mL != null ? dst.liquid.volume : null;
  const level = (f) => (mL != null ? src.liquid.levelAt(v0 - mL * f) : src.liquid?.level ?? 0);
  const angleAt = (f) => {
    if (tilt != null) return tilt;
    if (rim) return Math.atan2(spout.y - floorY - level(f), rs) + 0.06;
    return 1.95;   // a neck pours once past horizontal; how far is the lab's call (`tilt`)
  };
  const poseAt = (th, at = target) => pivotPose(spout, at, ax, th, h0.quat);
  const th0 = angleAt(0), th1 = angleAt(1), pre = clear ? 0 : 0.25 * Math.sign(th0 || 1);   // lean in toward the pour
  const wait = clear ? target.clone().add(clear) : null;
  const ready = clear ? poseAt(0, wait) : poseAt(pre); if (!clear) ready.pos.y += 2;
  // the spout's path while it tips: down from the waiting point, or straight onto the pour point
  const tipAt = (th, e) => { if (clear) return poseAt(th, wait.clone().lerp(target, e)); const p = poseAt(th); p.pos.y += 2 * (1 - e); return p; };
  const untipAt = (th, e) => { if (clear) return poseAt(th, target.clone().lerp(wait, e)); const p = poseAt(th); p.pos.y += 3 * e; return p; };
  const secs = flow ?? (mL != null ? clamp(0.8 + mL / 80, 0.8, 2.5) : 1.4);

  const D = { approach: 1.2, tip: 0.6, untip: 0.6, return: 1.1, ...durs };
  let f = 0;   // fraction poured, this pose
  const reset = () => {
    f = 0; g.position.copy(h0.pos); g.quaternion.copy(h0.quat);
    if (mL != null) { src.liquid.setVolume(v0); dst.liquid.setVolume(w0); }
    src.liquid?.setPour(0); stream?.hide();
  };
  const at_ = (p) => { g.position.copy(p.pos); g.quaternion.copy(p.quat); };
  const segs = [
    { stage: 'approach', dur: D.approach, apply: tween(g, h0, ready, arc) },
    { stage: 'tip', dur: D.tip, apply: (e) => { at_(tipAt(lerp(pre, th0, e), e)); src.liquid?.setPour(e); } },
    { stage: 'flow', dur: secs, ease: Ease.linear, apply: (e) => {
      f = e;
      if (mL != null) { src.liquid.setVolume(v0 - mL * e); dst.liquid.setVolume(w0 + mL * e); }
      at_(poseAt(angleAt(e))); src.liquid?.setPour(1);
      if (stream) {
        g.updateMatrixWorld(true);
        const s = g.localToWorld(spout.clone()), y = dst.liquid?.surfaceY ? dst.liquid.surfaceY() : dst.group.position.y;
        if (e > 0 && e < 1) stream.set(s, y, e > 0.92 ? (1 - e) / 0.08 : Math.min(1, e / 0.05)); else stream.hide();
      }
    } },
    { stage: 'untip', dur: D.untip, apply: (e) => { stream?.hide(); at_(untipAt(lerp(th1, 0, e), e)); src.liquid?.setPour(1 - e); } },
  ];
  if (back) {
    segs.push({ stage: 'return', dur: D.return, apply: tween(g, untipAt(0, 1), to || h0, arc) });
  }
  return Object.assign(makeVerb('pour', segs, reset, (u, st, t) => { onFlow?.(f); onPose?.(u, st, t); }), { obj: g });
}

/** The pose that puts spoutLocal on `at`, turned th about axis from q0: a pour's pivot. */
export function pivotPose(spoutLocal, at, axis, th, q0) {
  const q = new THREE.Quaternion().setFromAxisAngle(axis, th).multiply(q0);
  return { pos: at.clone().sub(spoutLocal.clone().applyQuaternion(q)), quat: q };
}

/* ---------- chain ---------- */

/** Verbs played back to back, each starting where the last ended:
 *   chain((start) => pour(bottle, a, { home: start, back: false, clear }),
 *         (start) => pour(bottle, b, { home: start, to: shelf, clear }))
 * Each maker gets the moved object's pose at the end of the verb before (null for the first),
 * built after that verb is posed at 1, so levels and positions carry over. One pose(u) over the
 * whole, stages named 'i.stage'. `obj` is what moves (default: the first verb's source). */
export function chain(...makers) {
  const parts = [];
  let obj = null;
  for (const make of makers) {
    if (parts.length) parts[parts.length - 1].pose(1);
    const v = make(obj ? poseOf(obj) : null);
    obj = obj || v.obj;
    parts.push(v);
  }
  for (let i = parts.length - 1; i >= 0; i--) parts[i].pose(0);
  const dur = parts.reduce((s, v) => s + v.dur, 0);
  const starts = []; let t = 0;
  for (const v of parts) { starts.push(t / dur); t += v.dur; }
  const stages = {};
  parts.forEach((v, i) => { for (const [k, [a, b]] of Object.entries(v.stages)) stages[`${i}.${k}`] = [starts[i] + a * v.dur / dur, starts[i] + b * v.dur / dur]; });
  const which = (u) => { let i = parts.length - 1; while (i > 0 && clamp(u) < starts[i]) i--; return i; };
  const local = (u, i) => clamp((clamp(u) - starts[i]) * dur / parts[i].dur);
  /* Later verbs first at 0 (their targets back to empty), then earlier ones at 1, then the current. */
  const pose = (u) => {
    const i = which(u);
    for (let k = parts.length - 1; k > i; k--) parts[k].pose(0);
    for (let k = 0; k < i; k++) parts[k].pose(1);
    parts[i].pose(local(u, i));
  };
  const stage = (u) => { const i = which(u); return `${i}.${parts[i].stage(local(u, i))}`; };
  const names = Object.keys(stages);
  const along = (x, marks) => {
    let k = 0;
    while (k < names.length - 1 && x > marks[k + 1]) k++;
    const [u0, u1] = stages[names[k]];
    pose(lerp(u0, u1, clamp((x - marks[k]) / (marks[k + 1] - marks[k]))));
  };
  const run = ({ from = 0, to = 1, onPose = null } = {}) => anim(dur * Math.abs(to - from), (e, k) => {
    const u = lerp(from, to, k);
    pose(u); onPose?.(u, stage(u));
  }, Ease.linear);
  return { name: 'chain', parts, dur, stages, pose, stage, run, along };
}

/* ---------- drops: a squeeze bulb (dropper, transfer pipette, nozzle bottle) ---------- */

/** Drops from a squeezed tip onto one or more points, optionally drawing first. Capability: a
 *  squeeze (tool.setSqueeze, or `squeeze`); the fill is the lab's call (`fill`), since a stem in cm
 *  and a pipe in 0..1 are different props. Options:
 *   move      the Object3D that moves (tool.group); tip: its tip, local (tool.anchors.tip)
 *   lift      { parent, up }: re-parent move to parent (keeping its world pose) and lift it up cm
 *             first; it goes back in its own parent, where it began, at the end (a dropper's bottle)
 *   quat      how it is held while dropping (default: as it starts)
 *   draw      { above, into }: world points for the tip; it dips, squeezes and releases to fill
 *   at        [{ at, toY, n }] or one: the tip's release point (world), the surface's world y
 *             (number or function, read each pose) and drops there (n, default 1)
 *   above     cm over each point to arrive at before lowering to it (0: arrive at it)
 *   charge    how full it is when the drops start, if it does not draw (0..1); idle: how full
 *             before it starts (default charge), for a dropper that fills as it leaves its bottle
 *   fill(f)   0..1 of a full draw; squeeze(k) 0..1; material: the drop's; ripple: its ring's radius, cm
 *   onDrops(c) per point, drops landed so far, each ramping 0 → 1 over `land` s after it lands
 *   hop(d)    [seconds, arc] for the move between points d cm apart (default: as the first move)
 *   onPoint(i) the point it is moving to or dropping on, -1 before and after
 *   rest      where it ends ({ pos, quat }, default where it started; false stays put after rising
 *             `above`) · arc (3) · pulse: { squeeze, gap } s
 * The drops and their ripples run on the verb's clock, so they overlap the next squeeze and still
 * pose from u alone. Positions are in move's parent space, or lift.parent's; neither should carry a
 * transform (hands.js's rule). */
export function drops(tool, { move = tool.group, tip = tool.anchors.tip, lift = null, quat = null, draw = null, at, above = 0,
  charge = 1, idle = null, fill = null, squeeze = null, ripple = 2.2, material, onDrops = null, rest = null, arc = 3, land = 0.3,
  pulse = { squeeze: 0.14, gap: 0.2 }, fall = 0.38, hop = null, onPoint = null } = {}) {
  need('drops', tool, squeeze ? [] : ['bulb'], 'tool');
  squeeze = squeeze || ((k) => tool.setSqueeze(k));
  const pts = (Array.isArray(at) ? at : [at]).map((p) => (p.isVector3 ? { at: p } : p));
  const own = move.parent, local0 = poseOf(move);
  const space = lift ? lift.parent : own;
  // where it starts, in the space it moves in
  move.updateMatrixWorld(true); space.updateMatrixWorld(true);
  const m = space.matrixWorld.clone().invert().multiply(move.matrixWorld), h0 = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
  m.decompose(h0.pos, h0.quat, new THREE.Vector3());
  const q = quat ? quat.clone() : h0.quat.clone();
  const byTip = (p, qq = q) => ({ pos: p.clone().sub(tip.clone().applyQuaternion(qq)), quat: qq });

  const segs = [], rel = [];   // rel: { t, pt, from, y } a drop leaves the tip at time t
  let cur = h0, t = 0, r = draw ? 0 : charge;
  const total = pts.reduce((a, p) => a + (p.n || 1), 0);
  const push = (sg) => { segs.push(sg); t += sg.dur; };
  const go = (stage, b, dur, a = 0) => { push({ stage, dur, apply: tween(move, cur, b, a) }); cur = b; };
  const D = draw ? 1 : charge, per = D / total;

  if (lift) go('lift', { pos: h0.pos.clone().add(new THREE.Vector3(0, lift.up, 0)), quat: h0.quat }, 0.5);
  if (draw) {
    go('draw', byTip(draw.above, cur.quat), 0.7, arc);
    go('draw', byTip(draw.into, cur.quat), 0.35);
    push({ stage: 'draw', dur: 0.4, apply: (e, k) => { squeeze(Math.sin(Math.PI * k)); fill?.(e); } });
    go('draw', byTip(draw.above, cur.quat), 0.35);
  }
  const pt0 = [];
  pts.forEach((p, i) => {
    const over = p.at.clone().add(new THREE.Vector3(0, above, 0));
    pt0.push(t);
    const [d, a] = i && hop ? hop(byTip(over).pos.distanceTo(cur.pos)) : [above ? 0.7 : 0.9, arc];
    go('move', byTip(over), d, a);
    if (above) go('move', byTip(p.at), 0.3);
    for (let k = 0; k < (p.n || 1); k++) {
      const r0 = r; r -= per;
      rel.push({ t: t + pulse.squeeze / 2, pt: i, from: p.at.clone(), toY: p.toY });
      push({ stage: 'drops', dur: pulse.squeeze, ease: Ease.linear, apply: (e, kk) => { squeeze(Math.sin(Math.PI * kk)); fill?.(lerp(r0, r0 - per, kk)); } });
      push({ stage: 'drops', dur: pulse.gap, apply: () => {} });
    }
  });
  const tail = Math.max(0, ...rel.map((d) => d.t + fall + land)) - t;   // let the last drop land
  if (rest === false && !pts.length) { /* a draw alone ends where it rose to */ } else if (rest === false) {
    go('rest', { pos: cur.pos.clone().add(new THREE.Vector3(0, Math.max(above, 1.2), 0)), quat: cur.quat }, Math.max(0.3, tail));
  } else if (lift) {
    push({ stage: 'rest', dur: Math.max(0.4, tail), apply: () => {} });
    go('rest', { pos: h0.pos.clone().add(new THREE.Vector3(0, lift.up, 0)), quat: h0.quat }, 0.9, arc);
    go('rest', rest || h0, 0.5);
  } else {
    go('rest', rest || h0, Math.max(0.8, tail), arc);
  }

  const dropsM = rel.map(() => { const d = new THREE.Mesh(DROP, material); d.visible = false; space.add(d); return d; });
  const rings = (ripple > 0 ? rel : []).map(() => {
    const g = new THREE.Mesh(RING, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }));
    g.userData.noSketch = true; g.rotation.x = -Math.PI / 2; g.renderOrder = 6; g.visible = false; space.add(g); return g;
  });
  const yOf = (d) => (typeof d.toY === 'function' ? d.toY() : d.toY);
  const reset = () => {
    if (lift && move.parent !== own) own.add(move);
    if (lift) { move.position.copy(local0.pos); move.quaternion.copy(local0.quat); }
    else { move.position.copy(h0.pos); move.quaternion.copy(h0.quat); }
    squeeze(0); fill?.(draw ? 0 : idle ?? charge);
    dropsM.forEach((d) => { d.visible = false; }); rings.forEach((g) => { g.visible = false; });
  };
  if (lift) segs[0].apply = ((a) => (e, k) => { if (move.parent !== space) space.attach(move); if (!draw) fill?.(charge); a(e, k); })(segs[0].apply);
  const after = (u, st, tt) => {
    const c = pts.map(() => 0);
    rel.forEach((d, i) => {
      const k = (tt - d.t) / fall, y = yOf(d);
      const dm = dropsM[i], rg = rings[i] || null;
      dm.visible = k >= 0 && k < 1;
      if (dm.visible) { const e = Ease.in(k); dm.position.set(d.from.x, lerp(d.from.y, y, e), d.from.z); dm.scale.set(1, 1 + 0.5 * e, 1); }
      const kr = (tt - d.t - fall) / 0.8;
      if (rg) rg.visible = kr >= 0 && kr < 1;
      if (rg?.visible) { const e = Ease.out(kr); rg.position.set(d.from.x, y + 0.01, d.from.z); rg.scale.setScalar(0.15 + ripple * e); rg.material.opacity = 0.8 * (1 - e); }
      c[d.pt] += clamp((tt - d.t - fall) / land);
    });
    onDrops?.(c);
    if (onPoint) { let k = -1; while (k + 1 < pt0.length && tt >= pt0[k + 1]) k++; onPoint(u >= 1 ? -1 : k); }
    // back in its own parent at the very end, so the scene graph is as it began
    if (lift && u >= 1 && move.parent !== own) own.attach(move);
  };
  return Object.assign(makeVerb('drops', segs, reset, after), { obj: move, dispose() { [...dropsM, ...rings].forEach((x) => { x.parent?.remove(x); }); rings.forEach((g) => g.material.dispose()); } });
}
const DROP = new THREE.SphereGeometry(0.17, 14, 10);
const RING = new THREE.RingGeometry(0.9, 1, 48);

/* ---------- pipette ---------- */

/** One micropipette transfer: fresh tip, draw the set volume, dispense, eject, hang it back.
 *   tip:      { at (the tip's point, world), onSeat(seated) }                    optional
 *   from:     { above, into, color, onDraw(e) }      world points for the pipette's point
 *   to:       { above, into, onDispense(e) }
 *   eject:    { parent, over, floor, within }       the tip drops into a bin and stays  optional
 *   rest:     world point to return to (default: where it started)  · restArc (2)
 * Positions are in the pipette's parent space, which should have no transform (hands.js's rule). */
export function pipette(pip, { tip = null, from, to, eject = null, rest = null, restArc = 2, onPose = null } = {}) {
  need('pipette', pip, ['pipette'], 'tool');
  const g = pip.group, h0 = poseOf(g), had = pip.hasTip, fill0 = pip.fill || 0, q = h0.quat;
  const P = (pos) => ({ pos: pos.clone(), quat: q });
  const at = (pos) => g.position.copy(pos);
  const segs = [];
  let cur = P(h0.pos.clone());
  const go = (stage, pos, dur, arc = 0) => { const a = cur, b = P(pos); segs.push({ stage, dur, apply: tween(g, a, b, arc) }); cur = b; };
  const step = (stage, dur, apply, ease) => segs.push({ stage, dur, apply, ease });

  if (tip) {
    const lift = tip.at.clone().add(new THREE.Vector3(0, 3.5, 0));
    go('tip', lift, 0.8, 3); go('tip', tip.at, 0.25);
    step('tip', 0, () => { pip.setTip(true); tip.onSeat?.(true); });
    go('tip', lift.clone().add(new THREE.Vector3(0, 0.5, 0)), 0.25);
  }
  go('draw', from.above, 0.6, 2);
  step('draw', 0.2, (e) => pip.setPlunger(0.75 * e));
  go('draw', from.into, 0.3);
  step('draw', 0.4, (e) => { pip.setPlunger(0.75 * (1 - e)); pip.setFill(e, from.color); from.onDraw?.(e); });
  go('draw', from.above, 0.3);
  go('dispense', to.above, 0.8, 2); go('dispense', to.into, 0.3);
  step('dispense', 0.6, (e) => { pip.setPlunger(0.75 * e); pip.setFill(1 - e); to.onDispense?.(e); });
  step('dispense', 0.15, (e) => pip.setPlunger(0.75 + 0.25 * e));
  go('dispense', to.above, 0.3);
  step('dispense', 0.2, (e) => pip.setPlunger(1 - e));

  let loose = null;
  if (eject) {
    loose = pip.tip.clone(); loose.visible = false; eject.parent.add(loose);
    const plan = dropPlan(eject.floor, eject.within == null ? {} : { within: eject.within, len: pip.tipLen, tip: [0.7, 1.0] });
    go('eject', eject.over, 0.7, 2);
    step('eject', 0.15, (e) => pip.setEject?.(e));
    const from0 = eject.over.clone();
    step('eject', 0.45, (e) => {
      pip.setTip(false); pip.setEject?.(Math.max(0, 1 - e / 0.55));
      loose.visible = true; loose.position.copy(from0); loose.rotation.set(0, 0, 0);
      plan.pose(loose, from0, e);
    }, Ease.in);
  }
  if (rest !== false) go('rest', rest || h0.pos, 0.7, restArc);

  const reset = () => {
    at(h0.pos); g.quaternion.copy(q);
    pip.setTip(had); pip.setPlunger(0); pip.setEject?.(0); pip.setFill(fill0);
    from.onDraw?.(0); to.onDispense?.(0); tip?.onSeat?.(false);
    if (loose) loose.visible = false;
  };
  return Object.assign(makeVerb('pipette', segs, reset, onPose), { obj: g });
}

/* Where a dropped object lands: its scatter and tip-over drawn once (core/random.js), so the
   pose is a function of e. Same placement rule as hands.js dropIn. */
export function dropPlan(floor, { spread = 0.9, tip = [1.1, 1.5], within, len = 0 } = {}) {
  const rz = rand(tip[0], tip[1]), ry = rand(0, Math.PI * 2);
  let x = floor.x + rand(-spread, spread), z = floor.z + rand(-spread, spread);
  if (within != null) {
    const reach = len * Math.sin(rz), dx = -Math.cos(ry) * reach, dz = Math.sin(ry) * reach;
    const room = Math.max(0, within - reach / 2) * rand(), sa = rand(0, Math.PI * 2);
    x = floor.x - dx / 2 + Math.cos(sa) * room; z = floor.z - dz / 2 + Math.sin(sa) * room;
  }
  return {
    pose(obj, from, e) {
      obj.position.set(lerp(from.x, x, e), lerp(from.y, floor.y, e), lerp(from.z, z, e));
      obj.rotation.set(0, ry, rz * e);
    },
  };
}
