/* Strawberry pulp: chunks and seeds as world-space instances, placed from the bag and the funnel.
 * Spread through the bag as it is mashed, jiggling while it is squished or mixed, then poured
 * through the bag's opening into the filter, where each piece rests inside the cone.
 *
 *   const pulp = makePulp(mat, { root, props });   // props.bag, props.funnel
 *   pulp.pose(t, squish, mix, puff);               // whenever the clock moves
 *   pulp.frame();                                  // every frame: re-placed if the bag or funnel moved (hover lift)
 *
 * A spec's local prop: no group of its own, so it adds its two meshes to root. */
import * as THREE from 'three';
import { V3, clamp, ph, seeded, strawberrySeed } from '../lab.js';

const linear = (k) => k;
const lin = (hex) => new THREE.Color(hex).convertSRGBToLinear();

export function makePulp(mat, { root, props }) {
  const { bag, funnel } = props;
  const tmp = V3(), tmp2 = V3(), tmpQ = new THREE.Quaternion(), tmpM = new THREE.Matrix4(), tmpS = V3();
  const qI = new THREE.Quaternion(), hidden = V3(0, -999, 0), zeroS = V3(0, 0, 0);
  const R = seeded(1234);
  const rdir = (out = V3()) => { const u = R() * 2 - 1, a = R() * Math.PI * 2, s = Math.sqrt(1 - u * u); return out.set(s * Math.cos(a), u, s * Math.sin(a)); };
  const CH = 70, SD = 50;
  const chunkGeo = new THREE.IcosahedronGeometry(0.5, 1);
  {
    const p = chunkGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      tmp.fromBufferAttribute(p, i);
      tmp.multiplyScalar(1 + 0.25 * Math.sin(tmp.x * 9.1 + tmp.y * 5.3 + tmp.z * 7.7));
      p.setXYZ(i, tmp.x, tmp.y, tmp.z);
    }
    chunkGeo.computeVertexNormals();
  }
  const chunks = new THREE.InstancedMesh(chunkGeo, new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.3, clearcoat: 0.6 }), CH);
  const seeds = new THREE.InstancedMesh(strawberrySeed.geometry, new THREE.MeshStandardMaterial({ color: strawberrySeed.color, roughness: 0.6 }), SD);
  chunks.frustumCulled = seeds.frustumCulled = false;
  chunks.castShadow = true;
  root.add(chunks, seeds);
  const pieces = [];
  const cRed = ['#b80f2c', '#d42343', '#e04560', '#c9304d', '#9e0c25', '#eb7085'].map(lin);
  for (let i = 0; i < CH + SD; i++) {
    const isSeed = i >= CH;
    const cl = bag.anchors.floor.clone().add(rdir().multiplyScalar(R() * 1.3).multiply(V3(1, 0.7, 1.2)));
    const a = R() * Math.PI * 2, rr = Math.sqrt(R());
    const sp = V3(Math.cos(a) * rr * 4.2, isSeed ? 0.45 + R() * 0.5 : 0.35 + R() * 0.7, Math.sin(a) * rr * 4.8 + 0.4);
    const s = isSeed ? 1 : 0.55 + R() * 0.75;
    // resting in the filter: keep each piece (radius ~0.6 s) inside the cone, whose
    // inner radius is about 0.42 + (y - 3.4) * 0.69 above the funnel's stem
    const hh = 4.2 + R() * 1.9;
    const room = Math.max(0, 0.42 + (hh - 3.4) * 0.69 - (isSeed ? 0.15 : 0.62 * s) - 0.12);
    const cr = room * Math.sqrt(R());
    const fa = R() * Math.PI * 2;
    const fl = V3(Math.cos(fa) * cr, hh, Math.sin(fa) * cr);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(R() * 6, R() * 6, R() * 6));
    pieces.push({ isSeed, idx: isSeed ? i - CH : i, cl, sp, fl, q, s, delay: R(), ph: R() * 6, spin: V3(R() - 0.5, R() - 0.5, R() - 0.5).normalize() });
    if (!isSeed) chunks.setColorAt(i, cRed[Math.floor(R() * cRed.length)]);
  }
  chunks.instanceColor.needsUpdate = true;

  let last = null, at = NaN;
  function place(t, squish, mix, puff) {
    last = [t, squish, mix, puff];
    bag.group.updateMatrixWorld(true); funnel.group.updateMatrixWorld(true);
    const transfer = ph(t, 3.3, 3.64, linear);
    const sAppear = ph(t, 1.45, 1.85);
    const spread = ph(t, 1.5, 1.92);
    const bagOpenW = bag.group.localToWorld(V3().copy(bag.anchors.spout));
    for (const c of pieces) {
      const target = c.isSeed ? seeds : chunks;
      if (sAppear <= 0.001) { target.setMatrixAt(c.idx, tmpM.compose(hidden, qI, zeroS)); continue; }
      tmp.lerpVectors(c.cl, c.sp, spread);
      const jig = squish * 0.25 + mix * 0.2;
      tmp.x += Math.sin(c.ph + t * 60) * jig;
      tmp.z += Math.cos(c.ph + t * 50) * jig;
      tmp.y *= clamp(puff / 2.2, 0.35, 1.3);
      bag.group.localToWorld(tmp);
      const u = clamp((transfer - c.delay * 0.45) / 0.55);
      tmpQ.copy(c.q);
      if (u > 0) {
        const fw = funnel.group.localToWorld(tmp2.copy(c.fl));
        if (u < 0.5) tmp.lerp(bagOpenW, u * 2);
        else tmp.copy(bagOpenW).lerp(fw, (u - 0.5) * 2);
        tmpQ.multiply(new THREE.Quaternion().setFromAxisAngle(c.spin, u * 6));
      }
      const s = (c.isSeed ? 1 : c.s) * sAppear;
      tmpM.compose(tmp, tmpQ, c.isSeed ? tmpS.set(0.07 * s, 0.11 * s, 0.06 * s) : tmpS.setScalar(s));
      target.setMatrixAt(c.idx, tmpM);
    }
    chunks.instanceMatrix.needsUpdate = true;
    seeds.instanceMatrix.needsUpdate = true;
    at = bag.group.position.y + funnel.group.position.y;
  }

  return {
    group: null,
    pose: place,
    frame() { if (last && bag.group.position.y + funnel.group.position.y !== at) place(...last); },
  };
}
