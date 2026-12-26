/* Small helpers lab/spec.js and the acts files both use. Nothing here knows a verb or a bench. */
import * as THREE from 'three';

/** A prop that keeps contents. */
export const isBox = (p) => !!(p && p.state && p.state.contents);
/** A CSS colour as the linear hex a material takes; a number passes as it is. */
export const linHex = (c) => (typeof c === 'string' ? new THREE.Color(c).convertSRGBToLinear().getHex() : c);
/** Just past a flow's start, where its first drop has moved. */
export const AFTER = 1e-6;
