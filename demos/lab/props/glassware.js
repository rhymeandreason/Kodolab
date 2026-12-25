/* Glassware and clear plasticware: beaker, plastic cup, petri dish, test tube, a
 * funnel with a coffee filter, and a 1.5 mL microcentrifuge tube.
 *
 * Every container with a liquid has `liquid` (core/liquid.js): setVolume(mL),
 * setLevel(cm), setFraction(f), setPour(k), surfaceY() and so on, the same on all of them.
 *
 * Sizes are real catalogue ones, named by their spec: makeBeaker capacity (mL), makeTestTube od x len
 * (mm), makeDish d (mm). The tables are exported (BEAKER_SIZES, TUBE_SIZES, DISH_SIZES).
 * Every container has capacity (mL), height (rim height, cm) and anchors top and floor; radius
 * (inner radius at the rim) where the size is radial. wallML(wall) is the mL inside an inner wall [[r, y], ...].
 *
 *   const b = makeBeaker(mat, { capacity: 250, label: 'Water', sub: 'control' });
 *   b.liquid.setVolume(150);
 *   b.anchors.spout           // pouring lip, local space (+x side of the rim)
 *   labelAt: the tape label's angle round the wall (0 faces +z; default 0.55)
 *   labelTop: put the label just under the rim, clear of whatever sits inside
 *
 *   const tube = makeTestTube(mat, { od: 16, len: 150, label: '0.4 M sucrose' });   // no od: the 26 x 130 mm tube
 *   tubeFor(12)               // { od: 16, len: 150 }: the smallest stock tube 12 mL fills no more than 70%
 *   label: written in marker on masking tape round its neck. tube.profile: the inner wall
 *   [[r, y], ...], round bottom and all, which a sample landing in it rests against
 *   const filtrate = tube.addLayer(0xef7593, 0.85);   // each layer is a liquid
 *   const alcohol  = tube.addLayer(0xc9e3fb, 0.42);
 *   filtrate.setRange(0, 0.42);  alcohol.setRange(0.42, 0.72);   // fractions of the inner height
 *
 *   const f = makeFunnel(mat, { filter: 'cheesecloth' });   // filter: true is the paper one
 *   f.setStain(0.6); f.setPulp(0.5); f.liquid.setFraction(0.3); f.setDrip(phase);
 *
 * Origins: centre of the base, except the test tube and the microcentrifuge tube
 * (lowest point of the bottom) and the funnel (the tip of its stem, so it sits in a tube's mouth).
 *
 * v2 props (props/behaviours.js): the beaker, cup, dish, tube, funnel and microtube are containers, so
 * set({ contents }) draws them; the beaker, cup and dish pour from the rim; the tube stacks its
 * contents in layers by density, the funnel filters (holds solids), the microtube opens on its hinge.
 */
import * as THREE from 'three';
import { V2, V3, worldOf, clamp, lerp, smooth } from '../core/math.js';
import { seeded } from '../core/random.js';
import { texCache } from './shapes.js';
import { FONT, makeCanvas, canvasTex } from '../core/canvas.js';
import { tapeLabel, markerTape } from '../core/labels.js';
import { mesh, wrapLabel, lathe } from '../core/geometry.js';
import { makeLiquid } from '../core/liquid.js';
import { toLinear } from '../materials.js';
import { prop, container, pourable, openable, filters, labelled } from './behaviours.js';
import { liquidML } from '../substances.js';

/** A ring of mat.glassEdge: the denser lip or foot of a vessel, at radius r and height y. */
function edgeRing(mat, r, y, tube) {
  const m = mesh(new THREE.TorusGeometry(r, tube, 8, 64), mat.glassEdge, { cast: false });
  m.rotation.x = Math.PI / 2; m.position.y = y; m.renderOrder = 4;
  return m;
}

/** Griffin low-form beakers (ISO 3819): outer radius r and height h in cm, wall t, and the printed
 *  scale: a tick every `minor` mL from `major` up to the capacity, numbered every `major`.
 *  The 250 row is the one every lab was built on (ISO says 7.0 x 9.5), kept so they don't move. */
export const BEAKER_SIZES = {
  50: { r: 2.1, h: 6.0, t: 0.11, minor: 5, major: 10 },
  100: { r: 2.5, h: 7.0, t: 0.12, minor: 10, major: 20 },
  150: { r: 3.0, h: 8.0, t: 0.13, minor: 25, major: 50 },
  250: { r: 3.6, h: 9.6, t: 0.14, minor: 25, major: 50 },
  400: { r: 4.0, h: 11.0, t: 0.15, minor: 50, major: 100 },
  600: { r: 4.5, h: 12.5, t: 0.16, minor: 50, major: 100 },
  1000: { r: 5.25, h: 14.5, t: 0.18, minor: 50, major: 100 },
};
/** mL inside an inner wall profile [[r, y], ...] from the floor up: frustums, as core/liquid.js counts them. */
export const wallML = (wall) => wall.reduce((v, [r1, y1], i) => (i ? v + (Math.PI / 3) * (y1 - wall[i - 1][1]) * (r1 * r1 + r1 * wall[i - 1][0] + wall[i - 1][0] ** 2) : 0), 0);

const nearestSize = (table, v) => Object.keys(table).map(Number).reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));

/** capacity (mL) picks the real size from BEAKER_SIZES; explicit r/h win and keep the old scale rule. */
export function makeBeaker(mat, { r, h, level, capacity: cap = 250, label, sub, color = '#0891b2', liquidColor = 0x5aa9e6, labelAt = 0.55, labelTop = false } = {}) {
  const sized = r === undefined && h === undefined;
  const S = BEAKER_SIZES[nearestSize(BEAKER_SIZES, cap)];
  const step = cap >= 200 ? 25 : 10;
  const grad = sized ? { minor: S.minor, major: S.major } : { minor: step, major: step * 2 };
  r ??= sized ? S.r : 3.6; h ??= sized ? S.h : 9.6;
  level ??= sized ? h * 5.3 / 9.6 : 5.3;
  const g = new THREE.Group();
  const t = sized ? S.t : 0.14;
  const pts = [
    V2(0.001, 0), V2(r - 0.35, 0), V2(r - 0.06, 0.08), V2(r, 0.35), V2(r, h), V2(r + 0.12, h + 0.06),
    V2(r + 0.14, h + 0.16), V2(r + 0.02, h + 0.2), V2(r - t, h), V2(r - t, t + 0.3), V2(r - t - 0.3, t), V2(0.001, t),
  ];
  const shell = mesh(new THREE.LatheGeometry(pts, 64), mat.wideGlass, { cast: false });
  shell.renderOrder = 3;
  g.add(shell);
  g.add(edgeRing(mat, r + 0.06, h + 0.12, 0.08), edgeRing(mat, r - 0.04, 0.22, 0.09));
  const area = Math.PI * (r - t) * (r - t);
  // graduations: a sized beaker prints at the 250's physical size, shrunk on the narrow ones so the
  // print never wraps further round than the 250's (it would run under the label)
  const arc = sized ? Math.min(1.5, 5.4 / r) : 1.5, ps = sized ? (arc * r) / 5.4 : 1;
  g.add(wrapLabel({
    rTop: r + 0.012, rBot: r + 0.012, y0: 0, y1: h, arc, center: -0.35, w: 256, h: sized ? Math.round(512 * h / 9.6 / ps) : 512, order: 4,
    draw: (c, w, hh) => {
      c.clearRect(0, 0, w, hh);
      c.strokeStyle = 'rgba(70,92,115,0.8)'; c.fillStyle = 'rgba(70,92,115,0.85)';
      c.lineWidth = 3; c.font = `600 22px ${FONT}`; c.textBaseline = 'middle';
      for (let mL = grad.major; mL <= cap; mL += grad.minor) {
        const y = t + mL / area; const cy = (1 - y / h) * hh;
        const major = mL % grad.major === 0;
        c.beginPath(); c.moveTo(60, cy); c.lineTo(major ? 130 : 100, cy); c.stroke();
        if (major) c.fillText(String(mL), 140, cy);
      }
      c.font = `600 20px ${FONT}`;
      c.fillText(`${cap} mL`, 60, (1 - (h - 0.8) / h) * hh);
    },
  }));
  if (label) {
    const lh = Math.min(2.4, h * 0.3), ly = labelTop ? h - lh - 0.35 : h * 0.3;
    g.add(wrapLabel({
      rTop: r + 0.02, rBot: r + 0.02, y0: ly, y1: ly + lh, arc: 1.25, center: labelAt, order: 6,
      draw: (c, w, hh) => tapeLabel(c, w, hh, label, sub, color),
    }));
  }
  const liquid = makeLiquid(mat, g, { wall: [[r - t, t], [r - t, h]], lip: V3(r + 0.12, h + 0.16, 0), color: liquidColor });
  liquid.setLevel(level);
  const spout = V3(r + 0.12, h + 0.16, 0);
  return prop({
    group: g, t, liquid, capacity: cap, radius: r - t, outerRadius: r, height: h,
    anchors: { spout, top: V3(0, h, 0), floor: V3(0, t, 0) },
  }, [container({ capacity: cap, liquid, clear: liquidColor }), pourable({ spout })]);
}

export function makeCup(mat, { label, sub, color = '#94a3b8', liquidColor = 0x5aa9e6 } = {}) {
  const g = new THREE.Group();
  const rb = 2.9, rt = 3.9, h = 9.5, w = 0.07, base = 0.28;
  const pts = [
    V2(0.001, 0), V2(rb - 0.2, 0), V2(rb - 0.02, 0.08), V2(rb + 0.02, 0.5), V2(rb + 0.08, 0.55), V2(rt, h),
    V2(rt - w, h), V2(rb - w + 0.08, 0.6), V2(rb - w - 0.1, base), V2(0.001, base),
  ];
  const shell = mesh(new THREE.LatheGeometry(pts, 64), mat.widePlastic, { cast: false });
  shell.renderOrder = 3;
  g.add(shell);
  g.add(edgeRing(mat, rt, h, 0.1), edgeRing(mat, rb + 0.03, 0.5, 0.06));
  const rAt = (y) => rb + (rt - rb) * (y / h);
  if (label) {
    const ly0 = 6.3, ly1 = 8.0;
    g.add(wrapLabel({
      rTop: rAt(ly1) + 0.03, rBot: rAt(ly0) + 0.03, y0: ly0, y1: ly1, arc: 1.3, center: 0, order: 6,
      draw: (c, ww, hh) => tapeLabel(c, ww, hh, label, sub, color),
    }));
  }
  const rWall = (y) => rb - w - 0.02 + (rt - rb) * (y / h);
  const wall = [[rWall(base), base], [rWall(h), h]];
  const liquid = makeLiquid(mat, g, { wall, inset: 0.03, color: liquidColor });
  const spout = V3(rt, h, 0);
  return prop({
    group: g, rb, rt, base, rAt, liquid, capacity: Math.round(wallML(wall)), height: h,
    anchors: { spout, top: V3(0, h, 0), floor: V3(0, base, 0) },
  }, [container({ liquid, clear: liquidColor }), pourable({ spout })]);
}

/** Glass Petri dish bases by nominal diameter (mm): outer radius r, height h, wall w (cm).
 *  60, 90 and 100 are the x15 dishes, 150 the x20; 100 is the dish the labs were built on. */
export const DISH_SIZES = {
  60: { r: 3.0, h: 1.1, w: 0.1 },
  90: { r: 4.5, h: 1.1, w: 0.12 },
  100: { r: 5.0, h: 1.1, w: 0.13 },
  150: { r: 7.5, h: 1.5, w: 0.15 },
};

/** Glass Petri dish (base only). d: nominal diameter in mm (DISH_SIZES); r (outer radius, cm) wins.
 *  v2: holds a shallow liquid (a culture's medium, a sample in water) and pours off its rim. */
export function makeDish(mat, { d = 100, r, liquidColor = 0xcfe6ff } = {}) {
  const S = r === undefined ? DISH_SIZES[nearestSize(DISH_SIZES, d)] : { ...DISH_SIZES[100], r };
  r = S.r;
  const { h, w } = S;
  const g = new THREE.Group();
  const m = mesh(new THREE.LatheGeometry([V2(0.001, 0), V2(r - 0.1, 0), V2(r, 0.06), V2(r, h), V2(r - w, h), V2(r - w, 0.12), V2(0.001, 0.12)], 64), mat.wideGlass, { cast: false });
  m.renderOrder = 3;
  g.add(m, edgeRing(mat, r - w / 2 + 0.005, h, 0.055 * w / 0.13), edgeRing(mat, r - 0.05, 0.05, 0.05));
  const wall = [[r - w, 0.12], [r - w, h]], spout = V3(r, h, 0);
  const liquid = makeLiquid(mat, g, { wall, inset: 0.02, lip: spout, color: liquidColor, opacity: 0.45 });
  const capacity = Math.round(wallML(wall));
  return prop({
    group: g, liquid, anchors: { spout, floor: V3(0, 0.12, 0), top: V3(0, h, 0) }, radius: r - 0.1, height: h, capacity,
  }, [container({ capacity, liquid, clear: liquidColor, depth: 0.5 }), pourable({ spout })]);
}

/** Test tubes by outer diameter (mm): standard lengths (mm, first is the default) and wall (cm). */
export const TUBE_SIZES = {
  10: { len: [75, 100], wall: 0.07 },
  13: { len: [100], wall: 0.09 },
  16: { len: [125, 150], wall: 0.1 },
  18: { len: [150], wall: 0.11 },
  20: { len: [150], wall: 0.12 },
  25: { len: [150, 200], wall: 0.13 },
};

/** A tube's inner wall [[r, y], ...]: a round bottom, then straight to 0.2 cm under the rim. */
const tubeInner = (r, wall, h) => {
  const ri = r - wall, in0 = r - ri, inner = [[0, in0]];
  for (let i = 1; i <= 10; i++) { const a = (i / 10) * Math.PI / 2; inner.push([ri * Math.sin(a), r - ri * Math.cos(a)]); }
  inner.push([ri, h - 0.2]);
  return inner;
};
/** The tubes a lab with no size reaches for, smallest first: 16 x 150 is the class test tube. */
export const STOCK_TUBES = [[16, 150], [18, 150], [20, 150], [25, 150], [25, 200]];
/** Inner radius (cm) of an od mm tube's mouth. */
export const tubeMouth = (od) => od / 20 - TUBE_SIZES[od].wall;
/** { od, len } of the smallest stock tube that holds mL at most `fill` full, leaving room for
 *  foam or a sample, among those whose mouth fits(inner radius) (a stopper's seat); the largest
 *  of those if none holds it, and the largest of all if none fits. */
export function tubeFor(mL = 0, fill = 0.7, fits = () => true) {
  const cap = ([od, len]) => wallML(tubeInner(od / 20, TUBE_SIZES[od].wall, len / 10));
  const ok = STOCK_TUBES.filter(([od]) => fits(tubeMouth(od)));
  const [od, len] = ok.find((s) => cap(s) * fill >= mL) || ok[ok.length - 1] || STOCK_TUBES[STOCK_TUBES.length - 1];
  return { od, len };
}

/** od (mm) and len (mm) give a real tube from TUBE_SIZES; explicit r/h (cm) win. With neither,
 *  the 26 x 130 tube the hand-built labs were made on (a generated lab sizes its own: tubeFor).
 *  Rim bead scales with the radius. */
export function makeTestTube(mat, { od, len, r, h, label } = {}) {
  let wall = 0.15;
  if (od !== undefined && r === undefined) {
    const S = TUBE_SIZES[nearestSize(TUBE_SIZES, od)];
    r = od / 20; wall = S.wall; h ??= (len ?? S.len[0]) / 10;
  }
  r ??= 1.3; h ??= 13;
  const k = r / 1.3;   // the rim bead's size, 1 on the default tube
  const g = new THREE.Group();
  const outer = [];
  for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI / 2; outer.push([r * Math.sin(a), r - r * Math.cos(a)]); }
  outer.push([r, h], [r + 0.15 * k, h + 0.06 * k], [r + 0.1 * k, h + 0.16 * k], [r - 0.06 * k, h]);
  const glass = mesh(lathe(outer, 48), mat.glass, { cast: false });
  glass.renderOrder = 3;
  g.add(glass, edgeRing(mat, r + 0.04 * k, h + 0.08 * k, 0.08 * k));
  // masking tape round the neck, clear of the rim bead, written facing +z
  const lh = Math.min(1.7, h * 0.14), y1 = h - 0.45 - 0.16 * k;
  const tape = (text, ink) => wrapLabel({
    rTop: r + 0.02, rBot: r + 0.02, y0: y1 - lh, y1, arc: Math.PI * 2, order: 6, w: 1024,
    draw: (c, w, hh) => markerTape(c, w, hh, text, ink ? { ink } : {}),
  });
  const tape0 = label ? tape(label) : null;
  if (tape0) g.add(tape0);
  const ri = r - wall, in0 = r - ri, inH = h - 0.2 - in0;
  const inner = tubeInner(r, wall, h);
  const api = {
    group: g, glass, wall, radius: ri, outerRadius: r, height: h, capacity: +wallML(inner).toFixed(1), profile: inner,
    anchors: { top: V3(0, h, 0), floor: V3(0, in0, 0) },
    /** World y of a fraction (0..1) of the inner height. */
    levelY(f) { return worldOf(g, V3(0, in0 + f * inH, 0)).y; },
    /** A liquid layer; set it with setRange(f0, f1). Layers stack: give each its own range. */
    addLayer(color, opacity = 0.8, { cloudColor } = {}) {
      return makeLiquid(mat, g, { wall: inner, inset: 0, segments: 40, color, opacity, cloudColor, matOpts: { roughness: 0.1, clearcoat: 0.7 } });
    },
  };
  const { levelOf, react: froth } = standingFoam(api.addLayer);
  /* A ruler held up its left side, printed face to the camera (verbs.js align). */
  const side = -(r + 0.15 * k + 0.05);
  api.measures = {
    liquid: { is: 'the height of the liquid, from the inside of its floor', axis: [0, 1, 0], face: [0, 0, 1], at: () => [side, in0, 0], value: (s) => levelOf(liquidML(s.contents)) },
    foam: {
      is: 'the height of the foam, from the surface of the liquid', axis: [0, 1, 0], face: [0, 0, 1],
      at: (s) => [side, in0 + levelOf(liquidML(s.contents)), 0],
      value: (s) => { const L = liquidML(s.contents); return Math.min(levelOf(L + Math.max(0, s.froth || 0)), inH) - levelOf(L); },
    },
  };
  // contents stack by density, one layer per blend group (filtrate under alcohol), deep enough to read red
  return prop(api, [
    container({ capacity: api.capacity, layer: (opacity) => api.addLayer(0xffffff, opacity), depth: 2.6 }),
    labelled({ draw: tape, at: V3(0, y1 - lh / 2, r + 0.02), group: g, text: label || '', mesh: tape0 }),
  ], { state: { froth: 0 }, keys: ['contents', 'froth'], react: froth });
}
const FOAM = toLinear('#f6ead0');
/** Foam standing on a container's liquid (state froth, mL: rules.js catalase, ferment), on the same wall:
 *  addLayer(color, opacity) makes a liquid on it. Made the first time something needs it, so a container
 *  that never froths has no extra mesh. levelOf(mL): cm above the inner floor. It writes depth, or its own
 *  far wall would draw over its top. */
export function standingFoam(addLayer) {
  let foam = null;
  const wallLiquid = () => {
    if (foam) return foam;
    foam = addLayer(FOAM, 1);
    Object.assign(foam.mesh.material, { map: foamTexture(), roughness: 0.95, clearcoat: 0, depthWrite: true });   // matte bubbles, not a glassy surface
    bubbleUV(foam);
    foam.mesh.material.needsUpdate = true;
    return foam.setRange(0, 0);
  };
  return {
    levelOf: (mL) => (mL > 0 ? wallLiquid().levelAt(mL) : 0),
    react(s) {
      if (!(s.froth > 0) && !foam) return;
      const L = liquidML(s.contents), w = wallLiquid();
      w.setRange(w.levelAt(L) / w.max, Math.min(1, w.levelAt(L + Math.max(0, s.froth || 0)) / w.max));
      w.setColor(FOAM);
    },
  };
}
/** Lays the bubbles out in cm on any wall, FOAM_TILE to a repeat, so they are one size in a tube and a bottle. */
const FOAM_TILE = 4.2;
function bubbleUV({ mesh: m, cap }) {
  const P = m.geometry.attributes.position, U = m.geometry.attributes.uv;
  let R = 0;
  for (let i = 0; i < P.count; i++) R = Math.max(R, Math.hypot(P.getX(i), P.getZ(i)));
  const round = Math.max(1, Math.round((2 * Math.PI * R) / FOAM_TILE));   // whole repeats, so the seam closes
  for (let i = 0; i < P.count; i++) U.setXY(i, U.getX(i) * round, P.getY(i) / FOAM_TILE);
  if (!cap) return;
  cap.geometry = cap.geometry.clone(); cap.geometry.userData = {};
  const C = cap.geometry.attributes.uv;
  for (let i = 0; i < C.count; i++) C.setXY(i, (C.getX(i) * 2 * R) / FOAM_TILE, (C.getY(i) * 2 * R) / FOAM_TILE);
}
/** Packed bubbles, ringed, tiling. */
const foamTexture = () => texCache('foam', () => {
  const c = makeCanvas(256, 256), x = c.getContext('2d'), R = seeded(7);
  x.fillStyle = '#dcc79c'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1100; i++) {
    const cx = R() * 256, cy = R() * 256, r = 3 + R() ** 3 * 13;
    for (const dx of [-256, 0, 256]) for (const dy of [-256, 0, 256]) {
      x.beginPath(); x.arc(cx + dx, cy + dy, r, 0, Math.PI * 2);
      x.fillStyle = ['#fffaf0', '#f7ecd6', '#fbf3e2'][i % 3]; x.fill();
      x.lineWidth = 1.6; x.strokeStyle = 'rgba(140, 108, 58, 0.6)'; x.stroke();
    }
  }
  const t = canvasTex(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
});

/** Funnel. filter: true is a pleated paper coffee filter, 'cheesecloth' four layers of gauze
 *  pushed into the cone and draped over the rim (setStain, setPulp), false none.
 *  setDrip(phase, fall) runs one drop off the stem tip: 0..0.65 swells, then falls `fall` cm. */
export function makeFunnel(mat, { filter = true, filterColor = toLinear('#cfa978'), glassOpts = {}, liquidColor } = {}) {
  const cloth = filter === 'cheesecloth';
  liquidColor ??= cloth ? toLinear('#3d7a26') : 0xd23a5a;
  const g = new THREE.Group();
  const glass = mesh(lathe([[0.42, 0], [0.48, 3], [3.2, 6.8], [3.42, 7.0], [3.3, 7.06]], 56),
    mat.make.wideGlass({ color: '#6aaee6', opacity: 0.55, edge: 0.8, ...glassOpts }), { cast: false }); // blue-tinted; glassOpts override
  glass.renderOrder = 3;
  g.add(glass);
  let paper = null, gauze = null;
  if (cloth) {
    gauze = makeCheesecloth(mat, g);
  } else if (filter) {
    const fg = lathe([[0.26, 3.25], [0.42, 3.4], [3.0, 7.15], [3.1, 7.7]], 96);
    const p = fg.attributes.position;
    for (let i = 0; i < p.count; i++) { // pleats
      const x = p.getX(i), z = p.getZ(i), y = p.getY(i);
      const k = 1 + 0.06 * Math.sin(Math.atan2(z, x) * 16) * clamp((y - 3.3) / 2);
      p.setX(i, x * k); p.setZ(i, z * k);
    }
    fg.computeVertexNormals();
    paper = mesh(fg, mat.make.standard({ color: filterColor, roughness: 0.95, side: THREE.DoubleSide }), { receive: false });
    g.add(paper);
  }
  // liquid in the cone, inside the filter paper; liquid.setFraction(f) fills 0..1 of the cone
  const wall = [[0.38, 3.4], [2.85, 7.05]];
  const liquid = makeLiquid(mat, g, { wall, inset: 0, color: liquidColor, opacity: 0.85, matOpts: { roughness: 0.1, clearcoat: 0.7 } });
  const api = {
    group: g, glass, paper, liquid, capacity: Math.round(wallML(wall)), height: 7.06,
    anchors: { stem: V3(0, 0, 0), cone: V3(0, 3.4, 0), top: V3(0, 7.06, 0), floor: V3(0, 3.4, 0) },
  };
  // a piece held back rests inside the cone, whose inner radius is about 0.42 + (y - 3.4) * 0.69
  const scatter = (R, size, isSeed) => {
    const hh = 4.2 + R() * 1.9;
    const room = Math.max(0, 0.42 + (hh - 3.4) * 0.69 - (isSeed ? 0.15 : 0.62 * size()) - 0.12);
    const cr = room * Math.sqrt(R()), fa = R() * Math.PI * 2;
    return V3(Math.cos(fa) * cr, hh, Math.sin(fa) * cr);
  };
  prop(api, [container({ capacity: api.capacity, liquid, depth: 1.33, scatter }), ...(filter ? [filters()] : [])]);
  if (cloth) {
    const drop = mesh(new THREE.SphereGeometry(0.12, 16, 12), mat.make.liquid(liquidColor, 0.9, { roughness: 0.08, clearcoat: 0.8 }), { cast: false });
    drop.renderOrder = 2; drop.visible = false;
    g.add(drop);
    Object.assign(api, {
      gauze: gauze.sheets, pulp: gauze.pulp, drop,
      setStain: gauze.setStain, setPulp: gauze.setPulp,
      setDrip(phase, fall = 4) {
        drop.visible = phase > 0 && phase < 1;
        if (phase < 0.65) { const u = phase / 0.65; drop.scale.set(u, u * 1.25, u); drop.position.y = 0.05 - 0.15 * u; }
        else { const u = (phase - 0.65) / 0.35; drop.scale.set(0.9, 1.35, 0.9); drop.position.y = -0.1 - fall * u * u; }
      },
    });
  }
  return api;
}

/* ----- cheesecloth: square gauze sheets laid into the funnel cone ----- */

const GAUZE_TILE = 2.4;       // cm of cloth one texture tile covers: 8 threads, so about 3 mm a thread
const GAUZE_HALF = 6.6;       // half the sheet's side: edges overhang the rim by ~1.5 cm, corners by ~4
const CLOTH_WHITE = toLinear('#efe9dc'), CLOTH_GREEN = toLinear('#3b6a17');

/** Two layers of loose-weave threads, wobbling, white in RGB with the open holes in alpha. */
function gauzeTexture() {
  return texCache('gauze', () => {
    const N = 256, n = 8, pitch = N / n, c = makeCanvas(N, N), x = c.getContext('2d'), rnd = seeded(7);
    x.clearRect(0, 0, N, N);
    x.lineCap = 'round';
    for (let layer = 0; layer < 2; layer++) {
      const off = layer * pitch * 0.47 + rnd() * 4;
      for (const vert of [true, false]) {
        for (let i = 0; i < n; i++) {
          const base = off + i * pitch + (rnd() - 0.5) * 4, ph = rnd() * 6.28, amp = 1 + rnd() * 1.6, k = 1 + (rnd() * 3 | 0);
          const shade = 222 + rnd() * 33 | 0;
          x.strokeStyle = `rgb(${shade},${shade},${shade - 6})`;
          x.lineWidth = 3.2 + rnd() * 2;
          for (const wrap of [-N, 0, N]) {
            x.beginPath();
            for (let t = 0; t <= N; t += 8) {
              const w = base + wrap + amp * Math.sin((t / N) * 6.2832 * k + ph);
              vert ? (t ? x.lineTo(w, t) : x.moveTo(w, t)) : (t ? x.lineTo(t, w) : x.moveTo(t, w));
            }
            x.stroke();
          }
        }
      }
    }
    for (let i = 0; i < 260; i++) {   // fuzz: stray fibres across the holes
      const px = rnd() * N, py = rnd() * N, a = rnd() * 6.28, l = 3 + rnd() * 7;
      x.strokeStyle = `rgba(240,236,228,${0.5 + rnd() * 0.5})`; x.lineWidth = 0.8;
      x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
    }
    const t = canvasTex(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  });
}

/** The cloth's cross-section, [r, y] from the centre of the sheet outward: a soft bottom that
 *  stops short of the throat, up the inside of the cone, over the rim, then hanging free. */
const CLOTH_PATH = (() => {
  const pts = [[0, 3.98], [0.6, 4.02], [1.08, 4.13], [1.32, 4.32], [3.08, 6.78], [3.27, 7.02], [3.44, 7.15],
    [3.6, 7.08], [3.68, 6.85], [3.7, 6.3], [3.66, 5.0], [3.6, 3.0], [3.55, 0]].map(([r, y]) => V2(r, y));
  const path = new THREE.SplineCurve(pts);
  const sp = path.getSpacedPoints(240), len = path.getLength();
  const sRim = (() => { let best = 0; sp.forEach((p, i) => { if (p.y > sp[best].y) best = i; }); return (best / 240) * len; })();
  return { at: (s) => { const f = clamp(s / len) * 240, i = Math.min(239, f | 0); return sp[i].clone().lerp(sp[i + 1], f - i); }, len, sRim };
})();

function makeCheesecloth(mat, g) {
  const tex = gauzeTexture(), N = 72;
  const sheets = [0, 0.19].map((turn, layer) => {
    const geo = new THREE.PlaneGeometry(2 * GAUZE_HALF, 2 * GAUZE_HALF, N, N);
    const p = geo.attributes.position, uv = geo.attributes.uv;
    const wt = new Float32Array(p.count);   // how much of the stain reaches each vertex
    const rnd = seeded(31 + layer), phase = rnd() * 6.28;
    for (let i = 0; i < p.count; i++) {
      const sx = p.getX(i), sz = -p.getY(i);
      uv.setXY(i, (sx + GAUZE_HALF) / GAUZE_TILE, (sz + GAUZE_HALF) / GAUZE_TILE);
      const s = Math.hypot(sx, sz), th = Math.atan2(sz, sx) + turn;
      const q = CLOTH_PATH.at(s);
      // the sheet has more cloth at each radius than the cone has room for; the excess gathers into folds
      const excess = s > 0.01 ? 1 - q.x / s : 0;
      const wave = Math.sin(9 * th + 0.9 * Math.sin(3 * th + phase) + 0.35 * s);
      const outside = smooth(clamp((s - CLOTH_PATH.sRim + 0.6) / 0.9));
      const inward = 0.55 * excess * Math.pow(Math.max(0, wave), 1.4);
      const free = 0.5 * excess * wave;
      const r = q.x - layer * 0.035 + lerp(-inward, free, outside);
      p.setXYZ(i, r * Math.cos(th), q.y + layer * 0.02 + 0.12 * excess * outside * wave, r * Math.sin(th));
      wt[i] = lerp(1, 0.15, smooth(clamp((s - CLOTH_PATH.sRim + 0.6) / 1.6))) * (0.78 + 0.22 * Math.sin(2.3 * sx + phase) * Math.sin(1.9 * sz));
    }
    geo.computeVertexNormals();
    const col = new Float32Array(p.count * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.userData.stainWt = wt;
    const m = mesh(geo, mat.make.standard({ map: tex, vertexColors: true, alphaTest: 0.45, roughness: 1, side: THREE.DoubleSide }), { cast: false });
    g.add(m);
    return m;
  });
  const white = new THREE.Color(CLOTH_WHITE), green = new THREE.Color(CLOTH_GREEN), c = new THREE.Color();
  function setStain(k) {
    sheets.forEach((m) => {
      const a = m.geometry.attributes.color, wt = m.geometry.userData.stainWt;
      for (let i = 0; i < a.count; i++) { c.copy(white).lerp(green, clamp(k * wt[i])); a.setXYZ(i, c.r, c.g, c.b); }
      a.needsUpdate = true;
    });
  }
  setStain(0);

  // pulp: a lumpy mound resting in the bottom of the cloth, rebuilt for each fill, with shreds of leaf on top
  const pulpMat = mat.make.standard({ roughness: 0.9, vertexColors: true });
  const pulp = mesh(new THREE.BufferGeometry(), pulpMat);
  const SHREDS = 40, shreds = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.16, 0), pulpMat, SHREDS);
  shreds.castShadow = true;
  const dark = new THREE.Color(toLinear('#0c1c07')), lite = new THREE.Color(toLinear('#223d13'));
  { const r = seeded(53); for (let i = 0; i < SHREDS; i++) shreds.setColorAt(i, c.copy(dark).lerp(lite, r())); }
  // instance colours multiply the vertex colours: give the shared geometry white ones
  shreds.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(shreds.geometry.attributes.position.count * 3).fill(1), 3));
  pulp.add(shreds);
  pulp.visible = false;
  g.add(pulp);
  const inner = (y) => { for (let s = 0; s < CLOTH_PATH.sRim; s += 0.05) { const q = CLOTH_PATH.at(s); if (q.y >= y) return q.x; } return 3; };
  const lump = (x, y, z) => Math.sin(2.1 * x + 1.3 * z + 3 * y) * Math.sin(1.7 * z - 2.4 * x + 2 * y + 1.1) + 0.5 * Math.sin(4.3 * x + 3.7 * z - 2.9 * y);
  const o = new THREE.Object3D();
  function setPulp(k) {
    pulp.visible = k > 0.01;
    if (!pulp.visible) return;
    const y0 = 4.0, yw = y0 + 0.25 + 2.2 * k, rw = inner(yw) - 0.28, dome = 0.25 + 0.45 * k, prof = [];
    for (let i = 0; i <= 6; i++) { const y = lerp(y0 + 0.06, yw, i / 6); prof.push([Math.max(0.001, inner(y) - 0.28), y]); }
    prof[0][0] = 0.001;
    for (let i = 1; i <= 7; i++) { const a = (i / 7) * Math.PI / 2; prof.push([Math.max(0.001, rw * Math.cos(a)), yw + dome * Math.sin(a)]); }
    const geo = lathe(prof, 40), p = geo.attributes.position, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = lump(x, y, z);
      const top = smooth(clamp((y - yw + 0.4) / 0.6));
      const kk = 1 + 0.07 * n * (0.4 + top);
      p.setXYZ(i, x * kk, y + 0.12 * n * top, z * kk);
      c.copy(dark).lerp(lite, clamp(0.45 + 0.4 * n)); col.set([c.r, c.g, c.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    pulp.geometry.dispose(); pulp.geometry = geo;
    const r = seeded(59);
    for (let i = 0; i < SHREDS; i++) {
      const a = r() * 6.28, u = Math.sqrt(r()) * 0.9, x = Math.cos(a) * u * rw, z = Math.sin(a) * u * rw;
      o.position.set(x, yw + dome * Math.sqrt(1 - u * u) + 0.12 * lump(x, yw, z) - 0.02, z);
      o.rotation.set(r() * 3, r() * 3, r() * 3);
      const sc = 0.7 + r() * 0.9; o.scale.set(sc * 1.6, sc * 0.45, sc);
      o.updateMatrix(); shreds.setMatrixAt(i, o.matrix);
    }
    shreds.count = Math.round(SHREDS * clamp(k * 1.5));
    shreds.instanceMatrix.needsUpdate = true;
  }
  return { sheets, pulp, setStain, setPulp };
}

/** 1.5 mL microcentrifuge tube (from Ecoli), 5.2 cm tall, with a hinged snap cap.
 *  Drawn larger than a real one (about 4 cm), likely for legibility: its inside holds 8.6 mL
 *  against its 1.5 mL capacity, so set its liquid by level, never setVolume. Unconfirmed; may be revisited.
 *  Origin at the tip. setOpen(0..1) opens the cap (1 = flipped back on its hinge); open reads it.
 *  label: a short word printed on a strip of tape ('+', '−'); color: the cap and tape tab. */
export function makeMicroTube(mat, { color = toLinear('#6366f1'), label, liquidColor = 0xcfe6ff } = {}) {
  const K = 5;
  const g = new THREE.Group();
  const OUT = [[0, 0], [0.05, 0.02], [0.12, 0.15], [0.17, 0.38], [0.185, 0.42], [0.195, 1.0], [0.225, 1.0], [0.225, 1.035], [0.19, 1.035], [0.18, 1.0]];
  const IN = [[0, 0.035], [0.04, 0.05], [0.105, 0.165], [0.152, 0.385], [0.165, 0.425], [0.174, 1.0]];
  const body = mesh(lathe(OUT.map(([r, y]) => [r * K, y * K]), 40), mat.make.plastic({ color: '#e3ecf6', opacity: 0.3 }), { cast: false });
  body.renderOrder = 3;
  g.add(body);
  const liquid = makeLiquid(mat, g, { wall: IN.map(([r, y]) => [r * K, y * K]), inset: 0, segments: 28, color: liquidColor, opacity: 0.6, matOpts: { roughness: 0.2, clearcoat: 0.5 } });
  const capMat = mat.make.solid(color, 0.35);
  const pivot = new THREE.Group();
  pivot.position.set(0, 1.035 * K, -1.175);
  const cap = mesh(new THREE.CylinderGeometry(1.175, 1.175, 0.35, 32), capMat); cap.position.set(0, 0.175, 1.175);
  const plug = mesh(new THREE.CylinderGeometry(0.83, 0.83, 0.45, 24), capMat); plug.position.set(0, -0.15, 1.175);
  const tab = mesh(new THREE.BoxGeometry(0.75, 0.15, 0.6), capMat); tab.position.set(0, 0.1, 2.5);
  const hinge = mesh(new THREE.BoxGeometry(0.6, 0.15, 0.3), capMat); hinge.position.set(0, 0, -0.05);
  pivot.add(cap, plug, tab, hinge);
  g.add(pivot);
  const tape = (text) => wrapLabel({
    rTop: 0.99, rBot: 0.99, y0: 2.6, y1: 4.1, arc: 2.0, center: 0, w: 256, h: 192, order: 6,
    draw: (c, w, h) => tapeLabel(c, w, h, text, null, '#' + new THREE.Color(color).convertLinearToSRGB().getHexString()),
  });
  const tape0 = label ? tape(label) : null;
  if (tape0) g.add(tape0);
  const api = {
    group: g, liquid, capPivot: pivot, capacity: 1.5, height: 1.035 * K,
    anchors: { top: V3(0, 1.0 * K, 0), floor: V3(0, 0.035 * K, 0) },
  };
  // setOpen(k): 0 closed … 1 flipped back on its hinge
  return prop(api, [
    container({ capacity: 1.5, liquid, clear: liquidColor }),
    openable({ style: 'hinge', apply: (k) => { pivot.rotation.x = -1.95 * k; } }),
    labelled({ draw: tape, at: V3(0, 3.35, 0.99), group: g, text: label || '', mesh: tape0 }),
  ]).setOpen(0);
}

/** Watch glass (from OnionRoot): a shallow spherical cap, r = rim radius (4.5: a 9 cm glass),
 *  sag = depth at the centre. Origin at the lowest point. liquid.setLevel(cm) fills it from
 *  the centre out, and liquid.setColor() changes what is in it. */
export function makeWatchGlass(mat, { r = 4.5, sag = 1.1, liquidColor = 0xdcecff } = {}) {
  const R = (r * r + sag * sag) / (2 * sag), th = Math.asin(r / R), t = 0.1;
  const cap = (rad, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * th; return [rad * Math.sin(a), R - rad * Math.cos(a)]; });
  const g = new THREE.Group();
  const outer = cap(R), inner = cap(R - t).reverse();
  const shell = mesh(lathe([...outer, ...inner], 64), mat.wideGlass, { cast: false });
  shell.renderOrder = 3;
  const rimY = R - R * Math.cos(th);
  g.add(shell, edgeRing(mat, r - 0.03, rimY, 0.05));
  const wall = cap(R - t - 0.02);
  const liquid = makeLiquid(mat, g, { wall, inset: 0, color: liquidColor, opacity: 0.42, matOpts: { roughness: 0.05 } });
  liquid.setLevel(0);
  return { group: g, liquid, outerRadius: r, radius: wall[wall.length - 1][0], height: rimY, capacity: Math.round(wallML(wall)), anchors: { floor: V3(0, t, 0), top: V3(0, rimY, 0) } };
}
