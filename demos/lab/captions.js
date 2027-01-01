/* Default captions: what a spec's steps say when nobody wrote their words. Every word comes from
 * the spec's own data: verbs and their stages, prop names (the lab's text.js objects, else the
 * catalog's), substance names, amounts read from the acts, and what the rules make. A lab's
 * authored captions override these (lab/spec.js's caption order); a caption editor starts here.
 *
 *   const G = defaultCaptions({ spec, B, T, catalog });   // B: buildBench's bench
 *   G.steps[i]      [[t, text], ...] for step i, in clock order (cueAt reads it)
 *   G.complete      the complete card's caption
 *
 * What an act says is its verb's caption hook (lab/acts/). This file adds the names, what the rules
 * do, and the timing.
 * One cue per beat. An act's own cue is primary; a rule's, or an aside (what a filter holds back,
 * a layer floating), is placed only where it can be read before the next primary cue.
 *
 * RULE_CAPTIONS is keyed by rules.js's rule names; each takes the moments of its progress it has
 * something to say about: begins, visible (at its own threshold), done. One with `byProgress` is
 * tracked by its own progress in each container (B.rules) rather than by what it makes there. An
 * enzyme rule's words also say how temperature set its pace (B.rules' enzyme: cold, warm, past its
 * optimum, partly or wholly denatured), each pace said once, and `inert` speaks at its onset where
 * heat has already killed the enzyme, since then its progress never moves.
 * No THREE here. */
import { substance, layers, liquidML, waterPotential, TISSUES, CO2_SAT } from './substances.js';
import { enzymesOf } from './enzymes.js';
import { ACTS } from './acts/index.js';
import { isBox as holds } from './acts/shared.js';
import { idOf, cap, lower, subName } from './acts/words.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const list = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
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
    // most of the first gas stays in solution; bubbles rise more as the liquid fills with it
    byProgress: true,
    track: (c) => ratioOf(c.co2 || 0, CO2_SAT * liquidML(c)),
    inert: ({ source }) => `No bubbles: heat killed the yeast in the ${source}.`,
    begins: ({ source }) => `The ${source} starts on the sugar. Most of its first carbon dioxide stays dissolved.`,
    visibleAt: 0.4,
    visible: () => 'The liquid fills with carbon dioxide, and more and more of it leaves as bubbles.',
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

/** A prop's name when no text gives it one: its catalog name, numbered among the spec's props of
 *  that kind when there are several ('Potato core 2'). */
export function catalogName(spec, catalog, id) {
  const d = spec.props.find((x) => x.id === id);
  if (!d) return id;
  const name = (catalog.find((c) => c.key === d.prop)?.name || id).replace(/ \d+ mL$/, '');
  const kin = spec.props.filter((x) => x.prop === d.prop);
  return kin.length > 1 ? `${name} ${kin.indexOf(d) + 1}` : name;
}

export function defaultCaptions({ spec, B, T = {}, catalog = [], now = () => 0 }) {
  const defs = Object.fromEntries(spec.props.map((d) => [d.id, d]));
  const P = B.props;
  const isBox = (id) => holds(P[id]);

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

  const attachedTo = (host, t) => B.recs.filter((x) => x.verb === 'attach' && idOf(x.act.to) === host && x.t0 <= t).map((x) => x.act.obj);
  const contentsAt = (id, t) => B.contents(t)[id] || {};
  const mainLiquid = (c) => {
    const liq = Object.entries(c).filter(([k, v]) => v > 1e-6 && substance(k).phase === 'liquid');
    const solid = Object.entries(c).some(([k, v]) => v > 1e-6 && substance(k).phase === 'solid');
    return liq.length === 1 && !solid ? subName(liq[0][0]) : null;
  };
  const filtered = (id) => B.recs.some((x) => x.verb === 'transfer' && idOf(x.act.into) === id && P[idOf(x.act.from)]?.holds);
  const layerName = (L, id) => (L.blend !== 'aqueous' ? L.blend : filtered(id) ? 'filtrate' : Object.keys(L.subs).length === 1 ? subName(Object.keys(L.subs)[0]) : 'liquid');

  /* What a verb's caption hook gets beside its record. mem is a verb's own memory, for this one call:
     the captions of a bench can be written twice. */
  const mem = {};
  const shared = {
    spec, T, bench: B, props: P, places: new Map(), nameOf, the, contentsAt, mainLiquid, layerName, attachedTo,
    defOf: (id) => defs[id],
    groupOf: (id) => catalog.find((x) => x.key === defs[id]?.prop)?.group,
    own: (verb) => (mem[verb] ??= {}),
  };

  const cues = steps.map((recs, i) => {
    const out = [];
    for (let k = 0; k < recs.length; k++) {
      const rec = recs[k], run = [rec];
      // a prop moved several times in a row is one beat, told by where it ends up
      while (rec.verb === 'move' && recs[k + 1] && recs[k + 1].verb === 'move' && recs[k + 1].act.obj === rec.act.obj) run.push(recs[++k]);
      const say = (t, text, aside = false) => out.push({ t, text, aside });
      ACTS[rec.verb].caption?.(rec, { ...shared, say, step: i, run, after: recs.slice(k + 1) });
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
