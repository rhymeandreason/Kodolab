/* A patch of lipid bilayer at the molecule scale: two leaflets of head groups on a jittered
 * hexagonal lattice, thinning out toward the patch's edge, with holes where proteins sit.
 * Unlike the bench props this one is not in cm: `unit` says what one scene unit is, and every
 * default is a real length in Å converted to it.
 *
 *   const mem = makeBilayer({ unit: 'Å', half: b.meta.membrane.half, r: 80, avoid: { points: caW } });
 *   root.add(mem.group);
 *   mem.heads      // [{ p, s, side }] every head drawn: position, edge scale, +1 top leaflet / −1 bottom
 *   mem.mats       // { head, core, tail }: set opacity on these to fade the patch
 *   mem.yAt(x, z)  // the bilayer middle under (x, z); 0 unless curved
 *
 * Shape: a disc (`r`) or a rectangle (`x0 x1 z0 z1`). `cut: 'front'` makes the +z edge a cut face:
 * heads run right to it unthinned, and two tails hang under each front-row head down to the
 * middle. `curve` is the radius of a sphere the patch lies on, centre below (a granule's surface).
 * `core`: 'slab' a pale box through the hydrophobic core, 'sheets' three curved planes, or none.
 *
 * Holes: `avoid.points` are protein atoms in world space; a head is dropped where one sits within
 * `avoid.r` sideways and `avoid.dy` of its leaflet's height. `keepOut(x, z)` drops by footprint
 * instead, for proteins drawn as primitives.
 *
 * Default proportions: ~65 Å² a lipid, so head groups 8.5 Å apart; the hydrophobic half-thickness
 * `half` is the caller's (OPM's for a deposited membrane protein, ~15 Å for a thylakoid). Heads are
 * flattened to 0.6 in y by default, so the leaflet reads as a surface rather than as beads. */
import * as THREE from 'three';
import { clamp, smooth } from '../core/math.js';

const PER = { 'Å': 1, nm: 10 };

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const ramp = (x, a, b) => smooth(clamp((x - a) / (b - a)));

/* The head colour mendel and dpip settled on: hydrogen's white toward the coil colour, then paler. */
function defaultHead() {
  const PAL = globalThis.MolPalette;
  const c = PAL ? new THREE.Color(PAL.atoms.H).lerp(new THREE.Color(PAL.ss.C), 0.2).lerp(new THREE.Color(1, 1, 1), 0.6) : new THREE.Color(0xeeeae4);
  return new THREE.MeshStandardMaterial({ color: c.convertSRGBToLinear(), roughness: 0.9 });
}

export function makeBilayer({
  unit = 'Å', half = 15, r = null, x0, x1, z0, z1, cut = null, curve = 0,
  headR, gap, jitter, jitterY, flat = 0.6, fade = [0.72, 0.85],
  avoid = null, keepOut = null, core = null, seed = 4171, mats = {},
} = {}) {
  const k = 1 / PER[unit];
  if (!k) throw new Error(`bilayer: unit is 'Å' or 'nm', not ${unit}`);
  headR = headR ?? 2.1 * k;
  gap = gap ?? 8.5 * k;
  jitter = jitter ?? 2.5 * k;
  jitterY = jitterY ?? 1.2 * k;
  const disc = r != null;
  if (disc) { x0 = z0 = -r; x1 = z1 = r; }
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, hw = (x1 - x0) / 2, hd = (z1 - z0) / 2;
  const yAt = curve ? (x, z) => -(x * x + z * z) / (2 * curve) : () => 0;
  const headY = half + headR * 0.9;

  /* how far out a point is, 0 at the centre to 1 at the edge; a cut front edge is never "out" */
  const edge = disc ? (x, z) => Math.hypot(x, z) / r
    : (x, z) => Math.max(Math.abs(x - cx) / hw, cut === 'front' ? (z1 - z) / (z1 - z0) : Math.abs(z - cz) / hd);

  /* avoid.points binned by leaflet, on a coarse grid, so a big protein costs nothing per head */
  const ar = avoid ? (avoid.r ?? 6.5 * k) : 0, adY = avoid ? (avoid.dy ?? 11 * k) : 0;
  const cell = Math.max(ar, 1e-6), grids = [new Map(), new Map()];
  const gk = (i, j) => `${i},${j}`;
  if (avoid) for (const p of avoid.points) for (const [g, side] of [[0, 1], [1, -1]]) {
    if (Math.abs(p.y - (yAt(p.x, p.z) + side * headY)) >= adY) continue;
    const key = gk(Math.floor(p.x / cell), Math.floor(p.z / cell));
    if (!grids[g].has(key)) grids[g].set(key, []);
    grids[g].get(key).push(p);
  }
  const blocked = (g, x, z) => {
    if (keepOut && keepOut(x, z)) return true;
    if (!avoid) return false;
    const i0 = Math.floor(x / cell), j0 = Math.floor(z / cell);
    for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) {
      const l = grids[g].get(gk(i, j));
      if (l) for (const p of l) if ((p.x - x) ** 2 + (p.z - z) ** 2 < ar * ar) return true;
    }
    return false;
  };

  const R = rng(seed), heads = [];
  for (const [g, side] of [[0, 1], [1, -1]]) {
    for (let row = 0, gz = z0; gz <= z1; gz += gap * 0.866, row++) {
      for (let gx = x0; gx <= x1; gx += gap) {
        const x = gx + (row % 2) * gap / 2 + (R() - 0.5) * jitter;
        let z = gz + (R() - 0.5) * jitter;
        if (cut === 'front') z = Math.min(z1, z);
        const e = edge(x, z);
        if (e > 1 || blocked(g, x, z)) continue;
        heads.push({ p: new THREE.Vector3(x, yAt(x, z) + side * headY + (R() - 0.5) * jitterY, z), s: 1 - ramp(e, fade[0], 1) * fade[1], side });
      }
    }
  }

  const group = new THREE.Group();
  const M = new THREE.Matrix4(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), P = new THREE.Vector3();
  const out = { head: mats.head || defaultHead(), core: mats.core || null, tail: mats.tail || null };

  if (core === 'slab' || core === 'sheets') {
    out.core = out.core || new THREE.MeshBasicMaterial({ color: new THREE.Color(0xe9dcb8).convertSRGBToLinear(), transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
    if (core === 'slab') {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(hw * 1.9, half * 2, hd * 1.9), out.core);
      slab.position.set(cx, 0, cz);
      slab.renderOrder = -1;
      group.add(slab);
    } else {
      const geo = new THREE.PlaneGeometry(hw * 2 - 10 * k, hd * 2, 48, 24);
      geo.rotateX(-Math.PI / 2);
      geo.translate(cx, 0, cz);
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) p.setY(i, yAt(p.getX(i), p.getZ(i)));
      geo.computeVertexNormals();
      for (const dy of [0, headY * 0.55, -headY * 0.55]) {
        const m = new THREE.Mesh(geo, out.core);
        m.position.y = dy;
        m.renderOrder = -1;     // drawn first, so a protein through it is not veiled by three sheets
        group.add(m);
      }
    }
  }

  if (cut === 'front') {
    /* the cut face: two tails under each front-row head, down to near the middle */
    const front = heads.filter((h) => h.p.z > z1 - 7.5 * k && h.s > 0.99);
    out.tail = out.tail || new THREE.MeshStandardMaterial({ color: 0xcdae5e, roughness: 0.9 });
    const top = headY - headR + 0.5 * k, len = top - 1.6 * k;
    const tails = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.9 * k, 0.9 * k, 1, 5), out.tail, Math.max(1, front.length * 2));
    front.forEach((h, i) => {
      const y0 = h.p.y - h.side * (headY - top);
      for (let t = 0; t < 2; t++) {
        P.set(h.p.x + (t ? 1.4 : -1.4) * k, y0 - h.side * len / 2, h.p.z + 0.5 * k);
        tails.setMatrixAt(i * 2 + t, M.compose(P, Q, S.set(1, len, 1)));
      }
    });
    tails.count = front.length * 2;
    group.add(tails);
  }

  const headMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(headR, 8, 6), out.head, Math.max(1, heads.length));
  heads.forEach((h, i) => headMesh.setMatrixAt(i, M.compose(h.p, Q, S.set(h.s, h.s * flat, h.s))));
  headMesh.count = heads.length;
  group.add(headMesh);

  return { group, heads, headMesh, mats: out, half, headY, yAt };
}
