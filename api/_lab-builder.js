/* =============================================================================
 *  api/_lab-builder.js — one bench lab from the lab reference, and every edit after
 * =============================================================================
 *  The lab counterpart of `_builder.js`, with the same rule: `demos/tools/gen-lab.js`
 *  (the eval) and the builder endpoint (the product) are two transports over these
 *  calls, so neither holds a prompt and they cannot drift into two ideas of what
 *  the model is told.
 *
 *  THE MODEL SEES ONE DOCUMENT. `demos/docs/LabSpec.md` is the system prompt,
 *  byte-stable, so the provider caches it. The turn is the request, or for an
 *  edit the lab as it stands plus the request. The reply is one JSON object
 *  { title, spec, text }: plain data that `lab/gen/boot.js` runs, so the model
 *  writes no code.
 *
 *  NO RESPONSE SCHEMA. spec and text are maps keyed by the lab's own ids, which a
 *  schema cannot say without forcing them empty (Gemini emitted {} for every one
 *  and thought for 160 s), so the model answers in JSON mode and `check` tests
 *  what a schema would and more.
 *
 *  RETRY ONCE ON AN ERROR. `check` is the structure against `lab/gen/library.json`
 *  (`lab/gen/schema.js` check()), then, with no errors, the bench replayed in node
 *  (`lab/gen/replay.js`). Any error is quoted back for one more attempt; what is
 *  left after that is returned, not hidden. Warnings never retry.
 *
 *  A LAB IS STORED AS ONE PAGE. `toPage` writes { title, spec, text } as an HTML
 *  document with the JSON inline and `lab/gen/boot.js` to run it, so the builder's
 *  storage, versions, remix and viewer take it like any app. Its paths are
 *  relative to `demos/build/`, the `<base>` `build/apps-client.js` splices in.
 *  `fromPage` reads the three back, for the edit turn. spec.substitutes and the
 *  inventions stay in the JSON: the editor shows them beside the app, the page
 *  shows only the student-defined pill.
 *
 *  The lab code is ES modules that node would read as CommonJS by path, so `lib`
 *  imports them as data: URLs with their relative imports inlined the same way.
 * ========================================================================== */
'use strict';

const fs   = require('fs');
const path = require('path');
const providers = require('./_providers/index.js');

const DEMOS     = path.join(__dirname, '..', 'demos');
const GEN       = path.join(DEMOS, 'lab', 'gen');
const REFERENCE = path.join(DEMOS, 'docs', 'LabSpec.md');
const MAX_OUT   = 16000;

/* Read per call, as _builder.js reads Components.md: a regenerated reference
 * reaches the next build without a restart. */
function system() {
  return [
    'You write 3D bench labs for a college introductory biology class. A teacher describes a lab; you reply with one JSON object { "title", "spec", "text" } exactly as the reference below describes, and nothing else.',
    'Use only the props, verbs, substances, anchors and clips the reference lists. Write the procedure a student would follow at a real bench, with real amounts, and no timing.',
    '',
    fs.readFileSync(REFERENCE, 'utf8'),
  ].join('\n');
}

/* ---- the lab code, from node ------------------------------------------- */

const inlined = new Map();
function moduleURL(file) {
  if (inlined.has(file)) return inlined.get(file);
  const src = fs.readFileSync(file, 'utf8').replace(/(from\s+)'(\.{1,2}\/[^']+)'/g, (m, f, rel) => f + JSON.stringify(moduleURL(path.resolve(path.dirname(file), rel))));
  const url = 'data:text/javascript,' + encodeURIComponent(src);
  inlined.set(file, url);
  return url;
}
let loaded = null;
/** schema.js, replay.js and score.js's exports, merged. */
async function lib() {
  if (!loaded) {
    const [a, b, c] = await Promise.all(['schema.js', 'replay.js', 'score.js'].map((f) => import(moduleURL(path.join(GEN, f)))));
    loaded = { ...a, ...b, ...c };
  }
  return loaded;
}
const library = () => JSON.parse(fs.readFileSync(path.join(GEN, 'library.json'), 'utf8'));

/** Problems with a spec and its text, [{ level: 'error' | 'warn', where, msg }]: structure first,
 *  then, with none that fail, the bench replayed. */
async function check(spec, text) {
  const { check: structure, replay } = await lib();
  const L = library(), out = structure(spec, text, L);
  if (out.some((p) => p.level === 'error')) return out;
  try { out.push(...replay(spec, text, L)); } catch (e) { out.push({ level: 'warn', where: 'replay', msg: `the bench could not be replayed (${e.message}); its behaviour is unchecked` }); }
  return out;
}

/** What a spec declared, prepped or swapped (schema.js inventions): student-defined. */
async function inventions(spec) {
  return spec ? (await lib()).inventions(spec) : { substances: [], recipes: [], rules: [], substitutes: [] };
}

const errorsOf = (problems) => problems.filter((p) => p.level === 'error');
const fmt = (p) => `${p.level === 'error' ? 'ERROR' : 'warn '} ${p.where}: ${p.msg}`;

/* ---- the turn ----------------------------------------------------------- */

/** A reply's spec and text, with the title carried into the text if the model left it out. */
function shape(json, fallback) {
  const spec = json && json.spec, text = (json && json.text) || {};
  if (json && json.title && !text.title) text.title = json.title;
  return { title: (json && json.title) || text.title || fallback, spec, text };
}

function editTurn(lab, request) {
  return `This is the lab as it stands:\n${JSON.stringify({ title: lab.text.title, spec: lab.spec, text: lab.text })}\n\nThe student asks for this change: ${request}\n\nReply with the whole revised lab.`;
}

/* Priced as `usd`, the key meta.json and gen-lab's cost line carry. */
function priced(p, usage, m) {
  const c = (p.priceOf && m ? p.priceOf(m) : p.PRICE) || {};
  return { ...usage, usd: ((usage.input || 0) * (c.input || 0) + (usage.output || 0) * (c.output || 0) + (usage.cached || 0) * (c.cached || 0) + (usage.written || 0) * (c.write || 0)) / 1e6 };
}
const sum = (a, b) => (a ? Object.fromEntries(Object.keys(b).map((k) => [k, (a[k] || 0) + (b[k] || 0)])) : b);

/* A listed model needs a chooser, as in _builder.js. A bench may also name any model of its
 * provider, so the eval can try one before it is offered. */
function resolve({ provider, model, bench, chooser }) {
  if (model && providers.MODELS.some((x) => x.id === model)) return providers.forModel(model, chooser || bench);
  const p = providers.pick(provider, bench);
  if (model && !bench) throw new Error(`no model named "${model}" is offered`);
  return { p, model: model || p.model };
}

/**
 * One lab turn: a draft from `request`, or with `lab` ({ title, spec, text }, e.g. fromPage's) an
 * edit of it. `think`: 'low' (the default, one turn under a minute) or 'default'.
 * → { title, spec, text, problems, first, retried, invented, provider, model, usage, ms }
 *   `first` is the first attempt's problems when it retried. Throws only when no reply came.
 */
async function turn({ request, lab, provider, model, bench, chooser, think = 'low', fallbackTitle = 'Lab' }) {
  const { p, model: m } = resolve({ provider, model, bench, chooser });
  const sys = system(), t0 = Date.now();
  let usage = null, served = null;
  const ask = async (content) => {
    const o = await p.ask({ system: sys, schema: null, max: MAX_OUT, thinking: think, model: m, messages: [{ role: 'user', content }] });
    usage = sum(usage, priced(p, o.usage, m));
    served = o.served;
    return shape(o.json, fallbackTitle);
  };
  const req = lab ? editTurn(lab, request) : `Request: ${request}`;
  let reply = await ask(req), problems = await check(reply.spec, reply.text), first = null;
  if (errorsOf(problems).length) {
    first = problems;
    reply = await ask(`${req}\n\nA previous attempt had these problems:\n${errorsOf(first).map((x) => `- ${x.where}: ${x.msg}`).join('\n')}\n\nWrite the whole lab again without them.`);
    problems = await check(reply.spec, reply.text);
  }
  return { ...reply, problems, first, retried: !!first, invented: await inventions(reply.spec),
           provider: p.id, model: served, usage, ms: Date.now() - t0 };
}

/* ---- the stored page ---------------------------------------------------- */

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const unesc = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
/* JSON inside <script> may not hold `</script` or `<!--`; escaping every `<` keeps it the same JSON. */
const inline = (x) => JSON.stringify(x, null, 1).replace(/</g, '\\u003c');

/** { title, spec, text } → one HTML document that runs the lab. */
function toPage({ title, spec, text }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title || (text && text.title) || 'Lab')}</title>
<script src="../lab/page.js"></script>
</head>
<body>
<div id="app"></div>
<script type="application/json" id="lab-spec">
${inline(spec)}
</script>
<script type="application/json" id="lab-text">
${inline(text)}
</script>
<script type="module">
import { boot, inlined } from '../lab/gen/boot.js';
boot(inlined());
</script>
</body>
</html>
`;
}

/** A page toPage wrote (history comment and spliced head and all) → { title, spec, text }, or null. */
function fromPage(html) {
  const json = (id) => {
    const m = new RegExp(`<script type="application/json" id="${id}">([\\s\\S]*?)</script>`).exec(html);
    return m ? JSON.parse(m[1]) : undefined;
  };
  const spec = json('lab-spec'), text = json('lab-text');
  if (spec === undefined) return null;
  const t = /<title>([\s\S]*?)<\/title>/.exec(html);
  return { title: t ? unesc(t[1]) : (text && text.title) || '', spec, text };
}

/** Whether a stored page is a lab, so an edit follows the stored kind. */
const isLab = (html) => /<script type="application\/json" id="lab-spec">/.test(String(html || ''));

module.exports = { turn, check, inventions, toPage, fromPage, isLab, system, lib, library, shape, fmt, errorsOf, REFERENCE };
