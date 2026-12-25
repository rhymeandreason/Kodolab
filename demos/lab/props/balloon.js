/* A balloon that catches the gas a container gives off, and the plastic drink bottle it is stretched
 * over in the class yeast experiment.
 *
 *   const b = makeDrinkBottle(mat, { capacity: 500, label: 'glucose' });   // 250 / 500 / 1000, capless
 *   const p = makeBalloon(mat, { size: 12, color: '#e4574d' });            // 9 or 12 inch latex
 *   p.set({ fitted: 1, rim: b.outerRadius, gas: 230 });                    // on that mouth, 230 mL in it
 *   p.measures.width                                                       // cm across, for a ruler
 *
 * The balloon's origin is the centre of the mouth it is stretched over: its body stands up +y and its
 * sleeve hangs below. Off a mouth it is flat, its thin way along x; the catalog's `rest` lies it on the
 * bench. verbs.js fit carries it over, spec.js sets fitted and rim from that act and gas from what the
 * container's rules have given off since (rules.js caught), so nothing here is typed. balloon-shape.js
 * turns mL into the shape.
 *
 * The bottle is v2 (container, pours from its neck, takes a label) and shows froth as the test tube does.
 * Origins: the bottle's, the centre of its base. */
import * as THREE from 'three';
import { V3, clamp, lerp, smooth } from '../core/math.js';
import { mesh, lathe, wrapLabel } from '../core/geometry.js';
import { markerTape } from '../core/labels.js';
import { makeLiquid } from '../core/liquid.js';
import { toLinear } from '../materials.js';
import { liquidML } from '../substances.js';
import { live, paint, sheet } from './shapes.js';
import { prop, container, pourable, labelled, catchesGas } from './behaviours.js';
import { standingFoam, wallML } from './glassware.js';
import { BALLOONS, WIDEST, profileAt, shapeOf } from './balloon-shape.js';

/* ----- balloon ----- */

const SLEEVE = 1.4;   // cm of neck pulled down over a mouth
const STEM = 1.9;     // from the mouth up to where the body starts
const SKIN = 0.1;     // clearance and latex over the mouth's outside
// the rolled lip, [out from the sleeve, up from its end], then rows up the sleeve and stem
const LIP = [[0.0, 0.05], [0.07, 0], [0.13, 0.05], [0.13, 0.13], [0.07, 0.19], [0.01, 0.22]];
const NU = 64, STEMS = 14, BODY = 44, NV = LIP.length - 1 + STEMS + BODY;

/** Latex balloon, size 9 or 12 (inches it is made to be blown to). color: a picked hex. */
export function makeBalloon(mat, { size = 12, color = '#e4574d' } = {}) {
  if (!BALLOONS[size]) size = 12;
  const B = BALLOONS[size], g = new THREE.Group();
  const deep = new THREE.Color(toLinear(color)), thin = deep.clone().lerp(new THREE.Color(0xffffff), 0.22);
  const skin = live(mat.make.physical({ color: deep.getHex(), roughness: 0.42, clearcoat: 0.45, clearcoatRoughness: 0.25, side: THREE.DoubleSide }));
  const geo = sheet(NU, NV, (u, v, p) => p.set(0, v, 0));
  const body = mesh(geo, skin);
  g.add(body);

  /** What is drawn at a state: the body's shape, how far the neck is stretched open, and how a limp one leans. */
  const look = (s) => {
    const S = shapeOf(size, s.gas), on = smooth(clamp((s.fitted || 0) / 0.5));   // the neck is open before it goes over
    const limp = on * (1 - S.fill);
    return { ...S, on, H: S.L * (1 - 0.22 * limp), lean: 2.4 * limp, open: Math.max(B.neck, (s.rim || 0) + SKIN) };
  };
  const wide = (s) => { const k = look(s); return { k, x: k.lean * WIDEST * WIDEST, y: STEM + WIDEST * k.H }; };

  const draw = (s) => {
    const k = look(s), P = geo.attributes.position, sleeve = lerp(B.neck, k.open, k.on), valley = lerp(0.3, 1, k.fill);
    for (let j = 0, n = 0; j <= NV; j++) {
      let y, rho, v = 0;   // v: the share of the way up the body
      if (j < LIP.length) { rho = sleeve + LIP[j][0]; y = -SLEEVE + LIP[j][1]; }
      else if (j < LIP.length + STEMS) {
        y = lerp(-SLEEVE + 0.3, STEM, (j - LIP.length) / STEMS);
        rho = lerp(sleeve, B.neck, smooth(clamp((y - 0.05) / (STEM - 0.35))));
      } else {
        v = Math.sin((Math.PI / 2) * ((j - LIP.length - STEMS + 1) / BODY));   // rows close up at the crown
        if (j === NV) v = 1;
        y = STEM + v * k.H;
        rho = profileAt(v, k.r, B.neck);
      }
      const w = smooth(clamp(v / 0.4));   // folds deepen away from the neck, which the mouth holds round
      for (let i = 0; i <= NU; i++, n++) {
        const a = (i / NU) * Math.PI * 2, c = Math.cos(a), d = Math.sin(a);
        const fold = lerp(1, (k.half / k.r) * lerp(valley, 1, Math.abs(Math.cos(2 * a)) ** 1.6), w);
        const x = rho * fold * c + k.lean * v * v, z = rho * fold * d;
        // off a mouth it lies flat, its perimeter kept
        P.setXYZ(n, lerp(0.09 * c * Math.min(1, rho / 0.3), x, k.on), y, lerp((rho * Math.PI) / 2 * d, z, k.on));
      }
    }
    P.needsUpdate = true;
    geo.computeVertexNormals();
    const N = geo.attributes.normal, m = V3();
    for (let j = 0; j <= NV; j++) {   // one normal where the sheet meets itself
      const a = j * (NU + 1), b = a + NU;
      m.set(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize();
      N.setXYZ(a, m.x, m.y, m.z); N.setXYZ(b, m.x, m.y, m.z);
    }
    const crown = NV * (NU + 1);
    m.set(0, 0, 0);
    for (let i = 0; i < NU; i++) m.add(V3(N.getX(crown - NU - 1 + i), N.getY(crown - NU - 1 + i), N.getZ(crown - NU - 1 + i)));
    m.normalize();   // the crown's from the ring below it, so it faces the way the rest of the sheet does
    for (let i = 0; i <= NU; i++) N.setXYZ(crown + i, m.x, m.y, m.z);
    geo.computeBoundingBox(); geo.computeBoundingSphere();
    const stretch = clamp((k.r - B.r0) / (B.max * 0.5 - B.r0));   // latex pales as it thins
    paint(g, skin, (x) => x.color.copy(deep).lerp(thin, stretch));
    api.anchors.center.set(k.lean * WIDEST * WIDEST, STEM + WIDEST * k.H, 0);
    api.anchors.end.set(k.lean, STEM + k.H, 0);
  };

  const api = {
    group: g, size, mass: B.g,
    /** What verbs.js fit stretches over a mouth: the outer radii (cm) it grips, and how far down it goes. */
    stretches: { kind: 'balloon', min: B.neck * 0.9, max: B.grip, sleeve: SLEEVE },
    anchors: { center: V3(), end: V3() },
    measures: {
      width: {
        is: 'the width of the balloon, straight across its widest part', axis: [1, 0, 0], face: [0, 0, 1], level: true,
        at: (s) => { const { k, x, y } = wide(s); return [x - k.half, y, 0]; },
        value: (s) => shapeOf(size, s.gas).width,
      },
    },
  };
  return prop(api, [catchesGas({ mass: B.g, apply: draw })]).set({ gas: 0 });
}

/* ----- drink bottle ----- */

// PET drink bottles on the 28 mm neck: body radius, where the straight side ends, where the shoulder
// meets the neck, and rim height, cm
const DRINK = { 250: [2.85, 8.1, 11.4, 13.3], 500: [3.25, 13.3, 17.7, 19.7], 1000: [4.05, 16.8, 22.4, 24.5] };
const NECK = 1.25, WALL = 0.03;

/** Clear plastic drink bottle, capacity 250 / 500 / 1000 mL, its cap off: ribbed side, 28 mm neck with
 *  its thread and carry ring. label is written on tape round it. */
export function makeDrinkBottle(mat, { capacity: cap = 500, label } = {}) {
  if (!DRINK[cap]) cap = 500;
  const [R, ys, yn, H] = DRINK[cap], g = new THREE.Group(), y0 = 0.015;
  const ribs = ys - 4.6 > 3 ? 4 : 2, r0 = 1.5, step = 0.95;   // grooves low on the side, clear of the tape
  const side = [];
  for (let i = 0; i < ribs; i++) { const y = r0 + i * step; side.push([R, y], [R - 0.05, y + 0.16], [R - 0.13, y + 0.3], [R - 0.05, y + 0.44], [R, y + 0.6]); }
  const shoulder = [];
  for (let i = 0; i <= 14; i++) { const q = i / 14; shoulder.push([lerp(R, NECK, smooth(q) * 0.55 + (1 - Math.sqrt(1 - q * q)) * 0.45), lerp(ys, yn, q)]); }
  const up = [[R - 0.75, y0], [R - 0.3, 0.14], [R - 0.06, 0.5], [R, 1.0], ...side, ...shoulder, [NECK, H - 0.05]];
  const inner = [[R - 0.8, 0.1], ...up.slice(1, -1).map(([r, y]) => [r - WALL * 1.5, Math.max(0.1, y)]), [NECK - 0.16, H - 0.1]];
  const thread = [];
  for (const y of [H - 1.0, H - 0.65, H - 0.3]) thread.push([NECK, y - 0.1], [NECK + 0.1, y - 0.03], [NECK + 0.1, y + 0.03], [NECK, y + 0.1]);
  const ring = [[NECK, yn + 0.35], [NECK + 0.35, yn + 0.4], [NECK + 0.35, yn + 0.52], [NECK, yn + 0.57]];
  const shell = mesh(lathe([[0.001, 0.35], [R - 1.5, 0.2], ...up.slice(0, -1), ...ring, ...thread, [NECK, H - 0.05], [NECK - 0.05, H], [NECK - 0.14, H], [NECK - 0.17, H - 0.1]], 72), mat.widePlastic, { cast: false });
  shell.renderOrder = 3;
  g.add(shell);
  for (const [r, y, t] of [[NECK - 0.08, H, 0.05], [NECK + 0.33, yn + 0.46, 0.05], [R - 0.5, 0.1, 0.06]]) {   // the denser rim, carry ring and foot
    const m = mesh(new THREE.TorusGeometry(r, t, 8, 64), mat.glassEdge, { cast: false });
    m.rotation.x = Math.PI / 2; m.position.y = y; m.renderOrder = 4;
    g.add(m);
  }
  const addLayer = (color, opacity = 0.6) => makeLiquid(mat, g, { wall: inner, inset: 0, color, opacity, edge: true, matOpts: { roughness: 0.1, clearcoat: 0.6 } });
  const foam = standingFoam(addLayer);

  const lh = 1.7, y1 = ys - 0.35;
  const tape = (text, ink) => wrapLabel({ rTop: R + 0.02, rBot: R + 0.02, y0: y1 - lh, y1, arc: 2.3, order: 6, w: 768, draw: (c, w, h) => markerTape(c, w, h, text, ink ? { ink } : {}) });
  const tape0 = label ? tape(label) : null;
  if (tape0) g.add(tape0);
  const floor = 0.1, beside = -(R + 0.05);
  const api = {
    group: g, capacity: cap, radius: NECK - 0.17, outerRadius: NECK + 0.1, height: H, wall: WALL, profile: inner, brim: Math.round(wallML(inner)),
    anchors: { top: V3(0, H, 0), neck: V3(0, H, 0), floor: V3(0, floor, 0) },
    measures: {
      liquid: { is: 'the height of the liquid, from the inside of its floor', axis: [0, 1, 0], face: [0, 0, 1], at: () => [beside, floor, 0], value: (s) => foam.levelOf(liquidML(s.contents)) },
      foam: {
        is: 'the height of the foam, from the surface of the liquid', axis: [0, 1, 0], face: [0, 0, 1],
        at: (s) => [beside, floor + foam.levelOf(liquidML(s.contents)), 0],
        value: (s) => { const L = liquidML(s.contents); return foam.levelOf(L + Math.max(0, s.froth || 0)) - foam.levelOf(L); },
      },
    },
  };
  return prop(api, [
    container({ capacity: cap, layer: (opacity) => addLayer(0xffffff, Math.min(opacity, 0.6)), depth: R * 2, clear: 0x5aa9e6 }),
    pourable({ neck: api.anchors.neck }),
    labelled({ draw: tape, at: V3(0, y1 - lh / 2, R + 0.02), group: g, text: label || '', mesh: tape0 }),
  ], { state: { froth: 0 }, keys: ['contents', 'froth'], react: foam.react });
}
