#!/usr/bin/env node
/* =====================================================================
 *  gen-lab.js: one generated bench lab, from docs/LabSpec.md alone
 *
 *  Run, from demos/:
 *    node tools/gen-lab.js "a teacher's request" --name <slug> [--provider gemini|anthropic] [--model m]
 *    node tools/gen-lab.js --from-file <reply.json> --name <slug>
 *    node tools/gen-lab.js "an edit request" --edit <slug> --name <new slug>   (the lab as it stands is in the turn)
 *    add --run [--port 8817] to load the installed lab headless after (check-lab-spec.js run)
 *    --think gives the model its own thinking; the default is low, for one turn under a minute
 *
 *  The eval for LabSpec.md, as gen-app.js is for Components.md: one call,
 *  the reference as the cached system prompt and the request as the turn,
 *  and the reply is one JSON object { title, spec, text } that the fixed
 *  page lab/gen/run.html?lab=<slug> runs. The reply is checked by
 *  tools/check-lab-spec.js (structure against lab/gen/library.json) and, on
 *  any error, asked for once more with the problems quoted. Then it is
 *  installed as lab/gen/<slug>/spec.json, text.json and meta.json (the
 *  request, the model, the bill, the substances and rules it invented and what it substituted,
 *  and the eval's score from lab/gen/score.js), whatever is left wrong, and the exit code
 *  says whether errors remain. A name may hold slashes (eval/<run>/<request>: tools/eval-labs.js).
 *
 *  --from-file installs a reply written elsewhere (an agent writing the JSON
 *  by hand) through the same checks and the same install, so a hand-written
 *  lab and Gemini's are judged alike.
 *
 *  Prints one JSON line: model served, ms, tokens, dollars, whether it
 *  retried, error and warning counts. That line is the cost model.
 *
 *  Key: GEMINI_API_KEY (or ANTHROPIC_API_KEY with --provider anthropic) from
 *  the nearest .env.local at or above the repo root. Never printed.
 * ===================================================================== */
const fs = require('fs');
const path = require('path');

const DEMOS = path.join(__dirname, '..');
const ROOT = path.join(DEMOS, '..');
for (let d = ROOT; ; d = path.dirname(d)) {   // a worktree reads the main checkout's
  const env = path.join(d, '.env.local');
  if (fs.existsSync(env)) {
    for (const line of fs.readFileSync(env, 'utf8').split('\n')) {
      const m = /^\s*([A-Z_]+)\s*=\s*(.*)\s*$/.exec(line);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
    break;
  }
  if (path.dirname(d) === d) break;
}

const args = process.argv.slice(2);
const flag = (name, takes) => {
  const i = args.indexOf(name);
  if (i < 0) return null;
  return takes ? args.splice(i, 2)[1] : (args.splice(i, 1), true);
};
const model    = flag('--model', true);
const provider = flag('--provider', true);
const FROM     = flag('--from-file', true);
const NAME     = flag('--name', true);
const EDIT     = flag('--edit', true);
const RUN      = flag('--run', false);
const PORT     = Number(flag('--port', true) || 8817);
const THINK    = flag('--think', false) ? 'default' : 'low';   // the model's own thinking, or low (the default: one turn under a minute)
const [request] = args;
if (!NAME || !/^[a-z0-9][a-z0-9-]*(\/[a-z0-9][a-z0-9-]*)*$/.test(NAME) || (!request && !FROM)) {
  console.error('usage: gen-lab.js "request" --name <slug> [--provider gemini|anthropic] [--model m] [--run --port N]\n       gen-lab.js --from-file <reply.json> --name <slug> [--run --port N]');
  process.exit(2);
}

const check = require('./check-lab-spec.js');
const REF = path.join(DEMOS, 'docs', 'LabSpec.md');

/* Byte-stable across runs, so the provider caches it. */
const SYSTEM = [
  'You write 3D bench labs for a college introductory biology class. A teacher describes a lab; you reply with one JSON object { "title", "spec", "text" } exactly as the reference below describes, and nothing else.',
  'Use only the props, verbs, substances, anchors and clips the reference lists. Write the procedure a student would follow at a real bench, with real amounts, and no timing.',
  '',
  fs.readFileSync(REF, 'utf8'),
].join('\n');

/* No response schema: spec and text are maps keyed by the lab's own ids, which a schema cannot
   say without forcing them empty (Gemini emitted {} for every one and thought for 160 s), so the
   model answers in JSON mode and check-lab-spec.js checks what a schema would and more. */
const SCHEMA = null;

function priced(p, usage, m) {
  const c = (p.priceOf && m ? p.priceOf(m) : p.PRICE) || {};
  return { ...usage, usd: ((usage.input || 0) * (c.input || 0) + (usage.output || 0) * (c.output || 0) + (usage.cached || 0) * (c.cached || 0) + (usage.written || 0) * (c.write || 0)) / 1e6 };
}
const sum = (a, b) => (a ? Object.fromEntries(Object.keys(b).map((k) => [k, (a[k] || 0) + (b[k] || 0)])) : b);
const errorsOf = (problems) => problems.filter((p) => p.level === 'error');

/** A reply's spec and text, with the title carried into the text if the model left it out. */
function shape(json) {
  const spec = json && json.spec, text = (json && json.text) || {};
  if (json && json.title && !text.title) text.title = json.title;
  return { title: (json && json.title) || text.title || NAME, spec, text };
}

/** An edit's turn: the installed lab as one { title, spec, text } object, then what the student asks. */
function editTurn(slug, ask) {
  const dir = path.join(DEMOS, 'lab', 'gen', slug), read = (f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  const text = read('text.json'), lab = { title: text.title, spec: read('spec.json'), text };
  return `This is the lab as it stands:\n${JSON.stringify(lab)}\n\nThe student asks for this change: ${ask}\n\nReply with the whole revised lab.`;
}

function install(r, meta) {
  const dir = path.join(DEMOS, 'lab', 'gen', NAME);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'spec.json'), JSON.stringify(r.spec, null, 1) + '\n');
  fs.writeFileSync(path.join(dir, 'text.json'), JSON.stringify(r.text, null, 1) + '\n');
  fs.writeFileSync(path.join(dir, 'meta.json'), JSON.stringify(meta, null, 1) + '\n');
  return path.relative(DEMOS, dir);
}

(async () => {
  let reply, problems, usage = null, served = 'file', retried = false, first = null;
  const t0 = Date.now();
  if (FROM) {
    reply = shape(JSON.parse(fs.readFileSync(FROM, 'utf8')));
    problems = await check.structural(reply.spec, reply.text);
  } else {
    if (model) process.env[(provider || process.env.AI_PROVIDER || 'gemini') === 'anthropic' ? 'ANTHROPIC_MODEL' : 'GEMINI_MODEL'] = model;
    const p = require(path.join(ROOT, 'api/_providers/index.js')).pick(provider, true);
    const m = model || p.model;
    const ask = async (content) => {
      const o = await p.ask({ system: SYSTEM, schema: SCHEMA, max: 16000, thinking: THINK, model: m, messages: [{ role: 'user', content }] });
      usage = sum(usage, priced(p, o.usage, m));
      served = o.served;
      return shape(o.json);
    };
    const req = EDIT ? editTurn(EDIT, request) : `Request: ${request}`;
    reply = await ask(req);
    problems = await check.structural(reply.spec, reply.text);
    if (errorsOf(problems).length) {
      retried = true;
      first = problems;
      reply = await ask(`${req}\n\nA previous attempt had these problems:\n${errorsOf(first).map((x) => `- ${x.where}: ${x.msg}`).join('\n')}\n\nWrite the whole lab again without them.`);
      problems = await check.structural(reply.spec, reply.text);
    }
  }
  const ms = Date.now() - t0;
  const errs = errorsOf(problems);
  const u = usage || {};
  const invented = reply.spec ? await check.inventions(reply.spec) : { substances: [], recipes: [], rules: [], substitutes: [] };   // student-defined, prepped or swapped: what the library should learn next
  const meta = { request: request || null, edit: EDIT || undefined, from: FROM || null, model: served, ms, usage, retried, first, problems, invented };
  const out = install(reply, meta);
  let run, page = null;
  if (RUN) { page = await check.run(NAME, { port: PORT }); run = { errors: page.errors, step: `${page.step} of ${page.steps}`, rules: page.rules, warnings: page.warnings }; }
  install(reply, { ...meta, score: await check.score(reply.spec, reply.text, { problems, retried, usage, ms, model: served, page }) });
  for (const x of problems) console.error(check.fmt(x));
  console.log(JSON.stringify({
    model: served, ms, input: u.input || 0, cached: u.cached || 0, written: u.written || 0, output: u.output || 0,
    usd: u.usd == null ? undefined : Number(u.usd.toFixed(4)), retried: retried || undefined,
    errors: errs.length, warnings: problems.length - errs.length, invented: invented.substances.length + invented.recipes.length + invented.rules.length + invented.substitutes.length ? invented : undefined, run, title: reply.title, out,
    page: `/demos/lab/gen/run.html?lab=${NAME}`,
  }));
  if (errs.length || (run && run.errors.length)) process.exit(1);
})().catch((e) => { console.error(e.message || e); process.exit(1); });
