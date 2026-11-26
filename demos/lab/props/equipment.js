/* Powered bench equipment: desk lamp, lab timer, from Ecoli a water bath and a handheld UV lamp, and from Calf a blood analyzer. */
import * as THREE from 'three';
import { LIGHT, DECAY } from '../core/three-compat.js';
import { V3, lerp, clamp } from '../core/math.js';
import { makeCanvas, canvasTex, FONT } from '../core/canvas.js';
import { mesh, rbox, lathe, roundedRectShape } from '../core/geometry.js';
import { toLinear } from '../materials.js';

/** Desk lamp with a working spotlight and a warm yellow glow. setOn(0..1) fades it. The head is at local (0, 27.6, 24).
 *  color = body and shade; glow = the light's colour. */
export function makeLamp(mat, { color = toLinear('#2f8f8a'), glow = 0xffc93c } = {}) {
  const g = new THREE.Group();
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
  const spot = new THREE.SpotLight(new THREE.Color(0xffffff).lerp(new THREE.Color(glow), 0.7), 0, 0, 0.72, 0.65, DECAY);
  spot.position.set(0, 27.6, 24);
  spot.target.position.set(0, 0, 24);
  spot.castShadow = true;
  spot.shadow.mapSize.set(1024, 1024);
  spot.shadow.bias = -0.0005;
  g.add(spot, spot.target);
  // Light shaft: soft at the edges (alpha falls off where you look along the cone's
  // wall, i.e. its silhouette) and fading out toward the table. Unlit effect, so
  // its own small shader rather than a mat.make material.
  const coneMat = new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color(glow) }, opacity: { value: 0 } },
    vertexShader: `
      varying vec3 vN; varying vec3 vV; varying float vY;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal); vV = -mv.xyz; vY = uv.y;   // uv.y: 0 at the table, 1 at the shade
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
  const cone = mesh(new THREE.CylinderGeometry(7.2, 16, 25, 48, 1, true), coneMat, { cast: false, receive: false });
  cone.position.set(0, 13, 24);
  cone.renderOrder = 8;
  cone.userData.noHL = true;
  cone.raycast = () => {};
  g.add(base, baseRing, sw, pole, j1, arm, j2, neck, shadeOuter, shadeInner, shadeTop, lip, bulb, cone);
  return {
    group: g, lever, on: false,
    anchors: { head: V3(0, 27.6, 24), spot: V3(0, 0, 24), switch: V3(2.8, 1.9, 2.6) },
    setOn(e) {
      this.on = e > 0.5;
      spot.intensity = 1.9 * LIGHT * e;
      bulb.material.emissiveIntensity = 1.8 * e;
      shadeInner.material.emissiveIntensity = 0.55 * e;
      cone.material.uniforms.opacity.value = 0.2 * e;
    },
    setLever(e) { lever.rotation.x = lerp(-0.35, 0.35, e); },
  };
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
      const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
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
      x.fillText(running ? '● RUN' : 'MIN  SEC', 18, 26);
      tex.needsUpdate = true;
    },
  };
  api.draw(0, false);
  return api;
}

/** Water bath (from Ecoli): an open tank of water with a float rack and a control panel
 *  showing the setpoint and `label` while active. 15 × 10.4 cm, 5.5 cm deep. slots[] are where tubes stand in the
 *  float (local). setActive(on, blink) lights the panel; update(time) ripples the water
 *  (call it every frame; stronger while active). */
export function makeWaterBath(mat, { setpoint = '42.0', label = 'HEAT SHOCK', color = toLinear('#e9eef4'), floatColor = toLinear('#fecdd3') } = {}) {
  const K = 6.5;
  const W = 2.3 * K, H = 0.85 * K, D = 1.6 * K, t = 0.45;
  const g = new THREE.Group();
  const wm = mat.make.solid(color, 0.45), trim = mat.make.solid(toLinear('#cfd8e3'), 0.4);
  const add = (geo, m, x, y, z, o) => { const b = mesh(geo, m, o); b.position.set(x, y, z); g.add(b); return b; };
  add(new THREE.BoxGeometry(W, t, D), wm, 0, t / 2, 0);
  add(new THREE.BoxGeometry(W, H, t), wm, 0, H / 2, D / 2 - t / 2); add(new THREE.BoxGeometry(W, H, t), wm, 0, H / 2, -D / 2 + t / 2);
  add(new THREE.BoxGeometry(t, H, D - 2 * t), wm, W / 2 - t / 2, H / 2, 0); add(new THREE.BoxGeometry(t, H, D - 2 * t), wm, -W / 2 + t / 2, H / 2, 0);
  add(new THREE.BoxGeometry(W + 0.26, 0.26, t + 0.26), trim, 0, H, D / 2 - t / 2); add(new THREE.BoxGeometry(W + 0.26, 0.26, t + 0.26), trim, 0, H, -D / 2 + t / 2);
  add(new THREE.BoxGeometry(t + 0.26, 0.26, D), trim, W / 2 - t / 2, H, 0); add(new THREE.BoxGeometry(t + 0.26, 0.26, D), trim, -W / 2 + t / 2, H, 0);
  const waterY = 0.73 * K;
  const water = add(new THREE.BoxGeometry(W - 2 * t, waterY - t, D - 2 * t), mat.make.liquid(toLinear('#4fa8e3'), 0.35), 0, t + (waterY - t) / 2, 0, { cast: false });
  water.renderOrder = 1;
  const sg = new THREE.PlaneGeometry(W - 2 * t, D - 2 * t, 28, 20);
  const surf = add(sg, mat.make.liquid(toLinear('#5fb4ea'), 0.55, { roughness: 0.15, envMapIntensity: 0.6, side: THREE.FrontSide }), 0, waterY, 0, { cast: false });
  surf.rotation.x = -Math.PI / 2; surf.renderOrder = 2;
  const base = Float32Array.from(sg.attributes.position.array);
  const flt = add(new THREE.BoxGeometry(9.4, 0.4, 3.6), mat.make.solid(floatColor, 0.7), 0, 0.74 * K, -0.3);
  // control panel with a screen (an unlit canvas)
  const panel = add(new THREE.BoxGeometry(7.2, 2.7, 1.3), mat.make.solid(toLinear('#1e293b'), 0.4), 3.25, 2.35, D / 2 + 0.65);
  const c = makeCanvas(512, 192); const tex = canvasTex(c);
  add(new THREE.PlaneGeometry(5.6, 2.1), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), 3.25, 2.47, D / 2 + 1.31, { cast: false });
  const knob = add(new THREE.CylinderGeometry(0.4, 0.4, 0.33, 20), mat.make.solid(toLinear('#94a3b8'), 0.3), -2.3, 2.35, D / 2 + 0.15);
  knob.rotation.x = Math.PI / 2;
  let last = '';
  const api = {
    group: g, surface: surf, active: false,
    slots: [V3(-2.3, 0.74 * K + 0.2, -0.3), V3(2.3, 0.74 * K + 0.2, -0.3)],
    anchors: { top: V3(0, H, 0), floor: V3(0, 0.74 * K + 0.2, -0.3), screen: V3(3.25, 2.47, D / 2 + 1.31) },
    setActive(active, blink = false) {
      this.active = active;
      const key = `${active}${blink}`;
      if (key === last) return;
      last = key;
      const x = c.getContext('2d');
      x.fillStyle = '#0b1220'; x.fillRect(0, 0, 512, 192);
      x.fillStyle = active ? (blink ? '#fb923c' : '#fdba74') : '#5eead4';
      x.font = `700 104px ${FONT}`; x.textBaseline = 'middle'; x.textAlign = 'left';
      x.fillText(setpoint, 34, 104);
      x.font = `600 46px ${FONT}`; x.fillText('°C', 300, 82);
      x.fillStyle = active ? '#fb923c' : '#334155';
      x.font = `700 26px ${FONT}`; x.fillText(active ? label : 'READY', 300, 138);
      tex.needsUpdate = true;
    },
    update(time) {
      const pos = sg.attributes.position, amp = this.active ? 0.17 : 0.04;
      for (let i = 0; i < pos.count; i++) {
        const x = base[i * 3] / K, y = base[i * 3 + 1] / K;
        pos.array[i * 3 + 2] = (Math.sin(x * 5 + time * 2.2) * amp + Math.cos(y * 6 - time * 1.7) * amp * 0.8 + (this.active ? Math.sin(x * 13 + y * 11 + time * 9) * 0.04 : 0));
      }
      pos.needsUpdate = true;
      sg.computeVertexNormals();
    },
  };
  api.setActive(false);
  return api;
}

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

/** Small hot plate (from OnionRoot): a low rounded body with a dark round plate, a knob and an
 *  LED on the front. 20 × 22 cm, 3.6 cm tall. anchors.plate is the centre of the plate's top.
 *  setHeat(0..1) warms the plate to a dull red and lights the LED. color = the body. */
export function makeHotPlate(mat, { color = toLinear('#14a38f') } = {}) {
  const W = 20, D = 22, H = 3.4, PR = 8, PT = 0.28, PZ = -1;
  const g = new THREE.Group();
  g.add(mesh(rbox(W, H, D, 1.2), mat.make.solid(color, 0.45)));
  const plateMat = mat.make.standard({ color: toLinear('#34373e'), roughness: 0.35, metalness: 0.2, emissive: 0x000000 });
  const plate = mesh(new THREE.CylinderGeometry(PR, PR, PT, 64), plateMat);
  plate.position.set(0, H + PT / 2, PZ);
  const ring = mesh(new THREE.TorusGeometry(PR + 0.05, 0.12, 8, 64), mat.steel, { cast: false });
  ring.rotation.x = Math.PI / 2; ring.position.set(0, H + 0.04, PZ);
  const knob = mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.9, 32), mat.charcoal);
  knob.rotation.x = Math.PI / 2; knob.position.set(6, H * 0.5, D / 2 + 0.35);
  const tick = mesh(new THREE.BoxGeometry(0.18, 0.7, 0.1), mat.white, { cast: false });
  tick.position.set(6, H * 0.5 + 0.45, D / 2 + 0.82);
  const ledMat = mat.make.standard({ color: toLinear('#5a2a2a'), emissive: 0x000000 });
  const led = mesh(new THREE.SphereGeometry(0.32, 16, 10), ledMat, { cast: false });
  led.position.set(2.6, H * 0.5, D / 2 - 0.05);
  led.userData.noHL = plate.userData.noHL = true;
  g.add(plate, ring, knob, tick, led);
  return {
    group: g, plate, heat: 0,
    anchors: { plate: V3(0, H + PT, PZ) },
    setHeat(k) {
      this.heat = k;
      plateMat.emissive.setRGB(0.22 * k, 0.03 * k, 0.01 * k);
      ledMat.emissive.setRGB(2.5 * Math.min(1, k * 4), 0.2 * Math.min(1, k * 4), 0.1 * Math.min(1, k * 4));
    },
  };
}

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
 *  setLid(0..1)     opens the lid on its back hinge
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
    lid: 0, rpm: 0, imbalance: 0, angle: 0, units: 'rcf',
    anchors: {
      top: V3(0, FOOT + H + LT, 0), rotor: V3(0, ROT_Y, ZC), screen: V3(-2.9, FOOT + 5.9, FZ + 0.12),
      start: V3(4.4, FOOT + 5.9, FZ + 0.45), open: V3(6.6, FOOT + 5.9, FZ + 0.45), latch: V3(0, FOOT + H + 0.5, LZ1),
    },
    rcf(rpm) { return 1.118e-5 * rMax * rpm * rpm; },
    rpmFor(xg) { return Math.sqrt(xg / (1.118e-5 * rMax)); },
    setLid(k) { this.lid = clamp(k); pivot.rotation.x = -1.45 * this.lid; return this; },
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
  api.setScreen();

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
