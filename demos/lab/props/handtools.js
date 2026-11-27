/* Small hand tools that lie flat on the bench: dissecting scissors, single-edge razor blade, teasing
 * needle, fine-point marker, cotton swab, toothpick, L-shaped cell spreader. Like the scalpel and
 * forceps, each has its origin at the working end and runs along -z, resting on y = 0. */
import * as THREE from 'three';
import { V2, V3, clamp, lerp, smooth } from '../core/math.js';
import { mesh, lathe, rbox } from '../core/geometry.js';
import { toLinear } from '../materials.js';

/** Plan-view outline [[x, z], ...] extruded up by depth from y. */
function flat(pts, depth, m, y, { bevel = 0, holes = [], cast = true } = {}) {
  const sh = new THREE.Shape(pts.map(([x, z]) => V2(x, -z)));
  for (const h of holes) sh.holes.push(h);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: depth - 2 * bevel, curveSegments: 24, steps: 1,
    bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2 });
  geo.rotateX(-Math.PI / 2); geo.translate(0, y + bevel, 0);
  return mesh(geo, m, { cast });
}

/** A lathe along the tool's axis: [[r, u], ...] with u measured from the working end back along -z,
 *  the axis at height y. */
export function axial(pts, m, y, seg = 24) {
  const geo = lathe(pts.map(([r, u]) => V2(Math.max(r, 0.001), u)), seg);
  geo.rotateX(-Math.PI / 2); geo.translate(0, y, 0);
  return mesh(geo, m);
}

/** Position hash in 0..1, so duplicated lathe seam vertices get the same value. */
export const hash3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };

const spline = (pts, n) => new THREE.SplineCurve(pts.map(([x, z]) => V2(x, z))).getPoints(n).map((v) => [v.x, v.y]);

/** Skin through stations, each a loop of V3 with the same count; a point listed twice in a loop is a
 *  hard crease. closed joins the last station to the first; otherwise each end gets a fan cap.
 *  Winding is checked against a middle station's centroid, so a mirrored section still faces out. */
function loft(stations, m, { closed = false, shade = null } = {}) {
  const n = stations.length, k = stations[0].length, pos = [], idx = [], col = [];
  stations.forEach((s) => s.forEach((p, j) => { pos.push(p.x, p.y, p.z); if (shade) col.push(shade[j], shade[j], shade[j]); }));
  const ctr = (s) => s.reduce((a, p) => a.add(p), V3(0, 0, 0)).multiplyScalar(1 / s.length);
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) for (let j = 0; j < k; j++) {
    const a = i * k + j, b = i * k + ((j + 1) % k), c = ((i + 1) % n) * k + j, d = ((i + 1) % n) * k + ((j + 1) % k);
    idx.push(a, c, b, b, c, d);
  }
  if (!closed) for (const [si, flip] of [[0, true], [n - 1, false]]) {
    const c = ctr(stations[si]), ci = pos.length / 3;
    pos.push(c.x, c.y, c.z); if (shade) col.push(1, 1, 1);
    for (let j = 0; j < k; j++) { const a = si * k + j, b = si * k + ((j + 1) % k); idx.push(...(flip ? [ci, a, b] : [ci, b, a])); }
  }
  // flip everything if a quad on the middle station faces its centroid
  const mi = Math.floor(n / 2), s0 = stations[mi], s1 = stations[(mi + 1) % n], c = ctr(s0);
  let dot = 0;
  for (let j = 0; j < k; j++) {
    const a = s0[j], b = s0[(j + 1) % k], cc = s1[j];
    const nrm = V3().subVectors(cc, a).cross(V3().subVectors(b, a));
    dot += nrm.dot(V3().addVectors(a, b).multiplyScalar(0.5).sub(c));
  }
  if (dot < 0) for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (shade) geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  return mesh(geo, m);
}

/** Blade cross-section, edge (f 0) to spine (f 1), height as a fraction of the spine thickness: a
 *  ground edge facet, a hollow main grind, a rounded back, the flat inner face. Repeats are creases. */
const BLADE_SEC = [[0, 0], [0, 0.08], [0.14, 0.3], [0.14, 0.3], [0.4, 0.6], [0.62, 0.84], [0.8, 0.96], [0.9, 1], [0.96, 0.94], [0.99, 0.76], [1, 0.5], [0.99, 0.25], [0.96, 0.06], [0.93, 0], [0.93, 0], [0, 0]];
/** Reflectance across that section: a bright honed edge, a grind that darkens toward the spine and a
 *  lit roll over the back, the polish banding a flat face cannot pick up from the room. */
const BLADE_SHADE = [1, 1, 1, 0.62, 0.78, 0.95, 0.8, 0.7, 1, 1, 0.85, 0.7, 0.7, 0.75, 0.75, 1];

/** Stainless dissecting scissors, 11.5 cm, lying flat. Origin at the closed tips, the rings along -z.
 *  tips 'sharp-blunt' (default), 'sharp' or 'blunt'. Two forged halves meet on their flat inner
 *  faces at the screw, the lower one under the upper. setOpen(0..1) swings the halves about the
 *  screw, 1 about 35° between the blades. anchors.tip, pivot, grip (between the rings). */
export function makeScissors(mat, { tips = 'sharp-blunt', open = 0 } = {}) {
  const BL = 4.2, PZ = -BL, YC = 0.16, BOSS = 0.13;
  // the glass room's strip lights give polished steel its bright streaks; the soft studio room alone reads flat grey
  const strips = (mat.glass && mat.glass.envMap) || null;
  const steel = mat.make.standard({ color: toLinear('#eef1f5'), metalness: 0.88, roughness: 0.16, envMap: strips, envMapIntensity: 1.9 });
  const bladeM = mat.make.standard({ color: toLinear('#f4f6f9'), metalness: 0.85, roughness: 0.14, envMap: strips, envMapIntensity: 2.4, vertexColors: true });
  const satin = mat.make.standard({ color: toLinear('#9aa3ad'), metalness: 0.9, roughness: 0.4 });
  const g = new THREE.Group();
  const kinds = tips === 'sharp' ? ['sharp', 'sharp'] : tips === 'blunt' ? ['blunt', 'blunt'] : ['blunt', 'sharp'];
  const halves = [1, -1].map((s, i) => {
    // v: the side of the contact plane this half lies on (lower -1, upper +1); s: its ring side
    const v = i ? 1 : -1, kind = kinds[i], h = new THREE.Group();
    h.position.z = PZ;
    // blade: edge on the +s side, the side it closes toward
    const hw = kind === 'sharp'
      ? (u) => 0.35 * (1 - Math.pow(clamp(u / BL), 2.3)) * (u < 0 ? 1 : 1 - 0.04 * u / BL)
      : (u) => (u < 3.7 ? 0.35 - 0.1 * clamp(u / 3.7) : 0.25 * Math.sqrt(Math.max(0, 1 - ((u - 3.7) / 0.46) ** 2)));
    const uEnd = kind === 'sharp' ? BL : 4.16, th = (u) => 0.13 - 0.085 * clamp((u - 0.3) / (BL - 0.3));
    const blade = [];
    for (let q = 0; q <= 34; q++) {
      const u = -0.6 + (uEnd + 0.6) * (1 - (1 - q / 34) ** 1.6), w = hw(u), t = th(u), cx = -s * 0.03;
      blade.push(BLADE_SEC.map(([f, b]) => V3(cx + s * w * (1 - 2 * f), YC + v * (b * t + 0.001), u)));
    }
    h.add(loft(blade, bladeM, { shade: BLADE_SHADE }));
    // pivot boss, chamfered
    const boss = mesh(lathe([[0.001, 0], [0.4, 0], [0.45, 0.035], [0.45, BOSS - 0.035], [0.4, BOSS], [0.001, BOSS]], 32), steel);
    boss.position.y = v > 0 ? YC : YC - BOSS;
    h.add(boss);
    // shank: chamfered section, tapering, dropping to the ring's height
    const ringY = v > 0 ? YC + 0.05 : 0.015 + 0.105;
    const path = new THREE.SplineCurve([V2(0, 0.25), V2(s * 0.12, -1.2), V2(s * 0.48, -3.4), V2(s * 0.8, -5.5)]).getPoints(26);
    const shank = path.map((p, q) => {
      const t = q / (path.length - 1), nb = path[Math.min(q + 1, path.length - 1)], pb = path[Math.max(q - 1, 0)];
      const dx = nb.x - pb.x, dz = nb.y - pb.y, L = Math.hypot(dx, dz), nx = -dz / L, nz = dx / L;
      const w = 0.25 - 0.1 * t, hh = 0.065 - 0.01 * t, c = 0.35 * hh, y = lerp(YC + v * 0.065, ringY, smooth(t));
      const sec = [[w, 0], [w - 0.3 * c, hh - 0.5 * c], [w - c, hh], [0, hh * 1.08], [-w + c, hh], [-w + 0.3 * c, hh - 0.5 * c], [-w, 0],
        [-w + 0.3 * c, -hh + 0.5 * c], [-w + c, -hh], [0, -hh * 1.08], [w - c, -hh], [w - 0.3 * c, -hh + 0.5 * c]];
      return sec.map(([a, b]) => V3(p.x + nx * a, y + b, p.y + nz * a));
    });
    h.add(loft(shank, steel));
    // finger ring: an oval loop of rounded section
    const rc = [s * 1.0, -6.2], rx = 0.72, rz = 0.66, ring = [];
    for (let q = 0; q < 44; q++) {
      const a = q / 44 * Math.PI * 2, nx0 = Math.cos(a) / rx, nz0 = Math.sin(a) / rz, nl = Math.hypot(nx0, nz0);
      const cx = rc[0] + rx * Math.cos(a), cz = rc[1] + rz * Math.sin(a);
      const sec = [];
      for (let p = 0; p < 14; p++) { const f = -p / 14 * Math.PI * 2; sec.push(V3(cx + nx0 / nl * 0.16 * Math.cos(f), ringY + 0.105 * Math.sin(f), cz + nz0 / nl * 0.16 * Math.cos(f))); }
      ring.push(sec);
    }
    h.add(loft(ring, steel, { closed: true }));
    g.add(h);
    return h;
  });
  // screw: a domed slotted head on the upper half, a flat nut face under the lower
  const top = YC + BOSS;
  const head = mesh(lathe([[0.001, 0.07], [0.12, 0.066], [0.24, 0.045], [0.29, 0.015], [0.3, 0]], 32), mat.chrome);
  head.position.y = top;
  const slot = mesh(new THREE.BoxGeometry(0.46, 0.05, 0.05), satin, { cast: false });
  slot.position.set(0, top + 0.055, 0); slot.rotation.y = 0.6;
  const screw = new THREE.Group();
  screw.position.z = PZ;
  screw.add(head, slot);
  g.add(screw);
  const out = {
    group: g, open: 0, halves,
    anchors: { tip: V3(0, YC, -0.15), pivot: V3(0, top, PZ), grip: V3(0, YC, PZ - 6.2) },
    /** 0 closed … 1 open. */
    setOpen(k) {
      out.open = k;
      const a = 0.3 * clamp(k);
      halves[0].rotation.y = -a; halves[1].rotation.y = a;
    },
  };
  out.setOpen(open);
  return out;
}

/** Single-edge razor blade, 38 × 19 mm, with a folded steel spine. Lying flat; origin at the middle of
 *  the cutting edge, which faces +z; the spine is along -z. anchors.tip (the edge), end (the spine). */
export function makeRazorBlade(mat) {
  const g = new THREE.Group();
  const W = 3.8, D = 1.9, T = 0.024, SH = 0.12, yb = 0.015 + SH / 2 - T / 2;
  const blade = mat.make.standard({ color: toLinear('#cfd5dc'), metalness: 0.9, roughness: 0.3 });
  const bright = mat.make.standard({ color: toLinear('#f3f6f9'), metalness: 1, roughness: 0.06 });
  g.add(flat([[-W / 2 + 0.12, 0], [W / 2 - 0.12, 0], [W / 2, -0.14], [W / 2, -D + 0.1], [-W / 2, -D + 0.1], [-W / 2, -0.14]], T, blade, yb));
  // ground bevel along the edge, both faces
  [yb + T, yb - 0.003].forEach((y) => g.add(flat([[-W / 2 + 0.12, 0], [W / 2 - 0.12, 0], [W / 2 - 0.05, -0.16], [-W / 2 + 0.05, -0.16]], 0.003, bright, y, { cast: false })));
  // three stamped holes show the bench through the middle of the blade
  [-1, 0, 1].forEach((k) => {
    const h = mesh(rbox(k ? 0.24 : 0.5, 0.004, 0.24, 0.12), mat.charcoal, { cast: false });
    h.position.set(k * 1.05, yb + T, -1.05); g.add(h);
  });
  const spine = mesh(rbox(W + 0.06, SH, 0.48, 0.05), mat.make.standard({ color: toLinear('#8d969f'), metalness: 0.85, roughness: 0.35 }));
  spine.position.set(0, 0.015, -D + 0.24);
  g.add(spine);
  return { group: g, anchors: { tip: V3(0, yb + T / 2, 0), end: V3(0, 0.015 + SH, -D + 0.24) } };
}

/** Dissecting teasing needle, 15 cm: steel needle in an aluminium ferrule on a wooden handle
 *  (handle: 'wood' or 'plastic', color for the plastic one). Origin at the point, handle along -z. */
export function makeProbe(mat, { handle = 'wood', color = toLinear('#d33b3b') } = {}) {
  const g = new THREE.Group(), R = 0.42, y = R + 0.015;
  g.add(axial([[0, 0], [0.012, 0.05], [0.036, 0.6], [0.04, 4.2], [0.08, 4.25]], mat.steel, y, 12));
  g.add(axial([[0.08, 4.0], [0.19, 4.05], [0.2, 4.4], [0.23, 4.45], [0.23, 4.6], [0.2, 4.65], [0.21, 5.1], [0.26, 5.3], [0.27, 5.6]],
    mat.make.standard({ color: toLinear('#c4cad1'), metalness: 0.8, roughness: 0.35 }), y, 24));
  const wood = handle === 'wood';
  g.add(axial([[0.25, 5.5], [0.33, 5.6], [R * 0.9, 7.5], [R, 12], [R * 0.95, 15.6], [R * 0.7, 15.95], [0, 16.05]],
    wood ? mat.make.solid(toLinear('#c99a62'), 0.7) : mat.make.physical({ color, roughness: 0.3, clearcoat: 0.5 }), y, wood ? 20 : 6));
  return { group: g, anchors: { tip: V3(0, y, 0), end: V3(0, y, -16) } };
}

const INKS = { black: '#202226', red: '#d22a2a', blue: '#2453c8', green: '#1d9a4c' };

/** Fine-point permanent marker, 13.6 cm capped, lying flat with the clip up. Origin at the felt tip,
 *  barrel along -z. ink: 'black' | 'red' | 'blue' | 'green' or a hex; it colours the tip, cap and end. open: starts uncapped.
 *  setOpen(k, post): k < 0.5 covers the tip; open with post true pushes the cap onto the back end,
 *  open without lays it beside the marker; open reads 0 or 1. anchors.tip, end. */
export function makeMarker(mat, { ink = 'black', open, cap = true } = {}) {   // cap: alias of !open, removed after migration
  const g = new THREE.Group(), R = 0.55, CR = 0.63, y = CR + 0.015;
  const inkC = toLinear(INKS[ink] || ink);
  const inkM = mat.make.physical({ color: inkC, roughness: 0.35, clearcoat: 0.6 });
  const black = mat.make.standard({ color: toLinear('#26282c'), roughness: 0.45 });
  const barrel = mat.make.physical({ color: toLinear('#c7ccd2'), roughness: 0.3, clearcoat: 0.5, metalness: 0.1 });
  g.add(axial([[0.02, 0], [0.05, 0.08], [0.08, 0.55], [0.11, 0.6]], mat.make.solid(inkC, 0.9), y, 16));
  g.add(axial([[0.1, 0.55], [0.14, 0.62], [0.36, 1.6], [0.42, 1.65], [0.45, 2.0], [0.48, 2.6], [0.5, 2.65]], black, y, 32));
  g.add(axial([[0.47, 2.6], [R, 2.7], [R, 3.7], [R + 0.004, 3.72], [R + 0.004, 4.2], [R, 4.22], [R, 5.0], [R * 0.98, 11.6], [0.47, 11.7]], barrel, y, 40));
  g.add(axial([[0.46, 11.6], [0.5, 11.65], [0.5, 12.25], [0.42, 12.5], [0, 12.55]], inkM, y, 32));
  const band = axial([[R - 0.01, 5.0], [R + 0.008, 5.02], [R + 0.008, 5.6], [R - 0.01, 5.62]], inkM, y, 40);
  g.add(band);
  // cap: closed end at u = 0, opening toward +u, clip on top
  const capG = new THREE.Group();
  capG.add(axial([[0, 0], [0.4, 0.05], [CR - 0.03, 0.25], [CR, 0.6], [CR, 4.6], [CR - 0.02, 4.75], [R + 0.02, 4.8], [R + 0.02, 3.5]], inkM, 0, 40));
  const clip = mesh(rbox(0.28, 0.08, 3.6, 0.06), inkM);
  clip.position.set(0, CR + 0.07, -2.3);
  const clipRoot = mesh(rbox(0.32, 0.16, 0.6, 0.06), inkM);
  clipRoot.position.set(0, CR - 0.05, -0.6);
  const clipBead = mesh(new THREE.SphereGeometry(0.1, 12, 8), inkM);
  clipBead.position.set(0, CR + 0.05, -4.0);
  capG.add(clip, clipRoot, clipBead);
  g.add(capG);
  const out = {
    group: g, cap: capG, open: 0, posted: false,
    get capOn() { return !out.open; },   // alias, removed after migration
    anchors: { tip: V3(0, y, 0), end: V3(0, y, -12.55) },
    setOpen(k, post = false) {
      const on = k < 0.5;
      out.open = on ? 0 : 1; out.posted = !on && !!post;
      capG.rotation.set(0, 0, 0);
      if (on) capG.position.set(0, y, 0.3);
      else if (post) { capG.rotation.y = Math.PI; capG.position.set(0, y, -12.55 - 0.25 - 4.8 + 2.2); }
      else capG.position.set(1.7, y, 0.8);
    },
    setCap(on, post) { out.setOpen(on ? 0 : 1, post); },   // alias, removed after migration
  };
  out.setOpen(open ?? (cap ? 0 : 1));
  return out;
}

/** Cotton swab, 15 cm, lying flat. Origin at the end of the cotton tip, stick along -z.
 *  stick 'wood' (sterile birch, default) or 'plastic' (in color). setStain(color | null, k = 1) stains the tip. */
export function makeSwab(mat, { stick = 'wood', color = toLinear('#6aa8de') } = {}) {
  const g = new THREE.Group(), CR = 0.27, y = CR + 0.015, L = 15;
  const prof = spline([[0.001, 0], [0.16, 0.05], [0.25, 0.25], [CR, 0.7], [0.26, 1.2], [0.2, 1.6], [0.13, 1.85]], 24).map(([r, u]) => [r, u]);
  const geo = lathe(prof.map(([r, u]) => V2(Math.max(r, 0.001), u)), 24);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), py = pos.getY(i), z = pos.getZ(i), r = Math.hypot(x, z);
    if (r < 0.02) continue;
    const k = 1 + 0.09 * (hash3(x.toFixed(3), py.toFixed(3), z.toFixed(3)) - 0.5);
    pos.setX(i, x * k); pos.setZ(i, z * k);
  }
  geo.computeVertexNormals();
  const base = new THREE.Color(toLinear('#f7f4ec'));
  const col = new Float32Array(pos.count * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.rotateX(-Math.PI / 2); geo.translate(0, y, 0);
  const cotton = mesh(geo, mat.make.standard({ color: 0xffffff, roughness: 1, vertexColors: true }));
  const plastic = stick === 'plastic';
  const stickM = plastic ? mat.make.physical({ color, roughness: 0.3, clearcoat: 0.4 }) : mat.make.solid(toLinear('#dcc196'), 0.75);
  const sr = plastic ? 0.1 : 0.115;
  g.add(cotton, axial([[sr, 0.5], [sr, L - 0.05], [sr * 0.7, L], [0, L + 0.01]], stickM, y, 12));
  const out = {
    group: g, cotton, stain: null,
    get payload() { return out.stain; },   // alias, removed after migration
    anchors: { tip: V3(0, y, 0.0), end: V3(0, y, -L) },
    /** Stain the front of the tip k of the way to a colour, or null for clean cotton. */
    setStain(c, k = 1) {
      out.stain = c;
      const p = c == null ? null : new THREE.Color(c), tmp = new THREE.Color();
      for (let i = 0; i < pos.count; i++) {
        const u = -pos.getZ(i);
        const w = p ? k * clamp(1.25 - u / 0.9) * (0.75 + 0.25 * hash3(pos.getX(i).toFixed(3), u.toFixed(3), 1)) : 0;
        tmp.copy(base).lerp(p || base, w);
        col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
      }
      geo.attributes.color.needsUpdate = true;
    },
    setPayload(c) { out.setStain(c); },   // alias, removed after migration
  };
  out.setStain(null);
  return out;
}

/** Round birch toothpick, 6.5 cm, pointed at both ends, lying flat. Origin at one point, along -z. */
export function makeToothpick(mat) {
  const g = new THREE.Group(), r = 0.1, L = 6.5, y = r + 0.015;
  g.add(axial([[0, 0], [0.015, 0.05], [r, 0.7], [r, L - 0.7], [0.015, L - 0.05], [0, L]], mat.make.solid(toLinear('#e2c89c'), 0.8), y, 12));
  return { group: g, anchors: { tip: V3(0, y, 0), end: V3(0, y, -L) } };
}

/** L-shaped cell spreader, lying flat: the foot (the edge that spreads) along x, centred on the
 *  origin, the handle running back along -z from its +x end. glass: true is the bent glass rod
 *  "hockey stick"; otherwise sterile polystyrene in color. anchors.tip is the middle of the foot. */
export function makeSpreader(mat, { glass = false, color = toLinear('#6aa6e0') } = {}) {
  const g = new THREE.Group();
  const r = glass ? 0.24 : 0.2, foot = glass ? 4.2 : 3.6, H = glass ? 15 : 14, bend = glass ? 0.9 : 0.45, y = r + 0.015;
  const x1 = foot / 2;
  const path = new THREE.CurvePath();
  path.add(new THREE.LineCurve3(V3(-x1, y, 0), V3(x1 - bend, y, 0)));
  path.add(new THREE.QuadraticBezierCurve3(V3(x1 - bend, y, 0), V3(x1, y, 0), V3(x1, y, -bend)));
  path.add(new THREE.LineCurve3(V3(x1, y, -bend), V3(x1, y, -H)));
  const m = glass ? mat.glass : mat.make.physical({ color, roughness: 0.35, clearcoat: 0.5 });
  const tube = mesh(new THREE.TubeGeometry(path, 160, r, 16, false), m, { cast: !glass });
  const capA = mesh(new THREE.SphereGeometry(r, 16, 10), glass ? mat.glassRim : m, { cast: !glass });
  capA.position.set(-x1, y, 0);
  const capB = capA.clone(); capB.position.set(x1, y, -H);
  if (glass) [tube, capA, capB].forEach((o) => { o.renderOrder = 3; });
  g.add(tube, capA, capB);
  return { group: g, anchors: { tip: V3(0, 0.015, 0), end: V3(x1, y, -H) } };
}
