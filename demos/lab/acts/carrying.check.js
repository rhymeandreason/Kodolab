/* move, attach, release and discard: what the model is told, and what the checker holds them to
 * (acts/checks.js). */
import { isObj, wets } from './shared.check.js';

export const move = {
  info: {
    does: 'carries a prop to a point: off what it rested on, and set down in or on the prop the point names when it lands over it. A balance weighs everything resting on it: moving a sample onto it (or into the weigh boat on it) first puts back each sample already read there; unread ones stay, so several moved on before one read are weighed together',
    roles: { obj: { is: 'the prop carried' }, to: { is: 'a point' } },
    opts: { arc: 'cm it rises on the way (0: straight up, across, down)' },
  },
  points: { to: 'point' },
  check(args, C, at) {
    const to = args.to;
    if (to == null) return;
    const ref = typeof to === 'string' ? to : isObj(to) && typeof to.at === 'string' && !to.add ? to.at : null;
    const [host, anchor] = ref ? ref.split('.') : [];
    if (host && (!anchor || ['floor', 'mouth'].includes(anchor))) C.fits(args.obj, host, at);
    wets(to, args, C, at);
  },
};

export const attach = {
  info: { does: 'holds obj at an anchor of another prop, so it rides that prop from then on (DNA on a skewer\'s tip)', roles: { obj: { is: 'the prop held' }, to: { is: '"id.anchor" it is held at' } }, opts: {} },
  points: { to: 'anchor' },
};

export const release = {
  info: { does: 'lets go of a held prop where it is; it rides onto, else stays on the bench. Has no motion: follow it with a move', roles: { obj: { is: 'the prop let go' } }, opts: { onto: 'a prop id it then rides' } },
};

export const discard = {
  info: { does: 'carries a prop over a bin and drops it in, tipped and scattered', roles: { obj: { is: 'the prop thrown away' } }, opts: { over: 'a point over the bin (e.g. "bin.top")', floor: 'the point it lands on (e.g. "bin.floor")' } },
};
