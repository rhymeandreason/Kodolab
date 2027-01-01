/* The half of each verb that runs without THREE: what the model is told of it, what a generated act
 * is checked for, and what it moves. gen/schema.js and gen/replay.js read this table in node and the
 * browser; tools/lab-reference.js prints `info` into docs/LabSpec.md. acts/index.js is the bench's
 * half. The bench measures the props it built and the checker reads gen/library.json, so each keeps
 * its own messages, but a limit both hold an act to is one function here, exported by its family's
 * file, or a number in lab/limits.js.
 *
 *   info      { does, roles, opts, sets }, as data. roles: the props an act names and what each must
 *             be able to do (verbs.js CAPS; 'a | b': either); opts: the options a spec may set.
 *             Defaults are read from the motion's own signature. Seconds (dur, durs, lead, trail,
 *             flow, hold) are the library's and absent on purpose. sets: container state the verb
 *             sets, which a rule's condition may read
 *   points    { role: 'point' | 'anchor' }: a role that names a place, not a prop
 *   optional  true: its roles may be left out
 *   mouths    true: it deals with a closed container itself. For any other verb, one a balloon
 *             covers can be neither its `from` nor its `into`
 *   check     (args, C, at) → problems a model can act on, by C.err and C.warn(where, msg), and the
 *             bench as the act leaves it, kept in C. Its roles are checked already. at: where the
 *             act is. Messages are quoted back to the model on its retry, so rewording one can
 *             change what it writes. C is schema.js's:
 *               P, info(id), isBox(id)   prop id → { d, info }: its entry, its library line; is it a container
 *               lib, substance(key)      the library; a substance it knows, or null
 *               table, cols              the spec's table, its columns by id
 *               ledger                   container → mL
 *               closed, opened           container → what closes it; those whose own cap a lid act opened
 *               aligned, wetted          scales laid against something; pH meters and strips in something
 *               cutTo                    prop → cm a cut left it
 *               lastRead                 { id, what, unit } of the last read, null before one
 *               own(verb)                a verb's own memory
 *               capHint(cap), fits(id, host, where), setpointIn(where, p, C)   shared checks
 *   moves     (args, { info, isBox }) → { from, into, mL | g }: what it takes and gives, mL a number
 *             or 'all'. The checker's ledger and the replay's flows both come from it */
import * as pouring from './pouring.check.js';
import * as pipetting from './pipetting.check.js';
import * as vessels from './vessels.check.js';
import * as tools from './tools.check.js';
import * as measuring from './measuring.check.js';
import * as carrying from './carrying.check.js';
import * as devices from './devices.check.js';

/** verb → its entry. A family's file exports its verbs and its rules; a verb is what has info. */
export const CHECKS = Object.fromEntries([pouring, pipetting, vessels, tools, measuring, carrying, devices].flatMap((m) => Object.entries(m)).filter(([, x]) => x?.info));
