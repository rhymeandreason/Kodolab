/* Tongs and thermometers.
 *
 * Tongs lie flat on the bench: origin at the jaws' tip (the closed tips of the crucible tongs, the
 * outer end of a jaw ring otherwise), handles along -z. anchors.tip is where the held thing's centre
 * goes, anchors.grip the middle of the handles. setOpen(0..1).
 *
 * Thermometers are built standing: origin at the tip of the bulb or probe, +y up the stem. Lay one
 * down with rotation, as the catalog does. */
import * as THREE from 'three';
import { V2, V3, lerp, clamp } from '../core/math.js';
import { mesh, lathe, rbox, wrapLabel } from '../core/geometry.js';
import { makeCanvas, canvasTex, FONT } from '../core/canvas.js';
import { toLinear } from '../materials.js';
import { prop, senses } from './behaviours.js';

const Y0 = 0.015;

/** A bar along a plan-view path [[x, z], ...] (smoothed), lifted to y by yOf(z): a joggle where two arms cross. */
function bar(pts, r, m, yOf, n = 60) {
  const c2 = new THREE.SplineCurve(pts.map(([x, z]) => V2(x, z)));
  const c3 = new THREE.CatmullRomCurve3(c2.getPoints(n).map((p) => V3(p.x, yOf(p.y), p.y)));
  const o = new THREE.Group();
  o.add(mesh(new THREE.TubeGeometry(c3, n * 2, r, 10), m));
  for (const t of [0, 1]) { const e = mesh(new THREE.SphereGeometry(r, 10, 6), m); e.position.copy(c3.getPoint(t)); o.add(e); }
  return o;
}

/** variant 'crucible' (23 cm steel scissor tongs, bowed jaws), 'beaker' (25 cm, a ring of two
 *  rubber-coated wires per jaw round a 7 cm beaker) or 'testtube' (18 cm wire holder on a wooden handle,
 *  sprung shut; open presses the lever). color: the dipped vinyl grips and the beaker jaws' coating. */
export function makeTongs(mat, { variant = 'crucible', open = 0, color } = {}) {
  if (variant === 'testtube') return testTubeHolder(mat, open);
  const beaker = variant === 'beaker';
  const g = new THREE.Group();
  const r = beaker ? 0.26 : 0.24, L = beaker ? 25 : 23, Lp = beaker ? 9.5 : 7.5;
  const yA = Y0 + r, lift = 2 * r + 0.02;
  const steel = mat.make.standard({ color: toLinear('#b9c0c8'), roughness: 0.35, metalness: 0.9 });
  const coat = mat.make.solid(color ?? toLinear(beaker ? '#e2674f' : '#4f86c6'), 0.55);
  const R = 3.7, C = -R - 0.15;   // beaker jaw ring: radius and centre z
  const arms = [1, -1].map((s) => {
    // s = side of the handle; the arm crosses at the pivot and its jaw is on -s
    const yOf = s > 0 ? () => yA : (z) => yA + lift * Math.exp(-(((z + Lp) / 1.6) ** 2));
    const handle = [[s * 2.1, -L], [s * 1.9, -L + 4], [s * 1.2, -Lp - 4.5], [s * 0.45, -Lp - 1.3], [0, -Lp]];
    const jaw = beaker
      ? [[-s * 0.55, -Lp + 1.1], [-s * 1.2, C - R * Math.sin(1.22) - 0.2]]
      : [[-s * 0.55, -Lp + 1.2], [-s * 1.35, -4.4], [-s * 1.35, -2.4], [-s * 0.7, -0.9], [-s * 0.26, -0.2], [-s * 0.22, 0]];
    const piv = new THREE.Group();
    piv.position.z = -Lp;
    const arm = bar(handle.concat(jaw), r, steel, yOf);
    arm.position.z = Lp;
    piv.add(arm);
    // handle ends: a dipped grip
    const grip = bar([[s * 2.12, -L - 0.1], [s * 2.0, -L + 3.2]], r + 0.12, coat, yOf, 8);
    grip.position.z = Lp;
    piv.add(grip);
    if (beaker) {
      // two coated wires round the jaw ring, joined top to bottom at each end
      const arc = [];
      for (let i = 0; i <= 16; i++) { const t = lerp(-1.22, 1.45, i / 16); arc.push([-s * R * Math.cos(t), C + R * Math.sin(t)]); }
      for (const dy of [0, 1.1]) {
        const w = bar(arc, r + 0.1, coat, () => yA + dy, 30);
        w.position.z = Lp; piv.add(w);
      }
      for (const [x, z] of [arc[0], arc[16]]) {
        const post = mesh(new THREE.CylinderGeometry(r + 0.1, r + 0.1, 1.1, 10), coat);
        post.position.set(x, yA + 0.55, z + Lp);
        piv.add(post);
      }
    }
    g.add(piv);
    return piv;
  });
  const rivet = mesh(new THREE.CylinderGeometry(0.5, 0.5, lift + 2 * r + 0.1, 16), steel);
  rivet.position.set(0, Y0 + (lift + 2 * r) / 2, -Lp);
  g.add(rivet);
  const api = {
    group: g, open: 0,
    anchors: { tip: beaker ? V3(0, yA + 0.55, C) : V3(0, yA, -0.1), grip: V3(0, yA, -L + 3) },
    /** 0 jaws shut, 1 wide open (a 9 cm beaker, or 5 cm between the crucible tongs' tips). */
    setOpen(k) {
      api.open = k = clamp(k);
      const a = k * (beaker ? 0.2 : 0.3);
      arms[0].rotation.y = -a; arms[1].rotation.y = a;
    },
  };
  api.setOpen(open);
  return api;
}

function testTubeHolder(mat, open) {
  const g = new THREE.Group();
  const wire = mat.make.standard({ color: toLinear('#c2c8cf'), roughness: 0.3, metalness: 0.9 });
  const wood = mat.make.solid(toLinear('#c89a62'), 0.7);
  const R = 1.35, H0 = -8, rw = 0.12, y = Y0 + 0.55;
  const handle = mesh(rbox(1.5, 1.1, 10, 0.4), wood);
  handle.position.set(0, Y0, H0 - 5.2);
  const ferrule = mesh(rbox(1.62, 1.2, 0.6, 0.15), mat.steel);
  ferrule.position.set(0, Y0 - 0.05 + 0.04, H0 - 0.5);
  g.add(handle, ferrule);
  const jaw = (s) => {
    const pts = [[s * 0.3, H0], [s * 0.3, -2 * R - 0.9]];
    for (let i = 0; i <= 12; i++) { const f = lerp(0.3, Math.PI - 0.05, i / 12); pts.push([s * R * Math.sin(f), -R - R * Math.cos(f)]); }
    return pts;
  };
  g.add(bar(jaw(-1), rw, wire, () => y));
  // the moving arm turns on a coil spring at the handle; its tail is the lever over the handle
  const piv = new THREE.Group();
  piv.position.set(0.3, 0, H0 - 0.3);
  const arm = bar([[0.1, H0 - 5.5], [0.15, H0 - 1.4], [0.3, H0 - 0.6]].concat(jaw(1)), rw, wire, (z) => (z < H0 - 0.4 ? Y0 + 1.25 : y));
  arm.position.set(-0.3, 0, -(H0 - 0.3));
  const coil = [];
  for (let i = 0; i <= 64; i++) { const t = (i / 64) * Math.PI * 2 * 4; coil.push(V3(0.32 * Math.cos(t), Y0 + 0.2 + (i / 64) * 1.05, 0.32 * Math.sin(t))); }
  const spring = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coil), 128, 0.07, 6), wire);
  piv.add(arm, spring);
  g.add(piv);
  const api = {
    group: g, open: 0,
    anchors: { tip: V3(0, y, -R), grip: V3(0, Y0 + 1.1, H0 - 5) },
    /** 0 sprung shut, 1 lever pressed (the jaws 2 cm apart). */
    setOpen(k) { api.open = k = clamp(k); piv.rotation.y = k * 0.2; },
  };
  api.setOpen(open);
  return api;
}

const SPIRIT = toLinear('#c8202a');

/** variant 'glass': red-spirit thermometer, 30 cm, -10 to 110 °C at 1 °C, an enamel stripe behind the
 *  capillary and a 76 mm immersion line. setTemp(°C) runs the column to that line of the printed scale
 *  (both read yAt). variant 'digital': a pocket probe thermometer, 12 cm stainless probe and an LCD case
 *  in color; setTemp(°C) shows the reading. anchors.tip, bulb (the sensing point), top; the glass one's
 *  column is at 37 °C on its scale. v2 (senses): on a spec bench it reads what its tip stands in. */
export function makeThermometer(mat, { variant = 'glass', temp = 22, color = toLinear('#f0c75a') } = {}) {
  return variant === 'digital' ? digital(mat, temp, color) : glassThermometer(mat, temp);
}

function glassThermometer(mat, temp) {
  const g = new THREE.Group();
  const LO = -10, HI = 110, Y_LO = 3.6, SPAN = 24.6, COL0 = 2.1, TOP = 30.3;
  const yAt = (T) => Y_LO + ((T - LO) / (HI - LO)) * SPAN;
  const glass = mesh(lathe([[0.001, 0], [0.17, 0.05], [0.26, 0.3], [0.27, 1.6], [0.36, 2.25], [0.36, TOP - 0.45], [0.3, TOP - 0.1], [0.001, TOP]], 32), mat.glass, { cast: false });
  glass.renderOrder = 3;
  const red = mat.make.solid(SPIRIT, 0.3);
  const bulb = mesh(lathe([[0.001, 0.07], [0.2, 0.3], [0.21, 1.55], [0.05, 2.2], [0.001, 2.2]], 20), red, { cast: false });
  const colGeo = new THREE.CylinderGeometry(0.065, 0.065, 1, 8);
  colGeo.translate(0, 0.5, 0);
  const column = mesh(colGeo, red, { cast: false });
  column.position.y = COL0;
  const capillary = mesh(new THREE.CylinderGeometry(0.055, 0.055, TOP - 0.6 - COL0, 8), mat.glassEdge, { cast: false });
  capillary.position.y = (TOP - 0.6 + COL0) / 2; capillary.renderOrder = 2;
  const stripe = mesh(new THREE.CylinderGeometry(0.2, 0.2, TOP - 3.2, 16, 1, true, Math.PI / 2, Math.PI), mat.make.solid(toLinear('#f6f4ee'), 0.6), { cast: false });
  stripe.position.y = 2.4 + (TOP - 3.2) / 2;
  const loop = mesh(new THREE.TorusGeometry(0.3, 0.07, 6, 20), mat.glassEdge, { cast: false });
  loop.position.y = TOP + 0.28; loop.renderOrder = 4;
  const tLo = LO - 2, tHi = HI + 2;
  const scale = wrapLabel({
    rTop: 0.366, rBot: 0.366, y0: yAt(tLo), y1: yAt(tHi), arc: 1.7, center: 0, w: 96, order: 5,
    draw: (c, w, h) => {
      const py = (T) => h - ((T - tLo) / (tHi - tLo)) * h;
      c.clearRect(0, 0, w, h);
      c.fillStyle = 'rgba(14,20,28,0.95)';
      for (let T = LO; T <= HI; T++) {
        const len = T % 10 === 0 ? 0.3 : T % 5 === 0 ? 0.2 : 0.12;
        c.fillRect(w * 0.58, py(T) - 1.5, w * len, 3);
      }
      c.font = `700 26px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      for (let T = LO; T <= HI; T += 10) {
        c.save(); c.translate(w * 0.24, py(T)); c.rotate(-Math.PI / 2); c.fillText(String(T), 0, 0); c.restore();
      }
      c.save(); c.translate(w * 0.24, py(HI) - 120); c.rotate(-Math.PI / 2); c.fillText('°C', 0, 0); c.restore();
      c.fillRect(0, py((7.6 - Y_LO) / SPAN * (HI - LO) + LO) - 1.5, w, 3);   // 76 mm immersion line
    },
  });
  g.add(glass, bulb, column, capillary, stripe, loop, scale);
  const api = {
    group: g, temp, yAt, column,
    anchors: { tip: V3(0, 0, 0), bulb: V3(0, 0.9, 0), top: V3(0, TOP, 0), column: V3(0, yAt(37), 0) },
    setTemp(T) {
      api.temp = T;
      column.scale.y = Math.max(0.01, yAt(clamp(T, LO - 2, HI + 2)) - COL0);
    },
  };
  api.setTemp(temp);
  return prop(api, [senses({ dp: 0, at: 'column', apply: (T) => api.setTemp(T) })]);
}

function digital(mat, temp, color) {
  const g = new THREE.Group();
  const PT = 12.5, BW = 3.4, BH = 8, BD = 1.6;
  const probe = mesh(lathe([[0.001, 0], [0.12, 0.2], [0.2, 0.5], [0.2, PT + 0.5], [0.001, PT + 0.5]], 20), mat.steel);
  const dark = mat.make.solid(toLinear('#3a5d7a'), 0.5);
  const collar = mesh(new THREE.CylinderGeometry(0.42, 0.6, 1.2, 20), dark);
  collar.position.y = PT + 0.5;
  const shell = mat.make.solid(color, 0.4);
  const body = mesh(rbox(BW, BH, BD, 0.7), shell);
  body.position.y = PT + 1;
  const trim = mesh(rbox(BW + 0.06, 0.5, BD + 0.06, 0.2), dark);
  trim.position.y = PT + 0.95;
  const c = makeCanvas(256, 112), tex = canvasTex(c);
  const SY = PT + 1 + BH - 2.2;
  const screen = mesh(new THREE.PlaneGeometry(2.7, 1.18), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), { cast: false });
  screen.position.set(0, SY, BD / 2 + 0.03); screen.userData.noSketch = true;
  const bezel = mesh(rbox(2.95, 1.42, 0.08, 0.15), mat.make.solid(toLinear('#3a4048'), 0.5), { cast: false });
  bezel.position.set(0, SY - 0.71, BD / 2 - 0.03);
  const btn = (x, col) => {
    const b = mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.16, 20), mat.make.solid(toLinear(col), 0.45));
    b.rotation.x = Math.PI / 2; b.position.set(x, SY - 2.0, BD / 2 + 0.06);
    return b;
  };
  const hole = mesh(new THREE.TorusGeometry(0.32, 0.12, 8, 20), shell);
  hole.position.y = PT + 1 + BH + 0.1;
  g.add(probe, collar, body, trim, screen, bezel, btn(-0.75, '#e2574c'), btn(0.75, '#cfd6de'), hole);
  let last = '';
  const api = {
    group: g, temp,
    anchors: { tip: V3(0, 0, 0), bulb: V3(0, 0.6, 0), top: V3(0, PT + 1 + BH, 0), screen: V3(0, SY, BD / 2) },
    setTemp(T) {
      api.temp = T;
      const str = clamp(T, -50, 300).toFixed(1);
      if (str === last) return;
      last = str;
      const x = c.getContext('2d');
      x.fillStyle = '#b7c2ae'; x.fillRect(0, 0, 256, 112);
      x.fillStyle = '#1b221d';
      x.font = `600 78px 'JetBrains Mono', ui-monospace, monospace`;
      x.textAlign = 'right'; x.textBaseline = 'middle';
      x.fillText(str, 200, 60);
      x.font = `600 30px ${FONT}`; x.textAlign = 'left';
      x.fillText('°C', 206, 40);
      tex.needsUpdate = true;
    },
  };
  api.setTemp(temp);
  return prop(api, [senses({ dp: 1, at: 'screen', apply: (T) => api.setTemp(T) })]);
}
