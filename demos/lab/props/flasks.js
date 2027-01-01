/* Liquid containers: Erlenmeyer flask, volumetric flask and graduated cylinder (borosilicate),
 * and polypropylene conical centrifuge tubes. Every one has `liquid` (core/liquid.js), and its
 * printed marks are placed from that liquid's own volume table, so a mark reads what it holds.
 *
 *   const f = makeFlask(mat, { capacity: 250, closure: 'stopper' });   // 50..2000; 'foil', 'cotton', null
 *   f.liquid.setVolume(150); f.setClosure('foil');
 *   const v = makeVolumetricFlask(mat, { capacity: 100, stopper: '#2563eb' });   // stopper: null for none
 *   v.liquid.setVolume(100);           // fills exactly to the ring, v.anchors.mark
 *   const c = makeGradCylinder(mat, { capacity: 100, plastic: true });   // blue PP foot
 *   c.markY(37)                        // local y of the 37 mL line
 *   const t = makeConicalTube(mat, { capacity: 50, skirted: true, label: 'A1' });
 *   t.setOpen(1)                       // 0 closed, 0..0.6 unscrews, 1 lifted clear (true/false work)
 *
 * Each has capacity (mL, nominal) and height (rim height, cm). makeFlask is v2: container and
 * pourable from its spout, and openable when made with a closure (open lifts it off). makeConicalTube
 * is v2: container, pourable, openable, and pellets: a packed solid shows in its tip.
 *
 * Origins: centre of the base. An unskirted conical tube's origin is its tip: it does not stand
 * by itself, so it goes in a rack. Anchors: top (centre of the opening), floor (inner floor, or
 * inside the cone tip), spout (pouring lip, +x).
 */
import * as THREE from 'three';
import { V3, clamp, lerp } from '../core/math.js';
import { seeded } from '../core/random.js';
import { FONT } from '../core/canvas.js';
import { mesh, wrapLabel, lathe } from '../core/geometry.js';
import { makeLiquid } from '../core/liquid.js';
import { toLinear } from '../materials.js';
import { pelletIn } from './shapes.js';
import { prop, container, pourable, openable, pellets } from './behaviours.js';

const WHITE = 'rgba(255,255,255,0.97)', BLACK = 'rgba(28,34,44,0.92)', BLUE = 'rgba(29,72,160,0.95)';
const WATER = toLinear('#8cc4ee');

/** Rounds each interior corner of a [r, y] polyline with a quadratic curve set back d[i] cm. */
function rounded(pts, d, n = 8) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1], b = pts[i], c = pts[i + 1];
    if (!d[i]) { out.push(b); continue; }
    const la = Math.hypot(b[0] - a[0], b[1] - a[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const ta = Math.min(d[i], la / 2) / la, tc = Math.min(d[i], lc / 2) / lc;
    const p0 = [lerp(b[0], a[0], ta), lerp(b[1], a[1], ta)], p2 = [lerp(b[0], c[0], tc), lerp(b[1], c[1], tc)];
    for (let k = 0; k <= n; k++) {
      const t = k / n, u = 1 - t;
      out.push([u * u * p0[0] + 2 * u * t * b[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * b[1] + t * t * p2[1]]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/** Radius of a profile at height y (profile runs upward). */
function rAt(pts, y) {
  for (let i = 1; i < pts.length; i++) {
    const [r0, y0] = pts[i - 1], [r1, y1] = pts[i];
    if (y <= y1 && y1 > y0) return lerp(r0, r1, clamp((y - y0) / (y1 - y0)));
  }
  return pts[pts.length - 1][0];
}

function shell(g, geo, m) {
  const s = mesh(geo, m, { cast: false });
  s.renderOrder = 3; g.add(s);
  return s;
}

function ring(m, r, y, tube, order = 4) {
  const t = mesh(new THREE.TorusGeometry(r, tube, 8, 64), m, { cast: false });
  t.rotation.x = Math.PI / 2; t.position.y = y; t.renderOrder = order;
  return t;
}

/** Print on a band of wall. draw(c, P): P.k px per cm, P.W cm across, P.x(cm), P.y(local y) in px. */
function printBand(g, { r0, r1 = r0, y0, y1, arc, center = 0, order = 5 }, draw) {
  const W = arc * (r0 + r1) / 2, H = y1 - y0;
  const w = Math.round(Math.min(1024, 4096 * W / H)), h = Math.round(w * H / W), k = w / W;
  const m = wrapLabel({ rTop: r1, rBot: r0, y0, y1, arc, center, w, h, order, draw: (c) => {
    c.clearRect(0, 0, w, h);
    draw(c, { k, W, x: (cm) => cm * k, y: (ly) => (y1 - ly) * k });
  } });
  g.add(m);
  return m;
}

/** Enamel ink. White print gets a faint dark halo, as fired enamel reads against a pale bench. */
function setInk(c, color, k, size) {
  c.fillStyle = c.strokeStyle = color;
  c.shadowColor = color === WHITE ? 'rgba(20,32,48,0.95)' : 'transparent';
  c.shadowBlur = 0.04 * k;
  if (size) { c.font = `700 ${size * k}px ${FONT}`; c.textBaseline = 'middle'; }
}

const near = (v, s) => s > 0 && Math.abs(v / s - Math.round(v / s)) < 1e-6;
const fmt = (v) => (near(v, 1) ? String(Math.round(v)) : v.toFixed(1));

/** A graduation scale: a line every `minor` mL, longer at `mid`, numbered at `num` unless crowded. */
function drawScale(c, P, { levelY, from, top, minor, mid, num, x0 = 0.05, lens = [0.22, 0.34, 0.48], font, color }) {
  const k = P.k;
  setInk(c, color, k, font);
  c.lineWidth = Math.max(1.5, 0.03 * k);
  let lastY = -1e9;
  for (let i = 0, n = Math.round((top - from) / minor); i <= n; i++) {
    const mL = from + i * minor, y = P.y(levelY(mL)), big = near(mL, num);
    const L = (big ? lens[2] : near(mL, mid) ? lens[1] : lens[0]) * P.W * k;
    c.beginPath(); c.moveTo(P.x(x0), y); c.lineTo(P.x(x0) + L, y); c.stroke();
    if (big && Math.abs(y - lastY) > font * k * 1.15) { c.fillText(fmt(mL), P.x(x0) + L + 0.07 * k, y); lastY = y; }
  }
}

/** A white frosted writing patch, with optional marker text. */
function drawPatch(c, P, H, label) {
  c.fillStyle = 'rgba(250,250,248,0.94)';
  c.beginPath(); c.roundRect(0.04 * P.k, 0.04 * P.k, (P.W - 0.08) * P.k, (H - 0.08) * P.k, 0.08 * P.k); c.fill();
  if (!label) return;
  c.fillStyle = '#1e3a8a'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `600 ${Math.min(H * 0.32, P.W * 0.38) * P.k}px "Comic Sans MS", "Marker Felt", ${FONT}`;
  c.fillText(label, P.W / 2 * P.k, H / 2 * P.k);
}

/* ----- Erlenmeyer flask ----- */

// rubber stopper sizes: [number, top Ø, bottom Ø, length] in cm
const STOPPERS = [[2, 2.0, 1.6, 2.5], [3, 2.4, 1.8, 2.5], [4, 2.6, 2.0, 2.5], [5, 2.7, 2.3, 2.5], [6, 3.2, 2.6, 2.5], [7, 3.7, 3.0, 2.5],
  [8, 4.1, 3.3, 2.5], [9, 4.5, 3.7, 2.5], [10, 5.0, 4.2, 2.5], [10.5, 5.3, 4.5, 2.5], [11, 5.6, 4.8, 2.5]];
// narrow-mouth borosilicate (DIN ISO 1773): base radius, height, neck outer radius, neck length, wall,
// graduation step, numbered every (mL)
const ERLENMEYER = {
  50: [2.55, 8.0, 1.1, 2.2, 0.11, 10, 10], 125: [3.2, 11.8, 1.4, 2.6, 0.13, 25, 25], 250: [4.25, 14.5, 1.75, 3.0, 0.13, 25, 50],
  500: [5.25, 17.6, 1.75, 3.4, 0.13, 50, 100], 1000: [6.55, 22.0, 2.1, 4.0, 0.17, 100, 100], 2000: [8.3, 28.0, 2.5, 4.6, 0.2, 250, 500],
};

/** Erlenmeyer flask, cap 50 / 125 / 250 / 500 / 1000 / 2000 mL. White enamel graduations (approximate,
 *  ±5%) and marking patch. closure: 'stopper' (rubber, the size that seats in this neck), 'foil',
 *  'cotton', or null; setClosure(kind) swaps it. label writes on the patch. */
export function makeFlask(mat, { capacity: cap = 250, closure = null, label, liquidColor = WATER, stopperColor = '#34373c' } = {}) {
  if (!ERLENMEYER[cap]) cap = 250;
  const [R, H, rn, nh, t, step, num] = ERLENMEYER[cap];
  const g = new THREE.Group(), tb = t + 0.09, yN = H - nh, y0 = 0.015;
  const outer = rounded([[0.001, y0], [R, y0], [rn, yN], [rn, H - 0.3]], [0, 0.65, 1.2]);
  const innerUp = rounded([[0.001, y0 + tb], [R - t - 0.04, y0 + tb], [rn - t, yN - 0.05], [rn - t, H]], [0, 0.55, 1.1]);
  const bead = [[rn + 0.09, H - 0.25], [rn + 0.12, H - 0.13], [rn + 0.08, H - 0.02], [rn - 0.02, H]];
  shell(g, lathe([...outer, ...bead, ...innerUp.slice().reverse()], 72), mat.wideGlass);
  g.add(ring(mat.glassEdge, rn + 0.07, H - 0.12, 0.07), ring(mat.glassEdge, R - 0.18, 0.12, 0.08));

  const liquid = makeLiquid(mat, g, { wall: innerUp, inset: 0.02, lip: V3(rn + 0.1, H, 0), color: liquidColor, opacity: 0.5 });
  const floor = y0 + tb, levelY = (mL) => floor + liquid.levelAt(mL);

  // the scale sits on the straight cone, between heel and shoulder
  const cone = (y) => lerp(R, rn, (y - y0) / (yN - y0)) + 0.014;
  const sy0 = 0.75, sy1 = yN - 1.15, font = 0.3 + R * 0.03;
  printBand(g, { r0: cone(sy0), r1: cone(sy1), y0: sy0, y1: sy1, arc: 0.85, center: -0.3 }, (c, P) => {
    const marks = [];
    for (let mL = step; mL <= cap; mL += step) if (levelY(mL) < sy1 - font * 0.6 && levelY(mL) > sy0 + 0.25) marks.push(mL);
    drawScale(c, P, { levelY, from: marks[0], top: marks[marks.length - 1], minor: step, mid: step, num, lens: [0.3, 0.3, 0.3], font, color: WHITE });
    setInk(c, WHITE, P.k, font * 0.75);
    c.fillText(`${cap} mL`, P.x(0.05), P.y(sy0 + 0.3));
    c.fillText('±5%', P.x(0.6 * P.W), P.y(sy0 + 0.3));
  });
  const ph = Math.min(Math.max(2.2, R * 0.4), (sy1 - sy0) * 0.45), py = sy0 + (sy1 - sy0) * 0.35;
  printBand(g, { r0: cone(py), r1: cone(py + ph), y0: py, y1: py + ph, arc: 0.7, center: 0.55 }, (c, P) => drawPatch(c, P, ph, label));

  const kinds = {}, idn = rn - t;
  const build = {
    stopper() {
      const s = STOPPERS.reduce((a, b) => (Math.abs((2 * idn - b[2]) / (b[1] - b[2]) - 0.45) < Math.abs((2 * idn - a[2]) / (a[1] - a[2]) - 0.45) ? b : a));
      const [, top, bot, L] = s, seat = clamp((2 * idn - bot) / (top - bot)) * L;
      const m = mesh(lathe(rounded([[0.001, 0], [bot / 2, 0], [top / 2, L], [0.001, L]], [0, 0.08, 0.1], 3), 48), mat.make.solid(toLinear(stopperColor), 0.8));
      m.position.y = H - seat;
      m.userData.size = s[0];
      m.userData.y0 = m.position.y;
      return m;
    },
    foil() {
      const rnd = seeded(11), ph = [rnd() * 6, rnd() * 6, rnd() * 6];
      const geo = lathe(rounded([[0.001, H + 0.1], [rn + 0.13, H + 0.06], [rn + 0.16, H - 0.6], [rn + 0.15, H - 1.7], [rn + 0.42, H - 2.5]], [0, 0.12, 0.3, 0.3], 4), 56);
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z);
        if (r < 0.02) continue;
        const down = clamp((H - y) / 2.5), n = Math.sin(7 * a + ph[0] + 3 * y) * 0.6 + Math.sin(13 * a - 5 * y + ph[1]) * 0.3 + Math.sin(23 * a + 9 * y + ph[2]) * 0.2;
        const k = 1 + (0.025 + 0.09 * down * down) * n;
        p.setXYZ(i, x * k, y + 0.03 * n * (1 - down), z * k);
      }
      geo.computeVertexNormals();
      return mesh(geo, mat.make.standard({ color: toLinear('#d5dae0'), metalness: 0.8, roughness: 0.3, flatShading: true, side: THREE.DoubleSide }));
    },
    cotton() {
      const geo = lathe(rounded([[0.001, H - 2.4], [idn - 0.02, H - 2.4], [idn - 0.02, H], [rn + 0.2, H + 0.45], [rn * 0.55, H + 1.05], [0.001, H + 1.1]], [0, 0.15, 0.1, 0.35, 0.3], 5), 40);
      const p = geo.attributes.position, rnd = seeded(5), ph = [rnd() * 6, rnd() * 6];
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x);
        if (y < H || Math.hypot(x, z) < 0.02) continue;
        const k = 1 + 0.07 * Math.sin(5 * a + ph[0] + 4 * y) + 0.05 * Math.sin(11 * a - 6 * y + ph[1]);
        p.setXYZ(i, x * k, y + 0.06 * Math.sin(9 * a + ph[1]), z * k);
      }
      geo.computeVertexNormals();
      return mesh(geo, mat.make.standard({ color: toLinear('#f3f1ea'), roughness: 1 }));
    },
  };
  // open k: the closure lifts 3 cm by 0.98 and is set aside at 1
  const lift = (k) => {
    const m = kinds[api.closure];
    if (!m) return;
    m.position.y = (m.userData.y0 ?? 0) + Math.min(1, k / 0.98) * 3;
    m.visible = k < 1;
  };
  const api = {
    group: g, liquid, capacity: cap, radius: rn - t, outerRadius: rn, height: H, closure: null,
    anchors: { top: V3(0, H, 0), floor: V3(0, floor, 0), spout: V3(rn + 0.1, H, 0) },
    /** 'stopper', 'foil', 'cotton' or null. */
    setClosure(kind) {
      if (kind && !kinds[kind] && build[kind]) g.add((kinds[kind] = build[kind]()));
      for (const k in kinds) kinds[k].visible = k === kind;
      this.closure = kind || null;
      if (this.state?.open) lift(this.state.open);
      return this;
    },
  };
  // made closed, it opens: a pour from it lifts the closure first, and fit goes to a flask made open
  return prop(api, [
    container({ capacity: cap, liquid, clear: liquidColor }),
    pourable({ spout: api.anchors.spout }),
    ...(closure ? [openable({ style: 'lift', apply: lift })] : []),
  ]).setClosure(closure);
}

/* ----- volumetric flask ----- */

// unit pear: flat base, widest a third of the way up, tapering into the neck
const PEAR = [[0.6, 0], [0.84, 0.06], [0.97, 0.22], [1.0, 0.42], [0.96, 0.7], [0.83, 1.02], [0.63, 1.36], [0.43, 1.7], [0.3, 1.98]];
// neck outer radius, neck length above the bulb, ring height above the bulb, tolerance (ISO 1042 / ASTM E288
// class A, mL), ground joint length (NS 10/19 to 24/29), stopper head height, head overhang past the neck,
// collar overhang (0.18 unless given)
const VOLUMETRIC = {
  10: [0.55, 5.8, 2.4, '±0.020', 1.9, 0.55, 0.12, 0.09], 25: [0.6, 6.7, 2.8, '±0.03', 1.9, 0.75, 0.26], 50: [0.66, 8.6, 3.2, '±0.05', 2.1, 0.85, 0.34],
  100: [0.72, 9.5, 3.8, '±0.08', 2.1, 0.95, 0.42], 250: [0.86, 11, 4.3, '±0.12', 2.1, 0.95, 0.42],
  500: [1.0, 14.5, 5.0, '±0.20', 2.6, 1.15, 0.5], 1000: [1.3, 15.6, 5.6, '±0.30', 2.9, 1.3, 0.55],
};

/** Class A volumetric flask, cap 10 / 25 / 50 / 100 / 250 / 500 / 1000 mL: pear bulb, long neck with
 *  the calibration ring (placed where the bulb holds exactly `cap`), ground joint, octagonal plastic
 *  stopper. stopper: a picked hex, or null. */
export function makeVolumetricFlask(mat, { capacity: cap = 100, stopper = '#2563eb', liquidColor = WATER } = {}) {
  if (!VOLUMETRIC[cap]) cap = 100;
  const [rn, nl, markH, tol, jl, hh, ho, co = 0.18] = VOLUMETRIC[cap];
  const g = new THREE.Group(), t = 0.11, tb = 0.2, y0 = 0.015, ri = rn - t;
  const curve = (s) => {
    const pts = PEAR.map(([r, y]) => V3(r * s, y0 + y * s, 0));
    pts.push(V3(rn + 0.05, y0 + 2.22 * s, 0), V3(rn, y0 + 2.22 * s + 0.6, 0));
    return new THREE.CatmullRomCurve3(pts, false, 'centripetal').getPoints(48).map((p) => [p.x, p.y]);
  };
  const vol = (pts) => pts.reduce((v, [r1, y1], i) => (i ? v + Math.PI / 3 * (y1 - pts[i - 1][1]) * (r1 * r1 + r1 * pts[i - 1][0] + pts[i - 1][0] ** 2) : 0), 0);
  const inner = (s) => curve(s).map(([r, y]) => [Math.max(0.001, r - t), Math.max(y, y0 + tb)]);
  let s = 3;
  for (let i = 0; i < 6; i++) { const pts = inner(s); s *= Math.cbrt((cap - Math.PI * ri * ri * (markH - (pts[pts.length - 1][1] - y0 - 2.22 * s))) / vol(pts)); }
  const bulb = curve(s), yJ = y0 + 2.22 * s, H = yJ + nl;
  const outer = [[0.001, y0], ...bulb, [rn, H - jl], [rn + 0.07, H - 0.12], [rn + 0.12, H - 0.04], [rn + 0.08, H]];
  const innerUp = [[0.001, y0 + tb], ...inner(s).filter(([, y]) => y > y0 + tb), [ri, H - jl], [ri + 0.03, H]];
  shell(g, lathe([...outer, ...innerUp.slice().reverse()], 72), mat.wideGlass);
  const joint = mesh(lathe([[rn + 0.006, H - jl], [rn + 0.076, H - 0.12]], 48), mat.make.glass({ roughness: 0.7, opacity: 0.6, color: '#f1f4f7', edge: 0.4 }), { cast: false });
  joint.renderOrder = 4;
  g.add(joint, ring(mat.glassEdge, bulb[0][0] - 0.15, 0.1, 0.08));

  const liquid = makeLiquid(mat, g, { wall: innerUp, inset: 0.015, lip: V3(rn + 0.1, H, 0), color: liquidColor, opacity: 0.5 });
  const floor = y0 + tb, markY = floor + liquid.levelAt(cap);
  g.add(ring(mat.make.standard({ color: toLinear('#d4dbe2'), roughness: 0.9, transparent: true, opacity: 0.95, depthWrite: false }), rn + 0.006, markY, 0.028, 5));

  const by0 = y0 + 0.92 * s, by1 = y0 + 1.42 * s, rb = (y) => rAt(bulb, y) + 0.02, font = 0.16 * s;
  printBand(g, { r0: rb(by0), r1: rb(by1), y0: by0, y1: by1, arc: 1.15, center: -0.1 }, (c, P) => {
    setInk(c, WHITE, P.k, font * 1.25);
    c.textAlign = 'center';
    const cx = P.x(P.W / 2), Hh = by1 - by0;
    c.fillText(`${cap} mL`, cx, P.y(by1 - Hh * 0.22));
    setInk(c, WHITE, P.k, font * 0.62);
    c.fillText(`A   TC 20 °C   ${tol} mL`, cx, P.y(by1 - Hh * 0.56));
    c.fillText('BORO 3.3', cx, P.y(by1 - Hh * 0.8));
  });

  let plug = null;
  if (stopper) {
    plug = new THREE.Group();
    const pm = mat.make.solid(toLinear(stopper), 0.45), hr = rn + ho;
    plug.add(mesh(lathe([[0.001, -jl + 0.25], [ri + 0.005, -jl + 0.25], [ri + 0.035, 0], [0.001, 0]], 32), pm));
    const ct = Math.min(0.18, co + 0.04);
    plug.add(mesh(lathe([[0.001, 0], [rn + co, 0], [rn + co, ct], [0.001, ct]], 40), pm));
    const head = mesh(new THREE.CylinderGeometry(hr, hr, hh, 8), pm);
    head.position.y = ct + hh / 2;
    plug.add(head);
    plug.position.y = H;
    g.add(plug);
  }
  return {
    group: g, liquid, capacity: cap, height: H, stopper: plug,
    anchors: { top: V3(0, H, 0), floor: V3(0, floor, 0), spout: V3(rn + 0.1, H, 0), mark: V3(0, markY, 0) },
  };
}

/* ----- graduated cylinder ----- */

// inner radius, height, foot circumradius, glass wall, minor / mid / numbered (mL), tolerance (ISO 4788 class B)
const CYLINDERS = {
  5: [0.46, 12.5, 2.2, 0.09, 0.1, 0.5, 1, '±0.1'], 50: [1.05, 20.5, 3.7, 0.13, 1, 5, 10, '±1.0'],
  500: [2.45, 39, 6.5, 0.2, 5, 25, 50, '±5.0'], 1000: [3.1, 46, 8.0, 0.24, 10, 50, 100, '±10'],
  10: [0.6, 14.5, 2.6, 0.1, 0.2, 1, 1, '±0.2'], 25: [0.83, 17.5, 3.1, 0.12, 0.5, 1, 5, '±0.5'],
  100: [1.3, 25, 4.3, 0.14, 1, 5, 10, '±1.0'], 250: [1.76, 33.5, 5.3, 0.16, 2, 10, 20, '±2.0'],
};

/** Graduated cylinder, cap 5 / 10 / 25 / 50 / 100 / 250 / 500 / 1000 mL, glass with a hexagonal foot (glass, or blue
 *  polypropylene with plastic: true), pour spout, enamel scale numbered to capacity (ink 'blue' or 'white'),
 *  and a concave meniscus that follows the liquid. markY(mL) is the local y of a line. */
export function makeGradCylinder(mat, { capacity: cap = 100, plastic = false, ink = 'blue', liquidColor = WATER, meniscus = true } = {}) {
  if (!CYLINDERS[cap]) cap = 100;
  const [ri, H, fr, t, minor, mid, num, tol] = CYLINDERS[cap];
  const g = new THREE.Group(), ro = ri + t, fh = 0.6 + fr * 0.05, floor = fh + 0.55 + ri * 0.3;

  // foot: a rounded hexagon slab
  const hex = new THREE.Shape();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2, b = ((i + 1) / 6) * Math.PI * 2, cr = 0.12;
    const p = [fr * Math.cos(a), fr * Math.sin(a)], q = [fr * Math.cos(b), fr * Math.sin(b)];
    const s0 = [lerp(p[0], q[0], cr), lerp(p[1], q[1], cr)], s1 = [lerp(p[0], q[0], 1 - cr), lerp(p[1], q[1], 1 - cr)];
    if (!i) hex.moveTo(...s0); else hex.quadraticCurveTo(p[0], p[1], ...s0);
    hex.lineTo(...s1);
    if (i === 5) hex.quadraticCurveTo(q[0], q[1], lerp(q[0], fr * Math.cos(Math.PI / 3), cr), lerp(q[1], fr * Math.sin(Math.PI / 3), cr));
  }
  const bt = 0.08, foot = mesh(new THREE.ExtrudeGeometry(hex, { depth: fh - 0.015 - 2 * bt, bevelEnabled: true, bevelThickness: bt, bevelSize: bt, bevelSegments: 3, curveSegments: 6 }),
    plastic ? mat.make.solid(toLinear('#2f66d0'), 0.5) : mat.make.glass({ opacity: 0.45, color: '#dde8f1' }), { cast: plastic });
  foot.rotation.x = -Math.PI / 2; foot.rotation.z = Math.PI / 6; foot.position.y = 0.015 + bt;
  if (!plastic) foot.renderOrder = 3;
  g.add(foot);

  // column: a thick glass stem flaring onto the foot, the spout pulled out at +x
  const outer = rounded([[0.001, fh - 0.04], [ro + 0.55, fh - 0.04], [ro + 0.1, fh + 0.5], [ro, fh + 1.2], [ro, H - 0.12]], [0, 0.2, 0.3, 0.4]);
  const geo = lathe([...outer, [ro + 0.05, H - 0.06], [ro + 0.02, H], [ri, H], [ri, floor], [0.001, floor]], 72);
  const p = geo.attributes.position, sp = 0.25 + ri * 0.12, sh = 1.0 + ri * 0.3;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z);
    if (y < H - sh || r < 0.01) continue;
    const a = Math.atan2(z, x), w = Math.exp(-((a / 0.42) ** 2)) * ((y - (H - sh)) / sh) ** 2, k = (r + sp * w) / r;
    p.setXYZ(i, x * k, y, z * k);
  }
  geo.computeVertexNormals();
  shell(g, geo, mat.glass);
  g.add(ring(mat.glassEdge, ro - 0.02, fh + 0.9, 0.05));

  const liquid = makeLiquid(mat, g, { wall: [[ri, floor], [ri, H]], inset: 0.015, segments: 40, lip: V3(ro + sp, H, 0), color: liquidColor, opacity: 0.5 });
  const markY = (mL) => floor + liquid.levelAt(mL), top = markY(cap);

  const font = clamp(0.2 + ri * 0.17, 0.26, 0.8), col = ink === 'white' ? WHITE : BLUE;
  printBand(g, { r0: ro + 0.012, y0: floor - 0.2, y1: top + font * 4.2, arc: 1.75, center: 0.2 }, (c, P) => {
    drawScale(c, P, { levelY: markY, from: minor, top: cap, minor, mid, num, font, color: col });
    setInk(c, col, P.k, font * 0.95);
    c.fillText(`${cap} mL`, P.x(0.05), P.y(top + font * 2.9));
    setInk(c, col, P.k, font * 0.6);
    c.fillText(`B  In 20 °C  ${tol}`, P.x(0.05), P.y(top + font * 1.6));
  });

  if (meniscus) {
    // water wets clean glass: the surface climbs the wall over about one capillary length (0.27 cm)
    const lc = 0.27, mh = Math.min(0.2, ri * 0.3), r0 = Math.max(0.001, ri - 4 * lc), prof = [];
    for (let i = 0; i <= 16; i++) { const rr = lerp(r0, ri - 0.016, (i / 16) ** 0.6); prof.push([rr, mh * Math.exp(-(ri - rr) / lc) - mh * Math.exp(-(ri - r0) / lc)]); }
    const men = mesh(lathe(prof, 40), mat.make.liquid(liquidColor, 0.5, { roughness: 0.06 }), { cast: false, receive: false });
    men.renderOrder = 1; men.frustumCulled = false; men.userData.noSketch = true;
    const up = new THREE.Vector3(), T = new THREE.Matrix4(), S = new THREE.Matrix4().makeScale(1e-5, 1e-5, 1e-5);
    men.onBeforeRender = () => {
      up.setFromMatrixColumn(g.matrixWorld, 1).normalize();
      const off = liquid.level <= 0.05 || liquid.pour > 0 || up.y < Math.cos(0.18);
      T.makeTranslation(0, floor + liquid.level, 0);
      men.matrixWorld.multiplyMatrices(g.matrixWorld, off ? S : T);
    };
    g.add(men);
    // keep it the liquid's colour
    const cloud = liquid.setCloud.bind(liquid);
    liquid.setCloud = (k) => { cloud(k); men.material.color.copy(liquid.mesh.material.color); men.material.opacity = liquid.mesh.material.opacity; return liquid; };
    liquid.meniscus = men;
  }
  return {
    group: g, liquid, capacity: cap, height: H, markY,
    anchors: { top: V3(0, H, 0), floor: V3(0, floor, 0), spout: V3(ro + sp, H, 0) },
  };
}

/* ----- conical centrifuge tube ----- */

// outer radius, rim height, cone length, tip radius, wall, cap radius, cap height, lines / numbered
const CONICALS = { 15: [0.85, 11.75, 2.2, 0.12, 0.08, 1.06, 1.25, 0.5, 1], 50: [1.48, 11.2, 2.0, 0.25, 0.1, 1.72, 1.5, 2.5, 5] };

/** Polypropylene conical centrifuge tube, 15 or 50 mL: screw cap (blue on a 15, orange on a
 *  50 unless capColor), black printed scale, white writing patch (label writes on it).
 *  skirted (50 only) adds the moulded skirt it stands on. setOpen(0..1 or bool); open reads it.
 *  cap is the screw cap's Object3D. v2 (container, pourable, openable, pellets). */
export function makeConicalTube(mat, { capacity = 15, skirted = false, capColor, label, liquidColor = WATER } = {}) {
  if (!CONICALS[capacity]) capacity = 15;
  const [r, L, ch, rt, t, rc, hc, minor, num] = CONICALS[capacity];
  const skirt = skirted && capacity >= 50, yo = skirt ? 0.32 : 0;
  const g = new THREE.Group(), body = new THREE.Group();
  body.position.y = yo; g.add(body);
  const pp = mat.make.plastic({ color: '#e9eef2', opacity: 0.42, roughness: 0.25 });
  const outer = rounded([[0.001, 0.015], [rt, 0.05], [r, ch], [r, L]], [0, rt * 0.8, 0.5]);
  const innerUp = rounded([[0.001, 0.015 + t * 1.6], [rt - t * 0.5, 0.05 + t * 1.2], [r - t, ch + 0.05], [r - t, L]], [0, rt * 0.6, 0.45]);
  shell(body, lathe([...outer, [r - t * 0.3, L + 0.02], ...innerUp.slice().reverse()], 56), pp);
  body.add(ring(mat.glassEdge, r - t / 2, L, t * 0.55));

  // two turns of thread under the cap
  const y0 = L - hc + 0.25, y1 = L - 0.25, turns = 2;
  const helix = new THREE.Curve();
  helix.getPoint = (u, out = V3()) => { const a = u * turns * Math.PI * 2; return out.set((r + 0.02) * Math.cos(a), lerp(y0, y1, u), (r + 0.02) * Math.sin(a)); };
  shell(body, new THREE.TubeGeometry(helix, 96, 0.045, 6), mat.make.plastic({ color: '#e3e9ee', opacity: 0.6, roughness: 0.3 }));

  if (skirt) {
    const sm = mat.make.plastic({ color: '#e9eef2', opacity: 0.55, roughness: 0.3 }), rs = r - 0.12, top = yo + ch * 0.8;
    const band = (a, b) => shell(g, lathe([[rs, a], [rs, b], [rs - 0.08, b], [rs - 0.08, a], [rs, a]], 48), sm);
    band(0.015, 0.4); band(top - 0.3, top);
    for (let i = 0; i < 4; i++) {
      const post = mesh(new THREE.CylinderGeometry(rs, rs, top - 0.7, 12, 1, true, (i / 4) * Math.PI * 2 + 0.3, 0.95), sm, { cast: false });
      post.position.y = (top + 0.1) / 2; post.renderOrder = 3;
      g.add(post);
    }
    // ribs joining skirt to cone, so it reads as one moulding
    for (let i = 0; i < 4; i++) {
      const rib = mesh(new THREE.BoxGeometry(rs - rt, 0.08, 0.08), sm, { cast: false });
      const a = (i / 4) * Math.PI * 2 + 0.3 + 0.475;   // a post's centre, in CylinderGeometry's angle
      rib.position.set(Math.sin(a) * (rs + rt) / 2, top - 0.15, Math.cos(a) * (rs + rt) / 2); rib.rotation.y = a - Math.PI / 2; rib.renderOrder = 3;
      g.add(rib);
    }
  }

  const liquid = makeLiquid(mat, body, { wall: innerUp, inset: 0.01, segments: 40, lip: V3(r, L, 0), color: liquidColor, opacity: 0.55 });
  const floor = innerUp[0][1], levelY = (mL) => floor + liquid.levelAt(mL);
  const first = Math.ceil(liquid.volumeAt(ch + 0.15 - floor) / minor) * minor, top = levelY(capacity), font = capacity >= 50 ? 0.3 : 0.2;
  printBand(body, { r0: r + 0.008, y0: ch + 0.05, y1: top + 1.0, arc: 1.25, center: -0.55 }, (c, P) => {
    drawScale(c, P, { levelY, from: first, top: capacity, minor, mid: num, num, lens: [0.2, 0.32, 0.32], font, color: BLACK });
    setInk(c, BLACK, P.k, font * 0.95);
    c.fillText(`${capacity} mL`, P.x(0.05), P.y(top + 0.55));
  });
  const ph = (top - ch) * 0.55, py = ch + (top - ch) * 0.3;
  printBand(body, { r0: r + 0.01, y0: py, y1: py + ph, arc: capacity >= 50 ? 1.15 : 1.4, center: 0.65 }, (c, P) => drawPatch(c, P, ph, label));

  // screw cap: knurled skirt, flat top, hollow underneath
  const capGeo = lathe([[0.001, hc], [rc - 0.1, hc], [rc, hc - 0.1], [rc, hc - 0.13], [rc, hc / 2], [rc, 0.11], [rc, 0.06], [rc - 0.05, 0], [r + 0.04, 0], [r + 0.04, hc - 0.18], [0.001, hc - 0.18]], 240);
  const cp = capGeo.attributes.position, ribs = capacity >= 50 ? 60 : 40;
  for (let i = 0; i < cp.count; i++) {
    const x = cp.getX(i), z = cp.getZ(i), y = cp.getY(i), rr = Math.hypot(x, z);
    if (rr < rc - 0.06 || y > hc - 0.12 || y < 0.1) continue;
    const k = (rr + 0.035 * Math.max(0, Math.cos(ribs * Math.atan2(z, x))) ** 0.5) / rr;
    cp.setXYZ(i, x * k, y, z * k);
  }
  capGeo.computeVertexNormals();
  const capMesh = mesh(capGeo, mat.make.solid(capColor ? toLinear(capColor) : toLinear(capacity >= 50 ? '#f28a2e' : '#2f6fd6'), 0.5));
  const pivot = new THREE.Group();
  pivot.position.y = L - hc + 0.2; pivot.add(capMesh); body.add(pivot);
  const capBase = pivot.position.y;

  const api = {
    group: g, liquid, capacity, height: yo + L, cap: pivot,
    anchors: { top: V3(0, yo + L, 0), floor: V3(0, yo + floor, 0), spout: V3(r, yo + L, 0) },
  };
  /** setOpen: 0 closed; to 0.6 unscrews two turns; to 1 lifts the cap 3 cm clear. true / false work. */
  const turnCap = (k) => {
    const u = clamp(k / 0.6), v = clamp((k - 0.6) / 0.4);
    pivot.rotation.y = u * turns * Math.PI * 2;
    pivot.position.y = capBase + u * (y1 - y0) + v * 3;
  };
  return prop(api, [
    container({ capacity, liquid, clear: liquidColor, depth: 2 * r }),
    pourable({ spout: api.anchors.spout }),
    openable({ apply: turnCap, style: 'unscrew' }),
    pellets({ draw: pelletIn(mat, body, innerUp, liquid) }),
  ]).setOpen(0);
}
