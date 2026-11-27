/* Biology bench: prepared-slide box, screw-cap culture tube, seed germination tray, slide staining
 * rack, open lab notebook.
 *
 *   const box = makeSlideBox(mat, { slides: 6 });  box.setOpen(1);  box.seat(makeSlide(mat), 9);
 *   const ct = makeCultureTube(mat, { size: '16x125', color: '#d65a4a' });  ct.liquid.setVolume(7);  ct.setOpen(1);
 *   const gt = makeGerminationTray(mat);  gt.setOpen(1);  gt.slots[i]   // soil surface of cell i
 *   const sr = makeStainingRack(mat);  slide.group.position.copy(sr.slots[2]);  sr.setPuddle(0.5, color);
 *   const nb = makeLabNotebook(mat, { pen: true });
 *
 * Origins: centre of the base. */
import * as THREE from 'three';
import { V3, clamp, lerp, smooth, worldOf } from '../core/math.js';
import { seeded } from '../core/random.js';
import { mesh, rbox, lathe, roundedRectShape } from '../core/geometry.js';
import { makeCanvas, canvasTex, FONT } from '../core/canvas.js';
import { makeLiquid } from '../core/liquid.js';
import { toLinear } from '../materials.js';
import { live, paint, sheet, merge } from './shapes.js';
import { TUBE_SIZES } from './glassware.js';
import { rrLoft, bead } from './dissection.js';

const plasticMat = (mat, hex, o = {}) => mat.make.physical(Object.assign({ color: toLinear(hex), roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.45 }, o));

/** An extruded rounded-rect ring (outer w × d, wall t), h tall, base at y. */
function ringWall(w, d, r, t, h, y = 0) {
  const s = roundedRectShape(w, d, r);
  s.holes.push(roundedRectShape(w - 2 * t, d - 2 * t, Math.max(0.05, r - t)));
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 6 });
  g.rotateX(-Math.PI / 2); g.translate(0, y, 0);
  return g;
}

function softDot() {
  const c = makeCanvas(64, 64), x = c.getContext('2d');
  const grd = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.6, 'rgba(255,255,255,0.8)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = grd; x.fillRect(0, 0, 64, 64);
  return canvasTex(c);
}

/* ------------------------------------------------------------------ slide box */

const PREPARED = [
  { title: 'Allium', sub: 'root tip l.s.', label: '#e4574f', stain: '#6d4fa3' },
  { title: 'Blood', sub: 'human smear', label: '#3f7fd0', stain: '#d76b8e' },
  { title: 'Paramecium', sub: 'w.m.', label: '#e7a83a', stain: '#c65a3a' },
  { title: 'Frog', sub: 'skin c.s.', label: '#4caf7d', stain: '#e08aa3' },
  { title: 'Ranunculus', sub: 'root c.s.', label: '#9b6fcf', stain: '#4f9a6a' },
  { title: 'Hydra', sub: 'w.m.', label: '#e4574f', stain: '#b0532e' },
];

function slideLabel(p, n) {
  const c = makeCanvas(160, 220), x = c.getContext('2d');
  x.fillStyle = '#fbfbf8'; x.fillRect(0, 0, 160, 220);
  x.fillStyle = p.label; x.fillRect(0, 0, 160, 46);
  x.fillStyle = '#ffffff'; x.font = `800 30px ${FONT}`; x.textAlign = 'center'; x.fillText(String(n), 80, 34);
  x.fillStyle = '#26303c'; x.font = `italic 700 ${p.title.length > 8 ? 22 : 28}px ${FONT}`; x.fillText(p.title, 80, 104);
  x.fillStyle = '#6b7685'; x.font = `500 21px ${FONT}`; x.fillText(p.sub, 80, 146);
  return canvasTex(c);
}

/** A prepared slide standing on its long edge, glass toward +z from the slot: coloured paper label at
 *  -x and a stained section under a coverslip. */
function preparedSlide(mat, p, n) {
  const g = new THREE.Group();
  const glass = mesh(new THREE.BoxGeometry(7.6, 2.6, 0.1), mat.make.glass({ color: '#e4f2fb', opacity: 0.4 }), { cast: false });
  glass.position.set(0, 1.3, 0.05); glass.renderOrder = 3;
  const lab = mesh(new THREE.PlaneGeometry(2.0, 2.5), mat.make.standard({ map: slideLabel(p, n), roughness: 0.8 }), { cast: false });
  lab.position.set(-2.7, 1.3, 0.115); lab.userData.noSketch = true;
  const back = mesh(new THREE.PlaneGeometry(2.0, 2.5), mat.make.standard({ color: toLinear(p.label), roughness: 0.8 }), { cast: false });
  back.position.set(-2.7, 1.3, -0.015); back.rotation.y = Math.PI;
  const spec = new THREE.Mesh(new THREE.CircleGeometry(0.62, 32), new THREE.MeshStandardMaterial({ map: softDot(), color: toLinear(p.stain), transparent: true, opacity: 0.85, depthWrite: false, roughness: 0.6 }));
  spec.scale.set(1.5, 1, 1); spec.position.set(0.6, 1.3, 0.11); spec.renderOrder = 4; spec.userData.noSketch = true;
  const cover = mesh(new THREE.BoxGeometry(2.2, 2.2, 0.02), mat.make.glass({ color: '#f2f9ff', opacity: 0.3 }), { cast: false });
  cover.position.set(0.6, 1.3, 0.125); cover.renderOrder = 5;
  g.add(glass, lab, back, spec, cover);
  return g;
}

/** 25-place prepared-slide box, 8.4 × 9.6 × 3.4 cm, moulded plastic: slotted ribs down both end walls
 *  hold slides on their long edge, 3.4 mm apart, numbered 1 to 25 along the rim; a lid on a three-knuckle
 *  hinge along the back (-z) with a snap tab at the front. setOpen(0..1) opens it to 110 degrees; open reads it back.
 *  slides: a count of prepared slides (coloured labels, stained sections) or an array of slot numbers.
 *  slots[i] is the bottom centre of slot i (a slide's face toward +z); seat(slide, i) stands a makeSlide
 *  there. lid is the hinged lid's group. anchors.top (box rim centre), lid. */
export function makeSlideBox(mat, { color = '#e39a5b', slides = 0 } = {}) {
  const g = new THREE.Group();
  const N = 25, PITCH = 0.34, IW = 7.84, ID = N * PITCH + 0.5, t = 0.2, W = IW + 2 * t, D = ID + 2 * t, H = 2.55, y0 = 0.015, F = 0.18;
  const shell = plasticMat(mat, color);
  const walls = mesh(ringWall(W, D, 0.35, t, H - y0 - 0.02, y0 + 0.02), shell);
  const floor = mesh(rbox(W - 2 * t + 0.08, F, D - 2 * t + 0.08, 0.05), shell); floor.position.y = y0 + 0.02;
  const foot = mesh(rbox(W - 0.5, 0.05, D - 0.5, 0.1), shell); foot.position.y = y0;
  g.add(walls, floor, foot);
  const fl = y0 + 0.02 + F;
  // ribs between the slots, both end walls
  const z0 = -ID / 2 + 0.25, ribs = [];
  for (let i = 0; i <= N; i++) for (const sx of [-1, 1]) {
    const b = new THREE.BoxGeometry(0.16, H - fl - 0.25, 0.07);
    b.translate(sx * (IW / 2 - 0.06), fl + (H - fl - 0.25) / 2, z0 + i * PITCH);
    ribs.push(b);
  }
  g.add(mesh(merge(ribs), shell));
  // numbers on the left rim
  const nc = makeCanvas(40, 1024), nx = nc.getContext('2d');
  nx.fillStyle = '#ffffff'; nx.font = `700 22px ${FONT}`; nx.textAlign = 'center'; nx.textBaseline = 'middle';
  for (let i = 0; i < N; i++) if (i % 2 === 0 || i === N - 1) nx.fillText(String(i + 1), 20, (z0 + (i + 0.5) * PITCH + D / 2) / D * 1024);
  const nums = new THREE.Mesh(new THREE.PlaneGeometry(t, D - 0.1), new THREE.MeshStandardMaterial({ map: canvasTex(nc), transparent: true, roughness: 0.6, depthWrite: false }));
  nums.rotation.x = -Math.PI / 2; nums.position.set(-W / 2 + t / 2, H + 0.012, 0); nums.userData.noSketch = true; nums.renderOrder = 5;
  g.add(nums);

  // lid: ring + top, hinged on the back edge
  const LH = 1.0;
  const hinge = new THREE.Group(); hinge.position.set(0, H, -D / 2);
  const lid = new THREE.Group(); lid.position.set(0, 0, D / 2); hinge.add(lid);
  lid.add(mesh(ringWall(W + 0.02, D + 0.02, 0.37, t, LH - 0.16, 0.02), shell));
  const top = mesh(rbox(W + 0.08, 0.18, D + 0.08, 0.12), shell); top.position.y = LH - 0.18; lid.add(top);
  const tab = mesh(rbox(1.8, 0.7, 0.22, 0.08), shell); tab.position.set(0, -0.3, D / 2 + 0.1); lid.add(tab);
  const recess = mesh(rbox(5.2, 0.05, 5.6, 0.2), plasticMat(mat, color, { roughness: 0.75, clearcoat: 0 })); recess.position.y = LH - 0.012; lid.add(recess);
  for (const [x, w, onLid] of [[-W / 2 + 0.9, 1.6, false], [0, 2.2, true], [W / 2 - 0.9, 1.6, false]]) {
    const k = mesh(new THREE.CylinderGeometry(0.17, 0.17, w, 14), shell);
    k.rotation.z = Math.PI / 2;
    if (onLid) { k.position.set(x, 0.05, -D / 2 - 0.1); lid.add(k); } else { k.position.set(x, H + 0.05, -D / 2 - 0.1); g.add(k); }
  }
  g.add(hinge);

  const slots = [];
  for (let i = 0; i < N; i++) slots.push(V3(0, fl + 0.005, z0 + (i + 0.5) * PITCH - 0.05));
  const list = Array.isArray(slides) ? slides : Array.from({ length: slides }, (_, i) => [0, 2, 3, 5, 6, 8, 9, 11, 12, 14][i] ?? i);
  list.forEach((s, i) => { const sg = preparedSlide(mat, PREPARED[i % PREPARED.length], s + 1); sg.position.copy(slots[s]); g.add(sg); });
  return {
    group: g, lid: hinge, slots, open: 0,
    anchors: { top: V3(0, H, 0), lid: V3(0, H + LH, 0) },
    setOpen(k) { this.open = clamp(k); hinge.rotation.x = -smooth(this.open) * 1.92; return this; },
    setLid(k) { return this.setOpen(k); },   // alias, removed after migration
    /** Stand a makeSlide (lying, origin at its base) in slot i. */
    seat(slide, i) {
      slide.group.rotation.set(Math.PI / 2, 0, 0);
      slide.group.position.copy(slots[i]).add(V3(0, 1.3, 0));
      g.add(slide.group);
      return slide;
    },
  };
}

/* ------------------------------------------------------------------ culture tube */

/** Screw-cap culture tubes (od x len, mm) and their cap: diameter, height (cm), thread finish. */
export const CULTURE_SIZES = {
  '13x100': { od: 13, len: 100, cap: [1.62, 1.15], finish: '13-415' },
  '16x125': { od: 16, len: 125, cap: [1.9, 1.3], finish: '15-415' },
  '20x150': { od: 20, len: 150, cap: [2.35, 1.45], finish: '20-400' },
};

/** Borosilicate screw-cap culture tube, round bottom, a moulded thread under a flat rim; a ribbed phenolic
 *  cap with a white liner. size: '13x100' | '16x125' | '20x150' (CULTURE_SIZES). color: the cap (labs
 *  colour-code by medium). liquid (core/liquid.js), setVolume(mL) etc. setOpen(0..1): 0..0.6 unscrews
 *  1.75 turns, then the cap lifts off; open reads it back. capacity (mL to the rim), radius (inner),
 *  height; r is the outer radius. Origin at the lowest point of the bottom. anchors.top, floor. */
export function makeCultureTube(mat, { size = '16x125', color = '#d65a4a', liquidColor = 0xe9c36c } = {}) {
  const S = CULTURE_SIZES[size] || CULTURE_SIZES['16x125'];
  const r = S.od / 20, h = S.len / 10, wall = TUBE_SIZES[S.od].wall, y0 = 0.015;
  const g = new THREE.Group();
  const outer = [];
  for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI / 2; outer.push([r * Math.sin(a), y0 + r - r * Math.cos(a)]); }
  outer.push([r, h - 0.05], [r - 0.02, h], [r - wall + 0.02, h], [r - wall, h - 0.05]);
  const glass = mesh(lathe(outer, 48), mat.glass, { cast: false });
  glass.renderOrder = 3;
  const [cd, ch] = S.cap, turns = 1.75, tTop = h - 0.2, tBot = h - ch + 0.35, pitch = (tTop - tBot) / turns;
  const helix = new THREE.CatmullRomCurve3(Array.from({ length: 49 }, (_, i) => {
    const a = (i / 48) * turns * Math.PI * 2; return V3(Math.sin(a) * r, tBot + (i / 48) * (tTop - tBot), Math.cos(a) * r);
  }));
  const thread = mesh(new THREE.TubeGeometry(helix, 90, 0.045, 6), mat.make.glass({ opacity: 0.45 }), { cast: false });
  thread.renderOrder = 3;
  const ring = mesh(new THREE.TorusGeometry(r + 0.01, 0.03, 8, 48), mat.glassEdge, { cast: false });
  ring.rotation.x = Math.PI / 2; ring.position.y = h - 0.03; ring.renderOrder = 4;
  g.add(glass, thread, ring);
  const ri = r - wall, in0 = y0 + r - ri;
  const inner = [[0, in0]];
  for (let i = 1; i <= 10; i++) { const a = (i / 10) * Math.PI / 2; inner.push([ri * Math.sin(a), y0 + r - ri * Math.cos(a)]); }
  inner.push([ri, h - 0.1]);
  const liquid = makeLiquid(mat, g, { wall: inner, inset: 0, segments: 40, color: liquidColor, opacity: 0.6, matOpts: { roughness: 0.1, clearcoat: 0.7 } });
  liquid.setVolume(Math.PI * ri * ri * (h * 0.45));

  const cap = new THREE.Group();
  const cr = cd / 2, rin = r + 0.08;
  const geo = lathe([[0, ch - 0.2], [rin, ch - 0.2], [rin, 0], [cr - 0.05, 0], [cr, 0.04], [cr, 0.11], [cr, ch - 0.17], [cr, ch - 0.1], [cr - 0.1, ch], [0, ch]], 160);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), rr = Math.hypot(x, z);
    if (rr > cr - 0.01 && y > 0.1 && y < ch - 0.16) { const f = 1 + (0.045 / cr) * Math.pow(0.5 + 0.5 * Math.cos(Math.atan2(x, z) * 40), 2); p.setXYZ(i, x * f, y, z * f); }
  }
  geo.computeVertexNormals();
  const capMat = mat.make.physical({ color: toLinear(color), roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.3 });
  const liner = mesh(new THREE.CylinderGeometry(rin - 0.01, rin - 0.01, 0.05, 32), mat.make.standard({ color: toLinear('#f5f3ee'), roughness: 0.7 }));
  liner.position.y = ch - 0.225;
  cap.add(mesh(geo, capMat), liner);
  const capY = h - (ch - 0.25);
  cap.position.y = capY;
  g.add(cap);
  return {
    group: g, glass, cap, liquid, r, h, size: CULTURE_SIZES[size] ? size : '16x125',
    open: 0, capacity: liquid.volumeAt(liquid.max), radius: ri, height: h,
    anchors: { top: V3(0, h, 0), floor: V3(0, in0, 0) },
    levelY(f) { return worldOf(g, V3(0, in0 + f * (h - 0.1 - in0), 0)).y; },
    setCap(k) { return this.setOpen(k); },   // alias, removed after migration
    setOpen(k) {
      this.open = k = clamp(k);
      const turn = Math.min(1, k / 0.6), lift = smooth(clamp((k - 0.6) / 0.4));
      cap.rotation.y = turn * turns * Math.PI * 2;
      cap.position.set(lift * r * 2.4, capY + turn * pitch * turns + lift * 2.5, 0);
      cap.rotation.z = -lift * 0.35;
      return this;
    },
  };
}

/* ------------------------------------------------------------------ germination tray */

/** Seed-starting tray: a 6 × 4 insert of tapered square cells (4.3 cm pitch, 5 cm deep, drain hole) filled
 *  with potting mix, seated on the rolled rim of a solid drip tray, 28 × 19.5 × 5.5 cm; an optional clear
 *  humidity dome with two slide vents. cols, rows; dome (true). setOpen(0..1) lifts the dome off and back;
 *  open reads it back.
 *  slots[i] is the soil surface of cell i (row-major from -x, -z). anchors.top (insert web centre). */
export function makeGerminationTray(mat, { cols = 6, rows = 4, color = '#cf7f55', dome = true, seed = 3 } = {}) {
  const g = new THREE.Group();
  const P = 4.3, TW = cols * P + 1.6, TD = rows * P + 1.7, H = 5.5, rb = 0.24, t = 0.16, wallTop = H - 2 * rb;
  const trayMat = plasticMat(mat, color);
  g.add(mesh(rrLoft(TW, TD, 1.2, [
    [-0.75, 0.015], [-0.66, 0.06], [-0.6, 0.2], [-0.04, wallTop],
    ...bead(-t / 2 + 0.05, H - rb, rb, -1.35, Math.PI + 1.35, 12),
    [-t, wallTop], [-t, wallTop - 0.01], [-0.6 - t + 0.04, 0.3], [-0.78 - t, 0.24], [-0.78 - t, 0.24],
  ], { start: 'down', end: 'up' }), trayMat));
  // insert: a web with square holes, resting on the rim, and a cell under each hole
  const insertMat = plasticMat(mat, '#d98e66', { roughness: 0.5 });
  const WEB = H + 0.02, webW = TW + 0.1, webD = TD + 0.1, HOLE = 4.0, CD = 4.9;
  const webShape = roundedRectShape(webW, webD, 0.6);
  const cell = (i, j) => [(i - (cols - 1) / 2) * P, (j - (rows - 1) / 2) * P];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const [x, z] = cell(i, j), hs = roundedRectShape(HOLE, HOLE, 0.35);
    hs.curves.forEach((c) => { ['v0', 'v1', 'v2'].forEach((k) => { if (c[k]) { c[k].x += x; c[k].y -= z; } }); });
    webShape.holes.push(hs);
  }
  const webGeo = new THREE.ExtrudeGeometry(webShape, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1, curveSegments: 4 });
  webGeo.rotateX(-Math.PI / 2); webGeo.translate(0, WEB + 0.03, 0);
  g.add(mesh(webGeo, insertMat));
  const half = (s) => (s / 2) * Math.SQRT2;
  const cellGeo = new THREE.LatheGeometry([[half(2.4), WEB - CD + 0.001], [half(2.6), WEB - CD + 0.12], [half(HOLE + 0.06), WEB + 0.06]].map(([a, b]) => new THREE.Vector2(a, b)), 4, Math.PI / 4).toNonIndexed();
  const bottom = new THREE.RingGeometry(0.35, half(2.4), 4, 1, Math.PI / 4); bottom.rotateX(Math.PI / 2); bottom.translate(0, WEB - CD, 0);
  const cellParts = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const [x, z] = cell(i, j);
    const a = cellGeo.clone(); a.deleteAttribute('uv'); a.translate(x, 0, z); cellParts.push(a);
    const b = bottom.toNonIndexed(); b.deleteAttribute('uv'); b.translate(x, 0, z); cellParts.push(b);
  }
  const cellsGeo = merge(cellParts); cellsGeo.computeVertexNormals();
  const cellMesh = mesh(cellsGeo, insertMat.clone()); cellMesh.material.side = THREE.DoubleSide;
  g.add(cellMesh);
  // soil: a mounded, lumpy surface in each cell, 0.6 below the web
  const rnd = seeded(seed), soilY = WEB - 0.6, sw = HOLE - (0.6 / CD) * (HOLE - 2.6) - 0.06, soils = [], slots = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const [x, z] = cell(i, j), ph = [rnd() * 6, rnd() * 6, rnd() * 6];
    const s = sheet(10, 10, (u, v, out) => {
      const a = u * 2 - 1, b = v * 2 - 1, edge = 1 - Math.max(Math.abs(a), Math.abs(b)) ** 6;
      out.set(x + a * sw / 2, soilY + edge * (0.18 * (1 - a * a * 0.5 - b * b * 0.5) + 0.05 * Math.sin(a * 7 + ph[0]) * Math.cos(b * 6 + ph[1]) + 0.03 * Math.sin((a + b) * 11 + ph[2])), z + b * sw / 2);
    }, true);
    s.deleteAttribute('uv'); soils.push(s);
    slots.push(V3(x, soilY + 0.18, z));
  }
  const soil = mesh(merge(soils), mat.make.standard({ color: toLinear('#6b4a33'), roughness: 0.95 }));
  soil.geometry.computeVertexNormals();
  g.add(soil);

  let domeGroup = null;
  if (dome) {
    domeGroup = new THREE.Group();
    const DW = TW + 0.25, DD = TD + 0.25, DH = 7.5;
    const shellGeo = rrLoft(DW, DD, 1.3, [[0.18, 0], [0.22, 0.12], [0.22, 0.45], [0, 0.55], [-0.9, DH - 0.9], [-1.2, DH - 0.35], [-1.6, DH - 0.08], [-2.1, DH]], { end: 'up' });
    const shell = mesh(shellGeo, mat.make.plastic({ opacity: 0.14, edge: 0.35 }), { cast: false });
    shell.renderOrder = 3;
    domeGroup.add(shell);
    for (const sx of [-1, 1]) {
      const vent = mesh(rbox(3.4, 0.16, 1.6, 0.3), mat.make.plastic({ opacity: 0.5, color: '#c9d8e6' }), { cast: false });
      vent.position.set(sx * TW * 0.28, DH + 0.02, 0); vent.renderOrder = 4; domeGroup.add(vent);
      const grip = mesh(rbox(0.5, 0.25, 1.0, 0.1), mat.make.plastic({ opacity: 0.6, color: '#c9d8e6' }), { cast: false });
      grip.position.set(sx * TW * 0.28 + 0.9, DH + 0.15, 0); grip.renderOrder = 4; domeGroup.add(grip);
    }
    domeGroup.position.y = H - 0.45;
    g.add(domeGroup);
  }
  return {
    group: g, slots, dome: domeGroup, open: 0,
    anchors: { top: V3(0, WEB + 0.2, 0) },
    setDome(k) { return this.setOpen(k); },   // alias, removed after migration
    setOpen(k) {
      this.open = clamp(k);
      if (!domeGroup) return this;
      const a = smooth(clamp(k / 0.5)), b = smooth(clamp((k - 0.5) / 0.5));
      domeGroup.position.set(0, H - 0.45 + a * 9 - b * (H - 0.45 + 9 - 0.015), -b * (TD + 2));
      domeGroup.rotation.x = -0.25 * a * (1 - b);
      return this;
    },
  };
}

/* ------------------------------------------------------------------ staining rack */

/** Slide staining rack: two fire-polished glass rods 30 cm long, 4.4 cm apart, resting in notched end
 *  blocks that stand in a white enamel drip tray with a blue rolled rim, 34 × 13 × 2.4 cm. Slides lie
 *  across both rods. slots[i] (8, along x) is where a slide's base centre rests, long axis along z:
 *  rotate a makeSlide a quarter turn about y. setPuddle(k, color): run-off stain on the tray floor.
 *  anchors.top (between the rods, rod tops), floor (tray floor). */
export function makeStainingRack(mat, { color = '#82bdb3', count = 8 } = {}) {
  const g = new THREE.Group();
  const TW = 34, TD = 13, TH = 2.4, rb = 0.17, t = 0.1, F = 0.2;
  const enamel = mat.make.physical({ color: toLinear('#f6f7f6'), roughness: 0.25, clearcoat: 0.8, clearcoatRoughness: 0.15 });
  const prof = [[-0.75, 0.015], [-0.68, 0.05], [-0.62, 0.15], [0, TH], [-t, TH], [-0.62 - t + 0.03, F + 0.05], [-0.78 - t, F], [-0.78 - t, F]];
  g.add(mesh(rrLoft(TW, TD, 1.6, prof, { start: 'down', end: 'up' }), enamel));
  const rimProfile = bead(-t / 2, TH, rb, 0, Math.PI * 2, 16);
  g.add(mesh(rrLoft(TW, TD, 1.6, rimProfile, { nc: 8 }), mat.make.physical({ color: toLinear('#2f5fa8'), roughness: 0.3, clearcoat: 0.8 })));

  // end blocks: a profile in (z, y) with two round notches, extruded across x
  const BH = 5.2, BZ = 3.9, RZ = 2.2, rr = 0.3, nr = 0.32, BX = 1.2;
  const s = new THREE.Shape();
  s.moveTo(-BZ, 0); s.lineTo(BZ, 0); s.lineTo(BZ, BH - 0.4); s.quadraticCurveTo(BZ, BH, BZ - 0.4, BH);
  s.lineTo(RZ + nr, BH); s.absarc(RZ, BH, nr, 0, Math.PI, true);
  s.lineTo(-RZ + nr, BH); s.absarc(-RZ, BH, nr, 0, Math.PI, true);
  s.lineTo(-BZ + 0.4, BH); s.quadraticCurveTo(-BZ, BH, -BZ, BH - 0.4); s.lineTo(-BZ, 0);
  const hole = new THREE.Path(); hole.absellipse(0, BH * 0.45, 1.3, 1.5, 0, Math.PI * 2, true); s.holes.push(hole);
  const blockGeo = new THREE.ExtrudeGeometry(s, { depth: BX - 0.12, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2, curveSegments: 16 });
  blockGeo.translate(0, 0.06, -(BX - 0.12) / 2); blockGeo.rotateY(Math.PI / 2);
  const blockMat = plasticMat(mat, color);
  const BXP = 13.2, yb = F + 0.02;
  for (const sx of [-1, 1]) { const b = mesh(blockGeo, blockMat); b.position.set(sx * BXP, yb, 0); g.add(b); }
  const rodY = yb + 0.06 + BH, L = 30;
  const rodGeo = lathe([[0, -L / 2], [rr * 0.75, -L / 2 + 0.04], [rr, -L / 2 + 0.2], [rr, L / 2 - 0.2], [rr * 0.75, L / 2 - 0.04], [0, L / 2]], 20);
  rodGeo.rotateZ(Math.PI / 2);
  const rodMat = mat.make.glass({ color: '#e6f2f6', opacity: 0.5, edge: 1 });
  for (const sz of [-1, 1]) { const r = mesh(rodGeo, rodMat, { cast: false }); r.position.set(0, rodY + 0.02, sz * RZ); r.renderOrder = 3; g.add(r); }
  const top = rodY + 0.02 + rr;
  const slots = [];
  for (let i = 0; i < count; i++) slots.push(V3((i - (count - 1) / 2) * 3.2, top, 0));

  // run-off pools in an irregular patch under the slides
  const rp = seeded(11), puddleShape = new THREE.Shape();
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * Math.PI * 2, k = 1 + 0.12 * Math.sin(a * 3 + 1) + 0.08 * Math.sin(a * 7 + rp() * 0.3);
    const px = Math.cos(a) * 12 * k, pz = Math.sin(a) * 3.6 * k;
    if (i === 0) puddleShape.moveTo(px, pz); else puddleShape.lineTo(px, pz);
  }
  const pg = new THREE.ShapeGeometry(puddleShape, 1); pg.rotateX(Math.PI / 2);
  const puddle = mesh(pg, live(mat.make.liquid(0x6d4fa3, 0.6)), { cast: false });
  puddle.position.y = F + 0.03; puddle.renderOrder = 1; puddle.visible = false;
  g.add(puddle);
  return {
    group: g, slots, puddle,
    anchors: { top: V3(0, top, 0), floor: V3(0, F, 0) },
    setPuddle(k, color) {
      puddle.visible = k > 0.01;
      if (color !== undefined) paint(g, puddle.material, (m) => m.color.set(color));
      puddle.scale.set(0.25 + 0.75 * k, 1, 0.4 + 0.6 * k);
      paint(g, puddle.material, (m) => { m.opacity = 0.35 + 0.4 * k; });
    },
  };
}

/* ------------------------------------------------------------------ lab notebook */

const HAND = `'Bradley Hand', 'Segoe Print', 'Comic Sans MS', cursive`;

function notebookPage(side, date, n) {
  const CW = 1024, CH = Math.round(CW * 27.9 / 21.6), c = makeCanvas(CW, CH), x = c.getContext('2d'), cm = CW / 21.6, q = cm / 2;
  x.fillStyle = '#fdfcf7'; x.fillRect(0, 0, CW, CH);
  const L = 1.4 * cm, T = 3.0 * cm, R = CW - 1.0 * cm, B = CH - 1.6 * cm;
  x.strokeStyle = 'rgba(80,140,200,0.28)'; x.lineWidth = 1;
  for (let gx = L; gx <= R + 1; gx += q) { x.beginPath(); x.moveTo(gx, T); x.lineTo(gx, B); x.stroke(); }
  for (let gy = T; gy <= B + 1; gy += q) { x.beginPath(); x.moveTo(L, gy); x.lineTo(R, gy); x.stroke(); }
  x.strokeStyle = 'rgba(60,110,170,0.6)'; x.lineWidth = 2; x.strokeRect(L, T, R - L, B - T);
  x.fillStyle = '#3b5f8a'; x.font = `600 ${0.36 * cm}px ${FONT}`; x.textAlign = 'left';
  x.fillText('Title', L, 1.2 * cm); x.fillText('Date', R - 5 * cm, 1.2 * cm);
  x.strokeStyle = '#3b5f8a'; x.lineWidth = 1.5;
  x.beginPath(); x.moveTo(L + 1.2 * cm, 1.25 * cm); x.lineTo(R - 5.6 * cm, 1.25 * cm); x.moveTo(R - 3.9 * cm, 1.25 * cm); x.lineTo(R, 1.25 * cm); x.stroke();
  x.fillText('Witnessed by', L, B + 1.0 * cm); x.fillText('Page ' + n, R - 2.2 * cm, B + 1.0 * cm);
  x.beginPath(); x.moveTo(L + 2.8 * cm, B + 1.05 * cm); x.lineTo(L + 9 * cm, B + 1.05 * cm); x.stroke();
  const INK = '#0f2468', PENCIL = 'rgba(40,40,48,1)';
  // big, heavy script so the entry reads from bench distance: fill, then trace the same glyphs
  const hand = (txt, gx, gy, { size = 1.0, color = INK, rot = -0.008, weight = 700 } = {}) => {
    x.save(); x.translate(L + gx * q, T + gy * q); x.rotate(rot); x.fillStyle = color; x.strokeStyle = color; x.lineWidth = size * cm * 0.09;
    x.font = `${weight} ${size * cm}px ${HAND}`; x.fillText(txt, 0, 0); x.strokeText(txt, 0, 0); x.restore();
  };
  if (side === 'left') {
    hand('Mitosis: onion root tip', 2.6, -3.2, { size: 0.72, rot: -0.004 });
    hand(date, 30.6, -3.2, { size: 0.6, rot: 0 });
    hand('3 fields at 400x', 1, 4.5, { color: PENCIL });
    const rows = [['Stage', 'Cells', '%'], ['Interphase', 142, 79], ['Prophase', 21, 12], ['Metaphase', 6, 3], ['Anaphase', 4, 2], ['Telophase', 7, 4], ['Total', 180, 100]];
    const tx = 1, ty = 7.5, rh = 4, cw = [17, 10, 9];
    x.strokeStyle = INK; x.lineWidth = 4.5;
    const X = (k) => L + (tx + cw.slice(0, k).reduce((u, v) => u + v, 0)) * q;
    x.beginPath();
    for (const r of [0, 1, rows.length - 1, rows.length]) { x.moveTo(X(0), T + (ty + r * rh) * q); x.lineTo(X(3), T + (ty + r * rh) * q + (r % 2 ? 2 : -2)); }
    for (let k = 0; k <= 3; k++) { x.moveTo(X(k), T + ty * q); x.lineTo(X(k) + 2, T + (ty + rows.length * rh) * q); }
    x.stroke();
    rows.forEach((row, r) => row.forEach((v, k) => hand(String(v), tx + cw.slice(0, k).reduce((u, w) => u + w, 0) + 0.8, ty + r * rh + 3, { size: 0.85, rot: -0.01 + 0.006 * ((r + k) % 3) })));
    hand('Interphase is longest!', 1, 41.5);
  } else {
    hand('Fig. 1  root tip, 400x', 1, 3.5);
    // pencil sketch: brick-shaped cells with nuclei, one in metaphase and one in anaphase
    x.strokeStyle = PENCIL; x.lineWidth = 4.5; x.lineCap = 'round';
    const ox = L + 2 * q, oy = T + 6.5 * q, cwid = 7.6 * q, chgt = 5.2 * q, rnd = seeded(7);
    const j = () => (rnd() - 0.5) * 5;
    for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) {
      const px = ox + k * cwid + (r % 2) * cwid * 0.3, py = oy + r * chgt;
      x.beginPath(); x.moveTo(px + j(), py + j()); x.lineTo(px + cwid + j(), py + j()); x.lineTo(px + cwid + j(), py + chgt + j()); x.lineTo(px + j(), py + chgt + j()); x.closePath(); x.stroke();
      const cx = px + cwid / 2, cy = py + chgt / 2;
      if (r === 1 && k === 1) {
        x.beginPath(); for (let m = -3; m <= 3; m++) { x.moveTo(cx - 3 + j() * 0.4, cy + m * 8); x.lineTo(cx + 7 + j() * 0.4, cy + m * 8 + 3); } x.stroke();
      } else if (r === 2 && k === 2) {
        x.beginPath(); for (let m = -2; m <= 2; m++) { x.moveTo(cx - 40, cy + m * 9); x.lineTo(cx - 26, cy + m * 9); x.moveTo(cx + 26, cy + m * 9); x.lineTo(cx + 40, cy + m * 9); } x.stroke();
      } else {
        x.beginPath(); x.ellipse(cx + j(), cy + j(), 18, 14, rnd(), 0, Math.PI * 2); x.stroke();
        x.fillStyle = 'rgba(52,52,60,0.4)'; x.fill();
      }
    }
    const lab = (txt, fx, fy, gx, gy) => {
      x.beginPath(); x.moveTo(fx, fy); x.lineTo(L + gx * q + 20, T + gy * q - 26); x.stroke();
      hand(txt, gx, gy, { color: PENCIL, size: 0.8, rot: 0 });
    };
    lab('nucleus', ox + 0.5 * cwid, oy + 0.5 * chgt + 14, 1, 26);
    lab('metaphase', ox + 1.8 * cwid, oy + 1.5 * chgt + 24, 11, 26);
    lab('anaphase', ox + 2.9 * cwid + 36, oy + 2.5 * chgt + 18, 24, 26);
    hand('Dividing cells sit', 1, 35);
    hand('behind the root cap.', 1, 39.5);
  }
  return canvasTex(c);
}

/** Open lab notebook, letter pages (21.6 × 27.9 cm) in a sewn hardcover, 45 cm across open: grid ruled
 *  5 mm, a printed header and witness line, a handwritten dated entry with a data table (left) and a
 *  pencil sketch of root tip cells (right). The page blocks curve down into the gutter. date: the entry's
 *  date. pen: a ballpoint beside it (+x). anchors.top (the spread centre), left, right (page centres). */
export function makeLabNotebook(mat, { color = '#c0645a', date = '26 Nov 2026', pen = false, page = 24 } = {}) {
  const g = new THREE.Group();
  const PW = 21.6, PH = 27.9, CT = 0.28, BT = 0.85, GAP = 0.35, y0 = 0.015;
  const cloth = mat.make.physical({ color: toLinear(color), roughness: 0.75, clearcoat: 0.08 });
  for (const sx of [-1, 1]) {
    const board = mesh(rbox(PW + 0.6, CT, PH + 0.7, 0.12), cloth);
    board.position.set(sx * (GAP + (PW + 0.6) / 2), y0, 0); g.add(board);
  }
  const spine = mesh(new THREE.BoxGeometry(2 * GAP + 0.3, CT * 0.6, PH + 0.66), cloth); spine.position.y = y0 + CT * 0.3; g.add(spine);
  const base = y0 + CT;
  const hAt = (s) => base + BT * (1 - Math.exp(-s / 1.5)) + 0.18 * Math.sin(Math.PI * Math.min(1, s / PW)) * 0.6;
  const edge = mat.make.standard({ color: toLinear('#f3eedf'), roughness: 0.9 });
  const pages = [];
  for (const side of ['left', 'right']) {
    const sx = side === 'left' ? -1 : 1;
    // the block: its top runs 0.03 under the page sheet
    const s = new THREE.Shape(); const N = 32;
    s.moveTo(0, base - 0.02);
    for (let i = 0; i <= N; i++) { const u = i / N, sd = 0.05 + u * PW; s.lineTo(sd, hAt(sd) - 0.03); }
    s.lineTo(PW + 0.05, base - 0.02); s.lineTo(0, base - 0.02);
    const bg = new THREE.ExtrudeGeometry(s, { depth: PH, bevelEnabled: false, curveSegments: 2 });
    bg.translate(0, 0, -PH / 2);
    if (sx < 0) bg.scale(-1, 1, 1);
    // mirroring reverses the winding, so the left block draws both sides
    const block = mesh(bg, sx < 0 ? mat.make.standard({ color: toLinear('#f3eedf'), roughness: 0.9, side: THREE.DoubleSide }) : edge);
    g.add(block);
    const tex = notebookPage(side, date, page + (sx > 0 ? 1 : 0));
    const geo = sheet(40, 2, (u, v, out) => {
      const sd = sx < 0 ? (1 - u) * PW + 0.05 : u * PW + 0.05;
      out.set(sx * sd, hAt(sd), -PH / 2 + (1 - v) * PH);
    });
    const pm = mesh(geo, mat.make.standard({ map: tex, roughness: 0.85 }), { cast: false });
    pm.userData.noSketch = true;
    g.add(pm); pages.push(pm);
  }
  let penProp = null;
  if (pen) {
    const pg = new THREE.Group();
    const barrel = mesh(lathe([[0, 0], [0.06, 0.05], [0.12, 0.25], [0.3, 1.4], [0.42, 2.6], [0.42, 12.4], [0.38, 13.2], [0.2, 13.6], [0, 13.7]], 28), mat.make.physical({ color: toLinear('#3d6fb6'), roughness: 0.3, clearcoat: 0.7 }));
    const grip = mesh(lathe([[0.36, 1.3], [0.45, 1.6], [0.45, 3.6], [0.43, 3.8]], 28), mat.rubber);
    const tip = mesh(new THREE.ConeGeometry(0.1, 0.35, 12), mat.chrome); tip.position.y = 0.05; tip.rotation.x = Math.PI;
    const clip = mesh(rbox(0.22, 4.8, 0.12, 0.05), mat.chrome); clip.position.set(0, 8.4, 0.5);
    pg.add(barrel, grip, tip, clip);
    pg.rotation.set(-Math.PI / 2, 0, 0.18 - Math.PI);
    pg.position.set(PW + GAP + 3.2, 0.44, 5);
    g.add(pg); penProp = pg;
  }
  return {
    group: g, pages, pen: penProp,
    anchors: { top: V3(0, base, 0), left: V3(-PW / 2, hAt(PW / 2), 0), right: V3(PW / 2, hAt(PW / 2), 0) },
  };
}
