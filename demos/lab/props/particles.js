/* Suspended solids drawn as pieces: a container look for any substance with a `look` (lab/
 * substances.js). The pieces start clustered where the prop they came from lay, spread through
 * their first container, jiggle while it is squeezed, and travel with each pour out through its
 * spout to a resting place in the next (a filter holding pulp). World-space instances under root,
 * placed from the holders every pose, so they follow a container that moves or lifts on hover.
 *
 *   const pulp = makeParticles(mat, root, 'pulp', [bag, funnel]);   // holders, in the order it visits them
 *   pulp.pose({ t, appear, spread, moves: [k] });   // appear, spread 0..1; moves: each transfer's raw progress
 *   pulp.frame();                                   // every frame: re-placed if a holder moved
 *
 * A holder is a container prop with scatter(R, size, isSeed) (its resting places, local; piecesIn), and
 * anchors.floor (where the first one's pieces start) and spout or neck (where they leave). State it
 * reads: squash (jiggle) and puff (height scale) when it has them. */
import * as THREE from 'three';
import { V3, clamp } from '../core/math.js';
import { seeded } from '../core/random.js';
import { strawberrySeed } from './specimens.js';

const lin = (hex) => new THREE.Color(hex).convertSRGBToLinear();

/** Particle looks. count: chunks and seeds, each capped by MAX. cluster: the radius and per-axis
 *  squash of the clump the pieces start in. size: a chunk's, 1 by default; seed's colour: seedColor. */
export const PRESETS = {
  pulp: { chunks: 70, seeds: 50, seed: 1234, colors: ['#b80f2c', '#d42343', '#e04560', '#c9304d', '#9e0c25', '#eb7085'], cluster: [1.3, [1, 0.7, 1.2]] },
  banana: { chunks: 90, seeds: 24, seed: 411, colors: ['#f2e2a0', '#ead58a', '#f7ecc0', '#e3cb7a'], seedColor: '#4a3421', cluster: [1.3, [1, 0.7, 1.2]] },
  kiwi: { chunks: 80, seeds: 70, seed: 822, colors: ['#7fb236', '#94c44a', '#a9d163', '#6a9d2b', '#dfe9b4'], seedColor: '#1d1712', cluster: [1.3, [1, 0.7, 1.2]] },
  curd: { chunks: 110, seeds: 0, seed: 77, colors: ['#fffaf0', '#fbf3dd', '#f6ebcd'], size: 0.8, cluster: [1.6, [1, 0.5, 1]], sinks: true },
  eggwhite: { chunks: 90, seeds: 0, seed: 93, colors: ['#ffffff', '#fbfaf3', '#f3f4ee'], size: 0.75, cluster: [1.6, [1, 0.5, 1]], sinks: true },
};
/** Where a piece of this look rests in a vessel: its own scatter, or for lumps that sink, a heap on any
 *  round vessel's floor. None: the vessel cannot show them. */
export const piecesIn = (look, h) => h.scatter || (PRESETS[look]?.sinks && h.liquid?.radiusAt ? heapIn(h) : null);
const heapIn = (h) => (R, size) => {
  const f = h.anchors?.floor, d = 0.4 * size(), r = Math.max(0, h.liquid.radiusAt(0.5) - 0.6) * Math.sqrt(R()), a = R() * Math.PI * 2;
  return V3((f?.x || 0) + Math.cos(a) * r, (f?.y || 0) + d + R() * R() * 1.1, (f?.z || 0) + Math.sin(a) * r);
};
const MAX = 160;   // instances per look, so a generated lab stays light

let chunkGeo = null;
function lumpy() {
  if (chunkGeo) return chunkGeo;
  chunkGeo = new THREE.IcosahedronGeometry(0.5, 1);
  const p = chunkGeo.attributes.position, v = V3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.multiplyScalar(1 + 0.25 * Math.sin(v.x * 9.1 + v.y * 5.3 + v.z * 7.7));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  chunkGeo.computeVertexNormals();
  chunkGeo.userData.shared = true;
  return chunkGeo;
}

export function makeParticles(mat, root, look, holders) {
  const P = PRESETS[look];
  if (!P) throw new Error(`particles: no look '${look}'`);
  const CH = Math.min(P.chunks, MAX), SD = Math.min(P.seeds, MAX - CH);
  const tmp = V3(), tmp2 = V3(), tmpQ = new THREE.Quaternion(), spinQ = new THREE.Quaternion(), tmpM = new THREE.Matrix4(), tmpS = V3();
  const qI = new THREE.Quaternion(), hidden = V3(0, -999, 0), zeroS = V3(0, 0, 0);
  const R = seeded(P.seed);
  const rdir = (out = V3()) => { const u = R() * 2 - 1, a = R() * Math.PI * 2, s = Math.sqrt(1 - u * u); return out.set(s * Math.cos(a), u, s * Math.sin(a)); };
  const chunks = new THREE.InstancedMesh(lumpy(), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.3, clearcoat: 0.6 }), CH);
  const seeds = new THREE.InstancedMesh(strawberrySeed.geometry, new THREE.MeshStandardMaterial({ color: P.seedColor ? lin(P.seedColor) : strawberrySeed.color, roughness: 0.6 }), SD);
  chunks.frustumCulled = seeds.frustumCulled = false;
  chunks.castShadow = true;
  root.add(chunks, seeds);
  const reds = P.colors.map(lin);
  const [cr, cs] = P.cluster, first = holders[0];
  const pieces = [];
  for (let i = 0; i < CH + SD; i++) {
    const isSeed = i >= CH;
    const cl = first.anchors.floor.clone().add(rdir().multiplyScalar(R() * cr).multiply(V3(...cs)));
    let s = null;
    const size = () => (s ??= isSeed ? 1 : (0.55 + R() * 0.75) * (P.size ?? 1));
    const rests = holders.map((h) => piecesIn(look, h)(R, size, isSeed));
    size();
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(R() * 6, R() * 6, R() * 6));
    pieces.push({ isSeed, idx: isSeed ? i - CH : i, cl, rests, q, s, delay: R(), ph: R() * 6, spin: V3(R() - 0.5, R() - 0.5, R() - 0.5).normalize() });
    if (!isSeed) chunks.setColorAt(i, reds[Math.floor(R() * reds.length)]);
  }
  chunks.instanceColor.needsUpdate = true;

  const mouth = (h) => h.anchors.spout || h.anchors.neck || h.anchors.top;
  let last = null, at = NaN;
  const moved = () => holders.reduce((a, h) => a + h.group.position.y, 0);
  function place(o) {
    last = o;
    const { t, appear, spread, moves } = o;
    holders.forEach((h) => h.group.updateMatrixWorld(true));
    const sq = first.state?.squash || 0, puff = first.state?.puff;
    const yk = puff == null ? 1 : clamp(puff / 2.2, 0.35, 1.3);
    for (const c of pieces) {
      const target = c.isSeed ? seeds : chunks;
      if (appear <= 0.001) { target.setMatrixAt(c.idx, tmpM.compose(hidden, qI, zeroS)); continue; }
      tmp.lerpVectors(c.cl, c.rests[0], spread);
      const jig = sq * 0.25;
      tmp.x += Math.sin(c.ph + t * 60) * jig;
      tmp.z += Math.cos(c.ph + t * 50) * jig;
      tmp.y *= yk;
      first.group.localToWorld(tmp);
      tmpQ.copy(c.q);
      // the last transfer this piece has started on carries it from that holder to the next
      let j = -1, u = 0;
      moves.forEach((k, m) => { const uu = clamp((k - c.delay * 0.45) / 0.55); if (uu > 0) { j = m; u = uu; } });
      if (j >= 0) {
        const from = holders[j], to = holders[j + 1];
        if (j > 0) from.group.localToWorld(tmp.copy(c.rests[j]));
        const lip = from.group.localToWorld(tmp2.copy(mouth(from)));
        const end = to.group.localToWorld(V3().copy(c.rests[j + 1]));
        if (u < 0.5) tmp.lerp(lip, u * 2);
        else tmp.copy(lip).lerp(end, (u - 0.5) * 2);
        tmpQ.multiply(spinQ.setFromAxisAngle(c.spin, u * 6));
      }
      const s = (c.isSeed ? 1 : c.s) * appear;
      tmpM.compose(tmp, tmpQ, c.isSeed ? tmpS.set(0.07 * s, 0.11 * s, 0.06 * s) : tmpS.setScalar(s));
      target.setMatrixAt(c.idx, tmpM);
    }
    chunks.instanceMatrix.needsUpdate = true;
    seeds.instanceMatrix.needsUpdate = true;
    at = moved();
  }
  return { pose: place, frame() { if (last && moved() !== at) place(last); }, meshes: [chunks, seeds] };
}
