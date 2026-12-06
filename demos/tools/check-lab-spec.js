#!/usr/bin/env node
/* =====================================================================
 *  check-lab-spec.js: a generated bench lab, checked: its structure
 *  against the library (lab/gen/schema.js check(), on lab/gen/library.json),
 *  then, when that finds no errors, its bench replayed in node
 *  (lab/gen/replay.js: rules, lapses, bores, readings, numbers in the text),
 *  then, with --run, the page itself.
 *
 *  Run:  node tools/check-lab-spec.js <name>                lab/gen/<name>/spec.json + text.json
 *        node tools/check-lab-spec.js <reply.json>          a model's { title, spec, text }
 *        node tools/check-lab-spec.js <name> --score [--run]
 *                                       recompute the lab's score (lab/gen/score.js) into its
 *                                       meta.json, no model call; its warnings are checked afresh,
 *                                       meta.problems stays what generation left
 *        node tools/check-lab-spec.js <name> --run [--port 8817]
 *                                       also load lab/gen/run.html?lab=<name> headless, jump
 *                                       to the end (as snapshot.js replay does) and report
 *                                       page errors. Needs the dev server, Playwright and network
 *
 *  As a module (tools/gen-lab.js): structural(spec, text) → problems (the
 *  replay's included), inventions(spec) → the substances and rules it declared
 *  and what it substituted, score(spec, text, opts) → lab/gen/score.js score(),
 *  rescore(name, { run, port }) → the score written into lab/gen/<name>/meta.json,
 *  run(name, { port }) → { errors, step, steps }. A problem is
 *  { level: 'error' | 'warn', where, msg }; only errors fail.
 *
 *  The checks are messages a model can act on, so gen-lab.js quotes them
 *  back on its one retry. library.json is regenerated with docs/LabSpec.md
 *  (tools/lab-reference.js); a stale one checks against yesterday's catalog.
 * ===================================================================== */
const fs = require('fs');
const path = require('path');

const DEMOS = path.join(__dirname, '..');
const GEN = path.join(DEMOS, 'lab', 'gen');

/** An ES module and the relative imports under it, as data: URLs (these .js files are modules that
 *  node would read as CommonJS by path). */
const inlined = new Map();
function moduleURL(file) {
  if (inlined.has(file)) return inlined.get(file);
  const src = fs.readFileSync(file, 'utf8').replace(/(from\s+)'(\.{1,2}\/[^']+)'/g, (m, f, rel) => f + JSON.stringify(moduleURL(path.resolve(path.dirname(file), rel))));
  const url = 'data:text/javascript,' + encodeURIComponent(src);
  inlined.set(file, url);
  return url;
}
let schema = null, bench = null, scoring = null;
async function load() {
  if (!schema) schema = await import(moduleURL(path.join(GEN, 'schema.js')));
  if (!bench) bench = await import(moduleURL(path.join(GEN, 'replay.js')));
  if (!scoring) scoring = await import(moduleURL(path.join(GEN, 'score.js')));
  return { ...schema, ...bench, ...scoring };
}
const library = () => JSON.parse(fs.readFileSync(path.join(GEN, 'library.json'), 'utf8'));

/** Problems with a generated spec and its text: structure first, then, with none that fail, the
 *  bench replayed. */
async function structural(spec, text) {
  const { check, replay } = await load();
  const lib = library(), out = check(spec, text, lib);
  if (out.some((p) => p.level === 'error')) return out;
  try { out.push(...replay(spec, text, lib)); } catch (e) { out.push({ level: 'warn', where: 'replay', msg: `the bench could not be replayed (${e.message}); its behaviour is unchecked` }); }
  return out;
}

/** The page: load it, jump to the end, collect page errors. */
async function run(name, { port = 8817 } = {}) {
  const { launch, openPage } = require('./shot.js');
  const browser = await launch();
  const errors = [];
  try {
    const { page } = await openPage(browser, `lab/gen/run.html?lab=${encodeURIComponent(name)}`, { port, dpr: 0.5, log: (m) => errors.push(m) });
    const r = await page.evaluate(async () => {
      if (!(window.LAB && LAB.lesson)) return { step: null, steps: 0 };
      await LAB.lesson.jumpTo(1e6);
      await new Promise((res) => setTimeout(res, 1500));
      // what the rules made of it: which ran where, and what each lapse stood for
      const B = LAB.B, end = B.spans[B.spans.length - 1][1];
      const rules = B.rules(end).map((o) => `${o.rule} in ${o.box} (${Math.round(o.k * 100)}%)`);
      const lapses = B.lapseOf.filter(Boolean).map((L) => ({ id: L.id, secs: Math.round(L.secs) }));
      return { step: LAB.lesson.step, steps: LAB.STEPS.length, rules, lapses };
    });
    await page.waitForTimeout(500);
    if (r.step == null && !errors.length) errors.push('the lab never started (no LAB.lesson)');
    const warnings = (r.lapses || []).filter((L) => !(L.secs > 0)).map((L) => `the lapse on '${L.id ?? 'the bench'}' stands for 0 s: no timed rule runs there, so nothing changes while it plays${L.id ? ' (one lapse with no obj waits for everything on the bench at once)' : ''}`);
    return { errors, warnings, ...r };
  } finally { await browser.close(); }
}

const fmt = (p) => `${p.level === 'error' ? 'ERROR' : 'warn '} ${p.where}: ${p.msg}`;

/** A lab name or a reply file → { name, spec, text }. */
function read(arg) {
  if (/\.json$/.test(arg) && fs.existsSync(arg)) {
    const j = JSON.parse(fs.readFileSync(arg, 'utf8'));
    return { name: null, spec: j.spec, text: j.text };
  }
  const dir = path.join(GEN, arg);
  return { name: arg, spec: JSON.parse(fs.readFileSync(path.join(dir, 'spec.json'), 'utf8')), text: JSON.parse(fs.readFileSync(path.join(dir, 'text.json'), 'utf8')) };
}

/** What a spec declared for itself (schema.js inventions): student-defined, logged with the lab. */
async function inventions(spec) { return (await load()).inventions(spec); }

/** The eval's score of a lab (lab/gen/score.js). */
async function score(spec, text, opts) { return (await load()).score(spec, text, library(), opts); }

/** An installed lab's score, recomputed and written into its meta.json; a lab with none gets one. */
async function rescore(name, { run: page = false, port = 8817 } = {}) {
  const { spec, text } = read(name), file = path.join(GEN, name, 'meta.json');
  const meta = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
  const problems = await structural(spec, text);
  const s = await score(spec, text, { problems, retried: meta.retried, usage: meta.usage, ms: meta.ms, model: meta.model, page: page ? await run(name, { port }) : null });
  if (!page && meta.score?.runs?.page) s.runs.page = meta.score.runs.page;   // the last page run stands until --run repeats it
  fs.writeFileSync(file, JSON.stringify({ ...meta, score: s }, null, 1) + '\n');
  return s;
}

module.exports = { structural, run, fmt, read, inventions, score, rescore };

if (require.main === module) (async () => {
  const args = process.argv.slice(2);
  const port = Number(args[args.indexOf('--port') + 1]) || 8817;
  const target = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--port');
  if (!target) { console.error('usage: check-lab-spec.js <name | reply.json> [--run] [--port N]'); process.exit(2); }
  if (args.includes('--score')) {
    const s = await rescore(target, { run: args.includes('--run'), port });
    console.log(JSON.stringify(s));
    process.exit(s.validates ? 0 : 1);
  }
  const { name, spec, text } = read(target);
  const problems = await structural(spec, text);
  for (const p of problems) console.log(fmt(p));
  const errs = problems.filter((p) => p.level === 'error').length;
  console.log(`${target}: ${errs} errors, ${problems.length - errs} warnings`);
  let bad = errs > 0;
  if (args.includes('--run')) {
    if (!name) { console.error('--run needs an installed lab name'); process.exit(2); }
    const r = await run(name, { port });
    console.log(`run: step ${r.step} of ${r.steps}  ${r.errors.length ? 'ERRORS:\n  ' + r.errors.join('\n  ') : 'ok'}`);
    console.log(`rules: ${(r.rules || []).join(', ') || 'none ran'}`);
    for (const w of r.warnings) console.log(`warn  run: ${w}`);
    bad = bad || r.errors.length > 0;
  }
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e.message || e); process.exit(2); });
