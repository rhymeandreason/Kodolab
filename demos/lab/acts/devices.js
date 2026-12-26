/* play, run and lapse: a prop's own clip, an instrument switched on, and time passing.
 *
 * lapse holds the bench still while its rules get on. How much real time it stands for is the
 * rules' call unless the act says, and is worked out when first asked, since a rule's length
 * depends on acts not built yet. */
import * as V from '../verbs.js';
import { waitSecs, clockFor, lapseReal } from '../days.js';
import { isBox } from './shared.js';

export const play = { build: V.play };

export const run = { build: V.run, raw: ['to'] };   // to: a setting (°C), not a place

export const lapse = {
  build: (obj, { dur, secs, days } = {}) => V.lapse(0, dur ?? lapseReal(waitSecs({ secs, days }) ?? 0)),
  raw: ['obj'],
  loose: true,
  paced: false,
  aim({ rest, ids }, B) {
    if (clockFor(waitSecs(rest) ?? 0) === 'timer') return;
    const c = B.clockId(rest);
    if (c && B.props[c]) ids.add(c);   // a wait of days frames its calendar
  },
  setup({ rest, t0 }, B) {
    return (rec) => {
      /* On one container, as long as its rules still need; with no obj, on the whole bench, as
         long as the slowest rule running anywhere (six cores soaking at once is one wait). */
      const boxes = rest.obj ? [B.objOf(rest.obj)] : B.allProps().filter(isBox);
      const L = { rec, id: rest.obj ?? null, box: boxes[0], over: [t0, rec.t1], memo: null, ids: rest.obj ? [rest.obj] : [] };
      let busy = false;
      const done = () => {
        if (L.memo) return L.memo;
        if (busy) throw new Error(`spec: the lapse on '${rest.obj ?? 'the bench'}' needs its own length to size itself`);
        busy = true;
        try {
          let best = { left: 0, since: 0 };
          for (const b of boxes) {
            const d = B.untilDone(b, t0);
            if (d.left > 0 && !rest.obj) L.ids.push(B.idOfProp(b));
            if (d.left > best.left) best = d;
          }
          return (L.memo = best);
        } finally { busy = false; }
      };
      Object.defineProperty(L, 'secs', { get: () => waitSecs(rest) ?? done().left });
      Object.defineProperty(L, 'since', { get: () => done().since });
      B.lapse(L);
    };
  },
};
