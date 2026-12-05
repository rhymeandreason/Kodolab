/* Bench prep tools: porcelain mortar and pestle, diamond weigh boat, glass Pasteur pipette with a rubber
 * bulb, PTFE magnetic stir bar and retriever. Origins at the centre of the base unless noted. */
import * as THREE from 'three';
import { V2, V3, clamp, smooth } from '../core/math.js';
import { mesh, lathe } from '../core/geometry.js';
import { seeded } from '../core/random.js';
import { toLinear } from '../materials.js';
import { ingredient as ingredientOf } from './ingredients.js';
import { live, paint } from './shapes.js';
import { axial, hash3 } from './handtools.js';
import { prop, container } from './behaviours.js';
import { makeLiquid } from '../core/liquid.js';
import { substance } from '../substances.js';

const IN_R = 4.4, IN_TOP = 4.7, FLOOR = 0.9, DEPTH = IN_TOP - FLOOR;
/** Inner radius of the mortar's bowl at height y. */
const bowlR = (y) => { const c = clamp(1 - (y - FLOOR) / DEPTH, -1, 1); return IN_R * Math.sqrt(1 - c * c); };

/** Pull the rim out into a pour lip toward +x. The lathe seam is turned to -x first. */
function pourLip(geo) {
  geo.rotateY(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = smooth(clamp((y - 3.2) / 1.7));
    const a = Math.atan2(z, x), w = Math.exp(-(a * a) / 0.09), r = Math.hypot(x, z);
    if (t * w < 1e-3 || r < 1e-3) continue;
    const k = (r + 0.65 * w * t) / r;
    p.setX(i, x * k); p.setZ(i, z * k); p.setY(i, y - 0.14 * w * t * t);
  }
  geo.computeVertexNormals();
  return geo;
}

/** White porcelain mortar, 10 cm across, glazed outside with an unglazed grinding bowl and foot, a pour
 *  lip toward +x; and its pestle, a separate prop (`pestle`, origin at the grinding end, handle up +y,
 *  anchors tip, end). contents 'powder' or 'paste' in color: setContents(0..1) fills the bowl to about
 *  half its depth, setGrind(0..1) takes it from coarse chunks to a fine smooth bed, setColor(hex).
 *  anchors top (rim centre), floor, spout. */
export function makeMortarPestle(mat, { contents = 'powder', color, amount = 0, grind = 0 } = {}) {
  const g = new THREE.Group();
  const glaze = mat.make.physical({ color: toLinear('#f8f7f3'), roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 });
  const bisque = mat.make.standard({ color: toLinear('#e6e1d6'), roughness: 0.96 });
  const inner = [];
  for (let i = 0; i <= 32; i++) { const t = (Math.PI / 2) * (1 - i / 32); inner.push([IN_R * Math.sin(t), FLOOR + DEPTH * (1 - Math.cos(t))]); }
  const split = inner.findIndex(([, y]) => y < 4.3);
  g.add(mesh(lathe([[0.001, 0.22], [2.55, 0.22], [2.62, 0.1], [2.72, 0.015], [3.0, 0.015], [3.12, 0.08], [3.2, 0.22]], 72), bisque));
  g.add(mesh(pourLip(lathe([[3.2, 0.22], [3.6, 0.6], [4.3, 1.6], [4.85, 3.0], [5.05, 4.2], [5.05, 4.55], [4.98, 4.78], [4.8, 4.87], [4.58, 4.82], ...inner.slice(0, split + 1)], 96)), glaze));
  g.add(mesh(pourLip(lathe(inner.slice(split), 96)), bisque));

  // contents: only the top surface shows, since the porcelain is opaque
  const paste = contents === 'paste';
  let hex = color || (paste ? '#5d8c3a' : '#d6c08f');
  const cMat = live(mat.make.standard({ color: toLinear(hex), roughness: paste ? 0.4 : 1 }));
  const chunkMat = live(mat.make.standard({ color: toLinear(hex), roughness: paste ? 0.5 : 0.7, flatShading: true }));
  const bed = mesh(new THREE.BufferGeometry(), cMat, { cast: false });
  bed.userData.noHL = true;
  const N = 80, rnd = seeded(7), seeds = Array.from({ length: N }, () => [Math.sqrt(rnd()), rnd() * Math.PI * 2, 0.6 + rnd() * 0.8, rnd() * 6]);
  const chunks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.13, 0), chunkMat, N);
  chunks.userData.noHL = true;
  g.add(bed, chunks);
  const state = { amount: 0, grind: 0 };
  const level = () => FLOOR + 0.04 + state.amount * 2.0;
  const surfY = (r, rL, L) => L + (0.14 * (1 - state.grind) - 0.3 * state.grind) * state.amount * (1 - (r / rL) ** 2);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s3 = new THREE.Vector3(), p3 = new THREE.Vector3();
  const rebuild = () => {
    const a = state.amount, gr = state.grind;
    bed.visible = chunks.visible = a > 0.005;
    if (!bed.visible) return;
    const L = level(), rL = bowlR(L) - 0.01, n = 14;
    const prof = [];
    for (let i = 0; i <= n; i++) { const r = rL * (1 - i / n); prof.push(V2(Math.max(r, 0.001), surfY(r, rL, L))); }
    const geo = lathe(prof, 72), p = geo.attributes.position, amp = 0.012 + 0.08 * (1 - gr);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z);
      p.setY(i, p.getY(i) + amp * (hash3(x.toFixed(2), z.toFixed(2), 3) - 0.5) * (1 - (r / rL) ** 4));
    }
    geo.computeVertexNormals();
    bed.geometry.dispose(); bed.geometry = geo;
    const k = (1 - gr) ** 0.8;
    seeds.forEach(([u, ang, sz, rot], i) => {
      const r = u * rL * 0.88, x = r * Math.cos(ang), z = r * Math.sin(ang);
      p3.set(x, surfY(r, rL, L) + 0.03, z);
      s3.setScalar(Math.max(0.001, k * sz * (paste ? 1.5 : 1)));
      if (paste) s3.y *= 0.35;
      q.setFromEuler(e.set(rot, rot * 1.7, rot * 0.6));
      chunks.setMatrixAt(i, m4.compose(p3, q, s3));
    });
    chunks.instanceMatrix.needsUpdate = true;
    chunks.visible = k > 0.02;
  };
  const recolor = () => {
    const base = new THREE.Color(toLinear(hex));
    const bedC = paste ? base.clone() : base.clone().lerp(new THREE.Color(1, 1, 1), 0.25 * state.grind);
    const chunkC = base.clone().multiplyScalar(paste ? 0.7 : 0.88);
    paint(g, cMat, (m) => m.color.copy(bedC));
    paint(g, chunkMat, (m) => m.color.copy(chunkC));
  };

  // pestle: unglazed grinding head, glazed neck and handle
  const pg = new THREE.Group();
  pg.add(mesh(lathe([[0.001, 0], [0.9, 0.12], [1.42, 0.55], [1.6, 1.2], [1.57, 1.5]], 48), bisque));
  pg.add(mesh(lathe([[1.57, 1.5], [1.48, 1.95], [1.1, 2.7], [0.8, 3.6], [0.76, 6], [0.82, 9], [0.92, 11.6], [0.9, 12.4], [0.6, 12.9], [0.001, 13]], 48), glaze));
  const pestle = { group: pg, anchors: { tip: V3(0, 0, 0), end: V3(0, 13, 0) } };

  const out = {
    group: g, pestle, bed, chunks, state, radius: IN_R, height: IN_TOP + 0.15,
    anchors: { top: V3(0, IN_TOP + 0.15, 0), floor: V3(0, FLOOR, 0), spout: V3(5.6, 4.7, 0) },
    /** Fill, 0 empty … 1 about half the bowl's depth. */
    setContents(k) { state.amount = clamp(k); rebuild(); recolor(); },
    /** 0 coarse chunks … 1 fine, smooth, a little paler. */
    setGrind(k) { state.grind = clamp(k); rebuild(); recolor(); },
    setColor(h) { hex = h; recolor(); },
  };
  state.grind = clamp(grind);
  out.setContents(amount);
  return out;
}

/** Corner-rounded square of half-side h, turned 45° so its corners point along ±x and ±z. */
function diamond(h, rc, n = 6) {
  const pts = [], c = h - rc;
  [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([sx, sz], k) => {
    for (let i = 0; i <= n; i++) {
      const a = (k + i / n) * Math.PI / 2, x = sx * c + rc * Math.cos(a), z = sz * c + rc * Math.sin(a);
      pts.push([(x - z) * Math.SQRT1_2, (x + z) * Math.SQRT1_2]);
    }
  });
  return pts;
}

// mass: g of the empty boat, about what polystyrene boats of these sizes weigh; a balance reads it
const BOATS = { small: { top: 2.05, bot: 1.3, H: 0.8, heap: 0.85, mass: 0.35, capacity: 7 }, medium: { top: 4.45, bot: 2.6, H: 2.5, heap: 2.05, mass: 1.4, capacity: 100 } };   // capacity: mL brim-full

/** Anti-static polystyrene weigh boat, diamond in plan with sloped walls and a flat rim. size 'small'
 *  (41 × 41 × 8 mm) or 'medium' (89 × 89 × 25 mm), in rose pink (color). setHeap(0..1) piles powder on the floor: a hex, or
 *  an ingredient key from ingredients.js for its powder colour. anchors floor, top, spout (the +x corner, where it pinches to pour).
 *  mass: g of the empty boat, which a balance it rests on adds in. A container: a powder scooped onto it is
 *  in its contents, and the heap follows how much (setHeap still sets it by hand). */
export function makeWeighBoat(mat, { size = 'medium', color = toLinear('#e88ea4'), powder, ingredient } = {}) {
  powder = powder || (ingredient && ingredientOf(ingredient).powder) || '#ece6d6';
  const S = BOATS[size] || BOATS.medium, Y0 = 0.015, rcB = S.bot * 0.3, rcT = S.top * 0.22;
  const rings = [[S.bot, rcB, Y0], [S.bot + 0.06, rcB + 0.05, Y0 + 0.05], [S.top, rcT, S.H], [S.top + 0.07, rcT + 0.06, S.H + 0.035], [S.top + 0.3, rcT + 0.25, S.H + 0.035], [S.top + 0.33, rcT + 0.27, S.H - 0.01]];
  const loops = rings.map(([h, rc, y]) => diamond(h, rc).map(([x, z]) => [x, y, z])), n = loops[0].length;
  const pos = [0, Y0, 0], idx = [];
  loops.forEach((l) => l.forEach((p) => pos.push(...p)));
  for (let i = 0; i < n; i++) idx.push(0, 1 + ((i + 1) % n), 1 + i);
  for (let r = 0; r < loops.length - 1; r++) for (let i = 0; i < n; i++) {
    const a = 1 + r * n + i, b = 1 + r * n + ((i + 1) % n), c = a + n, d = b + n;
    idx.push(a, b, c, b, d, c);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  const g = new THREE.Group();
  g.add(mesh(geo, mat.make.physical({ color, roughness: 0.38, clearcoat: 0.3, side: THREE.DoubleSide })));
  // heap at a powder's angle of repose (about 40°), lumpy, with a speckle of lighter and darker grains
  const prof = new THREE.SplineCurve([V2(1, 0.004), V2(0.93, 0.12), V2(0.72, 0.4), V2(0.45, 0.68), V2(0.2, 0.86), V2(0.08, 0.915), V2(0.001, 0.92)]).getPoints(24);
  const hg = lathe(prof, 96);
  const hp = hg.attributes.position, hc = new Float32Array(hp.count * 3);
  for (let i = 0; i < hp.count; i++) {
    const x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i), r = Math.hypot(x, z), a = Math.atan2(z, x);
    const key = [x.toFixed(3), y.toFixed(3), z.toFixed(3)];
    // low lumps from the pour, none at the rim so it stays on the floor
    const k = 1 + (0.06 * Math.sin(3 * a + 5 * y) + 0.04 * Math.sin(7 * a - 9 * y + 1.3)) * Math.min(1, (1 - Math.min(r, 1)) * 6);
    hp.setX(i, x * k); hp.setZ(i, z * k); hp.setY(i, y * (1 + 0.05 * Math.sin(5 * a + 2)));
    const grain = hash3(...key), c = (grain > 0.82 ? 0.7 : grain < 0.14 ? 1.12 : 0.9 + 0.12 * grain) * (0.8 + 0.2 * clamp(y / 0.3));
    hc[i * 3] = hc[i * 3 + 1] = hc[i * 3 + 2] = c;
  }
  hg.setAttribute('color', new THREE.BufferAttribute(hc, 3));
  hg.computeVertexNormals();
  const heap = mesh(hg, mat.make.solid(toLinear(powder), 1, { vertexColors: true }), { cast: false });
  heap.position.y = Y0 + 0.004; heap.visible = false; heap.userData.noHL = true;
  g.add(heap);
  const out = {
    group: g, heap, heapK: 0, mass: S.mass,
    anchors: { floor: V3(0, Y0, 0), top: V3(0, S.H, 0), spout: V3((S.top - rcT) * Math.SQRT2 + rcT + 0.3, S.H + 0.035, 0) },
    /** Powder on the floor, 0 none … 1 a heap most of the floor wide. */
    setHeap(k) {
      out.heapK = k; heap.visible = k > 0.005;
      heap.scale.setScalar(Math.max(0.001, S.heap * Math.cbrt(clamp(k))));
    },
  };
  /* a liquid on a round wall of the diamond's area at each height, so the ledger can pour from the
     boat; powder never draws it, only the heap */
  const eq = 2 / Math.sqrt(Math.PI);
  const liquid = makeLiquid(mat, g, { wall: [[S.bot * eq, Y0 + 0.02], [S.top * eq, S.H]], inset: 0.05, color: 0xdfe8ee });
  /* a heap most of the floor wide is about a third of what the boat holds brim-full, in the colour of
     the powder it holds most of */
  const tint = new THREE.Color();
  const fromContents = (st) => {
    const dry = Object.entries(st.contents || {}).filter(([k, v]) => v > 0 && substance(k).powder).sort((a, b) => b[1] - a[1]);
    const mL = Object.values(st.contents || {}).reduce((a, v) => a + Math.max(0, v), 0);
    if (dry.length) { const c = substance(dry[0][0]).color; heap.material.color.copy(typeof c === 'string' ? tint.set(toLinear(c)) : tint.set(c)); }
    if (mL > 0 || out.heapK > 0) out.setHeap(clamp(mL / (S.capacity / 3)));
  };
  return prop(out, [container({ capacity: S.capacity, liquid })], { react: fromContents, keys: ['contents'] });
}

/** Glass Pasteur pipette, 150 mm (or length 230), with a 2 mL rubber bulb ('red' or 'black').
 *  Origin at the tip, bulb up +y. setSqueeze(0..1) pinches the bulb; setFill(0..1, color?) draws
 *  liquid from the tip up the capillary into the body, f of the way to a few cm in (by length, not
 *  volume); capacity is the mL that full column holds. anchors tip, end. */
export function makePasteurPipette(mat, { length = 150, bulb = 'red', fluid = toLinear('#9ccbe8') } = {}) {
  const g = new THREE.Group();
  const cap = length >= 200 ? 14.5 : 6.5, top = length / 10;
  const outer = [[0.06, 0], [0.075, 0.05], [0.085, cap], [0.13, cap + 0.5], [0.3, cap + 1.4], [0.35, cap + 1.9], [0.35, top]];
  const innerPts = outer.map(([r, y]) => [Math.max(0.045, r - (r > 0.2 ? 0.055 : 0.028)), y]);
  const glass = mesh(lathe([...outer, [0.3, top + 0.02], ...innerPts.slice().reverse().slice(1)], 28), mat.glass, { cast: false });
  glass.renderOrder = 3;
  g.add(glass);
  const rIn = (y) => {
    for (let i = 1; i < innerPts.length; i++) {
      const [r0, y0] = innerPts[i - 1], [r1, y1] = innerPts[i];
      if (y <= y1) return r0 + (r1 - r0) * clamp((y - y0) / (y1 - y0));
    }
    return innerPts[innerPts.length - 1][0];
  };
  const liqMat = live(mat.make.liquid(fluid, 0.75));
  const liq = mesh(new THREE.BufferGeometry(), liqMat, { cast: false });
  liq.renderOrder = 1; liq.userData.noHL = true;
  g.add(liq);
  const LMAX = cap + 4.5;
  let capacity = 0;
  for (let y = 0.025; y < LMAX; y += 0.05) capacity += Math.PI * rIn(y) ** 2 * 0.05;

  const rubber = mat.make.standard({ color: toLinear(bulb === 'black' ? '#26282b' : '#b5322b'), roughness: 0.55 });
  const by = top - 1.7;
  const neck = mesh(lathe([[0.34, 0.02], [0.47, 0], [0.52, 0.12], [0.49, 0.4], [0.47, 1.6], [0.52, 1.85], [0.001, 1.9]], 32), rubber);
  neck.position.y = by;
  const ball = new THREE.Group();
  ball.position.y = by + 1.7;
  ball.add(mesh(lathe([[0.42, 0], [0.58, 0.25], [0.82, 0.8], [0.86, 1.5], [0.82, 2.3], [0.6, 2.9], [0.3, 3.2], [0.001, 3.26]], 36), rubber));
  g.add(neck, ball);
  const out = {
    group: g, ball, fluid: liq, fill: 0, squeeze: 0, capacity,
    anchors: { tip: V3(0, 0, 0), end: V3(0, by + 4.96, 0) },
    /** 0 relaxed … 1 pinched flat between finger and thumb. */
    setSqueeze(k) { out.squeeze = k; ball.scale.set(1 - 0.55 * k, 1 - 0.06 * k, 1 + 0.12 * k); },
    /** Liquid from the tip, 0 empty … 1 a few cm into the body. */
    setFill(k, c) {
      out.fill = clamp(k);
      if (c !== undefined) paint(g, liqMat, (m) => m.color.set(c));
      liq.visible = out.fill > 0.003;
      if (!liq.visible) return;
      const L = Math.max(0.1, out.fill * LMAX), pts = [V2(0.001, 0.01), V2(rIn(0.01) - 0.004, 0.01)];
      innerPts.forEach(([, y]) => { if (y > 0.01 && y < L) pts.push(V2(rIn(y) - 0.004, y)); });
      const rL = rIn(L) - 0.004;
      pts.push(V2(rL, L), V2(rL * 0.6, L - rL * 0.15), V2(0.001, L - rL * 0.25));
      liq.geometry.dispose(); liq.geometry = lathe(pts, 20);
    },
  };
  out.setFill(0);
  return out;
}

const BARS = { small: { L: 1.27, R: 0.15, shape: 'round', ring: false }, medium: { L: 2.5, R: 0.4, shape: 'octagon', ring: true }, large: { L: 5.0, R: 0.475, shape: 'octagon', ring: true } };

/** PTFE magnetic stir bar lying along x. size 'small' (12.7 × 3 mm, round), 'medium' (25 × 8 mm) or
 *  'large' (50 × 9.5 mm); the octagonal ones have a pivot ring, which is what it rests and spins on.
 *  shape / ring override the size's. anchors center, end. */
export function makeStirBar(mat, { size = 'medium', shape, ring } = {}) {
  const S = BARS[size] || BARS.medium, L = S.L, R = S.R;
  const oct = (shape || S.shape) === 'octagon', hasRing = ring ?? S.ring;
  const ptfe = mat.make.standard({ color: toLinear('#f6f6f2'), roughness: 0.55 });
  const c = oct ? R * 0.35 : R;   // chamfer or rounded end
  const prof = oct ? [[0, 0], [R - c, 0], [R, c], [R, L - c], [R - c, L], [0, L]]
    : Array.from({ length: 17 }, (_, i) => { const a = Math.PI * i / 16; return i <= 8 ? [R * Math.sin(a), R * (1 - Math.cos(a))] : [R * Math.sin(a), L - R * (1 + Math.cos(a))]; });
  let geo = lathe(prof.map(([r, u]) => V2(Math.max(r, 0.001), u)), oct ? 8 : 24);
  if (oct) { geo.rotateY(Math.PI / 8); geo = geo.toNonIndexed(); geo.computeVertexNormals(); }
  const rr = R * 1.2, y = (hasRing ? rr : oct ? R * Math.cos(Math.PI / 8) : R) + 0.015;
  geo.translate(0, -L / 2, 0); geo.rotateZ(-Math.PI / 2); geo.translate(0, y, 0);
  const g = new THREE.Group();
  g.add(mesh(geo, ptfe));
  if (hasRing) {
    const rg = lathe([[R, -L * 0.07], [rr - 0.03, -L * 0.05], [rr, 0], [rr - 0.03, L * 0.05], [R, L * 0.07]], 40);
    rg.rotateZ(-Math.PI / 2); rg.translate(0, y, 0);
    g.add(mesh(rg, ptfe));
  }
  return { group: g, anchors: { center: V3(0, y, 0), end: V3(L / 2, y, 0) } };
}

/** PTFE stir bar retriever, 30 cm, lying flat: a magnet in the thick end, a hanging loop at the other.
 *  Origin at the magnet end, rod along -z. anchors tip (where a bar sticks), end. */
export function makeStirBarRetriever(mat) {
  const g = new THREE.Group(), y = 0.55 + 0.015, L = 30;
  const ptfe = mat.make.standard({ color: toLinear('#f6f6f2'), roughness: 0.55 });
  g.add(axial([[0, 0], [0.42, 0.04], [0.53, 0.2], [0.55, 0.6], [0.55, 2.6], [0.42, 3.0], [0.4, 3.2], [0.4, L - 0.3], [0.3, L], [0, L + 0.02]], ptfe, y, 28));
  const loop = mesh(new THREE.TorusGeometry(0.9, 0.12, 8, 28), ptfe);
  loop.rotation.x = Math.PI / 2; loop.position.set(0, y, -L - 0.75);
  g.add(loop);
  return { group: g, anchors: { tip: V3(0, y, 0), end: V3(0, y, -L) } };
}
