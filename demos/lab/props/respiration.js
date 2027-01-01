/* A respirometer: living peas in a sealed vial, the oxygen they take in read off a pipette.
 *
 *   const r = makeRespirometer(mat, { seeds: 'germinating' });   // 'germinating' | 'dry' | 'boiled' | 'beads'
 *   r.set({ uptake: 0.35 })    // v2: mL of oxygen taken in, 0 to 1, where the coloured drop sits
 *   r.reads.value(r.state)     // that reading; r.seeds = { kind, grams: 10 }
 *
 * From the floor up: KOH pellets, absorbent cotton, 10 g of peas, a rubber stopper. The KOH takes up
 * the CO2 the peas give off, so the gas in the vial shrinks by the oxygen used and the drop moves in
 * from the open tip. The 1 mL scale runs 0 at the tip to 1 beside the vial, so the drop's vial-side
 * edge reads uptake directly. The bore is true: 1 mL of it is as long as the scale.
 *
 * Origin: the centre of the vial's base. The pipette runs along +x above the rim of a water bath the
 * vial stands in. */
import * as THREE from 'three';
import { V3, clamp, lerp } from '../core/math.js';
import { seeded } from '../core/random.js';
import { mesh, lathe, wrapLabel } from '../core/geometry.js';
import { FONT } from '../core/canvas.js';
import { toLinear } from '../materials.js';
import { lc, geoCache, matCache, merge, weld } from './shapes.js';
import { peaGeometry, peaTex } from './peas.js';
import { makeStopper } from './separation.js';
import { prop, container } from './behaviours.js';
import { substance } from '../substances.js';

const VIAL = { r: 1.55, ri: 1.43, h: 6.4, floor: 0.17 };
const PIPE = { ro: 0.3, ri: 0.1628, y: 9.1, x0: 1.25, zero: 14.5, one: 2.5, end: 16.3 };   // zero, one: x of those marks
const COTTON = { y0: 0.5, y1: 1.3 };
const DROP = 0.55;

/** What is in the vial: its radius, how many make 10 g (or, for beads, the same volume) and how they look. */
const KINDS = {
  germinating: { r: 0.43, n: 24, color: '#8fc24a', rough: 0.38, coat: 0.45 },
  dry: { r: 0.33, n: 42, color: '#d3c98c', rough: 0.72, coat: 0.05 },
  boiled: { r: 0.43, n: 24, color: '#a3a466', rough: 0.85, coat: 0 },
  beads: { r: 0.33, n: 42 },
};

/* ---------- seeds, radius 1 ---------- */

const bumpy = (v) => { const g = peaGeometry(v).clone(); g.userData = {}; g.scale(2.5, 2.5, 2.5); return g; };
const warp = (g, fn) => {
  const p = g.attributes.position, n = V3();
  for (let i = 0; i < p.count; i++) { n.fromBufferAttribute(p, i); const r = n.length(); n.divideScalar(r); const k = fn(n, r); p.setXYZ(i, n.x * k, n.y * k, n.z * k); }
  g.computeVertexNormals();
  return weld(g);
};
/** Puckered: ridges that meander over the coat, as a dried wrinkled seed has. */
const dryGeo = (v) => geoCache('resp:dry' + v, () => {
  const base = new THREE.SphereGeometry(1, 48, 32);
  return warp(base, (n) => {
    const a = n.x * 5.2 + 1.7 * Math.sin(n.y * 4.1 + v), b = n.y * 5.6 + 1.5 * Math.sin(n.z * 4.7 + v * 2), c = n.z * 5 + 1.6 * Math.sin(n.x * 4.3 - v);
    const w = Math.abs(Math.sin(a) + Math.sin(b) + Math.sin(c)) / 3;
    return 0.84 + 0.2 * Math.pow(w, 0.6);
  });
});
/** Plump, the coat split along a seam over the top, the paler cotyledons showing in it. */
const boiledGeo = (v) => geoCache('resp:boiled' + v, () => {
  const gap = (n) => { const d = n.z - 0.12 * Math.sin(n.x * 5 + v); return Math.exp(-d * d / 0.006) * clamp((n.y + 0.25) / 0.5); };
  const g = warp(new THREE.SphereGeometry(1, 48, 32), (n) => 1 + 0.02 * Math.sin(n.x * 6 + v) * Math.cos(n.y * 5) - 0.15 * gap(n));
  const p = g.attributes.position, col = new Float32Array(p.count * 3), n = V3(), coat = new THREE.Color(1, 1, 1), flesh = new THREE.Color(1.75, 1.7, 1.45);
  for (let i = 0; i < p.count; i++) { n.fromBufferAttribute(p, i).normalize(); const c = coat.clone().lerp(flesh, clamp(gap(n) * 1.3)); col.set([c.r, c.g, c.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
});
/** The young root out of the hilum (+x): short, white, curling down to a blunt tapered point. */
const RADICLE = [[0.86, 0, 0], [1.14, 0.03, 0], [1.42, -0.1, 0.06], [1.6, -0.36, 0.1], [1.64, -0.62, 0.08]];
const radicleGeo = () => geoCache('resp:radicle', () => {
  const c = new THREE.CatmullRomCurve3(RADICLE.map((p) => V3(...p))), N = 20, M = 12;
  const g = new THREE.TubeGeometry(c, N, 1, M, false), p = g.attributes.position, q = V3(), v = V3();
  for (let i = 0; i <= N; i++) {
    const t = i / N, r = lerp(0.21, 0.13, t) * Math.sqrt(Math.max(0, 1 - Math.pow(t, 9)));
    c.getPointAt(t, q);
    for (let j = 0; j <= M; j++) { const k = i * (M + 1) + j; v.fromBufferAttribute(p, k).sub(q).multiplyScalar(r).add(q); p.setXYZ(k, v.x, v.y, v.z); }
  }
  g.computeVertexNormals();
  return weld(g);
});

/** Seeds dropped one at a time into the vial, each where it comes to rest lowest. */
function pack(n, r, seed) {
  const rnd = seeded(seed), R = VIAL.ri - r - 0.03, out = [], d2 = (2 * r * 0.97) ** 2;
  for (let i = 0; i < n; i++) {
    let best = null;
    for (let k = 0; k < 900; k++) {
      const a = rnd() * 6.2832, q = Math.sqrt(rnd()) * R, x = Math.cos(a) * q, z = Math.sin(a) * q;
      let y = COTTON.y1 + r * 0.8;
      for (const o of out) { const h = d2 - (o.x - x) ** 2 - (o.z - z) ** 2; if (h > 0) y = Math.max(y, o.y + Math.sqrt(h)); }
      if (!best || y < best.y) best = V3(x, y, z);
    }
    out.push(best);
  }
  return out;
}

function addSeeds(mat, g, kind, seed) {
  const K = KINDS[kind], at = pack(K.n, K.r, seed), rnd = seeded(seed + 5);
  const m = matCache(mat, 'resp:' + kind, () => (kind === 'beads' ? Object.assign(mat.make.glass({ color: '#b4dcec', opacity: 1, edge: 0.5, side: THREE.FrontSide }), { depthWrite: true }) : mat.make.physical({
    color: toLinear(K.color), roughness: K.rough, clearcoat: K.coat, clearcoatRoughness: 0.4,
    ...(kind === 'germinating' ? { map: peaTex() } : {}), vertexColors: kind === 'boiled',
  })));
  const geos = kind === 'beads' ? [geoCache('resp:bead', () => new THREE.SphereGeometry(1, 32, 22))] : [0, 1, 2].map(kind === 'dry' ? dryGeo : kind === 'boiled' ? boiledGeo : (v) => geoCache('resp:germ' + v, () => bumpy(v)));
  const poses = at.map((p, i) => {
    let q = null, room = -1e9;
    for (let k = 0; k < 40; k++) {   // turned so the root grows into a gap, never through the glass
      const t = new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 6.28, rnd() * 6.28, rnd() * 6.28));
      if (kind === 'germinating') {
        let clear = 1e9;
        for (const s of [2, 4]) {
          const e = V3(...RADICLE[s]).applyQuaternion(t).multiplyScalar(K.r).add(p);
          clear = Math.min(clear, VIAL.ri - 0.12 - Math.hypot(e.x, e.z), (e.y - COTTON.y1));
          at.forEach((o, j) => { if (j !== i) clear = Math.min(clear, e.distanceTo(o) - K.r); });
        }
        clear = Math.min(clear, 0.06) + 0.12 * V3(...RADICLE[2]).applyQuaternion(t).dot(V3(p.x, 0.2, p.z + 0.5).normalize());   // clear of the others, then out where it shows
        if (clear > room) { room = clear; q = t; }
      } else if (kind === 'boiled') {   // the split faces out, where it shows
        const up = V3(0, 1, 0).applyQuaternion(t), s = up.dot(V3(p.x, 0.6, p.z + 0.8).normalize());
        if (s > room) { room = s; q = t; }
      } else q ??= t;
    }
    return new THREE.Matrix4().compose(p, q, V3(1, 1, 1).multiplyScalar(K.r * (0.95 + rnd() * 0.07)));
  });
  const shade = at.map(() => new THREE.Color().setScalar(0.9 + rnd() * 0.16));
  const put = (geo, material, list) => {
    const im = new THREE.InstancedMesh(geo, material, list.length);
    im.castShadow = im.receiveShadow = true;
    if (kind === 'beads') im.renderOrder = 2;
    list.forEach((i, k) => { im.setMatrixAt(k, poses[i]); im.setColorAt(k, shade[i]); });
    im.computeBoundingSphere(); im.computeBoundingBox();
    g.add(im);
  };
  geos.forEach((geo, v) => put(geo, m, at.map((_, i) => i).filter((i) => i % geos.length === v)));
  if (kind === 'germinating') put(radicleGeo(), matCache(mat, 'resp:root', () => mat.make.physical({ color: toLinear('#f6f1df'), roughness: 0.5, clearcoat: 0.3 })), at.map((_, i) => i));
}

/** Cotton: a soft lumpy pad, its edge pressed against the glass. */
const cottonGeo = () => geoCache('resp:cotton', () => {
  const R = VIAL.ri - 0.03, { y0, y1 } = COTTON, h = y1 - y0;
  const g = lathe([[0.001, 0], [R * 0.5, 0], [R - 0.12, 0.02], [R, 0.14], [R, h * 0.5], [R, h - 0.16], [R - 0.12, h - 0.03], [R * 0.75, h], [R * 0.5, h], [R * 0.25, h], [0.001, h]], 64);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = Math.hypot(x, z);
    const n = Math.sin(x * 7 + z * 3) * Math.cos(z * 8 - y * 5) + 0.6 * Math.sin(x * 15 - y * 9) * Math.cos(z * 17);
    const inward = q > R * 0.9 ? 1 - 0.018 * (1 + n) : 1;
    p.setXYZ(i, x * inward, y + y0 + (y > h * 0.4 ? 0.05 : 0.03) * n * (q < R * 0.95 ? 1 : 0.5), z * inward);
  }
  g.computeVertexNormals();
  return weld(g);
});
/** KOH pellets: white lentils, one layer over the floor. */
const pelletGeo = () => geoCache('resp:koh', () => {
  const rnd = seeded(9), parts = [];
  for (let i = 0; i < 20; i++) {
    const q = i < 13 ? 1.1 : i < 19 ? 0.58 : 0, a = i < 13 ? (i / 13) * 6.283 : ((i - 13) / 6) * 6.283;
    const e = new THREE.SphereGeometry(0.2, 18, 12);
    e.scale(1, 0.55, 1); e.rotateX((rnd() - 0.5) * 0.5); e.rotateZ((rnd() - 0.5) * 0.5);
    e.translate(Math.cos(a) * q, VIAL.floor + 0.14 + rnd() * 0.04, Math.sin(a) * q);
    parts.push(e);
  }
  return merge(parts);
});

/** The printed scale, turned to read along +x. Local +y of the tube's group runs along the pipette. */
function scaleBand(from, to) {
  const L = to - from, k = 150, arc = 2.3, W = arc * PIPE.ro, w = Math.round(W * k), h = Math.round(L * k);
  const yOf = (v) => (L - (lerp(PIPE.zero, PIPE.one, v) - from)) * k;
  return wrapLabel({
    rTop: PIPE.ro + 0.005, rBot: PIPE.ro + 0.005, y0: from, y1: to, arc, center: -0.62, w, h, order: 5,
    draw(c) {
      c.clearRect(0, 0, w, h);
      c.strokeStyle = c.fillStyle = 'rgba(24,52,122,0.96)';
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 ${0.3 * k}px ${FONT}`;
      for (let i = 0; i <= 100; i++) {
        const y = yOf(i / 100), big = i % 10 === 0, mid = i % 5 === 0;
        c.lineWidth = (big ? 0.034 : 0.022) * k;
        c.beginPath(); c.moveTo(w, y); c.lineTo(w - (big ? 0.3 : mid ? 0.23 : 0.15) * k, y); c.stroke();
        if (big) { c.save(); c.translate(0.18 * k, y); c.rotate(-Math.PI / 2); c.fillText(i === 100 ? '1' : i ? '.' + i / 10 : '0', 0, 0); c.restore(); }
      }
      c.save(); c.translate(0.2 * k, (L - (PIPE.zero + 0.85 - from)) * k); c.rotate(-Math.PI / 2); c.font = `700 ${0.25 * k}px ${FONT}`; c.fillText('mL', 0, 0); c.restore();
    },
  });
}

/** A vial of 10 g of peas (or beads) sealed to a 1 mL pipette. */
export function makeRespirometer(mat, { seeds = 'germinating', seed = 4, dye = '#d8323f' } = {}) {
  const kind = KINDS[seeds] ? seeds : 'germinating';
  const g = new THREE.Group(), { r, ri, h, floor } = VIAL;
  const glass = (geo, order = 3, m = mat.glass) => { const s = mesh(geo, m, { cast: false }); s.renderOrder = order; return s; };

  g.add(glass(lathe([
    [0.001, 0.02], [r - 0.16, 0.02], [r - 0.04, 0.06], [r, 0.18], [r, h - 0.06], [r + 0.05, h - 0.03], [r + 0.05, h + 0.06], [r, h + 0.1], [ri + 0.02, h + 0.1],
    [ri, h + 0.06], [ri, floor + 0.12], [ri - 0.1, floor], [0.001, floor],
  ], 56)));
  for (const [R, y, t] of [[r - 0.03, h + 0.08, 0.05], [r - 0.09, 0.09, 0.055]]) {
    const e = mesh(new THREE.TorusGeometry(R, t, 8, 56), mat.glassEdge, { cast: false });
    e.rotation.x = Math.PI / 2; e.position.y = y; e.renderOrder = 4; g.add(e);
  }
  g.add(mesh(pelletGeo(), matCache(mat, 'resp:kohM', () => mat.make.physical({ color: toLinear('#eef1f3'), roughness: 0.35, clearcoat: 0.4 }))));
  g.add(mesh(cottonGeo(), matCache(mat, 'resp:cottonM', () => mat.make.physical({ color: toLinear('#f7f6f1'), roughness: 1, sheen: 0.5, sheenRoughness: 0.8, sheenColor: lc('#ffffff') }))));
  addSeeds(mat, g, kind, seed);

  const stop = makeStopper(mat, { number: 6, holes: 1, color: '#3f4650' });
  stop.group.position.y = h + 0.1 - stop.seatY(ri);
  g.add(stop.group);

  // a glass elbow up through the stopper, then the pipette out of it along +x
  const P = PIPE, top = stop.group.position.y + stop.anchors.top.y, B = 0.75;
  const bend = new THREE.CurvePath();
  const y0 = stop.group.position.y - 0.3;
  bend.add(new THREE.LineCurve3(V3(0, y0, 0), V3(0, P.y - B, 0)));
  bend.add(new THREE.QuadraticBezierCurve3(V3(0, P.y - B, 0), V3(0, P.y, 0), V3(B, P.y, 0)));
  bend.add(new THREE.LineCurve3(V3(B, P.y, 0), V3(P.x0 + 0.35, P.y, 0)));
  g.add(glass(new THREE.TubeGeometry(bend, 60, 0.2, 24), 3));
  const ring = mesh(new THREE.TorusGeometry(0.22, 0.05, 8, 24), mat.glassEdge, { cast: false });
  ring.rotation.x = Math.PI / 2; ring.position.y = top + 0.03; ring.renderOrder = 4; g.add(ring);

  const pipe = new THREE.Group();   // local +y along the pipette
  pipe.rotation.z = -Math.PI / 2; pipe.position.y = P.y;
  g.add(pipe);
  pipe.add(glass(lathe([
    [P.ri, P.x0 + 0.3], [P.ro - 0.02, P.x0 + 0.3], [P.ro, P.x0 + 0.34], [P.ro, P.end - 1.1], [0.19, P.end - 0.1], [0.17, P.end], [0.09, P.end], [0.09, P.end - 0.12], [P.ri, P.end - 1.1], [P.ri, P.x0 + 0.3],
  ], 36)));
  pipe.add(scaleBand(P.one - 0.25, P.end - 0.75));
  const sleeve = mesh(lathe([[0.2, P.x0 - 0.15], [0.33, P.x0 - 0.15], [0.37, P.x0 - 0.1], [0.37, P.x0 + 0.8], [0.33, P.x0 + 0.85], [0.2, P.x0 + 0.85]], 32), matCache(mat, 'resp:sleeve', () => mat.make.physical({ color: toLinear('#c98b52'), roughness: 0.55, clearcoat: 0.2 })));
  pipe.add(sleeve);

  // the drop: a slug filling the bore, both ends hollowed by the glass it wets
  const R = P.ri - 0.006, prof = [];
  for (let i = 0; i <= 8; i++) { const q = (i / 8) * R; prof.push([Math.max(0.001, q), 0.09 * (1 - (q / R) ** 2)]); }
  for (let i = 8; i >= 0; i--) { const q = (i / 8) * R; prof.push([Math.max(0.001, q), DROP - 0.09 * (1 - (q / R) ** 2)]); }
  const slug = mesh(lathe(prof, 28), mat.make.physical({ color: toLinear(dye), roughness: 0.12, clearcoat: 0.8, side: THREE.DoubleSide, emissive: toLinear(dye), emissiveIntensity: 0.18 }), { cast: false });
  slug.renderOrder = 1;
  pipe.add(slug);

  const xOf = (u) => lerp(P.zero, P.one, clamp(u));
  const api = {
    group: g, radius: ri, outerRadius: r, height: h + 0.1, seeds: { kind, grams: 10 },
    anchors: {
      top: V3(0, top, 0), floor: V3(0, floor, 0), center: V3(0, COTTON.y1 + 1.2, 0), drop: V3(P.zero, P.y, 0), end: V3(P.end, P.y, 0),
    },
    reads: {
      is: 'mL of oxygen taken in: the mark at the vial side of the coloured drop', unit: 'mL', dp: 2, at: 'drop',
      value: (s) => clamp(s.uptake ?? 0),
    },
  };
  // the chemistry reads what breathes from contents (rules.js respire)
  const held = kind === 'beads' ? 'glass-beads' : `peas-${kind}`;
  const p = prop(api, [container({ capacity: 20 })], {
    state: { uptake: 0 }, keys: ['uptake'],
    react: (s) => { const x = xOf(s.uptake); slug.position.y = x; api.anchors.drop.set(x, P.y, 0); },
  });
  return p.set({ uptake: 0, contents: { [held]: 10 / substance(held).density } });
}
