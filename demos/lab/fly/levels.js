/* How this lab drives its molecule scene (molecule.js): zoom state → params, step → view.
 * main.js and levels-test.html both build the level from here. */
import { T } from '../lab.js';
import { levelFromScene } from '../scene-level.js';
import * as Granule from './molecule.js';

const EARLY = new Set(['knock', 'sort', 'setup', 'predict1', 'mate2', 'predict2']);
const VIEW_OF = { hatch1: 'work', wait1: 'work', clear1: 'work', hatch2: 'work', wait2: 'work', clear2: 'work' };

export function molLevel(env, stepIds) {
  return levelFromScene(Granule, {
    env, text: T.levels.mol, stepIds,
    params: (t) => ({ mother: t.mother, father: t.father, pick: t.pick, pigment: t.pigment, started: !EARLY.has(t.step) }),
    view: (id) => VIEW_OF[id] || 'over',
  });
}
