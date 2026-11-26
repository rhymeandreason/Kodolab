/* Small hand tools that lie flat on the bench: dissecting scissors, single-edge razor blade, teasing
 * needle, fine-point marker, cotton swab, toothpick, L-shaped cell spreader. Like the scalpel and
 * forceps, each has its origin at the working end and runs along -z, resting on y = 0. */
import * as THREE from 'three';
import { V2, V3, clamp } from '../core/math.js';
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

/** Outline of a band of half-width w0 → w1 along a centreline. */
function band(centre, w0, w1, n = 20) {
  const c = spline(centre, n), L = [], R = [];
  c.forEach(([x, z], i) => {
    const [ax, az] = c[Math.max(0, i - 1)], [bx, bz] = c[Math.min(c.length - 1, i + 1)];
    const d = Math.hypot(bx - ax, bz - az), w = w0 + (w1 - w0) * i / (c.length - 1);
    const nx = -(bz - az) / d * w, nz = (bx - ax) / d * w;
    L.push([x + nx, z + nz]); R.push([x - nx, z - nz]);
  });
  return L.concat(R.reverse());
}

/** Stainless dissecting scissors, 11.5 cm, lying flat. Origin at the closed tips, the rings along -z.
 *  tips 'sharp-blunt' (default), 'sharp' or 'blunt'. setOpen(0..1) swings the halves about the screw,
 *  1 about 35° between the blades. anchors.tip, pivot, grip (between the rings). */
export function makeScissors(mat, { tips = 'sharp-blunt', open = 0 } = {}) {
  const T = 0.11, Y0 = 0.015, BL = 4.2, PZ = -BL;
  const steel = mat.make.standard({ color: toLinear('#dde2e8'), metalness: 0.95, roughness: 0.22 });
  const edge = mat.make.standard({ color: toLinear('#f4f6f9'), metalness: 1, roughness: 0.08 });
  const g = new THREE.Group();
  const kinds = tips === 'sharp' ? ['sharp', 'sharp'] : tips === 'blunt' ? ['blunt', 'blunt'] : ['sharp', 'blunt'];
  /** One half in its pivot frame (x, u forward from the screw); s = +1 has its ring on +x. */
  const halves = [1, -1].map((s, i) => {
    const y = Y0 + i * (T + 0.004), kind = kinds[i];
    const h = new THREE.Group();
    h.position.z = PZ;
    const side = kind === 'sharp'
      ? spline([[0.34, -0.6], [0.33, 1.0], [0.27, 2.5], [0.15, 3.6], [0.0, BL]], 18)
      : spline([[0.34, -0.6], [0.33, 1.0], [0.29, 2.5], [0.23, 3.7]], 14);
    let right = side;
    if (kind === 'blunt') for (let k = 1; k < 10; k++) { const a = Math.PI * k / 20; right = right.concat([[0.23 * Math.cos(a), 3.7 + 0.5 * Math.sin(a)]]); }
    const blade = right.concat(right.slice(0, -1).reverse().map(([x, u]) => [-x, u])).map(([x, u]) => [x - s * 0.05, u]);
    h.add(flat(blade, T, steel, y, { bevel: 0.025 }));
    // ground cutting edge on the inner side of each blade
    const e = spline([[-0.05, -0.2], [0.21, 1.0], [0.15, 2.6], [0.03, 3.7]], 12).map(([x, u]) => [s * x, u]);
    const eIn = e.map(([x, z]) => [x - s * 0.07, z]);
    h.add(flat(e.concat(eIn.reverse()), 0.004, edge, y + T, { cast: false }));
    // shank and finger ring
    h.add(flat(band([[0, 0.2], [s * 0.12, -1.2], [s * 0.5, -3.4], [s * 0.86, -5.3]], 0.3, 0.2), T - 0.012, steel, y + 0.006));
    const rc = [s * 1.0, -6.2], ring = [];
    for (let k = 0; k < 48; k++) { const a = k / 48 * Math.PI * 2; ring.push([rc[0] + 0.86 * Math.cos(a), rc[1] + 0.8 * Math.sin(a)]); }
    const hole = new THREE.Path().absellipse(rc[0], -rc[1], 0.58, 0.52, 0, Math.PI * 2, true);
    h.add(flat(ring, T + 0.02, steel, y - 0.01 + (i ? 0 : 0.01), { bevel: 0.045, holes: [hole] }));
    g.add(h);
    return h;
  });
  const top = Y0 + 2 * T + 0.004;
  const screw = mesh(new THREE.CylinderGeometry(0.27, 0.29, 0.06, 28), mat.chrome);
  screw.position.set(0, top + 0.03, PZ);
  const slot = mesh(new THREE.BoxGeometry(0.42, 0.02, 0.06), mat.charcoal, { cast: false });
  slot.position.set(0, top + 0.06, PZ); slot.rotation.y = 0.6;
  g.add(screw, slot);
  const out = {
    group: g, open: 0, halves,
    anchors: { tip: V3(0, top, -0.15), pivot: V3(0, top, PZ), grip: V3(0, top, PZ - 6.2) },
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
 *  barrel along -z. ink: 'black' | 'red' | 'blue' | 'green' or a hex; it colours the tip, cap and end.
 *  setCap(on, post): on covers the tip; off with post true pushes the cap onto the back end, off
 *  without lays it beside the marker. anchors.tip, end. */
export function makeMarker(mat, { ink = 'black', cap = true } = {}) {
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
    group: g, cap: capG, capOn: true, posted: false,
    anchors: { tip: V3(0, y, 0), end: V3(0, y, -12.55) },
    setCap(on, post = false) {
      out.capOn = !!on; out.posted = !on && !!post;
      capG.rotation.set(0, 0, 0);
      if (on) capG.position.set(0, y, 0.3);
      else if (post) { capG.rotation.y = Math.PI; capG.position.set(0, y, -12.55 - 0.25 - 4.8 + 2.2); }
      else capG.position.set(1.7, y, 0.8);
    },
  };
  out.setCap(cap);
  return out;
}

/** Cotton swab, 15 cm, lying flat. Origin at the end of the cotton tip, stick along -z.
 *  stick 'wood' (sterile birch, default) or 'plastic'. setPayload(color | null) stains the tip. */
export function makeSwab(mat, { stick = 'wood' } = {}) {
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
  const stickM = plastic ? mat.make.physical({ color: toLinear('#f2f4f6'), roughness: 0.3, clearcoat: 0.4 }) : mat.make.solid(toLinear('#dcc196'), 0.75);
  const sr = plastic ? 0.1 : 0.115;
  g.add(cotton, axial([[sr, 0.5], [sr, L - 0.05], [sr * 0.7, L], [0, L + 0.01]], stickM, y, 12));
  const out = {
    group: g, cotton, payload: null,
    anchors: { tip: V3(0, y, 0.0), end: V3(0, y, -L) },
    /** Stain the front of the tip with a colour, or null for clean cotton. */
    setPayload(c) {
      out.payload = c;
      const p = c == null ? null : new THREE.Color(c), tmp = new THREE.Color();
      for (let i = 0; i < pos.count; i++) {
        const u = -pos.getZ(i);
        const w = p ? clamp(1.25 - u / 0.9) * (0.75 + 0.25 * hash3(pos.getX(i).toFixed(3), u.toFixed(3), 1)) : 0;
        tmp.copy(base).lerp(p || base, w);
        col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
      }
      geo.attributes.color.needsUpdate = true;
    },
  };
  out.setPayload(null);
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
