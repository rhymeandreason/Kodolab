/* The verbs lab/spec.js runs, one entry each: how the runner calls the motion in verbs.js, which of
 * its rules the verb takes, and what the verb checks and does on the bench. Each lives in its
 * family's file. spec.js's bench() goes by the flags and hooks below, and names a verb only for
 * clicks (`times`), a pH strip's wetting, and the reads and records Watch and the table collect.
 * `weigh` has no entry: ledger.js expand() rewrites it as other acts before the runner sees it.
 *
 *   build      (...roles, opts) → the verb, from verbs.js
 *   roles      its positional arguments; ['obj'] when left out
 *   propRoles  every role is a prop id, none read as a point or a liquid
 *   raw        roles or options it reads itself: passed as written, not read as a prop or a point
 *   carried    its prop is in the hand while it moves (bench space)
 *   atStart    built on the whole bench as the acts before it leave it at its start
 *   chains     a tool with a trip home that a repeat skips: the option that sends the chain's last
 *              act back to where its first began (a pose in the hand's space for a carried tool,
 *              else its parent's)
 *   late       posed after every other prop, since it rides or reads where one is
 *   loose      poses no prop of its own, so it waits on no earlier act of one
 *   paced      false: a repeat in the same phase plays no faster
 *   begins     state its obj starts the lab with, wherever the act comes
 *   brings     (act) → mL it adds to its `into`, to size a test tube before any prop is built
 *   neck       (act, d) → what its obj (d, its prop in the spec) needs of the neck of the tube it
 *              goes into: a test of an inner radius, null for no need, undefined to not say
 *   suits      (act, d, r) → options its obj takes to suit a neck of inner radius r (null: a tube
 *              given its size), undefined to not say
 *   room       (act, p) → cm its `into` needs clear each side on a generated bench, for its obj p
 *   start      ({ rest, t0, s0, timed }, B) → before its roles are read: to fill in what the act
 *              leaves out, or, unless the act is timed, to set its own start (t0). s0: its step's
 *   aim        ({ rest, pos, opts, t0, self, next, link, ids }, B) → as setup, but with the acts
 *              before it on its prop not yet posed to their ends. self: its obj. next: the act after it. link:
 *              first, mid or last of a chain, or null. ids: the props its step's camera frames, to
 *              add to. It may set all (it takes everything its source holds), mixAt (the clock its
 *              source's mix is read at) and until (v) → its end
 *   finish     (B) → once every act of the lab is built, for what depends on them all
 *   state      (B, p, t, st) → each time prop p's state is replayed: write to st what no event can
 *              hold, such as a total over time
 *   draw       (B, t, S) → each pose, after every prop has its state (S: prop → state)
 *   setup      ({ rest, pos, opts, t0, prior, … }, B) → run just before build, with the bench posed at
 *              t0. rest: the act as written. pos: its roles as props and points. opts: what build
 *              gets, filled in here. prior: the acts already on its prop. It throws when the act
 *              cannot happen, and may return a function (rec) run once the act has its clock: what
 *              it pours (B.flow) and the state it sets (B.event). B is spec.js's; a verb keeps its
 *              own memory in B.own(verb), never in its file, since a bench can be built twice.
 *   caption    (rec, C) → its default caption, said by C.say(t, text, aside): an aside shows only
 *              where it can be read before the next act's. C is captions.js's, by prop id:
 *                nameOf, the (the prop's name, full the first time it is said and short after),
 *                contentsAt(id, t), mainLiquid(contents), layerName(layer, id), attachedTo(id, t),
 *                defOf, groupOf (its prop in the spec, its catalog group), props, spec, T (the
 *                text), bench (buildBench's), step
 *                run     this act and the moves of its prop straight after it, told as one
 *                after   the acts left in the step
 *                places  prop → where its last move took it
 *                own     (verb) → its memory
 *              Take amounts and readings from the bench, never from the act's own numbers: a pour
 *              or a cut may do less than it asks.
 *
 * The order is the reference's (tools/lab-reference.js). */
import { pour, transfer } from './pouring.js';
import { pipette, drops } from './pipetting.js';
import { lid, mix, fit } from './vessels.js';
import { label, stir, dip, spin, bore, cut } from './tools.js';
import { align, scoop, read, record } from './measuring.js';
import { move, attach, release, discard } from './carrying.js';
import { play, run, lapse } from './devices.js';

export const ACTS = {
  pour,
  move,
  spin,
  transfer,
  attach,
  release,
  discard,
  lid,
  stir,
  dip,
  play,
  run,
  bore,
  cut,
  align,
  scoop,
  read,
  record,
  pipette,
  drops,
  mix,
  fit,
  label,
  lapse,
};

/** A verb's positional arguments. */
export const rolesOf = (verb) => ACTS[verb]?.roles || ['obj'];
