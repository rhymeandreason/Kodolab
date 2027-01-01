/* pour and transfer: what the model is told, and what the checker holds them to (acts/checks.js). */
import { holds, round } from './shared.check.js';

/** mL as written: real mL, or 'all'. */
const amount = (v) => v === 'all' || (typeof v === 'number' && v > 0);

/** What both are checked for once their amount is known to be given: the ledger they move. */
function flows({ from: src, into, mL: v }, args, C, at) {
  if (args.substance != null && !C.substance(args.substance)) C.err(`${at}.args.substance`, `no substance '${args.substance}'`);
  const has = holds(C, src);
  if (has != null && has <= 1e-6) C.err(at, `pours from '${src}', which holds nothing at that point: give it contents, or fill it first`);
  else if (has != null && typeof v === 'number' && v > has * 1.05) C.warn(at, `pours ${v} mL from '${src}', which holds about ${round(has)} mL then`);
  if (has != null && args.substance != null) C.warn(`${at}.args.substance`, `'${src}' has contents, so what flows is what it holds; substance is ignored`);
  const moved = v === 'all' ? (has ?? 0) : typeof v === 'number' ? v : 0;
  if (has != null) C.ledger.set(src, Math.max(0, has - moved));
  if (holds(C, into) == null) return;
  C.ledger.set(into, holds(C, into) + moved);
  const { capacity: cap, caps } = C.info(into);
  if (cap && !caps.includes('filters') && holds(C, into) > cap * 1.05) C.warn(at, `'${into}' would hold ${round(holds(C, into))} mL, over its ${cap} mL`);
}

export const pour = {
  info: {
    does: 'lifts the source, opens it if it has a cap, tips it over the target\'s mouth clear of the rim, pours, and sets it back where it was. Pours from one source in a row go straight from one target to the next and back once',
    roles: { obj: { is: 'the source', needs: ['pours'] }, into: { is: 'the container poured into', needs: ['liquid'] } },
    opts: { mL: 'real mL poured, or "all" (everything the source holds, solids too). With mL, both props need volume', substance: 'what flows when the source holds no contents (default water)', open: 'false: leave its cap on', stream: 'false hides the stream; { color: "#hex" } colours it', bubbles: '{ count }: bubbles rise through the poured layer', at: 'a point the spout goes to, instead of over the mouth', arc: 'cm the carry rises' },
  },
  check(args, C, at) {
    const v = args.mL;
    if (v == null) C.warn(at, 'a pour with no mL moves nothing; give real mL or "all"');
    else if (!amount(v)) C.err(`${at}.args.mL`, 'is a positive number of mL, or "all"');
    if (typeof v === 'number') for (const r of ['obj', 'into']) {
      const i = C.info(args[r]);
      if (i && !i.caps.includes('volume')) C.err(`${at}.args.${r}`, `'${args[r]}' (${C.P[args[r]].d.prop}) has no measured volume, so it cannot take a pour in mL`);
    }
    flows(pour.moves(args), args, C, at);
  },
  moves: (a) => ({ from: a.obj, into: a.into, mL: a.mL }),
};

export const transfer = {
  info: {
    does: 'liquid moving with nothing carried: a filter dripping into the vessel under it, liquid soaking away. From a vessel filled in the same step, it runs as that fills',
    roles: { from: { is: 'the source container, or none (off the bench)', needs: ['liquid'] }, into: { is: 'the container it runs into, or none (waste)', needs: ['liquid'] } },
    opts: { mL: 'real mL', substance: 'with no from: what comes in from off the bench (a substance key; default water)', drips: 'false: no drops; on by default from a prop with a stem or tip' },
  },
  optional: true,
  check(args, C, at) {
    if (args.mL == null) C.err(at, 'transfer needs mL');
    else if (!amount(args.mL)) C.err(`${at}.args.mL`, 'is a positive number of mL, or "all"');
    flows(transfer.moves(args), args, C, at);
  },
  moves: (a) => ({ from: a.from, into: a.into, mL: a.mL }),
};
