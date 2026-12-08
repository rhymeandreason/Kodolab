#!/usr/bin/env node
/* =====================================================================
 *  lab-deps.js: which bench labs and generated fixtures a change can
 *  reach, from each one's static import graph, so tools/snapshot.js
 *  compare re-records only those.
 *
 *  Run:  node tools/lab-deps.js [--since <ref>]    what the working tree's
 *                                                  changes since ref (HEAD) reach
 *
 *  As a module: graph(entries) → Set of absolute paths; changed(since) →
 *  absolute paths changed in the working tree since ref, untracked included;
 *  reach(files) → { labs: Map lab → [files], fixtures: [names] | null,
 *  unreached: [files] }. fixtures is null when nothing the generated-lab
 *  checker reads changed, else the lab/gen fixtures to recheck (all of them
 *  when the library or the checker changed).
 *
 *  The graph follows what a file names as a literal: ES `from` and
 *  `import()`, `<script src>`, and `new URL(...)`; a path from / is the repo
 *  root, as the dev server serves it, and a bare specifier ('three') is the
 *  CDN's. A lab also owns every file in its own folder. It over-selects (a
 *  lab importing thermal.js need not run the code that changed) and never
 *  under-selects for code reached by literal paths; a path built at run time
 *  is invisible, so a file no lab reaches is listed, for a human to judge.
 * ===================================================================== */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const DEMOS = path.join(__dirname, '..');
const ROOT = path.join(DEMOS, '..');
const LAB_DIR = path.join(DEMOS, 'lab');
const GEN = path.join(LAB_DIR, 'gen');

const REFS = /(?:\bfrom\s*|\bimport\s*\(\s*|\bsrc\s*=\s*|new URL\(\s*)['"`]([^'"`$\s]+)['"`]/g;
function resolve(from, ref) {
  if (/^[a-z]+:/i.test(ref)) return null;
  if (ref.startsWith('/')) return path.join(ROOT, ref.split(/[?#]/)[0]);
  if (!ref.startsWith('.') && !/\.(m?js|json|html)$/.test(ref)) return null;   // a bare specifier
  return path.resolve(path.dirname(from), ref.split(/[?#]/)[0]);
}
/** Every file reachable from entries by literal imports and script tags. */
function graph(entries) {
  const seen = new Set(), stack = [...entries];
  while (stack.length) {
    const f = stack.pop();
    if (seen.has(f) || !fs.existsSync(f) || !fs.statSync(f).isFile()) continue;
    seen.add(f);
    if (!/\.(m?js|html)$/.test(f)) continue;
    for (const m of fs.readFileSync(f, 'utf8').matchAll(REFS)) { const r = resolve(f, m[1]); if (r) stack.push(r); }
  }
  return seen;
}

const git = (args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' });
/** Absolute paths changed in the working tree since ref, untracked files included. */
function changed(since = 'HEAD') {
  const names = [...git(['diff', '--name-only', since]).split('\n'), ...git(['ls-files', '--others', '--exclude-standard']).split('\n')];
  return [...new Set(names.filter(Boolean))].map((n) => path.join(ROOT, n));
}

const benchLabs = () => fs.readdirSync(LAB_DIR).filter((d) => {
  const p = path.join(LAB_DIR, d);
  return fs.statSync(p).isDirectory() && fs.readdirSync(p).some((f) => f.endsWith('-lab.html'));
}).sort();
const fixtures = () => fs.readdirSync(GEN).filter((d) => fs.existsSync(path.join(GEN, d, 'spec.json'))).sort();

function labGraph(lab) {
  const dir = path.join(LAB_DIR, lab);
  const g = graph(fs.readdirSync(dir).filter((f) => f.endsWith('-lab.html')).map((f) => path.join(dir, f)));
  return { g, dir };
}
/* What the generated-lab checker reads: the page, the validator and replay, the library, the checker. */
function checkerGraph() {
  return graph([path.join(GEN, 'run.html'), ...['schema.js', 'replay.js', 'score.js'].map((f) => path.join(GEN, f)),
    path.join(GEN, 'library.json'), path.join(DEMOS, 'tools', 'check-lab-spec.js'), path.join(ROOT, 'api', '_lab-builder.js')]);
}

function reach(files) {
  const labs = new Map(), used = new Set();
  for (const lab of benchLabs()) {
    const { g, dir } = labGraph(lab);
    const hit = files.filter((f) => g.has(f) || f.startsWith(dir + path.sep));
    if (hit.length) { labs.set(lab, hit); hit.forEach((f) => used.add(f)); }
  }
  const cg = checkerGraph(), all = files.filter((f) => cg.has(f));
  all.forEach((f) => used.add(f));
  const own = fixtures().filter((n) => files.some((f) => f.startsWith(path.join(GEN, n) + path.sep) && (used.add(f), true)));
  const fx = all.length ? fixtures() : own.length ? own : null;
  const tools = new Set(['snapshot.js', 'shot.js'].map((f) => path.join(DEMOS, 'tools', f)));
  const unreached = files.filter((f) => !used.has(f) && /\.(m?js|json|html)$/.test(f) && f.startsWith(DEMOS + path.sep) && !f.startsWith(path.join(DEMOS, 'tools') + path.sep));
  if (files.some((f) => tools.has(f))) for (const lab of benchLabs()) if (!labs.has(lab)) labs.set(lab, ['(the snapshot tool changed)']);
  return { labs, fixtures: fx, unreached };
}

module.exports = { graph, changed, reach, benchLabs, fixtures, ROOT, DEMOS };

if (require.main === module) {
  const i = process.argv.indexOf('--since'), since = i > 0 ? process.argv[i + 1] : 'HEAD';
  const rel = (f) => path.relative(DEMOS, f);
  const { labs, fixtures: fx, unreached } = reach(changed(since));
  console.log(`bench labs (${labs.size} of ${benchLabs().length}):`);
  for (const [lab, fs_] of labs) console.log(`  ${lab.padEnd(16)} ${fs_.slice(0, 3).map(rel).join(', ')}${fs_.length > 3 ? ` +${fs_.length - 3}` : ''}`);
  console.log(`generated fixtures: ${fx ? fx.join(' ') : 'none'}`);
  if (unreached.length) console.log(`reached by no lab: ${unreached.map(rel).join(', ')}`);
}
