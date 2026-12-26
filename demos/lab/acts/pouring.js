/* pour and transfer: liquid, or a dry powder, from one container to another.
 *
 * pour tips one prop into another; transfer moves liquid with nothing carried (a filter dripping
 * through). The bench turns what each moves into a flow by substance (spec.js addFlow). mL 'all' is
 * everything the source holds as the act starts, solids too. */
import { lerp, Ease } from '../core/math.js';
import * as V from '../verbs.js';
import { makeStream, makeBubbles, makeDrips } from '../props/effects.js';
import { substance, layers, liquidML, streamColor } from '../substances.js';
import { isBox, linHex } from './shared.js';
import { idOf, subName } from './words.js';

const brings = (act) => (typeof act.mL === 'number' ? act.mL : 0);
/** The colour of a prop's own liquid, else water's. */
const ownColor = (src) => src?.liquid?.mesh?.material.color.getHex() ?? 0x5aa9e6;

/** An amount as a caption says it. */
const said = (v) => `${v >= 10 ? Math.round(v) : Math.round(v * 10) / 10} mL`;

/** What both work out before they are built: how much, and whose clock the liquid runs on. */
function amounts(A, B) {
  const { rest, pos: [src], opts, t0 } = A;
  opts.levels = false;   // the bench sets every level, from the contents
  B.setAt(t0);   // what the verb reads as it builds (pour's tilt)
  if (rest.mL === 'all') {
    if (isBox(src)) {
      const c = B.contentsAt(t0).get(src), dry = Object.entries(c).filter(([k, v]) => v > 0 && substance(k).powder).sort((x, y) => y[1] - x[1]);
      opts.mL = liquidML(c); A.all = true;
      /* a powder alone (a weigh boat's) slides off past its angle of repose, a thin stream of its colour */
      if (!(opts.mL > 0) && dry.length) {
        opts.mL = dry.reduce((m, [, v]) => m + v, 0);
        opts.tilt ??= 1.2;
        rest.stream ??= { color: substance(dry[0][0]).color };
      }
    } else {
      const vol = B.volumes(t0), l = src?.liquid;
      if (!l || !vol.has(l)) throw new Error(`spec: mL 'all' needs a source the ledger holds`);
      opts.mL = vol.get(l);
    }
  }
  if (rest.with) {
    const w = B.byName[rest.with];
    if (!w || !w.v.transfers) throw new Error(`spec: '${rest.with}' moves no liquid to flow with`);
    Object.assign(opts, { over: w.v.transfers[0].over, ease: w.v.transfers[0].ease });
  }
}

export const pour = {
  build: V.pour,
  roles: ['obj', 'into'],
  chains: 'to',
  brings,
  aim(A, B) {
    const { rest, pos: [src], opts, link } = A;
    if (link) opts.close = link === 'last';   // a chained pour keeps its cap off until the last
    amounts(A, B);
    opts.open ??= true;
    const stream = rest.stream ?? (rest.mL != null ? {} : null);   // a measured pour shows its stream unless stream: false
    if (stream) Object.assign(opts, { stream: makeStream(B.mat, B.root, { color: stream.color != null ? linHex(stream.color) : ownColor(src) }), width: stream.width ?? null, fade: stream.fade ?? null });
    if (rest.bubbles) opts.bubbles = { mesh: makeBubbles(B.mat, B.root, { count: rest.bubbles.count || 16 }), at: rest.bubbles.at };
  },
  caption(rec, { say, nameOf, props, contentsAt, mainLiquid, layerName }) {
    const a = rec.act, src = a.obj, dst = idOf(a.into), what = mainLiquid(contentsAt(src, rec.t0));
    const amount = typeof a.mL === 'number' ? `${said(a.mL)} of ` : '';
    const thing = what ? `${amount}${what}` : a.mL === 'all' ? `the ${nameOf(src)}'s contents` : `${amount}the mixture`;
    const into = props[dst]?.holds ? `through the filter in the ${nameOf(dst, { short: true })}` : `into the ${nameOf(dst)}`;
    say(rec.t0, `Pour ${thing} ${into}.`);
    /* A pour that leaves a new layer on top: the poured liquid floats. */
    const before = layers(contentsAt(dst, rec.t0)), after = layers(contentsAt(dst, rec.t1));
    if (after.length > before.length && after.length > 1) say(rec.edge('untip')[0], `The ${layerName(after[after.length - 1], dst)} floats on top in its own layer.`, true);
  },
};

export const transfer = {
  build: V.transfer,
  roles: ['from', 'into'],
  loose: true,
  brings,
  /* Out of a vessel this step fills it runs as that fills, unless the act times itself: from a
     quarter of the way into the fill (the filter wets first) to past its end. */
  start(A, B) {
    const { rest, timed, s0 } = A;
    if (timed || !rest.from) return;
    const src = B.objOf(B.idOf(rest.from)), fill = B.flows.filter((f) => f.into === src && f.rec.t0 >= s0).pop();
    if (!fill) return;
    A.t0 = lerp(fill.start, fill.end, 0.25);
    A.until = (v) => Math.max(A.t0 + v.dur, fill.end + v.dur / 2);
    A.mixAt = fill.end;   // it passes on the mix the vessel holds once full
  },
  aim(A, B) {
    const { rest, pos: [src], opts, t0 } = A;
    if (A.until) opts.ease ??= Ease.inOut;   // it starts slowly and tails off
    amounts(A, B);
    const d = rest.drips ?? (src?.anchors && (src.anchors.stem || src.anchors.tip) ? {} : null);   // from a stem it drips
    if (d) opts.drips = { mesh: makeDrips(B.mat, B.root, { count: d.count, color: d.color != null ? linHex(d.color) : passed(B, src, A.mixAt ?? t0) ?? ownColor(src), opacity: d.opacity, size: d.size }), rate: d.rate ?? 1.4 };
  },
  caption({ act, t0, t1 }, { say, nameOf, props, contentsAt, mainLiquid }) {
    const from = idOf(act.from), F = props[from];
    const drips = act.drips !== false && F?.anchors && (F.anchors.stem || F.anchors.tip);
    const what = F?.holds ? 'filtrate' : mainLiquid(contentsAt(from, t0)) || 'liquid';
    say(t0, `The ${what} ${drips ? 'drips' : 'flows'} into the ${nameOf(idOf(act.into))}.`);
    if (!F?.holds) return;
    const kept = Object.entries(contentsAt(from, t1)).filter(([k, v]) => v > 1e-6 && F.holds(k)).sort((x, y) => y[1] - x[1]);
    if (kept.length) say((t0 + t1) / 2, `The filter holds back the ${subName(kept[0][0])}.`, true);
  },
};

/** The colour of what a container passes on at t: its contents, less what it holds back. */
function passed(B, p, t) {
  if (!isBox(p)) return null;
  const c = Object.fromEntries(Object.entries(B.contentsAt(t).get(p) || {}).filter(([k]) => !(p.holds && p.holds(k))));
  return liquidML(c) > 0 ? streamColor(c) : null;
}
