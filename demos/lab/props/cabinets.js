/* Cabinet instruments: a benchtop incubator and a 96-well thermal cycler. Built on the helpers in instruments.js.
 *
 *   const inc = makeIncubator(mat);  inc.setDoor(1);  inc.setInnerDoor(1);  plate.group.position.copy(inc.shelves[1]);
 *   const pcr = makeThermalCycler(mat);  pcr.setLid(1);  tube.group.position.copy(pcr.slots[pcr.well('A1')]);
 *
 * Origin: centre of the base. Both face +z. */
import * as THREE from 'three';
import { LIGHT, DECAY } from '../core/three-compat.js';
import { V3, clamp } from '../core/math.js';
import { makeCanvas, canvasTex, FONT, roundRect } from '../core/canvas.js';
import { mesh, rbox } from '../core/geometry.js';
import { toLinear } from '../materials.js';
import { live, paint, merge } from './shapes.js';
import { MONO, screen, printedPanel, sideSlab, slopeFrame, feet, led } from './instruments.js';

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
 *  setDoor(0..1)        the outer door, to 105° open
 *  setInnerDoor(0..1)   the glass door
 *  setLight(k)          the chamber light; null (default) follows the outer door
 *  setScreen({ temp, setpoint })   °C, to 0.1; HEAT lights while temp is below the setpoint
 *  shelves[i]           top of shelf i (0 lowest), at its centre, local; shelfSize [w, d]
 *  anchors.handle       the outer door's handle when closed */
export function makeIncubator(mat, { color = toLinear('#eef1f4'), accent = toLinear('#e5bd5f') } = {}) {
  const g = new THREE.Group();
  const W = 45, H = 50, FOOT = 1.2, T = 3, DOOR = 3.5, ZF = 22.5 - DOOR, ZB = -22.5, HC = 41.5;
  const body = mat.make.solid(color, 0.38, { metalness: 0.15 }), trim = mat.make.solid(accent, 0.42);
  const add = (geo, m, x, y, z, o) => { const b = mesh(geo, m, o); b.position.set(x, y, z); g.add(b); return b; };
  const DB = ZF - ZB, ZC = (ZF + ZB) / 2;
  add(rbox(W, T, DB, 0.6), body, 0, FOOT, ZC);
  add(rbox(T, HC - FOOT, DB, 0.6), body, -W / 2 + T / 2, FOOT, ZC);
  add(rbox(T, HC - FOOT, DB, 0.6), body, W / 2 - T / 2, FOOT, ZC);
  add(rbox(W - 2 * T + 0.2, HC - FOOT, T, 0.3), body, 0, FOOT, ZB + T / 2);
  add(rbox(W, H - HC, 45, 1.0), trim, 0, HC, 0);
  feet(mat, g, W / 2 - 4, 18, FOOT, 1.2);

  // chamber: a steel liner seen from inside (its front face culls away)
  const CW = W - 2 * T - 0.1, CY0 = FOOT + T, CH = HC - CY0 - 0.05, CZ0 = ZB + T + 0.05, CD = ZF - CZ0;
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
    group: g, door, innerDoor: inner, shelves, shelfSize: [SW, SD], lamp, doorK: 0, innerK: 0,
    anchors: { handle: V3(W / 2 - 3, FOOT + DH / 2, ZF + DOOR + 2), chamber: V3(0, CY0 + CH / 2, SZ), screen: scr.mesh.position.clone() },
    setDoor(k) { this.doorK = clamp(k); door.rotation.y = -1.83 * this.doorK; this.setLight(lightK); return this; },
    setInnerDoor(k) { this.innerK = clamp(k); inner.rotation.y = -1.7 * this.innerK; return this; },
    setLight(k = null) {
      lightK = k;
      const on = k == null ? clamp(this.doorK * 6) : clamp(k);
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
  api.setDoor(0); api.setInnerDoor(0); api.setScreen();
  return api;
}

/** 96-well thermal cycler, 26 × 42 cm, 18 cm tall: an aluminium block (8 rows A–H × 12 columns,
 *  9 mm pitch) under a heated lid hinged at the back, and a touchscreen on the sloped front.
 *  setLid(0..1)        opens the lid to 80°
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

  // lid: hinged at the back, heated platen underneath
  const LZ0 = -16, LD = 24, LW = 22, LH = 4.6, SK = 0.4;
  const pivot = new THREE.Group(); pivot.position.set(0, BT + 0.26, LZ0); g.add(pivot);
  const lidM = mat.make.solid(lidColor, 0.4);
  const lid = mesh(rbox(LW, LH, LD, 1.6), lidM); lid.position.z = LD / 2;
  const inlay = mesh(rbox(LW - 4, 0.3, LD - 6, 1.2), mat.make.solid(new THREE.Color(lidColor).lerp(new THREE.Color(1, 1, 1), 0.25), 0.35)); inlay.position.set(0, LH - 0.1, LD / 2 - 0.6);
  const grip = mesh(rbox(13, 1.3, 1.6, 0.5), mat.make.solid(toLinear('#3b424a'), 0.45)); grip.position.set(0, 0.6, LD + 0.4);
  pivot.add(lid, inlay, grip);
  for (const [w, d, x, z] of [[LW - 0.6, 1.2, 0, 0.9], [LW - 0.6, 1.2, 0, LD - 0.9], [1.2, LD - 0.6, -LW / 2 + 0.9, LD / 2], [1.2, LD - 0.6, LW / 2 - 0.9, LD / 2]]) {
    const b = mesh(new THREE.BoxGeometry(w, SK, d), lidM); b.position.set(x, -SK / 2 + 0.05, z); pivot.add(b);
  }
  const platen = mesh(rbox(BW + 0.6, 0.25, BD + 0.6, 0.3), mat.make.standard({ color: toLinear('#b7bec6'), roughness: 0.3, metalness: 0.8 }));
  platen.position.set(0, -0.25, BZ - LZ0);
  const seal = mesh(rbox(BW + 2.4, 0.15, BD + 2.4, 0.8), mat.make.solid(toLinear('#2b3138'), 0.8)); seal.position.set(0, -0.15, BZ - LZ0);
  pivot.add(platen, seal);
  for (const s of [-1, 1]) { const h = mesh(new THREE.CylinderGeometry(0.6, 0.6, 3, 16), mat.charcoal); h.rotation.z = Math.PI / 2; h.position.set(s * 7, 0.4, -0.2); pivot.add(h); }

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
    group: g, lidPivot: pivot, slots, wells, lid: 0,
    anchors: { block: V3(0, BT, BZ), grip: V3(0, BT + 1, LZ0 + LD + 1.2), screen: face.at(V3(0, 0, 0.3)) },
    well(name) { return wells.indexOf(String(name).toUpperCase()); },
    setLid(k) { this.lid = clamp(k); pivot.rotation.x = -1.4 * this.lid; return this; },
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
  api.setLid(0); api.setScreen();
  return api;
}
