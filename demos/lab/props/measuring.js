/* Instruments that read a number off a sample: a top-loading balance and a triple beam balance.
 *
 *   const bal = makeBalance(mat);
 *   bal.show(1.83)            // grams on the display, to 0.01 g; show(null) reads 0.00
 *   bal.tare(); bal.setStable(false);
 *   bal.anchors.pan           // the top of the pan, local space: rest a sample at its y
 *   bal.set({ load, tare })   // v2: spec.js sets load from what rests on the pan; the tare clip zeroes
 *
 *   const tb = makeTripleBeamBalance(mat);
 *   tb.setLoad(247.3); tb.setMass(240);   // pointer above zero: 7.3 g short
 *   tb.setRiders({ r1: 7.3 });            // balanced: the beam swings to rest at the zero mark
 *
 * Origins: centre of the base. Balance 16 × 21 cm, pan top 4.3 cm; triple beam 50 × 16 cm, pan top 10.6 cm. */
import * as THREE from 'three';
import { V3, clamp } from '../core/math.js';
import { mesh, rbox, lathe } from '../core/geometry.js';
import { FONT, roundRect } from '../core/canvas.js';
import { toLinear } from '../materials.js';
import { MONO, screen, printedPanel, sideSlab, slopeFrame, ticker } from './instruments.js';
import { prop, weighs } from './behaviours.js';

/** Top-loading balance, 0.01 g, 16 × 21 cm: a round stainless pan on a four-arm spider, raised
 *  clear of the deck; a display pod standing proud at the front with a sloped screen and ON/OFF,
 *  MODE, CAL and TARE keys; a level bubble at the back; screw-adjustable front feet.
 *  show(grams)      the gross load; the screen prints it less the tare, to d (null reads zero)
 *  tare(g)          zeroes on g (default: the last load shown); tare(0) clears it and NET
 *  setStable(on)    '*' when settled; '~' and dimmer digits while it settles
 *  shield: true     adds a clear draft ring around the pan
 *  d: 0.1           reads to 0.1 g (max 600 g), for heavy samples such as whole eggs; the default
 *                   0.01 g (max 200 g) is what a class weighs small samples on
 *  anchors.pan      the top of the pan; anchors.screen, anchors.tare
 *  v2 (weighs): state load (g on the pan, which spec.js sums from what rests there) and tare; the
 *  tare clip zeroes on the load as it plays. Labs that pose it by hand keep calling show(). */
export function makeBalance(mat, { color = toLinear('#7f6189'), trim = toLinear('#2b3138'), shield = false, d = 0.01 } = {}) {
  const dp = d < 0.1 ? 2 : 1;
  const g = new THREE.Group(), W = 16, FOOT = 0.5, DECK = 2.9, PZ = -1.6, PY = 4.3, PR = 6;
  g.add(mesh(sideSlab([[-10.5, FOOT + 0.3], [10.5, FOOT + 0.3], [10.5, 2.2], [8.8, 5.2], [6.4, 5.2], [5.8, DECK], [-10.5, DECK]], W, 1.0), mat.make.solid(color, 0.42)));
  const deck = DECK + 0.3;

  // feet: fixed rubber at the back, levelling screws at the front
  const rub = mat.rubber, dark = mat.make.solid(toLinear('#24282e'), 0.5);
  for (const sx of [-1, 1]) {
    const f = mesh(new THREE.CylinderGeometry(0.8, 0.9, FOOT, 16), rub); f.position.set(sx * 6, FOOT / 2 + 0.02, -8.6); g.add(f);
    const stem = mesh(new THREE.CylinderGeometry(0.22, 0.22, FOOT, 10), mat.steel); stem.position.set(sx * 6, FOOT / 2 + 0.1, 8.4);
    const wheel = mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.3, 18, 1, false), mat.make.solid(toLinear('#24282e'), 0.55, { flatShading: true })); wheel.position.set(sx * 6, 0.17, 8.4);
    g.add(stem, wheel);
  }

  // pan seat, spider and pan; the pan floats 0.8 cm over the deck
  const seat = mesh(new THREE.CylinderGeometry(1.5, 1.6, 0.12, 32), dark); seat.position.set(0, deck + 0.06, PZ);
  const post = mesh(new THREE.CylinderGeometry(0.45, 0.55, PY - 0.35 - deck, 16), mat.steel); post.position.set(0, (PY - 0.35 + deck) / 2, PZ);
  g.add(seat, post);
  for (const a of [Math.PI / 4, -Math.PI / 4]) {
    const arm = mesh(rbox(0.7, 0.22, 9.6, 0.1), dark); arm.rotation.y = a; arm.position.set(0, PY - 0.42, PZ); g.add(arm);
  }
  const ss = mat.make.standard({ color: toLinear('#d3d9df'), metalness: 0.85, roughness: 0.28 });
  const pan = mesh(lathe([[0.001, PY - 0.18], [PR - 0.3, PY - 0.18], [PR, PY - 0.05], [PR + 0.08, PY + 0.28], [PR - 0.04, PY + 0.3], [PR - 0.15, PY + 0.05], [PR - 0.5, PY], [0.001, PY]], 64), ss);
  pan.position.z = PZ; g.add(pan);
  if (shield) {
    const ring = mesh(lathe([[PR + 0.9, deck], [PR + 0.9, deck + 3.6], [PR + 0.75, deck + 3.6], [PR + 0.75, deck]], 64), mat.make.plastic({ opacity: 0.25 }), { cast: false });
    ring.position.z = PZ; ring.renderOrder = 3; g.add(ring);
  }

  // level bubble, back right
  const lb = new THREE.Group(); lb.position.set(5.6, deck, -8.4); g.add(lb);
  lb.add(mesh(new THREE.CylinderGeometry(0.75, 0.8, 0.2, 24), mat.steel));
  const vial = mesh(new THREE.SphereGeometry(0.62, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat.make.glass({ opacity: 0.35 }), { cast: false }); vial.scale.y = 0.4; vial.position.y = 0.2; vial.renderOrder = 3;
  const ringM = mesh(new THREE.TorusGeometry(0.22, 0.03, 6, 20), mat.make.solid(toLinear('#111317'), 0.6), { cast: false }); ringM.rotation.x = Math.PI / 2; ringM.position.y = 0.205;
  const fluid = mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.04, 24), mat.make.solid(toLinear('#c8e86a'), 0.3), { cast: false }); fluid.position.y = 0.2;
  const bub = mesh(new THREE.SphereGeometry(0.15, 12, 8), mat.make.solid(toLinear('#f4f7ec'), 0.2), { cast: false }); bub.scale.y = 0.5; bub.position.y = 0.24;
  lb.add(fluid, ringM, vial, bub);

  // display pod: screen left, keys right
  const face = slopeFrame(10.5, 2.2, 8.8, 5.2), FW = W - 1.6;
  g.add(face.group);
  face.group.add(printedPanel(mat, FW, face.len - 0.5, 512, (x, cw, ch) => {
    x.fillStyle = '#' + new THREE.Color(trim).convertLinearToSRGB().getHexString(); roundRect(x, 0, 0, cw, ch, 14); x.fill();
    x.fillStyle = '#94a3b8'; x.font = `700 11px ${FONT}`; x.textAlign = 'right'; x.fillText(dp === 2 ? 'Max 200 g   d = 0.01 g' : 'Max 600 g   d = 0.1 g', cw - 14, 14);
  }).mesh);
  const scr = screen(6.8, 2.2, 640);
  scr.mesh.position.set(-3.1, 0.15, 0.03); face.group.add(scr.mesh);
  const keys = [['ON/OFF', 1.4, 1.1, '#475569'], ['MODE', 2.75, 1.1, '#5b6b7d'], ['CAL', 4.1, 1.1, '#5b6b7d'], ['TARE', 5.75, 1.7, '#f08a4b']];
  keys.forEach(([s, px, w, col]) => {
    const k = mesh(rbox(w, 0.25, 1.15, 0.25), mat.make.solid(toLinear(col), 0.5)); k.rotation.x = Math.PI / 2; k.position.set(px, 0.05, 0);
    const p = printedPanel(mat, w - 0.1, 1.1, 128, (x) => {
      x.fillStyle = col; x.fillRect(0, 0, 128, 128);
      x.fillStyle = '#f1f5f9'; x.font = `700 ${s.length > 4 ? 22 : 28}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s, 64, 66);
    });
    p.mesh.position.set(px, 0.05, 0.26);
    face.group.add(k, p.mesh);
  });

  let last = '', gross = null, tareG = 0, stable = true;
  const api = {
    group: g, pan, d,
    anchors: { pan: V3(0, PY, PZ), screen: face.at(V3(-3.1, 0.15, 0.3)), tare: face.at(V3(5.75, 0.05, 0.5)) },
    show(grams) {
      gross = grams;
      const net = (grams == null ? 0 : grams) - tareG, str = net.toFixed(dp);
      const key = `${str}|${tareG}|${stable}|${grams == null}`;
      if (key === last) return;
      last = key;
      const { ctx: x, cw, ch } = scr, zero = Math.abs(net) < d / 2;
      x.fillStyle = '#0b1220'; x.fillRect(0, 0, cw, ch);
      x.font = `700 ${dp === 2 ? 128 : 150}px ${MONO}`; x.textAlign = 'right'; x.textBaseline = 'alphabetic';
      x.fillStyle = 'rgba(94,234,212,0.06)'; x.fillText(dp === 2 ? '888.88' : '888.8', 540, 178);
      x.fillStyle = zero ? '#5eead4' : stable ? '#e6fff8' : '#9fb7b1'; x.fillText(str, 540, 178);
      x.font = `700 56px ${FONT}`; x.textAlign = 'left'; x.fillStyle = '#5eead4'; x.fillText('g', 556, 172);
      x.font = `700 26px ${FONT}`; x.fillStyle = '#64748b'; x.fillText('GROSS', 24, 40);
      if (tareG) { x.fillStyle = '#fdba74'; x.fillText('NET', 24, 40); }
      if (zero) { x.fillStyle = '#5eead4'; x.fillText('→0←', 24, 196); }
      x.font = `700 44px ${MONO}`; x.fillStyle = stable ? '#5eead4' : '#fdba74'; x.fillText(stable ? '*' : '~', 586, 60);
      scr.tex.needsUpdate = true;
    },
    tare(gr = gross) { tareG = gr || 0; last = ''; this.show(gross); return this; },
    setStable(on) { stable = !!on; last = ''; this.show(gross); return this; },
  };
  api.show(null);
  return prop(api, [weighs({ apply: (net, s) => { tareG = s.tare || 0; last = ''; api.show(s.load || 0); } })]);
}

const TB_X0 = -4.2, TB_X1 = 19.8, TB_PIV = -7, TB_PANX = -16.5;   // rider zero, rider full, knife edge, pan hanger
const TB_K = 0.0128, TB_STOP = 0.042;                              // rad per gram of imbalance; the stops

/** Triple beam balance, 610 g × 0.1 g, 50 × 16 cm: a cast base, a round stainless pan on a hanger at the
 *  left knife edge, three beams to the right of the agate pivot, the pointer against a zero mark at the
 *  right end over a magnetic damper, a knurled zero-adjust nut under the pan.
 *  Beams, front to back: 0-10 g graduated to 0.1 g (sliding rider), 0-500 g in 100 g notches,
 *  0-100 g in 10 g notches. Up to 610 g; past that the beam rests on its top stop.
 *  setRiders({ r100, r10, r1 })  the notched riders snap to their notches, r1 slides to 0.1 g
 *  setMass(g)        the riders set to read g;  reading() is their sum
 *  setLoad(g)        what is on the pan. The beam tips by the imbalance (load less riders, plus the
 *                    zero nut): up past the zero mark when the load is heavier, down when lighter,
 *                    on a stop when off by more than ~3 g, and swings to rest through the damper
 *  setZero(g)        the zero nut, ±5 g;  settle() jumps to rest (no frames needed)
 *  pan               the pan group: parent a sample to it and it rides the beam
 *  anchors.pan       the top of the pan at rest; anchors.zero, anchors.knob; riderAt(name) */
export function makeTripleBeamBalance(mat, { color = toLinear('#5f9a98') } = {}) {
  const g = new THREE.Group(), BT = 2.4, PY = 8.2, PANY = 10.6, PR = 7.6;
  const cast = mat.make.solid(color, 0.55);
  const alu = mat.make.standard({ color: toLinear('#c5ccd3'), metalness: 0.75, roughness: 0.35 });
  const ss = mat.make.standard({ color: toLinear('#d3d9df'), metalness: 0.85, roughness: 0.28 });
  const dark = mat.make.solid(toLinear('#2a2f36'), 0.5);
  const gun = mat.make.standard({ color: toLinear('#59616b'), metalness: 0.7, roughness: 0.3 });

  // base: a round platform under the pan, a long body to the pointer post, rubber feet
  const disc = mesh(lathe([[0.001, 0.3], [7.2, 0.3], [7.6, 0.6], [7.6, BT - 0.5], [7.1, BT + 0.02], [0.001, BT + 0.02]], 64), cast);
  disc.position.x = TB_PANX; g.add(disc);
  const body = mesh(rbox(39, BT - 0.3, 8.6, 0.9), cast); body.position.set(5.5, 0.3, 0); g.add(body);
  for (const [fx, fz] of [[-21, -5], [-21, 5], [23, -3.4], [23, 3.4], [-6, -3.4], [-6, 3.4]]) {
    const f = mesh(new THREE.CylinderGeometry(0.7, 0.8, 0.32, 14), mat.rubber); f.position.set(fx, 0.17, fz); g.add(f);
  }
  const plate = printedPanel(mat, 14, 1.2, 1024, (x, cw, ch) => {
    x.fillStyle = '#' + new THREE.Color(color).convertLinearToSRGB().getHexString(); x.fillRect(0, 0, cw, ch);
    x.fillStyle = '#eef3f2'; x.font = `700 ${Math.round(ch * 0.5)}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('TRIPLE BEAM   610 g × 0.1 g', cw / 2, ch / 2 + 2);
  });
  plate.mesh.position.set(6, 1.35, 4.31); g.add(plate.mesh);

  // pivot: two cast towers either side of the beams, an agate bearing on each
  for (const sz of [-1, 1]) {
    const t = mesh(rbox(2.2, PY - BT - 0.25, 1.2, 0.35), cast); t.position.set(TB_PIV, BT - 0.1, sz * 4.1); g.add(t);
    const agate = mesh(new THREE.BoxGeometry(0.9, 0.3, 0.9), mat.make.solid(toLinear('#d9c7a6'), 0.25)); agate.position.set(TB_PIV, PY - 0.4, sz * 4.1); g.add(agate);
  }

  // right end: the pointer post with its zero mark, a magnet damper and the beam stops
  const post = mesh(rbox(1.6, 10.3 - BT, 2.4, 0.4), cast); post.position.set(23.7, BT - 0.1, 3.1); g.add(post);
  const zero = printedPanel(mat, 1.0, 3.4, 128, (x, cw, ch) => {
    x.fillStyle = '#eceff2'; x.fillRect(0, 0, cw, ch);
    x.fillStyle = '#1b1f24';
    for (let i = -5; i <= 5; i++) { const y = ch / 2 + i * ch * 0.085; x.fillRect(i ? cw * 0.35 : 0, y - (i ? 2 : 4), i ? cw * 0.65 : cw, i ? 4 : 8); }
  });
  zero.mesh.position.set(23.5, PY, 4.32); g.add(zero.mesh);
  const damper = mesh(rbox(3.4, 2.6, 3.6, 0.4), cast); damper.position.set(20.6, BT - 0.1, 0); g.add(damper);
  const slot = mesh(new THREE.BoxGeometry(3.42, 0.4, 0.5), mat.make.solid(toLinear('#0e1013'), 0.7), { cast: false }); slot.position.set(20.6, BT + 2.36, 0); g.add(slot);
  for (const sy of [-1, 1]) {
    const stop = mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.6, 10), mat.rubber); stop.rotation.x = Math.PI / 2; stop.position.set(23.7, PY + sy * 1.45, 1.6); g.add(stop);
  }

  // the beam assembly turns about the knife edge
  const beam = new THREE.Group(); beam.position.set(TB_PIV, PY, 0); g.add(beam);
  const L = (x) => x - TB_PIV;
  const knife = mesh(new THREE.CylinderGeometry(0.18, 0.18, 9.2, 3), mat.steel); knife.rotation.x = Math.PI / 2; knife.rotation.y = Math.PI; beam.add(knife);
  const yoke = mesh(rbox(2.0, 1.6, 7.0, 0.3), alu); yoke.position.set(0.2, -0.9, 0); beam.add(yoke);
  const arm = mesh(rbox(-L(-20.5), 1.0, 1.6, 0.3), alu); arm.position.set(L(-20.5) / 2, -1.2, 0); beam.add(arm);
  const endBlock = mesh(rbox(1.4, 2.4, 6.6, 0.3), alu); endBlock.position.set(L(21.2), -1.2, -0.1); beam.add(endBlock);
  const vane = mesh(new THREE.BoxGeometry(2.8, 2.2, 0.12), alu); vane.position.set(L(20.6), -1.6, 0); beam.add(vane);
  const pointer = mesh(new THREE.BoxGeometry(2.2, 0.16, 0.12), dark); pointer.position.set(L(22.9), 0, 4.45); beam.add(pointer);
  const tip = mesh(new THREE.ConeGeometry(0.1, 0.5, 4), dark); tip.rotation.z = -Math.PI / 2; tip.position.set(L(24.2), 0, 4.45); beam.add(tip);
  const pArm = mesh(new THREE.BoxGeometry(0.3, 0.3, 1.4), dark); pArm.position.set(L(22), 0, 3.7); beam.add(pArm);

  // beams: a notched plate per rider, printed on the front face, stepped up toward the back
  const BL = 26, BXc = (TB_X0 + TB_X1) / 2 + 0.4;
  const rows = {
    r1: { z: 2.9, y: -0.6, max: 10, step: 0, notches: 0 },
    r100: { z: 0.9, y: 0.3, max: 500, step: 100, notches: 6 },
    r10: { z: -1.1, y: 1.2, max: 100, step: 10, notches: 11 },
  };
  const H = 1.2, T = 0.3;
  for (const [name, r] of Object.entries(rows)) {
    const s = new THREE.Shape(), x0 = -BL / 2, x1 = BL / 2;
    s.moveTo(x0, -H / 2); s.lineTo(x1, -H / 2); s.lineTo(x1, H / 2);
    for (let i = r.notches - 1; i >= 0; i--) {
      const nx = TB_X0 + (i / (r.notches - 1)) * (TB_X1 - TB_X0) - BXc;
      s.lineTo(nx + 0.16, H / 2); s.lineTo(nx, H / 2 - 0.22); s.lineTo(nx - 0.16, H / 2);
    }
    s.lineTo(x0, H / 2); s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: T, bevelEnabled: false }); geo.translate(0, 0, -T / 2);
    const plateM = mesh(geo, alu); plateM.position.set(L(BXc), r.y, r.z); beam.add(plateM);
    const ph = r.notches ? H - 0.42 : H - 0.2;
    const scale = printedPanel(mat, BL - 0.2, ph, 3072, (x, cw, ch) => {
      const px = (v) => ((TB_X0 + (v / r.max) * (TB_X1 - TB_X0)) - BXc + (BL - 0.2) / 2) / (BL - 0.2) * cw;
      x.fillStyle = '#d6dbe0'; x.fillRect(0, 0, cw, ch);
      x.fillStyle = '#16191d'; x.textBaseline = 'bottom'; x.textAlign = 'center';
      if (!r.notches) {
        for (let i = 0; i <= 100; i++) {
          const k = i % 10 === 0 ? 1 : i % 5 === 0 ? 0.62 : 0.4;
          x.fillRect(px(i / 10) - 2, 0, 4, ch * 0.42 * k + 4);
          if (i % 10 === 0) { x.font = `700 ${Math.round(ch * 0.46)}px ${FONT}`; x.fillText(String(i / 10), px(i / 10), ch - 2); }
        }
        x.font = `700 ${Math.round(ch * 0.3)}px ${FONT}`; x.textAlign = 'left'; x.fillText('g', px(10) + 30, ch - 4);
      } else {
        x.font = `700 ${Math.round(ch * 0.62)}px ${FONT}`;
        for (let i = 0; i < r.notches; i++) { const v = i * r.step; x.fillRect(px(v) - 2, 0, 4, ch * 0.22); x.fillText(String(v), px(v), ch - 2); }
      }
    });
    scale.mesh.position.set(L(BXc), r.y - (H - ph) / 2 + (r.notches ? 0 : 0.1) - 0.06, r.z + T / 2 + 0.012); beam.add(scale.mesh);
    r.plate = plateM;
  }

  // riders: a saddle over the beam with a hanging poise; the 10 g rider is a clip with an index
  const riders = {};
  const makeRider = (name, r) => {
    const rg = new THREE.Group(); rg.position.set(0, r.y, r.z); beam.add(rg);
    if (r.notches) {
      const saddle = mesh(rbox(1.4, 0.36, T + 0.44, 0.12), gun); saddle.position.y = H / 2 - 0.18; rg.add(saddle);
      // a full cheek behind, two side straps in front so the notch's number shows between them
      const back = mesh(rbox(1.4, H + 0.5, 0.12, 0.05), gun); back.position.set(0, -H / 2 - 0.32, -(T / 2 + 0.08)); rg.add(back);
      for (const sx of [-1, 1]) { const strap = mesh(rbox(0.18, H + 0.5, 0.12, 0.05), gun); strap.position.set(sx * 0.62, -H / 2 - 0.32, T / 2 + 0.08); rg.add(strap); }
      const poise = mesh(rbox(1.5, 0.9, T + 0.7, 0.3), gun); poise.position.set(0, -H / 2 - 1.15, 0); rg.add(poise);
      const idx = mesh(new THREE.ConeGeometry(0.12, 0.3, 3), mat.make.solid(toLinear('#c2410c'), 0.4), { cast: false }); idx.rotation.z = Math.PI; idx.position.set(0, H / 2 - 0.05, T / 2 + 0.25); rg.add(idx);
    } else {
      const clip = mesh(rbox(1.1, H + 0.3, T + 0.3, 0.12), ss); clip.position.y = -H / 2 - 0.15; rg.add(clip);
      const win = mesh(new THREE.BoxGeometry(0.5, H - 0.1, 0.02), mat.make.glass({ opacity: 0.25 }), { cast: false }); win.position.set(0, 0, T / 2 + 0.16); win.renderOrder = 3; rg.add(win);
      const line = mesh(new THREE.BoxGeometry(0.05, H - 0.1, 0.02), mat.make.solid(toLinear('#c2410c'), 0.4), { cast: false }); line.position.set(0, 0, T / 2 + 0.17); rg.add(line);
    }
    riders[name] = rg;
  };
  for (const [n, r] of Object.entries(rows)) makeRider(n, r);

  // zero nut on a threaded rod past the pan hanger
  const rod = mesh(new THREE.CylinderGeometry(0.2, 0.2, 4.2, 10), mat.steel); rod.rotation.z = Math.PI / 2; rod.position.set(L(-22.6), -0.7, 0); beam.add(rod);
  const nut = mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.9, 20, 1, false), mat.make.solid(toLinear('#2a2f36'), 0.45, { flatShading: true }));
  nut.rotation.z = Math.PI / 2; beam.add(nut);

  // pan: hangs from a knife edge on the beam, stays level, moves only up and down
  const pan = new THREE.Group(); g.add(pan);
  const hanger = mesh(new THREE.CylinderGeometry(0.35, 0.35, PANY - PY - 0.1, 12), mat.steel); hanger.position.set(TB_PANX, (PANY + PY) / 2 - 0.2, 0); pan.add(hanger);
  const hook = mesh(rbox(1.6, 0.5, 2.2, 0.2), alu); hook.position.set(TB_PANX, PY - 0.25, 0); pan.add(hook);
  for (const a of [Math.PI / 4, -Math.PI / 4]) { const sp = mesh(rbox(0.6, 0.22, 11, 0.1), alu); sp.rotation.y = a; sp.position.set(TB_PANX, PANY - 0.42, 0); pan.add(sp); }
  const dish = mesh(lathe([[0.001, PANY - 0.18], [PR - 0.3, PANY - 0.18], [PR, PANY - 0.05], [PR + 0.08, PANY + 0.3], [PR - 0.04, PANY + 0.32], [PR - 0.15, PANY + 0.05], [PR - 0.5, PANY], [0.001, PANY]], 64), ss);
  dish.position.x = TB_PANX; pan.add(dish);

  const snap = (v, step, max) => clamp(step ? Math.round(v / step) * step : Math.round(v * 10) / 10, 0, max);
  const st = { r100: 0, r10: 0, r1: 0, load: 0, zero: 0, th: 0, w: 0 };
  const target = () => clamp(TB_K * (st.load + st.zero - api.reading()), -TB_STOP, TB_STOP);
  const pose = () => {
    beam.rotation.z = st.th;
    pan.position.y = L(TB_PANX) * Math.sin(st.th);
  };
  const api = {
    group: g, pan, beam, riders,
    anchors: { pan: V3(TB_PANX, PANY, 0), zero: V3(23.5, PY, 4.4), knob: V3(-22.8, PY - 0.7, 0.8) },
    reading: () => st.r100 + st.r10 + st.r1,
    riderAt(name) { return riders[name].getWorldPosition(new THREE.Vector3()).applyMatrix4(g.matrixWorld.clone().invert()); },
    setRiders({ r100 = st.r100, r10 = st.r10, r1 = st.r1 } = {}) {
      st.r100 = snap(r100, 100, 500); st.r10 = snap(r10, 10, 100); st.r1 = snap(r1, 0, 10);
      for (const n of ['r100', 'r10', 'r1']) riders[n].position.x = L(TB_X0 + (st[n] / rows[n].max) * (TB_X1 - TB_X0));
      return this;
    },
    setMass(gr) {
      gr = clamp(Math.round(gr * 10) / 10, 0, 610);
      const r100 = Math.min(500, Math.floor(gr / 100 + 1e-6) * 100), r10 = Math.min(100, Math.floor((gr - r100) / 10 + 1e-6) * 10);
      return this.setRiders({ r100, r10, r1: gr - r100 - r10 });
    },
    setLoad(gr) { st.load = Math.max(0, gr || 0); return this; },
    setZero(gr) {
      st.zero = clamp(gr, -5, 5);
      nut.position.set(L(-22.8) - st.zero * 0.3, -0.7, 0); nut.rotation.x = st.zero * 4;
      return this;
    },
    settle() { st.th = target(); st.w = 0; pose(); return this; },
    get angle() { return st.th; },
    get imbalance() { return st.load + st.zero - api.reading(); },
  };
  // magnetically damped swing: underdamped, about a 1.4 s period, inelastic at the stops
  const OM = 2 * Math.PI / 1.4, ZETA = 0.3;
  ticker(yoke, (dt) => {
    const tg = target();
    if (Math.abs(st.th - tg) < 1e-5 && Math.abs(st.w) < 1e-4) return;
    for (let i = 0, n = 4, h = dt / n; i < n; i++) {
      st.w += (-OM * OM * (st.th - tg) - 2 * ZETA * OM * st.w) * h;
      st.th += st.w * h;
      if (Math.abs(st.th) > TB_STOP) { st.th = Math.sign(st.th) * TB_STOP; st.w = 0; }
    }
    pose();
  });
  api.setRiders({}); api.setZero(0); api.settle();
  return api;
}
