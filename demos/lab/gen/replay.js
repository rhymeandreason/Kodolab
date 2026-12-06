/* A generated lab's bench replayed in node, with no browser and no THREE: the same contents ledger,
 * rules reactor (lab/rules.js), real clock and balance put-backs (lab/ledger.js) lab/spec.js runs,
 * on the generated spec and lab/gen/library.json, so behaviour faults reach the validator (and
 * gen-lab.js's one retry) instead of the student. tools/check-lab-spec.js runs it after schema.js
 * check() finds no errors.
 *
 *   replay(spec, text, lib)   → [{ level, where, msg }], and .bench: { at(t, id), mixedAt(id, t), acts, end,
 *                               occurrences() } (not enumerable), the replayed bench for checks
 *
 * What it catches: a lapse that stands for 0 s (no rule running where it waits, no secs); a rule
 * running where nothing shows it (catalase foam in a beaker); more bores than a tissue has sites; a
 * cut that cannot shorten its core; a read of an empty pan; a record whose row is not what the last
 * read measured; numbers typed in the text the runtime owns or that disagree with the spec (a
 * balance's resolution, a mass, a wait, a volume); text about temperature, which no rule reads; and
 * lysis in a container nothing mixes. Pipettes and droppers move liquid in the ledger, and a mix act
 * sets the container's mixed state a rule may wait for, as spec.js's do.
 *
 * The clock is not the page's: every act lasts 2 s here, since only order and real time matter to
 * these checks, and positions are not modelled (a move's host is the prop its point names). */
import { reactor, RULES } from '../rules.js';
import { substance, scoopOf, liquidML } from '../substances.js';
import { realClock, putBack, DROP_ML, dropsOf, MIXING, unmixed } from '../ledger.js';

const ACT = 2;   // clock seconds an act takes here
const idOf = (ref) => (typeof ref === 'string' ? ref : ref && typeof ref.at === 'string' ? ref.at : null)?.split('.')[0];
const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
const clamp = (x) => Math.min(1, Math.max(0, x));
const round = (x, dp = 1) => Math.round(x * 10 ** dp) / 10 ** dp;

export function replay(spec, text, lib) {
  const out = [];
  const err = (where, msg) => out.push({ level: 'error', where, msg });
  const warn = (where, msg) => out.push({ level: 'warn', where, msg });
  const T = isObj(text) ? text : {};

  /* props */
  const P = {};
  for (const d of spec.props || []) P[d.id] = { d, info: d.prop === 'bench' ? { caps: [], anchors: [] } : lib.props[d.prop] || { caps: [], anchors: [] } };
  const info = (id) => (P[id] ? P[id].info : null);
  const isBox = (id) => !!info(id)?.container;
  const holdsThings = (id) => !!P[id] && (isBox(id) || ['top', 'floor', 'mouth', 'pan'].some((k) => info(id).anchors.includes(k)));
  const weighs = (id) => !!info(id)?.caps.includes('weighs');
  const name = (id) => (T.objects?.[id]?.name ? `'${id}' (${String(T.objects[id].name).replace(/<[^>]*>/g, '')})` : `'${id}'`);
  const heldObj = new Map(Object.keys(P).map((id) => [id, { id, tissue: info(id).tissue || null, becomes: info(id).becomes || null }]));

  /* acts, with the balance's put-backs inserted, on a clock of ACT s each */
  const home = new Map();
  for (const d of spec.props || []) if (d.at != null) home.set(d.id, d.at);
  const clear = putBack({ weighs, holdsSample: (id) => isBox(id) || !!info(id)?.anchors.includes('floor'), home });
  const acts = [], byId = {};
  let clock = 0;
  for (const s of spec.steps || []) {
    let prev = null;
    for (const a of clear((s.acts || []).map((x) => ({ ...(x.args || {}), verb: x.verb, id: x.id })))) {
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
    if (a.verb === 'move' && P[a.obj]) moves.get(a.obj).push({ t0: a.t0, t1: a.t1, on: holdsThings(idOf(a.to)) && idOf(a.to) !== a.obj ? idOf(a.to) : null });
    if (a.verb === 'bore' && P[a.core]) moves.get(a.core).push({ t0: a.t0, t1: a.t1, on: holdsThings(idOf(a.to)) ? idOf(a.to) : null });
  }
  const supportAt = (id, t) => { const m = (moves.get(id) || []).filter((x) => x.t1 <= t).pop(); return m ? m.on : P[id] ? placedOn(P[id].d) : null; };
  const restsOn = (id, host, t) => { for (let s = supportAt(id, t), n = 0; s && n < 32; s = supportAt(s, t), n++) if (s === host) return true; return false; };
  const holds = (box, id, t) => { const m = (moves.get(id) || []).filter((x) => x.t1 <= t).pop(); return (m ? m.on : P[id] ? placedOn(P[id].d) : null) === box; };

  /* the contents ledger and the rules, as spec.js runs them */
  const boxes = Object.keys(P).filter(isBox);
  const init = new Map(boxes.map((id) => {
    const c = P[id].d.contents;
    return [id, c && Object.keys(c).length ? { ...c } : info(id).powder ? { [info(id).powder]: info(id).capacity || 100 } : {}];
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
  const rx = reactor({
    boxes, base, flows, real, clockAt,
    version: () => `${flows.length}:${lapses.length}`,
    triggers: (box) => [
      ...flows.filter((f) => f.into === box).map((f) => ({ on: 'pour-in', t0: f.start, t1: f.end, u: f.k })),
      ...plays.filter((a) => a.obj === box).map((a) => ({ on: a.clip, t0: a.t0, t1: a.t1, u: lin(a, a.t0, a.t1) })),
      ...mixes.filter((a) => a.obj === box && (a.how ?? 'shake') === 'shake').map((a) => ({ on: 'shake', t0: a.t0, t1: a.t1, u: lin(a, a.t0 + 0.25 * ACT, a.t0 + 0.75 * ACT) })),
    ],
    moments: (box) => [...[...moves.values()].flat().filter((m) => m.on === box).map((m) => m.t1), ...mixes.filter((a) => a.obj === box).map((a) => a.t0)],
    held: (box, t) => Object.keys(P).filter((id) => holds(box, id, t)).map((id) => heldObj.get(id)),
    cond: (box, name, t) => (name === 'mixed' ? mixedAt(box, t) : undefined),
  });
  const flow = (a, from, into, moves) => {
    const start = a.t0 + 0.4 * ACT, end = a.t0 + 0.8 * ACT;
    flows.push({ from, into, moves, start, end, rec: a, k: (t) => clamp((t - start) / (end - start)) });
  };
  const at = (t, id) => rx.contentsAt(t).get(id) || {};

  /* walk the acts in order: flows, lapses, bores and cuts, readings and records */
  const sites = new Map(), length = new Map();   // tissue → bores so far; core → cm
  let lastRead = null;
  const waits = [];   // { a, boxes, L }
  for (const a of acts) {
    const where = a.id ? `${a.step}.${a.id}` : a.step;
    if (a.verb === 'pour' || a.verb === 'transfer') {
      const from = a.verb === 'pour' ? a.obj : a.from, into = a.into;
      const src = isBox(from) ? from : null, dst = isBox(into) ? into : null;
      if (!src && !dst) continue;
      let moved;
      if (src) {
        const c = at(a.t0 + 0.4 * ACT + 1e-6, src), L = liquidML(c), k = a.mL === 'all' ? 1 : L > 0 ? (+a.mL || 0) / L : 0;
        moved = Object.fromEntries(Object.entries(c).filter(([, v]) => v > 0).map(([s, v]) => [s, v * k]));
      } else moved = { [a.substance || 'water']: +a.mL || 0 };
      flow(a, src, dst, moved);
    } else if (a.verb === 'pipette' || a.verb === 'drops') {
      const tool = info(a.obj) || {}, src = a.verb === 'pipette' ? a.from : a.from ?? (isBox(a.obj) ? a.obj : null);
      const mL = a.verb === 'pipette' ? (typeof a.uL === 'number' ? a.uL / 1000 : +a.mL || 0) : dropsOf(a, tool.drop || DROP_ML).mL || 0;
      const from = isBox(src) ? src : null, into = isBox(a.into) ? a.into : null;
      if (!from && !into) continue;
      let moved;
      if (from) { const c = at(a.t0 + 0.4 * ACT + 1e-6, from), L = liquidML(c), k = L > 0 ? mL / L : 0; moved = Object.fromEntries(Object.entries(c).filter(([, v]) => v > 0).map(([s, v]) => [s, v * k])); }
      else moved = { [a.substance || 'water']: mL };
      flow(a, from, into, moved);
    } else if (a.verb === 'scoop' && isBox(a.from)) {
      flow(a, a.from, isBox(a.into) ? a.into : null, scoopOf(at(a.t0, a.from), +a.g || 0));
    } else if (a.verb === 'lapse') {
      const list = a.obj ? [a.obj] : boxes, rec = { over: [a.t0, a.t1], memo: null };
      Object.defineProperty(rec, 'left', { get: () => rec.memo ?? (rec.memo = Math.max(0, ...list.map((b) => rx.untilDone(b, a.t0).left))) });
      Object.defineProperty(rec, 'secs', { get: () => (a.secs != null ? a.secs : rec.left) });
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
      } else {
        const al = acts.filter((x) => x.verb === 'align' && x.obj === a.obj && x.t1 <= a.t0).pop();
        lastRead = al ? { id: a.id, what: 'measured', of: [al.to], all: [al.to] } : { id: a.id, what: 'read', of: null, all: null };
      }
    } else if (a.verb === 'record' && lastRead && lastRead.all && a.obj != null && !lastRead.all.includes(a.obj)) {
      const what = lastRead.of.length ? lastRead.of.map(name).join(', ') : 'nothing';
      err(where, `record puts the last reading in ${name(a.obj)}'s row, but that read (${lastRead.id}) ${lastRead.what} ${what}: ${lastRead.what === 'weighed' ? `move ${a.obj} onto the pan` : `align the ruler to ${a.obj}`} and read it before recording`);
    }
  }

  /* waits that stand for nothing, and rules nothing shows */
  const occ = rx.occurrences();
  for (const { a, where, list, L } of waits) {
    if (a.secs != null) continue;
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
    if (keys.length) {
      const can = Object.entries(lib.props).filter(([, p]) => keys.every((k) => (p.state || []).includes(k))).map(([k]) => k).slice(0, 6);
      warn(`props (${o.box})`, `${o.key} runs in ${name(o.box)} (${P[o.box].d.prop}), which shows none of it (${keys.join(', ')}): use ${can.join(', ') || 'a container that shows it'}`);
    }
    if (set.of && !Object.values(P).some((p) => p.d.of === o.box)) warn(`props (${o.box})`, `${o.key} makes something in ${name(o.box)} that no prop shows: add one with of: '${o.box}'`);
  }

  textNumbers(spec, T, lib, { lapses: waits.map(({ a, L }) => ({ id: a.id, secs: L.secs })), at, boxes, end: clock }, warn);
  // the replayed bench, for check-lab.mjs: contents and mixed at a clock time, the acts and the rules under way
  return Object.defineProperty(out, 'bench', { value: { at, boxes, acts, end: clock, mixedAt, occurrences: () => rx.occurrences() } });
}

/* ---------- numbers typed in the text ---------- */

const NUM = '(\\d+(?:\\.\\d+)?)';
const UNITS = { s: 1, sec: 1, secs: 1, second: 1, seconds: 1, min: 60, mins: 60, minute: 60, minutes: 60, h: 3600, hr: 3600, hrs: 3600, hour: 3600, hours: 3600 };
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
function textNumbers(spec, T, lib, { lapses, at, boxes, end }, warn) {
  const acts = (spec.steps || []).flatMap((s) => (s.acts || []).map((a) => ({ verb: a.verb, id: a.id, ...(a.args || {}) })));
  const balances = (spec.props || []).filter((d) => lib.props[d.prop]?.caps.includes('weighs'));
  const res = balances.map((d) => 10 ** -(lib.props[d.prop].reads?.dp ?? 1));
  const grams = acts.filter((a) => a.verb === 'scoop' && typeof a.g === 'number').map((a) => a.g);
  const secs = [...lapses.map((L) => L.secs).filter((s) => s > 0), ...Object.values(RULES).map((r) => r.secs).filter(Boolean)];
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
  const seen = new Set();
  const once = (where, msg) => { if (!seen.has(msg)) { seen.add(msg); warn(where, msg); } };
  for (const [where, s] of strings(T)) {
    const said = [];   // resolutions this string states, checked once
    for (const m of s.matchAll(new RegExp(`(?:to|nearest|precision of|resolution of)\\s+(?:the\\s+nearest\\s+)?${NUM}\\s*g\\b`, 'gi'))) {
      said.push(+m[1]);
      if (res.length && !res.some((r) => near(+m[1], r))) once(where, `says "${m[0]}", but the balance reads to ${res[0]} g: leave the resolution out; the display shows it`);
    }
    for (const m of s.matchAll(new RegExp(`(?<![\\d.])${NUM}\\s*g\\b(?!\\/)`, 'g'))) {
      const v = +m[1];
      if (grams.some((g) => near(v, g)) || res.some((r) => near(v, r)) || said.includes(v)) continue;
      if (balances.length) once(where, `types a mass (${m[0]}) the balance measures: say what to weigh and let the reading show the grams`);
      else once(where, `says ${m[0]}, which no scoop in the spec carries`);
    }
    for (const m of s.matchAll(new RegExp(`(?<![\\d.])${NUM}[\\s-]*(seconds?|secs?|minutes?|mins?|hours?|hrs?|h|s)\\b`, 'gi'))) {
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
  // no rule reads temperature yet: a lab about it shows every container the same
  if (!Object.values(RULES).some((r) => Object.keys(r.conditions || {}).some((k) => /temp/i.test(k)))) {
    const hot = strings(T).find(([, s]) => /°\s*C|\bboil|\bon ice\b|\bice bath\b|\bdegrees\b/i.test(s));
    if (hot) warn(hot[0], 'mentions temperature, but temperature changes nothing on this bench yet: every container behaves as at room temperature, so do not caption a difference');
  }
}
