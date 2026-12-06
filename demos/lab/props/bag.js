/* Two soft bags: a zip-top bag (Strawberry) and an IV fluid bag (Calf).
 *
 * Zip-top bag lying flat, with a liquid inside and foam on top. From the
 * Strawberry lab. A v2 prop (props/behaviours.js): container, pourable, squeezable,
 * sealable, inflates. Its look follows its state:
 *
 *   bag.set({ contents: { juice: 64, 'extraction-buffer': 162 }, air: 0, squash: 0, foam: 0.5 });
 *   bag.clips.squish · seal · unseal       // played by verbs.js play(), replayed by spec.js
 *
 * contents puff it (inflates) and colour it (substances.js, at depth 1.4); a squish presses
 * the pillow flat and bulges it sideways. The setters below draw it directly, for a lab that
 * poses it by hand:
 *
 *   bag.setPuff(1.8);          // how full the bag looks: height scale of the pillow (0.35 flat … 3)
 *   bag.liquid.setFraction(0.6); // liquid amount, 0..1 of the puffed height (core/liquid.js)
 *   bag.liquid.setVolume(120);   // mL, from the pillow's wall at the current puff
 *   bag.liquid.setPour(k);     // while you tilt it to pour from anchors.spout
 *   bag.setFoam(0.8);          // bubbles on the liquid, 0..1
 *
 * Origin: centre of the bag's underside. It lies in the xz plane, w along x,
 * d along z; the zip and the opening are on the -z edge (anchors.spout, anchors.top). anchors.mouth,
 * where a pour aims, is over the middle: the zip held open.
 * capacity is what it holds at full puff (3).
 */
import * as THREE from 'three';
import { V3 } from '../core/math.js';
import { seeded } from '../core/random.js';
import { mesh, roundedRectShape } from '../core/geometry.js';
import { makeLiquid } from '../core/liquid.js';
import { makeCanvas, canvasTex, FONT } from '../core/canvas.js';
import { prop, container, pourable, squeezable, sealable, inflates } from './behaviours.js';

function pillow(W, D, sx = 40, sz = 44) {
  const g = new THREE.BoxGeometry(W, 1, D, sx, 2, sz);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    p.setY(i, 0.02 + (y + 0.5) * pillowH(x, z, W, D)); // lifted off the surface below, or the underside z-fights with it
  }
  g.computeVertexNormals();
  return g;
}
/** Height of a unit pillow at (x, z): 1 in the middle, 0 at the seams. */
export const pillowH = (x, z, W, D) => Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs((2 * x) / W), 5))) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs((2 * z) / D), 5)));

/** A lathe wall [[r, y], ...] with the volume of a unit-height pillow of W x D lying on a flat floor at
 *  y0: at each height u its horizontal section (where pillowH >= u) has area A(u), and r = √(A/π). */
function pillowWall(W, D, y0, n = 160, steps = 40) {
  const hs = [];
  for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) hs.push(pillowH(((i + 0.5) / n - 0.5) * W, ((k + 0.5) / n - 0.5) * D, W, D));
  hs.sort((a, b) => a - b);
  const cell = (W * D) / hs.length, wall = [];
  for (let j = 0; j <= steps; j++) {
    const u = 1 - (1 - j / steps) ** 2;   // finer near the top, where the section shrinks fastest
    let lo = 0, hi = hs.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (hs[m] < u) lo = m + 1; else hi = m; }
    wall.push([Math.sqrt(((hs.length - lo) * cell) / Math.PI), y0 + u]);
  }
  return wall;
}

/** A pillow liquid's volume follows its height scale: a section at height y of a pillow s tall is the
 *  unit pillow's at (y - off) / s. Wraps the unit wall's volumeAt / levelAt / radiusAt with s() and off(). */
function scalePillow(liquid, s, off) {
  const v1 = liquid.volumeAt.bind(liquid), r1 = liquid.radiusAt.bind(liquid);
  liquid.volumeAt = (level) => s() * v1(Math.max(0, level - off()) / s());
  liquid.levelAt = (mL) => {
    if (mL <= 0) return 0;
    let lo = off(), hi = off() + s();
    for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (liquid.volumeAt(mid) < mL) lo = mid; else hi = mid; }
    return lo;
  };
  liquid.radiusAt = (level) => r1(Math.max(0, level - off()) / s());
  // the surface disc is round: a flat bag shows its surface through the film instead
  liquid.group.remove(liquid.cap);
  return liquid;
}

export function makeZipBag(mat, { w = 12, d = 14, liquidColor = 0xc8284a, foamCount = 30, seed = 3 } = {}) {
  const g = new THREE.Group();
  // milky polythene: face-on it still reads (clear glass would vanish from above)
  const shell = mesh(pillow(w, d), mat.make.physical({
    color: 0xdbe7f5, roughness: 0.22, transparent: true, opacity: 0.34, clearcoat: 1, clearcoatRoughness: 0.15,
    side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.3,
  }), { cast: false });
  shell.renderOrder = 3;
  g.add(shell);
  const sealShape = roundedRectShape(w + 0.9, d + 0.9, 0.6);
  sealShape.holes.push(roundedRectShape(w - 0.3, d - 0.3, 0.3));
  const sealGeo = new THREE.ShapeGeometry(sealShape, 6);
  sealGeo.rotateX(-Math.PI / 2);
  const seal = mesh(sealGeo, mat.make.standard({ color: 0xe9eff7, transparent: true, opacity: 0.85, roughness: 0.4, side: THREE.DoubleSide, depthWrite: false }), { cast: false });
  seal.position.y = 0.03; seal.renderOrder = 3;
  g.add(seal);
  const zipA = mesh(new THREE.BoxGeometry(w - 0.2, 0.16, 0.22), mat.make.standard({ color: 0x3d7cf2, roughness: 0.4 }));
  zipA.position.set(0, 0.1, -d / 2 - 0.05);
  const zipB = mesh(new THREE.BoxGeometry(w - 0.2, 0.16, 0.22), mat.make.standard({ color: 0x2a5bc4, roughness: 0.4 }));
  zipB.position.set(0, 0.1, -d / 2 + 0.22);
  const zipTab = mesh(new THREE.BoxGeometry(0.7, 0.3, 0.7), mat.white);
  zipTab.position.set(w / 2 - 1.2, 0.18, -d / 2 + 0.08);
  g.add(zipA, zipB, zipTab);

  // contents: a smaller pillow, clipped at the liquid surface. Its height (max) follows the puff.
  const lw = w * 0.9, ld = d * 0.86;
  const spout = V3(0, 0.3, -d / 2 + 0.2);
  const liquid = makeLiquid(mat, g, {
    geometry: pillow(lw, ld, 30, 34), wall: pillowWall(lw, ld, 0.02), floor: 0.02, max: 0.5 * 0.86 * 0.95,
    lip: spout, head: 6.5, color: liquidColor, opacity: 0.82, matOpts: { roughness: 0.1, clearcoat: 0.7 },
  });
  liquid.mesh.position.y = 0.04;
  // the contents pillow is puff * 0.86 tall; its flat underside sits 0.04 + 0.02 * that above the floor's 0.02
  const tall = (T) => T * 0.86, under = (T) => 0.02 + 0.02 * tall(T);
  let puffNow = 0.5;
  scalePillow(liquid, () => tall(puffNow), () => under(puffNow));

  const R = seeded(seed);
  const foam = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8),
    mat.make.physical({ color: 0xffffff, roughness: 0.15, transparent: true, opacity: 0.85, clearcoat: 1 }), foamCount);
  foam.frustumCulled = false; foam.renderOrder = 2; foam.visible = false; foam.userData.noHL = true;
  const foamData = Array.from({ length: foamCount }, () => ({ x: (R() - 0.5) * 7, z: (R() - 0.5) * 8, s: 0.12 + R() * 0.22 }));
  g.add(foam);

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = V3(), s = V3();
  const api = {
    group: g, shell, liquid, foam, w, d, puff: 0.5,
    anchors: { spout, top: spout.clone(), floor: V3(0, 1.85, 0.5), center: V3(0, 0.5, 0) },
    /** T = pillow height scale; bulge = sideways squash (0 = none) while squeezing. */
    setPuff(T, bulge = 0) {
      this.puff = puffNow = T;
      shell.scale.set(1 + bulge, T, 1 + bulge);
      liquid.mesh.scale.set(1, T * 0.86, 1);
      const f = liquid.fraction;
      liquid.max = T * 0.86 * 0.95;
      liquid.setFraction(f);
    },
    setFoam(a) {
      foam.visible = a > 0.01;
      if (!foam.visible) return;
      foamData.forEach((f, i) => {
        const hy = Math.min(liquid.fraction, 1) * this.puff * 0.86 * pillowH(f.x, f.z, lw, ld) + 0.05;
        m4.compose(p.set(f.x, hy, f.z), q, s.setScalar(Math.max(0.0001, f.s * a)));
        foam.setMatrixAt(i, m4);
      });
      foam.instanceMatrix.needsUpdate = true;
    },
  };
  // what it holds puffed full: the level setFraction(1) means at puff 3
  puffNow = 3; api.capacity = Math.round(liquid.volumeAt(3 * 0.86 * 0.95)); puffNow = 0.5;
  api.setPuff(0.5);
  // a pressed bag flattens by 0.8 of its squash and bulges sideways
  const draw = (puff, st) => { const p = Math.max(0.35, puff - 0.8 * st.squash); api.setPuff(p, 0.035 * st.squash); return p; };
  // suspended pieces rest across the pillow's floor, clear of the seams
  const scatter = (R, size, isSeed) => {
    const a = R() * Math.PI * 2, rr = Math.sqrt(R());
    return V3(Math.cos(a) * rr * (w / 2 - 1.8), isSeed ? 0.45 + R() * 0.5 : 0.35 + R() * 0.7, Math.sin(a) * rr * (d / 2 - 2.2) + 0.4);
  };
  return prop(api, [
    inflates({ capacity: api.capacity, apply: draw }),
    container({ capacity: api.capacity, liquid, depth: 1.4, scatter, mouth: V3(0, 2.2, 0.5) }),   // the zip held open over the middle
    pourable({ spout }),
    squeezable(),
    sealable({ air: Math.round((2.9 * api.capacity) / 2.5) }),   // pressed shut puffed to 3.4
  ], { state: { foam: 0 }, keys: ['foam', 'contents', 'air', 'squash'], react: (st) => api.setFoam(st.foam) });
}

/* IV fluid bag lying flat, printed face up: a colour band, the fluid's name and its volume.
 *
 *   const bag = makeIVBag(mat, { name: '3% NaCl', sub: '500 mL', band: '#dc2626' });
 *
 * Origin: centre of the underside. Long axis along z: the ports at +z (toward the student),
 * the hanger tab with its hole at -z. anchors.port (and top) is the tip of the giving-set port.
 * liquid (core/liquid.js) starts full; capacity is what the pillow holds.
 */
export function makeIVBag(mat, { w = 9, d = 15, name = '0.9% NaCl', sub = '1000 mL', band = '#2563eb', puff = 1.1 } = {}) {
  const g = new THREE.Group();
  const shell = mesh(pillow(w, d), mat.make.physical({
    color: 0xeef4fb, roughness: 0.18, transparent: true, opacity: 0.4, clearcoat: 1, clearcoatRoughness: 0.12,
    side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.3,
  }), { cast: false });
  shell.scale.y = puff; shell.renderOrder = 3;
  g.add(shell);
  // fluid: a liquid on the pillow's wall, drawn in the bag's own material, full to the top of the pillow
  const fw = w * 0.88, fd = d * 0.86, fs = puff * 0.82, fy = 0.03 + 0.02 * fs;
  const liquid = makeLiquid(mat, g, { geometry: pillow(fw, fd, 24, 30), wall: pillowWall(fw, fd, 0), floor: fy, max: fs, color: 0xd6ebfa, opacity: 0.55 });
  scalePillow(liquid, () => fs, () => 0);
  const fluid = liquid.mesh;
  fluid.material = mat.make.physical({ color: 0xd6ebfa, roughness: 0.08, transparent: true, opacity: 0.55, clearcoat: 0.6, clippingPlanes: fluid.material.clippingPlanes });
  fluid.scale.y = fs; fluid.position.y = 0.03; fluid.renderOrder = 2;
  liquid.setLevel(fs + 0.02);

  // the welded rim, wider at the hanger end where the hole is punched
  const rim = roundedRectShape(w + 0.7, d + 2.4, 0.5);
  rim.holes.push(roundedRectShape(w - 0.2, d - 0.2, 0.35));
  const hole = new THREE.Path(); hole.absellipse(0, d / 2 + 0.75, 0.9, 0.42, 0, Math.PI * 2, true);
  rim.holes.push(hole);
  const rimGeo = new THREE.ShapeGeometry(rim, 6); rimGeo.rotateX(-Math.PI / 2); rimGeo.translate(0, 0, -0.6);
  const seal = mesh(rimGeo, mat.make.standard({ color: 0xe8eef6, transparent: true, opacity: 0.9, roughness: 0.4, side: THREE.DoubleSide, depthWrite: false }), { cast: false });
  seal.position.y = 0.03; seal.renderOrder = 3;
  g.add(seal);

  // the label, printed on the face: it rides the top of the pillow
  const c = makeCanvas(360, 520), x = c.getContext('2d');
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, 360, 520);
  x.fillStyle = band; x.fillRect(0, 0, 360, 92);
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = '#ffffff'; x.font = `800 46px ${FONT}`; x.fillText('IV', 180, 48);
  x.fillStyle = '#0f172a'; x.font = `800 ${name.length > 8 ? 56 : 66}px ${FONT}`; x.fillText(name, 180, 200);
  x.font = `600 40px ${FONT}`; x.fillStyle = '#475569'; x.fillText(sub, 180, 280);
  x.fillStyle = 'rgba(15,23,42,.18)'; for (let i = 0; i < 6; i++) x.fillRect(60, 350 + i * 22, 240 - (i % 3) * 50, 7);
  const lw = w * 0.62, ld = d * 0.6, labelGeo = new THREE.PlaneGeometry(lw, ld, 12, 16);
  labelGeo.rotateX(-Math.PI / 2);
  const lp = labelGeo.attributes.position;
  for (let i = 0; i < lp.count; i++) lp.setY(i, 0.04 + puff * pillowH(lp.getX(i), lp.getZ(i), w, d));
  labelGeo.computeVertexNormals();
  const label = mesh(labelGeo, mat.make.standard({ map: canvasTex(c), roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 }), { cast: false });
  label.renderOrder = 4;
  g.add(label);

  // two ports at +z: the giving-set port (twist-off cap) and the injection port
  const tubeMat = mat.make.standard({ color: 0xf1f5f9, roughness: 0.35 });
  const port = (px, len, capColor) => {
    const t = mesh(new THREE.CylinderGeometry(0.32, 0.32, len, 14), tubeMat);
    t.rotation.x = Math.PI / 2; t.position.set(px, 0.36, d / 2 + len / 2 - 0.2);
    const cap = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.7, 14), mat.make.standard({ color: capColor, roughness: 0.45 }));
    cap.rotation.x = Math.PI / 2; cap.position.set(px, 0.36, d / 2 + len - 0.1);
    g.add(t, cap);
  };
  port(-1.1, 2.2, 0x2563eb); port(1.1, 1.6, 0xf8fafc);
  return {
    group: g, shell, label, liquid, fluid, w, d, capacity: Math.round(liquid.volumeAt(fs)),
    anchors: { port: V3(-1.1, 0.36, d / 2 + 2.4), top: V3(-1.1, 0.36, d / 2 + 2.4), floor: V3(0, fy, 0), center: V3(0, puff * 0.5, 0) },
  };
}
