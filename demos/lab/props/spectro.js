/* Spectrophotometry: a benchtop visible spectrophotometer and the 13 × 100 mm round cuvette it reads.
 *
 *   const spec = makeSpectrophotometer(mat);   // origin at the centre of its base, display facing +Z
 *   spec.setReading({ nm: 605, mode: '%T', value: 42.3 });   // value null shows dashes
 *   spec.setOpen(1);                           // 0 closed … 1 open on its hinge; spec.open reads it
 *   cuv.group.position.copy(spec.anchors.well); spec.group.add(cuv.group);   // index mark toward +Z
 *
 *   const cuv = makeCuvette(mat, { label: '2' });   // origin at the lowest point of the bottom
 *   cuv.liquid.setVolume(5); cuv.liquid.setColor(0x2f52c9); cuv.liquid.setCloud(0.3);
 *   cuv.setFoil(k); cuv.setFilm(true);
 *
 * Spectrophotometer, cm: 28 wide × 24 deep, the deck at y 11.5 and the sloped panel down to 4.8 at
 * the front; the sample lid stands 2.5 above the deck. The well takes a 13 mm tube to y 3.4 (its
 * anchor), so a 10 cm cuvette stands 1.45 above the collar, its index mark lined up with the white
 * tick on the collar's front. The wavelength knob turns with setReading's nm.
 *
 * Cuvette, cm: glass 1.3 outer × 10, bore 1.1, a flattened round bottom with the inner floor at
 * y 0.1. 5 mL stands 5.35 above the floor. The foil and the film are the chromatography strip's
 * pattern: one shader uniform shared by every material copy, so setFoil reaches the copies
 * ix.register makes. Rack: makeTubeRack(mat, { holes: 5, spacing: 2.6, holeR: 0.8 }).
 */
import * as THREE from 'three';
import { V3, clamp, lerp } from '../core/math.js';
import { makeCanvas, canvasTex, FONT, roundRect } from '../core/canvas.js';
import { mesh, lathe, rbox, roundedRectShape, wrapLabel } from '../core/geometry.js';
import { makeLiquid } from '../core/liquid.js';
import { seeded } from '../core/random.js';
import { toLinear } from '../materials.js';

const MONO = `'JetBrains Mono', ui-monospace, monospace`;

/* ------------------------------------------------------------------ seven-segment display */

const SEGS = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g', ' ': '' };

/** One digit cell at (x, y) top-left, w × h, italic by `skew` (x shift per unit of height above the base). */
function segDigit(c, x, y, w, h, t, ch, dp, { on, ghost, glow, skew = 0.08 }) {
  const g = t * 0.14, m = y + h / 2;
  const P = (px, py) => [px + (y + h - py) * skew, py];
  const hz = (x0, x1, yy) => [P(x0 + g, yy), P(x0 + t / 2 + g, yy - t / 2), P(x1 - t / 2 - g, yy - t / 2), P(x1 - g, yy), P(x1 - t / 2 - g, yy + t / 2), P(x0 + t / 2 + g, yy + t / 2)];
  const vt = (xx, y0, y1) => [P(xx, y0 + g), P(xx + t / 2, y0 + t / 2 + g), P(xx + t / 2, y1 - t / 2 - g), P(xx, y1 - g), P(xx - t / 2, y1 - t / 2 - g), P(xx - t / 2, y0 + t / 2 + g)];
  const x0 = x + t / 2, x1 = x + w - t / 2, y0 = y + t / 2, y1 = y + h - t / 2;
  const S = { a: hz(x0, x1, y0), d: hz(x0, x1, y1), g: hz(x0, x1, m), f: vt(x0, y0, m), b: vt(x1, y0, m), e: vt(x0, m, y1), c: vt(x1, m, y1) };
  const lit = SEGS[ch] || '';
  const poly = (pts) => { c.beginPath(); pts.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py))); c.closePath(); c.fill(); };
  const dot = () => { const [px, py] = P(x + w + t * 0.55, y1); c.beginPath(); c.arc(px, py, t * 0.55, 0, Math.PI * 2); c.fill(); };
  c.fillStyle = ghost;
  Object.values(S).forEach(poly); dot();
  c.fillStyle = on; c.shadowColor = glow; c.shadowBlur = t * 1.1;
  for (const k of lit) poly(S[k]);
  if (dp) dot();
  c.shadowBlur = 0;
}

/** A value as up to n {ch, dp} cells, right-aligned: drops decimals until it fits. */
function cells(value, decimals, n) {
  if (value == null || !isFinite(value)) return Array.from({ length: n }, () => ({ ch: '-', dp: false }));
  for (let d = decimals; d >= 0; d--) {
    const s = value.toFixed(d), out = [];
    for (const ch of s) { if (ch === '.') out[out.length - 1].dp = true; else out.push({ ch, dp: false }); }
    if (out.length <= n) { while (out.length < n) out.unshift({ ch: ' ', dp: false }); return out; }
  }
  return Array.from({ length: n }, () => ({ ch: '-', dp: false }));
}

const LCD = { on: '#dcfbff', glow: 'rgba(95, 222, 255, 0.85)', ghost: 'rgba(120, 200, 230, 0.075)', dim: 'rgba(150, 214, 236, 0.32)' };

function drawLcd(c, W, H, { nm, mode, value }) {
  const bg = c.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0c171c'); bg.addColorStop(1, '#08110f');
  c.fillStyle = bg; c.fillRect(0, 0, W, H);
  const vg = c.createRadialGradient(W * 0.45, H * 0.4, H * 0.2, W * 0.5, H * 0.5, W * 0.7);
  vg.addColorStop(0, 'rgba(40, 90, 110, 0.10)'); vg.addColorStop(1, 'rgba(0, 0, 0, 0.35)');
  c.fillStyle = vg; c.fillRect(0, 0, W, H);
  const abs = mode === 'Abs';
  // top row: λ and the wavelength, the mode annunciators
  c.textBaseline = 'alphabetic'; c.textAlign = 'left';
  c.fillStyle = LCD.dim; c.font = `500 ${H * 0.1}px ${FONT}`;
  c.fillText('λ', W * 0.045, H * 0.235);
  const sw = H * 0.085, sh = H * 0.15, st = H * 0.024;
  cells(nm, 0, 3).forEach((cl, i) => segDigit(c, W * 0.1 + i * sw * 1.42, H * 0.09, sw, sh, st, cl.ch, false, LCD));
  c.fillStyle = LCD.on; c.font = `600 ${H * 0.075}px ${FONT}`;
  c.fillText('nm', W * 0.1 + 3 * sw * 1.42 + H * 0.02, H * 0.235);
  const ann = (txt, x, active) => {
    c.font = `700 ${H * 0.07}px ${FONT}`;
    const tw = c.measureText(txt).width, pw = tw + H * 0.07, ph = H * 0.105, y = H * 0.09;
    c.strokeStyle = active ? LCD.on : LCD.ghost; c.lineWidth = H * 0.008;
    roundRect(c, x - pw, y, pw, ph, ph * 0.22); c.stroke();
    c.fillStyle = active ? LCD.on : LCD.ghost; c.textAlign = 'center';
    if (active) { c.shadowColor = LCD.glow; c.shadowBlur = H * 0.02; }
    c.fillText(txt, x - pw / 2, y + ph * 0.74);
    c.shadowBlur = 0; c.textAlign = 'left';
    return x - pw - H * 0.035;
  };
  ann('%T', ann('ABS', W * 0.955, abs), !abs);
  c.fillStyle = 'rgba(120, 200, 230, 0.12)'; c.fillRect(W * 0.045, H * 0.28, W * 0.91, H * 0.006);
  // the reading
  const dw = H * 0.3, dh = H * 0.52, dt = H * 0.075, gap = dw * 0.34;
  const list = cells(value, abs ? 3 : 1, 4), x0 = W * 0.06;
  list.forEach((cl, i) => segDigit(c, x0 + i * (dw + gap), H * 0.375, dw, dh, dt, cl.ch, cl.dp, LCD));
  c.fillStyle = LCD.on; c.shadowColor = LCD.glow; c.shadowBlur = H * 0.02;
  c.font = `700 ${H * 0.14}px ${FONT}`; c.textAlign = 'left';
  c.fillText(abs ? 'A' : '%T', x0 + 4 * (dw + gap) + H * 0.01, H * 0.375 + dh);
  c.shadowBlur = 0;
}

/* ------------------------------------------------------------------ spectrophotometer */

/** A closed polygon with each corner rounded (radius per corner), as a Shape. */
function roundedPoly(pts, radii) {
  const s = new THREE.Shape(), n = pts.length, v = (p) => new THREE.Vector2(p[0], p[1]);
  for (let i = 0; i < n; i++) {
    const a = v(pts[(i + n - 1) % n]), b = v(pts[i]), c = v(pts[(i + 1) % n]), r = radii[i] || 0;
    const ua = a.clone().sub(b).normalize(), uc = c.clone().sub(b).normalize();
    const half = Math.acos(clamp(ua.dot(uc), -1, 1)) / 2, t = r / Math.tan(half);
    const p0 = b.clone().addScaledVector(ua, t), p1 = b.clone().addScaledVector(uc, t);
    if (i === 0) s.moveTo(p0.x, p0.y); else s.lineTo(p0.x, p0.y);
    // a circular arc through the corner, sampled (quadratic curves flatten tight radii)
    const k = 6, ctr = b.clone().addScaledVector(ua.clone().add(uc).normalize(), r / Math.sin(half));
    const a0 = Math.atan2(p0.y - ctr.y, p0.x - ctr.x); let a1 = Math.atan2(p1.y - ctr.y, p1.x - ctr.x);
    let da = a1 - a0; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
    for (let j = 1; j <= k; j++) { const aa = a0 + (da * j) / k; s.lineTo(ctr.x + Math.cos(aa) * r, ctr.y + Math.sin(aa) * r); }
  }
  s.closePath();
  return s;
}

/** Knob turned on its +Y axis, base at y 0: knurled skirt, a chamfer, a brushed cap and a pointer toward −Z. */
function makeKnob(mat, { r, h, ridges = 30, color = toLinear('#23272e'), pointer = toLinear('#f4f6f8') }) {
  const g = new THREE.Group();
  const geo = lathe([[0.001, 0], [r * 0.97, 0], [r, h * 0.06], [r, h * 0.72], [r * 0.9, h * 0.94], [r * 0.82, h], [0.001, h]], ridges * 4);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), rr = Math.hypot(p.getX(i), p.getZ(i));
    if (y < h * 0.04 || y > h * 0.75 || rr < r * 0.95) continue;
    const k = Math.round(((Math.atan2(p.getZ(i), p.getX(i)) + Math.PI) / (Math.PI * 2)) * ridges * 4) % 4;
    const s = k < 2 ? 1 : 1 - 0.05;
    p.setX(i, p.getX(i) * s); p.setZ(i, p.getZ(i) * s);
  }
  geo.computeVertexNormals();
  g.add(mesh(geo, mat.make.solid(color, 0.42)));
  const cap = mesh(new THREE.CylinderGeometry(r * 0.74, r * 0.74, 0.04, 48), mat.make.standard({ color: toLinear('#9ea4ab'), metalness: 1, roughness: 0.38 }), { cast: false });
  cap.position.y = h + 0.0;
  const tick = mesh(new THREE.BoxGeometry(r * 0.1, 0.03, r * 0.62), mat.make.solid(pointer, 0.5), { cast: false });
  tick.position.set(0, h + 0.03, -r * 0.42);
  g.add(cap, tick);
  return g;
}

/** Benchtop visible spectrophotometer, 28 × 24 cm (see the header). setReading({ nm, mode, value })
 *  repaints the display; setOpen(k) opens the sample lid. anchors.well is where a cuvette's origin
 *  goes; anchors.lid the top of the closed lid. */
export function makeSpectrophotometer(mat, { color = toLinear('#e5e7ea') } = {}) {
  const g = new THREE.Group();
  const W = 28, DECK = 11.5, FRONT = 4.8, Y0 = 1.0, ZB = -12, ZF = 12, ZC = 0.5, BEV = 0.45;
  const shell = mat.make.solid(color, 0.52);
  const dark = mat.make.solid(toLinear('#2a2f36'), 0.5);
  const black = mat.make.solid(toLinear('#1b1e23'), 0.38);

  // body: the side profile (z, y) extruded across x, its side edges rounded by the bevel
  const prof = roundedPoly([[ZB, Y0], [ZF, Y0], [ZF, FRONT], [ZC, DECK], [ZB, DECK]], [0.35, 0.35, 0.9, 1.6, 0.8]);
  const bodyGeo = new THREE.ExtrudeGeometry(prof, { depth: W - 2 * BEV, bevelEnabled: true, bevelThickness: BEV, bevelSize: BEV, bevelOffset: -BEV, bevelSegments: 4, curveSegments: 6 });
  bodyGeo.rotateY(-Math.PI / 2);
  bodyGeo.translate(W / 2 - BEV, 0, 0);
  bodyGeo.computeVertexNormals();
  g.add(mesh(bodyGeo, shell));
  // dark plinth under the shell, and rubber feet
  const plinth = mesh(rbox(W - 1.0, 0.75, 23, 0.5), dark);
  plinth.position.y = 0.3;
  g.add(plinth);
  [[-11.6, -9.8], [11.6, -9.8], [-11.6, 9.8], [11.6, 9.8]].forEach(([x, z]) => {
    const f = mesh(new THREE.CylinderGeometry(0.9, 1.0, 0.32, 24), mat.rubber);
    f.position.set(x, 0.015 + 0.16, z);
    g.add(f);
  });

  // ---- top deck: printed decal (vents, labels, the wavelength scale), sample port, wavelength knob
  const WELL = V3(-6.5, 0, -5.2), KNOB = V3(7.5, 0, -5.2), NM0 = 340, NM1 = 950;
  const angOf = (nm) => ((clamp(nm, NM0, NM1) - NM0) / (NM1 - NM0) - 0.5) * 1.5 * Math.PI;   // −135° … +135°, clockwise from the back
  {
    const DX = 26.8, DZ = 11.0, Z0 = -11.05, PPC = 60;
    const cw = Math.round(DX * PPC), chh = Math.round(DZ * PPC), c = makeCanvas(cw, chh), x = c.getContext('2d');
    const X = (wx) => (wx + DX / 2) * PPC, Z = (wz) => (wz - Z0) * PPC;
    x.clearRect(0, 0, cw, chh);
    // vents: short slots across the back
    for (let i = 0; i < 17; i++) {
      const vx = -11 + i * (22 / 16);
      const gr = x.createLinearGradient(X(vx - 0.16), 0, X(vx + 0.16), 0);
      gr.addColorStop(0, '#2c3238'); gr.addColorStop(1, '#6f7882');
      x.fillStyle = gr; roundRect(x, X(vx - 0.13), Z(-10.6), 0.26 * PPC, 1.9 * PPC, 0.13 * PPC); x.fill();
    }
    const ink = '#56606c';
    x.fillStyle = ink; x.strokeStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle';
    // sample port: a ring line and the word
    x.lineWidth = 0.035 * PPC; x.beginPath(); x.arc(X(WELL.x), Z(WELL.z), 2.25 * PPC, 0, Math.PI * 2); x.stroke();
    x.font = `700 ${0.36 * PPC}px ${FONT}`;
    x.fillText('SAMPLE', X(WELL.x), Z(WELL.z + 2.85));
    x.font = `500 ${0.26 * PPC}px ${FONT}`;
    x.fillText('align mark to tick · close lid to read', X(WELL.x), Z(WELL.z + 3.35));
    // wavelength scale round the knob
    const cx = X(KNOB.x), cz = Z(KNOB.z);
    for (let nm = NM0 + 10; nm <= NM1; nm += 10) {
      const a = angOf(nm), major = nm % 100 === 0, mid = nm % 50 === 0;
      const r0 = 1.95, r1 = major ? 2.5 : mid ? 2.35 : 2.2;
      x.lineWidth = (major ? 0.05 : 0.03) * PPC;
      x.beginPath(); x.moveTo(cx + Math.sin(a) * r0 * PPC, cz - Math.cos(a) * r0 * PPC); x.lineTo(cx + Math.sin(a) * r1 * PPC, cz - Math.cos(a) * r1 * PPC); x.stroke();
      if (major) { x.font = `600 ${0.3 * PPC}px ${FONT}`; x.fillText(String(nm), cx + Math.sin(a) * 2.9 * PPC, cz - Math.cos(a) * 2.9 * PPC); }
    }
    // the visible band as a thin spectrum arc under the ticks
    for (let nm = 380; nm < 750; nm += 2) {
      const a0 = angOf(nm) - Math.PI / 2, a1 = angOf(nm + 2.5) - Math.PI / 2;
      x.strokeStyle = `hsl(${clamp(270 - ((nm - 380) / 370) * 280, -10, 270)}, 75%, 52%)`; x.lineWidth = 0.13 * PPC;
      x.beginPath(); x.arc(cx, cz, 1.83 * PPC, a0, a1); x.stroke();
    }
    x.fillStyle = ink; x.font = `700 ${0.34 * PPC}px ${FONT}`;
    x.fillText('WAVELENGTH  nm', cx, Z(KNOB.z + 3.35));
    const tex = canvasTex(c);
    const decal = mesh(new THREE.PlaneGeometry(DX, DZ), mat.make.standard({ map: tex, transparent: true, roughness: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), { cast: false });
    decal.rotation.x = -Math.PI / 2;
    decal.position.set(0, DECK + 0.004, Z0 + DZ / 2);
    decal.renderOrder = 5; decal.userData.noSketch = true;
    g.add(decal);
  }
  // sample port: a dark collar with a white alignment tick at the front, the hole a black disc
  const CT = 0.45, CR = 1.8, HR = 0.86, LR = 1.6, LH = 2.05;
  const collar = mesh(lathe([[HR, DECK + 0.02], [HR, DECK + CT - 0.06], [HR + 0.06, DECK + CT], [CR - 0.12, DECK + CT], [CR, DECK + CT - 0.12], [CR, DECK - 0.05]].reverse(), 64), dark);
  collar.position.set(WELL.x, 0, WELL.z);
  const hole = mesh(new THREE.CircleGeometry(HR, 40), mat.make.solid(0x050607, 0.9), { cast: false });
  hole.rotation.x = -Math.PI / 2; hole.position.set(WELL.x, DECK + 0.03, WELL.z);
  const tick = mesh(new THREE.BoxGeometry(0.09, 0.02, 0.62), mat.make.solid(0xffffff, 0.4), { cast: false });
  tick.position.set(WELL.x, DECK + CT + 0.01, WELL.z + (HR + CR) / 2);
  const hinge = mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.6, 20), dark);
  hinge.rotation.z = Math.PI / 2; hinge.position.set(WELL.x, DECK + CT + 0.05, WELL.z - LR - 0.12);
  const hingeBlock = mesh(rbox(2.1, 0.32, 0.7, 0.12), dark);
  hingeBlock.position.set(WELL.x, DECK - 0.02, WELL.z - LR - 0.12);
  g.add(collar, hole, tick, hinge, hingeBlock);
  // the lid: a hollow cap on a hinge at the back of the collar, a lip to lift it by at the front
  const lidPivot = new THREE.Group();
  lidPivot.position.set(WELL.x, DECK + CT + 0.05, WELL.z - LR - 0.12);
  const lidGeo = lathe([[0.001, LH - 0.22], [LR - 0.14, LH - 0.22], [LR - 0.14, 0], [LR - 0.03, 0], [LR, 0.04], [LR, LH - 0.16], [LR - 0.16, LH], [0.001, LH]], 64);
  const lid = mesh(lidGeo, black);
  lid.position.set(0, -0.05, LR + 0.12);
  const lip = mesh(rbox(1.0, 0.24, 0.5, 0.1), black);
  lip.position.set(0, 0.0, 2 * LR + 0.22);
  const ring = mesh(new THREE.TorusGeometry(LR - 0.45, 0.025, 6, 64), mat.make.solid(toLinear('#3a4049'), 0.4), { cast: false });
  ring.rotation.x = Math.PI / 2; ring.position.set(0, LH - 0.04, LR + 0.12);
  lidPivot.add(lid, lip, ring);
  g.add(lidPivot);
  // wavelength knob
  const knob = makeKnob(mat, { r: 1.45, h: 1.5, ridges: 36 });
  knob.position.set(KNOB.x, DECK, KNOB.z);
  g.add(knob);
  // power rocker on the right side, near the back
  const rock = new THREE.Group();
  rock.position.set(W / 2, 6.2, -8.5);
  const bez = mesh(rbox(1.5, 0.24, 2.3, 0.15), black); bez.rotation.z = -Math.PI / 2;
  const sw = mesh(rbox(1.1, 0.28, 1.9, 0.12), dark); sw.rotation.z = -Math.PI / 2; sw.rotation.y = 0.12;
  rock.add(bez, sw);
  g.add(rock);

  // ---- sloped panel: local x across, y up the slope, z out of it
  const dz = ZF - ZC, dy = DECK - FRONT, len = Math.hypot(dz, dy), slope = Math.atan2(dy, dz);
  const s0 = 0.45, s1 = len - 0.55, mid = (s0 + s1) / 2;
  const panel = new THREE.Group();
  panel.position.set(0, DECK - (dy * mid) / len, ZC + (dz * mid) / len);
  panel.rotation.x = -(Math.PI / 2 - slope);
  g.add(panel);
  const PW = 25.6, PL = s1 - s0 - 0.5;
  const plateGeo = new THREE.ExtrudeGeometry(roundedRectShape(PW, PL, 0.6), { depth: 0.06, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2, curveSegments: 10 });
  const plate = mesh(plateGeo, mat.make.solid(toLinear('#343b45'), 0.55), { cast: false });
  plate.position.z = 0.0;
  panel.add(plate);
  const PZ = 0.1;  // plate face
  // display window
  const DW = 13.2, DH = 6.1, DXc = -5.4, DYc = -0.6;
  const bezGeo = new THREE.ExtrudeGeometry(roundedRectShape(DW + 0.7, DH + 0.7, 0.35), { depth: 0.06, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.03, bevelSegments: 2 });
  const bezel = mesh(bezGeo, mat.make.solid(toLinear('#111316'), 0.3), { cast: false });
  bezel.position.set(DXc, DYc, PZ);
  panel.add(bezel);
  const LW = 1040, LHpx = Math.round((LW * DH) / DW), lc = makeCanvas(LW, LHpx), ltex = canvasTex(lc);
  const screen = mesh(new THREE.PlaneGeometry(DW, DH), new THREE.MeshBasicMaterial({ map: ltex, toneMapped: false }), { cast: false });
  screen.position.set(DXc, DYc, PZ + 0.09);
  screen.userData.noSketch = true;
  const cover = mesh(new THREE.PlaneGeometry(DW + 0.1, DH + 0.1), mat.make.physical({ color: 0xffffff, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.1, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.6, depthWrite: false }), { cast: false, receive: false });
  cover.position.set(DXc, DYc, PZ + 0.12);
  cover.renderOrder = 3; cover.userData.noSketch = true; cover.userData.noHL = true;
  panel.add(screen, cover);
  // printing on the panel
  {
    const PPC = 80, cw = Math.round(PW * PPC), chh = Math.round(PL * PPC), c = makeCanvas(cw, chh), x = c.getContext('2d');
    const X = (lx) => (lx + PW / 2) * PPC, Y = (ly) => (PL / 2 - ly) * PPC;
    x.clearRect(0, 0, cw, chh);
    x.textBaseline = 'alphabetic'; x.textAlign = 'left';
    x.fillStyle = '#f2f4f7'; x.font = `800 ${0.62 * PPC}px ${FONT}`;
    x.fillText('VS-600', X(-12), Y(3.55));
    const mw = x.measureText('VS-600').width;
    x.fillStyle = '#9aa6b4'; x.font = `600 ${0.27 * PPC}px ${FONT}`;
    if ('letterSpacing' in x) x.letterSpacing = `${0.05 * PPC}px`;
    x.fillText('VISIBLE SPECTROPHOTOMETER', X(-12) + mw + 0.35 * PPC, Y(3.58));
    if ('letterSpacing' in x) x.letterSpacing = '0px';
    x.fillStyle = '#5b8fd6'; x.fillRect(X(-12), Y(3.15), 2.2 * PPC, 0.06 * PPC);
    x.fillStyle = '#9aa6b4'; x.font = `600 ${0.24 * PPC}px ${FONT}`; x.textAlign = 'right';
    x.fillText('340 – 950 nm', X(1.95), Y(3.58));
    // knob and key legends
    x.textAlign = 'center'; x.fillStyle = '#e8ebef'; x.font = `700 ${0.38 * PPC}px ${FONT}`;
    x.fillText('0 %T', X(5.6), Y(-1.65)); x.fillText('100 %T', X(10.4), Y(-1.65));
    x.fillStyle = '#8c98a6'; x.font = `600 ${0.22 * PPC}px ${FONT}`;
    x.fillText('ZERO', X(5.6), Y(-2.05)); x.fillText('BLANK', X(10.4), Y(-2.05));
    x.strokeStyle = 'rgba(200, 210, 222, 0.35)'; x.lineWidth = 0.025 * PPC;
    [5.6, 10.4].forEach((kx) => { x.beginPath(); x.arc(X(kx), Y(0.55), 1.55 * PPC, Math.PI * 0.72, Math.PI * 2.28); x.stroke(); });
    x.fillStyle = '#e8ebef'; x.font = `700 ${0.3 * PPC}px ${FONT}`;
    x.fillText('MODE', X(5.6), Y(-4.15)); x.fillText('PRINT', X(10.4), Y(-4.15));
    x.fillStyle = '#8c98a6'; x.font = `600 ${0.22 * PPC}px ${FONT}`;
    x.fillText('%T  /  ABS', X(5.6), Y(-4.5));
    x.textAlign = 'right'; x.fillStyle = '#9aa6b4'; x.font = `700 ${0.24 * PPC}px ${FONT}`;
    x.fillText('POWER', X(11.4), Y(3.48));
    const tex = canvasTex(c);
    const print = mesh(new THREE.PlaneGeometry(PW, PL), mat.make.standard({ map: tex, transparent: true, roughness: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), { cast: false, receive: false });
    print.position.z = PZ + 0.002;
    print.renderOrder = 5; print.userData.noSketch = true;
    panel.add(print);
  }
  // 0 %T and 100 %T knobs, two keys, the power lamp
  const knobs = [5.6, 10.4].map((kx) => {
    const k = makeKnob(mat, { r: 1.05, h: 0.95, ridges: 26 });
    k.rotation.x = Math.PI / 2;
    k.position.set(kx, 0.55, PZ);
    panel.add(k);
    return k;
  });
  [5.6, 10.4].forEach((kx) => {
    const key = mesh(rbox(2.6, 0.22, 0.95, 0.22), mat.make.solid(toLinear('#566170'), 0.5));
    key.rotation.x = Math.PI / 2; key.position.set(kx, -3.45, PZ);
    panel.add(key);
  });
  const lamp = mesh(new THREE.SphereGeometry(0.17, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat.make.standard({ color: toLinear('#3ddc84'), emissive: toLinear('#3ddc84'), emissiveIntensity: 1.6, roughness: 0.3 }), { cast: false });
  lamp.rotation.x = Math.PI / 2; lamp.position.set(11.85, 3.57, PZ);
  lamp.userData.noHL = true;
  const lampRing = mesh(new THREE.TorusGeometry(0.22, 0.04, 6, 24), mat.chrome, { cast: false });
  lampRing.position.set(11.85, 3.57, PZ + 0.01);
  panel.add(lamp, lampRing);

  let last = '';
  const api = {
    group: g, lidPivot, knob, knobs, screen, open: 0, reading: null,
    get lid() { return this.open; },   // alias, removed after migration
    anchors: { well: V3(WELL.x, 3.4, WELL.z), lid: V3(WELL.x, DECK + CT + LH, WELL.z), top: V3(0, DECK, -5.5) },
    /** { nm, mode: '%T' | 'Abs', value }: value null shows dashes. The wavelength knob follows nm. */
    setReading({ nm = 605, mode = '%T', value = null } = {}) {
      const key = `${Math.round(nm)}|${mode}|${value == null ? '-' : value.toFixed(mode === 'Abs' ? 3 : 1)}`;
      this.reading = { nm, mode, value };
      knob.rotation.y = -angOf(nm);
      if (key === last) return;
      last = key;
      drawLcd(lc.getContext('2d'), LW, LHpx, { nm, mode, value });
      ltex.needsUpdate = true;
    },
    /** 0 closed … 1 open on its hinge. */
    setOpen(k) { this.open = clamp(k); lidPivot.rotation.x = -1.95 * this.open; return this; },
    setLid(k) { return this.setOpen(k); },   // alias, removed after migration
  };
  g.updateMatrixWorld(true);   // g is fresh at the origin, so panel's world space is g's local space
  api.anchors.screen = panel.localToWorld(V3(DXc, DYc, PZ));
  api.setReading(); api.setOpen(0);
  return api;
}

/* ------------------------------------------------------------------ cuvette */

const hash2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function vnoise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  return lerp(lerp(hash2(ix, iy), hash2(ix + 1, iy), sx), lerp(hash2(ix, iy + 1), hash2(ix + 1, iy + 1), sx), sy);
}

/** Outer profile of the tube's bottom: a flattened quarter-ellipse, then the wall. */
function bottomArc(r, b, n, y0 = 0) {
  return Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI / 2; return [r * Math.sin(a), y0 + b - b * Math.cos(a)]; });
}

const FOIL_GLSL = /* glsl */`
uniform float uFoilTop;
varying vec3 vFoil;
`;

/** Crinkled foil round the tube, up from the bottom: a faceted shell clipped in the shader at uFoilTop,
 *  its edge torn. One uniform object for every material copy. */
function makeFoil(mat, r, h, b) {
  const NU = 34, NV = 52, rnd = seeded(7), seam = rnd() * Math.PI * 2;
  const arc = bottomArc(r, b, 10);   // the outer surface, walked by arc length
  arc.push([r, h + 0.15]);
  let total = 0; const segL = [];
  for (let i = 1; i < arc.length; i++) { const l = Math.hypot(arc[i][0] - arc[i - 1][0], arc[i][1] - arc[i - 1][1]); segL.push(l); total += l; }
  const at = (s) => {   // [radius, y, normal r, normal y]
    let k = 0; while (k < segL.length - 1 && s > segL[k]) { s -= segL[k]; k++; }
    const t = clamp(s / segL[k]), [r0, y0] = arc[k], [r1, y1] = arc[k + 1];
    const tr = r1 - r0, ty = y1 - y0, tl = Math.hypot(tr, ty);
    return [lerp(r0, r1, t), lerp(y0, y1, t), ty / tl, -tr / tl];
  };
  // coarse facets, each vertex pushed out and jittered at random: flat-shaded, that is crumpled foil
  const pos = [], idx = [], step = (Math.PI * 2) / NU;
  for (let j = 0; j <= NV; j++) {
    const edge = j === 0 || j === NV;
    for (let i = 0; i <= NU; i++) {
      const u = i % NU, sj = edge ? 0 : (hash2(u, j + 31) - 0.5) * 0.7;
      const [pr, py, nr, ny] = at(((j + sj) / NV) * total);
      const a = i * step + (edge ? 0 : (hash2(u + 17, j) - 0.5) * step * 0.7);
      const over = ((a - seam + Math.PI * 4) % (Math.PI * 2)) < 0.9 ? 0.02 : 0;
      const crease = j % 9 === 4 ? 0.025 * hash2(u, j + 5) : 0;
      const off = 0.028 + clamp(pr / 0.35) * (0.075 * Math.pow(hash2(u, j), 1.3) + 0.03 * vnoise(u * 0.35, j * 0.22) + over + crease);
      const R = pr + nr * off, Y = py + ny * off;
      pos.push(Math.sin(a) * R, Y, Math.cos(a) * R);
    }
  }
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) {
    const a = j * (NU + 1) + i, b2 = a + 1, c = a + NU + 1, d = c + 1;
    idx.push(a, b2, d, a, d, c);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const u = { uFoilTop: { value: 0 } };
  const m = mat.make.standard({ color: toLinear('#f3f5f7'), metalness: 0.8, roughness: 0.16, flatShading: true, side: THREE.DoubleSide, envMapIntensity: 2 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = 'varying vec3 vFoil;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFoil = position;');
    sh.fragmentShader = FOIL_GLSL + sh.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      float fa = atan(vFoil.x, vFoil.z);
      float rag = 0.07 * sin(fa * 5.0 + 1.3) + 0.045 * sin(fa * 11.0 + 0.4) + 0.03 * sin(fa * 23.0 + 2.1) + 0.02 * sin(fa * 47.0);
      if (vFoil.y > uFoilTop + rag) discard;`);
  };
  m.customProgramCacheKey = () => 'lab-foil';
  const foil = mesh(geo, m, { cast: false });
  foil.visible = false;
  foil.renderOrder = 4;
  return { foil, u };
}

/** Parafilm square stretched over the mouth at y `top`, the overhang draped down the tube in gathers,
 *  the four corners hanging longest. */
function makeFilm(mat, r, top) {
  const half = 0.85 + r, N = 48, R = r + 0.015, rr = 0.1, rnd = seeded(19), ph = rnd() * 6;
  const pos = [], idx = [];
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const px = (i / N - 0.5) * 2 * half, pz = (j / N - 0.5) * 2 * half;
    const rho = Math.hypot(px, pz), phi = Math.atan2(pz, px);
    let rad, y;
    const s = rho - (R - rr);
    if (s <= 0) { rad = rho; y = top + 0.01 + 0.015 * (1 - (rho / (R - rr)) ** 2); }
    else if (s < rr * Math.PI / 2) { const t = s / rr; rad = R - rr + rr * Math.sin(t); y = top + 0.01 - rr * (1 - Math.cos(t)); }
    else {
      // pressed to the glass: the excess gathers into narrow flattened pleats, and the tips lift off
      const d = s - rr * Math.PI / 2;
      const w = Math.sin(phi * 9 + ph + 1.2 * Math.sin(phi * 4 + d * 1.8));
      const pleat = Math.pow(Math.max(0, w), 3);
      rad = R + 0.008 + d * 0.06 * pleat + 0.05 * clamp((d - 0.9) / 0.7) ** 2;
      y = top + 0.01 - rr - d;
    }
    pos.push(Math.cos(phi) * rad, y, Math.sin(phi) * rad);
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1;
    idx.push(a, d, b, a, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const film = mesh(geo, mat.make.physical({ color: toLinear('#f1efe8'), roughness: 0.38, transparent: true, opacity: 0.68, side: THREE.DoubleSide, depthWrite: false, clearcoat: 0.4, clearcoatRoughness: 0.35 }), { cast: false });
  film.renderOrder = 5;   // over the lip ring and the glass
  film.visible = false;
  return film;
}

/** Index line near the top and, with a label, a white write-on patch with the number in marker. */
function cuvettePrint(r, h, label) {
  const y0 = h * 0.6, y1 = h * 0.955, arc = 1.25;
  return wrapLabel({
    rTop: r + 0.004, rBot: r + 0.004, y0, y1, arc, center: 0, w: 256, order: 6,
    draw: (c, w, hh) => {
      c.clearRect(0, 0, w, hh);
      const Y = (y) => (1 - (y - y0) / (y1 - y0)) * hh;
      c.fillStyle = 'rgba(255, 255, 255, 0.96)';
      const lw = w * 0.05;
      c.fillRect(w / 2 - lw / 2, Y(h * 0.95), lw, Y(h * 0.79) - Y(h * 0.95));
      if (label == null || label === '') return;
      const top = Y(h * 0.765), bot = Y(h * 0.615), pw = w * 0.78;
      c.fillStyle = 'rgba(250, 250, 248, 0.94)';
      roundRect(c, (w - pw) / 2, top, pw, bot - top, w * 0.06); c.fill();
      c.fillStyle = '#1b2433'; c.textAlign = 'center'; c.textBaseline = 'middle';
      const txt = String(label);
      let size = (bot - top) * 0.72;
      c.font = `800 ${size}px ${FONT}`;
      const tw = c.measureText(txt).width;
      if (tw > pw * 0.86) { size *= (pw * 0.86) / tw; c.font = `800 ${size}px ${FONT}`; }
      c.fillText(txt, w / 2, (top + bot) / 2 + size * 0.04);
    },
  });
}

/** 13 × 100 mm round glass cuvette (see the header). Origin at the lowest point of the bottom.
 *  Other h, r make the chloroplast stock tube (15, 0.8); r is the outer radius. capacity (mL to the
 *  rim), radius (inner), height. */
export function makeCuvette(mat, { label, h = 10, r = 0.65, wall = 0.1, liquidColor = 0xeef4f8, opacity = 0.85, cloudColor = 0xd3dfc6 } = {}) {
  const g = new THREE.Group();
  const b = r * 0.5, ri = r - wall, bi = b * 0.78, floor = wall;
  const outer = bottomArc(r, b, 12);
  outer.push([r, h - 0.05], [r - 0.025, h], [ri + 0.02, h], [ri, h - 0.05], [ri, h - 0.35]);
  const glass = mesh(lathe(outer, 48), mat.glass, { cast: false });
  glass.renderOrder = 3;
  const lip = mesh(new THREE.TorusGeometry(r - wall / 2, wall * 0.55, 8, 48), mat.glassEdge, { cast: false });
  lip.rotation.x = Math.PI / 2; lip.position.y = h - 0.03; lip.renderOrder = 4;
  g.add(glass, lip);
  const inner = bottomArc(ri, bi, 12, floor);
  inner.push([ri, h - 0.1]);
  const liquid = makeLiquid(mat, g, { wall: inner, inset: 0.008, segments: 40, color: liquidColor, opacity, cloudColor, matOpts: { roughness: 0.12, clearcoat: 0.4 } });
  g.add(cuvettePrint(r, h, label));
  const { foil, u } = makeFoil(mat, r, h, b);
  const film = makeFilm(mat, r, h + 0.04);   // clears the lip ring
  g.add(foil, film);
  return {
    group: g, glass, liquid, foil, film, r, h, label, foilK: 0, filmOn: false,
    capacity: liquid.volumeAt(liquid.max), radius: ri, height: h,
    anchors: { top: V3(0, h, 0), floor: V3(0, floor, 0) },
    /** 0 bare … 1 wrapped to the rim in aluminium foil, from the bottom up. */
    setFoil(k) { this.foilK = clamp(k); u.uFoilTop.value = this.foilK * (h + 0.25) - (this.foilK < 1 ? 0.08 : 0); foil.visible = this.foilK > 0; },
    /** A square of Parafilm over the mouth, corners folded down. */
    setFilm(on) { this.filmOn = !!on; film.visible = this.filmOn; },
  };
}
