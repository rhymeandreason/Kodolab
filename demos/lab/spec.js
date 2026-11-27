/* A lab as data: one procedure clock t, props placed on the bench, verbs laid on windows of t,
 * named quantities of t, setters bound to them, and steps that move t from rest to rest. The
 * spec is what a lab template or a generated app writes; this file is the only code that reads
 * it. strawberry/lab-spec.js is the worked example.
 *
 *   import { runLab } from '../spec.js';
 *   runLab(SPEC, { local: { pulp: makePulp, cell: CellScene } });     // the whole page
 *   const B = buildBench(SPEC, mat, root, local);                       // or just the bench
 *   B.pose(t); B.tick(t, time); B.props.bag; B.q('puff')
 *
 * SPEC
 *   views, controls, start           stage cameras ({ t: [x,y,z], p: [x,y,z] }), orbit limits, the
 *                                    view the page opens on
 *   watch: { rig, special, keepClose }  follow.js's Watch camera
 *   props: [{ id, prop, opts, at, ry, rot, scale, in, orient, pivot, seat, layers, mL }]   built in
 *                                    order. prop: a catalog key ('bag'), a lab.js maker without
 *                                    'make' ('bench'), or a key of `local` (a lab's own make(mat,
 *                                    ctx), ctx = { root, props, point, opts }). opts: the maker's
 *                                    options; an array of them merges, and '@a.b' reads T.a.b.
 *                                    at: a point (below); ry or rot: its rotation (y, or an XYZ
 *                                    euler); in: a prop id to parent it to; orient/pivot wrap it:
 *                                    an inner rotation, and 'center' to turn it about its middle
 *                                    (anchors.center). seat: 'id.anchor', resting on that anchor
 *                                    and turned as that prop is. layers: { name: [color, opacity] }
 *                                    on a prop with addLayer (a test tube), stacked bottom up in
 *                                    order, read as id.layers.name. mL: what its liquid starts with
 *   state: { name: 'expr' }          quantities of t (EXPRESSIONS below)
 *   bind: [[path, expr | [expr...]]] in order, whenever t changes: 'bag.setPuff' calls, 'berry.visible'
 *                                    assigns, 'berry.scale' with three exprs sets a vector
 *   frame: [...]                     every frame, in order, after bind: [path, exprs] as bind, or
 *                                    { turn: id, axis, by }      turn it by `by` rad about its own axis
 *   steps: [{ id, beat, view, targets, captions, run, clicks, clock, why, acts }]
 *     acts: [{ name, verb, obj, ...timing, ...opts }]   a verb from verbs.js (VERBS) posed across a
 *                                    window of the clock. obj is the prop it acts on (pour: into,
 *                                    the target; move: to, a point; transfer: from and into, no
 *                                    obj; attach: to, 'id.anchor' it holds obj at); `to`, `home`,
 *                                    `at`, `over`, `floor` are points, `axis` a vector, `ease` and
 *                                    `*Ease` names, the rest pass as they are. One prop through several acts
 *                                    picks up where the last left it, as in chain(). name: what
 *                                    u(), prog(), stageWin(), `after` and `with` call it
 *       timing                       an act starts where the one before it in its step ends (the
 *                                    step's start, for the first) and runs `len` of clock, or to the
 *                                    step's end. start: offset from the step's start instead;
 *                                    after: an act's name to follow instead; delay: added to the
 *                                    start; with: an act's name, sharing its window and, for a
 *                                    transfer, its flow; span: [t0, t1] outright. A step starts
 *                                    where the one before it stops (its last run `to` or click)
 *       amounts                      mL on pour and transfer: real mL (or 'all', what the source
 *                                    holds when the act starts). into/from name a liquid: 'id' (a
 *                                    prop's liquid) or 'id.layer'; a prop with no liquid, or none,
 *                                    is off the bench (juice from a berry, liquid to waste)
 *       effects                      pour: stream: { color, width, fade }, bubbles: { count, at };
 *                                    transfer: drips: { count, rate, color, opacity, size }. The
 *                                    verb times them (verbs.js)
 *     run: [{ to, dur } | { focus, dur }]   clock to `to` over dur s; or, outside a replay, hold
 *                                    Watch's camera on a close-up
 *     clicks: [[to, dur], ...]       a step clicked several times, one segment each; T.steps[id].
 *                                    hintMore ({n}, {total}) is its hint after the first
 *     captions: [[t, key], ...] | key   T.steps[id].captions[key], the last whose t has passed
 *     clock: { over: [t0, t1], secs }   the card's time-lapse, T.steps[id].clock with {m}, {ss}
 *     beat: index into T.why and each level's views; why: false for none on this step
 *   phases: [{ key, steps: [ids] }]  T.phases[key]
 *   targets: [{ key, obj, anchor, ringShape, ringPlane, ringAround, group }]   T.objects[key];
 *                                    group: more prop ids that click as this one
 *   levels: [{ key, scene, params, views, bg }]   scene: a key of `local` holding a scene module
 *                                    (scene-level.js's contract), text T.levels[key]. params:
 *                                    { param: expr }, the bench's state fed to the scene's set()
 *                                    every frame; { t: 't' } syncs it to the clock. views: one of
 *                                    the scene's views per beat
 *   complete: { view, dur, icon }
 *
 * POINTS: [x, y, z] in bench space; 'id' or 'id.anchor', a prop's origin or anchor in the world;
 * { at: 'id.anchor', add: [dx, dy, dz], level: f, rest: dy, ry, rot }. level puts y at that
 * fraction of the prop's liquid height (levelY); rest puts y where the prop rests on the bench
 * (its minY) plus dy. As a verb's `to`, ry or rot also turns it, and live: true reads it on every
 * pose instead of once at build (a target that moves).
 *
 * LEVELS follow amounts: every liquid a transfer touches, or a prop's mL starts, is a ledger entry.
 * Each pose sums every pour's and transfer's mL so far into each liquid after bind (a bag's puff
 * changes what a volume reads as) and sets it; layers stack on what is under them. Nothing else
 * should set those liquids' levels.
 *
 * EXPRESSIONS: numbers, + - * / ( ), < > <= >= && ||, t (the clock), time (s, frame only),
 * state names, and: ramp(a, b, ease?) 0 → 1 across [a, b] (ease: inOut default, linear, in, out);
 * win(a, b, c, d) up then down; pulse(a, b, n) n squeezes across [a, b]; u(act); prog(act,
 * 'stage', pad0, pad1) linear across that verb stage's stretch of t, padded; stageWin(act,
 * 'stage', a, b, c, d) a window round it; lerp, clamp, min, max, sin, cos, abs, pow;
 * mixColor('#hex', '#hex', k); y('point'); levelY('id', f). Colours: '#hex' is the colour as
 * picked (converted to linear), a number is raw.
 *
 * GAPS: what Strawberry needed that this vocabulary says badly, worst first.
 *   1. No receiver has a capacity, and nothing passes through. Strawberry's bag holds 226 mL and
 *      its tube 51, so what the filter lets through beyond the tube is a second transfer to waste
 *      whose mL is matched by hand. A filter that passes liquid on, and a vessel that overflows,
 *      would let the pour say it once.
 *   2. The clock is still typed where no verb owns it. Step ends (`run` to, clicks), each act's
 *      `len`, and state curves no act stands for (the squeezes, the bag's puff, the foam, the
 *      winding) are clock numbers; a squeeze or a wait as a verb would give them stages to key off.
 *   3. A soft container's shape is not its contents. The bag's puff is a typed curve, so its pour
 *      takes flowEase to look as if the bag folds up as it empties.
 *   4. attach holds to the end of the clock: letting go (back to the bench, into another prop) is
 *      not offered, and while held the prop hovers, lifts and lights with its host.
 *   5. Bespoke systems stay code, named: the pulp is a `local` prop posed by bind and frame entries.
 *   6. Strawberry's levels take t alone. Cell and molecule are scenes now, but each draws every
 *      stage from t's windows, so a level bound to amounts (lysed, salted) would need them split.
 *   7. drops and pipette are not offered: their options nest points the runner does not convert. */
import * as THREE from 'three';
import * as LAB from './lab.js';
import { PROPS as CATALOG } from './props/catalog.js';
import { levelFromScene } from './scene-level.js';

const { clamp, lerp, ph, win, Ease, anim, newSession, disposeTree, toast, isInstant, fmt, T,
  createStage, createMaterials, createInteraction, createLesson, createFollowCam, cueAt, createZoom,
  createIntro, chromeInsets, bindChrome, makeStream, makeBubbles, makeDrips } = LAB;

// verbs whose options are all points, vectors and numbers; drops and pipette nest theirs
const VERBS = { pour: LAB.pour, move: LAB.move, spin: LAB.spin, transfer: LAB.transfer, attach: LAB.attach, discard: LAB.discard, lid: LAB.lid, stir: LAB.stir, dip: LAB.dip };
const ROLES = { pour: ['obj', 'into'], move: ['obj', 'to'], transfer: ['from', 'into'], attach: ['obj', 'to'] };   // a verb's positional arguments; the rest take obj alone
const LIQUID_ROLES = ['into', 'from'];        // read as a liquid: 'id' or 'id.layer'
const TIMING = ['span', 'start', 'after', 'delay', 'len', 'with'];
const POSES = ['to', 'home'];                 // option keys read as a point, turned by ry / rot
const POINTS = ['at', 'over', 'floor'];       // option keys read as points
const VECTORS = ['axis', 'swingAxis', 'clear'];

/* ---------- values ---------- */

const vec = (a) => (a && a.isVector3 ? a.clone() : new THREE.Vector3(...a));
const euler = (r) => new THREE.Quaternion().setFromEuler(new THREE.Euler(...r));
const linHex = (c) => (typeof c === 'string' ? new THREE.Color(c).convertSRGBToLinear().getHex() : c);
const linColor = (c) => (typeof c === 'string' ? new THREE.Color(c).convertSRGBToLinear() : new THREE.Color(c));
const textAt = (path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), T);
function resolveOpts(o) {
  if (Array.isArray(o)) return Object.assign({}, ...o.map(resolveOpts));
  if (typeof o === 'string' && o[0] === '@') return textAt(o.slice(1));
  if (o && typeof o === 'object' && !o.isVector3 && !o.isColor) return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, resolveOpts(v)]));
  return o;
}

/** A catalog key, a lab.js maker without 'make', or a lab's own. */
function makerOf(key, local) {
  if (local[key]) return local[key];
  const c = CATALOG.find((p) => p.key === key);
  const name = c ? (c.call.match(/^(make\w+)\(/) || [])[1] : 'make' + key[0].toUpperCase() + key.slice(1);
  if (!LAB[name]) throw new Error(`spec: no prop '${key}'`);
  return LAB[name];
}

/* ---------- expressions ---------- */

const EASE = { linear: Ease.linear, inOut: Ease.inOut, in: Ease.in, out: Ease.out };

function tokenize(src) {
  const re = /\s*(?:(\d*\.\d+|\d+)|([A-Za-z_]\w*)|('[^']*'|"[^"]*")|(<=|>=|&&|\|\||[-+*/(),<>]))/y;
  const out = [];
  let m;
  re.lastIndex = 0;
  while (re.lastIndex < src.length && (m = re.exec(src))) {
    if (m[1]) out.push({ n: +m[1] }); else if (m[2]) out.push({ id: m[2] }); else if (m[3]) out.push({ s: m[3].slice(1, -1) }); else if (m[4]) out.push({ op: m[4] });
    if (re.lastIndex === m.index) break;
  }
  if (src.slice(re.lastIndex).trim()) throw new Error(`spec: can't read '${src}' at '${src.slice(re.lastIndex)}'`);
  return out;
}

/** Compile an expression to (env) => value. env: { t, time, q(name), fn: { name: (...args) } }. */
export function compile(src) {
  if (typeof src === 'number' || typeof src === 'boolean') return () => src;
  const tk = tokenize(String(src));
  let i = 0;
  const peek = (op) => tk[i] && tk[i].op === op;
  const take = (op) => { if (!peek(op)) throw new Error(`spec: expected '${op}' in '${src}'`); i++; };
  const bin = (next, ops) => () => {
    let a = next();
    while (tk[i] && ops[tk[i].op]) { const f = ops[tk[i++].op], l = a, r = next(); a = (e) => f(l(e), r(e)); }
    return a;
  };
  const primary = () => {
    const x = tk[i++];
    if (!x) throw new Error(`spec: '${src}' ends early`);
    if (x.n != null) return () => x.n;
    if (x.s != null) return () => x.s;
    if (x.op === '(') { const a = or(); take(')'); return a; }
    if (x.op === '-') { const a = primary(); return (e) => -a(e); }
    if (x.id && peek('(')) {
      i++;
      const args = [];
      if (!peek(')')) { args.push(or()); while (peek(',')) { i++; args.push(or()); } }
      take(')');
      const name = x.id;
      return (e) => { const f = e.fn[name]; if (!f) throw new Error(`spec: no function ${name}()`); return f(...args.map((a) => a(e))); };
    }
    if (x.id) {
      const name = x.id;
      if (name === 't') return (e) => e.t;
      if (name === 'time') return (e) => e.time;
      if (EASE[name]) return () => EASE[name];
      return (e) => e.q(name);
    }
    throw new Error(`spec: unexpected '${x.op}' in '${src}'`);
  };
  const mul = bin(primary, { '*': (a, b) => a * b, '/': (a, b) => a / b });
  const add = bin(mul, { '+': (a, b) => a + b, '-': (a, b) => a - b });
  const cmp = bin(add, { '<': (a, b) => a < b, '>': (a, b) => a > b, '<=': (a, b) => a <= b, '>=': (a, b) => a >= b });
  const and = bin(cmp, { '&&': (a, b) => a && b });
  const or = bin(and, { '||': (a, b) => a || b });
  const out = or();
  if (i < tk.length) throw new Error(`spec: '${src}' has more after position ${i}`);
  return out;
}

/* ---------- the bench ---------- */

/** Build the bench a spec describes under root. pose(t) whenever t changes; tick(t, time) every
 *  frame (it poses first if t moved). */
export function buildBench(spec, mat, root, local = {}) {
  const props = {};
  const objOf = (id) => { const p = props[id]; if (!p) throw new Error(`spec: no prop '${id}'`); return p; };
  const space = (p) => p.inner || p.group;

  /** A point ref → a world Vector3 (bench space: root carries no transform). self: the prop
   *  the point is for, whose minY `rest` reads. */
  let building = true;
  function point(ref, self = null) {
    if (Array.isArray(ref) || (ref && ref.isVector3)) return vec(ref);
    if (typeof ref === 'string') ref = { at: ref };
    const [id, anchor] = ref.at.split('.');
    const p = objOf(id);
    if (building) root.updateMatrixWorld(true); else space(p).updateWorldMatrix(true, false);
    const out = anchor ? space(p).localToWorld(p.anchors[anchor].clone()) : p.group.getWorldPosition(new THREE.Vector3());
    if (ref.level != null) out.y = levelY(p, ref.level);
    if (ref.add) out.add(vec(ref.add));
    if (ref.rest != null) out.y = -((self && self.minY) ?? 0) + ref.rest;
    return out;
  }
  const turnOf = (ref) => (ref && ref.rot ? euler(ref.rot) : ref && ref.ry != null ? euler([0, ref.ry, 0]) : null);
  const levelY = (p, f) => (p.levelY ? p.levelY(f) : p.liquid.yAt(f * p.liquid.max));

  const starts = new Map();   // liquid → the mL its prop's `mL` starts it with
  for (const d of spec.props) {
    const make = makerOf(d.prop, local);
    const p = local[d.prop] ? make(mat, { root, props, point, opts: resolveOpts(d.opts || {}) }) : make(mat, resolveOpts(d.opts || {}));
    let g = p.group;
    if (d.orient || d.pivot) {
      if (d.pivot === 'center') p.group.position.y = -p.anchors.center.y;
      let inner = p.group;
      if (d.orient) { inner = new THREE.Group(); inner.rotation.set(...d.orient); inner.add(p.group); }
      g = new THREE.Group();
      g.add(inner);
      p.inner = p.group;
      p.group = g;
    }
    if (d.layers) { p.layers = {}; for (const [k, [c, o]] of Object.entries(d.layers)) p.layers[k] = p.addLayer(linHex(c), o); }
    if (d.mL != null) starts.set(p.liquid, d.mL);
    if (d.seat) {
      const [id, anchor] = d.seat.split('.');
      const host = objOf(id);
      root.updateMatrixWorld(true);
      g.position.copy(space(host).localToWorld(host.anchors[anchor].clone()));
      space(host).getWorldQuaternion(g.quaternion);
    } else if (d.at && g) {
      g.position.copy(d.in ? vec(d.at) : point(d.at));
    }
    if (g) {
      if (d.rot) g.rotation.set(...d.rot); else if (d.ry != null) g.rotation.y = d.ry;
      if (d.scale != null) g.scale.setScalar(d.scale);
      if (g.parent == null) (d.in ? objOf(d.in).group : root).add(g);
    }
    props[d.id] = p;
  }
  root.updateMatrixWorld(true);

  /* Windows: each step starts where the last stopped; its acts follow one another unless timed. */
  const stepEnd = (s, s0) => {
    const tos = s.clicks ? s.clicks.map((c) => c[0]) : (s.run || []).filter((r) => r.to != null).map((r) => r.to);
    return tos.length ? tos[tos.length - 1] : s0;
  };
  const windows = {}, all = [];
  let clock = 0;
  for (const s of spec.steps) {
    const s0 = clock, s1 = stepEnd(s, s0);
    let prev = null;
    for (const a of s.acts || []) {
      const ref = (nm) => { const w = windows[nm]; if (!w) throw new Error(`spec: no earlier act '${nm}'`); return w; };
      let span = a.span;
      if (!span && a.with) span = ref(a.with);
      if (!span) {
        const t0 = (a.start != null ? s0 + a.start : a.after ? ref(a.after)[1] : prev ? prev.span[1] : s0) + (a.delay || 0);
        span = [t0, a.len != null ? t0 + a.len : s1];
      }
      prev = { ...a, span, n: all.length };
      all.push(prev);
      if (a.name) windows[a.name] = span;
    }
    clock = s1;
  }

  /* Liquids: refs, and the ledger that sums every transfer into them. */
  const vessel = (ref) => {   // 'id' → the prop; 'id.layer' → a prop-like view of that layer
    if (ref == null) return null;
    const [id, layer] = ref.split('.');
    const p = objOf(id);
    if (!layer) return p;
    const l = p.layers && p.layers[layer];
    if (!l) throw new Error(`spec: '${id}' has no layer '${layer}'`);
    return { group: p.group, anchors: p.anchors, radius: p.radius, liquid: l };
  };
  const stackOf = new Map();   // layer liquid → its prop's layers, bottom up
  for (const p of Object.values(props)) if (p.layers) { const list = Object.values(p.layers); list.forEach((l) => stackOf.set(l, list)); }
  const held = (l) => l.volumeAt(l.level) - l.volumeAt(l.base);
  const owned = new Map(starts);   // liquid → mL at t = 0
  const own = (l) => { if (!l) return; for (const x of stackOf.get(l) || [l]) if (!owned.has(x)) owned.set(x, held(x)); };
  [...starts.keys()].forEach(own);
  const flows = [];   // { from, into, mL, k(u), rec }
  const volumes = (t) => {
    const vol = new Map(owned);
    for (const f of flows) {
      const m = f.mL * f.k(f.rec.u(t));
      if (f.from) vol.set(f.from, vol.get(f.from) - m);
      if (f.into) vol.set(f.into, vol.get(f.into) + m);
    }
    return vol;
  };
  const setLevels = (t) => {
    const vol = volumes(t), done = new Set();
    for (const [l, v] of vol) {
      const stack = stackOf.get(l);
      if (!stack) { l.setVolume(Math.max(0, v)); continue; }
      if (done.has(stack)) continue;
      done.add(stack);
      let c = 0;
      for (const x of stack) {
        const f0 = x.levelAt(c) / x.max;
        c += Math.max(0, vol.get(x));
        x.setRange(f0, x.levelAt(c) / x.max);
      }
    }
  };

  /* Effects a verb owns, made here because verbs.js has no materials. */
  const effects = (verb, o) => {
    const out = {};
    if (o.stream) Object.assign(out, { stream: makeStream(mat, root, { color: linHex(o.stream.color) }), width: o.stream.width ?? 0.17, fade: o.stream.fade ?? null });
    if (o.bubbles) out.bubbles = { mesh: makeBubbles(mat, root, { count: o.bubbles.count || 16 }), at: o.bubbles.at };
    if (o.drips) {
      const d = o.drips;
      out.drips = { mesh: makeDrips(mat, root, { count: d.count, color: linHex(d.color ?? 0xe3346a), opacity: d.opacity, size: d.size }), rate: d.rate ?? 1.4 };
    }
    return out;
  };

  /* Acts, built in clock order; one object's later acts start where its earlier ones end. */
  const acts = all.slice().sort((a, b) => a.span[0] - b.span[0] || a.n - b.n);
  const byName = {}, chains = new Map(), loose = [], recs = [];
  for (const a of acts) {
    const { name, verb, span, n, ...rest } = a;
    if (!VERBS[verb]) throw new Error(`spec: no verb '${verb}'`);
    const roles = ROLES[verb] || ['obj'];
    const self = rest.obj ? objOf(rest.obj) : null;
    let live = false;
    const asPoint = (k, v) => {
      const at = () => (POSES.includes(k) && turnOf(v) ? { pos: point(v, self), quat: turnOf(v) } : point(v, self));
      if (v && v.live) { live = true; return at; }
      return at();
    };
    const pos = roles.map((r) => {
      if (verb === 'attach' && r === 'to') return null;
      if (LIQUID_ROLES.includes(r)) return vessel(rest[r]);
      return POSES.includes(r) || POINTS.includes(r) ? asPoint(r, rest[r]) : objOf(rest[r]);
    });
    const opts = {};
    for (const [k, v] of Object.entries(rest)) {
      if (roles.includes(k) || TIMING.includes(k) || ['stream', 'bubbles', 'drips'].includes(k)) continue;
      if (POSES.includes(k) || POINTS.includes(k)) opts[k] = asPoint(k, v);
      else if (VECTORS.includes(k) && Array.isArray(v)) opts[k] = vec(v);
      else if (/^ease$|Ease$/.test(k) && typeof v === 'string') opts[k] = EASE[v];
      else opts[k] = v;
    }
    if (verb === 'attach') {   // to: 'id.anchor', held in that prop's own space
      const [id, anchor] = rest.to.split('.'), host = objOf(id);
      pos[1] = space(host);
      if (anchor) opts.at = host.anchors[anchor];
    }
    Object.assign(opts, effects(verb, rest));
    if (verb === 'pour' || verb === 'transfer') {
      opts.levels = false;
      const vol = volumes(span[0]);
      [...vol].forEach(([l, v]) => (stackOf.has(l) ? null : l.setVolume(Math.max(0, v))));   // what the verb reads as it builds (pour's tilt)
      if (rest.mL === 'all') {
        const src = verb === 'pour' ? pos[0].liquid : pos[0]?.liquid;
        if (!src || !vol.has(src)) throw new Error(`spec: mL 'all' needs a source the ledger holds`);
        opts.mL = vol.get(src);
      }
      if (rest.with) {
        const w = byName[rest.with];
        if (!w || !w.v.transfers) throw new Error(`spec: '${rest.with}' moves no liquid to flow with`);
        Object.assign(opts, { over: w.v.transfers[0].over, ease: w.v.transfers[0].ease });
      }
    }
    const g = verb === 'transfer' ? null : pos[0].group;
    const prior = g ? chains.get(g) || [] : [];
    prior.forEach((v) => v.v.pose(1));
    const v = VERBS[verb](...pos, opts);
    const rec = { v, t0: span[0], t1: span[1], obj: g, late: live || verb === 'attach' };
    rec.u = (t) => clamp((t - rec.t0) / (rec.t1 - rec.t0));
    rec.secs = (t) => ((t - rec.t0) / (rec.t1 - rec.t0)) * v.dur;   // past either end too, for effects that outlast the verb
    rec.edge = (stage) => { const [s0, s1] = v.stages[stage]; return [lerp(rec.t0, rec.t1, s0), lerp(rec.t0, rec.t1, s1)]; };
    if (g) { prior.push(rec); chains.set(g, prior); } else loose.push(rec);
    for (const f of v.transfers || []) { own(f.from); own(f.into); flows.push({ ...f, rec }); }
    recs.push(rec);
    if (name) byName[name] = rec;
  }
  for (const list of chains.values()) for (let k = list.length - 1; k >= 0; k--) list[k].v.pose(0);
  // chains that read another prop as they pose (a live target, an attach) go after the rest
  const order = [...chains.values()].sort((a, b) => a.some((r) => r.late) - b.some((r) => r.late));
  const showing = recs.filter((r) => r.v.fx);
  building = false;

  /* Expressions */
  const env = { t: 0, time: 0, memo: {}, q: null, fn: null };
  const stateFns = Object.fromEntries(Object.entries(spec.state || {}).map(([k, src]) => [k, compile(src)]));
  env.q = (name) => {
    if (name in env.memo) return env.memo[name];
    if (!stateFns[name]) { if (byName[name]) return name; throw new Error(`spec: no quantity or act '${name}'`); }   // an act, as u(), prog() and stageWin() take it
    return (env.memo[name] = stateFns[name](env));
  };
  const actOf = (name) => { const a = byName[name]; if (!a) throw new Error(`spec: no act '${name}'`); return a; };
  env.fn = {
    ramp: (a, b, ease) => ph(env.t, a, b, ease || Ease.inOut),
    win: (a, b, c, d) => win(env.t, a, b, c, d),
    pulse: (a, b, n) => Math.pow(Math.max(0, Math.sin(((env.t - a) / (b - a)) * Math.PI * 2 * n)), 2),
    u: (name) => actOf(name).u(env.t),
    prog: (name, stage, p0 = 0, p1 = 0) => { const [f0, f1] = actOf(name).edge(stage); return ph(env.t, f0 + p0, f1 + p1, Ease.linear); },
    stageWin: (name, stage, a, b, c, d) => { const [f0, f1] = actOf(name).edge(stage); return win(env.t, f0 + a, f0 + b, f1 + c, f1 + d); },
    lerp, clamp, min: Math.min, max: Math.max, sin: Math.sin, cos: Math.cos, abs: Math.abs, pow: Math.pow,
    mixColor: (a, b, k) => linColor(a).lerp(linColor(b), k),
    y: (ref) => point(ref).y,
    levelY: (id, f) => levelY(objOf(id), f),
  };
  const evalAt = (fn) => fn(env);

  /** 'bag.liquid.setFraction' → { target, key } */
  const pathOf = (path) => {
    const parts = path.split('.');
    const p = objOf(parts[0]);
    let o = p.group && !(parts[1] in p) ? p.group : p;   // 'berry.scale' is the prop's group's
    for (const k of parts.slice(1, -1)) o = o[k];
    return { o, key: parts[parts.length - 1] };
  };
  const binder = ([path, src]) => {
    const fns = (Array.isArray(src) ? src : [src]).map(compile);
    const { o, key } = pathOf(path);
    if (typeof o[key] === 'function') return () => o[key](...fns.map(evalAt));
    if (o[key] && o[key].isVector3) return () => o[key].set(...(fns.length === 1 ? [0, 0, 0].map(() => evalAt(fns[0])) : fns.map(evalAt)));
    return () => { o[key] = evalAt(fns[0]); };
  };
  const binds = (spec.bind || []).map(binder);

  /* Frame entries */
  const tmpQ = new THREE.Quaternion();
  const base = new Map();   // an object's turn as pose() left it, for frame turns
  const frames = (spec.frame || []).map((f) => {
    if (Array.isArray(f)) return binder(f);
    if (f.turn) {
      const g = objOf(f.turn).group, ax = vec(f.axis || [0, 1, 0]).normalize(), by = compile(f.by);
      base.set(g, null);
      return () => { g.quaternion.copy(base.get(g)).multiply(tmpQ.setFromAxisAngle(ax, evalAt(by))); };
    }
    throw new Error(`spec: frame entry ${JSON.stringify(f)}`);
  });
  const drawEffects = () => { root.updateMatrixWorld(); for (const r of showing) r.v.fx(r.secs(env.t), env.time); };

  let posedAt = NaN;
  function pose(t) {
    posedAt = env.t = t;
    env.memo = {};
    for (const list of order) {
      let i = 0;
      while (i < list.length - 1 && t >= list[i + 1].t0) i++;
      for (let k = list.length - 1; k > i; k--) list[k].v.pose(0);
      for (let k = 0; k < i; k++) list[k].v.pose(1);
      list[i].v.pose(list[i].u(t));
    }
    for (const r of loose) r.v.pose(r.u(t));
    root.updateMatrixWorld();
    binds.forEach((b) => b());
    setLevels(t);
    drawEffects();
    for (const g of base.keys()) base.set(g, g.quaternion.clone());
  }
  function tick(t, time) {
    if (t !== posedAt) pose(t);
    env.time = time;
    frames.forEach((f) => f());
    drawEffects();
  }
  /** fn compiled by compile(), at the last pose and frame */
  const value = (fn) => fn(env);
  return { pose, tick, props, point, q: env.q, value, acts: byName, volumes };
}

/* ---------- the page ---------- */

/** Mount a whole lab from its spec: stage, bench, steps, Watch camera, zoom levels, intro. */
export function runLab(spec, { local = {} } = {}) {
  const $ = (s) => document.querySelector(s);
  const views = Object.fromEntries(Object.entries(spec.views).map(([k, v]) => [k, { t: vec(v.t), p: vec(v.p) }]));
  const stage = createStage({ canvas: $('#scene'), views, controls: spec.controls, insets: (w, h) => chromeInsets(w, h) });
  const mat = createMaterials(stage);
  const lastBeat = Math.max(...spec.steps.map((s) => s.beat ?? 0));

  let S = { t: 0, clicks: {} };
  let root = null, B = null, lesson, ix, follow;
  const beatOf = () => { const s = STEPS[lesson ? lesson.step : 0]; return s ? s.beat : lastBeat; };
  const levelOf = (l) => {
    const params = Object.entries(l.params || {}).map(([k, src]) => [k, compile(src)]);
    return levelFromScene(local[l.scene], {
      env: stage.env, text: T.levels[l.key], stepIds: l.views, view: (v) => v,
      params: () => (B ? Object.fromEntries(params.map(([k, fn]) => [k, B.value(fn)])) : {}),
    });
  };
  const zoom = spec.levels && spec.levels.length ? createZoom(stage, {
    levels: spec.levels.map((l) => ({ key: l.key, world: levelOf(l), name: T.levels[l.key].name, meta: T.levels[l.key].meta, bg: l.bg })),
    getT: () => S.t,
    getStep: beatOf,
  }) : null;

  function rebuild() {
    if (root) { stage.scene.remove(root); disposeTree(root); }
    ix.clear();
    root = new THREE.Group();
    stage.scene.add(root);
    S = { t: 0, clicks: {} };
    B = buildBench(spec, mat, root, local);
    for (const d of spec.targets || []) {
      const info = { ...T.objects[d.key] };
      if (d.anchor) info.anchor = vec(d.anchor);
      for (const k of ['ringShape', 'ringPlane']) if (d[k]) info[k] = d[k];
      if (d.ringAround) info.ringAround = B.props[d.ringAround].group;
      ix.register(d.key, B.props[d.obj || d.key].group, info);
      (d.group || []).forEach((id) => ix.addGroup(d.key, B.props[id].group));
    }
  }

  const clockTo = (t1, dur) => { const t0 = S.t; return anim(dur, (e, k) => { S.t = lerp(t0, t1, k); }, Ease.linear); };
  const close = (v, dur) => { if (!isInstant()) { follow.hold(); stage.focus(v, dur); } };
  const runList = async (list) => { for (const r of list) { if (r.focus) close(r.focus, r.dur); else await clockTo(r.to, r.dur); } };

  const STEPS = spec.steps.map((d) => {
    const tx = T.steps[d.id];
    const C = tx.captions || {};
    const s = { id: d.id, beat: d.beat, title: tx.title, short: tx.short, action: tx.action, hint: tx.hint, detail: tx.detail, targets: d.targets, view: d.view };
    if (Array.isArray(d.captions)) { const list = d.captions.map(([t, k]) => [t, C[k]]); s.caption = () => cueAt(list, S.t); } else if (d.captions) s.caption = C[d.captions];
    if (d.why === false) s.noWhy = true; else s.why = T.why[d.why ?? d.beat].lab;
    if (d.clicks) {
      const n = d.clicks.length;
      const count = () => S.clicks[d.id] || 0;
      s.run = async () => { const k = count(); if (k >= n) return; S.clicks[d.id] = k + 1; await clockTo(...d.clicks[k]); };
      s.isDone = () => count() >= n;
      s.progress = () => count() / n;
      if (tx.hintMore) s.hint = () => (count() === 0 ? tx.hint : fmt(tx.hintMore, { n: count(), total: n }));
    } else {
      s.run = () => runList(d.run);
    }
    if (d.clock) {
      const [c0, c1] = d.clock.over;
      s.clock = () => {
        if (S.t < c0) return null;
        const sec = Math.round(Math.min(1, (S.t - c0) / (c1 - c0)) * d.clock.secs);
        return fmt(tx.clock, { m: Math.floor(sec / 60), ss: String(sec % 60).padStart(2, '0') });
      };
    }
    return s;
  });
  const PHASES = spec.phases.map((p) => ({ ...T.phases[p.key], steps: p.steps }));

  let firstEnter = true;
  lesson = createLesson({
    zoom,
    levelWhy: (k, s) => (s && s.noWhy ? null : T.why[s ? s.beat : lastBeat][k]),
    steps: STEPS,
    phases: PHASES,
    rebuild,
    panel: $('#stepsPanel'),
    completeHint: T.complete.hint,
    completeWhy: T.why[lastBeat].lab,
    completeCaption: T.complete.caption,
    onEnter: (step) => {
      requestAnimationFrame(() => stage.resize());   // the card's new height changes the free area
      zoom?.onStep();
      if (!step) { const c = spec.complete || {}; if (c.view) stage.focus(c.view, c.dur); toast(T.complete.toast, { icon: c.icon }); return; }
      if (firstEnter) { firstEnter = false; intro.started.then(() => stage.focus(step.view, 2.2)); return; }   // the opening move, after Start
      stage.focus(step.view);
    },
  });
  ix = createInteraction(stage, {
    zoom, targets: lesson.targets, busy: lesson.isBusy, onClick: lesson.click, status: lesson.status,
    markerStyle: new URLSearchParams(location.search).get('marker') || 'circle',
  });
  const w = spec.watch || {};
  follow = createFollowCam(stage, ix, {
    acting: lesson.acting,
    watching: () => lesson.mode === 'watch',
    ...(w.rig ? { rig: { t: vec(w.rig.t), p: vec(w.rig.p) } } : {}),
    special: w.special, keepClose: w.keepClose,
  });

  function restart() { newSession(); firstEnter = false; lesson.restart(); }

  stage.onFrame((dt, now) => {
    lesson.update(dt);
    follow.update(dt);
    if (B) B.tick(S.t, now / 1000);
    zoom?.update(dt);
    ix.update();
  });

  const intro = createIntro(stage);
  bindChrome({ stage, zoom, restart, expose: { get S() { return S; }, get B() { return B; }, lesson, ix, stage, follow, zoom, STEPS, intro, spec } });
  stage.focus(views[spec.start], 0);
  lesson.start();
  stage.start();
  return { stage, lesson, get B() { return B; }, get S() { return S; } };
}
