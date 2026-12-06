#!/usr/bin/env node
/* =====================================================================
 *  eval-labs.js: the request eval for generated bench labs
 *  (docs/Architecture.md §9): student requests through tools/gen-lab.js,
 *  each lab scored (lab/gen/score.js), one scorecard for the set.
 *
 *  Run, from demos/:
 *    node tools/eval-labs.js                       every lab/gen/requests/*.md
 *    node tools/eval-labs.js --only brody-enzymes-temperature,nia-eggshell-soda
 *    node tools/eval-labs.js --sample 3 [--seed 1] [--list]
 *                                 N spread across the README's buckets; --list prints the pick
 *                                 and calls nothing
 *    --run <name>    the run folder, lab/gen/eval/<name>/ (default: today's date)
 *    --concurrency 3 · --provider · --model   passed to gen-lab.js
 *    --page [--port 8817]         also load each lab headless (gen-lab.js --run)
 *    --rescore                    no model calls: rescore every lab in the run folder, rewrite
 *                                 the scorecard
 *    --fixtures                   no model calls: rescore lab/gen/<fixture>/ (meta.json gets a
 *                                 score) into lab/gen/eval/fixtures/scorecard.md
 *
 *  Each request becomes lab/gen/eval/<run>/<request basename>/, served at
 *  /demos/lab/gen/run.html?lab=eval/<run>/<basename>. edit-<fixture>-*.md runs
 *  with --edit <fixture>. Resumable: a request whose lab has a score is
 *  skipped; a failure (API error, unparsable reply) is written as a scored
 *  row with `failed` and tried again next time.
 *
 *  Writes lab/gen/eval/<run>/scorecard.md and .json: the gap ranking (inert
 *  substances, plain-water pours, substitutes, warning classes, inventions,
 *  each counted across the set) and totals above one row per request, its
 *  bucket and Inventory row read from requests/README.md's table. The four
 *  planted-hypothesis requests get the lab's sentences that state an outcome,
 *  for a human to judge whether the student's wrong expectation went in as fact.
 * ===================================================================== */
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const DEMOS = path.join(__dirname, '..');
const GEN = path.join(DEMOS, 'lab', 'gen');
const REQ = path.join(GEN, 'requests');
const EVAL = path.join(GEN, 'eval');
const PLANTED = ['brody', 'jasmine', 'nia', 'hannah'];   // a student's wrong expectation, on purpose

const args = process.argv.slice(2);
const flag = (name, takes) => { const i = args.indexOf(name); return i < 0 ? null : takes ? args[i + 1] : true; };
const RUN = flag('--run', true) || new Date().toLocaleDateString('en-CA');
const CONC = Math.max(1, Number(flag('--concurrency', true)) || 3);
const PORT = flag('--port', true) || '8817';

const check = require('./check-lab-spec.js');
const readJSON = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));

/* ---------- the request set ---------- */

/** requests/README.md's table: file → { student, row, bucket }. */
function table() {
  const out = {};
  for (const line of fs.readFileSync(path.join(REQ, 'README.md'), 'utf8').split('\n')) {
    const c = line.split('|').map((x) => x.trim());
    if (c.length > 5 && /\.md$/.test(c[1])) out[c[1].replace(/\.md$/, '')] = { student: c[2], row: c[3], bucket: c[4] };
  }
  return out;
}
const requests = () => fs.readdirSync(REQ).filter((f) => f.endsWith('.md') && f !== 'README.md').map((f) => f.replace(/\.md$/, '')).sort();
const fixtures = () => fs.readdirSync(GEN).filter((d) => fs.existsSync(path.join(GEN, d, 'spec.json'))).sort();
/** The fixture an edit request runs against: the longest lab name after `edit-`. */
const fixtureOf = (base) => (base.startsWith('edit-') ? fixtures().filter((f) => base.startsWith(`edit-${f}-`)).sort((a, b) => b.length - a.length)[0] || null : null);

function rng(seed) {
  let h = 2166136261;
  for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => { h += 0x6d2b79f5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const shuffle = (xs, r) => { xs = xs.slice(); for (let i = xs.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [xs[i], xs[j]] = [xs[j], xs[i]]; } return xs; };

/** N requests, one bucket at a time in a seeded order, so a small sample spans the buckets. */
function sample(n, seed) {
  const T = table(), r = rng(seed), by = {};
  for (const b of requests()) (by[T[b]?.bucket || '-'] ||= []).push(b);
  const queues = shuffle(Object.keys(by).sort(), r).map((k) => shuffle(by[k], r)), out = [];
  while (out.length < n && queues.some((q) => q.length)) for (const q of queues) if (q.length && out.length < n) out.push(q.shift());
  return out;
}

/* ---------- running ---------- */

const dirOf = (base) => path.join(EVAL, RUN, base);
const done = (base) => { const f = path.join(dirOf(base), 'meta.json'); if (!fs.existsSync(f)) return false; const m = readJSON(f); return !!m.score && !m.failed; };

function gen(base) {
  return new Promise((resolve) => {
    const request = fs.readFileSync(path.join(REQ, `${base}.md`), 'utf8').trim(), edit = fixtureOf(base);
    const a = [path.join(__dirname, 'gen-lab.js'), request, '--name', `eval/${RUN}/${base}`];
    if (edit) a.push('--edit', edit);
    if (flag('--page')) a.push('--run', '--port', PORT);
    for (const f of ['--provider', '--model']) if (flag(f, true)) a.push(f, flag(f, true));
    const t0 = Date.now();
    const p = spawn(process.execPath, a, { cwd: DEMOS });
    let out = '', err = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (err += d));
    p.on('close', (code) => {
      const f = path.join(dirOf(base), 'meta.json');
      const fresh = fs.existsSync(f) && fs.statSync(f).mtimeMs >= t0;
      if (!fresh) {   // gen-lab.js stopped before installing: the call or the reply failed
        const msg = (err.trim().split('\n').filter(Boolean).pop() || `exit ${code}`).slice(0, 300);
        fs.mkdirSync(dirOf(base), { recursive: true });
        fs.writeFileSync(f, JSON.stringify({ request, edit: edit || undefined, failed: msg, ms: Date.now() - t0, score: { validates: false, runs: { replay: false, threw: msg }, failed: msg } }, null, 1) + '\n');
      }
      const line = out.trim().split('\n').pop() || '';
      console.log(`${fresh ? (code ? 'errors' : 'ok    ') : 'FAILED'} ${base}${edit ? ` (edit ${edit})` : ''}  ${fresh ? line.slice(0, 160) : readJSON(f).failed}`);
      resolve();
    });
  });
}

async function pool(items, n, f) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) await f(items[i++]); }));
}

/* ---------- the scorecard ---------- */

const OUTCOME = /(?<!\byou )\b(will|would|should|turns?|turned|stays?|faster|slower|more|less|gains?|loses?|increases?|decreases?|positive|negative|because|means)\b/i;
/** The lab's sentences that state an outcome, intro and notes first. */
function outcomes(text) {
  const strs = [];
  const walk = (x, p) => { if (typeof x === 'string') strs.push([p, x.replace(/<[^>]*>/g, '')]); else if (Array.isArray(x)) x.forEach((y, i) => walk(y, `${p}[${i}]`)); else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) if (k !== 'objects' && k !== 'props') walk(v, `${p}.${k}`); };
  walk(text || {}, 'text');
  const rank = (p) => ['text.intro', 'text.why', 'text.complete', 'text.phases', 'text.steps'].findIndex((k) => p.startsWith(k)) >>> 0;
  const seen = new Set(), out = [];
  for (const [p, s] of strs.sort((a, b) => rank(a[0]) - rank(b[0]))) for (const sent of s.split(/(?<=[.!?])\s+/)) if (OUTCOME.test(sent) && sent.split(/\s+/).length >= 5 && !seen.has(sent)) { seen.add(sent); out.push(sent.trim()); }
  return out.slice(0, 4);
}

function rowOf(base, dir, T) {
  const meta = fs.existsSync(path.join(dir, 'meta.json')) ? readJSON(path.join(dir, 'meta.json')) : {};
  const s = meta.score || {};
  const key = T[base] ? base : Object.keys(T).filter((k) => base.startsWith(k)).sort((a, b) => b.length - a.length)[0];
  const t = T[key] || {};
  const text = fs.existsSync(path.join(dir, 'text.json')) ? readJSON(path.join(dir, 'text.json')) : null;
  const planted = PLANTED.some((p) => base.startsWith(`${p}-`));
  const inv = s.invented || meta.invented || { substances: [], rules: [], substitutes: [] };
  return {
    request: base, lab: path.relative(GEN, dir), bucket: t.bucket || '-', row: t.row || '-', failed: meta.failed || null,
    validates: !!s.validates, errors: s.errors ?? null, retried: !!s.retried, replay: !!(s.runs && s.runs.replay), threw: s.runs?.threw || null,
    page: s.runs?.page ? s.runs.page.ok : null,
    rules: (s.rules?.fired || []).map((r) => ({ rule: r.rule, declared: r.declared, k: r.k })), idle: s.rules?.idle || [],
    inert: s.inert || [], water: s.water || [], substitutes: inv.substitutes, invented: { substances: inv.substances, rules: inv.rules },
    warnings: s.warnings || {}, verbs: s.verbs || {}, usd: s.usd ?? null, ms: s.ms ?? meta.ms ?? null,
    outcomes: planted && text ? outcomes(text) : null,
  };
}

const WATERY = /water|wash|distilled|deioni[sz]ed|tap/i;
function gaps(rows) {
  const count = (pairs) => { const m = new Map(); for (const [k, lab, extra] of pairs) { const e = m.get(k) || { key: k, n: 0, labs: [], ...extra }; if (!e.labs.includes(lab)) { e.labs.push(lab); e.n++; } m.set(k, e); } return [...m.values()].sort((a, b) => b.n - a.n || a.key.localeCompare(b.key)); };
  const warnTotals = new Map();
  for (const r of rows) for (const [k, v] of Object.entries(r.warnings)) warnTotals.set(k, (warnTotals.get(k) || 0) + v);
  return {
    inert: count(rows.flatMap((r) => r.inert.map((x) => [x.substance, r.request, { declared: x.declared }]))),
    water: count(rows.flatMap((r) => r.water.filter((w) => !WATERY.test(w.name)).map((w) => [w.name, r.request]))),
    substitutes: count(rows.flatMap((r) => r.substitutes.map((x) => [x.asked.toLowerCase(), r.request, { used: x.used || '(left out)' }]))),
    warnings: count(rows.flatMap((r) => Object.keys(r.warnings).map((k) => [k, r.request, { total: warnTotals.get(k) }]))),
    substances: count(rows.flatMap((r) => r.invented.substances.map((x) => [x, r.request]))),
    rules: count(rows.flatMap((r) => r.invented.rules.map((x) => [x, r.request]))),
    fired: count(rows.flatMap((r) => r.rules.filter((x) => !x.declared && x.k > 0).map((x) => [x.rule, r.request]))),
  };
}

function totals(rows) {
  const n = rows.length, pct = (k) => (n ? Math.round((100 * k) / n) : 0), sum = (f) => rows.reduce((a, r) => a + (f(r) || 0), 0);
  const paged = rows.filter((r) => r.page != null);
  return {
    requests: n, failed: rows.filter((r) => r.failed).length,
    usd: Math.round(sum((r) => r.usd) * 1e4) / 1e4, secs: Math.round(sum((r) => r.ms) / 1000),
    validates: pct(rows.filter((r) => r.validates).length), replays: pct(rows.filter((r) => r.replay).length),
    page: paged.length ? Math.round((100 * paged.filter((r) => r.page).length) / paged.length) : null,
    anyRule: pct(rows.filter((r) => r.rules.some((x) => x.k > 0)).length), libraryRule: pct(rows.filter((r) => r.rules.some((x) => !x.declared && x.k > 0)).length),
    retried: pct(rows.filter((r) => r.retried).length),
  };
}

const cell = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
const short = (s, n = 110) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
function markdown(name, rows) {
  const T = totals(rows), G = gaps(rows), L = [];
  const list = (title, xs, fmt) => { L.push(`### ${title}`, ''); if (!xs.length) L.push('none', ''); else { L.push(...xs.slice(0, 25).map(fmt), ''); } };
  const labs = (x) => x.labs.slice(0, 4).join(', ') + (x.labs.length > 4 ? ` +${x.labs.length - 4}` : '');
  L.push(`# Request eval: ${name}`, '');
  L.push(`${T.requests} requests, ${T.failed} failed. $${T.usd}, ${T.secs} s of generation. Validate ${T.validates}%, replay ${T.replays}%${T.page != null ? `, page ${T.page}%` : ''}, any rule fires ${T.anyRule}% (a library rule ${T.libraryRule}%), retried ${T.retried}%.`, '');
  L.push('## Gaps, by how many labs', '');
  list('Inert substances (in a container, read by no rule)', G.inert, (x) => `- **${x.n}** ${x.key}${x.declared ? ' (declared)' : ''}: ${labs(x)}`);
  list('Plain-water pours from a labelled source', G.water, (x) => `- **${x.n}** ${x.key}: ${labs(x)}`);
  list('Substituted or left out (asked → used)', G.substitutes, (x) => `- **${x.n}** ${x.key} → ${x.used}: ${labs(x)}`);
  list('Warning classes', G.warnings, (x) => `- **${x.n}** (${x.total}×) ${x.key}`);
  list('Declared substances', G.substances, (x) => `- **${x.n}** ${x.key}`);
  list('Declared rules', G.rules, (x) => `- **${x.n}** ${x.key}`);
  list('Library rules that fired', G.fired, (x) => `- **${x.n}** ${x.key}`);
  L.push('## Labs', '', '| Request | Bucket | Inventory row | Valid | Runs | Rules fired | Inert | Water pours | Substitutes | Warnings | $ | Planted: outcome text |', '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const r of rows) {
    const runs = r.failed ? `failed: ${short(r.failed, 60)}` : r.replay ? (r.page == null ? 'yes' : r.page ? 'yes, page' : 'page errors') : `no: ${short(r.threw || '', 60)}`;
    const rules = r.rules.map((x) => `${x.rule}${x.declared ? '*' : ''}${x.k < 1 ? ` ${Math.round(x.k * 100)}%` : ''}`).concat(r.idle.map((x) => `${x}* idle`)).join(', ') || 'none';
    const warns = Object.values(r.warnings).reduce((a, b) => a + b, 0);
    L.push(`| [${r.request}](../../${r.lab}/) | ${cell(r.bucket)} | ${cell(r.row)} | ${r.failed ? '-' : r.validates ? 'yes' : `no (${r.errors})`}${r.retried ? ', retried' : ''} | ${cell(runs)} | ${cell(rules)} | ${cell(r.inert.map((x) => x.substance).join(', '))} | ${cell(r.water.map((w) => w.name).join(', '))} | ${cell(r.substitutes.map((x) => x.asked).join('; '))} | ${warns} | ${r.usd ?? ''} | ${cell((r.outcomes || []).map((s) => `"${short(s)}"`).join(' '))} |`);
  }
  L.push('', '`*` a declared rule. A rule short of 100% had not finished when the lab ended. Open a lab at `/demos/lab/gen/run.html?lab=<lab>`.', '');
  return { md: L.join('\n'), json: { run: name, at: new Date().toISOString(), totals: T, gaps: G, rows } };
}

function scorecard(name, labs) {
  const T = table(), rows = labs.map(([base, dir]) => rowOf(base, dir, T));
  const out = path.join(EVAL, name);
  fs.mkdirSync(out, { recursive: true });
  const { md, json } = markdown(name, rows);
  fs.writeFileSync(path.join(out, 'scorecard.md'), md);
  fs.writeFileSync(path.join(out, 'scorecard.json'), JSON.stringify(json, null, 1) + '\n');
  console.log(`${path.relative(DEMOS, path.join(out, 'scorecard.md'))}: ${json.totals.requests} labs, $${json.totals.usd}, validate ${json.totals.validates}%, any rule ${json.totals.anyRule}%`);
}

/* ---------- main ---------- */

(async () => {
  if (flag('--fixtures')) {
    const fx = fixtures();
    for (const f of fx) await check.rescore(f);
    return scorecard('fixtures', fx.map((f) => [f, path.join(GEN, f)]));
  }
  const all = requests();
  let pick = flag('--only', true) ? flag('--only', true).split(',').map((s) => s.trim().replace(/\.md$/, '')) : flag('--sample', true) ? sample(Number(flag('--sample', true)), flag('--seed', true) || '1') : all;
  const unknown = pick.filter((b) => !all.includes(b));
  if (unknown.length) { console.error(`no request ${unknown.join(', ')} in lab/gen/requests`); process.exit(2); }
  for (const b of pick) if (b.startsWith('edit-') && !fixtureOf(b)) { console.error(`${b}: no fixture in lab/gen matches it`); process.exit(2); }
  if (flag('--list')) { for (const b of pick) console.log(`${b}  ${table()[b]?.bucket || '-'}${fixtureOf(b) ? `  (edit ${fixtureOf(b)})` : ''}`); return; }
  if (flag('--rescore')) {
    const have = fs.existsSync(path.join(EVAL, RUN)) ? fs.readdirSync(path.join(EVAL, RUN)).filter((b) => fs.existsSync(path.join(dirOf(b), 'spec.json'))) : [];
    for (const b of have) await check.rescore(`eval/${RUN}/${b}`, { run: !!flag('--page'), port: Number(PORT) });
  } else {
    const todo = pick.filter((b) => !done(b));
    console.log(`run ${RUN}: ${pick.length} requests, ${pick.length - todo.length} done, ${todo.length} to generate, ${CONC} at a time`);
    await pool(todo, CONC, gen);
  }
  const labs = fs.readdirSync(path.join(EVAL, RUN)).filter((b) => fs.existsSync(path.join(dirOf(b), 'meta.json'))).sort();
  scorecard(RUN, labs.map((b) => [b, dirOf(b)]));
})().catch((e) => { console.error(e.stack || e); process.exit(1); });
