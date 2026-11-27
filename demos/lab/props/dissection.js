/* Dissection and microscopy hand kit: dissecting tray with a wax bed, T-pin, brass cork borers,
 * depression slide, lens paper booklet, immersion oil bottle.
 *
 *   const tray = makeDissectionTray(mat);  tray.pin(-6, 4);   // a T-pin pushed into the wax at (x, z)
 *   const set = makeCorkBorerSet(mat);  set.setSpread(1);      // nested on end -> laid out in a row
 *   const ds = makeDepressionSlide(mat);  ds.setDrop(0.8);   // pond-water green by default
 *   const lp = makeLensPaper(mat);  lp.setPull(0.6);
 *   const oil = makeImmersionOil(mat);  oil.setOpen(1);          // unscrewed, rod up with a drop on it
 *
 * Origins: centre of the base, except the T-pin and the cork borers (the point / the cutting edge).
 * rrRing / rrLoft build rounded-rectangle trays, rims and domes; biobench.js uses them too. */
import * as THREE from 'three';
import { V3, clamp, lerp, smooth } from '../core/math.js';
import { mesh, rbox, lathe, roundedRectShape, wrapLabel } from '../core/geometry.js';
import { makeCanvas, canvasTex, FONT } from '../core/canvas.js';
import { bandLabel } from '../core/labels.js';
import { makeLiquid } from '../core/liquid.js';
import { toLinear } from '../materials.js';
import { live, paint, sheet } from './shapes.js';

/* ------------------------------------------------------------------ rounded-rect lofts */

/** Points round a w × d rounded rectangle in (x, z), nc segments per corner. */
export function rrRing(w, d, r, nc = 6) {
  r = Math.max(0.01, Math.min(r, w / 2 - 0.001, d / 2 - 0.001));
  const out = [];
  [[w / 2 - r, d / 2 - r], [-w / 2 + r, d / 2 - r], [-w / 2 + r, -d / 2 + r], [w / 2 - r, -d / 2 + r]].forEach(([cx, cz], q) => {
    for (let i = 0; i <= nc; i++) { const a = (q + i / nc) * Math.PI / 2; out.push([cx + r * Math.cos(a), cz + r * Math.sin(a)]); }
  });
  return out;
}

/** A surface swept through rounded rectangles: profile [[o, y], ...] grows the w × d × r outline
 *  by o at height y. Normals face outward on a rising wall and inward on a falling one (a tray's
 *  outside and inside). caps: 'up' / 'down' closes the first or last ring with a flat fan. */
export function rrLoft(w, d, r, profile, { nc = 6, start = null, end = null } = {}) {
  const rings = profile.map(([o, y]) => rrRing(w + 2 * o, d + 2 * o, r + o, nc).map(([x, z]) => [x, y, z]));
  const N = rings[0].length, pos = [], uv = [], idx = [];
  const W = w + 2 * Math.max(...profile.map((p) => p[0])), D = d + 2 * Math.max(...profile.map((p) => p[0]));
  const push = ([x, y, z]) => { pos.push(x, y, z); uv.push(x / W + 0.5, 0.5 - z / D); return pos.length / 3 - 1; };
  const base = rings.map((ring) => ring.map(push));
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < N; i++) {
    const a = base[j][i], b = base[j][(i + 1) % N], c = base[j + 1][i], e = base[j + 1][(i + 1) % N];
    idx.push(a, c, b, b, c, e);
  }
  const cap = (ring, dir) => {
    const y = ring[0][1], c0 = push([0, y, 0]), ids = ring.map(push);
    for (let i = 0; i < N; i++) { const p = ids[i], q = ids[(i + 1) % N]; if (dir === 'up') idx.push(c0, q, p); else idx.push(c0, p, q); }
  };
  if (start) cap(rings[0], start);
  if (end) cap(rings[rings.length - 1], end);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Profile points round a bead of radius R centred at (o, y), from angle a0 to a1 (radians). */
export function bead(o, y, R, a0, a1, n = 10) {
  const out = [];
  for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n); out.push([o + R * Math.cos(a), y + R * Math.sin(a)]); }
  return out;
}

const brassMat = (mat) => mat.make.standard({ color: toLinear('#e9c26a'), roughness: 0.32, metalness: 0.6 });

/* ------------------------------------------------------------------ dissecting tray */

/** Dissecting pan, 32 × 22 cm across the rim, 4.4 cm deep: moulded plastic with flared walls, a rolled
 *  rim, and a black wax bed 1.2 cm thick poured to the walls' shape (0.03 cm clear of them).
 *  pin(x, z, { depth, lean }) pushes a T-pin into the wax at (x, z) and returns it.
 *  anchors.floor / top: centre of the wax surface. */
export function makeDissectionTray(mat, { color = '#5b8fd6' } = {}) {
  const g = new THREE.Group();
  const W = 32, D = 22, R = 2.6, H = 4.4, t = 0.18, rb = 0.28, wallTop = H - 2 * rb;
  const plastic = mat.make.physical({ color: toLinear(color), roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.4 });
  const prof = [
    [-1.42, 0.015], [-1.3, 0.06], [-1.22, 0.22],
    [-0.05, wallTop],
    ...bead(-t / 2 + 0.06, H - rb, rb, -1.35, Math.PI + 1.35, 14),
    [-t, wallTop], [-t, wallTop - 0.01],
    [-1.2 - t + 0.05, 0.32], [-1.43 - t, 0.25], [-1.43 - t, 0.25],
  ];
  const body = mesh(rrLoft(W, D, R, prof, { start: 'down', end: 'up' }), plastic);
  g.add(body);

  // the wall's inner face runs (-1.33, 0.32) -> (-0.18, wallTop): the wax follows it 0.03 inside
  const inner = (y) => lerp(-1.33, -t, (y - 0.32) / (wallTop - 0.32));
  const WAX = 1.45;
  const wax = mesh(rrLoft(W, D, R, [[-1.62, 0.27], [inner(0.34) - 0.04, 0.34], [inner(WAX - 0.05) - 0.03, WAX - 0.05], [inner(WAX) - 0.08, WAX]], { start: 'down', end: 'up' }),
    mat.make.physical({ color: toLinear('#2a292e'), roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.6 }));
  g.add(wax);

  const pins = [];
  return {
    group: g, pins,
    anchors: { floor: V3(0, WAX, 0), top: V3(0, WAX, 0), rim: V3(0, H, 0) },
    /** Push a T-pin into the wax at (x, z), `depth` cm deep, leaning `lean` rad toward -x. */
    pin(x, z, { depth = 1, lean = 0.12, turn = 0 } = {}) {
      const p = makeTPin(mat);
      p.group.position.set(x, WAX - depth, z);
      p.group.rotation.set(0, turn, lean);
      g.add(p.group); pins.push(p);
      return p;
    },
  };
}

/* ------------------------------------------------------------------ T-pin */

/** Nickel-plated steel T-pin, 38 mm (1.5 in), 0.65 mm wire, with the wire bent over into a flat T head
 *  1 cm across. Origin at the point, standing up +Y. anchors.tip, top. */
export function makeTPin(mat, { length = 3.8 } = {}) {
  const g = new THREE.Group();
  const r = 0.033, L = length, steel = mat.chrome;
  const shaft = mesh(lathe([[0, 0], [0.008, 0.03], [r, 0.3], [r, L - 0.06], [0, L - 0.06]], 12), steel);
  // the bend: the wire turns 90 degrees into one arm, and the other arm is folded back over it
  const head = new THREE.Group();
  head.position.y = L - 0.05;
  const arm = mesh(new THREE.CapsuleGeometry(0.04, 0.92, 4, 10), steel);
  arm.rotation.z = Math.PI / 2; arm.scale.set(1, 1, 0.72);
  const knuckle = mesh(new THREE.TorusGeometry(0.05, 0.036, 8, 14, Math.PI), steel);
  knuckle.position.y = -0.005; knuckle.rotation.z = Math.PI;
  head.add(arm, knuckle);
  g.add(shaft, head);
  return { group: g, anchors: { tip: V3(0, 0, 0), top: V3(0, L, 0) } };
}

/* ------------------------------------------------------------------ cork borers */

/** Brass cork borer sizes: outside diameter (mm), No. 1 to 12, 1/16 in apart. */
export const BORER_SIZES = { 1: 4.8, 2: 6.4, 3: 7.9, 4: 9.5, 5: 11.1, 6: 12.7, 7: 14.3, 8: 15.9, 9: 17.5, 10: 19.1, 11: 20.6, 12: 22.2 };

function borerNumber(n) {
  const c = makeCanvas(64, 64), x = c.getContext('2d');
  x.fillStyle = '#c99d43'; x.fillRect(0, 0, 64, 64);
  x.fillStyle = '#5a4214'; x.font = `700 40px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(String(n), 32, 34);
  return canvasTex(c);
}

/** One brass cork borer: a thin tube sharpened to an edge on the outside at the bottom, a collar ring on
 *  top with a cross handle brazed to its sides, the size number stamped on the collar. The collar is
 *  open, so the next size down slides through it; smaller sizes are longer (0.95 cm a size), so a nested
 *  set stands with every collar above the last. size: No. 1 to 12 (BORER_SIZES). pusher: the solid rod
 *  with a closed knob. Origin at the cutting edge; anchors.tip, top. */
export function makeCorkBorer(mat, { size = 4, pusher = false } = {}) {
  const g = new THREE.Group();
  const brass = brassMat(mat);
  const od = (BORER_SIZES[size] || BORER_SIZES[4]) / 10, ro = pusher ? 0.17 : od / 2, ri = ro - 0.05;
  const L = pusher ? 16 : Math.max(8, 11 + (6 - size) * 0.95);
  const tube = pusher
    ? mesh(lathe([[0, 0.015], [ro - 0.03, 0.015], [ro, 0.05], [ro, L], [0, L]], 20), brass)
    : mesh(lathe([[ri + 0.004, 0.015], [ro, 0.42], [ro, L], [ri, L], [ri, 0.03], [ri + 0.004, 0.015]], 32), brass);
  const kr = ro + 0.22, kh = 0.8, c0 = L - kh;
  const collar = pusher
    ? mesh(lathe([[0, c0 - 0.1], [ro + 0.02, c0 - 0.1], [kr, c0 + 0.08], [kr, L + 0.1], [kr - 0.1, L + 0.2], [0, L + 0.2]], 32), brass)
    : mesh(lathe([[ri, c0 + 0.05], [ri, L + 0.02], [ri + 0.05, L + 0.06], [kr - 0.06, L + 0.06], [kr, L], [kr, c0 + 0.06], [kr - 0.06, c0], [ro + 0.01, c0]], 40), brass);
  // cross handle: two arms on the collar's sides, 4.4 cm tip to tip plus the collar
  const arm = 2.2 + size * 0.05, ar = 0.19, hy = c0 + kh * 0.5;
  for (const sx of [-1, 1]) {
    const m = mesh(new THREE.CapsuleGeometry(ar, arm - ar, 4, 12), brass);
    m.rotation.z = Math.PI / 2; m.position.set(sx * (kr - 0.08 + arm / 2), hy, 0);
    g.add(m);
  }
  const stamp = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), mat.make.standard({ map: borerNumber(pusher ? 'P' : size), roughness: 0.4, metalness: 0.6 }));
  stamp.position.set(0, hy, kr + 0.012); stamp.userData.noSketch = true;
  g.add(tube, collar, stamp);
  const top = pusher ? L + 0.2 : L + 0.06;
  return { group: g, size, ro, ri, length: L, anchors: { tip: V3(0, 0, 0), top: V3(0, top, 0) }, height: top, knobR: kr, barR: ar };
}

/** A nested set of brass cork borers, No. 1 to `count`, tube in tube with the cutting edges together on
 *  the bench, each collar a step above the next size out and each handle turned a little further round,
 *  and the solid pusher rod lying beside them. setSpread(0..1): nested -> laid out in a row along x.
 *  borers[i] (smallest first), pusher. */
export function makeCorkBorerSet(mat, { count = 6 } = {}) {
  const g = new THREE.Group();
  const borers = [];
  for (let n = 1; n <= count; n++) borers.push(makeCorkBorer(mat, { size: n }));
  const pusher = makeCorkBorer(mat, { pusher: true });
  const all = [...borers, pusher];
  const poses = all.map((b, i) => {
    const out = count - 1 - i;                     // 0 for the largest
    const nested = b === pusher
      ? { p: V3(-6, b.knobR, -7), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)) }
      : { p: V3(0, 0, 0), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, out * 0.42, 0)) };
    // laid head to tail, so neighbours' handles sit at opposite ends and never cross
    const x = -((all.length - 1) / 2) * 3 + i * 3, flip = i % 2 ? -1 : 1;
    const laid = { p: V3(x, b.knobR, -8 * flip), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(flip * Math.PI / 2, 0, 0)) };
    return { nested, laid };
  });
  all.forEach((b) => g.add(b.group));
  const api = {
    group: g, borers, pusher,
    anchors: { top: V3(0, borers[0].height, 0) },
    setSpread(k) {
      const s = smooth(clamp(k));
      all.forEach((b, i) => {
        const { nested, laid } = poses[i];
        b.group.position.lerpVectors(nested.p, laid.p, s);
        b.group.quaternion.slerpQuaternions(nested.q, laid.q, s);
      });
    },
  };
  api.setSpread(0);
  return api;
}

/* ------------------------------------------------------------------ depression slide */

/** Single-cavity depression slide, 76 × 26 × 1.4 mm, with a ground concave well 16 mm across and 0.7 mm
 *  deep at its centre. setDrop(k, color): 0 empty, 0.6 the well full, 1 a drop domed over it (a hanging
 *  drop or a wet mount). anchors.top (slide top), floor (bottom of the well). */
export function makeDepressionSlide(mat, { well = 1.6 } = {}) {
  const g = new THREE.Group();
  const T = 0.14, a = well / 2, h = 0.07, Rs = (a * a + h * h) / (2 * h), y0 = 0.015;
  const shape = roundedRectShape(7.6, 2.6, 0.04);
  // no hole: the ground well is the bowl below; a hole's wall would read as a glass ring
  const slabGeo = new THREE.ExtrudeGeometry(shape, { depth: T, bevelEnabled: false, curveSegments: 40 });
  slabGeo.rotateX(-Math.PI / 2); slabGeo.translate(0, y0, 0);
  const slab = mesh(slabGeo, mat.make.glass({ color: '#d8ecf6', opacity: 0.5 }), { cast: false });
  slab.renderOrder = 3;
  const bowlPts = [];
  for (let i = 0; i <= 16; i++) { const r = (i / 16) * a; bowlPts.push([r, y0 + T - h + (Rs - Math.sqrt(Rs * Rs - r * r))]); }
  // ground glass: matte white, greyer toward the rim where the grinding meets the polished top
  const gc = makeCanvas(8, 128), gx = gc.getContext('2d'), grd = gx.createLinearGradient(0, 128, 0, 0);
  grd.addColorStop(0, '#f8fafb'); grd.addColorStop(0.7, '#eef2f4'); grd.addColorStop(0.93, '#c9d3da'); grd.addColorStop(1, '#aebbc5');
  gx.fillStyle = grd; gx.fillRect(0, 0, 8, 128);
  const bowl = mesh(lathe(bowlPts, 64), mat.make.physical({ map: canvasTex(gc), roughness: 0.85, transparent: true, opacity: 0.82, depthWrite: false, side: THREE.DoubleSide }), { cast: false });
  bowl.renderOrder = 0.5;   // under the drop, so it draws before it
  const rim = mesh(new THREE.TorusGeometry(a, 0.012, 6, 64), mat.glassEdge, { cast: false });
  rim.rotation.x = Math.PI / 2; rim.position.y = y0 + T; rim.renderOrder = 4;
  g.add(slab, bowl, rim);

  let dropColor = 0x4fae7f;
  const drop = mesh(new THREE.BufferGeometry(), live(mat.make.liquid(dropColor, 0.8, { roughness: 0.03, clearcoat: 1, envMapIntensity: 1.6 })), { cast: false });
  drop.renderOrder = 4.5; drop.visible = false;   // it domes above the slab's top face, so it draws after the glass
  g.add(drop);
  const yAt = (r) => y0 + T - h + (Rs - Math.sqrt(Rs * Rs - r * r));
  return {
    group: g, drop, radius: a, capacity: Math.PI * h * h * (3 * Rs - h) / 3,   // the well, as a spherical cap
    anchors: { top: V3(0, y0 + T, 0), floor: V3(0, y0 + T - h, 0) },
    thickness: T + y0,
    setDrop(k, color) {
      k = clamp(k);
      if (color !== undefined) paint(g, drop.material, (m) => m.color.set(color));
      drop.visible = k > 0.01;
      if (!drop.visible) return;
      const fill = Math.min(1, k / 0.6), level = y0 + T - h + h * fill + 0.002;
      const rl = Math.min(a, Math.sqrt(Math.max(0, Rs * Rs - (Rs - (level - (y0 + T - h))) ** 2)));
      const dome = k > 0.6 ? ((k - 0.6) / 0.4) * 0.22 : 0.004;
      const pts = [[0, y0 + T - h + 0.004]];
      for (let i = 1; i <= 10; i++) { const r = (i / 10) * rl; pts.push([r, yAt(r) + 0.004]); }
      for (let i = 1; i <= 10; i++) { const u = i / 10, r = rl * Math.cos(u * Math.PI / 2); pts.push([Math.max(0, r), level + dome * Math.sin(u * Math.PI / 2)]); }
      drop.geometry.dispose();
      drop.geometry = lathe(pts, 40);
    },
  };
}
/* ------------------------------------------------------------------ lens paper */

function lensCover(color) {
  const c = makeCanvas(512, 768), x = c.getContext('2d');
  x.fillStyle = color; x.fillRect(0, 0, 512, 768);
  x.fillStyle = 'rgba(255,255,255,0.18)'; x.fillRect(0, 0, 512, 56);
  x.fillStyle = '#ffffff'; x.beginPath(); x.roundRect(48, 190, 416, 380, 18); x.fill();
  x.textAlign = 'center'; x.fillStyle = '#1d2a36';
  x.font = `800 64px ${FONT}`; x.fillText('LENS', 256, 290); x.fillText('PAPER', 256, 360);
  x.fillStyle = color; x.fillRect(110, 392, 292, 6);
  x.font = `500 26px ${FONT}`; x.fillStyle = '#3a4756';
  x.fillText('for cleaning objectives,', 256, 440); x.fillText('eyepieces and slides', 256, 474);
  x.font = `700 28px ${FONT}`; x.fillStyle = '#1d2a36'; x.fillText('50 sheets  ·  4 × 6 in', 256, 534);
  // a lens icon above the label
  x.strokeStyle = '#ffffff'; x.lineWidth = 10;
  x.beginPath(); x.ellipse(256, 120, 70, 26, 0, 0, Math.PI * 2); x.stroke();
  x.beginPath(); x.moveTo(176, 120); x.lineTo(336, 120); x.lineWidth = 4; x.stroke();
  x.font = `600 22px ${FONT}`; x.fillStyle = 'rgba(255,255,255,0.85)'; x.fillText('pull one sheet from the open edge', 256, 680);
  return canvasTex(c);
}

/** Lens paper booklet, 10.2 × 15.2 cm (4 × 6 in), 50 sheets of tissue between card covers folded over
 *  at the bound edge (-z); the printed front cover. setPull(0..1) draws the top sheet out of the
 *  open edge (+z), where it droops over the edge toward the bench. anchors.top, sheet (the tissue's tip). */
export function makeLensPaper(mat, { color = '#5fae9f' } = {}) {
  const g = new THREE.Group();
  const W = 10.2, L = 15.2, CT = 0.05, ST = 0.26, y0 = 0.015;
  const card = mat.make.physical({ color: toLinear(color), roughness: 0.7, clearcoat: 0.1 });
  const back = mesh(rbox(W, CT, L, 0.06), card); back.position.y = y0;
  const tissue = mat.make.standard({ color: toLinear('#f8f8f4'), roughness: 0.95 });
  const stack = mesh(rbox(W - 0.4, ST, L - 0.5, 0.05), tissue); stack.position.set(0, y0 + CT + 0.004, 0.18);
  const yTop = y0 + CT + 0.004 + ST;
  const front = mesh(rbox(W, CT, L, 0.06), card); front.position.y = yTop + 0.03;
  const print = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.06, L - 0.06), mat.make.standard({ map: lensCover(color), roughness: 0.65 }));
  print.rotation.x = -Math.PI / 2; print.position.y = yTop + 0.03 + CT + 0.015; print.userData.noSketch = true;
  // the fold: the cover card wraps the bound edge
  const span = yTop + 0.03 + CT - y0;
  const fold = mesh(new THREE.CylinderGeometry(span / 2, span / 2, W - 0.02, 20, 1, true, Math.PI / 2, Math.PI), card);
  fold.rotation.z = Math.PI / 2; fold.position.set(0, y0 + span / 2, -L / 2 + 0.06);
  fold.material.side = THREE.DoubleSide;
  g.add(back, stack, front, print, fold);

  // the pulled sheet: lies on the stack under the cover, then over the open edge it droops
  const SW = W - 0.6, SL = L - 0.6, z0 = -L / 2 + 0.4, edge = L / 2 - 0.1;
  const sheetMat = mat.make.physical({ color: toLinear('#fbfbf8'), roughness: 0.9, transparent: true, opacity: 0.88, side: THREE.DoubleSide });
  let pull = 0;
  const place = (u, v, p) => {
    const z = z0 + v * SL + pull * SL * 0.62, over = Math.max(0, z - edge);
    const y = yTop + 0.012 - 0.55 * Math.min(1, over / 6) * over * 0.6 + 0.02 * Math.sin(u * 9 + v * 4) * Math.min(1, over);
    p.set((u - 0.5) * SW * (1 - 0.03 * Math.min(1, over / 4) * Math.sin(u * Math.PI)), Math.max(y0 + 0.02, y), Math.min(z, edge + over * 0.9));
  };
  const sg = sheet(10, 24, place, true);
  const tissueSheet = mesh(sg, sheetMat, { cast: false });
  g.add(tissueSheet);
  const tip = V3();
  const api = {
    group: g, sheet: tissueSheet,
    anchors: { top: V3(0, yTop + 0.03 + CT, 0), sheet: tip },
    setPull(k) {
      pull = clamp(k);
      const p = sg.attributes.position, v = V3();
      for (let j = 0, n = 0; j <= 24; j++) for (let i = 0; i <= 10; i++, n++) { place(i / 10, j / 24, v); p.setXYZ(n, v.x, v.y, v.z); }
      p.needsUpdate = true; sg.computeVertexNormals();
      place(0.5, 1, tip);
    },
  };
  api.setPull(0);
  return api;
}

/* ------------------------------------------------------------------ immersion oil */

/** Immersion oil, 10 mL amber glass bottle with a ribbed black screw cap whose glass applicator rod
 *  dips into the oil; label nD 1.515, Type A. setOpen(0..1): 0..0.5 unscrews two turns, then the cap
 *  lifts 6 cm and the rod comes out with a drop on its tip; open reads it. liquid (core/liquid.js),
 *  anchors.tip (the rod tip, follows the cap), top (the mouth), floor. */
export function makeImmersionOil(mat, { color = '#2a8a9c', liquidColor = 0xf1dd9a } = {}) {
  const g = new THREE.Group();
  const R = 1.2, BODY = 3.4, NECK = 4.55, rn = 0.62;
  const shell = mesh(lathe([[0.001, 0.015], [R - 0.15, 0.015], [R, 0.18], [R, BODY], [R - 0.12, BODY + 0.45], [rn + 0.1, BODY + 0.85], [rn, BODY + 0.95], [rn, NECK]], 48),
    mat.make.glass({ color: '#8f4510', opacity: 0.74, edge: 1 }), { cast: false });
  shell.renderOrder = 3;
  const thread = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 41 }, (_, i) => {
    const a = (i / 40) * Math.PI * 2 * 1.5; return V3(Math.sin(a) * rn, NECK - 0.48 + (i / 40) * 0.36, Math.cos(a) * rn);
  })), 60, 0.035, 6);
  const th = mesh(thread, mat.make.glass({ color: '#8f4510', opacity: 0.8 }), { cast: false }); th.renderOrder = 3;
  g.add(shell, th);
  const liquid = makeLiquid(mat, g, {
    wall: [[R - 0.1, 0.17], [R - 0.1, BODY - 0.05], [R - 0.22, BODY + 0.4], [rn - 0.06, BODY + 0.9]], inset: 0, max: BODY - 0.3,
    color: liquidColor, opacity: 0.7, matOpts: { roughness: 0.08, clearcoat: 1 },
  });
  liquid.setFraction(0.7);
  g.add(wrapLabel({
    rTop: R + 0.02, rBot: R + 0.02, y0: 0.45, y1: BODY - 0.2, arc: 2.7, center: 0, order: 5,
    draw: (c, w, h) => bandLabel(c, w, h, { title: ['Immersion', 'Oil'], line: 'nD 1.515', note: 'Type A · 150 cSt', color, ink: '#151a22', lineColor: '#3b4655' }),
  }));
  // cap with the applicator rod hanging from it
  const cap = new THREE.Group();
  const CH = 1.35, cr = rn + 0.18;
  const capGeo = lathe([[0, CH - 0.2], [rn + 0.06, CH - 0.2], [rn + 0.06, 0], [cr - 0.04, 0], [cr, 0.02], [cr, 0.09], [cr, CH - 0.15], [cr, CH - 0.1], [cr - 0.12, CH], [0, CH]], 112);
  const p = capGeo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z);
    if (r > cr - 0.01 && y > 0.08 && y < CH - 0.14) { const f = 1 + (0.05 / cr) * Math.pow(0.5 + 0.5 * Math.cos(Math.atan2(x, z) * 28), 2); p.setXYZ(i, x * f, y, z * f); }
  }
  capGeo.computeVertexNormals();
  const capMesh = mesh(capGeo, mat.make.physical({ color: toLinear('#26292f'), roughness: 0.4, clearcoat: 0.4 }));
  const ROD = 3.7;
  const rod = mesh(lathe([[0, -ROD], [0.07, -ROD + 0.05], [0.1, -ROD + 0.3], [0.1, CH - 0.25], [0, CH - 0.25]], 14), mat.make.glass({ color: '#eef5fb', opacity: 0.5 }), { cast: false });
  rod.renderOrder = 3;
  const bead = mesh(new THREE.SphereGeometry(0.13, 16, 10), mat.make.liquid(liquidColor, 0.8, { roughness: 0.04, clearcoat: 1 }), { cast: false });
  bead.position.y = -ROD - 0.06; bead.scale.y = 1.3; bead.renderOrder = 1; bead.visible = false;
  cap.add(capMesh, rod, bead);
  const capY = NECK - 0.95;
  cap.position.y = capY;
  g.add(cap);
  const tip = V3(0, capY - ROD, 0);
  return {
    group: g, cap, liquid, capacity: 10, radius: R - 0.1, height: NECK, open: 0,
    anchors: { tip, top: V3(0, NECK, 0), floor: V3(0, 0.17, 0) },
    setOpen(k) {
      this.open = k = clamp(k);
      const turn = Math.min(1, k / 0.5), lift = smooth(clamp((k - 0.5) / 0.5));
      cap.rotation.y = turn * Math.PI * 4;
      cap.position.y = capY + turn * 0.48 + lift * 6;
      cap.position.x = lift * 1.2;
      bead.visible = lift > 0.6;
      tip.set(cap.position.x, cap.position.y - ROD - 0.1, 0);
    },
    setCap(k) { this.setOpen(k); },   // alias, removed after migration
  };
}
