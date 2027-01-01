/* pipette and drops: what the model is told, and the rules the bench and the checker share
 * (acts/checks.js). */
import { DROP_ML, dropsOf, trips } from '../ledger.js';
import { carry, stoppered, num, optsOf, round3, MAX_TRIPS } from './shared.check.js';

/* ---------- rules ---------- */

/** µL a pipette act moves, from either option; null when it gives neither. */
export const microlitres = (a) => num(a.uL) ?? (typeof a.mL === 'number' ? a.mL * 1000 : null);
/** Whether a pipette of this range sets that volume. */
export const inRange = ([lo, hi], uL) => uL >= lo - 1e-9 && uL <= hi + 1e-9;
/** The sizes that set it, smallest first. */
export const sizesFor = (ranges, uL) => Object.entries(ranges).filter(([, [lo, hi]]) => uL >= lo && uL <= hi).map(([k]) => k);

/* ---------- checks ---------- */

export const pipette = {
  info: {
    does: 'a micropipette transfer: a fresh tip from the tip box if given, the plunger to the first stop and released in the source to draw the set volume, then to the second stop in the target to blow it all out, the tip ejected into the bin if given, and back where it was. The set volume must be within the pipette\'s range (a P20 sets 2 to 20 µL; opts { size: "P200" } or "P1000" for more). The source must hold that much, and neither container may be stoppered',
    roles: { obj: { is: 'the micropipette', needs: ['pipette'] }, from: { is: 'the container drawn from', needs: ['liquid'] }, into: { is: 'the container dispensed into', needs: ['liquid'] } },
    opts: { uL: 'µL moved (or mL); the dial is set to it', mL: 'mL moved, instead of uL', tips: 'a tip box prop id: a fresh tip for this transfer (stage tip)', bin: 'a waste bin prop id the used tip is ejected into (stage eject)' },
  },
  mouths: true,
  check(args, C, at) {
    const uL = microlitres(args);
    if (!(uL > 0)) return C.err(at, 'pipette needs uL: the µL it moves (or mL)');
    const i = C.info(args.obj), size = optsOf(C.P[args.obj]?.d).size ?? i?.size, range = i?.ranges?.[size];
    if (range && !inRange(range, uL)) {
      const fits = sizesFor(i.ranges, uL);
      C.err(`${at}.args.uL`, `a ${size} sets ${range[0]} to ${range[1]} µL, not ${uL}${fits.length ? `: give the micropipette opts { size: "${fits[fits.length - 1]}" }` : ''}`);
    }
    stoppered('from', args, C, at); stoppered('into', args, C, at);
    carry(pipette.moves(args), C, at);
  },
  moves: (a) => ({ from: a.from, into: a.into, mL: (microlitres(a) ?? 0) / 1000 }),
};

export const drops = {
  info: {
    does: 'drops from a squeeze bulb: a dropper bottle\'s dropper lifted out and squeezed over the target; a transfer pipette first draws from `from`. A drop is the tool\'s own volume (about 0.05 mL). More than 12 drops play as 12 squeezes, the amount still all of them. The target may not be stoppered',
    roles: { obj: { is: 'the dropper: a dropper bottle or transfer pipette', needs: ['bulb'] }, into: { is: 'the container the drops fall into', needs: ['liquid'] } },
    opts: { n: 'how many drops', mL: 'mL dropped, instead of n', from: 'a container a transfer pipette draws from first (a dropper bottle drops its own)', substance: 'what a dropper bottle holds (default water)' },
  },
  mouths: true,
  check(args, C, at) {
    const i = C.info(args.obj), { from: src, into, n, mL } = drops.moves(args, C);
    if (!(n > 0)) return C.err(at, 'drops needs n (how many drops) or mL');
    if (args.from != null && !C.P[args.from]) C.err(`${at}.args.from`, `'${args.from}' is not a declared prop id`);
    else if (args.from != null && C.info(args.from) && !C.info(args.from).caps.includes('liquid')) C.err(`${at}.args.from`, `'${args.from}' (${C.P[args.from].d.prop}) cannot be the container drawn from: it has no 'liquid'${C.capHint('liquid')}`);
    if (src == null && i && !i.dropper) C.err(at, `'${args.obj}' (${C.P[args.obj].d.prop}) draws before it drops: give from, the container it draws from`);
    if (args.substance != null && !C.substance(args.substance)) C.err(`${at}.args.substance`, `no substance '${args.substance}'`);
    // past one bulbful the bench draws again (lab/ledger.js expand), up to MAX_TRIPS draws
    if (args.from != null && i && i.capacity && trips(mL, i.capacity) > MAX_TRIPS) C.err(at, `draws ${round3(mL)} mL, ${trips(mL, i.capacity)} bulbfuls of '${args.obj}' (${i.capacity} mL each): pour it, or draw at most ${MAX_TRIPS * i.capacity} mL`);
    stoppered('from', args, C, at); stoppered('into', args, C, at);
    carry({ from: src, into, mL }, C, at);
  },
  moves(a, { info, isBox }) {
    const { n, mL } = dropsOf({ n: num(a.n), mL: num(a.mL) }, info(a.obj)?.drop || DROP_ML);
    return { from: a.from ?? (isBox(a.obj) ? a.obj : null), into: a.into, n, mL: mL ?? 0 };
  },
};
