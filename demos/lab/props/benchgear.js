/* Bench gear: platform rocker, orbital shaker, white light box, electric kettle, test-tube brush,
 * glass prism.
 *
 *   const r = makeRocker(mat);  r.deck.add(gel.group);  gel.group.position.copy(r.onDeck);  r.setRock(true);
 *   const s = makeOrbitalShaker(mat);  s.seat(makeFlask(mat), 0);  s.setSpeed(150);
 *   const lb = makeLightBox(mat);  lb.setOn(1);
 *   const k = makeKettle(mat);  k.liquid.setVolume(1200);  k.setOn(true);  k.setBoil(1);
 *   const b = makeTubeBrush(mat, { size: 'burette' });
 *   const p = makePrism(mat);  p.setBeam(true);
 *
 * Origins: centre of the base, except the brush (its fan tip). The render loop runs the motion, so a
 * lab only calls setters. */
import * as THREE from 'three';
import { V3, clamp, lerp } from '../core/math.js';
import { FONT, roundRect, makeCanvas, canvasTex } from '../core/canvas.js';
import { mesh, rbox, lathe, roundedRectShape, wrapLabel } from '../core/geometry.js';
import { makeLiquid } from '../core/liquid.js';
import { toLinear } from '../materials.js';
import { live, paint, curve, ss } from './shapes.js';
import { MONO, screen, printedPanel, sideSlab, slopeFrame, makeKnob, led, feet, ticker } from './instruments.js';
import { makeSteam, makeBubbles } from './effects.js';

const css = (lin) => '#' + new THREE.Color(lin).convertLinearToSRGB().getHexString();
const PANEL = toLinear('#2b3138');

/** A printed console with a screen and a knob, on a slope frame. Returns the pieces and pxAt. */
function consolePanel(mat, face, w, { knobX = 0.8, label = 'SPEED', arc = '#60a5fa', labels, extra } = {}) {
  const PC = 1024, kx = w / PC;
  const pv = printedPanel(mat, w, face.len - 0.9, PC, (x, cw, ch) => {
    x.fillStyle = css(PANEL); roundRect(x, 0, 0, cw, ch, 24); x.fill();
    x.font = `700 22px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = '#93c5fd'; x.fillText(label, cw * knobX, ch - 22);
    x.fillStyle = '#94a3b8'; x.fillText('⏻', cw * 0.08, ch - 22);
    if (extra) extra(x, cw, ch);
  });
  face.group.add(pv.mesh);
  const pxAt = (px, py) => V3((px - PC / 2) * kx, (pv.ch / 2 - py) * kx, 0);
  const knob = makeKnob(mat, { r: 1.05, arc, labels });
  knob.group.position.copy(pxAt(PC * knobX, pv.ch * 0.44)); face.group.add(knob.group);
  const power = led(mat, '#22c55e', 0.2); power.mesh.position.copy(pxAt(PC * 0.08, pv.ch * 0.38)).setZ(0.02); face.group.add(power.mesh);
  return { pv, pxAt, knob, power, PC };
}

/** Moulded rubber mat texture: a staggered grid of round pimples. */
function pimpleMat(mat, w, d, hex, pitch = 0.9) {
  const S = 512, c = makeCanvas(S, S), x = c.getContext('2d'), b = makeCanvas(S, S), y = b.getContext('2d');
  x.fillStyle = hex; x.fillRect(0, 0, S, S);
  y.fillStyle = '#000'; y.fillRect(0, 0, S, S);
  const n = 8, step = S / n;
  y.fillStyle = '#fff'; x.fillStyle = 'rgba(255,255,255,0.08)';
  for (let i = 0; i <= n; i++) for (let j = 0; j < n; j++) {
    const cx = (i + (j % 2) * 0.5) * step, cy = (j + 0.5) * step;
    for (const c of [x, y]) { c.beginPath(); c.arc(cx, cy, step * 0.26, 0, 7); c.fill(); }
  }
  const map = canvasTex(c), bump = canvasTex(b);
  for (const t of [map, bump]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(w / (n * pitch), d / (n * pitch)); }
  return mat.make.standard({ map, bumpMap: bump, bumpScale: 0.6, roughness: 0.85 });
}

/** Platform rocker (seesaw), 28 × 29 cm base, a 30 × 26 cm platform with a pimpled rubber mat and
 *  bumper rails, tilting side to side on a centre axle. Console on the sloped front: screen (speed,
 *  angle), speed knob, power LED.
 *  deck             group that tilts; parent a gel tray or plate to it at anchors.mat to rock it
 *  setTilt(deg)     platform angle now, + lifts the +x side
 *  setRock(on)      rocks between ±angle at speed; off holds level
 *  setSpeed(rpm)    1 to 50 cycles a minute (turns the knob)
 *  setAngle(deg)    the swing, 1 to 12°
 *  onDeck           centre of the mat's top in deck space: put a tray there and parent it to deck
 *  anchors.mat      the same point at rest, in prop space */
export function makeRocker(mat, { color = toLinear('#ee9b88'), matColor = '#3e6f8f' } = {}) {
  const g = new THREE.Group(), W = 28, FOOT = 0.45, TOP = 7.4, AX = 11.1;
  g.add(mesh(sideSlab([[-13, FOOT + 0.3], [13, FOOT + 0.3], [13, 2.6], [8.4, TOP], [-13, TOP]], W, 1.2), mat.make.solid(color, 0.42)));
  feet(mat, g, 11, 10.5, FOOT, 1.0);
  const top = TOP + 0.3;
  // axle stand: two rounded fins with a steel axle between, a dark motor cowl
  const finShape = new THREE.Shape(); finShape.moveTo(-3, 0); finShape.lineTo(3, 0); finShape.lineTo(1.1, AX - top); finShape.absarc(0, AX - top, 1.1, 0, Math.PI, false); finShape.lineTo(-3, 0);
  const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.8, bevelEnabled: true, bevelThickness: 0.15, bevelSize: 0.15, bevelSegments: 2 });
  finGeo.translate(0, 0, -0.4);
  const dark = mat.make.solid(toLinear('#2f3640'), 0.5);
  for (const z of [-7.5, 5.5]) { const f = mesh(finGeo, dark); f.position.set(0, top - 0.1, z); g.add(f); }
  const axle = mesh(new THREE.CylinderGeometry(0.4, 0.4, 15.4, 16), mat.steel); axle.rotation.x = Math.PI / 2; axle.position.set(0, AX, -1); g.add(axle);
  const cowl = mesh(rbox(9, 1.6, 10, 0.6), dark); cowl.position.set(0, top - 0.2, -1); g.add(cowl);

  // the tilting deck: aluminium plate, bumper rails, pimpled mat
  const deck = new THREE.Group(); deck.position.set(0, AX, 0); g.add(deck);
  const PW = 30, PD = 26, PY = 1.0;
  const plate = mesh(rbox(PW, 0.5, PD, 0.5), mat.make.standard({ color: toLinear('#c9d0d8'), roughness: 0.35, metalness: 0.7 }));
  plate.position.set(0, PY, -1); deck.add(plate);
  const hub = mesh(rbox(3, 1.45, 15, 0.3), dark); hub.position.set(0, -0.4, -1); deck.add(hub);
  const railM = mat.make.solid(toLinear(matColor), 0.75);
  for (const [w, d, x, z] of [[PW, 0.9, 0, -1 - PD / 2 + 0.45], [PW, 0.9, 0, -1 + PD / 2 - 0.45], [0.9, PD - 1.8, -PW / 2 + 0.45, -1], [0.9, PD - 1.8, PW / 2 - 0.45, -1]]) {
    const r = mesh(rbox(w, 1.3, d, 0.4), railM); r.position.set(x, PY + 0.45, z); deck.add(r);
  }
  const matTop = PY + 0.5 + 0.35;
  const rubber = mesh(rbox(PW - 1.84, 0.4, PD - 1.84, 0.2), pimpleMat(mat, PW, PD, css(toLinear(matColor))));
  rubber.position.set(0, PY + 0.45, -1); deck.add(rubber);

  const face = slopeFrame(13, 2.6, 8.4, TOP);
  g.add(face.group);
  const cs = consolePanel(mat, face, 21, { knobX: 0.84, labels: ['0', '10', '20', '30', '40', '50'] });
  const scr = screen(5.4, 2.0, 640); scr.mesh.position.copy(cs.pxAt(470, cs.pv.ch / 2)).setZ(0.03); face.group.add(scr.mesh);
  const bezel = mesh(rbox(5.9, 0.15, 2.5, 0.2), mat.make.solid(toLinear('#14181d'), 0.5)); bezel.rotation.x = Math.PI / 2; bezel.position.copy(scr.mesh.position).setZ(-0.14); face.group.add(bezel);

  let phase = 0, last = '';
  const api = {
    group: g, deck, onDeck: V3(0, matTop, -1), tilt: 0, rocking: false, rpm: 20, angle: 8,
    anchors: { mat: V3(0, AX + matTop, -1), knob: face.at(cs.knob.group.position.clone().setZ(1.3)), screen: face.at(scr.mesh.position.clone().setZ(0.3)) },
    setTilt(deg) { this.tilt = deg; deck.rotation.z = THREE.MathUtils.degToRad(deg); return this; },
    setRock(on) { this.rocking = !!on; cs.power.set(on ? 1 : 0, g); if (!on) { phase = 0; this.setTilt(0); } return this.draw(); },
    setSpeed(rpm) { this.rpm = clamp(rpm, 1, 50); cs.knob.set(this.rpm / 50); return this.draw(); },
    setAngle(deg) { this.angle = clamp(deg, 1, 12); return this.draw(); },
    draw() {
      const key = `${this.rpm}|${this.angle}|${this.rocking}`;
      if (key === last) return this;
      last = key;
      const { ctx: x, cw, ch } = scr;
      x.fillStyle = '#0b1220'; x.fillRect(0, 0, cw, ch);
      x.textBaseline = 'alphabetic'; x.textAlign = 'right';
      x.fillStyle = this.rocking ? '#7ef0b5' : '#5eead4'; x.font = `700 140px ${MONO}`; x.fillText(String(Math.round(this.rpm)), 330, 178);
      x.textAlign = 'left'; x.font = `600 40px ${FONT}`; x.fillText('rpm', 342, 100);
      x.fillStyle = '#fdba74'; x.font = `700 46px ${MONO}`; x.fillText(`±${Math.round(this.angle)}°`, 342, 176);
      x.fillStyle = '#64748b'; x.font = `700 22px ${FONT}`; x.fillText('ROCK', 24, 36);
      scr.tex.needsUpdate = true;
      return this;
    },
  };
  api.setSpeed(20); api.setRock(false);
  ticker(plate, (dt) => {
    if (!api.rocking) return;
    phase += dt * (api.rpm / 60) * Math.PI * 2;
    api.setTilt(api.angle * Math.sin(phase));
  });
  return api;
}

/** One spring flask clamp for an Erlenmeyer of base radius R: a steel ring plate screwed down, five
 *  wire fingers that lean in to hug the cone, a tension spring round them. Origin at the plate's top. */
function flaskClamp(mat, R) {
  const g = new THREE.Group();
  g.add(mesh(lathe([[R - 0.6, -0.17], [R + 0.45, -0.17], [R + 0.5, -0.1], [R + 0.5, 0], [R - 0.6, 0]], 48), mat.steel));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.6, s = mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.12, 12), mat.chrome);
    s.position.set(Math.cos(a) * (R + 0.05), 0.04, Math.sin(a) * (R + 0.05)); g.add(s);
  }
  const wire = mat.make.standard({ color: toLinear('#d9dee4'), roughness: 0.25, metalness: 0.95 });
  const pts = [[R + 0.25, 0], [R + 0.2, 1.0], [R * 0.83, 3.3], [R * 0.73, 5.2], [R * 0.75, 5.9], [R * 0.85, 6.3]];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    g.add(mesh(new THREE.TubeGeometry(curve(pts.map(([r, y]) => [r * c, y, r * s])), 24, 0.075, 6), wire));
  }
  const spring = mesh(new THREE.TorusGeometry(R * 0.83 + 0.06, 0.09, 6, 64), wire); spring.rotation.x = Math.PI / 2; spring.position.y = 3.3; g.add(spring);
  return g;
}

/** Orbital shaker, 34 × 30 cm, 13 cm tall, with a 33 × 33 cm aluminium platform that circles 19 mm
 *  (orbit 1.9) without turning. holder: 'clamps' (four spring clamps for 250 mL flasks, default) or
 *  'mat' (a blue sticky mat). Console on the front: screen (rpm, timer), speed knob, power LED.
 *  platform         group that orbits; slots[i] is where a flask's base sits on it (platform space);
 *                   seat(obj, i) parents obj there
 *  setSpeed(rpm)    0 to 300 (turns the knob, lights the LED); past a few rev/s the motion shakes
 *  setTime(s)       the timer on the screen */
export function makeOrbitalShaker(mat, { color = toLinear('#e9c46a'), holder = 'clamps', orbit = 1.9 } = {}) {
  const g = new THREE.Group(), W = 34, FOOT = 0.45, TOP = 12.2, D = 15;
  g.add(mesh(sideSlab([[-D, FOOT + 0.3], [D, FOOT + 0.3], [D, 10.2], [D - 2.2, TOP], [-D, TOP]], W, 1.6, 0.4), mat.make.solid(color, 0.4)));
  feet(mat, g, 13, 12, FOOT, 1.1);
  const top = TOP + 0.4, dark = mat.make.solid(toLinear('#2f3640'), 0.5);
  const skirt = mesh(rbox(24, 1.1, 24, 2), dark); skirt.position.set(0, top - 0.3, -1); g.add(skirt);

  const platform = new THREE.Group(), PY = top + 0.9; platform.position.set(0, PY, -1); g.add(platform);
  const P = 33, alu = mat.make.standard({ color: toLinear('#cdd3da'), roughness: 0.33, metalness: 0.72 });
  const plate = mesh(rbox(P, 0.7, P, 1.0), alu); platform.add(plate);
  const lip = mesh(rbox(P - 4, 0.25, P - 4, 0.8), mat.make.standard({ color: toLinear('#b7bfc8'), roughness: 0.4, metalness: 0.7 })); lip.position.y = -0.2; platform.add(lip);
  const slots = [-7.8, 7.8].flatMap((x) => [-7.8, 7.8].map((z) => V3(x, 0.7, z)));
  if (holder === 'mat') {
    const sticky = mesh(rbox(P - 1.2, 0.3, P - 1.2, 0.8), pimpleMat(mat, P, P, '#5d8fd0', 1.2)); sticky.position.y = 0.55; platform.add(sticky);
    slots.forEach((s) => { s.y = 0.88; });
  } else {
    slots.forEach((s) => { const c = flaskClamp(mat, 4.3); c.position.copy(s).setY(0.9); platform.add(c); s.y = 0.92; });
  }

  const face = slopeFrame(D, FOOT + 1.6, D, 9.8, 0.42);
  g.add(face.group);
  const cs = consolePanel(mat, face, 26, { knobX: 0.83, labels: ['0', '50', '100', '150', '200', '250', '300'],
    extra: (x, cw, ch) => { x.fillStyle = '#cbd5e1'; x.font = `700 22px ${FONT}`; x.textAlign = 'center'; x.fillText('TIMER', cw * 0.43, ch - 22); } });
  const scr = screen(8.2, 3.2, 768); scr.mesh.position.copy(cs.pxAt(440, cs.pv.ch * 0.45)).setZ(0.04); face.group.add(scr.mesh);
  const bezel = mesh(rbox(8.8, 0.15, 3.8, 0.25), mat.make.solid(toLinear('#14181d'), 0.5)); bezel.rotation.x = Math.PI / 2; bezel.position.copy(scr.mesh.position).setZ(-0.13); face.group.add(bezel);

  let phase = 0, last = '';
  const api = {
    group: g, platform, slots, rpm: 0, time: 0,
    anchors: { platform: V3(0, PY + 0.7, -1), knob: face.at(cs.knob.group.position.clone().setZ(1.3)), screen: face.at(scr.mesh.position.clone().setZ(0.3)) },
    seat(obj, i) { platform.add(obj.group); obj.group.position.copy(slots[i]); return obj; },
    setSpeed(rpm) { this.rpm = clamp(rpm, 0, 300); cs.knob.set(this.rpm / 300); cs.power.set(this.rpm > 0 ? 1 : 0, g); return this.draw(); },
    setTime(s) { this.time = Math.max(0, s); return this.draw(); },
    draw() {
      const t = Math.round(this.time), mmss = `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
      const key = `${Math.round(this.rpm)}|${mmss}`;
      if (key === last) return this;
      last = key;
      const { ctx: x, cw, ch } = scr, run = this.rpm > 0;
      x.fillStyle = '#0b1220'; x.fillRect(0, 0, cw, ch);
      x.textBaseline = 'alphabetic'; x.textAlign = 'right';
      x.fillStyle = run ? '#7ef0b5' : '#5eead4'; x.font = `700 150px ${MONO}`; x.fillText(String(Math.round(this.rpm)), 420, 190);
      x.textAlign = 'left'; x.font = `600 40px ${FONT}`; x.fillText('rpm', 432, 110);
      x.fillStyle = run ? '#fdba74' : '#94a3b8'; x.font = `700 56px ${MONO}`; x.textAlign = 'right'; x.fillText(mmss, cw - 24, 270);
      x.fillStyle = '#64748b'; x.font = `700 22px ${FONT}`; x.textAlign = 'left'; x.fillText('ORBIT 19 mm', 24, 36);
      scr.tex.needsUpdate = true;
      return this;
    },
  };
  api.setSpeed(0); api.setTime(0);
  ticker(plate, (dt) => {
    const rps = api.rpm / 60;
    if (rps <= 0) { platform.position.set(0, PY, -1); return; }
    if (rps < 3) phase += dt * rps * Math.PI * 2; else phase = Math.random() * Math.PI * 2;   // past ~3 rev/s a circle strobes: shake instead
    platform.position.set((orbit / 2) * Math.cos(phase), PY, -1 + (orbit / 2) * Math.sin(phase));
  });
  return api;
}

/** White-light box (transilluminator), 32 × 24 cm, 2.6 cm slim: a rounded frame round an opal
 *  acrylic top (28 × 20 viewing area) that glows white, rubber feet, a rocker switch and a dimmer
 *  wheel on the front edge, a cord out the back.
 *  setOn(0..1)      brightness; 0 off (the acrylic is milky), the switch flips at > 0
 *  anchors.bed      centre of the acrylic, where a gel or plate lies */
export function makeLightBox(mat, { color = toLinear('#68b5c6') } = {}) {
  const g = new THREE.Group(), W = 32, D = 24, H = 2.6, FOOT = 0.3, VW = 28, VD = 20;
  const frameShape = roundedRectShape(W - 0.8, D - 0.8, 1.4), hole = roundedRectShape(VW + 0.2, VD + 0.2, 0.6);
  frameShape.holes.push(new THREE.Path(hole.getPoints(12)));
  const fGeo = new THREE.ExtrudeGeometry(frameShape, { depth: H - FOOT - 0.8, bevelEnabled: true, bevelThickness: 0.4, bevelSize: 0.4, bevelSegments: 4, curveSegments: 10 });
  fGeo.rotateX(-Math.PI / 2); fGeo.translate(0, FOOT + 0.4, 0); fGeo.computeVertexNormals();
  g.add(mesh(fGeo, mat.make.solid(color, 0.4)));
  const base = mesh(rbox(W - 1.2, 0.6, D - 1.2, 1.2), mat.make.solid(toLinear('#2f3640'), 0.55)); base.position.y = FOOT - 0.02; g.add(base);
  feet(mat, g, W / 2 - 2.5, D / 2 - 2.5, FOOT, 0.8);
  const AT = H - 0.25;
  const opal = live(mat.make.physical({ color: toLinear('#e8ebee'), roughness: 0.32, clearcoat: 0.4, emissive: 0x000000 }));
  const acrylic = mesh(rbox(VW + 0.1, 0.5, VD + 0.1, 0.4), opal, { cast: false }); acrylic.position.y = AT - 0.5; g.add(acrylic);
  const glow = live(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  const halo = mesh(new THREE.PlaneGeometry(VW, VD), glow, { cast: false }); halo.rotation.x = -Math.PI / 2; halo.position.y = AT + 0.02;
  halo.userData.noSketch = halo.userData.noHL = true; halo.renderOrder = 5; halo.raycast = () => {}; g.add(halo);

  // front edge: rocker switch and a dimmer wheel; cord out the back
  const FZ = D / 2;
  const sw = new THREE.Group(); sw.position.set(W / 2 - 4, H / 2 + 0.1, FZ - 0.05); g.add(sw);
  const swBase = mesh(rbox(2.0, 0.3, 1.2, 0.2), mat.make.solid(toLinear('#14181d'), 0.5)); swBase.rotation.x = Math.PI / 2; sw.add(swBase);
  const rk = new THREE.Group(); rk.position.z = 0.3; sw.add(rk);
  const rkm = mesh(rbox(1.7, 0.45, 0.95, 0.2), mat.make.solid(toLinear('#3a4048'), 0.4)); rkm.rotation.x = Math.PI / 2; rk.add(rkm);
  const power = led(mat, '#f59e0b', 0.14); power.mesh.position.set(-0.55, 0, 0.47); rk.add(power.mesh);
  const wheel = mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.5, 28), mat.make.solid(toLinear('#2f3640'), 0.5)); wheel.rotation.z = Math.PI / 2; wheel.position.set(W / 2 - 7.5, H / 2 + 0.1, FZ + 0.05); g.add(wheel);
  const cord = mesh(new THREE.TubeGeometry(curve([[-W / 2 + 4, 0.55, -D / 2 + 0.2], [-W / 2 + 4, 0.45, -D / 2 - 3], [-W / 2 + 1, 0.4, -D / 2 - 7], [-W / 2 - 3, 0.35, -D / 2 - 9]]), 32, 0.32, 8), mat.make.solid(toLinear('#2a2d32'), 0.6));
  g.add(cord);

  const api = {
    group: g, on: 0,
    anchors: { bed: V3(0, AT + 0.01, 0), top: V3(0, H, 0), switch: V3(W / 2 - 4, H / 2 + 0.1, FZ + 0.4) },
    setOn(k) {
      this.on = clamp(k === true ? 1 : k === false ? 0 : k);
      const e = this.on;
      paint(g, opal, (m) => { m.emissive.setRGB(0.95 * e, 0.97 * e, 1.0 * e); m.color.setRGB(...(e > 0 ? [1, 1, 1] : [0.8, 0.83, 0.85])); });
      paint(g, glow, (m) => { m.opacity = 0.22 * e; });
      rk.rotation.x = e > 0 ? -0.22 : 0.22; power.set(e > 0 ? 1 : 0, g);
      wheel.rotation.x = e * 4;
      return this;
    },
  };
  api.setOn(0);
  return api;
}

/** Electric kettle, 1.7 L: brushed steel jug with a coloured skirt, handle, lid and window frame, on
 *  a round power base with its cord. Water window on the front (+z) with MIN / 0.5 / 1.0 / 1.5 / MAX
 *  marks read from the jug's own volume table; spout toward +x, handle toward -x.
 *  liquid           core/liquid.js: setVolume(mL) 0 to 1700
 *  setOpen(0..1)    the lid on its hinge by the handle, its button on the handle top; open reads it back
 *  capacity         1700 mL; radius, height: the jug's inner radius at the rim and the rim height, cm
 *  setOn(on)        the rocker under the handle and its orange light
 *  setBoil(0..1)    bubbles in the water and steam out of the spout and lid
 *  anchors          spout (the beak's tip), top (the lid opening), floor, switch */
export function makeKettle(mat, { color = toLinear('#7cc4ad') } = {}) {
  const g = new THREE.Group(), BH = 2.2, Y0 = BH + 0.05;
  const trim = mat.make.solid(color, 0.4), dark = mat.make.solid(toLinear('#2a2f36'), 0.5);
  const steel = mat.make.standard({ color: toLinear('#d5dae0'), roughness: 0.26, metalness: 0.9, side: THREE.DoubleSide });

  // power base: a low disc with a centre connector and a cord
  g.add(mesh(lathe([[0.001, 0.015], [8.1, 0.015], [8.4, 0.3], [8.3, 1.6], [7.8, BH], [2.1, BH], [2.1, BH - 0.5], [0.001, BH - 0.5]], 64), trim));
  const plug = mesh(new THREE.CylinderGeometry(1.9, 2.0, 0.9, 24), dark); plug.position.y = BH - 0.1; g.add(plug);
  g.add(mesh(new THREE.TubeGeometry(curve([[-6.5, 0.45, -5], [-9, 0.4, -7.5], [-12, 0.35, -8.5], [-15, 0.35, -8]]), 24, 0.3, 8), dark));

  // jug: outer and inner skins (y from the jug's bottom), the window cut out of both on the front
  const OUT = [[6.7, 0], [7.25, 0.6], [7.25, 3], [6.45, 17], [6.0, 19.5], [5.3, 20.6], [5.0, 20.8]];
  const rOut = (y) => { for (let i = 1; i < OUT.length; i++) if (y <= OUT[i][1]) { const [r0, y0] = OUT[i - 1], [r1, y1] = OUT[i]; return lerp(r0, r1, (y - y0) / (y1 - y0)); } return 5.0; };
  const prof = (f, a, b, n = 12) => Array.from({ length: n + 1 }, (_, i) => { const y = lerp(a, b, i / n); return new THREE.Vector2(f(y), y); });
  const rIn = (y) => rOut(y) - 0.16, W0 = 2.4, W1 = 16.2, WA = 0.32, FLOOR = 1.1;
  const jug = new THREE.Group(); jug.position.y = Y0; g.add(jug);
  // the pour lip: near the top the wall is drawn out toward +x into a pointed V, rising as it goes;
  // every skin and the rim take the same pull, so the beak is one moulding with the jug
  const BA = 3.0, BW = 0.62, BY0 = 16.8;
  const pull = (x, y, z) => {
    const f = Math.max(0, 1 - Math.abs(Math.atan2(z, x)) / BW) ** 1.25, gy = ss(BY0, 20.85, y) ** 1.5;
    return [BA * f * gy, 0.9 * f * gy * gy];
  };
  const beakify = (geo, cols) => {
    const p = geo.attributes.position;
    let moved = false;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z), [dr, dy] = pull(x, y, z);
      if (dr < 1e-4 || r < 1e-3) continue;
      p.setXYZ(i, x * (r + dr) / r, y + dy, z * (r + dr) / r); moved = true;
    }
    if (!moved) return geo;
    geo.computeVertexNormals();
    if (cols) {   // a full lathe's first and last columns coincide: share their normals so no seam shows
      const nm = geo.attributes.normal, k = p.count / cols, a = V3(), b = V3();
      for (let j = 0; j < k; j++) {
        a.fromBufferAttribute(nm, j); b.fromBufferAttribute(nm, (cols - 1) * k + j); a.add(b).normalize();
        nm.setXYZ(j, a.x, a.y, a.z); nm.setXYZ((cols - 1) * k + j, a.x, a.y, a.z);
      }
    }
    return geo;
  };
  const skin = (pts, full, flip) => {
    const p = flip ? pts.slice().reverse() : pts;
    const geo = full ? new THREE.LatheGeometry(p, 72) : new THREE.LatheGeometry(p, 64, WA, Math.PI * 2 - 2 * WA);
    geo.normalizeNormals(); jug.add(mesh(full ? beakify(geo, 73) : geo, steel));
  };
  skin(prof(rOut, 1.6, W0, 4), true); skin(prof(rOut, W0, W1), false); skin(prof(rOut, W1, 20.8, 20), true);
  skin(prof(rIn, FLOOR, W0, 4), true, true); skin(prof(rIn, W0, W1), false, true); skin(prof(rIn, W1, 20.6, 20), true, true);
  jug.add(mesh(beakify(new THREE.LatheGeometry([[rIn(20.6), 20.6], [rOut(20.8) - 0.02, 20.85], [rOut(20.8), 20.8]].map(([r, y]) => new THREE.Vector2(r, y)), 72), 73), steel));
  jug.add(mesh(lathe([[rIn(FLOOR) - 0.01, FLOOR], [0.001, FLOOR]], 72), steel));
  jug.add(mesh(lathe([[0.001, 0.015], [7.0, 0.015], [7.4, 0.3], [7.42, 1.9], [7.1, 2.0], [7.1, 1.7], [0.001, 1.7]], 72), trim));
  // window: clear plastic between the cut edges, a frame round it, printed marks
  const win = new THREE.LatheGeometry(prof((y) => rOut(y) - 0.05, W0, W1), 16, -WA, 2 * WA); win.normalizeNormals();
  const winM = mesh(win, mat.make.plastic({ color: '#cfe0ee', opacity: 0.28 }), { cast: false }); winM.renderOrder = 3; jug.add(winM);
  const onSkin = (y, a, dr = 0) => V3((rOut(y) + dr) * Math.sin(a), y, (rOut(y) + dr) * Math.cos(a));
  for (const a of [-WA, WA]) jug.add(mesh(new THREE.TubeGeometry(curve(Array.from({ length: 8 }, (_, i) => onSkin(lerp(W0, W1, i / 7), a))), 32, 0.24, 8), trim));
  for (const y of [W0, W1]) jug.add(mesh(new THREE.TubeGeometry(curve(Array.from({ length: 9 }, (_, i) => onSkin(y, lerp(-WA, WA, i / 8)))), 24, 0.24, 8), trim));

  const wall = prof(rIn, FLOOR, 20.4, 30).map((v) => [v.x, v.y]);
  const liquid = makeLiquid(mat, jug, { wall, inset: 0.02, color: toLinear('#cfe6f5'), opacity: 0.35, lip: V3(rOut(20.8) + BA, 21.6, 0) });
  const levelY = (mL) => FLOOR + liquid.levelAt(mL);
  const marks = [[500, 'MIN'], [1000, '1.0'], [1500, '1.5'], [1700, 'MAX']];
  const rT = rOut(W1) + 0.02, rB = rOut(W0) + 0.02;
  const lbl = wrapLabel({ rTop: rT, rBot: rB, y0: W0, y1: W1, arc: 2 * WA - 0.08, center: 0, w: 256, draw: (x, cw, ch) => {
    x.clearRect(0, 0, cw, ch);
    x.strokeStyle = '#1f2937'; x.fillStyle = '#1f2937'; x.lineWidth = 3; x.font = `700 22px ${FONT}`; x.textBaseline = 'middle'; x.textAlign = 'left';
    for (const [mL, s] of marks) {
      const py = ch * (1 - (levelY(mL) - W0) / (W1 - W0));
      x.beginPath(); x.moveTo(cw * 0.12, py); x.lineTo(cw * 0.42, py); x.stroke(); x.fillText(s, cw * 0.48, py);
    }
  } });
  jug.add(lbl);

  // filter across the beak's throat: a fine steel mesh where the wall used to be
  const fc = makeCanvas(128, 128), fx = fc.getContext('2d');
  fx.strokeStyle = '#c3cad2'; fx.lineWidth = 3;
  for (let i = 0; i <= 128; i += 10) { fx.beginPath(); fx.moveTo(i, 0); fx.lineTo(i, 128); fx.stroke(); fx.beginPath(); fx.moveTo(0, i); fx.lineTo(128, i); fx.stroke(); }
  const ft = canvasTex(fc); ft.wrapS = ft.wrapT = THREE.RepeatWrapping; ft.repeat.set(5, 4);
  const fGeo = new THREE.LatheGeometry(prof((y) => rIn(y) - 0.03, 17.6, 20.55, 8), 16, Math.PI / 2 - BW * 0.8, BW * 1.6);
  fGeo.normalizeNormals();
  const filter = mesh(fGeo, mat.make.standard({ map: ft, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.4, metalness: 0.6 }), { cast: false });
  jug.add(filter);
  const spoutP = V3(rOut(20.8) + BA, 20.8 + 0.9, 0);

  // handle: a tall grip on the -x side, a lid button on top, a rocker and light at its foot
  const hPath = curve([[-rOut(19.6) + 0.6, 19.9, 0], [-8.6, 20.3, 0], [-10.8, 18.6, 0], [-11.2, 13, 0], [-10.6, 6.5, 0], [-9.2, 3.6, 0], [-rOut(3) + 0.5, 3.0, 0]]);
  const hGeo = new THREE.TubeGeometry(hPath, 64, 1.15, 14); hGeo.scale(1, 1, 1.35);
  jug.add(mesh(hGeo, trim));
  const btn = mesh(rbox(1.6, 0.5, 1.8, 0.3), dark); btn.position.set(-8.9, 21.15, 0); btn.rotation.z = -0.15; jug.add(btn);
  const sw = new THREE.Group(); sw.position.set(-9.9, 4.6, 0); sw.rotation.z = 0.55; jug.add(sw);
  const rocker = new THREE.Group(); sw.add(rocker);
  const rk = mesh(rbox(1.0, 0.5, 1.9, 0.2), dark); rk.position.x = -1.05; rk.rotation.z = Math.PI / 2; rocker.add(rk);
  const light = led(mat, '#fb923c', 0.24); light.mesh.position.set(-10.15, 7.0, 1.52); jug.add(light.mesh);

  // lid: a domed disc on a hinge by the handle
  const lidPivot = new THREE.Group(); lidPivot.position.set(-4.4, 20.85, 0); jug.add(lidPivot);
  const lid = mesh(lathe([[0.001, -0.6], [4.6, -0.6], [4.85, 0.05], [4.75, 0.2], [3.9, 0.55], [2.4, 0.85], [0.001, 0.9]], 48), trim); lid.position.x = 4.4; lidPivot.add(lid);
  const knob = mesh(lathe([[0.001, 0.8], [1.2, 0.8], [1.0, 1.4], [0.001, 1.5]], 24), dark); knob.position.x = 4.4; lidPivot.add(knob);

  const steam = makeSteam(mat, jug, { count: 22, radius: 0.7, rise: 9, seed: 11 });
  const bubbles = makeBubbles(mat, jug, { count: 36, radius: 2.6, size: [0.08, 0.2], speed: [0.9, 1.5] });
  const api = {
    group: g, liquid, open: 0, on: false, boil: 0, capacity: 1700, radius: rIn(20.6), height: Y0 + 20.8,
    get lid() { return this.open; },   // alias, removed after migration
    anchors: { top: V3(0, Y0 + 20.9, 0), spout: spoutP.clone().add(V3(0, Y0, 0)), switch: V3(-9.9, Y0 + 4.6, 0), floor: V3(0, Y0 + FLOOR, 0) },
    setOpen(k) { this.open = clamp(k); lidPivot.rotation.z = 1.45 * this.open; return this; },
    setLid(k) { return this.setOpen(k); },   // alias, removed after migration
    setOn(on) { this.on = !!on; rocker.rotation.z = on ? 0.35 : 0; light.set(on ? 1 : 0, g); return this; },
    setBoil(k) { this.boil = clamp(k); return this; },
  };
  api.setOpen(0); api.setOn(false);
  ticker(btn, () => {
    const t = performance.now() / 1000, b = api.boil;
    steam.set(b, t, spoutP.x - 0.6, spoutP.y, 0);
    const lv = FLOOR + liquid.level;
    bubbles.set(b > 0.05 && lv > FLOOR + 0.5 ? b : 0, t, 0, 0, FLOOR + 0.2, Math.max(FLOOR + 0.3, lv - 0.5));
  });
  return api;
}

/** Twisted-in-wire brush. size 'tube' (test tube, 25 cm, 2.4 cm head 9 cm long) or 'burette'
 *  (90 cm, 1.3 cm head 10 cm long). Galvanised wire twisted round the bristles into a helix, a fan
 *  tuft at the tip, a loop at the handle end. Lying along -z; origin at the fan tip, on the axis's
 *  bench point. color: the bristles (natural hog bristle by default).
 *  anchors.tip (fan tip), end (the loop), center (middle of the head) */
export function makeTubeBrush(mat, { size = 'tube', color = '#e5d2a6' } = {}) {
  const [L, HD, HL] = size === 'burette' ? [90, 1.3, 10] : [25, 2.4, 9];
  const RB = HD / 2, Y = RB + 0.015, g = new THREE.Group();
  const wireM = mat.make.standard({ color: toLinear('#aeb6bf'), roughness: 0.35, metalness: 0.85 });
  const rw = size === 'burette' ? 0.045 : 0.06, twist = 0.07, pitch = 0.55, ZT = RB * 0.75 + 0.05, Z0 = ZT - 0.1, Z1 = L - 2.2;
  for (const ph of [0, Math.PI]) {
    const helix = new THREE.Curve();
    helix.getPoint = (u, out = V3()) => { const z = lerp(Z0, Z1, u), a = ph + (z / pitch) * Math.PI * 2; return out.set(twist * Math.cos(a), Y + twist * Math.sin(a), -z); };
    g.add(mesh(new THREE.TubeGeometry(helix, Math.round((Z1 - Z0) * 24), rw, 5), wireM));
  }
  const eye = mesh(new THREE.TorusGeometry(1.1, rw * 1.3, 8, 32), wireM); eye.rotation.x = Math.PI / 2; eye.position.set(0, Y, -(L - 1.1)); g.add(eye);

  // bristles: radial, round the helix in a spiral, tapering at the back of the head; a tuft forward at the tip
  const N = size === 'burette' ? 900 : 1100, NT = 90, bm = mat.make.solid(toLinear(color), 0.8);
  const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.014, 0.018, 1, 4, 1, true).translate(0, 0.5, 0), bm, N + NT);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V3(0, 1, 0), d = V3(), p = V3(), s = V3();
  const GA = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const u = i / N, z = ZT + 0.1 + u * HL, a = i * GA + (z / pitch) * Math.PI * 2;
    const len = RB * (u > 0.85 ? lerp(1, 0.55, (u - 0.85) / 0.15) : 1) * (0.92 + 0.08 * Math.sin(i * 12.9898));
    d.set(Math.cos(a), Math.sin(a), 0.06 * Math.sin(i * 3.1)).normalize();
    q.setFromUnitVectors(up, d); p.set(0, Y, -z); s.set(1, len, 1);
    im.setMatrixAt(i, m4.compose(p, q, s));
  }
  for (let i = 0; i < NT; i++) {
    const a = i * GA, k = Math.sqrt((i + 0.5) / NT), tilt = k * 1.0;
    d.set(Math.sin(tilt) * Math.cos(a), Math.sin(tilt) * Math.sin(a), Math.cos(tilt)).normalize();
    q.setFromUnitVectors(up, d); p.set(0, Y, -ZT); s.set(1, RB * 0.75, 1);
    im.setMatrixAt(N + i, m4.compose(p, q, s));
  }
  im.instanceMatrix.needsUpdate = true; im.castShadow = true;
  g.add(im);
  return { group: g, size, anchors: { tip: V3(0, Y, 0), end: V3(0, Y, -L), center: V3(0, Y, -(ZT + 0.1 + HL / 2)) } };
}

/** Equilateral prism of dense flint glass, 5 cm sides, 5 cm tall, standing on a triangular face:
 *  apex toward -z, the front face (+z) the base of the triangle. setBeam(on) shines a white beam into
 *  the left face at the angle of minimum deviation; it splits inside and leaves the right face as a
 *  spectrum fanning toward the viewer, violet bent most.
 *  Refractive index from Cauchy's n(λ) = A + B/λ², with B doubled over real dense flint so the fan
 *  reads at bench scale.
 *  beam, fan: the incoming beam's and the spectrum's lengths in cm.
 *  anchors.top (centre of the top face), center, entry, exit (where the beam meets each face) */
export function makePrism(mat, { side = 5, height = 5, beam = 18, fan = 16 } = {}) {
  const g = new THREE.Group(), R = side / Math.sqrt(3), B = 0.08, Y = 0.015 + B;
  const A = V3(0, 0, -R), Bv = V3(-side / 2, 0, R / 2), C = V3(side / 2, 0, R / 2);
  const sh = new THREE.Shape([A, C, Bv].map((v) => new THREE.Vector2(v.x, -v.z)));
  const geo = new THREE.ExtrudeGeometry(sh, { depth: height - 2 * B, bevelEnabled: true, bevelThickness: B, bevelSize: B, bevelSegments: 2 });
  geo.rotateX(-Math.PI / 2); geo.translate(0, Y, 0); geo.computeVertexNormals();
  const glass = mesh(geo, mat.make.wideGlass({ opacity: 0.42, color: '#cfe6ee', edge: 0.95 }), { cast: false }); glass.renderOrder = 3; g.add(glass);
  // the ground edges catch light as denser lines, so the block reads as a solid
  const corner = (v, y) => V3(v.x * (1 + B / R), y, v.z * (1 + B / R));
  const edge = (p0, p1) => {
    const d = p1.clone().sub(p0), m = mesh(new THREE.CylinderGeometry(0.04, 0.04, d.length(), 6), mat.glassEdge, { cast: false });
    m.position.copy(p0).add(p1).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); m.renderOrder = 4; g.add(m);
  };
  const y0 = 0.015 + 0.05, y1 = 0.015 + height - 0.05;
  [A, C, Bv].forEach((v, i, a) => { const w = a[(i + 1) % 3]; edge(corner(v, y0), corner(w, y0)); edge(corner(v, y1), corner(w, y1)); edge(corner(v, y0), corner(v, y1)); });

  // trace: 2D in (x, z), at mid height
  const yb = height / 2;
  const n = (lam) => 1.62 + 2 * 0.0095 / (lam * lam);   // λ in µm
  const refract = (dv, nrm, eta) => {   // nrm against dv
    const c = -nrm.dot(dv), k = 1 - eta * eta * (1 - c * c);
    return k < 0 ? null : dv.clone().multiplyScalar(eta).addScaledVector(nrm, eta * c - Math.sqrt(k)).normalize();
  };
  const hit = (o, dv, p0, p1) => {   // ray o + t·dv against segment p0p1
    const e = p1.clone().sub(p0), den = dv.x * e.z - dv.z * e.x;
    if (Math.abs(den) < 1e-9) return null;
    const w = p0.clone().sub(o), t = (w.x * e.z - w.z * e.x) / den;
    return o.clone().addScaledVector(dv, t);
  };
  const nL = V3(-Math.sqrt(3) / 2, 0, -0.5), nR = V3(Math.sqrt(3) / 2, 0, -0.5);   // outward normals of faces AB, AC
  const entry = Bv.clone().add(A).multiplyScalar(0.5);
  const nMid = n(0.55), ti = Math.asin(nMid / 2);   // minimum deviation for 60°: inside parallel to the base
  const inward = nL.clone().negate(), aIn = Math.atan2(inward.z, inward.x) - ti;
  const d0 = V3(Math.cos(aIn), 0, Math.sin(aIn));
  const SPEC = [[0.40, '#7c3aed'], [0.44, '#3b4cff'], [0.48, '#1fa2ff'], [0.51, '#21d07a'], [0.56, '#c8f03c'], [0.58, '#ffe23a'], [0.60, '#ff9a2a'], [0.66, '#ff3b30'], [0.70, '#c81e1e']];
  const rays = SPEC.map(([lam, hex]) => {
    const d1 = refract(d0, nL, 1 / n(lam)), p1 = hit(entry, d1, A, C), d2 = refract(d1, nR.clone().negate(), n(lam));
    return { p1, d2, col: new THREE.Color(toLinear(hex)) };
  });
  const exitP = rays[Math.floor(rays.length / 2)].p1;

  const beamMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const fanGeo = (strips, h) => {   // strips: [[pA, pB, colA, colB], ...] neighbours joined into a sheet; h > 0 doubles it at ±h
    const pos = [], col = [];
    for (const dy of h ? [-h, h] : [0]) for (let i = 0; i < strips.length - 1; i++) {
      const [a0, b0, ca0, cb0] = strips[i], [a1, b1, ca1, cb1] = strips[i + 1];
      for (const [v, c] of [[a0, ca0], [b0, cb0], [b1, cb1], [a0, ca0], [b1, cb1], [a1, ca1]]) { pos.push(v.x, yb + dy, v.z); col.push(c.r, c.g, c.b); }
    }
    const geo2 = new THREE.BufferGeometry();
    geo2.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo2.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return geo2;
  };
  const beamG = new THREE.Group(); g.add(beamG);
  const warm = new THREE.Color(toLinear('#fff3c4')), fade = (c, k) => c.clone().multiplyScalar(k);
  const perp = V3(-d0.z, 0, d0.x).multiplyScalar(0.18), src = entry.clone().addScaledVector(d0, -beam);
  // white on a light bench: normal blending in a warm white, since additive white over the bench adds nothing
  const whiteMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const inBeam = fanGeo([[src.clone().sub(perp), entry.clone().sub(perp), warm, warm], [src.clone().add(perp), entry.clone().add(perp), warm, warm]], 0);
  const inside = fanGeo(rays.map((r) => [entry, r.p1, fade(r.col, 0.25), fade(r.col, 0.25)]), 0);
  const out = fanGeo(rays.map((r) => [r.p1, r.p1.clone().addScaledVector(r.d2, fan), fade(r.col, 0.95), fade(r.col, 0.1)]), 0);
  // a vertical ribbon along each ray crosses the flat sheet, so the light reads edge-on too
  const ribbons = (list, hh) => {
    const pos = [], col = [];
    for (const [a, b, ca, cb] of list) {
      for (const [v, dy, c] of [[a, -hh, ca], [b, -hh, cb], [b, hh, cb], [a, -hh, ca], [b, hh, cb], [a, hh, ca]]) { pos.push(v.x, yb + dy, v.z); col.push(c.r, c.g, c.b); }
    }
    const geo2 = new THREE.BufferGeometry();
    geo2.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo2.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return geo2;
  };
  const inV = ribbons([[src, entry, warm, warm]], 0.18);
  const outV = ribbons(rays.map((r) => [r.p1, r.p1.clone().addScaledVector(r.d2, fan), fade(r.col, 0.4), fade(r.col, 0.04)]), 0.16);
  const inVr = ribbons(rays.map((r) => [entry, r.p1, fade(r.col, 0.15), fade(r.col, 0.15)]), 0.14);
  for (const geo3 of [inBeam, inside, out, inV, outV, inVr]) {
    const m = mesh(geo3, geo3 === inBeam || geo3 === inV ? whiteMat : beamMat, { cast: false, receive: false }); m.renderOrder = 6; m.userData.noSketch = m.userData.noHL = true; m.raycast = () => {}; beamG.add(m);
  }
  const api = {
    group: g, beam: false,
    anchors: { top: V3(0, Y + height - B, 0), center: V3(0, yb, 0), entry: entry.clone().setY(yb), exit: exitP.clone().setY(yb) },
    setBeam(on) { this.beam = !!on; beamG.visible = this.beam; return this; },
  };
  api.setBeam(false);
  return api;
}
