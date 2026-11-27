/* Drawing up and testing liquids by hand: pipette pump, graduated plastic transfer pipette,
 * litmus paper in its vial and a single strip.
 *
 *   const pp = makePipettePump(mat, { size: 10 });  pp.setWheel(0.6);  pp.setRelease(1);
 *   const tp = makeTransferPipette(mat);  tp.setVolume(0.75);  tp.setSqueeze(1);
 *   const v = makeLitmusVial(mat, { color: 'red' });  v.setOpen(1);
 *   const s = makeLitmusStrip(mat, { color: 'red' });  s.setWet(1);           // red turns blue (base)
 *   s.setWet(1, 'acid');                                                      // red stays red, wet
 *
 * Origins: centre of the base, except the transfer pipette's (its tip, bulb up +y) and the pipette
 * pump's, which stands on its chuck: the mouth a pipette's top end goes into. */
import * as THREE from 'three';
import { V3, clamp, ph } from '../core/math.js';
import { FONT } from '../core/canvas.js';
import { mesh, rbox, lathe, wrapLabel } from '../core/geometry.js';
import { bandLabel } from '../core/labels.js';
import { makeLiquid } from '../core/liquid.js';
import { toLinear } from '../materials.js';
import { live, paint, merge } from './shapes.js';

/** A cylinder with fine ribs round it, axis y. */
function ribbed(r, h, n = 28, rib = 0.06) {
  const parts = [new THREE.CylinderGeometry(r, r, h, 40)];
  for (let i = 0; i < n; i++) { const b = new THREE.BoxGeometry(rib, h * 0.92, rib); b.translate(r, 0, 0); b.rotateY((i / n) * 2 * Math.PI); parts.push(b); }
  return merge(parts);
}

const PUMPS = {
  2: { color: '#4a8fd6', r: 0.95, top: 12.5, chuck: 0.62, wheel: 1.05, travel: 3 },
  10: { color: '#5fb37a', r: 1.25, top: 15, chuck: 0.8, wheel: 1.25, travel: 5 },
  25: { color: '#e06a6a', r: 1.5, top: 17, chuck: 0.95, wheel: 1.4, travel: 6 },
};

/** Pipette pump (thumbwheel type) for 2 mL (blue), 10 mL (green, default) or 25 mL (red)
 *  pipettes, coloured by size as the real ones are: a clear silicone chuck the pipette pushes into,
 *  a tapered nose, the barrel, a fork at the top holding the ribbed thumbwheel, the rack rod rising
 *  out of the post behind it, and the release lever down the front.
 *  setWheel(0..1)    turns the wheel up to two turns and lifts the rack rod (draws liquid up)
 *  setRelease(0..1)  presses the lever flat against the barrel (lets the liquid out)
 *  anchors           tip (the chuck mouth, origin: a pipette's top end goes here), top (rod top), lever */
export function makePipettePump(mat, { size = 10, color } = {}) {
  const P = PUMPS[size] || PUMPS[10], g = new THREE.Group(), R = P.r, T = P.top, C = P.chuck;
  const body = mat.make.physical({ color: toLinear(color || P.color), roughness: 0.36, clearcoat: 0.35, clearcoatRoughness: 0.35 });
  const silicone = mat.make.physical({ color: toLinear('#dfe7ea'), roughness: 0.45, transparent: true, opacity: 0.82, side: THREE.DoubleSide });
  const chuck = mesh(lathe([[C - 0.3, 1.6], [C - 0.3, 0.015], [C - 0.04, 0.015], [C + 0.05, 0.2], [C, 0.6], [C - 0.02, 3.2], [C + 0.06, 3.6], [0.001, 3.6]], 40), silicone);
  chuck.renderOrder = 3;
  const nose = mesh(lathe([[C + 0.04, 3.3], [C + 0.14, 3.32], [C + 0.22, 3.9], [R - 0.05, 4.9], [R, 5.15], [0.001, 5.15]], 44), body);
  const barrel = mesh(lathe([[R, 5.1], [R, T - 0.1], [R - 0.08, T], [0.001, T]], 48), body);
  const dark = mat.make.solid(toLinear('#2e353d'), 0.45);
  const base = mesh(lathe([[0.001, T - 0.05], [R + 0.08, T - 0.05], [R + 0.12, T + 0.05], [R + 0.08, T + 0.4], [0.001, T + 0.42]], 48), body);
  g.add(chuck, nose, barrel, base);
  g.add(wrapLabel({
    rTop: R + 0.01, rBot: R + 0.01, y0: 6.0, y1: T - 3.2, arc: 1.4, center: 0.7, w: 256, order: 5,
    draw: (x, w, h) => {
      x.clearRect(0, 0, w, h); x.fillStyle = '#f7fbff'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.save(); x.translate(w / 2, h / 2); x.rotate(-Math.PI / 2);
      x.font = `800 ${Math.round(w * 0.36)}px ${FONT}`; x.fillText(`${size in PUMPS ? size : 10} ml`, 0, 0);
      x.restore();
    },
  }));

  // fork, wheel, post and rod
  const WR = P.wheel, WY = T + 0.42 + WR - 0.15, WT = 0.7;
  for (const sx of [-1, 1]) {
    const cheek = mesh(rbox(0.38, WR * 1.5, 2.6, 0.18), body); cheek.position.set(sx * (WT / 2 + 0.22), T + 0.38, -0.55); g.add(cheek);
    const boss = mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.12, 16), dark); boss.rotation.z = Math.PI / 2; boss.position.set(sx * (WT / 2 + 0.47), WY, 0); g.add(boss);
  }
  const wheel = mesh(ribbed(WR, WT, 36, 0.09), mat.make.solid(toLinear('#3c4550'), 0.55));
  wheel.rotation.z = Math.PI / 2; wheel.position.set(0, WY, 0);
  const wg = new THREE.Group(); wg.position.set(0, WY, 0); g.add(wg); wheel.position.set(0, 0, 0); wg.add(wheel);
  const PZ = -1.6 - 0.1 * (R - 1);
  const post = mesh(lathe([[0.001, T + 0.3], [0.42, T + 0.3], [0.42, T + 2.4], [0.36, T + 2.5], [0.001, T + 2.5]], 24), body); post.position.z = PZ;
  const rod = mesh(new THREE.CylinderGeometry(0.2, 0.2, 7, 16), mat.make.solid(toLinear('#f1f3f5'), 0.35)); rod.position.set(0, T - 0.7, PZ);
  const rodCap = mesh(new THREE.SphereGeometry(0.22, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat.make.solid(toLinear('#f1f3f5'), 0.35)); rodCap.position.set(0, T + 2.8, PZ);
  g.add(post, rod, rodCap);

  // release lever: hinged at its top, hangs down the front of the barrel
  const lp = new THREE.Group(); lp.position.set(0, T - 0.6, R + 0.06); g.add(lp);
  const hinge = mesh(rbox(1.0, 0.5, 0.5, 0.15), body); hinge.position.set(0, -0.25, -0.12);
  const lever = mesh(rbox(0.85, 3.4, 0.28, 0.13), mat.make.solid(toLinear('#f1f3f5'), 0.4)); lever.position.set(0, -3.6, 0.1);
  lp.add(hinge, lever);

  const api = {
    group: g, wheel: wg, lever: lp, wheelK: 0, release: 0,
    anchors: { tip: V3(0, 0, 0), top: V3(0, T + 2.8, PZ), lever: V3(0, T - 3.2, R + 0.4) },
    setWheel(k) {
      this.wheelK = clamp(k); wg.rotation.x = -this.wheelK * 4 * Math.PI;
      const dy = P.travel * this.wheelK;
      rod.position.y = T - 0.7 + dy; rodCap.position.y = T + 2.8 + dy; this.anchors.top.y = T + 2.8 + dy;
      return this;
    },
    setRelease(k) { this.release = clamp(k); lp.rotation.x = -0.13 * (1 - this.release); return this; },
  };
  api.setWheel(0); api.setRelease(0);
  return api;
}

/* Samco graduated transfer pipettes (Thermo Scientific): 222 large bulb, 15.5 cm, stem 4.6 mm OD,
 * bulb draw 3.5 mL; 212 small bulb, 14.0 cm, stem 4.7 mm OD, bulb draw 2.1 mL. Both marked 0.25 to
 * 1 mL in 0.25 on the stem. The bulb is sized so stem plus bulb holds the listed total (5.8, 3.9 mL). */
const TRANSFER = {
  large: { stem: 11.3, so: 0.23, tip: 0.1, bulb: 0.8, blen: 3.9, draw: 3.5, name: '3.5 mL' },
  small: { stem: 10.5, so: 0.235, tip: 0.1, bulb: 0.68, blen: 3.2, draw: 2.1, name: '2 mL' },
};
const T_MARKS = [0.25, 0.5, 0.75, 1];

/** Graduated transfer pipette, polyethylene, after the Samco ones: size 'large' (default, 15.5 cm,
 *  3.5 mL bulb draw) or 'small' (14 cm, 2.1 mL). One moulded piece: a long stem tapering to the tip,
 *  raised rings at 0.25, 0.5, 0.75 and 1 mL with their numbers, and the bulb. Origin at the tip, bulb up +y.
 *  setVolume(mL)    liquid drawn up from the tip, to the bulb draw (capacity); liquid is core/liquid.js
 *  setColor(c)      the liquid's colour
 *  setSqueeze(0..1) dents the bulb between finger and thumb
 *  anchors          tip, end (bulb top) */
export function makeTransferPipette(mat, { size = 'large', color = toLinear('#4f9fd8') } = {}) {
  const P = TRANSFER[size] || TRANSFER.large, g = new THREE.Group(), S = P.stem, so = P.so, B = P.bulb, BL = P.blen, W = 0.04;
  const stemOut = [[P.tip, 0], [P.tip + 0.02, 0.3], [so * 0.65, 1.2], [so, 2.4], [so, S], [so + 0.03, S + 0.3]];
  const bulbOut = [[so + 0.03, 0], [B * 0.72, 0.4], [B * 0.95, 1.0], [B, BL * 0.5], [B * 0.95, BL * 0.78], [B * 0.68, BL * 0.93], [B * 0.32, BL * 0.99], [0.001, BL]];
  const pe = mat.make.plastic({ color: '#e9eff3', opacity: 0.2, roughness: 0.3 });
  const stem = mesh(lathe(stemOut, 32), pe, { cast: false }); stem.renderOrder = 3;
  const bulbGeo = lathe(bulbOut, 40), bulb = mesh(bulbGeo, pe, { cast: false });
  bulb.position.y = S + 0.3; bulb.renderOrder = 3;
  g.add(stem, bulb);
  const base = bulbGeo.attributes.position.array.slice();

  const wall = [...stemOut, ...bulbOut.slice(1, -2).map(([r, y]) => [r, S + 0.3 + y])].map(([r, y]) => [Math.max(0.03, r - W), Math.max(0.02, y)]);
  const liquid = makeLiquid(mat, g, { wall, inset: 0, color, opacity: 0.75 });

  // raised rings at each mark and embossed numbers beside them; heights from the wall's volume
  const ring = mat.make.plastic({ color: '#dfe6ea', opacity: 0.7, roughness: 0.3 });
  const yAt = (v) => liquid.floor + liquid.levelAt(v);
  T_MARKS.forEach((v) => {
    const major = v === 0.5 || v === 1, arc = major ? 1.5 : 1.0;
    const t = mesh(new THREE.TorusGeometry(so + 0.004, 0.016, 4, 18, arc), ring, { cast: false });
    t.rotation.set(Math.PI / 2, 0, Math.PI / 2 - arc / 2); t.position.y = yAt(v); t.renderOrder = 4; g.add(t);
  });
  const ly0 = yAt(T_MARKS[0]) - 0.6, ly1 = yAt(1) + 1.2;
  g.add(wrapLabel({
    rTop: so + 0.012, rBot: so + 0.012, y0: ly0, y1: ly1, arc: 2.2, center: 1.35, w: 128, order: 5,
    draw: (x, w, h) => {
      x.clearRect(0, 0, w, h); x.fillStyle = 'rgba(84,98,112,0.9)'; x.textAlign = 'left'; x.textBaseline = 'middle';
      x.font = `800 ${Math.round(w * 0.5)}px ${FONT}`;
      const py = (y) => ((ly1 - y) / (ly1 - ly0)) * h;
      T_MARKS.forEach((v) => x.fillText(v < 1 ? String(v).replace(/^0/, '') : String(v), 8, py(yAt(v))));
      x.font = `700 ${Math.round(w * 0.3)}px ${FONT}`; x.fillText('mL', 8, py(ly1 - 0.45));
    },
  }));

  const pos = bulbGeo.attributes.position;
  const api = {
    group: g, liquid, bulb, squeeze: 0, capacity: P.draw,
    get max() { return this.capacity; }, // alias, removed after migration
    anchors: { tip: V3(0, 0, 0), end: V3(0, S + 0.3 + BL, 0) },
    setVolume(mL) { liquid.setVolume(clamp(mL, 0, P.draw)); return this; },
    setColor(c) { liquid.setColor(c); return this; },
    setSqueeze(k) {
      this.squeeze = clamp(k);
      for (let i = 0; i < pos.count; i++) {
        const y = base[i * 3 + 1], w = Math.pow(Math.max(0, Math.sin(Math.PI * clamp((y - 0.3) / (BL - 0.5)))), 1.5) * this.squeeze;
        pos.setXYZ(i, base[i * 3] * (1 - 0.58 * w), y, base[i * 3 + 2] * (1 + 0.14 * w));
      }
      pos.needsUpdate = true; bulbGeo.computeVertexNormals();
      return this;
    },
  };
  return api;
}

const LITMUS = { red: '#d9647d', blue: '#5d77cc' };
const LITMUS_WET = { red: '#b8435f', blue: '#3f57ae' };

/** Vial of litmus paper, 100 strips, 2.6 × 7.6 cm: a clear plastic vial with a screw neck, the
 *  bundle of strips inside, a reagent label, a ribbed screw cap. color 'red' (default) or 'blue'
 *  sets the paper and the cap.
 *  setOpen(0..1)  0 screwed on … 1 lifted off and set upside down beside the vial (+x); open reads it
 *  capacity       mL inside the vial; height, the rim
 *  anchors        top (the opening), floor */
export function makeLitmusVial(mat, { color = 'red' } = {}) {
  const c = LITMUS[color] ? color : 'red', g = new THREE.Group(), R = 1.25, NECK = 6.1, TOP = 6.95;
  const vial = mesh(lathe([[0.001, 0.015], [R - 0.06, 0.015], [R, 0.09], [R, NECK - 0.1], [R - 0.07, NECK], [R - 0.07, TOP], [R - 0.17, TOP], [R - 0.17, 0.27], [0.001, 0.27]], 48), mat.make.plastic({ opacity: 0.26 }), { cast: false });
  vial.renderOrder = 3;
  g.add(vial);
  const thread = new THREE.CatmullRomCurve3(Array.from({ length: 49 }, (_, i) => { const a = (i / 48) * Math.PI * 2 * 1.7; return V3((R - 0.04) * Math.cos(a), NECK + 0.15 + (i / 48) * 0.55, (R - 0.04) * Math.sin(a)); }));
  const th = mesh(new THREE.TubeGeometry(thread, 96, 0.04, 6), mat.make.plastic({ opacity: 0.4 }), { cast: false }); th.renderOrder = 3; g.add(th);

  // the strip bundle: 26 strips 6 mm wide standing on the floor, slightly fanned
  const parts = [];
  for (let i = 0; i < 26; i++) {
    const b = new THREE.BoxGeometry(0.6, 6.5, 0.012), a = i * 2.39996, d = 0.5 * Math.sqrt((i + 0.5) / 26);
    b.rotateY(i * 0.7); b.rotateZ(0.05 * Math.sin(i * 1.7)); b.rotateX(0.05 * Math.cos(i * 2.3));
    b.translate(Math.cos(a) * d, 0.29 + 3.25, Math.sin(a) * d); parts.push(b);
  }
  const strips = mesh(merge(parts), mat.make.solid(toLinear(LITMUS[c]), 0.92));
  g.add(strips);
  const ink = c === 'red' ? '#c0334f' : '#3456b8';
  g.add(wrapLabel({
    rTop: R + 0.012, rBot: R + 0.012, y0: 0.8, y1: 5.4, arc: 2.3, center: 0.3, order: 5,
    draw: (x, w, h) => bandLabel(x, w, h, { header: '100 STRIPS', title: ['LITMUS', 'PAPER'], line: c === 'red' ? 'RED · turns blue in base' : 'BLUE · turns red in acid', color: ink }),
  }));

  const capM = mat.make.physical({ color: toLinear(LITMUS_WET[c]), roughness: 0.4, clearcoat: 0.3, clearcoatRoughness: 0.35 });
  const cap = new THREE.Group(), CH = 1.3;
  const shell = mesh(lathe([[R - 0.02, 0], [R + 0.12, 0], [R + 0.14, 0.06], [R + 0.14, CH - 0.15], [R + 0.05, CH], [0.001, CH]], 48), capM);
  const ribs = mesh(ribbed(R + 0.13, CH - 0.35, 40, 0.06), capM); ribs.position.y = (CH - 0.35) / 2 + 0.08;
  const inside = mesh(new THREE.CircleGeometry(R - 0.02, 32), mat.make.solid(toLinear('#f2f1ec'), 0.7)); inside.rotation.x = Math.PI / 2; inside.position.y = 0.95;
  cap.add(shell, ribs, inside);
  g.add(cap);
  const up = V3(0, NECK - 0.05, 0), lifted = V3(0, TOP + 1.6, 0), down = V3(R + 2.3, CH + 0.02, 0);
  const api = {
    group: g, cap, strips, open: 0, capacity: Math.round(Math.PI * (R - 0.17) ** 2 * (TOP - 0.27)), height: TOP,
    anchors: { top: V3(0, TOP, 0), floor: V3(0, 0.27, 0) },
    setOpen(k) {
      this.open = clamp(k);
      const a = ph(this.open, 0, 0.35), b = ph(this.open, 0.35, 1);
      cap.position.copy(up).lerp(lifted, a).lerp(down, b);
      cap.position.y += Math.sin(Math.PI * b) * 1.2;
      cap.rotation.z = -Math.PI * b; cap.rotation.y = this.open * 4;
      return this;
    },
    setCap(k) { return this.setOpen(k); }, // alias, removed after migration
  };
  api.setOpen(0);
  return api;
}

/** One litmus strip, 7 × 0.6 cm, lying flat along x; color 'red' (default) or 'blue'.
 *  setWet(0..1, into)   wets the dipped end (the 2.4 cm toward +x) and turns it: red paper turns
 *                       blue in 'base' (its default), blue paper red in 'acid' (its default); in
 *                       anything else it only darkens with water
 *  anchors              tip (the dipped end), end (the dry end you hold) */
export function makeLitmusStrip(mat, { color = 'red' } = {}) {
  const c = LITMUS[color] ? color : 'red', g = new THREE.Group(), L = 7, DIP = 2.4, W = 0.6;
  const dry = mesh(new THREE.BoxGeometry(L - DIP, 0.025, W), mat.make.solid(toLinear(LITMUS[c]), 0.92));
  dry.position.set(-DIP / 2, 0.03, 0);
  const endM = live(mat.make.solid(toLinear(LITMUS[c]), 0.92));
  const end = mesh(new THREE.BoxGeometry(DIP, 0.03, W), endM); end.position.set((L - DIP) / 2, 0.03, 0);
  g.add(dry, end);
  const from = new THREE.Color(toLinear(LITMUS[c])), flip = new THREE.Color(toLinear(c === 'red' ? LITMUS_WET.blue : LITMUS_WET.red)), wet = new THREE.Color(toLinear(LITMUS_WET[c]));
  const api = {
    group: g, wet: 0, into: c === 'red' ? 'base' : 'acid',
    anchors: { tip: V3(L / 2, 0.05, 0), end: V3(-L / 2, 0.05, 0) },
    setWet(k, into = c === 'red' ? 'base' : 'acid') {
      this.wet = clamp(k); this.into = into;
      const turns = (c === 'red' && into === 'base') || (c === 'blue' && into === 'acid');
      const to = turns ? flip : wet;
      paint(g, endM, (m) => { m.color.copy(from).lerp(to, this.wet); m.roughness = 0.92 - 0.35 * this.wet; });
      return this;
    },
  };
  return api;
}
