/* Hand tools: transfer pipette, serological pipette and pump, 10 mL syringe, scoop, stirring rod, wooden skewer,
 * hole punch, inoculation loop, scalpel, forceps, pencil. Each file notes its origin where it isn't the base centre. */
import * as THREE from 'three';
import { V2, V3, lerp, clamp } from '../core/math.js';
import { mesh, lathe, rbox, roundedRectShape, wrapLabel } from '../core/geometry.js';
import { FONT } from '../core/canvas.js';
import { toLinear } from '../materials.js';
import { powderMaterial } from './ingredients.js';

/* A 3 mL transfer pipette's stem is graduated to 1 mL in 0.25 mL steps: the rings, 0.7 cm apart, so
 * 2.8 cm of stem per mL. A full 3 mL draw is an 8.4 cm column, just under the bulb. */
const PIP_ML = 3, PIP_CM_PER_ML = 2.8;

/** LDPE transfer pipette, 3 mL. Origin at the tip, bulb up. setSqueeze(0..1) squeezes the bulb,
 *  setFill(0..1, color?) fills the stem with that fraction of its capacity. */
export function makePipette(mat, { fluid: fluidMat = mat.soap } = {}) {
  const g = new THREE.Group();
  const stem = mesh(new THREE.LatheGeometry([
    V2(0.001, 0), V2(0.05, 0), V2(0.085, 1.5), V2(0.12, 5.6), V2(0.2, 7.6), V2(0.3, 8.3), V2(0.31, 9.6), V2(0.26, 10.0), V2(0.001, 10.0),
  ], 24), mat.ldpe, { cast: false });
  stem.renderOrder = 3;
  g.add(stem);
  const bulb = new THREE.Group();
  const bulbM = mesh(new THREE.LatheGeometry([
    V2(0.001, 0), V2(0.27, 0), V2(0.5, 0.55), V2(0.63, 1.5), V2(0.61, 2.8), V2(0.43, 3.75), V2(0.18, 4.15), V2(0.001, 4.25),
  ], 28), mat.ldpe, { cast: false });
  bulbM.renderOrder = 3;
  bulb.add(bulbM);
  bulb.position.y = 9.85;
  g.add(bulb);
  for (let i = 0; i < 4; i++) {
    const ring = mesh(new THREE.TorusGeometry(0.15 + i * 0.012, 0.012, 4, 20), mat.slate, { cast: false });
    ring.rotation.x = Math.PI / 2; ring.position.y = 4.4 + i * 0.7;
    g.add(ring);
  }
  const fluidGeo = new THREE.CylinderGeometry(0.065, 0.04, 1, 10);
  fluidGeo.translate(0, 0.5, 0);
  const fluid = mesh(fluidGeo, fluidMat, { cast: false });
  fluid.position.y = 0.15; fluid.renderOrder = 1; fluid.visible = false;
  g.add(fluid);
  const column = (L) => { fluid.visible = L > 0.02; fluid.scale.y = Math.max(0.001, L); };
  return {
    group: g, bulb, fluid, capacity: PIP_ML, fill: 0,
    anchors: { tip: V3(0, 0, 0) },
    /** f of its 3 mL capacity, as a column up the stem; color recolours the fluid, on its own copy of the material. */
    setFill(f, c) {
      this.fill = clamp(f, 0, 1);
      if (c !== undefined) {
        if (!fluid.userData.own) { fluid.material = fluid.material.clone(); fluid.material.userData.shared = false; fluid.userData.own = true; }
        fluid.material.color.set(c);
      }
      column(this.fill * PIP_ML * PIP_CM_PER_ML);
    },
    squeeze: 0,
    /** Squeeze the bulb, 0 (relaxed) … 1 (fully squeezed). */
    setSqueeze(a) { this.squeeze = a; bulb.scale.set(1 - 0.42 * a, 1 - 0.1 * a, 1 - 0.42 * a); },
  };
}

/* 10 mL plastic syringe (no needle) with printed mL scale, removable plunger,
 * liquid and a tip cap (setOpen). Origin at the nozzle tip, barrel along +y. */

export const SYRINGE_ML = 0.65;   // cm of barrel per mL
export const SYRINGE_BOT = 1.32;  // inner bottom of the barrel (stopper fully depressed)

/** plunger = plunger colour (light blue by default). */
export function makeSyringe(mat, { plunger: plungerColor = toLinear('#7cc4e8') } = {}) {
  const ML = SYRINGE_ML, BOT = SYRINGE_BOT;
  const g = new THREE.Group();
  const R = 0.8, Ri = 0.7, top = 10.2;
  const pts = [V2(0.07, 0), V2(0.19, 0), V2(0.22, 0.85), V2(0.5, 1.05), V2(R, 1.22), V2(R, top), V2(Ri, top), V2(Ri, 1.32), V2(0.3, 1.15), V2(0.09, 0.9), V2(0.07, 0.001)];
  const barrel = mesh(new THREE.LatheGeometry(pts, 40), mat.plastic, { cast: false });
  barrel.renderOrder = 3;
  g.add(barrel);
  const flGeo = new THREE.ExtrudeGeometry(roundedRectShape(3.6, 1.7, 0.75), { depth: 0.2, bevelEnabled: false, curveSegments: 10 });
  flGeo.rotateX(-Math.PI / 2);
  const flange = mesh(flGeo, mat.frosted, { cast: false });
  flange.position.y = top - 0.05; flange.renderOrder = 3;
  g.add(flange);
  g.add(wrapLabel({
    rTop: R + 0.006, rBot: R + 0.006, y0: BOT, y1: BOT + 10.4 * ML, arc: 2.2, center: 0, w: 256, h: 1024, order: 4,
    draw: (c, w, h) => {
      c.clearRect(0, 0, w, h);
      c.strokeStyle = 'rgba(15,25,35,0.9)'; c.fillStyle = 'rgba(15,25,35,0.9)';
      c.textBaseline = 'middle'; c.textAlign = 'left';
      for (let i = 0; i <= 50; i++) {
        const mL = i * 0.2; const y = h - (mL / 10.4) * h;
        const major = i % 5 === 0;
        c.lineWidth = major ? 4 : 2.5;
        c.beginPath(); c.moveTo(70, y); c.lineTo(major ? 150 : 115, y); c.stroke();
        if (major && i > 0) { c.font = `700 46px ${FONT}`; c.fillText(String(mL), 160, y); }
      }
      c.font = `700 34px ${FONT}`; c.fillText('mL', 160, h - (10.35 / 10.4) * h + 10);
    },
  }));
  const plunger = new THREE.Group();
  const plungerMat = mat.make.solid(plungerColor, 0.35);
  const stopTip = mesh(new THREE.ConeGeometry(Ri - 0.005, 0.25, 32), mat.rubber);
  stopTip.rotation.x = Math.PI; stopTip.position.y = 0.125;
  const stopper = mesh(new THREE.CylinderGeometry(Ri - 0.005, Ri - 0.005, 0.55, 32), mat.rubber);
  stopper.position.y = 0.525;
  const ribA = mesh(new THREE.BoxGeometry(1.15, 10.6, 0.13), plungerMat);
  const ribB = mesh(new THREE.BoxGeometry(0.13, 10.6, 1.15), plungerMat);
  ribA.position.y = ribB.position.y = 6.1;
  const thumb = mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.18, 32), plungerMat);
  thumb.position.y = 11.45;
  plunger.add(stopTip, stopper, ribA, ribB, thumb);
  plunger.position.y = BOT;
  g.add(plunger);
  const liqGeo = new THREE.CylinderGeometry(Ri - 0.03, Ri - 0.03, 1, 28);
  liqGeo.translate(0, 0.5, 0);
  const liquid = mesh(liqGeo, mat.make.liquid(), { cast: false });
  liquid.position.y = BOT; liquid.renderOrder = 1; liquid.visible = false;
  g.add(liquid);
  const nozzleLiq = mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.2, 8), liquid.material, { cast: false });
  nozzleLiq.position.y = 0.65; nozzleLiq.renderOrder = 1; nozzleLiq.visible = false;
  g.add(nozzleLiq);
  const cap = mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.95, 20), mat.orange);
  cap.position.y = 0.32; cap.visible = false;
  g.add(cap);

  const CAP_ML = 10;
  return {
    group: g, plunger, fluid: liquid, nozzleLiq, cap, py: BOT, capacity: CAP_ML, fill: 0, open: 1,
    anchors: { tip: V3(0, 0, 0), top: V3(0, top, 0) },
    setPlunger(y) { this.py = y; plunger.position.y = y; },
    /** The tip cap: 0 on, 1 off (the default). */
    setOpen(k) { this.open = k; cap.visible = k < 0.5; },
    /** f of 10 mL in the barrel, from the stopper's lowest seat; the plunger is the caller's. */
    setFill(f, c) {
      this.fill = Math.max(0, f);
      if (c !== undefined) liquid.material.color.set(c);
      const v = this.fill * CAP_ML;
      liquid.visible = nozzleLiq.visible = v > 0.02;
      liquid.position.y = BOT;
      liquid.scale.y = Math.max(0.001, v * ML);
    },
    setLiquidRange(a, b) {
      liquid.visible = b - a > 0.02;
      liquid.position.y = a;
      liquid.scale.y = Math.max(0.001, b - a);
    },
  };
}

/* Disposable serological pipette, 10 mL by default, in a thumbwheel pipette pump. Falcon-style
 * proportions: 0.36 cm bore, so 1 mL is 2.5 cm of column; a 3 cm tapered tip; the scale reads 0 at
 * the top down to the full volume at the tip end, and the colour band is the size code (10 mL
 * orange, 5 blue, 25 red). */
const SERO = { tipL: 3, ri: 0.36, ro: 0.43, above: 4.5 };

/** Serological pipette in a pipette pump. Origin at the tip, pump up. setFill(f, color) is the
 *  liquid it holds above the bottom graduation, f of its capacity (ml; the reading is ml − f·ml),
 *  with the tip full under it; setWheel(k) turns the thumbwheel and runs the piston rod out 0..1. markY(m) is where
 *  graduation m sits, in pipette space. */
export function makeSerologicalPipette(mat, { ml = 10, band = toLinear('#f08a24'), pump = toLinear('#2f9e6a') } = {}) {
  const { tipL, ri, ro, above } = SERO;
  const perCm = Math.PI * ri * ri, scaleH = ml / perCm, y0 = tipL, yTop = y0 + scaleH + above;
  const markY = (m) => y0 + (ml - m) / perCm;
  const g = new THREE.Group();
  const tube = mesh(new THREE.LatheGeometry([
    V2(0.001, 0), V2(0.07, 0), V2(0.12, 0.6), V2(ro, tipL), V2(ro, yTop), V2(ri, yTop), V2(ri, tipL + 0.05), V2(0.08, 0.6), V2(0.03, 0.02), V2(0.001, 0.02),
  ], 28), mat.plastic, { cast: false });
  tube.renderOrder = 3;
  g.add(tube);
  g.add(wrapLabel({
    rTop: ro + 0.004, rBot: ro + 0.004, y0: markY(ml) - 0.2, y1: markY(0) + 0.6, arc: 2.0, w: 128, h: 2048, order: 4,
    draw: (c, w, h) => {
      const yOf = (m) => h * (1 - ((markY(m) - (markY(ml) - 0.2)) / (markY(0) + 0.8 - markY(ml))));
      c.clearRect(0, 0, w, h);
      c.strokeStyle = c.fillStyle = 'rgba(15,25,35,0.9)';
      c.textBaseline = 'middle'; c.textAlign = 'left';
      for (let i = 0; i <= ml * 10; i++) {
        const y = yOf(i / 10), major = i % 10 === 0, half = i % 5 === 0;
        c.lineWidth = major ? 3.5 : 2;
        c.beginPath(); c.moveTo(20, y); c.lineTo(major ? 70 : half ? 56 : 44, y); c.stroke();
        if (major) { c.font = `700 30px ${FONT}`; c.fillText(String(i / 10), 76, y); }
      }
    },
  }));
  const bandM = mesh(new THREE.CylinderGeometry(ro + 0.01, ro + 0.01, 0.9, 24, 1, true), mat.make.solid(band, 0.5), { cast: false });
  bandM.position.y = yTop - 3.0;   // just below the pump's chuck
  g.add(bandM);
  const plug = mesh(new THREE.CylinderGeometry(ri - 0.02, ri - 0.02, 1.2, 16), mat.make.solid(toLinear('#f4f1ea'), 0.9), { cast: false });
  plug.position.y = yTop - 1.4;
  g.add(plug);

  // liquid: the tip, full whenever there is any, and the column above the bottom graduation
  const liqMat = mat.make.liquid();
  const tipLiq = mesh(new THREE.LatheGeometry([V2(0.001, 0.03), V2(0.03, 0.03), V2(0.08, 0.6), V2(ri - 0.02, tipL), V2(0.001, tipL)], 20), liqMat, { cast: false });
  const colGeo = new THREE.CylinderGeometry(ri - 0.02, ri - 0.02, 1, 20); colGeo.translate(0, 0.5, 0);
  const col = mesh(colGeo, liqMat, { cast: false });
  col.position.y = y0;
  tipLiq.renderOrder = col.renderOrder = 1;
  g.add(tipLiq, col);

  // the pump: a silicone chuck the pipette's top sits in, the body, a thumbwheel, and the piston rod
  const P = new THREE.Group(); P.position.y = yTop - 2.2; g.add(P);
  const pumpMat = mat.make.solid(pump, 0.4), grey = mat.make.solid(toLinear('#d9dee3'), 0.45);
  P.add(mesh(lathe([[0, 0], [0.62, 0], [0.7, 2.6], [0, 2.6]], 24), mat.make.physical({ color: toLinear('#e8eef0'), roughness: 0.3, transparent: true, opacity: 0.85 })));
  const body = mesh(lathe([[0, 2.6], [1.0, 2.6], [1.1, 3.2], [1.1, 12.2], [0.85, 12.8], [0, 12.8]], 32), pumpMat);
  P.add(body);
  const wheel = mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.5, 28), grey);
  wheel.rotation.z = Math.PI / 2; wheel.position.set(0, 9.5, 0.75);
  for (let i = 0; i < 14; i++) {
    const r = mesh(new THREE.BoxGeometry(0.18, 0.52, 0.08), pumpMat);
    const a = (i / 14) * Math.PI * 2; r.position.set(Math.cos(a) * 1.25, 0, Math.sin(a) * 1.25); r.rotation.y = -a;
    wheel.add(r);
  }
  P.add(wheel);
  const piston = new THREE.Group(); piston.position.y = 12.8; P.add(piston);
  const rod = mesh(new THREE.CylinderGeometry(0.28, 0.28, 6, 16), grey); rod.position.y = -2.4;   // 0.6 out of the body at rest
  const knob = mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.5, 20), pumpMat); knob.position.y = 0.85;
  piston.add(rod, knob);
  const ROD = 5;

  const api = {
    group: g, capacity: ml, fill: 0, markY, wheel, piston,
    anchors: { tip: V3(0, 0, 0), top: V3(0, yTop - 2.2 + 12.8 + 1.1, 0), bottom: V3(0, y0, 0) },
    setFill(f, c) {
      this.fill = clamp(f, 0, 1);
      if (c !== undefined) liqMat.color.set(c);
      const v = this.fill * ml;
      tipLiq.visible = v > 0.005;
      col.visible = v > 0.01;
      col.scale.y = Math.max(0.001, v / perCm);
    },
    setWheel(k) { wheel.rotation.x = k * Math.PI * 6; piston.position.y = 12.8 + ROD * clamp(k); },
  };
  api.setFill(0);
  return api;
}

/** Steel scoop lying along +x, resting on y = 0; the bowl is at x = 0. heap = powder in the bowl; powder is a material or a picked hex for it (white by default).
 *  size: mL it holds heaped (1, or a sampling scoop's 5, 15, 30): the bowl scales by its cube root, the
 *  blade and handle more slowly, so a 15 mL scoop is a 4.3 cm bowl on a 21 cm scoop.
 *  setFill(0..1, color?) heaps the bowl: 1 is a full heaped scoop, smaller heaps by volume. */
export function makeScoop(mat, { powder = mat.powder, size = 1 } = {}) {
  const k = Math.cbrt(size), reach = 1 + 0.12 * (k - 1), thick = 1 + 0.25 * (k - 1);
  const g = new THREE.Group(), body = new THREE.Group();
  // the blade starts at the bowl's rim, and the body sits on the bowl or handle, whichever hangs lower
  const x0 = (-0.1 + 0.6 * 1.45 - 0.04) * k, bladeL = 9.5 * reach, lift = Math.max(0.6 * 0.45 * k, 0.36 * thick);
  // a flat strip tapering from a narrow neck at the bowl to the grip's own width
  const t = 0.07 * thick, w0 = 0.3 * k, w1 = 0.6 * thick;
  const strip = new THREE.Shape([new THREE.Vector2(0, -w0 / 2), new THREE.Vector2(bladeL, -w1 / 2), new THREE.Vector2(bladeL, w1 / 2), new THREE.Vector2(0, w0 / 2)]);
  const bladeGeo = new THREE.ExtrudeGeometry(strip, { depth: t, bevelEnabled: false });
  bladeGeo.rotateX(Math.PI / 2); bladeGeo.translate(0, t / 2, 0);
  const blade = mesh(bladeGeo, mat.chrome);
  blade.position.x = x0;
  const spoon = mesh(new THREE.SphereGeometry(0.6 * k, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat.make.standard({ color: 0xe3e7ec, metalness: 1, roughness: 0.2, side: THREE.DoubleSide }));
  spoon.scale.set(1.45, 0.45, 0.85); spoon.position.x = -0.1 * k;
  const handleL = 6 * reach;
  const handle = mesh(new THREE.CylinderGeometry(0.32 * thick, 0.36 * thick, handleL, 16), mat.charcoal);
  handle.rotation.z = Math.PI / 2; handle.position.x = x0 + bladeL - 0.15 + handleL / 2;
  const heap = mesh(new THREE.SphereGeometry(0.5, 14, 10), typeof powder === 'string' ? powderMaterial(mat, powder) : powder);
  const H = [1.3 * k, 0.55 * k, 0.8 * k];
  heap.scale.set(...H); heap.position.set(-0.1 * k, 0.02 * k, 0); heap.visible = false;
  heap.userData.noHL = true;
  body.add(blade, spoon, handle, heap); body.position.y = lift; g.add(body);
  const tip = V3(-0.1 * k, 0.25 * k + lift, 0);
  const out = {
    group: g, heap, fill: 0, capacity: size, lift,   // lift: the bowl rim above the rest surface; capacity: mL heaped, the bowl (1.7 x 1 cm at 1 mL) and the mound on it
    anchors: { tip },
    setFill(f, c) {
      out.fill = clamp(f, 0, 1);
      if (c !== undefined) {
        if (!heap.userData.own) { heap.material = heap.material.clone(); heap.material.userData.shared = false; heap.userData.own = true; }
        heap.material.color.set(c);
      }
      heap.visible = out.fill > 0.01;
      heap.scale.set(...H).multiplyScalar(Math.cbrt(out.fill) || 0.001);
    },
  };
  return out;
}

/** Glass stirring rod, from y = 0 (tip) to y = length. */
export function makeRod(mat, { length = 18 } = {}) {
  const g = new THREE.Group();
  const m = mesh(new THREE.CylinderGeometry(0.22, 0.22, length, 16), mat.glass, { cast: false });
  m.position.y = length / 2; m.renderOrder = 3;
  const capA = mesh(new THREE.SphereGeometry(0.22, 12, 8), mat.glassRim, { cast: false });
  const capB = capA.clone(); capB.position.y = length;
  g.add(m, capA, capB);
  return { group: g, anchors: { tip: V3(0, 0, 0), end: V3(0, length, 0) } };
}

/** Wooden skewer (15 cm by default). Origin at the pointed tip, along +y. */
export function makeSkewer(mat, { length = 15 } = {}) {
  const g = new THREE.Group();
  const wood = mat.make.solid(0xd8b48a, 0.75);
  const shaft = mesh(new THREE.CylinderGeometry(0.16, 0.16, length - 0.6, 12), wood);
  shaft.position.y = 0.6 + (length - 0.6) / 2;
  const point = mesh(new THREE.CylinderGeometry(0.16, 0.02, 0.6, 12), wood);
  point.position.y = 0.3;
  g.add(shaft, point);
  return { group: g, anchors: { tip: V3(0, 0, 0), end: V3(0, length, 0) } };
}

/** Single-hole punch, lying flat; the die (cutting point) is at the local origin. setPress(0..1). */
export function makePunch(mat) {
  const g = new THREE.Group();
  const lowerArm = mesh(rbox(12.8, 0.42, 1.5, 0.25), mat.chrome);
  lowerArm.position.set(5.2, -0.68, 0);
  const die = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 24), mat.charcoal);
  die.position.set(0, -0.25, 0);
  const lowerGrip = mesh(rbox(5.6, 0.78, 1.85, 0.38), mat.teal);
  lowerGrip.position.set(8.4, -0.92, 0);
  const hinge = mesh(new THREE.CylinderGeometry(0.48, 0.48, 1.9, 20), mat.steel);
  hinge.rotation.x = Math.PI / 2; hinge.position.set(11.3, 0.05, 0);
  g.add(lowerArm, die, lowerGrip, hinge);
  const upper = new THREE.Group();
  upper.position.set(11.3, 0.1, 0);
  const upperArm = mesh(rbox(12.6, 0.44, 1.5, 0.25), mat.chrome);
  upperArm.position.set(-6.0, 0.35, 0);
  const pin = mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.4, 20), mat.steel);
  pin.position.set(-11.3, 0.15, 0);
  const upperGrip = mesh(rbox(5.6, 0.78, 1.85, 0.38), mat.teal);
  upperGrip.position.set(-2.9, 0.75, 0);
  upper.add(upperArm, pin, upperGrip);
  upper.rotation.z = -0.04;
  g.add(upper);
  return { group: g, anchors: { die: V3(0, 0, 0) }, setPress(e) { upper.rotation.z = lerp(-0.04, 0.034, e); } };
}

/** Disposable 10 µL inoculation loop (from Ecoli), 7.5 cm. Origin at the centre of the loop,
 *  handle up. setBlob(0..1) shows a dab of colony on the loop, setFill(0..1, color?) a film of liquid. */
export function makeLoop(mat, { color = toLinear('#2563eb') } = {}) {
  const g = new THREE.Group();
  const m = mat.make.solid(color, 0.4);
  const ring = mesh(new THREE.TorusGeometry(0.275, 0.045, 8, 28), m, { cast: false });
  ring.rotation.x = Math.PI / 2;
  const wire = mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.8, 8), m, { cast: false });
  wire.position.set(-0.275, 0.9, 0);
  const handle = mesh(new THREE.CylinderGeometry(0.14, 0.1, 5.75, 16), mat.make.solid(new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.15), 0.35));
  handle.position.set(-0.275, 1.8 + 2.875, 0);
  const blob = mesh(new THREE.SphereGeometry(0.25, 16, 10), mat.make.standard({ color: toLinear('#fbf3da'), roughness: 0.4 }), { cast: false });
  blob.scale.setScalar(0.001);
  const film = mesh(new THREE.CircleGeometry(0.25, 24), mat.make.physical({ color: toLinear('#bbf7d0'), transparent: true, opacity: 0, roughness: 0, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }), { cast: false, receive: false });
  film.rotation.x = -Math.PI / 2; film.visible = false;
  g.add(ring, wire, handle, blob, film);
  return {
    group: g, blob, film, capacity: 0.01, fill: 0,
    anchors: { tip: V3(0, 0, 0), end: V3(-0.275, 7.55, 0) },
    setBlob(k) { blob.scale.setScalar(Math.max(0.001, k)); },
    setFill(f, c) {
      this.fill = f;
      if (c !== undefined) film.material.color.set(c);
      film.visible = f > 0.01; film.material.opacity = 0.65 * f;
    },
  };
}

/** Disposable scalpel, 14.5 cm, lying flat: a #10 blade in a flat blue plastic handle with a
 *  ringed thumb rest, a recessed label panel and a hanging hole. Origin on the blade's belly,
 *  where it cuts; the tip points +z, the cutting edge faces -x, the handle runs along -z. */
export function makeScalpel(mat) {
  const g = new THREE.Group();
  const T = 0.3, BACK = -12.9, FRONT = -2.3;
  const blue = mat.make.solid(toLinear('#6e92e6'), 0.5);
  const deep = mat.make.solid(toLinear('#4f72cc'), 0.45);
  /** Plan-view outline (x, z) extruded up by `depth`, bevelled so edges catch light. */
  const flat = (pts, depth, m, y, { bevel = 0, holes = [], cast = true } = {}) => {
    const sh = new THREE.Shape(pts.map(([x, z]) => V2(x, -z)));
    for (const h of holes) sh.holes.push(h);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: depth - 2 * bevel, curveSegments: 20, steps: 1,
      bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2 });
    geo.rotateX(-Math.PI / 2); geo.translate(0, y + bevel, 0);
    const o = mesh(geo, m, { cast });
    g.add(o);
    return o;
  };
  const curve = (pts, n) => new THREE.SplineCurve(pts.map(([x, z]) => V2(x, z))).getPoints(n).map((v) => [v.x, v.y]);

  // Handle: widest at the thumb rest, round-ended, hole near the end.
  const side = curve([[0.5, FRONT], [0.56, -4.6], [0.52, -8], [0.47, BACK + 0.5]], 16);
  const end = [];
  for (let i = 1; i < 12; i++) { const a = Math.PI * i / 12; end.push([0.47 * Math.cos(a), BACK + 0.5 - 0.47 * Math.sin(a)]); }
  const outline = side.concat(end, side.slice().reverse().map(([x, z]) => [-x, z]));
  const hole = new THREE.Path().absarc(0.06, -(BACK + 1.15), 0.2, 0, Math.PI * 2, true);
  flat(outline, T, blue, 0, { bevel: 0.07, holes: [hole] });
  // Collar where the blade seats: a darker raised band, cut on a slant.
  flat([[-0.5, FRONT], [0.5, FRONT], [0.52, FRONT - 0.95], [-0.53, FRONT - 0.55]], T + 0.06, deep, -0.03, { bevel: 0.05 });
  // Thumb rest: raised concentric rings and a centre dimple.
  const ringM = mat.make.solid(toLinear('#5f84dc'), 0.45);
  [0.11, 0.22, 0.33, 0.44].forEach((r) => {
    const ring = mesh(new THREE.TorusGeometry(r, 0.022, 4, 40), ringM, { cast: false });
    ring.rotation.x = Math.PI / 2; ring.scale.z = 0.6; ring.position.set(-0.04, T, -4.5);
    g.add(ring);
  });
  // Recessed label panel.
  const panel = mesh(rbox(0.62, 0.02, 3.4, 0.008), mat.make.solid(toLinear('#6387dc'), 0.6), { cast: false });
  panel.position.set(0, T - 0.004, -7.7);
  g.add(panel);

  // #10 blade: straight spine on +x, convex belly on -x sweeping up to the point.
  const by = T / 2 - 0.02;
  const steel = mat.make.standard({ color: toLinear('#eef1f5'), metalness: 0.8, roughness: 0.3 });
  const belly = curve([[-0.36, FRONT + 0.4], [-0.44, -0.9], [-0.42, 0.2], [-0.22, 1.0], [0.1, 1.55]], 24);
  const spine = curve([[0.1, 1.55], [0.3, 1.2], [0.36, 0.5], [0.36, FRONT + 0.4]], 12);
  flat(belly.concat(spine.slice(1), [[0.36, FRONT - 0.3], [-0.3, FRONT - 0.3]]), 0.04, steel, by);
  // Ground edge: a brighter band along the belly, inset from the outline.
  const nrm = (i) => {
    const [x0, z0] = belly[Math.max(0, i - 1)], [x1, z1] = belly[Math.min(belly.length - 1, i + 1)];
    const L = Math.hypot(x1 - x0, z1 - z0);
    return [(z1 - z0) / L, -(x1 - x0) / L];   // points into the blade
  };
  const inner = belly.map(([x, z], i) => { const [nx, nz] = nrm(i), w = 0.11 * Math.min(1, i / 4, (belly.length - 1 - i) / 4 + 0.15); return [x + nx * w, z + nz * w]; });
  flat(belly.concat(inner.reverse()), 0.006, mat.make.standard({ color: toLinear('#f7f9fb'), metalness: 1, roughness: 0.08 }), by + 0.04, { cast: false });
  // Mounting slot, with the handle's blue tang showing through it.
  const slot = mesh(rbox(0.13, 0.008, 1.5, 0.06), deep, { cast: false });
  slot.position.set(0.12, by + 0.046, -1.45);
  const neck = mesh(rbox(0.07, 0.008, 0.45, 0.03), deep, { cast: false });
  neck.position.set(0.12, by + 0.046, -0.5);
  g.add(slot, neck);

  return { group: g, anchors: { tip: V3(-0.42, by + 0.02, 0), point: V3(0.1, by + 0.02, 1.55), end: V3(0, T, BACK) } };
}

/** Stainless lab forceps, 11.5 cm, lying flat on the bench: two flat spring legs joined at the back,
 *  blunt serrated tips. Origin at the closed jaw tips (the working end), the legs run along -z like
 *  the scalpel's handle. setOpen(0..1) spreads the tips, 0 touching, 1 about 1 cm apart.
 *  anchors.tip is between the tips, just behind their ends, where a held disk sits (it stays on
 *  the centre line as the jaws open); anchors.grip is where fingers press. */
export function makeForceps(mat, { open = 0 } = {}) {
  const L = 11.4, T = 0.16, Y0 = 0.015;
  const inner = [[0, 0], [0, 1.4], [0.35, 4], [0.55, 6.5], [0.35, 9.5], [0.08, L]];
  const outer = [[0.5, 0], [0.52, 1.4], [0.9, 4], [1.05, 6.5], [0.85, 9.5], [0.6, L]];
  /** One leg, in the pivot's frame (pivot at the joined end). sign +1 is the +x leg. */
  const legGeo = (sign) => {
    const pts = inner.concat(outer.slice().reverse()).map(([x, u]) => V2(sign * x, u));
    if (sign < 0) pts.reverse();
    const geo = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: T, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, Y0, L);
    return geo;
  };
  const dark = mat.make.standard({ color: toLinear('#7d858f'), metalness: 0.9, roughness: 0.4 });
  const ridgeGeo = new THREE.BoxGeometry(0.44, 0.012, 0.05);
  const g = new THREE.Group();
  const legs = [1, -1].map((sign) => {
    const pivot = new THREE.Group();
    pivot.position.z = -L;
    pivot.add(mesh(legGeo(sign), mat.steel, { cast: false }));
    for (let i = 0; i < 5; i++) {
      const r = mesh(ridgeGeo, dark, { cast: false });
      r.position.set(sign * 0.25, Y0 + T + 0.004, L - 0.12 - i * 0.14);
      pivot.add(r);
    }
    g.add(pivot);
    return pivot;
  });
  const joint = mesh(rbox(1.3, T, 0.55, 0.06), mat.steel, { cast: false });
  joint.position.set(0, Y0 + T / 2, -L + 0.2);
  g.add(joint);
  const out = {
    group: g, open: 0,
    anchors: { tip: V3(0, Y0 + T / 2, -0.2), grip: V3(0, Y0 + T, -6.5) },
    /** Spread the tips: 0 touching, 1 about 1 cm apart. */
    setOpen(k) {
      out.open = k;
      const a = Math.asin(Math.min(1, Math.max(0, k)) * 0.5 / L);
      legs[0].rotation.y = -a; legs[1].rotation.y = a;
    },
  };
  out.setOpen(open);
  return out;
}

/** HB pencil with an eraser, 17 cm. Origin at the eraser end (the end that presses a
 *  coverslip), along +y. */
export function makePencil(mat) {
  const g = new THREE.Group();
  const add = (geo, m, y) => { const x = mesh(geo, m); x.position.y = y; g.add(x); return x; };
  add(new THREE.CylinderGeometry(0.33, 0.33, 0.9, 16), mat.make.solid(toLinear('#e8898a'), 0.8), 0.45);
  add(new THREE.CylinderGeometry(0.35, 0.35, 1.1, 16), mat.steel, 1.4);
  add(new THREE.CylinderGeometry(0.34, 0.34, 13.2, 6), mat.make.solid(toLinear('#f2c230'), 0.5), 1.95 + 6.6);
  add(new THREE.ConeGeometry(0.34, 1.6, 6), mat.make.solid(toLinear('#e9cfa4'), 0.8), 15.15 + 0.8).rotation.y = Math.PI / 6;
  add(new THREE.ConeGeometry(0.1, 0.45, 8), mat.charcoal, 16.5);
  return { group: g, anchors: { tip: V3(0, 0, 0), end: V3(0, 16.7, 0) } };
}
