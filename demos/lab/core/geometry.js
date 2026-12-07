import * as THREE from 'three';
import { V2 } from './math.js';
import { makeCanvas, canvasTex } from './canvas.js';

export function mesh(geo, mat, { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast; m.receiveShadow = receive;
  return m;
}

/** Lathe from [[r, y], ...] pairs. LatheGeometry leaves the last profile point's normal unnormalized,
 *  which lights that ring too bright or dark, so normalize every one. */
export const lathe = (pts, seg = 48) => {
  const geo = new THREE.LatheGeometry(pts.map((p) => (p.isVector2 ? p : V2(p[0], p[1]))), seg);
  geo.normalizeNormals();
  return geo;
};

export function roundedRectShape(w, h, r) {
  const s = new THREE.Shape(); const x = -w / 2, y = -h / 2;
  r = Math.min(r, w / 2, h / 2);
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/** Rounded box with its base at y = 0. */
export function rbox(w, h, d, r = 0.3) {
  const bs = Math.min(r * 0.6, w / 4, d / 4, h / 4);
  const shape = roundedRectShape(w - 2 * bs, d - 2 * bs, Math.max(0.02, r - bs));
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: h - 2 * bs, bevelEnabled: true, bevelThickness: bs, bevelSize: bs, bevelSegments: 3, curveSegments: 8,
  });
  g.rotateX(-Math.PI / 2);
  g.translate(0, bs, 0);
  g.computeVertexNormals();
  return g;
}

/** Fraction of the canvas's pixels that are near-opaque. */
function opaqueShare(g, w, h) {
  const d = g.getImageData(0, 0, w, h).data;
  let n = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] > 230) n++;
  return n / (w * h);
}

/** A printed label wrapped on a (possibly tapered) cylinder, centred at angle `center` (0 = +z).
 *  Leave h out and the canvas takes the printed area's own aspect, so text is not stretched. */
export function wrapLabel({ rTop, rBot, y0, y1, arc, center = 0, w = 512, h, draw, order = 5 }) {
  h ??= Math.round(w * (y1 - y0) / (arc * (rTop + rBot) / 2));
  const c = makeCanvas(w, h); const g = c.getContext('2d');
  draw(g, w, h);
  const geo = new THREE.CylinderGeometry(rTop, rBot, y1 - y0, 48, 1, true, center - arc / 2, arc);
  // A paper label goes in the opaque pass, cut out by alphaTest, so it writes depth and glass in
  // front of it still draws over it. Ink on clear glass (graduations) stays transparent.
  const paper = opaqueShare(g, w, h) > 0.5;
  const mat = new THREE.MeshStandardMaterial({
    map: canvasTex(c), roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2,
    ...(paper ? { alphaTest: 0.5 } : { transparent: true }),
  });
  const m = mesh(geo, mat, { cast: false });
  m.position.y = (y0 + y1) / 2;
  m.renderOrder = order;
  m.userData.noSketch = true;  // print on a surface: its rectangle is not a shape
  return m;
}

/** Free GPU memory for everything under `root`, skipping materials marked userData.shared. */
export function disposeTree(root) {
  root.traverse((o) => {
    if (o.isLight && o.shadow && o.shadow.map) { o.shadow.map.dispose(); o.shadow.map = null; }
    if (o.customDepthMaterial) o.customDepthMaterial.dispose();
    if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
    const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    mats.forEach((m) => {
      if (m.userData.shared) return;
      ['map', 'alphaMap', 'bumpMap', 'normalMap', 'roughnessMap'].forEach((k) => m[k] && m[k].dispose());
      m.dispose();
    });
  });
}
