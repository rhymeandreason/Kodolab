/* A generated lab's bench replayed in node, with no browser and no THREE: the same contents ledger,
 * rules reactor (lab/rules.js), real clock and balance put-backs (lab/ledger.js) lab/spec.js runs,
 * on the generated spec and lab/gen/library.json, so behaviour faults reach the validator (and
 * gen-lab.js's one retry) instead of the student. tools/check-lab-spec.js runs it after schema.js
 * check() finds no errors.
 *
 *   replay(spec, text, lib, { inspect })   → [{ level, where, msg }]; inspect({ at, acts, end, setup, rx,
 *                             boxes, init, isBox, temp, light, state, mixedAt }), if given, sees the replayed bench: at(t, id) a
 *                             container's contents, setup(t) the table's setup columns (of) as
 *                             { row: { column: value } }, rx the rules reactor (lab/gen/score.js reads it),
 *                             pHReads [{ box, t }] where a meter, a strip or a setup column read a pH,
 *                             temp(id, t) and light(id, t) lab/thermal.js's, state(id, t) what a continuous
 *                             rule sets on a container (froth), mixedAt(id, t) a container's mixed state.
 *                             balloon(id, t) the { mL, g } of gas a balloon has caught, as spec.js has it.
 *                             The result's .bench (not enumerable): { at, mixedAt, acts, end, occurrences() }
 *
 * What it catches: a lapse that stands for 0 s (no rule running where it waits, no secs); a rule
 * running where nothing shows it (catalase foam in a beaker); more bores than a tissue has sites; a
 * cut that cannot shorten its core; a read of an empty pan; a record whose row is not what the last
 * read measured; numbers typed in the text the runtime owns or that disagree with the spec (a
 * balance's resolution, a mass, a wait, a volume); text about temperature where no rule reads it (an
 * enzyme rule at work reads it, lab/enzymes.js); a
 * heat source something stands on, or a lamp a light rule needs, never switched on; and a
 * rule the spec declared that never runs; a setup column a row cannot fill, or reading the same in
 * every row; a recipe with more powder than its water dissolves; lysis in a container nothing mixes;
 * a Benedict's test never heated, or heated too briefly to finish.
 * Declared substances and rules run as spec.js runs them, and
 * weigh acts, scoops past one heaped load and drops past a pipette's bulb are written out as spec.js writes them (ledger.js expand).
 * Pipettes and droppers move liquid in the ledger, and a mix act sets the container's mixed state a
 * rule may wait for, as spec.js's do.
 *
 * The clock is not the page's: every act lasts 2 s here, since only order and real time matter to
 * these checks. Positions are modelled only for light, roughly: a prop where layout.js puts it, on
 * what it was moved onto, or at the point it was moved to, so a container near a beam's edge may be
 * lit on one and not the other. A move's host is the prop its point names. */
import { reactor, rulesFor, coveredBy, RULES, caught, soaks } from '../rules.js';
import { stuck, scoopOf, liquidML, TISSUES, declare, amountOf, substance, SOLUTES, readPH } from '../substances.js';
import { holderAt } from '../measure.js';
import { realClock, putBack, withWeighing, expand, DROP_ML, MIXING, unmixed } from '../ledger.js';
import { waitSecs } from '../days.js';
import { thermal, setting, standIn, stateAt, lightAt, usable, isLit, beamWorld, HEAT_CLIPS, LIGHT_CLIPS, runOf, tauOf, BOIL_C, HEATED_C, ROOM_C } from '../thermal.js';
import { benchItems, layout, withClocks } from '../layout.js';
import { CHECKS } from '../acts/checks.js';
import { normalized } from './schema.js';

const ACT = 2;   // clock seconds an act takes here
const idOf = (ref) => (typeof ref === 'string' ? ref : ref && typeof ref.at === 'string' ? ref.at : null)?.split('.')[0];
const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
const clamp = (x) => Math.min(1, Math.max(0, x));
const round = (x, dp = 1) => Math.round(x * 10 ** dp) / 10 ** dp;

export function replay(spec, text, lib, { inspect = null } = {}) {
  const out = [];
  spec = withWeighing(normalized(spec), (d) => { const p = lib.props[d.prop]; return !p ? null : p.caps.includes('scoops') ? 'scoop' : p.caps.includes('weighs') ? 'balance' : /weigh boat/i.test(p.name) ? 'boat' : null; });
  const err = (where, msg) => out.push({ level: 'error', where, msg });
  const warn = (where, msg) => out.push({ level: 'warn', where, msg });
  const T = isObj(text) ? text : {};
  declare(spec.substances);
  const rules = rulesFor(spec);
  (Array.isArray(spec.substances) ? spec.substances : []).forEach((d, i) => {   // a recipe past what its water dissolves (substances.js mixed)
    if (!isObj(d) || !Array.isArray(d.recipe)) return;
    for (const { solute, g } of (() => { try { return substance(d.id).over || []; } catch { return []; } })()) {
      const put = d.recipe.filter((r) => isObj(r) && r.g > 0 && (r.of === solute || lib.substances[r.of]?.dissolves === solute)).reduce((a, r) => a + r.g, 0);
      err(`substances[${i}] (${d.id})`, `${round(put)} g of ${SOLUTES[solute].name} is more than the recipe's water dissolves (${round(put - g)} g at room temperature). Use less, or more water`);
    }
  });

  (Array.isArray(spec.rules) ? spec.rules : []).forEach((r, i) => {   // a declared rule left out (rules.js coveredBy)
    if (!isObj(r) || !r.id) return;
    const k = coveredBy(r), where = `rules[${i}] (${r.id})`;
    if (k) warn(where, `the library's ${k} rule already does ${r.when.join(' with ')}, so this one is left out${r.makes ? ` and ${typeof r.makes === 'string' ? r.makes : Object.keys(r.makes || {}).join(', ')} is never made` : ''}: leave it out of the spec`);
    else if (RULES[r.id]) err(where, `'${r.id}' is a library rule that needs ${RULES[r.id].needs}; give yours another id`);
  });

  /* props */
  const P = {};
  for (const d of spec.props || []) P[d.id] = { d, info: d.prop === 'bench' ? { caps: [], anchors: [] } : lib.props[d.prop] || { caps: [], anchors: [] } };
  const info = (id) => (P[id] ? P[id].info : null);
  const isBox = (id) => !!info(id)?.container;
  const holdsThings = (id) => !!P[id] && (isBox(id) || ['top', 'floor', 'mouth', 'pan'].some((k) => info(id).anchors.includes(k)) || info(id).anchors.some((k) => /^hole\d+$/.test(k)));   // a rack holds what is moved into its holes
  const weighs = (id) => !!info(id)?.caps.includes('weighs');
  const name = (id) => (T.objects?.[id]?.name ? `'${id}' (${String(T.objects[id].name).replace(/<[^>]*>/g, '')})` : `'${id}'`);
  const heldObj = new Map(Object.keys(P).map((id) => [id, { id, tissue: info(id).tissue ? TISSUES.potato : null, becomes: info(id).becomes || null, egg: !!info(id).egg, ...Object.fromEntries(['agar', 'leaf', 'paper', 'sample', 'membrane'].filter((k) => info(id)[k]).map((k) => [k, info(id)[k]])) }]));

  /* acts, with the balance's put-backs inserted, on a clock of ACT s each */
  const home = new Map();
  for (const d of spec.props || []) if (d.at != null) home.set(d.id, d.at);
  const clear = putBack({ weighs, holdsSample: (id) => isBox(id) || !!info(id)?.anchors.includes('floor'), home });
  const powderOf = (id) => Object.keys(P[id]?.d.contents || {}).find((k) => lib.substances[k]?.powder) || info(id)?.powder;
  const expandActs = expand({
    heaped: (tool, jar) => { const cap = info(tool)?.capacity, k = powderOf(jar); return cap && k ? cap * (lib.substances[k].density || 1) : 0; },
    home: (id) => home.get(id) ?? [0, 0, 0],   // positions are not modelled: the bench
    bulb: (id) => (info(id)?.capacity ? { capacity: info(id).capacity, drop: info(id).drop } : null),
    key: 'id',
  });
  const acts = [], byId = {};
  let clock = 0;
  for (const s of spec.steps || []) {
    let prev = null;
    for (const a of clear(expandActs((s.acts || []).map((x) => ({ ...(x.args || {}), verb: x.verb, id: x.id }))))) {
      const w = a.with && byId[a.with];
      const t0 = w ? w.t0 : prev ? prev.t1 : clock, r = { ...a, step: s.id, t0, t1: w ? w.t1 : t0 + ACT, inserted: a.id == null };
      acts.push(r);
      if (a.id) byId[a.id] = r;
      prev = r;
      clock = Math.max(clock, r.t1);
    }
  }

  /* where each prop rests: its placing, then each move (or a bore's core set down) */
  const placedOn = (d) => { const h = d.in || (d.seat ? d.seat.split('.')[0] : idOf(d.at)); return h && P[h] && h !== d.id ? h : null; };
  const moves = new Map(Object.keys(P).map((id) => [id, []]));   // id → [{ t1, on }]
  for (const a of acts) {
    if (a.verb === 'move' && P[a.obj]) moves.get(a.obj).push({ t0: a.t0, t1: a.t1, on: holdsThings(idOf(a.to)) && idOf(a.to) !== a.obj ? idOf(a.to) : null, to: a.to });
    if (a.verb === 'bore' && P[a.core]) moves.get(a.core).push({ t0: a.t0, t1: a.t1, on: holdsThings(idOf(a.to)) ? idOf(a.to) : null });
  }
  const supportAt = (id, t) => { const m = (moves.get(id) || []).filter((x) => x.t1 <= t).pop(); return m ? m.on : P[id] ? placedOn(P[id].d) : null; };
  const restsOn = (id, host, t) => { for (let s = supportAt(id, t), n = 0; s && n < 32; s = supportAt(s, t), n++) if (s === host) return true; return false; };
  const holds = (box, id, t) => { const m = (moves.get(id) || []).filter((x) => x.t1 <= t).pop(); return (m ? m.on : P[id] ? placedOn(P[id].d) : null) === box; };

  /* the contents ledger and the rules, as spec.js runs them */
  const boxes = Object.keys(P).filter(isBox);
  const init = new Map(boxes.map((id) => {
    const c = P[id].d.contents;
    return [id, c && Object.keys(c).length ? { ...c } : info(id).powder ? { [info(id).powder]: info(id).capacity || 100 } : { ...info(id).contents }];
  }));
  const flows = [], lapses = [];
  const base = (t) => {
    const C = new Map([...init].map(([b, c]) => [b, { ...c }]));
    for (const f of flows) {
      const k = f.k(t);
      if (!(k > 0)) continue;
      for (const [s, v] of Object.entries(f.moves)) {
        if (f.from) C.get(f.from)[s] = (C.get(f.from)[s] || 0) - v * k;
        if (f.into) C.get(f.into)[s] = (C.get(f.into)[s] || 0) + v * k;
      }
    }
    return C;
  };
  const real = realClock((t) => t, lapses);
  const clockAt = (r) => { if (r <= 0) return 0; let lo = 0, hi = 1; while (real(hi) < r && hi < 1e9) hi *= 2; for (let k = 0; k < 60; k++) { const m = (lo + hi) / 2; if (real(m) < r) lo = m; else hi = m; } return hi; };
  const plays = acts.filter((a) => a.verb === 'play' && isBox(a.obj) && a.clip);
  /* heat and light, as spec.js runs them (lab/thermal.js). Positions are rough here: each prop where
     the layout puts it, or on what it was moved onto, or at the point it was moved to */
  const heatsOf = (id) => info(id)?.heats || null, beamOf = (id) => info(id)?.beam || null;
  const optsOf = (id) => (isObj(P[id]?.d.opts) ? P[id].d.opts : {});
  const clipsOf = (id) => (heatsOf(id) ? HEAT_CLIPS : beamOf(id) ? LIGHT_CLIPS : null);
  const bornOf = (id) => { const h = heatsOf(id), o = optsOf(id); return h ? { on: o.on != null ? (o.on ? 1 : 0) : h.on, setpoint: Number.isFinite(parseFloat(o.setpoint)) ? parseFloat(o.setpoint) : h.setpoint } : { on: o.on ? 1 : 0 }; };
  const clipOf = (id, a) => (a.verb === 'run' ? runOf(info(id).caps, a) : a.verb === 'play' ? { clip: a.clip } : null);
  const ownAt = (id, t) => stateAt(bornOf(id), acts.filter((a) => a.obj === id && clipsOf(id)?.[clipOf(id, a)?.clip]).map((a) => { const r = clipOf(id, a); return { clip: clipsOf(id)[r.clip], t0: a.t0, t1: a.t1, opts: r.opts || {} }; }), t);
  const sources = Object.keys(P).filter(heatsOf), lamps = Object.keys(P).filter(beamOf);
  const TH = thermal({
    env: (box, t) => { for (let s = supportAt(box, t), n = 0; s && n < 32; s = supportAt(s, t), n++) if (heatsOf(s)) return standIn(heatsOf(s), ownAt(s, t), s); return null; },
    heater: (id) => (heatsOf(id) ? { heats: heatsOf(id), state: (t) => ownAt(id, t) } : null),
    volume: (box, t) => liquidML(base(t).get(box) || {}),
    inflows: (box) => flows.filter((f) => f.into === box).map((f) => ({ from: f.from, start: f.start, end: f.end, mL: liquidML(f.moves) })),
    edges: () => acts.flatMap((a) => [a.t0, a.t1]),
    own: (id, t) => { if (!heatsOf(id)) return null; const st = setting(heatsOf(id), ownAt(id, t)); return st ? Math.min(BOIL_C, st.target) : ROOM_C; },
    real: (t) => real(t), clockAt: (r) => clockAt(r), version: () => `${flows.length}:${lapses.length}`,
  });
  const laid = lamps.length ? (() => {
    const sp = withClocks({ ...spec, layout: { at: {}, ...(isObj(spec.layout) ? spec.layout : {}) } });
    const items = benchItems(sp, { footprint: (d) => { const b = (d.prop === 'bench' ? null : lib.props[d.prop])?.box; return b ? [b[0], b[2], b[3], b[5]] : null; }, holds: (d) => !!lib.props[d.prop]?.container });
    return layout(items);
  })() : {};
  const boxOf = (id) => info(id)?.box || [0, 0, 0, 0, 0, 0];
  const RAD = Math.PI / 180;
  const posAt = (id, t, n = 0) => {   // a prop's origin at rest at t, bench space
    if (n > 16 || !P[id]) return [0, 0, 0];
    const d = P[id].d, m = (moves.get(id) || []).filter((x) => x.t1 <= t).pop();
    const on = m ? m.on : placedOn(d);
    if (on) { const h = posAt(on, t, n + 1); return [h[0], h[1] + (isBox(on) ? 0.5 : boxOf(on)[4]), h[2]]; }
    if (m) return pointAt(m.to, t, n + 1);
    if (laid[id]) return [laid[id][0], 0, laid[id][1]];
    return Array.isArray(d.at) ? d.at.slice() : [0, 0, 0];
  };
  const pointAt = (ref, t, n) => {
    if (Array.isArray(ref)) return ref.slice();
    const r = typeof ref === 'string' ? ref : isObj(ref) && typeof ref.at === 'string' ? ref.at : null;
    if (!r) return [0, 0, 0];
    const [id, anchor] = r.split('.'), o = posAt(id, t, n + 1), b = beamOf(id), add = isObj(ref) && Array.isArray(ref.add) ? ref.add : [0, 0, 0];
    const local = b && anchor === 'spot' ? beamWorld({ ...b, head: b.spot }, o, (P[id].d.ry || 0) * RAD).head : o;
    return [local[0] + add[0], local[1] + add[1], local[2] + add[2]];
  };
  const lightOf = (box, t, used = false) => {
    const at0 = acts.filter((a) => a.t1 <= t).reduce((m, a) => Math.max(m, a.t1), 0), o = posAt(box, at0), b = boxOf(box);
    const c = [o[0] + (b[0] + b[3]) / 2, o[1] + (b[1] + b[4]) / 2, o[2] + (b[2] + b[5]) / 2];
    return lamps.reduce((a, L) => a + lightAt({ ...beamWorld(beamOf(L), posAt(L, at0), (P[L].d.ry || 0) * RAD), on: ownAt(L, t).on }, c) * (used ? usable(optsOf(L).filter) : 1), 0);
  };
  const spinAt = (box, t) => {   // x g at t, by the centrifuge it stands in
    for (let s = supportAt(box, t), n = 0; s && n < 32; s = supportAt(s, t), n++) if (info(s)?.caps.includes('spins')) {
      const r = clipOf(s, acts.filter((a) => a.obj === s && a.t1 <= t && /^(spin|stop)$/.test(clipOf(s, a)?.clip || '')).pop() || {}), g = r?.clip === 'spin' ? r.opts?.g ?? 600 : 0;
      return g;
    }
    return 0;
  };
  const condOf = { temp: (box, t) => TH.tempAt(box, t), heated: (box, t) => TH.tempAt(box, t) >= HEATED_C, light: (box, t) => lightOf(box, t, true), g: spinAt, lit: (box, t) => isLit(lightOf(box, t)) };
  const benchHas = (k) => k === 'g' || (k === 'temp' || k === 'heated' ? sources.length > 0 : lamps.length > 0);
  const mixes = acts.filter((a) => a.verb === 'mix' && isBox(a.obj));
  const lin = (a, t0, t1) => (t) => clamp((t - t0) / (t1 - t0));
  /* mixed, as spec.js sets it: unset where no mix act works the container; from 0, under way as a mix
     picks it up and worked to 1 across its strokes (the middle of its act here), and unmixed in
     proportion by liquid arriving */
  const mixedAt = (box, t) => {
    if (!mixes.some((a) => a.obj === box)) return undefined;
    const evs = [
      ...mixes.filter((a) => a.obj === box).map((a) => ({ t0: a.t0, at: (tt, m) => Math.max(m, MIXING + (1 - MIXING) * lin(a, a.t0 + 0.25 * ACT, a.t0 + 0.75 * ACT)(tt)) })),
      ...flows.filter((f) => f.into === box).map((f) => ({ t0: f.start, at: (tt, m) => unmixed(m, liquidML(base(f.start).get(box) || {}), liquidML(f.moves), f.k(tt)) })),
    ].sort((x, y) => x.t0 - y.t0);
    let m = 0;
    for (const e of evs) if (t >= e.t0) m = e.at(t, m);
    return m;
  };
  const staysOf = (id) => {   // each container a prop has been in
    const prop = heldObj.get(id), tissue = prop.tissue, list = moves.get(id);
    const L = list.slice().sort((a, b) => a.t0 - b.t0);
    const from = placedOn(P[id].d);
    return [...(from && isBox(from) ? [{ id, prop, tissue, box: from, t0: 0, t1: L[0]?.t0 ?? null }] : []), ...L.flatMap((m, i) => (m.on && isBox(m.on) ? [{ id, prop, tissue, box: m.on, t0: m.t1, t1: L[i + 1]?.t0 ?? null }] : []))];
  };
  const rx = reactor({
    rules, boxes, base, flows, real, clockAt,
    version: () => `${flows.length}:${lapses.length}`,
    temp: (box, t) => TH.tempAt(box, t), breaks: () => acts.flatMap((a) => [a.t0, a.t1]),
    triggers: (box) => [
      ...flows.filter((f) => f.into === box).map((f) => ({ on: 'pour-in', t0: f.start, t1: f.end, u: f.k })),
      ...plays.filter((a) => a.obj === box).map((a) => ({ on: a.clip, t0: a.t0, t1: a.t1, u: lin(a, a.t0, a.t1) })),
      ...mixes.filter((a) => a.obj === box && (a.how ?? 'shake') === 'shake').map((a) => ({ on: 'shake', t0: a.t0, t1: a.t1, u: lin(a, a.t0 + 0.25 * ACT, a.t0 + 0.75 * ACT) })),
    ],
    moments: (box) => [...[...moves.values()].flat().filter((m) => m.on === box).map((m) => m.t1), ...mixes.filter((a) => a.obj === box).map((a) => a.t0)],
    held: (box, t) => Object.keys(P).filter((id) => holds(box, id, t)).map((id) => heldObj.get(id)),
    stays: () => [...moves.keys()].filter((id) => soaks(heldObj.get(id)) || heldObj.get(id).becomes).flatMap(staysOf),
    membranes: () => boxes.filter((id) => info(id).membrane).flatMap((id) => staysOf(id).map((s) => ({ bag: id, bath: s.box, t0: s.t0, t1: s.t1 }))),
    cond: (box, name, t) => (name === 'mixed' ? mixedAt(box, t) : condOf[name] && benchHas(name) ? condOf[name](box, t) : undefined),
    edges: (box, rule, lim) => [
      ...acts.flatMap((a) => [a.t0, a.t1]),
      ...Object.entries(rule.conditions || {}).flatMap(([name, test]) => (sources.length && (name === 'temp' || name === 'heated') && test.range ? [test.range.min, test.range.max].filter(Number.isFinite).flatMap((c) => TH.crossings(box, c, lim)) : [])),
    ],
  });
  const flow = (a, from, into, moves) => {
    const start = a.t0 + 0.4 * ACT, end = a.t0 + 0.8 * ACT;
    flows.push({ from, into, moves, start, end, rec: a, k: (t) => clamp((t - start) / (end - start)) });
  };
  const at = (t, id) => rx.contentsAt(t).get(id) || {};
  /* What a pH instrument is in at t, as spec.js has it: the container last moved (or placed) to a meter's
     electrode, or what a strip was last dipped or put in, and when. */
  const testsPH = (id) => !!info(id)?.caps.includes('tests-pH'), isStrip = (id) => !!info(id)?.caps.includes('tests-glucose'), isMeter = (id) => testsPH(id) && info(id).anchors.includes('under');
  const wetIn = (id, t) => {
    if (isMeter(id)) {
      const b = boxes.find((q) => { const m = moves.get(q).filter((x) => x.t1 <= t).pop(); return idOf(m ? m.to : P[q].d.at) === id; });
      return b ? { box: b, t } : null;
    }
    const a = acts.filter((x) => x.obj === id && x.t1 <= t && (x.verb === 'dip' ? isBox(idOf(x.at)) : x.verb === 'move' && isBox(idOf(x.to)))).pop();
    return a ? { box: idOf(a.verb === 'dip' ? a.at : a.to), t: a.verb === 'dip' ? (a.t0 + a.t1) / 2 : a.t1 } : null;
  };
  const pHReads = [];

  /* balloons: the fit act that put one where it is at t, and what it has caught there */
  const isBalloon = (id) => !!info(id)?.caps.includes('balloon');
  const balloonOn = (id, t) => (isBalloon(id) ? acts.filter((x) => x.verb === 'fit' && x.obj === id && x.t1 <= t).pop() : null);
  const balloon = (id, t) => { const f = balloonOn(id, t); return f && !f.off ? caught(rx.occurrences(), f.into, f.t1, t) : { mL: 0, g: 0 }; };

  /* walk the acts in order: flows, lapses, bores and cuts, readings and records */
  const sites = new Map(), length = new Map();   // tissue → bores so far; core → cm
  let lastRead = null;
  const waits = [];   // { a, boxes, L }
  for (const a of acts) {
    const where = a.id ? `${a.step}.${a.id}` : a.step;
    const m = CHECKS[a.verb]?.moves?.(a, { info, isBox });
    if (m) {
      const from = isBox(m.from) ? m.from : null, into = isBox(m.into) ? m.into : null;
      if ('g' in m) { if (from) flow(a, from, into, scoopOf(at(a.t0, from), +m.g || 0)); continue; }
      if (!from && !into) continue;
      if (!from) { flow(a, null, into, { [a.substance || 'water']: +m.mL || 0 }); continue; }
      const c = at(a.t0 + 0.4 * ACT + 1e-6, from), L = liquidML(c), k = m.mL === 'all' ? 1 : L > 0 ? (+m.mL || 0) / L : 0;
      flow(a, from, into, Object.fromEntries(Object.entries(c).filter(([s, v]) => v > 0 && !stuck(s)).map(([s, v]) => [s, v * k])));
    } else if (a.verb === 'lapse') {
      const list = a.obj ? [a.obj] : boxes, rec = { over: [a.t0, a.t1], memo: null, busy: false };
      Object.defineProperty(rec, 'left', { get: () => {
        if (rec.memo != null) return rec.memo;
        if (rec.busy) throw new Error(`the lapse ${a.id} needs its own length to size itself`);
        rec.busy = true;
        try { return (rec.memo = Math.max(0, ...list.map((b) => rx.untilDone(b, a.t0).left))); } finally { rec.busy = false; }
      } });
      Object.defineProperty(rec, 'secs', { get: () => waitSecs(a) ?? rec.left });
      lapses.push(rec);
      waits.push({ a, where, list, L: rec });
    } else if (a.verb === 'bore' && P[a.into]) {
      const n = (sites.get(a.into) || 0) + 1, s = info(a.into).sites;
      sites.set(a.into, n);
      if (s && n === s.length + 1) err(where, `${name(a.into)} gives ${s.length} cores (its bore sites) and this is core ${n}: add another ${P[a.into].d.prop} for the rest, and bore them from it`);
      if (a.core) length.set(a.core, a.depth ?? (s && s.length ? s[Math.min(n, s.length) - 1] : 4));
    } else if (a.verb === 'cut' && length.has(a.into) && typeof a.length === 'number') {
      const L = length.get(a.into);
      if (a.length >= L - 1e-6) warn(where, `cut to ${a.length} cm leaves ${name(a.into)} as it was: it was bored ${round(L)} cm long, and a cut only shortens. Cut it shorter than ${round(L)} cm, or say nothing of its length`);
      else length.set(a.into, a.length);
    } else if (a.verb === 'read' && P[a.obj]) {
      if (weighs(a.obj)) {
        const on = Object.keys(P).filter((id) => id !== a.obj && restsOn(id, a.obj, a.t0));
        if (!on.length) warn(where, `reads an empty pan (0.00 g): move the sample onto ${name(a.obj)} first`);
        lastRead = { id: a.id, what: 'weighed', of: on.filter((id) => !(isBox(id) || info(id).anchors.includes('floor')) || !on.some((q) => supportAt(q, a.t0) === id)), all: on };
      } else if (testsPH(a.obj) || isStrip(a.obj)) {
        const w = wetIn(a.obj, a.t0);
        if (!w) err(where, isMeter(a.obj) ? `reads ${name(a.obj)} with nothing under its electrode: move the container to '${a.obj}.under' first` : `reads ${name(a.obj)} dry: dip it in the container first`);
        else if (testsPH(a.obj) && readPH(at(w.t, w.box)) == null) warn(where, `reads the pH of ${name(w.box)}, which holds no liquid then`);
        if (w && testsPH(a.obj)) pHReads.push(w);
        lastRead = { id: a.id, what: 'tested', of: w ? [w.box] : [], all: w ? [w.box, a.obj, ...Object.keys(P).filter((q) => restsOn(q, w.box, a.t0))] : [] };
      } else {
        const al = acts.filter((x) => x.verb === 'align' && x.obj === a.obj && x.t1 <= a.t0).pop();
        const under = al && balloonOn(al.to, a.t0)?.into;   // a balloon's width may be written for the container it is on
        lastRead = al ? { id: a.id, what: 'measured', of: [al.to], all: under ? [al.to, under] : [al.to] } : { id: a.id, what: 'read', of: null, all: null };
      }
    } else if (a.verb === 'record' && lastRead && lastRead.all && a.obj != null && !lastRead.all.includes(a.obj)) {
      const what = lastRead.of.length ? lastRead.of.map(name).join(', ') : 'nothing';
      err(where, `record puts the last reading in ${name(a.obj)}'s row, but that read (${lastRead.id}) ${lastRead.what} ${what}: ${lastRead.what === 'weighed' ? `move ${a.obj} onto the pan` : lastRead.what === 'tested' ? `test ${a.obj} itself` : `align the ruler to ${a.obj}`} and read it before recording`);
    }
  }

  /* waits that stand for nothing, and rules nothing shows */
  const occ = rx.occurrences();
  for (const { a, where, list, L } of waits) {
    if (waitSecs(a) != null) continue;
    if (!(L.left > 0)) err(where, `this lapse stands for 0 s: ${a.obj ? `nothing is reacting in ${name(a.obj)}` : 'nothing on the bench is reacting'} when it starts, so the wait shows no change. Give secs, the real seconds the protocol waits (1800 = 30 min), or wait where a rule runs`);
  }
  for (const o of occ) {   // lysis: the protocol mixes for about a minute
    if (o.key !== 'lysis' || mixes.some((a) => a.obj === o.box) || plays.some((a) => a.obj === o.box && a.clip === 'squish')) continue;
    warn(`props (${o.box})`, `lysis runs in ${name(o.box)}, which nothing mixes: the protocol mixes for about a minute, so add a mix act on it (invert, once it is closed) and a lapse after`);
  }
  if (waits.length && !occ.length) warn('spec.steps', 'the lab waits, but no reaction rule runs anywhere on this bench: nothing changes while it waits. Check each rule\'s needs against the containers\' contents');
  const states = (id) => info(id)?.state || [];
  for (const o of occ) {
    if (!o.rule.state || o.rule.on) continue;   // a triggered rule (lather) is incidental where nothing shows it
    let set;
    try { set = o.rule.state(1, { box: { contents: at(clock, o.box) } }) || {}; } catch { continue; }
    const keys = Object.keys(set.box || {}).filter((k) => !states(o.box).includes(k));
    if (!o.rule.fx?.length && keys.length && keys.length === Object.keys(set.box || {}).length) {   // none of what it sets shows here
      const can = Object.entries(lib.props).filter(([, p]) => keys.some((k) => (p.state || []).includes(k))).map(([k]) => k).slice(0, 6);
      warn(`props (${o.box})`, `${o.key} runs in ${name(o.box)} (${P[o.box].d.prop}), which shows none of it (${keys.join(', ')}): use ${can.join(', ') || 'a container that shows it'}`);
    }
    if (set.of && !Object.values(P).some((p) => p.d.of === o.box)) warn(`props (${o.box})`, `${o.key} makes something in ${name(o.box)} that no prop shows: add one with of: '${o.box}'`);
  }

  const balloons = Object.keys(P).filter((id) => acts.some((a) => a.verb === 'fit' && a.obj === id && !a.off) && isBalloon(id));
  const mostGas = Math.max(0, ...balloons.flatMap((id) => acts.map((a) => balloon(id, a.t0).mL)), ...balloons.map((id) => balloon(id, clock).mL));
  if (balloons.length && mostGas < 1) warn(`props (${balloons[0]})`, `no balloon on this bench swells: no container gives off gas once its balloon is on. Put what makes the gas together (yeast and a sugar it uses, vinegar and baking soda) just before the fit, then wait (a lapse, secs 3600 for yeast)`);

  /* Benedict's needs heat: where no Benedict's test on the bench is heated, every one reads blue */
  const ends = [0, ...acts.map((a) => a.t1)];
  const carries = (k, prop) => { try { return (substance(k).has || []).includes(prop); } catch { return false; } };
  const liquidOf = (k) => { try { return substance(k).phase === 'liquid'; } catch { return false; } };
  const tested = boxes.filter((b) => ends.some((t) => { const c = Object.entries(at(t, b)).filter(([, v]) => v > 1e-9); return c.some(([k]) => carries(k, 'benedicts')) && c.some(([k]) => liquidOf(k) && !carries(k, 'benedicts')); }));
  if (tested.length && !tested.some((b) => ends.some((t) => TH.tempAt(b, t) >= HEATED_C))) for (const b of tested) warn(`props (${b})`, `the Benedict's test in ${name(b)} is never heated, so it stays blue whatever the sample: stand it in a boiling water bath (opts { setpoint: 100 }, so it starts hot) for about 5 minutes (a lapse, secs 300) before reading it`);
  for (const o of occ) if (o.key === 'benedicts' && o.k(clock) < 0.6) warn(`props (${o.box})`, `the Benedict's test in ${name(o.box)} is heated too briefly to finish (${Math.round(o.k(clock) * 100)}% of its colour): keep it in a boiling water bath for about 5 minutes`);
  /* a procedure that boils tissue needs it in water that boils: a beaker on a hot plate starts at room
     temperature and warms over many minutes, so cores put in at once never see boiling */
  const boils = strings(T).find(([, s]) => /\bboil/i.test(s));
  const tissueIn = (b, t) => Object.keys(P).some((id) => heldObj.get(id).tissue && holds(b, id, t));
  const soakTemps = boils ? boxes.flatMap((b) => ends.filter((t) => tissueIn(b, t)).map((t) => TH.tempAt(b, t))) : [];
  if (soakTemps.length && Math.max(...soakTemps) < BOIL_C - 5) {
    const peak = Math.max(ROOM_C, ...soakTemps), PLATE = 300;
    const mL = Math.max(0, ...boxes.filter((b) => ends.some((t) => tissueIn(b, t))).map((b) => liquidML(at(clock, b))));
    const mins = Math.ceil((tauOf(mL, 'air') * Math.log((PLATE - ROOM_C) / (PLATE - BOIL_C))) / 60);
    warn(boils[0], `says boil, but the tissue never sits in anything past ${Math.round(peak)} °C: water on a hot plate starts at room temperature and heads for the setpoint, so set to 100 it takes hours to get there. Set the plate to ${PLATE} and wait about ${mins} min (a lapse with it on) before the tissue goes in, or stand the beaker in a water bath (opts { on: true, setpoint: 100 }), which starts hot`);
  }
  for (const r of Array.isArray(spec.rules) ? spec.rules : []) if (rules[r?.id] && !occ.some((o) => o.key === r.id)) warn(`rules (${r.id})`, `never runs: no container holds ${(r.when || []).join(' and ')} at once${r.if ? ' with its conditions met' : ''}`);
  /* setup columns (of): what each row was given, read as spec.js reads it (measure.js holderAt) */
  const cols = (isObj(spec.table) && Array.isArray(spec.table.columns) ? spec.table.columns : []).filter((c) => isObj(c) && c.of != null);
  const rowIds = Array.isArray(spec.table?.rows) ? spec.table.rows : [...new Set(acts.filter((a) => a.verb === 'record' && a.obj != null).map((a) => a.obj))];
  const setup = (t) => Object.fromEntries(rowIds.map((row) => [row, Object.fromEntries(cols.flatMap((c) => {
    const h = c.in === 'holder' ? holderAt((moves.get(row) || []).map((m) => ({ ...m, into: isBox(m.on) ? m.on : null })), t) : isBox(row) ? { box: row, at: t } : null;
    return h ? [[c.id, c.of === 'temp' ? TH.tempAt(h.box, h.at) : c.of === 'pH' ? readPH(at(h.at, h.box)) ?? 7 : amountOf(at(h.at, h.box), c.of, c.unit)]] : [];
  }))]));
  const given = setup(clock);
  for (const c of cols) for (const row of rowIds) if (given[row]?.[c.id] == null) warn(`table.columns (${c.id})`, `reads what ${name(row)} ${c.in === 'holder' ? 'was put in, but no move puts it in a container' : 'holds, but it is no container'}: its cell stays empty, and the graph has no x for it`);
  for (const c of cols) if (rowIds.length > 1 && rowIds.every((r) => given[r]?.[c.id] != null) && new Set(rowIds.map((r) => round(given[r][c.id], 6))).size === 1) warn(`table.columns (${c.id})`, `every row reads the same ${c.of} (${round(given[rowIds[0]][c.id], 3)} ${c.unit}): nothing was varied`);
  if (cols.some((c) => c.of === 'pH')) for (const row of rowIds) for (const c of cols.filter((x) => x.of === 'pH')) {
    const h = c.in === 'holder' ? holderAt((moves.get(row) || []).map((m) => ({ ...m, into: isBox(m.on) ? m.on : null })), clock) : isBox(row) ? { box: row, at: clock } : null;
    if (h) pHReads.push({ box: h.box, t: h.at });
  }
  /* a heat source or lamp that something waits on and is never switched on */
  for (const id of [...sources, ...lamps]) {
    const used = heatsOf(id) ? Object.keys(P).some((q) => q !== id && ((moves.get(q) || []).some((m) => m.on === id) || placedOn(P[q].d) === id)) : Object.values(rules).some((r) => r.conditions && ('lit' in r.conditions || 'light' in r.conditions));
    if (used && ![0, ...acts.map((a) => a.t1)].some((t) => ownAt(id, t).on >= 0.5)) warn(`props (${id})`, `${name(id)} is never switched on, so it ${heatsOf(id) ? 'heats' : 'lights'} nothing: run it${heatsOf(id) ? ' (to: the °C)' : ''} before the step that needs it`);
  }
  /* an act on a container in a water bath whose water has not reached its setpoint yet: once a bath */
  const short = new Set();
  for (const a of acts) {
    if (a.verb === 'run' || a.verb === 'lapse') continue;
    for (const id of [a.obj, a.into, a.from].filter((x) => typeof x === 'string' && isBox(x))) {
      for (let s = supportAt(id, a.t1), n = 0; s && n < 32; s = supportAt(s, a.t1), n++) {
        const h = heatsOf(s);
        if (!h) continue;
        const st = ownAt(s, a.t1), T = TH.tempAt(s, a.t1);
        if (h.ramp > 0 && st.on >= 0.5 && Math.abs(T - st.setpoint) > 2 && !short.has(s)) {
          short.add(s);
          warn(`steps.${a.step}.acts (${a.id ?? a.part?.of})`, `${name(id)} is in ${name(s)} while its water is ${round(T, 0)} °C, not yet its ${st.setpoint} °C: a bath's water warms ${h.ramp} °C a minute. Start it hot (its opts { setpoint: ${st.setpoint} }: on as the bench starts, it is preheated), or wait for it before this act (a lapse with secs)`);
        }
        break;
      }
    }
  }
  inspect?.({ balloon, at, acts, end: clock, setup, rx, boxes, init, isBox, mixedAt, pHReads, temp: TH.tempAt, light: lightOf, state: (id, t) => occ.filter((x) => x.box === id && x.rule.state && !x.rule.on && t >= x.on).reduce((st, o) => Object.assign(st, o.rule.state(o.k(t), { box: { ...st, contents: at(t, id) }, input: () => o.input(t) }).box || {}), {}) });
  textNumbers(spec, T, lib, rules, { lapses: waits.map(({ a, L }) => ({ id: a.id, secs: L.secs })), at, boxes, end: clock, ran: occ.map((o) => o.rule), enzymic: occ.some((o) => o.rule.enzyme), heatTested: tested.length > 0 || occ.some((o) => !o.rule.declared && Object.keys(o.rule.conditions || {}).some((k) => /temp|heated/i.test(k))) }, warn);
  // the replayed bench, for check-lab.mjs: contents and mixed at a clock time, the acts and the rules under way
  return Object.defineProperty(out, 'bench', { value: { at, boxes, acts, end: clock, mixedAt, occurrences: () => rx.occurrences() } });
}

/* ---------- numbers typed in the text ---------- */

const NUM = '(\\d+(?:\\.\\d+)?)';
const UNITS = { s: 1, sec: 1, secs: 1, second: 1, seconds: 1, min: 60, mins: 60, minute: 60, minutes: 60, h: 3600, hr: 3600, hrs: 3600, hour: 3600, hours: 3600, day: 86400, days: 86400 };
/** Every string in the text, with where it is. */
function strings(T, path = 'text', out = []) {
  if (typeof T === 'string') out.push([path, T.replace(/<[^>]*>/g, '')]);
  else if (Array.isArray(T)) T.forEach((x, i) => strings(x, `${path}[${i}]`, out));
  else if (isObj(T)) for (const [k, v] of Object.entries(T)) if (k !== 'kicker') strings(v, `${path}.${k}`, out);
  return out;
}
const near = (a, b) => Math.abs(a - b) <= Math.max(1e-6, 0.02 * Math.abs(b));

/** Warnings for numbers with units in the text that the runtime owns, or that match nothing in the
 *  spec: the student reads the bench's own numbers, so typed ones go stale or contradict it. */
function textNumbers(spec, T, lib, RULES, { lapses, at, boxes, end, ran, enzymic, heatTested }, warn) {
  const acts = (spec.steps || []).flatMap((s) => (s.acts || []).map((a) => ({ verb: a.verb, id: a.id, ...(a.args || {}) })));
  const balances = (spec.props || []).filter((d) => lib.props[d.prop]?.caps.includes('weighs'));
  const res = balances.map((d) => 10 ** -(lib.props[d.prop].reads?.dp ?? 1));
  const grams = acts.filter((a) => (a.verb === 'scoop' || a.verb === 'weigh') && typeof a.g === 'number').map((a) => a.g);
  const secs = [...lapses.map((L) => L.secs).filter((s) => s > 0), ...ran.map((r) => r.secs).filter(Boolean)];
  const mls = new Set();
  for (const a of acts) if (typeof a.mL === 'number') mls.add(a.mL);
  for (const a of acts) if (a.verb === 'pipette' && typeof a.uL === 'number') mls.add(a.uL / 1000);
  for (const a of acts) if (a.verb === 'drops' && typeof a.n === 'number') mls.add(round(a.n * (lib.props[(spec.props || []).find((d) => d.id === a.obj)?.prop]?.drop || DROP_ML), 3));
  for (const d of spec.props || []) {
    for (const v of Object.values(d.contents || {})) if (typeof v === 'number') mls.add(v);
    const p = lib.props[d.prop];
    if (p?.capacity) mls.add(Math.round(p.capacity));
    for (const m of String(p?.name || '').matchAll(/(\d+(?:\.\d+)?)\s*mL/g)) mls.add(+m[1]);
  }
  for (const b of boxes) for (let t = 0; t <= end; t += ACT) mls.add(round(liquidML(at(t, b))));
  // a mass followed by "of" or a substance's name is an amount of reagent (2.5 g of salt, a 3 g
  // salt solution), not a reading; so is one a scoop or an add carries
  const words = new Set(['salt', 'sugar', 'solution', 'solute', 'powder']);
  for (const s of [...Object.entries(lib.substances || {}).flatMap(([k, v]) => [k, v.name]), ...Object.entries(lib.solutes || {}).flatMap(([k, v]) => [k, v]), ...(Array.isArray(spec.substances) ? spec.substances.flatMap((d) => [d?.id, d?.name]) : [])])
    for (const w of String(s || '').toLowerCase().split(/[^a-z]+/)) if (w.length > 2) words.add(w);
  const reagent = new RegExp(`^\\s*(?:of\\b|(?:${[...words].join('|')})\\b)`, 'i');
  const adds = /\b(scoop|scooped|add|adds|added|adding|dissolve|dissolved|dissolving|tip|stir in|mix in)\b(?:(?![.;:!?](?:\s|$)|[()]).)*$/i;
  const amount = (s, m) => reagent.test(s.slice(m.index + m[0].length)) || adds.test(s.slice(0, m.index));
  const seen = new Set();
  const once = (where, msg) => { if (!seen.has(msg)) { seen.add(msg); warn(where, msg); } };
  for (const [where, s] of strings(T)) {
    const said = [];   // resolutions this string states, checked once
    for (const m of s.matchAll(new RegExp(`(?:to|nearest|precision of|resolution of)\\s+(?:the\\s+nearest\\s+)?${NUM}\\s*g\\b`, 'gi'))) {
      if (amount(s, m)) continue;
      said.push(+m[1]);
      if (res.length && !res.some((r) => near(+m[1], r))) once(where, `says "${m[0]}", but the balance reads to ${res[0]} g: leave the resolution out; the display shows it`);
    }
    for (const m of s.matchAll(new RegExp(`(?<![\\d.])${NUM}\\s*g\\b(?!\\/)`, 'g'))) {
      const v = +m[1];
      if (v === 0 || grams.some((g) => near(v, g)) || res.some((r) => near(v, r)) || said.includes(v)) continue;   // 0 g is a control, carried by nothing
      if (amount(s, m)) once(where, `says ${m[0]}, which no scoop in the spec carries: write the amount the scoops move`);
      else if (balances.length) once(where, `types a mass (${m[0]}) the balance measures: say what to weigh and let the reading show the grams`);
      else once(where, `says ${m[0]}, which no scoop in the spec carries`);
    }
    for (const m of s.matchAll(new RegExp(`(?<![\\d.])${NUM}[\\s-]*(seconds?|secs?|minutes?|mins?|hours?|hrs?|days?|h|s)\\b`, 'gi'))) {
      const v = +m[1] * UNITS[m[2].toLowerCase()];
      if (!secs.length || secs.some((x) => near(v, x))) continue;
      const own = lapses.filter((L) => L.secs > 0).map((L) => `${L.id} stands for ${round(L.secs, 0)} s`).join(', ');
      once(where, `says ${m[0]}, but ${own || 'no wait in the spec is that long'}: give the lapse that secs, or say no number`);
    }
    for (const m of s.matchAll(new RegExp(`(?<![\\d.])${NUM}\\s*mL\\b`, 'gi'))) {
      const v = +m[1];
      if (![...mls].some((x) => near(v, x))) once(where, `says ${m[0]}, but no pour, contents or vessel in the spec is ${m[1]} mL: write the amount the acts move`);
    }
  }
  // temperature is set on a bench with a heat source, but only a rule that tests it (a declared one, a library one that ran, a Benedict's test), or an enzyme at work, makes a difference
  if (!enzymic && !heatTested && !Object.values(RULES).some((r) => r.declared && Object.keys(r.conditions || {}).some((k) => /temp|heated/i.test(k)))) {
    const hot = strings(T).find(([, s]) => /°\s*C|\bboil|\bon ice\b|\bice bath\b|\bdegrees\b/i.test(s));
    if (hot) warn(hot[0], 'mentions temperature, but no reaction on this bench depends on it: a heat source warms or cools what stands in it and a thermometer reads it, yet every rule runs as at room temperature, so do not caption a difference in what happens');
  }
}
