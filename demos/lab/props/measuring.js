/* Instruments that read a number off a sample. A top-loading balance.
 *
 *   const bal = makeBalance(mat);
 *   bal.show(61.4)            // grams on the display, to 0.1 g; show(null) reads 0.0
 *   bal.tare(); bal.setStable(false);
 *   bal.anchors.pan           // the top of the pan, local space: rest a sample at its y
 *
 * Origin: centre of the base. 16 × 21 cm, pan top 4.3 cm above the bench. */
import * as THREE from 'three';
import { V3 } from '../core/math.js';
import { mesh, rbox, lathe } from '../core/geometry.js';
import { FONT, roundRect } from '../core/canvas.js';
import { toLinear } from '../materials.js';
import { MONO, screen, printedPanel, sideSlab, slopeFrame } from './instruments.js';

/** Top-loading balance, 0.1 g, 16 × 21 cm: a round stainless pan on a four-arm spider, raised
 *  clear of the deck; a display pod standing proud at the front with a sloped screen and ON/OFF,
 *  MODE, CAL and TARE keys; a level bubble at the back; screw-adjustable front feet.
 *  show(grams)      the gross load; the screen prints it less the tare, to 0.1 g (null reads 0.0)
 *  tare(g)          zeroes on g (default: the last load shown); tare(0) clears it and NET
 *  setStable(on)    '*' when settled; '~' and dimmer digits while it settles
 *  shield: true     adds a clear draft ring around the pan
 *  anchors.pan      the top of the pan; anchors.screen, anchors.tare */
export function makeBalance(mat, { color = toLinear('#8e5279'), trim = toLinear('#2b3138'), shield = false } = {}) {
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
    x.fillStyle = '#94a3b8'; x.font = `700 11px ${FONT}`; x.textAlign = 'right'; x.fillText('Max 600 g   d = 0.1 g', cw - 14, 14);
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
    group: g, pan,
    anchors: { pan: V3(0, PY, PZ), screen: face.at(V3(-3.1, 0.15, 0.3)), tare: face.at(V3(5.75, 0.05, 0.5)) },
    show(grams) {
      gross = grams;
      const net = (grams == null ? 0 : grams) - tareG, str = net.toFixed(1);
      const key = `${str}|${tareG}|${stable}|${grams == null}`;
      if (key === last) return;
      last = key;
      const { ctx: x, cw, ch } = scr, zero = Math.abs(net) < 0.05;
      x.fillStyle = '#0b1220'; x.fillRect(0, 0, cw, ch);
      x.font = `700 150px ${MONO}`; x.textAlign = 'right'; x.textBaseline = 'alphabetic';
      x.fillStyle = 'rgba(94,234,212,0.06)'; x.fillText('888.8', 540, 178);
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
  return api;
}
