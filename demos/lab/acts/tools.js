/* What a hand tool does: label, stir, dip, spin, bore, cut.
 *
 * label: a marker writes on a prop, a letter at a time. It sets the prop's `label` and `ink`.
 * stir and dip go below the liquid and inside the walls of the vessel their `at` names. */
import * as THREE from 'three';
import { clamp, lerp, Ease } from '../core/math.js';
import * as V from '../verbs.js';
import { LABEL_MAX } from '../limits.js';
import { labelText } from './tools.check.js';
import { isBox, ownBox } from './shared.js';
import { idOf } from './words.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/* ---------- label ---------- */

export const label = {
  build: (marker, on, o) => V.label(marker, o),
  roles: ['obj', 'on'],
  carried: true,
  atStart: true,
  setup({ rest, pos: [marker, host], opts }, B) {
    if (!V.can(marker, 'marks')) throw new Error(`spec: label '${rest.obj}': not a marker`);
    if (!V.can(host, 'labels')) throw new Error(`spec: label on '${rest.on}': it takes no label`);
    const text = labelText(rest.text);
    if (!text) throw new Error(`spec: label needs text, 1 to ${LABEL_MAX} characters`);
    const at = B.worldAt(host, host.anchors.label), mid = B.worldAt(host, new THREE.Vector3(0, host.anchors.label.y, 0));
    Object.assign(opts, { at, normal: at.clone().sub(mid).setY(0), w: clamp(0.22 * text.length, 0.4, 1.6) });
    return (rec) => {
      const [w0, w1] = rec.v.writes, u = (t) => clamp((rec.u(t) - w0) / (w1 - w0));
      B.event(host, { get t0() { return lerp(rec.t0, rec.t1, w0); }, rec, at: (t) => { const k = Math.ceil(u(t) * text.length - 1e-9); return k > 0 ? { label: text.slice(0, k), ink: marker.ink } : {}; } });
    };
  },
  caption({ act, t0, t1 }, { say, nameOf, bench }) {
    const text = (bench.state ? bench.state(t1)?.[act.on]?.label : null) || act.text;
    say(t0, `Label the ${nameOf(act.on)} "${text}".`);
  },
};

/* ---------- stir, dip ---------- */

/** Where a tool put into a vessel goes on a generated bench: below its liquid, whichever anchor names
 *  the vessel (a model writes "beaker.mouth" as it would for a pour). Sets opts.at unless the act
 *  gives a level or an offset, whose height stands. { y, topY (the rim), R (inside its walls) }, or
 *  null when `at` names no vessel. On a hand-placed bench only an act with tipDown: true asks for this. deep(floorY, surfaceY, wet) → the height the tool's tip goes to. */
function under({ rest, opts, t0 }, B, deep) {
  const id = typeof rest.at === 'string' ? B.idOf(rest.at) : typeof rest.at?.at === 'string' ? B.idOf(rest.at.at) : null;
  if (!(B.generated || rest.tipDown) || !id || !B.props[id] || !B.walled(B.objOf(id))) return null;
  const host = B.objOf(id), a = host.anchors;
  B.setAt(t0);
  const fl = B.worldAt(host, a.floor || V3()), topY = B.worldAt(host, a.top || a.mouth || a.floor).y;
  const sy = host.liquid?.surfaceY ? host.liquid.surfaceY() : null;
  const y = deep(fl.y, sy, sy != null && sy > fl.y + 0.3);
  if (typeof rest.at === 'string') opts.at = V3(fl.x, y, fl.z);
  return { y, topY, R: B.innerR(host) };
}

export const stir = {
  build: V.stir,
  chains: 'origin',
  aim(A, B) {
    const { opts } = A, In = under(A, B, (fl, sy, wet) => (wet ? Math.min(fl + 0.5, sy - 0.2) : fl + 0.4));
    if (!In) return;
    opts.r = Math.min(opts.r ?? 1.3, Math.max(0.15, In.R * 0.45));   // it circles inside the walls
    opts.lean = Math.min(opts.lean ?? 0.16, Math.atan2(Math.max(0, In.R - 0.15 - opts.r), Math.max(0.1, In.topY - (opts.at?.y ?? In.y))));
  },
  caption: ({ act, t0 }, { say, nameOf }) => say(t0, `Stir the ${nameOf(act.obj)}.`),
};

export const dip = {
  build: V.dip,
  aim(A, B) {
    const { rest, opts, self, next } = A;
    if (!under(A, B, (fl, sy, wet) => (wet ? Math.max(fl + 0.3, sy - 0.8) : fl + 0.3))) return;
    if (opts.quat == null && self) tipDown(self, rest, opts, B);
    if (rest.back == null && !(next && next.obj === rest.obj && next.verb !== 'read')) opts.back = true;   // home unless its next act carries it on
  },
  caption: ({ act, t0 }, { say, nameOf }) => say(t0, `Dip the ${nameOf(act.obj)}.`),
};

/** A tool lying on the bench turns tip-down to go in. */
function tipDown(self, rest, opts, B) {
  const g = self.group, lb = ownBox(g), size = lb.getSize(V3()), long = Math.max(size.x, size.y, size.z);
  let along = lb.getCenter(V3());   // origin at the tip: the handle runs toward the centre
  const tip = self.anchors?.tip?.isVector3 && self.anchors.tip.length() > 0.2 * long ? self.anchors.tip : null;   // a pH strip's pad: origin mid-way, tip at one end
  if (tip) along = tip.clone().negate();
  else if (along.length() < 0.2 * long) along = V3(+(size.x === long), +(size.y === long && size.x !== long), +(size.z === long && size.x !== long && size.y !== long));   // origin mid-way (a strip): its long axis
  if (along.lengthSq() > 1e-6 && along.clone().normalize().applyQuaternion(g.quaternion).y < 0.9) opts.quat = new THREE.Quaternion().setFromUnitVectors(along.normalize(), V3(0, 1, 0));
  if (tip) opts.at = (opts.at || B.point(rest.at)).clone().sub(tip.clone().applyQuaternion(opts.quat || g.quaternion));
}

/* ---------- spin ---------- */

export const spin = {
  build: V.spin,
  aim({ opts, self }, B) {   // on a generated bench a prop turns about its middle
    if (!B.generated || !self || opts.pivot != null) return;
    const g = self.group, par = g.parent || B.root;
    g.updateWorldMatrix(true, false);
    opts.pivot = par.worldToLocal(self.anchors?.center ? g.localToWorld(self.anchors.center.clone()) : new THREE.Box3().setFromObject(g).getCenter(V3()));
  },
  state(B, p, t, st) {   // what a tool carries winds up as the tool is spun (DNA on a skewer)
    if (!p.behaviours.includes('forms')) return;
    const winds = (B.own('spin').winds ??= new Map());   // prop → the spins of the tool it rides
    if (!winds.has(p)) {
      const on = B.recs.find((r) => r.verb === 'attach' && r.act.obj && B.objOf(r.act.obj) === p);
      winds.set(p, on ? B.recs.filter((r) => r.verb === 'spin' && r.obj === B.objOf(on.act.to.split('.')[0]).group && r.t0 >= on.t0) : null);
    }
    const spins = winds.get(p);
    if (spins) st.wound = spins.reduce((m, r) => Math.max(m, Ease.inOut(r.u(t))), 0);
  },
  caption({ act, t0 }, { say, nameOf, attachedTo, groupOf }) {
    const id = act.obj, held = attachedTo(id, t0), turn = groupOf(id) === 'Hand tools' ? 'Twirl' : 'Spin', n = act.turns ?? 1;
    say(t0, `${turn} the ${nameOf(id)}${n > 1 ? ` ${n} times` : ''}${held.length ? ` to wind up the ${nameOf(held[0])}` : ''}.`);
  },
};

/* ---------- bore ---------- */

/* The borer pushes a core out of a specimen: the core is a second prop the verb poses, on its own
   chain (rec.sides). */
export const bore = {
  build: V.bore,
  roles: ['obj', 'into'],
  carried: true,
  atStart: true,
  chains: 'origin',
  /* On a generated bench with no `to` the core lands beside the specimen, clear of the cores already
     there, and that is where a put-back returns it. */
  start({ rest }, B) {
    if (!B.generated || !rest.core || rest.to != null || !rest.into) return;
    const b = B.bornBox.get(B.objOf(B.idOf(rest.into)));
    rest.to = [b.max.x + 3.5, 0, (b.min.z + b.max.z) / 2];
    B.home.set(rest.core, rest.to);
  },
  setup({ rest, pos: [tool, target], opts, t0 }, B) {
    const core = rest.core ? B.objOf(rest.core) : null;
    // a core is as long as the borer goes in (verbs.js bore: the next site's depth, else 4)
    const cored = core?.clips?.bore ? (st) => {
      const site = !rest.at && target.sites?.length ? target.sites[Math.min((target._bores || 0) + 1, target.sites.length) - 1] : null;
      return core.clips.bore.at(1, st, { length: rest.depth ?? site?.depth ?? 4, diameter: 2 * (tool.ri ?? 0.4) });
    } : null;
    const landed = core ? B.landing(core, rest.to, t0, cored) : null;
    if (core) B.leave(core, t0);
    if (landed) opts.to = landed.pose;
    const on = landed ? landed.host : B.hostOf(rest.to);
    opts.onto = on ? on.group : B.root;   // what the core is pushed out onto
    return (rec) => {
      if (!core) return;
      B.moved(core, { into: on && isBox(on) ? on : null, on, rec: rec.sides[0] });
      if (landed) B.lands(core, landed, rec);
    };
  },
  caption(rec, { say, nameOf }) {
    const a = rec.act, into = idOf(a.into);
    say(rec.t0, `Bore a core from the ${nameOf(into)} with the ${nameOf(a.obj)}.`);
    if (a.core && rec.edge) say(rec.edge('eject')[0], `Push the core out onto the ${nameOf(idOf(a.to) || into)}.`, true);
  },
};

/* ---------- cut ---------- */

export const cut = {
  build: V.cut,
  roles: ['obj', 'into'],
  carried: true,
  atStart: true,
  chains: 'origin',
  caption({ act, t0, t1 }, { say, nameOf, the, bench }) {   // the length it reached: a cut only shortens
    const into = idOf(act.into), got = bench.state ? bench.state(t1 + 1e-6)[into]?.length : null;
    const len = typeof got === 'number' ? `${Math.round(got * 10) / 10} cm` : 'length';
    say(t0, `Trim ${the(into)} to ${len} with the ${nameOf(act.obj)}.`);
  },
};
