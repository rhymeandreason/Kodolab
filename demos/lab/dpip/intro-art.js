/* The intro card's five cuvettes, blue to cleared, started before main.js so they show while the bench loads. */
import * as THREE from 'three';
import { createPropArt } from '../intro.js';
import { makeCuvette } from '../props/spectro.js';
import { toLinear } from '../materials.js';
import { COLORS, oxidized, drawRates } from './model.js';

const box = document.querySelector('.intro-art');
const skip = new URLSearchParams(location.search).get('intro') === '0' || document.getElementById('intro').classList.contains('hide');
if (box && !skip) {
  box.introArt = createPropArt(box, (mat) => {
    const g = new THREE.Group(), rates = drawRates(() => 0);
    // cuvette 2 at 0, 5, 10 and 15 minutes: the blue fading
    [0, 5, 10, 15].forEach((min, j) => {
      const c = makeCuvette(mat, { label: '' });
      c.liquid.setVolume(5);
      const ox = oxidized(1, min, rates);
      c.liquid.setColor(toLinear(new THREE.Color(COLORS.water).lerp(new THREE.Color(COLORS.live), 0.85).lerp(new THREE.Color(COLORS.dpip), 0.82 * ox).getHex()));
      c.group.position.x = (j - 1.5) * 2.2;
      g.add(c.group);
    });
    return g;
  }, { tilt: 0.15 });
}
