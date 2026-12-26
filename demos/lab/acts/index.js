/* The verbs lab/spec.js runs, one entry each: how the runner calls the motion in verbs.js and
 * which of its rules the verb takes. A verb's own checks and set-up still sit in spec.js's
 * bench(); docs/Verb-Split.md moves them here. `weigh` has no entry: ledger.js expand() rewrites
 * it as other acts before the runner sees it.
 *
 *   build      (...roles, opts) → the verb, from verbs.js
 *   roles      its positional arguments; ['obj'] when left out
 *   propRoles  every role is a prop id, none read as a point or a liquid
 *   carried    its prop is in the hand while it moves (bench space)
 *   atStart    built on the whole bench as the acts before it leave it at its start
 *   chains     a tool with a trip home that a repeat skips: the option that sends the chain's last
 *              act back to where its first began (a pose in the hand's space for a carried tool,
 *              else its parent's)
 *   loose      poses no prop of its own, so it waits on no earlier act of one
 *   paced      false: a repeat in the same phase plays no faster
 *
 * The order is the reference's (tools/lab-reference.js). */
import * as V from '../verbs.js';
import { waitSecs, lapseReal } from '../days.js';

export const ACTS = {
  pour: { build: V.pour, roles: ['obj', 'into'], chains: 'to' },
  move: { build: V.move, roles: ['obj', 'to'], carried: true },
  spin: { build: V.spin },
  transfer: { build: V.transfer, roles: ['from', 'into'], loose: true },
  attach: { build: V.attach, roles: ['obj', 'to'] },
  release: { build: V.release, atStart: true },
  discard: { build: V.discard },
  lid: { build: V.lid },
  stir: { build: V.stir, chains: 'origin' },
  dip: { build: V.dip },
  play: { build: V.play },
  run: { build: V.run },
  bore: { build: V.bore, roles: ['obj', 'into'], carried: true, atStart: true, chains: 'origin' },
  cut: { build: V.cut, roles: ['obj', 'into'], carried: true, atStart: true, chains: 'origin' },
  align: { build: V.align, roles: ['obj', 'to'], propRoles: true, carried: true },
  scoop: { build: V.scoop, roles: ['obj', 'from', 'into'], propRoles: true, carried: true, atStart: true, chains: 'origin' },
  read: { build: V.read, paced: false },
  record: { build: V.record, loose: true },
  pipette: { build: (pip, from, into, o) => V.pipette(pip, o), roles: ['obj', 'from', 'into'], carried: true, atStart: true },
  drops: { build: (tool, into, o) => V.drops(tool, o), roles: ['obj', 'into'], atStart: true },
  mix: { build: V.mix, carried: true, atStart: true },
  fit: { build: (fitting, into, o) => V.fit(fitting, o), roles: ['obj', 'into'], carried: true, atStart: true },
  label: { build: (marker, on, o) => V.label(marker, o), roles: ['obj', 'on'], carried: true, atStart: true },
  // how much real time it stands for is the rules' call (spec.js)
  lapse: { build: (obj, { dur, secs, days } = {}) => V.lapse(0, dur ?? lapseReal(waitSecs({ secs, days }) ?? 0)), loose: true, paced: false },
};

/** A verb's positional arguments. */
export const rolesOf = (verb) => ACTS[verb]?.roles || ['obj'];
