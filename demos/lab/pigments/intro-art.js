/* The intro card's developed strip, started before main.js so it shows while the bench loads. */
import { createPropArt } from '../intro.js';
import { makeChromaStrip } from '../props/chromatography.js';
import { STOP, RESIDUE, drawRf, bandsAt } from './model.js';

const box = document.querySelector('.intro-art');
const skip = new URLSearchParams(location.search).get('intro') === '0' || document.getElementById('intro').classList.contains('hide');
if (box && !skip) {
  box.introArt = createPropArt(box, (mat) => {
    const s = makeChromaStrip(mat);
    s.setPencil(1); s.setFrontMark(STOP); s.setWet(STOP); s.setDry(1);
    s.setBands(bandsAt(STOP, drawRf(() => 0), 1), RESIDUE);
    return s.group;
  }, { tilt: 0.1 });
}
