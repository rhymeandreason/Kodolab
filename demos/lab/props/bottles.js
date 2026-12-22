/* Reagent containers: powder jar and lid, squeeze bottle, reagent, dropper and nozzle bottles,
 * and the school reagents (REAGENTS) that go in them. Each container has capacity (mL) and anchors
 * top and floor; a bottle that pours from a central mouth has anchors.neck. */
import * as THREE from 'three';
import { V2, V3 } from '../core/math.js';
import { bandLabel, cardLabel } from '../core/labels.js';
import { mesh, lathe, wrapLabel } from '../core/geometry.js';
import { makeLiquid } from '../core/liquid.js';
import { toLinear } from '../materials.js';
import { FONT, makeCanvas, canvasTex } from '../core/canvas.js';
import { sheet, weld } from './shapes.js';
import { ingredient as getIngredient, powderMaterial } from './ingredients.js';
import { wallML } from './glassware.js';
import { prop, container, pourable, openable, squeezable } from './behaviours.js';

/* The one label contract: a maker given `label` (and `sub`) prints those and nothing of its own demo
   text, so a lab that names a bottle (lab/spec.js labels a generated one from its text or contents,
   '' for nothing) never shows the catalog's example. Without `label` the maker's own words stand. */
const named = (o, keys) => (o.label == null ? {} : { ...Object.fromEntries(keys.map((k) => [k, ''])), title: o.label, line: o.sub ?? '' });

/** Open jar of white powder with a printed label, coloured by ingredient (props/ingredients.js;
 *  baking soda by default). title, line, color (label bands), body (jar colour) and powder (contents, picked hex)
 *  override the ingredient's. dome = the powder surface. v2 container: it starts holding its
 *  ingredient's substance (holds), as full as it is drawn, and the powder sinks as a scoop takes it. */
export function makeJar(mat, { ingredient = 'bakingSoda', ...o } = {}) {
  const it = getIngredient(ingredient);
  Object.assign(o, named(o, []));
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
  const R = 2.82, FLOOR = 0.4, H = 4.2, FULL = Math.PI * R * R * H;   // drawn full: 4.2 cm of powder
  const powder = mesh(new THREE.CylinderGeometry(R, R, H, 40), powderMat, { cast: false });
  powder.position.y = FLOOR + H / 2;
  const dome = mesh(new THREE.SphereGeometry(2.8, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), powderMat, { cast: false });
  dome.scale.y = 0.16; dome.position.y = FLOOR + H;
  g.add(powder, dome);
  g.add(wrapLabel({
    rTop: 3.07, rBot: 3.07, y0: 1.1, y1: 4.9, arc: 2.6, center: 0.15, w: 640, h: 320,
    draw: (c, w, h) => bandLabel(c, w, h, { header: 'LAB GRADE', title, line, color }),
  }));
  const api = {
    group: g, dome, height: 6.7,
    anchors: { top: V3(0, 6.7, 0), floor: V3(0, FLOOR, 0), powder: V3(0, 4.95, 0) },
  };
  const level = (s) => {
    const mL = Object.values(s.contents || {}).reduce((a, v) => a + Math.max(0, v), 0), h = mL >= FULL * (1 - 1e-9) ? H : (H * mL) / FULL;
    powder.visible = dome.visible = h > 0.02;
    powder.scale.y = Math.max(h, 1e-3) / H; powder.position.y = FLOOR + h / 2;
    dome.position.y = FLOOR + h;
  };
  const p = prop(api, [container({ capacity: Math.round(wallML([[2.85, 0.4], [2.85, 5.6], [2.52, 6.1], [2.52, 6.7]])) })], { react: level, keys: ['contents'] });
  const holds = o.holds ?? it.holds;
  if (holds) p.set({ contents: { [holds]: FULL } });
  return p;
}

/** Screw lid in the ingredient's label colour, to match its jar. color: a picked hex instead. */
export function makeJarLid(mat, { ingredient = 'bakingSoda', color = getIngredient(ingredient).label, material = mat.make.solid(toLinear(color), 0.4) } = {}) {
  const lid = mesh(new THREE.CylinderGeometry(3.15, 3.15, 1.1, 40), material);
  lid.position.y = 0.55;
  const g = new THREE.Group(); g.add(lid);
  return { group: g, anchors: {} };
}

/** Squeeze bottle (dish soap by default). capColor (yellow by default; null for white). label, sub:
 *  the words instead of title and line. */
export function makeSqueezeBottle(mat, opts = {}) { return squeezeBottle(mat, { ...opts, ...named(opts, []) }); }
function squeezeBottle(mat, { color = 0x3fbf7f, title = ['DISH', 'SOAP'], line = 'liquid detergent', ink = '#15803d', capColor = toLinear('#f5c518') } = {}) {
  const g = new THREE.Group();
  const capMat = capColor == null ? mat.white : mat.make.solid(capColor, 0.42);
  const b = mesh(new THREE.LatheGeometry([V2(0.001, 0.015), V2(2.1, 0.015), V2(2.4, 0.4), V2(2.45, 8.4), V2(2.1, 10.5), V2(1.0, 11.8), V2(0.9, 12.5), V2(0.001, 12.5)], 40),
    mat.make.physical({ color, roughness: 0.15, transparent: true, opacity: 0.88, clearcoat: 1 }));
  const capMesh = mesh(new THREE.CylinderGeometry(0.95, 1.0, 1.5, 24), capMat);
  capMesh.position.y = 13.2;
  const nub = mesh(new THREE.CylinderGeometry(0.25, 0.3, 0.6, 12), capMat);
  nub.position.y = 14.2;
  g.add(b, capMesh, nub);
  g.add(wrapLabel({
    rTop: 2.47, rBot: 2.47, y0: 2.5, y1: 7.2, arc: 2.2, center: 0.1, w: 400, h: 400,
    draw: (c, w, h) => cardLabel(c, w, h, { title, line, ink }),
  }));
  return {
    group: g, capacity: Math.round(wallML([[2.3, 0.4], [2.35, 8.4], [2.0, 10.5], [0.9, 11.8], [0.8, 12.5]])), height: 14.5,
    anchors: {
      neck: V3(0, 14.5, 0), top: V3(0, 14.5, 0), floor: V3(0, 0.4, 0),
    },
  };
}

/** School-lab reagents, each in the bottle a supplier ships it in. makeReagentBottle, makeDropperBottle
 *  and makeNozzleBottle take { reagent: key } and fill in label, liquid and glass (opts still override);
 *  makeReagent(mat, key) picks the bottle too. liquid is a picked hex; note is the hazard line.
 *  Lugol's and peroxide go in amber/brown because light breaks them down. */
export const REAGENTS = {
  benedicts: { bottle: 'reagent', ml: 250, title: "BENEDICT'S", line: 'QUALITATIVE REAGENT', note: 'harmful · copper(II) sulfate', color: '#2563c9', liquid: '#0d5fc4', opacity: 0.78 },
  biuret: { bottle: 'reagent', ml: 250, title: 'BIURET', line: 'REAGENT', note: 'corrosive · sodium hydroxide', color: '#7c4dbd', liquid: '#5d9fe0', opacity: 0.6 },
  lugol: { bottle: 'dropper', ml: 60, title: "LUGOL'S", line: 'IODINE SOLUTION', note: 'irritant · stains', color: '#92400e', liquid: '#3e1504', opacity: 0.96, tint: '#9a4f12', tintOpacity: 0.62 },
  methyleneblue: { bottle: 'dropper', ml: 30, title: 'METHYLENE BLUE', line: '1% AQUEOUS', note: 'harmful · stains', color: '#1d4ed8', liquid: '#071c5c', opacity: 0.97, tintOpacity: 0.14 },
  crystalviolet: { bottle: 'dropper', ml: 30, title: 'CRYSTAL VIOLET', line: 'GRAM STAIN', note: 'harmful · stains', color: '#6d28d9', liquid: '#24074f', opacity: 0.97, tintOpacity: 0.14 },
  safranin: { bottle: 'dropper', ml: 30, title: 'SAFRANIN O', line: 'COUNTERSTAIN', note: 'irritant · stains', color: '#dc2626', liquid: '#8a0a1e', opacity: 0.95, tintOpacity: 0.14 },
  // the drugstore bottle: opaque brown HDPE, white cap
  peroxide: { bottle: 'reagent', ml: 500, title: 'HYDROGEN PEROXIDE', line: '3% H₂O₂ TOPICAL', note: 'store away from light', color: '#1e3a8a', cap: '#f2f2ee', liquid: '#eef5fb', opacity: 0.3, glass: '#4a2814', glassOpacity: 1 },
  foodRed: { bottle: 'nozzle', title: 'RED', sub: 'Food colour', footer: 'Red 40', color: '#d62828', liquid: '#c4101f', opacity: 0.96 },
  foodYellow: { bottle: 'nozzle', title: 'YELLOW', sub: 'Food colour', footer: 'Yellow 5', color: '#f0b400', liquid: '#f2ae00', opacity: 0.94 },
  foodGreen: { bottle: 'nozzle', title: 'GREEN', sub: 'Food colour', footer: 'Yellow 5 · Blue 1', color: '#1f9d4a', liquid: '#0f8a3a', opacity: 0.96 },
  foodBlue: { bottle: 'nozzle', title: 'BLUE', sub: 'Food colour', footer: 'Blue 1', color: '#1f5fd6', liquid: '#0d4fc8', opacity: 0.96 },
};

/** opts with its reagent's fields filled in, in every maker's option names; opts win. */
function withReagent(opts) {
  const R = opts.reagent && REAGENTS[opts.reagent];
  if (!R) return opts;
  const liquid = toLinear(R.liquid);
  const from = {
    ml: R.ml, title: R.title, line: R.line, note: R.note, color: R.color, sub: R.sub, footer: R.footer,
    liquidColor: liquid, liquidOpacity: R.opacity, capColor: R.cap, glass: R.glass, glassOpacity: R.glassOpacity, tint: R.tint, tintOpacity: R.tintOpacity,
  };
  for (const k in from) if (from[k] === undefined) delete from[k];
  return { ...from, ...opts };
}

/** A REAGENTS key in its own bottle (reagent, dropper or nozzle bottle); opts pass through. */
export function makeReagent(mat, key, opts = {}) {
  const R = REAGENTS[key];
  if (!R) throw new Error(`makeReagent: no reagent '${key}'`);
  const make = { reagent: makeReagentBottle, dropper: makeDropperBottle, nozzle: makeNozzleBottle }[R.bottle];
  return make(mat, { ...opts, reagent: key });
}

// narrow-neck borosilicate reagent bottles: body radius, height of the straight side, neck outer radius,
// neck length. The side holds about 1.1 × nominal, as a real bottle's brimful volume does.
const REAGENT = { 100: [2.8, 5.1, 1.1, 1.5], 250: [3.5, 7.75, 1.4, 1.8], 500: [4.3, 10.1, 1.4, 1.9], 1000: [5.15, 13.85, 1.65, 2.2] };

/** Reagent bottle with a printed label, a cap and a liquid (isopropyl alcohol by default).
 *  Origin at the centre of the base; anchors.neck is the open neck. liquid.setFraction(f)
 *  fills 0..1 of the body (below the shoulder); liquid.setPour(k) while you tilt it.
 *  ml: 100 / 250 / 500 / 1000 sets a real bottle's dimensions (100 mL is 5.6 × 9.3 cm).
 *  With no ml it is a slim 3.6 × 10 cm bottle (about 60 mL); scale multiplies either, and the
 *  anchors with it. glass tints the bottle (picked hex) and glassOpacity sets how much it hides:
 *  amber peroxide is { glass: '#8a4a10', glassOpacity: 0.7 }; glassOpacity 1 is opaque plastic. capColor defaults to color.
 *  reagent: a REAGENTS key ('benedicts', 'biuret', 'peroxide'). capacity: ml (60 with none) times
 *  scale³; liquid volumes are real mL, scale included. setOpen(0..1) unscrews the cap and lifts it
 *  clear; open reads it. */
export function makeReagentBottle(mat, opts = {}) { opts = withReagent(opts); return reagentBottle(mat, { ...opts, ...named(opts, ['note']) }); }
function reagentBottle(mat, { title = 'ISOPROPYL', line = 'ALCOHOL 91%', note = 'keep ice-cold', color = '#2f6fed', liquidColor = 0xdff0ff, liquidOpacity = 0.45, capColor = color, scale = 1, ml, glass = '#eef6ff', glassOpacity = 0.3, reagent = null } = {}) {
  const [R, ys, rn, nl] = REAGENT[ml] || [1.8, 6.8, 0.6, 1.1];
  // k scales the shoulder with the body; wall and floor thicken with its square root
  const k = R / 1.8, t = 0.14 * Math.sqrt(k), tb = 0.15 * Math.sqrt(k), H = ys + 1.7 * k + nl + 0.1;
  const outer = new THREE.Group(), g = new THREE.Group();
  g.scale.setScalar(scale);
  outer.add(g);
  const shell = mesh(new THREE.LatheGeometry([[0.001, 0.015], [R - 0.1, 0.015], [R, 0.2], [R, ys], [R - 0.2 * k, ys + 0.6 * k], [rn + 0.15, ys + 1.5 * k], [rn, ys + 1.7 * k], [rn, H - 0.1], [rn - 0.05, H]].map(([r, y]) => V2(r, y)), 56),
    glassOpacity >= 1 ? mat.make.standard({ color: toLinear(glass), roughness: 0.42 }) : mat.make.glass({ color: glass, opacity: glassOpacity }), { cast: glassOpacity >= 1 });
  shell.renderOrder = 3;
  g.add(shell);
  const liquid = makeLiquid(mat, g, {
    wall: [[R - t, tb], [R - t, ys - 0.05], [R - 0.2 * k - t, ys + 0.5 * k], [rn + 0.02, ys + 1.4 * k], [rn - t + 0.02, ys + 1.6 * k], [rn - t + 0.02, H - 0.2]], inset: 0, max: ys + 0.2, scale,
    lip: V3(0, H, 0), head: 2.5 * k, color: liquidColor, opacity: liquidOpacity, matOpts: { roughness: 0.1, clearcoat: 0.7 },
  });
  liquid.setFraction(0.8);
  g.add(wrapLabel({
    rTop: R + 0.03, rBot: R + 0.03, y0: ys * 1.8 / 6.8, y1: ys * 5.4 / 6.8, arc: 2.5, center: 0, order: 5,
    draw: (c, w, h) => bandLabel(c, w, h, { title, line, note, color, ink: '#1b2a4a', lineColor: '#1b2a4a' }),
  }));
  const hc = Math.max(1, rn * 1.1);
  const cap = mesh(new THREE.CylinderGeometry(rn + 0.12, rn + 0.12, hc, ml ? 40 : 24), mat.make.physical({ color: capColor, roughness: 0.35 }));
  const capY = H - 0.3 + hc / 2;
  cap.position.y = capY;
  g.add(cap);
  const api = {
    group: outer, cap, liquid, ml: ml ?? null, reagent,
    capacity: Math.round((ml ?? 60) * scale ** 3), height: H * scale,
    anchors: {
      neck: V3(0, H * scale, 0), top: V3(0, H * scale, 0), floor: V3(0, tb * scale, 0),
    },
  };
  /* setOpen(k): 0 screwed on; to 0.6 unscrews a turn and a half; on to 0.98 lifts the cap 2 cm
     clear; at 1 it is set aside, out of the way of the pour */
  const turn = (k) => {
    const u = Math.min(1, k / 0.6), v = Math.min(1, Math.max(0, (k - 0.6) / 0.38));
    cap.rotation.y = u * Math.PI * 3;
    cap.position.y = capY + u * 0.3 + v * 2;
    cap.visible = k < 1;
  };
  return prop(api, [
    container({ capacity: api.capacity, liquid, clear: liquidColor }),
    pourable({ neck: api.anchors.neck }),
    openable({ style: 'unscrew', apply: turn }),
  ]).setOpen(0);
}

// Boston round dropper bottles: body radius, height of the straight side, pipette length below the neck,
// neck outer radius (20-400 finish on 30 and 60 mL, 22-400 on 125)
const DROPPER = { 30: [1.67, 4.2, 4.5, 0.66], 60: [2.05, 5.4, 5.8, 0.66], 125: [2.6, 6.8, 7.8, 0.73] };

/** Dropper bottle, ml 30 (default, from OnionRoot) / 60 / 125: a Boston round glass bottle with a
 *  band label and a dropper standing in it, a rubber bulb on a glass pipe that reaches near the
 *  floor. Origin at the centre of the base. dropper is a group of its own at the neck (lift it out
 *  with root.attach(b.dropper)); anchors.tip is the pipe's tip in dropper space, anchors.neck its
 *  seat. setSqueeze(0..1) squeezes the bulb, setFill(0..1) fills the pipe. color = the label bands;
 *  tint = the glass, tintOpacity how much it hides. reagent: a REAGENTS key ('lugol', 'methyleneblue', ...).
 *  dropML: mL per drop (verbs.js drops).
 *  anchors.top is the bottle's mouth and floor its inner floor, in bottle space. */
export function makeDropperBottle(mat, opts = {}) { opts = withReagent(opts); return dropperBottle(mat, { ...opts, ...named(opts, ['note']) }); }
function dropperBottle(mat, { ml = 30, title = '1 M HCl', line = 'HYDROCHLORIC ACID', note, color = '#e8a23a', liquidColor = 0xe6f2ff, liquidOpacity = 0.4, tint = '#eef6ff', tintOpacity = 0.28, bulb: bulbColor = '#24272e', reagent = null } = {}) {
  const [R, ys, PIPE, rn] = DROPPER[ml] || DROPPER[30], k = R / 1.67, NECK = ys + 1.68 * k;
  const g = new THREE.Group();
  const shell = mesh(new THREE.LatheGeometry([[0.001, 0.015], [R - 0.13, 0.015], [R, 0.2], [R, ys], [R - 0.24 * k, ys + 0.77 * k], [rn + 0.04, ys + 1.19 * k], [rn, NECK]].map(([r, y]) => V2(r, y)), 48),
    mat.make.glass({ color: tint, opacity: tintOpacity }), { cast: false });
  shell.renderOrder = 3;
  g.add(shell);
  const liquid = makeLiquid(mat, g, {
    wall: [[R - 0.09, 0.18], [R - 0.09, ys - 0.05], [R - 0.31 * k, ys + 0.7 * k], [rn - 0.04, ys + 1.1 * k], [rn - 0.08, NECK - 0.08]], inset: 0, max: ys - 0.2,
    color: liquidColor, opacity: liquidOpacity, matOpts: { roughness: 0.1, clearcoat: 0.7 },
  });
  liquid.setFraction(0.75);
  g.add(wrapLabel({
    rTop: R + 0.02, rBot: R + 0.02, y0: ys / 4.2, y1: ys * 3.6 / 4.2, arc: 2.5, center: 0, order: 5,
    draw: (c, w, h) => bandLabel(c, w, h, { title, line, note, color, ink: '#151a22', lineColor: '#5b6575' }),
  }));
  const dropper = new THREE.Group();
  dropper.position.y = NECK;
  const collar = mesh(new THREE.CylinderGeometry(rn + 0.08, rn + 0.08, 0.84, 32), mat.charcoal);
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
  const api = {
    group: g, dropper, bulb, liquid, ml: DROPPER[ml] ? ml : 30, reagent, capacity: DROPPER[ml] ? ml : 30, height: NECK,
    dropML: 0.05,   // mL a squeeze lets fall: a glass dropper's drop, about 20 to the mL
    anchors: { tip: V3(0, -PIPE, 0), neck: V3(0, NECK, 0), top: V3(0, NECK, 0), floor: V3(0, 0.18, 0) },
    setSqueeze(a) { bulb.scale.set(1 + 0.15 * a, 1.6 - 0.45 * a, 1 + 0.15 * a); },
    setFill(f) { fluid.visible = f > 0.01; fluid.scale.y = Math.max(0.001, f * (PIPE - 0.6)); },
  };
  // a container, so drops take from its contents. setSqueeze stays a plain setter, not squeezable:
  // the drops verb squeezes the bulb, and a squash state replayed after it would undo the press
  return prop(api, [container({ capacity: api.capacity, liquid, clear: liquidColor })]);
}

/** Squeeze dropper bottle with a pointed nozzle, from BloodType: the antisera and the
 *  blood samples. 9.6 cm tall. color = cap and label band; title, sub, footer = the label;
 *  liquid.setFraction() sets the level. anchors.tip = the nozzle's point, where a drop forms.
 *  reagent: a REAGENTS key; the food colourings ('foodRed', ...) are this bottle. */
export function makeNozzleBottle(mat, opts = {}) { opts = withReagent(opts); return nozzleBottle(mat, opts.label == null ? opts : { ...opts, title: opts.label, sub: opts.sub ?? '', footer: '' }); }
function nozzleBottle(mat, { title = 'Anti-A', sub = 'Antiserum', footer = 'Typing reagent', color = '#2f6fe4', liquidColor = 0x2a66e0, liquidOpacity = 0.9, reagent = null } = {}) {
  const TIP = 8.6;
  const g = new THREE.Group();
  const body = mesh(new THREE.LatheGeometry([[0, 0.015], [1.35, 0.015], [1.55, 0.08], [1.62, 0.3], [1.62, 4.5], [1.56, 5.0], [1.3, 5.4], [0.92, 5.66], [0.8, 5.78], [0.8, 6.0], [0, 6.0]].map((p) => V2(p[0], p[1])), 56),
    mat.make.plastic({ opacity: 0.2, color: '#f4f7fb' }), { cast: false });
  body.renderOrder = 3;
  g.add(body);
  const wall = [[1.52, 0.1], [1.52, 4.4], [1.46, 4.9], [1.2, 5.3]];
  const liquid = makeLiquid(mat, g, {
    wall, inset: 0,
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
  return {
    group: g, liquid, collar, reagent, capacity: Math.round(wallML(wall)), radius: 1.7, height: TIP,
    anchors: { tip: V3(0, TIP, 0), top: V3(0, TIP, 0), floor: V3(0, 0.1, 0) },
  };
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

/** LDPE wash bottle with a bent delivery tube, ml 250 / 500 (default, 7.8 × 19 cm) / 1000. The sizes are
 *  one moulding family, so a size scales the whole bottle by the cube root of its volume (250 mL is
 *  6.2 cm across, 1000 mL 9.8). contents: a WASH_CONTENTS key (water, ethanol, acetone, isopropanol,
 *  methanol) sets cap and label colour. liquid on the body; setSqueeze(0..1) pinches the sides.
 *  anchors.spout = the delivery tip, pointing +z. setOpen(0..1) unscrews the cap, with its tubes,
 *  and lifts it clear; open reads it. */
export function makeWashBottle(mat, { ml = 500, contents = 'water', liquidColor = 0xcfe3f5, label, sub } = {}) {
  const C = { ...(WASH_CONTENTS[contents] ?? WASH_CONTENTS.water), ...named({ label, sub }, []) }, NECK = 17.4, CAP = 1.6;
  const s = [250, 500, 1000].includes(ml) ? Math.cbrt(ml / 500) : 1;
  const outer = new THREE.Group(), g = new THREE.Group(), body = new THREE.Group();
  g.scale.setScalar(s); outer.add(g);
  g.add(body);
  const shell = mesh(new THREE.LatheGeometry([[0.001, 0.015], [3.6, 0.015], [3.9, 0.35], [3.9, 14.2], [3.6, 15.6], [2.4, 16.7], [1.45, 17.0], [1.45, NECK]].map(([r, y]) => V2(r, y)), 56), ldpeShell(mat), { cast: false });
  shell.renderOrder = 3;
  body.add(shell);
  const liquid = makeLiquid(mat, body, {
    wall: [[3.78, 0.3], [3.78, 14.1], [3.48, 15.5], [2.3, 16.55], [1.32, 16.9]], inset: 0, scale: s,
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
  const head = new THREE.Group();   // the cap and everything fixed through it, unscrewed as one
  g.add(head);
  head.add(cap, boss);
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
  head.add(tube, nib, dip);
  const api = {
    group: outer, body, liquid, cap, ml: s === 1 ? 500 : ml, capacity: s === 1 ? 500 : ml, height: (NECK + CAP) * s,
    anchors: { spout: tip.clone().addScaledVector(dir, 0.7).multiplyScalar(s), top: V3(0, (NECK + CAP) * s, 0), floor: V3(0, 0.3 * s, 0) },
  };
  // setSqueeze(k) pinches the sides of the rigid body; setOpen(k): 0 screwed on, to 0.6 a turn and
  // a half, to 1 lifted 4 cm with the dip tube still in the neck
  return prop(api, [
    container({ capacity: api.capacity, liquid, clear: liquidColor }),
    pourable({ nozzle: api.anchors.spout }),
    squeezable({ apply: (k) => body.scale.set(1 - 0.16 * k, 1 - 0.02 * k, 1 + 0.05 * k) }),
    openable({ style: 'unscrew', apply: (k) => {
      const u = Math.min(1, k / 0.6), v = Math.max(0, (k - 0.6) / 0.4);
      head.rotation.y = u * Math.PI * 3;
      head.position.y = u * 0.4 + v * 4;
    } }),
  ]).setOpen(0);
}

const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const sp = (c, e) => Math.sign(c) * Math.abs(c) ** e;

/** Text on a flat of the nozzle cap: a small plane facing +y in the cap's frame. */
function capMark(mat, txt, w, d) {
  const c = makeCanvas(256, 160), x = c.getContext('2d');
  x.fillStyle = '#ffffff'; x.font = `800 ${txt.length > 4 ? 54 : 70}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(txt, 128, 84);
  const m = mesh(new THREE.PlaneGeometry(w, d), mat.make.standard({ map: canvasTex(c), transparent: true, depthWrite: false, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 }), { cast: false });
  m.rotation.x = -Math.PI / 2; m.renderOrder = 5; m.userData.noSketch = true;
  return m;
}

/** Spray bottle bodies: lathe profile [r, y] from the base edge to the neck, label band, floor. */
const SPRAY_BODIES = {
  500: {
    neck: 15.7, floor: 0.35,
    profile: [[4.3, 0.015], [4.72, 0.3], [4.88, 1.0], [4.92, 2.0], [4.85, 3.2], [4.62, 5.4], [4.3, 7.4], [3.7, 9.2], [3.0, 10.8], [2.3, 12.2], [1.85, 13.1], [1.68, 13.7], [1.65, 14.6], [1.5, 14.95], [1.35, 15.1]],
    label: { rTop: 4.72, rBot: 4.96, y0: 1.3, y1: 5.1, arc: 2.3 },
  },
  1000: {
    neck: 22.0, floor: 0.45,
    profile: [[4.1, 0.015], [4.45, 0.45], [4.45, 17.0], [4.1, 18.6], [2.6, 20.3], [1.45, 21.0], [1.35, 21.3]],
    label: { rTop: 4.48, rBot: 4.48, y0: 5.0, y1: 13.0, arc: 2.5 },
  },
};

/** Trigger spray bottle of 70% ethanol, clear PET on a threaded 28 mm neck. size 500: the teardrop
 *  500 mL, 24 cm; size 1000: the 32 oz household round, 30 cm. The sprayer is the same on both: a
 *  flat-topped shroud (`head` colour) with a wedge overhanging the back, a column over the pump
 *  barrel, and a square nozzle cap toward +z; closure, trigger and cap are `accent` (default: the
 *  label colour). The trigger is a broad lever pinned under the nose, sweeping down and forward with
 *  finger scallops on its front edge. setTrigger(0..1) pulls it about the pin; setNozzle('spray' |
 *  'stream' | 'off') turns the cap so that word is on top. anchors.nozzle = the orifice; liquid on the body. */
export function makeSprayBottle(mat, opts = {}) { return sprayBottle(mat, { ...opts, ...named(opts, []) }); }
function sprayBottle(mat, { size = 500, title = '70% ETHANOL', line = 'disinfectant · flammable', color = '#d62828', head = '#f2f1ec', accent = color, liquidColor = 0xeef5fb } = {}) {
  const B = SPRAY_BODIES[size] ?? SPRAY_BODIES[500], NECK = B.neck, g = new THREE.Group();
  const clear = mat.make.plastic({ color: '#e8f0f6', opacity: 0.24 });
  const shell = mesh(new THREE.LatheGeometry([[0.001, 0.015], ...B.profile, [1.35, NECK]].map(([r, y]) => V2(r, y)), 56), clear, { cast: false });
  shell.renderOrder = 3;
  g.add(shell);
  // liquid follows the wall 0.12 in, from the floor to where the neck closes in
  const wall = B.profile.filter(([, y]) => y > 0.2 && y < NECK - 0.6).map(([r, y]) => [r - 0.12, y]);
  const liquid = makeLiquid(mat, g, { wall: [[wall[0][0], B.floor], ...wall], inset: 0, color: liquidColor, opacity: 0.35, matOpts: { roughness: 0.08, clearcoat: 0.7 } });
  liquid.setFraction(0.7);
  g.add(wrapLabel({
    ...B.label, center: 0, order: 5,
    draw: (c, w, h) => bandLabel(c, w, h, { header: 'SPRAY · WIPE · AIR DRY', title, line, color, ink: '#141b26' }),
  }));
  // neck finish: a support ring under the closure, and the thread it screws onto
  const R0 = NECK - 0.8;
  const ring = mesh(new THREE.LatheGeometry([[1.34, R0], [1.62, R0 + 0.04], [1.66, R0 + 0.12], [1.62, R0 + 0.2], [1.34, R0 + 0.22]].map(([r, y]) => V2(r, y)), 48), clear, { cast: false });
  ring.renderOrder = 3;
  const helix = new THREE.CatmullRomCurve3(Array.from({ length: 49 }, (_, i) => { const a = (i / 48) * Math.PI * 2 * 1.6; return V3(1.37 * Math.cos(a), NECK - 0.42 + (i / 48) * 0.36, 1.37 * Math.sin(a)); }));
  const thread = mesh(new THREE.TubeGeometry(helix, 96, 0.05, 6), clear, { cast: false });
  thread.renderOrder = 3;
  g.add(ring, thread);

  const hm = mat.make.physical({ color: toLinear(head), roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.35, side: THREE.DoubleSide });
  const am = mat.make.physical({ color: toLinear(accent), roughness: 0.4, clearcoat: 0.3, clearcoatRoughness: 0.3, side: THREE.DoubleSide });
  // closure: one solid lathe seated on the neck ring, fine grip ribs pushed out of its skirt
  const C0 = NECK - 0.56, C1 = C0 + 2.06, RB = C1 - 0.42;
  const closure = new THREE.LatheGeometry([[1.42, C0], [1.72, C0], [1.8, C0 + 0.08], [1.8, C0 + 0.2], [1.8, RB], [1.8, RB + 0.1], [1.72, C1 - 0.2], [1.3, C1 - 0.06], [1.2, C1], [0.001, C1]].map(([r, y]) => V2(r, y)), 360);
  const cp = closure.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i), r = Math.hypot(x, z);
    if (y < C0 + 0.16 || y > RB + 0.04 || r < 1.7) continue;
    const k = 1 + (0.07 * smooth(-0.3, 0.45, Math.cos(Math.atan2(z, x) * 60))) / r;
    cp.setXYZ(i, x * k, y, z * k);
  }
  closure.computeVertexNormals();
  g.add(mesh(closure, am));
  // column: a flanged collar on the closure, up into the shroud
  const Y0 = C1;
  g.add(mesh(lathe([[0.001, Y0], [1.48, Y0], [1.5, Y0 + 0.08], [1.5, Y0 + 0.3], [1.42, Y0 + 0.38], [1.2, Y0 + 0.42], [1.15, Y0 + 3.4], [0.001, Y0 + 3.4]], 48), hm));

  // shroud: lofted superellipse sections back to front; flat top, a wedge overhanging the back,
  // the underside stepping up into a nose barrel at the front
  const ZB = -3.1, ZF = 5.6;
  const top = (z) => Y0 + 6.2 - 0.15 * smooth(3.2, ZF, z) - 1.35 * Math.max(0, (-1.1 - z) / 2.0) ** 1.6;
  const bot = (z) => Y0 + 2.9 + 1.55 * smooth(3.0, 5.3, z) + 1.35 * Math.max(0, (-0.9 - z) / 2.2);
  const half = (z) => 1.45 - 0.5 * smooth(1.6, 5.0, z) - 0.45 * smooth(-1.0, ZB, z);
  const shroud = mesh(weld(sheet(48, 96, (u, v, p) => {
    const z = ZB + v * (ZF - ZB), tb = Math.min(1, (z - ZB) / 0.7), tf = Math.min(1, (ZF - z) / 0.25);
    const k = Math.sqrt(1 - (1 - tb) ** 2) * (0.82 + 0.18 * Math.sqrt(1 - (1 - tf) ** 2));
    const a = u * Math.PI * 2, yt = top(z), yb = bot(z), mid = (yt + yb) / 2;
    p.set(half(z) * k * sp(Math.cos(a), 0.5), mid + ((yt - yb) / 2) * k * sp(Math.sin(a), 0.4), z);
  })), hm);
  g.add(shroud);
  // pump barrel under the shroud, between the column and the trigger
  const pump = mesh(lathe([[0.001, -2.7], [0.62, -2.7], [0.62, 0.9], [0.53, 1.05], [0.001, 1.05]], 32), hm);
  pump.rotation.x = Math.PI / 2; pump.position.set(0, Y0 + 2.5, 3.1);
  g.add(pump);

  // nozzle cap: a square knob with rounded flats, the orifice in a boss on its face
  const NY = (top(ZF) + bot(ZF)) / 2, S = 1.6, CD = 1.05;
  const nozzle = new THREE.Group(); nozzle.position.set(0, NY, ZF - 0.2); g.add(nozzle);
  const sq = new THREE.Shape(), q = S / 2 - 0.08, rr = 0.36;
  sq.moveTo(-q + rr, -q); sq.lineTo(q - rr, -q); sq.quadraticCurveTo(q, -q, q, -q + rr); sq.lineTo(q, q - rr); sq.quadraticCurveTo(q, q, q - rr, q);
  sq.lineTo(-q + rr, q); sq.quadraticCurveTo(-q, q, -q, q - rr); sq.lineTo(-q, -q + rr); sq.quadraticCurveTo(-q, -q, -q + rr, -q);
  const knob = mesh(new THREE.ExtrudeGeometry(sq, { depth: CD - 0.16, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 3, curveSegments: 6 }), am);
  knob.position.z = 0.08;
  const boss = mesh(new THREE.CylinderGeometry(0.32, 0.4, 0.16, 24), am);
  boss.rotation.x = Math.PI / 2; boss.position.z = CD + 0.07;
  const orifice = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 12), mat.charcoal, { cast: false });
  orifice.rotation.x = Math.PI / 2; orifice.position.z = CD + 0.155;
  nozzle.add(knob, boss, orifice);
  // flats, round from the top: SPRAY, OFF, STREAM, OFF
  ['SPRAY', 'OFF', 'STREAM', 'OFF'].forEach((txt, i) => {
    const f = new THREE.Group(); f.rotation.z = -i * Math.PI / 2; nozzle.add(f);
    const m = capMark(mat, txt, 1.1, 0.7); m.position.set(0, S / 2 + 0.003, CD / 2); f.add(m);
  });

  // trigger: a broad lever from its pin under the nose, down and forward to a toe that kicks out;
  // cheeks at the top straddle the nose, finger scallops run down the front edge
  const PZ = 4.6, PY = Y0 + 4.5;
  const trigger = new THREE.Group(); trigger.position.set(0, PY, PZ); g.add(trigger);
  const path = new THREE.CatmullRomCurve3([V3(0, 0.65, -0.3), V3(0, -0.35, 0.13), V3(0, -2.0, 0.75), V3(0, -3.75, 1.8), V3(0, -5.05, 3.0), V3(0, -5.6, 3.65)]);
  const L = path.getLength(), T = V3(), N = V3(), cheek = half(PZ) + 0.07;
  const lever = mesh(weld(sheet(36, 120, (u, v, p) => {
    path.getPointAt(v, p); path.getTangentAt(v, T); N.set(0, -T.z, T.y); if (N.z < 0) N.negate();
    const a = u * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
    const e0 = v < 0.04 ? Math.sqrt(1 - ((0.04 - v) / 0.04) ** 2) : 1, e1 = v > 0.95 ? Math.sqrt(Math.max(0, 1 - ((v - 0.95) / 0.05) ** 2)) : 1;
    const end = e0 * e1;
    const w = (0.6 + (cheek - 0.6) * (1 - smooth(0.12, 0.26, v)) - 0.12 * v) * end;
    const d = (0.88 - 0.42 * v) * end;
    const s = (v - 0.3) / 0.58;  // four finger scallops on the front edge
    const rib = s > 0 && s < 1 ? 0.16 * Math.sin(Math.PI * ((s * 4) % 1)) ** 1.5 * Math.sin(Math.PI * s) ** 0.3 : 0;
    p.x += w * sp(ca, 0.45);
    p.addScaledVector(N, (d + (sa > 0 ? rib : 0)) * sp(sa, 0.7));
  })), am);
  trigger.add(lever);
  const pin = mesh(new THREE.CylinderGeometry(0.17, 0.17, 2 * cheek + 0.06, 20), hm);
  pin.rotation.z = Math.PI / 2; pin.position.set(0, PY, PZ);
  g.add(pin);

  // dip tube: through the closure to the floor
  const dip = mesh(new THREE.CylinderGeometry(0.2, 0.2, C1 - 0.6, 10), mat.make.plastic({ opacity: 0.5 }), { cast: false });
  dip.position.y = (C1 + 0.6) / 2; dip.renderOrder = 3;
  g.add(dip);
  const MODES = ['spray', 'off', 'stream'];
  return {
    group: g, liquid, trigger, nozzleCap: nozzle, capacity: SPRAY_BODIES[size] ? size : 500, height: NECK,
    anchors: { nozzle: V3(0, NY, ZF - 0.2 + CD + 0.16), top: V3(0, top(1), 0), floor: V3(0, 0.35, 0) },
    setTrigger(k) { trigger.rotation.x = 0.22 * Math.max(0, Math.min(1, k)); },
    setNozzle(mode) { nozzle.rotation.z = Math.max(0, MODES.indexOf(mode)) * Math.PI / 2; },
  };
}
