/* A generated lab's score for the request eval (docs/Architecture.md §9): what the library did with
 * the request, read off the bench replayed in node (replay.js, the reactor spec.js runs), so no rule
 * logic lives here. tools/gen-lab.js writes it into meta.json under `score`; tools/check-lab-spec.js
 * --score recomputes it for an installed lab; tools/eval-labs.js reads it into a scorecard.
 *
 *   score(spec, text, lib, { problems, retried, usage, ms, model, page })   → the score below
 *   warnClass(problem)                  a warning's message with its ids and numbers taken out
 *
 *   validates, errors, retried          errors left after gen-lab.js's one retry
 *   warnings                            { class: count }
 *   runs                                { replay: completed in node, threw, page: check-lab-spec.js run }
 *   rules                               { fired: [{ rule, declared, in, k }], library, declared, idle }:
 *                                       occurrences on this bench, k the most progress any reached;
 *                                       idle, declared rules that never ran
 *   inert                               [{ substance, declared, in }]: put in a container and read by
 *                                       no rule that ran (water left out: see `water`)
 *   water                               [{ act, prop, name, said }]: pours from a source with no
 *                                       contents, which carry plain water (said: substance given)
 *   invented                            schema.js inventions(): { substances, rules, substitutes }
 *   verbs, acts                         acts by verb, as written (before ledger.js expands them)
 *   usd, ms, model
 *
 * A substance is read when an occurrence depends on it at some act's end: taking it out of the
 * container fails the rule's inputs, or changes its product or the state it sets, or the pH an enzyme
 * works at; or a meter, a strip or a setup column read the container's pH and it moves that. */
import { replay } from './replay.js';
import { settle, readPH } from '../substances.js';
import { coveredBy } from '../rules.js';
import { inventions, normalized } from './schema.js';

const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
const round = (x, dp = 2) => Math.round(x * 10 ** dp) / 10 ** dp;
const AFTER = 1e-6;

export function warnClass(p) {
  return String(p.msg).split(/[:;](?:\s|$)/)[0]
    .replace(/<b>[^<]*<\/b>/g, '<b>…</b>').replace(/'[^']*'(\s*\([^)]*\))?/g, '<id>').replace(/"[^"]*"/g, '"…"').replace(/\s*\([^)]*\)/g, '')
    .replace(/\d+(?:\.\d+)?/g, 'N').replace(/\s+/g, ' ').trim().slice(0, 90);
}

const same = (a, b) => {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b)) || (Number.isNaN(a) && Number.isNaN(b));
  if (isObj(a) && isObj(b)) {
    const ks = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const k of ks) if (!same(a[k] ?? 0, b[k] ?? 0)) return false;
    return true;
  }
  return a === b;
};
const tryOr = (f, d) => { try { return f(); } catch { return d; } };

/** Whether occurrence o depends on substance s in contents c. */
function reads(o, c, s) {
  const { rule, held = [] } = o;
  if (!tryOr(() => rule.inputs(c, held), false)) return false;
  const c0 = { ...c };
  delete c0[s];
  if (!tryOr(() => rule.inputs(c0, held), false)) return true;
  if (rule.product) {
    const p = tryOr(() => rule.product(c, 1, held), {}), p0 = tryOr(() => rule.product(c0, 1, held), {});
    if (p[s]) return true;
    if (!same(p, p0)) return true;
  }
  if (rule.enzyme && !same(tryOr(() => settle(c)?.pH ?? null, null), tryOr(() => settle(c0)?.pH ?? null, null))) return true;
  if (rule.state) for (const prop of held.length ? held : [null]) {
    const ctx = (contents) => ({ box: { contents }, prop, id: prop?.id, self: { mass: 1, water: 1, diameter: 1 }, secs: 3600 });
    if (!same(tryOr(() => rule.state(1, ctx(c)), null), tryOr(() => rule.state(1, ctx(c0)), null))) return true;
  }
  return false;
}

function bench({ at, acts, end, rx, boxes, init, isBox, pHReads = [] }, spec, lib) {
  const occ = rx.occurrences();
  const times = [...new Set([...acts.map((a) => a.t1), end])].sort((a, b) => a - b);
  const C = new Map(times.map((t) => [t, rx.contentsAt(t)]));
  const declaredSubs = new Set((Array.isArray(spec.substances) ? spec.substances : []).map((d) => d?.id).filter(Boolean));

  /* rules: one row per rule, the containers it ran in and the most progress it reached */
  const byRule = new Map();
  for (const o of occ) {
    const k = Math.max(0, ...times.filter((t) => t >= o.on).map((t) => tryOr(() => o.k(t), 0)).filter(Number.isFinite));
    const r = byRule.get(o.key) || { rule: o.key, declared: !!o.rule.declared, in: [], k: 0 };
    r.in.push(o.box);
    r.k = round(Math.max(r.k, k));
    byRule.set(o.key, r);
  }
  const fired = [...byRule.values()];
  const declaredRules = (Array.isArray(spec.rules) ? spec.rules : []).filter((r) => r?.id && !tryOr(() => coveredBy(r), null)).map((r) => r.id);

  /* what went in: starting contents, and pours from sources with none (plain water unless said) */
  const put = new Set(), water = [];
  for (const c of init.values()) for (const [s, v] of Object.entries(c)) if (v > 0) put.add(s);
  for (const a of acts) {
    const from = a.verb === 'pour' ? a.obj : a.verb === 'transfer' ? a.from : null;
    if (!from || isBox(from) || !isBox(a.into)) continue;
    const s = a.substance || 'water';
    put.add(s);
    if (s === 'water') {
      const d = (spec.props || []).find((x) => x.id === from);
      water.push({ act: a.id ?? null, prop: from, name: lib.props[d?.prop]?.name || d?.prop || from, said: !!a.substance });
    }
  }
  const where = new Map();
  for (const Ct of C.values()) for (const b of boxes) for (const [s, v] of Object.entries(Ct.get(b) || {})) if (v > 0 && put.has(s)) (where.get(s) || where.set(s, new Set()).get(s)).add(b);

  const read = new Set();
  for (const o of occ) for (const t of [o.on + AFTER, ...times.filter((x) => x > o.on)]) {
    const c = (C.get(t) || rx.contentsAt(t)).get(o.box) || {};
    for (const [s, v] of Object.entries(c)) if (v > 0 && !read.has(s) && reads(o, c, s)) read.add(s);
  }
  for (const { box, t } of pHReads) {   // the pH read there: what moves it, or what it is the pH of
    const c = at(t, box);
    for (const [s, v] of Object.entries(c)) if (v > 0) { const c0 = { ...c }; delete c0[s]; if (!same(readPH(c), readPH(c0))) read.add(s); }
  }
  const inert = [...where.keys()].filter((s) => s !== 'water' && !read.has(s)).map((s) => ({ substance: s, declared: declaredSubs.has(s), in: [...where.get(s)] }));

  return {
    rules: { fired, library: fired.filter((r) => !r.declared).map((r) => r.rule), declared: fired.filter((r) => r.declared).map((r) => r.rule), idle: declaredRules.filter((id) => !byRule.has(id)) },
    inert, water,
  };
}

export function score(spec, text, lib, { problems = [], retried = false, usage = null, ms = null, model = null, page = null } = {}) {
  spec = normalized(spec);
  const errs = problems.filter((p) => p.level === 'error');
  const warnings = {};
  for (const p of problems) if (p.level !== 'error') warnings[warnClass(p)] = (warnings[warnClass(p)] || 0) + 1;
  const written = (isObj(spec) && Array.isArray(spec.steps) ? spec.steps : []).flatMap((s) => (isObj(s) && Array.isArray(s.acts) ? s.acts : []));
  const verbs = {};
  for (const a of written) if (a && a.verb) verbs[a.verb] = (verbs[a.verb] || 0) + 1;
  const inv = isObj(spec) ? tryOr(() => inventions(spec), null) : null;
  const out = {
    validates: !errs.length && isObj(spec), errors: errs.length, retried: !!retried, warnings,
    runs: { replay: false },
    rules: { fired: [], library: [], declared: [], idle: [] }, inert: [], water: [],
    invented: inv || { substances: [], rules: [], substitutes: [] },
    verbs, acts: written.length,
    usd: usage && usage.usd != null ? round(usage.usd, 4) : null, ms, model,
  };
  if (page) out.runs.page = { ok: !page.errors.length, errors: page.errors.slice(0, 5), step: page.step };
  if (!isObj(spec) || !Array.isArray(spec.steps)) { out.runs.threw = 'no spec'; return out; }
  let b = null;
  try { replay(spec, isObj(text) ? text : {}, lib, { inspect: (x) => (b = x) }); out.runs.replay = true; } catch (e) { out.runs.threw = String(e.message || e).slice(0, 200); }
  if (b) try { Object.assign(out, bench(b, spec, lib)); } catch (e) { out.runs.scored = `scoring failed: ${String(e.message || e).slice(0, 200)}`; }
  return out;
}
