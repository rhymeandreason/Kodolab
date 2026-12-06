/* Kitchen ware for food labs: a plate, a serving bowl, a glass bowl of ice water (from the
 * Strawberry lab) and a countertop blender (DPIP). Origins at the centre of the base.
 * Containers have capacity (mL, from the inner wall), height (rim) and anchors top and floor; a
 * plate's and a bowl's radius is the outer rim's. */
import * as THREE from 'three';
import { V3, V2, clamp, lerp } from '../core/math.js';
import { lathe, mesh, rbox, wrapLabel } from '../core/geometry.js';
import { makeCanvas, canvasTex, FONT } from '../core/canvas.js';
import { makeLiquid } from '../core/liquid.js';
import { seeded } from '../core/random.js';
import { toLinear } from '../materials.js';
import { geoCache, texCache, sheet, remapUV, curve, AY } from './shapes.js';
import { prop, heats } from './behaviours.js';
import { wallML } from './glassware.js';

/** Sage china plate, 9 cm across. anchors.floor = the eating surface. */
export function makePlate(mat, { color = toLinear('#9fcfae') } = {}) {
  const g = new THREE.Group();
  g.add(mesh(lathe([[0, 0], [3.4, 0], [3.6, 0.12], [4.4, 0.42], [4.6, 0.62], [4.45, 0.66], [3.7, 0.4], [0, 0.32]], 72),
    mat.make.physical({ color, roughness: 0.22, clearcoat: 0.6 })));
  return { group: g, anchors: { floor: V3(0, 0.32, 0), top: V3(0, 0.66, 0) }, radius: 4.6, height: 0.66 };
}

/** Cornflower serving bowl, 10.6 cm across. anchors.floor = the bottom of the bowl. */
export function makeBowl(mat, { color = toLinear('#5b8fd9') } = {}) {
  const g = new THREE.Group();
  g.add(mesh(lathe([[0, 0], [2.4, 0], [2.6, 0.25], [5, 2.4], [5.3, 3.2], [5.15, 3.28], [4.8, 2.55], [2.4, 0.62], [0, 0.55]], 72),
    mat.make.physical({ color, roughness: 0.3, clearcoat: 0.4 })));
  return {
    group: g, anchors: { floor: V3(0, 0.55, 0), top: V3(0, 3.28, 0) }, radius: 5.3, height: 3.28,
    capacity: Math.round(wallML([[0, 0.55], [2.4, 0.62], [4.8, 2.55], [5.15, 3.28]])),
  };
}

/** Light blue glass bowl of ice water with cubes, for keeping a bottle cold. Origin at the centre of the base.
 *  v2 (heats, fixed at 0 °C): on a spec bench what stands in it cools toward 0 °C.
 *  glassOpts: wideGlass options for the bowl, merged over the light blue tint. */
export function makeIceBath(mat, { cubes = 10, seed = 11, glassOpts = {} } = {}) {
  const r = seeded(seed);
  const g = new THREE.Group();
  // Closed profile with a real wall: outer skin, rolled lip, inner skin. Only the foot ring touches
  // y = 0, so the base never lies coplanar with the bench (z-fighting). Close pairs of points at each
  // crease keep LatheGeometry's smoothed normals from bending the flat floor into the wall.
  const floorY = 0.2;
  const inner = [V2(5.78, 3.86), V2(5.74, 3.7), V2(5.46, 2.44), V2(4.5, 0.74), V2(3.3, floorY + 0.02), V2(3.1, floorY), V2(0.001, floorY)];
  const bowl = mesh(lathe([
    V2(0.001, 0.07), V2(2.8, 0.07), V2(2.95, 0.02), V2(3.05, 0), V2(3.2, 0.01), V2(3.3, 0.04), V2(4.6, 0.6),
    V2(5.6, 2.4), V2(5.9, 3.8), V2(6.0, 3.9), V2(5.95, 3.97), V2(5.85, 3.95), ...inner,
  ], 72), mat.make.wideGlass({ color: '#4fb0e0', opacity: 1, edge: 1, back: 0.6, ...glassOpts }), { cast: false });
  bowl.renderOrder = 3;
  const surf = 2.3;
  const water = mesh(lathe([V2(0.001, floorY + 0.02), V2(3.08, floorY + 0.02), V2(4.46, 0.78), V2(5.38, surf), V2(0.001, surf)], 64), mat.make.liquid(0xd4ecfb, 0.3), { cast: false });
  water.renderOrder = 1;
  g.add(bowl, water);
  // inner radius at height y, from the inner skin
  const rIn = (y) => {
    for (let i = inner.length - 2; i > 0; i--) {
      const lo = inner[i], hi = inner[i - 1];
      if (y <= hi.y) return lo.x + (hi.x - lo.x) * Math.max(0, (y - lo.y) / (hi.y - lo.y));
    }
    return inner[0].x;
  };
  const cubeMat = mat.make.glass({ color: '#e3f4ff', opacity: 0.4, roughness: 0.12 });
  const cubeGeo = new THREE.BoxGeometry(1.5, 1.5, 1.5);
  const corner = new THREE.Vector3();
  for (let i = 0; i < cubes; i++) {
    const a = (i / cubes) * Math.PI * 2 + r() * 0.3;
    let rr = 3.4 + r() * 1.2;
    const cube = mesh(cubeGeo, cubeMat, { cast: false });
    cube.rotation.set(r() * 3, r() * 3, r() * 3);
    cube.updateMatrix();
    const corners = [];
    for (let k = 0; k < 8; k++) corners.push(corner.set(k & 1 ? 0.75 : -0.75, k & 2 ? 0.75 : -0.75, k & 4 ? 0.75 : -0.75).applyMatrix4(cube.matrix).clone());
    // floating: ice rides with ~90% below the surface, but never through the floor
    const y = Math.max(1.5 + r() * 0.6, floorY + 0.05 - Math.min(...corners.map((c) => c.y)));
    // pull the cube in until every corner is clear of the wall
    const fits = (d) => corners.every((c) => Math.hypot(c.x + Math.cos(a) * d, c.z + Math.sin(a) * d) < rIn(c.y + y) - 0.05);
    while (rr > 0 && !fits(rr)) rr -= 0.05;
    cube.position.set(Math.cos(a) * rr, y, Math.sin(a) * rr);
    cube.renderOrder = 3;
    g.add(cube);
  }
  return prop({
    group: g, height: 3.97, capacity: Math.round(wallML(inner.map((p) => [p.x, p.y]).reverse())),
    radius: inner[0].x, profile: inner.map((p) => [p.x, p.y]).reverse().slice(1),   // the inner wall, floor up: what stands in it sits on it
    anchors: { floor: V3(0, floorY, 0), top: V3(0, 3.97, 0) },
  }, [heats({ setpoint: 0, on: 1, min: 0, max: 0, fixed: true })]);   // ice water holds 0 °C while it has ice
}

/** Torn spinach pieces: four shapes in one atlas, each with a midrib and veins; transparent outside. */
function leafPieceTex() {
  return texCache('blender-leaf', () => {
    const S = 512, c = makeCanvas(S, S), g = c.getContext('2d'), r = seeded(5);
    for (let q = 0; q < 4; q++) {
      const ox = (q % 2) * 256 + 128, oy = Math.floor(q / 2) * 256 + 128;
      const path = new Path2D();
      const n = 22;
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2;
        const rad = 92 * (0.72 + 0.28 * Math.sin(a * 2 + q)) * (0.86 + r() * 0.14) * (i % 3 === 0 ? 0.9 : 1);
        const x = ox + Math.cos(a) * rad, y = oy + Math.sin(a) * rad * 0.85;
        if (i === 0) path.moveTo(x, y); else path.lineTo(x, y);
      }
      g.save(); g.clip(path);
      const grd = g.createRadialGradient(ox - 20, oy - 20, 10, ox, oy, 120);
      grd.addColorStop(0, '#4e9a40'); grd.addColorStop(1, '#2f6b2a');
      g.fillStyle = grd; g.fillRect(ox - 128, oy - 128, 256, 256);
      const tilt = r() * Math.PI;
      g.translate(ox, oy); g.rotate(tilt);
      g.strokeStyle = 'rgba(190,225,160,0.7)'; g.lineWidth = 6; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-120, 0); g.lineTo(120, 0); g.stroke();
      g.lineWidth = 2.5; g.strokeStyle = 'rgba(180,215,150,0.45)';
      for (let k = -100; k <= 100; k += 34) for (const s of [-1, 1]) {
        g.beginPath(); g.moveTo(k, 0); g.quadraticCurveTo(k + 18, s * 30, k + 40, s * 70); g.stroke();
      }
      g.restore();
      g.strokeStyle = 'rgba(20,60,20,0.5)'; g.lineWidth = 5; g.stroke(path);
    }
    const t = canvasTex(c);
    t.userData = { shared: true };
    return t;
  });
}

/** A gently cupped sheet for one atlas quadrant, 3.4 cm across, in the xz plane. */
const leafPieceGeo = (q) => geoCache('blender-leaf-' + q, () => {
  const u0 = (q % 2) * 0.5, v0 = 0.5 - Math.floor(q / 2) * 0.5;
  return remapUV(sheet(6, 6, (u, v, o) => {
    const x = (u - 0.5) * 3.4, z = (v - 0.5) * 3.4;
    o.set(x, 0.28 * (x * x + z * z) / 2.9 + 0.12 * Math.sin(x * 2.1 + q) * Math.cos(z * 1.7), -z);
  }), (u, v) => [u0 + u * 0.5, v0 + v * 0.5]);
});

/** Foam streaks for the vortex: diagonal bands become a spiral on a lathe. */
function vortexTex() {
  return texCache('blender-vortex', () => {
    const c = makeCanvas(256, 64), g = c.getContext('2d');
    g.fillStyle = '#c4c4c4'; g.fillRect(0, 0, 256, 64);
    g.strokeStyle = '#ffffff'; g.lineWidth = 5;
    for (let x = -64; x < 320; x += 32) { g.beginPath(); g.moveTo(x, 64); g.lineTo(x + 48, 0); g.stroke(); }
    const t = canvasTex(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.userData = { shared: true };
    return t;
  });
}

/** Countertop blender, 31 cm tall: motor base with a speed dial, a 1.2 L clear jar printed to
 *  1000 mL, a 4-blade assembly, a lid with a centre cap, a pour spout (+x) and a handle (-x).
 *  Origin at the centre of the base.
 *
 *  jar      Group resting on the base at y = jarY; lift and tilt it (rotation.z < 0 pours from +x).
 *           jarAnchors (spout, top, floor) are in jar space: worldOf(b.jar, b.jarAnchors.spout).
 *  lid      Group on the jar's rim; setOpen(0..1) lifts it 8 cm off (open reads it).
 *  liquid   core/liquid.js in the jar; setVolume(mL) matches the printed scale. capacity 1200 (1.2 L).
 *  setRun(0..1)    blade speed; the dial turns, the surface swirls into a vortex.
 *  setLeaves(n)    n torn spinach pieces floating at the surface (resting on the floor when dry).
 *  setBlend(0..1)  pieces shrink to flecks and vanish; the buffer goes opaque spinach green. */
export function makeBlender(mat, { color = toLinear('#b8423a'), liquidColor = toLinear('#cfe3ea') } = {}) {
  const g = new THREE.Group();
  const dark = mat.make.standard({ color: toLinear('#2b2f35'), roughness: 0.5 });
  const metal = mat.make.standard({ color: toLinear('#c9d1d8'), metalness: 0.85, roughness: 0.28 });

  // ----- motor base: rounded box narrowing toward the top, on four feet -----
  const BW = 15, BH = 10, FOOT = 0.4;
  const bodyGeo = rbox(BW, BH, BW, 2.2);
  const bp = bodyGeo.attributes.position;
  for (let i = 0; i < bp.count; i++) {
    const k = 1 - 0.14 * clamp((bp.getY(i) - 3) / (BH - 3));
    bp.setX(i, bp.getX(i) * k); bp.setZ(i, bp.getZ(i) * k);
  }
  bodyGeo.computeVertexNormals();
  const body = mesh(bodyGeo, mat.make.physical({ color, roughness: 0.35, clearcoat: 0.5 }));
  body.position.y = FOOT;
  g.add(body);
  const footGeo = new THREE.CylinderGeometry(0.8, 0.9, FOOT, 16);
  for (const [x, z] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) {
    const f = mesh(footGeo, dark); f.position.set(x, FOOT / 2, z); g.add(f);
  }
  const padTop = FOOT + BH + 0.5;
  const pad = mesh(lathe([[0.001, FOOT + BH - 0.1], [5.6, FOOT + BH - 0.1], [5.6, padTop - 0.15], [5.45, padTop], [0.001, padTop]], 48), dark);
  g.add(pad);

  // dial on the front face, with a printed plate: 0 off, 1, 2, P(ulse)
  const dialY = FOOT + 4.3, front = BW / 2 + 0.01;
  const plateC = makeCanvas(256, 256), pg = plateC.getContext('2d');
  pg.fillStyle = '#e9e6df'; pg.beginPath(); pg.arc(128, 128, 124, 0, 7); pg.fill();
  pg.fillStyle = '#2b2f35'; pg.font = `700 34px ${FONT}`; pg.textAlign = 'center'; pg.textBaseline = 'middle';
  const DIAL = ['0', '1', '2', 'P'];
  DIAL.forEach((s, i) => { const a = -Math.PI / 2 + i * 0.85; pg.fillText(s, 128 + Math.cos(a) * 96, 128 + Math.sin(a) * 96); });
  const plate = mesh(new THREE.CircleGeometry(2.7, 40), mat.make.standard({ map: canvasTex(plateC), roughness: 0.6 }), { cast: false });
  plate.position.set(0, dialY, front);
  const knob = new THREE.Group();
  knob.position.set(0, dialY, front);
  const knobBody = mesh(new THREE.CylinderGeometry(1.5, 1.6, 1.0, 32), dark);
  knobBody.rotation.x = Math.PI / 2; knobBody.position.z = 0.5;
  const pointer = mesh(new THREE.BoxGeometry(0.28, 1.25, 0.25), mat.make.standard({ color: toLinear('#f2efe8'), roughness: 0.5 }));
  pointer.position.set(0, 0.7, 1.05);
  knob.add(knobBody, pointer);
  g.add(plate, knob);

  // ----- jar -----
  const jar = new THREE.Group();
  jar.position.y = padTop;
  g.add(jar);
  const FLOOR = 2.25, H = 15.5, R0 = 4.2, R1 = 5.6, T = 0.18, TOP = FLOOR + H;
  const rIn = (y) => R0 + (R1 - R0) * (y - FLOOR) / H;
  // collar: the opaque threaded base, its top is the blade plate
  jar.add(mesh(lathe([[0.001, 0], [4.7, 0], [5.25, 0.3], [5.3, 2.1], [5.0, 2.5], [rIn(2.5) + T, 2.5], [rIn(FLOOR), FLOOR], [0.001, FLOOR]], 48), dark));
  const shellPts = [[rIn(2.0) + T, 2.0], [rIn(TOP) + T, TOP], [rIn(TOP) + T + 0.12, TOP + 0.08], [rIn(TOP) + T + 0.08, TOP + 0.2], [rIn(TOP) - 0.02, TOP + 0.12], [rIn(TOP), TOP], [rIn(FLOOR), FLOOR]];
  const shellGeo = lathe(shellPts, 56);
  // pull the rim out into a spout at +x
  const SP0 = TOP - 2.6, SPOUT = 1.5;
  const sp = shellGeo.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const x = sp.getX(i), y = sp.getY(i), z = sp.getZ(i);
    if (y < SP0) continue;
    const a = Math.atan2(z, x), bump = Math.max(0, Math.cos(a * 2.6)) ** 2, f = ((y - SP0) / (TOP + 0.2 - SP0)) ** 2;
    const rr = Math.hypot(x, z), d = SPOUT * bump * f;
    sp.setX(i, (x / rr) * (rr + d)); sp.setZ(i, (z / rr) * (rr + d)); sp.setY(i, y + 0.35 * bump * f);
  }
  shellGeo.computeVertexNormals();
  const shell = mesh(shellGeo, mat.make.widePlastic({ opacity: 0.22 }), { cast: false });
  shell.renderOrder = 3;
  jar.add(shell);
  const spoutLocal = V3(rIn(TOP) + T + SPOUT + 0.1, TOP + 0.55, 0);

  // handle: a loop of dark plastic on -x
  const hc = curve([[-rIn(TOP - 1.2) - 0.05, TOP - 1.2, 0], [-rIn(TOP) - 2.6, TOP - 2.0, 0], [-rIn(10) - 3.3, 10, 0], [-rIn(5.5) - 2.6, 5.0, 0], [-rIn(4.2) - 0.05, 4.2, 0]]);
  const handle = mesh(new THREE.TubeGeometry(hc, 32, 0.8, 10), dark);
  handle.scale.z = 1.3;
  jar.add(handle);

  const liquid = makeLiquid(mat, jar, { wall: [[R0, FLOOR], [R1, TOP]], lip: spoutLocal, color: liquidColor, opacity: 0.4, head: 1 });

  // printed graduations, read from the liquid's own volume table so the marks and setVolume agree
  const gy0 = FLOOR, gy1 = TOP - 0.3;
  jar.add(wrapLabel({
    rTop: rIn(gy1) + T + 0.015, rBot: rIn(gy0) + T + 0.015, y0: gy0, y1: gy1, arc: 1.3, center: 0.35, w: 256,
    draw: (c, w, hh) => {
      c.clearRect(0, 0, w, hh);
      c.strokeStyle = 'rgba(55,70,85,0.85)'; c.fillStyle = 'rgba(55,70,85,0.9)';
      c.lineWidth = 3; c.font = `600 20px ${FONT}`; c.textBaseline = 'middle';
      for (let mL = 125; mL <= 1000; mL += 125) {
        const cy = (1 - (FLOOR + liquid.levelAt(mL) - gy0) / (gy1 - gy0)) * hh, major = mL % 250 === 0;
        c.beginPath(); c.moveTo(40, cy); c.lineTo(major ? 100 : 74, cy); c.stroke();
        if (major) c.fillText(mL === 1000 ? '1000 mL' : String(mL), 110, cy);
      }
    },
  }));

  // blades: two swept up, two down, on a hub
  const blades = new THREE.Group();
  blades.position.y = FLOOR + 0.55;
  const hub = mesh(new THREE.CylinderGeometry(0.45, 0.6, 0.9, 20), metal);
  const nut = mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.35, 6), metal); nut.position.y = 0.6;
  blades.add(hub, nut);
  const bladeGeo = new THREE.BoxGeometry(2.6, 0.07, 0.75); bladeGeo.translate(1.55, 0, 0);
  [[0, 0.45, 0.2], [Math.PI / 2, -0.25, 0.05], [Math.PI, 0.45, 0.2], [Math.PI * 1.5, -0.25, 0.05]].forEach(([a, up, y]) => {
    const arm = new THREE.Group(); arm.rotation.y = a; arm.position.y = y;
    const b = mesh(bladeGeo, metal, { cast: false }); b.rotation.set(0.35, 0, up);
    arm.add(b); blades.add(arm);
  });
  // a blur disc stands in for the blades at speed
  const blurMat = mat.make.standard({ color: toLinear('#c9d1d8'), metalness: 0.6, roughness: 0.4, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const blur = mesh(new THREE.RingGeometry(0.6, 4.0, 40), blurMat, { cast: false, receive: false });
  blur.rotation.x = -Math.PI / 2; blur.position.y = 0.2; blur.renderOrder = 2;
  blades.add(blur);
  jar.add(blades);

  // ----- lid with a removable centre cap -----
  const lid = new THREE.Group(), LID_Y = TOP + 0.2;
  lid.position.y = LID_Y;
  const rl = rIn(TOP) + T + 0.15;
  lid.add(mesh(lathe([[1.9, 0.75], [rl - 0.6, 0.7], [rl, 0.45], [rl + 0.05, 0.05], [rl - 0.2, -0.05], [rIn(TOP) - 0.03, -0.05], [rIn(TOP - 1.2) - 0.03, -1.2], [rIn(TOP - 1.2) - 0.35, -1.2], [1.9, 0.3]], 48), dark));
  const centreCap = mesh(lathe([[0.001, 1.75], [1.4, 1.75], [1.6, 1.6], [1.75, 0.6], [1.95, 0.6], [1.95, 0.35], [0.001, 0.35]], 32),
    mat.make.plastic({ color: '#9fb0be', opacity: 0.55 }));
  centreCap.renderOrder = 3;
  lid.add(centreCap);
  jar.add(lid);

  // ----- vortex: a foam-streaked funnel riding the surface while the blades run -----
  const vortexMat = mat.make.liquid(liquidColor, 0.35, { map: vortexTex() });
  const vortex = mesh(lathe([[0.001, -0.35], [0.2, -0.2], [0.45, 0.08], [0.7, 0.38], [0.88, 0.68], [1, 1], [0.97, 0]], 48), vortexMat, { cast: false, receive: false });
  vortex.renderOrder = 1.5; vortex.matrixAutoUpdate = false; vortex.frustumCulled = false;
  jar.add(vortex);

  // ----- leaf pieces and the flecks they break into -----
  const leafMat = mat.make.standard({ map: leafPieceTex(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.55 });
  const leaves = new THREE.Group();
  jar.add(leaves);
  const pieces = [];
  const rnd = seeded(23);
  const FLECKS = 90;
  const flecks = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.6, 0.42), mat.make.standard({ color: toLinear('#2f6b2a'), side: THREE.DoubleSide, roughness: 0.6 }), FLECKS);
  flecks.renderOrder = 1.2; flecks.frustumCulled = false; flecks.visible = false;
  const fleck = Array.from({ length: FLECKS }, () => ({ a: rnd() * 6.283, r: Math.sqrt(rnd()), y: rnd(), s: 0.6 + rnd() * 0.8, rx: rnd() * 3, ry: rnd() * 3 }));
  jar.add(flecks);

  // mixed in sRGB: a linear mix stays pale until the very end
  const BUFFER = new THREE.Color(liquidColor).convertLinearToSRGB(), SLURRY = new THREE.Color('#173d15'), _c = new THREE.Color();
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler(), _up = new THREE.Vector3();

  const api = {
    group: g, jar, lid, liquid, blades, knob, jarY: padTop, run: 0, blend: 0, leafCount: 0,
    capacity: 1200, height: padTop + TOP, open: 0,
    anchors: {
      spout: spoutLocal.clone().add(V3(0, padTop, 0)),
      top: V3(0, padTop + TOP, 0),
      floor: V3(0, padTop + FLOOR, 0),
      dial: V3(0, dialY, front + 1.1),
    },
    jarAnchors: { spout: spoutLocal, top: V3(0, TOP, 0), floor: V3(0, FLOOR, 0) },
    setRun(k) { this.run = clamp(k); knob.rotation.z = -this.run * 0.85 * 2; return this; },
    /** 0 lid seated … 1 lifted 8 cm off the rim. */
    setOpen(k) { this.open = clamp(k); lid.position.y = LID_Y + 8 * this.open; return this; },
    setLeaves(n) {
      while (pieces.length < n) {
        const m = mesh(leafPieceGeo(pieces.length % 4), leafMat, { cast: false });
        m.userData.p = { a: rnd() * 6.283, r: Math.sqrt(rnd()), d: rnd(), tilt: [(rnd() - 0.5) * 0.9, rnd() * 6.283, (rnd() - 0.5) * 0.9], s: 1.15 + rnd() * 0.35, th: 0.3 + rnd() * 0.55 };
        leaves.add(m); pieces.push(m);
      }
      pieces.forEach((m, i) => { m.visible = i < n; });
      this.leafCount = n;
      return this;
    },
    setBlend(b) {
      this.blend = clamp(b);
      const k = Math.pow(this.blend, 0.6);
      liquid.setColor(_c.copy(BUFFER).lerp(SLURRY, k).convertSRGBToLinear());
      const op = lerp(0.4, 0.97, Math.pow(this.blend, 0.6));
      for (const x of [liquid.mesh.material, liquid.cap.material]) x.opacity = op;
      return this;
    },
  };

  let last = performance.now(), spin = 0, swirl = 0;
  // drives the motion from the render loop, so the sim only calls the setters
  hub.onBeforeRender = () => {
    const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
    const run = api.run, b = api.blend;
    spin += run * 90 * dt; swirl += run * 5 * dt;
    blades.rotation.y = spin;
    blurMat.opacity = 0.45 * clamp((run - 0.15) / 0.4);
    const lvl = liquid.level, wet = lvl > 0.4;
    _up.setFromMatrixColumn(jar.matrixWorld, 1).normalize();
    const upright = _up.y > 0.97 && liquid.pour === 0;

    // leaves: float in packed layers under the surface, or lie on the floor when the jar is dry
    const t = now / 1000;
    pieces.forEach((m, i) => {
      if (!m.visible) return;
      const p = m.userData.p;
      const s = p.s * clamp((p.th - b) / p.th);
      if (s < 0.02) { m.scale.setScalar(1e-4); return; }
      const layer = Math.floor(i / 7);
      const y = wet ? FLOOR + Math.max(0.4, lvl + 0.02 - layer * 0.8 - p.d * 0.4 - run * (1 - p.r) * 1.5) : FLOOR + 0.25 + layer * 0.35 + p.d * 0.2;
      const R = (wet ? liquid.radiusAt(y - FLOOR) : R0) - 1.5 * s;
      const a = p.a + swirl * (1.4 - p.r * 0.6);
      m.position.set(Math.cos(a) * p.r * R, y + (wet ? Math.sin(t * 1.3 + i) * 0.05 : 0), Math.sin(a) * p.r * R);
      m.rotation.set(p.tilt[0] + run * Math.sin(t * 7 + i), p.tilt[1] + a, p.tilt[2]);
      m.scale.setScalar(s);
    });

    // flecks: what the pieces break into, suspended through the liquid, gone once it is opaque
    const fk = pieces.length && api.leafCount && wet ? Math.sin(Math.PI * clamp((b - 0.05) / 0.85)) : 0;
    flecks.visible = fk > 0.01;
    if (flecks.visible) {
      fleck.forEach((f, i) => {
        const y = FLOOR + 0.3 + f.y * (lvl - 0.5);
        const R = liquid.radiusAt(y - FLOOR) - 0.4, a = f.a + swirl * (1.6 - f.r);
        _p.set(Math.cos(a) * f.r * R, y, Math.sin(a) * f.r * R);
        _q.setFromEuler(_e.set(f.rx + t * run * 3, f.ry + a, 0));
        _m.compose(_p, _q, _s.setScalar(f.s * fk));
        flecks.setMatrixAt(i, _m);
      });
      flecks.instanceMatrix.needsUpdate = true;
    }

    // vortex: the surface climbs the wall and dips at the centre, in the liquid's own colour
    const rise = upright && wet ? run * Math.min(1.8, lvl * 0.25) : 0;
    const vm = vortex.material, lm = liquid.mesh.material;
    // the sketch pass swaps in colourless normal materials for a frame
    if (vm.color && lm.color) { vm.color.copy(lm.color).multiplyScalar(1.15); vm.opacity = Math.min(1, lm.opacity + 0.1); }
    const R = rise > 0.01 ? liquid.radiusAt(Math.min(liquid.max, lvl + rise)) - 0.03 : 1e-4;
    vortex.matrix.compose(_p.set(0, FLOOR + lvl, 0), _q.setFromAxisAngle(AY, -spin * 0.08), _s.set(R, Math.max(rise, 1e-4), R));
    vortex.matrixWorld.multiplyMatrices(jar.matrixWorld, vortex.matrix);
  };
  vortex.onBeforeRender = () => vortex.matrixWorld.multiplyMatrices(jar.matrixWorld, vortex.matrix);

  return api;
}
