/* Cabinet instruments: a benchtop incubator, a benchtop freezer, a 96-well thermal cycler and a digital water bath.
 * Built on the helpers in instruments.js.
 *
 *   const inc = makeIncubator(mat);  inc.setOpen(1);  inc.setInnerDoor(1);  plate.group.position.copy(inc.shelves[1]);
 *   const fz = makeFreezer(mat);  fz.setOpen(1);  rack.group.position.copy(fz.anchors.floor);
 *   const pcr = makeThermalCycler(mat);  pcr.setOpen(1);  tube.group.position.copy(pcr.slots[pcr.well('A1')]);
 *   const wb = makeWaterBath(mat, { setpoint: '42.0' });  wb.setActive(true);  wb.update(t);   // update each frame, or it animates itself
 *
 * Origin: centre of the base. Both face +z. */
import * as THREE from 'three';
import { LIGHT, DECAY } from '../core/three-compat.js';
import { V3, clamp } from '../core/math.js';
import { prop, heats, openable } from './behaviours.js';
import { ROOM_C } from '../substances.js';
import { makeCanvas, canvasTex, FONT, roundRect } from '../core/canvas.js';
import { mesh, rbox, roundedRectShape } from '../core/geometry.js';
import { toLinear } from '../materials.js';
import { seeded } from '../core/random.js';
import { live, paint, merge } from './shapes.js';
import { MONO, screen, printedPanel, sideSlab, slopeFrame, feet, led, ticker } from './instruments.js';
import { makeSteam, makeBubbles } from './effects.js';

/** Steel rods merged into one mesh: each [x0, y0, z0, x1, y1, z1, r]. */
function rods(list, m) {
  const up = V3(0, 1, 0);
  return mesh(merge(list.map(([x0, y0, z0, x1, y1, z1, r]) => {
    const a = V3(x0, y0, z0), b = V3(x1, y1, z1), d = b.clone().sub(a);
    const geo = new THREE.CylinderGeometry(r, r, d.length(), 8);
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d.normalize()));
    geo.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    return geo;
  })), m);
}

/** Benchtop incubator, 45 × 45 cm, 50 cm tall: an insulated outer door hinged on the left, an
 *  inner glass door behind it, three wire shelves, a steel chamber and a control panel on top.
 *  setOpen(0..1)        the outer door, to 105° open; open reads it back
 *  setInnerDoor(0..1)   the glass door
 *  setLight(k)          the chamber light; null (default) follows the outer door
 *  setScreen({ temp, setpoint })   °C, to 0.1; HEAT lights while temp is below the setpoint
 *  shelves[i]           top of shelf i (0 lowest), at its centre, local; shelfSize [w, d]
 *  anchors.handle       the outer door's handle when closed; floor, the lowest shelf
 *  setpoint, on         °C (25 to 70) and running, as a spec bench starts: v2 (heats), a container on
 *                       a shelf approaches the setpoint through the chamber's air */
export function makeIncubator(mat, { color = toLinear('#eef1f4'), accent = toLinear('#e5bd5f'), setpoint = 37, on = true } = {}) {
  const g = new THREE.Group();
  const W = 45, H = 50, FOOT = 1.2, T = 3, DOOR = 3.5, ZF = 22.5 - DOOR, ZB = -22.5, HC = 41.5;
  const body = mat.make.solid(color, 0.38, { metalness: 0.15 }), trim = mat.make.solid(accent, 0.42);
  const add = (geo, m, x, y, z, o) => { const b = mesh(geo, m, o); b.position.set(x, y, z); g.add(b); return b; };
  const DB = ZF - ZB, ZC = (ZF + ZB) / 2;
  // the floor and back sit a hair inside the side walls: shared faces flicker
  add(rbox(W - 0.08, T, DB - 0.08, 0.6), body, 0, FOOT + 0.03, ZC);
  add(rbox(T, HC - FOOT, DB, 0.6), body, -W / 2 + T / 2, FOOT, ZC);
  add(rbox(T, HC - FOOT, DB, 0.6), body, W / 2 - T / 2, FOOT, ZC);
  add(rbox(W - 2 * T + 0.2, HC - FOOT - 0.06, T, 0.3), body, 0, FOOT + 0.03, ZB + T / 2 + 0.04);
  add(rbox(W, H - HC, 45, 1.0), trim, 0, HC, 0);
  feet(mat, g, W / 2 - 4, 18, FOOT, 1.2);

  // chamber: a steel liner seen from inside (its front face culls away)
  const CW = W - 2 * T - 0.1, CY0 = FOOT + T + 0.04, CH = HC - CY0 - 0.05, CZ0 = ZB + T + 0.09, CD = ZF - CZ0;
  const steel = mat.make.standard({ color: toLinear('#cfd5db'), metalness: 0.55, roughness: 0.32, side: THREE.BackSide });
  add(new THREE.BoxGeometry(CW, CH, CD), steel, 0, CY0 + CH / 2, CZ0 + CD / 2, { cast: false });

  // shelves on side rails
  const SW = CW - 1.2, SD = CD - 4, SZ = CZ0 + SD / 2 + 0.6, wire = mat.make.solid(toLinear('#d9dee3'), 0.3, { metalness: 0.8 });
  const shelves = [];
  [9.5, 19.5, 29.5].forEach((dy) => {
    const y = CY0 + dy, x0 = -SW / 2, x1 = SW / 2, z0 = SZ - SD / 2, z1 = SZ + SD / 2, list = [];
    list.push([x0, y, z0, x1, y, z0, 0.22], [x0, y, z1, x1, y, z1, 0.22], [x0, y, z0, x0, y, z1, 0.22], [x1, y, z0, x1, y, z1, 0.22]);
    for (let x = x0 + 2.4; x < x1 - 1; x += 2.4) list.push([x, y + 0.2, z0, x, y + 0.2, z1, 0.12]);
    g.add(rods(list, wire));
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.4, 0.5, SD), wire, s * (CW / 2 - 0.2), y - 0.45, SZ);
    shelves.push(V3(0, y + 0.32, SZ));
  });

  // chamber light: an LED strip under the ceiling and a short-range point light
  const lampMat = live(mat.make.standard({ color: toLinear('#e9edf1'), roughness: 0.3, emissive: 0x000000 }));
  add(new THREE.BoxGeometry(24, 0.3, 1.2), lampMat, 0, HC - 0.25, ZF - 4, { cast: false }).userData.noHL = true;
  const lamp = new THREE.PointLight(0xfff6e6, 0, 34, DECAY);
  lamp.position.set(0, HC - 2, ZF - 6); g.add(lamp);

  // inner door: a glass pane in a thin steel frame
  const inner = new THREE.Group(); inner.position.set(-CW / 2, 0, ZF - 0.7); g.add(inner);
  const IW = CW - 0.1, IH = CH - 0.2, F = 0.9;
  const frame = mat.make.solid(toLinear('#c3cad1'), 0.3, { metalness: 0.7 });
  for (const [w, h, x, y] of [[IW, F, IW / 2, CY0 + 0.1], [IW, F, IW / 2, CY0 + IH - F + 0.1], [F, IH, F / 2, CY0 + 0.1], [F, IH, IW - F / 2, CY0 + 0.1]]) {
    const b = mesh(new THREE.BoxGeometry(w, h, 0.6), frame); b.position.set(x, y + h / 2, 0); inner.add(b);
  }
  const pane = mesh(new THREE.PlaneGeometry(IW - 2 * F + 0.1, IH - 2 * F + 0.1), mat.make.glass({ opacity: 0.16, side: THREE.DoubleSide }), { cast: false });
  pane.position.set(IW / 2, CY0 + 0.1 + IH / 2, 0); pane.renderOrder = 3; inner.add(pane);
  const latch = mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.2, 16), mat.charcoal); latch.rotation.x = Math.PI / 2; latch.position.set(IW - 2, CY0 + IH / 2, 0.8);
  inner.add(latch);

  // outer door: insulated, gasket and steel liner inside, handle on the right
  const door = new THREE.Group(); door.position.set(-W / 2, 0, ZF); g.add(door);
  const DH = HC - FOOT - 0.3;
  const slab = mesh(rbox(W - 0.2, DH, DOOR, 0.9), body); slab.position.set(W / 2, FOOT + 0.1, DOOR / 2);
  const gasket = mesh(rbox(CW + 2.2, CH + 2.2, 0.3, 0.6), mat.make.solid(toLinear('#4b525a'), 0.8));
  gasket.position.set(W / 2, CY0 - 1.1, -0.1);
  const liner = mesh(new THREE.BoxGeometry(CW - 1, CH - 1, 0.2), mat.make.solid(toLinear('#cfd5db'), 0.32, { metalness: 0.55 }));
  liner.position.set(W / 2, CY0 + CH / 2, -0.2);
  const handle = mesh(rbox(1.6, 18, 2.2, 0.6), trim); handle.position.set(W - 3, FOOT + DH / 2 - 9, DOOR + 0.9);
  door.add(slab, gasket, liner, handle);

  // control panel: power rocker, keys, screen
  const PZ = 22.52, PY = HC + (H - HC) / 2;
  const panel = printedPanel(mat, W - 4, 6.2, 1024, (x, cw, ch) => {
    x.fillStyle = '#2b3138'; roundRect(x, 0, 0, cw, ch, 20); x.fill();
    x.fillStyle = '#cbd5e1'; x.font = `700 22px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    [['SET', 470], ['▲', 560], ['▼', 650]].forEach(([s, px]) => { x.fillStyle = '#475569'; roundRect(x, px - 36, 54, 72, 46, 10); x.fill(); x.fillStyle = '#e2e8f0'; x.fillText(s, px, 78); });
    x.fillStyle = '#94a3b8'; x.font = `700 18px ${FONT}`; x.fillText('POWER', 90, ch - 20); x.fillText('HEAT', 315, ch - 20); x.fillText('LIGHT', 395, ch - 20);
  });
  panel.mesh.position.set(0, PY, PZ); g.add(panel.mesh);
  const kx = (W - 4) / 1024, pxAt = (px, py) => V3((px - 512) * kx, PY + (panel.ch / 2 - py) * kx, PZ);
  const rocker = mesh(rbox(1.4, 0.5, 2.4, 0.25), mat.make.solid(toLinear('#16a34a'), 0.4)); rocker.rotation.x = Math.PI / 2 - 0.2;
  rocker.position.copy(pxAt(90, 70)); g.add(rocker);
  const heatLed = led(mat, '#f97316'), lightLed = led(mat, '#facc15');
  heatLed.mesh.position.copy(pxAt(315, 70)); lightLed.mesh.position.copy(pxAt(395, 70)); g.add(heatLed.mesh, lightLed.mesh);
  const scr = screen(12.5, 4.6, 640);
  scr.mesh.position.copy(pxAt(860, panel.ch / 2)).setZ(PZ + 0.02); g.add(scr.mesh);

  let last = '', lightK = null;
  const api = {
    group: g, door, innerDoor: inner, shelves, shelfSize: [SW, SD], lamp, open: 0, innerK: 0,
    anchors: { handle: V3(W / 2 - 3, FOOT + DH / 2, ZF + DOOR + 2), chamber: V3(0, CY0 + CH / 2, SZ), screen: scr.mesh.position.clone(), floor: shelves[0].clone() },
    setOpen(k) { this.open = clamp(k); door.rotation.y = -1.83 * this.open; this.setLight(lightK); return this; },
    setInnerDoor(k) { this.innerK = clamp(k); inner.rotation.y = -1.7 * this.innerK; return this; },
    setLight(k = null) {
      lightK = k;
      const on = k == null ? clamp(this.open * 6) : clamp(k);
      lamp.intensity = 0.9 * LIGHT * on;
      paint(g, lampMat, (m) => m.emissive.setRGB(1.6 * on, 1.5 * on, 1.3 * on));
      lightLed.set(on > 0 ? 1 : 0, g);
      return this;
    },
    setScreen({ temp = 37, setpoint = 37 } = {}) {
      const key = `${temp.toFixed(1)}|${setpoint.toFixed(1)}`;
      if (key === last) return this;
      last = key;
      const { ctx: x, cw, ch } = scr, heating = temp < setpoint - 0.05;
      x.fillStyle = '#0b1220'; x.fillRect(0, 0, cw, ch);
      x.textBaseline = 'alphabetic'; x.textAlign = 'right';
      x.fillStyle = '#ff7a45'; x.font = `700 150px ${MONO}`; x.fillText(temp.toFixed(1), 470, 175);
      x.textAlign = 'left'; x.font = `600 46px ${FONT}`; x.fillText('°C', 482, 110);
      x.fillStyle = '#5eead4'; x.font = `700 30px ${FONT}`; x.fillText('SET', 482, 168);
      x.font = `700 40px ${MONO}`; x.fillText(setpoint.toFixed(1), 482, 214);
      x.fillStyle = '#64748b'; x.font = `700 24px ${FONT}`; x.fillText('CHAMBER', 30, 214);
      scr.tex.needsUpdate = true;
      heatLed.set(heating ? 1 : 0, g);
      return this;
    },
  };
  api.setOpen(0); api.setInnerDoor(0); api.setScreen();
  return prop(api, [heats({ setpoint, on, min: 25, max: 70, coupling: 'air', apply: (s) => api.setScreen({ temp: s.on >= 0.5 ? s.setpoint : ROOM_C, setpoint: s.setpoint }) })]);
}

/** Benchtop freezer, 36 × 40 cm, 46 cm tall: a rounded ice-blue cabinet over a dark compressor base that
 *  carries the vents and the readout, a door hinged on the left with a lever latch, a frosted white
 *  liner, one wire shelf and a clear-blue drawer under it.
 *  setOpen(0..1)        the door, to 110° open; the light inside follows it. Clips open, close
 *  setTemp(°C)          the reading, to 0.1; null (default) follows the state
 *  shelves[0]           the shelf's top at its centre, local; shelfSize [w, d]; anchors.floor is there
 *  setpoint             °C (-25 to -5), always running: v2 (heats, openable), what stands on the shelf
 *                       cools toward it through the chamber's air */
export function makeFreezer(mat, { color = toLinear('#7fb9e2'), accent = toLinear('#274f7d'), setpoint = -18 } = {}) {
  const g = new THREE.Group();
  const W = 36, H = 46, FOOT = 1.2, PL = 9.4, T = 3, ZB = -20, ZF = 14.6, DOOR = 4.6, Z1 = ZF + DOOR;
  const body = mat.make.solid(color, 0.34, { metalness: 0.08 }), base = mat.make.solid(accent, 0.42);
  const add = (geo, m, x, y, z, o) => { const b = mesh(geo, m, o); b.position.set(x, y, z); g.add(b); return b; };

  // cabinet: one rounded tube, front to back, over the compressor base
  const CW = W - 2 * T, CY0 = PL + T, CH = H - T - CY0, BH = H - PL - 0.04, BY = PL + 0.04 + BH / 2, b = 0.3;
  const ring = roundedRectShape(W - 2 * b, BH - 2 * b, 2.6), hole = roundedRectShape(CW + 2 * b, CH + 2 * b, 0.3);
  ring.holes.push(hole);
  const cab = new THREE.ExtrudeGeometry(ring, { depth: ZF - ZB - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 10 });
  cab.translate(0, BY, ZB + b);
  g.add(mesh(cab, body));
  add(rbox(CW + 1, CH + 1, 1.2, 0.3), body, 0, CY0 - 0.5, ZB + 1);
  add(rbox(W - 1, PL - FOOT, Z1 - ZB - 0.3, 1), base, 0, FOOT, (Z1 + ZB) / 2);
  feet(mat, g, W / 2 - 4, 16, FOOT, 1.2);

  // liner, seen from inside, frost thickest at the top and in the corners
  const LZ0 = ZB + 2.3, LD = ZF - LZ0, c = makeCanvas(512, 512), x = c.getContext('2d'), R = seeded(18);
  x.fillStyle = '#dfeef8'; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1500; i++) {
    const edge = R() < 0.6, px = R() * 512, py = edge ? R() * R() * 200 : R() * 512, r = 4 + R() * (edge ? 26 : 12);
    const gr = x.createRadialGradient(px, py, 0, px, py, r); gr.addColorStop(0, `rgba(255,255,255,${0.25 + R() * 0.4})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.fillRect(px - r, py - r, 2 * r, 2 * r);
  }
  for (let i = 0; i < 2600; i++) { x.fillStyle = R() < 0.6 ? 'rgba(255,255,255,0.8)' : 'rgba(150,190,220,0.35)'; x.fillRect(R() * 512, R() * 512, 1.5, 1.5); }
  const frost = canvasTex(c);
  add(new THREE.BoxGeometry(CW - 0.06, CH - 0.06, LD), mat.make.standard({ map: frost, bumpMap: frost, bumpScale: 0.6, roughness: 0.75, side: THREE.BackSide }), 0, CY0 + CH / 2, LZ0 + LD / 2, { cast: false });

  // the shelf, and a clear-blue drawer under it
  const SW = CW - 0.9, SD = LD - 2.6, SZ = LZ0 + SD / 2 + 0.4, SY = CY0 + 10.5, list = [], wire = mat.make.solid(toLinear('#eef3f7'), 0.35);
  const x0 = -SW / 2, x1 = SW / 2, z0 = SZ - SD / 2, z1 = SZ + SD / 2;
  list.push([x0, SY, z0, x1, SY, z0, 0.24], [x0, SY, z1, x1, SY, z1, 0.24], [x0, SY, z0, x0, SY, z1, 0.24], [x1, SY, z0, x1, SY, z1, 0.24]);
  for (let q = x0 + 1.9; q < x1 - 0.8; q += 1.9) list.push([q, SY + 0.22, z0, q, SY + 0.22, z1, 0.13]);
  g.add(rods(list, wire));
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.4, 0.5, SD), wire, s * (CW / 2 - 0.26), SY - 0.5, SZ);
  const shelf = V3(0, SY + 0.36, SZ);
  const DW = CW - 1.6, tub = mat.make.physical({ color: toLinear('#4f9fe0'), roughness: 0.25, transparent: true, opacity: 0.55, clearcoat: 0.6, depthWrite: false });
  add(rbox(DW, 8.2, 0.5, 0.2), tub, 0, CY0 + 0.1, z1 - 0.3, { cast: false }).renderOrder = 3;
  add(rbox(DW * 0.4, 1.1, 1.1, 0.35), mat.make.solid(toLinear('#eef3f7'), 0.4), 0, CY0 + 6.1, z1 + 0.35);

  const lampMat = live(mat.make.standard({ color: toLinear('#e9edf1'), roughness: 0.3, emissive: 0x000000 }));
  add(new THREE.BoxGeometry(14, 0.3, 1.2), lampMat, 0, H - T - 0.3, ZF - 4, { cast: false }).userData.noHL = true;
  const lamp = new THREE.PointLight(0xe8f4ff, 0, 30, DECAY);
  lamp.position.set(0, H - T - 2.5, ZF - 5); g.add(lamp);

  // door: a thick rounded slab, gasket, white inner panel, a lever latch, a snowflake
  const door = new THREE.Group(); door.position.set(-W / 2, 0, ZF + 0.3); g.add(door);
  const DT = DOOR - 0.3, df = new THREE.ExtrudeGeometry(roundedRectShape(W - 1.4, BH - 1.4, 2.2), { depth: DT - 1.4, bevelEnabled: true, bevelThickness: 0.7, bevelSize: 0.65, bevelSegments: 5, curveSegments: 10 });
  const slab = mesh(df, body); slab.position.set(W / 2, BY, 0.7); door.add(slab);
  const gasket = mesh(rbox(CW + 1.8, CH + 1.8, 0.5, 0.2), mat.make.solid(toLinear('#3c4856'), 0.85)); gasket.position.set(W / 2, CY0 - 0.9, -0.2); door.add(gasket);
  const inner = mesh(rbox(CW - 1.2, CH - 1.2, 0.8, 0.3), mat.make.solid(toLinear('#f1f6fa'), 0.5)); inner.position.set(W / 2, CY0 + 0.6, -0.65); door.add(inner);
  const HX = W - 3.6, HY = PL + BH * 0.5, metal = mat.make.standard({ color: toLinear('#dbe2e9'), metalness: 0.8, roughness: 0.28 });
  const plate = mesh(rbox(3, 7, 0.8, 0.35), base); plate.position.set(HX, HY - 3.5, DT + 0.25); door.add(plate);
  const post = mesh(new THREE.CylinderGeometry(0.75, 0.9, 1.6, 20), metal); post.rotation.x = Math.PI / 2; post.position.set(HX, HY + 1.8, DT + 1.3); door.add(post);
  const lever = mesh(rbox(1.7, 13, 1.2, 0.5), metal); lever.position.set(HX, HY - 9.6, DT + 1.9); door.add(lever);
  const fc = makeCanvas(256, 256), f = fc.getContext('2d');
  f.translate(128, 128); f.strokeStyle = '#ffffff'; f.lineWidth = 13; f.lineCap = 'round';
  for (let i = 0; i < 6; i++) { f.beginPath(); f.moveTo(0, 0); f.lineTo(0, -108); f.moveTo(0, -62); f.lineTo(-28, -90); f.moveTo(0, -62); f.lineTo(28, -90); f.stroke(); f.rotate(Math.PI / 3); }
  const flake = mesh(new THREE.PlaneGeometry(7, 7), mat.make.standard({ map: canvasTex(fc), transparent: true, roughness: 0.5 }), { cast: false });
  flake.position.set(7.4, H - 8.6, DT + 0.03); flake.renderOrder = 5; flake.userData.noSketch = true; door.add(flake);

  // the base's front: vents, then the readout
  const PY = FOOT + (PL - FOOT) / 2, PZ = Z1 - 0.13;
  const vents = printedPanel(mat, W - 20, 5.4, 640, (v, cw, ch) => {
    v.fillStyle = '#274f7d'; v.fillRect(0, 0, cw, ch); v.fillStyle = '#10243c';
    for (let i = 0; i < 6; i++) { roundRect(v, 24, 14 + i * 33, cw - 48, 15, 7); v.fill(); }
  });
  vents.mesh.position.set(-7.4, PY, PZ); g.add(vents.mesh);
  const bez = add(rbox(14.4, 6, 0.6, 0.3), mat.make.solid(toLinear('#16202c'), 0.45), W / 2 - 9.4, PY - 3, Z1 - 0.3);
  const scr = screen(13, 4.8, 640); scr.mesh.position.set(bez.position.x, PY, Z1 + 0.04); g.add(scr.mesh);

  let last = '', shown = null, now = { temp: setpoint, set: setpoint };
  const num = (t) => (Math.round(t * 10) < 0 ? '−' : '') + Math.abs(t).toFixed(1);
  const print = () => {
    const key = `${num(shown ?? now.temp)}|${num(now.set)}`;
    if (key === last) return;
    last = key;
    const [big, small] = key.split('|'), { ctx: q, cw, ch } = scr;
    q.fillStyle = '#0b1220'; q.fillRect(0, 0, cw, ch);
    q.textBaseline = 'alphabetic'; q.textAlign = 'right'; q.fillStyle = '#7dd3fc'; q.font = `700 138px ${MONO}`; q.fillText(big, 448, 166);
    q.textAlign = 'left'; q.font = `600 48px ${FONT}`; q.fillText('°C', 462, 100);
    q.fillStyle = '#5eead4'; q.font = `700 28px ${FONT}`; q.fillText('SET', 462, 158); q.font = `700 40px ${MONO}`; q.fillText(small, 462, 206);
    q.fillStyle = '#8193a8'; q.font = `700 24px ${FONT}`; q.fillText('FREEZER', 34, 210);
    scr.tex.needsUpdate = true;
  };
  const api = {
    group: g, door, lamp, shelves: [shelf], shelfSize: [SW, SD],
    anchors: { floor: shelf.clone(), handle: V3(HX - W / 2, HY - 3, ZF + DOOR + 2.8), chamber: V3(0, SY + 7, SZ), screen: scr.mesh.position.clone() },
    setTemp(t = null) { shown = t; print(); return this; },
  };
  const swing = (k) => {
    door.rotation.y = -1.92 * k;
    const on = clamp(k * 6);
    lamp.intensity = 0.8 * LIGHT * on;
    paint(g, lampMat, (m) => m.emissive.setRGB(1.4 * on, 1.55 * on, 1.7 * on));
  };
  const p = prop(api, [
    openable({ apply: swing, style: 'hinge' }),
    heats({ setpoint, on: true, min: -25, max: -5, coupling: 'air', fixed: true, apply: (s) => { now = { temp: s.on >= 0.5 ? s.setpoint : ROOM_C, set: s.setpoint }; print(); } }),
  ]);
  swing(0); print();
  return p;
}

/** 96-well thermal cycler, 26 × 42 cm, 18 cm tall: an aluminium block (8 rows A–H × 12 columns,
 *  9 mm pitch) under a heated lid hinged at the back, and a touchscreen on the sloped front.
 *  setOpen(0..1)       opens the lid to 80°; open reads it back
 *  slots[i]            where a 0.2 mL tube's tip rests in well i (A1, A2 … H12; A at the back, 1 on the left)
 *  well(name)          'C7' → its index; wells[i] is the name
 *  setScreen({ step, temp, cycle, of })   step a name ('Denature', 'Anneal', 'Extend', 'Hold' …),
 *                      temp °C; the cycle profile lights the matching stage; nothing passed reads READY */
export function makeThermalCycler(mat, { color = toLinear('#eceff2'), lidColor = toLinear('#a08fd8') } = {}) {
  const g = new THREE.Group(), W = 26, FOOT = 0.6, TOP = 12.5, BZ = -3.5, PITCH = 0.9;
  g.add(mesh(sideSlab([[-21, FOOT + 0.3], [21, FOOT + 0.3], [21, 4], [14.5, TOP], [-21, TOP]], W, 1.6), mat.make.solid(color, 0.38)));
  feet(mat, g, 10, 17, FOOT, 1.1);
  const Y = TOP + 0.3;
  // side vents
  const vent = mat.make.solid(toLinear('#2b3138'), 0.7);
  g.add(mesh(merge([-1, 1].flatMap((s) => Array.from({ length: 9 }, (_, i) => new THREE.BoxGeometry(0.1, 0.45, 6).translate(s * (W / 2 + 0.01), 3.2 + i * 0.9, -13)))), vent, { cast: false }));

  // block: a gasket frame in the deck, the aluminium block, wells printed on its top
  const BW = 12.8, BD = 8.6, BT = Y + 0.15;
  const frameM = mesh(rbox(16, 0.3, 12, 0.8), mat.make.solid(toLinear('#2b3138'), 0.6)); frameM.position.set(0, Y - 0.2, BZ);
  const alu = mat.make.standard({ color: toLinear('#c4cad1'), roughness: 0.35, metalness: 0.75 });
  const block = mesh(rbox(BW, 0.6, BD, 0.25), alu); block.position.set(0, BT - 0.6, BZ);
  const S = 80, c = makeCanvas(BW * S, BD * S), x = c.getContext('2d');
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, c.width, c.height);
  x.font = `700 ${0.36 * S}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
  const wells = [], slots = [];
  for (let r = 0; r < 8; r++) for (let k = 0; k < 12; k++) {
    const wx = (k - 5.5) * PITCH, wz = (r - 3.5) * PITCH, cx = (wx + BW / 2) * S, cy = (wz + BD / 2) * S;
    x.fillStyle = '#9aa3ad'; x.beginPath(); x.arc(cx, cy, 0.31 * S, 0, 7); x.fill();
    x.fillStyle = '#1f242a'; x.beginPath(); x.arc(cx, cy, 0.27 * S, 0, 7); x.fill();
    wells.push('ABCDEFGH'[r] + (k + 1)); slots.push(V3(wx, BT - 1.3, BZ + wz));
  }
  x.fillStyle = '#5b6672';
  for (let r = 0; r < 8; r++) x.fillText('ABCDEFGH'[r], 0.55 * S, ((r - 3.5) * PITCH + BD / 2) * S);
  for (let k = 0; k < 12; k++) x.fillText(String(k + 1), ((k - 5.5) * PITCH + BW / 2) * S, 0.45 * S);
  const top = mesh(new THREE.PlaneGeometry(BW - 0.3, BD - 0.3), mat.make.standard({ map: canvasTex(c), color: toLinear('#c9cfd6'), roughness: 0.35, metalness: 0.6 }), { cast: false });
  top.material.map.repeat.set((BW - 0.3) / BW, (BD - 0.3) / BD); top.material.map.offset.set(0.15 / BW, 0.15 / BD);
  top.rotation.x = -Math.PI / 2; top.position.set(0, BT + 0.012, BZ); top.userData.noSketch = true;
  g.add(frameM, block, top);

  // lid: hinged at the back. Closed, the heated platen rests 0.98 cm above the block, on the caps
  // of seated 0.2 mL tubes (a dome cap's top); a deep skirt closes the gap down to the deck.
  const LZ0 = -16, LD = 24, LW = 22, LH = 4.6, PY = BT + 1.23, SK = PY - Y;
  const pivot = new THREE.Group(); pivot.position.set(0, PY, LZ0); g.add(pivot);
  const lidM = mat.make.solid(lidColor, 0.4);
  const lid = mesh(rbox(LW, LH, LD, 1.6), lidM); lid.position.z = LD / 2;
  const inlay = mesh(rbox(LW - 4, 0.3, LD - 6, 1.2), mat.make.solid(new THREE.Color(lidColor).lerp(new THREE.Color(1, 1, 1), 0.25), 0.35)); inlay.position.set(0, LH - 0.1, LD / 2 - 0.6);
  const grip = mesh(rbox(13, 1.3, 1.6, 0.5), mat.make.solid(toLinear('#3b424a'), 0.45)); grip.position.set(0, 0.6, LD + 0.4);
  pivot.add(lid, inlay, grip);
  for (const [w, d, x, z] of [[LW - 0.6, 1.2, 0, 0.9], [LW - 0.6, 1.2, 0, LD - 0.9], [1.2, LD - 0.6, -LW / 2 + 0.9, LD / 2], [1.2, LD - 0.6, LW / 2 - 0.9, LD / 2]]) {
    const b = mesh(new THREE.BoxGeometry(w, SK, d), lidM); b.position.set(x, -SK / 2 + 0.02, z); pivot.add(b);
  }
  const platen = mesh(rbox(BW + 0.6, 0.25, BD + 0.6, 0.3), mat.make.standard({ color: toLinear('#b7bec6'), roughness: 0.3, metalness: 0.8 }));
  platen.position.set(0, -0.25, BZ - LZ0);
  const seal = mesh(rbox(BW + 2.4, 0.15, BD + 2.4, 0.8), mat.make.solid(toLinear('#2b3138'), 0.8)); seal.position.set(0, -0.15, BZ - LZ0);
  pivot.add(platen, seal);
  for (const s of [-1, 1]) { const h = mesh(new THREE.CylinderGeometry(0.6, 0.6, 3, 16), mat.charcoal); h.rotation.z = Math.PI / 2; h.position.set(s * 7, 0.2, -0.2); pivot.add(h);
    const post = mesh(rbox(3.6, SK + 0.3, 1.8, 0.4), lidM); post.position.set(s * 7, Y - 0.1, LZ0 - 0.4); g.add(post);
  }

  // sloped front: touchscreen in a black glass bezel, power LED
  const face = slopeFrame(21, 4, 14.5, TOP);
  g.add(face.group);
  const bezel = mesh(rbox(17.5, 0.25, face.len - 1.6, 0.6), mat.make.physical({ color: toLinear('#14181d'), roughness: 0.15, clearcoat: 1 }));
  bezel.rotation.x = Math.PI / 2; face.group.add(bezel);
  const scr = screen(15, face.len - 2.8, 768);
  scr.mesh.position.z = 0.27; face.group.add(scr.mesh);
  const power = led(mat, '#22c55e', 0.18); power.mesh.position.set(W / 2 - 2, -face.len / 2 + 1.2, 0); face.group.add(power.mesh);

  // the profile drawn on screen: one cycle of three plateaus (heights are schematic)
  const STAGES = [['denat', 0.15], ['anneal', 0.75], ['exten', 0.45]];
  let last = '';
  const api = {
    group: g, lidPivot: pivot, slots, wells, open: 0,
    anchors: { block: V3(0, BT, BZ), grip: V3(0, PY + 0.7, LZ0 + LD + 1.2), screen: face.at(V3(0, 0, 0.3)) },
    well(name) { return wells.indexOf(String(name).toUpperCase()); },
    setOpen(k) { this.open = clamp(k); pivot.rotation.x = -1.4 * this.open; return this; },
    setScreen({ step, temp, cycle, of } = {}) {
      const key = JSON.stringify([step, temp == null ? null : temp.toFixed(1), cycle, of]);
      if (key === last) return this;
      last = key;
      const { ctx: x, cw, ch } = scr, running = step != null;
      x.fillStyle = '#0c1524'; x.fillRect(0, 0, cw, ch);
      x.fillStyle = '#16243a'; x.fillRect(0, 0, cw, 54);
      x.textBaseline = 'middle'; x.textAlign = 'left'; x.font = `700 28px ${FONT}`;
      x.fillStyle = running ? '#7ef0b5' : '#94a3b8'; x.fillText(running ? '● RUN' : 'READY', 22, 28);
      if (cycle != null) { x.textAlign = 'right'; x.fillStyle = '#e2e8f0'; x.fillText(of ? `Cycle ${cycle} / ${of}` : `Cycle ${cycle}`, cw - 22, 28); }
      if (temp != null) {
        x.textAlign = 'left'; x.fillStyle = '#f8fafc'; x.font = `700 104px ${MONO}`; x.fillText(temp.toFixed(1), 22, 128);
        const tw = x.measureText(temp.toFixed(1)).width;
        x.font = `600 40px ${FONT}`; x.fillStyle = '#94a3b8'; x.fillText('°C', 22 + tw + 12, 108);
      }
      if (step != null) { x.textAlign = 'left'; x.font = `700 36px ${FONT}`; x.fillStyle = '#fdba74'; x.fillText(String(step), 22, 206); }
      // profile: three plateaus joined by ramps, the current stage lit
      const s = String(step || '').toLowerCase(), at = STAGES.findIndex(([k]) => s.includes(k));
      const gx = 420, gw = cw - gx - 24, gy = 80, gh = 150, seg = gw / 3;
      x.lineWidth = 6; x.lineCap = 'round';
      STAGES.forEach(([, h], i) => {
        const y = gy + h * gh, nx = gx + (i + 1) * seg, ny = gy + STAGES[(i + 1) % 3][1] * gh;
        x.strokeStyle = i === at ? '#fdba74' : '#3b4b63';
        x.beginPath(); x.moveTo(gx + i * seg + 6, y); x.lineTo(nx - seg * 0.28, y); x.stroke();
        x.strokeStyle = '#3b4b63'; x.beginPath(); x.moveTo(nx - seg * 0.28, y); x.lineTo(nx + 6, ny); x.stroke();
      });
      if (cycle != null && of) {
        x.fillStyle = '#1e2a3d'; x.fillRect(22, ch - 44, cw - 44, 18);
        x.fillStyle = '#7ef0b5'; x.fillRect(22, ch - 44, (cw - 44) * clamp(cycle / of), 18);
      }
      scr.tex.needsUpdate = true;
      return this;
    },
  };
  power.set(1, g);
  api.setOpen(0); api.setScreen();
  return api;
}

/** A rounded-rect ring w × d (hole hw × hd) extruded h up from y = 0. */
function ringSlab(w, d, r, hw, hd, hr, h, b = 0) {
  const s = roundedRectShape(w - 2 * b, d - 2 * b, r - b);
  s.holes.push(roundedRectShape(hw + 2 * b, hd + 2 * b, hr + b));
  const geo = new THREE.ExtrudeGeometry(s, { depth: h - 2 * b, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 10 });
  geo.rotateX(-Math.PI / 2); geo.translate(0, b, 0); geo.computeVertexNormals();
  return geo;
}

/** Tileable caustic net: bright where two warped sine fields cross zero. */
function causticTex() {
  const N = 256, c = makeCanvas(N, N), x = c.getContext('2d'), img = x.createImageData(N, N), T = Math.PI * 2 / N;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const a = Math.sin(i * T * 3 + 1.3 * Math.sin(j * T * 2)), b = Math.sin(j * T * 3 + 1.3 * Math.sin(i * T * 2 + 1)), e = Math.sin((i + j) * T * 2 + Math.sin(i * T * 4));
    const v = Math.max(0, 1 - Math.min(Math.abs(a), Math.abs(b), Math.abs(e)) * 3.2) ** 3, k = (j * N + i) * 4;
    img.data[k] = img.data[k + 1] = img.data[k + 2] = 255 * v; img.data[k + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  const t = canvasTex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace;
  return t;
}

/** Perforated-sheet alpha: round holes on a staggered grid. */
function perfTex(w, d) {
  const S = 40, c = makeCanvas(Math.round(w * S), Math.round(d * S)), x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#000';
  for (let row = 0, y = 0.5 * S; y < c.height - 0.3 * S; y += 0.6 * S, row++) {
    for (let px = (row % 2 ? 0.8 : 0.5) * S; px < c.width - 0.3 * S; px += 0.6 * S) { x.beginPath(); x.arc(px, y, 0.17 * S, 0, 7); x.fill(); }
  }
  return canvasTex(c);
}

/** Digital water bath, 15 × 14 cm with its console, 5.5 cm to the rim: a stainless tank with a
 *  rolled rim set in a painted housing, a perforated false bottom (top at y 0.75), a foam float
 *  rack, a stainless gable lid hinged at the back, and a sloped console (screen, keys, HEAT LED).
 *  setpoint (°C, default room temperature) and label (the mode the active panel shows; none: HEATING,
 *  AT TEMP or COOLING, from the temperature and setpoint): a bath as it stands until a lab sets them.
 *  setActive(on, blink)  runs the panel: the label shows, the HEAT LED lights (off on blink frames)
 *  setTemp(°C)           the actual temperature shown (default: the setpoint, a preheated bath);
 *                        steam rises past ~60 °C, the water boils near 100; setSetpoint(°C) the SET line
 *  on                    running as a spec bench starts (default true, and preheated): v2 (heats), the
 *                        water warms 1.5 °C a minute toward the setpoint, 20 to 100 °C, and cools slowly
 *                        when off; whatever stands in it follows the water
 *  setOpen(0..1)         0 closed, 1 open to 110° (opts open, default 1); open reads it back. lid: false builds none
 *  capacity              mL the tank holds to the rim
 *  update(time)          ripples the water, rocks the float, drifts caustics and steam; without
 *                        calls it runs on its own clock
 *  slots[i]              where a tube in a float hole stands (local); anchors top, floor (slot 0's, or the
 *                        false bottom with float: false, where a beaker stands submerged), slot0 and
 *                        slot1 (the holes' rims: a tube moved to one stands at slots[i]), screen */
export function makeWaterBath(mat, { setpoint = '25.0', label = '', color = toLinear('#4fb6cf'), floatColor = toLinear('#fecdd3'), float = true, lid = true, open = 1, on = true } = {}) {
  const g = new THREE.Group(), W = 15, D = 10.4, H = 5.5, FOOT = 0.45, TW = 12.4, TD = 8.4, TR = 0.9, FL = 0.5, WY = 4.75;
  const add = (geo, m, x, y, z, o) => { const b = mesh(geo, m, o); b.position.set(x, y, z); g.add(b); return b; };
  const paintM = mat.make.solid(color, 0.4);
  add(ringSlab(W, D, 1.4, TW + 0.16, TD + 0.16, TR + 0.08, H - FOOT, 0.25), paintM, 0, FOOT, 0);
  add(rbox(W - 0.4, 0.3, D - 0.4, 1.2), paintM, 0, FOOT, 0);
  feet(mat, g, W / 2 - 2, D / 2 - 1.6, FOOT, 0.8);

  // tank: brushed stainless walls, floor and a rolled rim
  const ss = mat.make.standard({ color: toLinear('#c5ccd3'), metalness: 0.85, roughness: 0.32 });
  add(ringSlab(TW + 0.12, TD + 0.12, TR + 0.06, TW, TD, TR, H - FL), ss, 0, FL, 0, { cast: false });
  const floorG = new THREE.ShapeGeometry(roundedRectShape(TW, TD, TR), 8); floorG.rotateX(-Math.PI / 2);
  add(floorG, ss, 0, FL, 0, { cast: false });
  const rimPts = roundedRectShape(TW + 0.22, TD + 0.22, TR + 0.1).getSpacedPoints(160).slice(0, -1).map((p) => V3(p.x, H, -p.y));
  add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rimPts, true), 200, 0.13, 8, true), mat.steel, 0, 0, 0);

  // caustics, laid on the false bottom
  const ctex = causticTex(); ctex.repeat.set(TW / 6, TD / 6);
  const caus = add(new THREE.ShapeGeometry(roundedRectShape(TW - 0.05, TD - 0.05, TR), 8), new THREE.MeshBasicMaterial({ map: ctex, color: toLinear('#7fd3f2'), transparent: true, opacity: 0.38, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), 0, 0.75 + 0.02, 0, { cast: false });
  caus.rotation.x = -Math.PI / 2; caus.renderOrder = 1; caus.userData.noSketch = caus.userData.noHL = true;
  const uvB = caus.geometry.attributes.uv, posB = caus.geometry.attributes.position;
  for (let i = 0; i < uvB.count; i++) uvB.setXY(i, posB.getX(i) / TW + 0.5, posB.getY(i) / TD + 0.5);

  // false bottom: a perforated sheet with folded edges
  const PW = TW - 0.5, PD = TD - 0.5, PB = 0.75;
  const perf = add(new THREE.PlaneGeometry(PW, PD), mat.make.standard({ color: toLinear('#d3d9df'), metalness: 0.8, roughness: 0.35, alphaMap: perfTex(PW, PD), alphaTest: 0.5, side: THREE.DoubleSide }), 0, PB, 0, { cast: false });
  perf.rotation.x = -Math.PI / 2;
  for (const [w, d, x, z] of [[PW, 0.04, 0, PD / 2], [PW, 0.04, 0, -PD / 2], [0.04, PD, PW / 2, 0], [0.04, PD, -PW / 2, 0]]) add(new THREE.BoxGeometry(w, PB - FL, d), ss, x, (PB + FL) / 2, z, { cast: false });

  // water: a tinted body, and a rippling surface whose grid is pulled in to the rounded corners
  const bodyG = new THREE.ExtrudeGeometry(roundedRectShape(TW - 0.04, TD - 0.04, TR - 0.02), { depth: WY - FL - 0.02, bevelEnabled: false, curveSegments: 10 });
  bodyG.rotateX(-Math.PI / 2);
  add(bodyG, mat.make.liquid(toLinear('#1f86c8'), 0.38, { roughness: 0.1 }), 0, FL + 0.01, 0, { cast: false }).renderOrder = 2;
  const sg = new THREE.PlaneGeometry(TW - 0.04, TD - 0.04, 48, 32), sp = sg.attributes.position;
  const ax = (TW - 0.04) / 2 - TR, ay = (TD - 0.04) / 2 - TR;
  for (let i = 0; i < sp.count; i++) {
    const x = sp.getX(i), y = sp.getY(i), dx = Math.abs(x) - ax, dy = Math.abs(y) - ay;
    if (dx > 0 && dy > 0 && Math.hypot(dx, dy) > TR) { const k = TR / Math.hypot(dx, dy); sp.setXY(i, Math.sign(x) * (ax + dx * k), Math.sign(y) * (ay + dy * k)); }
  }
  const surf = add(sg, mat.make.liquid(toLinear('#4fb0e6'), 0.32, { roughness: 0.03, envMapIntensity: 1.2, clearcoat: 1, side: THREE.FrontSide }), 0, WY, 0, { cast: false });
  surf.rotation.x = -Math.PI / 2; surf.renderOrder = 3;
  const base = Float32Array.from(sp.array);

  // foam float rack: two tube holes at the slots, small ones around them
  const SLOT = PB + 0.5;   // a tube's base in a float hole: through the foam, just off the false bottom, its lower end under water
  const FZ = -0.3, flt = new THREE.Group(); flt.position.set(0, WY, FZ); g.add(flt);
  if (float) {
    const fs = roundedRectShape(11, 3.6, 0.5), hole = (x, z, r) => { const h = new THREE.Path(); h.absarc(x, z, r, 0, Math.PI * 2, true); fs.holes.push(h); };
    hole(-2.3, 0, 1.2); hole(2.3, 0, 1.2);
    for (const x of [-4.55, 0, 4.55]) { hole(x, -0.85, 0.5); hole(x, 0.85, 0.5); }
    const fg = new THREE.ExtrudeGeometry(fs, { depth: 0.3, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2, curveSegments: 16 });
    fg.rotateX(-Math.PI / 2); fg.translate(0, -0.05, 0);
    flt.add(mesh(fg, mat.make.solid(floatColor, 0.85)));
  }

  // sloped console: screen, HEAT LED, keys
  add(sideSlab([[4.8, FOOT + 0.3], [8.6, FOOT + 0.3], [8.6, 1.3], [5.6, 4.6], [4.8, 4.6]], W - 0.2, 0.7, 0.3), paintM, 0, 0, 0);
  const face = slopeFrame(8.6, 1.3, 5.6, 4.6), FW = W - 1.4, FC = 1024, kx = FW / FC;
  g.add(face.group);
  const fp = printedPanel(mat, FW, face.len - 0.7, FC, (x, cw, ch) => {
    x.fillStyle = '#2b3138'; roundRect(x, 0, 0, cw, ch, 22); x.fill();
    x.fillStyle = '#94a3b8'; x.font = `700 20px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('HEAT', 560, ch - 26); [['SET', 690], ['▲', 800], ['▼', 910]].forEach(([s, px]) => x.fillText(s, px, ch - 26));
  });
  face.group.add(fp.mesh);
  const pxAt = (px, py) => V3((px - FC / 2) * kx, (fp.ch / 2 - py) * kx, 0);
  const scr = screen(5.8, 2.7, 640);
  scr.mesh.position.copy(pxAt(250, fp.ch / 2)).setZ(0.03); face.group.add(scr.mesh);
  const heatLed = led(mat, '#f97316', 0.24); heatLed.mesh.position.copy(pxAt(560, fp.ch / 2 - 10)).setZ(0.02); face.group.add(heatLed.mesh);
  for (const px of [690, 800, 910]) { const k = mesh(rbox(1.0, 0.25, 0.8, 0.2), mat.make.solid(toLinear('#4b5563'), 0.5)); k.rotation.x = Math.PI / 2; k.position.copy(pxAt(px, fp.ch / 2 - 10)); face.group.add(k); }

  // gable lid: a stainless shell hinged at the back rim; its skirt rests on the deck
  const LW = TW + 1.0, LD = TD + 1.0, SKT = 0.6, PK = 2.0, LT = 0.07;
  const pivot = new THREE.Group(); pivot.position.set(0, H + SKT, -LD / 2); g.add(pivot);
  if (lid) {
    const prof = [[0, -SKT], [0, 0], [LD / 2, PK], [LD, 0], [LD, -SKT]];
    const shellS = new THREE.Shape(); prof.forEach(([z, y], i) => (i ? shellS.lineTo(z, y) : shellS.moveTo(z, y)));
    [[LD - LT, -SKT], [LD - LT, 0.02], [LD / 2, PK - LT * 1.4], [LT, 0.02], [LT, -SKT]].forEach(([z, y]) => shellS.lineTo(z, y));
    const across = (s, depth) => { const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }); geo.rotateY(-Math.PI / 2); return geo; };
    const lidM = mat.make.standard({ color: toLinear('#d0d6dc'), metalness: 0.8, roughness: 0.28 });
    const sh = mesh(across(shellS, LW), lidM); sh.position.x = LW / 2; pivot.add(sh);
    const endS = new THREE.Shape(); prof.forEach(([z, y], i) => (i ? endS.lineTo(z, y) : endS.moveTo(z, y)));
    for (const x of [LW / 2, -LW / 2 + LT]) { const e = mesh(across(endS, LT), lidM); e.position.x = x; pivot.add(e); }
    const hm = mat.make.solid(toLinear('#24282e'), 0.45);
    const bar = mesh(new THREE.CylinderGeometry(0.22, 0.22, 5, 14), hm); bar.rotation.z = Math.PI / 2; bar.position.set(0, PK + 0.75, LD / 2);
    for (const s of [-1, 1]) { const st = mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.8, 10), hm); st.position.set(s * 2.2, PK + 0.35, LD / 2); pivot.add(st); }
    pivot.add(bar);
    for (const s of [-1, 1]) { const hg = mesh(new THREE.CylinderGeometry(0.28, 0.28, 2, 12), mat.steel); hg.rotation.z = Math.PI / 2; hg.position.set(s * 4.5, -SKT + 0.2, -0.25); pivot.add(hg); }
  }

  const steam = makeSteam(mat, g, { count: 28, radius: 4, rise: 9 });
  const bubbles = makeBubbles(mat, g, { count: 40, radius: 3.6, size: [0.06, 0.16], speed: [0.9, 1.4] });
  const spT = parseFloat(setpoint);
  let spText = Number.isFinite(spT) ? spT.toFixed(1) : String(setpoint);
  let last = '', extT = -1e9, ownT = 0;
  const mode = (t, sp) => (!Number.isFinite(sp) || Math.abs(t - sp) <= 0.5 ? 'AT TEMP' : t < sp ? 'HEATING' : 'COOLING');
  const api = {
    group: g, surface: surf, float: flt, lidPivot: pivot, active: false, temp: Number.isFinite(spT) ? spT : 25, open: 1,
    capacity: (TW * TD - (4 - Math.PI) * TR * TR) * (H - FL),
    radius: TD / 2,   // the tank's half-depth, as round: what stands in it lands inside the walls
    slots: [V3(-2.3, SLOT, FZ), V3(2.3, SLOT, FZ)],
    anchors: { top: V3(0, H, 0), floor: float ? V3(-2.3, SLOT, FZ) : V3(0, PB, 0), ...(float ? { slot0: V3(-2.3, WY + 0.3, FZ), slot1: V3(2.3, WY + 0.3, FZ) } : {}), bottom: V3(0, PB, 0), screen: face.at(scr.mesh.position.clone().setZ(0.3)) },
    setOpen(k) { this.open = clamp(k); pivot.rotation.x = -1.92 * this.open; return this; },
    setTemp(t) { this.temp = t; last = ''; return this.setActive(this.active, this._blink); },
    setSetpoint(t) { const s = Number(t).toFixed(1); if (s === spText) return this; spText = s; last = ''; return this.setActive(this.active, this._blink); },
    setActive(active, blink = false) {
      this.active = active; this._blink = blink;
      const key = `${active}${blink}`;
      if (key === last) return this;
      last = key;
      const { ctx: x, cw, ch } = scr;
      x.fillStyle = '#0b1220'; x.fillRect(0, 0, cw, ch);
      x.textBaseline = 'alphabetic'; x.textAlign = 'right';
      x.fillStyle = active ? (blink ? '#fb923c' : '#ff7a45') : '#5eead4'; x.font = `700 132px ${MONO}`; x.fillText(this.temp.toFixed(1), 420, 168);
      x.textAlign = 'left'; x.font = `600 44px ${FONT}`; x.fillText('°C', 432, 98);
      x.fillStyle = '#5eead4'; x.font = `700 26px ${FONT}`; x.fillText('SET', 432, 150);
      x.font = `700 36px ${MONO}`; x.fillText(spText, 432, 190);
      x.fillStyle = active ? '#fb923c' : '#475569'; x.font = `700 30px ${FONT}`; x.fillText(active ? label || mode(this.temp, parseFloat(spText)) : 'READY', 26, 262);
      x.fillStyle = '#64748b'; x.font = `700 22px ${FONT}`; x.fillText('WATER', 26, 40);
      scr.tex.needsUpdate = true;
      heatLed.set(active && !blink ? 1 : 0, g);
      return this;
    },
    update(time) { extT = performance.now(); animate(time); },
  };
  function animate(time) {
    const hot = clamp((api.temp - 60) / 35), boil = clamp((api.temp - 95) / 5) * (api.active ? 1 : 0.5), open = clamp(api.open * 3);
    const amp = (api.active ? 0.12 : 0.035) + 0.08 * boil;
    for (let i = 0; i < sp.count; i++) {
      const x = base[i * 3] / 6.5, y = base[i * 3 + 1] / 6.5;
      sp.array[i * 3 + 2] = Math.sin(x * 5 + time * 2.2) * amp + Math.cos(y * 6 - time * 1.7) * amp * 0.8 + (api.active ? Math.sin(x * 13 + y * 11 + time * 9) * (0.03 + 0.05 * boil) : 0);
    }
    sp.needsUpdate = true; sg.computeVertexNormals();
    flt.position.y = WY + Math.sin(time * 1.3) * amp * 0.5; flt.rotation.z = Math.sin(time * 0.9) * amp * 0.06; flt.rotation.x = Math.cos(time * 1.1) * amp * 0.05;
    ctex.offset.set(Math.sin(time * 0.21) * 0.15, time * 0.03);
    steam.set(hot * open, time, 0, WY + 0.2, 0);
    bubbles.set(boil, time, 0, 0, PB + 0.1, WY - 0.05);
  }
  ticker(surf, (dt) => { ownT += dt; if (performance.now() - extT > 250) animate(ownT); });
  api.setOpen(lid ? open : 0); api.setActive(false); animate(0);
  const apply = (s) => { const T = Number.isFinite(s.temp) ? s.temp : s.setpoint; api.setSetpoint(s.setpoint); if (api.temp !== T) api.setTemp(T); api.setActive(s.on >= 0.5); };
  // a 5 L bath on a 1 kW heater: about 1.5 °C a minute, and hours to cool with the lid on
  return prop(api, [heats({ setpoint: Number.isFinite(spT) ? spT : 25, on, min: 20, max: 100, coupling: 'bath', ramp: 1.5, cools: 120, apply })]);
}
