/* Molecule scale (1 unit = 1 Å): why the pigments part. A cellulose surface along the bottom, the
 * nonpolar solvent flowing past left to right (up the strip), and one molecule each of β-carotene,
 * lutein (the xanthophyll), chlorophyll a and chlorophyll b lying on it.
 *
 * LITERAL IN STRUCTURE. The pigments are real coordinates from 5XNL (pea PSII–LHCII), as baked by
 * proteins/photosystems/tools/prep.js: each is a bonded component of the cofactor bake, told apart
 * by composition (mendel/molecule.js's method): the carotenoid with no O is β-carotene, the one
 * with two is lutein, chlorophyll b is the one with a formyl O (a terminal O on a carbon with one
 * other heavy neighbour). Heavy atoms only, as deposited, and in the shapes the protein holds them
 * in, not a solution conformer. The cellulose is the checked cellobiose spec repeated by
 * chain-repeat.js (the same walls as capillary/pbf-test.html): β(1→4) chains, edge up so the ring
 * hydroxyls face the solvent, as on a fibril's hydrophilic faces; sheets d(200) apart, alternate
 * ones staggered a quarter repeat, as in cellulose Iβ. Each pigment's resting pose is searched, not
 * placed: rotations that lie flat with O down, then the spot on the surface where the most of its
 * O atoms land 2.55–3.25 Å from a cellulose hydroxyl O at an angle that hydroxyl's H can point
 * along. Those are the H-bonds drawn, and the H turns to make them (an –OH rotamer is free).
 * The solvent is hexane for petroleum ether plus acetone, at the 9:1 mix's mole ratio, drawn at a
 * small fraction of liquid density so the pigments stay visible.
 *
 * SCHEMATIC IN TIME. A pigment's Rf is the fraction of the time it spends dissolved and moving
 * (model.js). Each molecule here runs a stop-go loop on wall-clock time: held for 1 − rf of every
 * PERIOD, carried by the solvent for rf of it. Real molecules let go and rebind in nanoseconds; the
 * loop shows the proportions, not the rate. A loop is honest because partitioning is an
 * equilibrium: nothing about it changes as the run goes on. Movers wrap around the window (they
 * leave the right edge and enter the left) so all four stay in view; the surface repeats every
 * cellobiose, so every landing is on an equivalent site.
 *
 * Drawn at palette radii ÷ lib/molecules.js's SCALE, pigment O enlarged so the grip reads; carbons
 * tinted toward the pigment's band colour. A carried molecule's lift off the surface is schematic.
 *
 * Phases, from Z: line 0 bare cellulose; loaded, the four lying on dry cellulose; solvent arrived
 * (hung, front past ORIGIN) the loop; drying (dry → 1) the solvent thins and every pigment settles
 * where it is, held.
 */
import * as THREE from 'three';
import { LIGHT } from '../core/three-compat.js';
import { clamp, smooth } from '../core/math.js';
import { T as TEXT, fmt } from '../text.js';
import { loadClassic } from '../kit.js';
import { PIGMENTS, ORIGIN, mobileFraction } from './model.js';

const PAL = globalThis.MolPalette;
const COF = new URL('../../proteins/photosystems/data/photosystems-5XNL-cofactors.json', import.meta.url);
/* What the cellulose needs, each loaded only if the page has not already (register() throws on a repeat). */
const CLASSIC = [
  ['MolLib', '../lib/molecules.js'], ['SkelLib', '../lib/skel.js'],
  ['cellobiose', '../lib/mol-glycans.js'], ['CondenseFrame', '../chain/frame.js'], ['ChainRepeat', '../lib/chain-repeat.js'],
];
const has = (k) => (k === 'cellobiose' ? !!(globalThis.MolLib && globalThis.MolLib.MOLECULES.cellobiose) : !!globalThis[k]);

const SHEET = 3.9;              // Å, cellulose Iβ d(200): sheet to sheet
const WIN = 7;                  // the window, in cellobiose repeats
const LANE = 24;                // Å between the pigments' lanes, back to front
/* each pigment's lane (in LANEs from the middle, back to front: β-carotene at the top of the screen, as on
   the strip), where it lies on the dry line (Å), and where in its first cycle it starts (of its held part) */
const LAYOUT = { carotene: [-1.5, -14, 0.25], xanthophyll: [-0.5, 4, 0.85], chlA: [0.5, -12, 0.5], chlB: [1.5, 0, 0.7] };
const BALL = 1.35, STICK = 0.5, CELL_BALL = 0.62, O_BIG = 1.25, TAIL = 0.62, HEAD = 7.5;
const PERIOD = 7;               // s, one hold-and-move cycle
const TRAVEL = 105;             // Å the solvent carries a molecule in one PERIOD of moving
const GLIDE = [0.12, 0.88];     // of a move: lift first, glide, then set down
const LIFT = 6.5;               // Å up into the solvent while moving
const FEATHER = 9;              // Å over which the window's edges shrink things away
const ARRIVE = 2.4;             // s for the solvent to sweep across the window
const N_HEX = 64, N_ACE = 12;   // 9:1 by volume is about 5:1 by molecules (molar volumes 131, 74 mL)
const OO = [2.55, 3.25];        // Å, an O–H···O hydrogen bond's O···O range
const HB_ANG = [35, 112];       // degrees between C→O and O→O(pigment) that an O–H can point along (C–O–H ≈ 108°)

const C = (hex) => new THREE.Color(hex).convertSRGBToLinear();
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const Y = V(0, 1, 0);
const ramp = (x, a, b) => smooth(clamp((x - a) / (b - a)));
const hexOf = (n) => '#' + n.toString(16).padStart(6, '0');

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
const randQuat = (R, q) => {   // Shoemake: uniform over rotations
  const u1 = R(), u2 = R() * 2 * Math.PI, u3 = R() * 2 * Math.PI, a = Math.sqrt(1 - u1), b = Math.sqrt(u1);
  return q.set(a * Math.sin(u2), a * Math.cos(u2), b * Math.sin(u3), b * Math.cos(u3));
};

export function createMolecule(env) {
  const TX = TEXT.levels.mol, L = TX.labels, I = TX.info, CU = TX.cues;
  const scene = new THREE.Scene();
  scene.environment = env;
  scene.add(new THREE.HemisphereLight(0xffffff, 0xe6e4da, 0.8 * LIGHT));
  const key = new THREE.DirectionalLight(0xffffff, 0.95 * LIGHT);
  key.position.set(-40, 90, 60);
  scene.add(key);
  const back = new THREE.DirectionalLight(0xf2f4ff, 0.3 * LIGHT);
  back.position.set(50, -20, -70);
  scene.add(back);

  const tmp = V(), tmp2 = V(), tmp3 = V(), tmpM = new THREE.Matrix4(), ID = new THREE.Quaternion();
  const white = new THREE.Color(1, 1, 1);

  /* The window: everything shrinks to nothing across its left and right edges, so a molecule
     wrapping round leaves on the right and grows back in on the left. */
  const edge = (x) => smooth(clamp((S.W / 2 - Math.abs(x)) / FEATHER));

  const root = new THREE.Group();
  scene.add(root);
  const cellGroup = new THREE.Group(), solvGroup = new THREE.Group(), hbGroup = new THREE.Group();
  root.add(cellGroup, solvGroup, hbGroup);
  const pigGroups = PIGMENTS.map(() => new THREE.Group());
  pigGroups.forEach((g) => root.add(g));

  const sphere = (w, h) => new THREE.SphereGeometry(1, w, h);
  const cyl = () => new THREE.CylinderGeometry(1, 1, 1, 7, 1, true);
  const elCol = (el) => C(PAL.atoms[el] != null ? PAL.atoms[el] : PAL.atoms.C);
  const HB_COL = C(PAL.bonds.hbond), GLOW_COL = C(PAL.bonds.lonepair);

  /* A stick from A to B, and the half of one from A to the bond's middle (each half in its own atom's colour). */
  const sD = V(), sM = V(), sH = V(), sS = V(), sQ = new THREE.Quaternion();
  function seg(A, B, r, out) {
    sD.subVectors(B, A);
    const len = sD.length();
    sQ.setFromUnitVectors(Y, len > 1e-6 ? sD.divideScalar(len) : Y);
    return out.compose(sM.addVectors(A, B).multiplyScalar(0.5), sQ, sS.set(r, len, r));
  }
  const halfStick = (A, B, r, out) => seg(A, sH.addVectors(A, B).multiplyScalar(0.5), r, out);
  const zeroM = new THREE.Matrix4().makeScale(0, 0, 0);

  const SHADOW_Y = 0.9, SHADOW_R = 2.4;   // Å: just over the hydroxyl O's; a disc's radius under one atom
  const SHADOW_GEO = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const SHADOW_TEX = (() => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, '#fff'); gr.addColorStop(0.45, '#999'); gr.addColorStop(1, '#000');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(cv);
  })();

  const S = { ready: false, cell: null, pigs: [], solv: [], c: 10.4, W: 104, rise: 5.2 };
  const Zs = { tw: 0, last: null, wet: false, dry: 0 };   // tw: seconds the solvent has been here
  const pig = (k) => S.pigs.find((p) => p.key === k);
  let lastT = null, curStep = null;   // the state update() and cue() last saw, for labels and info

  /* ======================= cellulose ======================= */
  function buildCellulose() {
    const ML = globalThis.MolLib, CR = globalThis.ChainRepeat, cello = ML.MOLECULES.cellobiose, SC = ML.SCALE;
    const screw = CR.screwOf(cello, ['O5', 'C1', 'C4'], 'A', 'B');
    console.assert(Math.abs(Math.abs(screw.angle) - 180) < 2, 'pigments: cellulose is not a two-fold ribbon');
    const rise = screw.rise / SC, c = 2 * rise, W = WIN * c;
    S.rise = rise; S.c = c; S.W = W;
    const NRES = 2 * Math.ceil((W + 44) / c / 2);
    const ch = CR.extend(cello, screw, NRES, 'A');
    const nm = ch.names, iN = (n) => nm.indexOf(n);
    const opt = new Set(ch.optH);

    /* chain axis onto +x, the ribbon's thin direction onto z; proper rotations only */
    const q1 = new THREE.Quaternion().setFromUnitVectors(V(...screw.axis).normalize(), V(1, 0, 0));
    const res = ch.residues.map((r) => r.map((p) => V(p[0], p[1], p[2]).divideScalar(SC).applyQuaternion(q1)));
    const all = res.flat(), mid = all.reduce((s, p) => s.add(p), V()).divideScalar(all.length);
    let best = 0, bs = Infinity;
    for (let k = 0; k < 180; k++) {
      const th = (k * Math.PI) / 180, cy = Math.cos(th), sz = Math.sin(th);
      let s = 0;
      for (const p of all) { const d = (p.y - mid.y) * cy + (p.z - mid.z) * sz; s += d * d; }
      if (s < bs) { bs = s; best = th; }
    }
    // the thin direction (0, cos, sin) onto z
    const q2 = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2 - best);
    res.forEach((r) => r.forEach((p) => p.sub(mid).applyQuaternion(q2)));
    /* the hydroxyls: [O, H, the C the O hangs on] */
    const OH = [['O2', 'HO2', 'C2'], ['O3', 'HO3', 'C3'], ['O6', 'HO6', 'C6']].map((x) => x.map(iN));
    // turn the edge with more upward O–H to the top
    const upCount = (sgn) => res.reduce((s, r) => s + OH.filter(([o, h]) => sgn * (r[h].y - r[o].y) > 0 && sgn * r[o].y > 1.5).length, 0);
    if (upCount(-1) > upCount(1)) res.forEach((r) => r.forEach((p) => p.applyAxisAngle(V(1, 0, 0), Math.PI)));
    let topO = -Infinity;
    res.forEach((r) => OH.forEach(([o]) => { topO = Math.max(topO, r[o].y); }));
    const x0 = (res[0][iN('C1')].x + res[NRES - 1][iN('C1')].x) / 2;
    res.forEach((r) => r.forEach((p) => { p.x -= x0; p.y -= topO; }));

    /* a residue past the first shares its O4 with the previous residue's O1: drop the copy and its H */
    const O1 = iN('O1'), O4 = iN('O4'), HO4 = iN('HO4'), C4 = iN('C4');
    const K = Math.round((3 * LANE + 14) / SHEET) | 1;
    const atoms = [], bonds = [], sites = [], siteMap = new Map();
    for (let k = 0; k < K; k++) {
      const z = (k - (K - 1) / 2) * SHEET, sx = (k % 2) * c / 4;
      const idx = [];
      for (let r = 0; r < NRES; r++) {
        idx[r] = [];
        res[r].forEach((p, a) => {
          if (opt.has(a) || (r > 0 && (a === O4 || a === HO4))) { idx[r][a] = -1; return; }
          idx[r][a] = atoms.length;
          atoms.push({ el: ch.el[a], p: V(p.x + sx, p.y, p.z + z) });
        });
        for (const [a, b] of ch.bonds) if (idx[r][a] >= 0 && idx[r][b] >= 0) bonds.push([idx[r][a], idx[r][b]]);
        if (r > 0) bonds.push([idx[r][C4], idx[r - 1][O1]]);
        for (const [o, h, cc] of OH) {
          const io = idx[r][o], ih = idx[r][h];
          if (io < 0 || ih < 0 || atoms[io].p.y < -2.6) continue;   // only the top edge's hydroxyls can reach a pigment
          const s = { k, r, name: nm[o], O: atoms[io].p, H0: atoms[ih].p.clone(), Cc: atoms[idx[r][cc]].p, ih, io, H: atoms[ih].p.clone(), use: 0, to: V() };
          s.cosRest = tmp.subVectors(s.H0, s.O).normalize().dot(tmp2.subVectors(s.O, s.Cc).normalize());
          s.lenOH = s.H0.distanceTo(s.O);
          atoms[ih].site = s;
          atoms[io].top = true;
          s.i = sites.length;
          sites.push(s);
          siteMap.set(`${k}:${r}:${s.name}`, s);
        }
      }
    }
    /* static: everything but the top hydroxyl H's and their O–H halves, which turn toward a pigment */
    const isTopOH = ([a, b]) => !!(atoms[a].site || atoms[b].site);
    const stat = atoms.filter((a) => !a.site), statBonds = bonds.filter((b) => !isTopOH(b));
    /* the chains recede (pale, small); the exposed hydroxyls are the point, so their O keeps its red */
    const CC = C(PAL.atoms.C).lerp(C(0xf3eedf), 0.8), OC = C(PAL.atoms.O).lerp(white, 0.1), OP = C(PAL.atoms.O).lerp(C(0xf3eedf), 0.6), HC = C(PAL.atoms.H);
    const colOf = (el, top) => (el === 'C' ? CC : el === 'O' ? (top ? OC : OP) : HC);
    const rOf = (el, top) => CELL_BALL * PAL.radii[el] / SC * (top ? 1.45 : el === 'H' ? 1.2 : 1);
    const sr = STICK * PAL.radii.C / SC * 0.9;
    const ballMat = new THREE.MeshStandardMaterial({ roughness: 0.6 });
    const stickMat = new THREE.MeshStandardMaterial({ roughness: 0.65 });
    const balls = new THREE.InstancedMesh(sphere(10, 7), ballMat, stat.length);
    stat.forEach((a, i) => { balls.setMatrixAt(i, tmpM.compose(a.p, ID, tmp.setScalar(rOf(a.el, a.top) * edge(a.p.x)))); balls.setColorAt(i, colOf(a.el, a.top)); });
    const sticks = new THREE.InstancedMesh(cyl(), stickMat, statBonds.length * 2);
    statBonds.forEach(([a, b], i) => {
      const A = atoms[a], B = atoms[b], r = sr * Math.min(edge(A.p.x), edge(B.p.x));
      sticks.setMatrixAt(2 * i, halfStick(A.p, B.p, r, tmpM)); sticks.setColorAt(2 * i, colOf(A.el));
      sticks.setMatrixAt(2 * i + 1, halfStick(B.p, A.p, r, tmpM)); sticks.setColorAt(2 * i + 1, colOf(B.el));
    });
    const hBalls = new THREE.InstancedMesh(sphere(10, 7), ballMat, sites.length);
    const hSticks = new THREE.InstancedMesh(cyl(), stickMat, sites.length * 2);
    sites.forEach((s, i) => { hBalls.setColorAt(i, HC); hSticks.setColorAt(2 * i, OC); hSticks.setColorAt(2 * i + 1, HC); });
    [hBalls, hSticks].forEach((m) => m.instanceMatrix.setUsage(THREE.DynamicDrawUsage));
    cellGroup.add(balls, sticks, hBalls, hSticks);
    /* contact search: the surface's heavy atoms and its hydroxyl O's, binned on x–z */
    const BIN = 3.5, grid = new Map(), sgrid = new Map();
    const put = (g, p, v) => { const kk = `${Math.floor(p.x / BIN)},${Math.floor(p.z / BIN)}`; if (!g.has(kk)) g.set(kk, []); g.get(kk).push(v); };
    atoms.forEach((a) => { if (a.el !== 'H' && a.p.y > -6) put(grid, a.p, a); });
    sites.forEach((s) => put(sgrid, s.O, s));
    const near = (g, x, z) => {
      const out = [], bx = Math.floor(x / BIN), bz = Math.floor(z / BIN);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = g.get(`${bx + i},${bz + j}`); if (l) out.push(...l); }
      return out;
    };
    S.cell = { atoms, sites, siteMap, hBalls, hSticks, rOfH: rOf('H'), sr, near, grid, sgrid, K, NRES, balls, sticks };
    updateSites();
  }

  /* each top hydroxyl's H: at rest, or turned (by s.use) to point at a pigment O */
  function updateSites() {
    const { sites, hBalls, hSticks, rOfH, sr } = S.cell;
    for (const s of sites) {
      if (s.use > 0) {
        const u = tmp.subVectors(s.O, s.Cc).normalize();
        const w = tmp2.subVectors(s.to, s.O);
        w.addScaledVector(u, -w.dot(u));
        if (w.lengthSq() > 1e-6) {
          w.normalize();
          const sn = Math.sqrt(1 - s.cosRest * s.cosRest);
          tmp3.copy(u).multiplyScalar(s.cosRest).addScaledVector(w, sn).multiplyScalar(s.lenOH).add(s.O);
          s.H.copy(s.H0).lerp(tmp3, s.use);
        } else s.H.copy(s.H0);
      } else s.H.copy(s.H0);
      const e = edge(s.O.x);
      hBalls.setMatrixAt(s.i, tmpM.compose(s.H, ID, tmp.setScalar(rOfH * e)));
      hSticks.setMatrixAt(2 * s.i, halfStick(s.O, s.H, sr * e, tmpM));
      hSticks.setMatrixAt(2 * s.i + 1, halfStick(s.H, s.O, sr * e, tmpM));
    }
    hBalls.instanceMatrix.needsUpdate = hSticks.instanceMatrix.needsUpdate = true;
  }

  /* ======================= pigments ======================= */
  function extractPigments(c) {
    const n = c.el.length, par = new Int32Array(n).map((_, i) => i);
    const find = (i) => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; };
    const nbrs = Array.from({ length: n }, () => []);
    for (let k = 0; k < c.bonds.length; k += 2) {
      const i = c.bonds[k], j = c.bonds[k + 1];
      nbrs[i].push(j); nbrs[j].push(i);
      const a = find(i), d = find(j);
      if (a !== d) par[a] = d;
    }
    const comps = new Map();
    for (let i = 0; i < n; i++) { const r = find(i); if (!comps.has(r)) comps.set(r, []); comps.get(r).push(i); }
    const CHL = c.classes.indexOf('chlorophyll'), CAR = c.classes.indexOf('carotenoid');
    const heavy = (i) => nbrs[i].filter((j) => c.el[j] !== 'H');
    const P = (i) => V(c.xyz[3 * i], c.xyz[3 * i + 1], c.xyz[3 * i + 2]);
    const cand = { carotene: [], xanthophyll: [], chlA: [], chlB: [] };
    for (const atoms of comps.values()) {
      const cls = c.cls[atoms[0]];
      if (cls !== CHL && cls !== CAR) continue;
      const cnt = (e) => atoms.filter((i) => c.el[i] === e).length;
      const nO = cnt('O'), nC = cnt('C');
      const formyl = atoms.find((i) => c.el[i] === 'O' && heavy(i).length === 1 && c.el[heavy(i)[0]] === 'C' && heavy(heavy(i)[0]).length === 2);
      let k = null;
      if (cls === CAR && nC === 40) k = nO === 0 ? 'carotene' : nO === 2 ? 'xanthophyll' : null;
      if (cls === CHL && nC === 55) k = formyl != null ? 'chlB' : 'chlA';   // C55: the phytol tail resolved whole
      if (!k) continue;
      const pos = atoms.map(P), cen = pos.reduce((s, p) => s.add(p), V()).divideScalar(pos.length);
      const spread = pos.reduce((s, p) => s + p.distanceToSquared(cen), 0) / pos.length;
      cand[k].push({ atoms, pos, cen, spread, formyl, nO, nC });
    }
    /* the most extended of each kind lies flattest */
    return PIGMENTS.map((pg, i) => {
      const list = cand[pg.key];
      console.assert(list.length, `pigments: no whole ${pg.key} in 5XNL`);
      const m = list.reduce((a, b) => (b.spread > a.spread ? b : a));
      console.assert(m.nO === pg.O, `pigments: ${pg.key} has ${m.nO} O in 5XNL, model.js says ${pg.O}`);
      const loc = new Map(m.atoms.map((g, k) => [g, k]));
      const bonds = [];
      for (const [g, k] of loc) for (const j of nbrs[g]) if (j > g && loc.has(j)) bonds.push([k, loc.get(j)]);
      const el = m.atoms.map((g) => c.el[g]);
      const mg = el.indexOf('Mg');
      const local = m.pos.map((p) => p.clone().sub(m.cen));
      return {
        i, key: pg.key, el, bonds, local, nC: m.nC, nO: m.nO,
        O: el.map((e, k) => (e === 'O' ? k : -1)).filter((k) => k >= 0),
        formyl: m.formyl != null ? loc.get(m.formyl) : -1,
        w: local.map((p) => (mg >= 0 && p.distanceTo(local[mg]) > HEAD ? TAIL : 1)),
      };
    });
  }

  /* Rest pose: flat, O down (rotation search), then the spot with the most H-bonds (placement search). */
  function placePigment(p) {
    const R = rng(1009 + 77 * p.i), q = new THREE.Quaternion(), n = p.local.length;
    const rot = p.local.map(() => V());
    const oriScore = () => {
      let y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const v of rot) { y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); z0 = Math.min(z0, v.z); z1 = Math.max(z1, v.z); }
      let s = 2 * (y1 - y0) + 0.8 * Math.max(0, z1 - z0 - 14);
      if (p.O.length) s += 1.2 * p.O.reduce((a, k) => a + rot[k].y - y0, 0) / p.O.length;
      if (p.formyl >= 0) s += 1.5 * (rot[p.formyl].y - y0);
      return s;
    };
    const cands = [];
    for (let t = 0; t < 5000; t++) {
      randQuat(R, q);
      for (let k = 0; k < n; k++) rot[k].copy(p.local[k]).applyQuaternion(q);
      cands.push({ q: q.clone(), s: oriScore() });
    }
    cands.sort((a, b) => a.s - b.s);
    const zl = LAYOUT[p.key][0] * LANE, xl = LAYOUT[p.key][1];
    const { near, grid, sgrid } = S.cell;
    let best = null;
    const used = new Set(), at = V(), d = V(), u = V();
    for (const cd of cands.slice(0, 36)) {
      for (let k = 0; k < n; k++) rot[k].copy(p.local[k]).applyQuaternion(cd.q);
      for (let dx = 0; dx < S.c; dx += 0.5) for (let dz = -3; dz <= 3; dz += 0.75) {
        const X = xl + dx, Zc = zl + dz;
        let yS = -Infinity;
        for (let k = 0; k < n; k++) {
          const isO = p.el[k] === 'O';
          for (const a of near(grid, X + rot[k].x, Zc + rot[k].z)) {
            const r = isO && a.el === 'O' ? OO[0] + 0.15 : 3.3;
            const dd = (a.p.x - X - rot[k].x) ** 2 + (a.p.z - Zc - rot[k].z) ** 2;
            if (dd < r * r) yS = Math.max(yS, a.p.y + Math.sqrt(r * r - dd) - rot[k].y);
          }
        }
        if (yS === -Infinity) continue;
        used.clear();
        const hb = [];
        for (const k of p.O) {
          at.set(X + rot[k].x, yS + rot[k].y, Zc + rot[k].z);
          let bs = null, bd = Infinity;
          for (const s of near(sgrid, at.x, at.z)) {
            if (used.has(s)) continue;
            const dist = s.O.distanceTo(at);
            if (dist < OO[0] || dist > OO[1]) continue;
            const ang = THREE.MathUtils.radToDeg(u.subVectors(s.O, s.Cc).normalize().angleTo(d.subVectors(at, s.O)));
            if (ang < HB_ANG[0] || ang > HB_ANG[1]) continue;
            if (dist < bd) { bd = dist; bs = s; }
          }
          if (bs) { used.add(bs); hb.push({ k, s: bs }); }
        }
        let meanY = 0;
        for (let k = 0; k < n; k++) meanY += yS + rot[k].y;
        meanY /= n;
        const score = 10 * hb.length + (hb.some((h) => h.k === p.formyl) ? 6 : 0) - 0.5 * cd.s - 0.3 * meanY;
        if (!best || score > best.score) best = { score, q: cd.q, X, Z: Zc, y: yS, hb: hb.map((h) => ({ k: h.k, key: [h.s.k, h.s.r, h.s.name] })) };
      }
    }
    p.rest = p.local.map((v) => v.clone().applyQuaternion(best.q).add(V(best.X, best.y, best.Z)));
    p.c = p.rest.reduce((s, v) => s.add(v), V()).divideScalar(n);
    p.top = Math.max(...p.rest.map((v) => v.y)) - p.c.y;
    p.hb = best.hb;
    const R2 = rng(31 + p.i);
    p.tumble = V(R2() - 0.5, R2() - 0.5, R2() - 0.5).normalize();
  }

  function buildPigments(c) {
    S.pigs = extractPigments(c);
    const SC = globalThis.MolLib.SCALE;
    const ballR = (el) => BALL * PAL.radii[el] / SC;
    const sr = STICK * PAL.radii.C / SC;
    for (const p of S.pigs) {
      placePigment(p);
      const tint = C(PIGMENTS[p.i].color);
      const cCol = C(PAL.atoms.C).lerp(tint, 0.5);
      const colOf = (el) => (el === 'C' ? cCol : elCol(el));
      p.r = p.el.map((e, k) => ballR(e === 'Mg' ? 'Mg' : e) * p.w[k] * (e === 'O' ? O_BIG : e === 'Mg' ? 2.2 : 1));
      const mat = new THREE.MeshStandardMaterial({ roughness: 0.42 });
      const smat = new THREE.MeshStandardMaterial({ roughness: 0.5 });
      p.balls = new THREE.InstancedMesh(sphere(14, 10), mat, p.el.length * 2);
      p.sticks = new THREE.InstancedMesh(cyl(), smat, p.bonds.length * 4);
      for (let cp = 0; cp < 2; cp++) {
        p.el.forEach((e, k) => p.balls.setColorAt(cp * p.el.length + k, colOf(e)));
        p.bonds.forEach(([a, b], j) => {
          const base = cp * p.bonds.length * 2 + 2 * j;
          p.sticks.setColorAt(base, colOf(p.el[a])); p.sticks.setColorAt(base + 1, colOf(p.el[b]));
        });
      }
      p.sr = p.bonds.map(([a, b]) => sr * Math.min(p.w[a], p.w[b]));
      [p.balls, p.sticks].forEach((m) => { m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); pigGroups[p.i].add(m); });
      p.now = p.rest.map((v) => v.clone());
      p.e = p.rest.map(() => 1);
      p.copyShift = [0, 0];
      /* a soft contact shadow, one disc under each atom: dark and tight while held, faint and wide while carried */
      p.shadow = new THREE.InstancedMesh(SHADOW_GEO, new THREE.MeshBasicMaterial({ color: C(0x34402f), alphaMap: SHADOW_TEX, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }), p.el.length * 2);
      p.shadow.frustumCulled = false;
      p.shadow.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      p.shadow.renderOrder = 1;
      pigGroups[p.i].add(p.shadow);
    }
    console.assert(pig('carotene').hb.length === 0, 'pigments: β-carotene has no O to H-bond');
  }

  /* H-bond dashes and the glow on a bonded O: up to every O of every pigment, in both copies */
  const NSEG = 3;
  let dashes = null, glows = null;
  function buildBonds() {
    const nMax = S.pigs.reduce((s, p) => s + p.hb.length, 0) * 2;
    const dMat = new THREE.MeshBasicMaterial({ color: HB_COL, toneMapped: false });
    dashes = new THREE.InstancedMesh(cyl(), dMat, Math.max(1, nMax * NSEG));
    // drawn from the inside only, so the halo rings the atom without tinting it
    const gMat = new THREE.MeshBasicMaterial({ color: GLOW_COL, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.BackSide, toneMapped: false });
    glows = new THREE.InstancedMesh(sphere(18, 14), gMat, Math.max(1, 2 * nMax));
    glows.count = 0;
    [dashes, glows].forEach((m) => { m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); hbGroup.add(m); });
  }

  /* ======================= solvent ======================= */
  function buildSolvent() {
    const R = rng(5150), mols = [];
    /* hexane: a zig-zag of six C (C–C 1.53 Å, 112°); acetone: C=O 1.21 Å on a C with two CH3 at 120°. Heavy atoms only. */
    const hx = Array.from({ length: 6 }, (_, i) => V((i - 2.5) * 1.53 * Math.sin(0.977), (i % 2 ? 0.5 : -0.5) * 1.53 * Math.cos(0.977), 0));
    const ac = [V(0, 0, 0), V(0, 1.21, 0), V(-1.51 * Math.sin(Math.PI / 3), -1.51 * 0.5, 0), V(1.51 * Math.sin(Math.PI / 3), -1.51 * 0.5, 0)];
    const shapes = { hex: { at: hx, el: hx.map(() => 'C'), b: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]] }, ace: { at: ac, el: ['C', 'O', 'C', 'C'], b: [[0, 1], [0, 2], [0, 3]] } };
    const zMax = (S.cell.K - 1) / 2 * SHEET - 4, Wd = S.W + 24;
    for (let j = 0; j < N_HEX + N_ACE; j++) {
      const sh = j < N_HEX ? shapes.hex : shapes.ace;
      mols.push({ sh, x: R() * Wd, y: 3 + R() * 13, z: (R() * 2 - 1) * zMax, q: randQuat(R, new THREE.Quaternion()), ax: V(R() - 0.5, R() - 0.5, R() - 0.5).normalize(), spin: 0.2 + R() * 0.5, ph: R() * 6.3, gone: 0.05 + R() * 0.85 });
    }
    const na = mols.reduce((s, m) => s + m.sh.at.length, 0), nb = mols.reduce((s, m) => s + m.sh.b.length, 0);
    const SC = globalThis.MolLib.SCALE;
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.5, transparent: true, opacity: 0.55, depthWrite: false });
    const balls = new THREE.InstancedMesh(sphere(8, 6), mat, na), sticks = new THREE.InstancedMesh(cyl(), mat, nb);
    const cC = C(0x7fa6cc), oC = C(PAL.atoms.O).lerp(white, 0.3);
    let ia = 0, ib = 0;
    for (const m of mols) {
      m.ia = ia; m.ib = ib;
      m.sh.el.forEach((e) => balls.setColorAt(ia++, e === 'O' ? oC : cC));
      m.sh.b.forEach(() => sticks.setColorAt(ib++, cC));
    }
    [balls, sticks].forEach((x) => { x.frustumCulled = false; x.instanceMatrix.setUsage(THREE.DynamicDrawUsage); solvGroup.add(x); });
    S.solv = { mols, balls, sticks, Wd, rC: 0.95 * PAL.radii.C / SC, rO: 1.05 * PAL.radii.O / SC, sr: 0.38 * PAL.radii.C / SC };
    S.solv.zMax = zMax;
  }

  function build(c) {
    buildCellulose();
    buildPigments(c);
    buildBonds();
    buildSolvent();
    S.ready = true;
  }
  Promise.all([
    fetch(COF).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); }),
    CLASSIC.filter(([k]) => !has(k)).reduce((p, [, src]) => p.then(() => loadClassic([src])), Promise.resolve()),
  ]).then(([c]) => build(c)).catch((e) => console.error('pigments molecule: could not build', e));

  /* ======================= state ======================= */
  const rfOf = (t, i) => mobileFraction((t && t.rf && t.rf[i] != null) ? t.rf[i] : PIGMENTS[i].rf);
  /* where a pigment is in its loop: dx (Å along the flow), lift, tumble, g (H-bond strength) and the site it bonds at */
  function loopState(i, f, tm) {
    const c = S.c, D = TRAVEL, ph = 0.75 * (1 - f) * LAYOUT[PIGMENTS[i].key][2];
    const tau = tm / PERIOD + ph, k = Math.floor(tau), u = tau - k;
    const site = (kk) => Math.round((f * D * kk) / c);
    const s0 = site(k), s1 = site(k + 1);
    if (u < 1 - f) return { dx: s0 * c, lift: 0, tumble: 0, g: 1, s: s0, moving: false };
    const m = (u - (1 - f)) / f, gu = clamp((m - GLIDE[0]) / (GLIDE[1] - GLIDE[0]));
    const e = 0.6 * gu + 0.4 * smooth(gu);
    return {
      dx: c * (s0 + (s1 - s0) * e),
      lift: LIFT * ramp(m, 0, GLIDE[0] + 0.02) * (1 - ramp(m, GLIDE[1] - 0.02, 1)),
      tumble: Math.sin(Math.PI * gu) * 0.45,
      g: m < 0.5 ? 1 - ramp(m, 0, 0.04) : ramp(m, 0.96, 1),   // H-bonds break and form at contact
      s: m < 0.5 ? s0 : s1,
      moving: m > GLIDE[0] * 0.5 && m < 1 - GLIDE[0] * 0.5,
    };
  }

  function phaseOf(t) {
    t = t || {};
    const wet = !!t.hung && (t.front || 0) >= ORIGIN;
    return { wet, line: clamp(t.line || 0), dry: clamp(t.dry || 0) };
  }

  function stateOf(i, t) {
    const ph = phaseOf(t), f = rfOf(t, i);
    const appear = ramp(ph.line, 0.03 + 0.07 * i, 0.3 + 0.07 * i);
    let st = { dx: 0, lift: 0, tumble: 0, g: 1, s: 0, moving: false };
    if (ph.wet) {
      st = loopState(i, f, Math.max(0, Zs.tw - ARRIVE * 0.6));
      const settle = ramp(ph.dry, 0.2, 0.7);
      if (settle > 0) {
        const sS = Math.round(st.dx / S.c);
        st.dx += (sS * S.c - st.dx) * settle;
        st.lift *= 1 - settle; st.tumble *= 1 - settle;
        if (settle > 0.5) { st.s = sS; st.g = Math.max(st.g, ramp(settle, 0.5, 1)); }
        st.moving = st.moving && settle < 0.3;
      }
    }
    st.appear = appear;
    st.g *= ramp(appear, 0.75, 1);
    return st;
  }

  /* ======================= posing ======================= */
  const tq = new THREE.Quaternion();
  function posePigment(p, st) {
    const n = p.el.length;
    const drop = 16 * (1 - smooth(st.appear)), sc = st.appear > 0.001 ? 0.55 + 0.45 * st.appear : 0;
    tq.setFromAxisAngle(p.tumble, st.tumble);
    const cx = p.c.x + st.dx;
    const n0 = Math.round(cx / S.W), x0 = cx - n0 * S.W;
    p.copyShift[0] = n0;
    p.copyShift[1] = x0 > 0 ? n0 + 1 : n0 - 1;
    p.x = x0;
    for (let k = 0; k < n; k++) p.now[k].copy(p.rest[k]).sub(p.c).applyQuaternion(tq).multiplyScalar(sc).add(p.c).add(tmp.set(st.dx, st.lift + drop, 0));
    for (let cp = 0; cp < 2; cp++) {
      const sh = -p.copyShift[cp] * S.W;
      for (let k = 0; k < n; k++) {
        tmp2.copy(p.now[k]); tmp2.x += sh;
        p.e[k] = edge(tmp2.x);
        p.balls.setMatrixAt(cp * n + k, sc ? tmpM.compose(tmp2, ID, tmp3.setScalar(p.r[k] * sc * p.e[k])) : zeroM);
      }
      p.bonds.forEach(([a, b], j) => {
        const base = cp * p.bonds.length * 2 + 2 * j;
        if (!sc) { p.sticks.setMatrixAt(base, zeroM); p.sticks.setMatrixAt(base + 1, zeroM); return; }
        const A = V().copy(p.now[a]), B = V().copy(p.now[b]);
        A.x += sh; B.x += sh;
        const r = p.sr[j] * sc * Math.min(p.e[a], p.e[b]);
        p.sticks.setMatrixAt(base, halfStick(A, B, r, tmpM));
        p.sticks.setMatrixAt(base + 1, halfStick(B, A, r, tmpM));
      });
    }
    p.balls.instanceMatrix.needsUpdate = p.sticks.instanceMatrix.needsUpdate = true;
    const up = st.lift / LIFT, rs = SHADOW_R * (1 + 0.6 * up) * sc;
    for (let cp = 0; cp < 2; cp++) {
      const sh = -p.copyShift[cp] * S.W;
      for (let k = 0; k < n; k++) {
        tmp2.set(p.now[k].x + sh, SHADOW_Y, p.now[k].z);
        p.shadow.setMatrixAt(cp * n + k, tmpM.compose(tmp2, ID, tmp3.setScalar(rs * edge(tmp2.x) * p.w[k])));
      }
    }
    p.shadow.instanceMatrix.needsUpdate = true;
    p.shadow.material.opacity = 0.075 * (1 - 0.7 * up) * sc;
    p.vis = sc > 0;
  }

  let nDash = 0, nGlow = 0;
  function poseBonds(time) {
    const { siteMap, NRES } = S.cell;
    for (const s of S.cell.sites) s.use = 0;
    nDash = 0; nGlow = 0;
    const pulse = 0.75 + 0.25 * Math.sin(time * 3.2);
    for (const p of S.pigs) {
      const st = p.st;
      if (!p.vis || st.g <= 0.01) continue;
      for (const h of p.hb) {
        for (let cp = 0; cp < 2; cp++) {
          const r = h.key[1] + 2 * (st.s - p.copyShift[cp] * WIN);
          const s = r >= 0 && r < NRES ? siteMap.get(`${h.key[0]}:${r}:${h.key[2]}`) : null;
          if (!s) continue;
          const O = tmp.copy(p.now[h.k]); O.x -= p.copyShift[cp] * S.W;
          s.use = Math.max(s.use, st.g); s.to.copy(O);
          s.pending = (s.pending || []);
          const g = st.g * edge(O.x);
          s.pending.push({ O: O.clone(), g });
          glows.setMatrixAt(nGlow++, tmpM.compose(O, ID, tmp2.setScalar(2.0 * g * pulse)));
          glows.setMatrixAt(nGlow++, tmpM.compose(s.O, ID, tmp2.setScalar(1.45 * g * pulse)));
        }
      }
    }
    updateSites();
    /* dashes from the turned H to the pigment's O */
    for (const s of S.cell.sites) {
      if (!s.pending) continue;
      for (const { O, g } of s.pending) {
        const A = s.H;
        for (let j = 0; j < NSEG; j++) {
          const a = (j + 0.2) / NSEG, b = (j + 0.8) / NSEG;
          const P0 = V().lerpVectors(A, O, a), P1 = V().lerpVectors(A, O, b);
          dashes.setMatrixAt(nDash++, seg(P0, P1, 0.3 * g, tmpM));
        }
      }
      s.pending = null;
    }
    dashes.count = nDash; glows.count = nGlow;
    dashes.instanceMatrix.needsUpdate = glows.instanceMatrix.needsUpdate = true;
  }

  const sq = new THREE.Quaternion();
  function poseSolvent(time) {
    const { mols, balls, sticks, Wd, rC, rO, sr } = S.solv;
    const a = clamp(Zs.tw / ARRIVE), front = -S.W / 2 - 12 + a * (S.W + 30);
    const present = Zs.wet ? 1 : 0;
    const fade = Zs.dry;
    const flow = TRAVEL / ((GLIDE[1] - GLIDE[0]) * PERIOD);   // a dissolved pigment glides at the solvent's speed
    for (const m of mols) {
      const x = ((m.x + flow * Zs.tw) % Wd) - Wd / 2;
      const show = present && x < front && m.gone > fade;
      const s = show ? (1 - ramp(fade, m.gone - 0.15, m.gone)) * edge(x) : 0;
      sq.setFromAxisAngle(m.ax, time * m.spin + m.ph).multiply(m.q);
      const cen = tmp3.set(x, m.y + Math.sin(time * 0.9 + m.ph) * 0.8, m.z);
      const pts = m.sh.at.map((v) => v.clone().applyQuaternion(sq).add(cen));
      pts.forEach((p, k) => balls.setMatrixAt(m.ia + k, s ? tmpM.compose(p, ID, tmp.setScalar((m.sh.el[k] === 'O' ? rO : rC) * s)) : zeroM));
      m.sh.b.forEach(([i, j], k) => sticks.setMatrixAt(m.ib + k, s ? seg(pts[i], pts[j], sr * s, tmpM) : zeroM));
    }
    balls.instanceMatrix.needsUpdate = sticks.instanceMatrix.needsUpdate = true;
  }

  function update(t, time = 0) {
    lastT = t; curStep = t ? t.step : null;
    if (!S.ready) return;
    const ph = phaseOf(t);
    const dt = Zs.last == null ? 0 : clamp(time - Zs.last, 0, 0.1);
    Zs.last = time;
    if (!ph.wet) Zs.tw = 0;
    else Zs.tw += dt * (1 - smooth(clamp(ph.dry / 0.6)));
    Zs.wet = ph.wet; Zs.dry = ph.dry;
    for (const p of S.pigs) { p.st = stateOf(p.i, t); posePigment(p, p.st); }
    poseBonds(time);
    poseSolvent(time);
  }

  /* ======================= labels, interactives, views, cues ======================= */
  const pill = (i) => `<span style="color:${PIGMENTS[i].color}">●</span> `;
  const HB_HEX = hexOf(PAL.bonds.hbond);
  const rfStr = (i, t) => rfOf(t, i).toFixed(2);
  const CHIP = 'display:inline-block;padding:0 6px;border-radius:7px;font-weight:600;';
  const SOLV_HEX = '#d9e8f6';
  const subOf = (i) => {
    const p = S.pigs[i], st = p && p.st;
    const state = st && st.moving
      ? `<span style="${CHIP}background:${SOLV_HEX};color:#29435e">→ ${L.moving}</span>`
      : `<span style="${CHIP}background:${HB_HEX};color:#fff">${L.held}</span>`;
    return fmt(L.sub, { o: PIGMENTS[i].O, rf: rfStr(i, lastT), state });
  };
  /* above the molecule; chlorophyll b's tag steps away from its formyl so the formyl's tag has room */
  const anchorOf = (p, up = 3.5) => {
    if (!p || !p.st) return V();
    const off = p.formyl >= 0 ? Math.sign(p.c.x - p.rest[p.formyl].x) * 9 : 0;
    // a molecule straddling the window's edge keeps its tag on the part still inside
    return V(clamp(p.x + off, -S.W / 2 + 10, S.W / 2 - 10), p.c.y + p.st.lift + p.top + up + 16 * (1 - smooth(p.st.appear)), p.c.z);
  };
  const pigShown = (i) => S.ready && S.pigs[i] && S.pigs[i].vis;
  const chlB = () => pig('chlB');
  const iOf = (k) => PIGMENTS.findIndex((p) => p.key === k);
  const formylAt = () => {
    const p = chlB();
    if (!p || p.formyl < 0) return V();
    const v = p.now[p.formyl].clone();
    v.x -= p.copyShift[0] * S.W;
    return v;
  };
  /* an H-bond to point at: chlorophyll a's or b's first, when it is drawn */
  const hbAnchor = () => {
    for (const p of [pig('chlA'), pig('chlB')]) {
      if (!p || !p.vis || !p.hb.length || p.st.g < 0.9 || Math.abs(p.x) > S.W / 2 - 14) continue;
      const v = p.now[p.hb[0].k].clone();
      v.x -= p.copyShift[0] * S.W;
      return v.add(V(0, -1.2, 0));
    }
    return null;
  };
  /* a top hydroxyl near the middle of the close view, for the line step's OH tag */
  let ohS = null;
  const ohSite = () => {
    if (!ohS && S.cell) ohS = S.cell.sites.reduce((a, b) => (b.O.distanceToSquared(V(2, 0, 12)) < a.O.distanceToSquared(V(2, 0, 12)) ? b : a));
    return ohS;
  };
  const labels = [
    ...PIGMENTS.map((pg, i) => ({
      key: pg.key, text: pill(i) + L[pg.key].text, sub: () => subOf(i),
      anchor: () => anchorOf(S.pigs[i]), show: () => pigShown(i),
    })),
    { key: 'formyl', text: L.formyl.text, sub: L.formyl.sub, anchor: () => formylAt(),
      show: () => pigShown(iOf('chlB')) && ['ask', 'measure', null, 'develop', 'mark'].includes(curStep) && !chlB().st.moving && edge(formylAt().x) > 0.6 },
    { key: 'hbond', text: L.hbond.text, sub: L.hbond.sub, anchor: () => hbAnchor() || V(),
      show: () => S.ready && ['load', 'solvent', 'hang'].includes(curStep) && !!hbAnchor() },
    { key: 'cellulose', text: L.cellulose.text, sub: L.cellulose.sub, anchor: () => V(-S.W / 2 + 12, 0.5, 0.5 * LANE + 6),
      show: () => S.ready && !Zs.wet },
    { key: 'oh', text: L.oh.text, sub: L.oh.sub, anchor: () => (ohSite() ? ohSite().H.clone() : V()),
      show: () => S.ready && curStep === 'line' },
    { key: 'solvent', text: L.solvent.text, sub: L.solvent.sub, anchor: () => V(S.W / 2 - 14, 12, -1.5 * LANE - 6),
      show: () => S.ready && Zs.wet && Zs.tw > ARRIVE * 0.5 && Zs.tw < ARRIVE + 5 && Zs.dry < 0.5 },
  ];

  const pigInfo = (i) => () => {
    const p = S.pigs[i], f = rfOf(lastT, i);
    return { title: I[PIGMENTS[i].key].title, text: fmt(I[PIGMENTS[i].key].text, { o: PIGMENTS[i].O, c: p ? p.nC : '', rf: f.toFixed(2), held: Math.round((1 - f) * 100), oa: PIGMENTS[iOf('chlA')].O }) };
  };
  const interactives = [
    ...pigGroups.map((g, i) => ({ root: g, priority: 3, info: pigInfo(i) })),
    { root: hbGroup, priority: 4, info: () => I.hbond },
    { root: cellGroup, priority: 1, info: () => ({ title: I.cellulose.title, text: fmt(I.cellulose.text, { rise: S.rise.toFixed(1) }) }) },
    { root: solvGroup, priority: 2, info: () => I.solvent },
  ];

  /* one per step (line load solvent hang develop mark measure ask) plus the complete card */
  const OVER = { pos: V(0, 150, 164), target: V(0, 3, -2) };
  const CELL = { pos: V(-14, 44, 90), target: V(-4, -2, 8) };
  const views = [CELL, OVER, OVER, OVER, OVER, OVER, OVER, OVER, OVER];

  function cue(t) {
    if (!t) return null;
    lastT = t;
    curStep = t.step;
    const ph = phaseOf(t);
    const rf = (i) => rfOf(t, i).toFixed(2);
    switch (t.step) {
      case 'line': return { text: CU.line, mark: 'oh' };
      case 'load': return ph.line < 0.05 ? { text: CU.loadWait, mark: 'cellulose' } : { text: CU.load, mark: 'hbond' };
      case 'solvent': return { text: CU.solvent, mark: 'hbond' };
      case 'hang': return { text: CU.hang, mark: 'cellulose' };
      case 'develop': {
        if (!ph.wet) return { text: CU.hang, mark: 'cellulose' };
        if (Zs.tw < ARRIVE + 1.5) return { text: CU.arrive, mark: 'solvent' };
        const d = clamp(t.dev || 0);
        if (d < 0.4) return { text: CU.carotene, mark: 'carotene' };
        if (d < 0.7) return { text: CU.chl, mark: 'formyl' };
        return { text: CU.loop, mark: 'chlA' };
      }
      case 'mark': return ph.dry < 0.9 ? { text: CU.drying, mark: 'chlB' } : { text: CU.dried, mark: 'chlB' };
      case 'measure': return { text: fmt(CU.measure, { a: rf(iOf('carotene')), b: rf(iOf('chlB')) }), mark: 'carotene' };
      case 'ask': return { text: CU.ask, mark: 'formyl' };
      default: return { text: CU.done, mark: 'formyl' };
    }
  }

  return { scene, update, labels, interactives, views, cue, fov: 26, near: 1, far: 2000, minDist: 30, maxDist: 520 };
}
