/* Room fittings: a lab sink counter, a benchtop gas tap, an undercounter lab fridge, and a
 * wall hook with a lab coat or an apron.
 *
 *   const s = makeSink(mat);  s.setTap(0.6);  beaker.group.position.copy(s.anchors.floor);
 *   const gt = makeGasTap(mat);  gt.setOpen(1);  hose end at gt.anchors.barb
 *   const f = makeFridge(mat);  f.setOpen(1);  bottle.group.position.copy(f.slots[0]);
 *   const h = makeCoatHook(mat, { kind: 'apron' });
 *
 * Origins: the sink's counter top (y = 0, like makeBench, so it butts against one), the hook's
 * crook (things hang below it, the wall is behind at z = -6), centre of the base for the rest.
 * Everything faces +z. */
import * as THREE from 'three';
import { V3, clamp, lerp } from '../core/math.js';
import { makeCanvas, canvasTex, FONT, roundRect } from '../core/canvas.js';
import { mesh, rbox, lathe, roundedRectShape } from '../core/geometry.js';
import { toLinear } from '../materials.js';
import { LIGHT, DECAY } from '../core/three-compat.js';
import { live, paint, sheet, curve, ss } from './shapes.js';
import { MONO, screen, ticker } from './instruments.js';
import { makeStream } from './effects.js';

/** Polished chrome. The soft studio room gives a metal no contrast, so it reflects the glass
 *  environment instead (dark room, bright strips): dark and bright bands read as metal. */
const brightChrome = (mat) => mat.make.standard({ color: toLinear('#c4cad2'), metalness: 0.92, roughness: 0.2, envMap: mat.glass.envMap, envMapIntensity: 1.25 });
const place = (m, x, y, z) => { m.position.set(x, y, z); return m; };
const tube = (pts, r, m, seg = 64, rs = 14) => mesh(new THREE.TubeGeometry(curve(pts), seg, r, rs, false), m);
const ball = (r, m) => mesh(new THREE.SphereGeometry(r, 18, 12), m);

/** A flat rounded-rect slab w × d with a rounded-rect hole, t thick, top at y = 0. */
function holedSlab(w, d, hw, hd, hr, hz, t, b = 0.25) {
  const s = roundedRectShape(w - 2 * b, d - 2 * b, 0.8);
  // the shape's y is -z once rotated, so a hole at z = hz sits at y = -hz
  const h = roundedRectShape(hw + 2 * b, hd + 2 * b, hr + b).getPoints(24).map((p) => new THREE.Vector2(p.x, p.y - hz));
  s.holes.push(new THREE.Path(h.reverse()));
  const geo = new THREE.ExtrudeGeometry(s, { depth: t - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 12 });
  geo.rotateX(-Math.PI / 2); geo.translate(0, -t + b, 0); geo.computeVertexNormals();
  return geo;
}

/** A tall rounded-rect ring (walls of a basin) from y0 to y1. */
function ringWalls(w, d, r, th, y0, y1) {
  const s = roundedRectShape(w + 2 * th, d + 2 * th, r + th);
  s.holes.push(new THREE.Path(roundedRectShape(w, d, r).getPoints(24).reverse()));
  const geo = new THREE.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false, curveSegments: 12 });
  geo.rotateX(-Math.PI / 2); geo.translate(0, y0, 0); geo.computeVertexNormals();
  return geo;
}

/** Lab sink section, 61 × 76 cm (the bench's depth), counter top at y = 0: an epoxy-resin worktop
 *  and backsplash, a moulded basin 40 × 36 × 25 cm with a drain cup, a deck-mounted gooseneck
 *  with a serrated hose tip, two wrist-blade valves (hot red, cold blue) and a cabinet below.
 *  steel: true for a stainless basin.
 *  setTap(0..1, side = 'cold')   turns that blade a quarter turn; water runs while either is open
 *  anchors.spout (outlet), basin (centre of the opening), floor (basin floor), drain */
export function makeSink(mat, { w = 61, d = 76, steel = false, color = toLinear('#34404c') } = {}) {
  const g = new THREE.Group(), T = 3, BW = 40, BD = 36, BR = 3.5, BH = 25, BZ = 4, TH = 1.6;
  const epoxy = mat.make.physical({ color, roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.3 });
  const basinM = steel ? mat.make.standard({ color: toLinear('#cdd3da'), metalness: 0.85, roughness: 0.28, side: THREE.DoubleSide })
    : mat.make.physical({ color, roughness: 0.42, clearcoat: 0.4, side: THREE.DoubleSide });
  const top = mesh(holedSlab(w, d, BW, BD, BR, BZ, T), epoxy, { cast: false }); g.add(top);
  const splash = mesh(rbox(w - 0.08, 12, TH, 0.5), epoxy); splash.position.set(0, -0.5, -d / 2 + TH / 2 + 0.04); g.add(splash);

  // basin: walls hang under the cut-out, the floor overlaps their foot
  const Y0 = -T - BH;
  const walls = mesh(ringWalls(BW, BD, BR, 1.2, Y0 + 0.5, -T - 0.02), basinM, { cast: false }); walls.position.z = BZ; g.add(walls);
  const floorG = new THREE.ExtrudeGeometry(roundedRectShape(BW + 2.4, BD + 2.4, BR + 1.2), { depth: 1.2, bevelEnabled: false });
  floorG.rotateX(-Math.PI / 2);
  const floor = mesh(floorG, basinM, { cast: false }); floor.position.set(0, Y0 - 0.6, BZ); g.add(floor);
  const FY = Y0 + 0.6;

  // drain cup: a steel flange and a perforated polypropylene cup sitting in it
  const DZ = BZ - 6;
  const flange = mesh(lathe([[2.4, 0], [4.4, 0], [4.6, 0.12], [4.3, 0.3], [2.6, 0.3], [2.4, 0.1]], 40), mat.make.standard({ color: toLinear('#c3c9d0'), metalness: 0.85, roughness: 0.3 }));
  flange.position.set(0, FY + 0.01, DZ); g.add(flange);
  const pc = makeCanvas(256, 256), px = pc.getContext('2d');
  px.fillStyle = '#56606b'; px.beginPath(); px.arc(128, 128, 128, 0, 7); px.fill();
  px.fillStyle = '#14181d';
  for (let r = 22; r < 118; r += 22) for (let a = 0, n = Math.round(r / 5); a < n; a++) { px.beginPath(); px.arc(128 + Math.cos(a / n * 6.283) * r, 128 + Math.sin(a / n * 6.283) * r, 4.5, 0, 7); px.fill(); }
  const cup = mesh(lathe([[0, 0.55], [1.8, 0.55], [2.3, 0.45], [2.55, 0.2], [2.5, 0.05]], 40), mat.make.standard({ color: toLinear('#56606b'), roughness: 0.6 }));
  cup.position.set(0, FY + 0.01, DZ); g.add(cup);
  const holes = mesh(new THREE.CircleGeometry(1.85, 40), mat.make.standard({ map: canvasTex(pc), roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }), { cast: false });
  holes.rotation.x = -Math.PI / 2; holes.position.set(0, FY + 0.575, DZ); holes.userData.noSketch = true; g.add(holes);

  // cabinet below: open-topped, so the basin reads from above
  const cabM = mat.make.standard({ color: 0xd3dae1, roughness: 0.7 }), CY = -T - 0.04, CB = -45;
  const panel = (pw, ph, pd, x, y, z) => { const p = mesh(new THREE.BoxGeometry(pw, ph, pd), cabM, { cast: false }); p.position.set(x, y, z); g.add(p); };
  const CH = CY - CB, ZFr = d / 2 - 3.5;
  panel(w - 6, CH, 1.6, 0, CB + CH / 2, ZFr - 0.8);
  panel(1.6, CH, d - 8, -(w - 6) / 2 + 0.8, CB + CH / 2, -0.5);
  panel(1.6, CH, d - 8, (w - 6) / 2 - 0.8, CB + CH / 2, -0.5);
  panel(w - 9.2, CH, 1.6, 0, CB + CH / 2, -d / 2 + 4);
  const seam = mesh(new THREE.BoxGeometry(0.25, CH - 2, 0.2), mat.make.standard({ color: 0xc2c9d1 }), { cast: false }); seam.position.set(0, CB + CH / 2, ZFr + 0.05); g.add(seam);
  for (const s of [-1, 1]) { const hd = mesh(rbox(0.9, 9, 0.9, 0.3), mat.steel); hd.position.set(s * 3, -18, ZFr + 0.3); g.add(hd); }

  // faucet
  const chrome = brightChrome(mat);
  const FZ = -d / 2 + TH + 5, RISE = 26, OUT = 0;
  const arcR = (OUT - FZ) / 2, arcZ = FZ + arcR;
  g.add(place(mesh(lathe([[0, 0], [3.2, 0], [3.2, 0.35], [2.7, 1.0], [1.5, 1.5], [1.15, 2.4], [1.15, 3]], 40), chrome), 0, 0.02, FZ));
  const path = [];
  for (let i = 0; i <= 4; i++) path.push([0, 2 + (RISE - 2) * i / 4, FZ]);
  for (let i = 1; i <= 24; i++) { const a = Math.PI - (i / 24) * Math.PI; path.push([0, RISE + Math.sin(a) * arcR, arcZ + Math.cos(a) * arcR]); }
  path.push([0, RISE - 2.5, OUT]);
  g.add(tube(path, 0.85, chrome, 160));
  const tipY = RISE - 2.5;
  // serrated hose tip: three barbs
  const tipPts = [[0.85, 0], [0.75, -0.4], [0.62, -0.5]];
  for (let k = 0; k < 3; k++) { const y = -0.5 - k * 0.7; tipPts.push([0.72, y], [0.5, y - 0.65]); }
  tipPts.push([0.4, -2.8], [0.25, -2.8]);
  const tip = mesh(lathe(tipPts.reverse(), 28), chrome);
  tip.position.set(0, tipY, OUT); g.add(tip);
  const spout = V3(0, tipY - 2.8, OUT);

  // valves: chrome bodies with wrist blades and colour indices
  const blades = {};
  const bladeShape = new THREE.Shape();
  bladeShape.absarc(0, 0, 1.4, Math.PI * 0.5, Math.PI * 1.5, false);
  bladeShape.lineTo(0, -1.4); bladeShape.bezierCurveTo(4, -1.1, 8, -0.8, 10, -0.8);
  bladeShape.absarc(10, 0, 0.8, -Math.PI / 2, Math.PI / 2, false);
  bladeShape.bezierCurveTo(8, 0.8, 4, 1.1, 0, 1.4);
  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.4, bevelEnabled: true, bevelThickness: 0.15, bevelSize: 0.15, bevelSegments: 2, curveSegments: 16 });
  bladeGeo.rotateX(-Math.PI / 2); bladeGeo.rotateY(-Math.PI / 2); bladeGeo.computeVertexNormals();
  [['hot', -11, '#e04f4f'], ['cold', 11, '#3d86e6']].forEach(([side, x, hex]) => {
    const body = mesh(lathe([[0, 0], [2.6, 0], [2.6, 0.35], [1.7, 1.0], [1.35, 1.4], [1.35, 4.2], [1.75, 4.5], [1.75, 5.6], [1.2, 6.0], [0, 6.0]], 36), chrome);
    body.position.set(x, 0.02, FZ); g.add(body);
    const h = new THREE.Group(); h.position.set(x, 6.0, FZ); g.add(h);
    const hub = mesh(lathe([[0, 0], [1.5, 0], [1.6, 0.5], [1.4, 1.1], [0, 1.1]], 32), chrome);
    const bl = mesh(bladeGeo, chrome); bl.position.y = 0.4;
    const idx = mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.12, 28), mat.make.solid(toLinear(hex), 0.35)); idx.position.y = 1.13;
    h.add(hub, bl, idx);
    blades[side] = { g: h, k: 0, dir: side === 'hot' ? 1 : -1 };
  });

  const stream = makeStream(mat, g, { color: toLinear('#cfe8f6') });
  let flow = 0;
  ticker(stream.mesh, () => { if (flow > 0) stream.set(spout, FY + 0.6, 2 + 3 * flow); });
  const api = {
    group: g, stream: stream.mesh, flow: 0,
    anchors: { spout, basin: V3(0, 0, BZ), floor: V3(0, FY, BZ), drain: V3(0, FY + 0.55, DZ), top: V3(0, 0, 0) },
    setTap(k, side = 'cold') {
      const b = blades[side]; b.k = clamp(k); b.g.rotation.y = b.dir * b.k * Math.PI / 2;
      flow = this.flow = clamp(blades.hot.k + blades.cold.k);
      if (flow > 0.01) stream.set(spout, FY + 0.6, 2 + 3 * flow); else stream.hide();
      return this;
    },
  };
  api.setTap(0, 'hot'); api.setTap(0);
  return api;
}

/** Benchtop gas turret, 10 cm (after the T&S BL-4200: 108 mm tall, 55 mm flange): a chrome
 *  pillar on a deck flange, a plug valve with a 3.4 cm serrated nozzle toward +z for 6 to 10 mm
 *  ID hose, a yellow lever (the gas colour code) and a GAS index on its cap.
 *  setOpen(0..1)    the lever turns 90°, from across the barb (shut) to in line with it (open)
 *  anchors.barb     the barb's tip, where a Bunsen burner hose pushes on */
export function makeGasTap(mat, { color = toLinear('#f1c232') } = {}) {
  const g = new THREE.Group();
  const chrome = brightChrome(mat);
  g.add(mesh(lathe([[0, 0.02], [2.75, 0.02], [2.75, 0.35], [2.35, 0.8], [1.35, 1.2], [1.0, 1.9], [1.0, 5.6], [1.3, 5.9], [1.3, 6.3], [0, 6.3]], 40), chrome));
  // valve body: a horizontal plug barrel across x, the barb out the front
  const VY = 7.7;
  const barrel = mesh(lathe([[0, -1.8], [1.0, -1.8], [1.2, -1.55], [1.2, 1.55], [1.0, 1.8], [0, 1.8]], 32), chrome);
  barrel.rotation.z = Math.PI / 2; barrel.position.y = VY; g.add(barrel);
  const neck = mesh(new THREE.CylinderGeometry(0.95, 1.05, 1.2, 28), chrome); neck.position.y = 6.75; g.add(neck);
  // nozzle: a root, then six ridges stepping from 10 mm down to 8.4 mm OD
  const bp = [[0, 0], [0.62, 0], [0.62, 0.7], [0.5, 0.8]];
  for (let k = 0; k < 6; k++) { const y = 0.8 + k * 0.42, r = lerp(0.5, 0.42, k / 5); bp.push([r, y + 0.02], [r - 0.15, y + 0.4]); }
  bp.push([0.27, 3.4], [0.17, 3.4]);
  const NZ = 0.95, TIP = NZ + 3.4;
  const barb = mesh(lathe(bp, 28), chrome); barb.rotation.x = Math.PI / 2; barb.position.set(0, VY, NZ); g.add(barb);
  const bore = mesh(new THREE.CircleGeometry(0.17, 16), mat.make.solid(toLinear('#15181c'), 0.8), { cast: false });
  bore.position.set(0, VY, TIP + 0.01); g.add(bore);
  // lever: a hub on top of the valve and a flat yellow paddle
  const lever = new THREE.Group(); lever.position.y = VY + 1.15; g.add(lever);
  const yellow = mat.make.solid(color, 0.4);
  const hub = mesh(lathe([[0, -0.1], [0.95, -0.1], [1.0, 0.4], [0.85, 0.9], [0, 0.9]], 28), yellow);
  const ls = new THREE.Shape();
  ls.absarc(0, 0, 0.85, Math.PI / 2, Math.PI * 1.5, false); ls.lineTo(3.4, -0.4); ls.absarc(3.4, 0, 0.4, -Math.PI / 2, Math.PI / 2, false); ls.lineTo(0, 0.85);
  const lg = new THREE.ExtrudeGeometry(ls, { depth: 0.4, bevelEnabled: true, bevelThickness: 0.15, bevelSize: 0.15, bevelSegments: 2, curveSegments: 12 });
  lg.rotateX(-Math.PI / 2); lg.translate(0, 0.25, 0); lg.computeVertexNormals();
  const paddle = mesh(lg, yellow);
  const c = makeCanvas(128, 128), x = c.getContext('2d');
  x.fillStyle = css(color); x.fillRect(0, 0, 128, 128); x.fillStyle = '#1f2329'; x.font = `800 40px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('GAS', 64, 66);
  const cap = mesh(new THREE.CircleGeometry(0.8, 28), mat.make.standard({ map: canvasTex(c), roughness: 0.4 }), { cast: false });
  cap.rotation.x = -Math.PI / 2; cap.position.y = 0.92;
  lever.add(hub, paddle, cap);
  const api = {
    group: g, lever, open: 0,
    anchors: { barb: V3(0, VY, TIP), top: V3(0, VY + 2.1, 0) },
    setOpen(k) { this.open = clamp(k); lever.rotation.y = lerp(0, -Math.PI / 2, this.open); return this; },
  };
  api.setOpen(0);
  return api;
}
const css = (lin) => '#' + new THREE.Color(lin).convertLinearToSRGB().getHexString();

/** Undercounter lab fridge, 60 × 62 cm, 85 cm tall: an insulated door hinged on the left with a
 *  magnetic gasket, door shelves, a bar handle and a lock; a control strip with a temperature
 *  screen and alarm light; inside, a white liner with three wire shelves and a light.
 *  setOpen(0..1)    the door, to 110° open; the light follows it; open reads it back
 *  setTemp(°C)      the reading (default 4.0); ALARM lights outside 2 to 8 °C
 *  shelves[i]       shelf tops (0 lowest); slots[] four places on each shelf, front to back, local */
export function makeFridge(mat, { color = toLinear('#eef2f5'), accent = toLinear('#5f9ec9') } = {}) {
  const g = new THREE.Group();
  const W = 60, H = 85, D = 62, FOOT = 2.5, T = 4, DOOR = 5, ZF = D / 2 - DOOR, ZB = -D / 2, HC = H - 7;
  const body = mat.make.solid(color, 0.36, { metalness: 0.1 }), trim = mat.make.solid(accent, 0.4);
  const add = (geo, m, x, y, z, o) => { const b = mesh(geo, m, o); b.position.set(x, y, z); g.add(b); return b; };
  const DB = ZF - ZB, ZC = (ZF + ZB) / 2;
  add(rbox(W - 0.08, T, DB - 0.08, 0.6), body, 0, FOOT + 0.03, ZC);
  add(rbox(T, HC - FOOT, DB, 0.6), body, -W / 2 + T / 2, FOOT, ZC);
  add(rbox(T, HC - FOOT, DB, 0.6), body, W / 2 - T / 2, FOOT, ZC);
  add(rbox(W - 2 * T + 0.2, HC - FOOT - 0.06, T, 0.3), body, 0, FOOT + 0.03, ZB + T / 2 + 0.04);
  add(rbox(W, H - HC, D, 1.0), trim, 0, HC, 0);
  // toe kick and levelling feet
  add(rbox(W - 6, FOOT - 0.3, 2, 0.4), mat.make.solid(toLinear('#3a4049'), 0.7), 0, 0.15, ZF - 3);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(new THREE.CylinderGeometry(1.2, 1.4, FOOT, 16), mat.rubber, sx * (W / 2 - 4), FOOT / 2 + 0.02, sz * (D / 2 - 8));

  // liner, seen from inside
  const CW = W - 2 * T - 0.1, CY0 = FOOT + T + 0.04, CH = HC - CY0 - 0.05, CZ0 = ZB + T + 0.09, CD = ZF - CZ0;
  add(new THREE.BoxGeometry(CW, CH, CD), mat.make.standard({ color: toLinear('#f3f5f7'), roughness: 0.5, side: THREE.BackSide }), 0, CY0 + CH / 2, CZ0 + CD / 2, { cast: false });
  // shelf rails moulded into the side walls, white-coated wire shelves on them
  const wire = mat.make.solid(toLinear('#e4e8ec'), 0.35);
  const SW = CW - 1, SD = CD - 3, SZ = CZ0 + SD / 2 + 0.4, shelves = [], slots = [];
  [17, 34, 51].forEach((dy) => {
    const y = CY0 + dy, z0 = SZ - SD / 2, z1 = SZ + SD / 2, x0 = -SW / 2, x1 = SW / 2, rodsG = [];
    const rod = (a, b, r) => { const dv = b.clone().sub(a), geo = new THREE.CylinderGeometry(r, r, dv.length(), 8); geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), dv.normalize())); geo.translate(...a.clone().add(b).multiplyScalar(0.5).toArray()); rodsG.push(geo); };
    rod(V3(x0, y, z0), V3(x1, y, z0), 0.3); rod(V3(x0, y, z1), V3(x1, y, z1), 0.3); rod(V3(x0, y, z0), V3(x0, y, z1), 0.3); rod(V3(x1, y, z0), V3(x1, y, z1), 0.3);
    for (let x = x0 + 2.2; x < x1 - 1; x += 2.2) rod(V3(x, y + 0.25, z0), V3(x, y + 0.25, z1), 0.14);
    rodsG.forEach((geo) => g.add(mesh(geo, wire)));
    for (const s of [-1, 1]) add(rbox(0.8, 0.8, SD, 0.2), wire, s * (CW / 2 - 0.42), y - 1.05, SZ);
    shelves.push(V3(0, y + 0.4, SZ));
    for (let i = 0; i < 4; i++) slots.push(V3(lerp(-SW / 2 + 7, SW / 2 - 7, i / 3), y + 0.4, SZ + SD / 2 - 9));
  });
  const lampMat = live(mat.make.standard({ color: toLinear('#e9edf1'), roughness: 0.3, emissive: 0x000000 }));
  const lampM = add(new THREE.BoxGeometry(18, 0.4, 1.6), lampMat, 0, HC - 0.35, ZF - 6, { cast: false }); lampM.userData.noHL = true;
  const lamp = new THREE.PointLight(0xf2f7ff, 0, 60, DECAY); lamp.position.set(0, HC - 3, ZF - 10); g.add(lamp);

  // door
  const door = new THREE.Group(); door.position.set(-W / 2, 0, ZF); g.add(door);
  const DH = HC - FOOT - 0.4;
  const slab = mesh(rbox(W - 0.2, DH, DOOR, 1.0), body); slab.position.set(W / 2, FOOT + 0.2, DOOR / 2);
  const gasket = mesh(rbox(CW + 2.6, CH + 2.4, 0.8, 0.8), mat.make.solid(toLinear('#59616b'), 0.85)); gasket.position.set(W / 2, CY0 - 1.2, -0.75);
  const dl = mesh(rbox(CW - 0.6, CH - 0.6, 0.9, 0.6), mat.make.solid(toLinear('#f3f5f7'), 0.5)); dl.position.set(W / 2, CY0 + 0.3, -1.2);
  door.add(slab, gasket, dl);
  // door bins: clear-fronted shelves on the liner
  const binM = mat.make.solid(toLinear('#dfe5ea'), 0.45);
  [12, 30, 48].forEach((dy) => {
    const b = mesh(rbox(CW - 6, 0.6, 7, 0.3), binM); b.position.set(W / 2, CY0 + dy, -5.05); door.add(b);
    const lip = mesh(rbox(CW - 6, 5, 0.5, 0.2), binM); lip.position.set(W / 2, CY0 + dy, -8.3); door.add(lip);
  });
  // bar handle on stand-offs, a lock below the strip
  const handleM = mat.make.standard({ color: toLinear('#d5dbe1'), metalness: 0.85, roughness: 0.25 });
  const HX = W - 4, HY0 = FOOT + DH * 0.42, HY1 = FOOT + DH * 0.9;
  const hb = mesh(new THREE.CylinderGeometry(0.75, 0.75, HY1 - HY0, 20), handleM); hb.position.set(HX, (HY0 + HY1) / 2, DOOR + 3); door.add(hb);
  for (const y of [HY0 + 1.5, HY1 - 1.5]) { const so = mesh(new THREE.CylinderGeometry(0.55, 0.65, 3, 16), handleM); so.rotation.x = Math.PI / 2; so.position.set(HX, y, DOOR + 1.5); door.add(so); }
  const lock = mesh(lathe([[0, 0], [0.9, 0], [0.9, 0.5], [0.7, 0.7], [0, 0.7]], 24), handleM); lock.rotation.x = Math.PI / 2; lock.position.set(HX, FOOT + DH - 4, DOOR - 0.02); door.add(lock);
  const key = mesh(new THREE.BoxGeometry(0.16, 0.8, 0.1), mat.make.solid(toLinear('#2a2f35'), 0.6), { cast: false }); key.position.set(HX, FOOT + DH - 4, DOOR + 0.69); door.add(key);
  // hinges, top and bottom left
  for (const y of [FOOT + 0.6, HC - 0.4]) add(rbox(3, 0.8, 4.4, 0.3), handleM, -W / 2 + 1.6, y - 0.4, ZF + 2.2);

  // control strip: a screen and alarm light on the accent fascia
  const PZ = D / 2 + 0.02, PY = HC + (H - HC) / 2;
  const scr = screen(9, 3.4, 512); scr.mesh.position.set(W / 2 - 12, PY, PZ + 0.06); g.add(scr.mesh);
  const bez = add(rbox(10, 4.4, 0.4, 0.4), mat.make.solid(toLinear('#2b3138'), 0.5), W / 2 - 12, PY - 2.2, D / 2 - 0.2);
  bez.position.z = D / 2 - 0.36;
  // alarm light: unlit when on, so it reads red at any exposure
  const alarmM = live(new THREE.MeshBasicMaterial({ color: toLinear('#5a2a2a'), toneMapped: false }));
  const alarmMesh = mesh(new THREE.SphereGeometry(0.8, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), alarmM, { cast: false });
  alarmMesh.rotation.x = Math.PI / 2; alarmMesh.position.set(W / 2 - 24, PY, PZ + 0.04); alarmMesh.userData.noHL = true; g.add(alarmMesh);
  const alarm = { set: (k, root) => paint(root, alarmM, (m) => m.color.set(toLinear(k ? '#ff2a1f' : '#5a2a2a'))) };
  const ring = mesh(new THREE.TorusGeometry(0.88, 0.14, 8, 32), mat.make.solid(toLinear('#2b3138'), 0.5)); ring.position.set(W / 2 - 24, PY, PZ + 0.04); g.add(ring);
  const pc = makeCanvas(1024, 96), px = pc.getContext('2d');
  px.fillStyle = '#ffffff'; px.font = `800 44px ${FONT}`; px.textBaseline = 'middle'; px.fillText('LAB REFRIGERATOR', 30, 50);
  px.font = `700 26px ${FONT}`; px.fillStyle = '#e6f0f8'; px.textAlign = 'right'; px.font = `800 34px ${FONT}`; px.fillText('ALARM', 586, 52); px.textAlign = 'left'; px.font = `700 26px ${FONT}`; px.fillText('NO FOOD OR DRINK', 30, 86);
  const print = mesh(new THREE.PlaneGeometry(W - 4, (W - 4) * 96 / 1024), mat.make.standard({ map: canvasTex(pc), transparent: true, roughness: 0.5 }), { cast: false });
  print.position.set(0, PY + 0.3, PZ); print.userData.noSketch = true; print.renderOrder = 5; g.add(print);

  let last = '';
  const api = {
    group: g, door, shelves, slots, lamp, open: 0, temp: 4,
    get doorK() { return this.open; },   // alias, removed after migration
    anchors: { handle: V3(HX - W / 2, (HY0 + HY1) / 2, ZF + DOOR + 3), chamber: V3(0, CY0 + CH / 2, SZ), screen: scr.mesh.position.clone() },
    setDoor(k) { return this.setOpen(k); },   // alias, removed after migration
    setOpen(k) {
      this.open = clamp(k); door.rotation.y = -1.92 * this.open;
      const on = clamp(this.open * 6);
      lamp.intensity = 1.2 * LIGHT * on;
      paint(g, lampMat, (m) => m.emissive.setRGB(1.5 * on, 1.55 * on, 1.6 * on));
      return this;
    },
    setTemp(t) {
      this.temp = t;
      const k = t.toFixed(1); if (k === last) return this; last = k;
      const bad = t < 2 || t > 8, { ctx: x, cw, ch } = scr;
      x.fillStyle = '#0b1220'; x.fillRect(0, 0, cw, ch);
      x.textBaseline = 'alphabetic'; x.textAlign = 'right';
      x.fillStyle = bad ? '#ff7a45' : '#5eead4'; x.font = `700 132px ${MONO}`; x.fillText(k, 360, 160);
      x.textAlign = 'left'; x.font = `600 44px ${FONT}`; x.fillText('°C', 372, 90);
      x.fillStyle = '#64748b'; x.font = `700 24px ${FONT}`; x.fillText('SET 4.0', 372, 150);
      scr.tex.needsUpdate = true;
      alarm.set(bad ? 1 : 0, g);
      return this;
    },
  };
  api.setOpen(0); api.setTemp(4);
  return api;
}

/** Wall hook with a lab coat (white cotton: collar and lapels, five buttons, two hip pockets and
 *  a breast pocket, sleeves with cuffs, hanging by its loop) or kind: 'apron' (a bib apron on its
 *  neck strap, waist ties hanging; color sets it). Origin at the hook's crook; the wall plane is
 *  z = -6. The coat hangs to 102 cm below the hook. anchors.hook, end (the hem). */
export function makeCoatHook(mat, { kind = 'coat', color = toLinear('#6aa7d8') } = {}) {
  const g = new THREE.Group(), WALL = -6;
  const chrome = brightChrome(mat);
  // a double robe hook on a wall plate
  const plate = mesh(rbox(3.2, 0.7, 9, 0.6), chrome); plate.position.set(0, 2.2, WALL + 0.02); plate.rotation.x = Math.PI / 2;
  g.add(plate);
  g.add(tube([[0, 0.6, WALL + 0.7], [0, 0.2, -3], [0, -0.45, -0.8], [0, 0, 0.6], [0, 1.6, 1.3], [0, 2.2, 1.2]], 0.42, chrome));
  g.add(place(ball(0.62, chrome), 0, 2.3, 1.15));
  g.add(tube([[0, 3.4, WALL + 0.7], [0, 4.6, -3.2], [0, 6.2, -1.6]], 0.36, chrome));
  g.add(place(ball(0.55, chrome), 0, 6.35, -1.45));

  const fold = (th, v) => Math.sin(th * 7 + 1.3 + v * 2.2) * 0.8 + Math.sin(th * 13 + 0.4 - v * 3) * 0.35 + Math.sin(th * 3 + 2.1) * 0.5;
  let end;
  if (kind === 'apron') {
    const cloth = mat.make.standard({ color, roughness: 0.55, side: THREE.DoubleSide });
    const L = 92, Y0 = -16;
    const apr = (u, v, off = 0) => {
      const half = v < 0.3 ? lerp(13, 30, ss(0.12, 0.3, v)) : 30 + 3 * ss(0.3, 1, v), A = 0.3 + 1.6 * ss(0.15, 1, v);
      const z = WALL + 1.2 + A * (0.6 + 0.5 * Math.sin(u * 19 + v * 2) + 0.4 * Math.sin(u * 7 + 1)) + 1.5 * Math.sin(Math.PI * u) * ss(0.3, 0.6, v);
      return V3((u - 0.5) * 2 * half, Y0 - v * L, z + off);
    };
    g.add(mesh(sheet(40, 60, (u, v, p) => p.copy(apr(u, v))), cloth));
    // a two-section patch pocket at the waist, stitched down the middle
    const pocketM = mat.make.standard({ color: new THREE.Color(color).multiplyScalar(0.9), roughness: 0.6, side: THREE.DoubleSide });
    for (const [u0, u1] of [[0.3, 0.495], [0.505, 0.7]]) g.add(mesh(sheet(10, 8, (u, v, p) => p.copy(apr(lerp(u0, u1, u), lerp(0.44, 0.58, v), 0.3))), pocketM));
    // neck strap over the hook, waist ties hanging
    const strap = mat.make.standard({ color: new THREE.Color(color).multiplyScalar(0.8), roughness: 0.6 });
    g.add(tube([[-12, Y0 + 0.5, WALL + 1.4], [-6, -6, -3], [-0.8, -0.4, -0.3], [0, 0.45, 0], [0.8, -0.4, -0.3], [6, -6, -3], [12, Y0 + 0.5, WALL + 1.4]], 0.45, strap, 80));
    for (const s of [-1, 1]) g.add(tube([[s * 29.5, Y0 - 28, WALL + 2.2], [s * 30.5, Y0 - 40, WALL + 2.6], [s * 30, Y0 - 55, WALL + 2.4], [s * 31, Y0 - 66, WALL + 2.8]], 0.5, strap, 40, 6));
    end = V3(0, Y0 - L, WALL + 2);
  } else {
    // warm off-white cotton; vertex colour darkens the fold valleys
    const cloth = mat.make.standard({ color: toLinear('#f4f0e7'), roughness: 0.9, side: THREE.DoubleSide, vertexColors: true });
    const L = 100, eo = (t) => 1 - (1 - clamp(t)) ** 2.4;
    // shoulders slope off the loop like a hanger: width and depth rise fast, then ease
    const section = (v) => {
      const b = 2.2 + 6.4 * eo(v / 0.24) - 1.4 * ss(0.5, 1, v);
      return { y: -1.4 - L * v, a: 3 + 17 * eo(v / 0.26) + 5 * ss(0.26, 1, v), b, z: lerp(-0.6, WALL + 0.5 + b, eo(v / 0.26)), fold: 0.15 + 2.9 * ss(0.06, 1, v) };
    };
    // folds hang from the loop: wide ridges with sharper valleys, full on the front, shallow against the wall
    const fold = (th, v) => {
      let f = 1.1 * Math.sin(th * 6 + 1.3 + v * 1.8) + 0.55 * Math.sin(th * 11 + 0.4 - v * 2.6) + 0.45 * Math.sin(th * 3 + 2.1 + v);
      if (f < 0) f *= 1.35;
      return f * lerp(0.2, 1, (1 - Math.cos(th)) / 2);
    };
    const at = (u, v, off = 0) => {
      const s = section(v), th = 2 * Math.PI * u, f = s.fold * fold(th, v);
      return V3(Math.sin(th) * (s.a + f * 0.3 + off), s.y, s.z - Math.cos(th) * (s.b + f + off));
    };
    const shade = (geo, fn) => {
      const n = geo.attributes.position.count, uv = geo.attributes.uv, col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { const k = fn(uv.getX(i), uv.getY(i)); col[i * 3] = k; col[i * 3 + 1] = k * 0.99; col[i * 3 + 2] = k * 0.97; }
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      return geo;
    };
    const ao = (u, v) => { const s = section(v), f = s.fold * fold(2 * Math.PI * u, v); return 0.74 + 0.26 * clamp(0.5 + f / 7); };
    // seams printed on the shell: u around from the back, v down
    const c = makeCanvas(1024, 1024), x = c.getContext('2d');
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, 1024, 1024);
    x.strokeStyle = 'rgba(120,125,135,0.55)'; x.lineWidth = 3;
    x.beginPath(); x.moveTo(512, 300); x.lineTo(512, 1024); x.stroke();
    x.setLineDash([8, 7]); x.lineWidth = 2;
    x.beginPath(); x.moveTo(532, 300); x.lineTo(532, 1024); x.stroke();
    x.beginPath(); x.moveTo(0, 1000); x.lineTo(1024, 1000); x.stroke();
    x.setLineDash([]);
    const tex = canvasTex(c); tex.flipY = false;
    const shellG = sheet(96, 90, (u, v, p) => p.copy(at(u, v)), true);
    g.add(mesh(shade(shellG, ao), Object.assign(cloth.clone(), { map: tex })));
    // pockets and lapels: patches a little proud of the shell, shaded with it
    const patch = (u0, u1, v0, v1, off) => mesh(shade(sheet(14, 12, (u, v, p) => p.copy(at(lerp(u0, u1, u), lerp(v0, v1, v), off)), true),
      (u, v) => ao(lerp(u0, u1, u), lerp(v0, v1, v)) * 0.98), cloth);
    g.add(patch(0.565, 0.655, 0.56, 0.68, 0.3), patch(0.345, 0.435, 0.56, 0.68, 0.3), patch(0.37, 0.43, 0.24, 0.32, 0.3));
    // lapels run from the collar's front ends down to the top button, flat on the chest
    const lapel = (s) => mesh(shade(sheet(10, 16, (u, v, p) => {
      const w = lerp(0.115, 0.004, v ** 0.9);
      p.copy(at(0.5 + s * (0.004 + w * u), lerp(0.05, 0.33, v), 0.4 + 0.2 * (1 - v)));
    }, s < 0), (u, v) => 0.93 + 0.05 * u), cloth);
    g.add(lapel(1), lapel(-1));
    // collar: lies flat round the neck and shoulders, its ends meeting the lapels
    g.add(mesh(shade(sheet(48, 6, (u, v, p) => {
      const uu = (lerp(0.5 + 0.12, 1.5 - 0.12, u)) % 1;
      p.copy(at(uu, lerp(0.004, 0.075, v), 0.5 + 0.25 * (1 - v)));
    }), (u, v) => 0.9 + 0.08 * v), cloth));
    const btn = mat.make.solid(toLinear('#e1e4e9'), 0.35);
    [0.34, 0.43, 0.52, 0.61, 0.7].forEach((v) => {
      const b = mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.3, 18), btn);
      b.position.copy(at(0.5, v, 0.42)); b.rotation.x = Math.PI / 2; g.add(b);
    });
    // sleeves hang at the sides, cuffs at the ends
    for (const s of [-1, 1]) {
      // each sleeve lies down the front of its side, following the body
      // the head starts narrow and inside the body, so the shoulder seam is never an open end
      const us = 0.5 - s * 0.16, rr = (v) => lerp(6.4, 4.6, v) * lerp(0.3, 1, ss(0, 0.14, v)), vs = (v) => lerp(0.16, 0.76, v);
      const cOff = (v) => lerp(-3, rr(v) * 0.8, ss(0, 0.16, v));
      const wr = at(us, vs(1), cOff(1));
      const sf = (th, v) => (0.4 + 1.1 * v) * (Math.sin(th * 5 + v * 9) * 0.65 + Math.sin(th * 9 - v * 5) * 0.3);
      const sleeve = sheet(32, 34, (u, v, p) => {
        const th = 2 * Math.PI * u, c0 = at(us, vs(v), cOff(v)), r = rr(v), f = sf(th, v);
        p.set(c0.x + s * 1.5 * v + Math.sin(th) * (r * 0.75 + f), c0.y, c0.z - Math.cos(th) * (r * 0.8 + f));
      }, s > 0);
      g.add(mesh(shade(sleeve, (u, v) => 0.78 + 0.2 * clamp(0.5 + sf(2 * Math.PI * u, v) / 2.4)), cloth));
      const cuff = mesh(shade(new THREE.CylinderGeometry(4.75, 4.7, 4, 28, 1, true), () => 0.93), cloth); cuff.position.copy(wr).add(V3(s * 1.5, 2, 0)); cuff.scale.set(0.8, 1, 0.82); g.add(cuff);
      const dark = mesh(new THREE.CircleGeometry(4.2, 24), mat.make.solid(toLinear('#b9c0c9'), 0.9), { cast: false }); dark.scale.set(0.72, 1, 1); dark.rotation.x = -Math.PI / 2; dark.position.copy(wr).add(V3(s * 1.5, 1.0, 0)); dark.scale.set(0.78, 0.8, 1); g.add(dark);
    }
    // hanging loop over the crook
    g.add(tube([[-0.9, -2.6, -1.2], [-0.5, -0.4, -0.4], [0, 0.42, 0], [0.5, -0.4, -0.4], [0.9, -2.6, -1.2]], 0.22, mat.make.solid(toLinear('#cfd5dc'), 0.7), 24, 6));
    end = at(0.5, 1);
  }
  return { group: g, anchors: { hook: V3(0, 0, 0), end } };
}
