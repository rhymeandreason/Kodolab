/* Powered bench equipment: desk lamp, clamp lamp on a ring stand, LED bar task lamp, lab timer, from Ecoli a handheld UV lamp (the water bath and hot plate are re-exported from cabinets.js and hotplate.js), and from Calf a blood analyzer. */
import * as THREE from 'three';
import { LIGHT, DECAY } from '../core/three-compat.js';
import { V3, lerp, clamp } from '../core/math.js';
import { makeCanvas, canvasTex, FONT } from '../core/canvas.js';
import { mesh, rbox, lathe, roundedRectShape } from '../core/geometry.js';
import { toLinear } from '../materials.js';
import { makeRingStand } from './stand.js';
import { live, paint } from './shapes.js';
import { prop, lights } from './behaviours.js';

/** Light shaft: soft at the edges (alpha falls off where you look along the cone's
 *  wall, i.e. its silhouette) and fading out away from the lamp. Unlit effect, so its own
 *  small shader rather than a mat.make material. Expects a CylinderGeometry whose top (uv.y = 1) is at the lamp. */
function beamMaterial(glow) {
  return new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color(glow) }, opacity: { value: 0 } },
    vertexShader: `
      varying vec3 vN; varying vec3 vV; varying float vY;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal); vV = -mv.xyz; vY = uv.y;   // uv.y: 0 at the far end, 1 at the lamp
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 color; uniform float opacity;
      varying vec3 vN; varying vec3 vV; varying float vY;
      void main() {
        float face = abs(dot(normalize(vN), normalize(vV)));       // 1 facing you, 0 at the sides
        float a = opacity * pow(face, 2.0) * smoothstep(0.0, 0.85, vY);
        gl_FragColor = vec4(color, a);
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
}

/* Coloured film (stage gel) over a lamp's head: film, what it looks like; light, what comes through it. */
const FILTERS = {
  red: { film: '#e5383b', light: toLinear('#ff3b30') },
  green: { film: '#2fa84f', light: toLinear('#35d657') },
  blue: { film: '#2f6fe0', light: toLinear('#2f62ff') },
};
const filterOf = (name) => {
  if (name && !FILTERS[name]) throw new Error(`lamp: no filter '${name}' (${Object.keys(FILTERS).join(', ')})`);
  return name ? FILTERS[name] : null;
};
/** The film's mesh. set(e) lights it from behind, e 0..1. */
function filterFilm(mat, geo, F) {
  const film = live(mat.make.standard({ color: toLinear(F.film), roughness: 0.3, transparent: true, opacity: 0.84, side: THREE.DoubleSide, emissive: F.light, emissiveIntensity: 0 }));
  const m = mesh(geo, film, { cast: false });
  m.renderOrder = 4; m.userData.noHL = true;
  return { mesh: m, set: (e, root) => paint(root, film, (x) => { x.emissiveIntensity = 0.75 * e; }) };
}

/** Desk lamp with a working spotlight and a warm yellow glow. setOn(0..1) fades it. The head is at local (0, 27.6, 24).
 *  color = body and shade; glow = the light's colour; on: on as a spec bench starts.
 *  filter: 'red', 'green' or 'blue' puts a coloured film over the shade's mouth. v2 (lights). */
export function makeLamp(mat, { color = toLinear('#2f8f8a'), glow = 0xffc93c, filter = null, on = false } = {}) {
  const g = new THREE.Group(), F = filterOf(filter);
  if (F) glow = F.light;
  const body = mat.make.solid(color, 0.4);
  const base = mesh(new THREE.CylinderGeometry(5.2, 5.8, 1.4, 48), body);
  base.position.y = 0.7;
  const baseRing = mesh(new THREE.TorusGeometry(5.5, 0.08, 6, 48), mat.slate, { cast: false });
  baseRing.rotation.x = Math.PI / 2; baseRing.position.y = 0.15;
  const sw = new THREE.Group();
  sw.position.set(2.8, 1.4, 2.6);
  const swBase = mesh(rbox(2.2, 0.35, 1.4, 0.3), mat.charcoal);
  const swLever = mesh(rbox(0.9, 0.5, 0.9, 0.2), body);
  swLever.position.y = 0.25;
  const lever = new THREE.Group(); lever.add(swLever); lever.rotation.x = -0.35;
  sw.add(swBase, lever);
  const pole = mesh(new THREE.CylinderGeometry(0.45, 0.45, 31.6, 20), body);
  pole.position.y = 17.2;
  const j1 = mesh(new THREE.SphereGeometry(0.9, 20, 14), mat.charcoal); j1.position.y = 33;
  const arm = mesh(new THREE.CylinderGeometry(0.4, 0.4, 24, 20), body);
  arm.rotation.x = Math.PI / 2; arm.position.set(0, 33, 12);
  const j2 = mesh(new THREE.SphereGeometry(0.8, 20, 14), mat.charcoal); j2.position.set(0, 33, 24);
  const neck = mesh(new THREE.CylinderGeometry(0.35, 0.35, 1.4, 12), mat.charcoal); neck.position.set(0, 32.2, 24);
  const shadeOuter = mesh(new THREE.CylinderGeometry(2.3, 7.6, 6.4, 64, 1, true), mat.make.standard({ color, roughness: 0.4, side: THREE.FrontSide }));
  shadeOuter.position.set(0, 28.3, 24);
  const innerMat = mat.make.standard({ color: 0xffffff, roughness: 0.6, side: THREE.BackSide, emissive: glow, emissiveIntensity: 0 });
  const shadeInner = mesh(new THREE.CylinderGeometry(2.26, 7.55, 6.38, 64, 1, true), innerMat, { cast: false });
  shadeInner.position.copy(shadeOuter.position);
  shadeInner.userData.noHL = true;
  const shadeTop = mesh(new THREE.CircleGeometry(2.3, 40), body);
  shadeTop.rotation.x = -Math.PI / 2; shadeTop.position.set(0, 31.5, 24);
  const lip = mesh(new THREE.TorusGeometry(7.6, 0.12, 8, 64), mat.slate, { cast: false });
  lip.rotation.x = Math.PI / 2; lip.position.set(0, 25.1, 24);
  const bulbMat = mat.make.standard({ color: 0xfbfaf4, roughness: 0.2, emissive: glow, emissiveIntensity: 0 });
  const bulb = mesh(new THREE.SphereGeometry(1.7, 28, 18), bulbMat, { cast: false });
  bulb.position.set(0, 27.6, 24);
  bulb.userData.noHL = true;
  const spot = new THREE.SpotLight(new THREE.Color(0xffffff).lerp(new THREE.Color(glow), F ? 1 : 0.7), 0, 0, 0.72, 0.65, DECAY);
  spot.position.set(0, 27.6, 24);
  spot.target.position.set(0, 0, 24);
  spot.castShadow = true;
  spot.shadow.mapSize.set(1024, 1024);
  spot.shadow.bias = -0.0005;
  g.add(spot, spot.target);
  const coneMat = beamMaterial(glow);
  const cone = mesh(new THREE.CylinderGeometry(7.2, 16, 25, 48, 1, true), coneMat, { cast: false, receive: false });
  cone.position.set(0, 13, 24);
  cone.renderOrder = 8;
  cone.userData.noHL = true;
  cone.raycast = () => {};
  g.add(base, baseRing, sw, pole, j1, arm, j2, neck, shadeOuter, shadeInner, shadeTop, lip, bulb, cone);
  let film = null;
  if (F) {   // the film across the mouth, held by a clip-on ring below the lip
    const disc = new THREE.CircleGeometry(7.55, 64); disc.rotateX(Math.PI / 2);
    film = filterFilm(mat, disc, F); film.mesh.position.set(0, 24.86, 24);
    const ring = mesh(new THREE.TorusGeometry(7.6, 0.2, 10, 64), mat.charcoal, { cast: false });
    ring.rotation.x = Math.PI / 2; ring.position.set(0, 24.86, 24);
    g.add(film.mesh, ring);
  }
  const api = {
    group: g, lever, on: false,
    anchors: { head: V3(0, 27.6, 24), spot: V3(0, 0, 24), switch: V3(2.8, 1.9, 2.6) },
    setOn(e) {
      this.on = e > 0.5;
      spot.intensity = 1.9 * LIGHT * e;
      bulb.material.emissiveIntensity = 1.8 * e;
      shadeInner.material.emissiveIntensity = 0.55 * e;
      cone.material.uniforms.opacity.value = (F ? 0.3 : 0.2) * e;
      film?.set(e, g);
    },
    setLever(e) { lever.rotation.x = lerp(-0.35, 0.35, e); },
  };
  return prop(api, [lights({ beam: { head: [0, 27.6, 24], aim: [0, -1, 0], angle: spot.angle, penumbra: spot.penumbra, filter }, on, apply: (s) => { api.setOn(s.on); api.setLever(s.on); } })]);
}

/** Clamp lamp: LED flood bulb in an aluminium dome reflector, on a ring stand, shining along +x.
 *  The rod rises at x = -9 from a 25 × 15 cm base; the reflector face is at x = 8.
 *  height = reflector centre above the bench; color = the stand's paint; glow = the LED's colour (≈5000 K).
 *  setOn(0..1) fades it; setLever(0..1) rocks the inline cord switch. on: on as a spec bench starts. v2 (lights). */
export function makeClampLamp(mat, { height = 12, color = toLinear('#3b4652'), glow = toLinear('#f1f4fa'), on = false } = {}) {
  const g = new THREE.Group();
  const h = Math.max(9, height);
  const alu = mat.make.standard({ color: toLinear('#c9cfd6'), roughness: 0.38, metalness: 0.85 });
  const rodX = -9, rodZ = -2, rodTop = Math.max(40, h + 22);

  // ring stand, then a right-angle boss clamp and the short rod it grips
  const stand = makeRingStand(mat, { height: rodTop, w: 25, d: 15, rodX, rodZ, rodR: 0.6, color });
  const armY = h - 4.2;
  // boss head: two blocks with crossed bores, the stand rod through one and the lamp's rod through the other
  const clamp = new THREE.Group();
  clamp.position.set(rodX, armY, 0);
  const blockA = mesh(new THREE.BoxGeometry(2, 2.4, 2), mat.charcoal);
  blockA.position.set(0, 0, rodZ);
  const blockB = mesh(new THREE.BoxGeometry(2, 2, 2), mat.charcoal);
  const screw = (x, y, z, rx, rz) => {
    const s = new THREE.Group();
    const shaft = mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.2, 8), mat.steel);
    const knob = mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.5, 14), mat.charcoal);
    shaft.position.y = 0.6; knob.position.y = 1.3;
    s.add(shaft, knob);
    s.position.set(x, y, z); s.rotation.set(rx, 0, rz);
    return s;
  };
  clamp.add(blockA, blockB, screw(-1, 0, rodZ, 0, Math.PI / 2), screw(0, 1, 0, 0, 0));
  const arm = mesh(new THREE.CylinderGeometry(0.5, 0.5, 5.4, 12), mat.steel);
  arm.rotation.z = Math.PI / 2;
  arm.position.set(rodX + 3.2, armY, 0);

  // clamp lamp: swivel knuckle under the socket, socket, dome reflector, LED flood bulb
  const knuckle = mesh(new THREE.CylinderGeometry(0.95, 0.95, 1.6, 16), mat.charcoal);
  knuckle.rotation.x = Math.PI / 2;
  knuckle.position.set(-3.6, armY, 0);
  const wing = mesh(new THREE.BoxGeometry(0.35, 2, 0.5), mat.charcoal);   // wing nut on the swivel bolt
  wing.position.set(-3.6, armY, 1.05);
  const stem = mesh(new THREE.CylinderGeometry(0.45, 0.45, 2.6, 10), mat.charcoal);
  stem.position.set(-3.6, armY + 1.6, 0);
  const socket = mesh(new THREE.CylinderGeometry(1.7, 1.9, 5.2, 18), mat.make.solid(toLinear('#2a2e33'), 0.5));
  socket.rotation.z = -Math.PI / 2;
  socket.position.set(-4.4, h, 0);
  const strain = mesh(new THREE.CylinderGeometry(0.55, 0.9, 1.4, 10), mat.rubber);
  strain.rotation.z = Math.PI / 2;
  strain.position.set(-7.6, h, 0);

  // dome profile along the lathe's y, then turned so +y points along +x
  const faceX = 8, backX = -1.8, R = 7;
  const prof = [];
  for (let i = 0; i <= 7; i++) {
    const t = i / 7;
    prof.push([2.1 + (R - 2.1) * (1 - (1 - t) ** 2.2), t * (faceX - backX)]);
  }
  const domeGeo = lathe(prof, 32);
  domeGeo.rotateZ(-Math.PI / 2); domeGeo.translate(backX, h, 0);
  const domeOut = mesh(domeGeo, mat.make.standard({ color: toLinear('#b9c0c8'), roughness: 0.42, metalness: 0.8, side: THREE.FrontSide }));
  const innerMat = mat.make.standard({ color: toLinear('#e9edf1'), roughness: 0.22, metalness: 0.7, side: THREE.BackSide, emissive: glow, emissiveIntensity: 0 });
  const domeIn = mesh(domeGeo, innerMat, { cast: false });
  domeIn.userData.noHL = true;
  const lip = mesh(new THREE.TorusGeometry(R, 0.22, 5, 32), alu, { cast: false });
  lip.rotation.y = Math.PI / 2; lip.position.set(faceX, h, 0);
  const domeBack = mesh(new THREE.CircleGeometry(2.1, 18), alu);
  domeBack.rotation.y = -Math.PI / 2; domeBack.position.set(backX, h, 0);

  // BR-style LED flood: finned white housing, frosted face that glows
  const bulbX0 = -1.2, faceBulbX = 4.2;
  const housing = mesh(new THREE.CylinderGeometry(4.3, 1.5, faceBulbX - bulbX0, 20, 1, true), mat.make.solid(toLinear('#eef0f2'), 0.5));
  housing.rotation.z = -Math.PI / 2;
  housing.position.set((bulbX0 + faceBulbX) / 2, h, 0);
  const fins = mesh(new THREE.CylinderGeometry(2.6, 1.9, 1.6, 12, 1, true), mat.make.solid(toLinear('#9aa3ad'), 0.45, { metalness: 0.4 }));
  fins.rotation.z = -Math.PI / 2; fins.position.set(bulbX0 + 0.8, h, 0);
  const lensMat = mat.make.standard({ color: toLinear('#f6f6f3'), roughness: 0.35, emissive: glow, emissiveIntensity: 0 });
  const lensGeo = new THREE.SphereGeometry(5.2, 24, 4, 0, Math.PI * 2, 0, 0.98);   // a shallow cap, 4.3 cm across the rim
  lensGeo.rotateZ(-Math.PI / 2); lensGeo.translate(faceBulbX - 5.2 * Math.cos(0.98), h, 0);
  const lens = mesh(lensGeo, lensMat, { cast: false });
  lens.userData.noHL = true;
  const lensX = faceBulbX + 5.2 * (1 - Math.cos(0.98));

  const spot = new THREE.SpotLight(new THREE.Color(glow), 0, 0, 0.62, 0.7, DECAY);
  spot.position.set(lensX + 0.2, h, 0);
  spot.target.position.set(lensX + 30, h, 0);
  spot.castShadow = true;
  spot.shadow.mapSize.set(1024, 1024);
  spot.shadow.bias = -0.0005;
  g.add(spot, spot.target);

  const cone = mesh(new THREE.CylinderGeometry(6.6, 13, 22, 40, 1, true), beamMaterial(glow), { cast: false, receive: false });
  cone.rotation.z = Math.PI / 2;
  cone.position.set(faceX + 11, h, 0);
  cone.renderOrder = 8;
  cone.userData.noHL = true;
  cone.raycast = () => {};

  // cord: out the back of the socket, down past the rod to the bench, through an inline rocker switch
  const swPos = V3(-12, 0.55, 10.5);
  const cordPts = [V3(-8.3, h, 0), V3(-11, h - 0.5, 0.4), V3(-12.5, h * 0.5, 2.5), V3(-13.4, 0.5, 6), V3(-12.6, 0.42, 8.6), V3(swPos.x + 0.2, 0.42, swPos.z - 1.6)];
  const cordMat = mat.make.solid(toLinear('#20242a'), 0.6);
  const cord = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cordPts), 36, 0.28, 6), cordMat);
  const tail = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(swPos.x, 0.42, swPos.z + 1.6), V3(-13, 0.3, 14), V3(-17, 0.3, 16)]), 14, 0.28, 6), cordMat);
  const sw = new THREE.Group();
  sw.position.copy(swPos);
  const swBody = mesh(new THREE.CapsuleGeometry(0.6, 2.2, 3, 8), mat.make.solid(toLinear('#2a2e33'), 0.45));
  swBody.rotation.x = Math.PI / 2; swBody.scale.set(1.35, 1, 1);
  const rocker = mesh(new THREE.BoxGeometry(0.9, 0.35, 1.4), mat.make.solid(toLinear('#e9eef2'), 0.4));
  const lever = new THREE.Group(); lever.position.y = 0.6; lever.add(rocker); lever.rotation.x = -0.18;
  sw.add(swBody, lever);

  g.add(stand.group, clamp, arm, knuckle, wing, stem, socket, strain, domeOut, domeIn, lip, domeBack,
    housing, fins, lens, cone, cord, tail, sw);
  const api = {
    group: g, lever, on: false,
    anchors: { head: V3(faceX, h, 0), beam: V3(1, 0, 0), switch: V3(swPos.x, swPos.y + 0.75, swPos.z) },
    setOn(e) {
      this.on = e > 0.5;
      spot.intensity = 6 * LIGHT * e;
      lens.material.emissiveIntensity = 3 * e;
      domeIn.material.emissiveIntensity = 1 * e;
      cone.material.uniforms.opacity.value = 0.3 * e;
    },
    setLever(e) { lever.rotation.x = lerp(-0.18, 0.18, e); },
  };
  return prop(api, [lights({ beam: { head: [faceX, h, 0], aim: [1, 0, 0], angle: spot.angle, penumbra: spot.penumbra }, on, apply: (s) => { api.setOn(s.on); api.setLever(s.on); } })]);
}

/** LED task lamp: a flat head whose diffuser shows LED dots, on a two-segment spring arm over a round
 *  weighted base. The panel faces +x; rotate the group to aim it.
 *  head = 'disc' (14 cm across, dots in concentric rings) or 'bar' (48 cm along z, two rows of dots,
 *  to shine across a row of tubes set parallel to it).
 *  height = panel centre above the bench; color = the plastic; glow = the LEDs' colour (cool white).
 *  setOn(0..1) fades it; setLever(0..1) presses the button on the base. on: on as a spec bench starts.
 *  filter: 'red', 'green' or 'blue' clips a coloured film over the panel.
 *  v2 (lights): the bar's two spots are taken as one at its middle. */
export function makeLedLamp(mat, { head: kind = 'disc', height = 12, color = toLinear('#f1f2f0'), glow = toLinear('#eef3fb'), filter = null, on = false } = {}) {
  const g = new THREE.Group(), F = filterOf(filter);
  if (F) glow = F.light;
  const disc = kind !== 'bar';
  const h = Math.max(disc ? 9.5 : 9, height);   // a lower disc hits the base
  const body = mat.make.solid(color, 0.62);
  const hinge = mat.make.solid(toLinear('#9aa1a8'), 0.45, { metalness: 0.3 });
  const axisZ = (geo) => { geo.rotateX(Math.PI / 2); return geo; };

  // weighted base, with the pivot fork and the power button on top
  const base = mesh(lathe([[0, 0], [7.6, 0], [8, 0.4], [7.9, 1.4], [7, 2.2], [0, 2.4]], 40), body);
  const fork = mesh(new THREE.BoxGeometry(1.6, 1.6, 2.8), hinge);
  const pivot = V3(-1.5, 3.4, 0);
  fork.position.set(pivot.x, 2.8, 0);
  const btnPos = V3(3.6, 2.15, 0);
  const lever = new THREE.Group();
  lever.position.copy(btnPos);
  lever.add(mesh(new THREE.CylinderGeometry(0.7, 0.75, 0.5, 16), hinge));
  const cord = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(-7.4, 0.35, 0), V3(-11, 0.3, 0.6), V3(-17, 0.3, 3.5)]), 14, 0.25, 6), mat.make.solid(toLinear('#e4e6e8'), 0.6));

  // head: 2 deep (x), its +x face the panel. The disc is a lathe turned onto x; the bar a slab 7 tall, 48 long
  const T = 2, backX = 6.2, panelX = backX + T;
  const L = 48, W = 7, R = 7;
  let shell;
  if (disc) {
    const geo = lathe([[0, 0], [R - 0.4, 0], [R, 0.4], [R, 1.6], [R - 0.3, T], [0, T]], 40);
    geo.rotateZ(-Math.PI / 2); geo.translate(backX, h, 0);
    shell = mesh(geo, body);
  } else {
    shell = mesh(rbox(T, W, L, 0.8), body);
    shell.position.set(backX + T / 2, h - W / 2, 0);
  }
  const diffMat = mat.make.standard({ color: toLinear('#f6f7f8'), roughness: 0.3, emissive: glow, emissiveIntensity: 0 });
  const diffuser = mesh(disc ? new THREE.CircleGeometry(R - 0.8, 40) : new THREE.PlaneGeometry(L - 2.4, W - 1.6), diffMat, { cast: false });
  diffuser.rotation.y = Math.PI / 2; diffuser.position.set(panelX + 0.01, h, 0);
  diffuser.userData.noHL = true;
  const dotMat = mat.make.standard({ color: toLinear('#e9dfb4'), roughness: 0.25,   // phosphor yellow, so the dots read when off
    emissive: glow, emissiveIntensity: 0 });
  const at = [];   // [y, z] of each dot on the panel
  if (disc) {
    at.push([0, 0]);
    for (const [r, n] of [[1.4, 6], [2.8, 12], [4.2, 18], [5.5, 22]]) {
      for (let i = 0; i < n; i++) { const a = (i + (n % 4 ? 0.5 : 0)) / n * Math.PI * 2; at.push([r * Math.sin(a), r * Math.cos(a)]); }
    }
  } else {
    const N = 40, pitch = (L - 4) / N;
    for (const y of [-1.1, 1.1]) for (let i = 0; i < N; i++) at.push([y, (i - (N - 1) / 2) * pitch]);
  }
  const dotGeo = new THREE.CircleGeometry(0.34, 8); dotGeo.rotateY(Math.PI / 2);
  const dots = new THREE.InstancedMesh(dotGeo, dotMat, at.length);
  const m4 = new THREE.Matrix4();
  at.forEach(([y, z], i) => dots.setMatrixAt(i, m4.makeTranslation(panelX + 0.03, h + y, z)));
  dots.userData.noHL = true;
  const knuckle = mesh(axisZ(new THREE.CylinderGeometry(1.15, 1.15, 2.4, 18)), body);
  const knuckleC = V3(backX - 1, h, 0);
  knuckle.position.copy(knuckleC);
  const caps = mesh(axisZ(new THREE.CylinderGeometry(0.6, 0.6, 2.9, 12)), hinge);
  caps.position.copy(knuckleC);

  // two-segment arm: paired rods, a hinge at each joint, a spring along each segment
  const elbow = V3(-4, h + 13, 0);
  const segment = (a, b, springFrac) => {
    const s = new THREE.Group();
    const d = b.clone().sub(a), len = d.length();
    s.position.copy(a);
    s.rotation.z = Math.atan2(-d.x, d.y);
    for (const z of [-0.95, 0.95]) {
      const rod = mesh(new THREE.CylinderGeometry(0.32, 0.32, len, 10), body);
      rod.position.set(0, len / 2, z);
      s.add(rod);
    }
    const turns = 16, sl = len * springFrac, pts = [];
    for (let i = 0; i <= 72; i++) { const t = i / 72, ang = t * turns * Math.PI * 2; pts.push(V3(Math.cos(ang) * 0.32, len * 0.15 + t * sl, Math.sin(ang) * 0.32)); }
    const spring = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 72, 0.06, 3), hinge, { cast: false });
    s.add(spring);
    return s;
  };
  const lower = segment(pivot, elbow, 0.55), upper = segment(elbow, knuckleC, 0.45);
  const joint = (p) => { const j = mesh(axisZ(new THREE.CylinderGeometry(0.75, 0.75, 2.8, 14)), hinge); j.position.copy(p); return j; };

  // the disc's cone covers a 15 cm row of tubes 15-20 cm away; the bar takes two along its length
  const spots = (disc ? [0] : [-12, 12]).map((z) => {
    const s = new THREE.SpotLight(new THREE.Color(glow), 0, 0, disc ? 0.75 : 0.95, disc ? 0.6 : 0.8, DECAY);
    s.position.set(panelX + 0.4, h, z);
    s.target.position.set(panelX + 30, h, z);
    s.castShadow = true;
    s.shadow.mapSize.set(1024, 1024);
    s.shadow.bias = -0.0005;
    g.add(s, s.target);
    return s;
  });

  // faint beam, its narrow end at the panel: a cone for the disc, a square frustum stretched to the bar
  let beamGeo;
  if (disc) beamGeo = new THREE.CylinderGeometry(R - 0.8, R + 2.5, 16, 32, 1, true);
  else {
    beamGeo = new THREE.CylinderGeometry(1, 1.5, 16, 4, 1, true);
    beamGeo.rotateY(Math.PI / 4); beamGeo.scale((W - 1.6) / 2 / Math.SQRT1_2, 1, (L - 4) / 2 / Math.SQRT1_2);
  }
  beamGeo.rotateZ(Math.PI / 2);
  const beam = mesh(beamGeo, beamMaterial(glow), { cast: false, receive: false });
  beam.position.set(panelX + 8, h, 0);
  beam.renderOrder = 8;
  beam.userData.noHL = true;
  beam.raycast = () => {};

  g.add(base, fork, lever, cord, shell, diffuser, dots, knuckle, caps, lower, upper, joint(pivot), joint(elbow), beam);
  let film = null;
  if (F) {   // the film stands just off the panel in a dark clip-on frame
    const x = panelX + 0.34, geo = disc ? new THREE.CircleGeometry(R - 0.15, 48) : new THREE.PlaneGeometry(L - 0.9, W - 0.5);
    geo.rotateY(Math.PI / 2);
    film = filterFilm(mat, geo, F); film.mesh.position.set(x, h, 0);
    let frame;
    if (disc) { frame = new THREE.TorusGeometry(R - 0.1, 0.24, 10, 64); frame.rotateY(Math.PI / 2); }
    else {
      const s = roundedRectShape(L - 0.3, W - 0.1, 0.6); s.holes.push(roundedRectShape(L - 1.3, W - 1.1, 0.35));
      frame = new THREE.ExtrudeGeometry(s, { depth: 0.4, bevelEnabled: false, curveSegments: 6 }); frame.translate(0, 0, -0.2); frame.rotateY(Math.PI / 2);
    }
    const fr = mesh(frame, mat.charcoal); fr.position.set(x, h, 0);
    g.add(film.mesh, fr);
  }
  const api = {
    group: g, lever, on: false,
    anchors: { head: V3(panelX, h, 0), beam: V3(1, 0, 0), switch: V3(btnPos.x, btnPos.y + 0.25, 0) },
    setOn(e) {
      this.on = e > 0.5;
      for (const s of spots) s.intensity = (disc ? 5 : 3.5) * LIGHT * e;
      dotMat.emissiveIntensity = 3 * e;
      diffMat.emissiveIntensity = 0.45 * e;
      beam.material.uniforms.opacity.value = (F ? 0.26 : 0.12) * e;
      film?.set(e, g);
    },
    setLever(e) { lever.position.y = btnPos.y - 0.18 * e; },
  };
  return prop(api, [lights({ beam: { head: [panelX, h, 0], aim: [1, 0, 0], angle: spots[0].angle, penumbra: spots[0].penumbra, filter }, on, apply: (s) => { api.setOn(s.on); api.setLever(s.on); } })]);
}

/** Digital lab timer (orange case). draw(seconds, running) updates the screen. */
export function makeTimer(mat, { color = toLinear('#f08a4b') } = {}) {
  const g = new THREE.Group();
  const body = mesh(rbox(6.6, 3.8, 2.6, 0.7), mat.make.solid(color, 0.45));
  const c = makeCanvas(512, 200); const tex = canvasTex(c);
  const screen = mesh(new THREE.PlaneGeometry(5.2, 2.05), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), { cast: false });
  screen.position.set(0, 1.95, 1.31);
  const btnA = mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.35, 20), mat.teal);
  btnA.position.set(1.6, 3.9, 0);
  const btnB = mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.3, 20), mat.slate);
  btnB.position.set(-1.5, 3.88, 0);
  g.add(body, screen, btnA, btnB);
  let last = '';
  const api = {
    group: g, btn: btnA,
    anchors: { button: V3(1.6, 4.1, 0) },
    draw(sec, running) {
      const hrs = sec >= 6000;   // past 99:59 it counts hours and minutes, as a kitchen timer does
      const m = hrs ? Math.floor(sec / 3600) : Math.floor(sec / 60), s = hrs ? Math.floor((sec % 3600) / 60) : Math.floor(sec % 60);
      const str = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` + (running ? '1' : '0');
      if (str === last) return;
      last = str;
      const x = c.getContext('2d');
      x.fillStyle = '#121c27'; x.fillRect(0, 0, 512, 200);
      x.fillStyle = running ? '#7ef0b5' : '#5d7a8c';
      x.font = `600 132px 'JetBrains Mono', ui-monospace, monospace`;
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(str.slice(0, 5), 256, 108);
      x.font = `600 22px ${FONT}`; x.fillStyle = '#5d7a8c'; x.textAlign = 'left';
      x.fillText(running ? '● RUN' : hrs ? 'HR  MIN' : 'MIN  SEC', 18, 26);
      tex.needsUpdate = true;
    },
    /** What a lab can read of it: in a spec lab (spec.js) its screen is the card's lapse clock. */
    describe: () => ({ behaviours: [], state: {}, clips: {}, anchors: Object.keys(api.anchors), caps: [], shows: 'the elapsed real time of the lab\'s lapse waits: 0 before the first, running through each, holding after (measure.js timerReading: the card\'s clock)' }),
  };
  api.draw(0, false);
  return api;
}

// the water bath lives in cabinets.js with the other cabinet instruments
export { makeWaterBath } from './cabinets.js';

/** Handheld UV lamp (from Ecoli): a dark box with a purple window underneath, a handle on
 *  top and a spotlight pointing down (-y). 8.5 × 2.5 cm. setOn(0..1) lights the window and the spot. */
export function makeUvLamp(mat, { glow = 0x8b5cf6, range = 70 } = {}) {
  const g = new THREE.Group();
  const body = mesh(rbox(8.5, 1.3, 2.5, 0.3), mat.make.solid(toLinear('#1e293b'), 0.35));
  body.position.y = -0.65;
  const winMat = mat.make.standard({ color: toLinear('#4c1d95'), emissive: toLinear('#7c3aed'), emissiveIntensity: 0.35, roughness: 0.2 });
  const win = mesh(new THREE.BoxGeometry(7.3, 0.15, 1.7), winMat, { cast: false });
  win.position.y = -0.7;
  win.userData.noHL = true;
  const handle = mesh(new THREE.TorusGeometry(1.6, 0.2, 10, 28, Math.PI), mat.make.solid(toLinear('#334155'), 0.4));
  handle.position.y = 0.6;
  const sw = mesh(new THREE.BoxGeometry(0.6, 0.2, 0.5), mat.make.solid(toLinear('#a78bfa'), 0.4));
  sw.position.set(3, 0.7, 0);
  const spot = new THREE.SpotLight(glow, 0, range, 1.05, 0.6, DECAY);
  spot.position.set(0, -0.8, 0);
  spot.target.position.set(0, -20, 0);
  g.add(body, win, handle, sw, spot, spot.target);
  return {
    group: g, spot,
    anchors: { spot: V3(0, -0.8, 0), top: V3(0, 2.2, 0) },
    setOn(e) { winMat.emissiveIntensity = 0.35 + 2.6 * e; spot.intensity = 1.0 * LIGHT * e; },
  };
}

export { makeHotPlate } from './hotplate.js';

/** Benchtop blood analyzer, 14 × 12 cm, 7.5 cm tall: a sample port on top (anchors.port, where a
 *  pipette tip dispenses) and a sloped screen. setScreen({ title, progress, rows }) repaints it:
 *  progress 0..1 shows a bar while it runs, rows [{ name, value, unit, flag }] the results once
 *  progress is 1 or omitted. flag 'L' / 'H' marks a value out of range. The prop shows what it's
 *  given and knows no chemistry. */
export function makeAnalyzer(mat, { color = toLinear('#e9edf2') } = {}) {
  const g = new THREE.Group();
  const W = 14, D = 12, H = 7.5;
  g.add(mesh(rbox(W, H, D, 0.9), mat.make.solid(color, 0.45)));
  const SY = 3.9, BH = 5.2;                       // screen centre; rbox's base is y = 0, so centre the bezel on SY
  const bezel = mesh(rbox(W - 2, BH, 0.4, 0.3), mat.make.solid(toLinear('#26303b'), 0.4));
  bezel.position.set(0, SY - BH / 2, D / 2 - 0.05);
  g.add(bezel);
  const c = makeCanvas(640, 400), tex = canvasTex(c);
  const screen = mesh(new THREE.PlaneGeometry(W - 3, 4.4), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), { cast: false });
  screen.position.set(0, SY, D / 2 + 0.17); screen.userData.noSketch = true;
  g.add(screen);
  const port = mesh(new THREE.CylinderGeometry(0.9, 0.7, 0.4, 24), mat.make.solid(toLinear('#3b82f6'), 0.35));
  port.position.set(3.6, H + 0.1, -2.6);
  const hole = mesh(new THREE.CircleGeometry(0.42, 20), mat.make.solid(toLinear('#0f172a'), 0.6), { cast: false });
  hole.rotation.x = -Math.PI / 2; hole.position.set(3.6, H + 0.31, -2.6);
  g.add(port, hole);
  let last = '';
  const api = {
    group: g,
    anchors: { port: V3(3.6, H + 0.3, -2.6), top: V3(0, H, 0), screen: V3(0, 6, D / 2) },
    setScreen({ title = 'READY', progress, rows = [] } = {}) {
      const key = JSON.stringify([title, progress == null ? null : Math.round(progress * 40), rows]);
      if (key === last) return;
      last = key;
      const x = c.getContext('2d');
      x.fillStyle = '#0b1220'; x.fillRect(0, 0, 640, 400);
      x.textBaseline = 'middle'; x.textAlign = 'left';
      x.fillStyle = '#94a3b8'; x.font = `700 30px ${FONT}`; x.fillText(title, 30, 40);
      if (progress != null && progress < 1) {
        x.fillStyle = '#1e293b'; x.fillRect(30, 190, 580, 26);
        x.fillStyle = '#7ef0b5'; x.fillRect(30, 190, 580 * progress, 26);
        tex.needsUpdate = true;
        return;
      }
      rows.forEach((r, i) => {
        const y = 100 + i * 50;
        x.fillStyle = '#cbd5e1'; x.font = `600 30px ${FONT}`; x.fillText(r.name, 30, y);
        x.fillStyle = r.flag ? '#fb923c' : '#7ef0b5'; x.font = `700 36px 'JetBrains Mono', ui-monospace, monospace`;
        x.textAlign = 'right'; x.fillText(String(r.value), 430, y);
        x.textAlign = 'left'; x.fillStyle = '#64748b'; x.font = `600 22px ${FONT}`; x.fillText(r.unit || '', 445, y);
        if (r.flag) { x.fillStyle = '#fb923c'; x.font = `800 30px ${FONT}`; x.fillText(r.flag, 580, y); }
      });
      tex.needsUpdate = true;
    },
  };
  api.setScreen();
  return api;
}

/* A rounded slab with a round hole through it, base at y = 0. Shape coordinates are (x, -z). */
function slabWithHole(w, d, r, h, hole, b = 0.35) {
  const shape = roundedRectShape(w - 2 * b, d - 2 * b, r - b);
  const path = new THREE.Path(); path.absarc(hole.x, -hole.z, hole.r + b, 0, Math.PI * 2, true);
  shape.holes.push(path);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: h - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 32 });
  geo.rotateX(-Math.PI / 2); geo.translate(0, b, 0); geo.computeVertexNormals();
  return geo;
}

/** Benchtop microcentrifuge, 26 × 30 cm, 12 cm tall, with a 12-place fixed-angle rotor for
 *  1.5 mL tubes (makeMicroTube) held at 45°, tops in, bottoms out.
 *  rotor            group that spins; seat(tube, i) parents a tube into slot i, hinge facing out
 *  slots[i]         { pos, quat, pellet } in rotor space: a tube's tip, its turn, and where a pellet
 *                   collects (the outer wall at the bottom, under the hinge)
 *  rMax             cm from the axis to a tube's tip; rcf(rpm) and rpmFor(g) use it
 *  setOpen(0..1)    opens the lid on its back hinge; open reads it back
 *  setSpeed(rpm)    rotor speed. The render loop turns the rotor; past a few hundred rpm it blurs
 *  setImbalance(k)  0 balanced … 1 a lone tube: the machine shakes in proportion to speed
 *  setScreen({ rpm, time, running, units: 'rcf' | 'rpm' })  the front display; time in seconds
 *  setAngle(a)      rotor angle, to restore a pose
 *  Slot 1 faces +z; slot i + 6 is across the rotor from slot i. */
export function makeMicrocentrifuge(mat, { color = toLinear('#eef1f4'), lidColor = toLinear('#d3d9e0'), slots: N = 12 } = {}) {
  const W = 26, D = 30, H = 11.5, FOOT = 0.35, ZC = -2.5, RC = 11;
  const ROT_Y = FOOT + 9.0, RS = 4.9, TILT = Math.PI / 4, SEAT = 4.7;
  const g = new THREE.Group(), body = new THREE.Group();
  body.position.y = 0; g.add(body);
  const add = (geo, m, x, y, z, o) => { const b = mesh(geo, m, o); b.position.set(x, y, z); body.add(b); return b; };

  // housing: a deck with the chamber bored through it, a dark bowl, feet
  add(slabWithHole(W, D, 4, H, { x: 0, z: ZC, r: RC }), mat.make.solid(color, 0.45), 0, FOOT, 0);
  const bowlMat = mat.make.solid(toLinear('#3a4048'), 0.65, { side: THREE.BackSide });
  add(new THREE.CylinderGeometry(RC + 0.05, RC + 0.05, H - 0.9, 64, 1, true), bowlMat, 0, FOOT + 0.6 + (H - 0.9) / 2, ZC, { cast: false });
  const floor = add(new THREE.CircleGeometry(RC + 0.05, 64), mat.make.solid(toLinear('#2c3138'), 0.7), 0, FOOT + 0.6, ZC, { cast: false });
  floor.rotation.x = -Math.PI / 2;
  add(new THREE.CylinderGeometry(1.1, 1.4, ROT_Y - 4.4 - FOOT - 0.6, 24), mat.steel, 0, (ROT_Y - 4.4 + FOOT + 0.6) / 2, ZC);
  for (const [x, z] of [[-10, -12], [10, -12], [-10, 12], [10, 12]]) add(new THREE.CylinderGeometry(1, 1.1, FOOT + 0.05, 20), mat.rubber, x, FOOT / 2, z);

  // rotor: machined aluminium, holes and slot numbers printed on its top face
  const rotor = new THREE.Group();
  rotor.position.set(0, ROT_Y, ZC);
  body.add(rotor);
  const alu = mat.make.standard({ color: toLinear('#c4cad1'), roughness: 0.32, metalness: 0.75, side: THREE.DoubleSide });
  rotor.add(mesh(lathe([[0, -4.4], [6.5, -4.4], [9.2, -3.6], [9.8, -2.4], [9.8, -0.35], [9.45, 0], [0, 0]], 64), alu));
  const slotAngle = (i) => Math.PI / 2 - (i * Math.PI * 2) / N;
  const TR = 9.45, c = makeCanvas(1024, 1024), tex = canvasTex(c);
  {
    const x = c.getContext('2d'), px = (v) => (v / TR + 1) * 512, s = 512 / TR;
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, 1024, 1024);
    x.strokeStyle = '#b9c0c8'; x.lineWidth = 3;
    for (const rr of [2.4, 7.0]) { x.beginPath(); x.arc(512, 512, rr * s, 0, Math.PI * 2); x.stroke(); }
    for (let i = 0; i < N; i++) {
      const a = slotAngle(i);
      x.save(); x.translate(px(RS * Math.cos(a)), px(RS * Math.sin(a))); x.rotate(a);
      x.fillStyle = '#9aa3ad'; x.beginPath(); x.ellipse(0, 0, 1.52 * s, 1.1 * s, 0, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#20252b'; x.beginPath(); x.ellipse(0, 0, 1.4 * s, 1.0 * s, 0, 0, Math.PI * 2); x.fill();
      x.restore();
      x.save(); x.translate(px(8.15 * Math.cos(a)), px(8.15 * Math.sin(a))); x.rotate(a - Math.PI / 2);
      x.fillStyle = '#4b5561'; x.font = `700 46px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(String(i + 1), 0, 0); x.restore();
    }
  }
  const face = mesh(new THREE.CircleGeometry(TR, 96), mat.make.standard({ map: tex, color: toLinear('#c9cfd6'), roughness: 0.35, metalness: 0.6 }), { cast: false });
  face.rotation.x = -Math.PI / 2; face.position.y = 0.015;
  rotor.add(face);
  const nutMat = mat.make.solid(toLinear('#2f5fa8'), 0.4);
  const nut = mesh(new THREE.CylinderGeometry(1.5, 1.6, 1.0, 12), nutMat); nut.position.y = 0.5;
  const knob = mesh(new THREE.CylinderGeometry(0.9, 1.1, 0.7, 24), nutMat); knob.position.y = 1.35;
  rotor.add(nut, knob);
  const blurMat = mat.make.standard({ color: toLinear('#b3bac2'), roughness: 0.4, metalness: 0.4, transparent: true, opacity: 0, depthWrite: false });
  const blur = mesh(new THREE.CylinderGeometry(9.5, 9.5, 1.5, 64, 1, true), blurMat, { cast: false });
  const blurTop = mesh(new THREE.RingGeometry(1.6, 9.5, 64), blurMat, { cast: false });
  blur.position.set(0, ROT_Y + 0.75, ZC); blurTop.rotation.x = -Math.PI / 2; blurTop.position.set(0, ROT_Y + 1.5, ZC);
  blur.renderOrder = blurTop.renderOrder = 4; blur.userData.noHL = blurTop.userData.noHL = true;
  body.add(blur, blurTop);

  // slots: tube origin is its tip, +y its axis, -z its hinge
  const UP = V3(0, 1, 0), slots = [];
  for (let i = 0; i < N; i++) {
    const a = slotAngle(i), u = V3(Math.cos(a), 0, Math.sin(a));
    const axis = UP.clone().multiplyScalar(Math.cos(TILT)).addScaledVector(u, -Math.sin(TILT));
    const hinge = u.clone().multiplyScalar(Math.cos(TILT)).addScaledVector(UP, Math.sin(TILT));
    const zA = hinge.clone().negate(), xA = new THREE.Vector3().crossVectors(axis, zA);
    const quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(xA, axis, zA));
    const pos = u.clone().multiplyScalar(RS).addScaledVector(axis, -SEAT);
    const pellet = V3(0, 0.55, -0.32).applyQuaternion(quat).add(pos);
    slots.push({ pos, quat, pellet });
  }
  const rMax = Math.hypot(slots[0].pos.x, slots[0].pos.z);

  // lid: hinged at the back, a smoked dome over the rotor
  const LZ0 = -D / 2 + 0.3, LZ1 = 11, LD = LZ1 - LZ0, LC = (LZ0 + LZ1) / 2, LT = 1.0, RW = 8.6;
  const pivot = new THREE.Group(); pivot.position.set(0, FOOT + H - 0.05, LZ0); body.add(pivot);
  const lidMat = mat.make.solid(lidColor, 0.4);
  const lid = mesh(slabWithHole(W - 0.6, LD, 3.7, LT, { x: 0, z: ZC - LC, r: RW }, 0.3), lidMat);
  lid.position.z = LC - LZ0; pivot.add(lid);
  const HD = 2.2, RSph = (RW * RW + HD * HD) / (2 * HD), ph0 = Math.asin(RW / RSph);
  const domePts = Array.from({ length: 17 }, (_, k) => { const ph = ph0 * (1 - k / 16); return [RSph * Math.sin(ph), RSph * Math.cos(ph) - (RSph - HD)]; });
  const dome = mesh(lathe(domePts, 64), mat.make.plastic({ color: '#8d9dae', opacity: 0.38 }), { cast: false });
  dome.position.set(0, LT - 0.05, ZC - LZ0); dome.renderOrder = 3; pivot.add(dome);
  const rim = mesh(new THREE.TorusGeometry(RW + 0.1, 0.22, 10, 64), mat.make.solid(toLinear('#5b6672'), 0.45));
  rim.rotation.x = Math.PI / 2; rim.position.set(0, LT, ZC - LZ0); pivot.add(rim);
  const latch = mesh(rbox(5, 0.5, 1.4, 0.2), mat.make.solid(toLinear('#5b6672'), 0.45));
  latch.position.set(0, 0.25, LD - 0.2); pivot.add(latch);

  // front panel: screen and two buttons
  const FZ = D / 2;
  add(rbox(17, 5.6, 0.4, 0.3), mat.make.solid(toLinear('#26303b'), 0.4), 0, FOOT + 3.1, FZ - 0.1);
  const sc = makeCanvas(512, 192), stex = canvasTex(sc);
  const screen = add(new THREE.PlaneGeometry(9.6, 3.6), new THREE.MeshBasicMaterial({ map: stex, toneMapped: false }), -2.9, FOOT + 5.9, FZ + 0.12, { cast: false });
  screen.userData.noSketch = true;
  const button = (x, col) => { const b = add(new THREE.CylinderGeometry(0.85, 0.85, 0.5, 24), mat.make.solid(col, 0.35), x, FOOT + 5.9, FZ + 0.2); b.rotation.x = Math.PI / 2; return b; };
  const startBtn = button(4.4, toLinear('#22a06b')), openBtn = button(6.6, toLinear('#64748b'));

  let lastScreen = '';
  const api = {
    group: g, rotor, slots, rMax, lidPivot: pivot, startBtn, openBtn,
    open: 0, rpm: 0, imbalance: 0, angle: 0, units: 'rcf',
    anchors: {
      top: V3(0, FOOT + H + LT, 0), rotor: V3(0, ROT_Y, ZC), screen: V3(-2.9, FOOT + 5.9, FZ + 0.12),
      start: V3(4.4, FOOT + 5.9, FZ + 0.45), open: V3(6.6, FOOT + 5.9, FZ + 0.45), latch: V3(0, FOOT + H + 0.5, LZ1),
    },
    rcf(rpm) { return 1.118e-5 * rMax * rpm * rpm; },
    rpmFor(xg) { return Math.sqrt(xg / (1.118e-5 * rMax)); },
    setOpen(k) { this.open = clamp(k); pivot.rotation.x = -1.45 * this.open; return this; },
    setSpeed(rpm) { this.rpm = Math.max(0, rpm); return this; },
    setImbalance(k) { this.imbalance = clamp(k); return this; },
    setAngle(a) { this.angle = a; rotor.rotation.y = a; return this; },
    seat(tube, i) { rotor.add(tube.group); tube.group.position.copy(slots[i].pos); tube.group.quaternion.copy(slots[i].quat); return tube; },
    setScreen({ rpm = 0, time = 0, running = false, units = this.units } = {}) {
      this.units = units;
      const big = units === 'rpm' ? Math.round(rpm / 10) * 10 : Math.round(this.rcf(rpm) / 10) * 10;
      const t = Math.max(0, Math.round(time)), mmss = `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
      const key = `${big}|${mmss}|${running}|${units}`;
      if (key === lastScreen) return this;
      lastScreen = key;
      const x = sc.getContext('2d');
      x.fillStyle = '#0b1220'; x.fillRect(0, 0, 512, 192);
      x.textBaseline = 'middle';
      x.fillStyle = running ? '#7ef0b5' : '#5eead4';
      x.font = `700 84px 'JetBrains Mono', ui-monospace, monospace`; x.textAlign = 'right';
      x.fillText(big.toLocaleString('en-US'), 300, 92);
      x.font = `600 32px ${FONT}`; x.textAlign = 'left'; x.fillText(units === 'rpm' ? 'rpm' : '× g', 310, 80);
      x.fillStyle = running ? '#fdba74' : '#94a3b8';
      x.font = `700 44px 'JetBrains Mono', ui-monospace, monospace`; x.textAlign = 'right'; x.fillText(mmss, 494, 156);
      x.fillStyle = running ? '#fb923c' : '#475569'; x.font = `700 24px ${FONT}`; x.textAlign = 'left';
      x.fillText(running ? '● RUN' : 'STOP', 24, 160);
      stex.needsUpdate = true;
      return this;
    },
  };
  api.setOpen(0).setScreen();

  // the render loop turns the rotor, so a lab only calls the setters
  let last = performance.now(), clock = 0;
  nut.onBeforeRender = () => {
    const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
    clock += dt;
    const rps = api.rpm / 60, shown = Math.min(rps, 2.2);   // faster than this strobes at 60 fps: the blur takes over
    if (shown > 0) api.setAngle(api.angle - shown * Math.PI * 2 * dt);
    blurMat.opacity = 0.75 * clamp((api.rpm - 200) / 1800);
    const sh = api.imbalance * 0.18 * clamp(api.rpm / 3000);
    body.position.set(sh * Math.sin(clock * 47), 0, sh * Math.cos(clock * 53));
  };
  return api;
}

/** Mini centrifuge for quick spins, 14.5 × 16.5 cm, 11 cm tall: fixed 6000 rpm, a clear dome
 *  hinged at the back, no screen. A rocker on the right side is the power; closing the dome starts
 *  the real one and lifting it brakes, which a lab drives with setSpin.
 *  rotor: 'tubes' (default) 6 places for 1.5 / 2 mL tubes (makeMicroTube) at 45°, tops in;
 *         'strips' two rows for 0.2 mL 8-tube strips (makePcrTube({ strip: 8 })), tubes tilted 45° out.
 *  rotor            group that spins; seat(tube, i) parents a tube (or strip) into slot i
 *  slots[i]         { pos, quat, pellet } in rotor space. Tubes: a tube's tip, hinge out, slot i + 3
 *                   across from slot i. Strips: tube 1's tip, the strip running along the row
 *  rMax             cm from the axis to the farthest tip; rcf(rpm), rpmFor(g) use it; maxRpm 6000
 *  setOpen(0..1)    opens the dome on its back hinge; open reads it back
 *  setPower(on)     rocker and the green LED
 *  setSpin(0..1)    fraction of full speed; past a few hundred rpm the rotor blurs
 *  setImbalance(k)  0 balanced … 1 a lone tube: it shakes in proportion to speed
 *  setAngle(a)      rotor angle, to restore a pose */
export function makeMiniCentrifuge(mat, { color = toLinear('#86b4dc'), domeColor = '#c8d6e4', rotor: kind = 'tubes' } = {}) {
  const W = 14.5, D = 16.5, H = 6.2, FOOT = 0.3, TOPY = FOOT + H, ZC = -0.7, RC = 5.8, BASE = 1.25;
  const ROT_Y = TOPY - 0.35, TILT = Math.PI / 4, MAX_RPM = 6000;
  const g = new THREE.Group(), body = new THREE.Group();
  g.add(body);
  const add = (geo, m, x, y, z, o) => { const b = mesh(geo, m, o); b.position.set(x, y, z); body.add(b); return b; };

  // housing: a white base tray, the coloured cover with the chamber bored through, a dark bowl
  const baseMat = mat.make.solid(toLinear('#eef1f3'), 0.5), coverMat = mat.make.solid(color, 0.4);
  add(rbox(W + 0.06, BASE, D + 0.06, 3.5), baseMat, 0, FOOT, 0);
  add(slabWithHole(W, D, 3.5, H - BASE + 0.05, { x: 0, z: ZC, r: RC }, 0.3), coverMat, 0, FOOT + BASE - 0.05, 0);
  const bowlMat = mat.make.solid(toLinear('#363c44'), 0.65, { side: THREE.BackSide });
  const FL = FOOT + BASE + 0.05;
  add(new THREE.CylinderGeometry(RC + 0.03, RC + 0.03, TOPY - FL - 0.1, 64, 1, true), bowlMat, 0, (TOPY - 0.1 + FL) / 2, ZC, { cast: false });
  const floor = add(new THREE.CircleGeometry(RC + 0.03, 64), mat.make.solid(toLinear('#2a2f36'), 0.7), 0, FL, ZC, { cast: false });
  floor.rotation.x = -Math.PI / 2;
  add(new THREE.CylinderGeometry(0.5, 0.7, ROT_Y - 3 - FL, 20), mat.steel, 0, (ROT_Y - 3 + FL) / 2, ZC);
  for (const [x, z] of [[-5, -6], [5, -6], [-5, 6], [5, 6]]) add(new THREE.CylinderGeometry(0.7, 0.8, FOOT + 0.05, 16), mat.rubber, x, FOOT / 2, z);

  // rotor: grey polycarbonate, holes and numbers printed on its top face
  const rotor = new THREE.Group();
  rotor.position.set(0, ROT_Y, ZC);
  body.add(rotor);
  const rotMat = mat.make.solid(toLinear('#5d6670'), 0.45, { side: THREE.DoubleSide });
  rotor.add(mesh(lathe([[0, -3.0], [4.4, -3.0], [5.3, -2.1], [5.3, -0.3], [5.0, 0], [0, 0]], 64), rotMat));
  const strips = kind === 'strips', UP = V3(0, 1, 0), slots = [];
  const N = strips ? 2 : 6, RS = 2.4, SEAT = strips ? 1.3 : 3.6, XS = 2.4, PITCH = 0.9, ROW = 8;
  // slot frame: Qy(phi) turns +x outward, Qz(TILT) leans the axis in at the top
  const frame = (phi) => new THREE.Quaternion().setFromAxisAngle(UP, phi).multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 0, 1), TILT));
  for (let i = 0; i < N; i++) {
    if (strips) {
      const phi = i * Math.PI, quat = frame(phi), axis = UP.clone().applyQuaternion(quat);
      const pos = V3(XS, 0, -((ROW - 1) * PITCH) / 2).applyAxisAngle(UP, phi).addScaledVector(axis, -SEAT);
      slots.push({ pos, quat, pellet: V3(0.12, 0.25, 0).applyQuaternion(quat).add(pos) });
    } else {
      const phi = -(Math.PI / 2 - (i * Math.PI * 2) / N), quat = frame(phi).multiply(new THREE.Quaternion().setFromAxisAngle(UP, -Math.PI / 2));
      const axis = UP.clone().applyQuaternion(quat), u = V3(1, 0, 0).applyAxisAngle(UP, phi);
      const pos = u.multiplyScalar(RS).addScaledVector(axis, -SEAT);
      slots.push({ pos, quat, pellet: V3(0, 0.55, -0.32).applyQuaternion(quat).add(pos) });
    }
  }
  const rMax = strips
    ? Math.hypot(XS + SEAT * Math.sin(TILT), ((ROW - 1) * PITCH) / 2)
    : Math.hypot(slots[0].pos.x, slots[0].pos.z);
  const TR = 5.0, c = makeCanvas(1024, 1024), tex = canvasTex(c);
  {
    const x = c.getContext('2d'), px = (v) => (v / TR + 1) * 512, s = 512 / TR;
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, 1024, 1024);
    x.strokeStyle = '#b9c0c8'; x.lineWidth = 4;
    x.beginPath(); x.arc(512, 512, 4.55 * s, 0, Math.PI * 2); x.stroke();
    const hole = (cx, cz, a, rr, rt) => {
      x.save(); x.translate(px(cx), px(cz)); x.rotate(a);
      x.fillStyle = '#9aa3ad'; x.beginPath(); x.ellipse(0, 0, rr + 0.1 * s, rt + 0.08 * s, 0, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#1d2228'; x.beginPath(); x.ellipse(0, 0, rr, rt, 0, 0, Math.PI * 2); x.fill();
      x.restore();
    };
    const label = (t, cx, cz, a) => {
      x.save(); x.translate(px(cx), px(cz)); x.rotate(a);
      x.fillStyle = '#4b5561'; x.font = `700 54px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(t, 0, 0); x.restore();
    };
    if (strips) {
      for (const sx of [XS, -XS]) {
        x.fillStyle = '#7d8691';
        x.fillRect(px(sx) - 0.62 * s, px(-((ROW - 1) * PITCH) / 2) - 0.55 * s, 1.24 * s, ((ROW - 1) * PITCH + 1.1) * s);
        for (let k = 0; k < ROW; k++) hole(sx, -((ROW - 1) * PITCH) / 2 + k * PITCH, 0, 0.41 * s, 0.3 * s);
      }
      label('A', 3.9, 0, Math.PI / 2); label('B', -3.9, 0, -Math.PI / 2);
    } else {
      for (let i = 0; i < N; i++) {
        const a = Math.PI / 2 - (i * Math.PI * 2) / N;
        hole(RS * Math.cos(a), RS * Math.sin(a), a, 1.4 * s, 1.0 * s);
        label(String(i + 1), 4.25 * Math.cos(a), 4.25 * Math.sin(a), a - Math.PI / 2);
      }
    }
  }
  const face = mesh(new THREE.CircleGeometry(TR, 96), mat.make.standard({ map: tex, color: toLinear('#8a939d'), roughness: 0.45, metalness: 0.1 }), { cast: false });
  face.rotation.x = -Math.PI / 2; face.position.y = 0.015;
  rotor.add(face);
  // a low snap knob: the caps crowd the centre at 45°
  const hubMat = mat.make.solid(toLinear('#3f464e'), 0.4);
  const hub = mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.4, 20), hubMat); hub.position.y = 0.2;
  rotor.add(hub);
  const blurMat = mat.make.standard({ color: toLinear('#9aa3ad'), roughness: 0.45, metalness: 0.2, transparent: true, opacity: 0, depthWrite: false });
  const BT = 1.6;
  const blur = mesh(new THREE.CylinderGeometry(5.4, 5.4, 3.1 + BT, 64, 1, true), blurMat, { cast: false });
  const blurTop = mesh(new THREE.RingGeometry(0.7, 5.4, 64), blurMat, { cast: false });
  blur.position.set(0, ROT_Y + (BT - 3.1) / 2, ZC); blurTop.rotation.x = -Math.PI / 2; blurTop.position.set(0, ROT_Y + BT, ZC);
  blur.renderOrder = blurTop.renderOrder = 4; blur.userData.noHL = blurTop.userData.noHL = true;
  body.add(blur, blurTop);

  // dome lid: a coloured ring on the deck, a clear dome, a front grip; hinged behind the chamber
  const RW = RC + 0.3, HD = 4.3, ZH = ZC - RW - 0.55;
  const pivot = new THREE.Group(); pivot.position.set(0, TOPY + 0.35, ZH); body.add(pivot);
  const ringMat = mat.make.solid(color, 0.4);
  const ring = mesh(lathe([[RW - 0.45, -0.33], [RW + 0.4, -0.33], [RW + 0.5, -0.23], [RW + 0.5, 0.25], [RW + 0.3, 0.38], [RW - 0.45, 0.38], [RW - 0.45, -0.33]], 72), ringMat);
  ring.position.z = ZC - ZH; pivot.add(ring);
  const domePts = Array.from({ length: 17 }, (_, k) => { const t = (k / 16) * Math.PI / 2; return [(RW - 0.1) * Math.cos(t), 0.36 + HD * Math.sin(t)]; });
  domePts[16][0] = 0;
  const dome = mesh(lathe(domePts, 64), mat.make.plastic({ color: domeColor, opacity: 0.28 }), { cast: false });
  dome.position.z = ZC - ZH; dome.renderOrder = 3; pivot.add(dome);
  const grip = mesh(rbox(3.2, 0.45, 1.2, 0.3), ringMat);
  grip.position.set(0, -0.2, ZC - ZH + RW + 0.6); pivot.add(grip);
  const knuckle = mesh(new THREE.CylinderGeometry(0.35, 0.35, 3.4, 16), mat.make.solid(toLinear('#4a5560'), 0.45));
  knuckle.rotation.z = Math.PI / 2; pivot.add(knuckle);
  add(rbox(4.2, 0.4, 1.0, 0.25), mat.make.solid(toLinear('#4a5560'), 0.45), 0, TOPY - 0.02, ZH);

  // front: lid release button, power LED, printed spec from the rotor's own numbers
  const FZ = D / 2;
  const relZ = ZC + RW + 1.05;
  add(new THREE.CylinderGeometry(0.75, 0.8, 0.3, 24), mat.make.solid(toLinear('#4a5560'), 0.45), 0, TOPY - 0.02, relZ);
  const ledMat = new THREE.MeshBasicMaterial({ color: toLinear('#3a4a42'), toneMapped: false });
  const led = add(new THREE.SphereGeometry(0.2, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), ledMat, 3.6, TOPY - 0.02, FZ - 1.2, { cast: false });
  led.userData.noSketch = true;
  const rcfAt = (rpm) => 1.118e-5 * rMax * rpm * rpm;
  {
    const lc = makeCanvas(512, 128), x = lc.getContext('2d');
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, 512, 128);
    x.fillStyle = '#2b3440'; x.font = `700 46px ${FONT}`; x.textBaseline = 'middle'; x.textAlign = 'left';
    x.fillText('mini spin', 26, 46);
    x.fillStyle = '#5b6672'; x.font = `600 30px ${FONT}`;
    x.fillText(`${MAX_RPM.toLocaleString('en-US')} rpm · ${(Math.round(rcfAt(MAX_RPM) / 100) * 100).toLocaleString('en-US')} × g`, 26, 98);
    const deck = add(new THREE.PlaneGeometry(5.2, 1.3), new THREE.MeshStandardMaterial({ map: canvasTex(lc), roughness: 0.6 }), 0, FOOT + BASE + (H - BASE) / 2, FZ + 0.02, { cast: false });
    deck.userData.noSketch = true; deck.renderOrder = 5;
  }
  // power rocker on the right side, near the front
  const SX = W / 2;
  const bezel = add(rbox(1.3, 0.25, 2.0, 0.2), mat.make.solid(toLinear('#2c333b'), 0.5), SX + 0.01, FOOT + BASE + 1.6, 4.6);
  bezel.rotation.z = -Math.PI / 2;
  const rocker = new THREE.Group(); rocker.position.set(SX + 0.22, FOOT + BASE + 2.25, 4.6); body.add(rocker);
  const rk = mesh(new THREE.BoxGeometry(0.3, 1.0, 1.5), mat.make.solid(toLinear('#3a424b'), 0.45)); rk.position.x = 0.1; rocker.add(rk);
  const mark = mesh(new THREE.BoxGeometry(0.02, 0.38, 0.12), new THREE.MeshBasicMaterial({ color: 0xe5e7eb }), { cast: false });
  mark.position.set(0.26, 0.22, 0); mark.userData.noSketch = true; rocker.add(mark);

  const api = {
    group: g, rotor, slots, rMax, maxRpm: MAX_RPM, lidPivot: pivot, rocker, kind,
    open: 0, spin: 0, rpm: 0, power: false, imbalance: 0, angle: 0,
    anchors: {
      top: V3(0, TOPY + 0.35 + HD, ZC), rotor: V3(0, ROT_Y, ZC), release: V3(0, TOPY + 0.15, relZ),
      power: V3(SX + 0.4, FOOT + BASE + 2.25, 4.6), grip: V3(0, TOPY + 0.2, ZC + RW + 0.9),
    },
    rcf: rcfAt,
    rpmFor(xg) { return Math.sqrt(xg / (1.118e-5 * rMax)); },
    setOpen(k) { this.open = clamp(k); pivot.rotation.x = -1.75 * this.open; return this; },
    setPower(on) {
      this.power = !!on; rocker.rotation.z = on ? 0.18 : -0.18;
      ledMat.color.set(on ? toLinear('#4ade80') : toLinear('#3a4a42'));
      return this;
    },
    setSpin(k) { this.spin = clamp(k); this.rpm = this.spin * MAX_RPM; return this; },
    setImbalance(k) { this.imbalance = clamp(k); return this; },
    setAngle(a) { this.angle = a; rotor.rotation.y = a; return this; },
    seat(tube, i) { rotor.add(tube.group); tube.group.position.copy(slots[i].pos); tube.group.quaternion.copy(slots[i].quat); return tube; },
  };
  api.setOpen(0).setPower(false);

  let last = performance.now(), clock = 0;
  hub.onBeforeRender = () => {
    const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
    clock += dt;
    const shown = Math.min(api.rpm / 60, 2.2);   // faster than this strobes at 60 fps: the blur takes over
    if (shown > 0) api.setAngle(api.angle - shown * Math.PI * 2 * dt);
    blurMat.opacity = 0.75 * clamp((api.rpm - 200) / 1800);
    const sh = api.imbalance * 0.12 * clamp(api.rpm / 3000);
    body.position.set(sh * Math.sin(clock * 47), 0, sh * Math.cos(clock * 53));
  };
  return api;
}
