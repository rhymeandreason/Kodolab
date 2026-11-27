/* Separation and vacuum: side-arm filter flask, rubber vacuum tubing, glass tubing, round-bottom
 * flask on a cork ring, separatory funnel, rubber stoppers and boiling chips. Borosilicate glass,
 * PTFE stopcock, gum rubber.
 *
 *   const f = makeFilterFlask(mat, { capacity: 500 });  f.mount(makeBuchnerFunnel(mat));  f.liquid.setVolume(120);
 *   const h = makeVacuumHose(mat, { from: worldOfBarb, to: tapPoint });   // h.setEnds(a, b) re-routes it
 *   const tube = makeGlassTubing(mat, { bend: 90 });
 *   const rb = makeRoundFlask(mat, { capacity: 250 });  makeCorkRing(mat).seat(rb);
 *   const sep = makeSeparatoryFunnel(mat, { capacity: 125 });  sep.setLayers(40, 30);  sep.setStopcock(1);
 *   const s = makeStopper(mat, { number: 6, holes: 2 });  s.insert(tube, 0);
 *   const chips = makeBoilingChips(mat, { count: 5 });
 *
 * The flasks and the funnel have capacity (mL, nominal) and height (rim).
 * Origins: centre of the base, except the round-bottom flask (the bottom of its bulb), the
 * separatory funnel and the glass tubing (the tip of the stem / tube), and the hose (its ends are
 * given in the hose's own space). A stopper's origin is the centre of its narrow end.
 */
import * as THREE from 'three';
import { V3, clamp, lerp } from '../core/math.js';
import { seeded } from '../core/random.js';
import { FONT, makeCanvas, canvasTex } from '../core/canvas.js';
import { mesh, lathe, wrapLabel, rbox } from '../core/geometry.js';
import { makeLiquid } from '../core/liquid.js';
import { texCache } from './shapes.js';
import { rounded } from './porcelain.js';
import { toLinear } from '../materials.js';

const Y0 = 0.015;
const WATER = toLinear('#8cc4ee');
const ORGANIC = toLinear('#f0cf62');
const RUBBER = { amber: '#c9782f', red: '#b8412f' };

function shell(g, geo, m, order = 3) {
  const s = mesh(geo, m, { cast: false });
  s.renderOrder = order; g.add(s);
  return s;
}
function edge(mat, r, y, tube) {
  const t = mesh(new THREE.TorusGeometry(r, tube, 8, 64), mat.glassEdge, { cast: false });
  t.rotation.x = Math.PI / 2; t.position.y = y; t.renderOrder = 4;
  return t;
}
function rAt(pts, y) {
  for (let i = 1; i < pts.length; i++) {
    const [r0, y0] = pts[i - 1], [r1, y1] = pts[i];
    if (y <= y1 && y1 > y0) return lerp(r0, r1, clamp((y - y0) / (y1 - y0)));
  }
  return pts[pts.length - 1][0];
}

/* ----- filter flask ----- */

// heavy-wall side-arm flasks: base radius, height, neck outer radius, neck length, wall, scale step, numbered every
const FILTER = { 250: [4.3, 14.5, 1.9, 4.0, 0.25, 50, 50], 500: [5.3, 18.0, 2.2, 4.6, 0.3, 50, 100], 1000: [6.6, 23.0, 2.6, 5.4, 0.35, 100, 200] };

/** Heavy-walled side-arm filter (Büchner) flask, cap 250 / 500 / 1000 mL, a serrated hose barb on
 *  the side arm (+x) 2.2 cm under the rim. White enamel graduations (approximate) and marking patch.
 *  mount(prop) seats a Büchner funnel or a stopper in the neck (anything with seatY(r)) and returns
 *  it. anchors top (rim centre), floor, end (the open end of the barb, where the hose goes). */
export function makeFilterFlask(mat, { capacity, cap = capacity ?? 500, liquidColor = WATER } = {}) { // cap: alias, removed after migration
  if (!FILTER[cap]) cap = 500;
  const [R, H, rn, nh, t, step, num] = FILTER[cap];
  const g = new THREE.Group(), yN = H - nh, tb = t + 0.15;
  const outer = rounded([[0.001, Y0], [R, Y0], [rn, yN], [rn, H - 0.3]], [0, 0.7, 1.3]);
  const innerUp = rounded([[0.001, Y0 + tb], [R - t - 0.04, Y0 + tb], [rn - t, yN - 0.05], [rn - t, H]], [0, 0.6, 1.2]);
  const bead = [[rn + 0.1, H - 0.25], [rn + 0.13, H - 0.12], [rn + 0.08, H - 0.01], [rn - 0.04, H]];
  shell(g, lathe([...outer, ...bead, ...innerUp.slice().reverse()], 72), mat.wideGlass);
  g.add(edge(mat, rn + 0.08, H - 0.12, 0.08), edge(mat, R - 0.22, 0.14, 0.1));

  // side arm: a tapered glass tube with three barbs, lathed along y then laid along +x
  const ya = H - 2.2, a0 = rn - t * 0.6, L = 3.4, arm = [];
  const out = [[0.62, 0], [0.55, 1.1]];
  for (let i = 0; i < 3; i++) { const u = 1.3 + i * 0.62; out.push([0.47, u], [0.6, u + 0.5], [0.47, u + 0.52]); }
  out.push([0.45, L - 0.05], [0.4, L]);
  arm.push(...out, [0.24, L], [0.25, L - 0.1], [0.26, 0]);
  const armM = shell(g, lathe(arm, 28), mat.glass);
  armM.rotation.z = -Math.PI / 2; armM.position.set(a0, ya, 0);
  const tip = edge(mat, 0.32, 0, 0.05);
  tip.rotation.set(0, Math.PI / 2, 0); tip.position.set(a0 + L, ya, 0);
  g.add(tip);

  const liquid = makeLiquid(mat, g, { wall: innerUp, inset: 0.02, color: liquidColor, opacity: 0.5 });
  const floor = Y0 + tb, levelY = (mL) => floor + liquid.levelAt(mL);

  // enamel scale on the cone
  const cone = (y) => lerp(R, rn, (y - Y0) / (yN - Y0)) + 0.016;
  const sy0 = 0.9, sy1 = yN - 1.4, font = 0.32 + R * 0.03;
  const W = 0.8 * (cone(sy0) + cone(sy1)) / 2, Hh = sy1 - sy0, cw = Math.round(Math.min(1024, 4096 * W / Hh)), k = cw / W;
  g.add(wrapLabel({ rTop: cone(sy1), rBot: cone(sy0), y0: sy0, y1: sy1, arc: 0.8, center: -0.25, w: cw, order: 5, draw: (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.fillStyle = c.strokeStyle = 'rgba(255,255,255,0.97)'; c.shadowColor = 'rgba(20,32,48,0.95)'; c.shadowBlur = 0.04 * k;
    c.lineWidth = Math.max(1.5, 0.035 * k); c.font = `700 ${font * k}px ${FONT}`; c.textBaseline = 'middle';
    const py = (ly) => (sy1 - ly) * h / Hh;
    for (let mL = step; mL < cap; mL += step) {
      const y = levelY(mL);
      if (y < sy0 + 0.3 || y > sy1 - font * 0.6) continue;
      const big = mL % num === 0;
      c.beginPath(); c.moveTo(0.05 * k, py(y)); c.lineTo((big ? 0.5 : 0.3) * W * k, py(y)); c.stroke();
      if (big) c.fillText(String(mL), (0.5 * W + 0.1) * k, py(y));
    }
    c.font = `700 ${font * 0.75 * k}px ${FONT}`;
    c.fillText(`${cap} mL`, 0.05 * k, py(sy0 + 0.3));
  } }));
  const ph = Math.min(2.4, Hh * 0.4), pyy = sy0 + Hh * 0.3;
  g.add(wrapLabel({ rTop: cone(pyy + ph), rBot: cone(pyy), y0: pyy, y1: pyy + ph, arc: 0.6, center: 0.6, w: 256, order: 5, draw: (c, w, h) => {
    c.clearRect(0, 0, w, h); c.fillStyle = 'rgba(250,250,248,0.94)';
    c.beginPath(); c.roundRect(4, 4, w - 8, h - 8, 10); c.fill();
  } }));

  const neckR = rn - t;
  return {
    group: g, liquid, capacity: cap, height: H, neckR,
    get cap() { return this.capacity; }, // alias, removed after migration
    anchors: { top: V3(0, H, 0), floor: V3(0, floor, 0), end: V3(a0 + L, ya, 0) },
    /** Seat a funnel or stopper (seatY(r) gives its local y at radius r) in the neck. */
    mount(p) {
      const y = p.seatY ? p.seatY(neckR) : null;
      p.group.position.set(0, H - (y ?? 0), 0);
      g.add(p.group);
      return p;
    },
  };
}

/* ----- tubing ----- */

/** Rubber tubing along a curve from `from` to `to` (local space). Thick-walled vacuum tubing by
 *  default (1/4 in bore, 5/8 in OD); thin: true is ordinary 1/4 in rubber tubing (3/8 in OD).
 *  It leaves each end along fromDir / toDir (default: level, toward the other end), and between
 *  them sags by `sag` cm, never below y = floor (null: no floor). color 'amber', 'red' or a hex.
 *  setEnds(from, to, { fromDir, toDir, sag }) re-routes it. anchors tip (from), end (to). */
export function makeVacuumHose(mat, { from = V3(-12, 4, 0), to = V3(12, 10, 0), fromDir, toDir, sag = 6, floor = 0, thin = false, color = 'amber', id = 0.64, od } = {}) {
  od ??= thin ? 0.95 : 1.59;
  const ro = od / 2, ri = id / 2;
  const g = new THREE.Group();
  const rub = mat.make.solid(toLinear(RUBBER[color] || color), 0.55);
  const bore = mat.make.solid(toLinear(RUBBER[color] || color), 0.8, { side: THREE.BackSide });
  bore.color.multiplyScalar(0.55);
  const parts = [];
  const api = {
    group: g, od, id, curve: null,
    anchors: { tip: V3(), end: V3() },
    setEnds(a, b, o = {}) {
      parts.forEach((m) => { g.remove(m); m.geometry.dispose(); });
      parts.length = 0;
      const s = o.sag ?? sag, fl = (o.floor === undefined ? floor : o.floor);
      const flat = V3(b.x - a.x, 0, b.z - a.z), span = Math.max(1, a.distanceTo(b));
      if (flat.lengthSq() < 1e-6) flat.set(1, 0, 0);
      flat.normalize();
      const da = (o.fromDir || fromDir || flat).clone().normalize(), db = (o.toDir || toDir || flat.clone().negate()).clone().normalize();
      const lead = Math.min(4, span * 0.25);
      const p1 = a.clone().addScaledVector(da, lead), p3 = b.clone().addScaledVector(db, lead);
      const mid = p1.clone().add(p3).multiplyScalar(0.5); mid.y = Math.min(p1.y, p3.y) - s;
      const pts = [a.clone(), a.clone().addScaledVector(da, lead * 0.4), p1, mid, p3, b.clone().addScaledVector(db, lead * 0.4), b.clone()];
      if (fl !== null) pts.forEach((p) => { p.y = Math.max(p.y, fl + ro + Y0); });
      const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
      const n = Math.max(40, Math.round(c.getLength() * 4));
      parts.push(mesh(new THREE.TubeGeometry(c, n, ro, 20), rub), mesh(new THREE.TubeGeometry(c, n, ri, 14), bore, { cast: false }));
      for (const [u, sgn] of [[0, -1], [1, 1]]) {
        const cap = mesh(new THREE.RingGeometry(ri, ro, 24), rub, { cast: false });
        cap.position.copy(c.getPointAt(u));
        cap.quaternion.setFromUnitVectors(V3(0, 0, 1), c.getTangentAt(u).multiplyScalar(sgn));
        parts.push(cap);
      }
      parts.forEach((m) => g.add(m));
      api.curve = c;
      api.anchors.tip.copy(a); api.anchors.end.copy(b);
      return api;
    },
  };
  return api.setEnds(from, to);
}

/** Glass tubing, fire-polished ends: straight (bend 0) or a right-angle bend (bend 90) whose
 *  horizontal leg runs along +x. od in cm, length the vertical leg, leg the horizontal one.
 *  Origin at the lower end (tip), so it pushes up into a stopper hole. anchors tip, end. */
export function makeGlassTubing(mat, { od = 0.6, wall = 0.1, length = 12, bend = 0, leg = 7, radius = 1.4 } = {}) {
  const g = new THREE.Group(), ro = od / 2, ri = ro - wall;
  const end = V3();
  if (!bend) {
    shell(g, lathe(rounded([[ri, Y0], [ro, Y0], [ro, Y0 + length], [ri, Y0 + length], [ri, Y0]], [0, 0.04, 0.04, 0], 3), 24), mat.glass);
    end.set(0, Y0 + length, 0);
  } else {
    const y1 = Y0 + length - radius, path = new THREE.CurvePath();
    path.add(new THREE.LineCurve3(V3(0, Y0, 0), V3(0, y1, 0)));
    const arc = [];
    for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI / 2; arc.push(V3(radius - radius * Math.cos(a), y1 + radius * Math.sin(a), 0)); }
    for (let i = 1; i < arc.length; i++) path.add(new THREE.LineCurve3(arc[i - 1], arc[i]));
    path.add(new THREE.LineCurve3(arc[arc.length - 1], V3(radius + leg, Y0 + length, 0)));
    const n = 120;
    shell(g, new THREE.TubeGeometry(path, n, ro, 16), mat.glass);
    shell(g, new THREE.TubeGeometry(path, n, ri, 12), mat.glass);
    end.set(radius + leg, Y0 + length, 0);
  }
  for (const [p, axis] of [[V3(0, Y0, 0), V3(0, 1, 0)], [end, bend ? V3(1, 0, 0) : V3(0, 1, 0)]]) {
    const r = mesh(new THREE.TorusGeometry((ro + ri) / 2, wall / 2, 6, 24), mat.glassEdge, { cast: false });
    r.position.copy(p); r.quaternion.setFromUnitVectors(V3(0, 0, 1), axis); r.renderOrder = 4;
    g.add(r);
  }
  return { group: g, od, anchors: { tip: V3(0, Y0, 0), end } };
}

/* ----- round-bottom flask and cork ring ----- */

// bulb outer radius, neck length below the joint, wall. 250 mL 24/40: 82-83 mm bulb, 137-140 mm tall
const ROUND = { 50: [2.55, 1.2, 0.11], 100: [3.2, 1.3, 0.12], 250: [4.15, 1.5, 0.13], 500: [5.2, 1.8, 0.15] };
// standard-taper sockets: top inner diameter, ground length, neck tube outer radius (cm)
const JOINT = { '14/20': [1.4, 2.0, 0.8], '19/22': [1.9, 2.2, 1.0], '24/40': [2.4, 4.0, 1.25] };

/** Round-bottom boiling flask, cap 50 / 100 / 250 / 500 mL, with a ground-glass standard-taper
 *  socket (joint '14/20', '19/22', '24/40'; ground band frosted). Origin at the bottom of the bulb:
 *  it needs a cork ring (makeCorkRing().seat(flask)) or a clamp to stand. bulbR is the bulb's outer
 *  radius. liquid; anchors top, floor, center (the bulb's centre). */
export function makeRoundFlask(mat, { capacity, cap = capacity ?? 250, joint = '24/40', liquidColor = WATER } = {}) { // cap: alias, removed after migration
  if (!ROUND[cap]) cap = 250;
  if (!JOINT[joint]) joint = '24/40';
  const [R, neckL, t] = ROUND[cap], [jd, jL, rn] = JOINT[joint];
  const g = new THREE.Group(), yc = Y0 + R;
  const aj = Math.asin(rn / R), yj = yc + R * Math.cos(aj), ys = yj + neckL, yt = ys + jL;
  const rsi = jd / 2, rso = rsi + 0.22, rsb = rsi - jL / 20;   // the socket narrows 1:10 on diameter
  const bulb = (rad, a1) => Array.from({ length: 41 }, (_, i) => { const a = Math.PI - (i / 40) * (Math.PI - a1); return [rad * Math.sin(a), yc + rad * Math.cos(a)]; });
  const outer = [[0.001, Y0], ...bulb(R, aj + 0.12).slice(1)];
  outer.push(...rounded([[rn + 0.25, yj - 0.1], [rn, yj + 0.25], [rn, ys - 0.3], [rso - 0.05, ys + 0.3], [rso, yt - 0.3]], [0, 0.15, 0, 0.2]).slice(1));
  const lip = [[rso + 0.1, yt - 0.18], [rso + 0.1, yt - 0.05], [rso, yt], [rsi + 0.05, yt]];
  const ai = Math.asin((rn - t) / (R - t));
  const innerUp = [[0.001, Y0 + t], ...bulb(R - t, ai).slice(1), [rn - t, yj + 0.3], [rn - t, ys - 0.1], [rsb, ys + 0.1], [rsi, yt]];
  shell(g, lathe([...outer, ...lip, ...innerUp.slice().reverse()], 72), mat.wideGlass);
  g.add(edge(mat, rso + 0.07, yt - 0.1, 0.07));
  // the ground band: a frosted skin just inside the socket wall
  const frost = mat.make.physical({ color: 0xf4f6f8, roughness: 0.75, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide });
  shell(g, lathe([[rsb - 0.015, ys + 0.15], [rsi - 0.015, yt - 0.05]], 48), frost, 4);

  const liquid = makeLiquid(mat, g, { wall: innerUp.slice(0, -2), inset: 0.02, color: liquidColor, opacity: 0.5 });
  return {
    group: g, liquid, capacity: cap, height: yt, bulbR: R, joint,
    get cap() { return this.capacity; }, // alias, removed after migration
    anchors: { top: V3(0, yt, 0), floor: V3(0, Y0 + t, 0), center: V3(0, yc, 0) },
  };
}

// cork rings: outer, inner diameter (cm); all 3 cm high
const CORK = { 80: [8, 5], 110: [11, 7], 140: [14, 9] };

/** Pressed-cork ring a round-bottom flask stands in, size 80 (50 to 250 mL), 110 (500 to 1000)
 *  or 140 mm OD. seat(flask) rests a flask's bulb (bulbR) on the inner edge and returns it.
 *  anchors top (centre of the ring's top face), center. */
export function makeCorkRing(mat, { size = 80 } = {}) {
  if (!CORK[size]) size = 80;
  const [D, d] = CORK[size], ro = D / 2, ri = d / 2, h = 3;
  const g = new THREE.Group();
  const tex = texCache('cork-ring', () => {
    const c = makeCanvas(256, 256), x = c.getContext('2d'), rnd = seeded(7);
    x.fillStyle = '#c99a62'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) {
      const v = rnd();
      x.fillStyle = v < 0.5 ? `rgba(120,78,38,${0.25 + rnd() * 0.4})` : `rgba(232,196,146,${0.3 + rnd() * 0.4})`;
      x.beginPath(); x.ellipse(rnd() * 256, rnd() * 256, 0.6 + rnd() * 2.2, 0.5 + rnd() * 1.4, rnd() * 3, 0, Math.PI * 2); x.fill();
    }
    const t = canvasTex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 1);
    return t;
  });
  const mid = (ri + ro) / 2;
  const prof = rounded([[mid, Y0], [ro, Y0], [ro, Y0 + h], [ri, Y0 + h], [ri, Y0], [mid, Y0]], [0, 0.35, 0.35, 0.35, 0.35], 4);
  g.add(mesh(lathe(prof, 72), mat.make.standard({ color: 0xffffff, map: tex, roughness: 0.95 })));
  const rc = ri + 0.12, top = Y0 + h - 0.08;
  return {
    group: g, size,
    anchors: { top: V3(0, Y0 + h, 0), center: V3(0, Y0 + h / 2, 0) },
    /** Rest a round-bottom flask on the ring. */
    seat(f) {
      const Rb = f.bulbR, drop = Rb > rc ? Rb - Math.sqrt(Rb * Rb - rc * rc) : 0;
      f.group.position.set(0, top - drop - Y0, 0);
      g.add(f.group);
      return f;
    },
  };
}

/* ----- separatory funnel ----- */

// body max radius, cone height (stopcock to widest), shoulder height, joint, stem length
const SEP = { 125: [3.2, 7.2, 2.6, '19/22', 6.5], 250: [4.1, 9.0, 3.2, '24/29', 7.5] };
const SEP_JOINT = { '19/22': [1.9, 2.2], '24/29': [2.4, 2.9] };

/** Squibb (pear) separatory funnel, cap 125 or 250 mL, PTFE stopcock and a hex-head polyethylene
 *  stopper. Origin at the stem tip. It hangs in a ring by its cone: seatY(r) is the local y where
 *  the body's outer radius is r (null if a ring that size lets it through; the widest point,
 *  anchors.center, is 3.2 / 4.1 cm in radius, so a 10 cm ring is too big). Two liquids: lower and
 *  upper (core/liquid.js, liquid is lower); setLayers(lowerML, upperML) stacks them. setStopcock(0..1)
 *  turns the key from closed (across the stem) to open (in line), setOpen(0..1) lifts the stopper
 *  (open reads it).
 *  anchors tip, floor (bottom of the bowl), center, top. */
export function makeSeparatoryFunnel(mat, { capacity, cap = capacity ?? 125, lowerColor = WATER, upperColor = ORGANIC, nutColor = '#4f7b9e' } = {}) { // cap: alias, removed after migration
  if (!SEP[cap]) cap = 125;
  const [Rm, hc, hd, jn, stemL] = SEP[cap], [jd, jL] = SEP_JOINT[jn];
  const g = new THREE.Group(), t = 0.13;
  const yS = stemL, yb = yS + 2.0, yw = yb + hc, rn = jd / 2 + 0.22;
  // pear: a slightly convex cone up to the widest point, then an elliptical shoulder to the neck
  const cone = (off) => Array.from({ length: 21 }, (_, i) => { const u = i / 20; return [Math.max(0.2, 0.42 + (Rm - 0.42) * Math.pow(u, 0.82) - off), yb + u * hc]; });
  const thn = Math.acos(rn / Rm), shoulder = (off) => Array.from({ length: 21 }, (_, i) => { const a = (i / 20) * thn; return [Rm * Math.cos(a) - off, yw + hd * Math.sin(a) - off * Math.sin(a) * 0.5]; });
  const yn = yw + hd * Math.sin(thn), yt = yn + 0.6 + jL;
  const outer = [[0.25, 0], [0.4, 0.15], [0.4, yS - 0.75], [0.45, yS - 0.55], [0.45, yS + 0.55], [0.45, yb - 0.6], ...cone(0), ...shoulder(0).slice(1), [rn, yn + 0.6], [rn, yt - 0.1]];
  const lip = [[rn + 0.08, yt - 0.06], [rn, yt], [jd / 2 + 0.03, yt]];
  const innerBody = [...cone(t), ...shoulder(t).slice(1)];
  innerBody[0][0] = 0.24;
  const innerUp = [[0.17, 0.05], [0.17, yb - 0.6], ...innerBody, [rn - t, yn + 0.5], [jd / 2 - jL / 20, yn + 0.6], [jd / 2, yt]];
  shell(g, lathe([...outer, ...lip, ...innerUp.slice().reverse(), outer[0]], 64), mat.glass);
  g.add(edge(mat, rn + 0.04, yt - 0.06, 0.06));

  // stopcock: a glass barrel across the stem (along z), a PTFE plug with its key on -z and a nut on +z
  const barrel = shell(g, lathe(rounded([[0.4, -1.5], [0.7, -1.45], [0.62, 1.45], [0.4, 1.5]], [0, 0.12, 0.12], 3), 32), mat.glass);
  barrel.rotation.x = Math.PI / 2; barrel.position.y = yS;
  const ptfe = mat.make.standard({ color: toLinear('#f4f4f1'), roughness: 0.55 });
  const plug = new THREE.Group();
  plug.position.y = yS;
  const core = mesh(new THREE.CylinderGeometry(0.4, 0.5, 3.1, 24), ptfe);
  core.rotation.x = Math.PI / 2;
  const hub = mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.5, 24), ptfe);
  hub.rotation.x = Math.PI / 2; hub.position.z = -1.82;
  // the key: a flat paddle in line with the bore
  const key = mesh(rbox(1.0, 3.2, 0.36, 0.18), ptfe);
  key.geometry.translate(0, -1.6, 0); key.position.z = -2.15;
  const bore = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.92, 12), mat.make.standard({ color: toLinear('#c4cad1'), roughness: 0.4 }));
  const nut = mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.6, 6), mat.make.solid(toLinear(nutColor), 0.5));
  nut.rotation.x = Math.PI / 2; nut.position.set(0, yS, 1.85);
  const washer = mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.12, 24), ptfe);
  washer.rotation.x = Math.PI / 2; washer.position.set(0, yS, 1.52);
  plug.add(core, hub, key, bore);
  g.add(plug, nut, washer);

  // hex-head stopper, tapered to the socket
  const stopper = new THREE.Group();
  const pe = mat.make.standard({ color: toLinear('#efeee6'), roughness: 0.5 });
  const taper = mesh(lathe([[0.001, -jL + 0.2], [jd / 2 - jL / 20 + 0.1 - 0.02, -jL + 0.2], [jd / 2 - 0.02, 0], [0.001, 0]], 32), pe);
  const head = mesh(new THREE.CylinderGeometry(jd / 2 + 0.35, jd / 2 + 0.35, 0.9, 6), pe);
  head.position.y = 0.48;
  const collar = mesh(new THREE.CylinderGeometry(rn + 0.02, rn + 0.02, 0.06, 32), pe);
  collar.position.y = 0.03;
  stopper.add(taper, head, collar);
  stopper.position.y = yt + 0.03;
  g.add(stopper);

  const lower = makeLiquid(mat, g, { wall: innerBody, inset: 0.02, color: lowerColor, opacity: 0.5 });
  const upper = makeLiquid(mat, g, { wall: innerBody, inset: 0.02, color: upperColor, opacity: 0.55 });
  const outerUp = [...cone(0), ...shoulder(0).slice(1)];
  const api = {
    group: g, capacity: cap, height: yt, liquid: lower, lower, upper, stopcock: 0, open: 0,
    get cap() { return this.capacity; }, // alias, removed after migration
    get stopper() { return this.open; }, // alias, removed after migration
    anchors: { tip: V3(0, 0, 0), floor: V3(0, yb, 0), center: V3(0, yw, 0), top: V3(0, yt, 0) },
    /** Local y where the cone's outer radius is r, for hanging in a ring of inner radius r. */
    seatY(r) {
      if (r >= Rm || r <= outerUp[0][0]) return null;
      let lo = yb, hi = yw;
      for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (rAt(outerUp, m) < r) lo = m; else hi = m; }
      return lo;
    },
    /** Lower layer then upper, in mL. */
    setLayers(lo, up) {
      const l1 = lower.levelAt(lo), l2 = lower.levelAt(lo + up);
      lower.setBase(0); lower.setLevel(l1);
      upper.setBase(l1); upper.setLevel(l2);
      // two liquids meet without a visible surface: the lower cap would show as a pale band through the upper
      if (lower.cap && up > 0) lower.cap.visible = false;
      return api;
    },
    /** 0 closed: the key lies across the stem; 1 open: the key, and the bore, in line with it. */
    setStopcock(k) { api.stopcock = k = clamp(k); plug.rotation.z = Math.PI / 2 * (1 - k); },
    setOpen(k) { api.open = k = clamp(k); stopper.position.y = yt + 0.03 + k * 3.5; stopper.position.x = k * 1.5; return api; },
    setStopper(k) { return api.setOpen(k); }, // alias, removed after migration
  };
  api.setStopcock(0);
  api.setOpen(0);
  return api;
}

/* ----- rubber stoppers ----- */

// rubber stopper numbers: top diameter, bottom diameter (mm), all 25 mm long
export const STOPPER_SIZES = { 0: [17, 13], 1: [19, 14], 2: [20, 16], 3: [24, 18], 4: [26, 20], 5: [27, 23], 6: [32, 26], 7: [37, 30], 8: [41, 33] };

/** Tapered rubber stopper, number 0 to 8 (real diameters), with 0, 1 or 2 bored holes for 6 mm
 *  tubing. Origin at the centre of the narrow end, standing as it sits in a neck. seatY(r) is the
 *  local y where its radius is r; insert(prop, i, below) pushes a tube (origin at its lower end)
 *  through hole i, that end `below` cm under the stopper. holes[i] are the holes' lower ends.
 *  anchors top, tip (narrow end centre). */
export function makeStopper(mat, { number = 6, holes = 0, color = '#b5453a' } = {}) {
  if (!STOPPER_SIZES[number]) number = 6;
  const [dt, db] = STOPPER_SIZES[number], rt = dt / 20, rb = db / 20, L = 2.5, bev = 0.08;
  holes = clamp(Math.round(holes), 0, 2);
  const hr = holes === 1 ? Math.min(0.28, rb * 0.35) : Math.min(0.28, rb * 0.22), off = holes === 2 ? rb * 0.48 : 0;
  const centres = holes === 2 ? [-off, off] : holes === 1 ? [0] : [];
  const shape = new THREE.Shape();
  shape.absarc(0, 0, rt - bev, 0, Math.PI * 2, false);
  for (const x of centres) { const h = new THREE.Path(); h.absarc(x, 0, hr + bev, 0, Math.PI * 2, true); shape.holes.push(h); }
  const geo = new THREE.ExtrudeGeometry(shape, { depth: L - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: 40 });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, Y0 + bev, 0);
  // taper the outer wall only: the holes are bored straight through
  const p = geo.attributes.position, lim = centres.length ? off + hr + 0.14 : 0;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (Math.hypot(x, z) <= lim) continue;
    const s = lerp(rb / rt, 1, clamp((y - Y0) / L));
    p.setXYZ(i, x * s, y, z * s);
  }
  geo.computeVertexNormals();
  const g = new THREE.Group();
  g.add(mesh(geo, mat.make.solid(toLinear(color), 0.7)));
  const holePts = centres.map((x) => V3(x, Y0, 0));
  return {
    group: g, number, holes: holePts,
    anchors: { top: V3(0, Y0 + L, 0), tip: V3(0, Y0, 0) },
    seatY(r) { return r <= rb || r >= rt ? null : Y0 + L * (r - rb) / (rt - rb); },
    insert(prop, i = 0, below = 2) {
      const h = holePts[i];
      if (!h) return null;
      prop.group.position.set(h.x, h.y - below, h.z);
      g.add(prop.group);
      return prop;
    },
  };
}

/* ----- boiling chips ----- */

/** Boiling chips, 2 to 4 mm, instanced: kind 'ceramic' (porous grey alumina, white flecks and dark
 *  pores) or 'carbide' (black silicon carbide, glinting). A small heap (pile) or scattered. setCount(n)
 *  shows the first n. Origin at the centre of the heap on the floor. anchors center. */
export function makeBoilingChips(mat, { count = 14, pile = true, seed = 3, kind = 'ceramic' } = {}) {
  const sic = kind === 'carbide';
  const rnd = seeded(seed), max = 60;
  const geo = new THREE.IcosahedronGeometry(1, 1);
  const pp = geo.attributes.position, jit = new Map();
  for (let i = 0; i < pp.count; i++) {
    const k = `${pp.getX(i).toFixed(3)},${pp.getY(i).toFixed(3)},${pp.getZ(i).toFixed(3)}`;
    if (!jit.has(k)) jit.set(k, 0.62 + rnd() * 0.55);
    const s = jit.get(k);
    pp.setXYZ(i, pp.getX(i) * s, pp.getY(i) * s * 0.7, pp.getZ(i) * s);
  }
  geo.computeVertexNormals();
  const tex = texCache(sic ? 'boiling-chips-sic' : 'boiling-chips', () => {
    const c = makeCanvas(128, 128), x = c.getContext('2d'), r = seeded(9);
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 130; i++) { x.fillStyle = sic ? `rgba(190,200,215,${0.3 + r() * 0.5})` : `rgba(255,255,255,${0.5 + r() * 0.5})`; x.fillRect(r() * 128, r() * 128, 1 + r() * 2, 1 + r() * 2); }
    for (let i = 0; i < 480; i++) { x.fillStyle = `rgba(36,38,42,${0.25 + r() * 0.45})`; x.beginPath(); x.arc(r() * 128, r() * 128, 0.5 + r() * 1.5, 0, Math.PI * 2); x.fill(); }
    return canvasTex(c);
  });
  const m = new THREE.InstancedMesh(geo, mat.make.standard(sic
    ? { color: 0xffffff, map: tex, roughness: 0.45, metalness: 0.35, flatShading: true }
    : { color: 0xffffff, map: tex, roughness: 0.95, flatShading: true }), max);
  m.castShadow = true; m.receiveShadow = true;
  const o = new THREE.Object3D(), col = new THREE.Color();
  const tones = (sic ? ['#3b3f46', '#2f3238', '#454a52', '#35383e'] : ['#9a9c9f', '#85898e', '#a9a7a1', '#767a80', '#8f9294']).map((h) => toLinear(h));
  for (let i = 0; i < max; i++) {
    const s = 0.1 + rnd() * 0.09, a = i * 2.39996, d = pile ? 0.17 * Math.sqrt(i + 0.5) : 0.9 * Math.sqrt(i + 0.5) + rnd() * 0.4;
    const layer = pile ? Math.max(0, 0.55 - d) * 0.6 : 0;
    o.position.set(Math.cos(a) * d, Y0 + s * 0.95 + layer * rnd(), Math.sin(a) * d);
    o.rotation.set(rnd() * 0.3, rnd() * 6.3, rnd() * 0.3);
    o.scale.set(s * (0.8 + rnd() * 0.5), s, s * (0.8 + rnd() * 0.5));
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
    m.setColorAt(i, col.set(tones[i % tones.length]));
  }
  const g = new THREE.Group();
  g.add(m);
  const api = {
    group: g, mesh: m, count: 0, kind,
    anchors: { center: V3(0, Y0, 0) },
    setCount(n) { api.count = m.count = clamp(Math.round(n), 0, max); },
  };
  api.setCount(count);
  return api;
}
