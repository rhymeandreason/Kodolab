#!/usr/bin/env node
/* =====================================================================
 *  verb-sheet.js: the verb contact sheet (Architecture.md §9, "Two benches").
 *  Each verb in lab/verb-sheet.js's ROWS run against a handful of props, a
 *  frame at each stage, one grid PNG per verb (rows: props, columns: stages),
 *  plus index.html linking every sheet in --out and noting any row that threw.
 *
 *  Run:  node tools/verb-sheet.js                      every verb
 *        node tools/verb-sheet.js pour scoop           some
 *    --out <dir>     default: <tmpdir>/kodolab-verb-sheets/ (not committed)
 *    --port 8817     the dev server (node tools/dev-server.js <port>)
 *
 *  Each row is a generated lab in miniature, through gen/schema.js toSpec and
 *  spec.js buildBench, so the sheet shows what a generated lab gets. Frames
 *  are posed from the clock, never played: no rAF needed. Needs the network
 *  (three.js from a CDN), so an agent runs it with the Bash sandbox off. A
 *  worktree without demos/node_modules runs it with NODE_PATH pointing at
 *  the main checkout's.
 * ===================================================================== */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { launch, settle } = require('./shot.js');

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : args.splice(i, 2)[1]; };
const out = opt('--out', path.join(os.tmpdir(), 'kodolab-verb-sheets'));
const port = opt('--port', 8817);

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await launch();
  let all = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(() => { window.__noLiveReload = true; });
    await page.goto(`http://localhost:${port}/demos/lab/verb-sheet.html`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => document.body.dataset.ready === '1', null, { timeout: 60000 });
    await settle(page, 0);
    all = await page.evaluate(() => SHEET.verbs);
    const want = args.length ? args : all;
    for (const verb of want) {
      if (!all.includes(verb)) { console.error(`no rows for '${verb}'; verbs: ${all.join(', ')}`); continue; }
      const r = await page.evaluate((v) => SHEET.render(v), verb);
      const file = path.join(out, `${verb}.png`);
      fs.writeFileSync(file, Buffer.from(r.png.split(',')[1], 'base64'));
      fs.writeFileSync(path.join(out, `${verb}.json`), JSON.stringify(r.rows, null, 1));
      const bad = r.rows.filter((x) => x.error);
      console.log(`${file}${bad.length ? `  (${bad.length} row${bad.length > 1 ? 's' : ''} threw)` : ''}`);
      for (const b of bad) console.log(`  ${b.label}: ${b.error}`);
    }
    if (errors.length) console.log(`page errors:\n  ${errors.join('\n  ')}`);
  } finally { await browser.close(); }
  // the index covers every sheet in out, so a partial rerun keeps the rest
  const order = (v) => { const i = all.indexOf(v); return i < 0 ? 99 : i; };
  const results = fs.readdirSync(out).filter((f) => f.endsWith('.json')).map((f) => ({ verb: f.slice(0, -5), rows: JSON.parse(fs.readFileSync(path.join(out, f), 'utf8')) }))
    .sort((a, b) => order(a.verb) - order(b.verb));
  const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const html = `<!doctype html><meta charset="utf-8"><title>Verb sheets</title>
<style>body{font:14px system-ui,sans-serif;margin:24px;background:#f4f2ee;color:#17181a}h2{margin:32px 0 6px}img{max-width:100%;border:1px solid #ddd}.err{color:#b91c1c;font:12px ui-monospace,monospace}nav a{margin-right:10px}</style>
<h1>Verb sheets</h1><nav>${results.map((r) => `<a href="#${r.verb}">${r.verb}</a>`).join('')}</nav>
${results.map((r) => `<h2 id="${r.verb}">${r.verb}</h2>${r.rows.filter((x) => x.error).map((x) => `<div class="err">${esc(x.label)}: ${esc(x.error)}</div>`).join('')}<a href="${r.verb}.png"><img src="${r.verb}.png" loading="lazy"></a>`).join('\n')}`;
  fs.writeFileSync(path.join(out, 'index.html'), html);
  console.log(path.join(out, 'index.html'));
})().catch((e) => { console.error(e.message); process.exit(1); });
