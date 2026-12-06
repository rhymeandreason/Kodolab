/* Digital hot plate (no stirrer; the stirring one is makeStirHotPlate in instruments.js).
 *
 *   const hp = makeHotPlate(mat, { setpoint: 300 });  hp.setHeat(0.5);   // halfway from room temp to the setpoint
 *   hp.setTemp(180);  beaker.group.position.copy(hp.anchors.plate);
 *
 * Origin: centre of the base. Faces +z. */
import * as THREE from 'three';
import { V3, clamp } from '../core/math.js';
import { makeCanvas, canvasTex, FONT, roundRect } from '../core/canvas.js';
import { mesh, rbox } from '../core/geometry.js';
import { toLinear } from '../materials.js';
import { live, paint } from './shapes.js';
import { MONO, screen, printedPanel, sideSlab, slopeFrame, feet, led } from './instruments.js';
import { prop, heats } from './behaviours.js';

const ROOM = 25, HOT_TOP = 50;

/** The glass-ceramic top's print: the heating zone ring and a hot-surface mark, on transparent. */
function zonePrint(w) {
  const S = 512, c = makeCanvas(S, S), x = c.getContext('2d'), k = S / w;
  x.strokeStyle = 'rgba(214,222,230,0.55)'; x.lineWidth = 0.07 * k;
  x.beginPath(); x.arc(S / 2, S / 2, 5.4 * k, 0, 7); x.stroke();
  x.setLineDash([0.25 * k, 0.25 * k]); x.beginPath(); x.arc(S / 2, S / 2, 5.0 * k, 0, 7); x.stroke(); x.setLineDash([]);
  const tx = S - 1.6 * k, ty = S - 1.5 * k, r = 0.75 * k;   // warning triangle, front right
  x.fillStyle = 'rgba(250,204,21,0.85)'; x.beginPath(); x.moveTo(tx, ty - r); x.lineTo(tx + r * 0.95, ty + r * 0.65); x.lineTo(tx - r * 0.95, ty + r * 0.65); x.closePath(); x.fill();
  x.fillStyle = '#1f2329'; x.font = `800 ${Math.round(0.8 * k)}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('!', tx, ty + 0.1 * k);
  return canvasTex(c);
}

/** A soft radial glow for the heating zone (additive, unlit). */
function glowTex() {
  const S = 256, c = makeCanvas(S, S), x = c.getContext('2d'), gr = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.75, 'rgba(255,255,255,0.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, S, S);
  return canvasTex(c);
}

/** Digital hot plate, 20 × 22 cm, plate top 3.65 cm: a black glass-ceramic top in a steel trim,
 *  a painted body, and a sloped console with a screen (plate temperature large, setpoint below),
 *  HEAT and HOT TOP lights, a set knob over a printed °C scale, and a power key.
 *  setHeat(0..1)    how far the plate has warmed from room temperature to the setpoint (`heat`)
 *  setTemp(°C)      the plate temperature directly; setSetpoint(°C) the target, to `max` (500); the knob turns to it
 *  HOT TOP stays lit above 50 °C even with the heat off; the zone glows dull red only past ~400 °C.
 *  setpoint: default room temperature, a plate switched off.
 *  anchors.plate    centre of the plate's top (top too, so what is set there rests on it); knob, screen, power
 *  on               switched on as a spec bench starts (default off): v2 (heats), what stands on it
 *                   approaches the setpoint and boils past 100 °C */
export function makeHotPlate(mat, { color = toLinear('#e2735f'), setpoint = ROOM, max = 500, on = false } = {}) {
  const g = new THREE.Group(), W = 20, FOOT = 0.4, TOP = 2.85, PZ = -1, PS = 15.6, PT = 0.5;
  g.add(mesh(sideSlab([[-11, FOOT + 0.3], [11, FOOT + 0.3], [11, 1.1], [7.6, TOP], [-11, TOP]], W, 1.0), mat.make.solid(color, 0.4)));
  feet(mat, g, W / 2 - 2.5, 8.5, FOOT, 0.9);
  const Y = TOP + 0.3;

  const ceramic = live(mat.make.physical({ color: toLinear('#202329'), roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, emissive: 0x000000 }));
  const plate = mesh(rbox(PS, PT, PS, 0.6), ceramic); plate.position.set(0, Y, PZ);
  const trim = mesh(rbox(PS + 0.6, PT * 0.7, PS + 0.6, 0.8), mat.make.standard({ color: toLinear('#b9c0c7'), metalness: 0.85, roughness: 0.3 })); trim.position.set(0, Y - 0.06, PZ);
  const top = Y + PT;
  const print = mesh(new THREE.PlaneGeometry(PS - 0.4, PS - 0.4), mat.make.standard({ map: zonePrint(PS - 0.4), transparent: true, roughness: 0.3, polygonOffset: true, polygonOffsetFactor: -2 }), { cast: false });
  print.rotation.x = -Math.PI / 2; print.position.set(0, top + 0.004, PZ); print.userData.noSketch = true;
  const glowM = live(new THREE.MeshBasicMaterial({ map: glowTex(), color: toLinear('#ff4a1c'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  const glow = mesh(new THREE.PlaneGeometry(11, 11), glowM, { cast: false });
  glow.rotation.x = -Math.PI / 2; glow.position.set(0, top + 0.008, PZ); glow.renderOrder = 2; glow.userData.noSketch = glow.userData.noHL = true;
  g.add(trim, plate, print, glow);

  // console
  const face = slopeFrame(11, 1.1, 7.6, TOP), FW = W - 2, FC = 1024, kx = FW / FC;
  g.add(face.group);
  // the set knob turns from A0 (OFF, lower left) clockwise through 270° to max, lower right
  const KX = 790, KR = 0.85, A0 = -0.75 * Math.PI, ticks = [0, 100, 200, 300, 400, 500].filter((t) => t <= max);
  const fp = printedPanel(mat, FW, face.len - 0.55, FC, (x, cw, ch) => {
    x.fillStyle = '#2b3138'; roundRect(x, 0, 0, cw, ch, 22); x.fill();
    x.font = `700 20px ${FONT}`; x.textBaseline = 'middle'; x.textAlign = 'left';
    x.fillStyle = '#fdba74'; x.fillText('HEAT', 548, ch * 0.32);
    x.fillStyle = '#fca5a5'; x.fillText('HOT TOP', 548, ch * 0.68);
    x.fillStyle = '#94a3b8'; x.textAlign = 'center'; x.fillText('⏻', 960, ch - 18);
    const k = 1 / kx, cy = ch / 2, at = (v, r) => { const a = A0 - 2 * A0 * v; return [KX + Math.sin(a) * r * k, cy - Math.cos(a) * r * k]; };
    const grad = x.createLinearGradient(KX - 1.2 * k, 0, KX + 1.2 * k, 0); grad.addColorStop(0, '#5eead4'); grad.addColorStop(0.55, '#fdba74'); grad.addColorStop(1, '#ef4444');
    x.strokeStyle = grad; x.lineWidth = 0.09 * k; x.lineCap = 'round';
    x.beginPath(); x.arc(KX, cy, (KR + 0.2) * k, A0 - Math.PI / 2, -A0 - Math.PI / 2); x.stroke();
    x.strokeStyle = '#cbd5e1'; x.lineWidth = 0.04 * k;
    for (let i = 0; i <= 20; i++) {
      const v = i / 20, [x0, y0] = at(v, KR + 0.3), [x1, y1] = at(v, KR + (i % 4 ? 0.4 : 0.5));
      if (v * 500 <= max) { x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke(); }
    }
    x.fillStyle = '#e5e7eb'; x.font = `700 ${Math.round(0.26 * k)}px ${FONT}`;
    ticks.forEach((t) => { const [lx, ly] = at(t / max, KR + 0.72); x.fillText(t ? String(t) : 'OFF', lx, ly); });
    x.fillStyle = '#94a3b8'; x.font = `700 ${Math.round(0.2 * k)}px ${FONT}`; x.fillText('°C', KX, cy + (KR + 0.55) * k);
  });
  face.group.add(fp.mesh);
  const pxAt = (px, py) => V3((px - FC / 2) * kx, (fp.ch / 2 - py) * kx, 0);
  const scr = screen(6.2, 2.5, 640);
  scr.mesh.position.copy(pxAt(240, fp.ch / 2)).setZ(0.03); face.group.add(scr.mesh);
  const heatLed = led(mat, '#f97316', 0.22), hotLed = led(mat, '#ef4444', 0.22);
  heatLed.mesh.position.copy(pxAt(522, fp.ch * 0.32)).setZ(0.02); hotLed.mesh.position.copy(pxAt(522, fp.ch * 0.68)).setZ(0.02);
  face.group.add(heatLed.mesh, hotLed.mesh);
  const pk = mesh(rbox(1.3, 0.25, 1.0, 0.25), mat.make.solid(toLinear('#3f4a56'), 0.5));
  pk.rotation.x = Math.PI / 2; pk.position.copy(pxAt(960, fp.ch / 2 - 6)); face.group.add(pk);

  // knob: a ribbed grip over a skirt, a white pointer line on its face
  const knob = new THREE.Group(); knob.position.copy(pxAt(KX, fp.ch / 2)); face.group.add(knob);
  const kd = mat.make.solid(toLinear('#24282e'), 0.5);
  const grip = new THREE.CylinderGeometry(KR * 0.82, KR * 0.88, 0.9, 72, 1), gp = grip.attributes.position;
  for (let i = 0; i < gp.count; i++) {
    const vx = gp.getX(i), vz = gp.getZ(i), r = Math.hypot(vx, vz);
    if (r > 0.05 && Math.abs(Math.abs(gp.getY(i)) - 0.45) < 1e-4) { const f = 1 - 0.07 * (0.5 + 0.5 * Math.cos(Math.atan2(vz, vx) * 18)); gp.setX(i, vx * f); gp.setZ(i, vz * f); }
  }
  grip.computeVertexNormals();
  const gm = mesh(grip, kd); gm.rotation.x = Math.PI / 2; gm.position.z = 0.75;
  const skirt = mesh(new THREE.CylinderGeometry(KR, KR * 1.04, 0.3, 40), kd); skirt.rotation.x = Math.PI / 2; skirt.position.z = 0.15;
  const ptr = mesh(new THREE.BoxGeometry(0.1, KR * 0.6, 0.05), mat.white, { cast: false }); ptr.position.set(0, KR * 0.4, 1.21);
  const tip = mesh(new THREE.BoxGeometry(0.1, 0.22, 0.32), mat.white, { cast: false }); tip.position.set(0, KR * 0.95, 0.15);
  knob.add(gm, skirt, ptr, tip);
  const turn = (sp) => { knob.rotation.z = -(A0 - 2 * A0 * clamp(sp / max)); };

  let last = '';
  const api = {
    group: g, plate, heat: 0, temp: ROOM, setpoint,
    anchors: { plate: V3(0, top, PZ), top: V3(0, top, PZ), screen: face.at(scr.mesh.position.clone().setZ(0.3)), knob: face.at(pxAt(KX, fp.ch / 2).setZ(1.3)), power: face.at(pxAt(960, fp.ch / 2).setZ(0.4)) },
    setHeat(k) { return this.setTemp(ROOM + clamp(k) * (this.setpoint - ROOM)); },
    setSetpoint(t) { this.setpoint = clamp(t, ROOM, max); turn(this.setpoint); return this.setTemp(this.temp); },
    setTemp(t) {
      this.temp = clamp(t, ROOM, max);
      this.heat = this.setpoint > ROOM ? clamp((this.temp - ROOM) / (this.setpoint - ROOM)) : 0;
      const e = clamp((this.temp - 380) / (max - 380)) ** 1.5;
      paint(g, glowM, (m) => { m.opacity = 1.2 * e; });
      paint(g, ceramic, (m) => m.emissive.setRGB(0.07 * e, 0.01 * e, 0.002 * e));
      const heating = this.heat > 0 && this.temp < this.setpoint + 0.5, hot = this.temp > HOT_TOP;
      heatLed.set(heating ? 1 : 0, g); hotLed.set(hot ? 1 : 0, g);
      const key = `${Math.round(this.temp)}|${Math.round(this.setpoint)}|${heating}`;
      if (key === last) return this;
      last = key;
      const { ctx: x, cw, ch } = scr;
      x.fillStyle = '#0b1220'; x.fillRect(0, 0, cw, ch);
      x.textBaseline = 'alphabetic'; x.textAlign = 'right';
      x.fillStyle = hot ? '#ff7a45' : '#5eead4'; x.font = `700 150px ${MONO}`; x.fillText(String(Math.round(this.temp)), 400, 178);
      x.textAlign = 'left'; x.font = `600 44px ${FONT}`; x.fillText('°C', 412, 96);
      x.fillStyle = '#5eead4'; x.font = `700 26px ${FONT}`; x.fillText('SET', 412, 150);
      x.font = `700 38px ${MONO}`; x.fillText(String(Math.round(this.setpoint)), 412, 190);
      x.fillStyle = '#64748b'; x.font = `700 22px ${FONT}`; x.fillText('PLATE', 26, 36);
      if (hot) { x.fillStyle = '#ef4444'; roundRect(x, 26, 214, 92, 34, 8); x.fill(); x.fillStyle = '#fff'; x.font = `800 24px ${FONT}`; x.fillText('HOT', 42, 240); }
      if (heating) { x.fillStyle = '#fb923c'; x.font = `700 24px ${FONT}`; x.fillText('HEATING', 140, 240); }
      scr.tex.needsUpdate = true;
      return this;
    },
  };
  turn(api.setpoint); api.setTemp(ROOM);
  const apply = (s) => { if (s.setpoint !== api.setpoint) api.setSetpoint(s.setpoint); api.setHeat(s.on >= 0.5 ? 1 : 0); };
  return prop(api, [heats({ setpoint, on, min: ROOM, max, coupling: 'air', apply })]);
}
