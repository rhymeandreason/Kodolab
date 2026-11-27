/* Titration and delivery glassware: the class A burette with its PTFE stopcock, the double
 * (butterfly) burette clamp for the ring stand, volumetric and Mohr pipettes, and the red
 * three-valve pipette bulb. Every glass piece has `liquid` (core/liquid.js), and its printed
 * marks are placed from that liquid's own volume table, so a mark reads what it holds.
 *
 *   const b = makeBurette(mat, { capacity: 50 });     // 25, 10 too
 *   b.setReading(12.35); b.reading();                 // mL on the printed scale (0 at the top)
 *   b.liquid.setVolume(37.65);                        // the same: volume above the cap line
 *   b.setStopcock(1); b.setDrop(0.6);                 // open; a drop forming at the tip
 *   const c = st.attach(makeBuretteClamp(mat), 40);   // on makeRingStand's rod, slots along ±z
 *   c.hold(b, 0);                                     // burette into slot 0, jaws closed on it
 *   const p = makeVolumetricPipette(mat, { capacity: 10 }); p.liquid.setVolume(10);   // to the ring
 *   const m = makeMohrPipette(mat, { capacity: 10 }); m.setReading(3.2);
 *   const q = makePipetteBulb(mat); q.fit(p);          // on the pipette's top
 *   q.setSqueeze(0.8); q.setValve('S', 1);
 *
 * Origins: a burette's and a pipette's is the tip; the clamp's the stand-rod axis (it reaches
 * along +x, as every stand.js part does); the bulb's the mouth of its nose. Burette and pipettes
 * have capacity (mL), height (top of the tube) and anchors.floor at the liquid's floor. */
import * as THREE from 'three';
import { V3, clamp, lerp } from '../core/math.js';
import { FONT } from '../core/canvas.js';
import { mesh, wrapLabel, lathe, rbox } from '../core/geometry.js';
import { makeLiquid } from '../core/liquid.js';
import { toLinear } from '../materials.js';

const BLUE = 'rgba(29,72,160,0.95)', AMBER = 'rgba(150,78,18,0.95)', WHITE = 'rgba(255,255,255,0.97)';
const INK = { blue: BLUE, amber: AMBER, white: WHITE };
const WATER = toLinear('#8cc4ee');
const PTFE = toLinear('#f3f2ee');
const CAST = toLinear('#8b939c');

function shell(g, geo, m) {
  const s = mesh(geo, m, { cast: false });
  s.renderOrder = 3; g.add(s);
  return s;
}

/** Print on a band of a tube of radius r. draw(c, P): P.k px per cm, P.W cm across, P.x(cm), P.y(local y). */
function printBand(g, { r, y0, y1, arc, center = 0, order = 5, ppc = 140 }, draw) {
  const W = arc * r, H = y1 - y0, k = Math.min(ppc, 8192 / H, 2048 / W);
  const w = Math.max(8, Math.round(W * k)), h = Math.round(H * k);
  const m = wrapLabel({ rTop: r, rBot: r, y0, y1, arc, center, w, h, order, draw: (c) => {
    c.clearRect(0, 0, w, h);
    draw(c, { k, W, x: (cm) => cm * k, y: (ly) => (y1 - ly) * k });
  } });
  g.add(m);
  return m;
}

function setInk(c, color, k, size, weight = 700) {
  c.fillStyle = c.strokeStyle = color;
  c.shadowColor = color === WHITE ? 'rgba(20,32,48,0.95)' : 'transparent';
  c.shadowBlur = 0.03 * k;
  if (size) { c.font = `${weight} ${size * k}px ${FONT}`; c.textBaseline = 'middle'; }
}

const near = (v, s) => s > 0 && Math.abs(v / s - Math.round(v / s)) < 1e-6;
const fmt = (v) => (near(v, 1) ? String(Math.round(v)) : near(v, 0.1) ? v.toFixed(1) : v.toFixed(2));

/** Lines every `minor` from `from` to `to` (readings), longer at `mid`, numbered at `num` just above the line. */
function drawScale(c, P, { yOf, from, to, minor, mid, num, lens, font, color, full = false }) {
  const k = P.k;
  setInk(c, color, k, font);
  c.textBaseline = 'bottom';
  c.lineWidth = Math.max(1.5, 0.028 * k);
  for (let i = 0, n = Math.round((to - from) / minor); i <= n; i++) {
    const v = from + i * minor, y = P.y(yOf(v)), big = near(v, num);
    const L = (big ? (full ? P.W : lens[2]) : near(v, mid) ? lens[1] : lens[0]) * k;
    c.beginPath(); c.moveTo(0, y); c.lineTo(L, y); c.stroke();
    if (big) c.fillText(fmt(v), P.x(lens[1] + 0.06), y - 0.03 * k);
  }
}

/** Frustum volume of an [r, y] profile (cm³ = mL). */
const vol = (pts) => pts.reduce((v, [r1, y1], i) => (i ? v + Math.PI / 3 * (y1 - pts[i - 1][1]) * (r1 * r1 + r1 * pts[i - 1][0] + pts[i - 1][0] ** 2) : 0), 0);

/** A concave water meniscus riding a liquid's surface in a tube of inner radius ri (gradcyl's, for narrow bores). */
function addMeniscus(mat, g, liquid, ri, color) {
  const lc = 0.27, mh = Math.min(0.2, ri * 0.32), r0 = Math.max(0.001, ri - 4 * lc), prof = [];
  for (let i = 0; i <= 14; i++) { const rr = lerp(r0, ri - 0.012, (i / 14) ** 0.6); prof.push([rr, mh * Math.exp(-(ri - rr) / lc) - mh * Math.exp(-(ri - r0) / lc)]); }
  const men = mesh(lathe(prof, 28), mat.make.liquid(color, 0.55, { roughness: 0.06 }), { cast: false, receive: false });
  men.renderOrder = 1; men.frustumCulled = false; men.userData.noSketch = true;
  const up = new THREE.Vector3(), T = new THREE.Matrix4(), S = new THREE.Matrix4().makeScale(1e-5, 1e-5, 1e-5);
  men.onBeforeRender = () => {
    up.setFromMatrixColumn(g.matrixWorld, 1).normalize();
    const off = liquid.level <= 0.05 || liquid.pour > 0 || up.y < Math.cos(0.18);
    T.makeTranslation(0, liquid.floor + liquid.level, 0);
    men.matrixWorld.multiplyMatrices(g.matrixWorld, off ? S : T);
  };
  g.add(men);
  return men;
}

/** Keep extra liquid meshes (a filled tip, a meniscus, a drop) in the liquid's colour. */
function follow(liquid, meshes) {
  const cloud = liquid.setCloud.bind(liquid);
  liquid.setCloud = (k) => {
    cloud(k);
    for (const m of meshes) { m.material.color.copy(liquid.mesh.material.color); m.material.opacity = liquid.mesh.material.opacity; }
    return liquid;
  };
  liquid.setCloud(liquid.cloud);
}

/* ----- burette ----- */

// inner radius, outer radius, minor / mid / numbered (mL), class A tolerance (ISO 385)
const BURETTES = {
  50: [0.53, 0.65, 0.1, 0.5, 1, '±0.05'],
  25: [0.4, 0.52, 0.1, 0.5, 1, '±0.03'],
  10: [0.28, 0.4, 0.05, 0.1, 1, '±0.02'],
};

/** Class A burette, cap 50 (default) / 25 / 10 mL: a straight bore whose length sets the scale
 *  (cap / πr², 57 cm on a 50), numbered 0 at the top down to cap, the numbered lines carried round
 *  the tube; a glass stopcock barrel with a white PTFE key, a paddle handle and a blue nut; a drip
 *  tip. ink 'blue', 'amber' or 'white'.
 *  liquid.setVolume(mL) is the volume above the cap line, so the meniscus reads cap - mL;
 *  setReading(r) / reading() do that in reading terms. While there is any liquid the tip and the
 *  part below the cap line are full, as in a burette ready to titrate.
 *  setStopcock(0..1): 0 shut (handle across the tube), 1 open (handle along it).
 *  setDrop(0..1) grows a drop on the tip. markY(r) = local y of reading r.
 *  anchors: tip, top, stopcock, zero, grip (the 70% line, where a clamp usually goes). */
export function makeBurette(mat, { capacity, cap = capacity ?? 50, ink = 'blue', liquidColor = WATER, stopcock = 0 } = {}) { // cap: alias, removed after migration
  if (!BURETTES[cap]) cap = 50;
  const [ri, ro, minor, mid, num, tol] = BURETTES[cap];
  const g = new THREE.Group(), col = INK[ink] || BLUE;
  const scaleL = cap / (Math.PI * ri * ri);
  const yS = 7.6, yCap = yS + 5.0, yZero = yCap + scaleL, yTop = yZero + 4.6;
  const markY = (r) => yZero - (r / cap) * scaleL;

  // tube, above the stopcock: a short stem, a cone out to the bore, a fire-polished bead at the top
  const upper = [[0.3, yS + 0.5], [0.3, yS + 1.4], [ro, yS + 3.4], [ro, yTop - 0.14], [ro + 0.04, yTop - 0.07], [ro + 0.01, yTop],
    [ri, yTop], [ri, yS + 3.6], [0.11, yS + 1.6], [0.11, yS + 0.5], [0.3, yS + 0.5]];
  shell(g, lathe(upper, 40), mat.glass);
  // drip tip, below it
  const lower = [[0.045, 0], [0.11, 0], [0.13, 0.12], [0.19, 3.2], [0.23, 5.4], [0.3, yS - 0.5], [0.11, yS - 0.5], [0.075, 5.4], [0.055, 0.3], [0.045, 0]];
  shell(g, lathe(lower, 28), mat.glass);
  // stopcock barrel: glass along x, swelling slightly to the middle
  const barrel = lathe([[0.5, -1.6], [0.61, -1.6], [0.66, -1.35], [0.7, 0], [0.66, 1.35], [0.61, 1.6], [0.5, 1.6], [0.5, -1.6]], 36);
  barrel.rotateZ(-Math.PI / 2);
  shell(g, barrel, mat.glass).position.y = yS;

  // PTFE key, turning about x; the handle paddle lies across the tube when shut
  const key = new THREE.Group(); key.position.y = yS; g.add(key);
  const ptfe = mat.make.solid(PTFE, 0.55);
  const plug = mesh(new THREE.CylinderGeometry(0.47, 0.5, 4.1, 28), ptfe);
  plug.rotation.z = -Math.PI / 2; plug.position.x = 0.15;
  const bore = mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.0, 10), mat.make.solid(toLinear('#6f7a86'), 0.6));
  bore.rotation.x = Math.PI / 2;   // along z while shut; a quarter turn stands it in line with the tube
  const neck = mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.5, 20), ptfe);
  neck.rotation.z = -Math.PI / 2; neck.position.x = 2.4;
  const paddle = mesh(rbox(2.2, 0.3, 1.9, 0.35), ptfe);
  paddle.position.set(3.65, -0.15, 0);
  const ridge = mesh(rbox(0.25, 0.12, 1.5, 0.05), ptfe);
  ridge.position.set(4.35, 0.12, 0);
  const washer = mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.1, 28), mat.make.solid(PTFE, 0.7));
  washer.rotation.z = Math.PI / 2; washer.position.x = -1.7;
  const nut = mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.75, 6), mat.make.solid(toLinear('#4f7b9e'), 0.45));
  nut.rotation.z = Math.PI / 2; nut.position.x = -2.15;
  const stub = mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.5, 12), ptfe);
  stub.rotation.z = Math.PI / 2; stub.position.x = -2.7;
  key.add(plug, bore, neck, paddle, ridge, washer, nut, stub);

  // liquid: the graduated column on liquid; the full tip and taper below the cap line ride with it
  const liquid = makeLiquid(mat, g, { wall: [[ri, yCap], [ri, yTop]], inset: 0.012, segments: 32, lip: V3(ro, yTop, 0), color: liquidColor, opacity: 0.55 });
  const tipFill = mesh(lathe([[0.001, 0.02], [0.04, 0.02], [0.05, 0.3], [0.07, 5.4], [0.1, yS - 0.5], [0.1, yS + 0.5], [0.1, yS + 1.6], [ri - 0.012, yS + 3.6], [ri - 0.012, yCap], [0.001, yCap]], 24),
    mat.make.liquid(liquidColor, 0.55), { cast: false, receive: false });
  tipFill.renderOrder = 1; tipFill.visible = false;
  const drop = mesh(new THREE.SphereGeometry(0.17, 16, 12), mat.make.liquid(liquidColor, 0.6), { cast: false, receive: false });
  drop.renderOrder = 1; drop.visible = false;
  g.add(tipFill, drop);
  const men = addMeniscus(mat, g, liquid, ri, liquidColor);
  follow(liquid, [tipFill, drop, men]);
  const setLevel = liquid.setLevel.bind(liquid);
  liquid.setLevel = (cm) => { setLevel(cm); tipFill.visible = liquid.level > 0; return liquid; };

  // scale: lines and numbers on the front, the numbered lines carried round the back
  const sr = ro + 0.004, arc = 1.5, ctr = 0.2, font = clamp(ri * 0.55, 0.2, 0.3);
  const lens = [0.2, 0.3, 0.42].map((v) => v * (0.75 + ri * 0.5));
  printBand(g, { r: sr, y0: yCap - 0.5, y1: yZero + 0.5, arc, center: ctr }, (c, P) =>
    drawScale(c, P, { yOf: markY, from: 0, to: cap, minor, mid, num, lens, font, color: col, full: true }));
  printBand(g, { r: sr, y0: yCap - 0.5, y1: yZero + 0.5, arc: Math.PI * 2 - arc, center: ctr + Math.PI, ppc: 70 }, (c, P) => {
    setInk(c, col, P.k);
    c.lineWidth = Math.max(1.5, 0.028 * P.k);
    for (let v = 0; v <= cap + 1e-6; v += num) { const y = P.y(markY(v)); c.beginPath(); c.moveTo(0, y); c.lineTo(P.W * P.k, y); c.stroke(); }
  });
  const t0 = yZero + 0.75, t1 = yZero + 2.6;
  printBand(g, { r: sr, y0: t0, y1: t1, arc: 2.6, center: 0 }, (c, P) => {
    const cx = P.x(P.W / 2), Hh = t1 - t0;
    c.textAlign = 'center';
    setInk(c, col, P.k, font * 1.15);
    c.fillText(`${cap} mL`, cx, P.y(t1 - Hh * 0.2));
    setInk(c, col, P.k, font * 0.68, 600);
    c.fillText(`A  Ex 20 °C`, cx, P.y(t1 - Hh * 0.52));
    c.fillText(`${tol} mL`, cx, P.y(t1 - Hh * 0.8));
  });

  const api = {
    group: g, liquid, capacity: cap, height: yTop, od: 2 * ro, key, stopcock: 0, markY,
    get cap() { return this.capacity; }, // alias, removed after migration
    anchors: { tip: V3(0, 0, 0), top: V3(0, yTop, 0), floor: V3(0, yCap, 0), stopcock: V3(0, yS, 0), zero: V3(0, yZero, 0), grip: V3(0, markY(cap * 0.7), 0) },
    /** Puts the meniscus at reading r (mL on the printed scale). */
    setReading(r) { liquid.setVolume(cap - r); return this; },
    reading() { return cap - liquid.volumeAt(liquid.level); },
    /** 0 shut, 1 fully open: the key turns a quarter turn. */
    setStopcock(k) { this.stopcock = k = clamp(k); key.rotation.x = k * Math.PI / 2; return this; },
    /** A drop hanging from the tip, 0 none to 1 about to fall (0.05 mL). */
    setDrop(k) {
      k = clamp(k);
      drop.visible = k > 0.02;
      drop.scale.set(lerp(0.5, 1, k), lerp(0.4, 1.25, k), lerp(0.5, 1, k));
      drop.position.y = -0.17 * drop.scale.y * 0.85;
      return this;
    },
  };
  return api.setStopcock(stopcock);
}

/* ----- double burette clamp ----- */

/** Thumbscrew pointing along +y from its origin: shaft, collar and a knurled knob. */
function thumbScrew(mat, len = 1.2, knobR = 0.65) {
  const s = new THREE.Group();
  const shaft = mesh(new THREE.CylinderGeometry(0.2, 0.2, len, 8), mat.steel);
  shaft.position.y = len / 2;
  const knob = mesh(new THREE.CylinderGeometry(knobR, knobR, 0.5, 18), mat.charcoal);
  knob.position.y = len + 0.2;
  const grip = mesh(new THREE.CylinderGeometry(knobR * 0.45, 0.25, 0.4, 12), mat.charcoal);
  grip.position.y = len - 0.15;
  s.add(shaft, grip, knob);
  return s;
}

/** A vertical strip h tall and 2·half thick along an [x, 0, z] path, centred on y = 0. */
function band(pts, half, h, bev = 0.04) {
  const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal').getPoints(32);
  const out = [], back = [];
  c.forEach((p, i) => {
    const a = c[Math.max(0, i - 1)], b = c[Math.min(c.length - 1, i + 1)];
    const tx = b.x - a.x, tz = b.z - a.z, l = Math.hypot(tx, tz) || 1, nx = -tz / l, nz = tx / l;
    out.push([p.x + nx * half, p.z + nz * half]); back.push([p.x - nx * half, p.z - nz * half]);
  });
  const sh = new THREE.Shape(), all = [...out, ...back.reverse()];
  all.forEach(([x, z], i) => (i ? sh.lineTo(x, -z) : sh.moveTo(x, -z)));
  sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: h - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.8, bevelSegments: 2, curveSegments: 4 });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -h / 2 + bev, 0);
  geo.computeVertexNormals();
  return geo;
}

/** Double burette clamp (butterfly): a cast body bored for the stand rod with a thumbscrew, a
 *  crossbar, and at each end a vinyl-coated V block with a sprung finger closing on it from the
 *  front. Pinching a wing opens its finger. Holds tubes 0.3 to 2.4 cm across.
 *  Origin on the stand rod axis, reaching along +x, so makeRingStand's attach(clamp, y, angle)
 *  mounts it. slots[i] are the two tube axes at the jaw's mid height (z -5 and +5).
 *  setOpen(0..1) or setOpen(k, i) for one side: 0 shut, 1 wide. hold(prop, i) stands a
 *  burette's anchors.grip in slot i and closes that jaw on its od. color is the vinyl. */
export function makeBuretteClamp(mat, { color = '#82bdb3', open = 0 } = {}) {
  const g = new THREE.Group();
  const cast = mat.make.standard({ color: CAST, roughness: 0.45, metalness: 0.7 });
  const vinyl = mat.make.solid(toLinear(color), 0.55);
  const xb = 4.8, zb = 5.0, zEnd = 7.6, px = 3.5, pz = 7.2;

  // body: a collar round the rod, its screw out the back, an arm forward to the crossbar
  const collar = mesh(lathe([[0.72, -1.2], [1.2, -1.2], [1.3, -1.08], [1.3, 1.08], [1.2, 1.2], [0.72, 1.2], [0.72, -1.2]], 28), cast);
  const lug = mesh(rbox(1.0, 1.3, 1.2, 0.2), cast);
  lug.position.set(-1.35, -0.65, 0);
  const screw = thumbScrew(mat, 1.0);
  screw.rotation.z = Math.PI / 2; screw.position.set(-1.8, 0, 0);
  const arm = mesh(rbox(2.4, 0.9, 1.5, 0.25), cast);
  arm.position.set(2.1, -0.45, 0);
  const bar = mesh(rbox(1.1, 0.6, 2 * zEnd, 0.25), cast);
  bar.position.set(px - 0.15, -0.3, 0);
  g.add(collar, lug, screw, arm, bar);

  // V blocks on the crossbar's front face
  const vh = 1.5;
  for (const s of [1, -1]) {
    const sh = new THREE.Shape(), z = (v) => -(s * zb + v);   // shape y is -z after the turn below
    const vx = xb - 0.92;
    sh.moveTo(px + 0.25, z(-1.0)); sh.lineTo(xb - 0.32, z(-1.0)); sh.lineTo(xb - 0.32, z(-0.6)); sh.lineTo(vx, z(0));
    sh.lineTo(xb - 0.32, z(0.6)); sh.lineTo(xb - 0.32, z(1.0)); sh.lineTo(px + 0.25, z(1.0)); sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth: vh - 0.12, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 2 });
    geo.rotateX(-Math.PI / 2);
    const block = mesh(geo, vinyl);
    block.position.y = -vh / 2 + 0.06;
    g.add(block);
  }

  // sprung fingers: pivot at the crossbar end, the arc round the front of the tube, a wing behind
  const fingers = [];
  for (const s of [-1, 1]) {
    const piv = new THREE.Group();
    piv.position.set(px, 0, s * pz);
    g.add(piv);
    const P = (x, z) => V3(x - px, 0, s * z - s * pz);
    const path = [P(px, pz), P(4.5, 7.15), P(5.45, 6.45), P(5.82, 5.4), P(5.78, 4.5), P(5.45, 3.95)];
    const tail = [P(px, pz), P(2.9, 7.9), P(2.4, 8.55)];
    // a spring-steel strip, vinyl-coated where it meets the tube
    piv.add(mesh(band([...tail.slice().reverse(), ...path.slice(1)], 0.08, 0.9), mat.steel));
    piv.add(mesh(band(path.slice(2), 0.15, 1.25, 0.1), vinyl));
    // the wing: a coated thumb plate square to the tail
    const wing = mesh(rbox(0.3, 1.4, 1.7, 0.14), vinyl);
    const d = tail[2].clone().sub(tail[1]);
    wing.position.copy(tail[2]).setY(-0.7);
    wing.rotation.y = Math.atan2(-d.z, d.x);
    piv.add(wing);
    // pivot pin, and the torsion spring under the lower strip
    const pin = mesh(new THREE.CylinderGeometry(0.17, 0.17, 1.9, 10), mat.steel);
    pin.position.set(px, -0.2, s * pz);
    const head = mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.12, 14), mat.steel);
    head.position.set(px, 0.75, s * pz);
    const coil = new THREE.Curve();
    coil.getPoint = (u, out = V3()) => { const a = u * 5 * Math.PI * 2; return out.set(px + 0.3 * Math.cos(a), lerp(-0.64, -1.04, u), s * pz + 0.3 * Math.sin(a)); };
    g.add(pin, head, mesh(new THREE.TubeGeometry(coil, 120, 0.045, 5), mat.steel));
    fingers.push({ piv, s, c0: path[4].clone() });
  }

  // the turn that leaves room for a tube of radius R: the pad's inner face R from the slot axis
  const Y = V3(0, 1, 0);
  const radiusAt = (f, a) => {
    const p = f.c0.clone().applyAxisAngle(Y, a);
    return Math.hypot(px + p.x - xb, f.s * (pz - zb) + p.z) - 0.15;
  };
  const turnFor = (f, R) => {
    let lo = -0.9, hi = 0.9;   // opening turns -s; bisect over the swing
    for (let i = 0; i < 30; i++) {
      const m = (lo + hi) / 2;
      if (radiusAt(f, -f.s * m) < R) lo = m; else hi = m;
    }
    return -f.s * (lo + hi) / 2;
  };
  const R0 = 0.15, R1 = 1.2;
  const api = {
    group: g, open: [0, 0],
    slots: [V3(xb, 0, -zb), V3(xb, 0, zb)],
    anchors: { rod: V3(0, 0, 0) },
    /** 0 shut (fingers home), 1 wide open (2.4 cm). i: 0 or 1 for one side, both if left out. */
    setOpen(k, i) {
      k = clamp(k);
      for (const j of i === undefined ? [0, 1] : [i]) {
        const f = fingers[j];
        api.open[j] = k;
        f.piv.rotation.y = turnFor(f, lerp(R0, R1, k));
      }
      return api;
    },
    /** The open setting that closes a jaw on a tube od cm across. */
    openFor(od) { return clamp((od / 2 - R0) / (R1 - R0)); },
    /** Stands prop (a burette, or anything with od and anchors.grip) in slot i and closes on it. */
    hold(prop, i = 0) {
      const at = prop.anchors.grip || V3();
      prop.group.position.copy(api.slots[i]).sub(at);
      if (prop.group.parent !== g) g.add(prop.group);
      return api.setOpen(api.openFor(prop.od || 1.3), i);
    },
  };
  return api.setOpen(open);
}

/* ----- pipettes ----- */

// ISO 1769 colour code rings: volumetric pipettes by capacity, graduated by capacity / division
const CODE_VOL = { 1: '#2f6fd6', 2: '#f08a24', 5: '#f4f4f2', 10: '#d63a2f', 20: '#f2c522', 25: '#2f6fd6', 50: '#d63a2f' };
const CODE_GRAD = { 1: '#f2c522', 2: '#2b2f35', 5: '#d63a2f', 10: '#f08a24', 25: '#f4f4f2' };

/** One or two colour code rings round a tube of radius r, the upper edge at y. */
function codeRing(mat, g, hex, r, y, h = 0.55) {
  const m = mesh(new THREE.CylinderGeometry(r + 0.008, r + 0.008, h, 28, 1, true), mat.make.solid(toLinear(hex), 0.45), { cast: false });
  m.position.y = y - h / 2; m.renderOrder = 4;
  g.add(m);
}

// length, stem outer / inner radius, bulb outer radius, delivery tube length, ring height above the bulb, tolerance (ISO 648 class A)
const VOLPIPETTES = {
  1: [30, 0.3, 0.13, 0.45, 9.0, 6.5, '±0.008'],
  5: [38, 0.32, 0.15, 0.68, 11.0, 6.0, '±0.015'],
  10: [45, 0.33, 0.18, 0.82, 12.5, 6.0, '±0.020'],
  25: [52, 0.36, 0.2, 1.15, 14.0, 6.5, '±0.03'],
};

/** Class A volumetric (bulb) pipette, cap 10 (default) / 1 / 5 / 25 mL: a delivery tube tapering to
 *  the tip, a cylindrical bulb with tapered ends, one etched ring on the suction tube where the
 *  pipette holds exactly cap mL from the tip, and the ISO 1769 colour ring at the top.
 *  liquid.setVolume(cap) brings the meniscus to the ring (anchors.mark). anchors tip, top, mark. */
export function makeVolumetricPipette(mat, { capacity, cap = capacity ?? 10, ink = 'blue', liquidColor = WATER } = {}) { // cap: alias, removed after migration
  if (!VOLPIPETTES[cap]) cap = 10;
  const [L, ro, ri, rb, yb, markH, tol] = VOLPIPETTES[cap];
  const g = new THREE.Group(), col = INK[ink] || BLUE, t = 0.07, cone = rb * 1.3;
  const inner = (lb) => [[0.04, 0.03], [0.05, 0.4], [ri * 0.75, 3.2], [ri, 4.5], [ri, yb], [rb - t, yb + cone], [rb - t, yb + cone + lb], [ri, yb + 2 * cone + lb]];
  // bulb length so the ring sits markH above it
  let lb = 4;
  for (let i = 0; i < 4; i++) lb += (cap - Math.PI * ri * ri * markH - vol(inner(lb))) / (Math.PI * (rb - t) ** 2);
  const yB1 = yb + 2 * cone + lb;
  const outer = [[0.045, 0], [0.1, 0], [0.13, 0.4], [ro * 0.7, 3.2], [ro, 4.5], [ro, yb], [rb, yb + cone], [rb, yb + cone + lb], [ro, yB1], [ro, L - 0.1], [ro - 0.03, L]];
  const innerUp = [...inner(lb), [ri, L]];
  shell(g, lathe([...outer, ...innerUp.slice().reverse()], 36), mat.glass);

  const liquid = makeLiquid(mat, g, { wall: innerUp, inset: 0.01, segments: 28, color: liquidColor, opacity: 0.55 });
  const markY = liquid.floor + liquid.levelAt(cap);
  const men = addMeniscus(mat, g, liquid, ri, liquidColor);
  follow(liquid, [men]);
  // the ring mark: right round the tube
  const ring = mesh(new THREE.TorusGeometry(ro + 0.002, 0.009, 6, 48), mat.make.solid(toLinear('#1d48a0'), 0.5), { cast: false });
  ring.rotation.x = Math.PI / 2; ring.position.y = markY; ring.renderOrder = 4;
  g.add(ring);
  codeRing(mat, g, CODE_VOL[cap], ro, L - 2.0);

  const y0 = yb + cone + lb * 0.12, y1 = yb + cone + lb * 0.88, font = clamp(rb * 0.26, 0.12, 0.3);
  printBand(g, { r: rb + 0.004, y0, y1, arc: 1.6, center: -0.1 }, (c, P) => {
    // printed along the bulb, reading upward
    c.save(); c.translate(P.x(P.W / 2), P.y((y0 + y1) / 2)); c.rotate(-Math.PI / 2);
    c.textAlign = 'center';
    setInk(c, col, P.k, font * 1.3);
    c.fillText(`${cap} mL`, 0, -font * 0.75 * P.k);
    setInk(c, col, P.k, font * 0.72, 600);
    c.fillText(`A   Ex + 5 s   20 °C   ${tol} mL`, 0, font * 0.65 * P.k);
    c.restore();
  });
  return {
    group: g, liquid, capacity: cap, height: L, od: 2 * ro,
    get cap() { return this.capacity; }, // alias, removed after migration
    anchors: { tip: V3(0, 0, 0), top: V3(0, L, 0), floor: V3(0, liquid.floor, 0), mark: V3(0, markY, 0), grip: V3(0, L - 4, 0) },
  };
}

// length, outer / inner radius, minor / mid / numbered (mL), tolerance (ISO 835 class A)
const MOHRS = {
  10: [36, 0.44, 0.35, 0.1, 0.5, 1, '±0.05'],
  1: [36, 0.3, 0.13, 0.01, 0.05, 0.1, '±0.006'],
};

/** Class A graduated pipette, Mohr type, cap 10 (default) / 1 mL: a straight tube tapering to the tip,
 *  read 0 at the top down to cap, the last line above the taper (it delivers between two lines);
 *  ISO 1769 colour ring. setReading(r) puts the meniscus at r; reading(); markY(r);
 *  liquid.setVolume(mL) fills from the tip. anchors tip, top, zero. */
export function makeMohrPipette(mat, { capacity, cap = capacity ?? 10, ink = 'blue', liquidColor = WATER } = {}) { // cap: alias, removed after migration
  if (!MOHRS[cap]) cap = 10;
  const [L, ro, ri, minor, mid, num, tol] = MOHRS[cap];
  const g = new THREE.Group(), col = INK[ink] || BLUE;
  const scaleL = cap / (Math.PI * ri * ri), yCap = 5.2, yZero = yCap + scaleL;
  const markY = (r) => yZero - (r / cap) * scaleL;
  const outer = [[0.045, 0], [0.1, 0], [0.13, 0.4], [ro * 0.75, 3.4], [ro, 4.8], [ro, L - 0.1], [ro - 0.03, L]];
  const innerUp = [[0.04, 0.03], [0.05, 0.4], [ri * 0.6, 3.4], [ri, 4.9], [ri, L]];
  shell(g, lathe([...outer, ...innerUp.slice().reverse()], 32), mat.glass);
  const liquid = makeLiquid(mat, g, { wall: innerUp, inset: 0.01, segments: 28, color: liquidColor, opacity: 0.55 });
  const men = addMeniscus(mat, g, liquid, ri, liquidColor);
  follow(liquid, [men]);

  const font = cap >= 10 ? 0.24 : 0.17, lens = cap >= 10 ? [0.2, 0.3, 0.42] : [0.15, 0.24, 0.34];
  printBand(g, { r: ro + 0.004, y0: yCap - 0.4, y1: yZero + 0.4, arc: 1.7, center: 0.25 }, (c, P) =>
    drawScale(c, P, { yOf: markY, from: 0, to: cap, minor, mid, num, lens, font, color: col }));
  const t0 = yZero + 0.45, t1 = yZero + 2.25;
  printBand(g, { r: ro + 0.004, y0: t0, y1: t1, arc: 2.8, center: 0 }, (c, P) => {
    const cx = P.x(P.W / 2), Hh = t1 - t0, f = Math.min(font, P.W / 6.4);
    c.textAlign = 'center';
    setInk(c, col, P.k, f);
    c.fillText(`${cap} mL in ${minor}`, cx, P.y(t1 - Hh * 0.2));
    setInk(c, col, P.k, f * 0.75, 600);
    c.fillText('A   Ex 20 °C', cx, P.y(t1 - Hh * 0.5));
    c.fillText(`${tol} mL`, cx, P.y(t1 - Hh * 0.78));
  });
  codeRing(mat, g, CODE_GRAD[cap], ro, L - 0.9);
  return {
    group: g, liquid, capacity: cap, height: L, od: 2 * ro, markY,
    get cap() { return this.capacity; }, // alias, removed after migration
    anchors: { tip: V3(0, 0, 0), top: V3(0, L, 0), floor: V3(0, liquid.floor, 0), zero: V3(0, yZero, 0), grip: V3(0, L - 4, 0) },
    setReading(r) { liquid.setLevel(markY(r) - liquid.floor); return this; },
    reading() { return (yZero - liquid.floor - liquid.level) * cap / scaleL; },
  };
}

/* ----- pipette bulb ----- */

/** Rubber safety pipette filler, the red three-valve bulb: a 6.2 cm ball with valve A (air out) above
 *  it, S (suck up) on the stem below, E (empty) on the side arm, and a tapered nose the pipette
 *  pushes into. Each valve is a glass ball in a rubber bulge, pinched open. 14 cm tall.
 *  Origin at the nose mouth; anchors.seat is where a pipette's top sits, so fit(pipette) mounts it.
 *  setSqueeze(0..1) flattens the ball; setValve('A' | 'S' | 'E', 0..1) pinches one. */
export function makePipetteBulb(mat, { color = '#b8282a' } = {}) {
  const g = new THREE.Group();
  const rubber = mat.make.solid(toLinear(color), 0.62);
  const dark = toLinear(color);
  // nose and stem up to the ball, then the A neck and nipple above it
  const stem = lathe([[0.32, 0], [0.5, 0], [0.62, 0.15], [0.78, 2.4], [0.62, 2.7], [0.52, 3.3], [0.52, 6.0], [0.001, 6.0]], 32);
  const top = lathe([[0.001, 11.6], [0.5, 11.6], [0.42, 12.2], [0.42, 13.5], [0.3, 14.0], [0.18, 14.1], [0.001, 14.1]], 28);
  g.add(mesh(stem, rubber), mesh(top, rubber));
  const ball = new THREE.Group(); ball.position.y = 8.85; g.add(ball);
  ball.add(mesh(new THREE.SphereGeometry(3.1, 40, 28), rubber));
  // E: the side arm, out along +x, with its valve bulge
  const arm = new THREE.Group(); arm.position.set(0.45, 2.95, 0); g.add(arm);
  const armTube = mesh(lathe([[0.001, 0], [0.38, 0], [0.38, 1.25], [0.3, 1.45], [0.2, 1.5], [0.001, 1.5]], 20), rubber);
  armTube.rotation.z = -Math.PI / 2;
  arm.add(armTube);
  const valves = {};
  const bulge = (name, parent, pos, r) => {
    const v = new THREE.Group(); v.position.copy(pos); parent.add(v);
    v.add(mesh(new THREE.SphereGeometry(r, 24, 16), rubber));
    v.scale.set(1, 1.15, 1);
    // the embossed letter, in a shade of the rubber
    const L = wrapLabel({ rTop: r * 1.01, rBot: r * 1.01, y0: -r * 0.42, y1: r * 0.42, arc: 1.1, w: 64, h: 64, order: 2, draw: (c, w, h) => {
      c.clearRect(0, 0, w, h);
      c.fillStyle = new THREE.Color(dark).multiplyScalar(0.55).getStyle();
      c.font = `800 46px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(name, w / 2, h / 2 + 2);
    } });
    L.material.polygonOffsetFactor = -4;
    v.add(L);
    valves[name] = v;
  };
  bulge('A', g, V3(0, 12.85, 0), 0.68);
  bulge('S', g, V3(0, 4.6, 0), 0.82);
  bulge('E', arm, V3(0.75, 0, 0), 0.62);

  const api = {
    group: g, ball, valves, squeeze: 0,
    anchors: { mouth: V3(0, 0, 0), seat: V3(0, 1.6, 0), top: V3(0, 14.1, 0), side: V3(0.45 + 1.5, 2.95, 0) },
    /** Seats the bulb on a pipette (anything with anchors.top), as its child. */
    fit(pip) {
      g.position.copy(pip.anchors.top).sub(api.anchors.seat);
      if (g.parent !== pip.group) pip.group.add(g);
      return api;
    },
    /** 0 round, 1 squeezed flat between thumb and fingers (front to back). */
    setSqueeze(k) {
      api.squeeze = k = clamp(k);
      ball.scale.set(1 + 0.16 * k, 1 + 0.06 * k, 1 - 0.55 * k);
      return api;
    },
    /** Pinch valve 'A', 'S' or 'E' (0..1) to open it. */
    setValve(name, k) {
      const v = valves[name];
      if (!v) return api;
      k = clamp(k);
      v.scale.set(1 + 0.18 * k, 1.15, 1 - 0.45 * k);
      return api;
    },
  };
  return api;
}
