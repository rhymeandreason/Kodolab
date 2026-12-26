/* mix: a container shaken, inverted, swirled or flicked. It sets the container's `mixed`, 0 to 1. */
import { clamp } from '../core/math.js';
import * as V from '../verbs.js';
import { MIXING } from '../ledger.js';
import { isBox } from './shared.js';

export const mix = {
  build: V.mix,
  carried: true,
  atStart: true,
  begins: { mixed: 0 },   // so a rule that waits for mixing waits there; on a container no mix act works, mixed is unset
  setup({ rest, pos: [box], t0 }, B) {
    if (!isBox(box)) throw new Error(`spec: mix '${rest.obj}': not a container`);
    const how = rest.how ?? 'shake';
    if (!V.MIX_HOW.includes(how)) throw new Error(`spec: mix how is ${V.MIX_HOW.join(', ')}, not '${how}'`);
    if ((how === 'invert' || how === 'shake') && !B.shut(box, t0)) throw new Error(`spec: mix '${rest.obj}' (${how}): it is open then; fit a stopper or film, or close its cap, first`);
    return (rec) => {
      const [a0, a1] = rec.v.agitate, u = (t) => clamp((rec.u(t) - a0) / (a1 - a0));
      // under way from the moment it is picked up, worked up to 1 across the strokes
      B.event(box, { t0: rec.t0, rec, u, ...(how === 'shake' ? { clip: 'shake' } : {}), at: (t, st) => ({ mixed: Math.max(st.mixed || 0, MIXING + (1 - MIXING) * u(t)) }) });
    };
  },
};
