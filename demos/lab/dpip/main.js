/* DPIP photosynthesis: isolated spinach chloroplasts reduce blue DPIP in light (the Hill reaction).
 * Five cuvettes (a blank, light, dark, boiled, no chloroplasts) under a lamp behind a heat sink,
 * read for %T at 605 nm every 5 minutes, graphed in the panel.
 *
 * Bench state is S, recreated by rebuild(): one 0..1 progress per action (S.heat, S.fill.*, S.foil,
 * S.blank, S.start, S.read[k]) and the run clock S.min, which the watch steps scrub. pose() places
 * everything from S alone, so replays and scrubbing agree. Readings are drawn once per session (R)
 * and appear in the panel as the read animation reaches each cuvette. */
import * as THREE from 'three';
import {
  V3, Q, clamp, lerp, smooth, Ease, anim, newSession, reseed, gauss, disposeTree, toast,
  createStage, createMaterials, createInteraction, createLesson, createFollowCam, createIntro, createZoom, chromeInsets, bindChrome, PHONE,
  toLinear, makeBench, makeLamp, makeBeaker, makeReagentBottle, makeIceBath, makePipette, makeMicropipette, makePipetteRack, makeSyringe, SYRINGE_ML, SYRINGE_BOT, makeTimer, makeTubeRack, T, fmt,
  makeSpectrophotometer, makeCuvette,
} from '../lab.js';
import { READ_MIN, RUN_MIN, NM, DROPS, STEP_IDS, CUVETTES, COLORS, drawRates, oxidized, transmittance } from './model.js';
import { createChloro } from './chloro.js';
import { createMolecule } from './molecule.js';

const $ = (s) => document.querySelector(s);
const ph = (t, a, b, ease = Ease.inOut) => ease(clamp((t - a) / (b - a)));
const win = (t, a, b, c, d) => ph(t, a, b) * (1 - ph(t, c, d));
const N = CUVETTES.length;
const TESTS = [1, 2, 3, 4];               // the cuvettes read and graphed (all but the blank)
const DROP_ML = 0.05 * DROPS;

// =========================================================================
// Layout and views
// =========================================================================
/* The lamp stands at the left with its head reaching right; the heat sink goes under its head and
 * the rack of cuvettes beside it. Bottles at the back, the chloroplasts on ice at the front left,
 * the spectrophotometer at the right. */
const POS = {
  lamp: V3(-36, 0, 2), sinkHome: V3(-22, 0, 20), sink: V3(-11, 0, 2), rack: V3(4, 0, 4),
  buffer: V3(-6, 0, -15), water: V3(5, 0, -16), dpip: V3(16, 0, -15), pipRack: V3(5, 0, -25), syrRest: V3(1, 0.85, -9),   // lying, nozzle toward +x
  ice: V3(-24, 0, -14), spec: V3(31, 0, -3), timer: V3(21, 0, 15),
};
const Q_LAMP = Q(0, Math.PI / 2, 0);
const Q_SPEC = Q(0, -0.45, 0);
const Q_LIE = Q(0, 0, Math.PI / 2);       // a pipette lying with its bulb toward −x
const QI = new THREE.Quaternion();
const PIPETTES = {                        // transfer pipettes for drops, lying in front of their source
  water: { rest: V3(10, 0.32, -9) }, live: { rest: V3(-18, 0.32, -5) }, boiled: { rest: V3(-18, 0.32, -2.5) },
};
/* 1 mL portions go by P1000, one per reagent, so each keeps its tip on between uses. Rack slot order. */
const MICRO = ['buffer', 'dpip'];
const MICRO_UL = 1000;
const STOCK = { live: V3(-25.3, 0, -14), boiled: V3(-22.7, 0, -14) };

const VIEWS = {
  overview: { t: V3(2, 6, 0), p: V3(2, 62, 86) },
  setup: { t: V3(-12, 19, 2), p: V3(-10, 45, 70) },   // the lamp's label below the top bar
  rack: { t: V3(5, 10.5, -2), p: V3(6, 33.5, 42) },   // the bottles' labels below the top bar
  ice: { t: V3(-12, 5, -5), p: V3(-9, 32, 42) },     // the bowl clear of the procedure panel
  spec: { t: V3(20, 6, 0), p: V3(18, 32, 52) },
  run: { t: V3(-4, 8, 3), p: V3(-2, 26, 50) },
  done: { t: V3(8, 5, 0), p: V3(8, 48, 66) },
};

// =========================================================================
// Stage and zoom levels
// =========================================================================
const PANEL_W = 340;
const panelOpen = () => document.body.classList.contains('dp-panel-open');
const stage = createStage({
  canvas: $('#scene'),
  views: VIEWS,
  controls: { minDistance: 6, maxDistance: 170 },
  insets: (w, h) => {
    const r = chromeInsets(w, h, { bottom: w > PHONE || !panelOpen() ? [] : ['.dp-panel'] });
    if (w > PHONE && panelOpen()) r.right = Math.min(PANEL_W + 24, w * 0.32);
    return r;
  },
});
const mat = createMaterials(stage);

let S = null, B = null, R = null, root = null;
let lesson, ix;
const PANEL = { focus: 1, answer: null };   // the panel's focus pick and the answer: off the bench, a rebuild keeps them

const stepId = () => (lesson && STEPS[lesson.step] ? STEPS[lesson.step].id : null);
const lampK = () => (S ? ph(S.read[0], 0.9, 1) : 0);

// =========================================================================
// Who gets what, and when: the pipette and cuvette plans every pose and colour reads
// =========================================================================
/* A transfer pipette run: draw from the source in [0.1, 0.2], then one window per destination across
 * [0.2, 0.9], dispensing in the middle of each. dispensed(k, n, j) is how much destination j has had. */
const DST = [0.2, 0.9];
const dispensed = (k, n, j) => { const w = (DST[1] - DST[0]) / n, a = DST[0] + j * w; return ph(k, a + w * 0.5, a + w * 0.8, Ease.linear); };
/* A micropipette run: off the rack in [0, MR[0]], back on in [MR[1], 1], and one equal window per
 * stroke between. A stroke draws at most the set volume, so 3 mL is three strokes into one cuvette. */
const MR = [0.08, 0.92];
const STROKE = { draw: [0.27, 0.45], out: [0.74, 0.88], blow: [0.88, 0.91] };
const STROKES = Object.fromEntries(MICRO.map((r) => [r, CUVETTES.flatMap((c, i) => {
  const n = Math.ceil(c[r] * 1000 / MICRO_UL - 1e-9);
  return Array.from({ length: n }, () => ({ i, ml: c[r] / n }));
})]));
const strokeAt = (k, n) => { const w = (MR[1] - MR[0]) / n, x = (k - MR[0]) / w, j = clamp(Math.floor(x), 0, n - 1); return { j, u: clamp(x - j) }; };
/** mL of reagent r in cuvette i at run progress k. */
function delivered(r, k, i) {
  const L = STROKES[r], w = (MR[1] - MR[0]) / L.length;
  return L.reduce((v, s, j) => (s.i !== i ? v : v + s.ml * ph((k - MR[0]) / w - j, ...STROKE.out, Ease.linear)), 0);
}
/* Water goes by a 10 mL syringe from a beaker: filled once, pushed out a cuvette at a time by the
 * graduations, refilled only for what is still to go. Off the bench in [0, SR[0]], back in [SR[1], 1]. */
const SYR_ML = 10;
const WATER_ML = 40;                      // in the beaker at the start
const SR = [0.08, 0.92];
const SYR_W = { draw: 1.3, out: 1 };
const SYR_EVENTS = (() => {
  const ev = [];
  let held = 0, left = CUVETTES.reduce((v, c) => v + c.water, 0);
  CUVETTES.forEach((c, i) => {
    if (!c.water) return;
    if (held < c.water - 1e-9) { const ml = Math.min(SYR_ML, left) - held; ev.push({ kind: 'draw', ml }); held += ml; }
    ev.push({ kind: 'out', i, ml: c.water }); held -= c.water; left -= c.water;
  });
  let t = 0; const total = ev.reduce((v, e) => v + SYR_W[e.kind], 0);
  for (const e of ev) { e.a = t / total; t += SYR_W[e.kind]; e.b = t / total; }
  return ev;
})();
const SYR_DRAW = [0.4, 0.85], SYR_OUT = [0.5, 0.85];
/** The syringe event at run progress k, how far through it, and the mL in the syringe. */
function syrAt(k) {
  const x = clamp((k - SR[0]) / (SR[1] - SR[0]));
  let held = 0, drawn = 0;
  for (let j = 0; j < SYR_EVENTS.length; j++) {
    const e = SYR_EVENTS[j], u = clamp((x - e.a) / (e.b - e.a));
    const f = e.kind === 'draw' ? ph(u, ...SYR_DRAW, Ease.linear) : ph(u, ...SYR_OUT, Ease.linear);
    if (x < e.b || j === SYR_EVENTS.length - 1) return { j, u, held: held + (e.kind === 'draw' ? 1 : -1) * e.ml * f, drawn: drawn + (e.kind === 'draw' ? e.ml * f : 0) };
    held += (e.kind === 'draw' ? 1 : -1) * e.ml;
    if (e.kind === 'draw') drawn += e.ml;
  }
}
/** mL of water in cuvette i at run progress k. */
function syrDelivered(k, i) {
  const x = clamp((k - SR[0]) / (SR[1] - SR[0]));
  return SYR_EVENTS.reduce((v, e) => (e.kind !== 'out' || e.i !== i ? v : v + e.ml * ph((x - e.a) / (e.b - e.a), ...SYR_OUT, Ease.linear)), 0);
}
const ofRun = (k, list, i) => { const j = list.indexOf(i); return j < 0 ? 0 : dispensed(k, list.length, j); };
/* Sub-runs inside one step's progress: [from, to] of the step. */
const sub = (k, a, b) => clamp((k - a) / (b - a));
const START = { live: [0, 0.28], boiled: [0.28, 0.42], water: [0.42, 0.52], mix: [0.52, 1] };
const BLANK = { live: [0, 0.25], mix: [0.25, 0.5], read: [0.5, 1] };

/** mL of each reagent in cuvette i now, and the drops. */
function contents(i) {
  const C = CUVETTES[i];
  const buffer = delivered('buffer', S.fill.buffer, i);
  const water = syrDelivered(S.fill.water, i);
  const dpip = delivered('dpip', S.fill.dpip, i);
  let drops = 0;
  if (i === 0) drops = ofRun(sub(S.blank, ...BLANK.live), [0], 0);
  else if (C.chl === 'live') drops = ofRun(sub(S.start, ...START.live), [1, 2], i);
  else if (C.chl === 'boiled') drops = ofRun(sub(S.start, ...START.boiled), [3], i);
  else drops = ofRun(sub(S.start, ...START.water), [4], i);
  return { buffer, water, dpip, drops, dpipK: C.dpip ? dpip / C.dpip : 0 };
}

/** Which cuvette a read animation has in hand, and how far through its own read (u). */
function readingNow() {
  if (S.blank > BLANK.read[0] && S.blank < 1) return { i: 0, u: sub(S.blank, ...BLANK.read), k: -1 };
  for (let k = 0; k < READ_MIN.length; k++) {
    const r = S.read[k];
    if (r > 0 && r < 1) { const j = Math.min(TESTS.length - 1, Math.floor(r * TESTS.length)); return { i: TESTS[j], u: r * TESTS.length - j, k }; }
  }
  return null;
}
/** Which cuvette is being mixed (film on, inverted), and how far. */
function mixingNow() {
  if (S.blank > BLANK.mix[0] && S.blank < BLANK.mix[1]) return { i: 0, u: sub(S.blank, ...BLANK.mix) };
  if (S.start > START.mix[0] && S.start < 1) {
    const r = sub(S.start, ...START.mix), j = Math.min(TESTS.length - 1, Math.floor(r * TESTS.length));
    return { i: TESTS[j], u: r * TESTS.length - j };
  }
  return null;
}
/** Has reading k of cuvette i been taken? It shows once the cuvette sits in the well. */
function readDone(i, k) {
  const j = TESTS.indexOf(i);
  return j >= 0 && S.read[k] >= (j + 0.5) / TESTS.length;
}
const zeroed = () => S.blank >= BLANK.read[0] + 0.5 * (1 - BLANK.read[0]);

// =========================================================================
// Zoom levels
// =========================================================================
function zoomState() {
  if (!S) return { step: null, min: 0, lamp: 0, focus: 1, chl: 'live', drops: 0, dpip: 0, ox: 1, lit: false, reading: false };
  const rd = readingNow();
  const focus = rd && rd.i > 0 ? rd.i : PANEL.focus;
  const c = contents(focus);
  const reading = !!rd && rd.i === focus && rd.u > 0.35 && rd.u < 0.75;
  return {
    step: stepId(), min: S.min, lamp: lampK(), focus, chl: CUVETTES[focus].chl, drops: c.drops, dpip: c.dpipK,
    ox: oxidized(focus, S.min, R.rates), lit: lampK() > 0.5 && CUVETTES[focus].light && !reading, reading,
  };
}
const zoom = createZoom(stage, {
  levels: [
    { key: 'chloro', world: createChloro(stage.env), name: T.levels.chloro.name, meta: T.levels.chloro.meta, bg: '#eef3ea' },
    { key: 'mol', world: createMolecule(stage.env), name: T.levels.mol.name, meta: T.levels.mol.meta, bg: '#ecedf7' },
  ],
  getT: zoomState,
  getStep: () => (lesson ? Math.min(lesson.step, STEPS.length) : 0),
});

// =========================================================================
// The bench
// =========================================================================
function place(prop, pos, q) {
  prop.group.position.copy(pos);
  if (q) prop.group.quaternion.copy(q);
  root.add(prop.group);
  return prop;
}
const objText = (k, vars) => { const o = T.objects[k]; return { name: fmt(o.name, vars), short: fmt(o.short, vars), desc: fmt(o.desc, vars) }; };
const col = (hex) => new THREE.Color(hex);

function rebuild() {
  if (root) { stage.scene.remove(root); disposeTree(root); }
  ix.clear();
  root = new THREE.Group();
  stage.scene.add(root);
  reseed('dpip');
  const rates = drawRates(gauss);
  R = { rates, vals: CUVETTES.map((c, i) => READ_MIN.map((m) => Math.round(clamp(transmittance(i, m, rates) + 0.6 * clamp(gauss(), -2, 2), 0, 100) * 10) / 10)) };
  S = { heat: 0, fill: { buffer: 0, water: 0, dpip: 0 }, foil: 0, blank: 0, start: 0, read: READ_MIN.map(() => 0), min: 0, key: {} };

  place(makeBench(mat), V3());
  const lamp = place(makeLamp(mat), POS.lamp, Q_LAMP);
  const sink = place(makeBeaker(mat, { label: T.objects.beaker.short, liquidColor: 0xd8ecfa }), POS.sinkHome);
  sink.liquid.setVolume(200);
  const rack = place(makeTubeRack(mat, { holes: N, spacing: 2.6, holeR: 0.8 }), POS.rack);
  const cuvettes = CUVETTES.map((C, i) => place(makeCuvette(mat, { label: String(i + 1) }), V3()));
  const buffer = place(makeReagentBottle(mat, { ...T.props.buffer, color: '#64748b', liquidColor: 0xeef4f8 }), POS.buffer, Q(0, 0.3, 0));
  const water = place(makeBeaker(mat, { r: 2.2, h: 4.8, cap: 50, ...T.props.water, color: '#0e7490', liquidColor: 0xeef4f8 }), POS.water);
  water.liquid.setVolume(WATER_ML);
  const dpip = place(makeReagentBottle(mat, { ...T.props.dpip, color: '#1e3a8a', liquidColor: 0x2f52c9 }), POS.dpip, Q(0, -0.3, 0));
  dpip.liquid.setColor(toLinear(COLORS.dpip));
  const ice = place(makeIceBath(mat), POS.ice);
  const stock = {
    live: place(makeCuvette(mat, { label: '', h: 11, r: 0.8 }), STOCK.live.clone().setY(ice.anchors.floor.y)),
    boiled: place(makeCuvette(mat, { label: '', h: 11, r: 0.8 }), STOCK.boiled.clone().setY(ice.anchors.floor.y)),
  };
  for (const [k, s] of Object.entries(stock)) {
    s.liquid.setVolume(12); s.liquid.setColor(toLinear(k === 'live' ? '#3f7a2c' : '#6f6a35')); s.liquid.setCloud(0.6);
    s.setFoil(0.78);
  }
  const pip = Object.fromEntries(Object.entries(PIPETTES).map(([k, p]) => {
    const color = k === 'dpip' ? COLORS.dpip : k === 'live' ? '#3f7a2c' : k === 'boiled' ? '#6f6a35' : '#e6eef4';
    return [k, place(makePipette(mat, { fluid: mat.make.liquid(toLinear(color)) }), p.rest, Q_LIE)];
  }));
  const pipRack = place(makePipetteRack(mat, { slots: MICRO.length, height: 24.5 }), POS.pipRack);   // tall enough to hang with tips on
  const micro = Object.fromEntries(MICRO.map((r, i) => {
    const m = makeMicropipette(mat, { size: 'P1000', volume: MICRO_UL });
    m.rest = POS.pipRack.clone().add(pipRack.rest(m, i));
    m.qRest = Q(0, pipRack.ry, 0);
    m.color = toLinear(r === 'dpip' ? COLORS.dpip : COLORS.water);
    return [r, place(m, m.rest, m.qRest)];
  }));
  const syr = makeSyringe(mat);
  syr.rest = POS.syrRest; syr.qRest = Q_LIE.clone().multiply(Q(0, Math.PI / 2, 0));   // flange flat on the bench
  syr.liquid.material.color.set(toLinear(COLORS.water));
  place(syr, syr.rest, syr.qRest);
  const spec = place(makeSpectrophotometer(mat), POS.spec, Q_SPEC);
  const timer = place(makeTimer(mat), POS.timer, Q(0, -0.3, 0));
  B = { lamp, sink, rack, cuvettes, buffer, water, dpip, ice, stock, pip, pipRack, micro, syr, spec, timer };

  ix.register('lamp', lamp.group, { ...objText('lamp'), anchor: V3(0, 30, 12) });
  ix.register('sink', sink.group, objText('beaker'));
  ix.register('buffer', buffer.group, objText('buffer'));
  ix.register('water', water.group, objText('water'));
  ix.register('dpip', dpip.group, objText('dpip'));
  ix.register('ice', ice.group, objText('ice'));
  ix.addGroup('ice', stock.live.group); ix.addGroup('ice', stock.boiled.group);
  ix.register('spec', spec.group, objText('spec'));
  cuvettes.forEach((c, i) => ix.register('cuv' + i, c.group, { ...objText('cuvette', { n: i + 1, name: T.cuvettes[CUVETTES[i].key].name }), anchor: V3(0, 11, 0) }));
  pose(true);
}

// =========================================================================
// pose(): the bench from S
// =========================================================================
const _a = V3(), _q = new THREE.Quaternion();
const up = (p, y) => V3(p.x, y, p.z);
/** A point along keyframes [[w, Vector3], ...], eased per segment. */
function track(w, keys, out) {
  if (w <= keys[0][0]) return out.copy(keys[0][1]);
  for (let k = 1; k < keys.length; k++) {
    if (w <= keys[k][0]) {
      const [w0, p0] = keys[k - 1], [w1, p1] = keys[k];
      return out.lerpVectors(p0, p1, smooth((w - w0) / (w1 - w0)));
    }
  }
  return out.copy(keys[keys.length - 1][1]);
}
const rackAt = (i) => POS.rack.clone().add(B.rack.holes[i]);
const cuvTop = (i) => rackAt(i).add(V3(0, B.cuvettes[i].anchors.top.y, 0));
const mouthOf = (prop) => prop.group.localToWorld((prop.anchors.top || prop.anchors.spout || prop.anchors.nozzle || V3(0, 10, 0)).clone());

/** A pipette's pose for run progress k: from its rest, draw at src, dispense into each of dsts. */
function posePipette(P, rest, k, src, dsts) {
  if (k <= 0 || k >= 1) { P.group.position.copy(rest); P.group.quaternion.copy(Q_LIE); P.setSqueeze(0); P.setFluid(0); return; }
  const hi = (p, h = 3) => up(p, p.y + h);
  const keys = [[0, rest], [0.06, hi(rest, 8)], [0.11, hi(src)], [0.14, hi(src, -2.5)], [0.17, hi(src, -2.5)], [0.2, hi(src)]];
  const n = dsts.length, w = (DST[1] - DST[0]) / n;
  dsts.forEach((d, j) => { const a = DST[0] + j * w; keys.push([a + w * 0.4, hi(d, 2)], [a + w * 0.5, hi(d, -1.2)], [a + w * 0.8, hi(d, -1.2)], [a + w, hi(d, 2)]); });
  keys.push([0.95, hi(rest, 8)], [1, rest]);
  track(k, keys, P.group.position);
  P.group.quaternion.copy(Q_LIE).slerp(QI, ph(k, 0, 0.07) * (1 - ph(k, 0.93, 1)));
  let squeeze = win(k, 0.1, 0.13, 0.15, 0.18), gone = 0;
  dsts.forEach((d, j) => { const a = DST[0] + j * w; squeeze = Math.max(squeeze, win(k, a + w * 0.5, a + w * 0.78, a + w * 0.82, a + w)); gone += dispensed(k, n, j); });
  P.setSqueeze(squeeze);
  P.setFluid(3 * ph(k, 0.14, 0.18) * (1 - gone / n));
}

/** A micropipette's pose for run progress k: off the rack, the strokes from src into cuvettes, back on. */
function poseMicro(P, k, src, strokes) {
  if (k <= 0 || k >= 1) { P.group.position.copy(P.rest); P.group.quaternion.copy(P.qRest); P.setPlunger(0); P.setFill(0); return; }
  const hi = (p, h) => up(p, p.y + h);
  const srcHi = hi(src, 4), srcIn = hi(src, -4.5), restHi = hi(P.rest, 4);
  const dHi = (i) => hi(cuvTop(i), 2.5), dIn = (i) => hi(cuvTop(i), -1.2);
  const n = strokes.length;
  let plunger = 0, fill = 0;
  if (k < MR[0]) track(k / MR[0], [[0, P.rest], [0.4, restHi], [1, srcHi]], P.group.position);
  else if (k > MR[1]) track((k - MR[1]) / (1 - MR[1]), [[0, dHi(strokes[n - 1].i)], [0.6, restHi], [1, P.rest]], P.group.position);
  else {
    const { j, u } = strokeAt(k, n), d = strokes[j].i, from = j ? dHi(strokes[j - 1].i) : srcHi;
    track(u, [[0, from], [0.15, srcHi], [0.25, srcIn], [STROKE.draw[1], srcIn], [0.52, srcHi], [0.66, dHi(d)], [STROKE.out[0], dIn(d)], [0.92, dIn(d)], [1, dHi(d)]], P.group.position);
    // first stop before going in, released while drawing; first stop to dispense, second to blow out
    plunger = 0.75 * ph(u, 0.17, 0.24) * (1 - ph(u, ...STROKE.draw)) + (0.75 * ph(u, ...STROKE.out) + 0.25 * ph(u, ...STROKE.blow)) * (1 - ph(u, 0.94, 1));
    fill = ph(u, ...STROKE.draw, Ease.linear) * strokes[j].ml * 1000 / MICRO_UL * (1 - ph(u, ...STROKE.out, Ease.linear));
  }
  P.group.quaternion.copy(P.qRest).slerp(QI, ph(k, 0.02, MR[0]) * (1 - ph(k, MR[1], 0.98)));
  P.setPlunger(plunger);
  P.setFill(fill, P.color);
}

/** Fill the syringe to `ml`: the stopper sits on the liquid. */
function syringeHolds(P, ml) { P.setVol(ml); P.setPlunger(SYRINGE_BOT + ml * SYRINGE_ML + 0.4 * clamp(ml / 0.5)); }
/** The syringe for run progress k: up off the bench, its fills and portions, back down. */
function poseSyringe(P, k, src, floor) {
  if (k <= 0 || k >= 1) { P.group.position.copy(P.rest); P.group.quaternion.copy(P.qRest); syringeHolds(P, 0); return; }
  const hi = (p, h) => up(p, p.y + h);
  const srcHi = hi(src, 2), srcIn = up(src, floor.y + 0.4), restHi = hi(P.rest, 6);
  const dHi = (i) => hi(cuvTop(i), 2), dIn = (i) => hi(cuvTop(i), -0.5);
  const E = SYR_EVENTS, hiOf = (e) => (e.kind === 'draw' ? srcHi : dHi(e.i));
  const { j, u, held } = syrAt(k);
  if (k < SR[0]) track(k / SR[0], [[0, P.rest], [0.5, restHi], [1, srcHi]], P.group.position);
  else if (k > SR[1]) track((k - SR[1]) / (1 - SR[1]), [[0, hiOf(E[E.length - 1])], [0.5, restHi], [1, P.rest]], P.group.position);
  else {
    const e = E[j], from = j ? hiOf(E[j - 1]) : srcHi;
    if (e.kind === 'draw') track(u, [[0, from], [0.25, srcHi], [SYR_DRAW[0], srcIn], [SYR_DRAW[1], srcIn], [1, srcHi]], P.group.position);
    else track(u, [[0, from], [0.35, dHi(e.i)], [SYR_OUT[0], dIn(e.i)], [SYR_OUT[1], dIn(e.i)], [1, dHi(e.i)]], P.group.position);
  }
  P.group.quaternion.copy(P.qRest).slerp(QI, ph(k, 0.01, SR[0]) * (1 - ph(k, SR[1], 0.99)));
  syringeHolds(P, held);
}

/** Cuvette i lifted, covered with film and inverted twice, set back (u 0..1). */
function mixPose(i, u, G) {
  const C = B.cuvettes[i], h = C.anchors.top.y;
  const ang = Math.PI * (1 - Math.cos(2 * Math.PI * 2 * ph(u, 0.2, 0.8, Ease.linear))) / 2;
  const lift = 7 * win(u, 0, 0.2, 0.8, 1);
  _q.setFromAxisAngle(V3(1, 0, 0), ang);
  const centre = rackAt(i).add(V3(0, lift + h / 2, 0));
  G.quaternion.copy(_q);
  G.position.copy(centre).sub(V3(0, h / 2, 0).applyQuaternion(_q));
}
/** Cuvette i carried to the spectrophotometer's well and back (u 0..1). */
function readPose(i, u, G) {
  const home = rackAt(i), well = B.spec.group.localToWorld(B.spec.anchors.well.clone());
  track(u, [[0, home], [0.12, up(home, 14)], [0.3, up(well, well.y + 13)], [0.42, well], [0.68, well], [0.8, up(well, well.y + 13)], [0.93, up(home, 14)], [1, home]], G.position);
  G.quaternion.identity();
}

function pose(force = false) {
  const changed = (k, v) => { if (!force && S.key[k] === v) return false; S.key[k] = v; return true; };

  // the heat sink slides in under the lamp's head
  if (changed('heat', S.heat)) {
    B.sink.group.position.lerpVectors(POS.sinkHome, POS.sink, ph(S.heat, 0.05, 0.85));
    B.sink.group.position.y = Math.sin(Math.PI * ph(S.heat, 0.05, 0.85)) * 4;
  }
  const lk = lampK();
  if (changed('lamp', lk)) { B.lamp.setOn(lk); B.lamp.setLever(lk > 0 ? 1 : 0); }

  // the pipettes
  const fillKey = `${S.fill.buffer}|${S.fill.water}|${S.fill.dpip}|${S.blank}|${S.start}`;
  if (changed('pip', fillKey)) {
    for (const r of MICRO) poseMicro(B.micro[r], S.fill[r], mouthOf(B[r]), STROKES[r]);
    poseSyringe(B.syr, S.fill.water, mouthOf(B.water), B.water.group.localToWorld(B.water.anchors.floor.clone()));
    B.water.liquid.setVolume(WATER_ML - syrAt(S.fill.water).drawn - DROP_ML * ofRun(sub(S.start, ...START.water), [4], 4));
    posePipette(B.pip.water, PIPETTES.water.rest, sub(S.start, ...START.water), mouthOf(B.water), [4].map(cuvTop));
    const lb = sub(S.blank, ...BLANK.live);
    const lkk = lb > 0 && lb < 1 ? lb : sub(S.start, ...START.live);
    posePipette(B.pip.live, PIPETTES.live.rest, lkk, mouthOf(B.stock.live), (lb > 0 && lb < 1 ? [0] : [1, 2]).map(cuvTop));
    posePipette(B.pip.boiled, PIPETTES.boiled.rest, sub(S.start, ...START.boiled), mouthOf(B.stock.boiled), [3].map(cuvTop));
    for (const r of FILLS) if (B[r].cap) B[r].cap.visible = !(S.fill[r] > 0.05 && S.fill[r] < 0.95);
  }

  // the cuvettes: where each is, and what is in it
  const rd = readingNow(), mx = mixingNow();
  const cuvKey = [fillKey, S.foil, S.min.toFixed(3), S.read.join(), rd && rd.i, mx && mx.i].join('|');
  if (changed('cuv', cuvKey)) {
    B.cuvettes.forEach((C, i) => {
      const G = C.group;
      if (rd && rd.i === i) readPose(i, rd.u, G);
      else if (mx && mx.i === i) mixPose(i, mx.u, G);
      else { G.position.copy(rackAt(i)); G.quaternion.identity(); }
      C.setFilm(!!mx && mx.i === i);
      const c = contents(i), Cv = CUVETTES[i];
      C.liquid.setVolume(c.buffer + c.water + c.dpip + c.drops * DROP_ML);
      const base = col(COLORS.water);
      if (Cv.chl !== 'none') base.lerp(col(COLORS[Cv.chl]), 0.85 * c.drops);
      const blue = c.dpipK * oxidized(i, S.min, R.rates);
      C.liquid.setColor(toLinear(base.lerp(col(COLORS.dpip), 0.82 * blue).getHex()));
      C.liquid.setCloud(Cv.chl !== 'none' ? 0.35 * c.drops : 0);
      const op = lerp(0.3, 0.9, clamp(Math.max(blue, 0.6 * c.drops)));   // clear liquids stay see-through
      [C.liquid.mesh.material, C.liquid.cap && C.liquid.cap.material].forEach((m) => { if (m) m.opacity = op; });
      const unwrap = rd && rd.i === i ? win(rd.u, 0.08, 0.25, 0.85, 0.98) : 0;
      if (i === 2) C.setFoil(ph(S.foil, 0.1, 0.9, Ease.linear) * (1 - unwrap));
    });
    // the spectrophotometer: lid, and the last value it read
    const open = rd ? Math.max(win(rd.u, 0.2, 0.3, 0.42, 0.47), win(rd.u, 0.66, 0.72, 0.9, 0.97)) : 0;
    B.spec.setLid(open);
    let value = zeroed() ? 100 : null;
    for (let k = 0; k < READ_MIN.length; k++) for (const i of TESTS) if (readDone(i, k)) value = R.vals[i][k];
    B.spec.setReading({ nm: NM, mode: '%T', value });
  }

  if (changed('timer', S.min)) B.timer.draw(S.min * 60, lk > 0 && S.min < RUN_MIN);
  root.updateMatrixWorld(true);
}

// =========================================================================
// The panel: readings table, the graph, and which cuvette the zoom levels show
// =========================================================================
const LINE = { light: '#2f52c9', dark: '#334155', boiled: '#a16207', none: '#94a3b8' };
function buildPanel() {
  const P = T.panel;
  $('#dpPanel').innerHTML = `
    <div class="panel-head"><span class="panel-title"><i class="ph ph-wave-sine"></i>${P.title}</span><span class="dp-sub">${fmt(P.sub, { nm: NM })}</span></div>
    <table class="dp-table">
      <thead><tr><th></th>${READ_MIN.map((m) => `<th>${fmt(P.min, { m })}</th>`).join('')}</tr></thead>
      <tbody>${TESTS.map((i) => `<tr data-i="${i}"><td><span class="sw" style="background:${LINE[CUVETTES[i].key]}"></span>${T.cuvettes[CUVETTES[i].key].short}</td>${READ_MIN.map((m, k) => `<td data-k="${k}"></td>`).join('')}</tr>`).join('')}</tbody>
    </table>
    <svg class="dp-graph" id="dpGraph" viewBox="0 0 300 160" aria-hidden="true"></svg>
    <div class="dp-focus"><span>${P.focus}</span>${TESTS.map((i) => `<button type="button" data-f="${i}">${i + 1}</button>`).join('')}</div>`;
  $('#dpPanel').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-f]');
    if (!b) return;
    PANEL.focus = Number(b.dataset.f);
    panelKey = '';
  });
}
function drawGraph() {
  const W = 300, H = 160, L = 34, Rr = 10, Tp = 8, Bt = 30;
  const sx = (m) => L + (m / RUN_MIN) * (W - L - Rr), sy = (v) => H - Bt - (v / 100) * (H - Bt - Tp);
  const grid = [0, 50, 100].map((v) => `<line x1="${L}" x2="${W - Rr}" y1="${sy(v)}" y2="${sy(v)}" class="grid"/><text x="${L - 5}" y="${sy(v) + 3.5}" class="tick" text-anchor="end">${v}</text>`).join('');
  const ticks = READ_MIN.map((m) => `<text x="${sx(m)}" y="${H - Bt + 13}" class="tick" text-anchor="middle">${m}</text>`).join('');
  const lines = TESTS.map((i) => {
    const pts = READ_MIN.map((m, k) => (readDone(i, k) ? [sx(m), sy(R.vals[i][k])] : null)).filter(Boolean);
    const c = LINE[CUVETTES[i].key];
    return (pts.length > 1 ? `<polyline points="${pts.map((p) => p.join(',')).join(' ')}" style="stroke:${c}" class="line"/>` : '')
      + pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.6" style="fill:${c}" class="dot"/>`).join('');
  }).join('');
  $('#dpGraph').innerHTML = `${grid}${ticks}
    <line x1="${L}" x2="${L}" y1="${Tp}" y2="${H - Bt}" class="axis"/><line x1="${L}" x2="${W - Rr}" y1="${H - Bt}" y2="${H - Bt}" class="axis"/>
    <text x="${(L + W - Rr) / 2}" y="${H - 3}" class="label" text-anchor="middle">${T.panel.graph.x}</text>
    <text x="10" y="${(Tp + H - Bt) / 2}" class="label" text-anchor="middle" transform="rotate(-90 10 ${(Tp + H - Bt) / 2})">${T.panel.graph.y}</text>${lines}`;
}
let panelKey = '';
function renderPanel() {
  if (!S || !panelOpen()) return;
  const done = TESTS.map((i) => READ_MIN.map((m, k) => readDone(i, k)));
  const rd = readingNow();
  const key = JSON.stringify([done, PANEL.focus, rd && rd.i]);
  if (key === panelKey) return;
  panelKey = key;
  TESTS.forEach((i, r) => {
    const row = $(`#dpPanel tr[data-i="${i}"]`);
    row.classList.toggle('live', !!rd && rd.i === i);
    READ_MIN.forEach((m, k) => { row.querySelector(`[data-k="${k}"]`).innerHTML = done[r][k] ? R.vals[i][k].toFixed(1) : '<span class="dash">–</span>'; });
  });
  $('#dpPanel').querySelectorAll('button[data-f]').forEach((b) => b.classList.toggle('on', Number(b.dataset.f) === PANEL.focus));
  drawGraph();
}

/** The ask step's card: the question, three answers, and right / try again from the data. */
const ASK_FROM = (i) => (R.vals[i][READ_MIN.length - 1] - R.vals[i][0]).toFixed(0);
const canAnswer = () => lesson && lesson.mode !== 'watch' && lesson.step === ASK;
function mountAsk(el) {
  const P = T.panel;
  el.innerHTML = `<div class="card-ask">
    <p class="ask-q">${P.ask}</p>
    <div class="ask-answers">${Object.entries(P.answers).map(([k, a]) => `<button type="button" data-a="${k}">${a.text}</button>`).join('')}</div>
    <p class="ask-verdict" hidden></p>
  </div>`;
  const v = el.querySelector('.ask-verdict');
  const evidence = { electrons: 1, light: 4, soak: 2 };
  const sync = () => {
    const pick = PANEL.answer, right = pick && P.answers[pick].right;
    el.querySelectorAll('button[data-a]').forEach((b) => {
      b.className = b.dataset.a === pick ? (right ? 'right' : 'wrong') : '';
      b.disabled = !canAnswer() || !!right;
    });
    v.hidden = !pick;
    if (!pick) return;
    v.className = 'ask-verdict ' + (right ? 'ok' : 'no');
    v.innerHTML = `<i class="ph-fill ${right ? 'ph-check-circle' : 'ph-x-circle'}"></i><span>${fmt(right ? P.right : P.wrong[pick], { d: ASK_FROM(evidence[pick]) })}</span>`;
  };
  el.onclick = (ev) => {
    const btn = ev.target.closest('button[data-a]');
    if (!btn || !canAnswer()) return;
    PANEL.answer = btn.dataset.a;
    sync();
    if (P.answers[PANEL.answer].right) setTimeout(() => { if (lesson.step === ASK) lesson.jumpTo(ASK + 1); }, 2400);
  };
  sync();
}

// =========================================================================
// Steps
// =========================================================================
const C = Object.fromEntries(Object.entries(T.steps).map(([k, v]) => [k, v.captions]));
const card = (id, vars = {}) => {
  const { title, short, action, hint, detail, why } = T.steps[id];
  const f = (s) => (s === undefined ? undefined : fmt(s, vars));
  return Object.fromEntries(Object.entries({ title, short, action, hint: f(hint), detail: f(detail), why: f(why) }).filter(([, v]) => v !== undefined));
};
const go = (set, dur) => anim(dur, (e, k) => set(k), Ease.linear);
const clockOf = (min) => fmt(T.steps.run5.clock, { m: Math.floor(min), s: String(Math.floor((min % 1) * 60)).padStart(2, '0') });
const FILLS = ['buffer', 'water', 'dpip'];
const nFilled = () => FILLS.filter((r) => S.fill[r] >= 1).length;
const MIN_PER_S = 5 / 8;                  // run clock: five minutes in eight seconds

const readStep = (k) => ({
  id: `read${READ_MIN[k]}`, ...card(`read${READ_MIN[k]}`), targets: ['spec'], view: 'spec',
  caption: T.steps[`read${READ_MIN[k]}`].caption,
  run: () => go((x) => { S.read[k] = x; }, k === 0 ? 13 : 11),
});
const runStep = (k) => ({
  id: `run${READ_MIN[k]}`, ...card(`run${READ_MIN[k]}`), targets: [], view: 'run',
  caption: T.steps[`run${READ_MIN[k]}`].caption,
  clock: () => clockOf(S.min),
  watch: { duration: READ_MIN[k] - READ_MIN[k - 1], get: () => S.min - READ_MIN[k - 1], set: (m) => { S.min = READ_MIN[k - 1] + m; }, rate: () => MIN_PER_S },
});
const C0 = CUVETTES[1];
const STEPS = [
  { id: 'heat', ...card('heat'), targets: ['lamp'], view: 'setup', caption: T.steps.heat.caption, run: () => go((k) => { S.heat = k; }, 3) },
  { id: 'fill', ...card('fill', { buffer: C0.buffer, water: C0.water, waterBlank: CUVETTES[0].water, dpip: C0.dpip }), view: 'rack',
    targets: FILLS, activeTargets: () => FILLS.filter((r) => S.fill[r] <= 0),
    hint: () => (nFilled() === 0 ? T.steps.fill.hint : fmt(T.steps.fill.hintMore, { n: nFilled(), total: FILLS.length })),
    caption: () => { const r = FILLS.find((x) => S.fill[x] > 0 && S.fill[x] < 1) || FILLS.find((x) => S.fill[x] <= 0) || 'dpip'; return C.fill[r]; },
    run: (key) => (S.fill[key] > 0 ? null : go((k) => { S.fill[key] = k; }, 1.5 + (key === 'water' ? 1.1 * SYR_EVENTS.length : 0.9 * STROKES[key].length))),
    isDone: () => nFilled() === FILLS.length, progress: () => nFilled() / FILLS.length },
  { id: 'foil', ...card('foil'), targets: ['cuv2'], view: 'rack', caption: T.steps.foil.caption, run: () => go((k) => { S.foil = k; }, 2.5) },
  { id: 'blank', ...card('blank', { drops: DROPS, nm: NM }), targets: ['spec'], view: 'spec', caption: fmt(T.steps.blank.caption, { nm: NM }), run: () => go((k) => { S.blank = k; }, 9) },
  { id: 'start', ...card('start', { drops: DROPS }), targets: ['ice'], view: 'ice', caption: T.steps.start.caption, run: () => go((k) => { S.start = k; }, 14) },
  readStep(0), runStep(1), readStep(1), runStep(2), readStep(2), runStep(3), readStep(3),
  /* Answering happens on the card, off the bench: it reads PANEL, so a rebuild leaves it alone. */
  { id: 'ask', respond: true, ...card('ask'), targets: [], view: 'done', caption: T.steps.ask.caption, card: mountAsk,
    isDone: () => lesson.mode === 'watch' || (PANEL.answer && T.panel.answers[PANEL.answer].right),
    progress: () => (PANEL.answer ? 1 : 0) },
];
console.assert(STEPS.map((s) => s.id).join() === STEP_IDS.join(), 'dpip: STEPS out of step with model.STEP_IDS');
const ASK = STEPS.findIndex((s) => s.id === 'ask');
const READ0 = STEPS.findIndex((s) => s.id === 'read0');
const PHASES = [
  { ...T.phases.setup, icon: 'ph-lightbulb', steps: ['heat', 'fill', 'foil', 'blank', 'start'] },
  { ...T.phases.run, icon: 'ph-timer', steps: ['read0', 'run5', 'read5', 'run10', 'read10', 'run15', 'read15'] },
  { ...T.phases.results, icon: 'ph-chart-line-up', steps: ['ask'] },
];

// =========================================================================
// Wire it together
// =========================================================================
function showPanel(on) {
  if (panelOpen() === on) return;
  document.body.classList.toggle('dp-panel-open', on);
  panelKey = '';
  requestAnimationFrame(() => stage.resize());
}

let firstEnter = true;
lesson = createLesson({
  steps: STEPS,
  phases: PHASES,
  rebuild,
  panel: $('#stepsPanel'),
  zoom,
  levelCaption: zoom.caption,
  completeHint: T.complete.hint,
  completeWhy: T.complete.why,
  completeCaption: T.complete.caption,
  onEnter: (step) => {
    requestAnimationFrame(() => stage.resize());
    zoom.onStep();
    showPanel(lesson.step >= READ0);
    panelKey = '';
    if (!step) { stage.focus('done', 1.6); toast(T.complete.toast, { icon: 'ph-chart-line-up' }); return; }
    if (firstEnter) { firstEnter = false; intro.started.then(() => stage.focus(step.view, 2.2)); return; }
    stage.focus(step.view);
  },
});
ix = createInteraction(stage, {
  targets: lesson.targets,
  busy: lesson.isBusy,
  onClick: lesson.click,
  status: lesson.status,
  zoom,
  markerStyle: new URLSearchParams(location.search).get('marker') || 'circle',
});
const follow = createFollowCam(stage, ix, {
  acting: lesson.acting,
  watching: () => lesson.mode === 'watch',
  rig: { t: V3(4, 6, 0), p: V3(4, 44, 66) },
  special: ['rack', 'ice', 'spec', 'run', 'done'],
});

function restart() {
  newSession();
  PANEL.answer = null;
  PANEL.focus = 1;
  firstEnter = false;
  lesson.restart();
}

buildPanel();
stage.onFrame((dt) => {
  lesson.update(dt);
  follow.update(dt);
  zoom.update(dt);
  if (S) { pose(); renderPanel(); }
  ix.update();
});

const intro = createIntro(stage);
bindChrome({ stage, restart, expose: { get S() { return S; }, get B() { return B; }, get R() { return R; }, zoomState, PANEL, lesson, ix, stage, follow, zoom, STEPS, intro } });

stage.focus(VIEWS.overview, 0);
lesson.start();
stage.start();
