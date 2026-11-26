/* Small powered bench instruments: vortex mixer, stirring hot plate, benchtop pH meter.
 * The cabinets (incubator, thermal cycler) are in cabinets.js, on the helpers exported here.
 *
 *   const v = makeVortex(mat);  v.seat(makeTestTube(mat));  v.setSpeed(0.8);
 *   const sp = makeStirHotPlate(mat);  sp.seatBar(makeStirBar(mat));  sp.setStir(600);  sp.setHeat(0.4);   // bar: benchtools.js
 *   const ph = makePhMeter(mat);  ph.setReading(7.02);  ph.electrode.group  // move it: the cable follows
 *
 * Origins: centre of the base, except the electrode's (its tip). The render loop runs the motion,
 * so a lab only calls setters. */
import * as THREE from 'three';
import { V3, clamp } from '../core/math.js';
import { makeCanvas, canvasTex, FONT, roundRect } from '../core/canvas.js';
import { mesh, rbox, lathe } from '../core/geometry.js';
import { toLinear } from '../materials.js';
import { live, paint, curve } from './shapes.js';

export const MONO = `'JetBrains Mono', ui-monospace, monospace`;
const css = (lin) => '#' + new THREE.Color(lin).convertLinearToSRGB().getHexString();

/** An unlit canvas screen, w × h cm, facing +z. Repaint through ctx, then tex.needsUpdate. */
export function screen(w, h, cw = 512, ch = Math.round(cw * h / w)) {
  const c = makeCanvas(cw, ch), tex = canvasTex(c);
  const m = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), { cast: false });
  m.userData.noSketch = true;
  return { mesh: m, ctx: c.getContext('2d'), tex, cw, ch };
}

/** A printed panel w × h cm, facing +z: draw(ctx, cw, ch) paints it once. Lit, unlike a screen. */
export function printedPanel(mat, w, h, cw, draw) {
  const p = screen(w, h, cw);
  draw(p.ctx, p.cw, p.ch);
  p.mesh.material = mat.make.standard({ map: p.tex, roughness: 0.5 });
  return p;
}

/** A side profile [[z, y], ...] with rounded corners, extruded w across x. The bevel b grows it
 *  outward by b on every side. */
export function sideSlab(pts, w, r = 0.8, b = 0.3) {
  const P = pts.map(([z, y]) => new THREE.Vector2(-z, y)), n = P.length, s = new THREE.Shape();
  const cut = (i, j) => { const d = P[j].clone().sub(P[i]), L = d.length(); return P[i].clone().addScaledVector(d, Math.min(r, L / 2.2) / L); };
  for (let i = 0; i < n; i++) {
    const a = cut(i, (i + n - 1) % n), c = cut(i, (i + 1) % n);
    if (i === 0) s.moveTo(a.x, a.y); else s.lineTo(a.x, a.y);
    s.quadraticCurveTo(P[i].x, P[i].y, c.x, c.y);
  }
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: w - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 8 });
  geo.rotateY(Math.PI / 2); geo.translate(-(w - 2 * b) / 2, 0, 0); geo.computeVertexNormals();
  return geo;
}

/** A group on the sloped face from (z0, y0) to (z1, y1) of a sideSlab, pushed out past the bevel:
 *  its +z is the face's outward normal, +y runs up the slope. at(p) maps a face point to the parent. */
export function slopeFrame(z0, y0, z1, y1, out = 0.32) {
  const f = new THREE.Group(), dz = z1 - z0, dy = y1 - y0, L = Math.hypot(dz, dy);
  const nz = dy / L, ny = -dz / L;
  f.position.set(0, (y0 + y1) / 2 + ny * out, (z0 + z1) / 2 + nz * out);
  f.rotation.x = -Math.atan2(ny, nz);
  f.updateMatrix();
  return { group: f, len: L, at: (p) => p.clone().applyMatrix4(f.matrix) };
}

/** A knob over a printed dial, facing +z. set(k) turns the pointer from -135° (0) to +135° (1). */
export function makeKnob(mat, { r = 1.3, labels = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'], arc = '#cbd5e1', ink = '#e5e7eb' } = {}) {
  const g = new THREE.Group(), A0 = -0.75 * Math.PI, plate = r + 1.2;
  const S = 256, c = makeCanvas(S, S), x = c.getContext('2d'), k = S / (2 * plate);
  x.translate(S / 2, S / 2);
  x.strokeStyle = arc; x.lineWidth = 0.13 * k; x.lineCap = 'round';
  x.beginPath(); x.arc(0, 0, (r + 0.28) * k, A0 - Math.PI / 2, -A0 - Math.PI / 2); x.stroke();
  x.fillStyle = ink; x.font = `700 ${Math.round(0.4 * k)}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
  labels.forEach((s, i) => {
    const a = A0 + (i / (labels.length - 1)) * -2 * A0 - Math.PI / 2;
    x.fillText(s, Math.cos(a) * (r + 0.78) * k, Math.sin(a) * (r + 0.78) * k);
  });
  const face = mesh(new THREE.PlaneGeometry(2 * plate, 2 * plate), mat.make.standard({ map: canvasTex(c), transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }), { cast: false });
  face.position.z = 0.015; face.userData.noSketch = true; face.renderOrder = 5;
  const knob = new THREE.Group(), dark = mat.make.solid(toLinear('#24282e'), 0.45);
  const skirt = mesh(new THREE.CylinderGeometry(r, r * 1.06, 0.4, 36), dark); skirt.rotation.x = Math.PI / 2; skirt.position.z = 0.2;
  const cap = mesh(new THREE.CylinderGeometry(r * 0.78, r * 0.86, 1.0, 36), dark); cap.rotation.x = Math.PI / 2; cap.position.z = 0.8;
  const ptr = mesh(new THREE.BoxGeometry(0.16, r * 0.62, 0.1), mat.white, { cast: false }); ptr.position.set(0, r * 0.45, 1.31);
  knob.add(skirt, cap, ptr);
  g.add(face, knob);
  return { group: g, knob, set(v) { knob.rotation.z = -(A0 + clamp(v) * -2 * A0); } };
}

/** A small LED dome, facing +z. set(k, root) lights it; root is the prop's group. */
export function led(mat, hex, r = 0.22) {
  const m = live(mat.make.standard({ color: toLinear('#3b3f45'), roughness: 0.3, emissive: 0x000000 }));
  const s = mesh(new THREE.SphereGeometry(r, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), m, { cast: false });
  s.rotation.x = Math.PI / 2; s.userData.noHL = true;
  const on = new THREE.Color(toLinear(hex)), off = new THREE.Color(toLinear('#3b3f45'));
  return { mesh: s, set(k, root) { paint(root, m, (x) => { x.emissive.copy(on).multiplyScalar(2.2 * k); x.color.copy(off).lerp(on, k); }); } };
}

/** Four rubber feet, height h, at (±x, ±z); the body sits on them at y = h. */
export function feet(mat, g, x, z, h = 0.4, r = 0.9) {
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const f = mesh(new THREE.CylinderGeometry(r, r * 1.1, h, 16), mat.rubber); f.position.set(sx * x, h / 2 + 0.02, sz * z); g.add(f);
  }
}

/** Call fn(dt) every frame the mesh draws. */
export function ticker(m, fn) {
  let last = performance.now();
  m.onBeforeRender = () => { const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; fn(dt); };
}

/** Vortex mixer, 13 × 16 cm, 15 cm tall: a heavy cast body, a rubber cup head on an eccentric,
 *  a speed dial and a three-way rocker (on / off / touch) on the sloped front.
 *  setSpeed(0..1)     0 to 3200 rpm; the head orbits 2.5 mm off centre and blurs when fast
 *  setMode(m)         'on' runs at the set speed, 'touch' only with a tube seated, 'off' never
 *  seat(tube)         holds tube.group in the cup (origin at its bottom); seat(null) lets go
 *  anchors.cup        the bottom of the cup's dimple, at rest */
export function makeVortex(mat, { color = toLinear('#e8ebef'), panel = toLinear('#2c333b') } = {}) {
  const g = new THREE.Group(), W = 13, FOOT = 0.5, TOP = 11.2, HZ = -2.2, E = 0.25;
  g.add(mesh(sideSlab([[-7.5, FOOT + 0.3], [7.5, FOOT + 0.3], [7.5, 4.6], [3.6, TOP], [-7.5, TOP]], W, 1.4), mat.make.solid(color, 0.4)));
  feet(mat, g, 4.6, 5.6, FOOT, 1.0);
  const Y = TOP + 0.3;
  const collar = mesh(lathe([[2.4, Y - 0.05], [3.3, Y - 0.05], [3.3, Y + 0.2], [3.05, Y + 0.35], [2.4, Y + 0.35]], 48), mat.make.solid(panel, 0.5));
  collar.position.z = HZ; g.add(collar);

  // the head: a black rubber cup with a conical dimple, on a short shaft
  const head = new THREE.Group(); head.position.set(0, Y, HZ); g.add(head);
  const rub = mat.make.solid(toLinear('#2a2d32'), 0.85);
  const cupGeo = lathe([[0.001, 0.3], [2.25, 0.3], [2.5, 0.55], [2.55, 2.75], [2.38, 3.15], [1.95, 3.25], [0.75, 2.45], [0.28, 2.17], [0.001, 2.14]], 48);
  const shaft = mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.5, 20), mat.steel); shaft.position.y = 0.2;
  const cup = mesh(cupGeo, rub);
  head.add(shaft, cup);
  const ghostMat = live(mat.make.standard({ color: toLinear('#2a2d32'), roughness: 0.85, transparent: true, opacity: 0, depthWrite: false }));
  const ghost = mesh(cupGeo, ghostMat, { cast: false });
  ghost.position.set(0, Y, HZ); ghost.scale.set(1 + 1.6 * E / 2.5, 1, 1 + 1.6 * E / 2.5); ghost.renderOrder = 4; ghost.userData.noHL = true;
  g.add(ghost);
  const mount = new THREE.Group(); mount.position.y = 2.15; head.add(mount);

  // sloped front panel: rocker left, speed dial right
  const face = slopeFrame(7.5, 4.6, 3.6, TOP);
  g.add(face.group);
  face.group.add(printedPanel(mat, 10.4, face.len - 1.4, 512, (x, cw, ch) => {
    x.fillStyle = css(panel); roundRect(x, 0, 0, cw, ch, 26); x.fill();
    x.fillStyle = '#cbd5e1'; x.font = `700 22px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    ['ON', 'OFF', 'TOUCH'].forEach((s, i) => x.fillText(s, 62, ch * (0.24 + 0.26 * i)));
    x.fillText('SPEED', 350, ch - 26);
  }).mesh);
  const dial = makeKnob(mat, { r: 1.2, labels: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'] });
  dial.group.position.set(1.85, 0.25, 0); face.group.add(dial.group);
  const rockerBase = mesh(rbox(1.5, 0.3, 2.6, 0.3), mat.make.solid(toLinear('#14181d'), 0.5));
  rockerBase.rotation.x = Math.PI / 2; rockerBase.position.set(-1.9, 0, 0);
  const rocker = new THREE.Group(); rocker.position.set(-1.9, 0, 0.3);
  const rk = mesh(rbox(1.2, 0.5, 2.2, 0.25), mat.make.solid(toLinear('#3a4048'), 0.4)); rk.rotation.x = Math.PI / 2;
  rocker.add(rk); face.group.add(rockerBase, rocker);

  let tube = null, phase = 0;
  const api = {
    group: g, head, speed: 0, mode: 'on',
    anchors: { cup: V3(0, Y + 2.15, HZ), dial: face.at(V3(1.85, 0.25, 1.3)), switch: face.at(V3(-1.9, 0, 0.8)) },
    setSpeed(k) { this.speed = clamp(k); dial.set(this.speed); return this; },
    setMode(m) { this.mode = m; rocker.rotation.x = m === 'on' ? -0.28 : m === 'touch' ? 0.28 : 0; return this; },
    seat(t) {
      if (tube) mount.remove(tube.group);
      tube = t;
      if (t) { mount.add(t.group); t.group.position.set(0, 0, 0); t.group.rotation.set(0, 0, 0); }
      return t;
    },
    get running() { return this.speed > 0 && (this.mode === 'on' || (this.mode === 'touch' && !!tube)); },
  };
  api.setMode('on'); api.setSpeed(0);
  ticker(cup, (dt) => {
    const run = api.running ? api.speed : 0, rps = run * 3200 / 60;
    let ox = 0, oz = 0;
    if (run > 0) {
      if (rps < 3) phase += dt * rps * Math.PI * 2; else phase = Math.random() * Math.PI * 2;   // past ~3 rev/s an orbit strobes: shake instead
      ox = E * Math.cos(phase); oz = E * Math.sin(phase);
    }
    head.position.set(ox, Y, HZ + oz);
    mount.rotation.set(-oz * 0.5, 0, ox * 0.5);   // fingers hold the tube's top, so it rocks about it
    paint(g, ghostMat, (m) => { m.opacity = 0.5 * clamp((run - 0.06) / 0.3); });
  });
  return api;
}

/** Stirring hot plate, 18.5 × 29 cm, 9.3 cm tall: white ceramic top, two dials (heat, stir) and
 *  three LEDs (heat, hot-top warning, stir) on the sloped front.
 *  setHeat(0..1)    the heat dial; the ceramic warms toward a dull glow at the top of its range
 *  setStir(rpm)     0 to 1500; `spin` is the magnet's angle, read it to turn your own bar
 *  seatBar(bar)     turns bar.group with the magnet; puts it on the plate unless it already has a parent
 *  anchors.plate    centre of the ceramic top */
export function makeStirHotPlate(mat, { color = toLinear('#d3d8de'), panel = toLinear('#2b3138') } = {}) {
  const g = new THREE.Group(), W = 18.5, FOOT = 0.4, TOP = 8.1, PZ = -4.6, PT = 0.6;
  g.add(mesh(sideSlab([[-14.5, FOOT + 0.3], [14.5, FOOT + 0.3], [14.5, 2.4], [9.6, TOP], [-14.5, TOP]], W, 1.0), mat.make.solid(color, 0.35, { metalness: 0.25 })));
  feet(mat, g, 7, 12, FOOT);
  const Y = TOP + 0.3;
  const ceramic = live(mat.make.physical({ color: toLinear('#f7f7f4'), roughness: 0.18, clearcoat: 0.6, emissive: 0x000000 }));
  const plate = mesh(rbox(18, PT, 18, 0.7), ceramic); plate.position.set(0, Y - 0.05, PZ);
  const trim = mesh(rbox(18.3, 0.3, 18.3, 0.8), mat.make.solid(toLinear('#8b949e'), 0.35, { metalness: 0.6 })); trim.position.set(0, Y - 0.12, PZ);
  g.add(plate, trim);
  const top = Y - 0.05 + PT;

  const face = slopeFrame(14.5, 2.4, 9.6, TOP), PW = 17, PC = 768, kx = PW / PC;
  g.add(face.group);
  const pv = printedPanel(mat, PW, face.len - 0.9, PC, (x, cw, ch) => {
    x.fillStyle = css(panel); roundRect(x, 0, 0, cw, ch, 24); x.fill();
    x.font = `700 22px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = '#fdba74'; x.fillText('HEAT', 170, ch - 22);
    x.fillStyle = '#93c5fd'; x.fillText('STIR', 600, ch - 22);
    x.fillStyle = '#cbd5e1'; x.font = `700 17px ${FONT}`; x.textAlign = 'left';
    ['HEAT', 'HOT TOP', 'STIR'].forEach((s, i) => x.fillText(s, 330, 50 + i * 50));
  });
  face.group.add(pv.mesh);
  const heatK = makeKnob(mat, { r: 1.35, arc: '#f59e0b' }), stirK = makeKnob(mat, { r: 1.35, arc: '#60a5fa' });
  heatK.group.position.set((170 - PC / 2) * kx, 0.35, 0); stirK.group.position.set((600 - PC / 2) * kx, 0.35, 0);
  face.group.add(heatK.group, stirK.group);
  const leds = ['#f59e0b', '#ef4444', '#22c55e'].map((hex, i) => {
    const l = led(mat, hex); l.mesh.position.set((308 - PC / 2) * kx, (pv.ch / 2 - (50 + i * 50)) * kx, 0.02); face.group.add(l.mesh); return l;
  });

  let bar = null;
  const api = {
    group: g, plate, heat: 0, rpm: 0, spin: 0,
    anchors: { plate: V3(0, top, PZ), heatKnob: face.at(heatK.group.position.clone().setZ(1.3)), stirKnob: face.at(stirK.group.position.clone().setZ(1.3)) },
    setHeat(k) {
      this.heat = clamp(k); heatK.set(this.heat);
      const e = this.heat ** 3;
      paint(g, ceramic, (m) => m.emissive.setRGB(0.32 * e, 0.06 * e, 0.01 * e));
      leds[0].set(this.heat > 0 ? 1 : 0, g); leds[1].set(this.heat > 0.12 ? 1 : 0, g);
      return this;
    },
    setStir(rpm) { this.rpm = clamp(rpm, 0, 1500); stirK.set(this.rpm / 1500); leds[2].set(this.rpm > 0 ? 1 : 0, g); return this; },
    setSpin(a) { this.spin = a; if (bar) bar.group.rotation.y = a; return this; },
    seatBar(b) {
      bar = b;
      if (b && !b.group.parent) { g.add(b.group); b.group.position.set(0, top, PZ); }
      if (b) b.group.rotation.y = this.spin;
      return b;
    },
  };
  api.setHeat(0); api.setStir(0);
  ticker(plate, (dt) => {
    const shown = Math.min(api.rpm / 60, 3);   // faster strobes at 60 fps
    if (shown > 0) api.setSpin((api.spin + shown * Math.PI * 2 * dt) % (Math.PI * 2));
  });
  return api;
}

/** Combination pH electrode, 14.5 cm: glass body over a pH-glass bulb, inner stem with its
 *  Ag/AgCl wire, KCl fill, ceramic junction, fill-hole sleeve, black cap. Origin at the bulb's tip. */
function makeElectrode(mat) {
  const g = new THREE.Group(), R = 0.6;
  const glass = mesh(lathe([[0.001, 0], [0.3, 0.06], [0.44, 0.3], [0.46, 0.5], [0.4, 0.75], [R - 0.05, 0.95], [R, 1.2], [R, 11.1], [0.001, 11.1]], 40), mat.make.glass({ opacity: 0.22 }), { cast: false });
  glass.renderOrder = 3;
  const kcl = mesh(new THREE.CylinderGeometry(R - 0.06, R - 0.1, 7.8, 28), mat.make.liquid(toLinear('#e8eef2'), 0.35), { cast: false });
  kcl.position.y = 1.2 + 3.9; kcl.renderOrder = 1;
  const bulbFill = mesh(new THREE.SphereGeometry(0.38, 20, 12), mat.make.liquid(toLinear('#dfe9f0'), 0.4), { cast: false });
  bulbFill.position.y = 0.45; bulbFill.renderOrder = 1;
  const stem = mesh(new THREE.CylinderGeometry(0.2, 0.2, 9.6, 16), mat.make.glass({ opacity: 0.35 }), { cast: false });
  stem.position.y = 1.0 + 4.8; stem.renderOrder = 3;
  const wire = mesh(new THREE.CylinderGeometry(0.05, 0.05, 9.4, 8), mat.steel, { cast: false }); wire.position.y = 0.5 + 4.7;
  const agcl = mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.9, 8), mat.make.solid(toLinear('#6b5a4e'), 0.7), { cast: false }); agcl.position.y = 1.1;
  const frit = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.12, 12), mat.make.solid(toLinear('#efe9dd'), 0.9)); frit.rotation.x = Math.PI / 2; frit.position.set(0, 1.6, R);
  const sleeve = mesh(new THREE.CylinderGeometry(R + 0.06, R + 0.06, 0.7, 28), mat.make.solid(toLinear('#c2410c'), 0.6)); sleeve.position.y = 9.9;
  const cap = mesh(lathe([[0.001, 11.0], [R + 0.08, 11.0], [R + 0.08, 13.0], [0.42, 13.4], [0.3, 13.6], [0.24, 14.5], [0.001, 14.5]], 32), mat.make.solid(toLinear('#1d2126'), 0.5));
  g.add(glass, kcl, bulbFill, stem, wire, agcl, frit, sleeve, cap);
  return { group: g, anchors: { tip: V3(0, 0, 0), junction: V3(0, 1.6, R), top: V3(0, 14.5, 0) } };
}

/** Benchtop pH meter, 15 × 17 cm, with a combination electrode in an arm on a side post.
 *  electrode          { group, anchors: { tip, top } }, a child of the arm until you reparent it;
 *                     the cable follows it anywhere in the scene
 *  setArm(0..1)       slides the arm up the post: the tip from 1.5 to 13.5 cm above the bench
 *  setReading(pH, { temp = 25, stable = true })   the LCD, pH to 2 decimals; null shows dashes
 *  anchors.under      the bench point under the electrode, where a beaker goes */
export function makePhMeter(mat, { color = toLinear('#e4e8ec') } = {}) {
  const g = new THREE.Group(), W = 15, FOOT = 0.4, PX = -W / 2 - 2.6, PZ = -4.5, EZ = 5.5;
  g.add(mesh(sideSlab([[-8.5, FOOT + 0.3], [8.5, FOOT + 0.3], [8.5, 2.2], [-5.5, 6.6], [-8.5, 6.6]], W, 1.2), mat.make.solid(color, 0.4)));
  feet(mat, g, 5.5, 6.5, FOOT, 0.8);
  const face = slopeFrame(8.5, 2.2, -5.5, 6.6), L = face.len;
  g.add(face.group);
  const bezel = mesh(rbox(11.6, 0.2, 6.4, 0.5), mat.make.solid(toLinear('#2b3138'), 0.45));
  bezel.rotation.x = Math.PI / 2; bezel.position.set(0, L / 2 - 4.0, 0); face.group.add(bezel);
  const lcd = screen(10.6, 5.4, 640);
  lcd.mesh.position.set(0, L / 2 - 4.0, 0.21); face.group.add(lcd.mesh);
  ['CAL', 'MODE', 'READ', 'ON/OFF'].forEach((s, i) => {
    const col = i === 3 ? '#475569' : '#5b6b7d', px = -4.2 + i * 2.8, py = -L / 2 + 1.4;
    const key = mesh(rbox(2.4, 0.25, 1.2, 0.3), mat.make.solid(toLinear(col), 0.5));
    key.rotation.x = Math.PI / 2; key.position.set(px, py, 0);
    const print = printedPanel(mat, 2.3, 1.15, 128, (x) => {
      x.fillStyle = col; x.fillRect(0, 0, 128, 64);
      x.fillStyle = '#f1f5f9'; x.font = `700 ${s.length > 4 ? 22 : 28}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s, 64, 34);
    });
    print.mesh.position.set(px, py, 0.26);
    face.group.add(key, print.mesh);
  });

  // side post with a sliding arm; the electrode hangs from its clamp ring
  const post = mesh(new THREE.CylinderGeometry(0.5, 0.5, 26, 20), mat.steel); post.position.set(PX, 13.4, PZ);
  const foot = mesh(rbox(5, 1.1, 9, 1.0), mat.make.solid(color, 0.4)); foot.position.set(PX + 0.3, 0.02, PZ + 1);
  g.add(post, foot);
  const arm = new THREE.Group(); arm.position.set(PX, 18, PZ); g.add(arm);
  const armMat = mat.make.solid(toLinear('#2b3138'), 0.45);
  const collar = mesh(new THREE.CylinderGeometry(0.95, 0.95, 2.4, 20), armMat);
  const beam = mesh(rbox(1.4, 1.1, EZ - PZ, 0.35), armMat); beam.position.set(0, -0.55, (EZ - PZ) / 2);
  const ring = mesh(new THREE.TorusGeometry(1.05, 0.36, 10, 24), armMat); ring.rotation.x = Math.PI / 2; ring.position.set(0, 0, EZ - PZ);
  const knob = mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.9, 12), mat.charcoal); knob.rotation.z = Math.PI / 2; knob.position.x = -1.3;
  arm.add(collar, beam, ring, knob);
  const electrode = makeElectrode(mat);
  electrode.group.position.set(0, -9.5, EZ - PZ); arm.add(electrode.group);

  // cable: from the socket at the back to the electrode's cap, rebuilt when the electrode moves
  const socket = V3(4.5, 3.2, -8.9);
  const sock = mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.6, 16), mat.steel); sock.rotation.x = Math.PI / 2; sock.position.set(4.5, 3.2, -8.7);
  g.add(sock);
  const cable = mesh(new THREE.BufferGeometry(), mat.make.solid(toLinear('#1d2126'), 0.55)); cable.frustumCulled = false; g.add(cable);
  const lastTop = V3(1e9, 0, 0), topW = V3();
  let stale = null;   // this frame may still draw the previous tube, so free it one rebuild later
  const rebuild = () => {
    topW.copy(electrode.anchors.top); electrode.group.localToWorld(topW); g.worldToLocal(topW);
    if (topW.distanceToSquared(lastTop) < 1e-4) return;
    lastTop.copy(topW);
    const back = socket.clone().add(V3(0, 0, -2.5)), up = topW.clone().add(V3(0, 3.5, 0));
    const mid = back.clone().lerp(up, 0.5); mid.y = Math.max(0.4, Math.min(back.y, up.y) - 2 - 0.12 * back.distanceTo(up));
    if (stale) stale.dispose();
    stale = cable.geometry;
    cable.geometry = new THREE.TubeGeometry(curve([socket, back, mid, up, topW]), 64, 0.2, 8);
  };

  let last = '';
  const api = {
    group: g, electrode, arm, cable, pH: null, armK: 0,
    anchors: { under: V3(PX, 0, EZ), socket },
    setArm(k) { this.armK = clamp(k); arm.position.y = 11 + 12 * this.armK; return this; },
    setReading(pH, { temp = 25, stable = true } = {}) {
      this.pH = pH;
      const big = pH == null ? '-.--' : pH.toFixed(2), key = `${big}|${temp}|${stable}`;
      if (key === last) return this;
      last = key;
      const { ctx: x, cw, ch } = lcd, ink = '#1d2617';
      x.fillStyle = '#aebba0'; x.fillRect(0, 0, cw, ch);
      x.font = `700 150px ${MONO}`; x.textAlign = 'right'; x.textBaseline = 'alphabetic';
      x.fillStyle = 'rgba(29,38,23,0.045)'; x.fillText('88.88', 500, 210);   // unlit segments
      x.fillStyle = ink; x.fillText(big, 500, 210);
      x.font = `700 54px ${FONT}`; x.textAlign = 'left'; x.fillText('pH', 516, 200);
      x.font = `700 34px ${MONO}`; x.fillText(`${temp.toFixed(1)} °C`, 28, 290);
      x.font = `700 26px ${FONT}`; x.fillText('ATC', 230, 290); x.fillText('MEAS', 28, 44);
      if (pH != null) { x.textAlign = 'right'; x.fillText(stable ? 'STABLE' : 'READING', 612, 290); }
      lcd.tex.needsUpdate = true;
      return this;
    },
  };
  api.setArm(0.45); api.setReading(null);
  g.updateMatrixWorld(true); rebuild();
  cable.onBeforeRender = rebuild;
  return api;
}
