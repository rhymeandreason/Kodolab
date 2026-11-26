/* Reagent containers: powder jar and lid, squeeze bottle, reagent bottle. */
import * as THREE from 'three';
import { V2, V3 } from '../core/math.js';
import { bandLabel, cardLabel } from '../core/labels.js';
import { mesh, wrapLabel } from '../core/geometry.js';
import { makeLiquid } from '../core/liquid.js';
import { toLinear } from '../materials.js';
import { ingredient as getIngredient, powderMaterial } from './ingredients.js';

/** Open jar of white powder with a printed label, coloured by ingredient (props/ingredients.js;
 *  baking soda by default). title, line, color (label bands), body (jar colour) and powder (contents, picked hex)
 *  override the ingredient's. dome = the powder surface. */
export function makeJar(mat, { ingredient = 'bakingSoda', ...o } = {}) {
  const it = getIngredient(ingredient);
  const title = o.title ?? it.title, line = o.line ?? it.line, color = o.color ?? it.label;
  const bodyColor = toLinear(o.body ?? it.body);
  const g = new THREE.Group();
  const bodyMat = mat.make.standard({ color: bodyColor, roughness: 0.35, side: THREE.DoubleSide });
  const body = mesh(new THREE.LatheGeometry([
    V2(0.001, 0.015), V2(2.8, 0.015), V2(3.05, 0.35), V2(3.05, 5.6), V2(2.72, 6.0), V2(2.72, 6.7), V2(2.52, 6.7), V2(2.52, 6.1), V2(2.85, 5.6), V2(2.85, 0.4), V2(0.001, 0.4),
  ], 48), bodyMat);
  g.add(body);
  for (let i = 0; i < 2; i++) {
    const th = mesh(new THREE.TorusGeometry(2.73, 0.05, 6, 48), bodyMat, { cast: false });
    th.rotation.x = Math.PI / 2; th.position.y = 6.2 + i * 0.28;
    g.add(th);
  }
  const powderMat = (o.powder ?? it.powder) ? powderMaterial(mat, o.powder ?? it.powder) : mat.powder;
  const powder = mesh(new THREE.CylinderGeometry(2.82, 2.82, 4.2, 40), powderMat, { cast: false });
  powder.position.y = 2.5;
  const dome = mesh(new THREE.SphereGeometry(2.8, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), powderMat, { cast: false });
  dome.scale.y = 0.16; dome.position.y = 4.6;
  g.add(powder, dome);
  g.add(wrapLabel({
    rTop: 3.07, rBot: 3.07, y0: 1.1, y1: 4.9, arc: 2.6, center: 0.15, w: 640, h: 320,
    draw: (c, w, h) => bandLabel(c, w, h, { header: 'LAB GRADE', title, line, color }),
  }));
  return { group: g, dome, anchors: { top: V3(0, 6.7, 0), powder: V3(0, 4.95, 0) } };
}

/** Screw lid in the ingredient's label colour, to match its jar. color: a picked hex instead. */
export function makeJarLid(mat, { ingredient = 'bakingSoda', color = getIngredient(ingredient).label, material = mat.make.solid(toLinear(color), 0.4) } = {}) {
  const lid = mesh(new THREE.CylinderGeometry(3.15, 3.15, 1.1, 40), material);
  lid.position.y = 0.55;
  const g = new THREE.Group(); g.add(lid);
  return { group: g, anchors: {} };
}

/** Squeeze bottle (dish soap by default). cap = cap colour (yellow by default; null for white). */
export function makeSqueezeBottle(mat, { color = 0x3fbf7f, title = ['DISH', 'SOAP'], line = 'liquid detergent', ink = '#15803d', cap: capColor = toLinear('#f5c518') } = {}) {
  const g = new THREE.Group();
  const capMat = capColor == null ? mat.white : mat.make.solid(capColor, 0.42);
  const b = mesh(new THREE.LatheGeometry([V2(0.001, 0.015), V2(2.1, 0.015), V2(2.4, 0.4), V2(2.45, 8.4), V2(2.1, 10.5), V2(1.0, 11.8), V2(0.9, 12.5), V2(0.001, 12.5)], 40),
    mat.make.physical({ color, roughness: 0.15, transparent: true, opacity: 0.88, clearcoat: 1 }));
  const cap = mesh(new THREE.CylinderGeometry(0.95, 1.0, 1.5, 24), capMat);
  cap.position.y = 13.2;
  const nub = mesh(new THREE.CylinderGeometry(0.25, 0.3, 0.6, 12), capMat);
  nub.position.y = 14.2;
  g.add(b, cap, nub);
  g.add(wrapLabel({
    rTop: 2.47, rBot: 2.47, y0: 2.5, y1: 7.2, arc: 2.2, center: 0.1, w: 400, h: 400,
    draw: (c, w, h) => cardLabel(c, w, h, { title, line, ink }),
  }));
  return { group: g, anchors: { spout: V3(0, 14.5, 0) } };
}

/** Reagent bottle with a printed label, a cap and a liquid (isopropyl alcohol by default).
 *  Origin at the centre of the base; anchors.spout is the open neck. liquid.setFraction(f)
 *  fills 0..1 of the body (below the shoulder); liquid.setPour(k) while you tilt it.
 *  scale: 1 is about 100 mL, 3.6 × 10 cm; 2 is about 500 mL. Anchors are scaled with it.
 *  glass tints the bottle (picked hex) and glassOpacity sets how much it hides: amber peroxide is
 *  { glass: '#8a4a10', glassOpacity: 0.7 }. */
export function makeReagentBottle(mat, { title = 'ISOPROPYL', line = 'ALCOHOL 91%', note = 'keep ice-cold', color = '#2f6fed', liquidColor = 0xdff0ff, scale = 1, glass = '#eef6ff', glassOpacity = 0.3 } = {}) {
  const outer = new THREE.Group(), g = new THREE.Group();
  g.scale.setScalar(scale);
  outer.add(g);
  const shell = mesh(new THREE.LatheGeometry([V2(0.001, 0.015), V2(1.7, 0.015), V2(1.8, 0.2), V2(1.8, 6.8), V2(1.6, 7.4), V2(0.75, 8.3), V2(0.6, 8.5), V2(0.6, 9.6), V2(0.55, 9.7)], 56),
    mat.make.glass({ color: glass, opacity: glassOpacity }), { cast: false });
  shell.renderOrder = 3;
  g.add(shell);
  const liquid = makeLiquid(mat, g, {
    wall: [[1.66, 0.15], [1.66, 6.75], [1.46, 7.3], [0.62, 8.2], [0.48, 8.4], [0.48, 9.5]], inset: 0, max: 7,
    lip: V3(0, 9.7, 0), head: 2.5, color: liquidColor, opacity: 0.45, matOpts: { roughness: 0.1, clearcoat: 0.7 },
  });
  liquid.setFraction(0.8);
  g.add(wrapLabel({
    rTop: 1.83, rBot: 1.83, y0: 1.8, y1: 5.4, arc: 2.5, center: 0, order: 5,
    draw: (c, w, h) => bandLabel(c, w, h, { title, line, note, color, ink: '#1b2a4a', lineColor: '#1b2a4a' }),
  }));
  const cap = mesh(new THREE.CylinderGeometry(0.72, 0.72, 1.0, 24), mat.make.physical({ color, roughness: 0.35 }));
  cap.position.y = 9.9;
  g.add(cap);
  return {
    group: outer, cap, liquid,
    anchors: { spout: V3(0, 9.7 * scale, 0), floor: V3(0, 0.15 * scale, 0) },
  };
}

/** 30 mL dropper bottle (from OnionRoot): a squat glass bottle with a band label and a dropper
 *  standing in it, a rubber bulb on a glass pipe. Origin at the centre of the base.
 *  dropper is a group of its own at the neck (lift it out with root.attach(b.dropper));
 *  anchors.tip is the pipe's tip in dropper space. setSqueeze(0..1) squeezes the bulb,
 *  setFill(0..1) fills the pipe. color = the label bands; tint = the glass. */
export function makeDropperBottle(mat, { title = '1 M HCl', line = 'HYDROCHLORIC ACID', note, color = '#e8a23a', liquidColor = 0xe6f2ff, liquidOpacity = 0.4, tint = '#eef6ff', bulb: bulbColor = '#24272e' } = {}) {
  const NECK = 5.88, PIPE = 4.5;
  const g = new THREE.Group();
  const shell = mesh(new THREE.LatheGeometry([V2(0.001, 0.015), V2(1.54, 0.015), V2(1.67, 0.2), V2(1.67, 4.2), V2(1.43, 4.97), V2(0.7, 5.39), V2(0.66, NECK)], 48),
    mat.make.glass({ color: tint, opacity: 0.28 }), { cast: false });
  shell.renderOrder = 3;
  g.add(shell);
  const liquid = makeLiquid(mat, g, {
    wall: [[1.58, 0.18], [1.58, 4.15], [1.36, 4.9], [0.62, 5.3], [0.58, 5.8]], inset: 0, max: 4,
    color: liquidColor, opacity: liquidOpacity, matOpts: { roughness: 0.1, clearcoat: 0.7 },
  });
  liquid.setFraction(0.75);
  g.add(wrapLabel({
    rTop: 1.69, rBot: 1.69, y0: 1.0, y1: 3.6, arc: 2.5, center: 0, order: 5,
    draw: (c, w, h) => bandLabel(c, w, h, { title, line, note, color, ink: '#151a22', lineColor: '#5b6575' }),
  }));
  const dropper = new THREE.Group();
  dropper.position.y = NECK;
  const collar = mesh(new THREE.CylinderGeometry(0.74, 0.74, 0.84, 32), mat.charcoal);
  collar.position.y = 0.42;
  const bulb = mesh(new THREE.SphereGeometry(0.53, 24, 16), mat.make.physical({ color: toLinear(bulbColor), roughness: 0.45, clearcoat: 0.6 }));
  bulb.position.y = 1.47; bulb.scale.y = 1.6;
  const pipe = mesh(new THREE.CylinderGeometry(0.12, 0.07, PIPE, 12), mat.glass, { cast: false });
  pipe.position.y = -PIPE / 2; pipe.renderOrder = 3;
  const fluidGeo = new THREE.CylinderGeometry(0.075, 0.045, 1, 10);
  fluidGeo.translate(0, 0.5, 0);
  const fluid = mesh(fluidGeo, mat.make.liquid(liquidColor, Math.max(0.6, liquidOpacity)), { cast: false });
  fluid.position.y = -PIPE + 0.05; fluid.renderOrder = 2; fluid.visible = false;
  dropper.add(collar, bulb, pipe, fluid);
  g.add(dropper);
  return {
    group: g, dropper, bulb, liquid,
    anchors: { tip: V3(0, -PIPE, 0), neck: V3(0, NECK, 0) },
    setSqueeze(a) { bulb.scale.set(1 + 0.15 * a, 1.6 - 0.45 * a, 1 + 0.15 * a); },
    setFill(f) { fluid.visible = f > 0.01; fluid.scale.y = Math.max(0.001, f * (PIPE - 0.6)); },
  };
}

/** Squeeze dropper bottle with a pointed nozzle, from BloodType: the antisera and the
 *  blood samples. 9.6 cm tall. color = cap and label band; title, sub, footer = the label;
 *  liquid.setFraction() sets the level. anchors.tip = the nozzle's point, where a drop forms. */
export function makeNozzleBottle(mat, { title = 'Anti-A', sub = 'Antiserum', footer = 'Typing reagent', color = '#2f6fe4', liquidColor = 0x2a66e0, liquidOpacity = 0.9 } = {}) {
  const TIP = 8.6;
  const g = new THREE.Group();
  const body = mesh(new THREE.LatheGeometry([[0, 0.015], [1.35, 0.015], [1.55, 0.08], [1.62, 0.3], [1.62, 4.5], [1.56, 5.0], [1.3, 5.4], [0.92, 5.66], [0.8, 5.78], [0.8, 6.0], [0, 6.0]].map((p) => V2(p[0], p[1])), 56),
    mat.make.plastic({ opacity: 0.2, color: '#f4f7fb' }), { cast: false });
  body.renderOrder = 3;
  g.add(body);
  const liquid = makeLiquid(mat, g, {
    wall: [[1.52, 0.1], [1.52, 4.4], [1.46, 4.9], [1.2, 5.3]], inset: 0,
    color: liquidColor, opacity: liquidOpacity, matOpts: { roughness: 0.3, clearcoat: 0.3 },
  });
  liquid.setLevel(3.8);
  const collar = mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.72, 40), mat.make.solid(toLinear(color), 0.35));
  collar.position.y = 6.22;
  const nozzle = mesh(new THREE.LatheGeometry([[0.74, 6.55], [0.72, 6.75], [0.46, 7.2], [0.24, 8.05], [0.13, 8.5], [0, TIP]].map((p) => V2(p[0], p[1])), 40),
    mat.make.physical({ color: 0xf8f9fb, roughness: 0.3, clearcoat: 0.5 }));
  g.add(collar, nozzle);
  g.add(wrapLabel({
    rTop: 1.645, rBot: 1.645, y0: 2.2, y1: 4.5, arc: Math.PI, center: 0, w: 576, h: 256, order: 5,
    draw: (c, w, h) => bandLabel(c, w, h, { header: sub.toUpperCase(), title, line: footer, color, ink: '#141b2d', lineColor: '#8a93a6' }),
  }));
  return { group: g, liquid, collar, anchors: { tip: V3(0, TIP, 0), top: V3(0, TIP, 0) }, radius: 1.7, h: TIP };
}

/** Wash bottle colours by contents: the safety colour on cap and label. */
export const WASH_CONTENTS = {
  water: { title: 'DISTILLED WATER', line: 'dH₂O', color: '#2f6fd0', cap: '#f4f6f8' },
  ethanol: { title: 'ETHANOL', line: 'FLAMMABLE', color: '#d62828' },
  acetone: { title: 'ACETONE', line: 'FLAMMABLE', color: '#ee7d1c' },
  isopropanol: { title: 'ISOPROPANOL', line: 'FLAMMABLE', color: '#e3bb12' },
  methanol: { title: 'METHANOL', line: 'TOXIC · FLAMMABLE', color: '#2f9e44' },
};
const ldpeShell = (mat, o = {}) => {
  const m = mat.make.physical(Object.assign({ color: 0xeef2ef, roughness: 0.38, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.1 }, o));
  m.userData.shell = true;
  return m;
};

/** 500 mL LDPE wash bottle with a bent delivery tube, 7.8 × 19 cm. contents: a WASH_CONTENTS key
 *  (water, ethanol, acetone, isopropanol, methanol) sets cap and label colour. liquid on the body;
 *  setSqueeze(0..1) pinches the sides. anchors.spout = the delivery tip, pointing +z. */
export function makeWashBottle(mat, { contents = 'water', liquidColor = 0xcfe3f5 } = {}) {
  const C = WASH_CONTENTS[contents] ?? WASH_CONTENTS.water, NECK = 17.4, CAP = 1.6;
  const g = new THREE.Group(), body = new THREE.Group();
  g.add(body);
  const shell = mesh(new THREE.LatheGeometry([[0.001, 0.015], [3.6, 0.015], [3.9, 0.35], [3.9, 14.2], [3.6, 15.6], [2.4, 16.7], [1.45, 17.0], [1.45, NECK]].map(([r, y]) => V2(r, y)), 56), ldpeShell(mat), { cast: false });
  shell.renderOrder = 3;
  body.add(shell);
  const liquid = makeLiquid(mat, body, {
    wall: [[3.78, 0.3], [3.78, 14.1], [3.48, 15.5], [2.3, 16.55], [1.32, 16.9]], inset: 0,
    color: liquidColor, opacity: 0.5, matOpts: { roughness: 0.1, clearcoat: 0.6 },
  });
  liquid.setFraction(0.6);
  body.add(wrapLabel({
    rTop: 3.93, rBot: 3.93, y0: 4.2, y1: 10.6, arc: 2.3, center: 0, order: 5,
    draw: (c, w, h) => bandLabel(c, w, h, { header: contents === 'water' ? 'WASH' : 'SAFETY WASH', title: C.title, line: C.line, color: C.color, ink: '#141b26' }),
  }));
  const capMat = mat.make.solid(toLinear(C.cap ?? C.color), 0.42);
  const cap = mesh(new THREE.CylinderGeometry(1.75, 1.8, CAP, 32), capMat);
  cap.position.y = NECK + CAP / 2;
  const boss = mesh(new THREE.CylinderGeometry(0.55, 0.75, 0.6, 20), capMat);
  boss.position.y = NECK + CAP + 0.3;
  g.add(cap, boss);
  // delivery tube up out of the cap, over and down to a tapered tip; dip tube to the floor inside
  const top = NECK + CAP + 0.6, tip = V3(0, top - 1.4, 7.0);
  const path = new THREE.CatmullRomCurve3([V3(0, top - 0.3, 0), V3(0, top + 1.0, 0), V3(0, top + 1.6, 0.8), V3(0, top + 1.4, 2.6), V3(0, top - 0.6, 6.0), tip]);
  const tubeMat = ldpeShell(mat, { opacity: 0.8, color: 0xf2f4f2 });
  const tube = mesh(new THREE.TubeGeometry(path, 48, 0.24, 10), tubeMat, { cast: false });
  const dir = path.getTangentAt(1);
  const nib = mesh(new THREE.CylinderGeometry(0.08, 0.24, 0.7, 12), tubeMat, { cast: false });
  nib.position.copy(tip).addScaledVector(dir, 0.35); nib.quaternion.setFromUnitVectors(V3(0, -1, 0), dir.clone().negate());
  const dip = mesh(new THREE.CylinderGeometry(0.22, 0.22, NECK - 0.5, 10), tubeMat, { cast: false });
  dip.position.y = (NECK + 0.5) / 2;
  tube.renderOrder = nib.renderOrder = dip.renderOrder = 3;
  g.add(tube, nib, dip);
  return {
    group: g, body, liquid, cap,
    anchors: { spout: tip.clone().addScaledVector(dir, 0.7), top: V3(0, NECK + CAP, 0), floor: V3(0, 0.3, 0) },
    setSqueeze(k) { body.scale.set(1 - 0.16 * k, 1 - 0.02 * k, 1 + 0.05 * k); },
  };
}

/** 500 mL trigger spray bottle of 70% ethanol, 23.5 cm: clear body, sprayer head in `head` colour, nozzle
 *  toward +z. setTrigger(0..1) pulls the trigger. anchors.nozzle = the orifice; liquid on the body. */
export function makeSprayBottle(mat, { title = '70% ETHANOL', line = 'disinfectant · flammable', color = '#d62828', head = '#5b9bd5', liquidColor = 0xeef5fb } = {}) {
  const NECK = 18.4, g = new THREE.Group();
  const shell = mesh(new THREE.LatheGeometry([[0.001, 0.015], [3.1, 0.015], [3.4, 0.4], [3.4, 14.4], [3.1, 15.9], [1.9, 17.3], [1.35, 17.7], [1.35, NECK]].map(([r, y]) => V2(r, y)), 56),
    mat.make.plastic({ color: '#e8f0f6', opacity: 0.24 }), { cast: false });
  shell.renderOrder = 3;
  g.add(shell);
  const liquid = makeLiquid(mat, g, {
    wall: [[3.28, 0.35], [3.28, 14.3], [2.98, 15.8], [1.8, 17.15], [1.23, 17.6]], inset: 0,
    color: liquidColor, opacity: 0.35, matOpts: { roughness: 0.08, clearcoat: 0.7 },
  });
  liquid.setFraction(0.7);
  g.add(wrapLabel({
    rTop: 3.43, rBot: 3.43, y0: 4.0, y1: 10.8, arc: 2.6, center: 0, order: 5,
    draw: (c, w, h) => bandLabel(c, w, h, { header: 'SPRAY · WIPE · AIR DRY', title, line, color, ink: '#141b26' }),
  }));
  const hm = mat.make.solid(toLinear(head), 0.4);
  const collar = mesh(new THREE.CylinderGeometry(1.8, 1.8, 1.5, 36), hm);
  collar.position.y = NECK + 0.75;
  for (let i = 0; i < 24; i++) {
    const rib = mesh(new THREE.BoxGeometry(0.12, 1.3, 0.12), hm, { cast: false });
    const a = (i / 24) * Math.PI * 2; rib.position.set(Math.cos(a) * 1.8, NECK + 0.75, Math.sin(a) * 1.8);
    g.add(rib);
  }
  // shroud: side profile in (z, y), extruded across x
  const Y = NECK + 1.5;
  const prof = new THREE.Shape([[-1.5, Y], [-1.4, Y + 2.6], [-0.9, Y + 3.7], [0.6, Y + 4.0], [3.1, Y + 3.7], [3.9, Y + 3.2], [3.9, Y + 2.3], [1.6, Y + 1.9], [1.5, Y]].map(([z, y]) => V2(z, y)));
  const shroud = mesh(new THREE.ExtrudeGeometry(prof, { depth: 2.2, bevelEnabled: true, bevelThickness: 0.25, bevelSize: 0.2, bevelSegments: 3, curveSegments: 6 }), hm);
  shroud.geometry.rotateY(-Math.PI / 2); shroud.geometry.translate(1.1, 0, 0);
  g.add(shroud);
  const nozzle = mesh(new THREE.BoxGeometry(1.4, 1.4, 0.9), mat.make.solid(toLinear(color), 0.45));
  nozzle.position.set(0, Y + 2.75, 4.5);
  const orifice = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.05, 12), mat.charcoal, { cast: false });
  orifice.rotation.x = Math.PI / 2; orifice.position.set(0, Y + 2.75, 4.97);
  g.add(nozzle, orifice);
  // trigger: hangs from a pivot under the nozzle, pulled back toward the neck
  const trigger = new THREE.Group();
  trigger.position.set(0, Y + 2.0, 2.7);
  const tp = new THREE.Shape([[0, 0], [0.9, -0.3], [1.1, -1.6], [0.9, -3.0], [1.2, -3.9], [0.7, -4.2], [0.2, -3.2], [0.15, -1.6], [-0.45, -0.4]].map(([z, y]) => V2(z, y)));
  const tm = mesh(new THREE.ExtrudeGeometry(tp, { depth: 1.5, bevelEnabled: true, bevelThickness: 0.15, bevelSize: 0.12, bevelSegments: 2, curveSegments: 4 }), hm);
  tm.geometry.rotateY(-Math.PI / 2); tm.geometry.translate(0.75, 0, 0);
  trigger.add(tm);
  g.add(trigger);
  const dip = mesh(new THREE.CylinderGeometry(0.2, 0.2, NECK - 0.6, 10), mat.make.plastic({ opacity: 0.5 }), { cast: false });
  dip.position.y = (NECK + 0.6) / 2; dip.renderOrder = 3;
  g.add(dip);
  return {
    group: g, liquid, trigger,
    anchors: { nozzle: V3(0, Y + 2.75, 5.0), top: V3(0, Y + 4.0, 0), floor: V3(0, 0.35, 0) },
    setTrigger(k) { trigger.rotation.x = 0.32 * k; },
  };
}
