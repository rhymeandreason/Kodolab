/* label, stir, dip, spin, bore and cut: what the model is told, and what the checker holds them to
 * (acts/checks.js). */
import { LABEL_MAX } from '../limits.js';
import { wets } from './shared.check.js';

/** What a marker writes for `text`, or null when it is blank or too long for the tape. */
export const labelText = (text) => { const s = String(text ?? '').trim(); return s && s.length <= LABEL_MAX ? s : null; };

export const label = {
  info: {
    does: 'a marker uncapped, carried to the prop\'s label and written on, capped and set back; the text shows on the prop\'s tape. For a blind design, write a code, not what is inside',
    roles: { obj: { is: 'the marker', needs: ['marks'] }, on: { is: 'the prop written on', needs: ['labels'] } },
    opts: { text: 'what is written, up to 12 characters (required)' },
    sets: ['label'],
  },
  check(args, C, at) {
    if (typeof args.text !== 'string' || !labelText(args.text)) C.err(`${at}.args.text`, `label needs text: 1 to ${LABEL_MAX} characters (a code for a blind design)`);
  },
};

export const stir = {
  info: { does: 'lowers a rod into a vessel, circles, lifts it out. Stirs in a row go from one vessel to the next and home once', roles: { obj: { is: 'the rod (origin at its tip)' } }, opts: { at: 'the point it circles round (e.g. "beaker.floor")', turns: 'circles', r: 'cm radius of the circle' } },
};

export const dip = {
  info: { does: 'lowers a tool to a point, a beat there, and back up: a loop into a colony, forceps onto a disk', roles: { obj: { is: 'the tool (origin at its tip)' } }, opts: { at: 'the point it dips to', wiggle: 'cm side to side while down' } },
  check(args, C, at) { if (args.at != null) wets(args.at, args, C, at, { dipped: true }); },
};

export const spin = {
  info: { does: 'turns a prop about its own origin where it is: a skewer twirled, a tube rolled', roles: { obj: { is: 'the prop turned' } }, opts: { turns: 'how many turns', axis: '[x, y, z], default up' } },
};

export const bore = {
  info: { does: 'pushes a cork borer down into a tissue with a twist, draws it out leaving a hole, carries it level and slides the core out at a point. A tissue gives as many cores as the bore sites its catalog line lists: more need another one', roles: { obj: { is: 'the cork borer' }, into: { is: 'the tissue bored (a potato)' } }, opts: { core: 'the id of a core prop (potatocore, declared with no place) that comes out', to: 'the point the core is set down at (e.g. "tile.top")', at: 'which bore site, default the next free one', depth: 'cm bored, default the site\'s own' } },
};

export const cut = {
  info: { does: 'brings a scalpel down square across a core and trims it to length; its mass scales with it. A cut only shortens: a core is as long as it was bored (the site\'s depth, about 3 to 5 cm)', roles: { obj: { is: 'the scalpel' }, into: { is: 'the core trimmed' } }, opts: { length: 'cm the core is cut to, less than its bored length' } },
  check(args, C) { if (typeof args.length === 'number' && C.P[args.into]) C.cutTo.set(args.into, args.length); },
};
