/* play, run and lapse: a prop's own clip, an instrument switched on, and time passing.
 *
 * lapse holds the bench still while its rules get on. How much real time it stands for is the
 * rules' call unless the act says, and is worked out when first asked, since a rule's length
 * depends on acts not built yet. */
import * as V from '../verbs.js';
import { waitSecs, clockFor, lapseReal } from '../days.js';
import { isBox } from './shared.js';
import { cap } from './words.js';

export const play = {
  build: V.play,
  caption({ act, t0 }, { say, nameOf, props, contentsAt, places, own }) {
    const id = act.obj, clip = act.clip;
    if (clip !== 'squish') { say(t0, `${cap({ unseal: 'open', close: 'close' }[clip] || clip)} the ${nameOf(id)}.`); return; }
    const mashed = (own('play').mashed ??= new Set());   // props a squeeze has mashed: the next one mixes
    const inner = Object.keys(props).find((k) => props[k].becomes && places.get(k) === id && !mashed.has(k));
    if (inner) { mashed.add(inner); say(t0, `Mash the ${nameOf(inner)} through the ${nameOf(id)}.`); }
    else if (isBox(props[id]) && Object.keys(contentsAt(id, t0)).length) say(t0, `Squeeze the ${nameOf(id)} to mix.`);
    else say(t0, `Squeeze the ${nameOf(id)}.`);
  },
};

export const run = {
  build: V.run,
  raw: ['to'],   // a setting (°C), not a place
  caption: ({ act, t0 }, { say, nameOf, props }) => say(t0, act.on === false ? `Switch off the ${nameOf(act.obj)}.` : act.to != null && props[act.obj]?.caps.includes('spins') ? `Spin at ${act.to.toLocaleString('en-US')} × g.` : act.to != null ? `Set the ${nameOf(act.obj)} to ${act.to} °C.` : `Switch on the ${nameOf(act.obj)}.`),
};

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
  caption(rec, { say, bench, step }) {
    const L = (bench.lapsesOf?.[step] || []).find((x) => x.rec === rec) || bench.lapseOf[step], secs = L ? L.since + L.secs : 0;
    say(rec.t0, secs >= 5400 ? `Wait about ${Math.round(secs / 3600)} hours.` : secs >= 90 ? `Wait about ${Math.round(secs / 60)} minutes.` : `Wait ${Math.round(secs)} seconds.`);
  },
};
