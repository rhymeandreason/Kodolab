/* Strawberry DNA: the lab is lab-spec.js, run by lab/spec.js. What stays code is what the spec
 * names as local: the pulp (pulp.js), and the cell and molecule scenes (cell.js, molecule.js). */
import { runLab } from '../spec.js';
import SPEC from './lab-spec.js';
import { makePulp } from './pulp.js';
import * as Cell from './cell.js';
import * as Molecule from './molecule.js';

runLab(SPEC, { local: { pulp: makePulp, cell: Cell, mol: Molecule } });
