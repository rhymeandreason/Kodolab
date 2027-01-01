/* align, scoop, read and record: getting a number, or an amount by the gram.
 *
 * align lays a ruler along a measure of a prop (measures: a behaviour's or a maker's). Where it ends
 * is worked out once every act exists, since the prop's size then depends on the rules.
 * read holds on an instrument's display, or on a ruler an align laid down; record writes the last
 * read into the lab's table. Both move nothing.
 *   readingOf(B, rec)   what a read act shows at its end
 *   readFrame(B, rec)   what Watch frames for it */
import * as THREE from 'three';
import { clamp, lerp } from '../core/math.js';
import * as V from '../verbs.js';
import { alignPose, round } from '../measure.js';
import { substance, scoopOf } from '../substances.js';
import { isGrams, filledBy, readable } from './measuring.check.js';
import { isBox, linHex } from './shared.js';
import { idOf, cap, lower, subName } from './words.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/* ---------- align ---------- */

export const align = {
  build: V.align,
  roles: ['obj', 'to'],
  propRoles: true,
  carried: true,
  setup({ rest, pos, opts }, B) {
    const target = pos.pop(), tool = pos[0], what = rest.what ?? Object.keys(target.measures || {})[0], m = target.measures?.[what];
    if (!V.can(tool, 'scale')) throw new Error(`spec: align '${rest.obj}': not a scale tool (a ruler)`);
    if (!m) throw new Error(`spec: align to '${rest.to}': it offers no measure${rest.what ? ` '${rest.what}'` : ''} (${Object.keys(target.measures || {}).join(', ') || 'none'})`);
    const al = { target, tool, what, m, end: null };
    opts.to = () => al.end;
    return (rec) => { rec.al = al; B.moved(tool, { into: null, on: null, rec }); };
  },
  /* Where each align leaves its tool: from the measured prop's pose and state at the act's end
     (lab/measure.js), in bench space, which is the tool's carry space. */
  finish(B) {
    const aligned = B.recs.filter((r) => r.al);
    for (const r of aligned) {
      B.pose(r.t1);
      const { target, tool, m } = r.al, sp = B.space(target);
      sp.updateWorldMatrix(true, false);
      const A = alignPose(sp.matrixWorld.elements, m, B.stateAt(r.t1).get(target) || target.state || {}, target, tool.scale);
      const R = A.R, M = new THREE.Matrix4().set(R[0][0], R[0][1], R[0][2], 0, R[1][0], R[1][1], R[1][2], 0, R[2][0], R[2][1], R[2][2], 0, 0, 0, 0, 1);
      Object.assign(r.al, { end: { pos: V3(...A.pos), quat: new THREE.Quaternion().setFromRotationMatrix(M) }, zero: V3(...A.zero), axis: V3(...A.axis) });
      if (B.generated) setClear(B, r.al);
    }
    if (aligned.length) B.pose(0);
  },
  caption: ({ act, t0 }, { say, nameOf, the }) => say(t0, `Line the ${nameOf(act.obj)} up with ${the(idOf(act.to))}.`),
};

/** On a generated bench the scale lies beside what it measures, not through it or through what holds
 *  it (a rack's plate): pushed out across its axis, away from the target, until clear. A `level`
 *  measure (a balloon's width) keeps it in the plane it is read in, since perspective would make so
 *  deep a body read small from in front: only what is not level itself moves it. */
function setClear(B, al) {
  const { target, tool, m, end } = al, g = tool.group, keep = [g.position.clone(), g.quaternion.clone()];
  const level = (q) => m.level && Object.values(q.measures || {}).some((x) => x.level);
  const levels = new Set(B.allProps().filter(level).map((q) => q.group));   // a fitted balloon hangs in its bottle's group
  const others = B.allProps().filter((q) => q !== tool && !B.benchProps.has(q) && !level(q)).map((q) => {
    const b = new THREE.Box3();
    if (levels.size) { for (const c of q.group.children) if (!levels.has(c)) b.expandByObject(c); } else b.setFromObject(q.group);
    return b.expandByScalar(-0.1);   // resting on a tile or against the target is not passing through it
  }).filter((b) => !b.isEmpty());
  const tc = new THREE.Box3().setFromObject(target.group).getCenter(V3());   // for a scale lying along z
  const ax = al.axis.clone().normalize(), out = V3();
  const hits = () => {
    g.position.copy(end.pos); g.quaternion.copy(end.quat); g.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(g);
    out.copy(b.getCenter(V3())).sub(tc);
    return others.some((o) => o.intersectsBox(b));
  };
  if (hits()) {
    // toward the camera (it looks from +z), across the scale's axis, where a hand holds it in front
    let away = V3(0, 0, 1).addScaledVector(ax, -ax.z).setY(0);
    if (away.lengthSq() < 1e-6) away = out.addScaledVector(ax, -out.dot(ax)).setY(0);
    if (away.lengthSq() < 1e-6) away.set(1, 0, 0);
    away.normalize();
    for (let k = 0; k < 30 && hits(); k++) end.pos.addScaledVector(away, 0.25);
  }
  g.position.copy(keep[0]); g.quaternion.copy(keep[1]); g.updateMatrixWorld(true);
}

/* ---------- scoop ---------- */

export const scoop = {
  build: V.scoop,
  roles: ['obj', 'from', 'into'],
  propRoles: true,
  carried: true,
  atStart: true,
  chains: 'origin',
  setup({ rest, pos: [tool, src, dst], opts, t0 }, B) {
    if (!V.can(tool, 'scoops')) throw new Error(`spec: scoop '${rest.obj}': not a scoop`);
    if (!isGrams(rest.g)) throw new Error('spec: scoop needs g, the grams it carries');
    const moves = isBox(src) ? scoopOf(B.contentsAt(t0).get(src), rest.g) : {};
    const [key, mL] = Object.entries(moves)[0] || [];
    if (!key) throw new Error(`spec: scoop from '${rest.from}', which holds no powder then`);
    if (!isBox(dst)) throw new Error(`spec: scoop into '${rest.into}', which is not a container`);
    Object.assign(opts, { fill: clamp(mL / tool.capacity, 0.35, 1), color: linHex(substance(key).color) });
    return (rec) => {   // the load leaves the bowl, at a steady rate, as it rolls over
      const [u0, u1] = rec.v.powder.over, raw = (t) => clamp((rec.u(t) - u0) / (u1 - u0));
      B.flow(Object.defineProperties({ from: src, into: dst, moves, rec, raw, k: raw }, { start: { get: () => lerp(rec.t0, rec.t1, u0) }, end: { get: () => lerp(rec.t0, rec.t1, u1) } }));
    };
  },
  caption({ act, t0, t1 }, { say, nameOf, contentsAt }) {   // the grams the bench moved, not the act's
    const into = idOf(act.into), c0 = contentsAt(into, t0), c1 = contentsAt(into, t1);
    const [k, mL] = Object.entries(c1).map(([s, v]) => [s, v - (c0[s] || 0)]).filter(([s, v]) => v > 1e-9 && substance(s).powder).sort((x, y) => y[1] - x[1])[0] || [];
    const g = k ? mL * substance(k).density : 0;
    say(t0, k ? `Add ${g >= 10 ? Math.round(g) : Math.round(g * 100) / 100} g of ${subName(k)} to the ${nameOf(into)}.` : `Scoop from the ${nameOf(idOf(act.from))} into the ${nameOf(into)}.`);
  },
};

/* ---------- read, record ---------- */

/** What an aligned ruler's reading says, by the measure it was laid along. */
const READ_CAPTIONS = {
  length: ({ of, v, drawn }) => `${of} is ${v} long.${drawn ? ` Its swelling is drawn ${drawn.k}× so it shows: its end sits at ${drawn.v}.` : ''}`,
  liquid: ({ v }) => `The liquid stands ${v} high.`,
  foam: ({ v }) => `The foam stands ${v} high.`,
};
/** A value and its unit as said: '4.21 g', and 'pH 4.21'. */
const said = (v, dp, unit) => (unit === 'pH' ? `pH ${v.toFixed(dp)}` : `${v.toFixed(dp)} ${unit}`);

export const read = {
  build: V.read,
  paced: false,
  setup({ rest, pos: [p] }, B) {
    if (!readable(p, B.recs.some((r) => r.al && r.al.tool === p))) throw new Error(`spec: read '${rest.obj}': it has no display, and no align before it laid it against anything`);
  },
  caption(rec, { say, nameOf, the, bench }) {
    const R = bench.reading(rec), v = said(R.value, R.dp, R.unit), says = R.what && READ_CAPTIONS[R.what];
    const drawn = R.drawn != null && Math.abs(R.drawn - R.value) >= 0.05 ? { v: `${R.drawn.toFixed(R.dp)} ${R.unit}`, k: R.exaggerated } : null;
    say(rec.t0, says ? cap(says({ of: the(R.of, { short: true }), v, drawn })) : `The ${nameOf(rec.act.obj, { short: true })} reads ${v}.`);
  },
};

export const record = {
  build: V.record,
  loose: true,
  setup({ rest, t0 }, B) {
    const last = B.recs.filter((r) => r.verb === 'read' && r.t1 <= t0 + 1e-9).pop(), table = B.table;
    if (!last) throw new Error(`spec: record '${rest.obj}' before any read`);
    const col = table && (table.columns || []).find((c) => c.id === rest.column);
    if (!col || filledBy(col)) throw new Error(`spec: record into '${rest.column}': ${!table ? 'the spec has no table' : !col ? 'no such column' : filledBy(col) === 'of' ? 'a setup column fills itself' : 'a derived column fills itself'}`);
    return (rec) => { rec.reads = last; };
  },
  caption({ act, t0, reads }, { say, the, bench, spec, T }) {
    const R = bench.reading(reads), col = (spec.table.columns || []).find((c) => c.id === act.column) || {};
    const textAt = (path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), T);   // a label '@key.path' is the text's
    const label = col.label && col.label[0] !== '@' ? col.label : (T.table || {})[act.column] || (col.label ? textAt(col.label.slice(1)) : null) || act.column;
    say(t0, `Record ${said(R.value, R.dp, R.unit)} for ${the(act.obj, { short: true })}: ${lower(String(label))}.`);
  },
};

/** A read act's value at its end: an instrument's own display, or what an aligned ruler shows of the
 *  measured prop's state, to the ruler's millimetre. { value, unit, dp, of, what, al }, and for a
 *  measure drawn exaggerated, drawn (where its end sits on the scale) and exaggerated (by how much). */
export function readingOf(B, r) {
  const memo = (B.own('read').memo ??= new Map());
  if (memo.has(r)) return memo.get(r);
  const p = B.objOf(r.act.obj), S = B.stateAt(r.t1);
  let out;
  if (p.reads) out = { value: p.reads.value(S.get(p) || p.state || {}), unit: p.reads.unit, dp: p.reads.dp ?? 1, of: r.act.obj, what: null, al: null };
  else {
    const al = B.recs.filter((x) => x.al && x.al.tool === p && x.t1 <= r.t0 + 1e-9).pop().al, st = S.get(al.target) || al.target.state;
    out = { value: round(al.m.value(st, al.target), 1), unit: p.scale.unit || 'cm', dp: 1, of: B.idOfProp(al.target), what: al.what, al };
    // a measure drawn exaggerated (a swollen core): where the drawn end sits on the scale, and by how much
    if (al.m.drawn) Object.assign(out, { drawn: round(al.m.drawn(st, al.target), 1), exaggerated: al.m.exaggerated });
  }
  memo.set(r, out);
  return out;
}

/** What Watch frames for a read: the display, or the stretch of ruler the reading spans. */
export function readFrame(B, r) {
  const R = readingOf(B, r);
  return B.during(r.t1, () => {
    if (R.al) {   // the measured stretch of ruler and the whole prop it measures (a tube's rim with its foam)
      const b = B.boxIn(R.al.target.group, B.root).expandByPoint(R.al.zero).expandByPoint(R.al.zero.clone().addScaledVector(R.al.axis, R.drawn ?? R.value));
      return { center: b.getCenter(V3()), radius: Math.max(1.5, b.getSize(V3()).length() / 2 + 0.5) };
    }
    const p = B.objOf(r.act.obj), a = p.reads.at && p.anchors[p.reads.at], sp = B.space(p);
    sp.updateWorldMatrix(true, true);
    /* The whole instrument and what sits on it (the core on the pan), leaning toward the display so
       its number stays legible. */
    const b = new THREE.Box3().setFromObject(p.group), c = b.getCenter(V3());
    if (a) c.lerp(sp.localToWorld(a.clone()), 0.35);
    return { center: c, radius: Math.max(6, b.getSize(V3()).length() * 0.42) };
  });
}
