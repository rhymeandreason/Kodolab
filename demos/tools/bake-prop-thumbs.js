#!/usr/bin/env node
/* =====================================================================
 *  bake-prop-thumbs.js — a transparent square image of each bench prop,
 *  for UI: media/props/<key>.webp, which lab/props.html's browser shows.
 *
 *  Run:  node tools/bake-prop-thumbs.js              (every key in props/catalog.js)
 *        node tools/bake-prop-thumbs.js beaker tube  (some)
 *        --size 512        pixels per side (default 512)
 *        --png --out dir   PNGs somewhere else, e.g. for a design file
 *        --port 8819       a dev server other than 8817
 *
 *  The page does the drawing (VIEWER.thumb in props.html: the prop alone at
 *  its catalog starting state, three-quarter view, trimmed and padded to a
 *  square); this only walks the keys and writes the files. Playwright's
 *  Chromium on the Metal GPU like shot.js, so run it with the Bash sandbox
 *  off: the page loads three.js from a CDN.
 * ===================================================================== */
'use strict';

const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const args = process.argv.slice(2);
const flag = (name, n = 1) => { const i = args.indexOf(name); return i < 0 ? null : args.splice(i, n + 1).slice(1)[0] ?? true; };
const port = +(flag('--port') || 8817);
const size = +(flag('--size') || 512);
const png = !!flag('--png', 0);
const outDir = path.resolve(flag('--out') || path.join(__dirname, '../media/props'));
const ORIGIN = `http://localhost:${port}`;

async function main() {
  try { await fetch(`${ORIGIN}/demos/lab/props.html`, { method: 'HEAD' }); }
  catch { throw new Error(`no dev server on ${port}: node tools/dev-server.js`); }
  fs.mkdirSync(outDir, { recursive: true });

  const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
  await page.addInitScript(() => { window.__noLiveReload = true; });   // an edit elsewhere would reload it mid-bake
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  let failed = 0;
  try {
    await page.goto(`${ORIGIN}/demos/lab/props.html`);
    await page.waitForFunction(() => window.VIEWER && window.VIEWER.cur, null, { timeout: 90000 })
      .catch(() => { throw new Error(errors[0] || 'props.html never loaded a prop'); });
    await page.evaluate(() => document.fonts.ready);
    const all = await page.evaluate(() => window.VIEWER.keys);
    const keys = args.length ? args : all;
    for (const key of keys) {
      if (!all.includes(key)) { console.log(`FAIL ${key}: not in props/catalog.js`); failed++; continue; }
      const before = errors.length;
      try {
        const url = await page.evaluate(([k, o]) => window.VIEWER.thumb(k, o), [key, { size, type: png ? 'image/png' : 'image/webp', quality: 0.9 }]);
        if (!url) throw new Error('drew nothing');
        if (errors.length > before) throw new Error(errors[before]);
        const file = path.join(outDir, `${key}.${png ? 'png' : 'webp'}`);
        fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
        console.log(`ok   ${key} (${Math.round(fs.statSync(file).size / 1024)} KB)`);
      } catch (e) { console.log(`FAIL ${key}: ${e.message}`); failed++; }
    }
  } finally { await browser.close(); }
  console.log(`${outDir}${failed ? ` · ${failed} failed` : ''}`);
  if (failed) process.exit(1);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
