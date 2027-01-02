/* The intro card's bag, after its soak: started before main.js so it shows while the bench loads. */
import { createPropArt } from '../intro.js';
import { makeDialysisBag } from '../props/diffusion.js';

const box = document.querySelector('.intro-art');
const skip = new URLSearchParams(location.search).get('intro') === '0' || document.getElementById('intro').classList.contains('hide');
if (box && !skip) box.introArt = createPropArt(box, (mat) => makeDialysisBag(mat).set({ contents: { 'starch-solution': 17, 'starch-iodine': 0.5 } }).group, { tilt: 0.3 });
