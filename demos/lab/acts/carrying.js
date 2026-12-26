/* attach, release and discard: a prop held by another, let go, or dropped in the bin.
 *
 * What a release leaves its prop in or on is told to the bench (B.moved), so a rule, a balance and
 * the acts after it know where it is. */
import * as THREE from 'three';
import * as V from '../verbs.js';
import { isBox, holeAt, ownBox } from './shared.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export const attach = {
  build: V.attach,
  roles: ['obj', 'to'],
  raw: ['to'],   // 'id.anchor', held in that prop's own space
  late: true,
  aim({ rest, pos, opts, self }, B) {
    const [id, anchor] = rest.to.split('.'), host = B.objOf(id);
    pos[1] = B.space(host);
    if (anchor) opts.at = host.anchors[anchor];
    if (!B.generated) return;
    const at = holeAt(host, anchor);
    if (at) opts.at = at;   // in the hole, on the tier the rack's holes[] says
    if (!self) return;
    // carried onto the anchor and held by its neck or top, not its base
    if (/jaw|clamp|grip/.test(anchor || '')) opts.grip ??= self.anchors?.grip || self.anchors?.neck || self.anchors?.top || null;   // a clamp holds the neck; a seat (a rack hole) takes the base
    if (rest.len == null) opts.dur ??= 0.8;
  },
};

export const release = {
  build: V.release,
  atStart: true,
  late: true,
  setup({ rest, opts, self }, B) {
    opts.into = rest.onto ? B.objOf(rest.onto).group : B.root;
    return (rec) => {
      const on = B.allProps().find((q) => q.group === opts.into) || null;
      B.moved(self, { into: on && isBox(on) ? on : null, on, rec });
    };
  },
};

/* It drops into the bin in bench space (a tube taken from a rack would read the bin's points in the
   rack's), and a long prop leans in at the angle the bin's width allows. */
export const discard = {
  build: V.discard,
  aim({ rest, opts, self }, B) {
    if (!B.generated || !self) return;
    opts.parent ??= B.root;
    const binId = B.idOf(rest.floor) || B.idOf(rest.over), bin = binId && B.props[binId];
    if (!bin || opts.within != null) return;
    const lb = ownBox(self.group), size = lb.getSize(V3()), len = Math.max(size.x, size.y, size.z);
    const R = Math.max(0.5, (B.innerR(bin) || new THREE.Box3().setFromObject(bin.group).getSize(V3()).x / 2) - 0.3);
    const thick = [size.x, size.y, size.z].sort((p, q) => q - p)[1];
    if (len < 2 * thick) { Object.assign(opts, { within: Math.max(0, R - Math.hypot(size.x, size.z) / 2), len: 0, tip: [0.05, 0.2], spread: 0 }); return; }   // squat: dropped near upright, all of it inside
    const c = lb.getCenter(V3()), k = ['x', 'y', 'z'].find((a) => size[a] === len);
    const body = V3(); body[k] = c[k] < 0 ? -1 : 1;   // its long way, toward where most of it is
    const rz = Math.asin(Math.min(1, (1.6 * R) / len));   // tipped from upright as far as the bin is wide
    /* dropPlan centres a span that starts at the origin; a prop whose origin is mid-way (a core)
       spans less from it, and its far half eats into the room to scatter */
    const off = 2 * Math.abs(c[k]), reach = len * Math.sin(rz);
    Object.assign(opts, { within: Math.max(0, R - reach / 2) + (off * Math.sin(rz)) / 2, len: off, body, tip: [rz * 0.8, rz], spread: 0 });
  },
};
