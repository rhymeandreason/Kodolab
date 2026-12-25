#!/usr/bin/env node
/* =====================================================================
 *  fuzz-substances.mjs: random bench sessions (lab/bench-session.js: add,
 *  pour, mix, drop, light, heat, wait over random containers and
 *  substances), each written as a generated spec and replayed in node on
 *  the library's own ledger: lab/substances.js, lab/rules.js reactor(),
 *  lab/ledger.js realClock, as lab/gen/replay.js does. Each session is
 *  also put through lab/gen/schema.js check() and replay().
 *
 *  Run:  node tools/fuzz-substances.mjs [--seed 1] [--trials 400] [--acts 14] [--quiet]
 *        ... --browser [40] [--port 8817]   also build the cases and the first 40
 *              sessions in lab/substance-bench.html (spec.js itself) and
 *              compare. Needs the dev server, Playwright and the network
 *
 *  Invariants, each named in the report:
 *    throws        nothing in the ledger, reactor, validator or replay throws
 *    finite        every amount is a finite number, every key a substance
 *    negative      no amount goes below zero
 *    flow-mass     the flows alone conserve mass: what is in the containers
 *                  plus what went to waste is what came from stock
 *    pH            every container's pH is a number a meter could show
 *    rule-mass     a rule conserves mass, except one turning a prop into
 *                  contents (mash) or an egg's shell (counted), less the gas a rule says escapes (catalase's
 *                  oxygen: rules.js escapes)
 *    weigh-units   spec.js weighs contents as amount x density, which for a
 *                  substance counted in µg is not grams
 *    colour        every layer's colour is a 24-bit integer, opacity in 0..1
 *    layers        layers add up to the liquid, densities finite and sorted
 *    overflow      liquid over the container's capacity (flagged: spec.js
 *                  GAPS 6, nothing overflows yet)
 *    monotone      a continuous rule's progress is in 0..1 and never falls
 *    prefix        the state at the end of act i is the same whether or not
 *                  later acts exist: state is replayed, never accumulated
 *    seed          the same seed gives the same session and the same state
 *    stalled       a continuous rule whose inputs and conditions hold at the
 *                  end, never started (spec.js GAPS 5: onsets are tested at
 *                  pours, clips and moves only)
 *    browser       (--browser) spec.js in the page ends with other contents
 *                  or other rules than this ledger
 *    validator     schema.js check() or replay.js reports an error for a
 *                  session the bench can make: a note, counted, not a failure,
 *                  since most are a pointless act (a pour from an empty tube)
 *
 *  A failure is shrunk to the fewest acts that still fail the same way and
 *  printed as the session, one act a line. Exit 1 if an invariant that is
 *  not a known gap (overflow, stalled) fails.
 * ===================================================================== */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DEMOS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const inlined = new Map();
/** An ES module and its relative imports as data: URLs: node reads these .js files as CommonJS. */
function moduleURL(file) {
  if (inlined.has(file)) return inlined.get(file);
  const src = readFileSync(file, 'utf8').replace(/(from\s+)'(\.{1,2}\/[^']+)'/g, (m, f, rel) => f + JSON.stringify(moduleURL(path.resolve(path.dirname(file), rel))));
  const url = 'data:text/javascript,' + encodeURIComponent(src);
  inlined.set(file, url);
  return url;
}
const load = (rel) => import(moduleURL(path.join(DEMOS, rel)));
const S = await load('lab/substances.js');
const R = await load('lab/rules.js');
const { realClock } = await load('lab/ledger.js');
const { check } = await load('lab/gen/schema.js');
const { replay } = await load('lab/gen/replay.js');
const { toGenerated } = await load('lab/bench-session.js');
const LIB = JSON.parse(readFileSync(path.join(DEMOS, 'lab/gen/library.json'), 'utf8'));

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const SEED = +arg('seed', 1), TRIALS = +arg('trials', 400), MAX_ACTS = +arg('acts', 14), QUIET = process.argv.includes('--quiet');
const BROWSER = process.argv.includes('--browser') ? +arg('browser', 0) || 40 : 0, PORT = +arg('port', 8817);
const KNOWN = ['overflow', 'stalled'];
const NOTE = (inv) => inv.startsWith('validator');
const invOf = (f) => f.inv.split(':')[0];

/* ---------- random sessions ---------- */

function rng(seed) {
  let a = seed >>> 0;
  const r = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.pick = (xs) => xs[Math.floor(r() * xs.length)];
  r.int = (a0, b0) => a0 + Math.floor(r() * (b0 - a0 + 1));
  return r;
}
/* Containers that start empty: jars and labelled bottles come filled by their makers, which node
   cannot build, and filters pass to waste by a rule of spec.js's own. */
const BOXES = Object.entries(LIB.props).filter(([k, p]) => p.container && !p.powder && !p.caps.includes('filters') && !/^(wash|benedicts|biuret|peroxide)/.test(k)).map(([k]) => k);
const ITEMS = Object.entries(LIB.props).filter(([k]) => ['strawberry', 'potatocore', 'egg'].includes(k)).map(([k]) => k);
const SUBS = [...Object.keys(S.SUBSTANCES).filter((k) => S.substance(k).unit !== 'mmol'),   // a dissolved one only a rule makes
  ...[2, 4, 7, 10, 12].map((n) => `buffer-pH${n}`), ...Object.keys(S.SOLUTES).flatMap((s) => [`${s}-0.2M`, `${s}-0.8M`])];
/* half the adds draw from substances a rule is likely to read: a property, DNA, peroxide, a dye, a
   second blend group */
const LIVELY = SUBS.filter((k) => { const s = S.substance(k); return s.has || s.dna || s.h2o2 || s.dissolves || s.cells || s.pH != null || s.tint || (s.blend && s.blend !== 'aqueous'); });

function randomSession(seed) {
  const r = rng(seed);
  const boxes = Array.from({ length: r.int(1, 4) }, (_, i) => ({ id: `b${i}`, prop: r.pick(BOXES) }));
  const items = r() < 0.4 ? Array.from({ length: r.int(1, 2) }, (_, i) => ({ id: `i${i}`, prop: r.pick(ITEMS) })) : [];
  const acts = [];
  const n = r.int(2, MAX_ACTS);
  for (let k = 0; k < n; k++) {
    const x = r(), box = () => r.pick(boxes).id;
    if (x < 0.34) {
      const sub = r.pick(r() < 0.5 ? LIVELY : SUBS), s = S.substance(sub);
      acts.push({ do: 'add', into: box(), substance: sub, amount: s.phase === 'liquid' ? +(r() * 60 + 0.5).toFixed(1) : s.phase === 'solute' || s.unit === 'µg' ? r.int(1, 400) : +(r() * 5 + 0.1).toFixed(2) });
    } else if (x < 0.52) {
      const from = box(), others = boxes.filter((b) => b.id !== from);
      acts.push({ do: 'pour', from, into: others.length && r() < 0.85 ? r.pick(others).id : null, mL: r() < 0.25 ? 'all' : +(r() * 40 + 0.5).toFixed(1) });
    } else if (x < 0.6) acts.push({ do: 'mix', obj: box() });
    else if (x < 0.68 && items.length) acts.push({ do: 'drop', obj: r.pick(items).id, into: box() });
    else if (x < 0.76) acts.push({ do: r() < 0.7 ? 'light' : 'heat', on: r() < 0.65 });
    else acts.push({ do: 'wait', obj: r() < 0.5 ? box() : null, secs: r.pick([null, null, 10, 60, 300, 1800]) });
  }
  return { boxes, items, acts };
}

/* ---------- the ledger, replayed from the generated spec ---------- */

const ACT = 2;   // clock seconds an act takes here; only order and real time matter
const clamp = (x) => Math.min(1, Math.max(0, x));
const unitOf = (k) => S.substance(k).unit || null;
/** Grams of contents: a µg-counted substance in µg, a dissolved one (mmol) by its molar mass. */
const grams = (c) => Object.entries(c || {}).reduce((g, [k, v]) => { const s = S.substance(k); return g + (s.unit === 'mmol' ? (v * s.mw) / 1000 : unitOf(k) === 'µg' || s.phase === 'solute' ? v * 1e-6 : v * s.density); }, 0);
/** What spec.js's balance counts (massIn): substances.js grams of each. */
const weighed = (c) => Object.entries(c || {}).reduce((g, [k, v]) => g + S.grams(k, v), 0);

function ledger(session) {
  const { spec, switches } = toGenerated(session, LIB);
  const info = (id) => LIB.props[spec.props.find((d) => d.id === id)?.prop] || {};
  const boxes = spec.props.filter((d) => info(d.id).container).map((d) => d.id);
  const init = new Map(boxes.map((id) => [id, {}]));
  const acts = [];
  let clock = 0;
  for (const s of spec.steps) for (const a of s.acts) { acts.push({ ...a.args, verb: a.verb, id: a.id, t0: clock, t1: clock + ACT }); clock += ACT; }
  const byId = Object.fromEntries(acts.map((a) => [a.id, a]));
  const flows = [], lapses = [], waste = [];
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
  const moves = acts.filter((a) => a.verb === 'move');
  const holds = (box, id, t) => { const m = moves.filter((x) => x.obj === id && x.t1 <= t).pop(); return !!m && m.to.split('.')[0] === box; };
  const heldObj = (id) => ({ id, tissue: info(id).tissue ? S.TISSUES.potato : null, becomes: info(id).becomes || null, egg: !!info(id).egg });
  const plays = acts.filter((a) => a.verb === 'play');
  /* a switch is on from its act's start (spec.js: u(act) > 0) */
  const switchAt = (name, t) => { let on = false; for (const s of switches) if (s.name === name && s.act && t > byId[s.act].t0) on = s.on; return on; };
  const rx = R.reactor({
    boxes, base, flows, real, clockAt,
    version: () => `${flows.length}:${lapses.length}`,
    triggers: (box) => [
      ...flows.filter((f) => f.into === box).map((f) => ({ on: 'pour-in', t0: f.start, t1: f.rec.t1, u: f.k })),
      ...plays.filter((a) => a.obj === box).map((a) => ({ on: a.clip, t0: a.t0, t1: a.t1, u: (t) => clamp((t - a.t0) / (a.t1 - a.t0)) })),
    ],
    moments: (box) => [...acts.flatMap((a) => [a.t0, a.t1]), ...moves.filter((m) => m.to.split('.')[0] === box).map((m) => m.t1)],   // spec.js: a switch changes at an act's edge
    held: (box, t) => spec.props.filter((d) => holds(box, d.id, t)).map((d) => heldObj(d.id)),
    stays: () => spec.props.filter((d) => info(d.id).egg).flatMap(({ id }) => { const L = moves.filter((m) => m.obj === id); return L.map((m, i) => ({ id, box: m.to.split('.')[0], t0: m.t1, t1: L[i + 1]?.t0 ?? null })); }),
    breaks: () => acts.flatMap((a) => [a.t0, a.t1]),
    cond: (box, name, t) => (Object.values({ lit: 'lit', heat: 'heat' }).includes(name) ? switchAt(name, t) : undefined),
  });
  const at = (t) => rx.contentsAt(t);
  for (const a of acts) {
    if (a.verb === 'pour' || a.verb === 'transfer') {
      const from = a.verb === 'pour' ? a.obj : a.from || null, into = a.into || null;
      const start = a.t0 + 0.4 * ACT, end = a.t0 + 0.8 * ACT;
      let moved;
      if (from) {   // spec.js addFlow: the mix the source holds as the flow starts, scaled to mL of its liquid
        const c = at(start + 1e-6).get(from), L = S.liquidML(c), k = a.mL === 'all' ? 1 : L > 0 ? Math.min(1, a.mL / L) : 0;   // spec.js addFlow
        moved = Object.fromEntries(Object.entries(c).filter(([, v]) => v > 0).map(([s, v]) => [s, v * k]));
      } else moved = { [a.substance || 'water']: a.mL };
      const f = { from, into, moves: moved, start, end, rec: a, k: (t) => clamp((t - start) / (end - start)) };
      flows.push(f);
      if (!into) waste.push(f);
    } else if (a.verb === 'lapse') {
      const list = a.obj ? [a.obj] : boxes, rec = { over: [a.t0, a.t1], memo: null };
      let busy = false;   // spec.js's guard: a lapse whose sizing reads its own length throws
      const size = () => {
        if (rec.memo != null) return rec.memo;
        if (busy) throw new Error(`spec: the lapse on '${a.obj ?? 'the bench'}' needs its own length to size itself`);
        busy = true;
        try { return (rec.memo = Math.max(0, ...list.map((b) => rx.untilDone(b, a.t0).left))); } finally { busy = false; }
      };
      Object.defineProperty(rec, 'secs', { get: () => (a.secs != null ? a.secs : size()) });
      lapses.push(rec);
    }
  }
  const stock = (t) => flows.filter((f) => !f.from).reduce((g, f) => g + grams(f.moves) * f.k(t), 0);
  const wasted = (t) => waste.reduce((g, f) => g + grams(f.moves) * f.k(t), 0);
  const fed = (box, t) => flows.filter((f) => f.into === box).reduce((n, f) => n + f.k(t), 0) + moves.filter((m) => m.to.split('.')[0] === box && m.t1 <= t).length;
  const ends = acts.map((a) => a.t1);
  return { spec, switches, acts, boxes, at, base, rx, real, stock, wasted, fed, ends, end: clock + 1e-6, info, holds, switchAt };
}

/* ---------- invariants ---------- */

const EPS = 1e-4;   // mL: solution keys round M to six figures, which leaves a few µL either way
const rel = (a, b) => Math.abs(a - b) <= 1e-6 + 1e-6 * Math.max(Math.abs(a), Math.abs(b));
const sameContents = (A, B) => {
  const keys = new Set([...Object.keys(A), ...Object.keys(B)]);
  for (const k of keys) if (!rel(A[k] || 0, B[k] || 0)) return `${k}: ${A[k] || 0} vs ${B[k] || 0}`;
  return null;
};
const fmtC = (c) => Object.entries(c).filter(([, v]) => Math.abs(v) > 1e-9).map(([k, v]) => `${k} ${+v.toFixed(4)}`).join(', ') || 'empty';

/** Every invariant this session fails: [{ inv, msg }]. */
function failures(session, { prefix = true } = {}) {
  const out = [];
  const fail = (inv, msg) => { if (!out.some((f) => f.inv === inv)) out.push({ inv, msg }); };
  let L;
  try { L = ledger(session); } catch (e) { return [{ inv: `throws: ledger ${e.message.slice(0, 50)}`, msg: `ledger (spec.js's reactor and clock): ${e.message}` }]; }
  const times = [0, ...L.ends.flatMap((t) => [t - ACT / 2, t]), L.end];
  const prog = new Map();   // occurrence key → { k, fed }: its last progress, and the flows into its container by then
  try {
    for (const t of times) {
      const C = L.at(t), B = L.base(t);
      let inBoxes = 0;
      for (const box of L.boxes) {
        const c = C.get(box), b = B.get(box);
        for (const [k, v] of Object.entries(c)) {
          let s;
          try { s = S.substance(k); } catch { fail('finite', `${box} holds '${k}', no substance`); continue; }
          if (!Number.isFinite(v)) fail('finite', `${box}.${k} = ${v} at t=${t}`);
          else if (v < -EPS) fail("negative", `${box} holds ${v.toExponential(2)} ${s.unit || 'mL'} of ${k} at t=${t}`);
        }
        inBoxes += grams(b);
        const gas = L.rx.occurrences().filter((o) => o.box === box && o.rule.escapes && o.on <= t).reduce((g, o) => { const u = Math.min(t, o.stop + 1e-6); return g + o.rule.escapes(o.input(u), o.k(u)); }, 0);
        const dm = grams(c) - grams(b) + gas - grams({ 'calcium-bicarbonate': L.rx.shelled(box, t) });   // an egg's shell comes in from the egg
        const mashing = L.rx.occurrences().some((o) => o.box === box && o.rule.on && o.held.some((p) => p.becomes) && o.on <= t);
        if (!mashing && Math.abs(dm) > 1e-3) {
          const who = L.rx.occurrences().filter((o) => o.box === box && o.on <= t).map((o) => o.key).join(', ');
          fail('rule-mass', `${box}: the rules (${who}) change its mass by ${dm.toFixed(4)} g at t=${t}`);
        }
        const pos = Object.fromEntries(Object.entries(c).filter(([, v]) => v > 0));
        if (Math.abs(weighed(pos) - grams(pos)) > 0.01) fail('weigh-units', `${box}: a balance would read ${weighed(c).toFixed(3)} g for contents of ${grams(pos).toFixed(3)} g (${fmtC(pos)})`);
        const pH = S.readPH(c);
        if (pH != null && !(pH > -1.5 && pH < 15.5)) fail('pH', `${box}: pH ${pH} at t=${t} (${fmtC(pos)})`);
        const liq = S.liquidML(c), cap = L.info(box).capacity;
        if (cap && liq > cap * 1.0001) fail('overflow', `${box} (${L.info(box).name}, ${cap} mL) holds ${liq.toFixed(1)} mL at t=${t}`);
        const ls = S.layers(c);
        const sum = ls.reduce((a, l) => a + l.mL, 0);
        if (!rel(sum, liq)) fail('layers', `${box}: layers hold ${sum} mL, the liquid ${liq} mL`);
        for (let i = 0; i < ls.length; i++) {
          const l = ls[i];
          if (!Number.isFinite(l.density)) fail('layers', `${box}: layer ${l.blend} density ${l.density} (${fmtC(l.subs)})`);
          if (i && l.density > ls[i - 1].density + 1e-9) fail('layers', `${box}: ${l.blend} above a lighter layer`);
          for (const depth of [1, 2.5]) {
            const col = S.layerColor(l.subs, { depth });
            if (!Number.isInteger(col) || col < 0 || col > 0xffffff) fail('colour', `${box}: layer ${l.blend} colour ${col} (${fmtC(l.subs)})`);
          }
          const op = S.layerOpacity(l.subs);
          if (!(op >= 0 && op <= 1)) fail('colour', `${box}: layer ${l.blend} opacity ${op}`);
        }
        const whole = S.layerColor(c, { clear: null, depth: 1 });
        if (!Number.isInteger(whole) || whole < 0 || whole > 0xffffff) fail('colour', `${box}: colour ${whole} (${fmtC(c)})`);
      }
      const flowMass = inBoxes + L.wasted(t) - L.stock(t);
      if (Math.abs(flowMass) > 1e-3) fail('flow-mass', `t=${t}: containers + waste - stock = ${flowMass.toFixed(4)} g`);
      for (const o of L.rx.occurrences()) {
        if (o.rule.on) continue;
        const key = `${o.key}@${o.box}`, k = o.k(t);
        if (!(k >= 0 && k <= 1 + 1e-9)) fail('monotone', `${key}: progress ${k} at t=${t}`);
        const was = prog.get(key), fed = L.fed(o.box, t);
        // a rule that runs on through an outflow is a share of its input, which more sugar makes smaller
        if (was && k < was.k - 1e-9 && !(o.rule.aliquots && fed > was.fed)) fail('monotone', `${key}: progress falls ${was.k} → ${k} at t=${t}`);
        prog.set(key, { k, fed });
      }
    }
    /* stalled: ready at the end, never started */
    const C = L.at(L.end), occ = L.rx.occurrences();
    for (const [key, rule] of Object.entries(R.RULES)) {
      if (rule.on) continue;
      for (const box of L.boxes) {
        if (occ.some((o) => o.key === key && o.box === box)) continue;
        const held = L.spec.props.filter((d) => L.holds(box, d.id, L.end)).map((d) => ({ id: d.id, tissue: L.info(d.id).tissue ? S.TISSUES.potato : null, becomes: L.info(d.id).becomes || null, egg: !!L.info(d.id).egg }));
        const conds = Object.entries(rule.conditions || {}).every(([n, test]) => test(L.switchAt(n, L.end)));
        if (rule.inputs(C.get(box), held, (p) => L.rx.egg(p.id, L.end)) && conds) fail('stalled', `${key} in ${box}: inputs and conditions hold at the end (${fmtC(C.get(box))}${rule.conditions ? `; ${Object.keys(rule.conditions).join(', ')} on` : ''}) and it never started`);
      }
    }
  } catch (e) { fail(`throws: ledger ${e.message.slice(0, 50)}`, `ledger (spec.js's reactor and clock): ${e.message}`); }

  /* the validator and its replay, on the spec the bench would run */
  try {
    const text = toGenerated(session, LIB).text;
    const probs = check(L.spec, text, LIB).filter((p) => p.level === 'error' && !/^nothing to click/.test(p.msg));
    const blocking = probs.filter((p) => !p.where.endsWith('.args.substance'));
    const rp = blocking.length ? [] : replay(L.spec, text, LIB).filter((p) => p.level === 'error');
    for (const p of [...probs, ...rp]) fail(`validator: ${p.msg.replace(/'[^']*'/g, "'…'").replace(/\([^)]*\)/g, '').replace(/[\d.]+/g, 'N').slice(0, 60)}`, `${p.where}: ${p.msg}`);
  } catch (e) { fail(`throws: replay.js ${e.message.slice(0, 50)}`, `schema.js check / replay.js: ${e.message}`); }

  /* prefix: the past does not depend on later acts */
  if (prefix) {
    try {
      const full = L;
      const real = session.acts.map((a, i) => i).filter((i) => !['light', 'heat'].includes(session.acts[i].do));
      for (let j = 0; j < real.length - 1; j++) {
        const i = real[j];
        const cut = ledger({ ...session, acts: session.acts.slice(0, i + 1) });
        const t = full.ends[j];
        const A = full.at(t), B = cut.at(t);
        for (const box of full.boxes) {
          const d = sameContents(A.get(box), B.get(box));
          if (d) { fail('prefix', `${box} at the end of act ${i}: ${d} (with the later acts vs without)`); break; }
        }
      }
    } catch (e) { fail(`throws: ledger ${e.message.slice(0, 50)}`, `prefix replay: ${e.message}`); }
  }
  return out;
}

/* ---------- shrinking ---------- */

function shrink(session, inv) {
  const fails = (s) => s.boxes.length > 0 && failures(s, { prefix: inv === 'prefix' }).some((f) => f.inv === inv);
  let cur = session;
  for (let changed = true; changed;) {
    changed = false;
    for (let i = cur.acts.length - 1; i >= 0; i--) {
      const next = { ...cur, acts: cur.acts.filter((_, j) => j !== i) };
      if (fails(next)) { cur = next; changed = true; }
    }
    for (const key of ['boxes', 'items']) for (const b of cur[key] || []) {
      const used = cur.acts.some((a) => [a.into, a.from, a.obj].includes(b.id));
      if (used) continue;
      const next = { ...cur, [key]: cur[key].filter((x) => x !== b) };
      if (fails(next)) { cur = next; changed = true; }
    }
  }
  return cur;
}
const line = (a) => {
  if (a.do === 'add') return `add ${a.amount} ${S.substance(a.substance).phase === 'liquid' ? 'mL' : S.substance(a.substance).phase === 'solute' ? 'µg' : 'g'} ${a.substance} → ${a.into}`;
  if (a.do === 'pour') return `pour ${a.mL}${a.mL === 'all' ? '' : ' mL'} ${a.from} → ${a.into || 'waste'}`;
  if (a.do === 'mix') return `mix ${a.obj}`;
  if (a.do === 'drop') return `drop ${a.obj} → ${a.into}`;
  if (a.do === 'wait') return `wait ${a.secs != null ? `${a.secs} s` : 'until done'}${a.obj ? ` on ${a.obj}` : ''}`;
  return `${a.do} ${a.on ? 'on' : 'off'}`;
};
const show = (s) => [`    boxes: ${s.boxes.map((b) => `${b.id}=${b.prop}`).join(' ')}${s.items?.length ? `  items: ${s.items.map((b) => `${b.id}=${b.prop}`).join(' ')}` : ''}`, ...s.acts.map((a, i) => `    ${i + 1}. ${line(a)}`)].join('\n');

/* ---------- run ---------- */

/* Sessions run on every pass before the random ones: the minimal failures found so far, so a fix
   shows here first. */
const CASES = [
  { boxes: [{ id: 'b0', prop: 'beaker' }, { id: 'b1', prop: 'beaker' }], acts: [{ do: 'add', into: 'b1', substance: 'extraction-buffer', amount: 10 }, { do: 'pour', from: 'b1', into: 'b0', mL: 25 }] },
  { boxes: [{ id: 'b0', prop: 'beaker' }], acts: [{ do: 'add', into: 'b0', substance: 'chloroplasts', amount: 10 }, { do: 'add', into: 'b0', substance: 'dpip', amount: 10 }, { do: 'light', on: true }, { do: 'wait', secs: 1800 }] },
  { boxes: [{ id: 'b0', prop: 'beaker' }, { id: 'b1', prop: 'beaker' }], acts: [{ do: 'add', into: 'b0', substance: 'extraction-buffer', amount: 30 }, { do: 'add', into: 'b1', substance: 'pulp', amount: 5 }, { do: 'add', into: 'b1', substance: 'isopropanol', amount: 20 }, { do: 'pour', from: 'b0', into: 'b1', mL: 12 }, { do: 'wait' }] },
  { boxes: [{ id: 'b0', prop: 'beaker' }, { id: 'b1', prop: 'beaker' }], acts: [{ do: 'add', into: 'b0', substance: 'extraction-buffer', amount: 30 }, { do: 'add', into: 'b1', substance: 'pulp', amount: 5 }, { do: 'add', into: 'b1', substance: 'isopropanol', amount: 20 }, { do: 'pour', from: 'b0', into: 'b1', mL: 12 }, { do: 'wait' }, { do: 'pour', from: 'b0', into: 'b1', mL: 5 }] },
  { boxes: [{ id: 'b0', prop: 'cup' }], acts: [{ do: 'add', into: 'b0', substance: 'dna-fibres', amount: 30 }] },
  { boxes: [{ id: 'b0', prop: 'beaker' }], acts: [{ do: 'light', on: true }, { do: 'add', into: 'b0', substance: 'chloroplasts', amount: 10 }, { do: 'add', into: 'b0', substance: 'dpip', amount: 10 }, { do: 'wait', secs: 1800 }] },
];
const found = new Map();   // inv → { n, first: { seed, session, msg } }
const sessions = [...CASES.map((s, i) => [`case ${i + 1}`, s]), ...Array.from({ length: TRIALS }, (_, k) => [SEED * 100003 + k, null])];
for (const [seed, given] of sessions) {
  const s = given || randomSession(seed);
  const fs = failures(s);
  if (!given && JSON.stringify(randomSession(seed)) !== JSON.stringify(s)) fs.push({ inv: 'seed', msg: 'the same seed made another session' });
  else if (!fs.some((f) => f.inv.startsWith('throws'))) {
    try {
      const a = ledger(s), b = ledger(given ? JSON.parse(JSON.stringify(s)) : randomSession(seed));
      const d = a.boxes.map((box) => sameContents(a.at(a.end).get(box), b.at(b.end).get(box))).find(Boolean);
      if (d) fs.push({ inv: 'seed', msg: `two replays of one session differ: ${d}` });
    } catch (e) { fs.push({ inv: 'throws: replaying again', msg: e.message }); }
  }
  for (const f of fs) {
    const e = found.get(f.inv) || { n: 0, first: null };
    e.n++;
    if (!e.first) e.first = { seed, session: s, msg: f.msg };
    found.set(f.inv, e);
  }
}


/* ---------- the page: spec.js itself against this ledger ---------- */

/* lab/substance-bench.html builds each session with spec.js's buildBench; what it holds at the end,
   and which rules ran where, should match the node ledger. Act timings differ (here every act is
   ACT s, there a verb's own seconds), so a rule caught mid-way may differ a little: 2% and 0.05. */
async function browserDiff(list) {
  const { createRequire } = await import('node:module');
  const { chromium } = createRequire(import.meta.url)('playwright');
  const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(`http://localhost:${PORT}/demos/lab/substance-bench.html`);
  await page.waitForFunction(() => window.bench, null, { timeout: 60000 });
  const out = [];
  for (const [seed, s] of list) {
    const got = await page.evaluate((s) => {
      bench.load(s);
      const B = bench.B;
      if (!B) return { err: document.querySelector('.sb-readout .err')?.textContent || 'no bench' };
      const end = B.spans.length ? B.spans[B.spans.length - 1][1] : 0;
      return { contents: B.contents(end + 1e-6), rules: B.rules(end).map((o) => [o.rule, o.box]) };
    }, s);
    let L, mine;
    /* triggered rules (mash, lather) are compared by what they make, not by whether one is under way */
    const cont = (list) => [...new Set(list.filter(([k]) => !R.RULES[k].on).map(([k, b]) => `${k}@${b}`))].sort();
    if (got.rules) got.rules = cont(got.rules);
    try { L = ledger(s); mine = { rules: cont(L.rx.occurrences().map((o) => [o.key, o.box])) }; } catch (e) { mine = { err: e.message }; }
    const diffs = [];
    if (got.err || mine.err) { if (!(got.err && mine.err)) diffs.push(`spec.js ${got.err || 'builds'}, node ${mine.err || 'builds'}`); }
    else {
      if (got.rules.join() !== mine.rules.join()) diffs.push(`rules: spec.js [${got.rules}] node [${mine.rules}]`);
      const C = L.at(L.end);
      for (const box of L.boxes) {
        const a = got.contents[box] || {}, b = C.get(box) || {};
        for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
          const x = a[k] || 0, y = b[k] || 0;
          if (Math.abs(x - y) > 0.05 + 0.02 * Math.max(Math.abs(x), Math.abs(y))) { diffs.push(`${box}.${k}: spec.js ${+x.toFixed(3)} node ${+y.toFixed(3)}`); break; }
        }
      }
    }
    if (diffs.length) out.push({ seed, session: s, msg: diffs.join('; ') });
  }
  await browser.close();
  return out;
}
if (BROWSER) {
  const list = sessions.slice(0, CASES.length + BROWSER).map(([seed, given]) => [seed, given || randomSession(seed)]);
  const bad = await browserDiff(list);
  if (bad.length) found.set('browser', { n: bad.length, first: bad[0], all: bad });
  console.log(`spec.js in the page vs the node ledger: ${list.length} sessions, ${bad.length} differ`);
}

console.log(`fuzz-substances: ${CASES.length} cases and ${TRIALS} sessions from seed ${SEED}, up to ${MAX_ACTS} acts, ${BOXES.length} containers, ${SUBS.length} substances, ${Object.keys(R.RULES).length} rules`);
if (!found.size) console.log('  every invariant held');
let bad = 0;
const list = [...found].sort((a, b) => NOTE(a[0]) - NOTE(b[0]) || b[1].n - a[1].n);
for (const [inv, { n, first }] of list) {
  if (NOTE(inv)) { console.log(`\n  NOTE ${inv}: ${n} of ${sessions.length}\n    e.g. ${first.msg}\n${show(first.session).split('\n').slice(0, 4).join('\n')}`); continue; }
  const known = KNOWN.includes(inv);
  if (!known) bad++;
  if (inv === 'browser') {
    console.log(`\n  FAIL browser: ${n} sessions differ between spec.js and the node ledger`);
    for (const b of found.get('browser').all.slice(0, QUIET ? 0 : 12)) console.log(`    ${b.seed}: ${b.msg}\n${show(b.session)}`);
    continue;
  }
  console.log(`\n  ${known ? 'GAP ' : 'FAIL'} ${inv}: ${n} of ${sessions.length} sessions`);
  if (QUIET) continue;
  const min = shrink(first.session, inv);
  const msg = failures(min, { prefix: inv === 'prefix' }).find((f) => f.inv === inv)?.msg || first.msg;
  console.log(`    ${msg}\n    minimal (from ${typeof first.seed === 'number' ? `seed ${first.seed}` : first.seed}):\n${show(min)}`);
}
process.exit(bad ? 1 : 0);
