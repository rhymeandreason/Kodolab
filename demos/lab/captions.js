/* Default captions: what a spec's steps say when nobody wrote their words. Every word comes from
 * the spec's own data: verbs and their stages, prop names (the lab's text.js objects, else the
 * catalog's), substance names, amounts read from the acts, and what the rules make. A lab's
 * authored captions override these (lab/spec.js's caption order); a caption editor starts here.
 *
 *   const G = defaultCaptions({ spec, B, T, catalog });   // B: buildBench's bench
 *   G.steps[i]      [[t, text], ...] for step i, in clock order (cueAt reads it)
 *   G.complete      the complete card's caption
 *
 * One cue per beat. An act's own cue is primary; a rule's, or an aside (what a filter holds back,
 * a layer floating), is placed only where it can be read before the next primary cue.
 *
 * RULE_CAPTIONS is keyed by rules.js's rule names; each takes the moments of its progress it has
 * something to say about: begins, visible (at its own threshold), done. One with `byProgress` is
 * tracked by its own progress in each container (B.rules) rather than by what it makes there. An
 * enzyme rule's words also say how temperature set its pace (B.rules' enzyme: cold, warm, past its
 * optimum, partly or wholly denatured), each pace said once, and `inert` speaks at its onset where
 * heat has already killed the enzyme, since then its progress never moves.
 * A move that changes what a balance reads adds the reading, from the balance's state, unless a read
 * act on that balance follows it. Readings, records and scooped grams come from the bench (B.reading,
 * B.contents), never from the act's own numbers. No THREE here. */
import { substance, layers, liquidML, waterPotential, TISSUES, CO2_SAT } from './substances.js';
import { enzymesOf } from './enzymes.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const idOf = (ref) => (typeof ref === 'string' ? ref.split('.')[0] : ref && typeof ref.at === 'string' ? ref.at.split('.')[0] : null);
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const list = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
/** 'Zip-top bag' reads 'zip-top bag'; 'DNA precipitate' keeps its capitals. */
const lower = (s) => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
/** 'isopropyl alcohol 91%' reads '91% isopropyl alcohol'. */
const subName = (k) => substance(k).name.replace(/^(.*) (\d+(?:\.\d+)?%)$/, '$2 $1');
const mL = (v) => `${v >= 10 ? Math.round(v) : Math.round(v * 10) / 10} mL`;
const liquidIn = (c) => Object.entries(c).reduce((s, [k, v]) => s + (v > 0 && substance(k).phase === 'liquid' ? v : 0), 0);
/** Clock seconds a cue needs on screen: roughly reading speed, on a spec whose clock runs in seconds. */
const hold = (text) => clamp(1 + 0.25 * text.split(/\s+/).length, 1.8, 3.5);
const GLANCE = 1.5;   // the least an aside, or the cue it cuts short, stays up

export const RULE_CAPTIONS = {
  mash: {
    visibleAt: 0.5,
    visible: ({ prop, products }) => `The ${prop} breaks down into ${products}.`,
  },
  lysis: {
    begins: () => 'The soap breaks open the cell membranes.',
    done: () => 'The DNA is now dissolved in the liquid.',
  },
  precipitate: {
    visibleAt: 0.2,   // rules.js: strands show within a minute of the five
    visible: ({ top, below }) => `DNA strands gather where the ${top} meets the ${below}.`,
    done: () => 'Most of the DNA is now out of solution.',
  },
  catalase: {
    byProgress: true,
    inert: ({ source }) => `No bubbles: heat denatured the catalase in the ${source}, and cooling does not bring it back.`,
    begins: ({ source, pace }) => `Bubbles rise as the catalase in the ${source} splits the peroxide${pace === 'hurt' ? ', slowly: heat has denatured some of the enzyme' : PACE[pace]?.says || ''}.`,
    visibleAt: 0.3,
    visible: ({ box }) => `Oxygen foam climbs the ${box}.`,
    done: () => 'The foam has stopped rising.',
  },
  fizz: {
    byProgress: true,
    begins: () => 'Carbon dioxide bubbles off as the acid reacts.',
    done: () => 'The fizzing stops: the acid or the powder has run out.',
  },
  shell: {
    byProgress: true,
    begins: () => 'Bubbles of carbon dioxide rise as the acid starts on the shell.',
    visibleAt: 0.65,   // late enough to follow `begins` in a short wait
    visible: ({ spare }) => (spare ? 'The shell pits as the acid eats it.' : 'The shell wears through in patches. The egg under it takes in liquid and swells.'),
    done: ({ spare }) => (spare ? 'The bubbles stop: the acid has run out, with shell to spare.' : 'The shell is gone. Only its membranes hold the egg.'),
  },
  swell: {
    // one caption for each way an egg goes, so a lab with a water egg and a syrup egg says both
    byProgress: true,
    visible: ({ way, solution }) => ({ gain: `The egg in ${solution} takes in water and swells.`, lose: `The egg in ${solution} loses water and wrinkles.`, hold: `The egg in ${solution} hardly changes.` }[way]),
  },
  ferment: {
    // the first gas stays in solution; bubbles rise once the liquid is saturated with it
    byProgress: true,
    track: (c) => ratioOf(c.co2 || 0, CO2_SAT * liquidML(c)),
    inert: ({ source }) => `No bubbles: heat killed the yeast in the ${source}.`,
    begins: ({ source }) => `The ${source} starts on the sugar. Its first carbon dioxide stays dissolved.`,
    visibleAt: 0.99,
    visible: () => 'Now the liquid can hold no more carbon dioxide, and bubbles rise.',
  },
  osmosis: {
    byProgress: true,
    begins: ({ tissue }) => `Water starts to cross the cell membranes of the ${tissue}.`,
    visibleAt: 0.3,
    visible: ({ samples, solution, dir }) => `${cap(samples)} in ${solution} ${dir} water.`,
    done: ({ samples }) => `The ${samples} are close to equilibrium with their solutions.`,
  },
};
const ratioOf = (a, b) => (b > 1e-9 ? a / b : 0);
const AT = { begins: 0.02, visible: 0.3, done: 0.98 };
/* An enzyme's pace where it starts, from B.rules' { temp, factor, active } (lab/enzymes.js), and what
   the begins caption adds for it. */
export const PACE = {
  cold: { is: (e) => e.factor < 0.6 && e.temp < 15, says: ', slowly: cold slows the enzyme' },
  hot: { is: (e) => e.factor < 0.6 && e.temp > 40, says: ', slowly: past its optimum the enzyme loses its shape' },
  warm: { is: (e) => e.factor > 1.4, says: ', fast: warmth speeds the enzyme toward its optimum' },
};
export const paceOf = (e) => (!e ? '' : e.active < 0.05 ? 'dead' : e.active < 0.6 ? 'hurt' : Object.keys(PACE).find((k) => PACE[k].is(e)) || '');
/** What an aligned ruler's reading says, by the measure it was laid along. */
export const READ_CAPTIONS = {
  length: ({ of, v, drawn }) => `${of} is ${v} long.${drawn ? ` Its swelling is drawn ${drawn.k}× so it shows: its end sits at ${drawn.v}.` : ''}`,
  liquid: ({ v }) => `The liquid stands ${v} high.`,
  foam: ({ v }) => `The foam stands ${v} high.`,
};

/** A prop's name when no text gives it one: its catalog name, numbered among the spec's props of
 *  that kind when there are several ('Potato core 2'). */
export function catalogName(spec, catalog, id) {
  const d = spec.props.find((x) => x.id === id);
  if (!d) return id;
  const name = (catalog.find((c) => c.key === d.prop)?.name || id).replace(/ \d+ mL$/, '');
  const kin = spec.props.filter((x) => x.prop === d.prop);
  return kin.length > 1 ? `${name} ${kin.indexOf(d) + 1}` : name;
}

/** A value and its unit as said: '4.21 g', and 'pH 4.21'. */
const said_ = (v, dp, unit) => (unit === 'pH' ? `pH ${v.toFixed(dp)}` : `${v.toFixed(dp)} ${unit}`);

export function defaultCaptions({ spec, B, T = {}, catalog = [], now = () => 0 }) {
  const defs = Object.fromEntries(spec.props.map((d) => [d.id, d]));
  const P = B.props;
  const isBox = (id) => !!(P[id] && P[id].state && P[id].state.contents);

  /* Names: the first mention is the full name, later ones the short one. */
  const said = new Set();
  const nameOf = (id, { short: brief = false } = {}) => {
    const o = (T.objects || {})[id];
    const full = lower((o?.name || catalogName(spec, catalog, id)).replace(/ \d+ mL$/, '').replace(/ \+ /g, ' and '));
    const short = o?.short ? lower(o.short) : full;
    if (said.has(id) || brief) { said.add(id); return short; }
    said.add(id);
    return full;
  };

  /** 'the beaker', but 'core 1': a numbered name takes no article. */
  const the = (id, o) => { const n = nameOf(id, o); return /\d$/.test(n) ? n : `the ${n}`; };

  /* Acts in spec order, matched to the bench's records by the act each was built from: the bench
     inserts acts of its own (a balance's put-back), which have no caption. A weigh, or a scoop in
     several trips, is told by the acts written for it (part.act). */
  const recOf = new Map(B.recs.map((x) => [x.act, x])), partsOf = new Map();
  for (const x of B.recs) if (x.act.part) partsOf.set(x.act.part.act, [...(partsOf.get(x.act.part.act) || []), x]);
  const steps = spec.steps.map((s) => (s.acts || []).flatMap((a) => (recOf.has(a) ? [recOf.get(a)] : partsOf.get(a) || [])));
  const end = B.spans[B.spans.length - 1][1];

  /* Where a prop is at t, in the world (the bench is posed there and put back). */
  const posAt = (id, t) => {
    B.pose(t);
    const e = P[id].group.matrixWorld.elements;
    return [e[12], e[13], e[14]];
  };
  const attachedTo = (host, t) => B.recs.filter((x) => x.verb === 'attach' && idOf(x.act.to) === host && x.t0 <= t).map((x) => x.act.obj);
  const lastPlace = new Map();   // prop → the prop its last move took it to
  const contentsAt = (id, t) => B.contents(t)[id] || {};
  const mainLiquid = (c) => {
    const liq = Object.entries(c).filter(([k, v]) => v > 1e-6 && substance(k).phase === 'liquid');
    const solid = Object.entries(c).some(([k, v]) => v > 1e-6 && substance(k).phase === 'solid');
    return liq.length === 1 && !solid ? subName(liq[0][0]) : null;
  };
  const filtered = (id) => B.recs.some((x) => x.verb === 'transfer' && idOf(x.act.into) === id && P[idOf(x.act.from)]?.holds);
  const layerName = (L, id) => (L.blend !== 'aqueous' ? L.blend : filtered(id) ? 'filtrate' : Object.keys(L.subs).length === 1 ? subName(Object.keys(L.subs)[0]) : 'liquid');

  /* One act's cues: [{ t, text, aside }] */
  const actCues = (rec, i, merged) => {
    const a = rec.act, out = [];
    const say = (t, text, aside = false) => out.push({ t, text, aside });
    switch (a.verb) {
      case 'move': {
        const last = merged[merged.length - 1], id = a.obj, to = idOf(last.act.to);
        const seat = defs[id]?.seat && !lastPlace.has(id) ? idOf(defs[id].seat) : null;
        const p0 = posAt(id, last.t0), p1 = posAt(id, last.t1);   // the last leg says which way it goes
        const dy = p1[1] - p0[1], dxz = Math.hypot(p1[0] - p0[0], p1[2] - p0[2]);
        const held = attachedTo(id, rec.t0);
        const from = lastPlace.get(id);
        let text;
        if (seat) text = `Take the ${nameOf(id)} off the ${nameOf(seat)}.`;
        else if (isBox(to) && typeof last.act.to === 'string') text = `Put the ${nameOf(id)} in the ${nameOf(to)}.`;
        else if (dy > 1 && dxz < 4 && held.length) text = `Lift out the ${nameOf(held[0])} on the ${nameOf(id)}.`;
        else if (dy > 1 && dxz < 4 && from) text = `Lift the ${nameOf(id)} out of the ${nameOf(from)}.`;
        else if (dy < -1 && dxz < 4 && to) text = `Lower the ${nameOf(id)} to the ${nameOf(to)}.`;
        else text = to ? `Move the ${nameOf(id)} to the ${nameOf(to)}.` : `Move the ${nameOf(id)}.`;
        if (to && to !== id) lastPlace.set(id, to);
        say(rec.t0, text);
        const read = readAfter(rec) ? null : reading(last.t0, last.t1);
        if (read) say(last.t1, read);   // the reading is what the step is for: shown once the sample rests
        break;
      }
      case 'bore': {
        const into = idOf(a.into);
        say(rec.t0, `Bore a core from the ${nameOf(into)} with the ${nameOf(a.obj)}.`);
        if (a.core && rec.edge) say(rec.edge('eject')[0], `Push the core out onto the ${nameOf(idOf(a.to) || into)}.`, true);
        break;
      }
      case 'cut': {   // the length it reached: a cut only shortens
        const into = idOf(a.into), got = B.state ? B.state(rec.t1 + 1e-6)[into]?.length : null;
        const len = typeof got === 'number' ? `${Math.round(got * 10) / 10} cm` : 'length';
        say(rec.t0, `Trim ${the(into)} to ${len} with the ${nameOf(a.obj)}.`);
        break;
      }
      case 'pour': {
        const src = a.obj, dst = idOf(a.into), c = contentsAt(src, rec.t0);
        const what = mainLiquid(c);
        const amount = typeof a.mL === 'number' ? `${mL(a.mL)} of ` : '';
        const thing = what ? `${amount}${what}` : a.mL === 'all' ? `the ${nameOf(src)}'s contents` : `${amount}the mixture`;
        const into = P[dst]?.holds ? `through the filter in the ${nameOf(dst, { short: true })}` : `into the ${nameOf(dst)}`;
        say(rec.t0, `Pour ${thing} ${into}.`);
        /* A pour that leaves a new layer on top: the poured liquid floats. */
        const before = layers(contentsAt(dst, rec.t0)), after = layers(contentsAt(dst, rec.t1));
        if (after.length > before.length && after.length > 1) {
          const top = after[after.length - 1];
          say(rec.edge('untip')[0], `The ${layerName(top, dst)} floats on top in its own layer.`, true);
        }
        break;
      }
      case 'transfer': {
        const from = idOf(a.from), dst = idOf(a.into), F = P[from];
        const drips = a.drips !== false && F?.anchors && (F.anchors.stem || F.anchors.tip);
        const what = F?.holds ? 'filtrate' : mainLiquid(contentsAt(from, rec.t0)) || 'liquid';
        say(rec.t0, `The ${what} ${drips ? 'drips' : 'flows'} into the ${nameOf(dst)}.`);
        if (F?.holds) {
          const kept = Object.entries(contentsAt(from, rec.t1)).filter(([k, v]) => v > 1e-6 && F.holds(k)).sort((x, y) => y[1] - x[1]);
          if (kept.length) say((rec.t0 + rec.t1) / 2, `The filter holds back the ${subName(kept[0][0])}.`, true);
        }
        break;
      }
      case 'play': {
        const id = a.obj, clip = a.clip;
        if (clip === 'squish') {
          const inner = Object.keys(P).find((k) => P[k].becomes && lastPlace.get(k) === id && !mashedBy.has(k));
          if (inner) { mashedBy.set(inner, id); say(rec.t0, `Mash the ${nameOf(inner)} through the ${nameOf(id)}.`); }
          else if (isBox(id) && Object.keys(contentsAt(id, rec.t0)).length) say(rec.t0, `Squeeze the ${nameOf(id)} to mix.`);
          else say(rec.t0, `Squeeze the ${nameOf(id)}.`);
        } else {
          const verb = { unseal: 'open', close: 'close' }[clip] || clip;
          say(rec.t0, `${cap(verb)} the ${nameOf(id)}.`);
        }
        break;
      }
      case 'spin': {
        const id = a.obj, held = attachedTo(id, rec.t0);
        const group = catalog.find((x) => x.key === defs[id]?.prop)?.group;
        const turn = group === 'Hand tools' ? 'Twirl' : 'Spin';
        const n = a.turns ?? 1;
        say(rec.t0, `${turn} the ${nameOf(id)}${n > 1 ? ` ${n} times` : ''}${held.length ? ` to wind up the ${nameOf(held[0])}` : ''}.`);
        break;
      }
      case 'attach':
        say(rec.t0, `The ${nameOf(a.obj)} catches on the ${nameOf(idOf(a.to))}.`, true);
        break;
      case 'lapse': {
        const L = (B.lapsesOf?.[i] || []).find((x) => x.rec === rec) || B.lapseOf[i], secs = L ? L.since + L.secs : 0;
        say(rec.t0, secs >= 5400 ? `Wait about ${Math.round(secs / 3600)} hours.` : secs >= 90 ? `Wait about ${Math.round(secs / 60)} minutes.` : `Wait ${Math.round(secs)} seconds.`);
        break;
      }
      case 'align': say(rec.t0, `Line the ${nameOf(a.obj)} up with ${the(idOf(a.to))}.`); break;
      case 'read': {
        const R = B.reading(rec), v = said_(R.value, R.dp, R.unit);
        const says = R.what && READ_CAPTIONS[R.what];
        const drawn = R.drawn != null && Math.abs(R.drawn - R.value) >= 0.05 ? { v: `${R.drawn.toFixed(R.dp)} ${R.unit}`, k: R.exaggerated } : null;
        say(rec.t0, says ? cap(says({ of: the(R.of, { short: true }), v, drawn })) : `The ${nameOf(a.obj, { short: true })} reads ${v}.`);
        break;
      }
      case 'record': {
        const R = B.reading(rec.reads), col = (spec.table.columns || []).find((c) => c.id === a.column) || {};
        const label = col.label && col.label[0] !== '@' ? col.label : (T.table || {})[a.column] || (col.label ? textAt(col.label.slice(1)) : null) || a.column;
        say(rec.t0, `Record ${said_(R.value, R.dp, R.unit)} for ${the(a.obj, { short: true })}: ${lower(String(label))}.`);
        break;
      }
      case 'scoop': {
        const into = idOf(a.into), from = idOf(a.from), c0 = contentsAt(into, rec.t0), c1 = contentsAt(into, rec.t1);
        const [k, mL] = Object.entries(c1).map(([s, v]) => [s, v - (c0[s] || 0)]).filter(([s, v]) => v > 1e-9 && substance(s).powder).sort((x, y) => y[1] - x[1])[0] || [];
        const g = k ? mL * substance(k).density : 0;
        say(rec.t0, k ? `Add ${g >= 10 ? Math.round(g) : Math.round(g * 100) / 100} g of ${subName(k)} to the ${nameOf(into)}.` : `Scoop from the ${nameOf(from)} into the ${nameOf(into)}.`);
        break;
      }
      case 'pipette': case 'drops': {
        const into = idOf(a.into), from = idOf(a.from) || (isBox(a.obj) ? a.obj : null);
        const what = from ? mainLiquid(contentsAt(from, rec.t0)) : a.substance ? subName(a.substance) : null;
        const of = what ? ` of ${what}` : '';
        if (a.verb === 'pipette') {
          const got = liquidIn(contentsAt(into, rec.t1)) - liquidIn(contentsAt(into, rec.t0)), uL = (got > 1e-9 ? got : (a.uL ?? a.mL * 1000) / 1000) * 1000;
          say(rec.t0, `Pipette ${uL >= 100 ? Math.round(uL) : Math.round(uL * 10) / 10} µL${of} from the ${nameOf(from)} into the ${nameOf(into)}.`);
        } else {
          const n = a.n ?? Math.max(1, Math.round(a.mL / (P[a.obj]?.dropML ?? 0.05)));
          say(rec.t0, `Add ${n} drop${n === 1 ? '' : 's'}${of} to the ${nameOf(into)}.`);
        }
        break;
      }
      case 'mix': {
        const how = a.how ?? 'shake', n = a.n ? ` ${a.n} times` : '';
        say(rec.t0, { shake: `Shake the ${nameOf(a.obj)}${n} to mix.`, invert: `Invert the ${nameOf(a.obj)} gently${n} to mix.`, swirl: `Swirl the ${nameOf(a.obj)}${n}.`, flick: `Flick the ${nameOf(a.obj)}${n} to mix.` }[how] || `Mix the ${nameOf(a.obj)}.`);
        break;
      }
      case 'fit': {
        const box = nameOf(idOf(a.into)), kind = P[a.obj]?.sealer?.kind;
        if (P[a.obj]?.stretches) say(rec.t0, a.off ? `Pull the ${nameOf(a.obj)} off the ${box}.` : `Stretch the ${nameOf(a.obj)} over the mouth of the ${box}.`);
        else if (!kind) say(rec.t0, a.off ? `Take the ${nameOf(a.obj)} out of the ${box}.` : `Push the ${nameOf(a.obj)} into the ${box}.`);
        else say(rec.t0, a.off ? `Peel the ${kind === 'tape' ? 'tape' : 'film'} off the ${box}.` : kind === 'tape' ? `Tape over the mouth of the ${box}.` : `Stretch film over the mouth of the ${box}.`);
        break;
      }
      case 'label': {
        const text = (B.state ? B.state(rec.t1)?.[a.on]?.label : null) || a.text;
        say(rec.t0, `Label the ${nameOf(a.on)} "${text}".`);
        break;
      }
      case 'discard': say(rec.t0, `Throw away the ${nameOf(a.obj)}.`); break;
      case 'lid': say(rec.t0, `${a.open === false ? 'Close' : 'Open'} the ${nameOf(a.obj)}.`); break;
      case 'stir': say(rec.t0, `Stir the ${nameOf(a.obj)}.`); break;
      case 'dip': say(rec.t0, `Dip the ${nameOf(a.obj)}.`); break;
      default: break;
    }
    return out;
  };
  const mashedBy = new Map();
  const textAt = (path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), T);
  /** A read act on a balance a move's sample rests on, next in its step: it says the reading. */
  const readAfter = (rec) => { const list = steps.find((l) => l.includes(rec)), j = list.indexOf(rec); return list.slice(j + 1).some((x) => x.verb === 'read' && P[x.act.obj]?.reads); };
  /* A balance whose reading a move changed: what it reads once the move ends. */
  const scales = Object.keys(P).filter((k) => P[k].state && 'load' in P[k].state);
  const reading = (t0, t1) => {
    if (!scales.length || !B.state) return null;
    const S0 = B.state(t0), S1 = B.state(t1 + 1e-6);
    for (const k of scales) {
      const net = (st) => (st.load || 0) - (st.tare || 0), d = P[k].d ?? 0.1, dp = d < 0.1 ? 2 : 1;
      if (Math.abs(net(S1[k]) - net(S0[k])) >= d / 2) return `The ${nameOf(k, { short: true })} reads ${net(S1[k]).toFixed(dp)} g.`;
    }
    return null;
  };

  const cues = steps.map((recs, i) => {
    const out = [];
    for (let k = 0; k < recs.length; k++) {
      const rec = recs[k], merged = [rec];
      // a prop moved several times in a row is one beat, told by where it ends up
      while (rec.verb === 'move' && recs[k + 1] && recs[k + 1].verb === 'move' && recs[k + 1].act.obj === rec.act.obj) merged.push(recs[++k]);
      out.push(...actCues(rec, i, merged));
    }
    return out;
  });

  /* Rule products: when each rule's progress crosses begins, visible and done, as a cue in the step
     that holds that moment. */
  const samples = [];
  const N = 240;
  for (let k = 0; k <= N; k++) { const t = (end * k) / N; samples.push([t, B.contents(t)]); }
  const crossing = (f, thr) => {
    let prev = null;
    for (const [t, C] of samples) {
      if (f(C) >= thr) {
        if (!prev) return t;
        let a = prev, b = t;
        for (let j = 0; j < 16; j++) { const m = (a + b) / 2; if (f(B.contents(m)) >= thr) b = m; else a = m; }
        return b;
      }
      prev = t;
    }
    return null;
  };
  const ratio = (num, den) => (den > 1e-9 ? num / den : 0);
  const sum = (c, keys) => keys.reduce((s, k) => s + (c[k] || 0), 0);
  const tracks = [];   // { rule, f(C), vars() }
  for (const id of Object.keys(P)) {
    const p = P[id];
    if (p.becomes) {
      const host = B.recs.find((x) => x.verb === 'move' && x.act.obj === id && isBox(idOf(x.act.to)))?.act.to;
      if (!host) continue;
      const h = idOf(host), keys = Object.keys(p.becomes), total = sum(p.becomes, keys);
      const products = list(keys.map((k) => subName(k).replace(new RegExp(`^${nameOf(id)} `, 'i'), '')));
      tracks.push({ rule: 'mash', f: (C) => ratio(sum(C[h] || {}, keys), total), vars: () => ({ prop: nameOf(id), products }) });
    }
  }
  for (const id of Object.keys(P).filter(isBox)) {
    const lysed = (C) => {
      const c = C[id] || {};
      let whole = 0, broken = 0;
      for (const [k, v] of Object.entries(c)) { const s = substance(k); if (s.lyses) { whole += v; broken += c[s.lyses] || 0; } }
      return ratio(broken, whole + broken);
    };
    tracks.push({ rule: 'lysis', f: lysed, vars: () => ({}) });
    const fibres = (C) => { const c = C[id] || {}; return ratio(c['dna-fibres'] || 0, (c['dna-fibres'] || 0) + (c.dna || 0)); };
    tracks.push({
      rule: 'precipitate', f: fibres,
      vars: () => { const L = layers(contentsAt(id, end)); return { top: L.length ? layerName(L[L.length - 1], id) : 'alcohol', below: L.length > 1 ? layerName(L[L.length - 2], id) : 'liquid' }; },
    });
  }
  /* Rules tracked by their own progress (catalase, osmosis), one track per container they run in,
     their words named from the rule's inputs there: the catalase source, the tissue and its samples. */
  const kind = (id) => lower(catalog.find((x) => x.key === defs[id]?.prop)?.name || id);
  const heldIn = (box) => [...new Set(B.recs.filter((x) => x.verb === 'move' && idOf(x.act.to) === box && (P[x.act.obj]?.tissue || P[x.act.obj]?.egg)).map((x) => x.act.obj))];
  /* An egg's swell caption belongs to a stay, since one beaker may hold it in vinegar and then in water:
     which way its mass goes from going in to coming out, and how far along that is. */
  const swells = (o) => {
    for (const id of heldIn(o.box).filter((k) => P[k].egg)) {
      const mv = B.recs.filter((x) => x.verb === 'move' && x.act.obj === id).sort((a, b) => a.t0 - b.t0), of = (t) => B.state(t)[id];
      mv.forEach((m, i) => {
        if (idOf(m.act.to) !== o.box) return;
        const out = mv[i + 1]?.t0 ?? end, a = of(m.t1), b = of(out), r = b.mass / a.mass - 1;
        if (a.shell > 0.1) return;   // still losing its shell: the shell rule's captions
        const way = r > 0.03 ? 'gain' : r < -0.03 ? 'lose' : 'hold';
        tracks.push({
          rule: 'swell', on: m.t1, variant: way, at: way === 'lose' ? 0.88 : 0.3,   // apart, so a swelling and a shrinking egg in one wait are both told
          g: (t) => (t < m.t1 || t > out ? 0 : way === 'hold' ? (t - m.t1) / (out - m.t1) : (of(t).mass - a.mass) / (b.mass - a.mass)),
          vars: () => ({ way, solution: mainLiquid(contentsAt(o.box, out)) || 'the liquid' }),
        });
      });
    }
  };
  for (const o of B.rules ? B.rules(end) : []) {
    if (!RULE_CAPTIONS[o.rule]?.byProgress) continue;
    if (o.rule === 'fizz' && B.rules(end).some((x) => x.rule === 'shell' && x.box === o.box)) continue;   // the shell's own captions tell that gas
    const box = o.box, mine = (t) => B.rules(t).find((x) => x.rule === o.rule && x.box === box);
    if (o.rule === 'swell') { swells(o); continue; }
    const egg = o.rule === 'shell' ? heldIn(box).find((k) => P[k].egg) : null, spare = !!egg && B.state(end)[egg].shell > 0.1;
    const pace = 'enzyme' in o ? paceOf(mine(Math.min(end, o.on + 1e-3))?.enzyme) : spare ? 'spare' : '';
    tracks.push({
      rule: o.rule, g: (t) => { const f = RULE_CAPTIONS[o.rule].track, m = mine(t); return !m ? 0 : f ? f(contentsAt(box, t)) : m.k; }, on: o.on, variant: pace, inert: pace === 'dead',
      vars: () => {
        if (egg) return { spare };
        const c = contentsAt(box, end), held = heldIn(box), T_ = held.length && P[held[0]].tissue ? P[held[0]].tissue : TISSUES.potato;
        const source = Object.keys(c).find((k) => c[k] > 0 && enzymesOf(k).some((e) => e.kind === (o.rule === 'ferment' ? 'fermentation' : 'catalase')));
        return {
          pace, source: source ? subName(source) : 'enzyme source', box: nameOf(box, { short: true }),
          tissue: T_.name, samples: held.length ? `${kind(held[0])}s` : 'samples',
          solution: mainLiquid(c) || 'the solution', dir: waterPotential(c) > T_.psiS + T_.psiP ? 'gain' : 'lose',
        };
      },
    });
  }
  const crossingT = (g, thr) => {
    let prev = null;
    for (const [t] of samples) {
      if (g(t) >= thr) {
        if (prev == null) return t;
        let a = prev, b = t;
        for (let j = 0; j < 16; j++) { const m = (a + b) / 2; if (g(m) >= thr) b = m; else a = m; }
        return b;
      }
      prev = t;
    }
    return null;
  };
  const fired = new Set();
  for (const tr of tracks) {
    const R = RULE_CAPTIONS[tr.rule];
    if (!R) continue;
    for (const moment of ['inert', 'begins', 'visible', 'done']) {
      const key = `${tr.rule}:${moment}${tr.variant ? `:${tr.variant}` : ''}`;
      if (!R[moment] || fired.has(key) || (moment === 'inert') !== !!tr.inert) continue;
      const thr = moment === 'visible' ? tr.at ?? R.visibleAt ?? AT.visible : AT[moment];
      const t = moment === 'inert' ? tr.on : tr.g ? crossingT(tr.g, thr) : crossing(tr.f, thr);
      if (t == null) continue;
      const i = B.spans.findIndex(([a, b]) => t >= a && t < b);
      if (i < 0) continue;
      fired.add(key);
      cues[i].push({ t, text: R[moment](tr.vars()), aside: true });
    }
  }

  /* Place: every primary cue at its time; an aside where it can be read before the next primary. */
  const placed = cues.map((list_, i) => {
    const [s0, s1] = B.spans[i];
    const primary = list_.filter((c) => !c.aside).sort((a, b) => a.t - b.t);
    const asides = list_.filter((c) => c.aside).sort((a, b) => a.t - b.t);
    let out = primary.slice();
    for (const c of asides) {
      out.sort((a, b) => a.t - b.t);
      const before = out.filter((x) => x.t <= c.t).pop();
      const t = before ? Math.max(c.t, before.t + Math.min(hold(before.text), GLANCE)) : c.t;
      const next = out.find((x) => x.t > c.t);
      if (t + GLANCE > (next ? next.t : s1)) continue;
      out.push({ ...c, t });
    }
    out.sort((a, b) => a.t - b.t);
    return out.map((c) => [Math.max(s0, c.t), c.text]);
  });
  B.pose(now());

  const product = spec.props.find((d) => d.of);
  const complete = product ? `Done: you collected the ${nameOf(product.id)}.` : 'Lab complete.';
  return { steps: placed, complete };
}
