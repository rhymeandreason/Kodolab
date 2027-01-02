/* Dialysis Tubing: the lab is lab-spec.js, run by lab/spec.js. What stays code is the membrane level
 * (membrane.js). */
import { runLab } from '../spec.js';
import SPEC from './lab-spec.js';
import * as Membrane from './membrane.js';

runLab(SPEC, { local: { mol: Membrane } });
