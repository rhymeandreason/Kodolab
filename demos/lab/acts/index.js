/* The verbs lab/spec.js runs, one entry each: how the runner calls the motion in verbs.js, which of
 * its rules the verb takes, and what the verb checks and does on the bench. An entry with a setup
 * lives in its family's file; the rest still have theirs in spec.js's bench(), and
 * docs/Verb-Split.md moves them. `weigh` has no entry: ledger.js expand() rewrites it as other acts
 * before the runner sees it.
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
 *   begins     state its obj starts the lab with, wherever the act comes
 *   brings     (act) → mL it adds to its `into`, to size a test tube before any prop is built
 *   neck       (act, d, p) → what its obj (d in the spec, p once built) needs of the neck of the tube
 *              it goes into: a test of an inner radius, null for no need, undefined to not say
 *   suits      (act, d, r) → options its obj takes to suit a neck of inner radius r (null: a tube
 *              given its size), undefined to not say
 *   room       (act, p) → cm its `into` needs clear each side on a generated bench, for its obj p
 *   state      (B, p, t, st) → each time prop p's state is replayed: write to st what no event can
 *              hold, such as a total over time
 *   draw       (B, t, S) → each pose, after every prop has its state (S: prop → state)
 *   setup      ({ rest, pos, opts, t0, prior }, B) → run just before build, with the bench posed at
 *              t0. rest: the act as written. pos: its roles as props and points. opts: what build
 *              gets, filled in here. prior: the acts already on its prop. It throws when the act
 *              cannot happen, and may return a function (rec) run once the act has its clock: what
 *              it pours (B.flow) and the state it sets (B.event). B is spec.js's; a verb keeps its
 *              own memory in B.own(verb), never in its file, since a bench can be built twice.
 *
 * The order is the reference's (tools/lab-reference.js). */
import * as V from '../verbs.js';
import { waitSecs, lapseReal } from '../days.js';
import { pipette, drops } from './pipetting.js';
import { mix, fit } from './vessels.js';
import { label } from './tools.js';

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
  pipette,
  drops,
  mix,
  fit,
  label,
  // how much real time it stands for is the rules' call (spec.js)
  lapse: { build: (obj, { dur, secs, days } = {}) => V.lapse(0, dur ?? lapseReal(waitSecs({ secs, days }) ?? 0)), loose: true, paced: false },
};

/** A verb's positional arguments. */
export const rolesOf = (verb) => ACTS[verb]?.roles || ['obj'];
