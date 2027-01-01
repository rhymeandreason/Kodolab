/* Small helpers lab/spec.js and the acts files both use. Nothing here knows a verb or a bench. */
import * as THREE from 'three';

/** A prop that keeps contents. */
export const isBox = (p) => !!(p && p.state && p.state.contents);
/** A CSS colour as the linear hex a material takes; a number passes as it is. */
export const linHex = (c) => (typeof c === 'string' ? new THREE.Color(c).convertSRGBToLinear().getHex() : c);
/** Just past a flow's start, where its first drop has moved. */
export const AFTER = 1e-6;
/** Where a tube stands in a rack's hole, a float's slot or a centrifuge's bucket named by anchor (holeN,
 *  slotN: the anchor is the rim, or a bucket's own floor), local; null for any other anchor. */
export const holeAt = (host, anchor) => { const m = /^(?:hole|slot)(\d+)$/.exec(anchor || ''), v = m && (host.caps?.includes('spins') ? host.anchors[anchor] : (host.holes || host.slots)?.[+m[1]]); return v?.isVector3 ? v : null; };
/** A group's box in its own space, whichever way it is turned: which way it is long. */
export function ownBox(g) {
  g.updateMatrixWorld(true);
  const box = new THREE.Box3(), inv = g.matrixWorld.clone().invert();
  g.traverse((o) => { if (o.isMesh && o.geometry) { o.geometry.computeBoundingBox?.(); box.union(o.geometry.boundingBox.clone().applyMatrix4(inv.clone().multiply(o.matrixWorld))); } });
  return box;
}
