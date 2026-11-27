/* Multiwell plates: clear polystyrene well plates on the standard 127.8 × 85.5 mm footprint, and a
 * white porcelain spot plate. Origin at the centre of the base; row A at −z, column 1 at −x. */
import * as THREE from 'three';
import { V2, V3, clamp } from '../core/math.js';
import { mesh, lathe, roundedRectShape } from '../core/geometry.js';
import { makeLiquid } from '../core/liquid.js';
import { FONT, makeCanvas, canvasTex } from '../core/canvas.js';
import { toLinear } from '../materials.js';
import { live, paint } from './shapes.js';

const hexOf = (c) => (typeof c === 'string' ? toLinear(c) : c);

// rows × cols, pitch, well radius at the rim, well depth, plate height (cm), from the standard formats
export const PLATE_FORMATS = {
  6: { rows: 2, cols: 3, pitch: 3.9, r: 1.74, depth: 1.74, H: 2.0, ml: 16.8 },
  24: { rows: 4, cols: 6, pitch: 1.93, r: 0.78, depth: 1.74, H: 2.0, ml: 3.4 },
  96: { rows: 8, cols: 12, pitch: 0.9, r: 0.348, depth: 1.09, H: 1.44, ml: 0.36 },
};
const PW = 12.78, PD = 8.55;

/** Footprint outline with the orientation corner chamfered at A1 (shape y becomes −z). */
function footprint(w, d, r, chamfer) {
  const s = roundedRectShape(w, d, r);
  if (!chamfer) return s;
  const x = -w / 2, y = d / 2, c = new THREE.Shape();
  c.moveTo(x + r, -y); c.lineTo(-x - r, -y); c.quadraticCurveTo(-x, -y, -x, -y + r);
  c.lineTo(-x, y - r); c.quadraticCurveTo(-x, y, -x - r, y);
  c.lineTo(x + chamfer, y); c.lineTo(x, y - chamfer);
  c.lineTo(x, -y + r); c.quadraticCurveTo(x, -y, x + r, -y);
  return c;
}

/** Well plate, 6, 24 or 96 wells, in clear polystyrene with row letters and column numbers moulded
 *  on the rim. wells[i] = the top centre of well i (A1, A2 … row by row, local). setWell(i,
 *  { color, level }) fills a well, level 0..1 of its depth (picked hex or a number); setOpen(0..1):
 *  0 lid seated … 1 off, lifting in between; open reads it. capacity, radius, height are one
 *  well's (mL, its rim radius, the plate's rim height). All wells share one instanced draw, so 96 is cheap.
 *  `liquid` is the wells' instanced mesh, not a core/liquid.js liquid: fill with setWell. */
export function makeWellPlate(mat, { wells: n = 96, lid: lidOn = false } = {}) {
  const F = PLATE_FORMATS[n] ?? PLATE_FORMATS[96], { rows, cols, pitch, r, depth, H } = F, N = rows * cols;
  const Y0 = 0.015, g = new THREE.Group();
  const plastic = mat.make.plastic({ color: '#e4edf5', opacity: 0.2 }), deckMat = mat.make.plastic({ color: '#dfe9f2', opacity: 0.5 });
  const wellMat = mat.make.plastic({ color: '#e4edf5', opacity: 0.12, edge: 0.3, envMapIntensity: 0.5 });
  // skirt wall and top deck with the wells bored through it
  const outer = footprint(PW, PD, 0.35, 0.45);
  const ring = footprint(PW, PD, 0.35, 0.45); ring.holes.push(footprint(PW - 0.24, PD - 0.24, 0.25, 0.36));
  const skirt = mesh(new THREE.ExtrudeGeometry(ring, { depth: H - 0.14, bevelEnabled: false }), plastic, { cast: false });
  skirt.geometry.rotateX(-Math.PI / 2); skirt.position.y = Y0; skirt.renderOrder = 3;
  const wells = [];
  for (let i = 0; i < rows; i++) for (let k = 0; k < cols; k++) wells.push(V3((k - (cols - 1) / 2) * pitch, H, (i - (rows - 1) / 2) * pitch));
  outer.holes = wells.map((p) => { const h = new THREE.Path(); h.absarc(p.x, -p.z, r, 0, Math.PI * 2, true); return h; });
  const deck = mesh(new THREE.ExtrudeGeometry(outer, { depth: 0.12, bevelEnabled: false, curveSegments: n === 96 ? 12 : 24 }), deckMat, { cast: false });
  deck.geometry.rotateX(-Math.PI / 2); deck.position.y = H - 0.12; deck.renderOrder = 3;
  // foot flange: a ring only, since a solid footprint at order 4 would paint over every liquid above it
  const foot = footprint(PW + 0.1, PD + 0.1, 0.38, 0.48); foot.holes.push(footprint(PW - 0.24, PD - 0.24, 0.25, 0.36));
  const flange = mesh(new THREE.ExtrudeGeometry(foot, { depth: 0.18, bevelEnabled: false }), mat.glassEdge, { cast: false });
  flange.geometry.rotateX(-Math.PI / 2); flange.position.y = Y0; flange.renderOrder = 4;
  g.add(skirt, deck, flange);
  // wells: walls, floors and rims, one instanced mesh each
  const seg = n === 96 ? 20 : 40, m4 = new THREE.Matrix4();
  const inst = (geo, m, order) => { const im = new THREE.InstancedMesh(geo, m, N); im.renderOrder = order; im.frustumCulled = false; wells.forEach((p, i) => im.setMatrixAt(i, m4.makeTranslation(p.x, 0, p.z))); g.add(im); return im; };
  const wallGeo = new THREE.CylinderGeometry(r, r * 0.96, depth, seg, 1, true); wallGeo.translate(0, H - depth / 2, 0);
  const floorGeo = new THREE.CircleGeometry(r * 0.96, seg); floorGeo.rotateX(-Math.PI / 2); floorGeo.translate(0, H - depth, 0);
  const rimGeo = new THREE.TorusGeometry(r, Math.max(0.025, r * 0.05), 6, seg); rimGeo.rotateX(Math.PI / 2); rimGeo.translate(0, H, 0);
  inst(wallGeo, wellMat, 3); inst(floorGeo, wellMat, 3); inst(rimGeo, mat.glassEdge, 4);
  // liquid: an open unit cylinder per well scaled to its level, capped by a concave meniscus disc.
  // Drawn after the plastic (order 3.5) so the near walls and skirt don't wash the colour out.
  const liqGeo = new THREE.CylinderGeometry(1, 0.96, 1, seg, 1, true); liqGeo.translate(0, 0.5, 0);
  const menGeo = lathe([[0, -0.03], [0.55, -0.027], [0.82, -0.015], [0.94, 0.008], [1, 0.035]], seg);
  const liqMat = (o) => mat.make.liquid(0xffffff, 0.88, Object.assign({ roughness: 0.2, envMapIntensity: 0.35 }, o));
  const liquid = new THREE.InstancedMesh(liqGeo, liqMat({ side: THREE.DoubleSide }), N);
  const meniscus = new THREE.InstancedMesh(menGeo, liqMat({ opacity: 0.94, roughness: 0.08, clearcoat: 1, envMapIntensity: 0.8 }), N);
  const col = new THREE.Color(), Z = m4.clone().makeScale(0, 0, 0);
  for (const im of [liquid, meniscus]) {
    im.renderOrder = 3.5; im.frustumCulled = false;
    for (let i = 0; i < N; i++) { im.setMatrixAt(i, Z); im.setColorAt(i, col.setHex(0xffffff)); }
    g.add(im);
  }
  // moulded labels: letters down the left margin, numbers across the back
  const ppc = 80, c = makeCanvas(Math.round(PW * ppc), Math.round(PD * ppc)), x = c.getContext('2d');
  const left = (PW - (cols - 1) * pitch) / 2 - r, back = (PD - (rows - 1) * pitch) / 2 - r;
  const fs = Math.min(0.5, left * 0.55, back * 0.7, pitch * 0.55) * ppc;
  x.font = `700 ${fs}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
  const glyph = (s, cx, cy) => { x.fillStyle = 'rgba(60,80,100,0.55)'; x.fillText(s, cx + 1.5, cy + 1.5); x.fillStyle = 'rgba(255,255,255,0.9)'; x.fillText(s, cx, cy); };
  wells.slice(0, cols).forEach((p, k) => glyph(String(k + 1), (p.x + PW / 2) * ppc, back * 0.5 * ppc));
  for (let i = 0; i < rows; i++) glyph('ABCDEFGH'[i], left * 0.5 * ppc, (wells[i * cols].z + PD / 2) * ppc);
  const labels = mesh(new THREE.PlaneGeometry(PW, PD), mat.make.standard({ map: canvasTex(c), transparent: true, depthWrite: false, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2 }), { cast: false });
  labels.rotation.x = -Math.PI / 2; labels.position.y = H + 0.004; labels.renderOrder = 5; labels.userData.noSketch = true;
  g.add(labels);
  // lid: top and skirt, with a condensation ring over each well
  const lid = new THREE.Group();
  const lidRing = roundedRectShape(PW + 0.3, PD + 0.3, 0.45); lidRing.holes.push(roundedRectShape(PW + 0.06, PD + 0.06, 0.38));
  const lidWall = mesh(new THREE.ExtrudeGeometry(lidRing, { depth: 0.85, bevelEnabled: false }), plastic, { cast: false });
  lidWall.geometry.rotateX(-Math.PI / 2); lidWall.position.y = H - 0.6; lidWall.renderOrder = 3;
  const lidTop = mesh(new THREE.ExtrudeGeometry(roundedRectShape(PW + 0.3, PD + 0.3, 0.45), { depth: 0.1, bevelEnabled: false }), plastic, { cast: false });
  lidTop.geometry.rotateX(-Math.PI / 2); lidTop.position.y = H + 0.25; lidTop.renderOrder = 3;
  lid.add(lidWall, lidTop);
  const cr = new THREE.InstancedMesh(new THREE.TorusGeometry(r + 0.06, 0.03, 4, seg).rotateX(Math.PI / 2).translate(0, H + 0.23, 0), mat.glassEdge, N);
  cr.renderOrder = 4; cr.frustumCulled = false;
  wells.forEach((p, i) => cr.setMatrixAt(i, m4.makeTranslation(p.x, 0, p.z)));
  lid.add(cr);
  const fill = new Array(N).fill(null);
  const api = {
    group: g, lid, liquid, meniscus, wells, format: F, wellR: r, wellDepth: depth, floorY: H - depth,
    capacity: F.ml, radius: r, height: H, open: 1,
    anchors: { top: V3(0, H + 0.35, 0), floor: V3(0, H - depth, 0) },
    /** Well index from a name like 'B7'. */
    index: (name) => ('ABCDEFGH'.indexOf(name[0].toUpperCase())) * cols + (parseInt(name.slice(1), 10) - 1),
    setWell(i, { color, level } = {}) {
      const f = (fill[i] = Object.assign(fill[i] || { color: 0x9fc7e8, level: 0 }, color != null && { color }, level != null && { level }));
      const h = clamp(f.level) * (depth - 0.03), p = wells[i];
      const rr = r * 0.96 - 0.02, on = h > 0.001, y0 = H - depth + 0.01;
      liquid.setMatrixAt(i, on ? m4.makeScale(rr, h, rr).setPosition(p.x, y0, p.z) : Z);
      meniscus.setMatrixAt(i, on ? m4.makeScale(rr, Math.min(1, h / 0.06), rr).setPosition(p.x, y0 + h, p.z) : Z);
      col.setHex(hexOf(f.color));
      for (const im of [liquid, meniscus]) { im.setColorAt(i, col); im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
    },
    setOpen(k) {
      api.open = k = clamp(k);
      if (k < 0.99) g.add(lid); else g.remove(lid);
      lid.position.y = k * 4;
      return api;
    },
    setLid(k) { return api.setOpen(1 - clamp(k)); }, // alias, removed after migration
  };
  api.setOpen(lidOn ? 0 : 1);
  return api;
}

/** Glazed white porcelain spot plate, 10.4 × 7.9 cm, 12 depressions in 3 rows of 4. spots[i] =
 *  the bottom of depression i (row by row from the back left). setSpot(i, { color, amount }) pools
 *  a reagent in it, amount 0..1 of the depression's depth (picked hex or a number). capacity and
 *  radius are one depression's (mL to the top of its bowl, rim radius). */
export function makeSpotPlate(mat, { rows = 3, cols = 4 } = {}) {
  const W = 10.4, D = 7.9, H = 1.4, B = 0.22, R = 0.8, DEP = 0.6, P = 2.4, Y0 = 0.015;
  // the hole's bevel rounds the lip from R + B down to R; the bowl hangs from there
  const D2 = DEP - B, RS = (R * R + D2 * D2) / (2 * D2), AL = Math.asin(R / RS);
  const g = new THREE.Group();
  const glaze = mat.make.physical({ color: toLinear('#f7f7f4'), roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08, side: THREE.DoubleSide });
  const spots = [];
  for (let i = 0; i < rows; i++) for (let k = 0; k < cols; k++) spots.push(V3((k - (cols - 1) / 2) * P, H - DEP, (i - (rows - 1) / 2) * P));
  const shape = roundedRectShape(W - 2 * B, D - 2 * B, 0.7);
  shape.holes = spots.map((p) => { const h = new THREE.Path(); h.absarc(p.x, -p.z, R + B, 0, Math.PI * 2, true); return h; });
  const body = mesh(new THREE.ExtrudeGeometry(shape, { depth: H - 2 * B, bevelEnabled: true, bevelThickness: B, bevelSize: B, bevelSegments: 4, curveSegments: 24 }), glaze);
  body.geometry.rotateX(-Math.PI / 2); body.position.y = Y0 + B;
  g.add(body);
  const bowlGeo = new THREE.SphereGeometry(RS, 40, 10, 0, Math.PI * 2, Math.PI - AL, AL);
  const discGeo = new THREE.SphereGeometry(1, 32, 4, 0, Math.PI * 2, 0, Math.PI / 2);
  const pools = spots.map((p) => {
    const bowl = mesh(bowlGeo, glaze, { cast: false });
    bowl.position.set(p.x, p.y + RS, p.z);
    const m = live(mat.make.liquid(0x9fc7e8, 0.88, { roughness: 0.04, clearcoat: 1 }));
    const pool = mesh(discGeo, m, { cast: false });
    pool.position.set(p.x, p.y, p.z); pool.renderOrder = 1; pool.visible = false;
    g.add(bowl, pool);
    return { pool, m };
  });
  return {
    group: g, spots, anchors: { top: V3(0, H, 0), floor: V3(0, H - DEP, 0) },
    capacity: +(Math.PI * D2 * D2 * (3 * RS - D2) / 3).toFixed(2), radius: R, height: H,
    setSpot(i, { color, amount } = {}) {
      const s = pools[i];
      if (color != null) { const c = hexOf(color); paint(g, s.m, (m) => m.color.setHex(c)); }
      if (amount != null) {
        const h = clamp(amount) * D2 * 0.95, rr = Math.sqrt(Math.max(0, RS * RS - (RS - h) ** 2));
        s.pool.visible = h > 0.01;
        s.pool.position.y = spots[i].y + h; s.pool.scale.set(Math.max(1e-3, rr), 0.04 + 0.05 * clamp(amount), Math.max(1e-3, rr));
      }
    },
  };
}

// 0.2 mL thin-walled PCR tube, [r, y] cm from the tip: a 1.15 cm cone into a short barrel, rim at 2.02
const PCR_OUT = [[0, 0], [0.04, 0.008], [0.075, 0.05], [0.27, 1.15], [0.285, 1.25], [0.29, 1.95], [0.335, 1.95], [0.335, 2.02], [0.262, 2.02], [0.262, 1.97]];
const PCR_IN = [[0.03, 0.03], [0.055, 0.07], [0.25, 1.16], [0.262, 1.26], [0.262, 1.97]];
const PCR_RIM = 2.02, PCR_PITCH = 0.9, PCR_HX = -0.43;

/** Cap profile from the plug's bottom up over the rim to the top centre; dome raises the middle. */
function pcrCap(dome) {
  const top = dome
    ? [[0.3, 0.1], [0.255, 0.1], [0.24, 0.16], [0.18, 0.215], [0.1, 0.24], [0, 0.247]]
    : [[0.31, 0.1], [0, 0.1]];
  return lathe([[0, -0.24], [0.2, -0.24], [0.252, -0.22], [0.258, 0], [0.335, 0], [0.335, 0.08], ...top], 28);
}

/** 0.2 mL thin-walled PCR tube in natural translucent polypropylene, origin at the tip, its cap on
 *  a hinge strap toward −x. strip: 8 makes a strip of tubes along +z at the 9 mm plate pitch with a
 *  joined cap strip, origin at tube 1's tip, so seating it on a 96-well slot fills that column.
 *  capShape: 'flat' or 'dome'; color tints tube and cap (a coloured tube); capColor the cap alone.
 *  setOpen(0..1): 0 closed … 1 flipped open; open reads it. setVolume(µL, i) fills tube i (all when i is omitted),
 *  0 to 200 µL. liquids[i] are core/liquid.js liquids; tips[i], tops[i] are each tube's tip and rim
 *  centre (local); anchors top, floor, tip are tube 1's. */
export function makePcrTube(mat, { strip = 1, cap, capShape = cap ?? 'flat', color = '#eef0e8', capColor = color, liquidColor = 0xcfe6ff } = {}) { // cap: alias, removed after migration
  const n = Math.max(1, Math.round(strip)), g = new THREE.Group();
  const shell = mat.make.plastic({ color, opacity: 0.55, roughness: 0.3, edge: 0.75 });
  const capMat = mat.make.physical({ color: hexOf(capColor), roughness: 0.42, clearcoat: 0.3, transparent: true, opacity: 0.88 });
  const bodyGeo = lathe(PCR_OUT, 32), capGeo = pcrCap(capShape === 'dome');
  const tips = [], tops = [], liquids = [];
  // cap strip: one hinge along −x; each cap sits over its tube when closed
  const pivot = new THREE.Group(); pivot.position.set(PCR_HX, PCR_RIM + 0.03, 0); g.add(pivot);
  const strap = new THREE.BoxGeometry(0.16, 0.035, 0.18);
  for (let i = 0; i < n; i++) {
    const z = i * PCR_PITCH, t = new THREE.Group(); t.position.z = z; g.add(t);
    const body = mesh(bodyGeo, shell, { cast: false }); body.renderOrder = 3; t.add(body);
    liquids.push(makeLiquid(mat, t, { wall: PCR_IN, inset: 0, segments: 24, color: liquidColor, opacity: 0.6, matOpts: { roughness: 0.2, clearcoat: 0.5 } }));
    tips.push(V3(0, 0, z)); tops.push(V3(0, PCR_RIM, z));
    const c = mesh(capGeo, capMat); c.position.set(-PCR_HX, -0.03, z); c.renderOrder = 3; pivot.add(c);
    // strap: a tab off the rim and a tab off the cap, meeting at the hinge line
    const a = mesh(strap, shell, { cast: false }); a.rotation.y = Math.PI / 2; a.position.set(PCR_HX + 0.05, PCR_RIM + 0.015, z); a.renderOrder = 3; g.add(a);
    const b = mesh(strap, capMat); b.rotation.y = Math.PI / 2; b.position.set(0.05, 0.02, z); pivot.add(b);
    if (i > 0) {
      // moulded bridges between neighbouring rims and caps
      const len = PCR_PITCH - 0.62;
      const br = mesh(new THREE.BoxGeometry(0.1, 0.05, len), shell, { cast: false }); br.position.set(0, PCR_RIM - 0.03, z - PCR_PITCH / 2); br.renderOrder = 3; t.parent.add(br);
      const web = mesh(new THREE.BoxGeometry(0.12, 0.06, len), capMat); web.position.set(-PCR_HX, 0.03, z - PCR_PITCH / 2); pivot.add(web);
    }
  }
  const api = {
    group: g, capPivot: pivot, liquids, liquid: liquids[0], tips, tops, pitch: PCR_PITCH,
    capacity: 0.2, height: PCR_RIM, open: 0,
    get h() { return this.height; }, // alias, removed after migration
    anchors: { top: V3(0, PCR_RIM, 0), floor: V3(0, 0.03, 0), tip: V3(0, 0, 0) },
    setOpen(k) { this.open = clamp(k); pivot.rotation.z = 2.3 * this.open; return this; },
    get capOpen() { return this.open; }, // alias, removed after migration
    setCap(k) { return this.setOpen(k); }, // alias, removed after migration
    setVolume(uL, i) { (i == null ? liquids : [liquids[i]]).forEach((l) => l.setVolume(clamp(uL, 0, 200) / 1000)); },
  };
  api.setOpen(0);
  return api;
}
