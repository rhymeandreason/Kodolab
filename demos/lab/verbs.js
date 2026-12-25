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
 * Verbs: pour · pipette (micropipette) · drops (anything squeezed) · move · spin · transfer · attach · release · discard · lid ·
 * stir · dip · lapse (a time-lapse) · play (a prop's own clip) · run (a device operated with settings) · bore (a cork borer through a specimen, the core pushed
 * out) · cut (a blade trims a piece to length) · align (a ruler laid against what it measures) · scoop (powder from a
 * jar into a vessel) · read and record (no motion: a beat on a display, a value written down) · mix (shake, invert,
 * swirl, flick a container) · fit (a stopper into a neck, film over a mouth) · label (a marker writes on a prop), and
 * chain() for one prop through several. makeVerb writes a lab's own.
 *
 * A verb that poses a second prop besides its own (bore carries the core it cuts) gives it in v.sides
 * ([{ obj, pose(u), stages, dur }]), so a runner that keeps one chain of acts per prop poses each
 * from its own chain.
 *
 * Clips are a v2 prop's own motions (props/behaviours.js): a bag's squish, a bottle's open. play() runs one;
 * pour plays its source's open and close when asked (open: true; spec.js asks). A verb that plays a clip says
 * so in v.plays ([{ prop, clip, over: [u0, u1] }]), so a runner that replays prop state can replay it too.
 *
 * Capabilities are what a verb reads off a prop, checked before it builds (can()):
 *   pours    anchors.spout (a lip) or anchors.neck  pour from it
 *   volume   liquid with a wall profile (levelAt)  amounts in mL
 *   liquid   liquid                                receive a pour
 *   opens    setOpen(k), open                       lid
 *   pipette  setPlunger, setFill, setTip           micropipette (props/micropipette.js)
 *   bulb     setSqueeze                            drops: a dropper, transfer pipette, nozzle bottle
 *   clips    clips[name] (a v2 prop)               play
 *   scale    scale: { zero, axis, face }           align (a ruler)
 *   scoops   heap, setFill, capacity               scoop
 *   marks    ink, anchors.tip                      label: a marker
 *   labels   state.label, anchors.label            label: takes writing (props/behaviours.js labelled)
 *   stopper  seatY(r), number                      fit: a rubber stopper, seated in a neck of inner radius r
 *   film     sealer: { kind, color, opacity }      fit: stretched over a mouth (parafilm, tape)
 *   balloon  stretches: { kind, min, max, sleeve } fit: pulled down over a mouth of that outer radius
 * Amounts are real units (mL; a pipette's own set volume). A pour's tilt comes from the source's
 * liquid level: the angle at which the surface reaches the spout, so it tips further as it empties. */
import * as THREE from 'three';
import { clamp, lerp, smooth, Ease } from './core/math.js';
import { anim } from './core/tween.js';
import { rand } from './core/random.js';
import { runOf } from './thermal.js';

const UP = new THREE.Vector3(0, 1, 0);
const _v = new THREE.Vector3();

const CAPS = {
  pours: (p) => !!(p.anchors && (p.anchors.spout || p.anchors.neck)),
  liquid: (p) => !!p.liquid,
  volume: (p) => !!(p.liquid && p.liquid.levelAt && p.liquid.volumeAt(1e3) > 0),
  bulb: (p) => typeof p.setSqueeze === 'function',
  opens: (p) => typeof p.setOpen === 'function',
  pipette: (p) => typeof p.setPlunger === 'function' && typeof p.setFill === 'function' && typeof p.setTip === 'function',
  clips: (p) => !!(p.clips && p.set),
  scale: (p) => !!(p.scale && p.scale.axis),
  scoops: (p) => !!p.heap && typeof p.setFill === 'function' && p.capacity > 0,
  marks: (p) => typeof p.ink === 'string' && !!p.anchors?.tip,
  labels: (p) => !!(p.state && 'label' in p.state && p.anchors?.label),
  stopper: (p) => typeof p.seatY === 'function' && typeof p.number === 'number',
  film: (p) => !!(p.sealer && p.sealer.kind),
  balloon: (p) => !!(p.stretches && p.stretches.sleeve > 0),
};
export const can = (prop, cap) => !!prop && CAPS[cap](prop);
function need(verb, prop, caps, role) {
  const miss = caps.filter((c) => !can(prop, c));
  if (miss.length) throw new Error(`${verb}: ${role} has no ${miss.join(', ')}`);
}

/* A verb from timed segments: [{ stage, dur, apply(e, k), ease?, with? }] and reset(), which puts
   every channel the segments touch back to its start. A lab with an action no verb covers yet writes
   one with this. Each pose resets every channel, then applies each segment that has started (k = 1
   once it is past), so a pose depends on u alone. A segment with `with: true` runs alongside the one
   before it (from that segment's start plus `delay` s, or from `at` s into the verb) and adds
   nothing to the clock: a lift while the bulb
   fills, a fade while the rod circles. */
export function makeVerb(name, segs, reset, after = null) {   // after(u, stage, seconds) ends every pose
  const stages = {};
  let t = 0, prev = 0, end = 0;
  for (const g of segs) {
    if (g.with) { g.t0 = g.at ?? prev + (g.delay || 0); g.t1 = g.t0 + g.dur; end = Math.max(end, g.t1); continue; }
    prev = g.t0 = t; t += g.dur; g.t1 = t;
  }
  const dur = Math.max(t, end) || 1e-6;
  for (const g of segs) {
    if (g.with) continue;
    const r = stages[g.stage];
    stages[g.stage] = r ? [r[0], g.t1 / dur] : [g.t0 / dur, g.t1 / dur];
  }
  const main = segs.filter((g) => !g.with);
  const stage = (u) => { const tt = clamp(u) * dur; return (main.find((g) => tt <= g.t1) || main[main.length - 1]).stage; };
  const pose = (u) => {
    const tt = clamp(u) * dur;
    reset();
    for (const g of segs) {
      if (tt < g.t0 && g.t0 > 0) continue;
      const k = g.dur ? clamp((tt - g.t0) / g.dur) : 1;
      g.apply((g.ease || Ease.inOut)(k), k);
    }
    after?.(u, stage(u), tt);
  };
  /* run resolves when the main clock ends; a `with` segment that outlasts it (a clump settling)
     keeps posing alone, with no reset, so the next verb can start on the same props meanwhile. */
  const mainU = t / dur, tails = segs.filter((g) => g.with && g.t1 > t);
  const run = ({ from = 0, to = 1, onPose = null } = {}) => {
    if (!tails.length || from > to) return anim(dur * Math.abs(to - from), (e, k) => { const u = lerp(from, to, k); pose(u); onPose?.(u, stage(u)); }, Ease.linear);
    let main = true, done;
    const out = new Promise((r) => { done = r; });
    anim(dur * (to - from), (e, k) => {
      const u = lerp(from, to, k);
      if (main) { pose(u); onPose?.(u, stage(u)); if (u >= Math.min(to, mainU)) { main = false; done(); } return; }
      const tt = u * dur;
      for (const g of tails) if (tt >= g.t0) { const kk = clamp((tt - g.t0) / g.dur); g.apply((g.ease || Ease.inOut)(kk), kk); }
    }, Ease.linear).then(done);
    return out;
  };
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
 *   at        world point the spout goes to (default: over dst's mouth, anchors.mouth or its top,
 *             a little toward src)
 *   above     cm over dst's top for the default `at` (2.6)
 *   axis      tilt axis, world (default: horizontal, square to the spout's lean)
 *   tilt      a fixed pour angle, radians, instead of the one read from the level
 *   arc       cm the carry rises (4)
 *   clear     offset from `at` (parent space) where the spout waits upright, high and back enough
 *             that the body clears every rim; the tip and untip then run between there and `at`
 *             (clearEase shapes that descent). A zero `clear` pins the spout on `at` as it tips
 *   home, to  start and end poses ({ pos, quat }; both default to where src is); back: false
 *             stays upright at the end, for chain()
 *   flow      seconds of pouring (from mL); durs: { approach, tip, untip, return } seconds, to fit a
 *             posed lab's window
 *   lead, trail  seconds the liquid runs before the tip ends and after the untip starts: it
 *             reaches the lip before the source is fully over, and the last of it follows the untip
 *             (with mL: a third of the tip and a fifth of the untip; without, 0)
 *   flowEase  how the amount runs across that time (linear; Ease.inOut from a source that
 *             inflates, a soft bag that starts slowly and folds up as it empties)
 *   levels    false leaves the levels to a caller that sums every transfer (spec.js's ledger);
 *             v.transfers still says what moves and when
 *   onFlow(f) the fraction poured, every pose (for lab state that is not a liquid level)
 *   nozzle    a source with anchors.nozzle (a wash bottle's delivery tube) turns to face dst, tips
 *             only `tilt` (0.4) and is squeezed (clips.squish) while it flows; it never opens
 *   open      true: an openable source (clips.open, closed) plays its open clip as it lifts and its
 *             close as it lands. Off by default: the labs that hide a cap by hand keep doing so.
 *             close: false leaves it open at the end (a chain of pours: spec.js), true closes an
 *             open source as it lands; default, it closes only what it opened
 * Effects, timed by the pour. v.fx(seconds, time) draws them for that many seconds into the verb
 * (pose draws them too; a runner that sets levels after posing calls fx again, and every frame):
 *   stream    props/effects makeStream, from the spout to dst's surface while the liquid runs;
 *             width: its thickness, cm (with mL: from the flow rate; else 0.17); fade: seconds it
 *             thickens and thins over (with mL 0.25; else a quick linear ramp at each end)
 *   bubbles   { mesh: makeBubbles, at: [a, b, c, d] }: rising through the poured layer, up across
 *             a..b and down across c..d, seconds from the flow's start (default [0.6, 2, 5.4, 7.5]),
 *             so they outlast the verb when fx is called past its end
 * With no mL the levels are left to the lab (onFlow still runs). */
export function pour(src, dst, { mL = null, at = null, above = 2.6, axis = null, tilt = null, arc = 4, clear = null, clearEase = (e) => e, home = null, to = null, back = true, flow = null, durs = {}, lead = null, trail = null, flowEase = null, levels = true, stream = null, width = null, fade = null, bubbles = null, open = false, close = null, onFlow = null, onPose = null } = {}) {
  need('pour', src, ['pours'], 'source');
  if (mL != null) { need('pour', src, ['volume'], 'source'); need('pour', dst, ['volume'], 'target'); }
  const g = src.group, h0 = home || poseOf(g), nozzle = src.anchors.nozzle || null, neck = !nozzle && !!src.anchors.neck;
  const spout = nozzle || (neck ? src.anchors.neck : src.anchors.spout);

  const parentInv = (o) => { o.parent?.updateMatrixWorld(true); return o.parent ? o.parent.matrixWorld.clone().invert() : new THREE.Matrix4(); };
  const toLocal = parentInv(g);
  let target = at ? at.clone() : null;
  if (!target) {
    dst.group.updateMatrixWorld(true);
    const top = dst.group.localToWorld(mouthOf(dst).clone());
    const toward = _v.copy(h0.pos).applyMatrix4(g.parent ? g.parent.matrixWorld : new THREE.Matrix4()).sub(top).setY(0).normalize();
    target = top.add(toward.multiplyScalar(Math.min(1.2, (dst.radius ?? 3) * 0.4))).add(new THREE.Vector3(0, above, 0));
  }
  target.applyMatrix4(toLocal);   // work in src's parent space from here

  let q0 = h0.quat;   // the upright pose it tips from: a nozzle is first turned about vertical to face dst
  if (nozzle) {
    const a = spout.clone().applyQuaternion(h0.quat), b = target.clone().sub(h0.pos);
    q0 = new THREE.Quaternion().setFromAxisAngle(UP, Math.atan2(a.z * b.x - a.x * b.z, a.x * b.x + a.z * b.z)).multiply(h0.quat);
  }
  const lean = spout.clone().setY(0).applyQuaternion(q0);
  const rim = !neck;      // a lip on the rim (a beaker) vs a central neck (a bottle)
  if (!rim) lean.copy(target).sub(h0.pos).setY(0);
  lean.normalize();
  const ax = axis ? axis.clone().normalize() : new THREE.Vector3().crossVectors(UP, lean).normalize();

  const floorY = (src.anchors.floor || new THREE.Vector3()).y, rs = Math.hypot(spout.x, spout.z);
  const v0 = mL != null ? src.liquid.volume : null, w0 = mL != null ? dst.liquid.volume : null;
  const level = (f) => (mL != null ? src.liquid.levelAt(v0 - mL * f) : src.liquid?.level ?? 0);
  const soft = src.behaviours?.includes('inflates');   // a bag: no rigid lip to read a level against
  const angleAt = (f) => {
    if (tilt != null) return tilt;
    if (nozzle) return 0.4;   // the tube's tip is already bent down; squeezing does the rest
    if (soft) return 1.85;   // held up by its far edge and tipped past horizontal
    if (rim) return Math.atan2(spout.y - floorY - level(f), rs) + 0.06;
    return 1.95;   // a neck pours once past horizontal; how far is the lab's call (`tilt`)
  };
  const poseAt = (th, at = target) => pivotPose(spout, at, ax, th, q0);
  const th0 = angleAt(0), th1 = angleAt(1), pre = clear ? 0 : 0.25 * Math.sign(th0 || 1);   // lean in toward the pour
  /* the source's box corners in its own space, and the lowest any of them sits at a pose: what
     keeps a tall bottle's body out of the target */
  g.updateMatrixWorld(true);
  const inv = g.matrixWorld.clone().invert(), wb = new THREE.Box3().setFromObject(g), corners = [];
  for (const x of [wb.min.x, wb.max.x]) for (const y of [wb.min.y, wb.max.y]) for (const z of [wb.min.z, wb.max.z]) corners.push(new THREE.Vector3(x, y, z).applyMatrix4(inv));
  const lowAt = (p) => Math.min(...corners.map((c) => c.clone().applyQuaternion(p.quat).add(p.pos).y));
  dst.group.updateMatrixWorld(true);
  const dstBox = new THREE.Box3().setFromObject(dst.group).applyMatrix4(toLocal);
  /** Whether the source at pose p sits over the target, so its base must clear the rim. */
  const over = (p) => { const b = new THREE.Box3().setFromPoints(corners.map((c) => c.clone().applyQuaternion(p.quat).add(p.pos))); return b.max.x > dstBox.min.x && b.min.x < dstBox.max.x && b.max.z > dstBox.min.z && b.min.z < dstBox.max.z; };
  const rimY = Math.max(...[dst.anchors.top, mouthOf(dst)].filter(Boolean).map((a) => dst.group.localToWorld(a.clone()).applyMatrix4(toLocal).y));
  if (!at && mL != null) {   // a measured pour with no point given: high enough that the tipped source clears the target's rim
    const low = Math.min(lowAt(poseAt(th0)), lowAt(poseAt(th1)));
    if (low < rimY + 1) target.y += rimY + 1 - low;
  }
  // how far above the pour point the near-upright source waits, so its base clears the rim before it tips
  const lift = clear || at || !over(poseAt(pre)) ? 2 : Math.max(2, rimY + 1 - lowAt(poseAt(pre)));
  const wait = clear ? target.clone().add(clear) : null;
  const ready = clear ? poseAt(0, wait) : poseAt(pre); if (!clear) ready.pos.y += lift;
  // the spout's path while it tips: down from the waiting point, or straight onto the pour point
  const tipAt = (th, e) => { if (clear) return poseAt(th, wait.clone().lerp(target, clearEase(e))); const p = poseAt(th); p.pos.y += lift * (1 - e); return p; };
  const untipAt = (th, e) => { if (clear) return poseAt(th, target.clone().lerp(wait, 1 - clearEase(1 - e))); const p = poseAt(th); p.pos.y += Math.max(3, lift) * e; return p; };
  const secs = flow ?? (mL != null ? clamp(0.8 + mL / 80, 0.8, 2.5) : 1.4);

  const D = { approach: 1.2, tip: 0.6, untip: 0.6, return: 1.1, ...durs };
  /* A measured pour times its own liquid: it reaches the lip a third of the way through the tip,
     the last of it follows the untip, the stream swells and thins over a quarter second, a soft
     source (inflates) starts slowly and folds up as it empties, and the stream is as thick as the
     flow rate makes it (cross-section ∝ mL/s at a fixed fall speed). Unmeasured pours keep the old
     plain defaults. */
  const measured = mL != null;
  lead ??= measured ? 0.35 * D.tip : 0;
  trail ??= measured ? 0.2 * D.untip : 0;
  fade ??= measured ? 0.25 : null;
  flowEase ??= measured && src.behaviours?.includes('inflates') ? Ease.inOut : Ease.linear;
  width ??= measured ? clamp(0.035 * Math.sqrt(mL / secs), 0.08, 0.4) : 0.17;
  // the liquid runs across [a, b] s of the verb: the flow stage, widened by lead and trail
  const f0 = D.approach + D.tip, a = f0 - lead, b = f0 + secs + trail;
  const kAt = (tt) => clamp((tt - a) / (b - a)), amount = (tt) => flowEase(kAt(tt));
  const setPour = (k) => { if (!nozzle) src.liquid?.setPour(k); };   // a nozzle draws from the floor through its dip tube
  const reset = () => {
    g.position.copy(h0.pos); g.quaternion.copy(h0.quat);
    setPour(0);
  };
  const at_ = (p) => { g.position.copy(p.pos); g.quaternion.copy(p.quat); };
  const segs = [
    { stage: 'approach', dur: D.approach, apply: tween(g, h0, ready, arc) },
    { stage: 'tip', dur: D.tip, apply: (e) => { at_(tipAt(lerp(pre, th0, e), e)); setPour(e); } },
    { stage: 'flow', dur: secs, ease: Ease.linear, apply: (e) => { at_(poseAt(angleAt(e))); setPour(1); } },
    { stage: 'untip', dur: D.untip, apply: (e) => { at_(untipAt(lerp(th1, 0, e), e)); setPour(1 - e); } },
  ];
  if (back) {
    segs.push({ stage: 'return', dur: D.return, apply: tween(g, untipAt(0, 1), to || h0, arc) });
  }
  const bub = bubbles ? (bubbles.at || [0.6, 2, 5.4, 7.5]).map((d) => f0 + d) : null;
  let last = 0;
  const fx = (tt = last, time = 0) => {
    if (stream) {
      const e = kAt(tt);
      const k = fade == null ? (e > 0 && e < 1 ? (e > 0.92 ? (1 - e) / 0.08 : Math.min(1, e / 0.05)) : 0) : winIn(tt, a, a + fade, b - fade, b);
      g.updateMatrixWorld(true);
      const s = g.localToWorld(spout.clone()), y = dst.liquid?.surfaceY ? dst.liquid.surfaceY() : dst.group.position.y;
      if (k * width < 0.01 || s.y <= y) stream.hide(); else stream.set(s, y, (k * width) / 0.17);
    }
    if (bubbles) {
      const l = dst.liquid, p = dst.group.getWorldPosition(_v);
      bubbles.mesh.set(winIn(tt, ...bub), time, p.x, p.z, l.yAt(l.base) + 0.3, l.surfaceY() - 0.15);
    }
  };
  // the cap comes off while it is carried over, and goes back on as it is set down
  const shut = open && !nozzle && src.clips?.open && (src.state?.open ?? 0) < 1;
  const opens = open && !nozzle && src.clips?.open && (shut || close) ? { s0: { ...src.state }, open: shut, close: close ?? true, d: Math.min(durOf(src.clips.open), D.approach), e: Math.min(durOf(src.clips.close), D.return || D.untip) } : null;
  const squish = nozzle && src.clips?.squish ? { n: 0.5, strength: 0.8 } : null;   // one press held across the flow
  const stopper = open && dst.closure && dst.setClosure ? dst.closure : null;   // a stoppered flask poured into is unstoppered first, and stays open
  const v = makeVerb('pour', segs, reset, (u, st, t) => {
    last = t;
    if (stopper) dst.setClosure(u > 0 ? null : stopper);
    const f = amount(t);
    if (mL != null && levels) { src.liquid.setVolume(v0 - mL * f); dst.liquid.setVolume(w0 + mL * f); }
    if (opens) {
      const s1 = opens.open ? { ...opens.s0, ...src.clips.open.at(1, opens.s0) } : opens.s0, e0 = v.dur - opens.e;
      if (opens.close && t >= e0) src.set(src.clips.close.at(clamp((t - e0) / opens.e), s1));
      else if (opens.open) src.set(src.clips.open.at(clamp(t / opens.d), opens.s0));
    }
    if (squish) src.set(src.clips.squish.at(kAt(t), src.state, squish));
    fx(t, performance.now() / 1000);
    onFlow?.(f); onPose?.(u, st, t);
  });
  v.transfers = [{ from: src.liquid, into: dst.liquid, mL, k: (u) => amount(clamp(u) * v.dur), raw: (u) => kAt(clamp(u) * v.dur), over: [a / v.dur, b / v.dur], ease: flowEase }];
  v.plays = opens ? [...(opens.open ? [{ prop: src, clip: 'open', over: [0, opens.d / v.dur] }] : []), ...(opens.close ? [{ prop: src, clip: 'close', over: [1 - opens.e / v.dur, 1] }] : [])] : [];
  if (squish) v.plays.push({ prop: src, clip: 'squish', over: [a / v.dur, b / v.dur], opts: squish });
  return Object.assign(v, { obj: g, fx });
}

/** Where things go into a receiver: anchors.mouth, else its top. */
export const mouthOf = (p) => p.anchors.mouth || p.anchors.top;

/** Up across [a, b] and down across [c, d], eased: an effect's window. */
const winIn = (t, a, b, c, d) => Ease.inOut(clamp((t - a) / (b - a))) * (1 - Ease.inOut(clamp((t - c) / (d - c))));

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

/* ---------- move, spin, discard, lid, stir, dip, lapse ---------- */

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const obj3 = (p) => (p.isObject3D ? p : p.group);
const asPose = (p, q) => (p.isVector3 ? { pos: p.clone(), quat: q.clone() } : { pos: p.pos.clone(), quat: (p.quat || q).clone() });

/** Carry obj (a prop or an Object3D) to `to` (a point, or { pos, quat }). clear (cm): lift
 *  straight up, carry level, lower straight down, so it leaves and enters a container over its wall;
 *  otherwise an arc `arc` cm high, eased by `ease`. swing: radians it tips about `swingAxis` (its
 *  own, default z) at the top of the arc, back level as it lands. Positions in obj's parent space,
 *  or in `carry`'s (an Object3D) when given: obj leaves its parent for carry once u > 0 (picked up
 *  off what it rested on), and at u = 1 goes into `into` (what it is set on or in), its world pose
 *  kept, so it rides that from then on. At u = 0 it is back in its own parent where it started.
 *  `to` may be a function returning either, read on every pose: a target that moves (a bag that
 *  tips with the berry in it). */
export function move(obj, to, { dur = 1.4, clear = 0, arc = 0, ease = Ease.inOut, swing = 0, swingAxis = V(0, 0, 1), home = null, carry = null, into = null, onPose = null } = {}) {
  const g = obj3(obj), own = g.parent, local0 = poseOf(g), qs = new THREE.Quaternion();
  const space = carry || own, away = space !== own, s0 = g.scale.clone(), hs = s0.clone();
  let h0 = home || local0;
  if (away) {   // where it starts, in carry's space
    g.updateWorldMatrix(true, false); space.updateWorldMatrix(true, false);
    const m = space.matrixWorld.clone().invert().multiply(g.matrixWorld), at = { pos: V(0, 0, 0), quat: new THREE.Quaternion() };
    m.decompose(at.pos, at.quat, hs);
    if (!home) h0 = at;
  }
  const fixed = typeof to === 'function' ? null : asPose(to, h0.quat);
  const end = () => fixed || asPose(to(), h0.quat);
  const carried = (e, k) => tween(g, h0, end(), arc)(e, k);
  const seg = clear
    ? { stage: 'move', dur, ease: Ease.linear, apply: (e, k) => {
      const b = end(), top = Math.max(h0.pos.y, b.pos.y) + clear, hh = smooth(clamp((k - 0.25) / 0.5));
      g.position.x = lerp(h0.pos.x, b.pos.x, hh); g.position.z = lerp(h0.pos.z, b.pos.z, hh);
      g.position.y = k < 0.5 ? lerp(h0.pos.y, top, smooth(clamp(k / 0.3))) : lerp(top, b.pos.y, smooth(clamp((k - 0.7) / 0.3)));
      g.quaternion.copy(h0.quat).slerp(b.quat, hh);
    } }
    : { stage: 'move', dur, ease, apply: (e, k) => { carried(e, k); if (swing) g.quaternion.multiply(qs.setFromAxisAngle(swingAxis, Math.sin(Math.PI * e) * swing)); } };
  const reset = () => { if (g.parent !== space) space.add(g); g.position.copy(h0.pos); g.quaternion.copy(h0.quat); if (away || into) g.scale.copy(hs); };
  const settle = (u, st, t) => {
    if (away && u <= 0) { own.add(g); g.position.copy(local0.pos); g.quaternion.copy(local0.quat); g.scale.copy(s0); }
    else if (into && into !== space && u >= 1) into.attach(g);
    onPose?.(u, st, t);
  };
  return Object.assign(makeVerb('move', [seg], reset, settle), { obj: g });
}

/** Spin obj `turns` times about a world axis (default up) through its own origin, where it is: a
 *  skewer twirled to wind up DNA, a tube rolled between the palms. ease defaults to linear, a
 *  steady turn. */
export function spin(obj, { turns = 1, axis = UP, dur = 1.2, ease = Ease.linear, pivot = null, home = null, onPose = null } = {}) {
  const g = obj3(obj), h0 = home || poseOf(g), q = new THREE.Quaternion();
  // pivot: a point in g's parent space it turns about (its middle), else its own origin
  const arm = pivot ? h0.pos.clone().sub(pivot) : null;
  const seg = { stage: 'spin', dur, ease, apply: (e) => {
    q.setFromAxisAngle(axis, e * turns * Math.PI * 2);
    g.quaternion.copy(q).multiply(h0.quat);
    if (arm) g.position.copy(pivot).add(arm.clone().applyQuaternion(q));
  } };
  const reset = () => { g.position.copy(h0.pos); g.quaternion.copy(h0.quat); };
  return Object.assign(makeVerb('spin', [seg], reset, onPose), { obj: g });
}

/** mL moving from one liquid to another with nothing carried: a filter dripping through, juice
 *  running out of a mashed berry, liquid soaking away. from and into are props with a `liquid`, a
 *  liquid itself, or null: a source or sink off the bench (the berry, waste). over: [u0, u1], the
 *  part of the verb it runs across (a runner shares another verb's flow this way); ease shapes it.
 *  levels: false leaves the levels to a caller that sums every transfer, as pour's does.
 *  dur: seconds (1, or with mL 1 + mL/8, up to 5).
 *  drips: { mesh: makeDrips, rate }: drops falling from from's anchors.stem (or tip, or origin)
 *  to into's surface while it runs. */
export function transfer(from, into, { mL, dur = null, ease = Ease.linear, over = [0, 1], levels = true, drips = null, onFlow = null, onPose = null } = {}) {
  const liq = (p) => (p ? p.liquid || (p.setVolume ? p : null) : null);
  const src = liq(from), dst = liq(into);
  dur ??= mL > 0 ? clamp(1 + mL / 8, 1, 5) : 1;   // a filter's drip: longer for more
  const v0 = src?.volume ?? 0, w0 = dst?.volume ?? 0;
  const kOf = (u) => ease(clamp((clamp(u) - over[0]) / (over[1] - over[0])));
  let k = 0, last = 0;
  const reset = () => { k = 0; };
  const drop = from && (from.anchors?.stem || from.anchors?.tip || V(0, 0, 0));
  const fx = (tt = last, time = 0) => {
    if (!drips) return;
    const u = tt / v.dur;
    if (!(u > over[0] && u < over[1])) { drips.mesh.set(false); return; }
    const g = obj3(from);
    g.updateMatrixWorld(true);
    drips.mesh.set(true, time, g.localToWorld(drop.clone()), dst ? dst.surfaceY() : 0, drips.rate);
  };
  const v = makeVerb('transfer', [{ stage: 'flow', dur, ease: Ease.linear, apply: (e) => { k = kOf(e); } }], reset, (u, st, t) => {
    last = t;
    if (levels) { src?.setVolume(v0 - mL * k); dst?.setVolume(w0 + mL * k); }
    fx(t, performance.now() / 1000);
    onFlow?.(k); onPose?.(u, st, t);
  });
  v.transfers = [{ from: src, into: dst, mL, k: kOf, raw: (u) => clamp((clamp(u) - over[0]) / (over[1] - over[0])), over }];
  return Object.assign(v, { fx });
}

/** Hold obj at a point on host (a prop or an Object3D) once u > 0: obj is re-parented to host at
 *  `at` (host-local; default host.anchors.tip), turned as host is, so it rides every later move and
 *  turn of host's. At u = 0 it is back in its own parent where it started, so a scrub either way
 *  takes it on and off. turn: a quaternion it holds at, host-local (default none). */
export function attach(obj, host, { at = null, turn = null, grip = null, dur = 0.01, onPose = null } = {}) {
  const g = obj3(obj), h = obj3(host), own = g.parent, h0 = poseOf(g);
  const q = turn ? turn.clone() : new THREE.Quaternion();
  // grip: the point of obj (its own space) held at the anchor, else its origin
  const p = (at || host.anchors?.tip || V(0, 0, 0)).clone().sub(grip ? grip.clone().applyQuaternion(q) : V(0, 0, 0));
  /* a held carry (dur over 0.2 s): from where it stands, in the host's space, onto the anchor */
  let from = null;
  if (dur > 0.2) { g.updateWorldMatrix(true, false); h.updateWorldMatrix(true, false); from = toPose(h.matrixWorld.clone().invert().multiply(g.matrixWorld)); }
  const at01 = (u) => { const k = from ? smooth(clamp(u)) : 1; return from ? { pos: from.pos.clone().lerp(p, k).add(V(0, 4 * Math.sin(Math.PI * k), 0)), quat: from.quat.clone().slerp(q, k) } : { pos: p, quat: q }; };   // a hop on the way
  let uNow = 1;
  const hold = () => { if (g.parent !== h) h.add(g); const s = at01(uNow); g.position.copy(s.pos); g.quaternion.copy(s.quat); };
  const release = () => { if (g.parent !== own) own.add(g); g.position.copy(h0.pos); g.quaternion.copy(h0.quat); };
  const pose = (u) => { uNow = u; if (u > 0) hold(); else release(); onPose?.(u, 'hold', clamp(u) * dur); };
  const run = ({ from: u0 = 0, to = 1, onPose: cb = null } = {}) => anim(dur * Math.abs(to - u0), (e, k) => { const u = lerp(u0, to, k); pose(u); cb?.(u, 'hold'); }, Ease.linear);
  return { name: 'attach', dur, stages: { hold: [0, 1] }, pose, stage: () => 'hold', run, along: (x, m) => pose(clamp((x - m[0]) / (m[1] - m[0]))), obj: g };
}

/** Let go of obj where it is (after attach, or off anything it rides): once u > 0 it is in `into`
 *  (an Object3D; default the bench, the top of its tree below the scene), at the pose it had when
 *  the verb was built, so it stays put while what held it moves on. At u = 0 it is left to the
 *  verbs before it, which put it back on its holder. */
export function release(obj, { into = null, dur = 0.01, onPose = null } = {}) {
  const g = obj3(obj);
  let bench = g;
  while (bench.parent && bench.parent.parent) bench = bench.parent;
  const space = into || bench, at = { pos: V(0, 0, 0), quat: new THREE.Quaternion() }, sc = V(1, 1, 1);
  g.updateWorldMatrix(true, false); space.updateWorldMatrix(true, false);
  space.matrixWorld.clone().invert().multiply(g.matrixWorld).decompose(at.pos, at.quat, sc);
  const let_ = () => { if (g.parent !== space) space.add(g); g.position.copy(at.pos); g.quaternion.copy(at.quat); g.scale.copy(sc); };
  const pose = (u) => { if (u > 0) let_(); onPose?.(u, 'release', clamp(u) * dur); };
  const run = ({ from = 0, to = 1, onPose: cb = null } = {}) => anim(dur * Math.abs(to - from), (e, k) => { const u = lerp(from, to, k); pose(u); cb?.(u, 'release'); }, Ease.linear);
  return { name: 'release', dur, stages: { release: [0, 1] }, pose, stage: () => 'release', run, along: (x, m) => pose(clamp((x - m[0]) / (m[1] - m[0]))), obj: g };
}

/** Into a bin: carry obj over it, then let go. It falls to `floor`, scattered and tipped over, and
 *  stays (dropPlan's rule; within + len keep a long thing inside the bin's floor). `end` ({ pos,
 *  quat }) replaces the fall's landing with a pose of the lab's own (a stick leaning on the wall).
 *  parent: re-parent to it first, keeping the world pose (a stick taken from its cup). */
export function discard(obj, { over, floor, within, len = 0, body, spread, tip, end = null, arc = 2, parent = null, home = null, onPose = null } = {}) {
  const g = obj3(obj), own = g.parent, local0 = poseOf(g);
  const space = parent || own;
  g.updateMatrixWorld(true); space.updateMatrixWorld(true);
  const m = space.matrixWorld.clone().invert().multiply(g.matrixWorld), h0 = home || { pos: V(0, 0, 0), quat: new THREE.Quaternion() };
  if (!home) m.decompose(h0.pos, h0.quat, V(0, 0, 0));
  const above = { pos: over.clone(), quat: h0.quat.clone() };
  const plan = end ? null : dropPlan(floor, { within, len, ...(body ? { body } : {}), ...(spread != null ? { spread } : {}), ...(tip ? { tip } : {}) });
  const segs = [
    { stage: 'carry', dur: 0.8, apply: (e, k) => { if (g.parent !== space) space.attach(g); tween(g, h0, above, arc)(e, k); } },
    { stage: 'drop', dur: 0.45, ease: Ease.in, apply: (e) => {
      if (end) { g.position.lerpVectors(over, end.pos, e); g.quaternion.copy(h0.quat).slerp(end.quat, e); return; }
      g.position.lerpVectors(over, plan.land.pos, e); g.quaternion.copy(h0.quat).slerp(plan.land.quat, e);
    } },
  ];
  const reset = () => {
    if (g.parent !== own) own.add(g);
    if (parent) { g.position.copy(local0.pos); g.quaternion.copy(local0.quat); } else { g.position.copy(h0.pos); g.quaternion.copy(h0.quat); }
  };
  return Object.assign(makeVerb('discard', segs, reset, onPose), { obj: g });
}

/** Open (open: true) or close a cap or lid: prop.setOpen(k), from where prop.open says it is; or, with `to` (a point in the cap's parent space), carries
 *  prop.cap there on an arc: set aside beside the bottle to open, back onto its seat to close. aside: a loose cap with no
 *  `to` is set down beside the vessel and put back on its seat to close, lifted clear of the rim both ways (generated labs). */
export function lid(prop, { open = true, dur = 0.4, to = null, arc = 2, aside = false, onPose = null } = {}) {
  let seg, reset;
  if (aside && prop.cap && !to) {   // a loose cap: off and set down beside the vessel, or back onto its seat
    const c = prop.cap;
    c.userData.seat ??= poseOf(c);
    if (open) {
      const b = new THREE.Box3().setFromObject(prop.group), side = (b.max.x - b.min.x) / 2 + 2;
      to = prop.group.worldToLocal(prop.group.localToWorld(new THREE.Vector3()).add(V(side, 0, 1)));
      to.y = c.geometry?.boundingBox ? -c.geometry.boundingBox.min.y : 0.4;
    } else if (c.position.distanceTo(c.userData.seat.pos) > 0.05) to = c.userData.seat.pos.clone();
  }
  if (to) {
    if (!prop.cap) throw new Error('lid: prop has no cap to carry');
    const c = prop.cap, h0 = poseOf(c), b = { pos: to.clone(), quat: h0.quat };
    // aside: up off the rim, across, then down, never through the vessel's wall
    const top = Math.max(h0.pos.y, b.pos.y) + arc;
    seg = !aside ? { stage: open ? 'open' : 'close', dur, apply: tween(c, h0, b, arc) } : { stage: open ? 'open' : 'close', dur: Math.max(dur, 0.8), ease: Ease.linear, apply: (e, k) => {
      const hh = smooth(clamp((k - 0.25) / 0.5));
      c.position.x = lerp(h0.pos.x, b.pos.x, hh); c.position.z = lerp(h0.pos.z, b.pos.z, hh);
      c.position.y = k < 0.5 ? lerp(h0.pos.y, top, smooth(clamp(k / 0.3))) : lerp(top, b.pos.y, smooth(clamp((k - 0.7) / 0.3)));
    } };
    reset = () => { c.position.copy(h0.pos); c.quaternion.copy(h0.quat); };
  } else {
    if (typeof prop.setOpen !== 'function') throw new Error('lid: prop has no setOpen or cap');
    const set = (k) => prop.setOpen(k), a = prop.open ?? (open ? 0 : 1);
    seg = { stage: open ? 'open' : 'close', dur, apply: (e) => set(lerp(a, open ? 1 : 0, e)) };
    reset = () => set(a);
  }
  return makeVerb('lid', [seg], reset, onPose);
}

/** Stir: rod (a prop or an Object3D, origin at its tip) down into a vessel, circling `turns` times
 *  at r cm around `at` (the tip's centre, world), then up and home. lean: radians the rod tilts.
 *  onStir(k) is the stirring's progress, 0..1 (cloud clears, colour mixes). back: false leaves it
 *  raised over the vessel, for chain() into discard() or the next vessel; origin: where it goes
 *  home to instead of where it started (where a chain of stirs began). */
export function stir(rod, { at, r = 1.3, turns = 3, dur = 2.2, above = 11, lean = 0.16, wobble = 0, dip = 0, back = true, origin = null, arc = 2, home = null, onStir = null, onPose = null } = {}) {
  const g = obj3(rod), h0 = home || poseOf(g), ql = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, lean));
  const start = at.clone().add(V(r, 0, 0)), high = { pos: start.clone().add(V(0, above, 0)), quat: ql };
  const low = { pos: start.clone(), quat: ql };
  // where the circle ends, so the lift leaves from there with no jump
  const aEnd = turns * Math.PI * 2;
  const endP = V(at.x + Math.cos(aEnd) * r, at.y, at.z + Math.sin(aEnd) * r);
  const endQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(aEnd) * wobble, 0, lean - Math.cos(aEnd) * wobble));
  const top = endP.clone().add(V(0, above, 0));
  let k0 = 0;
  const segs = [
    { stage: 'approach', dur: 0.9, apply: tween(g, h0, high, arc) },
    { stage: 'approach', dur: 0.5, apply: tween(g, high, low) },
    { stage: 'stir', dur, ease: Ease.linear, apply: (e, k) => {
      k0 = k;
      const a = k * turns * Math.PI * 2, rr = r * (1 - dip * Math.sin(k * Math.PI));
      g.position.set(at.x + Math.cos(a) * rr, at.y, at.z + Math.sin(a) * rr);
      g.quaternion.setFromEuler(new THREE.Euler(Math.sin(a) * wobble, 0, lean - Math.cos(a) * wobble));
    } },
    { stage: 'lift', dur: 0.45, apply: (e) => { g.position.lerpVectors(endP, top, e); g.quaternion.copy(endQ).slerp(ql, e); } },
  ];
  if (back) segs.push({ stage: 'return', dur: 1.0, apply: tween(g, { pos: top, quat: ql }, origin || h0, 3) });
  const reset = () => { k0 = 0; g.position.copy(h0.pos); g.quaternion.copy(h0.quat); };
  return Object.assign(makeVerb('stir', segs, reset, (u, st, t) => { onStir?.(k0); onPose?.(u, st, t); }), { obj: g });
}

/** Dip: tool (origin at its tip) to `above` at, down to at, a beat there (`hold` s; wiggle cm
 *  side to side), and back up. onDip(k) runs through the hold: a loop picking up a colony, forceps
 *  wetting a disk, a scoop filling. back: false stays raised (chain the next move). */
export function dip(tool, { at, above = 2.5, hold = 0.35, wiggle = 0, quat = null, arc = 3, back = false, home = null, onDip = null, onPose = null } = {}) {
  const g = obj3(tool), h0 = home || poseOf(g), q = quat ? quat.clone() : h0.quat.clone();
  const hi = { pos: at.clone().add(V(0, above, 0)), quat: q }, lo = { pos: at.clone(), quat: q };
  let k0 = 0;
  const segs = [
    { stage: 'approach', dur: 0.75, apply: tween(g, h0, hi, arc) },
    { stage: 'dip', dur: 0.25, apply: tween(g, hi, lo) },
    { stage: 'dip', dur: hold, apply: (e, k) => { k0 = e; g.position.copy(at); g.position.x += Math.sin(k * Math.PI) * wiggle; } },
    { stage: 'rise', dur: 0.25, apply: tween(g, lo, hi) },
  ];
  if (back) segs.push({ stage: 'return', dur: 0.8, apply: tween(g, hi, h0, arc) });
  const reset = () => { k0 = 0; g.position.copy(h0.pos); g.quaternion.copy(h0.quat); };
  return Object.assign(makeVerb('dip', segs, reset, (u, st, t) => { onDip?.(k0); onPose?.(u, st, t); }), { obj: g });
}

/** Play a v2 prop's clip (props/behaviours.js): play(bag, { clip: 'squish', n: 6 }). dur: seconds
 *  (default the clip's own for these options); the rest are the clip's options. It starts from the
 *  prop's state when built, and its stages are the clip's. */
export function play(prop, { clip, dur = null, onPose = null, ...opts } = {}) {
  need('play', prop, ['clips'], 'prop');
  const c = prop.clips[clip];
  if (!c) throw new Error(`play: no clip '${clip}' (it has ${Object.keys(prop.clips).join(', ') || 'none'})`);
  const s0 = { ...prop.state }, D = dur ?? durOf(c, opts);
  const segs = Object.entries(c.stages).map(([stage, [u0, u1]]) => ({ stage, dur: (u1 - u0) * D, ease: Ease.linear, apply: () => {} }));
  const v = makeVerb('play', segs, () => {}, (u, st, t) => { prop.set(c.at(clamp(u), s0, opts)); onPose?.(u, st, t); });
  return Object.assign(v, { obj: prop.group, plays: [{ prop, clip, over: [0, 1], opts }] });
}
const durOf = (clip, opts = {}) => (typeof clip.dur === 'function' ? clip.dur(opts) : clip.dur);

/** Operate a device with settings: run(bath, { to: 37 }), run(lamp, { on: false }). The device's
 *  capability (heats, lights; thermal.js RUN) says which of its clips that is, played as play() does. */
export function run(prop, { to = null, on = null, onPose = null } = {}) {
  const r = runOf(prop.caps, { to, on });
  if (!r) throw new Error(`run: '${prop.group?.userData?.prop ?? 'prop'}' is no device (heats, lights)`);
  return play(prop, { clip: r.clip, ...(r.opts || {}), onPose });
}

/* ---------- bore and cut: tools that take a piece out of a specimen ---------- */

const _s1 = new THREE.Vector3(1, 1, 1);
const toPose = (m) => { const pos = V(0, 0, 0), quat = new THREE.Quaternion(); m.decompose(pos, quat, V(0, 0, 0)); return { pos, quat }; };
const matOf = (p) => new THREE.Matrix4().compose(p.pos, p.quat, _s1);
const lerpPose = (a, b, e, arc = 0) => {
  const pos = V(0, 0, 0).lerpVectors(a.pos, b.pos, e);
  if (arc) pos.y += Math.sin(Math.PI * e) * arc;
  return { pos, quat: a.quat.clone().slerp(b.quat, e) };
};
/* Where a core sits inside a borer, in the borer's space: its axis on the tube's, its leading end at
   the cutting edge plus s (negative s: pushed out past the edge). A core lies along its own +x with
   its origin under the end that entered first, so its +x runs up the tube. */
const coreInBorer = (r, s) => new THREE.Matrix4().compose(V(r, 0.04 + s, 0), new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI / 2), _s1);

/** A cork borer (tool: tube along +y from its cutting edge at the origin, inner radius ri) pushed
 *  down into target with a twist, drawn back out, carried to `to`, the core pushed out there, and
 *  back where it began. Positions are in carry's space (spec.js passes the bench root: world).
 *   at       entry point on the target's surface (default: target.sites, the next unused one)
 *   depth    cm it bores (default the site's, else 4): the core's length
 *   core     the prop that becomes the core: hidden until the borer reaches depth, carried up inside
 *            the tube, laid at `to` lying along its +x (to's quat turns it), then rests on `onto`
 *   to       where the core is pushed out ({ pos, quat } or a point; default beside the target)
 *   turns    twists while it cuts (1.5)
 *  Plays target's clip `bore` ({ at: local entry, r, depth }: the hole) as it cuts and core's `bore`
 *  ({ length, diameter }) as it reaches depth. The core's pose is v.sides[0]. */
export function bore(tool, target, { at = null, depth = null, core = null, to = null, onto = null, turns = 1.5, clear = 3, back = true, origin = null, carry = null, onPose = null } = {}) {
  const g = obj3(tool), own = g.parent, local0 = poseOf(g), space = carry || own, away = space !== own;
  g.updateWorldMatrix(true, false); space.updateWorldMatrix(true, false);
  const h0 = away ? toPose(space.matrixWorld.clone().invert().multiply(g.matrixWorld)) : local0, h1 = origin || h0;   // origin: where a chain of bores began
  let site = null;
  if (!at && target.sites?.length) { target._bores = (target._bores || 0) + 1; site = target.sites[Math.min(target._bores, target.sites.length) - 1]; }
  target.group.updateWorldMatrix(true, false);
  const entry = at ? (at.isVector3 ? at.clone() : V(...at)) : target.group.localToWorld((site ? site.at : target.anchors.top || V(0, 0, 0)).clone());
  const D = depth ?? site?.depth ?? 4, ri = tool.ri ?? 0.4, ro = tool.ro ?? ri + 0.05;
  const above = { pos: entry.clone().add(V(0, clear, 0)), quat: new THREE.Quaternion() };
  const bottom = entry.clone().add(V(0, -D, 0));
  const twist = (k) => new THREE.Quaternion().setFromAxisAngle(UP, k * turns * Math.PI * 2);
  let fin;
  if (to) fin = asPose(to, new THREE.Quaternion());
  else { const b = new THREE.Box3().setFromObject(target.group); fin = { pos: V(b.max.x + 1.5, b.min.y, entry.z), quat: new THREE.Quaternion() }; }
  const out = toPose(matOf(fin).multiply(coreInBorer(ri, -(D + 0.15)).invert()));
  // back: false leaves the borer over where the core came out, for the next bore to start from
  const segs = [['approach', 1.2], ['push', 1.6], ['withdraw', 0.9], ['carry', 1.3], ['eject', 1.0], ...(back ? [['return', 1.2]] : [])];
  const T0 = {};
  let acc = 0;
  for (const [n, d] of segs) { T0[n] = [acc, acc + d]; acc += d; }
  const dur = acc;
  const kOf = (n, t) => clamp((t - T0[n][0]) / (T0[n][1] - T0[n][0]));
  /** The borer's pose in space at t seconds in. */
  const borerAt = (t) => {
    if (t <= T0.approach[1]) return lerpPose(h0, above, Ease.inOut(kOf('approach', t)), 2);
    if (t <= T0.push[1]) { const e = kOf('push', t); return { pos: V(0, 0, 0).lerpVectors(above.pos, bottom, Ease.inOut(e)), quat: twist(e) }; }
    if (t <= T0.withdraw[1]) return { pos: V(0, 0, 0).lerpVectors(bottom, above.pos, Ease.inOut(kOf('withdraw', t))), quat: twist(1) };
    if (t <= T0.carry[1]) return lerpPose({ pos: above.pos, quat: twist(1) }, out, Ease.inOut(kOf('carry', t)), 2);
    if (t <= T0.eject[1] || !back) return out;
    return lerpPose(out, h1, Ease.inOut(kOf('return', t)), 2);
  };
  const placeTool = (u) => {
    if (away && (u <= 0 || (u >= 1 && back && !origin))) { if (g.parent !== own) own.add(g); g.position.copy(local0.pos); g.quaternion.copy(local0.quat); return; }
    if (g.parent !== space) space.add(g);
    const p = borerAt(clamp(u) * dur);
    g.position.copy(p.pos); g.quaternion.copy(p.quat);
  };
  const uOf = (t) => t / dur;
  const v = makeVerb('bore', segs.map(([stage, d]) => ({ stage, dur: d, ease: Ease.linear, apply: () => {} })), () => {}, (u, st, t) => { placeTool(u); onPose?.(u, st, t); });
  const plays = [];
  if (target.clips?.bore) plays.push({ prop: target, clip: 'bore', over: [uOf(T0.push[0] + 0.25), uOf(T0.push[1])], opts: { at: target.group.worldToLocal(entry.clone()).toArray(), r: ro, depth: D } });
  const sides = [];
  if (core) {
    const cg = obj3(core), cown = cg.parent, c0 = poseOf(cg), dest = onto || space;
    if (core.clips?.bore) plays.push({ prop: core, clip: 'bore', over: [uOf(T0.push[1] - 0.02), uOf(T0.push[1])], opts: { length: D, diameter: 2 * ri } });
    const m = new THREE.Matrix4(), inv = new THREE.Matrix4();
    const pose = (u) => {
      const t = clamp(u) * dur;
      if (t < T0.push[1]) { if (cg.parent !== cown) cown.add(cg); cg.position.copy(c0.pos); cg.quaternion.copy(c0.quat); cg.visible = false; return; }
      cg.visible = true;
      space.updateWorldMatrix(true, false);
      if (t < T0.eject[1]) {
        const s = t <= T0.eject[0] ? 0 : -(D + 0.15) * Ease.inOut(kOf('eject', t));
        m.copy(space.matrixWorld).multiply(matOf(borerAt(t))).multiply(coreInBorer(ri, s));
      } else m.copy(space.matrixWorld).multiply(matOf(fin));
      const host = t < T0.eject[1] ? space : dest;
      if (cg.parent !== host) host.add(cg);
      host.updateWorldMatrix(true, false);
      const p = toPose(inv.copy(host.matrixWorld).invert().multiply(m));
      cg.position.copy(p.pos); cg.quaternion.copy(p.quat);
    };
    sides.push({ name: 'bore', obj: cg, dur, stages: v.stages, pose });
  }
  return Object.assign(v, { obj: g, plays, sides });
}

/** A blade (tool: anchors.tip on its edge, the edge facing its local -x and the flat of the blade
 *  ±y, as the scalpel lies) brought down square across obj, a piece lying along its own +x from its
 *  origin (a core), `length` cm from that origin: it slices down to what the piece rests on, lifts
 *  and goes back. tilt: radians the handle rises. Plays obj's clip `cut` ({ length }) as the blade
 *  reaches the bottom. Positions in carry's space (spec.js: world). */
export function cut(tool, obj, { length = 3, tilt = 0.5, clear = 2.5, back = true, origin = null, carry = null, onPose = null } = {}) {
  const g = obj3(tool), own = g.parent, local0 = poseOf(g), space = carry || own, away = space !== own;
  g.updateWorldMatrix(true, false); space.updateWorldMatrix(true, false);
  const h0 = away ? toPose(space.matrixWorld.clone().invert().multiply(g.matrixWorld)) : local0, h1 = origin || h0;   // origin: where a chain of cuts began
  const og = obj3(obj);
  og.updateWorldMatrix(true, false);
  const d = obj.state?.diameter ?? 1;
  const toSpace = space.matrixWorld.clone().invert();
  const at = og.localToWorld(V(length, 0, 0)).applyMatrix4(toSpace);
  const axis = V(1, 0, 0).transformDirection(og.matrixWorld);
  axis.y = 0;
  if (axis.lengthSq() < 1e-6) axis.set(1, 0, 0);
  axis.normalize();
  // the spine side (local +x) up, so the edge faces down, and the flat of the blade square to the piece
  const quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(UP.clone(), axis, V(0, 0, 0).crossVectors(UP, axis)))
    .multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -tilt));
  const tip = tool.anchors?.tip || V(0, 0, 0);
  const placed = (p) => ({ pos: p.clone().sub(tip.clone().applyQuaternion(quat)), quat });
  const high = placed(at.clone().add(V(0, d + clear, 0))), low = placed(at.clone().add(V(0, 0.03, 0)));
  // scissors (setOpen) open as they arrive and close through the slice; a blade just presses down
  const jaw = typeof tool.setOpen === 'function' ? (k) => tool.setOpen(k) : () => {};
  const segs = [
    { stage: 'approach', dur: 1.1, apply: (e) => { tween(g, h0, high, 2)(e); jaw(clamp((e - 0.5) / 0.5)); } },
    { stage: 'slice', dur: 0.8, apply: (e) => { tween(g, high, low)(e); jaw(1 - e); } },
    { stage: 'lift', dur: 0.5, apply: (e) => { tween(g, low, high)(e); jaw(0); } },
    ...(back ? [{ stage: 'return', dur: 1.1, apply: (e) => tween(g, high, h1, 2)(e) }] : []),   // back: false stays raised over the cut, for the next
  ];
  /* the trimmed-off piece stays where it fell, a little off the cut end, rather than vanishing */
  const L0 = obj.state?.length, skinMat = og.getObjectByProperty?.('isMesh', true)?.material;
  let offcut = null;
  if (L0 > length + 0.05 && skinMat) {
    const piece = L0 - length;
    offcut = new THREE.Mesh(new THREE.CylinderGeometry(d / 2, d / 2, piece, 20).rotateZ(Math.PI / 2), skinMat);
    offcut.position.copy(og.localToWorld(V(length + piece / 2 + 0.5, d / 2, 0)).applyMatrix4(toSpace));
    offcut.quaternion.copy(og.getWorldQuaternion(new THREE.Quaternion())).premultiply(new THREE.Quaternion().setFromRotationMatrix(toSpace));
    offcut.visible = false; offcut.userData.noHL = true;
    space.add(offcut);
  }
  const reset = () => { if (g.parent !== space) space.add(g); g.position.copy(h0.pos); g.quaternion.copy(h0.quat); jaw(0); if (offcut) offcut.visible = false; };
  let s0 = 0, s1 = 1;
  const settle = (u, st, t) => {
    if (away && (u <= 0 || (u >= 1 && back && !origin))) { if (g.parent !== own) own.add(g); g.position.copy(local0.pos); g.quaternion.copy(local0.quat); }
    if (offcut) offcut.visible = u >= s1;
    onPose?.(u, st, t);
  };
  const v = makeVerb('cut', segs, reset, settle);
  [s0, s1] = v.stages.slice;
  const plays = obj.clips?.cut ? [{ prop: obj, clip: 'cut', over: [lerp(s0, s1, 0.6), s1], opts: { length } }] : [];
  return Object.assign(v, { obj: g, plays, dispose: () => { if (offcut) { offcut.removeFromParent(); offcut.geometry.dispose(); } } });
}

/* ---------- align, scoop, read, record: measuring ---------- */

/** A scale tool (tool.scale: a ruler) laid against what it measures: carried from where it is,
 *  turned on the way, set down `back` cm off and a little above, then slid in square to its edge so
 *  its zero mark lands on the zero point, and left there. to: the end pose ({ pos, quat } in carry's
 *  space, or a function giving one or null, read on every pose: spec.js works it out from the
 *  measured prop's pose and state at the act's end, lab/measure.js alignPose). */
export function align(tool, { to, back = 1.2, arc = 3, carry = null, onPose = null } = {}) {
  const g = obj3(tool), own = g.parent, local0 = poseOf(g), space = carry || own, away = space !== own;
  g.updateWorldMatrix(true, false); space.updateWorldMatrix(true, false);
  const h0 = away ? toPose(space.matrixWorld.clone().invert().multiply(g.matrixWorld)) : local0;
  const end = () => (typeof to === 'function' ? to() : to) || h0;
  const s = tool.scale || { axis: [1, 0, 0], face: [0, 1, 0] };
  const edge = V(...s.axis).cross(V(...s.face)).normalize();
  const off = () => { const e = end(); return { pos: e.pos.clone().addScaledVector(edge.clone().applyQuaternion(e.quat), -back).add(V(0, 0.4, 0)), quat: e.quat }; };
  const place = (p) => { g.position.copy(p.pos); g.quaternion.copy(p.quat); };
  const segs = [
    { stage: 'approach', dur: 1.3, apply: (e) => place(lerpPose(h0, off(), e, arc)) },
    { stage: 'align', dur: 0.7, apply: (e) => place(lerpPose(off(), end(), e)) },
  ];
  const reset = () => { if (g.parent !== space) space.add(g); place(h0); };
  const settle = (u, st, t) => {
    if (away && u <= 0) { if (g.parent !== own) own.add(g); g.position.copy(local0.pos); g.quaternion.copy(local0.quat); }
    onPose?.(u, st, t);
  };
  return Object.assign(makeVerb('align', segs, reset, settle), { obj: g });
}

/** A scoop (tool: lying along +x, its bowl at anchors.tip, setFill) into a jar of powder, out with a
 *  heap (fill: 0..1 of its capacity, color: the powder's, raw), carried level over into's mouth,
 *  rolled over so the powder falls in, tapped twice, rolled back and home. tilt: radians the handle
 *  rises while it digs, to clear the jar's rim. Positions in carry's space (spec.js: world).
 *  back: false stays over into's mouth (the next scoop starts from there); origin: where it goes home
 *  to instead (where a chain of scoops began).
 *  v.powder.over: [u0, u1], the stretch the powder leaves the bowl, for a runner that moves contents. */
export function scoop(tool, from, into, { fill = 1, color = null, tilt = 0.8, back = true, origin = null, carry = null, onPose = null } = {}) {
  const g = obj3(tool), own = g.parent, local0 = poseOf(g), space = carry || own, away = space !== own;
  g.updateWorldMatrix(true, false); space.updateWorldMatrix(true, false);
  const h0 = away ? toPose(space.matrixWorld.clone().invert().multiply(g.matrixWorld)) : local0, h1 = origin || h0;
  const toSpace = space.matrixWorld.clone().invert();
  const at = (p, a) => { p.group.updateWorldMatrix(true, false); return p.group.localToWorld(a.clone()).applyMatrix4(toSpace); };
  const tip = tool.anchors?.tip || V(0, 0, 0);
  const top = at(from, from.anchors.top || from.anchors.mouth), surf = at(from, from.anchors.powder || from.anchors.floor || from.anchors.top);
  const mouth = at(into, mouthOf(into));
  /* the handle (the scoop's +x from its tip) points away from the receiver while it digs and away
     from the jar while it pours, so it never swings through either */
  const yaw0 = new THREE.Quaternion().setFromAxisAngle(UP, new THREE.Euler().setFromQuaternion(h0.quat, 'YXZ').y);
  const yawFrom = (a, b) => { const d = a.clone().sub(b).setY(0); return d.lengthSq() > 1e-6 ? new THREE.Quaternion().setFromAxisAngle(UP, Math.atan2(-d.z, d.x)) : yaw0; };
  const yawDig = yawFrom(top, mouth), yawPour = yawFrom(mouth, top);
  const turn = (yaw, ax, a) => yaw.clone().multiply(new THREE.Quaternion().setFromAxisAngle(ax, a));
  const dig = turn(yawDig, V(0, 0, 1), tilt), over = turn(yawPour, V(1, 0, 0), 1.9);
  const byTip = (p, q) => ({ pos: p.clone().sub(tip.clone().applyQuaternion(q)), quat: q });
  const above = byTip(top.clone().add(V(0, 2.5, 0)), dig), down = byTip(surf.clone().add(V(0, -0.35, 0)), dig);
  const scooped = byTip(surf.clone().add(V(-0.6, 0.1, 0).applyQuaternion(yawDig)), turn(yawDig, V(0, 0, 1), tilt * 0.6));
  const lifted = byTip(top.clone().add(V(0, 3, 0)), yawDig), hover = byTip(mouth.clone().add(V(0, 3, 0)), yawPour);
  const low = byTip(mouth.clone().add(V(0, 1.6, 0)), yawPour), tipped = byTip(mouth.clone().add(V(0, 1.6, 0)), over);
  const place = (p) => { g.position.copy(p.pos); g.quaternion.copy(p.quat); };
  let heap = 0;
  const segs = [
    { stage: 'approach', dur: 1.0, apply: (e) => place(lerpPose(h0, above, e, 3)) },
    { stage: 'dig', dur: 0.45, apply: (e) => place(lerpPose(above, down, e)) },
    { stage: 'dig', dur: 0.45, apply: (e) => { place(lerpPose(down, scooped, e)); heap = e; } },
    { stage: 'lift', dur: 0.6, apply: (e) => place(lerpPose(scooped, lifted, e)) },
    { stage: 'carry', dur: 1.1, apply: (e) => place(lerpPose(lifted, hover, e, 2)) },
    { stage: 'carry', dur: 0.4, apply: (e) => place(lerpPose(hover, low, e)) },
    { stage: 'tip', dur: 0.6, apply: (e, k) => { place(lerpPose(low, tipped, e)); heap = 1 - clamp((k - 0.15) / 0.85); } },   // as v.powder.over
    { stage: 'tap', dur: 0.6, ease: Ease.linear, apply: (e, k) => { place(tipped); g.position.y += 0.18 * Math.abs(Math.sin(k * Math.PI * 2)); heap = 0; } },
    { stage: 'return', dur: 0.45, apply: (e) => place(lerpPose(tipped, hover, e)) },
    ...(back ? [{ stage: 'return', dur: 1.0, apply: (e) => place(lerpPose(hover, h1, e, 2)) }] : []),
  ];
  /* Grains falling from the bowl to what they land on as it rolls over, under gravity, posed from the
     verb's clock: each leaves at its own moment of the tip, as the load leaves the bowl. */
  tool.setFill(0, color ?? undefined);
  const grains = new THREE.InstancedMesh(GRAIN, tool.heap.material, 60), m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), p0 = V(0, 0, 0), s0 = V(0, 0, 0);
  grains.userData.noSketch = true; grains.frustumCulled = false;
  space.add(grains);
  const rel = Array.from({ length: grains.count }, (_, i) => ({ at: (0.15 + (0.85 * (i + rand(0, 1))) / grains.count), dx: rand(-0.25, 0.25), dz: rand(-0.25, 0.25), s: rand(0.7, 1.3) }));
  const surfaceY = () => (into.liquid?.surfaceY && liquidIn(into) ? into.liquid.surfaceY() : at(into, into.anchors.floor || mouthOf(into)).y);
  const fall = (tt) => {
    const [a, b] = [v.stages.tip[0] * v.dur, v.stages.tip[1] * v.dur], y1 = surfaceY(), from = mouth.clone().add(V(0, 1.4, 0));
    rel.forEach((r, i) => {
      const dt = tt - lerp(a, b, r.at), y = from.y - 490 * dt * dt;   // g = 980 cm/s²
      const on = dt > 0 && y > y1;
      p0.set(from.x + r.dx, on ? y : from.y, from.z + r.dz);
      s0.setScalar(on ? r.s : 0);
      grains.setMatrixAt(i, m4.compose(p0, q0, s0));
    });
    grains.instanceMatrix.needsUpdate = true;
  };
  const reset = () => { if (g.parent !== space) space.add(g); place(h0); heap = 0; };
  const settle = (u, st, t) => {
    tool.setFill(fill * heap, color ?? undefined);
    fall(t);
    if (away && (u <= 0 || (u >= 1 && back && !origin))) { if (g.parent !== own) own.add(g); g.position.copy(local0.pos); g.quaternion.copy(local0.quat); }
    onPose?.(u, st, t);
  };
  const v = makeVerb('scoop', segs, reset, settle);
  const [t0, t1] = v.stages.tip;
  return Object.assign(v, { obj: g, powder: { over: [lerp(t0, t1, 0.15), t1] } });
}

/** No motion: a beat while the camera looks at an instrument's display (spec.js frames it, and
 *  takes the reading at its end). */
export function read(obj, { dur = 1.8, onPose = null } = {}) {
  return Object.assign(makeVerb('read', [{ stage: 'read', dur, apply: () => {} }], () => {}, onPose), { obj: obj ? obj3(obj) : null });
}

/** No motion: the last reading written into the lab's table (spec.js), a short beat. */
export function record(obj, { dur = 0.9, onPose = null } = {}) {
  return makeVerb('record', [{ stage: 'record', dur, apply: () => {} }], () => {}, onPose);
}

/** A time-lapse: `secs` of lab time over `real` seconds (6) (ease: Ease.linear). onTick(k, secsNow) every pose, for a
 *  clock, a colony growing, a colour developing. */
export function lapse(secs, real = 6, { ease = Ease.linear, onTick = null, onPose = null } = {}) {
  let k0 = 0;
  return makeVerb('lapse', [{ stage: 'lapse', dur: real, ease, apply: (e) => { k0 = e; } }], () => { k0 = 0; },
    (u, st, t) => { onTick?.(k0, k0 * secs); onPose?.(u, st, t); });
}

/* ---------- mix, fit, label: a hand on one container ---------- */

/** Where a carried verb starts: its pose in space, and whether it leaves its own parent for it. */
const startIn = (g, space) => {
  const own = g.parent, local0 = poseOf(g), away = space !== own;
  if (away) { g.updateWorldMatrix(true, false); space.updateWorldMatrix(true, false); }
  return { own, space, local0, away, h0: away ? toPose(space.matrixWorld.clone().invert().multiply(g.matrixWorld)) : local0 };
};
/** A carried verb's end of pose: back in its own parent where it began at u = 0 (and at u = 1 with
 *  home), else at u = 1 into `into` at `end` (its last pose in space), so it rides into from then on.
 *  The local pose is fixed when the verb is built, so it holds however into is posed meanwhile. */
const settleIn = (g, { own, space, local0, away }, { home = false, into = null, end = null, onPose = null } = {}) => {
  let inInto = null;
  if (into && end) {
    into.updateWorldMatrix(true, false); space.updateWorldMatrix(true, false);
    inInto = toPose(into.matrixWorld.clone().invert().multiply(space.matrixWorld).multiply(new THREE.Matrix4().compose(end.pos, end.quat, V(1, 1, 1))));
  }
  return (u, st, t) => {
    if (away && (u <= 0 || (u >= 1 && home))) { if (g.parent !== own) own.add(g); g.position.copy(local0.pos); g.quaternion.copy(local0.quat); }
    else if (inInto && u >= 1) { if (g.parent !== into) into.add(g); g.position.copy(inInto.pos); g.quaternion.copy(inInto.quat); }
    onPose?.(u, st, t);
  };
};
const placeAt = (g) => (p) => { g.position.copy(p.pos); g.quaternion.copy(p.quat); };
const resetIn = (g, S, more = () => {}) => () => { if (g.parent !== S.space) S.space.add(g); placeAt(g)(S.h0); more(); };

/* Each way of mixing: seconds a stroke takes, and the strokes by default. */
const MIX = { shake: { stroke: 0.22, n: 8 }, invert: { stroke: 1.0, n: 5 }, swirl: { stroke: 0.6, n: 4 }, flick: { stroke: 0.35, n: 3 } };
export const MIX_HOW = Object.keys(MIX);

/** Mix a container in the hand: lifted `lift` cm, worked n strokes, set back where it was. how:
 *  'shake' side to side; 'invert' turned over about its middle and back; 'swirl' its base circling,
 *  tipped a little; 'flick' tapped at the base so it rocks. Turns are about `center` (local; default
 *  halfway between anchors.floor and top). Positions in carry's space, as move's. v.agitate: [u0, u1],
 *  the stretch the contents are worked, for a runner that tracks how mixed they are. */
export function mix(obj, { how = 'shake', n = null, lift = 4, center = null, carry = null, onPose = null } = {}) {
  const M = MIX[how];
  if (!M) throw new Error(`mix: how is ${MIX_HOW.join(', ')}, not '${how}'`);
  need('mix', obj, ['liquid'], 'container');
  n ??= M.n;
  const g = obj3(obj), S = startIn(g, carry || g.parent), { h0 } = S, place = placeAt(g);
  const A = obj.anchors || {}, c = center || (A.floor && A.top ? A.floor.clone().lerp(A.top, 0.5) : V(0, 0, 0));
  const up = { pos: h0.pos.clone().add(V(0, lift, 0)), quat: h0.quat.clone() };
  const about = (q) => {   // turned by q about its own centre, from the lifted pose
    const qq = q.clone().multiply(up.quat), cw = c.clone().applyQuaternion(up.quat).add(up.pos);
    return { pos: cw.sub(c.clone().applyQuaternion(qq)), quat: qq };
  };
  const qa = new THREE.Quaternion(), Z = V(0, 0, 1), X = V(1, 0, 0);
  const env = (k) => smooth(clamp(k * n)) * smooth(clamp((1 - k) * n));   // in and out of the first and last stroke
  const phase = (k) => Math.min(k * n, n - 1e-9) % 1;
  const stroke = {
    shake: (k) => { const s = Math.sin(k * n * Math.PI * 2), p = about(qa.setFromAxisAngle(Z, 0.12 * s)); p.pos.x += 1.1 * s; return p; },
    invert: (k) => { const ph = phase(k); return about(qa.setFromAxisAngle(Z, Math.PI * (ph < 0.5 ? smooth(ph * 2) : 1 - smooth(ph * 2 - 1)))); },
    swirl: (k) => {
      const a = k * n * Math.PI * 2, e = env(k), p = about(qa.setFromEuler(new THREE.Euler(0.14 * e * Math.sin(a), 0, -0.14 * e * Math.cos(a))));
      p.pos.x += 0.7 * e * (Math.cos(a) - 1); p.pos.z += 0.7 * e * Math.sin(a);
      return p;
    },
    flick: (k) => { const ph = phase(k); return about(qa.setFromAxisAngle(X, 0.35 * Math.exp(-6 * ph) * Math.sin(ph * Math.PI * 6))); },
  }[how];
  const segs = [
    { stage: 'lift', dur: 0.5, apply: (e) => place(lerpPose(h0, up, e)) },
    { stage: 'mix', dur: M.stroke * n, ease: Ease.linear, apply: (e, k) => place(stroke(k)) },
    { stage: 'set', dur: 0.5, apply: (e) => place(lerpPose(up, h0, e)) },
  ];
  const v = makeVerb('mix', segs, resetIn(g, S), settleIn(g, S, { home: true, onPose }));
  return Object.assign(v, { obj: g, agitate: v.stages.mix });
}

/** Fit a fitting onto a container's mouth. A stopper (seatY) is carried over it, lowered in and
 *  pressed home with a twist, and rides the container from u = 1 (into: the container's group); off:
 *  true twists it out and carries it to `to` ({ pos, quat }), where it rides `into`. seat: its seated
 *  pose; positions in carry's space, as move's. A film (parafilm, tape) stays where it is, its tail
 *  drawn out and back if it has one: covering the mouth is the container's to show. A balloon goes as a
 *  stopper does, pulled straight down over the outside (its own state opens its neck). Stages approach,
 *  press (off: remove, return). v.closes: [u0, u1], the stretch the mouth closes over (opens, off). */
export function fit(obj, { seat = null, off = false, to = null, into = null, arc = 3, carry = null, onPose = null } = {}) {
  if (can(obj, 'film')) {
    const tail = typeof obj.setTail === 'function' ? (k) => obj.setTail(k) : () => {};
    const segs = off
      ? [{ stage: 'remove', dur: 0.8, apply: () => {} }, { stage: 'return', dur: 0.3, apply: () => {} }]
      : [{ stage: 'approach', dur: 0.7, apply: (e) => tail(0.2 + 0.8 * e) }, { stage: 'press', dur: 0.8, apply: (e) => tail(1 - 0.8 * e) }];
    const v = makeVerb('fit', segs, () => tail(0.2), onPose);
    return Object.assign(v, { obj: obj3(obj), closes: v.stages[off ? 'remove' : 'press'] });
  }
  const balloon = can(obj, 'balloon'), clear = balloon ? obj.stretches.sleeve + 0.2 : 0.6, twist = balloon ? 0 : 0.5;
  if (!balloon) need('fit', obj, ['stopper'], 'fitting');
  const g = obj3(obj), S = startIn(g, carry || g.parent), { h0 } = S, place = placeAt(g);
  const sat = off ? h0 : seat, qa = new THREE.Quaternion();
  const lifted = (dy, a = 0) => ({ pos: sat.pos.clone().add(V(0, dy, 0)), quat: sat.quat.clone().multiply(qa.setFromAxisAngle(UP, a)) });
  const segs = off ? [
    { stage: 'remove', dur: 0.5, apply: (e) => place(lifted(clear * e, twist * Math.sin(Math.PI * e))) },
    { stage: 'remove', dur: 0.35, apply: (e) => place(lerpPose(lifted(clear), lifted(3), e)) },
    { stage: 'return', dur: 0.9, apply: (e) => place(lerpPose(lifted(3), to, e, arc)) },
  ] : [
    { stage: 'approach', dur: 0.9, apply: (e) => place(lerpPose(h0, lifted(3), e, arc)) },
    { stage: 'approach', dur: 0.35, apply: (e) => place(lerpPose(lifted(3), lifted(clear), e)) },
    { stage: 'press', dur: balloon ? 0.9 : 0.45, apply: (e) => place(lifted(clear * (1 - e), twist * Math.sin(Math.PI * e))) },
  ];
  const v = makeVerb('fit', segs, resetIn(g, S), settleIn(g, S, { into, end: off ? to : seat, onPose }));
  return Object.assign(v, { obj: g, closes: v.stages[off ? 'remove' : 'press'] });
}

/** A marker writes on a prop: uncapped (the cap posted on its end), carried to the label, written
 *  across in short strokes w cm long, capped and set back. at: the pen's point on the label; normal:
 *  the way the label faces (both in carry's space, as move's positions). v.writes: [u0, u1], the
 *  stretch the text appears over. */
export function label(tool, { at, normal = V(0, 0, 1), w = 1.2, arc = 3, carry = null, onPose = null } = {}) {
  need('label', tool, ['marks'], 'tool');
  const g = obj3(tool), S = startIn(g, carry || g.parent), { h0 } = S, place = placeAt(g);
  const n = normal.clone().normalize(), side = UP.clone().cross(n);
  if (side.lengthSq() < 1e-6) side.set(1, 0, 0); else side.normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, -1), n.clone().multiplyScalar(0.75).addScaledVector(UP, 0.6).addScaledVector(side, 0.25).normalize());
  const tip = tool.anchors.tip;
  const byTip = (p) => ({ pos: p.clone().sub(tip.clone().applyQuaternion(q)), quat: q });
  const start = at.clone().addScaledVector(side, -w / 2);
  const pen = (k, off = 0) => byTip(start.clone().addScaledVector(side, w * k).addScaledVector(UP, 0.12 * Math.sin(k * Math.PI * 6)).addScaledVector(n, off));
  const open0 = tool.open ?? 0, cap = (k) => tool.setOpen?.(k, true);
  const segs = [
    { stage: 'approach', dur: 0.9, apply: (e) => { cap(e > 0.15 ? 1 : open0); place(lerpPose(h0, pen(0, 1.5), e, arc)); } },
    { stage: 'approach', dur: 0.3, apply: (e) => place(lerpPose(pen(0, 1.5), pen(0), e)) },
    { stage: 'write', dur: 1.4, ease: Ease.linear, apply: (e, k) => place(pen(k)) },
    { stage: 'return', dur: 0.3, apply: (e) => place(lerpPose(pen(1), pen(1, 1.5), e)) },
    { stage: 'return', dur: 0.9, apply: (e) => { place(lerpPose(pen(1, 1.5), h0, e, arc)); cap(e > 0.85 ? open0 : 1); } },
  ];
  const v = makeVerb('label', segs, resetIn(g, S, () => cap(open0)), settleIn(g, S, { home: true, onPose }));
  return Object.assign(v, { obj: g, writes: v.stages.write });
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
 * transform: an object moved here should sit in the bench root, or a parent with no transform.
 * v.landed(u): the share of the drops landed by u, 0..1, for a runner that moves contents. */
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
  const v = makeVerb('drops', segs, reset, after);
  const landed = (u) => (rel.length ? rel.reduce((a, d) => a + clamp((clamp(u) * v.dur - d.t - fall) / land), 0) / rel.length : 0);
  return Object.assign(v, { obj: move, landed, dispose() { [...dropsM, ...rings].forEach((x) => { x.parent?.remove(x); }); rings.forEach((g) => g.material.dispose()); } });
}
const DROP = new THREE.SphereGeometry(0.17, 14, 10);
const GRAIN = new THREE.IcosahedronGeometry(0.07, 0);
/** Whether a container holds any liquid, by its level. */
const liquidIn = (p) => (p.liquid.level ?? 0) - (p.liquid.base ?? 0) > 0.01;
const RING = new THREE.RingGeometry(0.9, 1, 48);

/* ---------- pipette ---------- */

/** One micropipette transfer: fresh tip, draw the set volume, dispense, eject, hang it back. The
 * plunger goes to the first stop (0.75) to draw and on to the second (1) to blow the last out.
 *   tip:      { at (the tip's point, world), onSeat(seated) }                    optional
 *   from:     { above, into, color, onDraw(e) }      world points for the pipette's point
 *   to:       { above, into, onDispense(e) }
 *   eject:    { parent, over, floor, within }       the tip drops into a bin and stays  optional
 *   rest:     world point to return to (default: where it started)  · restArc (2)
 *   volume:   µL the dial is set to for this transfer (default: as it is)
 * v.drawn, v.blown: [u0, u1], the stretches the liquid enters the tip and leaves it.
 * Positions are in the pipette's parent space, which should have no transform, or in carry's (an
 * Object3D): the pipette leaves its parent for carry once u > 0 and is back in it, where it began,
 * at u = 0 and, with no rest, at u = 1. */
export function pipette(pip, { tip = null, from, to, eject = null, rest = null, restArc = 2, volume = null, carry = null, onPose = null } = {}) {
  need('pipette', pip, ['pipette'], 'tool');
  const g = pip.group, own = g.parent, local0 = poseOf(g), space = carry || own, away = space !== own;
  if (away) { g.updateWorldMatrix(true, false); space.updateWorldMatrix(true, false); }
  const h0 = away ? toPose(space.matrixWorld.clone().invert().multiply(g.matrixWorld)) : local0;
  if (volume != null) pip.setVolume(volume);
  const had = pip.hasTip, fill0 = pip.fill || 0, q = h0.quat;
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
  const drawing = segs[segs.length - 1];
  go('draw', from.above, 0.3);
  go('dispense', to.above, 0.8, 2); go('dispense', to.into, 0.3);
  step('dispense', 0.6, (e) => { pip.setPlunger(0.75 * e); pip.setFill(1 - e); to.onDispense?.(e); });
  const pressing = segs[segs.length - 1];
  step('dispense', 0.15, (e) => pip.setPlunger(0.75 + 0.25 * e));
  const blowing = segs[segs.length - 1];
  go('dispense', to.above, 0.3);
  // the plunger comes back up as the pipette leaves, not before
  segs.push({ stage: 'dispense', dur: 0.2, with: true, delay: 0.3, apply: (e) => pip.setPlunger(1 - e) });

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
    if (g.parent !== space) space.add(g);
    if (volume != null) pip.setVolume(volume);
    at(h0.pos); g.quaternion.copy(q);
    pip.setTip(had); pip.setPlunger(0); pip.setEject?.(0); pip.setFill(fill0);
    from.onDraw?.(0); to.onDispense?.(0); tip?.onSeat?.(false);
    if (loose) loose.visible = false;
  };
  const settle = (u, st, t) => {
    if (away && (u <= 0 || (u >= 1 && rest == null))) { if (g.parent !== own) own.add(g); g.position.copy(local0.pos); g.quaternion.copy(local0.quat); }
    onPose?.(u, st, t);
  };
  const v = makeVerb('pipette', segs, reset, settle);
  // the stretches the liquid enters the tip and leaves it, for a runner that moves contents
  return Object.assign(v, { obj: g, drawn: [drawing.t0 / v.dur, drawing.t1 / v.dur], blown: [pressing.t0 / v.dur, blowing.t1 / v.dur], dispose() { if (loose && !loose.visible) loose.parent?.remove(loose); } });
}

/* Where a dropped object lands: its scatter and tip-over drawn once (core/random.js), so the
   pose is a function of e. */
export function dropPlan(floor, { spread = 0.9, tip = [1.1, 1.5], within, len = 0, body = null } = {}) {
  /* body: the prop's long direction in its own space, from its origin; it is turned upright first,
     then tipped rz from vertical, so a prop made lying along x or z lands like one made standing */
  const rz = rand(tip[0], tip[1]), ry = rand(0, Math.PI * 2);
  const upright = body ? new THREE.Quaternion().setFromUnitVectors(body.clone().normalize(), new THREE.Vector3(0, 1, 0)) : new THREE.Quaternion();
  let x = floor.x + rand(-spread, spread), z = floor.z + rand(-spread, spread);
  if (within != null) {
    const reach = len * Math.sin(rz), dx = -Math.cos(ry) * reach, dz = Math.sin(ry) * reach;
    const room = Math.max(0, within - reach / 2) * rand(), sa = rand(0, Math.PI * 2);
    x = floor.x - dx / 2 + Math.cos(sa) * room; z = floor.z - dz / 2 + Math.sin(sa) * room;
  }
  return {
    land: { pos: new THREE.Vector3(x, floor.y, z), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, rz)).multiply(upright) },
    pose(obj, from, e) {
      obj.position.set(lerp(from.x, x, e), lerp(from.y, floor.y, e), lerp(from.z, z, e));
      obj.rotation.set(0, ry, rz * e);
    },
  };
}

/* What each verb is, as data: tools/lab-reference.js prints it into docs/LabSpec.md and
 * tools/check-lab-spec.js checks acts against it. roles: the props an act names (spec.js's role
 * keys) and what each must be able to do (CAPS); opts: the options a spec may set. Defaults are
 * read from each function's own signature, so they are not restated here. Seconds (dur, durs,
 * lead, trail, flow, hold) are the library's and absent on purpose. sets: container state the verb
 * sets, which a rule's condition may read. weigh has no function here: a spec writes it out as
 * move, play, scoop, read and pour (lab/ledger.js expand). */
export const VERB_INFO = {
  pour: {
    does: 'lifts the source, opens it if it has a cap, tips it over the target\'s mouth clear of the rim, pours, and sets it back where it was. Pours from one source in a row go straight from one target to the next and back once',
    roles: { obj: { is: 'the source', needs: ['pours'] }, into: { is: 'the container poured into', needs: ['liquid'] } },
    opts: { mL: 'real mL poured, or "all" (everything the source holds, solids too). With mL, both props need volume', substance: 'what flows when the source holds no contents (default water)', open: 'false: leave its cap on', stream: 'false hides the stream; { color: "#hex" } colours it', bubbles: '{ count }: bubbles rise through the poured layer', at: 'a point the spout goes to, instead of over the mouth', arc: 'cm the carry rises' },
  },
  move: {
    does: 'carries a prop to a point: off what it rested on, and set down in or on the prop the point names when it lands over it. A balance weighs everything resting on it: moving a sample onto it (or into the weigh boat on it) first puts back each sample already read there; unread ones stay, so several moved on before one read are weighed together',
    roles: { obj: { is: 'the prop carried' }, to: { is: 'a point' } },
    opts: { arc: 'cm it rises on the way (0: straight up, across, down)' },
  },
  transfer: {
    does: 'liquid moving with nothing carried: a filter dripping into the vessel under it, liquid soaking away. From a vessel filled in the same step, it runs as that fills',
    roles: { from: { is: 'the source container, or none (off the bench)', needs: ['liquid'] }, into: { is: 'the container it runs into, or none (waste)', needs: ['liquid'] } },
    opts: { mL: 'real mL', substance: 'with no from: what comes in from off the bench (a substance key; default water)', drips: 'false: no drops; on by default from a prop with a stem or tip' },
  },
  spin: { does: 'turns a prop about its own origin where it is: a skewer twirled, a tube rolled', roles: { obj: { is: 'the prop turned' } }, opts: { turns: 'how many turns', axis: '[x, y, z], default up' } },
  attach: { does: 'holds obj at an anchor of another prop, so it rides that prop from then on (DNA on a skewer\'s tip)', roles: { obj: { is: 'the prop held' }, to: { is: '"id.anchor" it is held at' } }, opts: {} },
  release: { does: 'lets go of a held prop where it is; it rides onto, else stays on the bench. Has no motion: follow it with a move', roles: { obj: { is: 'the prop let go' } }, opts: { onto: 'a prop id it then rides' } },
  discard: { does: 'carries a prop over a bin and drops it in, tipped and scattered', roles: { obj: { is: 'the prop thrown away' } }, opts: { over: 'a point over the bin (e.g. "bin.top")', floor: 'the point it lands on (e.g. "bin.floor")' } },
  lid: { does: 'opens or closes a cap or lid', roles: { obj: { is: 'the prop with the cap', needs: ['opens'] } }, opts: { open: 'true opens, false closes' } },
  stir: { does: 'lowers a rod into a vessel, circles, lifts it out. Stirs in a row go from one vessel to the next and home once', roles: { obj: { is: 'the rod (origin at its tip)' } }, opts: { at: 'the point it circles round (e.g. "beaker.floor")', turns: 'circles', r: 'cm radius of the circle' } },
  dip: { does: 'lowers a tool to a point, a beat there, and back up: a loop into a colony, forceps onto a disk', roles: { obj: { is: 'the tool (origin at its tip)' } }, opts: { at: 'the point it dips to', wiggle: 'cm side to side while down' } },
  play: { does: 'one of a prop\'s own clips (the catalog lists them). Mashing a bag is play squish', roles: { obj: { is: 'the prop', needs: ['clips'] } }, opts: { clip: 'the clip\'s name (required)', n: 'presses, for a clip that takes n', times: 'the step takes this many clicks; the clip plays n x times presses' } },
  run: { does: 'operates a device with settings: a heat source (catalog: heats) is set to a temperature and switched on, a lamp (catalog: lights) switched on or off. What stands in or on a heat source then warms or cools toward it; a container in a lamp\'s beam is lit. A water bath\'s own water warms about 1.5 °C a minute (one on as the bench starts is preheated), and what stands in it follows the water: switch it on well before the tubes go in, or start it on', roles: { obj: { is: 'the device', needs: ['clips'] } }, opts: { to: '°C a heat source is set to, in its range (else its own setpoint)', on: 'false switches it off; true (default) on', secs: 'real seconds it runs, then switches off, played as a wait with a clock (an incubator at 37 °C for 30 minutes is 1800); leave out to leave it on', days: 'the same in days' } },
  lapse: { does: 'waiting: as long, in real time, as the rules still need (a minute of lysis, five of precipitation), played in a few seconds. On one container, or with no obj on the whole bench: one wait while several containers sit at once. Name the step for what happens during it (the cores soak), not the act of waiting. A clock shows it (yours, else one the page adds beside the container): under a day a timer, running during the wait and holding it after; 1 to 5 days a tear-off day calendar, a page off each day; longer a month calendar, each day crossed off and the month torn off at its end', roles: { obj: { is: 'the container the rules run in; leave it out to wait for the whole bench', needs: ['liquid'] } }, opts: { with: 'an earlier act\'s id: runs alongside it (keep mixing while the minute passes)', secs: 'real seconds of the procedure (a 30 minute soak is 1800), when the protocol sets the time rather than the rule', days: 'the same in days, for a wait of days (seeds germinating for 3 days is 3)' } },
  bore: { does: 'pushes a cork borer down into a tissue with a twist, draws it out leaving a hole, carries it level and slides the core out at a point. A tissue gives as many cores as the bore sites its catalog line lists: more need another one', roles: { obj: { is: 'the cork borer' }, into: { is: 'the tissue bored (a potato)' } }, opts: { core: 'the id of a core prop (potatocore, declared with no place) that comes out', to: 'the point the core is set down at (e.g. "tile.top")', at: 'which bore site, default the next free one', depth: 'cm bored, default the site\'s own' } },
  cut: { does: 'brings a scalpel down square across a core and trims it to length; its mass scales with it. A cut only shortens: a core is as long as it was bored (the site\'s depth, about 3 to 5 cm)', roles: { obj: { is: 'the scalpel' }, into: { is: 'the core trimmed' } }, opts: { length: 'cm the core is cut to, less than its bored length' } },
   align: { does: 'carries a ruler to a prop and lays it against it, its zero mark on the prop\'s own zero (a core\'s end face, a tube\'s floor, the liquid\'s surface) along what it measures. It stays there until moved', roles: { obj: { is: 'the ruler', needs: ['scale'] }, to: { is: 'the prop measured: one the catalog marks measures' } }, opts: { what: 'which of its measures, when it has more than one (default the first)' } },
  read: { does: 'the camera looks close at an instrument\'s display (a balance) or at an aligned ruler\'s mark for a beat; the reading is the display\'s own value at that moment, or what the ruler shows of the measured prop\'s state (a core\'s length, a foam\'s height)', roles: { obj: { is: 'the instrument (catalog: reads), or a ruler an earlier align laid down' } }, opts: {} },
  record: { does: 'writes the last reading into the lab\'s table, in the row for obj and the column given; a derived column fills itself once its inputs are in', roles: { obj: { is: 'the row: a prop id, the thing the value belongs to' } }, opts: { column: 'a column id of spec.table, not a derived one (required)' } },
  pipette: {
    does: 'a micropipette transfer: a fresh tip from the tip box if given, the plunger to the first stop and released in the source to draw the set volume, then to the second stop in the target to blow it all out, the tip ejected into the bin if given, and back where it was. The set volume must be within the pipette\'s range (a P20 sets 2 to 20 µL; opts { size: "P200" } or "P1000" for more). The source must hold that much, and neither container may be stoppered',
    roles: { obj: { is: 'the micropipette', needs: ['pipette'] }, from: { is: 'the container drawn from', needs: ['liquid'] }, into: { is: 'the container dispensed into', needs: ['liquid'] } },
    opts: { uL: 'µL moved (or mL); the dial is set to it', mL: 'mL moved, instead of uL', tips: 'a tip box prop id: a fresh tip for this transfer (stage tip)', bin: 'a waste bin prop id the used tip is ejected into (stage eject)' },
  },
  drops: {
    does: 'drops from a squeeze bulb: a dropper bottle\'s dropper lifted out and squeezed over the target; a transfer pipette first draws from `from`. A drop is the tool\'s own volume (about 0.05 mL). More than 12 drops play as 12 squeezes, the amount still all of them. The target may not be stoppered',
    roles: { obj: { is: 'the dropper: a dropper bottle or transfer pipette', needs: ['bulb'] }, into: { is: 'the container the drops fall into', needs: ['liquid'] } },
    opts: { n: 'how many drops', mL: 'mL dropped, instead of n', from: 'a container a transfer pipette draws from first (a dropper bottle drops its own)', substance: 'what a dropper bottle holds (default water)' },
  },
  mix: {
    does: 'picks a container up and mixes it, then sets it back: shake (vigorous, foams detergent), invert (turned over and back, gentle: the way DNA and cells are mixed), swirl (the base circled) or flick (tapped at the base). Shake and invert need it closed: a fit stopper or film, or a shut cap. A rule that needs mixing (lysis) waits for it in a container a mix act works; liquid added after unmixes it in proportion',
    roles: { obj: { is: 'the container', needs: ['liquid'] } },
    opts: { how: 'shake, invert, swirl or flick (shake)', n: 'strokes: shakes, inversions, circles or flicks' },
    sets: ['mixed'],
  },
  fit: {
    does: 'closes a container\'s mouth: a rubber stopper is carried over and pressed into its neck, and rides it after (so a mix carries it); parafilm or tape is stretched over the mouth; a balloon is stretched over the mouth of a bottle, flask or tube and swells with the gas made inside from then on. off: true takes it off again (a balloon loses its gas). The stopper must be the size of the neck: a test tube takes a #3 or #4 (opts { number: 4 })',
    roles: { obj: { is: 'the fitting: a stopper, parafilm, tape or balloon', needs: ['stopper | film | balloon'] }, into: { is: 'the container closed', needs: ['liquid'] } },
    opts: { off: 'true: take it off' },
    sets: ['closed'],
  },
  label: {
    does: 'a marker uncapped, carried to the prop\'s label and written on, capped and set back; the text shows on the prop\'s tape. For a blind design, write a code, not what is inside',
    roles: { obj: { is: 'the marker', needs: ['marks'] }, on: { is: 'the prop written on', needs: ['labels'] } },
    opts: { text: 'what is written, up to 12 characters (required)' },
    sets: ['label'],
  },
  scoop: { does: 'dips a scoop into a jar of powder, lifts a heaped load, carries it level over the target, tips it in, taps and goes home (scoops in a row go from one target to the next and home once); the powder moves from the jar\'s contents to the target\'s. More grams than one heaped load (the scoop\'s mL x the powder\'s bulk density) take several trips on their own. With a balance on the bench, weigh instead', roles: { obj: { is: 'the scoop', needs: ['scoops'] }, from: { is: 'the jar of powder (catalog: powder)' }, into: { is: 'the container it goes into', needs: ['liquid'] } }, opts: { g: 'grams of powder (required): protocols give powders by mass, and a balance reads the same grams' } },
  weigh: { does: 'to add a powder by mass when a balance is on the bench, weigh it: a weigh boat onto the balance, tare, scoop the grams into the boat (as many trips as they need), read the balance, pour the boat into the target, the boat back and the balance zeroed. One click for all of it', roles: { from: { is: 'the jar of powder (catalog: powder)' }, into: { is: 'the container the powder goes into', needs: ['liquid'] } }, opts: { g: 'grams of powder (required)', obj: 'the scoop (default the one on the bench); pick a size whose heaped load is near the grams', boat: 'the weigh boat (default the one on the bench; one is added if there is none)', on: 'the balance (default the one on the bench)' } },
};
