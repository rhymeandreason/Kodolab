/* Molecule scale: a slice through the tubing's cellulose film, the bag on the left (x < 0) and the
 * beaker on the right. 1 unit = 1 nm. A scene (lab/scene-level.js's header has the contract).
 *
 * What is to scale: glucose (its heavy atoms, from lib/mol-pathways.js's spec), I3-, water, the coil of
 * starch (six glucoses a turn, 0.8 nm a turn) and the pores (about 2.5 nm, the figure usually given for
 * 12-14 kDa tubing). What is not: the film is drawn 4 nm thick and is really tens of micrometres, water
 * and glucose are thinned out, and both sides are drawn the same size though the beaker holds far more.
 *
 * What the params drive: the share of the glucose that is in the beaker and of the iodine that is in the
 * bag, both read off the bench's contents, decide how many molecules have crossed. Each crosses as its
 * own share of that range goes by, so a scrub or a replay lands on the same picture. time only moves
 * what carries no meaning: drift, tumbling, and the waters that trade sides once both sides are wet. */
import * as THREE from 'three';
import { cueAt } from '../lesson.js';
import { clamp, lerp, smooth } from '../core/math.js';

const PAL = globalThis.MolPalette;
const C = (hex) => new THREE.Color(hex).convertSRGBToLinear();
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export const DEFAULTS = { filled: 1, wet: 1, soak: 0, glucoseIn: 1, glucoseOut: 0, iodineIn: 0, iodineOut: 1 };
export const camera = { fov: 38, near: 0.1, far: 300, minDist: 8, maxDist: 60 };
export const lighting = { hemi: [0xffffff, 0xdfe6ee, 0.75], key: [0xffffff, 0.9, [-10, 18, 16]], back: [0xeaf2ff, 0.4, [12, -8, -14]] };
export const views = {
  inside: { pos: [-7, 5, 31], target: [-2.5, 0, 0] },
  pores: { pos: [3, 5, 33], target: [0.3, 0, 0] },
};

/* Glucose without its hydrogens, nm, about the middle of its ring: [element, x, y, z]. */
const GLUCOSE = [
  ['O', 0.145, -0.025, 0], ['C', 0.072, 0.025, -0.125], ['C', -0.072, -0.025, -0.125], ['C', -0.145, 0.025, 0],
  ['C', -0.072, -0.025, 0.125], ['C', 0.072, 0.025, 0.125], ['O', 0.135, -0.021, -0.234], ['O', -0.135, 0.021, -0.234],
  ['O', -0.271, -0.021, 0], ['O', -0.135, 0.021, 0.234], ['C', 0.14, -0.024, 0.243], ['O', 0.226, 0.069, 0.288],
];
const RADIUS = { C: 0.17, O: 0.152, H: 0.12, I: 0.198 }, FILL = 0.8;   // Bondi radii, nm, drawn at 0.8 so atoms stay separate lumps
const TRIIODIDE = [-0.29, 0, 0.29];   // I-I 0.29 nm, in a line
const COIL = { r: 0.45, rise: 0.8 / 6, turn: Math.PI / 3 };   // V-amylose: where its rings sit, and each glucose's step

const STAINED = '#5a2bb8';   // starch with iodine in its coil: blue-black in bulk, drawn lighter so the coil still shows

const HALF = 2, CUT = 1.1, PORE = 1.25;   // the film's half-thickness, the plane it is cut at, a pore's radius
const PORES = [[5.6, 0.5], [0.2, 0.7], [-5.4, 0.4]];   // y, z; the cut runs through each, so the passage shows

const NG = 64, NI = 150, NW = 110, TRADERS = 26;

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

function merged(parts) {   // [{ geo, color }] → one geometry with vertex colours
  const pos = [], nor = [], col = [];
  for (const { geo, color } of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position.array, n = g.attributes.normal.array, c = C(color);
    for (let i = 0; i < p.length; i += 3) { pos.push(p[i], p[i + 1], p[i + 2]); nor.push(n[i], n[i + 1], n[i + 2]); col.push(c.r, c.g, c.b); }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return out;
}
const ball = (el, x, y, z, seg) => ({ geo: new THREE.SphereGeometry(RADIUS[el] * FILL, seg, Math.round(seg * 0.75)).translate(x, y, z), color: PAL.atoms[el] });

export function create(_THREE, root, _camera, { params, text } = {}) {
  const P = { ...DEFAULTS, ...params }, TX = text, R = rng(41);
  let time = 0;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), S = V(1, 1, 1), A = V(), B = V(), Z = V();
  const mat = (o = {}) => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, metalness: 0, clearcoat: 0.25, ...o });
  const put = (geo, m, n) => { const x = new THREE.InstancedMesh(geo, m, n); x.frustumCulled = false; root.add(x); return x; };

  /* ---------- the film: cellulose chains that bend round each pore ---------- */
  const film = new THREE.Group(); root.add(film);
  {
    const shades = ['#dccba6', '#cfbb92', '#e5d8ba'].map(C), lining = C('#7d5a34'), list = [];
    for (let n = 0; n < 250; n++) {
      const x = lerp(-HALF + 0.3, HALF - 0.3, (n % 9) / 8) + (R() - 0.5) * 0.3, a = (R() - 0.5) * 1.5 + (n % 2 ? 0 : Math.PI / 2);
      const from = V(0, (R() - 0.5) * 30, CUT - 0.3 - R() * 7), dir = V(0, Math.cos(a), Math.sin(a));
      let run = [];
      const end = () => { if (run.length > 4) list.push([new THREE.TubeGeometry(new THREE.CatmullRomCurve3(run), run.length * 2, 0.27, 7), shades[n % 3]]); run = []; };
      for (let s = -17; s <= 17; s += 0.7) {
        const p = from.clone().addScaledVector(dir, s);
        p.x = x + 0.12 * Math.sin(s * 0.9 + n);
        for (const [py, pz] of PORES) {   // pushed out to the wall; the mouths are a little wider
          const dy = p.y - py, dz = p.z - pz, d = Math.hypot(dy, dz) || 1e-3, need = PORE + 0.27 + 0.35 * (x / HALF) ** 4;
          if (d < need + 0.6) { const to = need + 0.6 * (d / (need + 0.6)) ** 3; p.y = py + (dy / d) * to; p.z = pz + (dz / d) * to; }
        }
        if (p.z > CUT - 0.25 || p.z < -7.5 || Math.abs(p.y) > 15) end(); else run.push(p);
      }
      end();
    }
    // one mesh, each chain its shade, darker where it lines a pore so the passage reads as a hollow
    const geo = merged(list.map(([g]) => ({ geo: g, color: '#ffffff' }))), pos = geo.attributes.position, col = geo.attributes.color, c = new THREE.Color();
    let n = 0;
    for (const [g, shade] of list) for (const stop = n + (g.index ? g.index.count : g.attributes.position.count); n < stop; n++) {
      const d = Math.min(...PORES.map(([py, pz]) => Math.hypot(pos.getY(n) - py, pos.getZ(n) - pz)));
      c.copy(shade).lerp(lining, 0.9 * (1 - smooth(clamp((d - PORE) / 0.9))));
      col.setXYZ(n, c.r, c.g, c.b);
    }
    film.add(new THREE.Mesh(geo, mat({ roughness: 0.65, clearcoat: 0 })));
  }

  /* ---------- starch: one branching molecule, every unit a glucose on a coil ---------- */
  const K = (...pts) => new THREE.CatmullRomCurve3(pts.map((p) => V(...p)));
  const chains = [
    K([-15, -9, -3], [-12, -5.5, -1.5], [-9.5, -2.5, -0.5], [-8.2, 1.5, -1], [-9.5, 5.5, -2], [-12, 9, -3]),
    K([-9.5, -2.5, -0.5], [-6.6, -2.2, 0.6], [-4.2, -0.9, 0.9], [-3.3, 1.1, 0.5], [-4.8, 2.8, -0.2], [-6.6, 3.4, -1]),   // a bend too wide for the pore it leans on
    K([-8.2, 1.5, -1], [-6.9, 4.9, 0.3], [-4.7, 6.8, 0.6], [-3.5, 9, 0], [-4.4, 11.5, -1]),
    K([-12, -5.5, -1.5], [-8.6, -6.3, 0.4], [-5.2, -5.4, 0.8], [-3.5, -6.8, 0.2], [-4.4, -9.4, -0.8], [-6, -12, -1.5]),
    K([-9.5, -2.5, -0.5], [-12, -0.8, 1], [-14, 2, 0.5], [-17, 3.5, -0.5]),
  ];
  const units = [], slots = [], spine = [];
  for (const curve of chains) {
    const L = curve.getLength(), n = Math.floor(L / COIL.rise), F = curve.computeFrenetFrames(n, false);
    for (let i = 0; i < n; i++) {
      const u = i / n, c = curve.getPointAt(u), a = i * COIL.turn, out = F.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(F.binormals[i], Math.sin(a));
      const t = F.tangents[i], round = t.clone().cross(out).normalize();
      // the ring stands on the coil's wall: its chain axis (x) runs round the coil, its plane holds the coil's axis
      const q = new THREE.Quaternion().setFromRotationMatrix(M.clone().makeBasis(round, out, round.clone().cross(out)));
      units.push({ p: c.clone().addScaledVector(out, COIL.r), q, near: null });
      if (i % 5 === 0) spine.push(c);
    }
    for (let s = 1; s < L - 0.6; s += 1.5) { const u = s / L; slots.push({ p: curve.getPointAt(u), t: curve.getTangentAt(u) }); }
  }
  const sugar = (seg) => merged(GLUCOSE.map(([el, x, y, z]) => ball(el, x, y, z, seg)));
  /* The stain replaces a glucose's own colours instead of multiplying them, which would leave its red
   * oxygens brown; a little of the light and dark between atoms stays. */
  const stain = new THREE.InstancedBufferAttribute(new Float32Array(units.length), 1);
  const starchMat = mat({ clearcoat: 0 });
  starchMat.onBeforeCompile = (sh) => {
    sh.uniforms.stainColor = { value: C(STAINED) };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float stain; varying float vStain;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvStain = stain;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 stainColor; varying float vStain;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, stainColor * (0.75 + 0.6 * dot(diffuseColor.rgb, vec3(0.333))), vStain);');
  };
  const starch = put(sugar(6).setAttribute('stain', stain), starchMat, units.length);
  const sway = new THREE.Group(); root.add(sway); sway.add(starch);
  units.forEach((u, i) => { M.compose(u.p, u.q, S); starch.setMatrixAt(i, M); });
  const clearOf = (p, d) => spine.every((q) => q.distanceTo(p) > d);

  /* ---------- what drifts ---------- */
  const home = (side, d) => {
    for (let n = 0; n < 400; n++) { const p = V(side * lerp(HALF + 1, 14, R()), (R() - 0.5) * 20, lerp(-5, 3.2, R())); if (side > 0 || clearOf(p, d)) return p; }
    return V(side * 12, 9, 2);
  };
  const drifter = (i) => ({ f: 0.5 + R() * 0.6, ph: R() * 6.3, axis: V(R() - 0.5, R() - 0.5, R() - 0.5).normalize(), spin: 0.2 + R() * 0.5, pore: PORES[i % PORES.length], off: [(R() - 0.5) * 0.7, (R() - 0.5) * 0.7] });
  const glucose = Array.from({ length: NG }, (_, i) => ({ ...drifter(i), a: home(-1, 1.3), b: home(1) })).sort((p, q) => q.a.x - p.a.x);   // the nearest cross first
  /* Each ion that crosses ends in a slot in the coil; those nearest the film fill first. */
  slots.sort((p, q) => q.p.x - p.p.x);
  const iodine = Array.from({ length: NI }, (_, i) => ({ ...drifter(i + 1), a: home(1), slot: slots[i] || null })).sort((p, q) => p.a.x - q.a.x);
  iodine.forEach((d, i) => { d.slot = slots[i] || null; });
  units.forEach((u) => { let best = 1.6; slots.slice(0, NI).forEach((s, i) => { const d = s.p.distanceTo(u.p); if (d < best) { best = d; u.near = i; } }); });

  const gMesh = put(sugar(12), mat(), NG);
  const iMesh = put(merged(TRIIODIDE.map((x) => ball('I', x, 0, 0, 14))), mat(), NI);
  const wMesh = put(merged([ball('O', 0, 0, 0, 10), ball('H', 0.076, 0.059, 0, 8), ball('H', -0.076, 0.059, 0, 8)]), mat({ transparent: true, opacity: 0.75 }), NW);
  const water = Array.from({ length: NW }, (_, i) => ({ ...drifter(i), side: i % 2 ? 1 : -1, a: home(-1, 0.9), b: home(1), phase: R() }));

  const X = V(1, 0, 0), drift = (d, amp, out) => out.set(Math.sin(time * d.f + d.ph), Math.cos(time * d.f * 0.8 + 2 * d.ph), Math.sin(time * d.f * 0.6 + 3 * d.ph)).multiplyScalar(amp);
  /** Through its pore from a to b as k goes 0 to 1: to the mouth, straight through, and away. */
  const through = (d, a, b, k, out) => {
    const side = Math.sign(b.x - a.x), y = d.pore[0] + d.off[0], z = d.pore[1] + d.off[1];
    if (k < 0.4) return out.copy(a).lerp(Z.set(-side * (HALF + 0.5), y, z), smooth(k / 0.4));
    if (k < 0.6) return out.set(lerp(-side * (HALF + 0.5), side * (HALF + 0.5), (k - 0.4) / 0.2), y, z);
    return out.set(side * (HALF + 0.5), y, z).lerp(b, smooth((k - 0.6) / 0.4));
  };
  const share = (x, rest) => (x + rest > 1e-6 ? clamp(x / (x + rest)) : 0);
  /* The n-th of N has crossed once the share passes n / N; each takes TAKES of them to get through. */
  const TAKES = 5;
  const crossed = (i, N, s) => clamp((s * (N + TAKES) - i) / TAKES);
  let bound = new Float32Array(NI), shown = '';

  function draw() {
    const filled = smooth(clamp(P.filled * 2 - 1)), wet = smooth(clamp(P.wet * 2 - 1));
    const out = share(P.glucoseOut, P.glucoseIn), into = share(P.iodineIn, P.iodineOut);
    sway.rotation.set(0.012 * Math.sin(time * 0.3), 0, 0.012 * Math.sin(time * 0.23));
    starch.visible = filled > 0; starch.material.transparent = filled < 1; starch.material.opacity = filled;
    for (let i = 0; i < NG; i++) {
      const d = glucose[i], k = crossed(i, NG, out), loose = 1 - 0.8 * Math.sin(Math.PI * clamp(k));
      through(d, d.a, d.b, k, A).add(drift(d, 0.45 * loose, B));
      M.compose(A, Q.setFromAxisAngle(d.axis, d.ph + time * d.spin), S.setScalar(filled)); gMesh.setMatrixAt(i, M);
    }
    for (let i = 0; i < NI; i++) {
      const d = iodine[i], k = d.slot ? crossed(i, NI, into) : 0, set = smooth(clamp((k - 0.6) / 0.4)), loose = (1 - set) * (1 - 0.8 * Math.sin(Math.PI * clamp(k)));
      through(d, d.a, d.slot ? d.slot.p : d.a, k, A).add(drift(d, 0.45 * loose, B));
      Q.setFromAxisAngle(d.axis, d.ph + time * d.spin);
      if (d.slot && set > 0) Q.slerp(Q2.setFromUnitVectors(X, d.slot.t), set);
      M.compose(A, Q, S.setScalar(wet)); iMesh.setMatrixAt(i, M);
      bound[i] = set;
    }
    for (let i = 0; i < NW; i++) {
      const d = water[i], trades = i < TRADERS;
      if (trades) {   // both ways at once, at a steady idle pace
        const c = (time * 0.055 + d.phase) % 1, go = clamp(c / 0.35), k = d.side < 0 ? go : 1 - go;
        through(d, d.a, d.b, wet > 0.99 ? k : d.side < 0 ? 0 : 1, A);
      } else A.copy(d.side < 0 ? d.a : d.b);
      A.add(drift(d, 0.4, B));
      const inBag = A.x < 0;
      const fade = trades && wet > 0.99 ? smooth(clamp(Math.min(((time * 0.055 + d.phase) % 1) / 0.04, (1 - ((time * 0.055 + d.phase) % 1)) / 0.04))) : 1;
      M.compose(A, Q.setFromAxisAngle(d.axis, d.ph + time * d.spin), S.setScalar(fade * (inBag ? filled : wet))); wMesh.setMatrixAt(i, M);
    }
    for (const m of [gMesh, iMesh, wMesh]) m.instanceMatrix.needsUpdate = true;
    const key = bound.join();
    if (key !== shown) {
      shown = key;
      units.forEach((u, i) => { stain.array[i] = u.near == null ? 0 : bound[u.near]; });
      stain.needsUpdate = true;
    }
    S.setScalar(1);
  }

  /* ---------- anchors, library, pick, cues ---------- */
  const at = (mesh, i) => { mesh.getMatrixAt(i, M); return root.localToWorld(V().setFromMatrixPosition(M)); };
  const w = (v) => root.localToWorld(v);
  const isWet = () => P.wet > 0.9, full = () => P.filled > 0.9, soaked = () => bound[0] > 0.9 && bound[6] > 0.9;
  const shownGlucose = () => { for (let i = 0; i < NG; i++) { const k = crossed(i, NG, share(P.glucoseOut, P.glucoseIn)); if (k < 1) return i; } return 0; };
  const anchors = {
    bagSide: () => w(V(-9.5, 9.2, 0)),
    bathSide: () => (isWet() ? w(V(8.5, 9.2, 0)) : null),
    membrane: () => w(V(0, 9.4, CUT)),
    pore: () => w(V(0, PORES[1][0], PORES[1][1])),
    starch: () => (full() && !soaked() ? w(units[Math.floor(chains[0].getLength() / COIL.rise * 0.52)].p.clone()) : null),
    complex: () => (soaked() ? w(slots[3].p.clone()) : null),
    glucose: () => (full() ? at(gMesh, P.soak > 0 ? Math.max(0, shownGlucose() - 3) : 9) : null),
    iodine: () => (isWet() ? at(iMesh, NI - 30) : null),
    water: () => (full() && !isWet() ? at(wMesh, TRADERS + 2) : null),
  };
  const library = {};
  for (const k of new Set([...Object.keys(TX.labels), ...Object.keys(TX.info)])) library[k] = { ...(TX.labels[k] || {}), title: TX.info[k]?.title, card: TX.info[k]?.text };
  const pick = [
    { root: gMesh, priority: 3, name: 'glucose' }, { root: iMesh, priority: 3, name: 'iodine' }, { root: wMesh, priority: 2, name: 'water' },
    { root: starch, priority: 1, name: () => (soaked() ? 'complex' : 'starch') }, { root: film, priority: 0, name: 'membrane' },
  ];
  const CUES = [[0, 'glucose', 'glucose'], [0.34, 'iodine', 'iodine'], [0.66, 'starch', 'complex'], [1, 'after', 'starch']].map(([t, k, mark]) => [t, { text: TX.cues[k], mark }]);
  const say = (k, mark = null) => ({ text: TX.cues[k], mark });

  const listeners = { frame: [] };
  draw();
  return {
    set(next) { Object.assign(P, next); draw(); return this; },
    step(dt) { time += dt; draw(); for (const fn of listeners.frame) fn(P, dt); },
    state: () => ({ params: { ...P }, time, glucoseOut: share(P.glucoseOut, P.glucoseIn), iodineIn: share(P.iodineIn, P.iodineOut) }),
    on(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); return () => { const l = listeners[ev], i = l.indexOf(fn); if (i >= 0) l.splice(i, 1); }; },
    anchors, library, pick, views, view: 'pores',
    cue: () => (!full() ? say('empty', 'pore') : P.soak > 0 ? cueAt(CUES, P.soak) : isWet() ? say('meet', 'iodine') : P.iodineOut > 0 ? say('waiting', 'membrane') : say('inside', 'starch')),
  };
}
