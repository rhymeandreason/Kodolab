/* Safety fittings: eyewash, broken-glass box, sharps bin, biohazard autoclave bag in its stand,
 * chemical spill kit. drawBiohazard() is the printed symbol, to the published construction.
 *
 *   const e = makeEyewash(mat);  e.setActive(1);
 *   const s = makeSharpsBin(mat);  s.setOpen(1);
 *   const b = makeBiohazardBag(mat);  b.setFill(0.4);
 *   const k = makeSpillKit(mat);  k.setOpen(1);
 *
 * Origin: centre of the base. All face +z. */
import * as THREE from 'three';
import { V3, clamp, lerp } from '../core/math.js';
import { seeded } from '../core/random.js';
import { makeCanvas, canvasTex, FONT, roundRect } from '../core/canvas.js';
import { mesh, rbox, lathe, roundedRectShape, wrapLabel } from '../core/geometry.js';
import { toLinear } from '../materials.js';
import { sheet, curve, ss } from './shapes.js';

/** Polished chrome. The soft studio room gives a metal no contrast, so it reflects the glass
 *  environment instead (dark room, bright strips): dark and bright bands read as metal. */
const brightChrome = (mat) => mat.make.standard({ color: toLinear('#c4cad2'), metalness: 0.92, roughness: 0.2, envMap: mat.glass.envMap, envMapIntensity: 1.25 });
const place = (m, x, y, z) => { m.position.set(x, y, z); return m; };
const tube = (pts, r, m, seg = 64, rs = 12) => mesh(new THREE.TubeGeometry(curve(pts), seg, r, rs, false), m);

/** The biohazard symbol, centred at (cx, cy), `size` px across its 52-unit box. Built on the
 *  standard's units: three blades (r 15, centres 11 out) cut by r 10.5 circles 15 out, a r 3 centre
 *  hole, 4-unit notches at the blade tips and 1-unit slits toward the centre, then the ring
 *  (r 10 to 13.5) shown only inside r 9.5 circles, which leaves its 1-unit gap to every blade. */
export function drawBiohazard(ctx, cx, cy, size, color = '#111111') {
  const k = size / 52, S = Math.ceil(size * 1.1), off = makeCanvas(S, S), o = off.getContext('2d');
  o.translate(S / 2, S / 2 + 2 * k); o.scale(k, k);
  const rots = [0, 1, 2].map((i) => (i * 2 * Math.PI) / 3);
  const at = (a, d) => [Math.sin(a) * d, -Math.cos(a) * d];
  const circle = (x, y, r) => { o.moveTo(x + r, y); o.arc(x, y, r, 0, Math.PI * 2); };
  o.fillStyle = color;
  o.beginPath(); rots.forEach((a) => circle(...at(a, 11), 15)); o.fill('nonzero');
  o.globalCompositeOperation = 'destination-out';
  o.beginPath(); rots.forEach((a) => circle(...at(a, 15), 10.5)); circle(0, 0, 3); o.fill();
  rots.forEach((a) => { o.save(); o.rotate(a); o.fillRect(-2, -27, 4, 4); o.fillRect(-0.5, -6, 1, 4); o.restore(); });
  o.globalCompositeOperation = 'source-over';
  o.save(); o.beginPath(); rots.forEach((a) => circle(...at(a, 15), 9.5)); o.clip();
  o.strokeStyle = color; o.lineWidth = 3.5; o.beginPath(); o.arc(0, 0, 11.75, 0, Math.PI * 2); o.stroke();
  o.restore();
  ctx.drawImage(off, cx - S / 2, cy - S / 2);
}

/** A point on a rounded-rect outline w × d, corner r, at fraction u of its length (from +z, toward +x). */
function rrPoint(w, d, r, u, out) {
  const a = w / 2 - r, b = d / 2 - r, arc = (Math.PI / 2) * r, L = 4 * arc + 4 * a + 4 * b;
  let s = (((u % 1) + 1) % 1) * L;
  const segs = [[a, 'top+'], [arc, 'c1'], [2 * b, 'right'], [arc, 'c2'], [2 * a, 'bottom'], [arc, 'c3'], [2 * b, 'left'], [arc, 'c4'], [a, 'top-']];
  for (const [len, name] of segs) {
    if (s <= len || name === 'top-') {
      const t = len ? s / len : 0;
      switch (name) {
        case 'top+': return out.set(s, 0, d / 2);
        case 'c1': { const q = Math.PI / 2 - t * Math.PI / 2; return out.set(a + Math.cos(q) * r, 0, b + Math.sin(q) * r); }
        case 'right': return out.set(w / 2, 0, b - s);
        case 'c2': { const q = -t * Math.PI / 2; return out.set(a + Math.cos(q) * r, 0, -b + Math.sin(q) * r); }
        case 'bottom': return out.set(a - s, 0, -d / 2);
        case 'c3': { const q = -Math.PI / 2 - t * Math.PI / 2; return out.set(-a + Math.cos(q) * r, 0, -b + Math.sin(q) * r); }
        case 'left': return out.set(-w / 2, 0, -b + s);
        case 'c4': { const q = Math.PI - t * Math.PI / 2; return out.set(-a + Math.cos(q) * r, 0, b + Math.sin(q) * r); }
        default: return out.set(-a + s, 0, d / 2);
      }
    }
    s -= len;
  }
  return out;
}

/** A pillow (a puffed box, pinched at the ends) w × h × d. */
function pillowGeo(w, h, d) {
  const geo = new THREE.SphereGeometry(1, 32, 16), p = geo.attributes.position, e = 0.3;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const f = (v) => Math.sign(v) * Math.abs(v) ** e, pinch = 1 - 0.45 * Math.max(Math.abs(f(x)), Math.abs(f(z))) ** 6;
    p.setXYZ(i, f(x) * w / 2, f(y) * h / 2 * pinch, f(z) * d / 2);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Deck-mounted eyewash, 47 cm to the top of its sign: a chrome riser with a ball valve and a
 *  stainless push paddle, a cross-bar carrying two green spray heads under flip-up dust covers,
 *  and a green ISO eyewash sign on a post behind.
 *  setActive(0..1)   the paddle swings back, the covers flip off, then two arcs of water rise
 *  anchors.top (between the heads), spout (the right head) */
export function makeEyewash(mat, { color = toLinear('#3fae64') } = {}) {
  const g = new THREE.Group();
  const chrome = brightChrome(mat);
  const green = mat.make.solid(color, 0.4), dark = mat.make.solid(toLinear('#2c3238'), 0.55);
  g.add(mesh(lathe([[0, 0.02], [4.2, 0.02], [4.2, 0.45], [3.6, 1.1], [1.8, 1.6], [1.25, 2.6], [1.25, 3.2]], 40), chrome));
  const RY = 22, HX = 7.6;
  const riser = mesh(new THREE.CylinderGeometry(1.1, 1.1, RY - 3, 24), chrome); riser.position.y = 3 + (RY - 3) / 2; g.add(riser);
  // ball valve on the riser, stem out the front
  const VY = 12;
  const valve = mesh(lathe([[0, -2.4], [1.5, -2.4], [1.8, -2], [2.0, -1.2], [2.0, 1.2], [1.8, 2], [1.5, 2.4], [0, 2.4]], 28), chrome); valve.position.y = VY; g.add(valve);
  const stem = mesh(new THREE.CylinderGeometry(0.5, 0.6, 2.4, 16), chrome); stem.rotation.x = Math.PI / 2; stem.position.set(0, VY, 2.6); g.add(stem);
  // paddle: an arm off the stem, a stainless flag plate in front
  const paddle = new THREE.Group(); paddle.position.set(0, VY, 3.7); g.add(paddle);
  const steel = mat.make.standard({ color: toLinear('#cfd5dc'), metalness: 0.85, roughness: 0.3 });
  const arm = mesh(rbox(1.2, 0.5, 5.2, 0.2), steel); arm.position.set(0, -0.25, 2.6); paddle.add(arm);
  const flag = mesh(rbox(10, 7, 0.45, 0.8), steel); flag.position.set(0, -7.5, 5.6); paddle.add(flag);
  const pc = makeCanvas(512, 360), px = pc.getContext('2d');
  px.fillStyle = '#ffffff'; px.font = `800 70px ${FONT}`; px.textAlign = 'center'; px.textBaseline = 'middle';
  px.fillStyle = '#1f6f3c'; px.fillText('PUSH', 256, 150); px.font = `700 40px ${FONT}`; px.fillText('TO ACTIVATE', 256, 235);
  const ptxt = mesh(new THREE.PlaneGeometry(8.6, 6), mat.make.standard({ map: canvasTex(pc), transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2 }), { cast: false });
  ptxt.position.set(0, -4, 6.06); ptxt.userData.noSketch = true; ptxt.renderOrder = 5; paddle.add(ptxt);
  const pivot = mesh(new THREE.CylinderGeometry(0.7, 0.7, 1.6, 16), chrome); pivot.rotation.z = Math.PI / 2; paddle.add(pivot);
  const armDown = mesh(rbox(1.2, 4.2, 0.5, 0.2), steel); armDown.position.set(0, -4.2, 5.35); paddle.add(armDown);

  // cross-bar and spray heads
  const tee = mesh(lathe([[0, -1.8], [1.6, -1.8], [1.6, 1.8], [0, 1.8]], 24), chrome); tee.position.y = RY; g.add(tee);
  const bar = mesh(new THREE.CylinderGeometry(0.95, 0.95, 2 * HX, 20), chrome); bar.rotation.z = Math.PI / 2; bar.position.y = RY + 0.6; g.add(bar);
  const covers = [], arcs = [], HY = RY + 1.4;
  for (const s of [-1, 1]) {
    const elbow = mesh(new THREE.SphereGeometry(1.15, 18, 12), chrome); elbow.position.set(s * HX, RY + 0.6, 0); g.add(elbow);
    const head = mesh(lathe([[0, 0], [1.1, 0], [1.25, 1.2], [2.3, 2.6], [2.5, 3.1], [2.3, 3.3], [0, 3.3]], 32), green); head.position.set(s * HX, HY, 0); g.add(head);
    const face = mesh(new THREE.CircleGeometry(1.7, 28), dark, { cast: false }); face.rotation.x = -Math.PI / 2; face.position.set(s * HX, HY + 3.32, 0); g.add(face);
    const nozzle = mesh(new THREE.CylinderGeometry(0.35, 0.45, 0.4, 14), chrome); nozzle.position.set(s * HX, HY + 3.45, 0); g.add(nozzle);
    // cover: a dome hinged on its outboard edge
    const hinge = new THREE.Group(); hinge.position.set(s * (HX + 2.55), HY + 3.3, 0); g.add(hinge);
    const dome = mesh(lathe([[0, 1.25], [1.2, 1.15], [2.2, 0.75], [2.7, 0.2], [2.7, 0], [2.55, 0], [2.5, 0.15], [0, 0.15]], 32), green);
    dome.position.x = -s * 2.55; hinge.add(dome);
    const tab = mesh(rbox(1.2, 0.4, 1.4, 0.2), green); tab.position.set(s * 0.3, -0.2, 0); hinge.add(tab);
    hinge.userData.s = s; covers.push(hinge);
    // the water: a soft arc rising and leaning inward
    const wg = new THREE.Group(); wg.position.set(s * HX, HY + 3.6, 0); g.add(wg);
    const wpts = [];
    for (let i = 0; i <= 12; i++) { const t = i / 12; wpts.push([-s * 6.8 * t, 9.5 * (1 - (2 * t - 1) ** 2) + t * -1.5, 1.2 * t]); }
    const w = tube(wpts, 0.42, mat.make.liquid(toLinear('#cfe8f6'), 0.55), 48, 10); w.renderOrder = 2; w.castShadow = false;
    wg.add(w); arcs.push(wg);
  }

  // sign on a post behind
  const post = mesh(new THREE.CylinderGeometry(0.5, 0.5, 30, 12), chrome); post.position.set(0, 15.02, -5); g.add(post);
  g.add(place(mesh(new THREE.CylinderGeometry(2.2, 2.4, 0.4, 24), chrome), 0, 0.22, -5));
  const sc = makeCanvas(512, 600), sx = sc.getContext('2d');
  sx.fillStyle = '#1f9a4d'; roundRect(sx, 0, 0, 512, 600, 30); sx.fill();
  sx.strokeStyle = '#ffffff'; sx.lineWidth = 12; roundRect(sx, 22, 22, 468, 468, 22); sx.stroke();
  // ISO 7010 E011 pictogram: an eye over a rising jet
  sx.fillStyle = '#ffffff'; sx.strokeStyle = '#ffffff';
  sx.beginPath(); sx.moveTo(110, 200); sx.quadraticCurveTo(256, 80, 402, 200); sx.quadraticCurveTo(256, 300, 110, 200); sx.fill();
  sx.fillStyle = '#1f9a4d'; sx.beginPath(); sx.arc(256, 196, 52, 0, 7); sx.fill();
  sx.fillStyle = '#ffffff'; sx.beginPath(); sx.arc(256, 196, 26, 0, 7); sx.fill();
  sx.lineWidth = 16; sx.lineCap = 'round';
  sx.fillRect(226, 420, 60, 40); sx.fillRect(196, 452, 120, 18);
  [-1, 1].forEach((s) => { sx.beginPath(); sx.moveTo(256 + s * 8, 418); sx.quadraticCurveTo(256 + s * 30, 300, 256 + s * 110, 300); sx.stroke(); sx.beginPath(); sx.moveTo(256 + s * 4, 418); sx.quadraticCurveTo(256 + s * 6, 340, 256 + s * 40, 290); sx.stroke(); });
  sx.font = `800 64px ${FONT}`; sx.textAlign = 'center'; sx.textBaseline = 'middle'; sx.fillText('EYE WASH', 256, 548);
  const sign = mesh(rbox(15.6, 0.35, 18.2, 0.6), mat.make.solid(toLinear('#1f9a4d'), 0.5)); sign.rotation.x = Math.PI / 2; sign.position.set(0, 38, -4.7);
  g.add(sign);
  const sface = mesh(new THREE.PlaneGeometry(15, 15 * 600 / 512), mat.make.standard({ map: canvasTex(sc), roughness: 0.45 }), { cast: false });
  sface.position.set(0, 38, -4.33); sface.userData.noSketch = true; g.add(sface);

  const api = {
    group: g, paddle, covers, active: 0,
    anchors: { top: V3(0, HY + 3.4, 0), spout: V3(HX, HY + 3.6, 0) },
    setActive(k) {
      this.active = clamp(k);
      paddle.rotation.x = 0.6 * ss(0, 0.3, this.active);
      covers.forEach((h) => { h.rotation.z = -h.userData.s * 2.4 * ss(0.05, 0.4, this.active); });
      const w = ss(0.3, 1, this.active);
      arcs.forEach((a) => { a.visible = w > 0.01; a.scale.set(lerp(0.4, 1, w), Math.max(0.01, w), 1); });
      return this;
    },
  };
  api.setActive(0);
  return api;
}

/** Broken-glass disposal box, 30 × 30 × 38 cm of corrugated card on a powder-coated steel stand
 *  (stand cm tall, default 20): a clear poly liner folded over the rim, four top flaps, BROKEN
 *  GLASS printed on the front and sides.
 *  setOpen(0..1)    the flaps, 0 closed flat, 1 folded open down the outside (default); open reads it back
 *  anchors.top (centre of the opening), floor (inside, on the liner) */
export function makeBrokenGlassBox(mat, { stand = 20, color = toLinear('#c99a5e'), frame = toLinear('#4f7b9e') } = {}) {
  const g = new THREE.Group(), W = 30, D = 30, H = 38, TH = 0.45, Y0 = stand + 0.7;
  const card = mat.make.standard({ color, roughness: 0.92 });
  const frameM = mat.make.solid(frame, 0.45, { metalness: 0.2 });
  // stand: four legs, a top frame the box sits in, a low brace
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const leg = mesh(rbox(2, stand + 0.68, 2, 0.4), frameM); leg.position.set(sx * (W / 2 + 0.2), 0.04, sz * (D / 2 + 0.2)); g.add(leg);
    const foot = mesh(new THREE.CylinderGeometry(1.3, 1.4, 0.5, 14), mat.rubber); foot.position.set(sx * (W / 2 + 0.2), 0.27, sz * (D / 2 + 0.2)); g.add(foot);
  }
  for (const [w, d, x, z] of [[W + 2.4, 1.6, 0, D / 2 + 0.2], [W + 2.4, 1.6, 0, -D / 2 - 0.2], [1.6, D, W / 2 + 0.2, 0], [1.6, D, -W / 2 - 0.2, 0]]) {
    const b = mesh(rbox(w, 1.2, d, 0.3), frameM); b.position.set(x, stand - 0.5, z); g.add(b);
    const lo = mesh(rbox(w - 0.2, 1.0, d - 0.1, 0.3), frameM); lo.position.set(x, 5, z); g.add(lo);
  }
  const shelf = mesh(rbox(W, 0.3, D, 0.3), frameM); shelf.position.y = stand + 0.4; g.add(shelf);

  // box: walls on the floor panel, card edges a hair inside
  const floor = mesh(rbox(W - 0.08, 0.6, D - 0.08, 0.15), card); floor.position.y = Y0 - 0.05; g.add(floor);
  const ring = roundedRectShape(W, D, 0.25);
  ring.holes.push(new THREE.Path(roundedRectShape(W - 2 * TH, D - 2 * TH, 0.1).getPoints(8).reverse()));
  const wallsG = new THREE.ExtrudeGeometry(ring, { depth: H, bevelEnabled: false, curveSegments: 4 });
  wallsG.rotateX(-Math.PI / 2);
  const walls = mesh(wallsG, card); walls.position.y = Y0 + 0.5; g.add(walls);
  const TOP = Y0 + 0.5 + H;

  // print: front and both sides
  const pc = makeCanvas(1024, 1280), x = pc.getContext('2d');
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = '#c62f2f'; roundRect(x, 70, 130, 884, 420, 30); x.fill();
  x.fillStyle = '#ffffff'; x.font = `900 190px ${FONT}`; x.fillText('BROKEN', 512, 255); x.fillText('GLASS', 512, 435);
  x.fillStyle = '#2a1d12'; x.font = `800 74px ${FONT}`; x.fillText('GLASS ONLY', 512, 680);
  x.font = `600 52px ${FONT}`; x.fillText('No sharps · No biohazard', 512, 770); x.fillText('No liquids', 512, 840);
  x.strokeStyle = '#2a1d12'; x.lineWidth = 8; x.setLineDash([24, 16]); x.beginPath(); x.moveTo(70, 1010); x.lineTo(954, 1010); x.stroke(); x.setLineDash([]);
  x.font = `700 44px ${FONT}`; x.fillText('DO NOT FILL ABOVE THIS LINE', 512, 1070);
  x.font = `600 38px ${FONT}`; x.fillText('Seal and tape when ¾ full', 512, 1150);
  const printM = mat.make.standard({ map: canvasTex(pc), transparent: true, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2 });
  [[0, D / 2], [Math.PI / 2, W / 2], [-Math.PI / 2, W / 2]].forEach(([ry, r]) => {
    const p = mesh(new THREE.PlaneGeometry(W - 3, (W - 3) * 1280 / 1024), printM, { cast: false });
    p.position.set(Math.sin(ry) * (r + 0.02), Y0 + 0.5 + H * 0.52, Math.cos(ry) * (r + 0.02)); p.rotation.y = ry; p.renderOrder = 5; p.userData.noSketch = true; g.add(p);
  });

  // liner: inside the walls, its top folded out over the rim
  const liner = mat.make.plastic({ opacity: 0.34, color: '#e9eef3', side: THREE.DoubleSide });
  const P = V3(), N = V3();
  const lg = sheet(96, 10, (u, v, p) => {
    rrPoint(W - 2 * TH - 0.1, D - 2 * TH - 0.1, 0.3, u, P);
    N.set(Math.abs(P.x) > Math.abs(P.z) ? Math.sign(P.x) : 0, 0, Math.abs(P.x) > Math.abs(P.z) ? 0 : Math.sign(P.z));
    const wr = 0.35 * Math.sin(u * 140) + 0.2 * Math.sin(u * 61 + 1);
    let dOut, y;
    if (v < 0.5) { dOut = -0.05 + wr * 0.2 * (1 - v * 2); y = lerp(TOP - 12, TOP + 0.1, v * 2); }
    else { const t = (v - 0.5) * 2, a = t * Math.PI; dOut = TH * 0.5 + 0.05 + Math.sin(a / 2) * (TH * 0.5 + 0.25) + (t > 0.5 ? wr * (t - 0.5) : 0); y = TOP + 0.25 * Math.sin(Math.min(a, Math.PI / 2) * 2) * (t < 0.5 ? 1 : 0) - (t > 0.5 ? (t - 0.5) * 2 * 5 : 0) + 0.1; }
    p.set(P.x + N.x * dOut, y, P.z + N.z * dOut);
  });
  const linerM = mesh(lg, liner, { cast: false }); linerM.renderOrder = 3; g.add(linerM);

  // flaps: long ones front and back, short ones on the sides
  const flaps = [];
  [[0, D / 2, W, D / 2], [Math.PI, D / 2, W, D / 2], [Math.PI / 2, W / 2, D, W / 2], [-Math.PI / 2, W / 2, D, W / 2]].forEach(([ry, r, len, fd], i) => {
    const holder = new THREE.Group(); holder.rotation.y = ry; g.add(holder);
    const hinge = new THREE.Group(); hinge.position.set(0, TOP + (i < 2 ? 0.48 : 0), r + 0.55); holder.add(hinge);
    const f = mesh(new THREE.BoxGeometry(len - 0.4, fd - 0.3, TH), card); f.position.set(0, (fd - 0.3) / 2, -TH / 2); hinge.add(f);
    flaps.push(hinge);
  });
  const api = {
    group: g, flaps, open: 1,
    anchors: { top: V3(0, TOP, 0), floor: V3(0, Y0 + 0.6, 0) },
    setOpen(k) { this.open = clamp(k); flaps.forEach((h, i) => { h.rotation.x = lerp(-Math.PI / 2, i < 2 ? 1.2 : 1.4, this.open); }); return this; },
    setFlaps(k) { return this.setOpen(k); },   // alias, removed after migration
  };
  api.setOpen(1);
  return api;
}

/** Sharps container, 1 gallon: a red polypropylene body 22 × 13.5 cm at the foot, 25 cm with the
 *  lid; the lid has a needle aperture under a hinged flap, the front a printed biohazard label
 *  and fill line.
 *  setOpen(0..1)   the aperture flap, shut to 110° open; open reads it back
 *  anchors.top     the aperture; floor, inside */
export function makeSharpsBin(mat, { color = toLinear('#d93a34') } = {}) {
  const g = new THREE.Group(), W0 = 22, D0 = 13.5, W1 = 24, D1 = 15, R = 2.2, H = 21;
  const red = mat.make.solid(color, 0.42), lidRed = mat.make.solid(new THREE.Color(color).multiplyScalar(0.82), 0.38);
  const P = V3();
  const side = sheet(96, 6, (u, v, p) => {
    rrPoint(lerp(W0, W1, v), lerp(D0, D1, v), R, u, P);
    p.set(P.x, 0.4 + v * (H - 0.4), P.z);
  }, true);
  g.add(mesh(side, red));
  const footG = new THREE.ExtrudeGeometry(roundedRectShape(W0 - 0.6, D0 - 0.6, R - 0.3), { depth: 0.4, bevelEnabled: true, bevelThickness: 0.2, bevelSize: 0.3, bevelSegments: 2 });
  footG.rotateX(-Math.PI / 2); footG.translate(0, 0.2, 0);
  g.add(mesh(footG, red));
  // lid: a rim band over the body top, a deck with the aperture cut through it
  const band = mesh(rbox(W1 + 0.6, 2.2, D1 + 0.6, R + 0.3), lidRed); band.position.y = H - 0.9; g.add(band);
  const AW = 11, AD = 4.2, AZ = 2.2;
  const deck = roundedRectShape(W1 - 0.2, D1 - 0.2, R);
  deck.holes.push(new THREE.Path(roundedRectShape(AW, AD, 1.6).getPoints(12).map((q) => new THREE.Vector2(q.x, q.y - AZ)).reverse()));
  const deckG = new THREE.ExtrudeGeometry(deck, { depth: 2.2, bevelEnabled: true, bevelThickness: 0.5, bevelSize: 0.4, bevelSegments: 3, curveSegments: 10 });
  deckG.rotateX(-Math.PI / 2); deckG.translate(0, H + 1.84, 0); deckG.computeVertexNormals();
  g.add(mesh(deckG, lidRed));
  const LT = H + 1.84 + 2.2 + 0.5;
  // the dark interior below the aperture, a guard plate with the needle slot
  const inside = mesh(new THREE.PlaneGeometry(AW, AD), mat.make.solid(toLinear('#3a0f0d'), 0.9), { cast: false });
  inside.rotation.x = -Math.PI / 2; inside.position.set(0, H + 0.4, AZ); g.add(inside);
  // flap hinged at the aperture's back edge
  const hinge = new THREE.Group(); hinge.position.set(0, LT + 0.05, AZ - AD / 2 - 0.6); g.add(hinge);
  const flap = mesh(rbox(AW + 1.6, 0.6, AD + 1.4, 0.8), red); flap.position.set(0, 0, (AD + 1.4) / 2); hinge.add(flap);
  const tab = mesh(rbox(3, 0.5, 1.2, 0.3), red); tab.position.set(0, 0.1, AD + 1.8); hinge.add(tab);
  const knuckle = mesh(new THREE.CylinderGeometry(0.45, 0.45, AW, 14), lidRed); knuckle.rotation.z = Math.PI / 2; knuckle.position.y = 0.3; hinge.add(knuckle);
  // carry handle moulded on the back of the lid
  const handle = mesh(rbox(10, 1.6, 1.4, 0.6), lidRed); handle.position.set(0, LT - 0.2, -D1 / 2 + 1.5); g.add(handle);

  // label on the sloped front face
  const lc = makeCanvas(768, 900), x = lc.getContext('2d');
  x.textAlign = 'center'; x.textBaseline = 'middle';
  drawBiohazard(x, 384, 230, 330, '#111111');
  x.fillStyle = '#111111'; x.font = `900 108px ${FONT}`; x.fillText('SHARPS', 384, 490);
  x.font = `800 58px ${FONT}`; x.fillText('BIOHAZARD', 384, 580);
  const lab = mesh(new THREE.PlaneGeometry(12.5, 12.5 * 900 / 768), mat.make.standard({ map: canvasTex(lc), transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 }), { cast: false });
  const tilt = Math.atan2((D1 - D0) / 2, H - 0.4), ly = 8.4;
  lab.rotation.x = tilt; lab.position.set(0, ly, lerp(D0, D1, (ly - 0.4) / (H - 0.4)) / 2 + 0.03); lab.renderOrder = 5; lab.userData.noSketch = true; g.add(lab);
  // fill line moulded round the body
  const fy = H * 0.85, fr = lerp(D0, D1, (fy - 0.4) / (H - 0.4)) / 2;
  const fc = makeCanvas(1024, 64), fx = fc.getContext('2d');
  fx.strokeStyle = '#111111'; fx.lineWidth = 6; fx.setLineDash([26, 16]); fx.beginPath(); fx.moveTo(0, 18); fx.lineTo(1024, 18); fx.stroke();
  fx.fillStyle = '#111111'; fx.font = `800 26px ${FONT}`; fx.textAlign = 'center'; fx.fillText('FULL', 512, 50);
  const fl = mesh(new THREE.PlaneGeometry(W1 - 4, 1.3), mat.make.standard({ map: canvasTex(fc), transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 }), { cast: false });
  fl.rotation.x = tilt; fl.position.set(0, fy, fr + 0.03); fl.renderOrder = 5; fl.userData.noSketch = true; g.add(fl);

  const api = {
    group: g, flap: hinge, open: 0,
    get lid() { return this.open; },   // alias, removed after migration
    anchors: { top: V3(0, LT, AZ), floor: V3(0, 0.62, 0) },
    setOpen(k) { this.open = clamp(k); hinge.rotation.x = -1.92 * this.open; return this; },
    setLid(k) { return this.setOpen(k); },   // alias, removed after migration
  };
  api.setOpen(0);
  return api;
}

/** Autoclave biohazard bag in a chrome wire stand, 36 cm across, 56 cm tall: the orange bag
 *  hangs inside, its mouth cuffed over the top ring, printed BIOHAZARD with the symbol.
 *  color: orange (autoclave, default) or red.
 *  setFill(0..1)   waste fills the bag from the bottom: the bag below the level presses out to
 *                  the frame, above it the folds stay slack
 *  anchors.top (centre of the mouth), floor (the bag's bottom, or the top of the waste) */
export function makeBiohazardBag(mat, { color = toLinear('#ee7a35') } = {}) {
  const g = new THREE.Group(), R = 17, H = 55, YB = 2.2;
  const chrome = brightChrome(mat);
  const ringAt = (r, y, t = 0.38) => { const m = mesh(new THREE.TorusGeometry(r, t, 10, 72), chrome); m.rotation.x = Math.PI / 2; m.position.y = y; g.add(m); };
  ringAt(R, H); ringAt(R - 0.2, H * 0.5, 0.3); ringAt(R - 0.6, 1.2, 0.42);
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    g.add(tube([[Math.sin(a) * (R - 0.6), 1.2, Math.cos(a) * (R - 0.6)], [Math.sin(a) * (R - 0.3), H * 0.5, Math.cos(a) * (R - 0.3)], [Math.sin(a) * R, H, Math.cos(a) * R]], 0.38, chrome, 16, 8));
    const ft = mesh(new THREE.SphereGeometry(0.9, 12, 8), mat.rubber); ft.scale.y = 0.6; ft.position.set(Math.sin(a) * (R - 0.6), 0.56, Math.cos(a) * (R - 0.6)); g.add(ft);
  }
  for (const a of [0, Math.PI / 2]) { const c = mesh(new THREE.CylinderGeometry(0.3, 0.3, 2 * (R - 0.8), 8), chrome); c.rotation.set(0, a, Math.PI / 2); c.position.y = 1.2; g.add(c); }

  // print: u around (front at u = 0.5), v down the bag from the cuff's hem
  const cw = 2048, ch = 1024, c = makeCanvas(cw, ch), x = c.getContext('2d');
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, cw, ch);
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#111111';
  [0.5, 0.0, 1.0].forEach((u) => {
    const cx = u * cw;
    drawBiohazard(x, cx, 330, 230, '#111111');
    x.font = `900 66px ${FONT}`; x.fillText('BIOHAZARD', cx, 500);
    x.font = `700 34px ${FONT}`; x.fillText('AUTOCLAVABLE', cx, 556);
  });
  // the cuff turns the bag inside out, so its print runs upside down
  x.save(); x.translate(cw / 2, 70); x.scale(1, -1); x.font = `800 44px ${FONT}`;
  for (let k = -3; k <= 3; k++) x.fillText('BIOHAZARD', k * 300, 0);
  x.restore();
  const bagTex = canvasTex(c); bagTex.flipY = false;
  const bagM = mat.make.standard({ color, map: bagTex, roughness: 0.5, side: THREE.DoubleSide });

  const S0 = 0.14, S1 = 0.19, Rin = R - 0.75;
  let fill = 0;
  const shape = (u, v, p) => {
    const th = 2 * Math.PI * u - Math.PI;
    let r, y, fA;
    const folds = Math.sin(th * 9 + 0.7) * 0.7 + Math.sin(th * 17 + 2.1) * 0.35 + Math.sin(th * 4 + 1.0) * 0.4;
    if (v < S0) { const t = v / S0; r = R + 0.7; y = lerp(H - 8, H, t); fA = 0.55 * (1 - t) + 0.15; }
    else if (v < S1) { const a = ((v - S0) / (S1 - S0)) * Math.PI; r = R + Math.cos(a) * 0.7; y = H + Math.sin(a) * 0.7; fA = 0.12; }
    else {
      const t = (v - S1) / (1 - S1), yL = YB + 4 + fill * (H - YB - 10);
      if (t < 0.85) { y = lerp(H, YB + 3, t / 0.85); r = Rin; }
      else { const w = (t - 0.85) / 0.15; r = Rin * Math.cos(w * Math.PI / 2); y = YB + 3 * (1 - Math.sin(w * Math.PI / 2)); }
      const slack = fill > 0.02 ? ss(yL - 2, yL + 6, y) : 1;
      const sag = Math.min(1, (H - y) / 6);
      fA = lerp(0.12, 1.3, Math.min(slack, sag));
      r -= 1.6 * Math.min(slack, sag) * Math.sin(Math.PI * clamp((H - y) / (H - YB)));
      if (t >= 0.85) fA *= 1 - (t - 0.85) / 0.15;
    }
    r += folds * fA;
    p.set(Math.sin(th) * r, y, Math.cos(th) * r);
  };
  const bagG = sheet(120, 70, shape, true);
  const bag = mesh(bagG, bagM); g.add(bag);

  // waste: a lumpy top of gloves, tips and wipes at the fill level
  const rnd = seeded(11), palette = ['#9bc0ea', '#f3f3ef', '#f0d36b', '#d7dde3', '#8fd0c0', '#f3f3ef'].map((h) => new THREE.Color(toLinear(h)));
  const lumps = Array.from({ length: 26 }, () => ({ a: rnd() * 6.283, d: Math.sqrt(rnd()) * 0.9, h: 0.6 + rnd() * 1.4, s: 0.12 + rnd() * 0.12, c: palette[Math.floor(rnd() * palette.length)] }));
  const wasteG = sheet(48, 14, (u, v, p) => {
    const a = u * 6.283, d = v, px = Math.sin(a) * d, pz = Math.cos(a) * d;
    let h = 0;
    lumps.forEach((l) => { const dx = px - Math.sin(l.a) * l.d, dz = pz - Math.cos(l.a) * l.d, q = Math.exp(-(dx * dx + dz * dz) / (l.s * l.s)); h = Math.max(h, l.h * q); });
    p.set(px * (Rin - 1.2), h * (1 - d ** 6) - 0.6 * d ** 2, pz * (Rin - 1.2));
  });
  const col = new Float32Array(wasteG.attributes.position.count * 3);
  for (let i = 0; i < wasteG.attributes.position.count; i++) {
    const px = wasteG.attributes.position.getX(i) / (Rin - 1.2), pz = wasteG.attributes.position.getZ(i) / (Rin - 1.2);
    let best = 1e9, cc = palette[0];
    lumps.forEach((l) => { const dd = (px - Math.sin(l.a) * l.d) ** 2 + (pz - Math.cos(l.a) * l.d) ** 2; if (dd < best) { best = dd; cc = l.c; } });
    col.set([cc.r, cc.g, cc.b], i * 3);
  }
  wasteG.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const waste = mesh(wasteG, mat.make.standard({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide })); g.add(waste);

  const pos = bagG.attributes.position, tmp = V3();
  const api = {
    group: g, bag, fill: 0,
    anchors: { top: V3(0, H, 0), floor: V3(0, YB, 0) },
    setFill(k) {
      fill = this.fill = clamp(k);
      for (let j = 0, i = 0; j <= 70; j++) for (let q = 0; q <= 120; q++, i++) { shape(q / 120, j / 70, tmp); pos.setXYZ(i, tmp.x, tmp.y, tmp.z); }
      pos.needsUpdate = true; bagG.computeVertexNormals(); bagG.computeBoundingSphere();
      const yL = YB + 4 + fill * (H - YB - 10);
      waste.visible = fill > 0.02; waste.position.y = yL - 0.8;
      const s = fill > 0.02 ? 1 : 0.1; waste.scale.set(1, s, 1);
      this.anchors.floor.y = fill > 0.02 ? yL : YB;
      return this;
    },
  };
  api.setFill(0.3);
  return api;
}

/** Chemical spill kit in a 20 L safety-yellow pail, 30 cm across, 36 cm tall: a stacking-ribbed
 *  body, a lid with a tear strip, a wire bail laid back, a printed SPILL KIT label; inside,
 *  grey absorbent pillows and a stack of white pads.
 *  setOpen(0..1)   lifts the lid and tips it back off the rim; open reads it back
 *  anchors.top     centre of the rim; floor, on top of the contents */
export function makeSpillKit(mat, { color = toLinear('#f3c531') } = {}) {
  const g = new THREE.Group();
  const yellow = mat.make.solid(color, 0.45), lidY = mat.make.solid(new THREE.Color(color).multiplyScalar(0.9), 0.42);
  const prof = [[0, 0.02], [12.6, 0.02], [13.1, 0.3], [13.3, 1.2], [13.4, 2.0], [14.25, 28.5], [14.9, 29.2], [14.9, 30.4], [14.5, 30.8], [14.6, 32.5], [15.2, 33.2], [15.2, 34.4], [14.7, 34.6]];
  g.add(mesh(lathe(prof, 64), yellow));
  const inner = mesh(lathe([[14.65, 34.55], [14.0, 33], [13.0, 1.2], [0, 1.2]], 64), mat.make.solid(new THREE.Color(color).multiplyScalar(0.75), 0.6, { side: THREE.BackSide }), { cast: false });
  g.add(inner);
  const RIM = 34.6;
  // label wrapped on the taper
  const rAt = (y) => 13.4 + ((y - 2) * (14.25 - 13.4)) / (28.5 - 2) + 0.03;
  const y0 = 8, y1 = 25;
  g.add(wrapLabel({ rTop: rAt(y1), rBot: rAt(y0), y0, y1, arc: 1.7, w: 900, draw: (x, w, h) => {
    x.fillStyle = '#ffffff'; roundRect(x, 4, 4, w - 8, h - 8, 24); x.fill();
    x.fillStyle = '#111111'; roundRect(x, 4, 4, w - 8, h * 0.36, 24); x.fill(); x.fillRect(4, h * 0.2, w - 8, h * 0.16);
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = '#f3c531'; x.font = `900 ${Math.round(h * 0.2)}px ${FONT}`; x.fillText('SPILL KIT', w / 2, h * 0.19);
    x.fillStyle = '#c62f2f'; x.font = `800 ${Math.round(h * 0.1)}px ${FONT}`; x.fillText('CHEMICAL', w / 2, h * 0.47);
    x.fillStyle = '#111111'; x.font = `600 ${Math.round(h * 0.065)}px ${FONT}`;
    x.fillText('Absorbent pillows · pads · gloves', w / 2, h * 0.62); x.fillText('Disposal bags · ties', w / 2, h * 0.71);
    x.font = `700 ${Math.round(h * 0.07)}px ${FONT}`; x.fillText('Break seal in an emergency', w / 2, h * 0.85);
  } }));
  // bail: ears on the sides, the wire laid back
  for (const s of [-1, 1]) { const ear = mesh(rbox(1.2, 2.6, 2.6, 0.4), yellow); ear.position.set(s * 14.7, 29.4, 0); g.add(ear); }
  const bail = new THREE.Group(); bail.position.y = 30.6; bail.rotation.x = -1.32; g.add(bail);
  const bp = []; for (let i = 0; i <= 24; i++) { const a = (i / 24) * Math.PI; bp.push([Math.cos(a) * 15.5, Math.sin(a) * 15.5, 0]); }
  bail.add(tube(bp, 0.22, mat.steel, 80, 8));
  const gripM = mesh(new THREE.CylinderGeometry(0.75, 0.75, 8, 18), mat.make.solid(toLinear('#2b3138'), 0.5)); gripM.rotation.z = Math.PI / 2; gripM.position.y = 15.5; bail.add(gripM);

  // contents: a stack of pads, two pillows laid across on top
  const pads = mat.make.standard({ color: toLinear('#f4f5f2'), roughness: 0.95 });
  for (let i = 0; i < 8; i++) { const p = mesh(rbox(15, 0.55, 9, 0.3), pads); p.position.set(0.3 * Math.sin(i * 2), 25.5 + i * 0.58, 7.6 + 0.3 * Math.cos(i * 3)); p.rotation.y = 0.05 * Math.sin(i * 5); g.add(p); }
  const pil = mat.make.standard({ color: toLinear('#a9b6c4'), roughness: 0.92 });
  const pg = pillowGeo(21, 4.6, 6.4);
  [[-8.6, 28.6, 0.06], [-2.2, 29.4, -0.1], [3.8, 30.4, 0.12]].forEach(([z, y, r], i) => { const p = mesh(pg, pil); p.position.set(0, y, z); p.rotation.set(i === 2 ? -0.35 : 0, r, 0); g.add(p); });
  const slip = mesh(rbox(9, 0.2, 5, 0.3), mat.make.solid(toLinear('#f3c531'), 0.5)); slip.position.set(-3, 28.6, 9.4); slip.rotation.set(0.25, 0.3, 0); g.add(slip);

  // lid: a domed disc with a skirt over the rim and a tear-strip band
  // hinged on the back edge of its skirt
  const lid = new THREE.Group(), PZ = -15.9, PY = RIM - 1.4;
  lid.position.set(0, PY, PZ); g.add(lid);
  const lidG = lathe([[0, 2.0], [10, 1.9], [14.8, 1.4], [15.7, 1.2], [15.8, -0.6], [15.9, -1.8], [15.6, -2.0], [15.35, -1.8], [15.3, 0.6], [14.6, 0.9], [0, 1.2]], 64);
  lidG.translate(0, 2, -PZ);
  lid.add(mesh(lidG, lidY));
  const strip = mesh(new THREE.CylinderGeometry(16.0, 16.0, 0.9, 64, 1, true), mat.make.solid(toLinear('#e0a51c'), 0.4)); strip.position.set(0, 0.8, -PZ); lid.add(strip);
  const tear = mesh(rbox(2.4, 1.2, 1.2, 0.3), mat.make.solid(toLinear('#c62f2f'), 0.45)); tear.position.set(0, 0.2, -PZ + 16.2); lid.add(tear);
  const api = {
    group: g, lid, open: 0,
    anchors: { top: V3(0, RIM, 0), floor: V3(0, 32, 0) },
    setLid(k) { return this.setOpen(k); },   // alias, removed after migration
    setOpen(k) {
      this.open = clamp(k);
      lid.position.set(0, PY + 0.4 * ss(0, 0.15, this.open), PZ);
      lid.rotation.x = -1.8 * ss(0.05, 1, this.open);
      return this;
    },
  };
  api.setOpen(0);
  return api;
}
