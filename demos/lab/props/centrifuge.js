/* Benchtop swing-bucket centrifuge for 15 / 50 mL conical tubes (makeConicalTube, flasks.js).
 *
 *   const c = makeSwingCentrifuge(mat);  c.seat(makeConicalTube(mat, { capacity: 50 }), 0);  c.setOpen(0);  c.setSpin(3000);
 *
 * v2 (spins, openable): c.set({ g: 600 }) spins it at 600 × g and shows it; clips spin { g }, stop, open,
 * close; a tube stands in it at anchors slot0 … slot3 with the rotor at rest. It takes any g up to maxG,
 * 20 000, past what a real swing-out rotor bears (about 3 300 × g at this one's 4400 rpm), so one machine
 * does every spin of a cell fractionation: the screen shows the g asked for, and the rotor turns no
 * faster than its own limit.
 *
 * Origin: centre of the base. Faces +z. The render loop turns the rotor and swings the buckets, so a
 * lab only calls setters. */
import * as THREE from 'three';
import { V3, clamp } from '../core/math.js';
import { FONT, roundRect } from '../core/canvas.js';
import { mesh, rbox, lathe, roundedRectShape } from '../core/geometry.js';
import { toLinear } from '../materials.js';
import { live, paint } from './shapes.js';
import { prop, spins, openable } from './behaviours.js';
import { MONO, screen, printedPanel, sideSlab, slopeFrame, makeKnob, led, ticker } from './instruments.js';

const css = (lin) => '#' + new THREE.Color(lin).convertLinearToSRGB().getHexString();

/* A rounded slab with a round hole through it, base at y = 0. Shape coordinates are (x, -z). */
function slabWithHole(w, d, r, h, hole, b = 0.35) {
  const shape = roundedRectShape(w - 2 * b, d - 2 * b, r - b);
  const path = new THREE.Path(); path.absarc(hole.x, -hole.z, hole.r + b, 0, Math.PI * 2, true);
  shape.holes.push(path);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: h - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 4, curveSegments: 40 });
  geo.rotateX(-Math.PI / 2); geo.translate(0, b, 0); geo.computeVertexNormals();
  return geo;
}

/* The rotor body in plan: a disc of radius ro with n U-notches, each centred at radius rp, half-width w,
   open to the rim. Notch k faces world angle a0 + k·2π/n (x = cos, z = sin). Extruded t thick, centred on y = 0. */
function notchedRotor(ro, rp, w, n, t, a0, b = 0.25) {
  const pts = [], d = Math.atan2(w, Math.sqrt(ro * ro - w * w)), a = Math.sqrt(ro * ro - w * w);
  const at = (th, r, s) => new THREE.Vector2(r * Math.cos(th) - s * Math.sin(th), -(r * Math.sin(th) + s * Math.cos(th)));
  for (let k = 0; k < n; k++) {
    const th = a0 + (k * Math.PI * 2) / n;
    pts.push(at(th, a, -w));
    for (let i = 0; i <= 16; i++) { const al = -Math.PI / 2 - (i / 16) * Math.PI; pts.push(at(th, rp + w * Math.cos(al), w * Math.sin(al))); }
    pts.push(at(th, a, w));
    const t0 = th + d, t1 = th + (Math.PI * 2) / n - d;
    for (let i = 1; i < 12; i++) { const ang = t0 + ((t1 - t0) * i) / 12; pts.push(new THREE.Vector2(ro * Math.cos(ang), -ro * Math.sin(ang))); }
  }
  const geo = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: t - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: 0.2, bevelSegments: 2, curveSegments: 8 });
  geo.rotateX(-Math.PI / 2); geo.translate(0, -t / 2 + b, 0); geo.computeVertexNormals();
  return geo;
}

/** Swing-bucket benchtop centrifuge, 44 × 55 cm, 22 cm to the deck: a rounded housing with the chamber
 *  bored through it, a hinged lid with a smoked window, and a sloped console (screen, time and speed
 *  knobs, start / stop / open keys). The rotor is a notched aluminium cross with four round buckets
 *  hung on trunnion pins; each takes one 50 mL conical, or with tube: 15 a sleeve adapter for one 15 mL.
 *  rotor            group that spins; buckets[i] is the swinging group of bucket i (origin on its pins)
 *  slots[i]         { bucket, pos, pellet } in that bucket's space: where a tube's base rests, and where
 *                   a pellet collects (its tip). seat(tube, i) parents a tube there. Bucket 0 faces +z,
 *                   bucket i + 2 is across from bucket i
 *  rMax             cm from the axis to a tube's tip with the buckets out; rcf(rpm), rpmFor(g) use it
 *  setOpen(0..1)    opens the lid on its back hinge; open reads it back
 *  setSpin(rpm)     0 to 4400. Buckets hang straight down at rest and swing out to the horizontal by a
 *                   few hundred rpm, at the angle where the pull of the spin balances gravity; past a few
 *                   rev/s the rotor blurs. Turns the speed knob and shows the rpm
 *  setTime(s)       the run timer: the time knob and the screen
 *  setScreen({ rpm, time, running, units: 'rpm' | 'rcf' })
 *  setAngle(a)      rotor angle, to restore a pose */
export function makeSwingCentrifuge(mat, { color = toLinear('#8eb2e4'), lidColor = toLinear('#5a6fb8'), tube = 50 } = {}) {
  const W = 44, DB = 44, FOOT = 0.6, ZB = -4.5, ZC = -1.2, RC = 17.6, PODZ = 10.5;
  const FLOOR = FOOT + 7, ROT_Y = FLOOR + 10.6, H = ROT_Y + 3.4, MAX = 4400;
  const RP = 6.9, BR = 2.0, BIN = 1.66, PIV = 8.8, BH = 10, NW = BR + 0.5;
  const g = new THREE.Group(), body = new THREE.Group();
  body.position.z = ZB; g.add(body);
  const add = (geo, m, x, y, z, o) => { const b = mesh(geo, m, o); b.position.set(x, y, z); body.add(b); return b; };
  const shellMat = mat.make.solid(color, 0.42, { metalness: 0.05 });

  // housing: the deck with the chamber bored through, a stainless bowl, a gasket, a recessed foot plinth
  add(slabWithHole(W, DB, 7, H - FOOT, { x: 0, z: ZC, r: RC }, 1.0), shellMat, 0, FOOT, 0);
  add(rbox(W - 3, FOOT + 0.1, DB - 3, 3), mat.make.solid(toLinear('#3a414b'), 0.6), 0, 0.015, 0);
  const bowlMat = mat.make.standard({ color: toLinear('#aeb6bf'), roughness: 0.38, metalness: 0.8, side: THREE.BackSide });
  add(new THREE.CylinderGeometry(RC - 0.04, RC - 0.04, H - 1.2 - FLOOR, 72, 1, true), bowlMat, 0, (H - 1.2 + FLOOR) / 2, ZC, { cast: false });
  add(lathe([[RC - 0.03, FLOOR + 1.6], [RC - 0.3, FLOOR + 0.6], [RC - 2.5, FLOOR], [0.001, FLOOR]], 72), mat.make.standard({ color: toLinear('#9ba4ae'), roughness: 0.4, metalness: 0.8 }), 0, 0, ZC, { cast: false });
  const gasket = add(new THREE.TorusGeometry(RC + 0.55, 0.22, 10, 96), mat.rubber, 0, H - 0.08, ZC); gasket.rotation.x = Math.PI / 2;
  add(lathe([[0.001, FLOOR + 0.05], [3.2, FLOOR + 0.05], [1.2, FLOOR + 0.8], [1.2, ROT_Y - 3.3], [0.001, ROT_Y - 3.3]], 32), mat.make.solid(toLinear('#2c3138'), 0.5), 0, 0, ZC);

  // rotor: a notched cross, a domed hub with a tie-down knob, pins in each notch
  const rotor = new THREE.Group(); rotor.position.set(0, ROT_Y, ZC); body.add(rotor);
  const alu = mat.make.standard({ color: toLinear('#c7cdd4'), roughness: 0.3, metalness: 0.78, side: THREE.DoubleSide });
  const RO = RP + 2.9;
  rotor.add(mesh(notchedRotor(RO, RP, NW, 4, 2.2, Math.PI / 2), alu));
  rotor.add(mesh(lathe([[0.001, -3.4], [1.5, -3.4], [1.5, -1.6], [2.6, -1.3], [2.8, 1.1], [2.2, 1.5], [0.001, 1.5]], 40), alu));
  const knobMat = mat.make.solid(lidColor, 0.4);
  const tie = mesh(lathe([[0.001, 1.45], [1.4, 1.45], [1.45, 2.2], [1.1, 2.9], [0.6, 3.05], [0.001, 3.05]], 32), knobMat); rotor.add(tie);
  for (let i = 0; i < 6; i++) {
    const f = mesh(new THREE.BoxGeometry(0.3, 1.1, 0.5), knobMat); const a = (i / 6) * Math.PI * 2;
    f.position.set(Math.cos(a) * 1.35, 2.1, Math.sin(a) * 1.35); f.rotation.y = -a; rotor.add(f);
  }

  // buckets: a round aluminium cup with a rolled rim, a trunnion ear each side, a rubber cushion
  const bucketGeo = lathe([[0.001, 0.015], [1.1, 0.05], [1.7, 0.3], [BR, 0.95], [BR, BH - 1.0], [BR + 0.14, BH - 0.85], [BR + 0.14, BH - 0.05], [BR - 0.06, BH], [BIN, BH - 0.25], [BIN, 0.55], [0.001, 0.5]], 48);
  const pinMat = mat.make.standard({ color: toLinear('#e1e5ea'), roughness: 0.22, metalness: 0.95 });
  const cushMat = mat.make.solid(toLinear('#2a2e34'), 0.85);
  const adMat = mat.make.solid(toLinear('#f2b45a'), 0.5);
  const buckets = [], slots = [], swingers = [];
  for (let i = 0; i < 4; i++) {
    const th = Math.PI / 2 - (i * Math.PI) / 2;
    const hold = new THREE.Group(); hold.position.set(RP * Math.cos(th), 0, RP * Math.sin(th)); hold.rotation.y = -th; rotor.add(hold);
    for (const s of [-1, 1]) {
      const pin = mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.5, 16), pinMat); pin.rotation.x = Math.PI / 2; pin.position.set(0, 0, s * (NW - 0.15)); hold.add(pin);
    }
    const swing = new THREE.Group(); hold.add(swing); swingers.push(swing);
    const cup = new THREE.Group(); cup.position.y = -PIV; swing.add(cup);
    cup.add(mesh(bucketGeo, alu));
    for (const s of [-1, 1]) {
      const ear = mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.3, 20), alu); ear.rotation.x = Math.PI / 2; ear.position.set(0, PIV, s * (BR + 0.15)); cup.add(ear);
    }
    const base = 0.56;
    if (tube === 15) {
      // sleeve adapter: bore for a 15 mL, a cone pocket for its tip
      cup.add(mesh(lathe([[0.001, base], [BIN - 0.04, base], [BIN - 0.04, BH - 0.6], [BIN - 0.14, BH - 0.45], [0.92, BH - 0.45], [0.92, base + 2.4], [0.2, base + 0.25], [0.001, base + 0.25]], 40), adMat));
      slots.push({ bucket: swing, pos: V3(0, -PIV + base + 0.22, 0), pellet: V3(0, -PIV + base + 0.36, 0) });
    } else {
      cup.add(mesh(lathe([[0.001, base], [BIN - 0.04, base], [BIN - 0.04, base + 1.25], [1.12, base + 1.25], [0.33, base + 0.03], [0.001, base + 0.02]], 40), cushMat));
      slots.push({ bucket: swing, pos: V3(0, -PIV + base + 0.04, 0), pellet: V3(0, -PIV + base + 0.3, 0) });
    }
    buckets.push(swing);
  }
  const rMax = RP + PIV - 0.6;

  const blurMat = live(mat.make.standard({ color: toLinear('#b8c0c8'), roughness: 0.4, metalness: 0.5, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
  const blur = new THREE.Group(); blur.position.set(0, ROT_Y, ZC); body.add(blur);
  for (const y of [-BR, BR]) { const r = mesh(new THREE.RingGeometry(3, RP + PIV + 0.3, 72), blurMat, { cast: false }); r.rotation.x = -Math.PI / 2; r.position.y = y; blur.add(r); }
  blur.add(mesh(new THREE.CylinderGeometry(RP + PIV + 0.3, RP + PIV + 0.3, 2 * BR, 72, 1, true), blurMat, { cast: false }));
  blur.children.forEach((m) => { m.renderOrder = 4; m.userData.noHL = true; });

  // lid: hinged at the back, a thick bevelled slab with a domed smoked window over the rotor
  const LZ0 = -DB / 2 + 0.5, LD = DB - 1.4, LT = 2.6, RW = 11.5;
  const pivot = new THREE.Group(); pivot.position.set(0, H + 0.24, LZ0); body.add(pivot);
  const lid = mesh(slabWithHole(W - 0.8, LD, 6.6, LT, { x: 0, z: ZC - LZ0 - LD / 2, r: RW }, 1.1), mat.make.solid(lidColor, 0.38));
  lid.position.z = LD / 2; pivot.add(lid);
  const HD = 3.0, RS = (RW * RW + HD * HD) / (2 * HD), ph0 = Math.asin(RW / RS);
  const domePts = Array.from({ length: 19 }, (_, k) => { const ph = ph0 * (1 - k / 18); return [RS * Math.sin(ph), RS * Math.cos(ph) - (RS - HD)]; });
  const dome = mesh(lathe(domePts, 72), mat.make.plastic({ color: '#7f8ea8', opacity: 0.36 }), { cast: false });
  dome.position.set(0, LT - 0.6, ZC - LZ0); dome.renderOrder = 3; pivot.add(dome);
  const rim = mesh(new THREE.TorusGeometry(RW + 0.15, 0.32, 12, 96), mat.make.solid(toLinear('#2f3640'), 0.45));
  rim.rotation.x = Math.PI / 2; rim.position.set(0, LT - 0.55, ZC - LZ0); pivot.add(rim);
  const grip = mesh(rbox(12, 0.7, 2.2, 0.35), mat.make.solid(toLinear('#2f3640'), 0.45)); grip.position.set(0, 0.6, LD - 0.6); pivot.add(grip);
  for (const s of [-1, 1]) {
    const hinge = mesh(new THREE.CylinderGeometry(0.75, 0.75, 6, 20), mat.make.solid(toLinear('#2f3640'), 0.45));
    hinge.rotation.z = Math.PI / 2; hinge.position.set(s * 12, 0.3, -0.2); pivot.add(hinge);
  }

  // console: a wedge out of the front, sloped
  const zf = DB / 2 + PODZ, y0 = FOOT + 5.5, y1 = H - 6.5, zb = DB / 2 - 3;
  const slope = (y1 - y0) / (zb - zf), yAt = y0 + slope * (DB / 2 - zf);
  add(sideSlab([[zb - 2, FOOT + 0.3], [zf, FOOT + 0.3], [zf, y0], [zb, y1], [zb - 2, y1]], W - 4, 1.4, 0.5), shellMat, 0, 0, 0);
  add(rbox(W - 6, FOOT + 0.1, PODZ - 1.5, 1), mat.make.solid(toLinear('#3a414b'), 0.6), 0, 0.015, DB / 2 + PODZ / 2 - 0.5);
  const face = slopeFrame(zf, y0, DB / 2, yAt, 0.52), PW = W - 9, PC = 1280, kx = PW / PC;
  const panelCol = toLinear('#2b3138');
  const pv = printedPanel(mat, PW, face.len - 1.6, PC, (x, cw, ch) => {
    x.fillStyle = css(panelCol); roundRect(x, 0, 0, cw, ch, 30); x.fill();
    x.font = `700 26px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = '#fdba74'; x.fillText('TIME', 190, ch - 30);
    x.fillStyle = '#93c5fd'; x.fillText('SPEED', cw - 190, ch - 30);
    x.fillStyle = '#cbd5e1'; x.font = `700 20px ${FONT}`;
    [['START', 520], ['STOP', 640], ['OPEN', 760]].forEach(([s, px]) => x.fillText(s, px, ch - 30));
  });
  body.add(face.group); face.group.add(pv.mesh);
  const pxAt = (px, py) => V3((px - PC / 2) * kx, (pv.ch / 2 - py) * kx, 0);
  const scr = screen(9.6, 3.6, 768);
  scr.mesh.position.copy(pxAt(640, pv.ch * 0.36)).setZ(0.05); face.group.add(scr.mesh);
  const bezel = mesh(rbox(10.4, 0.2, 4.4, 0.3), mat.make.solid(toLinear('#14181d'), 0.5)); bezel.rotation.x = Math.PI / 2; bezel.position.copy(scr.mesh.position).setZ(-0.16); face.group.add(bezel);
  const timeK = makeKnob(mat, { r: 1.4, labels: ['0', '10', '20', '30', '40', '50', '60', '70', '80', '90', '∞'], arc: '#f59e0b' });
  const speedK = makeKnob(mat, { r: 1.4, labels: ['0', '1.1', '2.2', '3.3', '4.4'], arc: '#60a5fa' });
  timeK.group.position.copy(pxAt(190, pv.ch * 0.44)); speedK.group.position.copy(pxAt(PC - 190, pv.ch * 0.44));
  face.group.add(timeK.group, speedK.group);
  const keys = [['#22a06b', 520], ['#e05252', 640], ['#64748b', 760]].map(([c, px]) => {
    const k = mesh(rbox(2.2, 0.45, 1.3, 0.3), mat.make.solid(toLinear(c), 0.35)); k.rotation.x = Math.PI / 2;
    k.position.copy(pxAt(px, pv.ch - 72)); face.group.add(k); return k;
  });
  const runLed = led(mat, '#22c55e', 0.2), lidLed = led(mat, '#f59e0b', 0.2);
  runLed.mesh.position.copy(pxAt(430, pv.ch * 0.22)).setZ(0.02); lidLed.mesh.position.copy(pxAt(430, pv.ch * 0.5)).setZ(0.02);
  face.group.add(runLed.mesh, lidLed.mesh);

  let lastScreen = '', asked = null;   // asked: the × g a spins state set, which the screen shows
  const api = {
    group: g, rotor, buckets, slots, rMax, lidPivot: pivot, startKey: keys[0], stopKey: keys[1], openKey: keys[2],
    rpm: 0, time: 0, swing: 0, angle: 0, units: 'rpm', maxRpm: MAX,
    anchors: {
      top: V3(0, H + LT + HD, ZB + ZC), rotor: V3(0, ROT_Y, ZB + ZC),
      screen: face.at(scr.mesh.position.clone().setZ(0.3)).add(V3(0, 0, ZB)),
      start: face.at(pxAt(520, pv.ch - 72).setZ(0.6)).add(V3(0, 0, ZB)),
      latch: V3(0, H + 1, ZB + LZ0 + LD),
    },
    rcf(rpm) { return 1.118e-5 * rMax * rpm * rpm; },
    rpmFor(xg) { return Math.sqrt(xg / (1.118e-5 * rMax)); },
    setSpin(rpm, xg = null) {
      asked = xg;
      this.rpm = clamp(rpm, 0, MAX); speedK.set(this.rpm / MAX); runLed.set(this.rpm > 0 ? 1 : 0, g);
      // conical pendulum: tan φ = ω²(r_p + ℓ sin φ) / g, ℓ the bucket's centre of mass below its pins
      const w2 = (this.rpm * Math.PI / 30) ** 2, l = 0.045;
      let phi = 0;
      for (let n = 0; n < 12; n++) phi = Math.atan(w2 * (RP / 100 + l * Math.sin(phi)) / 9.81);
      this.swing = phi; swingers.forEach((s) => { s.rotation.z = phi; });
      return this.setScreen({ rpm: this.rpm, time: this.time, running: this.rpm > 0 });
    },
    setTime(s) { this.time = Math.max(0, s); timeK.set(clamp(this.time / 6000)); return this.setScreen({ rpm: this.rpm, time: this.time, running: this.rpm > 0 }); },
    setAngle(a) { this.angle = a; rotor.rotation.y = a; return this; },
    seat(t, i) { const s = slots[i]; s.bucket.add(t.group); t.group.position.copy(s.pos); t.group.rotation.set(0, 0, 0); return t; },
    setScreen({ rpm = this.rpm, time = this.time, running = rpm > 0, units = this.units } = {}) {
      this.units = units;
      const big = units === 'rcf' ? Math.round((asked ?? this.rcf(rpm)) / 10) * 10 : Math.round(rpm / 10) * 10;
      const t = Math.max(0, Math.round(time)), mmss = `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
      const key = `${big}|${mmss}|${running}|${units}`;
      if (key === lastScreen) return this;
      lastScreen = key;
      const { ctx: x, cw, ch } = scr;
      x.fillStyle = '#0b1220'; x.fillRect(0, 0, cw, ch);
      x.textBaseline = 'alphabetic';
      x.fillStyle = '#64748b'; x.font = `700 24px ${FONT}`; x.textAlign = 'left'; x.fillText(units === 'rcf' ? 'RCF' : 'SPEED', 28, 40);
      x.fillStyle = running ? '#7ef0b5' : '#5eead4'; x.font = `700 ${big >= 1e4 ? 112 : 132}px ${MONO}`; x.textAlign = 'right';
      x.fillText(big.toLocaleString('en-US'), 470, 170);
      x.font = `600 38px ${FONT}`; x.textAlign = 'left'; x.fillText(units === 'rcf' ? '× g' : 'rpm', 482, 112);
      x.fillStyle = '#64748b'; x.font = `700 24px ${FONT}`; x.fillText('TIME', 482, 160);
      x.fillStyle = running ? '#fdba74' : '#94a3b8'; x.font = `700 64px ${MONO}`; x.textAlign = 'right'; x.fillText(mmss, cw - 26, 250);
      x.fillStyle = running ? '#fb923c' : '#475569'; x.font = `700 30px ${FONT}`; x.textAlign = 'left';
      x.fillText(running ? '● RUN' : 'STOP', 28, 250);
      scr.tex.needsUpdate = true;
      return this;
    },
  };
  g.updateMatrixWorld(true);
  slots.forEach((s, i) => { api.anchors[`slot${i}`] = s.bucket.localToWorld(s.pos.clone()); });   // g is still at the origin
  prop(api, [
    openable({ apply: (k) => { pivot.rotation.x = -1.3 * k; lidLed.set(k > 0.01 ? 1 : 0, g); }, style: 'hinge' }),
    spins({ maxG: 20000, apply: (s) => {
      api.units = 'rcf';
      api.setSpin(api.rpmFor(Math.max(0, s.g)), s.g);
      if (!(s.g > 0)) api.setAngle(0);   // stops with its buckets at the slot anchors
    } }),
  ]);
  api.setOpen(0); api.setTime(300); api.setSpin(0);

  ticker(tie, (dt) => {
    const rps = api.rpm / 60, shown = Math.min(rps, 2.2);   // faster strobes at 60 fps: the blur takes over
    if (shown > 0) api.setAngle(api.angle - shown * Math.PI * 2 * dt);
    paint(g, blurMat, (m) => { m.opacity = 0.7 * clamp((api.rpm - 250) / 1800); });
  });
  return api;
}
