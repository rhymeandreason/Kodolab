/* Bench consumables: wipes box, glove box and glove, goggles, sealing film, foil, labelling tape,
 * pH strips and their chart. Origin at the centre of the base unless noted. */
import * as THREE from 'three';
import { V2, V3, clamp } from '../core/math.js';
import { mesh, lathe, wrapLabel } from '../core/geometry.js';
import { FONT, makeCanvas, canvasTex, roundRect } from '../core/canvas.js';
import { toLinear } from '../materials.js';
import { sheet, live, paint, weld } from './shapes.js';
import { prop, testsPH, testsGlucose } from './behaviours.js';

const hexOf = (c) => (typeof c === 'string' ? toLinear(c) : c);
/** A picked hex mixed toward white (k = 1) or black (k = −1), as a css hex. */
const tint = (hex, k) => '#' + new THREE.Color(hex).lerp(new THREE.Color(k < 0 ? 0x000000 : 0xffffff), Math.abs(k)).getHexString();
function text(x, s, px, py, size, { weight = 700, color = '#1b2430', align = 'center', maxW = 1e4 } = {}) {
  x.font = `${weight} ${size}px ${FONT}`;
  const w = x.measureText(s).width;
  if (w > maxW) x.font = `${weight} ${Math.floor(size * maxW / w)}px ${FONT}`;
  x.fillStyle = color; x.textAlign = align; x.textBaseline = 'middle'; x.fillText(s, px, py);
}

/** Box with printed faces: faces { px, nx, py, pz, nz } are draw(ctx, w, h). Canvas left on ±x faces
 *  is the front (+z) for px and the back for nx; on py the canvas top is the back (−z). */
function printedBox(mat, W, H, D, faces, base = '#ffffff', ppc = 36) {
  const dims = { px: [D, H], nx: [D, H], py: [W, D], ny: [W, D], pz: [W, H], nz: [W, H] };
  const plain = mat.make.solid(toLinear(base), 0.7);
  const mats = Object.keys(dims).map((k) => {
    if (!faces[k]) return plain;
    const [a, b] = dims[k], c = makeCanvas(Math.min(1024, Math.round(a * ppc)), Math.min(1024, Math.round(b * ppc)));
    const x = c.getContext('2d');
    x.fillStyle = base; x.fillRect(0, 0, c.width, c.height);
    faces[k](x, c.width, c.height);
    return mat.make.standard({ map: canvasTex(c), roughness: 0.62 });
  });
  const geo = new THREE.BoxGeometry(W, H, D);
  geo.translate(0, H / 2 + 0.015, 0);
  return mesh(geo, mats);
}

/** A perforated pop-up opening printed on a top face: dark slot inside a torn-card rim. */
function slot(x, cx, cy, rx, ry) {
  x.fillStyle = '#d9dde1'; x.beginPath(); x.ellipse(cx, cy, rx * 1.08, ry * 1.18, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#2a2f36'; x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); x.fill();
}

/** Delicate-task wipes box, 21.5 × 11.8 × 6.2 cm, a wipe standing out of the pop-up slot.
 *  setPopped(0..1) pulls the wipe out (0 hides it). anchors.wipe is the slot. */
export function makeWipesBox(mat, { color = '#76b86a' } = {}) {
  const W = 21.5, D = 11.8, H = 6.2, ppc = 40;
  const band = (x, w, h) => {
    x.fillStyle = color; x.fillRect(0, 0, w, h * 0.3); x.fillRect(0, h * 0.86, w, h * 0.14);
    x.fillStyle = tint(color, 0.45); x.fillRect(0, h * 0.3, w, h * 0.035);
  };
  const front = (x, w, h) => {
    band(x, w, h);
    text(x, 'DELICATE TASK WIPERS', w * 0.06, h * 0.5, h * 0.16, { weight: 800, align: 'left', maxW: w * 0.62 });
    text(x, 'low-lint · 1-ply · 280 wipes', w * 0.06, h * 0.7, h * 0.09, { weight: 600, color: '#4b5866', align: 'left', maxW: w * 0.6 });
    text(x, '11 × 21 cm', w * 0.94, h * 0.6, h * 0.12, { color: tint(color, -0.25), align: 'right' });
    text(x, 'LAB WIPES', w * 0.06, h * 0.15, h * 0.13, { color: '#ffffff', align: 'left' });
  };
  const end = (x, w, h) => { band(x, w, h); text(x, '280', w / 2, h * 0.55, h * 0.2, { weight: 800 }); text(x, 'WIPES', w / 2, h * 0.73, h * 0.09, { color: '#4b5866' }); };
  const top = (x, w, h) => {
    x.strokeStyle = color; x.lineWidth = h * 0.06; x.strokeRect(0, 0, w, h);
    x.fillStyle = color; x.fillRect(0, 0, w * 0.18, h); x.fillRect(w * 0.82, 0, w * 0.18, h);
    slot(x, w / 2, h / 2, 3.6 * ppc, 1.1 * ppc);
    x.save(); x.translate(w * 0.09, h / 2); x.rotate(-Math.PI / 2); text(x, 'LAB WIPES', 0, 0, h * 0.11, { color: '#fff' }); x.restore();
  };
  const g = new THREE.Group();
  g.add(printedBox(mat, W, H, D, { pz: front, nz: front, px: end, nx: end, py: top }, tint(color, 0.86), ppc));
  // the wipe: pinched to the slot at its foot, flaring into a soft folded sheet above
  const geo = sheet(24, 14, (u, v, p) => {
    const s = u - 0.5, w = 6.5 + 7 * v * v;
    p.set(s * w, v * 7.5, 0.45 * Math.sin(u * Math.PI * 3 + v * 2) * v + 1.4 * v * v * (1 - 4 * s * s) - 0.6 * v);
  });
  const wipe = mesh(geo, mat.make.standard({ color: toLinear('#fbfbf8'), roughness: 0.95, side: THREE.DoubleSide }), { cast: true });
  wipe.position.y = H - 0.6;
  g.add(wipe);
  const api = {
    group: g, wipe, anchors: { wipe: V3(0, H + 0.015, 0), top: V3(0, H + 0.015, 0) },
    setPopped(k) { wipe.visible = k > 0.01; wipe.scale.set(0.6 + 0.4 * k, Math.max(0.01, k), 1); },
  };
  api.setPopped(1);
  return api;
}

export const GLOVE_COLORS = { purple: '#7b62c9', blue: '#3f86d9', black: '#26282d', white: '#e9ecef' };

// flat glove outline, cuff at x = 0, fingers toward +x, thumb on +y (cm, medium)
function gloveShape() {
  const pts = [[0, -4.4], [6.5, -4.05], [9, -4.5], [13.2, -4.55]];
  const finger = (sx, sy, dx, dy, len, w) => {
    const nx = -dy, ny = dx, r = w / 2, ex = sx + dx * (len - r), ey = sy + dy * (len - r);
    pts.push([sx - nx * r, sy - ny * r], [ex - nx * r, ey - ny * r]);
    for (let i = 1; i < 8; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 8; pts.push([ex + (dx * Math.cos(a) + nx * Math.sin(a)) * r, ey + (dy * Math.cos(a) + ny * Math.sin(a)) * r]); }
    pts.push([ex + nx * r, ey + ny * r], [sx + nx * r, sy + ny * r]);
  };
  finger(15.4, -3.45, 0.99, -0.12, 5.2, 1.6);
  finger(14.6, -1.45, 1, -0.04, 7.0, 1.82);
  finger(14.3, 0.62, 1, 0, 7.8, 1.92);
  finger(14.6, 2.72, 0.997, 0.07, 7.0, 1.82);
  finger(10.2, 3.6, 0.82, 0.57, 6.4, 2.4);
  pts.push([6.5, 4.1], [0, 4.4]);
  return new THREE.Shape(pts.map(([x, y]) => V2(x, y)));
}
let GLOVE_GEO = null;
const gloveGeo = () => {
  if (!GLOVE_GEO) {
    GLOVE_GEO = new THREE.ExtrudeGeometry(gloveShape(), { depth: 0.04, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.1, bevelSegments: 2, curveSegments: 6 });
    GLOVE_GEO.userData.shared = true;
  }
  return GLOVE_GEO;
};
const gloveMat = (mat, color) => mat.make.standard({ color: hexOf(GLOVE_COLORS[color] ?? color), roughness: 0.5 });

/** Nitrile glove lying flat, 22 cm cuff to fingertip, thumb toward −z. color: a GLOVE_COLORS name or hex.
 *  anchors.cuff, anchors.tip (middle fingertip). */
export function makeGlove(mat, { color = 'purple' } = {}) {
  const geo = gloveGeo().clone();
  geo.rotateX(-Math.PI / 2); geo.translate(-11, 0.09, 0);
  const g = new THREE.Group();
  g.add(mesh(geo, gloveMat(mat, color)));
  return { group: g, anchors: { cuff: V3(-11, 0.18, 0), tip: V3(11.1, 0.18, -0.62) } };
}

/** Split triangles until no edge is longer than max, so a flat cap face can bend. */
function subdivide(geo, max) {
  const p = geo.attributes.position, out = [], A = V3(), B = V3(), C = V3();
  const split = (a, b, c, depth) => {
    const ab = a.distanceTo(b), bc = b.distanceTo(c), ca = c.distanceTo(a), L = Math.max(ab, bc, ca);
    if (L <= max || depth > 12) { out.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z); return; }
    if (L === ab) { const m = a.clone().lerp(b, 0.5); split(a, m, c, depth + 1); split(m, b, c, depth + 1); }
    else if (L === bc) { const m = b.clone().lerp(c, 0.5); split(a, b, m, depth + 1); split(a, m, c, depth + 1); }
    else { const m = c.clone().lerp(a, 0.5); split(a, b, m, depth + 1); split(m, b, c, depth + 1); }
  };
  for (let i = 0; i < p.count; i += 3) split(A.fromBufferAttribute(p, i).clone(), B.fromBufferAttribute(p, i + 1).clone(), C.fromBufferAttribute(p, i + 2).clone(), 0);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  return g;
}

/** The glove sheet stood up out of a slot: s < s0 goes down into the box (squashed to depth),
 *  the rest bends over radius R by up to phi and runs straight. Width along x, falls toward +z. */
function poppedGlove(s0, R, phi, depth) {
  const geo = subdivide(gloveGeo(), 0.9), p = geo.attributes.position, k = Math.min(1, depth / s0);
  for (let i = 0; i < p.count; i++) {
    const s = p.getX(i), w = p.getY(i), t = p.getZ(i) - 0.02 + 0.3 * Math.sin(s * 1.3 + w) * Math.sin(w * 0.9) * Math.min(1, s / 6);
    let y, z;
    if (s < s0) { y = -(s0 - s) * k; z = -t; }
    else {
      const a = Math.min(phi, (s - s0) / R), rest = Math.max(0, s - s0 - phi * R);
      y = R * Math.sin(a) + rest * Math.cos(a) + t * Math.sin(a);
      z = R * (1 - Math.cos(a)) + rest * Math.sin(a) - t * Math.cos(a);
    }
    p.setXYZ(i, -w, y, z);
  }
  geo.computeVertexNormals();
  return weld(geo);
}

/** Box of 100 nitrile exam gloves, 24 × 12.5 × 6.6 cm, two gloves out of the top opening.
 *  color: a GLOVE_COLORS name or hex, for gloves and print; size: the printed size. */
export function makeGloveBox(mat, { color = 'purple', size = 'M' } = {}) {
  const W = 24, D = 12.5, H = 6.6, ppc = 40, ink = GLOVE_COLORS[color] ?? color;
  const front = (x, w, h) => {
    x.fillStyle = ink; x.fillRect(0, h * 0.78, w, h * 0.22); x.fillRect(0, 0, w, h * 0.05);
    text(x, 'NITRILE EXAM GLOVES', w * 0.05, h * 0.3, h * 0.15, { weight: 800, align: 'left', maxW: w * 0.68 });
    text(x, 'powder-free · 100 gloves', w * 0.05, h * 0.52, h * 0.095, { weight: 600, color: '#4b5866', align: 'left' });
    text(x, 'ambidextrous · textured fingertips', w * 0.05, h * 0.89, h * 0.08, { weight: 600, color: '#fff', align: 'left' });
    x.fillStyle = ink; roundRect(x, w * 0.8, h * 0.14, h * 0.5, h * 0.5, h * 0.06); x.fill();
    text(x, size, w * 0.8 + h * 0.25, h * 0.4, h * 0.36, { weight: 800, color: '#fff' });
  };
  const end = (x, w, h) => {
    x.fillStyle = ink; x.fillRect(0, h * 0.78, w, h * 0.22);
    text(x, size, w / 2, h * 0.4, h * 0.42, { weight: 800, color: ink });
    text(x, 'NITRILE', w / 2, h * 0.89, h * 0.1, { color: '#fff' });
  };
  const top = (x, w, h) => {
    x.fillStyle = ink; x.fillRect(0, 0, w, h);
    x.fillStyle = tint(ink, 0.86); roundRect(x, w * 0.25, h * 0.14, w * 0.5, h * 0.72, h * 0.08); x.fill();
    slot(x, w / 2, h / 2, 5.2 * ppc, 2.1 * ppc);
    text(x, `NITRILE · ${size}`, w * 0.125, h / 2, h * 0.1, { color: '#fff', maxW: w * 0.22 });
  };
  const g = new THREE.Group();
  g.add(printedBox(mat, W, H, D, { pz: front, nz: front, px: end, nx: end, py: top }, tint(ink, 0.86), ppc));
  const m = gloveMat(mat, color);
  const a = mesh(poppedGlove(15, 1.1, 1.5, 5.5), m);
  a.position.set(-0.6, H - 0.3, -0.4); a.rotation.y = 0.12;
  const b = mesh(poppedGlove(18.5, 2.2, 0.75, 5.5), m);
  b.position.set(1.0, H - 0.4, 0.5); b.rotation.y = Math.PI + 0.25;
  g.add(a, b);
  return { group: g, anchors: { top: V3(0, H + 0.015, 0) } };
}

/** Indirect-vent safety goggles, 17.5 cm wide, resting on their lower edge, lens toward +z, the
 *  elastic strap looped behind. frame: the soft frame's colour. anchors.lens = the lens centre. */
export function makeGoggles(mat, { frame = '#3a4a63', strap = '#262a31' } = {}) {
  const R = 9.4, TH = 1.08, YC = 3.6, HH = 2.9, Z0 = 2.2;
  const notch = (u) => 1.9 * Math.exp(-((u / 0.2) ** 2));
  // a point on the wrap: u across (−1..1), y height, d toward the face, e flares the outline outward
  const at = (u, y, d = 0, e = 0, out = V3()) => {
    const uu = u * (1 + 0.05 * e), yy = YC + (y - YC) * (1 + 0.13 * e), th = uu * TH, r = R - d;
    return out.set(r * Math.sin(th), yy, r * Math.cos(th) - R + Z0);
  };
  const rim = (f, out) => { // f around the outline, 0..1
    const a = f * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), u = Math.sign(c) * Math.abs(c) ** (1 / 3);
    return [u, YC + HH * s + (s < 0 ? notch(u) * -s : 0)];
  };
  const g = new THREE.Group(), frameMat = mat.make.standard({ color: toLinear(frame), roughness: 0.55, side: THREE.DoubleSide });
  const lens = mesh(sheet(48, 16, (u, v, p) => {
    const uu = u * 2 - 1, hh = HH * Math.sqrt(Math.max(0, 1 - uu ** 6)), lo = YC - hh + notch(uu), hi = YC + hh;
    at(uu * 0.995, lo + (hi - lo) * v, 0, 0, p);
  }), mat.make.plastic({ color: '#e6eef5', opacity: 0.22 }), { cast: false });
  lens.renderOrder = 3;
  const skirt = mesh(sheet(96, 6, (u, v, p) => { const [uu, y] = rim(u); at(uu, y, v * 3.4, 0.25 + 1.1 * v - 0.5 * v * v, p); }), frameMat);
  const ring = Array.from({ length: 72 }, (_, i) => { const [uu, y] = rim(i / 72); return at(uu, y, 0.05, 0.2); });
  const lip = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ring, true), 144, 0.2, 8, true), frameMat);
  g.add(lens, skirt, lip);
  // vent caps along the top of the skirt
  for (const u of [-0.62, -0.22, 0.22, 0.62]) {
    const p = at(u, YC + HH * 1.08, 1.6, 0.9), cap = mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.35, 16), frameMat);
    cap.position.copy(p); cap.position.y += 0.15; cap.rotation.z = -u * TH * 0.3;
    g.add(cap);
  }
  // strap: lugs at the sides, an elastic band standing in a loop behind
  const sm = mat.make.standard({ color: toLinear(strap), roughness: 0.8, side: THREE.DoubleSide });
  const L = at(-1.02, YC, 2.2, 1.1), Rr = at(1.02, YC, 2.2, 1.1);
  const path = new THREE.CatmullRomCurve3([Rr, V3(Rr.x + 0.6, YC, Rr.z - 3), V3(7.4, YC, -9), V3(0, YC, -12.5), V3(-7.4, YC, -9), V3(L.x - 0.6, YC, L.z - 3), L]);
  g.add(mesh(sheet(80, 1, (u, v, p) => { p.copy(path.getPointAt(u)); p.y += (v - 0.5) * 2.2; }), sm));
  for (const s of [-1, 1]) {
    const lug = mesh(new THREE.BoxGeometry(0.5, 2.6, 1.4), frameMat);
    lug.position.copy(s < 0 ? L : Rr); lug.rotation.y = s * TH * 1.02;
    g.add(lug);
  }
  const buckle = mesh(new THREE.BoxGeometry(0.35, 2.7, 1.6), mat.make.solid(toLinear('#4b5563'), 0.4));
  buckle.position.copy(path.getPointAt(0.3)); buckle.rotation.y = Math.atan2(path.getTangentAt(0.3).x, path.getTangentAt(0.3).z);
  g.add(buckle);
  return { group: g, anchors: { lens: V3(0, YC, Z0) } };
}

/** Sealing film (paraffin film) dispenser: a carton with a sloped open front, the 10 cm roll on its
 *  core, the film over a serrated cutter on the front edge. setTail(0..1) pulls film out past the
 *  cutter (up to 3 cm). color: the carton's print. anchors.cutter is the middle of the cutting edge. */
export function makeParafilmRoll(mat, { color = '#dc6a5c' } = {}) {
  const W = 11.3, D = 10.5, H = 9.5, T = 0.25, FH = 3.0, RC = V3(0, 4.0, -1.2), RR = 3.0;
  const g = new THREE.Group(), card = mat.make.solid(toLinear(color), 0.62), dark = tint(color, -0.3);
  const side = new THREE.Shape([[-D / 2, 0], [D / 2, 0], [D / 2, FH], [-1.4, H], [-D / 2, H]].map(([z, y]) => V2(z, y)));
  const c = makeCanvas(420, 380), x = c.getContext('2d');
  x.fillStyle = color; x.fillRect(0, 0, 420, 380);
  x.fillStyle = dark; x.fillRect(0, 290, 420, 90);
  x.fillStyle = '#f6f3ec'; x.fillRect(0, 150, 420, 4); x.fillRect(0, 270, 420, 4);
  text(x, 'SEALING FILM', 150, 198, 36, { weight: 800, color: '#fff', maxW: 250 });
  text(x, '10 cm × 38 m', 150, 242, 22, { weight: 600, color: tint(color, 0.7) });
  text(x, 'stretch · seal · cut', 210, 335, 24, { color: '#fff' });
  for (const s of [-1, 1]) {
    const tex = canvasTex(c); tex.repeat.set(-s / D, 1 / H); tex.offset.set(0.5, 0);
    const geo = new THREE.ExtrudeGeometry(side, { depth: T, bevelEnabled: false });
    geo.rotateY(-Math.PI / 2);
    const m = mesh(geo, [mat.make.standard({ map: tex, roughness: 0.62 }), card]);
    m.position.set(s < 0 ? -W / 2 + T : W / 2, 0.015, 0);
    g.add(m);
  }
  const box = (w, h, d, px, py, pz, m = card) => { const b = mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(px, py, pz); g.add(b); return b; };
  const kraft = mat.make.solid(toLinear('#b89a72'), 0.85);
  box(W - 2 * T, T, D, 0, 0.015 + T / 2, 0, kraft);
  box(W - 2 * T, H, T, 0, 0.015 + H / 2, -D / 2 + T / 2);
  box(W - 2 * T, FH, T, 0, 0.015 + FH / 2, D / 2 - T / 2, mat.make.solid(toLinear(dark), 0.6));
  box(W - 2 * T, T, D / 2 - 1.4, 0, H - T / 2 + 0.015, (-D / 2 - 1.4) / 2);
  // cutter: a steel sawtooth strip on the front edge
  const teeth = [[-W / 2 + T, 0]];
  for (let i = 0, n = 44; i <= n; i++) teeth.push([-W / 2 + T + ((W - 2 * T) * i) / n, i % 2 ? 0.45 : 0.15]);
  teeth.push([W / 2 - T, 0]);
  const cut = mesh(new THREE.ExtrudeGeometry(new THREE.Shape(teeth.map(([a, b]) => V2(a, b))), { depth: 0.04, bevelEnabled: false }), mat.steel);
  cut.position.set(0, FH - 0.08, D / 2 + 0.005); cut.rotation.x = -0.35;
  g.add(cut);
  // roll: waxy film around a cardboard core, layers on the ends
  const ec = makeCanvas(256, 256), ex = ec.getContext('2d');
  ex.fillStyle = '#e9e5d6'; ex.fillRect(0, 0, 256, 256);
  for (let r = 82; r < 128; r += 3) { ex.strokeStyle = r % 2 ? '#d6d0bd' : '#f4f1e6'; ex.lineWidth = 1.5; ex.beginPath(); ex.arc(128, 128, r, 0, Math.PI * 2); ex.stroke(); }
  ex.fillStyle = '#b48a5a'; ex.beginPath(); ex.arc(128, 128, 80, 0, Math.PI * 2); ex.fill();
  ex.fillStyle = '#4a3b2c'; ex.beginPath(); ex.arc(128, 128, 68, 0, Math.PI * 2); ex.fill();
  const filmMat = mat.make.physical({ color: toLinear('#efece2'), roughness: 0.35, clearcoat: 0.4 });
  const rollEnd = mat.make.standard({ map: canvasTex(ec), roughness: 0.5 });
  const roll = mesh(new THREE.CylinderGeometry(RR, RR, 10.2, 48), [filmMat, rollEnd, rollEnd]);
  roll.rotation.z = Math.PI / 2; roll.position.copy(RC);
  g.add(roll);
  // film: off the front of the roll, down to the cutter, then the tail
  const film = mat.make.physical({ color: toLinear('#eeeadb'), roughness: 0.4, side: THREE.DoubleSide, transparent: true, opacity: 0.8, depthWrite: false });
  const edge = V3(0, FH + 0.12, D / 2 + 0.02), a0 = Math.atan2(edge.y - RC.y, edge.z - RC.z);
  const at0 = a0 + Math.acos(RR / Math.hypot(edge.y - RC.y, edge.z - RC.z)), tz = RC.z + RR * Math.cos(at0), ty = RC.y + RR * Math.sin(at0);
  const run = mesh(sheet(1, 1, (u, v, p) => p.set((v - 0.5) * 10.2, ty + (edge.y - ty) * u, tz + (edge.z - tz) * u)), film);
  const tail = mesh(sheet(1, 1, (u, v, p) => p.set((v - 0.5) * 10.2, -u, edge.z + 0.03 + u * 0.12)), film);
  tail.position.y = edge.y;
  g.add(run, tail);
  const api = {
    group: g, anchors: { cutter: V3(0, FH + 0.3, D / 2 + 0.05), top: V3(0, H, 0) },
    sealer: { kind: 'parafilm', color: '#e9ebe4', opacity: 0.6 },   // what verbs.js fit stretches over a mouth
    setTail(k) { tail.scale.y = 0.4 + 2.5 * clamp(k); },
  };
  api.setTail(0.2);
  return api;
}

/** Box of aluminium foil, 30.5 cm roll, lid open with the serrated edge, foil pulled over the front.
 *  setOpen(0..1): 0 closed … 1 open; open reads it. */
export function makeFoilRoll(mat) {
  const L = 32, S = 5.4, T = 0.12, g = new THREE.Group();
  const front = (x, w, h) => {
    x.fillStyle = '#2b4f8c'; x.fillRect(0, 0, w, h);
    text(x, 'ALUMINUM FOIL', w * 0.3, h * 0.7, h * 0.3, { weight: 800, color: '#fff' });
    text(x, '30 cm × 23 m', w * 0.72, h * 0.72, h * 0.2, { weight: 600, color: '#cfdcf2' });
  };
  // open tray: printed front, plain back, ends and floor
  const fr = printedBox(mat, L, S, T, { pz: front, nz: front }, '#2b4f8c', 24); fr.position.z = S / 2 - T / 2;
  const bk = printedBox(mat, L, S, T, { pz: front, nz: front }, '#2b4f8c', 24); bk.position.z = -S / 2 + T / 2; bk.rotation.y = Math.PI;
  const plainM = mat.make.solid(toLinear('#2b4f8c'), 0.6), inner = mat.make.solid(toLinear('#c9cdd2'), 0.8);
  const floor = mesh(new THREE.BoxGeometry(L - 0.02, T, S - 2 * T), inner); floor.position.y = 0.015 + T / 2;
  g.add(fr, bk, floor);
  for (const sx of [-1, 1]) { const e = mesh(new THREE.BoxGeometry(T, S, S - 2 * T), plainM); e.position.set(sx * (L / 2 - T / 2), 0.015 + S / 2, 0); g.add(e); }
  const foil = mat.make.standard({ color: toLinear('#d6dbe1'), roughness: 0.28, metalness: 1, side: THREE.DoubleSide });
  const roll = mesh(new THREE.CylinderGeometry(2.3, 2.3, L - 1.2, 40), foil);
  roll.rotation.z = Math.PI / 2; roll.position.set(0, 2.5, -0.2);
  const path = new THREE.CatmullRomCurve3([V3(0, 4.75, -0.9), V3(0, 4.9, 0.6), V3(0, S + 0.03, S / 2 + 0.05), V3(0, S - 0.6, S / 2 + 0.06), V3(0, S - 1.5, S / 2 + 0.05)]);
  const sheetM = mesh(sheet(1, 24, (u, v, p) => { p.copy(path.getPointAt(v)); p.x = (u - 0.5) * (L - 1.2); }), foil);
  g.add(roll, sheetM);
  const lid = new THREE.Group(); lid.position.set(0, S + 0.015, -S / 2); g.add(lid);
  const lm = mat.make.solid(toLinear('#2b4f8c'), 0.6);
  const top = mesh(new THREE.BoxGeometry(L + 0.1, T, S + 0.1), lm); top.position.set(0, T / 2, S / 2);
  const flap = mesh(new THREE.BoxGeometry(L + 0.1, 2.2, T), lm); flap.position.set(0, -1.1 + T, S + 0.08);
  const saw = mesh(new THREE.BoxGeometry(L - 1, 0.25, 0.03), mat.steel); saw.position.set(0, -2.2 + T, S + 0.15);
  lid.add(top, flap, saw);
  const api = {
    group: g, lid, open: 0, anchors: { top: V3(0, S, 0) },
    setOpen(k) { api.open = k; lid.rotation.x = -1.9 * k; roll.visible = sheetM.visible = k > 0.05; },
  };
  api.setOpen(1);
  return api;
}

/** Roll of lab labelling tape lying flat: 1.9 cm wide on a 7.6 cm core. color: a hex.
 *  anchors.end = the loose end, anchors.top = the hole's centre on top. sealer: what fit lays over a mouth. */
export function makeTapeRoll(mat, { color = '#ef8fb0', width = 1.9 } = {}) {
  const RI = 3.8, RO = 5.0, Y = 0.015, g = new THREE.Group();
  const tm = mat.make.standard({ color: toLinear(color), roughness: 0.6 });
  const c = makeCanvas(256, 256), x = c.getContext('2d');
  x.fillStyle = color; x.fillRect(0, 0, 256, 256);
  for (let r = 98; r < 128; r += 2.2) { x.strokeStyle = 'rgba(0,0,0,0.08)'; x.lineWidth = 1; x.beginPath(); x.arc(128, 128, r, 0, Math.PI * 2); x.stroke(); }
  const face = mat.make.standard({ map: canvasTex(c), roughness: 0.55 });
  const body = mesh(lathe([[RI + 0.18, Y], [RO, Y], [RO, Y + width], [RI + 0.18, Y + width], [RI + 0.18, Y]], 64), tm);
  g.add(body);
  for (const y of [Y + 0.002, Y + width - 0.002]) {
    const ring = mesh(new THREE.RingGeometry(RI + 0.18, RO - 0.01, 64, 1), face, { cast: false });
    ring.rotation.x = y < 1 ? Math.PI / 2 : -Math.PI / 2; ring.position.y = y;
    g.add(ring);
  }
  const core = mesh(lathe([[RI, Y], [RI + 0.2, Y], [RI + 0.2, Y + width + 0.08], [RI, Y + width + 0.08], [RI, Y]], 64), mat.make.solid(toLinear('#b98f5f'), 0.85));
  g.add(core);
  // loose end: a short tab lifting off the roll
  const tab = mesh(sheet(8, 1, (u, v, p) => { const a = 0.25 * u; p.set(RO + 0.02 + u * u * 0.5, Y + v * width, -u * 2.2 - a); }), mat.make.standard({ color: toLinear(color), roughness: 0.6, side: THREE.DoubleSide }));
  g.add(tab);
  return { group: g, anchors: { end: V3(RO + 0.5, Y + width / 2, -2.4), top: V3(0, Y + width, 0) }, sealer: { kind: 'tape', color, opacity: 0.95 } };
}

/** Universal indicator: hex per pH 0..14, the colours printed on a standard chart. */
export const PH_COLORS = ['#ee1c25', '#ee1c25', '#f26724', '#f8c611', '#f5ed1c', '#b5d333', '#84c341', '#4db848', '#33a94b', '#22b46b', '#0ab8b6', '#4690cd', '#3853a4', '#5a51a2', '#63459d'];
const PH_DRY = '#e9b552';
/** Picked hex for a pH, interpolated along PH_COLORS; null gives the dry paper. */
export function phColor(pH) {
  if (pH == null) return PH_DRY;
  const t = clamp(pH, 0, 14), i = Math.min(13, Math.floor(t)), f = t - i;
  const n = (h, k) => parseInt(h.slice(k, k + 2), 16), mix = (k) => Math.round(n(PH_COLORS[i], k) + (n(PH_COLORS[i + 1], k) - n(PH_COLORS[i], k)) * f);
  return '#' + [1, 3, 5].map((k) => mix(k).toString(16).padStart(2, '0')).join('');
}

/** Vial of pH 1 to 14 indicator strips and its colour chart card, the card lying in front.
 *  color: the vial, capColor: its cap. setOpen(0..1): 0 capped … 1 cap off beside it, strips showing; open reads it. anchors.top = the vial mouth,
 *  anchors.chart = the card centre; chart.swatch(pH) is a swatch's local point on the card. */
export function makePhStrips(mat, { color = '#6f86d6', capColor = color } = {}) {
  const row = (x, x0, y0, w, h, from = 1) => { for (let p = from; p <= 14; p++) { const sw = w / (15 - from); x.fillStyle = PH_COLORS[p]; x.fillRect(x0 + (p - from) * sw, y0, sw - 2, h); } };
  return stripVial(mat, {
    color, capColor, dry: PH_DRY,
    label: (x, w, h) => {
      text(x, 'pH 1 – 14', w / 2, h * 0.3, h * 0.16, { weight: 800 });
      text(x, 'INDICATOR STRIPS', w / 2, h * 0.47, h * 0.085, { color: '#4b5866' });
      row(x, w * 0.08, h * 0.6, w * 0.84, h * 0.14);
      text(x, '100 strips · dip 1 s · read at once', w / 2, h * 0.86, h * 0.06, { weight: 600, color: '#4b5866' });
    },
    head: ['pH  colour chart', 'compare at once'],
    // two rows of seven swatches, numbered
    swatches: Array.from({ length: 14 }, (_, k) => ({ value: k + 1, color: PH_COLORS[k + 1], at: [36 + (k % 7) * 102, 92 + Math.floor(k / 7) * 178], size: [84, 104] })),
    nearest: (p) => Math.round(clamp(p, 1, 14)),
  });
}

/** What the glucose pad shows at each chart block, mg of glucose per dL: the enzymes in the pad turn it
 *  from blue-green through green to brown, as on a urinalysis strip's chart. */
export const GLUCOSE_CHART = [[0, '#6fc3bd'], [100, '#8fca86'], [250, '#9dae45'], [500, '#94833a'], [1000, '#86592c'], [2000, '#5f351f']];
const GLUCOSE_DRY = '#a9dcd6';
/** The chart block nearest a reading, mg/dL. */
export const glucoseBlock = (mg) => GLUCOSE_CHART.reduce((a, [v]) => (Math.abs(v - mg) < Math.abs(a - mg) ? v : a), 0);
/** Picked hex for a reading, one of the chart's blocks; null gives the dry pad. */
export const glucoseColor = (mg) => (mg == null ? GLUCOSE_DRY : GLUCOSE_CHART.find(([v]) => v === glucoseBlock(mg))[1]);

/** Vial of glucose test strips and its chart card, built as makePhStrips and with the same anchors and
 *  setOpen; chart.swatch(mg) is a block's local point on the card. */
export function makeGlucoseStrips(mat, { color = '#3f9d8f', capColor = color } = {}) {
  return stripVial(mat, {
    color, capColor, dry: GLUCOSE_DRY,
    label: (x, w, h) => {
      text(x, 'GLUCOSE', w / 2, h * 0.3, h * 0.15, { weight: 800 });
      text(x, 'TEST STRIPS', w / 2, h * 0.47, h * 0.085, { color: '#4b5866' });
      GLUCOSE_CHART.forEach(([, c], i) => { const sw = (w * 0.84) / GLUCOSE_CHART.length; x.fillStyle = c; x.fillRect(w * 0.08 + i * sw, h * 0.6, sw - 2, h * 0.14); });
      text(x, '50 strips · dip 1 s · read at 30 s', w / 2, h * 0.86, h * 0.06, { weight: 600, color: '#4b5866' });
    },
    head: ['Glucose  mg/dL', 'read at 30 s'],
    swatches: GLUCOSE_CHART.map(([value, c], i) => ({ value, color: c, at: [30 + i * 120, 130], size: [108, 190] })),
    nearest: glucoseBlock,
  });
}

/* A vial of test strips, its cap and its chart card, the card lying in front. label(x, w, h) draws the
   vial's label under its coloured band; swatches: [{ value, color, at, size }] in the card's pixels. */
function stripVial(mat, { color, capColor, dry, label, head, swatches, nearest }) {
  const VR = 1.55, VH = 7.2, g = new THREE.Group(), vial = new THREE.Group();
  vial.position.set(-3.4, 0, -1.8); g.add(vial);
  vial.add(mesh(lathe([[0, 0.015], [VR - 0.1, 0.015], [VR, 0.12], [VR, VH], [VR - 0.18, VH], [VR - 0.18, 0.3], [0, 0.3]], 40), mat.make.solid(toLinear(color), 0.45)));
  vial.add(wrapLabel({
    rTop: VR + 0.02, rBot: VR + 0.02, y0: 1.2, y1: 6.2, arc: 3.6, w: 720,
    draw: (x, w, h) => {
      x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
      x.fillStyle = color; x.fillRect(0, 0, w, h * 0.12);
      label(x, w, h);
    },
  }));
  const stripMat = mat.make.solid(toLinear('#fafaf8'), 0.6), padMat = mat.make.solid(toLinear(dry), 0.85);
  const strips = new THREE.Group(); strips.position.y = VH - 4.8; vial.add(strips);
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4, r = 0.25 + 0.75 * Math.sqrt((i + 0.5) / 11), s = mesh(new THREE.BoxGeometry(0.55, 6, 0.03), stripMat);
    s.position.set(Math.cos(a) * r, 3, Math.sin(a) * r); s.rotation.set(0.04 * Math.sin(a * 3), a, 0.04 * Math.cos(a * 2));
    const pad = mesh(new THREE.BoxGeometry(0.55, 0.55, 0.06), padMat); pad.position.y = 2.65; s.add(pad);
    strips.add(s);
  }
  const cap = mesh(lathe([[0, 1.85], [VR - 0.04, 1.85], [VR - 0.04, 0], [VR + 0.06, 0], [VR + 0.16, 0.1], [VR + 0.14, 2.0], [0, 2.0]], 40), mat.make.solid(toLinear(capColor), 0.45));
  vial.add(cap);
  // chart card
  const CW = 9.6, CD = 5.6, cc = makeCanvas(768, 448), x = cc.getContext('2d');
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, 768, 448);
  x.fillStyle = '#1f2937'; x.fillRect(0, 0, 768, 64);
  text(x, head[0], 28, 33, 30, { weight: 800, color: '#fff', align: 'left' });
  text(x, head[1], 740, 33, 22, { weight: 600, color: '#cbd5e1', align: 'right' });
  for (const { value, color: c, at: [px, py], size: [sw, sh] } of swatches) {
    x.fillStyle = c; roundRect(x, px, py, sw, sh, 8); x.fill();
    text(x, String(value), px + sw / 2, py + sh + 32, 32, { weight: 800 });
  }
  const card = mesh(new THREE.BoxGeometry(CW, 0.05, CD), [stripMat, stripMat, mat.make.standard({ map: canvasTex(cc), roughness: 0.55 }), stripMat, stripMat, stripMat]);
  card.position.set(1.6, 0.04, 2.2); card.rotation.y = -0.12;
  g.add(card);
  const chart = { group: card, swatch: (v) => { const s = swatches.find((q) => q.value === nearest(v)); return V3(((s.at[0] + s.size[0] / 2) / 768 - 0.5) * CW, 0.03, ((s.at[1] + s.size[1] / 2) / 448 - 0.5) * CD); } };
  const api = {
    group: g, vial, cap, chart, open: 0, anchors: { top: V3(-3.4, VH, -1.8), chart: V3(1.6, 0.07, 2.2) },
    setOpen(k) {
      api.open = k;
      const o = k > 0.5;
      cap.position.set(o ? 3.6 : 0, o ? 2.015 : VH - 1.85, o ? -0.6 : 0);
      cap.rotation.x = o ? Math.PI : 0;
      strips.position.y = VH - 4.8 + (o ? 0.9 * k : 0);
      strips.visible = o;
    },
  };
  api.setOpen(0);
  return api;
}

/** One pH indicator strip lying flat, 0.6 × 8 cm, the pad at +x. setPh(pH) colours the pad from
 *  PH_COLORS (null = dry paper). anchors.tip (the pad), anchors.end (the handling end). */
export function makePhStrip(mat, { pH = null } = {}) {
  const g = new THREE.Group();
  const strip = mesh(new THREE.BoxGeometry(8, 0.03, 0.6), mat.make.solid(toLinear('#fafaf8'), 0.6));
  strip.position.y = 0.03;
  const padMat = live(mat.make.solid(toLinear(PH_DRY), 0.85));
  const pad = mesh(new THREE.BoxGeometry(0.6, 0.06, 0.6), padMat);
  pad.position.set(3.6, 0.075, 0);
  g.add(strip, pad);
  const PAD = V3(3.6, 0.11, 0);
  const api = {
    group: g, pad, pH, anchors: { tip: PAD, end: V3(-3.8, 0.05, 0) },
    setPh(p) { this.pH = p; const c = toLinear(phColor(p)); paint(g, padMat, (m) => m.color.setHex(c)); },
  };
  api.setPh(pH);
  prop(api, [testsPH({ at: 'tip', apply: (s) => api.setPh(s.pH) })]);
  if (pH != null) api.set({ pH });
  return api;
}

/** One glucose test strip lying flat, 0.5 × 7 cm, the pad at +x. v2: dipped in a container, its pad takes
 *  the colour of the chart block nearest that liquid's glucose, and a read act reads the block, mg/dL.
 *  glucose: what it has read already (null: dry). anchors.tip (the pad), anchors.end (the handling end). */
export function makeGlucoseStrip(mat, { glucose = null } = {}) {
  const g = new THREE.Group();
  const strip = mesh(new THREE.BoxGeometry(7, 0.03, 0.5), mat.make.solid(toLinear('#fafaf8'), 0.6));
  strip.position.y = 0.03;
  const padMat = live(mat.make.solid(toLinear(GLUCOSE_DRY), 0.85));
  const pad = mesh(new THREE.BoxGeometry(0.55, 0.06, 0.5), padMat);
  pad.position.set(3.15, 0.075, 0);
  g.add(strip, pad);
  const api = prop({ group: g, pad, anchors: { tip: V3(3.15, 0.11, 0), end: V3(-3.3, 0.05, 0) } },
    [testsGlucose({ at: 'tip', block: glucoseBlock, apply: (s) => { const c = toLinear(glucoseColor(s.glucose)); paint(g, padMat, (m) => m.color.setHex(c)); } })]);
  if (glucose != null) api.set({ glucose });
  return api;
}
