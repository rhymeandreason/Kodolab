/* The developed strip, turning in 3D: the source of intro-art.webp (tools/bake-intro-art.js) and of
 * the /labs card still (lab/still.html). Re-bake after changing it. */
import * as THREE from 'three';
import { createPropArt } from '../intro.js';
import { makeChromaStrip } from '../props/chromatography.js';
import { STOP, RESIDUE, drawRf, bandsAt } from './model.js';

const box = document.querySelector('.intro-art');
box.introArt = createPropArt(box, (mat) => {
  const s = makeChromaStrip(mat);
  s.setPencil(1); s.setFrontMark(STOP); s.setWet(STOP); s.setDry(1);
  s.setBands(bandsAt(STOP, drawRf(() => 0), 1), RESIDUE);
  // the landscape card is too short for the strip upright: lean it across the box
  const g = new THREE.Group().add(s.group);
  if (box.clientWidth > box.clientHeight * 1.2) g.rotation.z = -1.0;
  return g;
}, { tilt: 0.1 });
