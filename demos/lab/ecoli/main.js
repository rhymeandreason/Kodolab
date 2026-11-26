/* Glowing E. coli — bacterial transformation lab, rebuilt on the shared Lab library.
 * The original lives in /Ecoli and is untouched.
 *
 * The bench is rebuilt from scratch whenever the student jumps on the timeline
 * (rebuild()), and each step's click is one async action (anim/moveTo/wait).
 * The cell level (cell.js) follows the bench through S.micro, the stage the
 * cells have reached, which the actions set as they go. */
import * as THREE from 'three';
import {
  V3, Q, clamp, lerp, Ease,
  rand, newSession, anim, wait, moveTo,
  disposeTree, toast, mesh, carry, makeVerb, tween, poseOf,
  createStage, createMaterials, createInteraction, createLesson, createFollowCam, createZoom, createIntro, chromeInsets, bindChrome,
  makeBench, makeMicroTube, makeTubeRack, makeReagentBottle, makeIceBath, makeWaterBath,
  makeAgarPlate, makeBenchCard, makePipette, makeLoop, makeToolHolder, makeWasteBin, makeUvLamp,
  T, fmt, LANG, LIGHT,
} from '../lab.js';
import { createCell, captionFor } from './cell.js';

const $ = (s) => document.querySelector(s);

// =========================================================================
// Layout (units: cm, bench top at y = 0)
// =========================================================================
const POS = {
  bath: V3(-38, 0, 1), ice: V3(-21, 0, 1.5),
  cacl2: V3(-10, 0, -8), lb: V3(-4, 0, -9),
  rack: V3(0, 0, 1.5),
  pipHolder: V3(6.5, 0, 6.5), loopHolder: V3(9.5, 0, 6.5),
  vial: V3(14, 0, 1.5), starter: V3(21.5, 0, 1.5),
  waste: V3(10, 0, -9), lamp: V3(22, 1.25, -8.5),
};
const PLATE_Z = 14.5;
const PLATES = [
  { x: -15, src: 'minus', colonies: 0, dish: '' },
  { x: -5, src: 'minus', lawn: true, dish: 'lawn' },
  { x: 5, src: 'plus', colonies: 42, dish: 'col' },
  { x: 15, src: 'plus', colonies: 46, glow: true, dish: 'glow' },
];
PLATES.forEach((P, i) => Object.assign(P, T.plates[i])); // title, sub, desc, out, result
const PIP_SCALE = 0.6;                      // the 14 cm transfer pipette, at a bench-friendly size
const COL = { cacl2: '#cfe6ff', cells: '#efe5c9', lb: '#f1d58a', recovered: '#ecd38e' };
const hex = (c) => new THREE.Color(c).getHex();

const VIEWS = {
  overview: { t: V3(-8, 2, 5), p: V3(-8, 48, 72) },
  back: { t: V3(0, 4, -1), p: V3(0, 36, 38) },          // bottles, tubes, pipette and waste
  starter: { t: V3(13, 3, 0), p: V3(13, 28, 42) },      // starter plate, plasmid, tubes, loop
  ice: { t: V3(-11, 3, 1), p: V3(-10, 28, 42) },        // the rack and the ice bath
  bath: { t: V3(-29, 3, 2), p: V3(-28, 28, 42) },       // the ice bath and the water bath
  plates: { t: V3(0, 2, 8), p: V3(0, 42, 58) },
  uv: { t: V3(0, 4, 12), p: V3(0, 34, 50) },
  results: { t: V3(0, 1, 14), p: V3(0, 42, 50) },     // the four plates, above the wide complete card
};

// =========================================================================
// Stage, materials, zoom level
// =========================================================================
const stage = createStage({
  canvas: $('#scene'),
  views: VIEWS,
  controls: { minDistance: 8, maxDistance: 160 },
  insets: (w, h) => chromeInsets(w, h),
});
const { scene } = stage;
const mat = createMaterials(stage);

let root = null;   // everything on the bench
let B = null;      // props
let S = null;      // experiment state (recreated by rebuild())
let ara = true;    // cell view: with or without arabinose (a view choice; survives rebuilds)
let lesson, ix;

const cellState = { stage: 0, ara: true, uv: 0 };
const zoom = createZoom(stage, {
  levels: [{ key: 'cell', world: createCell(stage.env), name: T.levels.cell.name, meta: T.levels.cell.meta, bg: '#eef1f8' }],
  getT: () => { cellState.stage = S ? S.micro : 0; cellState.ara = ara; cellState.uv = S ? S.uv : 0; return cellState; },
  getStep: () => 0,
});

// =========================================================================
// The bench — rebuilt from scratch whenever the student jumps on the timeline
// =========================================================================
function place(prop, pos, rotY = 0) {
  prop.group.position.copy(pos);
  if (rotY) prop.group.rotation.y = rotY;
  root.add(prop.group);
  return prop;
}

function rebuild() {
  if (root) { scene.remove(root); disposeTree(root); }
  ix.clear();
  root = new THREE.Group();
  scene.add(root);

  place(makeBench(mat), V3());
  const rack = place(makeTubeRack(mat, { block: true, holes: 2, spacing: 4, holeR: 1.05, color: hex('#c3cdf4') }), POS.rack);
  const plus = place(makeMicroTube(mat, { color: hex('#6366f1'), label: '+' }), POS.rack.clone().add(rack.holes[0]));
  const minus = place(makeMicroTube(mat, { color: hex('#94a3b8'), label: '−' }), POS.rack.clone().add(rack.holes[1]));
  const cacl2 = place(makeReagentBottle(mat, { ...T.props.cacl2, color: '#0ea5e9', liquidColor: hex('#d6ecff') }), POS.cacl2, 0.2);
  const lb = place(makeReagentBottle(mat, { ...T.props.lb, color: '#f59e0b', liquidColor: hex('#f1d58a') }), POS.lb, -0.15);
  lb.liquid.setFraction(0.7);
  const ice = place(makeIceBath(mat, { cubes: 9, seed: 5 }), POS.ice);
  const bath = place(makeWaterBath(mat), POS.bath);
  const vialHolder = place(makeToolHolder(mat, { color: hex('#bfe8cc') }), POS.vial);
  const vial = place(makeMicroTube(mat, { color: hex('#22c55e'), liquidColor: hex('#e6f7ea') }), POS.vial.clone().add(V3(0, 0.2, 0)));
  vial.liquid.setLevel(0.9);
  const starter = place(makeAgarPlate(mat, { streak: true, seed: 2, agar: '#eac77a' }), POS.starter);
  const plates = PLATES.map((P, i) => {
    const p = place(makeAgarPlate(mat, { colonies: P.colonies, lawn: P.lawn, glow: P.glow, seed: 10 + i, agar: i === 3 ? '#eccb80' : '#ebc97e' }), V3(P.x, 0, PLATE_Z));
    place(makeBenchCard(mat, { title: P.title, sub: P.sub, subColor: P.src === 'plus' ? '#4f46e5' : '#64748b' }), V3(P.x, 0, PLATE_Z + 6.2));
    return p;
  });
  place(makeToolHolder(mat), POS.pipHolder);
  place(makeToolHolder(mat), POS.loopHolder);
  const pip = makePipette(mat, { fluid: mat.make.liquid(hex(COL.cacl2), 0.85) });
  pip.group.scale.setScalar(PIP_SCALE);
  place(pip, POS.pipHolder.clone().add(V3(0, 0.3, 0)));
  const loop = place(makeLoop(mat), POS.loopHolder.clone().add(V3(0, 0.3, 0)));
  const waste = place(makeWasteBin(mat), POS.waste, 0.3);
  const lamp = place(makeUvLamp(mat), POS.lamp);
  lamp.group.quaternion.copy(Q(-Math.PI / 2, 0, 0));
  const uvFill = new THREE.HemisphereLight(0x5b3fd6, 0x120a2a, 0);
  root.add(uvFill);

  B = { rack, plus, minus, cacl2, lb, ice, bath, vial, starter, plates, pip, loop, waste, lamp, uvFill };
  S = {
    micro: 0,          // what the cell level shows (cell.js)
    uv: 0, day: 0, sunA: 0, // lights: UV on, the overnight day/night shift, the sun's angle
    clock: null,       // the card's timer text while a timed step runs
    cap: null,         // Watch mode caption override while an action runs
    used: 0,           // used pipettes and loops in the waste bin
    envMats: null,     // materials whose reflections dim under UV (collected on first use)
  };

  // targets
  ix.register('cacl2', cacl2.group, { ...T.objects.cacl2, anchor: V3(0, 11, 0) });
  ix.register('lb', lb.group, { ...T.objects.lb, anchor: V3(0, 11, 0) });
  ix.register('starter', starter.group, { ...T.objects.starter, anchor: V3(0, 1.2, 0) });
  ix.register('plasmid', vial.group, { ...T.objects.plasmid, anchor: V3(0, 5.6, 0), ringAround: vialHolder.group });
  ix.addGroup('plasmid', vialHolder.group);
  ix.register('ice', ice.group, { ...T.objects.ice, anchor: V3(0, 4.2, 0) });
  ix.register('bath', bath.group, { ...T.objects.bath, anchor: V3(0, 6, 0) });
  ix.register('plates', plates[0].group, { ...T.objects.plates, desc: PLATES.map((P) => `${P.title} (${P.sub})`).join(' · '), anchor: V3(0, 1.2, 0) });
  plates.slice(1).forEach((p) => ix.addGroup('plates', p.group));
  ix.register('uv', lamp.group, { ...T.objects.uv, anchor: V3(0, 0, 1.8) });
  // things to hover for their name and what they do
  ix.register('tubes', plus.group, { ...T.objects.tubes });
  ix.addGroup('tubes', minus.group);
  ix.register('pipette', pip.group, { ...T.objects.pipette, ringPlane: 'vertical' });
  ix.register('loop', loop.group, { ...T.objects.loop });
  ix.register('waste', waste.group, { ...T.objects.waste });
  ix.register('rack', rack.group, { ...T.objects.rack });

  applyLights();
}

// =========================================================================
// Lights: UV and the overnight day/night shift, posed from S every frame
// =========================================================================
const SUN0 = stage.lights.sun.position.clone();
const LIGHT0 = { hemi: stage.lights.hemi.intensity, sun: stage.lights.sun.intensity, fill: stage.lights.fill.intensity };
// The overnight time-lapse keeps hard studio contrast: the sweeping shadows are the clock.
// It eases in from the bench's softer light as the sun starts to move, and back out.
const LIGHT_TL = { hemi: 0.42 * LIGHT, sun: 0.95 * LIGHT, fill: 0.25 * LIGHT };
const SUN_WARM = new THREE.Color(0xffd7a3), SUN_WHITE = stage.lights.sun.color.clone();
function applyLights() {
  const u = S ? S.uv : 0, d = S ? S.day : 0, a = S ? S.sunA : 0;
  const { hemi, sun, fill } = stage.lights;
  const w = Math.min(1, 4 * Math.sin(a / 2)), base = (k) => LIGHT0[k] + (LIGHT_TL[k] - LIGHT0[k]) * w;
  hemi.intensity = base('hemi') * (1 - 0.43 * d) * (1 - u);
  sun.intensity = base('sun') * (1 - 0.5 * d) * (1 - u);
  fill.intensity = base('fill') * (1 - u);
  sun.position.set(SUN0.x * Math.cos(a) + 90 * Math.sin(a), SUN0.y * (0.85 + 0.15 * Math.cos(a)), SUN0.z * Math.cos(a));
  sun.color.copy(SUN_WHITE).lerp(SUN_WARM, Math.sin(Math.min(Math.PI, a / 2)) * (a > 0 ? 1 : 0));
  if (!B) return;
  B.uvFill.intensity = 0.2 * LIGHT * u;
  B.lamp.setOn(u);
  B.plates.forEach((p) => p.setGlow(u));
  $('#uvBg').style.opacity = String(u);
  document.body.classList.toggle('uv', u > 0.5);
  if (u > 0 && !S.envMats) {
    S.envMats = [];
    root.traverse((o) => { if (!o.material) return; (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { if (m.envMapIntensity !== undefined && !S.envMats.some((e) => e.m === m)) S.envMats.push({ m, v: m.envMapIntensity }); }); });
  }
  if (S.envMats) S.envMats.forEach((e) => { e.m.envMapIntensity = e.v * (1 - 0.92 * u); });
}

// =========================================================================
// Hand tools: pipette and loop
// =========================================================================
const tubeTop = (t) => t.group.position.y + t.h;
const pipRest = () => POS.pipHolder.clone().add(V3(0, 0.3, 0));
const loopRest = () => POS.loopHolder.clone().add(V3(0, 0.3, 0));
const PIP_FLUID = 3.2;   // cm of stem a full draw fills (pipette space)

/* The transfer pipette's verb: a squeeze bulb, not a micropipette (verbs.js pipette), so it reads
   setSqueeze and setFluid off the prop. One verb per half, built just before it runs, since the
   dispense starts from wherever the draw left the pipette and its colour.
     from: { x, z, surfY, topY, color, onDraw(e) }    tip to surfY, squeeze, release: the stem fills
     to:   { x, z, atY, toY, onLand(f) }               a drop falls from atY to toY, then lands
   onDraw and onLand are setters of progress, called every pose (0 before their stage). */
function squeezePipette(pip, { from = null, to = null }) {
  const g = pip.group, h0 = poseOf(g), q = h0.quat;
  const fill0 = pip.fluid.visible ? pip.fluid.scale.y : 0, sq0 = pip.squeeze, c0 = pip.fluid.material.color.clone();
  const P = (x, y, z) => ({ pos: V3(x, y, z), quat: q });
  const segs = [];
  let cur = h0, fd = 0, fl = 0, drop = null;
  const go = (stage, b, dur, arc = 0) => { segs.push({ stage, dur, apply: tween(g, cur, b, arc) }); cur = b; };

  if (from) {
    const { x, z } = from, up = P(x, from.topY + 1.5, z);
    go('draw', up, 0.7, 3);
    go('draw', P(x, from.surfY - 0.5, z), 0.35);
    segs.push({ stage: 'draw', dur: 0.4, apply: (e, k) => {
      pip.fluid.material.color.set(from.color);
      pip.setSqueeze(Math.sin(Math.PI * k)); pip.setFluid(PIP_FLUID * e); fd = e;
    } });
    go('draw', up, 0.35);
  }
  if (to) {
    const { x, z, atY, toY } = to, up = P(x, atY + 1.2, z), fill = from ? PIP_FLUID : fill0;
    drop = mesh(new THREE.SphereGeometry(0.22, 14, 10), mat.make.physical({ color: from ? new THREE.Color(from.color) : c0.clone(), transparent: true, opacity: 0.85, roughness: 0.05, clearcoat: 1 }), { cast: false });
    drop.visible = false;
    root.add(drop);
    go('dispense', up, 0.7, 3);
    go('dispense', P(x, atY, z), 0.3);
    segs.push({ stage: 'dispense', dur: 0.3, ease: Ease.linear, apply: (e, k) => {
      pip.setSqueeze(Math.sin(Math.PI * k)); pip.setFluid(fill * (1 - Ease.inOut(k)));
      drop.visible = k < 1; drop.position.set(x, lerp(atY - 0.1, toY, Ease.in(k)), z);
    } });
    const low = cur;
    segs.push({ stage: 'land', dur: 0.45, apply: (e, k) => { tween(g, low, up)(Ease.inOut(clamp(k / 0.67))); fl = e; } });
  }
  const reset = () => {
    g.position.copy(h0.pos); g.quaternion.copy(q);
    pip.setSqueeze(sq0); pip.setFluid(fill0); pip.fluid.material.color.copy(c0);
    if (drop) drop.visible = false;
    fd = 0; fl = 0;
  };
  return makeVerb('squeezePipette', segs, reset, () => { from?.onDraw?.(fd); to?.onLand?.(fl); });
}
/** Draw liquid up from a surface at (x, z): tip down to surfY, squeeze, release. */
const pipDraw = (from) => squeezePipette(B.pip, { from }).run();
/** A drop falls from the tip at atY onto toY; onLand(f) poses what it lands in. */
const pipDispense = (to) => squeezePipette(B.pip, { to }).run();
/** Leave a used tool lying in the waste bin (a new copy), and bring a fresh one up from its holder. */
function binCopy(makeCopy) {
  const c = makeCopy();
  const w = POS.waste;
  c.group.position.set(w.x + rand(-1, 1), 1.2, w.z + rand(-1, 1));
  c.group.rotation.set(rand(-0.35, 0.35), rand(0, 6.28), rand(-0.35, 0.35));
  root.add(c.group);
  S.used++;
}
async function discardPipette() {
  const g = B.pip.group, w = POS.waste;
  await moveTo(g, { pos: V3(w.x, 12, w.z), dur: 0.7, arc: 2 });
  await moveTo(g, { pos: V3(w.x, 1.2, w.z), dur: 0.35, ease: Ease.in });
  binCopy(() => { const p = makePipette(mat); p.group.scale.setScalar(PIP_SCALE); return p; });
  B.pip.setFluid(0);
  g.position.copy(pipRest()).add(V3(0, -9, 0));
  await moveTo(g, { pos: pipRest(), dur: 0.55, ease: Ease.out });
}
async function discardLoop() {
  const g = B.loop.group, w = POS.waste;
  g.rotation.y = 0;
  await moveTo(g, { pos: V3(w.x, 11, w.z), dur: 0.7, arc: 2 });
  await moveTo(g, { pos: V3(w.x, 1.2, w.z), dur: 0.35, ease: Ease.in });
  binCopy(() => makeLoop(mat));
  B.loop.setBlob(0); B.loop.setFilm(0);
  g.position.copy(loopRest()).add(V3(0, -8, 0));
  await moveTo(g, { pos: loopRest(), dur: 0.55, ease: Ease.out });
}
function twirl(dur = 0.7) {
  const g = B.loop.group, c = g.position.clone(), a = g.rotation.y;
  return anim(dur, (e, k) => {
    g.rotation.y = a + k * Math.PI * 4;
    const w = Math.sin(k * Math.PI) * 0.18;
    g.position.x = c.x + Math.sin(k * Math.PI * 4) * w;
    g.position.z = c.z + (Math.cos(k * Math.PI * 4) - 1) * w;
  }, Ease.linear);
}
async function loopIntoTube(tube) {
  const g = B.loop.group, p = tube.group.position;
  await moveTo(g, { pos: V3(p.x, tubeTop(tube) + 1.2, p.z), dur: 0.65, arc: 3 });
  await moveTo(g, { pos: V3(p.x, p.y + 1.8, p.z), dur: 0.35 });
  await twirl(0.7);
  await moveTo(g, { pos: V3(p.x, tubeTop(tube) + 1.2, p.z), dur: 0.3 });
}
const cap = (tube, open, dur = 0.35) => { const a = tube.capOpen; return anim(dur, (e) => tube.setCap(lerp(a, open ? 1 : 0, e))); };
/** Unscrew a bottle's cap and set it on the bench beside it (cap is in bottle space). */
function bottleCap(b, open) {
  return moveTo(b.cap, { pos: open ? V3(2.8, 0.5, 1.4) : V3(0, 9.9, 0), dur: 0.55, arc: 2 });
}
function tint(tube, color, dur = 0.6) {
  const c0 = new THREE.Color(tube.liquid.mesh.material.color), c1 = new THREE.Color(color);
  const c = new THREE.Color();
  return anim(dur, (e) => tube.liquid.setColor(c.copy(c0).lerp(c1, e)));
}
/** onLand for a drop into a tube: level and colour from where they are now to cm and color; S.micro
    reaches micro as the + tube's drop lands. snap: the colour changes at once, as a clear reagent does. */
function filling(tube, cm, color, micro, snap = false) {
  const l0 = tube.liquid.level, c0 = new THREE.Color(tube.liquid.mesh.material.color), c1 = new THREE.Color(color), m0 = S.micro, c = new THREE.Color();
  return (f) => {
    tube.liquid.setLevel(lerp(l0, cm, f));
    tube.liquid.setColor(c.copy(c0).lerp(c1, snap ? (f > 0 ? 1 : 0) : f));
    if (tube === B.plus) S.micro = f > 0 ? micro : m0;
  };
}
const SLOTS = {
  rack: () => B.rack.holes.map((h) => POS.rack.clone().add(h)),
  ice: () => [POS.ice.clone().add(V3(-1.45, 0.6, 0)), POS.ice.clone().add(V3(1.45, 0.6, 0))],
  bath: () => [POS.bath.clone().add(V3(-2.3, 1.6, -0.3)), POS.bath.clone().add(V3(2.3, 1.6, -0.3))],
};
const both = (slot, dur) => { const s = SLOTS[slot](); return Promise.all([carry(B.plus, s[0], dur), carry(B.minus, s[1], dur)]); };

/** A timer on the card: counts `total` seconds of lab time over `real` seconds. */
const pad = (n) => String(Math.floor(n)).padStart(2, '0');
function clockTime(sec, mode) {
  if (mode === 'h') return fmt(T.clock.hours, { h: Math.floor(sec / 3600), mm: pad(sec % 3600 / 60) });
  if (mode === 's') return fmt(T.clock.seconds, { s: Math.ceil(sec) });
  return fmt(T.clock.minutes, { m: Math.floor(sec / 60), ss: pad(sec % 60) });
}
/** label: a key of T.clock. */
async function timer(label, total, real, mode, each) {
  await anim(real, (e, k) => {
    S.clock = fmt(T.clock.line, { label: T.clock[label], time: clockTime(mode === 'h' ? total * k : total * (1 - k), mode) });
    if (each) each(k);
  }, Ease.linear);
  await wait(0.35);
  S.clock = null;
}

// =========================================================================
// Actions (one per click)
// =========================================================================
async function actCacl2() {
  const b = B.cacl2, bp = b.group.position;
  await bottleCap(b, true);
  for (const tube of [B.plus, B.minus]) {
    await pipDraw({ x: bp.x, z: bp.z, surfY: b.liquid.surfaceY(), topY: 10, color: COL.cacl2 });
    const oc = cap(tube, true);
    const tp = tube.group.position, fill = filling(tube, 2.3, COL.cacl2, 1, true);
    await pipDispense({ x: tp.x, z: tp.z, atY: tubeTop(tube) - 0.4, toY: tp.y + Math.max(0.5, tube.liquid.level + 0.2), onLand: fill });
    await oc; cap(tube, false);
  }
  await Promise.all([discardPipette(), bottleCap(b, false)]);
}

async function actCells() {
  const st = B.starter, sp = st.group.position, lg = B.loop;
  await anim(0.55, (e) => st.setLid(e));
  for (const tube of [B.plus, B.minus]) {
    const sx = sp.x + rand(-1.5, 0.5), sz = sp.z + rand(-1.75, -1);
    S.cap = tube === B.plus ? T.steps.cells.captions.first : T.steps.cells.captions.next;
    await moveTo(lg.group, { pos: V3(sx, 3, sz), dur: 0.75, arc: 3 });
    await moveTo(lg.group, { pos: V3(sx, 0.55, sz), dur: 0.25 });
    await Promise.all([anim(0.35, (e) => lg.setBlob(0.9 * e)), anim(0.35, (e, k) => { lg.group.position.x = sx + Math.sin(k * Math.PI) * 0.6; })]);
    await moveTo(lg.group, { pos: V3(sx, 3, sz), dur: 0.25 });
    await cap(tube, true, 0.3);
    const done = loopIntoTube(tube);
    await wait(1.15);
    anim(0.5, (e) => lg.setBlob(0.9 * (1 - e)));
    tint(tube, COL.cells, 0.8);
    await done;
    cap(tube, false, 0.3);
    if (tube === B.plus) { S.micro = 2; S.cap = T.steps.cells.captions.next; await discardLoop(); }
  }
  await Promise.all([discardLoop(), anim(0.55, (e) => st.setLid(1 - e))]);
  S.cap = null;
}

async function actPlasmid() {
  const v = B.vial, vp = v.group.position, lg = B.loop;
  await cap(v, true);
  await moveTo(lg.group, { pos: V3(vp.x, tubeTop(v) + 1.2, vp.z), dur: 0.7, arc: 3 });
  await moveTo(lg.group, { pos: V3(vp.x, vp.y + 0.8, vp.z), dur: 0.35 });
  await anim(0.35, (e) => lg.setFilm(e));
  await moveTo(lg.group, { pos: V3(vp.x, tubeTop(v) + 1.2, vp.z), dur: 0.3 });
  cap(v, false);
  await cap(B.plus, true, 0.3);
  const done = loopIntoTube(B.plus);
  await wait(1.0);
  S.micro = 3;
  anim(0.4, (e) => lg.setFilm(1 - e));
  await done;
  cap(B.plus, false, 0.3);
  await discardLoop();
}

async function actIce() {
  await both('ice', 1.4);
  S.micro = 4;
  await timer('ice', 600, 3.2, 'mm');
}

async function actHeat() {
  S.cap = T.steps.heat.captions.shock;
  await both('bath', 1.6);
  S.micro = 5;
  B.bath.setActive(true);
  await timer('heat', 50, 3.4, 's', (k) => B.bath.setActive(true, Math.floor(k * 14) % 2 === 1));
  B.bath.setActive(false);
  S.cap = T.steps.heat.captions.back;
  await both('ice', 1.6);
  await timer('backOnIce', 120, 1.4, 'mm');
  S.cap = null;
}

async function actRecover() {
  const b = B.lb, bp = b.group.position;
  await Promise.all([both('rack', 1.4), bottleCap(b, true)]);
  for (const tube of [B.plus, B.minus]) {
    await pipDraw({ x: bp.x, z: bp.z, surfY: b.liquid.surfaceY(), topY: 10, color: COL.lb });
    const oc = cap(tube, true);
    const tp = tube.group.position, fill = filling(tube, 4.0, COL.recovered, 6);
    await pipDispense({ x: tp.x, z: tp.z, atY: tubeTop(tube) - 0.4, toY: tp.y + tube.liquid.level, onLand: fill });
    await oc; cap(tube, false);
    if (tube === B.plus) await discardPipette();   // a fresh pipette for each tube
  }
  await Promise.all([discardPipette(), bottleCap(b, false)]);
  S.cap = T.steps.recover.captions.rest;
  await timer('recover', 600, 2.6, 'mm');
  S.cap = null;
}

async function actPlate() {
  const plates = B.plates, lg = B.loop;
  const [pa, pb, pc, pd] = PLATES.map((P) => P.title);
  S.cap = fmt(T.steps.plate.captions.pipette, { pa, pb, pc, pd });
  await Promise.all(plates.map((p, i) => wait(i * 0.08).then(() => anim(0.55, (e) => p.setLid(e)))));
  for (let i = 0; i < 4; i++) {
    const tube = PLATES[i].src === 'plus' ? B.plus : B.minus, p = plates[i], tp = tube.group.position, pp = p.group.position;
    await cap(tube, true, 0.3);
    const l0 = tube.liquid.level;
    await pipDraw({ x: tp.x, z: tp.z, surfY: tube.liquid.surfaceY(), topY: tubeTop(tube), color: COL.recovered, onDraw: (e) => tube.liquid.setLevel(l0 - 0.4 * e) });
    cap(tube, false, 0.3);
    await pipDispense({ x: pp.x, z: pp.z, atY: 2.5, toY: p.anchors.floor.y, onLand: (f) => p.setWet(f > 0 ? 0.2 + 0.5 * f : 0, f > 0 ? 0.75 : 0) });
    if (i === 1 || i === 3) await discardPipette();   // one pipette per tube
  }
  for (let i = 0; i < 4; i++) {
    const p = plates[i], c = p.group.position;
    S.cap = T.steps.plate.captions.spread;
    await moveTo(lg.group, { pos: V3(c.x, 2.3, c.z), dur: 0.55, arc: 2.5 });
    await moveTo(lg.group, { pos: V3(c.x, 0.55, c.z), dur: 0.2 });
    await anim(1.1, (e, k) => {
      const a = k * Math.PI * 7, r = 3.1 * Math.sqrt(k);
      lg.group.position.x = c.x + Math.cos(a) * r; lg.group.position.z = c.z + Math.sin(a) * r;
      p.setWet(0.7 * (1 + 4.2 * k), 0.75 * (1 - k * 0.85));
    }, Ease.linear);
    await moveTo(lg.group, { pos: V3(lg.group.position.x, 2.3, lg.group.position.z), dur: 0.2 });
    await discardLoop();
  }
  await Promise.all(plates.map((p, i) => wait(i * 0.08).then(() => anim(0.55, (e) => p.setLid(1 - e)))));
  S.cap = null;
}

async function actIncubate() {
  S.micro = 7;
  B.plates.forEach((p) => anim(0.8, (e) => p.setWet(3.6, 0.11 * (1 - e))));
  await timer('incubate', 24 * 3600, 5, 'h', (k) => {
    S.sunA = k * Math.PI * 2;
    S.day = Math.sin(k * Math.PI) ** 2 * 0.9;
    const g = Ease.inOut(clamp(k * 1.1));
    B.plates.forEach((p) => p.setGrowth(g));
  });
  S.sunA = 0; S.day = 0;
}

async function actUv() {
  const g = B.lamp.group;
  const p0 = g.position.clone(), q0 = g.quaternion.clone(), p1 = V3(0, 15.5, PLATE_Z + 1.5), top = 18;
  await anim(1.4, (e) => {
    g.position.x = lerp(p0.x, p1.x, e); g.position.z = lerp(p0.z, p1.z, e);
    const u = 1 - e; g.position.y = u * u * p0.y + 2 * u * e * top + e * e * p1.y;
    g.quaternion.copy(q0).slerp(new THREE.Quaternion(), e);
  });
  S.micro = 8;
  await anim(1.6, (e) => { S.uv = e; });
}

/** After the lab: lights on / UV again. */
async function toggleUv() {
  if (!S || lesson.step < STEPS.length) return;
  const a = S.uv, b = a > 0.5 ? 0 : 1;
  await anim(1, (e) => { S.uv = lerp(a, b, e); });
  lesson.render();
}

// =========================================================================
// Steps
// =========================================================================
/** A step's card text from text.js. */
const card = (id) => { const { title, short, action, hint, detail, why } = T.steps[id]; return { title, short, action, hint, detail, why }; };
const STEPS = [
  {
    id: 'cacl2', ...card('cacl2'), targets: ['cacl2'], view: 'back',
    caption: T.steps.cacl2.caption,
    run: actCacl2,
  },
  {
    id: 'cells', ...card('cells'), targets: ['starter'], view: 'starter',
    caption: () => S.cap || T.steps.cells.caption,
    run: actCells,
  },
  {
    id: 'plasmid', ...card('plasmid'), targets: ['plasmid'], view: 'starter',
    caption: T.steps.plasmid.caption,
    run: actPlasmid,
  },
  {
    id: 'ice', ...card('ice'), targets: ['ice'], view: 'ice',
    caption: T.steps.ice.caption,
    run: actIce,
    clock: () => S.clock,
  },
  {
    id: 'heat', ...card('heat'), targets: ['bath'], view: 'bath',
    caption: () => S.cap || T.steps.heat.caption,
    run: actHeat,
    clock: () => S.clock,
  },
  {
    id: 'recover', ...card('recover'), targets: ['lb'], view: 'back',
    caption: () => S.cap || T.steps.recover.caption,
    run: actRecover,
    clock: () => S.clock,
  },
  {
    id: 'plate', ...card('plate'), targets: ['plates'], view: 'plates',
    caption: () => S.cap || T.steps.plate.caption,
    run: actPlate,
  },
  {
    id: 'incubate', ...card('incubate'), targets: ['plates'], view: 'plates',
    caption: T.steps.incubate.caption,
    run: actIncubate,
    clock: () => S.clock,
  },
  {
    id: 'uv', ...card('uv'), targets: ['uv'], view: 'uv',
    caption: T.steps.uv.caption,
    run: actUv,
  },
];
const PHASES = [
  { ...T.phases.prepare, steps: ['cacl2', 'cells', 'plasmid'] },
  { ...T.phases.shock, steps: ['ice', 'heat'] },
  { ...T.phases.recover, steps: ['recover'] },
  { ...T.phases.grow, steps: ['plate', 'incubate'] },
  { ...T.phases.uv, steps: ['uv'] },
];

// =========================================================================
// The results (the complete card)
// =========================================================================
// The complete card: the four plates in bench order (hint), then the efficiency (why)
/** A number in the page's language (English if the browser doesn't know it). */
function num(x, opts) { try { return x.toLocaleString(LANG, opts); } catch (e) { return x.toLocaleString('en-US', opts); } }
function results() {
  const n = B ? B.plates[3].colonies : 46;
  const dna = 0.8 * 100 / 510, eff = Math.round(n / dna);
  return fmt(T.complete.efficiency, { n, dna: num(dna, { minimumFractionDigits: 2, maximumFractionDigits: 2 }), eff: num(eff) });
}
const completeHint = () => {
  const uv = S && S.uv > 0.5;
  const head = `<span class="res-head"><b>${T.complete.head}</b><button class="uv-toggle" data-act="uv"><i class="ph ${uv ? 'ph-sun' : 'ph-lightbulb-filament'}"></i>${uv ? T.complete.lightsOn : T.complete.uvLight}</button></span>`;
  if (zoom.scale !== 'lab') return head;
  return head + `<span class="results">${PLATES.map((r) => `<span class="res${r.dish === 'glow' ? ' hit' : ''}">`
    + `<span class="dish ${r.dish}"></span><span class="res-plate">${r.title}<em class="${r.src === 'plus' ? 'plus' : ''}">${r.sub}</em></span>`
    + `<span class="res-out">${r.out}</span><span class="res-text">${r.result}</span></span>`).join('')}</span>`;
};

// =========================================================================
// Wire it together
// =========================================================================
let firstEnter = true;
lesson = createLesson({
  zoom,
  levelWhy: () => captionFor(cellState),
  steps: STEPS,
  phases: PHASES,
  rebuild,
  panel: $('#stepsPanel'),
  completeHint,
  completeWhy: results,
  completeCaption: T.complete.caption,
  onEnter: (step) => {
    requestAnimationFrame(() => stage.resize()); // the card's new height changes the free area
    zoom.onStep();
    if (!step) { stage.focus(VIEWS.results, 1.4); toast(T.complete.toast, { icon: 'ph-sparkle' }); return; }
    if (firstEnter) { firstEnter = false; intro.started.then(() => stage.focus(step.view, 2.2)); return; } // the opening move, after Start
    stage.focus(step.view);
  },
});
ix = createInteraction(stage, {
  zoom,
  targets: lesson.targets,
  busy: lesson.isBusy,
  onClick: (k) => {
    if (k === 'uv' && lesson.step >= STEPS.length) return toggleUv();
    return lesson.click(k);
  },
  status: lesson.status,
  markerStyle: new URLSearchParams(location.search).get('marker') || 'circle',
});
// Watch mode's camera: one default zoom that pans along the bench (rules in follow.js)
const follow = createFollowCam(stage, ix, {
  acting: lesson.acting,
  watching: () => lesson.mode === 'watch',
  rig: { t: V3(-4, 3, 5), p: V3(-3, 32, 50) },
  special: [],
});

function restart() {
  newSession();
  firstEnter = false;
  lesson.restart();
}

let shownAra = null;
stage.onFrame((dt, now) => {
  lesson.update(dt);
  follow.update(dt);
  applyLights();
  if (B) B.bath.update(now / 1000);
  zoom.update(dt);
  ix.update();
  // + / − arabinose: in the cell view once the plates are under UV
  const showAra = zoom.scale === 'cell' && !zoom.transitioning && S && S.micro >= 8;
  if (showAra !== shownAra) { shownAra = showAra; $('#araSeg').hidden = !showAra; }
});

document.querySelectorAll('#araSeg button').forEach((b) => b.addEventListener('click', () => {
  ara = b.dataset.ara === '1';
  document.querySelectorAll('#araSeg button').forEach((x) => x.classList.toggle('on', x === b));
  lesson.render();
}));
document.addEventListener('click', (e) => { if (e.target.closest('[data-act="uv"]')) toggleUv(); });

// the intro card (its plasmid is started early by intro-art.js)
const intro = createIntro(stage);
const closeIntro = intro.close;

bindChrome({ stage, zoom, restart, expose: { get S() { return S; }, get B() { return B; }, lesson, ix, stage, follow, zoom, STEPS, closeIntro } });

stage.focus(VIEWS.overview, 0);
lesson.start();
stage.start();
