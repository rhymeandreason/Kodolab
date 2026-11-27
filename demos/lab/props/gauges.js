/* Hand-held measuring tools: spring scale (newton meter), kitchen scale, stopwatch, digital
 * caliper, hand lens.
 *
 *   const ns = makeSpringScale(mat, { size: 10 });  ns.setForce(4.2);   // hangs from anchors.top
 *   const ks = makeKitchenScale(mat);  ks.setMass(250);  ks.tare();  ks.setUnit('oz');
 *   const sw = makeStopwatch(mat);  sw.setTime(83.47);  sw.setPress('start', 1);
 *   const cal = makeCaliper(mat);  cal.setGap(23.5);   // mm between the outside jaws
 *   const lens = makeHandLens(mat, { size: 75 });
 *
 * Origins: centre of the base, except the spring scale (the top of its ring's inside, where a
 * hook holds it; it hangs down -y) and the caliper (on the bench under the fixed jaw's face). */
import * as THREE from 'three';
import { V3, clamp } from '../core/math.js';
import { FONT, roundRect } from '../core/canvas.js';
import { mesh, rbox, lathe, wrapLabel } from '../core/geometry.js';
import { toLinear } from '../materials.js';
import { MONO, screen, printedPanel, feet } from './instruments.js';
import { merge } from './shapes.js';

const css = (lin) => '#' + new THREE.Color(lin).convertLinearToSRGB().getHexString();

/** A reflective LCD: grey-green ground, faint unlit segments behind the digits. */
function lcd(scr, big, ghost, { unit = '', top = [], size = 0.62, right = 0.86, base = 0.74 } = {}) {
  const { ctx: x, cw, ch } = scr;
  x.fillStyle = '#b4c1a6'; x.fillRect(0, 0, cw, ch);
  x.font = `700 ${Math.round(ch * size)}px ${MONO}`; x.textAlign = 'right'; x.textBaseline = 'alphabetic';
  x.fillStyle = 'rgba(29,38,23,0.06)'; x.fillText(ghost, cw * right, ch * base);
  x.fillStyle = '#1d2617'; x.fillText(big, cw * right, ch * base);
  if (unit) { x.font = `700 ${Math.round(ch * 0.22)}px ${FONT}`; x.textAlign = 'left'; x.fillText(unit, cw * right + cw * 0.015, ch * base); }
  x.font = `700 ${Math.round(ch * 0.13)}px ${FONT}`; x.textAlign = 'left';
  top.forEach(([s, px]) => x.fillText(s, cw * px, ch * 0.2));
  scr.tex.needsUpdate = true;
}

/** A helix of wire from y0 to y1 about the y axis. */
function helixGeo(r, wire, y0, y1, turns) {
  const c = new THREE.Curve();
  c.getPoint = (t, out = V3()) => out.set(r * Math.cos(t * turns * 2 * Math.PI), y0 + (y1 - y0) * t, r * Math.sin(t * turns * 2 * Math.PI));
  return new THREE.TubeGeometry(c, Math.round(turns * 18), wire, 6);
}

const SPRING_CAPS = { 5: '#8cc084', 10: '#6f8fd8', 20: '#e0909c' };

/** Spring scale (newton meter), 0 to `size` N (5, 10 default, or 20), 25 cm: a steel ring on a
 *  knurled zero-adjust cap, a clear barrel printed with the N scale, the spring inside it pulling
 *  an orange indicator disc, a steel rod out through the bottom cap to the hook. The end caps take
 *  the size's colour (5 green, 10 blue, 20 pink), as school sets colour-code their ranges.
 *  Origin at the top of the ring's inside: it hangs down -y.
 *  setForce(N)   stretches the spring; the disc's top edge reads N on the scale (stops at size)
 *  anchors       top (the ring, origin), tip (the hook's seat, follows the force) */
export function makeSpringScale(mat, { size = 10, color } = {}) {
  const N = SPRING_CAPS[size] ? size : 10, g = new THREE.Group();
  const R = 1.0, RI = 0.9, Y0 = -6.5, TRAVEL = 11, ROD = 15.7;
  const capM = mat.make.solid(toLinear(color || SPRING_CAPS[N]), 0.4, { flatShading: true });
  const ring = mesh(new THREE.TorusGeometry(0.8, 0.12, 12, 36), mat.steel); ring.position.y = -0.68;
  const shank = mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.8, 12), mat.steel); shank.position.y = -1.9;
  const top = mesh(lathe([[0.001, -3.8], [1.1, -3.8], [1.16, -3.7], [1.16, -2.5], [1.04, -2.28], [0.5, -2.2], [0.001, -2.2]], 40), capM);
  const bot = mesh(lathe([[0.17, -20.5], [1.06, -20.5], [1.12, -20.4], [1.12, -19.4], [1.0, -19.3], [0.17, -19.3], [0.17, -20.5]], 40), capM);
  const barrel = mesh(lathe([[R, -19.6], [R, -3.6], [RI, -3.6], [RI, -19.6]], 48), mat.make.plastic({ opacity: 0.22 }), { cast: false });
  barrel.renderOrder = 3;
  g.add(ring, shank, top, bot, barrel);

  // the scale printed on the front of the barrel: ticks on the left, the right left clear to see the disc
  const y0 = Y0 - TRAVEL - 0.6, y1 = Y0 + 0.9, major = N === 20 ? 2 : 1, minor = N === 5 ? 0.1 : N === 10 ? 0.2 : 0.5;
  g.add(wrapLabel({
    rTop: R + 0.012, rBot: R + 0.012, y0, y1, arc: 1.3, center: 0.3, w: 256, order: 5,
    draw: (x, w, h) => {
      x.clearRect(0, 0, w, h);
      const py = (n) => ((y1 - (Y0 - (n / N) * TRAVEL)) / (y1 - y0)) * h;
      x.fillStyle = '#1b2230'; x.textAlign = 'right'; x.textBaseline = 'middle';
      x.font = `700 40px ${FONT}`;
      for (let i = 0; i <= Math.round(N / minor); i++) {
        const n = i * minor, maj = Math.abs(n / major - Math.round(n / major)) < 1e-6, half = !maj && Math.abs((n * 2) / major - Math.round((n * 2) / major)) < 1e-6;
        const len = maj ? 70 : half ? 50 : 32;
        x.fillRect(112, py(n) - (maj ? 2.5 : 1.5), len, maj ? 5 : 3);
        if (maj) x.fillText(String(Math.round(n)), 104, py(n));
      }
      x.font = `800 34px ${FONT}`; x.textAlign = 'center'; x.fillText('N', 140, py(N) + 64);
      x.font = `700 20px ${FONT}`; x.fillText(`${N} N`, 140, 26);
    },
  }));

  // the moving part: indicator disc, rod and hook
  const slide = new THREE.Group(); g.add(slide);
  const disc = mesh(new THREE.CylinderGeometry(RI - 0.04, RI - 0.04, 0.34, 36), mat.make.solid(toLinear('#f08a4b'), 0.4)); disc.position.y = -0.17;
  const line = mesh(new THREE.TorusGeometry(RI - 0.05, 0.03, 6, 36), mat.make.solid(toLinear('#b4231f'), 0.5), { cast: false }); line.rotation.x = Math.PI / 2;
  const rod = mesh(new THREE.CylinderGeometry(0.12, 0.12, ROD, 12), mat.steel); rod.position.y = -ROD / 2;
  const hookPath = new THREE.CatmullRomCurve3([V3(0, -ROD + 0.1, 0), V3(0, -ROD - 0.6, 0), V3(0.05, -ROD - 1.3, 0), V3(0.45, -ROD - 1.75, 0), V3(0.85, -ROD - 1.45, 0), V3(0.9, -ROD - 0.95, 0)]);
  const hook = mesh(new THREE.TubeGeometry(hookPath, 40, 0.1, 8), mat.steel);
  const tipEnd = mesh(new THREE.SphereGeometry(0.1, 10, 8), mat.steel); tipEnd.position.set(0.9, -ROD - 0.95, 0);
  slide.add(disc, line, rod, hook, tipEnd);
  const spring = mesh(new THREE.BufferGeometry(), mat.make.standard({ color: toLinear('#c9cfd6'), metalness: 0.85, roughness: 0.3 }));
  g.add(spring);

  const api = {
    group: g, slide, force: 0, size: N,
    anchors: { top: V3(0, 0, 0), tip: V3(0.45, Y0 - ROD - 1.65, 0) },
    setForce(f) {
      this.force = clamp(f, 0, N);
      const y = Y0 - (this.force / N) * TRAVEL;
      slide.position.y = y;
      this.anchors.tip.y = y - ROD - 1.65;
      spring.geometry.dispose();
      spring.geometry = helixGeo(0.6, 0.05, -3.85, y + 0.04, 16);
      return this;
    },
  };
  api.setForce(0);
  return api;
}

/** Digital kitchen scale, 5 kg × 1 g, 16 × 21 cm, 2.5 cm tall: a rounded slab on four feet, a
 *  brushed stainless platform raised on its back two thirds, a front strip with the LCD and two
 *  touch keys (UNIT, TARE) printed under the finish.
 *  setMass(g)     the gross load; shows it less the tare, 1 g (or 0.05 oz)
 *  tare(g)        zeroes on g (default: the last load); tare(0) clears it
 *  setUnit(u)     'g' (default) or 'oz';  setPower(on) blanks the screen
 *  anchors        top (platform centre), screen, tare */
export function makeKitchenScale(mat, { color = toLinear('#7fb3d9') } = {}) {
  const g = new THREE.Group(), W = 16, D = 21, FOOT = 0.3, H = 1.8, TOP = FOOT + H, PZ = -2.4, PD = 15;
  feet(mat, g, W / 2 - 1.6, D / 2 - 1.6, FOOT, 0.6);
  const body = mesh(rbox(W, H, D, 2.2), mat.make.physical({ color, roughness: 0.38, clearcoat: 0.35, clearcoatRoughness: 0.4 }));
  body.position.y = FOOT + 0.02; g.add(body);
  const ss = mat.make.standard({ color: toLinear('#d6dce2'), metalness: 0.85, roughness: 0.32 });
  const seat = mesh(rbox(W - 2.2, 0.3, PD - 0.6, 1.4), mat.make.solid(toLinear('#2b3138'), 0.5)); seat.position.set(0, TOP - 0.1, PZ);
  const plat = mesh(rbox(W - 1.2, 0.32, PD, 1.8), ss); plat.position.set(0, TOP + 0.18, PZ);
  g.add(seat, plat);

  // front strip: a dark window round the LCD, then the two keys
  const FZ = PZ + PD / 2 + (D / 2 - PZ - PD / 2) / 2 + 0.05, S = new THREE.Group();
  S.position.set(0, TOP + 0.022, FZ); S.rotation.x = -Math.PI / 2; g.add(S);
  const win = printedPanel(mat, 12.4, 2.9, 1024, (x, cw, ch) => { x.fillStyle = '#20262d'; roundRect(x, 0, 0, cw, ch, 60); x.fill(); });
  win.mesh.material.transparent = true; win.mesh.position.x = 0; S.add(win.mesh);
  const scr = screen(6.4, 2.1, 512); scr.mesh.position.set(-2.4, 0, 0.008); S.add(scr.mesh);
  const keys = [['UNIT', 2.6], ['TARE', 4.75]];
  keys.forEach(([s, px]) => {
    const k = printedPanel(mat, 1.8, 1.8, 128, (x, cw) => {
      x.clearRect(0, 0, cw, cw);
      x.strokeStyle = '#f4f8fb'; x.lineWidth = 7; x.beginPath(); x.arc(64, 54, 34, 0, 2 * Math.PI); x.stroke();
      x.fillStyle = '#f4f8fb'; x.font = `700 22px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(s === 'TARE' ? '→0←' : 'g/oz', 64, 55); x.font = `700 19px ${FONT}`; x.fillText(s, 64, 112);
    });
    k.mesh.material.transparent = true; k.mesh.position.set(px, 0, 0.008); k.mesh.renderOrder = 6; S.add(k.mesh);
  });

  let gross = 0, tareG = 0, unit = 'g', on = true, last = '';
  const draw = () => {
    const net = gross - tareG, key = `${net}|${unit}|${on}|${tareG}`;
    if (key === last) return;
    last = key;
    if (!on) { scr.ctx.fillStyle = '#9eab92'; scr.ctx.fillRect(0, 0, scr.cw, scr.ch); scr.tex.needsUpdate = true; return; }
    const v = unit === 'oz' ? (Math.round(net / 28.3495 / 0.05) * 0.05).toFixed(2) : String(Math.round(net));
    lcd(scr, v, unit === 'oz' ? '88.88' : '8888', { unit, size: 0.66, right: 0.8, base: 0.8, top: tareG ? [['NET', 0.05]] : [] });
  };
  const api = {
    group: g, platform: plat,
    anchors: { top: V3(0, TOP + 0.5, PZ), screen: V3(-2.4, TOP + 0.03, FZ), tare: V3(4.75, TOP + 0.03, FZ) },
    setMass(gr) { gross = gr || 0; draw(); return this; },
    tare(gr = gross) { tareG = gr || 0; draw(); return this; },
    setUnit(u) { unit = u === 'oz' ? 'oz' : 'g'; draw(); return this; },
    setPower(v) { on = !!v; last = ''; draw(); return this; },
  };
  draw();
  return api;
}

/** Handheld digital stopwatch, 6.6 × 7.6 cm, 1.6 cm at the crown, lying face up with its top toward
 *  -z: an oval pebble body (bevelled rim, domed shoulders, a flat crown carrying the face), the LCD
 *  (mm:ss and hundredths, or h:mm:ss past an hour), big START/STOP and LAP/RESET buttons below it,
 *  MODE between them, a lug at the top with a short lanyard loop lying on the bench.
 *  color option for the body.
 *  setTime(s)           the reading;  setLap(on) shows LAP over a frozen split
 *  setPress(name, k)    'start' | 'lap' | 'mode', 0 up … 1 pressed
 *  anchors              screen, start, lap, mode, end (the lug) */
export function makeStopwatch(mat, { color = toLinear('#5fb3c9') } = {}) {
  const g = new THREE.Group(), SX = 0.985, SZ = 1.14, TOP = 1.6;
  const prof = [[0.001, 0.02], [2.95, 0.02], [3.2, 0.13], [3.28, 0.38], [3.2, 0.72], [2.97, 1.1], [2.68, 1.42], [2.45, TOP], [0.001, TOP]];
  const body = mesh(lathe(prof, 72), mat.make.physical({ color, roughness: 0.35, clearcoat: 0.45, clearcoatRoughness: 0.3 }));
  body.scale.set(SX, 1, SZ); g.add(body);

  // the face on the flat crown, top toward -z (face y is -z)
  const F = new THREE.Group(); F.position.y = TOP; F.rotation.x = -Math.PI / 2; g.add(F);
  const face = printedPanel(mat, 3.8, 4.5, 512, (x, cw, ch) => {
    x.fillStyle = '#2a3038'; roundRect(x, 0, 0, cw, ch, 130); x.fill();
    x.fillStyle = '#7dd3e4'; x.font = `800 24px ${FONT}`; x.textAlign = 'center'; x.fillText('SPLIT · 1/100 s', cw / 2, 46);
    x.fillStyle = '#cfd8e2'; x.font = `700 21px ${FONT}`;
    x.fillText('LAP/RESET', cw * 0.24, ch * 0.96); x.fillText('START/STOP', cw * 0.76, ch * 0.96); x.fillText('MODE', cw / 2, ch * 0.96);
  });
  face.mesh.material.transparent = true; face.mesh.position.z = 0.012; F.add(face.mesh);
  const scr = screen(3.3, 1.5, 512); scr.mesh.position.set(0, 0.85, 0.03); F.add(scr.mesh);

  const dark = mat.make.solid(toLinear('#2a3038'), 0.45), btns = {};
  const button = (name, x, z, r, m) => {
    const p = new THREE.Group(); p.position.set(x, TOP, z); g.add(p);
    const collar = mesh(lathe([[r + 0.12, 0], [r + 0.14, 0.12], [r + 0.04, 0.18], [r + 0.04, 0.02]], 32), mat.chrome);
    const cap = mesh(lathe([[0.001, 0], [r, 0], [r, 0.2], [r * 0.85, 0.3], [0.001, 0.34]], 32), m);
    const b = new THREE.Group(); b.add(cap); b.position.y = 0.05; p.add(collar, b);
    btns[name] = { obj: b, rest: 0.05, travel: 0.12, at: p };
  };
  button('start', 0.98, 1.05, 0.5, mat.make.solid(toLinear('#f08a4b'), 0.4));
  button('lap', -0.98, 1.05, 0.5, mat.make.solid(toLinear('#e6ebf0'), 0.4));
  button('mode', 0, 1.1, 0.26, mat.make.solid(toLinear('#5b6b7d'), 0.4));

  // lug at the top edge, a cord loop through it
  const LZ = -3.27 * SZ - 0.18;
  const lug = mesh(new THREE.TorusGeometry(0.38, 0.15, 10, 24), mat.make.physical({ color, roughness: 0.35, clearcoat: 0.45 }));
  lug.rotation.y = Math.PI / 2; lug.position.set(0, 0.5, LZ); g.add(lug);
  const cord = new THREE.CatmullRomCurve3([V3(0, 0.55, LZ - 0.05), V3(0.35, 0.2, LZ - 1.0), V3(0.9, 0.11, LZ - 2.6), V3(0.7, 0.11, LZ - 4.6), V3(0, 0.11, LZ - 5.3), V3(-0.7, 0.11, LZ - 4.6), V3(-0.9, 0.11, LZ - 2.6), V3(-0.35, 0.2, LZ - 1.0)], true, 'centripetal');
  g.add(mesh(new THREE.TubeGeometry(cord, 120, 0.08, 8, true), mat.make.solid(toLinear('#2f4a6b'), 0.7)));
  const bead = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.5, 14), dark); bead.rotation.x = Math.PI / 2 - 0.15; bead.position.set(0, 0.22, LZ - 1.0); g.add(bead);

  let t = 0, lap = false;
  const draw = () => {
    const s = Math.max(0, t), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = Math.floor(s % 60), hh = Math.floor((s * 100) % 100);
    const p2 = (n) => String(n).padStart(2, '0');
    const big = h ? `${h}:${p2(m)}:${p2(sec)}` : `${p2(m)}:${p2(sec)}`;
    lcd(scr, big, h ? '8:88:88' : '88:88', { size: 0.5, right: 0.78, base: 0.78, top: [['CHR', 0.05], ...(lap ? [['LAP', 0.3]] : [])] });
    if (!h) { const x = scr.ctx; x.font = `700 ${Math.round(scr.ch * 0.3)}px ${MONO}`; x.textAlign = 'left'; x.fillStyle = '#1d2617'; x.fillText(p2(hh), scr.cw * 0.8, scr.ch * 0.78); scr.tex.needsUpdate = true; }
  };
  const tipOf = (b) => b.at.position.clone().add(V3(0, 0.4, 0));
  g.updateMatrixWorld(true);
  const api = {
    group: g, buttons: btns, time: 0,
    anchors: { screen: V3(0, TOP + 0.05, -0.85), mode: tipOf(btns.mode), start: tipOf(btns.start), lap: tipOf(btns.lap), end: V3(0, 0.5, LZ) },
    setTime(s) { t = s; this.time = s; draw(); return this; },
    setLap(v) { lap = !!v; draw(); return this; },
    setPress(name, k) {
      const b = btns[name]; if (!b) return this;
      b.obj.position.y = b.rest - b.travel * clamp(k);
      return this;
    },
  };
  draw();
  return api;
}

/** Digital vernier caliper, 150 mm, 23 cm long, lying face up with the jaws toward +z: a stainless
 *  beam engraved in mm, the fixed outside jaw and inside knife at its head, a slider carrying the
 *  matching jaws, a yellow housing with the LCD and ON/OFF, ZERO, mm/in keys, a thumb roller under
 *  it, a lock screw on top, and the depth rod sliding out of the beam's far end.
 *  Origin on the bench under the fixed outside jaw's measuring face, at the beam's lower edge; the
 *  beam runs +x.
 *  setGap(mm)    0 to 150: the slider, roller, depth rod and readout follow; gap reads it back
 *  zero()        the readout zeroes at the current opening;  setUnit('mm' | 'in')
 *  anchors       center (between the outside jaw faces, follows), end (depth rod tip, follows), screen */
export function makeCaliper(mat, { color = toLinear('#e8c15a') } = {}) {
  const g = new THREE.Group(), F = new THREE.Group(), MAX = 150, BEAM = 23;
  F.rotation.x = -Math.PI / 2; F.position.y = -0.1; g.add(F);   // face +z, jaws -y, laid face up
  const steel = mat.make.standard({ color: toLinear('#d4dae0'), metalness: 0.85, roughness: 0.3 });
  const ext = (pts, z0, z1, m, b = 0.02) => {
    const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    const geo = new THREE.ExtrudeGeometry(s, { depth: z1 - z0 - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 1 });
    geo.translate(0, 0, z0 + b); geo.computeVertexNormals();
    return mesh(geo, m);
  };
  // beam and fixed jaws
  F.add(ext([[-2, 1.6], [BEAM, 1.6], [BEAM, 0], [0, 0], [0, -3.6], [-0.15, -4.0], [-1.1, -3.2], [-1.7, -0.6], [-2, 0]], 0.25, 0.6, steel));
  F.add(ext([[0, 1.45], [0, 2.9], [0.12, 3.15], [0.3, 3.15], [0.95, 1.9], [0.95, 1.45]], 0.27, 0.42, steel));
  const scale = printedPanel(mat, BEAM - 0.5, 0.6, 2048, (x, cw, ch) => {
    x.clearRect(0, 0, cw, ch);
    const px = (mm) => ((mm / 10 - 0.2 + 0.25) / (BEAM - 0.5)) * cw;
    x.fillStyle = '#2a2f36'; x.textAlign = 'center'; x.textBaseline = 'top'; x.font = `700 ${Math.round(ch * 0.36)}px ${FONT}`;
    for (let mm = 0; mm <= MAX; mm++) {
      const L = mm % 10 === 0 ? 0.5 : mm % 5 === 0 ? 0.36 : 0.24;
      x.fillRect(px(mm) - 1.2, 0, 2.4, ch * L);
      if (mm % 10 === 0 && mm) x.fillText(String(mm / 10), px(mm), ch * 0.56);
    }
  });
  scale.mesh.material.transparent = true; scale.mesh.position.set((BEAM - 0.5) / 2 - 0.25, 1.28, 0.615); F.add(scale.mesh);

  // slider: built at gap = 0, then moved along x
  const S = new THREE.Group(); F.add(S);
  S.add(ext([[0, 0.02], [0, -3.6], [0.15, -4.0], [1.1, -3.2], [1.7, -0.6], [2.2, -0.3], [2.2, 0.02]], 0.25, 0.6, steel));
  S.add(ext([[0, 1.45], [0, 2.9], [-0.12, 3.15], [-0.3, 3.15], [-0.95, 1.9], [-0.95, 1.45]], 0.43, 0.62, steel));
  const frame = mesh(rbox(7.7, 0.61, 2.2, 0.15), steel); frame.rotation.x = Math.PI / 2; frame.position.set(3.65, 0.8, 0.12); S.add(frame);
  const house = mesh(rbox(6.0, 0.86, 3.3, 0.6), mat.make.physical({ color, roughness: 0.4, clearcoat: 0.3, clearcoatRoughness: 0.4 }));
  house.rotation.x = Math.PI / 2; house.position.set(3.9, 0.85, 0.7); S.add(house);
  const plate = printedPanel(mat, 5.3, 2.7, 512, (x, cw, ch) => {
    x.fillStyle = '#2b3138'; roundRect(x, 0, 0, cw, ch, 36); x.fill();
    x.fillStyle = '#e8edf2'; x.font = `700 26px ${FONT}`; x.textAlign = 'center';
    [['ON/OFF', 0.2], ['ZERO', 0.5], ['mm/in', 0.8]].forEach(([s, f]) => x.fillText(s, cw * f, ch * 0.95));
  });
  plate.mesh.material.transparent = true; plate.mesh.position.set(3.9, 0.85, 1.575); S.add(plate.mesh);
  const scr = screen(4.4, 1.35, 512); scr.mesh.position.set(3.9, 1.25, 1.59); S.add(scr.mesh);
  [0.2, 0.5, 0.8].forEach((f) => {
    const k = mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.16, 20), mat.make.solid(toLinear(f === 0.5 ? '#f08a4b' : '#5b6b7d'), 0.45));
    k.rotation.x = Math.PI / 2; k.position.set(3.9 - 2.65 + 5.3 * f, 0.15, 1.64); S.add(k);
  });
  const knurl = (r, h) => {
    const parts = [new THREE.CylinderGeometry(r, r, h, 32)];
    for (let i = 0; i < 28; i++) { const b = new THREE.BoxGeometry(0.06, h * 0.9, 0.06); b.translate(r, 0, 0); b.rotateY((i / 28) * 2 * Math.PI); parts.push(b); }
    return merge(parts);
  };
  const roller = mesh(knurl(0.55, 0.36), mat.make.standard({ color: toLinear('#c2c9d0'), metalness: 0.8, roughness: 0.35 }));
  roller.rotation.x = Math.PI / 2; roller.position.set(1.55, -0.7, 0.42); S.add(roller);
  const lock = mesh(knurl(0.32, 0.5), mat.make.standard({ color: toLinear('#c2c9d0'), metalness: 0.8, roughness: 0.35 }));
  lock.position.set(5.6, 2.15, 0.42); S.add(lock);
  const rodL = BEAM - 7.3, rod = mesh(new THREE.BoxGeometry(rodL, 0.3, 0.1), steel); rod.position.set(7.3 + rodL / 2, 0.8, 0.19); S.add(rod);

  let gap = 0, zeroAt = 0, unit = 'mm', last = '';
  const draw = () => {
    const v = (gap - zeroAt) / (unit === 'in' ? 25.4 : 1), str = unit === 'in' ? v.toFixed(4) : v.toFixed(2), key = str + unit;
    if (key === last) return;
    last = key;
    lcd(scr, str, unit === 'in' ? '8.8888' : '888.88', { unit, size: 0.62, right: 0.8, base: 0.8 });
  };
  const at = (x, y, z) => V3(x, z - 0.1, -y);   // face-frame point → prop space
  const api = {
    group: g, slider: S, gap: 0,
    get open() { return this.gap; },   // alias, removed after migration
    anchors: { center: at(0, -2, 0.42), end: at(BEAM, 0.8, 0.19), screen: at(3.9, 1.25, 1.6) },
    setGap(mm) {
      gap = clamp(mm, 0, MAX); this.gap = gap;
      S.position.x = gap / 10; roller.rotation.y = -gap / 10 / 0.55;
      this.anchors.center.x = gap / 20; this.anchors.end.x = BEAM + gap / 10;
      draw(); return this;
    },
    setOpen(mm) { return this.setGap(mm); },   // alias, removed after migration
    zero() { zeroAt = gap; draw(); return this; },
    setUnit(u) { unit = u === 'in' ? 'in' : 'mm'; draw(); return this; },
  };
  api.setGap(0);
  return api;
}

/** Hand lens (reading magnifier), lying flat: a biconvex glass lens `size` mm across (50 or 75,
 *  default 75) in a coloured channel rim, a ferrule neck and a tapered oval handle along +x.
 *  anchors center (the lens centre, top face), end (the handle's end) */
export function makeHandLens(mat, { size = 75, color = toLinear('#e07a63') } = {}) {
  const g = new THREE.Group(), RL = size / 20, RO = RL + 0.35, LEN = size >= 75 ? 11 : 9, Y = 0.62;
  const glass = mesh(lathe([[0.001, -0.32], [RL * 0.5, -0.27], [RL * 0.85, -0.15], [RL, -0.08], [RL, 0.08], [RL * 0.85, 0.15], [RL * 0.5, 0.27], [0.001, 0.32]], 64), mat.make.glass({ opacity: 0.22 }), { cast: false });
  glass.position.y = Y; glass.renderOrder = 3;
  const plastic = mat.make.physical({ color, roughness: 0.35, clearcoat: 0.4, clearcoatRoughness: 0.3 });
  const rim = mesh(lathe([[RL - 0.12, -0.18], [RL - 0.12, -0.36], [RO - 0.1, -0.45], [RO, -0.3], [RO, 0.3], [RO - 0.1, 0.45], [RL - 0.12, 0.36], [RL - 0.12, 0.18]], 72), plastic);
  rim.position.y = Y;
  g.add(glass, rim);
  const H = new THREE.Group(); H.position.set(RO - 0.15, Y, 0); H.rotation.z = -Math.PI / 2; g.add(H);
  H.add(mesh(lathe([[0.001, 0], [0.42, 0], [0.42, 0.9], [0.5, 1.0], [0.5, 1.5], [0.001, 1.5]], 28), plastic));
  const grip = mesh(lathe([[0.001, 1.4], [0.55, 1.4], [0.62, 1.7], [0.7, 3], [0.66, LEN * 0.7], [0.6, LEN - 0.4], [0.45, LEN - 0.08], [0.001, LEN]], 32), plastic);
  grip.scale.set(0.8, 1, 1); H.add(grip);
  const band = mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.3, 28), mat.make.solid(toLinear('#2b3138'), 0.4)); band.position.y = 1.62; band.scale.set(0.8, 1, 1); H.add(band);
  return { group: g, lens: glass, anchors: { center: V3(0, Y + 0.32, 0), end: V3(RO - 0.15 + LEN, Y, 0) } };
}
