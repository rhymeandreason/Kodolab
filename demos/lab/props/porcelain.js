/* Glazed porcelain: crucible and lid, pipe-clay triangle, evaporating dish, Büchner funnel.
 * Glaze is glossy white; the foot, the crucible's base and the underside of its lid are
 * left as bare biscuit, as fired porcelain is where it stood in the kiln.
 *
 *   const c = makeCrucible(mat, { size: 15 });         // 15 or 30 mL
 *   c.setOpen(0.4); c.setFill(0.3); c.setFillColor('#3f7fd6');
 *   const tri = makeClayTriangle(mat);                 // sits on makeSupportRing({ r: 5 })
 *   tri.group.position.copy(ring.anchors.top); ring.group.add(tri.group);
 *   tri.seat(c);                                       // wedges the crucible into the tubes
 *   const d = makeEvaporatingDish(mat, { size: 100 }); d.liquid.setVolume(60);
 *   const b = makeBuchnerFunnel(mat, { size: 90, paper: true });
 *   filterFlask.mount(b);                              // the rubber cone seats in the neck
 *
 * Crucible, dish and funnel have capacity (mL) and height (rim).
 * Origins: centre of the base, except the triangle (centre, on the plane its wire legs rest on,
 * so its tubes dip 0.25 cm below it inside the ring) and the Büchner funnel (the stem tip).
 */
import * as THREE from 'three';
import { V3, clamp, lerp } from '../core/math.js';
import { mesh, lathe, wrapLabel } from '../core/geometry.js';
import { makeLiquid } from '../core/liquid.js';
import { FONT } from '../core/canvas.js';
import { live, paint } from './shapes.js';
import { toLinear } from '../materials.js';

const Y0 = 0.015;
const WATER = toLinear('#8cc4ee');

/** Rounds each interior corner of a [r, y] polyline with a quadratic curve set back d[i] cm. */
export function rounded(pts, d, n = 6) {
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

/** Radius of an upward profile at height y. */
function rAt(pts, y) {
  for (let i = 1; i < pts.length; i++) {
    const [r0, y0] = pts[i - 1], [r1, y1] = pts[i];
    if (y <= y1 && y1 > y0) return lerp(r0, r1, clamp((y - y0) / (y1 - y0)));
  }
  return pts[pts.length - 1][0];
}

const glaze = (mat) => mat.make.physical({ color: toLinear('#f7f6f1'), roughness: 0.22, clearcoat: 0.9, clearcoatRoughness: 0.08, envMapIntensity: 1.1 });
const biscuit = (mat) => mat.make.standard({ color: toLinear('#e6dfd0'), roughness: 0.92 });

/** A small fired-on mark in cobalt blue: the capacity, as the makers print it. */
function mark(r0, r1, y0, y1, text, center = 0) {
  return wrapLabel({ rTop: r1 + 0.012, rBot: r0 + 0.012, y0, y1, arc: 0.9, center, w: 256, order: 5, draw: (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.fillStyle = 'rgba(38,78,170,0.9)'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `700 ${h * 0.62}px ${FONT}`;
    c.fillText(text, w / 2, h * 0.55);
  } });
}

/* ----- crucible ----- */

// CoorsTek high-form crucibles (15 mL: 35 x 28-29 mm, 30 mL 66108: 40 x 36 mm): rim outer radius,
// base outer radius, height, wall (cm)
const CRUCIBLE = { 15: [1.75, 1.0, 2.9, 0.18], 30: [2.0, 1.3, 3.6, 0.2] };

/** High-form porcelain crucible, size 15 or 30 mL, with its lid. setOpen(0..1) lifts the lid and
 *  tilts it off the rim; setFill(0..1) a powder up to that fraction of the depth, setFillColor(hex).
 *  outerR(y) is the outer radius at local y (makeClayTriangle's seat uses it). anchors top, floor, center.
 *  open (option and property) is the lid's state. */
export function makeCrucible(mat, { size = 15, lid, open = lid ?? 0, fill = 0, fillColor = '#4b8fdc' } = {}) { // lid: alias, removed after migration
  if (!CRUCIBLE[size]) size = 15;
  const [rt, rb, H, t] = CRUCIBLE[size];
  const g = new THREE.Group(), gl = glaze(mat), bis = biscuit(mat);
  const tb = 0.32, fl = Y0 + tb;
  const outerSide = rounded([[rb, Y0 + 0.14], [rt, H - 0.06], [rt - 0.03, H]], [0, 0.1]);
  const innerSide = rounded([[rt - t, H], [rt - t - 0.02, H - 0.06], [rb - t * 0.9, fl + 0.25], [rb - t - 0.45, fl], [0.001, fl]], [0, 0, 0.35, 0]);
  // bare base: flat foot with a chamfer up to the glaze line
  g.add(mesh(lathe(rounded([[0.001, Y0], [rb - 0.16, Y0], [rb, Y0 + 0.14]], [0, 0.06]), 64), bis));
  g.add(mesh(lathe([...outerSide, [rt - t * 0.5, H + 0.01], ...innerSide], 64), gl));
  g.add(mark(rAt(outerSide, 1.2), rAt(outerSide, 1.75), 1.2, 1.75, String(size)));

  // the lid: a shallow dome with a knob, a spigot underneath that drops inside the rim
  const lidG = new THREE.Group(), rl = rt + 0.12, rs = rt - t - 0.07;
  const under = [[0.001, -0.26], [rs - 0.05, -0.26], [rs, -0.2], [rs + 0.02, 0], [rl - 0.05, 0], [rl, 0.05]];
  const top = rounded([[rl, 0.05], [rl, 0.17], [rl - 0.25, 0.27], [0.55, 0.42], [0.36, 0.46], [0.42, 0.8], [0.3, 0.92], [0.001, 0.94]], [0, 0.06, 0.1, 0.1, 0.05, 0.08, 0.1], 4);
  lidG.add(mesh(lathe(under, 64), bis), mesh(lathe(top, 64), gl));
  const lidPivot = new THREE.Group();
  lidPivot.position.set(-rl, H + 0.04, 0);
  lidG.position.x = rl;
  lidPivot.add(lidG);
  g.add(lidPivot);

  // powder: a lathe of the inner wall up to the fill, with a slight mound
  const pm = live(mat.make.standard({ color: toLinear(fillColor), roughness: 0.95 }));
  const powder = mesh(new THREE.BufferGeometry(), pm);
  g.add(powder);
  const innerUp = innerSide.slice().reverse();
  const depth = H - fl;

  const api = {
    group: g, size, capacity: size, height: H, open: 0, fill: 0,
    get lid() { return this.open; }, // alias, removed after migration
    anchors: { top: V3(0, H, 0), floor: V3(0, fl, 0), center: V3(0, H / 2, 0) },
    outerR(y) { return y < Y0 + 0.14 ? rb : rAt(outerSide, y); },
    /** 0 seated, 1 lifted 2.5 cm and tipped back off the rim. */
    setOpen(k) {
      api.open = k = clamp(k);
      lidPivot.rotation.z = k * 0.55;
      lidPivot.position.y = H + 0.04 + k * 2.2;
      lidPivot.position.x = -rl - k * 0.6;
      return api;
    },
    setLid(k) { return api.setOpen(k); }, // alias, removed after migration
    setLidOn(on) { lidPivot.visible = on; },
    /** Powder up to fraction k of the inner depth. */
    setFill(k) {
      api.fill = k = clamp(k);
      powder.visible = k > 0.01;
      if (!powder.visible) return;
      const y = fl + k * depth * 0.92, r = rAt(innerUp, y) - 0.03, mound = 0.12 + r * 0.06;
      const pts = innerUp.filter((p) => p[1] < y).map(([pr, py]) => [Math.max(0.001, pr - 0.03), py]);
      pts.push([r, y], [r * 0.6, y + mound * 0.7], [0.001, y + mound]);
      powder.geometry.dispose();
      powder.geometry = lathe(pts, 48);
    },
    setFillColor(hex) { paint(g, pm, (m) => m.color.set(toLinear(hex))); },
  };
  api.setOpen(open); api.setFill(fill);
  return api;
}

/* ----- pipe-clay triangle ----- */

/** Pipe-clay triangle: three fired-clay tubes threaded on wire, the wire ends twisted together at
 *  each corner into legs long enough to rest on a support ring of radius `ring` (makeSupportRing's r).
 *  tube = the tubes' length (cm). Origin at the centre, y = 0 the underside of the legs.
 *  seat(crucible) wedges a crucible (anything with outerR(y)) against the tubes and returns it.
 *  anchors.seat is the height where a crucible's wall meets the tubes, center the triangle's middle. */
export function makeClayTriangle(mat, { ring = 5, tube = 4.6 } = {}) {
  const g = new THREE.Group();
  const wireR = 0.07, tr = 0.33, axisY = 0.15;
  const s = tube + 0.8, Rc = s / Math.sqrt(3), ri = s / (2 * Math.sqrt(3));
  const legEnd = ring + 1.1;
  const clay = mat.make.standard({ color: toLinear('#ead9bf'), roughness: 0.95 });
  const wire = mat.make.standard({ color: toLinear('#a3abb4'), roughness: 0.4, metalness: 0.8 });
  const corner = (i) => { const a = Math.PI / 2 + i * 2 * Math.PI / 3; return V3(Math.cos(a) * Rc, axisY, Math.sin(a) * Rc); };
  for (let i = 0; i < 3; i++) {
    const A = corner(i), B = corner((i + 1) % 3), mid = A.clone().add(B).multiplyScalar(0.5), dir = B.clone().sub(A).normalize();
    // the tube: a bored clay cylinder with softly rounded ends
    const prof = rounded([[0.13, -tube / 2], [tr, -tube / 2], [tr, tube / 2], [0.13, tube / 2], [0.13, -tube / 2]], [0, 0.08, 0.08, 0], 3);
    const tm = mesh(lathe(prof, 20), clay);
    tm.position.copy(mid);
    tm.quaternion.setFromUnitVectors(V3(0, 1, 0), dir);
    g.add(tm);
    // the wire through it, carried to each corner, where it turns out into the leg
    const w = mesh(new THREE.TubeGeometry(new THREE.LineCurve3(A, B), 4, wireR, 6), wire);
    g.add(w);
  }
  // legs: the two wire ends twisted round each other, out past the ring
  for (let i = 0; i < 3; i++) {
    const A = corner(i), out = V3(A.x, 0, A.z).normalize(), n2 = V3(0, 1, 0), n1 = out.clone().cross(n2);
    const L = legEnd - Rc, turns = L / 0.45;
    for (const ph of [0, Math.PI]) {
      const pts = [];
      for (let k = 0; k <= 80; k++) {
        const u = k / 80, th = ph + u * turns * Math.PI * 2, rr = wireR * (u < 0.05 ? u / 0.05 : 1);
        pts.push(A.clone().addScaledVector(out, u * L).addScaledVector(n1, Math.cos(th) * rr).addScaledVector(n2, Math.sin(th) * rr));
      }
      g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, wireR, 6), wire));
    }
  }
  const k = Math.SQRT1_2, cR = ri - tr * k, cY = axisY + tr * k;
  return {
    group: g, tube, inradius: ri,
    anchors: { seat: V3(0, cY, 0), center: V3(0, axisY, 0) },
    /** Seat a crucible where its outer wall meets the tubes. Returns it, or null if it would drop through. */
    seat(c) {
      const H = c.anchors.top.y;
      if (c.outerR(H) < cR) return null;
      let lo = 0, hi = H;
      for (let n = 0; n < 30; n++) { const m = (lo + hi) / 2; if (c.outerR(m) < cR) lo = m; else hi = m; }
      c.group.position.set(0, cY - lo, 0);
      g.add(c.group);
      return c;
    },
  };
}

/* ----- evaporating dish ----- */

// CoorsTek 66196 (60 x 24 mm, 35 mL) and 66201 (100 x 40 mm, 150 mL): rim outer radius, height,
// foot radius, wall (cm)
const DISH = { 60: [3.0, 2.4, 1.15, 0.2], 100: [5.0, 4.0, 1.9, 0.26] };
const DISH_ML = { 60: 35, 100: 150 };

/** Round-form evaporating dish with a pour spout (+x), size 60 or 100 mm across the rim.
 *  Glazed except the foot ring. liquid (core/liquid.js); anchors top, floor, spout. */
export function makeEvaporatingDish(mat, { size = 60, liquidColor = WATER } = {}) {
  if (!DISH[size]) size = 60;
  const [R, H, fr, t] = DISH[size];
  const g = new THREE.Group();
  const yb = Y0 + 0.12, a1 = 1.32, sa = Math.sin(a1), ca = 1 - Math.cos(a1);
  // the bowl is one elliptical arc from the axis to the rim; the inner wall is offset along its normal
  const arc = (off) => Array.from({ length: 33 }, (_, i) => {
    const a = (i / 32) * a1;
    return [R * Math.sin(a) / sa - off * Math.sin(a), Math.min(H - 0.03, yb + (H - yb) * (1 - Math.cos(a)) / ca + off * Math.cos(a))];
  });
  const outer = arc(0), innerUp = arc(t);
  outer[0][0] = innerUp[0][0] = 0.001;
  const outerY = (r) => yb + (H - yb) * (1 - Math.cos(Math.asin(clamp(r * sa / R)))) / ca;
  // foot ring: bare, its top buried 0.03 in the bowl so the two never share a face
  const foot = rounded([[fr - 0.16, outerY(fr - 0.16) + 0.03], [fr - 0.1, Y0], [fr + 0.08, Y0], [fr + 0.15, outerY(fr + 0.15) + 0.03]], [0, 0.05, 0.05]);
  const rim = rounded([outer[outer.length - 1], [R + 0.02, H + 0.05], [R - t * 0.5, H + 0.08], innerUp[innerUp.length - 1]], [0, 0.06, 0.06]);
  const body = [...outer, ...rim.slice(1, -1), ...innerUp.slice().reverse()];
  // the pour spout: pull the rim out and up over a short arc round +x
  const sp = 0.32 + R * 0.05;
  const spout = (geo) => {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z);
      const w = Math.max(0, 1 - (a / 0.45) ** 2) ** 2, v = clamp((y - (H - 1.0)) / 1.0) ** 2;
      if (w * v <= 0 || r < 0.01) continue;
      const k = (r + sp * w * v) / r;
      p.setXYZ(i, x * k, y + 0.12 * w * v, z * k);
    }
    geo.computeVertexNormals();
    return geo;
  };
  g.add(mesh(spout(lathe(body, 96)), glaze(mat)), mesh(lathe(foot, 96), biscuit(mat)));
  const liquid = makeLiquid(mat, g, { wall: innerUp, inset: 0.02, lip: V3(R + sp, H, 0), color: liquidColor, opacity: 0.5 });
  return {
    group: g, liquid, size, capacity: DISH_ML[size], height: H,
    anchors: { top: V3(0, H, 0), floor: V3(0, innerUp[0][1], 0), spout: V3(R + sp, H + 0.1, 0) },
  };
}

/* ----- Büchner funnel ----- */

/** Ring-and-spoke drilling: holes on concentric circles `pitch` apart, as Coors and Haldenwanger drill them. */
function perforatedPlate(R, drilled, thick, holeR, pitch) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, R, 0, Math.PI * 2, false);
  const hole = (x, y) => { const h = new THREE.Path(); h.absarc(x, y, holeR, 0, Math.PI * 2, true); shape.holes.push(h); };
  hole(0, 0);
  for (let k = 1; k * pitch <= drilled; k++) {
    const rr = k * pitch, n = Math.round(2 * Math.PI * rr / pitch), off = (k % 2) * Math.PI / n;
    for (let j = 0; j < n; j++) { const a = off + j * 2 * Math.PI / n; hole(Math.cos(a) * rr, Math.sin(a) * rr); }
  }
  const geo = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false, curveSegments: 7 });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

// CoorsTek 66240 / 66242 / 66243 by filter paper (mm): plate diameter, overall height (cm), bowl mL
const BUCHNER = { 55: [5.6, 12, 70], 70: [8.3, 13, 120], 90: [10.0, 15, 240] };

/** Porcelain Büchner funnel for `size` mm filter paper (55, 70, 90), its perforated plate drilled
 *  in rings, on a rubber filter-adapter cone round the stem. paper: a filter paper disk on the plate
 *  (setPaper). liquid fills the bowl above the plate. Origin at the stem tip. seatY(r) is the local
 *  y where the cone's outer radius is r, so a flask neck of inner radius r holds it there (makeFilterFlask's
 *  mount does this). anchors top (rim centre), floor (top of the plate), tip, seat (the cone's mid). */
export function makeBuchnerFunnel(mat, { size = 90, paper = true, adapter = true, adapterColor = '#b5453a', liquidColor = WATER } = {}) {
  if (![55, 70, 90].includes(size)) size = 90;
  const [plateD, T, mL] = BUCHNER[size], P = size / 10, Ri = plateD / 2, w = 0.45 + P * 0.02, Ro = Ri + w;
  const stemR = 0.6 + P * 0.03, boreR = stemR - 0.22, thick = 0.35;
  const above = mL / (Math.PI * Ri * Ri), chamber = 0.07 * T, coneH = 0.17 * T, stemL = T - above - thick - chamber - coneH;
  const yCone = stemL, yBody = yCone + coneH, yPlate = yBody + chamber, yTop = yPlate + thick + above;
  const g = new THREE.Group(), gl = glaze(mat);
  const outer = rounded([[boreR + 0.05, 0], [stemR, 0.12], [stemR, yCone], [Ro, yBody], [Ro, yTop - 0.1]], [0, 0, 0.6, 0.9]);
  const lip = rounded([[Ro, yTop - 0.1], [Ro, yTop], [Ri, yTop]], [0, 0.1]);
  const inner = rounded([[Ri, yTop], [Ri, yBody + 0.05], [boreR, yCone + 0.2], [boreR, 0.08], [boreR + 0.05, 0]], [0, 0.5, 0.4, 0]);
  // stem tip is cut square and left bare; the rest is glazed
  g.add(mesh(lathe([...outer, ...lip.slice(1), ...inner.slice(1)], 80), gl));
  const plate = mesh(perforatedPlate(Ri + 0.05, P / 2 - 0.6, thick, 0.075, 0.5), gl);
  plate.position.y = yPlate;
  g.add(plate);
  g.add(mark(Ro + 0.005, Ro + 0.005, yTop - 1.4, yTop - 0.7, `${size}`, 0.3));

  const disk = mesh(new THREE.CylinderGeometry(P / 2, P / 2, 0.025, 72), mat.paper, { cast: false });
  disk.position.y = yPlate + thick + 0.03;
  disk.visible = paper;
  g.add(disk);

  // the adapter: a hollow rubber cone hugging the stem just below the funnel's shoulder
  const coneTop = yCone - 0.3, cH = 3.2, cRt = 2.3, cRb = 1.25;
  let seatY = () => null;
  if (adapter) {
    const prof = rounded([[stemR + 0.01, coneTop - cH], [cRb, coneTop - cH], [cRt, coneTop], [stemR + 0.01, coneTop], [stemR + 0.01, coneTop - cH]], [0, 0.12, 0.12, 0], 3);
    const ad = mesh(lathe(prof, 56), mat.make.solid(toLinear(adapterColor), 0.75));
    g.add(ad);
    seatY = (r) => (r <= cRb || r >= cRt ? null : coneTop - cH + cH * (r - cRb) / (cRt - cRb));
  }
  const liquid = makeLiquid(mat, g, { wall: [[Ri, yPlate + thick + 0.06], [Ri, yTop - 0.05]], inset: 0.03, color: liquidColor, opacity: 0.55 });
  return {
    group: g, liquid, paper: disk, size, capacity: mL, height: yTop,
    anchors: { top: V3(0, yTop, 0), floor: V3(0, yPlate + thick, 0), tip: V3(0, 0, 0), seat: V3(0, coneTop - cH / 2, 0) },
    seatY,
    setPaper(on) { disk.visible = !!on; },
  };
}
