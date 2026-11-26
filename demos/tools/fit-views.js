#!/usr/bin/env node
/* =====================================================================
 *  fit-views.js — walk a lab's steps in a laptop window and report where
 *  Hands-on's target fit (lab/follow.js) has to move the camera.
 *
 *  Run:  node tools/fit-views.js dpip               (a lab folder)
 *        node tools/fit-views.js dpip onion         (several)
 *        --shots <dir>  a screenshot of each step, as <lab>-<i>-<step>.png
 *        --port 8819    a dev server other than 8817
 *        --size 1512x860  another window (default 1440x900, the laptop the lessons are built for)
 *
 *  Each step prints the view it asked for, its targets, and the view the
 *  camera ended on. A MOVES line means the authored view left a target or
 *  its label outside the free area: copy the printed t/p into the lab's
 *  VIEWS (if every step on that view agrees) and rerun until none fire.
 *
 *  Playwright's own Chromium on the Metal GPU, so rAF and glides run. The
 *  page loads three.js from a CDN, so run it with network access.
 * ===================================================================== */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i < 0 ? null : args.splice(i, 2)[1]; };
const shots = opt('--shots'), port = opt('--port') || 8817;
const [W, H] = (opt('--size') || '1440x900').split('x').map(Number);
const labs = args;
if (!labs.length) { console.log('usage: node tools/fit-views.js <lab folder>... [--shots dir] [--port n]'); process.exit(1); }

const LAB_DIR = path.join(__dirname, '..', 'lab');
const r1 = (a) => a.map((x) => +x.toFixed(1)).join(', ');

async function walk(browser, lab) {
  const page_ = fs.readdirSync(path.join(LAB_DIR, lab)).find((f) => f.endsWith('-lab.html'));
  if (!page_) { console.log(`${lab}: no *-lab.html`); return; }
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  page.on('pageerror', (e) => console.log(`  PAGEERROR ${e.message}`));
  await page.goto(`http://localhost:${port}/demos/lab/${lab}/${page_}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.LAB && LAB.lesson && LAB.follow, null, { timeout: 60000 });
  await page.waitForTimeout(25000);   // Metal shader compiles stall the first frames
  await page.evaluate(() => {
    window.__noLiveReload = true;
    const b = [...document.querySelectorAll('button')].find((x) => /Start the experiment/.test(x.textContent));
    if (b) b.click();
  });
  await page.waitForTimeout(5000);
  console.log(`${lab}/${page_}  ${W}x${H}`);
  // the first step as a student meets it, coming out of the intro (jumpTo below skips that path)
  const intro = await page.evaluate(() => LAB.follow.stats.history.filter((x) => x.kind === 'hands-on').map((x) => x.detail));
  intro.forEach((m) => console.log(`  intro MOVES ${m.keys} by ${m.dx},${m.dy} px  box=${m.box}  free=${m.free}  cam=${m.cam}`));
  const n = await page.evaluate(() => LAB.STEPS.length);
  for (let i = 0; i < n; i++) {
    const s = await page.evaluate(async (i) => {
      const h0 = LAB.follow.stats.history.length;
      LAB.lesson.jumpTo(i);
      await new Promise((r) => setTimeout(r, 4000));
      const lv = LAB.stage.lastView, v = LAB.STEPS[i].view;
      return { id: LAB.STEPS[i].id, view: typeof v === 'string' ? v : '(object)', marked: LAB.ix.marked, t: lv.t.toArray(), p: lv.p.toArray(),
        moves: LAB.follow.stats.history.slice(h0).filter((x) => x.kind === 'hands-on').map((x) => x.detail) };
    }, i);
    console.log(`  ${i} ${s.id}  view=${s.view}  targets=${s.marked.join(',') || '-'}  t=(${r1(s.t)}) p=(${r1(s.p)})`);
    s.moves.forEach((m) => console.log(`     MOVES ${m.keys} by ${m.dx},${m.dy} px  box=${m.box}  free=${m.free}`));
    if (shots) await page.screenshot({ path: path.join(shots, `${lab}-${String(i).padStart(2, '0')}-${s.id}.png`) });
  }
  await page.close();
}

(async () => {
  if (shots) fs.mkdirSync(shots, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
  for (const lab of labs) await walk(browser, lab);
  await browser.close();
})();
