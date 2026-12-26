/* label: a marker writes on a prop, a letter at a time. It sets the prop's `label` and `ink`. */
import * as THREE from 'three';
import { clamp, lerp } from '../core/math.js';
import * as V from '../verbs.js';

const LABEL_MAX = 12;   // characters a marker writes on a tube's tape

export const label = {
  build: (marker, on, o) => V.label(marker, o),
  roles: ['obj', 'on'],
  carried: true,
  atStart: true,
  setup({ rest, pos: [marker, host], opts }, B) {
    if (!V.can(marker, 'marks')) throw new Error(`spec: label '${rest.obj}': not a marker`);
    if (!V.can(host, 'labels')) throw new Error(`spec: label on '${rest.on}': it takes no label`);
    const text = String(rest.text ?? '').trim();
    if (!text || text.length > LABEL_MAX) throw new Error(`spec: label needs text, 1 to ${LABEL_MAX} characters`);
    const at = B.worldAt(host, host.anchors.label), mid = B.worldAt(host, new THREE.Vector3(0, host.anchors.label.y, 0));
    Object.assign(opts, { at, normal: at.clone().sub(mid).setY(0), w: clamp(0.22 * text.length, 0.4, 1.6) });
    return (rec) => {
      const [w0, w1] = rec.v.writes, u = (t) => clamp((rec.u(t) - w0) / (w1 - w0));
      B.event(host, { get t0() { return lerp(rec.t0, rec.t1, w0); }, rec, at: (t) => { const k = Math.ceil(u(t) * text.length - 1e-9); return k > 0 ? { label: text.slice(0, k), ink: marker.ink } : {}; } });
    };
  },
};
