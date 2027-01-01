/* lid, mix and fit: what the model is told, and the rules the bench and the checker share
 * (acts/checks.js). */
import { MIX_HOW, STOCK_MOUTHS } from '../limits.js';
import { optsOf, round } from './shared.check.js';

/* ---------- rules ---------- */

/** Why a container cannot be mixed that way: 'how' (no such way), 'open' (it would spill), or null. */
export const mixBlock = (how, shut) => (!MIX_HOW.includes(how) ? 'how' : (how === 'shake' || how === 'invert') && !shut ? 'open' : null);

/** Why a fitting of this kind cannot go on, or come off: 'capped' (the container has a cap of its
 *  own), 'closed' (something is on it), 'off' (this kind is not on it), or null. on: the kind of
 *  fitting on it now, undefined for none. */
export const fitBlock = ({ capped, on, kind, off }) => (capped ? 'capped' : off ? (on === kind ? null : 'off') : on !== undefined ? 'closed' : null);

/** Whether a neck of inner radius r takes a stopper: its taper [narrow, wide] passes through r. */
export const seats = (taper, r) => !!taper && taper[0] < r && r < taper[1];
/** The numbers, of { number: taper }, that a neck of inner radius r takes. */
export const stoppersFor = (tapers, r) => Object.keys(tapers).filter((n) => seats(tapers[n], r));
/** Whether a balloon's neck, which stretches over [min, max], goes over a mouth of outer radius r. */
export const grips = ([min, max], r) => r >= min && r <= max;

/* ---------- checks ---------- */

export const lid = {
  info: { does: 'opens or closes a cap or lid', roles: { obj: { is: 'the prop with the cap', needs: ['opens'] } }, opts: { open: 'true opens, false closes' } },
  check(args, C) {
    if (args.obj == null) return;
    if (args.open === false) C.opened.delete(args.obj); else C.opened.add(args.obj);
  },
};

export const mix = {
  info: {
    does: 'picks a container up and mixes it, then sets it back: shake (vigorous, foams detergent), invert (turned over and back, gentle: the way DNA and cells are mixed), swirl (the base circled) or flick (tapped at the base). Shake and invert need it closed: a fit stopper or film, or a shut cap. A rule that needs mixing (lysis) waits for it in a container a mix act works; liquid added after unmixes it in proportion',
    roles: { obj: { is: 'the container', needs: ['liquid'] } },
    opts: { how: 'shake, invert, swirl or flick (shake)', n: 'strokes: shakes, inversions, circles or flicks' },
    sets: ['mixed'],
  },
  check(args, C, at) {
    const how = args.how ?? 'shake', capped = hasCap(C.info(args.obj)) && !C.opened.has(args.obj);
    const no = mixBlock(how, C.closed.has(args.obj) || capped);
    if (no === 'how') return C.err(`${at}.args.how`, `is ${MIX_HOW.join(', ')}`);
    if (C.P[args.obj] && !C.isBox(args.obj)) C.err(at, `mix is on a container; '${args.obj}' is not one`);
    if (no === 'open') C.err(at, `${how} needs '${args.obj}' closed: fit a stopper, parafilm or tape first (or swirl it open)`);
  },
};

const hasCap = (info) => !!info?.state?.includes('open');
/** A test tube given no size, which the bench sizes to what goes in it. */
const sizedByBench = (d) => d.prop === 'tube' && ['od', 'r', 'h'].every((k) => optsOf(d)[k] == null);

export const fit = {
  info: {
    does: 'closes a container\'s mouth: a rubber stopper is carried over and pressed into its neck, and rides it after (so a mix carries it); parafilm or tape is stretched over the mouth; a balloon is stretched over the mouth of a bottle, flask or tube and swells with the gas made inside from then on. off: true takes it off again (a balloon loses its gas). The stopper must be the size of the neck: a test tube takes a #3 or #4 (opts { number: 4 })',
    roles: { obj: { is: 'the fitting: a stopper, parafilm, tape or balloon', needs: ['stopper | film | balloon'] }, into: { is: 'the container closed', needs: ['liquid'] } },
    opts: { off: 'true: take it off' },
    sets: ['closed'],
  },
  mouths: true,
  check(args, C, at) {
    const f = C.info(args.obj), box = C.info(args.into);
    if (!f || !box) return;
    const d = C.P[args.into].d, auto = sizedByBench(d), worn = C.own('fit').worn ??= new Map();   // balloon → the container it is on
    const kind = f.film || (f.caps.includes('stopper') ? 'stopper' : f.caps.includes('balloon') ? 'balloon' : null);
    if (!box.container) return C.err(`${at}.args.into`, `'${args.into}' is not a container`);
    const no = fitBlock({ capped: hasCap(box), on: C.closed.get(args.into), kind, off: !!args.off });
    if (no === 'capped') return C.err(`${at}.args.into`, `'${args.into}' (${d.prop}) has its own cap: open or close it with lid`);
    if (args.off) {
      if (no) C.err(at, `fit off: '${args.into}' has no ${kind} on it then`);
      C.closed.delete(args.into);
      worn.delete(args.obj);
      return;
    }
    if (kind === 'balloon') {
      const [lo, hi] = f.stretches;
      if (!auto && !grips(f.stretches, box.outer)) C.err(`${at}.args.into`, `a balloon does not go over '${args.into}' (${d.prop}): it needs a round mouth ${round(2 * lo)} to ${round(2 * hi)} cm across; use ${Object.entries(C.lib.props).filter(([, p]) => p.container && grips(f.stretches, p.outer) && !hasCap(p)).map(([k]) => k).slice(0, 6).join(', ')}`);
      if (worn.has(args.obj)) C.err(`${at}.args.obj`, `'${args.obj}' is on '${worn.get(args.obj)}' already: give each container a balloon of its own`);
      worn.set(args.obj, args.into);
    }
    if (no) C.err(at, `'${args.into}' is closed already (${C.closed.get(args.into)})`);
    if (kind === 'stopper' && f.seats) stopperFits(args, C, f, box, auto);
    C.closed.set(args.into, kind);
  },
};

/** A stopper's number against the neck it goes in. A tube the bench sizes takes its stopper's size,
 *  so there the number needs only to fit some stock tube. */
function stopperFits(args, C, f, box, auto) {
  const given = optsOf(C.P[args.obj].d).number, where = `props (${args.obj})`;
  if (!auto && box.radius) {
    const n = given ?? f.number, ok = stoppersFor(f.seats, box.radius);
    if (f.seats[n] && !seats(f.seats[n], box.radius)) C.err(where, `stopper #${n} does not fit '${args.into}' (a ${Math.round(box.radius * 20)} mm neck)${ok.length ? `: give it opts { number: ${ok[ok.length - 1]} }` : ''}`);
  } else if (auto && given != null && f.seats[given] && !STOCK_MOUTHS.some((r) => seats(f.seats[given], r))) {
    const ok = Object.keys(f.seats).filter((n) => STOCK_MOUTHS.some((r) => seats(f.seats[n], r)));
    C.err(where, `stopper #${given} fits no stock test tube (${STOCK_MOUTHS.map((r) => Math.round(r * 20)).join(', ')} mm necks): give it opts { number: ${ok[Math.floor((ok.length - 1) / 2)]} }, or leave number out and it takes the tube's`);
  }
}
