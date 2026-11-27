/* Strawberry DNA: the lab is lab-spec.js, run by lab/spec.js. What stays code is what the spec
 * names as local: the pulp (pulp.js), the cell (cell.js) and the molecules (molecule.js). */
import { runLab } from '../spec.js';
import SPEC from './lab-spec.js';
import { makePulp } from './pulp.js';
import { createCell } from './cell.js';
import { createMolecule } from './molecule.js';

runLab(SPEC, { local: { pulp: makePulp, cell: createCell, mol: createMolecule } });
