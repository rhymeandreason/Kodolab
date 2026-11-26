#!/usr/bin/env node
/* =====================================================================
 *  bake-intro-art.js — a lab's intro card art as an image, from lab/still.html.
 *
 *  Run:  node tools/bake-intro-art.js pigments     (a lab folder)
 *        --port 8819 for a dev server other than 8817
 *
 *  Draws the lab's still.js (else intro-art.js) in a square box at 2x and
 *  writes lab/<folder>/intro-art.webp, for an intro-art.js that shows the
 *  image instead of starting a second WebGL scene (pigments/intro-art.js).
 *  System Chrome through playwright-core, like bake-lab-still.js: it has the
 *  WebP encoder. The page loads three.js from a CDN: run with network access.
 * ===================================================================== */
'use strict';

const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright-core');

const args = process.argv.slice(2);
const at = args.indexOf('--port');
const port = at >= 0 ? +args.splice(at, 2)[1] : 8817;
const ORIGIN = `http://localhost:${port}`;
const SIDE = 400;   // css px; the card's .intro-art is about 330
if (!args.length) { console.error('usage: node tools/bake-intro-art.js <lab folder>…'); process.exit(1); }

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  let failed = 0;
  try {
    for (const lab of args) {
      const page = await browser.newPage({ viewport: { width: SIDE + 40, height: SIDE + 40 }, deviceScaleFactor: 2 });
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      try {
        await page.goto(`${ORIGIN}/demos/lab/still.html?lab=${lab}&box=${SIDE}x${SIDE}`);
        await page.waitForFunction(() => document.body.dataset.ready, null, { timeout: 60000 })
          .catch(() => { throw new Error(errors[0] || 'timed out'); });
        const url = await page.evaluate(() => window.stillWebp);
        const buf = Buffer.from(url.split(',')[1], 'base64');
        const out = path.join(__dirname, '../lab', lab, 'intro-art.webp');
        fs.writeFileSync(out, buf);
        console.log(`ok   ${lab} → lab/${lab}/intro-art.webp (${Math.round(buf.length / 1024)} KB)`);
      } catch (e) {
        console.log(`FAIL ${lab}: ${e.message}`); failed++;
      } finally { await page.close(); }
    }
  } finally { await browser.close(); }
  if (failed) process.exit(1);
})();
