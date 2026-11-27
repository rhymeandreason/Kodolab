/* Ring stand and what clamps to it: the cast base and rod, a support ring, the three-prong utility clamp
 * and two-prong test-tube clamp on a boss head, and a square wire gauze with a ceramic centre.
 *
 *   const st = makeRingStand(mat);                          // 60 cm rod
 *   const ring = st.attach(makeSupportRing(mat), 20);       // the ring's collar at 20 cm, the ring out along +x
 *   const gauze = makeWireGauze(mat);
 *   gauze.group.position.copy(ring.anchors.top); ring.group.add(gauze.group);
 *   st.attach(makeUtilityClamp(mat), 38, Math.PI / 12);     // angle turns a part round the rod
 *
 * Every part is built with the stand rod's axis at its origin and reaches out along +x, so
 * attach(part, y, angle) is all a lab needs. The stand's own origin is the centre of its base. */
import * as THREE from 'three';
import { V3, lerp, clamp } from '../core/math.js';
import { mesh, rbox, lathe } from '../core/geometry.js';
import { makeCanvas, canvasTex } from '../core/canvas.js';
import { toLinear } from '../materials.js';

const Y0 = 0.015;
const STAND_PAINT = toLinear('#3b4652');

/** Cast iron base (painted) and a steel rod. w × d base, rod `height` cm tall at (rodX, rodZ),
 *  near one short end by default. anchors.top is the rod's top, anchors.floor the free part of the
 *  base where a burner can stand. attach(part, y, angle) mounts a part's origin on the rod axis. */
export function makeRingStand(mat, { height = 60, w = 20, d = 13, rodX, rodZ = 0, rodR = 0.64, color = STAND_PAINT } = {}) {
  const g = new THREE.Group();
  rodX ??= -w / 2 + 3.6;
  const paint = mat.make.solid(color, 0.55);
  const base = mesh(rbox(w, 1.6, d, 0.6), paint);
  base.position.y = Y0;
  const pad = mesh(rbox(w - 1.6, 0.3, d - 1.6, 0.5), paint);   // the raised casting panel
  pad.position.y = Y0 + 1.59;
  const boss = mesh(new THREE.CylinderGeometry(1.3, 1.5, 1.2, 20), paint);
  boss.position.set(rodX, Y0 + 2.2, rodZ);
  const rodLen = height - 1.6 - Y0;
  const rod = mesh(new THREE.CylinderGeometry(rodR, rodR, rodLen, 16), mat.steel);
  rod.position.set(rodX, Y0 + 1.6 + rodLen / 2, rodZ);
  const cap = mesh(new THREE.SphereGeometry(rodR + 0.02, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat.steel);
  cap.position.set(rodX, height, rodZ);
  g.add(base, pad, boss, rod, cap);
  const parts = [];
  return {
    group: g, rod, parts, height,
    anchors: { top: V3(rodX, height, rodZ), rod: V3(rodX, 0, rodZ), floor: V3((rodX + 2 + w / 2) / 2, Y0 + 1.9, rodZ) },
    /** Mount a part (its origin is a rod bore) at height y, turned `angle` round the rod. Returns the part. */
    attach(part, y, angle = 0) {
      part.group.position.set(rodX, y, rodZ);
      part.group.rotation.y = angle;
      if (!parts.includes(part)) { parts.push(part); g.add(part.group); }
      return part;
    },
  };
}

/** Thumbscrew pointing along +y from its group origin: threaded shaft and a knurled knob. */
function thumbScrew(mat, len = 1.2, knobR = 0.7) {
  const s = new THREE.Group();
  const shaft = mesh(new THREE.CylinderGeometry(0.2, 0.2, len, 8), mat.steel);
  shaft.position.y = len / 2;
  const knob = mesh(new THREE.CylinderGeometry(knobR, knobR, 0.5, 16), mat.charcoal);
  knob.position.y = len + 0.2;
  const grip = mesh(new THREE.CylinderGeometry(knobR * 0.45, 0.25, 0.4, 12), mat.charcoal);
  grip.position.y = len - 0.15;
  s.add(shaft, grip, knob);
  return s;
}

/** Boss head (double clamp holder): block A round the stand rod at the origin, block B beside it at
 *  z = off with a bore along x for a clamp's rod, each with a thumbscrew. */
function bossHead(mat, off) {
  const b = new THREE.Group();
  const cast = mat.make.standard({ color: toLinear('#8b939c'), roughness: 0.45, metalness: 0.7 });
  const a = mesh(rbox(2.1, 2.6, 2.1, 0.25), cast);
  a.position.y = -1.3;
  const bb = mesh(rbox(2.1, 2.1, 2.1, 0.25), cast);
  bb.position.set(0, -1.05, off);
  const sa = thumbScrew(mat);
  sa.rotation.z = Math.PI / 2; sa.position.set(-1.05, 0, 0);   // A's screw out the back, along -x
  const sb = thumbScrew(mat);
  sb.position.set(0, 1.05, off);                             // B's screw on top
  b.add(a, bb, sa, sb);
  return b;
}

/** Iron support ring on its own collar clamp. r = the ring's radius (5 cm: a 10 cm ring).
 *  anchors.top is the top of the ring wire at its centre, where a gauze or funnel rests; center its middle. */
export function makeSupportRing(mat, { r = 5, wire = 0.3 } = {}) {
  const g = new THREE.Group();
  const iron = mat.make.standard({ color: toLinear('#4b5157'), roughness: 0.5, metalness: 0.6 });
  // collar: a bored cylinder the stand rod passes through
  const collar = mesh(lathe([[0.72, -1.1], [1.2, -1.1], [1.28, -1.0], [1.28, 1.0], [1.2, 1.1], [0.72, 1.1], [0.72, -1.1]], 24), iron);
  const lug = mesh(rbox(1.2, 1.4, 1.2, 0.2), iron);           // the boss the thumbscrew threads into
  lug.position.set(-1.35, -0.7, 0);
  const screw = thumbScrew(mat, 1.1, 0.75);
  screw.rotation.z = Math.PI / 2; screw.position.set(-1.9, 0, 0);
  const stemL = 1.9, xc = 1.1 + stemL + r;
  const stem = mesh(new THREE.CylinderGeometry(0.42, 0.5, stemL + 0.4, 12), iron);
  stem.rotation.z = Math.PI / 2; stem.position.x = 1.1 + stemL / 2;
  const ring = mesh(new THREE.TorusGeometry(r, wire, 10, 64), iron);
  ring.rotation.x = Math.PI / 2; ring.position.x = xc;
  g.add(collar, lug, screw, stem, ring);
  return { group: g, r, anchors: { top: V3(xc, wire, 0), center: V3(xc, 0, 0) } };
}

/** Clamp with curved fingers on a rod, held to the stand by a boss head. prongs 3 is the utility
 *  (three-finger) clamp, two fingers above and below on +z against one on -z; prongs 2 is a test-tube
 *  clamp. jaw = the jaw's radius when open flat, reach = how far the rod runs along +x, lining 'vinyl'
 *  or 'cork'. The rod sits at z = 2.1 beside the stand rod, so anchors.jaw (the jaw centre) is off the
 *  stand's xz plane by that much. setOpen(0..1) opens the fingers from tips meeting (0) to wide open
 *  (1, the default, opts open); open reads it back. */
export function makeUtilityClamp(mat, { prongs = 3, jaw = 2.6, reach = 12, lining = 'vinyl', open = 1, grip } = {}) {
  if (grip !== undefined) open = 1 - grip;   // alias, removed after migration
  const g = new THREE.Group();
  const off = 2.1;
  g.add(bossHead(mat, off));
  const rod = mesh(new THREE.CylinderGeometry(0.42, 0.42, reach + 1.6, 12), mat.steel);
  rod.rotation.z = Math.PI / 2; rod.position.set(reach / 2 - 0.3, 0, off);
  // the finger hub: a cast yoke at the rod end the fingers pivot in
  const cast = mat.make.standard({ color: toLinear('#8b939c'), roughness: 0.45, metalness: 0.7 });
  const hub = mesh(rbox(1.6, 2.6, 1.8, 0.3), cast);
  hub.position.set(reach + 0.2, -1.3, off);
  g.add(rod, hub);

  const cork = lining === 'cork';
  const pad = mat.make.solid(toLinear(cork ? '#c49a6c' : '#b8432f'), cork ? 0.95 : 0.5);
  const cx = reach + 1.2 + jaw, R = jaw + 0.25;
  const fingers = [];
  const rows = prongs === 3 ? [[1, 0.8], [1, -0.8], [-1, 0]] : [[1, 0], [-1, 0]];
  const sides = { 1: new THREE.Group(), '-1': new THREE.Group() };
  for (const s of [1, -1]) {
    const p = sides[s];
    p.position.set(reach + 0.9, 0, off + s * 0.55);
    g.add(p);
  }
  for (const [s, y] of rows) {
    const piv = sides[s].position;
    const pts = [V3(0, y, 0)];
    for (let i = 0; i <= 10; i++) {
      const th = lerp(2.75, 0.45, i / 10);
      pts.push(V3(cx + R * Math.cos(th) - piv.x, y, off + s * R * Math.sin(th) - piv.z));
    }
    const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    sides[s].add(mesh(new THREE.TubeGeometry(c, 40, 0.19, 8), mat.steel));
    // the sleeve over the gripping arc, and a rounded end
    const arc = new THREE.CatmullRomCurve3(pts.slice(3), false, 'centripetal');
    sides[s].add(mesh(new THREE.TubeGeometry(arc, 30, cork ? 0.4 : 0.33, 10), pad));
    const end = mesh(new THREE.SphereGeometry(cork ? 0.4 : 0.33, 12, 8), pad);
    end.position.copy(pts[pts.length - 1]);
    sides[s].add(end);
    fingers.push(c);
  }
  // wing screw that closes the jaw, across the fingers by the hub
  const wsx = reach + 1.9;
  const thread = mesh(new THREE.CylinderGeometry(0.17, 0.17, 2 * R + 1.4, 8), mat.steel);
  thread.rotation.x = Math.PI / 2; thread.position.set(wsx, 0, off + 0.6);
  const wing = new THREE.Group();
  wing.position.set(wsx, 0, off + R + 1.4);
  const nut = mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.5, 6), cast);
  nut.rotation.x = Math.PI / 2;
  const blade = mesh(rbox(2.2, 0.7, 0.16, 0.07), cast);
  blade.position.y = -0.35;
  wing.add(nut, blade);
  g.add(thread, wing);

  // the inward turn at which the sleeved tips meet on the jaw's centre line
  const sr = cork ? 0.4 : 0.33, tx = cx + R * Math.cos(0.45) - (reach + 0.9), tz = R * Math.sin(0.45) - 0.55;
  const shut = Math.atan2(tz, tx) - Math.asin(Math.min(1, sr / Math.hypot(tx, tz)));
  const api = {
    group: g, open: 1,
    get grip() { return 1 - api.open; },   // alias, removed after migration
    anchors: { jaw: V3(cx, 0, off) },
    /** 0 = closed until the tips meet, 1 = fingers wide open. */
    setOpen(k) {
      api.open = clamp(k);
      const shutK = 1 - api.open, a = lerp(0.42, -shut, shutK);
      sides[1].rotation.y = -a; sides[-1].rotation.y = a;
      wing.rotation.z = shutK * Math.PI * 3;
      return api;
    },
    setGrip(k) { return api.setOpen(1 - clamp(k)); },   // alias, removed after migration
  };
  api.setOpen(open);
  return api;
}

/** Two-prong test-tube clamp on a boss head: makeUtilityClamp with a smaller jaw. */
export function makeTestTubeClamp(mat, opts = {}) {
  return makeUtilityClamp(mat, { prongs: 2, jaw: 1.5, reach: 9, ...opts });
}

/** Square steel wire gauze, a ceramic-fibre disc pressed into its centre. Origin at the centre of
 *  its underside; anchors.top is the top of the ceramic, where a beaker sits. size = the square's side. */
export function makeWireGauze(mat, { size = 12.5, ceramic = 5 } = {}) {
  const g = new THREE.Group();
  const c = makeCanvas(64, 64), x = c.getContext('2d');
  x.clearRect(0, 0, 64, 64);
  x.fillStyle = '#fff';
  x.fillRect(0, 0, 64, 12); x.fillRect(0, 0, 12, 64);
  const tex = canvasTex(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(size / 0.16, size / 0.16);
  const wire = mat.make.standard({ color: toLinear('#9aa1a8'), roughness: 0.45, metalness: 0.75, alphaMap: tex, alphaTest: 0.5, side: THREE.DoubleSide });
  const net = mesh(new THREE.PlaneGeometry(size - 0.3, size - 0.3), wire, { cast: false });
  net.rotation.x = -Math.PI / 2; net.position.y = Y0 + 0.08;
  // the folded, bound edge
  const hem = mat.make.standard({ color: toLinear('#8a9198'), roughness: 0.4, metalness: 0.8 });
  for (let i = 0; i < 4; i++) {
    const e = mesh(rbox(size, 0.14, 0.45, 0.06), hem, { cast: false });
    e.position.y = Y0 + 0.01;
    e.rotation.y = i * Math.PI / 2;
    e.translateZ(size / 2 - 0.22);
    g.add(e);
  }
  // ceramic centre: pale, fibrous, on both faces of the mesh
  const cc = makeCanvas(256, 256), cx = cc.getContext('2d');
  cx.fillStyle = '#ece8e0'; cx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1400; i++) {
    const v = 215 + Math.floor(((i * 7919) % 97) / 97 * 35);
    cx.fillStyle = `rgba(${v},${v - 4},${v - 12},0.6)`;
    cx.fillRect((i * 131) % 256, (i * 197) % 256, 2 + (i % 3), 1 + (i % 2));
  }
  const cer = mat.make.standard({ color: 0xffffff, map: canvasTex(cc), roughness: 1 });
  const disc = mesh(new THREE.CylinderGeometry(ceramic, ceramic * 1.01, 0.2, 48), cer);
  disc.position.y = Y0 + 0.08;
  g.add(net, disc);
  return { group: g, anchors: { top: V3(0, Y0 + 0.18, 0) } };
}
