/* DPIP photosynthesis: isolated spinach chloroplasts reduce blue DPIP in light (the Hill reaction).
 * A blank, a light cuvette and whichever controls model.js's PROTOCOL runs (dark, boiled, no
 * chloroplasts) under a lamp, read for %T at 605 nm every 5 minutes, graphed in the panel. Every
 * cuvette index and number comes from CUVETTES, so the protocol can change without this file.
 *
 * Bench state is S, recreated by rebuild(): one 0..1 progress per action (S.fill.*, S.foil,
 * S.blank, S.start, S.read[k]) and the run clock S.min, which the watch steps scrub. pose() places
 * everything from S alone, so replays and scrubbing agree. Readings are drawn once per session (R)
 * and appear in the panel as the read animation reaches each cuvette. */
import * as THREE from 'three';
import {
  V3, Q, clamp, lerp, smooth, Ease, anim, newSession, reseed, gauss, disposeTree, toast,
  createStage, createMaterials, createInteraction, createLesson, createFollowCam, createIntro, createZoom, chromeInsets, bindChrome, PHONE,
  toLinear, makeBench, makeLamp, makeLedLamp, makeBlender, makeFunnel, makeWaterBath, makeTestTube, makeLeaf, pour, ph, win, makeBeaker, makeReagentBottle, makeIceBath, makePipette, makeMicropipette, makePipetteRack, makeSyringe, SYRINGE_ML, SYRINGE_BOT, makeTimer, makeTubeRack, T, fmt,
  makeSpectrophotometer, makeCuvette, makeTray, makeStream,
} from '../lab.js';
import { wrapLabel } from '../core/geometry.js';
import { tapeLabel } from '../core/labels.js';
import { READ_MIN, RUN_MIN, NM, DROPS, PREP, PROTOCOL, STEP_IDS, CUVETTES, CONTROLS, COLORS, cuvIndex, joinList, drawRates, oxidized, transmittance } from './model.js';
import { createChloro } from './chloro.js';
import { createMolecule } from './molecule.js';

const $ = (s) => document.querySelector(s);
const N = CUVETTES.length;
const BLANK_I = cuvIndex('blank'), LIGHT_I = cuvIndex('light'), DARK_I = cuvIndex('dark');
const TESTS = CUVETTES.map((c, i) => i).filter((i) => i !== BLANK_I);   // the cuvettes read and graphed
/* who gets what in the start step: live drops, boiled drops, or water in their place */
const GETS = {
  live: TESTS.filter((i) => CUVETTES[i].chl === 'live'),
  boiled: TESTS.filter((i) => CUVETTES[i].chl === 'boiled'),
  water: TESTS.filter((i) => CUVETTES[i].chl === 'none'),
};
const DROP_ML = 0.05 * DROPS;

// =========================================================================
// Layout and views
// =========================================================================
/* Left to right: the prep (blender and isolation buffer at the back, the boiling bath and its test
 * tube at the front, the funnel on a beaker between the blender and the ice), the chloroplasts on ice with their two
 * pipettes in a tray, the fill station (bottles, P1000s and the water beaker behind the rack, the
 * syringe and water pipette in a tray beside it), the spectrophotometer turned to the right, and
 * the lamp at the right end. The rack fills at the fill station and is carried to the lamp once the
 * chloroplasts are in. */
const POS = {
  rackFill: V3(-4, 0, 9), rackRun: V3(52, 0, 10),
  blender: V3(-46, 0, -12), iso: V3(-56, 0, -22), filtrate: V3(-34, 0, -12), bath: V3(-58, 0, 18), tubeRack: V3(-44, 0, 19),
  leaves: [[V3(-52, 0.2, 2), 0.5], [V3(-44, 0.2, 5), -0.4], [V3(-58, 0.2, 7), 1.2]],   // where each leaf lies, and its turn
  buffer: V3(-11, 0, -7), water: V3(-3, 0, -8), dpip: V3(5, 0, -7), pipRack: V3(-3, 0, -17),
  fillTray: V3(13, 0, 9), iceTray: V3(-24, 0, -1),
  ice: V3(-24, 0, -14), spec: V3(24, 0, -14), timer: V3(38, 0, 21),
};
/* The LED lamp stands behind the middle of the rack, its disc facing the tubes from 17 cm, so the
 * light crosses the row instead of running down it (the first tube would shade the rest). 9 cm is
 * the prop's lowest. The desk lamp stands left of the rack with its head reaching over it. */
const Q_LED = Q(0, -Math.PI / 2, 0);
const LED_H = 9, LED_GAP = 17;
POS.led = POS.rackRun.clone().add(V3(0, 0, -LED_GAP - 8.2));   // the panel is 8.2 cm along the lamp's +x
POS.lamp = POS.rackRun.clone().add(V3(-26, 0, -2));
const Q_LAMP = Q(0, Math.PI / 2, 0);
const Q_SPEC = Q(0, 0.45, 0);             // its front toward the lamp
const Q_LIE = Q(0, 0, Math.PI / 2);       // a pipette lying with its bulb toward −x
const QI = new THREE.Quaternion();
const TRAY_Y = 0.45;                      // a pipette lying in a tray, off its floor
const PIPETTES = {                        // transfer pipettes lying in a tray by what they draw from, tips toward +x
  water: { rest: POS.fillTray.clone().add(V3(7, TRAY_Y, 3)) },
  live: { rest: POS.iceTray.clone().add(V3(6, TRAY_Y, -2)) }, boiled: { rest: POS.iceTray.clone().add(V3(6, TRAY_Y, 2)) },
};
POS.syrRest = POS.fillTray.clone().add(V3(7, 0.85 + TRAY_Y, -2));   // lying in the tray, nozzle toward +x
/* 1 mL portions go by P1000, one per reagent, so each keeps its tip on between uses. Rack slot order. */
const MICRO = ['buffer', 'dpip'];
const MICRO_UL = 1000;
const STOCK = { live: V3(-25.3, 0, -14), boiled: V3(-22.7, 0, -14) };
const PREP_ON = PROTOCOL.prep === 'filter';
const PREP_STEPS = ['blend', 'filter', 'boil', 'store'];
const STOCK_ML = 10, STOCK_FOIL = 0.45;   // the suspension's top shows above the foil
const SLURRY = '#1d4a1a', FILTRATE = '#2a5e22', BOILED = '#6f6a35';
const N_LEAVES = 18;                      // torn pieces the blender floats
const TUBE_F = 0.3;                       // the test tube's fill for the boiled sample
const mid = (a, b) => a.clone().add(b).multiplyScalar(0.5);

const VIEWS = {
  overview: { t: V3(-6, 4, 2), p: V3(-6, 92, 112) },
  rack: { t: POS.rackFill.clone().add(V3(2, 4, -4)), p: POS.rackFill.clone().add(V3(3, 33, 44)) },   // the bottles' labels below the top bar
  ice: { t: POS.ice.clone().add(V3(10, 5, 9)), p: POS.ice.clone().add(V3(13, 32, 56)) },
  blank: { t: mid(POS.rackFill, POS.spec).add(V3(0, 6, 2)), p: mid(POS.rackFill, POS.spec).add(V3(0, 36, 60)) },
  spec: { t: mid(POS.rackRun, POS.spec).add(V3(0, 6, 2)), p: mid(POS.rackRun, POS.spec).add(V3(-2, 36, 62)) },
  run: { t: POS.rackRun.clone().add(V3(-4, 7, -3)), p: POS.rackRun.clone().add(V3(-6, 25, 47)) },
  done: { t: V3(28, 5, 0), p: V3(28, 48, 70) },
  blend: { t: POS.blender.clone().add(V3(9, 11, 4)), p: POS.blender.clone().add(V3(13, 49, 74)) },
  filter: { t: mid(POS.blender, POS.filtrate).add(V3(0, 10, 0)), p: mid(POS.blender, POS.filtrate).add(V3(4, 34, 52)) },
  boil: { t: mid(POS.bath, POS.tubeRack).add(V3(4, 3, -7)), p: mid(POS.bath, POS.tubeRack).add(V3(6, 30, 38)) },
  store: { t: mid(POS.filtrate, POS.ice).add(V3(0, 5, 6)), p: mid(POS.filtrate, POS.ice).add(V3(2, 36, 52)) },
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
const PANEL = { focus: LIGHT_I, answer: null };   // the panel's focus pick and the answer: off the bench, a rebuild keeps them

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
/* The start step's runs, each a share of it, laid end to end over the groups this protocol has
 * (a group with no cuvette never starts), then the rack carried to the lamp. */
const START_W = { live: 0.28, boiled: 0.14, water: 0.1, mix: 0.12 * TESTS.length, carry: 0.16 };
const START_RUNS = ['live', 'boiled', 'water', 'mix', 'carry'].filter((k) => k === 'mix' || k === 'carry' || GETS[k].length);
const START_TOTAL = START_RUNS.reduce((v, k) => v + START_W[k], 0);
const START = { live: [2, 3], boiled: [2, 3], water: [2, 3] };
START_RUNS.reduce((t, k) => { START[k] = [t, t + START_W[k] / START_TOTAL]; return START[k][1]; }, 0);
const START_S = 14 * START_TOTAL;      // 14 s for the default's transfers and mixing, plus the carry
const BLANK = { live: [0, 0.25], mix: [0.25, 0.5], read: [0.5, 1] };

/* The prep's runs, as shares of each step. Blend: buffer in, leaves in, lid on, the bursts. Filter:
 * the jar up and over the funnel, tilted, poured, back home, then the funnel set aside so the
 * filtrate can be pipetted. Boil: filtrate into the test tube, into the bath, out to cool. Store:
 * filtrate into each stock tube, then foil round them. */
const BL = { pour: [0, 0.22], leaves: [0.22, 0.44], lid: [0.44, 0.52], bursts: [0.54, 1] };
const FL = { lift: [0, 0.16], tilt: [0.16, 0.3], pour: [0.3, 0.68], back: [0.68, 0.8], home: [0.8, 0.9], aside: [0.9, 1] };
const BO = { pip: [0, 0.26], in: [0.26, 0.38], bath: [0.38, 0.82], out: [0.82, 0.94] };
const ST = PROTOCOL.controls.boiled ? { live: [0, 0.38], boiled: [0.38, 0.74], foil: [0.74, 1] } : { live: [0, 0.6], boiled: [2, 3], foil: [0.6, 1] };
const A_POUR = 1.95;                      // the jar's tilt while pouring, radians past upright
/** The bursts at progress u of their window: how hard the blade runs now, and how blended it is. */
function burstAt(u) {
  const n = PREP.bursts, w = 1 / n;
  let run = 0, done = 0;
  for (let j = 0; j < n; j++) {
    const a = j * w;
    run = Math.max(run, win(u, a + 0.05 * w, a + 0.15 * w, a + 0.7 * w, a + 0.82 * w));
    done += ph(u, a + 0.1 * w, a + 0.78 * w, Ease.linear) / n;
  }
  return { run, done };
}
const blended = () => burstAt(sub(S.blend, ...BL.bursts)).done;
const boiledNow = () => ph(sub(S.boil, ...BO.bath), 0.25, 0.7);

/** mL of each reagent in cuvette i now, and the drops. */
function contents(i) {
  const C = CUVETTES[i];
  const buffer = delivered('buffer', S.fill.buffer, i);
  const water = syrDelivered(S.fill.water, i);
  const dpip = delivered('dpip', S.fill.dpip, i);
  let drops = 0;
  if (i === BLANK_I) drops = ofRun(sub(S.blank, ...BLANK.live), [BLANK_I], i);
  else if (C.chl === 'live') drops = ofRun(sub(S.start, ...START.live), GETS.live, i);
  else if (C.chl === 'boiled') drops = ofRun(sub(S.start, ...START.boiled), GETS.boiled, i);
  else drops = ofRun(sub(S.start, ...START.water), GETS.water, i);
  return { buffer, water, dpip, drops, dpipK: C.dpip ? dpip / C.dpip : 0 };
}

/** Which cuvette a read animation has in hand, and how far through its own read (u). */
function readingNow() {
  if (S.blank > BLANK.read[0] && S.blank < 1) return { i: BLANK_I, u: sub(S.blank, ...BLANK.read), k: -1 };
  for (let k = 0; k < READ_MIN.length; k++) {
    const r = S.read[k];
    if (r > 0 && r < 1) { const j = Math.min(TESTS.length - 1, Math.floor(r * TESTS.length)); return { i: TESTS[j], u: r * TESTS.length - j, k }; }
  }
  return null;
}
/** Which cuvette is being mixed (film on, inverted), and how far. */
function mixingNow() {
  if (S.blank > BLANK.mix[0] && S.blank < BLANK.mix[1]) return { i: BLANK_I, u: sub(S.blank, ...BLANK.mix) };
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
  if (!S) return { step: null, min: 0, lamp: 0, focus: LIGHT_I, chl: 'live', drops: 0, dpip: 0, ox: 1, lit: false, reading: false };
  // during the prep the levels show a drop of what is being made: the slurry, the filtrate, the boiled sample
  const id = stepId();
  if (PREP_STEPS.includes(id)) {
    const drops = id === 'blend' ? blended() : 1, chl = id === 'boil' && boiledNow() > 0.5 ? 'boiled' : 'live';
    return { step: id, min: 0, lamp: 0, focus: LIGHT_I, chl, drops, dpip: 0, ox: 1, lit: false, reading: false, boil: id === 'boil' ? boiledNow() : 0 };
  }
  const rd = readingNow();
  const focus = rd && rd.i !== BLANK_I ? rd.i : PANEL.focus;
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
/** A container standing in an ice bath: its liquid draws before the bath's water, which tints it
 *  instead of hiding it (both are transparent at renderOrder 1, and the water is one solid volume). */
function inIce(prop) {
  prop.group.traverse((o) => { if (o.isMesh && o.renderOrder === 1) o.renderOrder = 0.5; });
  return prop;
}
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
  S = { blend: 0, filter: 0, boil: 0, store: 0, fill: { buffer: 0, water: 0, dpip: 0 }, foil: 0, blank: 0, start: 0, read: READ_MIN.map(() => 0), min: 0, key: {} };

  place(makeBench(mat), V3());
  const led = PROTOCOL.lamp === 'led';
  const lamp = led ? place(makeLedLamp(mat, { height: LED_H }), POS.led, Q_LED) : place(makeLamp(mat), POS.lamp, Q_LAMP);
  const rack = place(makeTubeRack(mat, { holes: N, spacing: 2.6, holeR: 0.8 }), POS.rackFill);
  const fillTray = place(makeTray(mat), POS.fillTray), iceTray = place(makeTray(mat), POS.iceTray);
  const cuvettes = CUVETTES.map((C) => place(makeCuvette(mat, { label: String(C.n) }), V3()));
  const buffer = place(makeReagentBottle(mat, { ...T.props.buffer, color: '#64748b', liquidColor: 0xeef4f8 }), POS.buffer, Q(0, 0.3, 0));
  const water = place(makeBeaker(mat, { r: 2.2, h: 4.8, capacity: 50, ...T.props.water, color: '#0e7490', liquidColor: 0xeef4f8 }), POS.water);
  water.liquid.setVolume(WATER_ML);
  const dpip = place(makeReagentBottle(mat, { ...T.props.dpip, color: '#1e3a8a', liquidColor: 0x2f52c9 }), POS.dpip, Q(0, -0.3, 0));
  dpip.liquid.setColor(toLinear(COLORS.dpip));
  const ice = place(makeIceBath(mat), POS.ice);
  const stock = {
    live: inIce(place(makeCuvette(mat, { label: '', h: 11, r: 0.8 }), STOCK.live.clone().setY(ice.anchors.floor.y))),
    boiled: inIce(place(makeCuvette(mat, { label: '', h: 11, r: 0.8 }), STOCK.boiled.clone().setY(ice.anchors.floor.y))),
  };
  for (const [k, s] of Object.entries(stock)) {
    s.liquid.setVolume(PREP_ON ? 0 : STOCK_ML); s.liquid.setColor(toLinear(k === 'live' ? FILTRATE : BOILED)); s.liquid.setCloud(0.1);   // a little cloudy; live green and boiled olive still read apart
    s.setFoil(PREP_ON ? 0 : STOCK_FOIL);
    s.group.add(wrapLabel({   // lab tape round the foil, facing the front
      rTop: 0.84, rBot: 0.84, y0: 9.4, y1: 10.8, arc: 2.9, w: 256, order: 6,
      draw: (c, w, h) => tapeLabel(c, w, h, T.props[k].label, '', k === 'live' ? '#3f7a2c' : '#8a7f3a'),
    }));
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
  syr.fluid.material.color.set(toLinear(COLORS.water));
  place(syr, syr.rest, syr.qRest);
  const spec = place(makeSpectrophotometer(mat), POS.spec, Q_SPEC);
  const timer = place(makeTimer(mat), POS.timer, Q(0, -0.3, 0));
  B = { lamp, rack, cuvettes, buffer, water, dpip, ice, stock, pip, pipRack, micro, syr, spec, timer };
  if (PREP_ON) buildPrep();
  // a control the protocol leaves out takes its stock and pipette off the bench
  stock.boiled.group.visible = pip.boiled.group.visible = !!PROTOCOL.controls.boiled;
  pip.water.group.visible = !!PROTOCOL.controls.none;

  ix.register('lamp', lamp.group, { ...objText(led ? 'lamp' : 'deskLamp'), anchor: led ? lamp.anchors.head.clone().add(V3(0, 5, 0)) : V3(0, 30, 12) });
  ix.register('buffer', buffer.group, objText('buffer'));
  ix.register('water', water.group, objText('water'));
  ix.register('dpip', dpip.group, objText('dpip'));
  ix.register('ice', ice.group, { ...objText('ice'), anchor: V3(0, 3.5, 5) });   // the bowl's front rim, clear of the tubes' labels
  ix.addGroup('ice', stock.live.group); ix.addGroup('ice', stock.boiled.group);
  ix.register('spec', spec.group, objText('spec'));
  if (PREP_ON) {
    ix.register('blender', B.blender.group, objText('blender'));
    ix.register('iso', B.iso.group, objText('iso', { m: PREP.sucroseM }));
    ix.register('leaves', B.leaves[0].group, objText('leaves'));
    B.leaves.slice(1).forEach((l) => ix.addGroup('leaves', l.group));
    ix.register('funnel', B.funnel.group, objText('funnel'));
    ix.addGroup('funnel', B.beaker.group);
    ix.register('bath', B.bath.group, objText('bath', { c: PREP.boilC }));
  }
  cuvettes.forEach((c, i) => ix.register('cuv' + i, c.group, { ...objText('cuvette', { n: CUVETTES[i].n, name: T.cuvettes[CUVETTES[i].key].name }), anchor: V3(0, 11, 0) }));
  pose(true);
}

/* The prep's props: blender with its lid off beside it, isolation buffer, leaves, the funnel over a
 * the boiling bath and a test tube in a rack. The funnel stands in the Live tube on ice. */
function buildPrep() {
  const blender = place(makeBlender(mat), POS.blender);
  blender.lidOn = blender.lid.position.clone();
  blender.lidOff = V3(-12, 1.25 - blender.jarY, 7);   // on the bench, handle side
  blender.liquid.setVolume(0);
  const iso = place(makeReagentBottle(mat, { title: T.props.iso.title, line: fmt(T.props.iso.line, { m: PREP.sucroseM }), note: T.props.iso.note,
    color: '#0f766e', liquidColor: 0xeef6f4, scale: 2 }), POS.iso, Q(0, -0.5, 0));
  iso.liquid.setFraction(0.8);
  const leaves = POS.leaves.map(([p, ry], j) => { const l = place(makeLeaf(mat, { seed: j + 2 }), p, Q(0, ry, 0)); l.home = p; return l; });
  const funnel = makeFunnel(mat, { filter: 'cheesecloth', liquidColor: toLinear(SLURRY) });
  const beaker = place(makeBeaker(mat, { r: 2.2, h: 10, capacity: 100, level: 0, liquidColor: toLinear(FILTRATE) }), POS.filtrate);
  beaker.liquid.setCloud(0.1);
  // the cone rests on the beaker's rim: the height in the cone where its glass is as wide as the beaker's mouth
  const seat = 3 + (beaker.radius - 0.48) / (3.2 - 0.48) * 3.8;
  funnel.home = beaker.group.position.clone().add(V3(0, beaker.height + 0.05 - seat, 0));
  funnel.aside = POS.filtrate.clone().add(V3(0, 3.45, 16));   // laid on its side in front of the beaker, clear of the tray, cone toward −x
  funnel.qAside = Q(0, 0, Math.PI / 2);
  place(funnel, funnel.home);
  const bath = place(makeWaterBath(mat, { setpoint: String(PREP.boilC), label: T.props.bath.label }), POS.bath);
  const tubeRack = place(makeTubeRack(mat, { holes: 2 }), POS.tubeRack);
  const tube = place(makeTestTube(mat), POS.tubeRack.clone().add(tubeRack.holes[0]));
  tube.home = tube.group.position.clone();
  tube.inBath = POS.bath.clone().add(V3(bath.slots[0].x, 0.75, bath.slots[0].z));   // stood on the tank floor, below the water
  tube.layer = tube.addLayer(toLinear(FILTRATE), 0.85);
  tube.layer.setRange(0, 0);
  const pourStream = makeStream(mat, root, { color: toLinear(SLURRY) });
  const trickle = makeStream(mat, root, { color: toLinear(FILTRATE) });
  // the buffer tips in place with its spout pinned over the jar's mouth (clear at zero); levels stay the lab's
  const mouth = POS.blender.clone().add(V3(0, blender.jarY + blender.jarAnchors.top.y + 2, 0));
  const isoPour = pour(iso, blender, { at: mouth.add(V3(1.5, 0, 0)), clear: V3(), axis: V3(0, 0, 1), tilt: 2.0, arc: 6 });
  Object.assign(B, { blender, iso, isoPour, leaves, beaker, funnel, bath, tubeRack, tube, pourStream, trickle });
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
/** Where the rack stands: at the fill station until the start step carries it to the lamp. */
function rackPos(out = V3()) {
  return track(sub(S.start, ...START.carry), [[0, POS.rackFill], [0.25, up(POS.rackFill, 12)], [0.75, up(POS.rackRun, 12)], [1, POS.rackRun]], out);
}
const rackAt = (i) => B.rack.group.position.clone().add(B.rack.holes[i]);
const cuvTop = (i) => rackAt(i).add(V3(0, B.cuvettes[i].anchors.top.y, 0));
const mouthOf = (prop) => prop.group.localToWorld((prop.anchors.top || prop.anchors.neck || prop.anchors.nozzle || V3(0, 10, 0)).clone());

/** A pipette's pose for run progress k: from its rest, draw at src, dispense into each of dsts. */
function posePipette(P, rest, k, src, dsts) {
  if (k <= 0 || k >= 1) { P.group.position.copy(rest); P.group.quaternion.copy(Q_LIE); P.setSqueeze(0); P.setFill(0); return; }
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
  P.setFill(3 / 8.4 * ph(k, 0.14, 0.18) * (1 - gone / n));   // a 3 cm column of the 8.4 cm full one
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
function syringeHolds(P, ml) { P.setFill(ml / P.capacity); P.setPlunger(SYRINGE_BOT + ml * SYRINGE_ML + 0.4 * clamp(ml / 0.5)); }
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

/** The jar, in the blender's space, for filter progress k: up off the base, over the funnel with
 *  its spout at the cone, tilted to pour, and home again. Returns how far it is tilted (0..1). */
const _sp = V3();
function poseJar(bl, k, coneTop) {
  const J = bl.jar, home = V3(0, bl.jarY, 0), hi = V3(0, bl.jarY + 6, 0);
  const spoutAt = (e) => coneTop.clone().add(V3(-0.5, 1.6 + 16 * (1 - e), 0)).sub(POS.blender);
  const jarAt = (a, sp, out) => { _q.setFromAxisAngle(V3(0, 0, 1), -a); return out.copy(sp).sub(_sp.copy(bl.jarAnchors.spout).applyQuaternion(_q)); };
  const approach = jarAt(0, spoutAt(0), V3());
  let e = 0;
  if (k < FL.lift[1]) track(sub(k, ...FL.lift), [[0, home], [0.35, hi], [1, approach]], J.position);
  else if (k < FL.back[1]) {
    e = k < FL.tilt[1] ? ph(sub(k, ...FL.tilt), 0, 1) : k < FL.pour[1] ? 1 : 1 - ph(sub(k, ...FL.back), 0, 1);
    jarAt(A_POUR * e, spoutAt(e), J.position);
  } else track(sub(k, ...FL.home), [[0, approach], [0.6, hi], [1, home]], J.position);
  J.rotation.set(0, 0, -A_POUR * e);
  return e;
}

// the buffer pour's progress at the edges of approach, tip, flow, untip, return
const ISO_AT = [0, 0.3, 0.48, 0.62, 0.8, 1];
/** The prep's props from S.blend, S.filter, S.boil and S.store. */
function posePrep() {
  const { blender: bl, iso, leaves, funnel, beaker, bath, tube } = B;
  const mouth = POS.blender.clone().add(V3(0, bl.jarY + bl.jarAnchors.top.y, 0));
  // blend: buffer poured in, leaves dropped in, lid on, the bursts
  const bp = sub(S.blend, ...BL.pour);
  B.isoPour.along(bp, ISO_AT);
  const poured = ph(bp, 0.45, 0.66, Ease.linear);
  iso.liquid.setFraction(0.8 - 0.2 * poured);
  if (iso.cap) iso.cap.visible = !(bp > 0.02 && bp < 0.98);
  const lu = sub(S.blend, ...BL.leaves);
  let inJar = 0;
  leaves.forEach((l, j) => {
    const u = clamp(lu * leaves.length - j);
    l.group.visible = u < 0.9;
    track(u, [[0, l.home], [0.5, mouth.clone().add(V3(0, 8, 0))], [0.9, mouth.clone().add(V3(0, -1, 0))]], l.group.position);
    l.group.scale.setScalar(lerp(1, 0.55, ph(u, 0.1, 0.6)));
    if (u >= 0.9) inJar++;
  });
  bl.setLeaves(Math.round(N_LEAVES * inJar / leaves.length));
  track(sub(S.blend, ...BL.lid), [[0, bl.lidOff], [0.45, bl.lidOn.clone().add(V3(0, 4, 0))], [1, bl.lidOn]], bl.lid.position);
  const bu = burstAt(sub(S.blend, ...BL.bursts));
  bl.setRun(bu.run); bl.setBlend(bu.done);
  // filter: the jar pours through the cloth; the filtrate runs into the beaker
  const k = S.filter, coneTop = funnel.home.clone().add(V3(0, funnel.anchors.top.y, 0));
  const e = poseJar(bl, k, coneTop);
  const out = ph(k, FL.pour[0], FL.pour[1], Ease.linear);
  bl.liquid.setVolume(PREP.isoMl * poured * (1 - out));
  bl.liquid.setPour(e);
  funnel.liquid.setFraction(0.7 * win(k, FL.tilt[1], FL.pour[0] + 0.05, FL.pour[1], FL.home[1]));
  funnel.setStain(Math.round(20 * ph(k, FL.pour[0], 0.55)) / 20);
  funnel.setPulp(Math.round(20 * ph(k, FL.pour[0] + 0.03, FL.pour[1])) / 20);
  const filled = ph(k, FL.pour[0] + 0.03, FL.home[1], Ease.linear);
  const taken = 0.15 * dispensed(sub(S.boil, ...BO.pip), 1, 0) + 0.5 * dispensed(sub(S.store, ...ST.live), 1, 0);
  beaker.liquid.setVolume(PREP.filtrateMl * (filled - taken));
  const dripping = k > FL.pour[0] + 0.03 && k < FL.home[1];
  funnel.setDrip(dripping ? ((k - FL.pour[0]) * 60) % 1 : 0, Math.max(0.5, funnel.home.y - beaker.liquid.surfaceY()));
  // the slurry runs from the spout into the cloth; the filtrate runs from the stem into the beaker
  if (e > 0.85 && out > 0 && out < 1) { bl.group.updateMatrixWorld(true); B.pourStream.set(bl.jar.localToWorld(bl.jarAnchors.spout.clone()), coneTop.y - 1.5, 1.6); } else B.pourStream.hide();
  if (dripping && k < FL.pour[1] + 0.06) B.trickle.set(funnel.home, beaker.liquid.surfaceY(), 0.6); else B.trickle.hide();
  const au = sub(k, ...FL.aside);
  track(au, [[0, funnel.home], [0.4, funnel.home.clone().add(V3(0, 6, 0))], [1, funnel.aside]], funnel.group.position);
  funnel.group.quaternion.copy(QI).slerp(funnel.qAside, ph(au, 0.3, 0.9));
  // boil: filtrate into the test tube, the tube into the bath and out to cool
  const pk = sub(S.boil, ...BO.pip), st = sub(S.store, ...ST.boiled);
  tube.layer.setRange(0, TUBE_F * dispensed(pk, 1, 0) * (1 - 0.6 * dispensed(st, 1, 0)));
  tube.layer.setColor(toLinear('#' + col(FILTRATE).lerp(col(BOILED), boiledNow()).getHexString()));
  const outU = sub(S.boil, ...BO.out), inU = sub(S.boil, ...BO.in);
  const inBath = inU > 0 && outU < 1;
  track(outU > 0 ? outU : inU, outU > 0 ? [[0, tube.inBath], [0.5, up(tube.inBath, 16)], [1, tube.home]] : [[0, tube.home], [0.5, up(tube.inBath, 16)], [1, tube.inBath]], tube.group.position);
  bath.setActive(S.boil > BO.in[0] && S.boil < BO.out[1], inBath);
  // store: filtrate into the stock tubes, then foil
  const sl = dispensed(sub(S.store, ...ST.live), 1, 0), sb = dispensed(st, 1, 0), foil = STOCK_FOIL * ph(sub(S.store, ...ST.foil), 0.1, 0.9, Ease.linear);
  B.stock.live.liquid.setVolume(STOCK_ML * sl);
  B.stock.boiled.liquid.setVolume(STOCK_ML * sb);
  B.stock.live.setFoil(foil); B.stock.boiled.setFoil(PROTOCOL.controls.boiled ? foil : 0);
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

  const lk = lampK();
  if (changed('lamp', lk)) { B.lamp.setOn(lk); B.lamp.setLever(lk > 0 ? 1 : 0); }
  if (PREP_ON && changed('prep', `${S.blend}|${S.filter}|${S.boil}|${S.store}`)) posePrep();

  // the pipettes
  const fillKey = `${S.fill.buffer}|${S.fill.water}|${S.fill.dpip}|${S.blank}|${S.start}|${S.boil}|${S.store}`;
  if (changed('pip', fillKey)) {
    for (const r of MICRO) poseMicro(B.micro[r], S.fill[r], mouthOf(B[r]), STROKES[r]);
    poseSyringe(B.syr, S.fill.water, mouthOf(B.water), B.water.group.localToWorld(B.water.anchors.floor.clone()));
    B.water.liquid.setVolume(WATER_ML - syrAt(S.fill.water).drawn - DROP_ML * GETS.water.reduce((v, i) => v + ofRun(sub(S.start, ...START.water), GETS.water, i), 0));
    posePipette(B.pip.water, PIPETTES.water.rest, sub(S.start, ...START.water), mouthOf(B.water).add(V3(0, -1.8, 0)), GETS.water.map(cuvTop));   // the beaker is shallow
    // each transfer pipette serves several runs: pose it for whichever is under way
    const liveRuns = [[sub(S.blank, ...BLANK.live), mouthOf(B.stock.live), [cuvTop(BLANK_I)]], [sub(S.start, ...START.live), mouthOf(B.stock.live), GETS.live.map(cuvTop)]];
    const boiledRuns = [[sub(S.start, ...START.boiled), mouthOf(B.stock.boiled), GETS.boiled.map(cuvTop)]];
    if (PREP_ON) {
      const fromBeaker = up(B.beaker.group.position, B.beaker.liquid.surfaceY() + 1.5), fromTube = up(B.tube.group.position, B.tube.levelY(TUBE_F) + 1.5);
      liveRuns.push([sub(S.boil, ...BO.pip), fromBeaker, [mouthOf(B.tube)]], [sub(S.store, ...ST.live), fromBeaker, [mouthOf(B.stock.live)]]);
      boiledRuns.push([sub(S.store, ...ST.boiled), fromTube, [mouthOf(B.stock.boiled)]]);
    }
    const active = (runs) => runs.find(([k]) => k > 0 && k < 1) || runs[0];
    posePipette(B.pip.live, PIPETTES.live.rest, ...active(liveRuns));
    posePipette(B.pip.boiled, PIPETTES.boiled.rest, ...active(boiledRuns));
    for (const r of FILLS) if (B[r].setOpen) B[r].cap.visible = !(S.fill[r] > 0.05 && S.fill[r] < 0.95);
  }

  // the rack, then the cuvettes: where each is, and what is in it
  if (changed('rack', S.start)) rackPos(B.rack.group.position);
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
      if (i === DARK_I) C.setFoil(ph(S.foil, 0.1, 0.9, Ease.linear) * (1 - unwrap));
    });
    // the spectrophotometer: lid, and the last value it read
    const open = rd ? Math.max(win(rd.u, 0.2, 0.3, 0.42, 0.47), win(rd.u, 0.66, 0.72, 0.9, 0.97)) : 0;
    B.spec.setOpen(open);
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
      <tbody>${TESTS.map((i) => `<tr data-i="${i}"><td><span class="sw" style="background:${LINE[CUVETTES[i].key]}"></span>${fmt(T.cuvettes[CUVETTES[i].key].short, { n: CUVETTES[i].n })}</td>${READ_MIN.map((m, k) => `<td data-k="${k}"></td>`).join('')}</tr>`).join('')}</tbody>
    </table>
    <svg class="dp-graph" id="dpGraph" viewBox="0 0 300 160" aria-hidden="true"></svg>
    <div class="dp-focus"><span>${P.focus}</span>${TESTS.map((i) => `<button type="button" data-f="${i}">${CUVETTES[i].n}</button>`).join('')}</div>`;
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

// =========================================================================
// Words that name cuvettes: built from CUVETTES, so they match the labels on the bench
// =========================================================================
const nOf = (i) => CUVETTES[i].n;
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const andList = (xs) => joinList(xs, T.list.and, T.list.sep);
const orList = (xs) => joinList(xs, T.list.or, T.list.sep);
/** Cuvette numbers: "2 and 3", or a run of three or more as "2 to 5". */
function nums(is) {
  const ns = is.map(nOf);
  const run = ns.length > 2 && ns.every((n, j) => !j || n === ns[j - 1] + 1);
  return run ? fmt(T.refs.numRange, { a: ns[0], b: ns[ns.length - 1] }) : andList(ns.map(String));
}
/** "cuvette 2", "cuvettes 2 and 3", "cuvettes 2 to 5". */
const cuvRef = (is) => (is.length === 1 ? fmt(T.refs.one, { n: nOf(is[0]) }) : fmt(T.refs.many, { list: nums(is) }));
/** The start step's sentence: one part per group that gets something, from `parts`. */
const START_GROUPS = { live: GETS.live, boiled: GETS.boiled, none: GETS.water };
const startParts = (parts) => cap(Object.entries(START_GROUPS).filter(([, is]) => is.length)
  .map(([k, is]) => fmt(parts[k], { drops: DROPS, cuv: cuvRef(is), nums: nums(is) })).join(T.list.sep));
const controlWords = (field) => CONTROLS.map((k) => fmt(T.controls[k][field], { n: nOf(cuvIndex(k)) }));

/* The info modal is written by page.js before the protocol is known: fill its slots now. */
function fillInfo() {
  const vars = { count: N, controls: controlWords('info').join(''), every: READ_MIN[1] - READ_MIN[0] };
  const list = document.querySelector('#infoModal .info-list');
  if (!list) return;
  list.innerHTML = T.info.steps.filter((st) => (PREP_ON || !st.prep) && (!st.lamp || st.lamp === PROTOCOL.lamp))
    .map((st, j) => `<li><span>${j + 1}</span><div><b>${fmt(st.head, vars)}</b> ${fmt(st.text, vars)}</div></li>`).join('');
}

/** The ask step's card: the question, the answers, and right / try again from the data. */
const ASK_FROM = (i) => (R.vals[i][READ_MIN.length - 1] - R.vals[i][0]).toFixed(0);
const canAnswer = () => lesson && lesson.mode !== 'watch' && lesson.step === ASK;
/* the cuvette that rules each wrong answer out: the first one text.js lists that is on the bench */
const EVIDENCE = Object.fromEntries(Object.entries(T.panel.wrong).map(([a, by]) => [a, Object.keys(by).find((k) => cuvIndex(k) >= 0)]));
const ANSWERS = Object.keys(T.panel.answers).filter((a) => T.panel.answers[a].right || EVIDENCE[a]);
function verdict(pick) {
  const P = T.panel;
  if (P.answers[pick].right) return fmt(P.right, { n: nOf(LIGHT_I), d: ASK_FROM(LIGHT_I), list: orList(controlWords('takeAway')) });
  const ev = EVIDENCE[pick], i = cuvIndex(ev);
  return fmt(P.wrong[pick][ev], { n: nOf(i), d: ASK_FROM(i) });
}
function mountAsk(el) {
  const P = T.panel;
  el.innerHTML = `<div class="card-ask">
    <p class="ask-q">${fmt(P.ask, { n: nOf(LIGHT_I) })}</p>
    <div class="ask-answers">${ANSWERS.map((k) => `<button type="button" data-a="${k}">${P.answers[k].text}</button>`).join('')}</div>
    <p class="ask-verdict" hidden></p>
  </div>`;
  const v = el.querySelector('.ask-verdict');
  const sync = () => {
    const pick = PANEL.answer, right = pick && P.answers[pick].right;
    el.querySelectorAll('button[data-a]').forEach((b) => {
      b.className = b.dataset.a === pick ? (right ? 'right' : 'wrong') : '';
      b.disabled = !canAnswer() || !!right;
    });
    v.hidden = !pick;
    if (!pick) return;
    v.className = 'ask-verdict ' + (right ? 'ok' : 'no');
    v.innerHTML = `<i class="ph-fill ${right ? 'ph-check-circle' : 'ph-x-circle'}"></i><span>${verdict(pick)}</span>`;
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
const card = (id, vars = {}) => {
  const { title, short, action, hint, detail, why, caption } = T.steps[id];
  const f = (s) => (typeof s === 'string' ? fmt(s, vars) : s);
  return Object.fromEntries(Object.entries({ title: f(title), short, action: f(action), hint: f(hint), detail: f(detail), why: f(why), caption: f(caption) })
    .filter(([, v]) => v !== undefined));
};
const go = (set, dur) => anim(dur, (e, k) => set(k), Ease.linear);
const clockOf = (min) => fmt(T.steps.run5.clock, { m: Math.floor(min), s: String(Math.floor((min % 1) * 60)).padStart(2, '0') });
const FILLS = ['buffer', 'water', 'dpip'];
const nFilled = () => FILLS.filter((r) => S.fill[r] >= 1).length;
const MIN_PER_S = 5 / 8;                  // run clock: five minutes in eight seconds

const readStep = (k) => ({
  id: `read${READ_MIN[k]}`, ...card(`read${READ_MIN[k]}`, { tests: cuvRef(TESTS) }), targets: ['spec'], view: 'spec',
  run: () => go((x) => { S.read[k] = x; }, k === 0 ? 13 : 11),
});
const runStep = (k) => {
  const id = `run${READ_MIN[k]}`, alone = !CONTROLS.length && T.steps[id].captionAlone;
  const vars = { m: READ_MIN[k] - READ_MIN[k - 1], light: nOf(LIGHT_I) };
  return {
    id, ...card(id, vars), targets: [], view: 'run',
    ...(alone ? { caption: fmt(alone, vars) } : {}),
    clock: () => clockOf(S.min),
    watch: { duration: READ_MIN[k] - READ_MIN[k - 1], get: () => S.min - READ_MIN[k - 1], set: (m) => { S.min = READ_MIN[k - 1] + m; }, rate: () => MIN_PER_S },
  };
};
const C0 = CUVETTES[LIGHT_I];
/* Each step by id, built only if model.STEP_IDS has it. */
const PREP_VARS = { ml: PREP.isoMl, bursts: PREP.bursts, s: PREP.burstS, m: PREP.sucroseM, c: PREP.boilC, min: PREP.boilMin };
const DEF = {
  blend: () => ({ id: 'blend', ...card('blend', PREP_VARS), targets: ['blender'], view: 'blend',
    caption: () => { const u = S.blend, c = T.steps.blend.captions; return fmt(u < BL.leaves[0] ? c.pour : u < BL.bursts[0] ? c.leaves : c.blend, PREP_VARS); },
    run: () => go((k) => { S.blend = k; }, 9 + 2 * PREP.bursts) }),
  filter: () => ({ id: 'filter', ...card('filter', PREP_VARS), targets: ['funnel'], view: 'filter', run: () => go((k) => { S.filter = k; }, 11) }),
  boil: () => ({ id: 'boil', ...card('boil', PREP_VARS), targets: ['bath'], view: 'boil',
    clock: () => { const u = sub(S.boil, ...BO.bath); return u > 0 && u < 1 ? clockOf(PREP.boilMin * u) : null; },
    run: () => go((k) => { S.boil = k; }, 11) }),
  store: () => {
    const b = PROTOCOL.controls.boiled, t = T.steps.store;
    return { id: 'store', ...card('store'), detail: b ? t.detailBoiled : t.detail, caption: b ? t.captionBoiled : t.caption,
      targets: ['ice'], view: 'store', run: () => go((k) => { S.store = k; }, b ? 9 : 6) };
  },
  fill: () => ({ id: 'fill', ...card('fill', { buffer: C0.buffer, water: C0.water, waterBlank: CUVETTES[BLANK_I].water, dpip: C0.dpip }), view: 'rack',
    targets: FILLS, activeTargets: () => FILLS.filter((r) => S.fill[r] <= 0),
    hint: () => (nFilled() === 0 ? T.steps.fill.hint : fmt(T.steps.fill.hintMore, { n: nFilled(), total: FILLS.length })),
    caption: () => { const r = FILLS.find((x) => S.fill[x] > 0 && S.fill[x] < 1) || FILLS.find((x) => S.fill[x] <= 0) || 'dpip'; return fmt(T.steps.fill.captions[r], { count: N }); },
    run: (key) => (S.fill[key] > 0 ? null : go((k) => { S.fill[key] = k; }, 1.5 + (key === 'water' ? 1.1 * SYR_EVENTS.length : 0.9 * STROKES[key].length))),
    isDone: () => nFilled() === FILLS.length, progress: () => nFilled() / FILLS.length }),
  foil: () => ({ id: 'foil', ...card('foil', { n: nOf(DARK_I) }), targets: ['cuv' + DARK_I], view: 'rack', run: () => go((k) => { S.foil = k; }, 2.5) }),
  blank: () => ({ id: 'blank', ...card('blank', { drops: DROPS, nm: NM, n: nOf(BLANK_I) }), targets: ['cuv' + BLANK_I], view: 'blank', run: () => go((k) => { S.blank = k; }, 9) }),
  start: () => ({ id: 'start', ...card('start', { drops: DROPS, parts: startParts(T.steps.start.parts) }), why: undefined, targets: ['ice'], view: 'ice',
    ...(CONTROLS.length ? { why: fmt(T.steps.start.why, { list: controlWords('lacks').join(T.list.sep) }) } : {}),
    caption: fmt(T.steps.start.caption, { parts: startParts(T.steps.start.captionParts) }),
    run: () => go((k) => { S.start = k; }, START_S) }),
  /* Answering happens on the card, off the bench: it reads PANEL, so a rebuild leaves it alone. */
  ask: () => ({ id: 'ask', respond: true, ...card('ask', { light: nOf(LIGHT_I) }), targets: [], view: 'done', card: mountAsk,
    isDone: () => lesson.mode === 'watch' || (PANEL.answer && T.panel.answers[PANEL.answer].right),
    progress: () => (PANEL.answer ? 1 : 0) }),
};
READ_MIN.forEach((m, k) => { DEF[`read${m}`] = () => readStep(k); if (k) DEF[`run${m}`] = () => runStep(k); });
const STEPS = STEP_IDS.map((id) => DEF[id]());
const ASK = STEPS.findIndex((s) => s.id === 'ask');
const READ0 = STEPS.findIndex((s) => s.id === 'read0');
const PHASES = [
  { ...T.phases.prep, icon: 'ph-leaf', steps: PREP_STEPS },
  { ...T.phases.setup, icon: 'ph-lightbulb', steps: ['fill', 'foil', 'blank', 'start'] },
  { ...T.phases.run, icon: 'ph-timer', steps: READ_MIN.flatMap((m, k) => (k ? [`run${m}`, `read${m}`] : [`read${m}`])) },
  { ...T.phases.results, icon: 'ph-chart-line-up', steps: ['ask'] },
].map((p) => ({ ...p, steps: p.steps.filter((id) => STEP_IDS.includes(id)) })).filter((p) => p.steps.length);
const COMPLETE_WHY = CONTROLS.length ? `${T.complete.why} ${fmt(T.complete.whyControls, { list: cap(orList(controlWords('no'))) })}` : T.complete.why;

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
  completeWhy: COMPLETE_WHY,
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
  special: ['rack', 'ice', 'blank', 'spec', 'run', 'done', 'blend', 'filter', 'boil', 'store'],
});

function restart() {
  newSession();
  PANEL.answer = null;
  PANEL.focus = LIGHT_I;
  firstEnter = false;
  lesson.restart();
}

buildPanel();
fillInfo();
stage.onFrame((dt) => {
  lesson.update(dt);
  follow.update(dt);
  zoom.update(dt);
  if (S) { pose(); renderPanel(); if (B.bath) B.bath.update(performance.now() / 1000); }
  ix.update();
});

const intro = createIntro(stage);
bindChrome({ stage, restart, expose: { get S() { return S; }, get B() { return B; }, get R() { return R; }, zoomState, PANEL, lesson, ix, stage, follow, zoom, STEPS, intro } });

stage.focus(VIEWS.overview, 0);
lesson.start();
stage.start();
