/* pipette and drops: small measured amounts carried in a tool. The load leaves the source as it is
 * drawn and reaches the target as it is dispensed, so between the two it is in neither: a µL is in
 * the tip. */
import * as THREE from 'three';
import { clamp, lerp } from '../core/math.js';
import * as V from '../verbs.js';
import { PIPETTE_RANGES } from '../props/micropipette.js';
import { substance, liquidML, streamColor } from '../substances.js';
import { round } from '../measure.js';
import { DROP_ML, dropsOf } from '../ledger.js';
import { isBox, linHex, AFTER } from './shared.js';
import { idOf, subName } from './words.js';

const DROPS_SHOWN = 12;   // drops beyond this play as this many squeezes; the ledger moves them all
const up = (v, y) => v.clone().add(new THREE.Vector3(0, y, 0));

/** A vessel's mouth, floor and liquid surface, world, as the levels stand (B.setAt the act's start first). */
const levelsOf = (B, p, t) => {
  const mouth = B.worldAt(p, V.mouthOf(p)), floor = p.anchors.floor ? B.worldAt(p, p.anchors.floor).y : mouth.y - 2;
  const wet = isBox(p) ? liquidML(B.contentsAt(t).get(p)) > 0 : (p.liquid?.volume ?? 0) > 0;
  return { mouth, floor, surf: wet && p.liquid?.surfaceY ? Math.max(floor, p.liquid.surfaceY()) : floor };
};
const colorOf = (B, p, t) => {
  const c = isBox(p) ? B.contentsAt(t).get(p) : null;
  return c && liquidML(c) > 0 ? streamColor(c) : p.liquid?.mesh?.material.color.getHex() ?? 0x5aa9e6;
};
/** A stretch [u0, u1] of an act as a flow's clock: k(t) 0..1 across it (or kU(u), the verb's own). */
const stretch = (rec, [u0, u1], kU = null) => {
  const raw = (t) => (kU ? kU(rec.u(t)) : clamp((rec.u(t) - u0) / (u1 - u0)));
  return Object.defineProperties({ rec, raw, k: raw }, { start: { get: () => lerp(rec.t0, rec.t1, u0) }, end: { get: () => lerp(rec.t0, rec.t1, u1) } });
};
/** mL of src's mix, as it holds it at t. */
const mixOf = (B, src, t, mL) => {
  const c = B.contentsAt(t + AFTER).get(src) || {}, L = liquidML(c), k = L > 0 ? mL / L : 0;
  return Object.fromEntries(Object.entries(c).filter(([, v]) => v > 0).map(([s, v]) => [s, v * k]));
};
/** mL out of from over `out` and into `into` over `inn` (a stretch, or [u0, u1, kU]): from's mix,
 *  or `what` when it holds no contents. */
const carryLiquid = (B, rec, from, into, mL, out, inn, what = 'water') => {
  const src = isBox(from) ? from : null, dst = isBox(into) ? into : null;
  const leave = stretch(rec, out);
  const moves = src ? mixOf(B, src, leave.start, mL) : { [what]: mL };
  if (src) B.flow(Object.assign(leave, { from: src, into: null, moves }));
  if (dst) B.flow(Object.assign(stretch(rec, inn.slice(0, 2), inn[2] || null), { from: null, into: dst, moves }));
};
const enough = (B, verb, ref, p, mL, t) => {
  if (!isBox(p)) return;
  const has = liquidML(B.contentsAt(t).get(p));
  if (has < mL - 1e-9) throw new Error(`spec: ${verb} from '${ref}', which holds ${round(has, 3)} mL then, not the ${round(mL, 3)} mL taken`);
};
const unstoppered = (B, verb, role, ref, p, t) => {
  if (isBox(p) && B.stateNow(p, t).closed > 0.5) throw new Error(`spec: ${verb} ${role} '${ref}': it is stoppered then; fit it off first`);
};

/** ' of water' for a caption: what act a draws from container `from`, or the substance it names. */
const ofWhat = (a, from, t, { mainLiquid, contentsAt }) => {
  const what = from ? mainLiquid(contentsAt(from, t)) : a.substance ? subName(a.substance) : null;
  return what ? ` of ${what}` : '';
};
const liquidIn = (c) => Object.entries(c).reduce((s, [k, v]) => s + (v > 0 && substance(k).phase === 'liquid' ? v : 0), 0);

export const pipette = {
  build: (pip, from, into, o) => V.pipette(pip, o),
  roles: ['obj', 'from', 'into'],
  carried: true,
  atStart: true,
  brings: (a) => (typeof a.uL === 'number' ? a.uL / 1000 : typeof a.mL === 'number' ? a.mL : 0),
  setup({ rest, pos: [pip, src, dst], opts, t0, prior }, B) {
    const uL = rest.uL ?? (rest.mL != null ? rest.mL * 1000 : null);
    if (!(uL > 0)) throw new Error(`spec: pipette '${rest.obj}' needs uL, the µL it moves`);
    if (pip.min != null && (uL < pip.min - 1e-9 || uL > pip.max + 1e-9)) {
      const fits = Object.entries(PIPETTE_RANGES).filter(([, [a, b]]) => uL >= a && uL <= b).map(([k]) => k);
      throw new Error(`spec: pipette '${rest.obj}' is a ${pip.size}, set from ${pip.min} to ${pip.max} µL, not ${uL}${fits.length ? `; a ${fits.join(' or ')} sets it (opts { size: '${fits[fits.length - 1]}' })` : ''}`);
    }
    for (const [r, p] of [['from', src], ['into', dst]]) {
      if (!p || !p.liquid) throw new Error(`spec: pipette ${r} '${rest[r]}': it holds no liquid`);
      unstoppered(B, 'pipette', r, rest[r], p, t0);
    }
    const mL = uL / 1000;
    enough(B, 'pipette', rest.from, src, mL, t0);
    B.setAt(t0);
    const a = levelsOf(B, src, t0), b = levelsOf(B, dst, t0);
    Object.assign(opts, {
      volume: uL,
      from: { above: up(a.mouth, 1.5), into: a.mouth.clone().setY(clamp(a.surf - 0.3, a.floor + 0.15, a.mouth.y)), color: colorOf(B, src, t0) },
      to: { above: up(b.mouth, 2), into: b.mouth.clone().setY(clamp(b.surf + 0.3, b.floor + 0.2, b.mouth.y - 0.2)) },
    });
    if (opts.tips) {
      const box = opts.tips, taken = (B.own('pipette').taken ??= new Map()), i = taken.get(box) || 0;   // tip box → tips taken so far, in act order
      if (!box.tips || !box.tips[i]) throw new Error(`spec: pipette tips '${rest.tips}': ${box.tips ? 'no tips left' : 'not a tip box'}`);
      taken.set(box, i + 1);
      if (!prior.length) pip.setTip(false);   // its first transfer starts bare
      opts.tip = { at: B.worldAt(box, box.tips[i]), onSeat: (on) => box.setTaken?.(i + (on ? 1 : 0)) };
    }
    if (opts.bin) {
      const bin = opts.bin, top = B.worldAt(bin, bin.anchors.top || bin.anchors.mouth || new THREE.Vector3());
      opts.eject = { parent: B.root, over: up(top, 4), floor: bin.anchors.floor ? B.worldAt(bin, bin.anchors.floor) : top.clone().setY(1), within: 1.5 };
    }
    return (rec) => carryLiquid(B, rec, src, dst, mL, rec.v.drawn, rec.v.blown);
  },
  caption({ act, t0, t1 }, C) {
    const into = idOf(act.into), from = idOf(act.from) || (isBox(C.props[act.obj]) ? act.obj : null);
    const got = liquidIn(C.contentsAt(into, t1)) - liquidIn(C.contentsAt(into, t0)), uL = (got > 1e-9 ? got : (act.uL ?? act.mL * 1000) / 1000) * 1000;
    C.say(t0, `Pipette ${uL >= 100 ? Math.round(uL) : Math.round(uL * 10) / 10} µL${ofWhat(act, from, t0, C)} from the ${C.nameOf(from)} into the ${C.nameOf(into)}.`);
  },
};

export const drops = {
  build: (tool, into, o) => V.drops(tool, o),
  roles: ['obj', 'into'],
  atStart: true,
  brings: (a) => dropsOf({ n: a.n, mL: a.mL }).mL || 0,
  setup({ rest, pos: [tool, dst], opts, t0 }, B) {
    if (!dst || !dst.liquid) throw new Error(`spec: drops into '${rest.into}': it holds no liquid`);
    unstoppered(B, 'drops', 'into', rest.into, dst, t0);
    const { n, mL } = dropsOf(rest, tool.dropML ?? DROP_ML), from = opts.from || null;
    if (!(n > 0)) throw new Error(`spec: drops '${rest.obj}' needs n (drops) or mL`);
    const src = from || (isBox(tool) ? tool : null);
    if (!tool.dropper && !src) throw new Error(`spec: drops '${rest.obj}': a transfer pipette draws first: give from, the container it draws from`);
    if (from) {
      if (!from.liquid) throw new Error(`spec: drops from '${rest.from}': it holds no liquid`);
      unstoppered(B, 'drops', 'from', rest.from, from, t0);
      if (tool.capacity && mL > tool.capacity * 1.001) throw new Error(`spec: drops '${rest.obj}' draws ${round(mL, 2)} mL, more than its ${tool.capacity} mL bulb`);
    }
    if (src) enough(B, 'drops', rest.from ?? rest.obj, src, mL, t0);
    B.setAt(t0);
    const b = levelsOf(B, dst, t0), color = src ? colorOf(B, src, t0) : linHex(substance(rest.substance || 'water').color);
    const toY = () => { const wet = dst.liquid.surfaceY && (isBox(dst) ? liquidML(dst.state.contents) > 0 : (dst.liquid.volume ?? 0) > 0); return wet ? Math.max(b.floor, dst.liquid.surfaceY()) : b.floor; };
    Object.assign(opts, { at: { at: up(b.mouth, 1.6), toY, n: Math.min(n, DROPS_SHOWN) }, material: B.mat.make.liquid(color, 0.85) });
    if (tool.dropper) Object.assign(opts, { move: tool.dropper, lift: { parent: B.root, up: 6 }, idle: 0, charge: 0.8, fill: (f) => tool.setFill(f) });
    else {
      opts.lift = { parent: B.root, up: 3 };
      if (from) { const a = levelsOf(B, from, t0); opts.draw = { above: up(a.mouth, 1.5), into: a.mouth.clone().setY(clamp(a.surf - 0.5, a.floor + 0.15, a.mouth.y)) }; }
      const cap = tool.capacity || 3;
      opts.fill = tool.setFill ? (f) => tool.setFill((mL / cap) * f, color) : tool.setVolume ? (f) => { tool.setColor?.(color); tool.setVolume(mL * f); } : null;
    }
    return (rec) => {
      const v = rec.v, d = v.stages.draw, s = v.stages.drops;
      carryLiquid(B, rec, src, dst, mL, d || [s[0], s[0] + 1e-6], [s[0], Math.min(1, s[1] + 0.15), v.landed], rest.substance || 'water');
    };
  },
  caption({ act, t0 }, C) {
    const from = idOf(act.from) || (isBox(C.props[act.obj]) ? act.obj : null);
    const n = act.n ?? Math.max(1, Math.round(act.mL / (C.props[act.obj]?.dropML ?? DROP_ML)));
    C.say(t0, `Add ${n} drop${n === 1 ? '' : 's'}${ofWhat(act, from, t0, C)} to the ${C.nameOf(idOf(act.into))}.`);
  },
};
