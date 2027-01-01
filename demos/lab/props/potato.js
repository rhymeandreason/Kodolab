/* A potato tuber and the cores a cork borer takes from it, for osmosis by mass change.
 *
 *   const p = makePotato(mat, { seed: 3 });      // a russet tuber lying on its side, ~10 cm long
 *   p.sites                                      // [{ at, normal, depth }]: where cores are bored, local
 *   p.set({ holes: [{ at, r, depth }] })         // v2: bore holes, drawn where each went in
 *   const c = makePotatoCore(mat, { length: 4, diameter: 0.85 });
 *   c.set({ length: 3, water: 1.12 })            // v2 (osmotic): trimmed, and swollen with water
 *
 * Origins: the potato's at the centre of its base. The core lies along its own +x from the origin,
 * which is under its leading end (the end the borer reached first), so trimming shortens its +x end.
 *
 * Mass is read from volume: tuber flesh is 1.08 g/mL (substances.js TISSUES.potato), so a core's
 * mass is its cylinder's, never a typed number. */
import * as THREE from 'three';
import { V3, clamp, lerp } from '../core/math.js';
import { seeded } from '../core/random.js';
import { mesh } from '../core/geometry.js';
import { makeCanvas, canvasTex } from '../core/canvas.js';
import { toLinear } from '../materials.js';
import { live, paint, texCache } from './shapes.js';
import { prop, osmotic } from './behaviours.js';
import { TISSUES } from '../substances.js';

const RHO = TISSUES.potato.density;
const lc = (hex) => new THREE.Color(toLinear(hex));
const hash = (str) => { let h = 2166136261 >>> 0; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

/* ---------- skin ---------- */

/** Russet skin: tan with a fine corky net, lighter lenticels and darker earthy patches. Drawn on
 *  the sphere's (u, v): u round the long axis (wrapping, so every mark is drawn at ±W too), v from
 *  the heel to the rose end, about 50 px a cm both ways. One per potato, seeded. */
function skinTexture(r) {
  const W = 1024, H = 512, c = makeCanvas(W, H), x = c.getContext('2d');
  const wrap = (fn) => { for (const o of [-W, 0, W]) { x.save(); x.translate(o, 0); fn(); x.restore(); } };
  x.fillStyle = '#b08455'; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 220; i++) {   // broad mottling
    const px = r() * W, py = r() * H, rad = 24 + r() * 80, light = r() < 0.5;
    wrap(() => {
      const g = x.createRadialGradient(px, py, 0, px, py, rad);
      g.addColorStop(0, light ? 'rgba(210,172,120,0.25)' : 'rgba(118,80,44,0.22)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g; x.fillRect(px - rad, py - rad, rad * 2, rad * 2);
    });
  }
  /* russet netting: corky ridges 2-4 mm apart meeting in a mesh, each a dark line with a light lip */
  const S = 15, nx = Math.round(W / S), ny = Math.round(H / S), pt = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i < nx; i++) pt.push([(i + 0.5 + (r() - 0.5) * 0.8) * S, (j + (r() - 0.5) * 0.8) * S]);
  const at = (i, j) => { const p = pt[j * nx + (((i % nx) + nx) % nx)]; return [p[0] + (i >= nx ? W : 0), p[1]]; };
  x.lineCap = 'round';
  for (const [dx, col, w] of [[0.8, 'rgba(214,180,130,0.12)', 0.8], [0, 'rgba(112,78,46,0.2)', 0.7]]) {
    x.strokeStyle = col; x.lineWidth = w;
    x.beginPath();
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const a = at(i, j);
      for (const [b, keep] of [[at(i + 1, j), 0.55], [at(i, j + 1), 0.5]]) {
        if (r() > keep) continue;
        x.moveTo(a[0] + dx, a[1] + dx);
        x.quadraticCurveTo((a[0] + b[0]) / 2 + (r() - 0.5) * 5 + dx, (a[1] + b[1]) / 2 + (r() - 0.5) * 5 + dx, b[0] + dx, b[1] + dx);
      }
    }
    wrap(() => x.stroke());
  }
  for (let i = 0; i < 40000; i++) {   // the fine grain of corky skin
    x.fillStyle = r() < 0.5 ? 'rgba(90,60,32,0.1)' : 'rgba(225,192,140,0.1)';
    x.fillRect(r() * W, r() * H, 1.5, 1.5);
  }
  for (let i = 0; i < 700; i++) {   // lenticels
    const px = r() * W, py = r() * H, a = 1 + r() * 1.4, b = 0.7 + r() * 0.9, rot = r() * 3, al = 0.22 + r() * 0.3;
    wrap(() => { x.fillStyle = `rgba(212,184,138,${al})`; x.beginPath(); x.ellipse(px, py, a, b, rot, 0, 7); x.fill(); });
  }
  for (let i = 0; i < 40; i++) {   // soil left in the creases
    const px = r() * W, py = r() * H, rad = 6 + r() * 18, rot = r() * 3;
    wrap(() => { x.fillStyle = 'rgba(78,58,38,0.15)'; x.beginPath(); x.ellipse(px, py, rad, rad * 0.5, rot, 0, 7); x.fill(); });
  }
  const t = canvasTex(c);
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

/** A bore hole as a decal: the dark shaft, a pale ring of cut flesh, the skin's torn edge. */
const holeTexture = () => texCache('potato-hole', () => {
  const S = 128, c = makeCanvas(S, S), x = c.getContext('2d'), g = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, '#241a11'); g.addColorStop(0.55, '#3a2d1e'); g.addColorStop(0.7, '#7a6646');
  g.addColorStop(0.76, '#d8c793'); g.addColorStop(0.84, '#cdb984'); g.addColorStop(0.89, '#86603c'); g.addColorStop(0.95, 'rgba(110,80,50,0.5)'); g.addColorStop(1, 'rgba(110,80,50,0)');
  x.fillStyle = g; x.fillRect(0, 0, S, S);
  return canvasTex(c);
});

/* ---------- the tuber ---------- */

/** A russet potato lying on its side: an irregular ovoid, slightly bean-curved and narrower at the
 *  heel (stem end, -x) than the rose end (+x), where most of the eyes cluster; each eye a shallow
 *  pit under a raised brow. seed changes the shape, eyes and skin; length (cm, 10) its size.
 *  sites: six bore sites along the top, each { at, normal, depth } with depth what a vertical core
 *  there can be, less 4 mm. mass: g, from its volume at 1.08 g/mL. v2: holes (bore clip). */
export function makePotato(mat, { seed = 1, length = 10 } = {}) {
  const r = seeded(seed * 7919 + 13);
  const L = length * (0.94 + 0.12 * r()), W = L * (0.6 + 0.08 * r()), Hh = L * (0.5 + 0.06 * r());
  const lumps = Array.from({ length: 7 }, () => ({ k: V3(r() - 0.5, r() - 0.5, r() - 0.5).normalize().multiplyScalar(1.5 + r() * 3), p: r() * 6.28, a: 0.025 + r() * 0.03 }));
  const eyes = [];
  const ne = 9 + Math.floor(r() * 5);
  for (let i = 0; i < ne; i++) {   // more toward the rose end, round the body in a loose spiral
    const t = Math.pow((i + 0.5) / ne, 0.6), a = i * 2.4 + r() * 0.6;
    const xx = lerp(-0.85, 0.97, t), s = Math.sqrt(Math.max(0, 1 - xx * xx));
    eyes.push({ d: V3(xx, s * Math.cos(a), s * Math.sin(a)).normalize(), w: 0.07 + r() * 0.04, depth: 0.18 + r() * 0.12 });
  }
  /* sphere poles on ±x (the ends), so the skin texture wraps round the long axis */
  const geo = new THREE.SphereGeometry(1, 144, 80);
  geo.rotateZ(-Math.PI / 2);
  const P = geo.attributes.position, n = V3(), col = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) {
    n.set(P.getX(i), P.getY(i), P.getZ(i)).normalize();
    let f = 1;
    for (const l of lumps) f += l.a * Math.sin(l.k.dot(n) + l.p);
    let shade = 1, pit = 0;
    for (const e of eyes) {
      const d = Math.acos(clamp(n.dot(e.d), -1, 1)), q = d / e.w;
      pit += -e.depth * Math.exp(-q * q) + 0.05 * Math.exp(-((q - 1.6) ** 2) * 2);
      shade -= 0.55 * Math.exp(-q * q * 1.8) - 0.08 * Math.exp(-((q - 1.5) ** 2) * 3);
    }
    const heel = 1 - 0.12 * clamp(-n.x);   // narrower at the stem end
    let px = n.x * L / 2 * f, py = n.y * Hh / 2 * f * heel, pz = n.z * W / 2 * f * heel;
    pz += 0.05 * L * (n.x * n.x - 0.4);   // bean curve
    if (py < -0.36 * Hh) py = -0.36 * Hh + (py + 0.36 * Hh) * 0.35;   // settles flatter where it rests
    const len = Math.hypot(px, py, pz);
    px += (px / len) * pit; py += (py / len) * pit; pz += (pz / len) * pit;
    P.setXYZ(i, px, py, pz);
    col[i * 3] = shade; col[i * 3 + 1] = shade * (0.9 + 0.1 * shade); col[i * 3 + 2] = shade * (0.85 + 0.15 * shade);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.translate(0, -geo.boundingBox.min.y + 0.015, 0);
  const skin = skinTexture(r);
  const body = mesh(geo, mat.make.standard({ map: skin, bumpMap: skin, bumpScale: 0.5, vertexColors: true, roughness: 0.9, color: 0xffffff }));
  const g = new THREE.Group();
  g.add(body);

  /* volume by the divergence theorem, for the mass */
  let vol = 0;
  const ix = geo.index.array, a = V3(), b = V3(), c = V3();
  for (let i = 0; i < ix.length; i += 3) {
    a.fromBufferAttribute(geo.attributes.position, ix[i]); b.fromBufferAttribute(geo.attributes.position, ix[i + 1]); c.fromBufferAttribute(geo.attributes.position, ix[i + 2]);
    vol += a.dot(b.cross(c)) / 6;
  }
  vol = Math.abs(vol);

  /* bore sites: down through the top, two rows of three along the length */
  const ray = new THREE.Raycaster(), top = geo.boundingBox.max.y - geo.boundingBox.min.y + 0.1;
  /** A vertical ray at local (x, z), hit in local space wherever the potato now stands. */
  const hit = (x, z, from, dir) => {
    body.updateWorldMatrix(true, false);
    ray.set(body.localToWorld(V3(x, from, z)), V3(0, dir, 0).transformDirection(body.matrixWorld));
    const h = ray.intersectObject(body, false)[0];
    if (h) h.point = body.worldToLocal(h.point.clone());
    return h;
  };
  body.updateMatrixWorld(true);
  const sites = [];
  for (const sx of [-0.22, 0, 0.22]) for (const sz of [-0.11, 0.11]) {
    const x = sx * L, z = sz * W + 0.05 * L * (sx * sx * 4 - 0.4) * 0.5, up = hit(x, z, top + 2, -1), dn = hit(x, z, -1, 1);
    if (!up || !dn) continue;
    sites.push({ at: up.point.clone(), normal: up.face.normal.clone(), depth: Math.min(5, Math.round((up.point.y - dn.point.y - 0.4) * 10) / 10) });
  }

  const holes = [];   // decal meshes, one per hole state entry
  const holeMat = mat.make.standard({ map: holeTexture(), transparent: true, depthWrite: false, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -4 });
  const drawHoles = (list) => {
    list.forEach((h, i) => {
      if (!holes[i]) { holes[i] = mesh(new THREE.CircleGeometry(1, 40), holeMat, { cast: false }); holes[i].userData.noHL = true; g.add(holes[i]); }
      const m = holes[i], at = V3(...h.at), down = hit(at.x, at.z, top + 2, -1);
      const nrm = down ? down.face.normal.clone() : V3(0, 1, 0);
      m.position.copy(down ? down.point : at).addScaledVector(nrm, 0.012);
      m.quaternion.setFromUnitVectors(V3(0, 0, 1), nrm);
      m.scale.setScalar((h.r + 0.09) * clamp((h.k ?? 1) * 4));
      m.visible = (h.k ?? 1) > 0;
    });
    for (let i = list.length; i < holes.length; i++) holes[i].visible = false;
  };
  const bore = {
    dur: 1, stages: { bore: [0, 1] },
    opts: { at: 'local [x, y, z] where the borer went in', r: 'cm, the borer\'s outer radius', depth: 'cm' },
    at: (u, s0, o = {}) => (u > 0 ? { holes: [...(s0.holes || []), { at: o.at || [0, 0, 0], r: o.r ?? 0.5, depth: o.depth ?? 4, k: u }] } : {}),
  };
  const api = {
    group: g, body, length: L, width: W, height: geo.boundingBox.max.y, mass: Math.round(vol * RHO), sites,
    anchors: { top: V3(0, geo.boundingBox.max.y, 0), center: V3(0, geo.boundingBox.max.y / 2, 0) },
  };
  const p = prop(api, [], { state: { holes: [] }, keys: ['holes'], react: (s) => drawHoles(s.holes || []) });
  p.clips.bore = bore;
  return p;
}

/* ---------- a core ---------- */

const fleshTexture = () => texCache('potato-flesh', () => {
  const S = 256, c = makeCanvas(S, S), x = c.getContext('2d'), r = seeded(41);
  x.fillStyle = '#f4ecd2'; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 2600; i++) {   // starch-filled cells catching the light
    x.fillStyle = r() < 0.5 ? `rgba(255,252,236,${0.25 + r() * 0.35})` : `rgba(214,198,150,${0.12 + r() * 0.2})`;
    x.beginPath(); x.arc(r() * S, r() * S, 0.6 + r() * 1.6, 0, 7); x.fill();
  }
  const t = canvasTex(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
});

/* Look by tissue water (1 fresh): colour, gloss, and how the cylinder swells or slumps. A real core
   changes volume by about its mass change (Δm × 1.08 g/mL over water's 1.0); the drawn change is
   1.6 times that, so 10% is visible at bench scale. Limp cores also slump, flattening under their own
   weight and bowing a little, and turn glassy and grey-yellow as air spaces fill and cells shrink. */
const FRESH = lc('#f2e2b4'), LIMP = lc('#cdb988'), FIRM = lc('#f7ebc6');
const STAINED = lc('#1f2050');   // its starch, in iodine (rules.js stain)
const SEG = 28, RINGS = 18;
const SWELL = 1.6;   // the drawn change in length over the real one
/** Linear scale of a core at tissue water `wet`, real (k 1) or drawn (k SWELL). */
const swell = (wet = 1, k = 1) => 1 + k * (Math.cbrt(1 + 1.08 * TISSUES.potato.water * (wet - 1)) - 1);

/** A cylinder of tuber flesh, as a cork borer cuts it: pale, moist, starchy; until trimmed, a disc of
 *  skin at its +x end (the end that was at the surface). length, diameter in cm (4, 0.85: a No. 4
 *  borer); seed varies its density by about 1% (else the spec id, once it is bored). v2: osmotic
 *  (mass, water), with length, diameter, skin; clips bore ({ length, diameter }, played by the bore
 *  verb) and cut ({ length }, played by the cut verb), each setting mass from the cylinder. anchors
 *  start (origin end), center, end. */
export function makePotatoCore(mat, { length = 4, diameter = 0.85, seed = null } = {}) {
  const g = new THREE.Group();
  const flesh = live(mat.make.physical({ map: fleshTexture(), color: FRESH.clone(), roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.4 }));
  const cutFace = live(mat.make.physical({ map: fleshTexture(), color: FRESH.clone().multiplyScalar(1.05), roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.2 }));
  const side = new THREE.CylinderGeometry(1, 1, 1, SEG, RINGS, true);
  side.rotateZ(-Math.PI / 2);
  side.translate(0.5, 0, 0);   // x in 0..1, radius 1 about the x axis
  const base = side.attributes.position.array.slice();
  const tube = mesh(side, flesh);
  const capGeo = new THREE.CircleGeometry(1, SEG);
  const cap0 = mesh(capGeo, cutFace), cap1 = mesh(capGeo, cutFace);
  const skinDisc = mesh(new THREE.CircleGeometry(1, SEG), mat.make.standard({ color: lc('#9a7148'), roughness: 0.85 }), { cast: false });
  g.add(tube, cap0, cap1, skinDisc);
  const anchors = { start: V3(0, diameter / 2, 0), center: V3(length / 2, diameter / 2, 0), end: V3(length, diameter / 2, 0) };
  const massOf = (len, d, id) => {
    const key = id ?? seed;
    const vary = key == null ? 1 : 1 + ((hash(String(key)) % 1000) / 1000 - 0.5) * 0.02;
    return Math.PI * (d / 2) ** 2 * len * RHO * vary;
  };
  const draw = (s) => {
    const wet = s.water ?? 1, sw = swell(wet, SWELL);
    const limp = clamp((1 - wet) / 0.35), firm = clamp((wet - 1) / 0.15);
    const L = s.length * sw, R = (s.diameter / 2) * sw, ry = R * (1 - 0.12 * limp), rz = R * (1 + 0.06 * limp), bow = 0.03 * limp * L;
    const P = side.attributes.position;
    const at = (u) => bow * (4 * (u - 0.5) ** 2 - 1);   // z offset along the length: ends bowed back
    for (let i = 0; i < P.count; i++) {
      const u = base[i * 3], y = base[i * 3 + 1], z = base[i * 3 + 2];
      P.setXYZ(i, u * L, ry + y * ry, z * rz + at(u));
    }
    P.needsUpdate = true;
    side.computeVertexNormals();
    side.computeBoundingSphere();
    const slope = 8 * bow / Math.max(L, 1e-3) * 0.5;
    for (const [cap, u, dir] of [[cap0, 0, -1], [cap1, 1, 1]]) {
      cap.position.set(u * L + dir * 0.002, ry, at(u));
      cap.rotation.set(0, dir * Math.PI / 2 - (u ? slope : -slope), 0);
      cap.scale.set(rz, ry, 1);
    }
    skinDisc.visible = !!s.skin;
    skinDisc.position.set(L + 0.012, ry, at(1));
    skinDisc.rotation.copy(cap1.rotation);
    skinDisc.scale.set(rz * 1.01, ry * 1.01, 1);
    const color = FRESH.clone().lerp(LIMP, limp).lerp(FIRM, firm);
    color.lerp(STAINED, clamp(s.stained || 0));
    paint(g, flesh, (m) => { m.color.copy(color); m.roughness = lerp(0.5, 0.26, limp) - 0.06 * firm; m.clearcoat = 0.25 + 0.5 * limp; });
    paint(g, cutFace, (m) => { m.color.copy(color).multiplyScalar(1.05); });
    anchors.start.set(0, ry, 0); anchors.center.set(L / 2, ry, 0); anchors.end.set(L, ry, 0);
  };
  const clips = {
    bore: {
      dur: 0.3, stages: { bore: [0, 1] }, opts: { length: 'cm the borer went in', diameter: 'cm, the borer\'s bore' },
      at: (u, s0, o = {}) => {
        if (u <= 0) return {};
        const len = o.length ?? s0.length, d = o.diameter ?? s0.diameter;
        return { length: len, diameter: d, skin: 1, water: 1, mass: massOf(len, d, g.userData.prop) };
      },
    },
    cut: {
      dur: 0.8, stages: { cut: [0, 1] }, opts: { length: 'cm from its origin end it is trimmed to' },
      at: (u, s0, o = {}) => {
        if (u < 1) return {};
        const len = Math.min(s0.length, o.length ?? s0.length);
        return { length: len, skin: len < s0.length - 1e-6 ? 0 : s0.skin, mass: s0.mass * (len / s0.length) };
      },
    },
  };
  /* A ruler laid flat on what the core rests on, behind it, its zero mark at the end face at the
     origin (verbs.js align). value: the real length; drawn: where its end sits on the ruler, the
     swelling shown SWELL times over (exaggerated), which the reading says when the two differ. */
  const behind = (s) => -((s.diameter / 2) * swell(s.water, SWELL) + 0.08);
  const api = {
    group: g, radius: diameter / 2, anchors,
    measures: {
      length: {
        is: 'its length, from the end face at its origin', axis: [1, 0, 0], face: [0, 1, 0], at: (s) => [0, 0, behind(s)],
        value: (s) => s.length * swell(s.water),
        drawn: (s) => s.length * swell(s.water, SWELL), exaggerated: SWELL,
      },
    },
  };
  const p = prop(api, [osmotic({ tissue: 'potato', mass: massOf(length, diameter, null) })],
    { state: { length, diameter, skin: 1, stained: 0 }, keys: null, react: draw });
  Object.assign(p.clips, clips);
  draw(p.state);
  return p;
}
