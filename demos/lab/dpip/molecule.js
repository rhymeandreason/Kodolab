/* Molecule scale (1 unit = 1 Å): why the blue goes. A patch of thylakoid membrane, stroma side up and
 * lumen below, with one photosystem II in it, plastoquinone in the bilayer, and DPIP in the buffer
 * above. Isolated chloroplasts have lost their envelopes, so the thylakoid's stroma face is the face
 * the buffer, and the DPIP in it, touches.
 *
 * LITERAL IN STRUCTURE. PSII is 5XNL (pea PSII–LHCII), as baked by proteins/photosystems/tools/prep.js
 * in OPM's membrane frame. One monomer of the dimer is drawn: every chain nearer this monomer's D1 than
 * the other's, minus antennas farther than NEAR Å from its reaction centre, plus the rest of any LHCII
 * trimer a near antenna belongs to (that keeps CP29, CP26 and the S trimer, and drops the M trimer and
 * CP24). Ribbons coloured by role, one build per contiguous run of a chain (ribbon.js: never slice by
 * secondary structure). Cofactors are bonded components of the cofactor bake, owned by the nearest
 * chain: P680 is the D1/D2 chlorophyll pair with the closest Mg, pheophytin D1 the one D1 holds, QA the
 * quinone D2 holds and QB the one D1 holds, the Mn₄CaO₅ the metal component with Mn. Heavy atoms only,
 * as deposited. The free plastoquinones are rigid copies of QA's deposited conformer; the two H a PQH₂
 * gains are placed at C–O–H 109° in the ring plane.
 *
 * DPIP is built here from idealized geometry (regular 1.39 Å rings, measured C=O, C–O, C=N, C–N, C–Cl,
 * C–H lengths; C–N=C 121°, C–N(H)–C 128°; ring twists schematic). Oxidized at pH 7 it is the
 * phenolate anion of the quinone-imine (pKa ≈ 5.9), drawn as one Kekulé form: C=O on the dichloro
 * ring, C=N, O⁻ on the other ring. Reduced it has gained 2 e⁻ + 2 H⁺: H on N and on the far O, the
 * dichloro ring aromatic with its O⁻ (2,6-dichlorophenols are the acidic end, pKa near 7, so at pH 7
 * this leuco anion and neutral DPIPH₂ are both present; the anion keeps the charge count honest).
 * makeDpip() asserts every atom's valence and the charge and H count of both forms. DPIP is drawn
 * about a thousand times denser than the 25 µM in a cuvette, so there are enough to count.
 *
 * WHERE DPIP TAKES ELECTRONS is not pinned down: it accepts from the chain after PSII, around the
 * plastoquinone pool and cytochrome b6f. Here a PQH₂ in the pool hands 2 e⁻ + 2 H⁺ to a DPIP that has
 * come to the membrane surface; no docking site is claimed.
 *
 * SCHEMATIC IN TIME. While Z.lit with live chloroplasts in, a photon every PH seconds of wall clock:
 * antenna → reaction centre → e⁻ along pheophytin, QA, Fe, QB; the Mn cluster refills P680 and every
 * PER_O2 photons splits 2 H₂O into O₂ and 4 H⁺ in the lumen; every 2 electrons QB leaves as PQH₂ for
 * the pool. A steady state, so a loop is honest. What Z carries is Z's: the share of DPIP drawn blue is
 * round(Z.ox × shown). When Z.ox falls past the next whole molecule a PQH₂ delivers to a blue one;
 * a gap of three or more, or any gap with the chain idle, is closed at once (molecules diffusing in
 * and out of a 15 nm window). Unlit, boiled, or no thylakoids: no photons, no electrons. DPIP keeps
 * its thermal drift in every condition, since diffusion does not need light.
 *
 * palette.js is a classic script on the page (MolPalette); ribbon.js is loaded here if the page has not.
 */
import * as THREE from 'three';
import { LIGHT } from '../core/three-compat.js';
import { clamp, smooth } from '../core/math.js';
import { T as TEXT, fmt } from '../text.js';
import { loadClassic } from '../kit.js';
import { COLORS, CONTROLS, NM, PREP, STEP_IDS, joinList } from './model.js';

const PAL = globalThis.MolPalette;
const DATA = new URL('../../proteins/photosystems/data/photosystems-5XNL.json', import.meta.url);
const COF = new URL('../../proteins/photosystems/data/photosystems-5XNL-cofactors.json', import.meta.url);

const NEAR = 80;                // Å from the reaction centre an antenna may sit (CP24 is 81)
const TRIMER = 38;              // Å between centroids of two subunits of one LHCII trimer
const THETA = (170 * Math.PI) / 180;   // turn about the membrane normal: the free membrane faces left, the dimer face away
const SCALE = 1.9;              // lib/molecules.js's display scale: atoms take PAL.radii / SCALE
const BALL = 0.9, STICK = 0.13, HEAD = 7.5, TAIL = 0.55;
const PIG = 0.8;                // pigments a little smaller than the house ball: they are many, and the story runs through them
const DPIP_BIG = 1.25;          // DPIP enlarged so a molecule reads from across the patch
const DP_TINT = 0.6;            // how far oxidized DPIP's carbons go toward DPIP blue: short of nitrogen's blue, so N still reads
const N_DPIP = 14, N_PQ = 5, N_SOLV = 70;   // the buffer's water drawn sparse, far below liquid density
const PH = 1.4;                 // s between photons
const PER_O2 = 4;               // photons (electrons) per O₂
const PER_PQ = 2;               // electrons per PQH₂
const PATCH = [-150, 165, -85, 115];   // membrane extent: x from, x to, z from, z to
const HEAD_GAP = 8.5, HEAD_R = 2.1;
const STROMA = [30, 68];        // Å above the bilayer middle where DPIP wanders
const BEAM = '#ff8f1f';         // 605 nm light, as near as sRGB gets
const D2R = Math.PI / 180;

const C = (hex) => new THREE.Color(hex).convertSRGBToLinear();
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const Y = V(0, 1, 0);
const ramp = (x, a, b) => smooth(clamp((x - a) / (b - a)));
const mixHex = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();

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

/* DPIP's two forms on one atom list (indices in the comments), centred on the oxidized heavy atoms.
   H23 (on N) and H24 (on O18) exist only in the reduced form. Orders are [oxidized, reduced]. */
function makeDpip() {
  const r = 1.39;
  const el = ['C', 'C', 'C', 'C', 'C', 'C', 'O', 'Cl', 'Cl', 'H', 'H', 'N', 'C', 'C', 'C', 'C', 'C', 'C', 'O', 'H', 'H', 'H', 'H', 'H', 'H'];
  const bonds = [
    [0, 1, 1, 2], [1, 2, 2, 1], [2, 3, 1, 2], [3, 4, 1, 1], [4, 5, 2, 2], [5, 0, 1, 1],   // dichloro ring: quinoid → aromatic
    [0, 6, 2, 1], [1, 7, 1, 1], [5, 8, 1, 1], [2, 9, 1, 1], [4, 10, 1, 1],              // C1=O → C1–O⁻
    [3, 11, 2, 1], [11, 12, 1, 1],                                                       // C4=N → C4–N
    [12, 13, 2, 2], [13, 14, 1, 1], [14, 15, 2, 2], [15, 16, 1, 1], [16, 17, 2, 2], [17, 12, 1, 1],
    [15, 18, 1, 1], [13, 19, 1, 1], [14, 20, 1, 1], [16, 21, 1, 1], [17, 22, 1, 1],
    [11, 23, 0, 1], [18, 24, 0, 1],                                                      // the two H gained
  ];
  const ringB = new Set([12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 24]);
  const form = (ox) => {
    const dCO = ox ? 1.23 : 1.31, dCN = ox ? 1.29 : 1.40, ang = (ox ? 121 : 128) * D2R, tw = (ox ? 28 : 42) * D2R, dO4 = ox ? 1.28 : 1.37;
    const P = [];
    const A = [180, 120, 60, 0, -60, -120].map((a) => V(r * Math.cos(a * D2R), r * Math.sin(a * D2R), 0));
    P.push(...A);
    const rad = (k, d) => A[k].clone().normalize().multiplyScalar(r + d);
    P[6] = rad(0, dCO); P[7] = rad(1, 1.73); P[8] = rad(5, 1.73); P[9] = rad(2, 1.08); P[10] = rad(4, 1.08);
    const N = V(r + dCN, 0, 0);
    P[11] = N;
    const u = V(Math.cos(Math.PI - ang), Math.sin(Math.PI - ang), 0);
    const C1b = N.clone().addScaledVector(u, 1.40), Cb = C1b.clone().addScaledVector(u, r);
    const w = V(-u.y, u.x, 0).multiplyScalar(Math.cos(tw)).add(V(0, 0, Math.sin(tw)));
    const vB = (phi, rr) => Cb.clone().addScaledVector(u, rr * Math.cos(phi * D2R)).addScaledVector(w, rr * Math.sin(phi * D2R));
    [180, 120, 60, 0, -60, -120].forEach((phi, k) => { P[12 + k] = vB(phi, r); });
    P[18] = vB(0, r + dO4);
    P[19] = vB(120, r + 1.08); P[20] = vB(60, r + 1.08); P[21] = vB(-60, r + 1.08); P[22] = vB(-120, r + 1.08);
    const bis = P[3].clone().sub(N).normalize().add(C1b.clone().sub(N).normalize()).normalize().negate();
    P[23] = N.clone().addScaledVector(bis, 1.01);
    P[24] = P[18].clone().addScaledVector(u, 0.97 * Math.cos(71 * D2R)).addScaledVector(w, 0.97 * Math.sin(71 * D2R));
    const nA = V(0, 0, 1), nB = V().crossVectors(u, w).normalize();
    return { P, norm: bonds.map(([a, b]) => (ringB.has(a) || ringB.has(b)) && !(a === 11 && b === 12) ? nB : nA) };
  };
  const ox = form(true), red = form(false);
  const c = V();
  let nh = 0;
  ox.P.forEach((p, i) => { if (el[i] !== 'H') { c.add(p); nh++; } });
  c.divideScalar(nh);
  ox.P.forEach((p) => p.sub(c)); red.P.forEach((p) => p.sub(c));

  /* the chemistry this draws: valence, charge, the two H, bond lengths */
  const VAL = { C: 4, N: 3, Cl: 1, H: 1 };
  for (const [k, f] of [[2, ox], [3, red]]) {
    const sum = el.map(() => 0);
    bonds.forEach((b) => { sum[b[0]] += b[k]; sum[b[1]] += b[k]; });
    let minus = 0, hs = 0;
    el.forEach((e, i) => {
      if (e === 'H') { if (sum[i]) hs++; console.assert(sum[i] <= 1, 'dpip: H with two bonds'); return; }
      if (e === 'O') { console.assert(sum[i] === 1 || sum[i] === 2, 'dpip: O valence'); if (sum[i] === 1) minus++; return; }
      console.assert(sum[i] === VAL[e], `dpip: ${e}${i} valence ${sum[i]}`);
    });
    console.assert(minus === 1, 'dpip: not a monoanion');
    f.minus = minus; f.H = hs;
    bonds.forEach((b) => { if (!b[k]) return; const d = f.P[b[0]].distanceTo(f.P[b[1]]); console.assert(d > 0.9 && d < 1.8, `dpip: bond ${b[0]}-${b[1]} is ${d.toFixed(2)} Å`); });
  }
  console.assert(red.H - ox.H === 2, 'dpip: reduction must add two H');
  const heavy = el.filter((e) => e !== 'H');
  return { el, bonds, ox, red, counts: { C: heavy.filter((e) => e === 'C').length, Cl: heavy.filter((e) => e === 'Cl').length, Hox: ox.H, Hred: red.H } };
}

/* A soft glowing ball: alpha falls off toward the rim, so it reads as light on a pale background
   where additive blending would vanish. Per-instance colour; strength rides the instance scale. */
function glowMaterial(opacity, pow = 1.6, tint = new THREE.Color(1, 1, 1)) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false,
    uniforms: { uOpacity: { value: opacity }, uPow: { value: pow }, uTint: { value: tint } },
    vertexShader: `
      uniform vec3 uTint;
      varying vec3 vN; varying vec3 vV; varying vec3 vC;
      void main() {
        mat4 im = mat4(1.0);
        #ifdef USE_INSTANCING
          im = instanceMatrix;
        #endif
        vec4 mv = modelViewMatrix * im * vec4(position, 1.0);
        vN = normalize(normalMatrix * mat3(im) * normal);
        vV = normalize(-mv.xyz);
        vC = uTint;
        #ifdef USE_INSTANCING_COLOR
          vC *= instanceColor;
        #endif
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float uOpacity; uniform float uPow;
      varying vec3 vN; varying vec3 vV; varying vec3 vC;
      void main() {
        float f = max(dot(normalize(vN), normalize(vV)), 0.0);
        gl_FragColor = vec4(vC, uOpacity * pow(f, uPow));
        #include <colorspace_fragment>
      }`,
  });
}

export function createMolecule(env) {
  const TX = TEXT.levels.mol, L = TX.labels, I = TX.info, CU = TX.cues;
  const scene = new THREE.Scene();
  scene.environment = env;
  scene.add(new THREE.HemisphereLight(0xffffff, 0xe2e3ee, 0.8 * LIGHT));
  const key = new THREE.DirectionalLight(0xffffff, 0.95 * LIGHT);
  key.position.set(-50, 110, 80);
  scene.add(key);
  const back = new THREE.DirectionalLight(0xf2f4ff, 0.3 * LIGHT);
  back.position.set(60, -40, -80);
  scene.add(back);

  const PHO = PAL.photosynthesis, RESP = PAL.respiration;
  const tmp = V(), tmp2 = V(), tmp3 = V(), tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), ID = new THREE.Quaternion();
  const zeroM = new THREE.Matrix4().makeScale(0, 0, 0);
  const col = new THREE.Color();
  const elCol = (el) => C(PAL.atoms[el] != null ? PAL.atoms[el] : PAL.atoms.C);
  const METAL_R = { Mn: 1.0, Ca: 1.05, Fe: 0.95, Mg: 0.8 };
  const ballR = (el) => METAL_R[el] || BALL * (PAL.radii[el] || PAL.radii.C) / SCALE;
  const COL = {
    dpip: C(COLORS.dpip), carbon: elCol('C'), chl: C(PHO.chlorophyll), car: C(PHO.carotenoid),
    pheo: C(PHO.chlorophyll).lerp(elCol('C'), 0.5), pq: C(PHO.plastoquinone), e: C(RESP.electron),
    photon: C(PHO.photon), proton: C(PHO.proton), beam: C(BEAM),
  };

  /* A stick from A to B; half of one from A to the middle (each half in its own atom's colour). */
  const sD = V(), sM = V(), sH = V(), sS = V(), sQ = new THREE.Quaternion();
  function seg(A, B, r, out) {
    sD.subVectors(B, A);
    const len = sD.length();
    sQ.setFromUnitVectors(Y, len > 1e-6 ? sD.divideScalar(len) : Y);
    return out.compose(sM.addVectors(A, B).multiplyScalar(0.5), sQ, sS.set(r, len, r));
  }
  const halfStick = (A, B, r, out) => seg(A, sH.addVectors(A, B).multiplyScalar(0.5), r, out);
  const sphereGeo = (w, h) => new THREE.SphereGeometry(1, w, h);
  const cylGeo = () => new THREE.CylinderGeometry(1, 1, 1, 7, 1, true);
  const inst = (geo, mat, n, group) => {
    const m = new THREE.InstancedMesh(geo, mat, Math.max(1, n));
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < m.count; i++) { m.setMatrixAt(i, zeroM); m.setColorAt(i, col.setRGB(1, 1, 1)); }
    if (group) group.add(m);
    return m;
  };

  const root = new THREE.Group();
  scene.add(root);
  const memRoot = new THREE.Group();          // membrane, PSII, plastoquinone: arrives with the drops
  root.add(memRoot);
  const protGroup = new THREE.Group(), boilGroup = new THREE.Group(), pigGroup = new THREE.Group(), oecGroup = new THREE.Group();
  const qbGroup = new THREE.Group(), poolGroup = new THREE.Group(), lipidGroup = new THREE.Group(), waterGroup = new THREE.Group();
  memRoot.add(lipidGroup, protGroup, boilGroup, pigGroup, oecGroup, qbGroup, poolGroup, waterGroup);
  const dpipGroup = new THREE.Group(), fxGroup = new THREE.Group(), o2Group = new THREE.Group(), hGroup = new THREE.Group();
  root.add(dpipGroup, fxGroup);
  memRoot.add(o2Group, hGroup);

  const ballMat = new THREE.MeshStandardMaterial({ roughness: 0.45 });
  const stickMat = new THREE.MeshStandardMaterial({ roughness: 0.5 });
  const metalMat = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.25 });
  const qbBallMat = new THREE.MeshStandardMaterial({ roughness: 0.45, transparent: true });
  const qbStickMat = new THREE.MeshStandardMaterial({ roughness: 0.5, transparent: true });

  /* ======================= state ======================= */
  const S = {
    ready: false, pres: 0, boil: 0, qbVis: 1, active: false, ph: PH * 0.6, sState: 0, qbE: 0, lastT: null, time: 0,
    nVis: 0, blueN: 0, clearN: 0, read: 0,
    rc: V(), pheo: V(), qa: V(), fe: V(), qb: V(), oec: V(), half: 14.5, ant: [], chlAll: [], hops: new Map(),
    counts: null, psiiTop: V(), antAnchor: V(), lumenAnchor: V(-70, -58, 10), stromaAnchor: V(-70, 52, 10),
  };
  const fx = [];

  /* ======================= membrane ======================= */
  const headMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(PAL.atoms.H).lerp(new THREE.Color(PAL.ss.C), 0.2).lerp(new THREE.Color(1, 1, 1), 0.6).convertSRGBToLinear(),
    roughness: 0.9, transparent: true, depthWrite: false,
  });
  const coreMat = new THREE.MeshBasicMaterial({ color: C(0xe9dcb8), transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
  const PX = (PATCH[0] + PATCH[1]) / 2, PZ = (PATCH[2] + PATCH[3]) / 2, PW = (PATCH[1] - PATCH[0]) / 2, PD = (PATCH[3] - PATCH[2]) / 2;
  function buildMembrane(caW) {
    const R = rng(4171), hp = [];
    const grid = new Map(), cell = 4;
    const gk = (x, z) => `${Math.floor(x / cell)},${Math.floor(z / cell)}`;
    for (const side of [1, -1]) {
      const yH = side * (S.half + HEAD_R * 0.9);
      grid.clear();
      for (const p of caW) if (Math.abs(p.y - yH) < 11) { const k = gk(p.x, p.z); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(p); }
      const near = (x, z) => {
        const i0 = Math.floor(x / cell), j0 = Math.floor(z / cell);
        for (let i = i0 - 2; i <= i0 + 2; i++) for (let j = j0 - 2; j <= j0 + 2; j++) {
          const l = grid.get(`${i},${j}`);
          if (l) for (const p of l) if ((p.x - x) ** 2 + (p.z - z) ** 2 < 42) return true;
        }
        return false;
      };
      for (let k = 0, gz = PATCH[2]; gz <= PATCH[3]; gz += HEAD_GAP * 0.866, k++) {
        for (let gx = PATCH[0]; gx <= PATCH[1]; gx += HEAD_GAP) {
          const x = gx + (k % 2) * HEAD_GAP / 2 + (R() - 0.5) * 2.5, z = gz + (R() - 0.5) * 2.5;
          const e = Math.max(Math.abs(x - PX) / PW, Math.abs(z - PZ) / PD);
          if (e > 1 || near(x, z)) continue;
          const s = 1 - ramp(e, 0.72, 1) * 0.85;
          hp.push({ p: V(x, yH + (R() - 0.5) * 1.2, z), s });
        }
      }
    }
    const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(HEAD_R, 8, 6), headMat, hp.length);
    hp.forEach((h, i) => heads.setMatrixAt(i, tmpM.compose(h.p, ID, tmp.set(h.s, h.s * 0.6, h.s))));
    lipidGroup.add(heads);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(PW * 1.9, S.half * 2, PD * 1.9), coreMat);
    slab.position.set(PX, 0, PZ);
    slab.renderOrder = -1;
    lipidGroup.add(slab);
  }

  /* ======================= PSII ======================= */
  const ROLE = {
    core: PHO.psii, antenna: PHO.antenna,
    extrinsic: mixHex(PHO.psii, 0xffffff, 0.45), small: mixHex(PHO.psii, 0xd8d8d8, 0.7),
  };
  const ribMats = {}, boilMats = {};
  for (const k in ROLE) {
    ribMats[k] = new THREE.MeshStandardMaterial({ color: C(ROLE[k]), roughness: 0.55, transparent: true, opacity: 0.42, depthWrite: false });
    boilMats[k] = new THREE.MeshStandardMaterial({ color: C(ROLE[k]).lerp(C(0x9a9a92), 0.7), roughness: 0.7, transparent: true, opacity: 0, depthWrite: false });
  }
  const ribBase = { core: 0.42, antenna: 0.34, extrinsic: 0.4, small: 0.3 };
  const P = { chains: [], oecAtoms: [], qbAtoms: null, pq: null };

  function build([b, c]) {
    const meta = b.meta, mid = meta.membrane.mid, up = meta.lumen === '+z' ? -1 : 1;
    S.half = meta.membrane.half;
    const cen = (id) => { const CA = b.chains[id].CA, m = [0, 0, 0]; CA.forEach((p) => { m[0] += p[0]; m[1] += p[1]; m[2] += p[2]; }); return m.map((x) => x / CA.length); };
    const d2 = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
    const info = Object.fromEntries(meta.chains.map((x) => [x.chain, Object.assign({ c: cen(x.chain) }, x)]));
    const d1s = meta.chains.filter((x) => /PROTEIN D1$/.test(x.name)), d2s = meta.chains.filter((x) => /D2 PROTEIN$/.test(x.name));
    const D1 = info[d1s[0].chain], D1b = info[d1s[1].chain];
    const D2 = Object.values(info).filter((x) => /D2 PROTEIN$/.test(x.name)).sort((p, q) => d2(p.c, D1.c) - d2(q.c, D1.c))[0];
    const rc = [(D1.c[0] + D2.c[0]) / 2, (D1.c[1] + D2.c[1]) / 2];
    const mine = Object.values(info).filter((x) => d2(x.c, D1.c) < d2(x.c, D1b.c));
    const near = mine.filter((x) => x.role === 'antenna' && d2(x.c, rc) < NEAR);
    const keep = new Set(mine.filter((x) => x.role !== 'antenna').map((x) => x.chain));
    for (const a of near) {
      keep.add(a.chain);
      for (const x of mine) if (x.role === 'antenna' && x.name === a.name && Math.hypot(...[0, 1, 2].map((k) => x.c[k] - a.c[k])) < TRIMER) keep.add(x.chain);
    }
    console.assert(d2s.length === 2 && keep.has(D2.chain), 'dpip molecule: no D2 beside D1');

    const cs = Math.cos(THETA), sn = Math.sin(THETA);
    const toW = (x, y, z) => {
      const X = x - rc[0], Yw = up * (z - mid), Zb = -up * (y - rc[1]);
      return V(X * cs + Zb * sn, Yw, -X * sn + Zb * cs);
    };

    /* ribbons: one build per contiguous run */
    const caW = [];
    let nRes = 0;
    for (const id of keep) {
      const ch = b.chains[id], role = info[id].role;
      const CA = ch.CA.map((p) => toW(p[0], p[1], p[2]));
      const ss = ch.ss.split('');
      caW.push(...CA);
      nRes += CA.length;
      const runs = [];
      let a = 0;
      for (let i = 1; i <= CA.length; i++) {
        const gap = i === CA.length || (ch.nums && ch.nums[i] - ch.nums[i - 1] > 1 && CA[i].distanceTo(CA[i - 1]) > 4.3);
        if (gap) { if (i - a >= 3) runs.push([a, i]); a = i; }
      }
      for (const [s0, s1] of runs) {
        const m = new THREE.Mesh(RibbonLib.build(THREE, CA.slice(s0, s1), ss.slice(s0, s1), { sub: 4 }), ribMats[role]);
        m.raycast = () => {};
        protGroup.add(m);
      }
      P.chains.push({ id, role, name: info[id].name, CA, runs, oec: /OXYGEN-EVOLVING/.test(info[id].name) });
    }
    S.counts = { chains: keep.size, core: [...keep].filter((id) => info[id].role !== 'antenna').length, residues: nRes };

    /* the top of the protein over the reaction centre, for the PSII tag */
    let best = -Infinity;
    for (const p of caW) { const s = p.y - 0.08 * Math.hypot(p.x, p.z); if (s > best) { best = s; S.psiiTop.copy(p); } }

    buildMembrane(caW);
    /* hover hits a coarse ball per third residue, not the ribbons' triangles */
    const pick = caW.filter((_, i) => i % 3 === 0);
    const proxy = new THREE.InstancedMesh(sphereGeo(6, 4), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), pick.length);
    pick.forEach((p, i) => proxy.setMatrixAt(i, tmpM.compose(p, ID, tmp.setScalar(4.2))));
    proxy.computeBoundingSphere();
    protGroup.add(proxy);
    P.proxy = proxy;

    /* cofactors: bonded components, owned by the nearest Cα */
    const n = c.el.length, par = new Int32Array(n).map((_, i) => i);
    const find = (i) => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; };
    const nbrs = Array.from({ length: n }, () => []);
    for (let k = 0; k < c.bonds.length; k += 2) {
      const i = c.bonds[k], j = c.bonds[k + 1];
      nbrs[i].push(j); nbrs[j].push(i);
      const r1 = find(i), r2 = find(j);
      if (r1 !== r2) par[r1] = r2;
    }
    const comps = new Map();
    for (let i = 0; i < n; i++) { const r = find(i); if (!comps.has(r)) comps.set(r, []); comps.get(r).push(i); }
    const allCA = [];
    for (const id of b.order) for (const p of b.chains[id].CA) allCA.push({ id, p });
    const cls = (i) => c.classes[c.cls[i]];
    const mols = [];
    for (const atoms of comps.values()) {
      const m = [0, 1, 2].map((k) => atoms.reduce((s, i) => s + c.xyz[3 * i + k], 0) / atoms.length);
      let bd = Infinity, owner = null;
      for (const { id, p } of allCA) { const d = (p[0] - m[0]) ** 2 + (p[1] - m[1]) ** 2 + (p[2] - m[2]) ** 2; if (d < bd) { bd = d; owner = id; } }
      if (!keep.has(owner)) continue;
      const pos = atoms.map((i) => toW(c.xyz[3 * i], c.xyz[3 * i + 1], c.xyz[3 * i + 2]));
      mols.push({ cls: cls(atoms[0]), owner, atoms, pos, el: atoms.map((i) => c.el[i]) });
    }
    const isD1 = (m) => m.owner === D1.chain, isD2 = (m) => m.owner === D2.chain;
    const chl = mols.filter((m) => m.cls === 'chlorophyll');
    chl.forEach((m) => { m.mg = m.pos[m.el.indexOf('Mg')]; });
    const rcChl = chl.filter((m) => isD1(m) || isD2(m));
    let pair = null, pd = Infinity;
    for (const a of rcChl) for (const q of rcChl) if (a !== q && isD1(a) !== isD1(q)) { const d = a.mg.distanceTo(q.mg); if (d < pd) { pd = d; pair = [a, q]; } }
    S.rc.addVectors(pair[0].mg, pair[1].mg).multiplyScalar(0.5);
    const pheo = mols.find((m) => m.cls === 'pheophytin' && isD1(m));
    const nCentre = (m) => m.pos.filter((_, k) => m.el[k] === 'N').reduce((s, p) => s.add(p), V()).divideScalar(4);
    S.pheo.copy(nCentre(pheo));
    const oMid = (m) => { const o = m.pos.filter((_, k) => m.el[k] === 'O'); return o.reduce((s, p) => s.add(p), V()).divideScalar(o.length); };
    const qa = mols.find((m) => m.cls === 'quinone' && isD2(m)), qb = mols.find((m) => m.cls === 'quinone' && isD1(m));
    S.qa.copy(oMid(qa)); S.qb.copy(oMid(qb));
    const oec = mols.find((m) => m.cls === 'metal' && m.el.includes('Mn'));
    const fe = mols.find((m) => m.cls === 'metal' && m.el.includes('Fe'));
    S.fe.copy(fe.pos[fe.el.indexOf('Fe')]);
    S.oec.copy(oec.pos.reduce((s, p) => s.add(p), V()).divideScalar(oec.pos.length));
    const roleOf = (id) => info[id].role;
    S.ant = chl.filter((m) => roleOf(m.owner) === 'antenna' || (roleOf(m.owner) === 'core' && !isD1(m) && !isD2(m))).map((m) => m.mg);
    S.chlAll = chl.map((m) => m.mg);
    const nCar = mols.filter((m) => m.cls === 'carotenoid').length;
    S.counts.chl = chl.length; S.counts.car = nCar; S.counts.antChl = S.ant.length;
    S.counts.mn = oec.el.filter((e) => e === 'Mn').length; S.counts.ca = oec.el.filter((e) => e === 'Ca').length; S.counts.o = oec.el.filter((e) => e === 'O').length;
    console.assert(S.counts.mn === 4 && S.counts.ca === 1 && S.counts.o === 5, 'dpip molecule: the Mn cluster is not Mn4CaO5');
    let fa = -Infinity;
    for (const p of S.ant) { const s = p.z + 0.4 * p.y + 0.3 * p.x; if (s > fa) { fa = s; S.antAnchor.copy(p); } }

    /* static pigments and cofactors: chlorophyll, carotenoid, pheophytin, QA, Fe */
    const statSets = mols.filter((m) => m !== qb && m !== oec && m.cls !== 'heme');
    const sa = [], sb = [];
    for (const m of statSets) {
      const base = sa.length;
      const loc = new Map(m.atoms.map((g, k) => [g, k]));
      const tint = m.cls === 'chlorophyll' ? COL.chl : m.cls === 'carotenoid' ? COL.car : m.cls === 'pheophytin' ? COL.pheo : m.cls === 'quinone' ? COL.pq : COL.carbon;
      const tail = (k) => m.mg && m.pos[k].distanceTo(m.mg) > HEAD;
      const w0 = m.cls === 'carotenoid' ? 0.75 : 1;
      m.pos.forEach((p, k) => sa.push({ p, el: m.el[k], w: tail(k) ? TAIL : w0, tint }));
      for (const [g, k] of loc) for (const j of nbrs[g]) {
        if (j <= g || !loc.has(j)) continue;
        const kj = loc.get(j);
        sb.push({ a: base + k, b: base + kj, w: tail(k) && tail(kj) ? TAIL : w0 });
      }
    }
    const atomCol = (a) => (a.el === 'C' ? a.tint : elCol(a.el));
    const sBalls = new THREE.InstancedMesh(sphereGeo(7, 5), ballMat, sa.length);
    sa.forEach((a, i) => { sBalls.setMatrixAt(i, tmpM.compose(a.p, ID, tmp.setScalar(ballR(a.el) * a.w * PIG))); sBalls.setColorAt(i, atomCol(a)); });
    const sSticks = new THREE.InstancedMesh(cylGeo(), stickMat, sb.length * 2);
    sb.forEach((s, i) => {
      const A = sa[s.a], B = sa[s.b], r = STICK * s.w;
      sSticks.setMatrixAt(2 * i, halfStick(A.p, B.p, r, tmpM)); sSticks.setColorAt(2 * i, atomCol(A));
      sSticks.setMatrixAt(2 * i + 1, halfStick(B.p, A.p, r, tmpM)); sSticks.setColorAt(2 * i + 1, atomCol(B));
    });
    pigGroup.add(sBalls, sSticks);

    /* QB: the deposited occupant of the site, faded while a PQH₂ leaves and the next binds */
    const qbBalls = new THREE.InstancedMesh(sphereGeo(10, 8), qbBallMat, qb.pos.length);
    qb.pos.forEach((p, k) => { qbBalls.setMatrixAt(k, tmpM.compose(p, ID, tmp.setScalar(ballR(qb.el[k])))); qbBalls.setColorAt(k, qb.el[k] === 'C' ? COL.pq : elCol(qb.el[k])); });
    const qloc = new Map(qb.atoms.map((g, k) => [g, k])), qbb = [];
    for (const [g, k] of qloc) for (const j of nbrs[g]) if (j > g && qloc.has(j)) qbb.push([k, qloc.get(j)]);
    const qbSticks = new THREE.InstancedMesh(cylGeo(), qbStickMat, qbb.length * 2);
    qbb.forEach(([a, bb], i) => {
      qbSticks.setMatrixAt(2 * i, halfStick(qb.pos[a], qb.pos[bb], STICK, tmpM)); qbSticks.setColorAt(2 * i, qb.el[a] === 'C' ? COL.pq : elCol(qb.el[a]));
      qbSticks.setMatrixAt(2 * i + 1, halfStick(qb.pos[bb], qb.pos[a], STICK, tmpM)); qbSticks.setColorAt(2 * i + 1, qb.el[bb] === 'C' ? COL.pq : elCol(qb.el[bb]));
    });
    qbGroup.add(qbBalls, qbSticks);

    /* the Mn cluster: its own atoms, since boiling scatters them */
    P.oecAtoms = oec.pos.map((p, k) => ({ el: oec.el[k], rest: p.clone(), now: p.clone(), loose: V() }));
    const R = rng(77);
    P.oecAtoms.forEach((a) => a.loose.set((R() - 0.5) * 22, -10 - R() * 18, (R() - 0.5) * 22).add(a.rest));
    const oloc = new Map(oec.atoms.map((g, k) => [g, k]));
    P.oecBonds = [];
    for (const [g, k] of oloc) for (const j of nbrs[g]) if (j > g && oloc.has(j)) P.oecBonds.push([k, oloc.get(j)]);
    if (!P.oecBonds.length) P.oecAtoms.forEach((a, i) => P.oecAtoms.forEach((q, j) => { if (j > i && a.el !== q.el && (a.el === 'O' || q.el === 'O') && a.rest.distanceTo(q.rest) < (a.el === 'Ca' || q.el === 'Ca' ? 2.7 : 2.3)) P.oecBonds.push([i, j]); }));
    P.oecBalls = inst(sphereGeo(14, 10), metalMat, P.oecAtoms.length, oecGroup);
    P.oecSticks = inst(cylGeo(), stickMat, P.oecBonds.length * 2, oecGroup);
    P.oecAtoms.forEach((a, i) => P.oecBalls.setColorAt(i, elCol(a.el)));
    P.oecBonds.forEach(([a, bb], i) => { P.oecSticks.setColorAt(2 * i, elCol(P.oecAtoms[a].el)); P.oecSticks.setColorAt(2 * i + 1, elCol(P.oecAtoms[bb].el)); });
    P.oecGlow = inst(sphereGeo(20, 14), glowMaterial(0.55, 1.3), 1, oecGroup);
    P.oecGlow.setColorAt(0, C(PAL.atoms.Mn).lerp(new THREE.Color(1, 1, 1), 0.25));

    /* waters at the cluster, on its lumen side, away from the protein's bulk */
    const away = V();
    for (const p of caW) if (p.distanceTo(S.oec) < 14) away.add(tmp.subVectors(S.oec, p));
    away.y = Math.min(away.y, 0); away.normalize();
    S.waterSites = [0, 1].map((k) => S.oec.clone().addScaledVector(away, 4.2).add(V(k ? 1.6 : -1.6, -0.8 * k, k ? -1.2 : 1.2)));
    S.o2Dir = away.clone().add(V(0, -0.9, 0)).normalize();
    S.lumenAnchor.set(-75, -S.half - 42, 20);

    /* plastoquinone copies of QA, centred on the head */
    const head = oMid(qa);
    const qloc2 = new Map(qa.atoms.map((g, k) => [g, k]));
    const pqb = [];
    for (const [g, k] of qloc2) for (const j of nbrs[g]) if (j > g && qloc2.has(j)) pqb.push([k, qloc2.get(j)]);
    const local = qa.pos.map((p) => p.clone().sub(head));
    const hs = [];
    qa.el.forEach((e, k) => {
      if (e !== 'O') return;
      const cK = pqb.map(([a, bb]) => (a === k ? bb : bb === k ? a : -1)).find((x) => x >= 0);
      const cn = pqb.map(([a, bb]) => (a === cK && bb !== k ? bb : bb === cK && a !== k ? a : -1)).find((x) => x >= 0);
      const u = tmp.subVectors(local[k], local[cK]).normalize().clone();
      const v = tmp2.subVectors(local[cn], local[cK]).normalize();
      const q = v.clone().addScaledVector(u, -v.dot(u)).normalize().negate();
      hs.push(local[k].clone().addScaledVector(u, 0.97 * Math.cos(71 * D2R)).addScaledVector(q, 0.97 * Math.sin(71 * D2R)));
      pqb.push([k, local.length + hs.length - 1]);
    });
    P.pq = { el: [...qa.el, 'H', 'H'], local: [...local, ...hs], bonds: pqb, nHeavy: qa.el.length, nC: qa.el.filter((e) => e === 'C').length };
    S.counts.pqC = P.pq.nC;
    buildPool();
    /* lumen water only where the protein is not */
    for (const w of solv) if (w.below) w.ok = !caW.some((p) => p.distanceTo(w.p) < 9);

    S.ready = true;
  }

  /* boiled PSII: the same chains, loosened and unfolded (every residue coil), the OEC proteins dropped
     off into the lumen. Schematic: a denatured protein has no one structure to draw. */
  let boilBuilt = false;
  function buildBoiled() {
    boilBuilt = true;
    const R = rng(911);
    for (const ch of P.chains) {
      const cen = ch.CA.reduce((s, p) => s.add(p), V()).divideScalar(ch.CA.length);
      const drift = ch.oec ? V((R() - 0.5) * 12, -14 - R() * 8, (R() - 0.5) * 12) : V();
      for (const [s0, s1] of ch.runs) {
        const n = s1 - s0, K = Math.ceil(n / 6) + 2;
        const knots = Array.from({ length: K }, () => V(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(9));
        const pts = [];
        for (let i = 0; i < n; i++) {
          const f = i / 6, k0 = Math.floor(f), u = smooth(f - k0);
          const jit = knots[k0].clone().lerp(knots[k0 + 1], u);
          const p = ch.CA[s0 + i].clone().sub(cen).multiplyScalar(1.12).add(cen).add(jit).add(drift);
          pts.push(p);
        }
        const m = new THREE.Mesh(RibbonLib.build(THREE, pts, new Array(n).fill('C'), { sub: 3, coil: 0.55 }), boilMats[ch.role]);
        m.raycast = () => {};
        boilGroup.add(m);
      }
    }
    boilGroup.add(P.proxy.clone());
  }

  /* ======================= plastoquinone pool ======================= */
  const pqBallMat = new THREE.MeshStandardMaterial({ roughness: 0.45 });
  const pool = [];
  let pqBalls = null, pqSticks = null, pqGlow = null;
  function buildPool() {
    const R = rng(23), pq = P.pq;
    pqBalls = inst(sphereGeo(10, 8), pqBallMat, N_PQ * pq.el.length, poolGroup);
    pqSticks = inst(cylGeo(), stickMat, N_PQ * pq.bonds.length * 2, poolGroup);
    pqGlow = inst(sphereGeo(16, 12), glowMaterial(0.5, 1.4), N_PQ, poolGroup);
    for (let i = 0; i < N_PQ; i++) {
      const slot = V(-96 + (i % 3) * 16 + R() * 6, -1 + (R() - 0.5) * 4, -30 + i * 15 + (R() - 0.5) * 6);
      pool.push({
        i, slot, p: slot.clone(), q: new THREE.Quaternion().setFromAxisAngle(Y, R() * Math.PI * 2), red: 0,
        state: i === 0 ? 'bound' : 'pool', age: 0, vis: i === 0 ? 0 : 1, ph: R() * 10, from: V(), to: V(),
      });
      pq.el.forEach((e, k) => pqBalls.setColorAt(i * pq.el.length + k, e === 'C' ? COL.pq : elCol(e)));
      pq.bonds.forEach(([a, bb], j) => {
        pqSticks.setColorAt(2 * (i * pq.bonds.length + j), pq.el[a] === 'C' ? COL.pq : elCol(pq.el[a]));
        pqSticks.setColorAt(2 * (i * pq.bonds.length + j) + 1, pq.el[bb] === 'C' ? COL.pq : elCol(pq.el[bb]));
      });
      pqGlow.setColorAt(i, COL.e);
    }
  }
  const wA = V(), wB = V();
  function drawPool(time) {
    const pq = P.pq, nE = pq.el.length, nB = pq.bonds.length;
    for (const m of pool) {
      const show = m.vis > 0.01;
      const wob = tmp3.set(Math.sin(time * 0.5 + m.ph) * 2.2, Math.sin(time * 0.7 + m.ph * 2) * 0.6, Math.cos(time * 0.4 + m.ph) * 2.2);
      const c = tmp.copy(m.p).add(m.state === 'pool' || m.state === 'red' ? wob : V());
      const sc = show ? 0.35 + 0.65 * m.vis : 0;
      for (let k = 0; k < nE; k++) {
        const isH = k >= pq.nHeavy;
        const s = isH ? sc * m.red : sc;
        const p = wA.copy(pq.local[k]).applyQuaternion(m.q).add(c);
        pqBalls.setMatrixAt(m.i * nE + k, s > 0.01 ? tmpM.compose(p, ID, tmp2.setScalar(ballR(pq.el[k]) * s)) : zeroM);
      }
      for (let j = 0; j < nB; j++) {
        const [a, bb] = pq.bonds[j];
        const s = (bb >= pq.nHeavy ? m.red : 1) * sc;
        const base = 2 * (m.i * nB + j);
        if (s < 0.01) { pqSticks.setMatrixAt(base, zeroM); pqSticks.setMatrixAt(base + 1, zeroM); continue; }
        wA.copy(pq.local[a]).applyQuaternion(m.q).add(c);
        wB.copy(pq.local[bb]).applyQuaternion(m.q).add(c);
        pqSticks.setMatrixAt(base, halfStick(wA, wB, STICK * s, tmpM));
        pqSticks.setMatrixAt(base + 1, halfStick(wB, wA, STICK * s, tmpM));
      }
      m.head = (m.head || V()).copy(c);
      pqGlow.setMatrixAt(m.i, m.red * sc > 0.01 ? tmpM.compose(c, ID, tmp2.setScalar(5.5 * m.red * sc)) : zeroM);
    }
    pqBalls.instanceMatrix.needsUpdate = pqSticks.instanceMatrix.needsUpdate = pqGlow.instanceMatrix.needsUpdate = true;
  }

  /* ======================= DPIP ======================= */
  const DP = makeDpip();
  const dBallMat = new THREE.MeshStandardMaterial({ roughness: 0.4 });
  const dStickMat = new THREE.MeshStandardMaterial({ roughness: 0.5 });
  const nE = DP.el.length, nBd = DP.bonds.length;
  const dBalls = inst(sphereGeo(12, 9), dBallMat, N_DPIP * nE, dpipGroup);
  const dSticks = inst(cylGeo(), dStickMat, N_DPIP * nBd * 4, dpipGroup);
  const dHalo = inst(sphereGeo(20, 14), glowMaterial(0.42, 1.25), N_DPIP, dpipGroup);
  const dpips = [];
  {
    const R = rng(605);
    for (let i = 0; i < N_DPIP; i++) {
      const col3 = i % 5, row = Math.floor(i / 5);
      const home = V(-118 + col3 * 56 + R() * 26, STROMA[0] + 6 + R() * (STROMA[1] - STROMA[0] - 6), -46 + row * 34 + R() * 24);
      const axis = V(R() - 0.5, R() - 0.5, R() - 0.5).normalize();
      dpips.push({
        i, home, axis, spin: 0.12 + R() * 0.18, q0: new THREE.Quaternion().setFromAxisAngle(V(R() - 0.5, R() - 0.5, R() - 0.5).normalize(), R() * 6.28),
        ph: [R() * 6.28, R() * 6.28, R() * 6.28], blue: true, k: 1, claim: null, c: V(), pos: DP.el.map(() => V()), vis: 0,
      });
      dHalo.setColorAt(i, COL.dpip);
    }
  }
  const dN = V(), dO = V(), dA = V(), dB = V();
  function drawDpip(time, dt) {
    for (const d of dpips) {
      const appear = d.vis;
      const w = tmp.set(Math.sin(time * 0.23 + d.ph[0]) * 9, Math.sin(time * 0.31 + d.ph[1]) * 5, Math.sin(time * 0.19 + d.ph[2]) * 8);
      d.c.copy(d.home).add(w);
      d.c.y = Math.max(d.c.y, S.half + 9);
      if (d.claim) {
        const g = d.claim;
        const a = ramp(g.age, 0, 1.3) * (1 - ramp(g.age, 3.2, 4.8));
        d.c.lerp(g.target, a);
      }
      d.c.y += 18 * (1 - smooth(appear));
      tmpQ.setFromAxisAngle(d.axis, time * d.spin).multiply(d.q0);
      const k = d.k, m = 1 - k;
      const sc = appear > 0.01 ? 0.4 + 0.6 * appear : 0;
      for (let j = 0; j < nE; j++) {
        d.pos[j].lerpVectors(DP.ox.P[j], DP.red.P[j], m).applyQuaternion(tmpQ).add(d.c);
        const e = DP.el[j];
        const s = (j >= 23 ? m : 1) * sc;
        dBalls.setMatrixAt(d.i * nE + j, s > 0.01 ? tmpM.compose(d.pos[j], ID, tmp2.setScalar(ballR(e) * s * DPIP_BIG)) : zeroM);
        col.copy(elCol(e));
        if (e === 'C') col.lerp(COL.dpip, DP_TINT * k);
        dBalls.setColorAt(d.i * nE + j, col);
      }
      for (let j = 0; j < nBd; j++) {
        const [a, b, oo, or] = DP.bonds[j];
        const base = 4 * (d.i * nBd + j);
        const one = (oo ? k : 0) + (or ? m : 0);                        // the stick exists
        const two = (oo === 2 ? k : 0) + (or === 2 ? m : 0);           // its second line
        if (one * sc < 0.01) { for (let q = 0; q < 4; q++) dSticks.setMatrixAt(base + q, zeroM); continue; }
        dN.copy(DP.ox.norm[j]).lerp(DP.red.norm[j], m).applyQuaternion(tmpQ);
        dO.subVectors(d.pos[b], d.pos[a]).cross(dN).normalize().multiplyScalar(0.19 * two);
        const r = STICK * DPIP_BIG * sc * (one < 1 ? one : 1) * (1 - 0.35 * two);
        dA.addVectors(d.pos[a], dO); dB.addVectors(d.pos[b], dO);
        dSticks.setMatrixAt(base, halfStick(dA, dB, r, tmpM));
        dSticks.setMatrixAt(base + 1, halfStick(dB, dA, r, tmpM));
        if (two > 0.02) {
          dA.subVectors(d.pos[a], dO); dB.subVectors(d.pos[b], dO);
          dSticks.setMatrixAt(base + 2, halfStick(dA, dB, r * Math.min(1, two * 1.5), tmpM));
          dSticks.setMatrixAt(base + 3, halfStick(dB, dA, r * Math.min(1, two * 1.5), tmpM));
        } else { dSticks.setMatrixAt(base + 2, zeroM); dSticks.setMatrixAt(base + 3, zeroM); }
        const ca = col.copy(elCol(DP.el[a])); if (DP.el[a] === 'C') ca.lerp(COL.dpip, DP_TINT * k);
        dSticks.setColorAt(base, ca); dSticks.setColorAt(base + 2, ca);
        const cb = col.copy(elCol(DP.el[b])); if (DP.el[b] === 'C') cb.lerp(COL.dpip, DP_TINT * k);
        dSticks.setColorAt(base + 1, cb); dSticks.setColorAt(base + 3, cb);
      }
      const hs = k * sc * (1 + 0.12 * S.read * Math.sin(time * 5 + d.i));
      dHalo.setMatrixAt(d.i, hs > 0.01 ? tmpM.compose(d.c, ID, tmp2.setScalar(6.8 * hs)) : zeroM);
    }
    dBalls.instanceMatrix.needsUpdate = dSticks.instanceMatrix.needsUpdate = dHalo.instanceMatrix.needsUpdate = true;
    dBalls.instanceColor.needsUpdate = dSticks.instanceColor.needsUpdate = true;
  }

  /* ======================= the buffer's water, pale so it reads as background ======================= */
  const solvGroup = new THREE.Group();
  root.add(solvGroup);
  const solvBalls = inst(sphereGeo(8, 6), ballMat, N_SOLV * 3, solvGroup), solvSticks = inst(cylGeo(), stickMat, N_SOLV * 4, solvGroup);
  const solv = [];
  {
    const R = rng(1818), paleO = elCol('O').lerp(new THREE.Color(1, 1, 1), 0.55), paleH = elCol('H').lerp(new THREE.Color(1, 1, 1), 0.45);
    const half = (104.5 / 2) * D2R;
    const loc = [V(0, 0, 0), V(Math.sin(half), Math.cos(half), 0).multiplyScalar(0.96), V(-Math.sin(half), Math.cos(half), 0).multiplyScalar(0.96)];
    for (let i = 0; i < N_SOLV; i++) {
      const below = i % 3 === 2;
      const p = V(-150 + R() * 300, below ? -22 - R() * 60 : 22 + R() * 70, -70 + R() * 150);
      solv.push({ p, below, loc, q0: new THREE.Quaternion().setFromAxisAngle(V(R() - 0.5, R() - 0.5, R() - 0.5).normalize(), R() * 6.28), axis: V(R() - 0.5, R() - 0.5, R() - 0.5).normalize(), ph: R() * 6.28, ok: true });
      [paleO, paleH, paleH].forEach((c, k) => solvBalls.setColorAt(3 * i + k, c));
      [paleO, paleH, paleO, paleH].forEach((c, k) => solvSticks.setColorAt(4 * i + k, c));
    }
  }
  function drawSolvent(time) {
    for (let i = 0; i < N_SOLV; i++) {
      const w = solv[i];
      const show = w.ok && (!w.below || S.pres > 0.5);
      if (!show) { for (let k = 0; k < 3; k++) solvBalls.setMatrixAt(3 * i + k, zeroM); for (let k = 0; k < 4; k++) solvSticks.setMatrixAt(4 * i + k, zeroM); continue; }
      tmpQ.setFromAxisAngle(w.axis, time * 0.4 + w.ph).multiply(w.q0);
      const c = tmp3.set(Math.sin(time * 0.3 + w.ph) * 4, Math.sin(time * 0.37 + w.ph * 2) * 3, Math.cos(time * 0.27 + w.ph) * 4).add(w.p);
      const at = w.loc.map((l) => l.clone().applyQuaternion(tmpQ).add(c));
      at.forEach((p, k) => solvBalls.setMatrixAt(3 * i + k, tmpM.compose(p, ID, tmp.setScalar(ballR(k ? 'H' : 'O') * 0.85))));
      solvSticks.setMatrixAt(4 * i, halfStick(at[0], at[1], STICK * 0.8, tmpM)); solvSticks.setMatrixAt(4 * i + 1, halfStick(at[1], at[0], STICK * 0.8, tmpM));
      solvSticks.setMatrixAt(4 * i + 2, halfStick(at[0], at[2], STICK * 0.8, tmpM)); solvSticks.setMatrixAt(4 * i + 3, halfStick(at[2], at[0], STICK * 0.8, tmpM));
    }
    solvBalls.instanceMatrix.needsUpdate = solvSticks.instanceMatrix.needsUpdate = true;
  }

  /* ======================= transient effects ======================= */
  const sparkMat = glowMaterial(0.9, 1.1);
  sparkMat.depthTest = false;
  const sparks = inst(sphereGeo(14, 10), sparkMat, 64, fxGroup);
  const coreMatFx = new THREE.MeshBasicMaterial({ toneMapped: false, depthTest: false, transparent: true });
  const cores = inst(sphereGeo(10, 8), coreMatFx, 32, fxGroup);
  const streakMat = new THREE.MeshBasicMaterial({ color: COL.photon, transparent: true, opacity: 0.85, toneMapped: false, depthWrite: false, depthTest: false });
  const streaks = inst(new THREE.CylinderGeometry(1, 0.15, 1, 8, 1, true), streakMat, 8, fxGroup);
  sparks.renderOrder = cores.renderOrder = streaks.renderOrder = 10;
  const o2Balls = inst(sphereGeo(14, 10), ballMat, 8, o2Group), o2Sticks = inst(cylGeo(), stickMat, 16, o2Group);
  const hBalls = inst(sphereGeo(10, 8), ballMat, 24, hGroup);
  const waterBalls = inst(sphereGeo(12, 9), ballMat, 6, waterGroup), waterSticks = inst(cylGeo(), stickMat, 8, waterGroup);
  const beamMat = glowMaterial(0, 1.0, COL.beam);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(15, 15, 300, 40, 1, true).rotateZ(Math.PI / 2), beamMat);
  beam.position.set(0, (STROMA[0] + STROMA[1]) / 2 + 2, 0);
  root.add(beam);

  /* a point a fraction u along a polyline */
  function along(path, u, out) {
    if (path.length < 2) return out.copy(path[0]);
    let L = 0;
    for (let i = 1; i < path.length; i++) L += path[i].distanceTo(path[i - 1]);
    let s = clamp(u) * L;
    for (let i = 1; i < path.length; i++) {
      const d = path[i].distanceTo(path[i - 1]);
      if (s <= d || i === path.length - 1) return out.lerpVectors(path[i - 1], path[i], d ? clamp(s / d) : 1);
      s -= d;
    }
    return out.copy(path[path.length - 1]);
  }
  /* excitation hops: nearest pigment closer to P680 each step */
  function hopPath(k) {
    if (S.hops.has(k)) return S.hops.get(k);
    const path = [S.ant[k]];
    let at = S.ant[k];
    for (let n = 0; n < 8 && at.distanceTo(S.rc) > 12; n++) {
      let best = null, bd = at.distanceTo(S.rc);
      for (const p of S.chlAll) { if (p.distanceTo(at) > 17) continue; const d = p.distanceTo(S.rc); if (d < bd - 2) { bd = d; best = p; } }
      if (!best) break;
      path.push(best); at = best;
    }
    path.push(S.rc);
    S.hops.set(k, path);
    return path;
  }
  const LIGHT_DIR = V(-0.35, 1, 0.3).normalize();
  let photonN = 0;
  function firePhoton() {
    if (!S.ant.length) return;
    const k = Math.floor(rng(9001 + photonN * 7)() * S.ant.length);
    photonN++;
    fx.push({ kind: 'photon', age: 0, k, path: hopPath(k), start: S.ant[k].clone().addScaledVector(LIGHT_DIR, 150), fired: false });
  }
  function onElectronAtQB() {
    S.qbE++;
    if (S.qbE >= PER_PQ) { S.qbE = 0; shuttleOut(); }
  }
  function split() {
    fx.push({ kind: 'split', age: 0, hDirs: [0, 1, 2, 3].map((j) => V(Math.cos(j * 1.7 + photonN), -1.4, Math.sin(j * 1.7 + photonN)).normalize()) });
  }
  function shuttleOut() {
    const m = pool.find((x) => x.state === 'bound');
    if (!m) return;
    m.state = 'out'; m.age = 0; m.red = 1; m.from.copy(S.qb); m.to.copy(m.slot); m.p.copy(S.qb);
    const next = pool.filter((x) => x.state === 'pool' && !x.red).sort((a, b) => a.p.distanceTo(S.qb) - b.p.distanceTo(S.qb))[0];
    if (next) { next.state = 'toQB'; next.age = -0.6; next.from.copy(next.p); next.to.copy(S.qb); }
  }

  /* ======================= per frame ======================= */
  const pE = V(), pF = V();
  function stepPool(dt) {
    for (const m of pool) {
      m.age += dt;
      switch (m.state) {
        case 'out': {
          const u = clamp(m.age / 2.4);
          m.p.lerpVectors(m.from, m.to, smooth(u)); m.p.y += Math.sin(Math.PI * u) * 3;
          m.vis = ramp(m.age, 0, 0.5);
          if (u >= 1) { m.state = 'red'; m.age = 0; }
          break;
        }
        case 'toQB': {
          const u = clamp(m.age / 2.2);
          m.p.lerpVectors(m.from, m.to, smooth(u));
          m.vis = 1 - ramp(u, 0.75, 1);
          if (u >= 1) { m.state = 'bound'; m.vis = 0; }
          break;
        }
        case 'red':
          if (m.age > 3.5) { m.state = 'exit'; m.age = 0; m.from.copy(m.p); m.to.set(-165, m.p.y, m.p.z); }
          break;
        case 'exit': {
          const u = clamp(m.age / 2.6);
          m.p.lerpVectors(m.from, m.to, u);
          m.vis = 1 - ramp(u, 0.4, 1);
          if (u >= 1) { m.state = 'away'; m.age = 0; m.red = 0; }
          break;
        }
        case 'away':
          if (m.age > 1.5) { m.state = 'back'; m.age = 0; m.from.copy(m.to); m.to.copy(m.slot); }
          break;
        case 'back': {
          const u = clamp(m.age / 2.6);
          m.p.lerpVectors(m.from, m.to, smooth(u));
          m.vis = ramp(u, 0, 0.6);
          if (u >= 1) { m.state = 'pool'; m.age = 0; }
          break;
        }
        case 'giving': break;
        default: break;
      }
    }
    const bound = pool.some((x) => x.state === 'bound');
    S.qbVis += ((bound ? 1 : 0.15) - S.qbVis) * Math.min(1, dt * 4);
  }

  /* how many DPIP should be blue, and the deliveries and snaps that get there */
  function reconcile(t, dt) {
    const vis = dpips.filter((d) => d.vis > 0.5);
    S.nVis = vis.length;
    dpips.forEach((d) => { if (d.vis <= 0.5 && !d.claim) { d.blue = true; d.k = 1; } });
    const want = Math.round(clamp(t.ox == null ? 1 : t.ox) * S.nVis);
    const eff = vis.filter((d) => d.blue && !d.claim).length;
    const claimed = vis.filter((d) => d.claim).length;
    let excess = eff - want;
    const canDeliver = S.active && S.ready;
    if (excess > 0 && canDeliver && excess < 3 && claimed === 0) {
      const giver = pool.find((x) => x.state === 'red');
      if (giver) {
        const cand = vis.filter((d) => d.blue && !d.claim).sort((a, b) => Math.hypot(a.c.x - giver.p.x, a.c.z - giver.p.z) - Math.hypot(b.c.x - giver.p.x, b.c.z - giver.p.z))[0];
        giver.state = 'giving'; giver.age = 0;
        cand.claim = { age: 0, giver, target: V(giver.p.x + 3, S.half + 8.5, giver.p.z), sent: false };
        excess--;
      }
    }
    if (excess > 0 && (!canDeliver || excess >= 3)) {
      const flip = vis.filter((d) => d.blue && !d.claim).sort((a, b) => b.c.y - a.c.y).slice(0, canDeliver ? excess - 1 : excess);
      flip.forEach((d) => { d.blue = false; });
    } else if (excess < 0) {
      vis.filter((d) => !d.blue && !d.claim).slice(0, -excess).forEach((d) => { d.blue = true; });
    }
    for (const d of dpips) {
      if (d.claim) {
        const g = d.claim;
        g.age += dt;
        if (!g.sent && g.age > 1.3) { g.sent = true; fx.push({ kind: 'hand', age: 0, from: g.giver.head.clone(), d }); }
        if (g.age > 2.2) d.k = Math.max(0, 1 - (g.age - 2.2) / 0.9);
        if (g.age > 2.2) d.blue = false;
        if (g.age > 2.4 && g.giver.state === 'giving') { g.giver.red = Math.max(0, 1 - (g.age - 2.4) / 0.5); if (g.giver.red <= 0) { g.giver.state = 'pool'; g.giver.age = 0; } }
        if (g.age > 4.8) { d.claim = null; d.k = 0; if (g.giver.state === 'giving') { g.giver.state = 'pool'; g.giver.red = 0; } }
      } else {
        d.k += ((d.blue ? 1 : 0) - d.k) * Math.min(1, dt * 2.5);
      }
    }
    S.blueN = vis.filter((d) => d.k > 0.5).length;
    S.clearN = S.nVis - S.blueN;
  }

  let sparkN = 0, coreN = 0, streakN = 0, o2N = 0, hN = 0;
  const spark = (p, s, c) => { if (sparkN < sparks.count && s > 0.01) { sparks.setMatrixAt(sparkN, tmpM.compose(p, ID, tmp2.setScalar(s))); sparks.setColorAt(sparkN++, c); } };
  const core = (p, s, c) => { if (coreN < cores.count && s > 0.01) { cores.setMatrixAt(coreN, tmpM.compose(p, ID, tmp2.setScalar(s))); cores.setColorAt(coreN++, c); } };
  const white = new THREE.Color(1, 1, 1);
  function drawFx(dt) {
    sparkN = coreN = streakN = o2N = hN = 0;
    let lastSplit = null;
    for (let i = fx.length - 1; i >= 0; i--) {
      const f = fx[i];
      f.age += dt;
      const a = f.age;
      if (f.kind === 'photon') {
        const T = S.ant[f.k];
        if (a < 0.5) {
          const h = pE.lerpVectors(f.start, T, a / 0.5);
          const tail = pF.copy(h).addScaledVector(LIGHT_DIR, 24);
          if (streakN < streaks.count) streaks.setMatrixAt(streakN++, seg(tail, h, 0.9, tmpM));
          spark(h, 3.2, COL.photon);
        }
        if (a > 0.42 && a < 0.85) spark(T, 5.5 * Math.sin(Math.PI * (a - 0.42) / 0.43), COL.photon);
        if (a > 0.5 && a < 1.0) spark(along(f.path, (a - 0.5) / 0.5, pE), 3.4, COL.photon);
        if (a > 0.95 && a < 1.3) spark(S.rc, 6 * Math.sin(Math.PI * (a - 0.95) / 0.35), col.copy(COL.photon).lerp(white, 0.4));
        if (!f.fired && a >= 1.0) {
          f.fired = true;
          fx.push({ kind: 'e', age: 0, dur: 1.0, path: [S.rc, S.pheo, S.qa, S.fe, S.qb], end: onElectronAtQB });
          fx.push({ kind: 'e', age: 0, dur: 0.55, path: [S.oec, S.rc] });
          S.sState++;
          if (S.sState >= PER_O2) { S.sState = 0; split(); }
        }
        if (a > 1.3) fx.splice(i, 1);
      } else if (f.kind === 'e') {
        const u = a / f.dur;
        if (u >= 1) { fx.splice(i, 1); if (f.end) f.end(); continue; }
        const p = along(f.path, u, pE);
        spark(p, 3.0, COL.e); core(p, 0.55, COL.e);
      } else if (f.kind === 'split') {
        if (!lastSplit || f.age < lastSplit.age) lastSplit = f;
        if (a < 5) {
          const u = a / 5, fade = 1 - ramp(u, 0.7, 1);
          const c = pE.copy(S.oec).addScaledVector(S.o2Dir, 4 + u * 55);
          c.x += Math.sin(a * 1.3) * 3;
          const ax = tmp3.set(Math.cos(a), 0.3, Math.sin(a)).normalize();
          const A = pF.copy(c).addScaledVector(ax, 0.6), B = V().copy(c).addScaledVector(ax, -0.6);
          const s = ramp(a, 0, 0.3) * fade;
          if (o2N < 4 && s > 0.01) {
            o2Balls.setMatrixAt(2 * o2N, tmpM.compose(A, ID, tmp2.setScalar(ballR('O') * s))); o2Balls.setColorAt(2 * o2N, elCol('O'));
            o2Balls.setMatrixAt(2 * o2N + 1, tmpM.compose(B, ID, tmp2.setScalar(ballR('O') * s))); o2Balls.setColorAt(2 * o2N + 1, elCol('O'));
            const off = tmp2.set(-ax.z, 0, ax.x).multiplyScalar(0.18);
            o2Sticks.setMatrixAt(4 * o2N, seg(V().addVectors(A, off), V().addVectors(B, off), STICK * 0.7 * s, tmpM)); o2Sticks.setColorAt(4 * o2N, elCol('O'));
            o2Sticks.setMatrixAt(4 * o2N + 1, seg(V().subVectors(A, off), V().subVectors(B, off), STICK * 0.7 * s, tmpM)); o2Sticks.setColorAt(4 * o2N + 1, elCol('O'));
            f.o2 = (f.o2 || V()).copy(c);
            o2N++;
          }
          const hc = V();
          f.hDirs.forEach((dir, j) => {
            const hp = V().copy(S.oec).addScaledVector(dir, 3 + ramp(a, 0, 4.5) * (40 + j * 6));
            const hs = ramp(a, 0, 0.3) * (1 - ramp(a, 3.6, 4.8));
            if (hN < hBalls.count && hs > 0.01) {
              hBalls.setMatrixAt(hN, tmpM.compose(hp, ID, tmp2.setScalar(0.62 * hs))); hBalls.setColorAt(hN++, COL.proton);
              spark(hp, 1.9 * hs, COL.proton);
            }
            hc.add(hp);
          });
          f.hc = hc.divideScalar(4);
        } else fx.splice(i, 1);
      } else if (f.kind === 'hand') {
        const d = f.d, to = d.c;
        if (a > 1.0) { fx.splice(i, 1); continue; }
        for (let j = 0; j < 2; j++) {
          const u = clamp((a - j * 0.18) / 0.7);
          if (u <= 0 || u >= 1) continue;
          const p = pE.lerpVectors(f.from, to, u); p.y += Math.sin(Math.PI * u) * 3;
          spark(p, 2.8, COL.e); core(p, 0.5, COL.e);
          const ph = pF.lerpVectors(f.from, to, clamp(u - 0.08)); ph.x += 1.2;
          spark(ph, 1.8, COL.proton);
        }
      }
    }
    S.split = lastSplit;
    for (let i = sparkN; i < sparks.count; i++) sparks.setMatrixAt(i, zeroM);
    for (let i = coreN; i < cores.count; i++) cores.setMatrixAt(i, zeroM);
    for (let i = streakN; i < streaks.count; i++) streaks.setMatrixAt(i, zeroM);
    for (let i = 2 * o2N; i < o2Balls.count; i++) o2Balls.setMatrixAt(i, zeroM);
    for (let i = 4 * o2N; i < o2Sticks.count; i++) o2Sticks.setMatrixAt(i, zeroM);
    for (let i = hN; i < hBalls.count; i++) hBalls.setMatrixAt(i, zeroM);
    for (const m of [sparks, cores, streaks, o2Balls, o2Sticks, hBalls]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }

  /* the waters at the cluster: there until a split takes them, back once new ones arrive */
  function drawWaters(live) {
    const sa = S.split ? S.split.age : 99;
    const s = live * (sa < 99 ? 1 - ramp(sa, 0, 0.25) + ramp(sa, 1.6, 2.6) : 1) * (1 - S.boil);
    const oh = 0.96, half = (104.5 / 2) * D2R;
    S.waterSites.forEach((o, w) => {
      const a = tmp.set(Math.sin(half), Math.cos(half), 0).applyAxisAngle(Y, w * 1.9).multiplyScalar(oh);
      const b = tmp2.set(-Math.sin(half), Math.cos(half), 0).applyAxisAngle(Y, w * 1.9).multiplyScalar(oh);
      const H1 = V().addVectors(o, a), H2 = V().addVectors(o, b);
      const ok = s > 0.01;
      waterBalls.setMatrixAt(3 * w, ok ? tmpM.compose(o, ID, tmp3.setScalar(ballR('O') * s)) : zeroM); waterBalls.setColorAt(3 * w, elCol('O'));
      waterBalls.setMatrixAt(3 * w + 1, ok ? tmpM.compose(H1, ID, tmp3.setScalar(ballR('H') * s)) : zeroM); waterBalls.setColorAt(3 * w + 1, elCol('H'));
      waterBalls.setMatrixAt(3 * w + 2, ok ? tmpM.compose(H2, ID, tmp3.setScalar(ballR('H') * s)) : zeroM); waterBalls.setColorAt(3 * w + 2, elCol('H'));
      [[o, H1], [o, H2]].forEach(([A, B], j) => {
        waterSticks.setMatrixAt(4 * w + 2 * j, ok ? halfStick(A, B, STICK * s, tmpM) : zeroM); waterSticks.setColorAt(4 * w + 2 * j, elCol('O'));
        waterSticks.setMatrixAt(4 * w + 2 * j + 1, ok ? halfStick(B, A, STICK * s, tmpM) : zeroM); waterSticks.setColorAt(4 * w + 2 * j + 1, elCol('H'));
      });
    });
    waterBalls.instanceMatrix.needsUpdate = waterSticks.instanceMatrix.needsUpdate = true;
    waterBalls.instanceColor.needsUpdate = waterSticks.instanceColor.needsUpdate = true;
  }

  function drawOec(time) {
    const b = S.boil;
    P.oecAtoms.forEach((a, i) => {
      a.now.lerpVectors(a.rest, a.loose, smooth(b));
      if (b > 0.01) a.now.y += Math.sin(time * 0.6 + i) * 1.2 * b;
      P.oecBalls.setMatrixAt(i, tmpM.compose(a.now, ID, tmp.setScalar(ballR(a.el) * (a.el === 'O' ? 0.9 : 1))));
      col.copy(elCol(a.el)).lerp(C(0xa8a8a0), 0.55 * b);
      P.oecBalls.setColorAt(i, col);
    });
    P.oecBonds.forEach(([x, y], i) => {
      const A = P.oecAtoms[x].now, B = P.oecAtoms[y].now, r = STICK * 0.9 * (1 - smooth(b));
      P.oecSticks.setMatrixAt(2 * i, r > 0.01 ? halfStick(A, B, r, tmpM) : zeroM);
      P.oecSticks.setMatrixAt(2 * i + 1, r > 0.01 ? halfStick(B, A, r, tmpM) : zeroM);
    });
    /* charge stored toward the next split: one step per photon */
    const g = (1 - b) * (S.ready ? 0.35 + 0.65 * (S.sState / PER_O2) : 0);
    P.oecGlow.setMatrixAt(0, g > 0.01 ? tmpM.compose(S.oec, ID, tmp.setScalar(5 + 3.5 * g)) : zeroM);
    for (const m of [P.oecBalls, P.oecSticks, P.oecGlow]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }

  function update(t, time) {
    t = t || {};
    S.lastT = t;
    const dt = S.time ? clamp(time - S.time, 0, 0.1) : 0;
    S.time = time;
    const drops = clamp(t.drops || 0), chl = t.chl || 'live';
    const presT = chl === 'none' ? 0 : smooth(drops);
    S.pres += (presT - S.pres) * Math.min(1, dt * 5);
    if (Math.abs(presT - S.pres) < 0.002) S.pres = presT;
    const boilT = chl === 'boiled' ? 1 : 0;
    if (boilT && S.ready && !boilBuilt) buildBoiled();
    S.boil += (boilT - S.boil) * Math.min(1, dt * 3);
    if (Math.abs(boilT - S.boil) < 0.002) S.boil = boilT;
    S.active = !!t.lit && chl === 'live' && drops > 0.5 && S.ready;
    S.read += ((t.reading ? 1 : 0) - S.read) * Math.min(1, dt * 4);

    /* the membrane arrives from below as the drops go in */
    memRoot.visible = S.pres > 0.01;
    memRoot.position.y = -30 * (1 - S.pres);
    headMat.opacity = 0.5 * S.pres; coreMat.opacity = 0.22 * S.pres;
    for (const k in ribMats) { ribMats[k].opacity = ribBase[k] * S.pres * (1 - S.boil); boilMats[k].opacity = 0.42 * S.pres * S.boil; }
    protGroup.visible = S.boil < 0.99;
    boilGroup.visible = S.boil > 0.01;

    /* DPIP in, one molecule at a time as the pipette empties */
    const nD = clamp(t.dpip == null ? 0 : t.dpip) * N_DPIP;
    dpips.forEach((d) => { const v = clamp(nD - d.i); d.vis += (v - d.vis) * Math.min(1, dt * 4); if (Math.abs(v - d.vis) < 0.003) d.vis = v; });

    if (S.ready) {
      if (S.active) {
        S.ph += dt;
        if (S.ph >= PH) { S.ph -= PH; firePhoton(); }
      } else S.ph = Math.min(S.ph, PH * 0.6);
      stepPool(dt);
      qbBallMat.opacity = qbStickMat.opacity = S.qbVis;
      drawPool(time);
      drawOec(time);
      drawWaters(chl === 'live' ? 1 : 0);
    }
    reconcile(t, dt);
    drawDpip(time, dt);
    drawSolvent(time);
    drawFx(dt);
    beamMat.uniforms.uOpacity.value = 0.32 * S.read;
    beam.visible = S.read > 0.01;
  }

  /* ======================= labels, interactives, views, cues ======================= */
  const firstDp = (blue) => dpips.filter((d) => d.vis > 0.5 && (blue ? d.k > 0.5 : d.k <= 0.5)).sort((a, b) => b.c.z - 0.6 * Math.abs(b.c.x + 10) - (a.c.z - 0.6 * Math.abs(a.c.x + 10)))[0];
  const memOn = () => S.ready && S.pres > 0.6;
  let pqTag = null;   // the tag stays on one molecule until it leaves the pool
  const poolShown = () => {
    const ok = (m) => m && (m.state === 'pool' || m.state === 'red' || m.state === 'giving') && m.vis > 0.9;
    if (!ok(pqTag)) pqTag = pool.find(ok) || null;
    return pqTag;
  };
  const labels = [
    { key: 'stroma', text: L.stroma.text, sub: L.stroma.sub, anchor: () => S.stromaAnchor, show: () => memOn() },
    { key: 'lumen', text: L.lumen.text, sub: L.lumen.sub, anchor: () => S.lumenAnchor, show: () => memOn() },
    { key: 'psii', text: L.psii.text, sub: () => (S.boil > 0.5 ? L.psii.subBoiled : L.psii.sub), anchor: () => tmp3.copy(S.psiiTop).add(memRoot.position), show: () => memOn() },
    { key: 'antenna', text: L.antenna.text, sub: L.antenna.sub, anchor: () => S.antAnchor, show: () => memOn() && S.boil < 0.5 },
    { key: 'mn', text: L.mn.text, sub: () => (S.boil > 0.5 ? L.mn.subBoiled : L.mn.sub), anchor: () => S.oec, show: () => memOn() },
    { key: 'pq', text: L.pq.text, sub: L.pq.sub, anchor: () => { const m = poolShown(); return m ? m.head : S.qb; }, show: () => memOn() && !!poolShown() },
    { key: 'dpipBlue', text: L.dpipBlue.text, sub: () => fmt(L.dpipBlue.sub, { b: S.blueN, n: S.nVis }), anchor: () => firstDp(true).c, show: () => !!firstDp(true) },
    { key: 'dpipClear', text: L.dpipClear.text, sub: () => fmt(L.dpipClear.sub, { c: S.clearN, n: S.nVis }), anchor: () => firstDp(false).c, show: () => !!firstDp(false) },
    { key: 'o2', text: L.o2.text, sub: L.o2.sub, anchor: () => tmp3.copy(S.split.o2).add(memRoot.position), show: () => memOn() && !!(S.split && S.split.o2 && S.split.age > 2.4 && S.split.age < 4.6) },
    { key: 'h', text: L.h.text, sub: L.h.sub, anchor: () => tmp3.copy(S.split.hc).add(memRoot.position), show: () => memOn() && !!(S.split && S.split.hc && S.split.age > 0.8 && S.split.age < 2.2) },
    { key: 'beam', text: fmt(L.beam.text, { nm: NM }), sub: L.beam.sub, anchor: () => tmp3.set(30, beam.position.y + 12, 20), show: () => S.read > 0.5 },
  ];

  const nums = () => ({ b: S.blueN, c: S.clearN, n: S.nVis, pct: Math.round(100 * clamp(S.lastT && S.lastT.ox != null ? S.lastT.ox : 1)), nm: NM, k: PER_O2 });
  const cnt = () => S.counts || {};
  const interactives = [
    { root: dpipGroup, priority: 2, info: () => ({ title: I.dpip.title, text: fmt(I.dpip.text, nums()) }) },
    { root: oecGroup, priority: 2, info: () => ({ title: I.mn.title, text: fmt(S.boil > 0.5 ? I.mn.boiled : I.mn.text, { mn: cnt().mn, ca: cnt().ca, o: cnt().o, k: PER_O2 }) }) },
    { root: poolGroup, priority: 2, info: () => ({ title: I.pq.title, text: fmt(I.pq.text, { c: cnt().pqC }) }) },
    { root: qbGroup, priority: 2, info: () => ({ title: I.pq.title, text: fmt(I.pq.text, { c: cnt().pqC }) }) },
    { root: waterGroup, priority: 2, info: () => ({ title: I.water.title, text: fmt(I.water.text, { k: PER_O2 }) }) },
    { root: o2Group, priority: 2, info: () => ({ title: I.o2.title, text: fmt(I.o2.text, { k: PER_O2 }) }) },
    { root: hGroup, priority: 2, info: () => ({ title: I.h.title, text: I.h.text }) },
    { root: pigGroup, priority: 1, info: () => ({ title: I.antenna.title, text: fmt(I.antenna.text, { chl: cnt().chl, car: cnt().car }) }) },
    { root: protGroup, info: () => ({ title: I.psii.title, text: fmt(I.psii.text, { chains: cnt().chains, chl: cnt().chl }) }) },
    { root: boilGroup, info: () => ({ title: I.psii.title, text: I.psii.boiled }) },
    { root: lipidGroup, info: () => ({ title: I.membrane.title, text: I.membrane.text }) },
  ];

  const OVER = { pos: V(0, 52, 370), target: V(0, -2, 10) };
  const SOL = { pos: V(-10, 88, 300), target: V(-10, 34, 0) };
  const CHAIN = { pos: V(-30, 24, 330), target: V(-30, -4, 0) };
  // a camera per step id, the solution for any step not named; zoom.js indexes them by step, then the complete card
  const VIEW_OF = { blend: OVER, filter: OVER, boil: OVER, store: OVER, start: OVER, run5: OVER, run10: CHAIN, run15: OVER, ask: OVER };
  const views = [...STEP_IDS.map((id) => VIEW_OF[id] || SOL), OVER];

  const READ = new Set(STEP_IDS.filter((id) => id.startsWith('read')));
  const stayed = joinList(CONTROLS.map((k) => TEXT.controls[k].stayed), TEXT.list.and, TEXT.list.sep);
  const DONE = CONTROLS.length ? `${CU.done} ${fmt(CU.doneControls, { list: stayed.charAt(0).toUpperCase() + stayed.slice(1) })}` : CU.done;
  function cue(t) {
    t = t || {};
    const n = nums(), chl = t.chl || 'live', step = t.step, dropsIn = (t.drops || 0) > 0.5;
    if (!step) return { text: DONE, mark: 'dpipClear' };
    if (t.reading || READ.has(step)) return { text: fmt(CU.reading, n), mark: S.blueN ? 'dpipBlue' : 'dpipClear' };
    switch (step) {
      case 'blend': return dropsIn ? { text: CU.prepLive, mark: 'psii' } : { text: CU.prepEmpty };
      case 'filter': return { text: CU.prepLive, mark: 'psii' };
      case 'boil': return chl === 'boiled' ? { text: fmt(CU.prepBoiled, { c: PREP.boilC }), mark: 'psii' } : { text: CU.prepLive, mark: 'psii' };
      case 'store': return { text: CU.prepStore, mark: 'psii' };
      case 'fill': return { text: (t.dpip || 0) > 0.05 ? CU.fill : CU.empty, mark: 'dpipBlue' };
      case 'foil': return { text: CU.foil, mark: 'dpipBlue' };
      case 'blank': return { text: CU.blank, mark: 'dpipBlue' };
      case 'ask': return { text: CU.ask, mark: 'dpipClear' };
      default: break;
    }
    if (chl === 'none') return { text: !dropsIn ? CU.dpipIn : step === 'start' ? CU.arriveNone : CU.none, mark: 'dpipBlue' };
    if (!dropsIn) return { text: CU.dpipIn, mark: 'dpipBlue' };
    if (chl === 'boiled') return { text: step === 'start' ? CU.arriveBoiled : CU.boiled, mark: 'psii' };
    if (!t.lit) return { text: step === 'start' ? CU.arriveLive : CU.dark, mark: 'psii' };
    if (S.nVis && S.blueN === 0) return { text: CU.allClear, mark: 'dpipClear' };
    return [
      { text: CU.photon, mark: 'antenna' },
      { text: fmt(CU.split, n), mark: 'mn' },
      { text: CU.pq, mark: 'pq' },
      { text: CU.dpip, mark: 'dpipClear' },
    ][Math.floor((S.time || 0) / 4.5) % 4];
  }

  Promise.all([
    ...[DATA, COF].map((u) => fetch(u).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })),
    typeof RibbonLib === 'undefined' ? loadClassic(['../kit/ribbon.js']) : Promise.resolve(),
  ]).then(([b, c]) => build([b, c])).catch((e) => console.error('dpip molecule: could not build PSII', e));

  return { scene, update, labels, interactives, views, cue, fov: 30, near: 1, far: 3000, minDist: 40, maxDist: 900 };
}
