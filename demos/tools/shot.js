#!/usr/bin/env node
/* =====================================================================
 *  shot.js — screenshot any page at a real laptop size, with the GPU,
 *  rAF and camera glides running (the in-app browser's hidden pane runs
 *  none of them, so its shots freeze or crop).
 *
 *  Run:  node tools/shot.js pigments                       (a lab folder)
 *        node tools/shot.js water-lab.html                 (a path under demos/)
 *        node tools/shot.js http://localhost:8817/...      (any URL)
 *
 *    --step hang          a lab step, by id or index; a comma list shoots each
 *    --steps              every step of a lab
 *    --eval "<js>"        run in the page before each shot (await works), e.g.
 *                         --eval "LAB.lesson.click('strip'); await new Promise(r => setTimeout(r, 3000))"
 *    --out <file|dir>     default: <tmpdir>/kodolab-shots/; the paths written are printed
 *    --size 1440x900      the window (default: the laptop the lessons are built for)
 *    --dpr 0.5            device pixel ratio: 0.5 for a small image, 2 for a sharp one
 *    --dark               prefers-color-scheme: dark
 *    --wait 1200          extra ms after the page settles, before each shot
 *    --no-start           leave a lab on its intro card
 *    --port 8819          a dev server other than 8817
 *
 *  Needs the dev server (node tools/dev-server.js) and network access: the
 *  pages load three.js and fonts from CDNs, so an agent runs it with the
 *  Bash sandbox off. Playwright's own Chromium on the Metal GPU; Chromium,
 *  not Safari, so Safari-only bugs still need the human.
 *
 *  As a module (fit-views.js, shot-panels.js): openPage(browser, target, opts)
 *  gives a settled page; settle(page) waits out shader compiles and camera moves.
 * ===================================================================== */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { chromium } = require('playwright');

const LAB_DIR = path.join(__dirname, '..', 'lab');
const GPU = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'];

/** A lab folder, gen/<name>, a path under demos/, or a URL → { url, name }. */
function resolve(target, port = 8817) {
  if (/^https?:/.test(target)) return { url: target, name: path.basename(new URL(target).pathname, '.html') || 'page' };
  const dir = path.join(LAB_DIR, target);
  if (!target.includes('.') && fs.existsSync(dir)) {
    if (/^gen\//.test(target)) return { url: `http://localhost:${port}/demos/lab/gen/run.html?lab=${target.slice(4)}`, name: target.replace('/', '-') };
    const f = fs.readdirSync(dir).find((x) => x.endsWith('-lab.html'));
    if (!f) throw new Error(`lab/${target} has no *-lab.html`);
    return { url: `http://localhost:${port}/demos/lab/${target}/${f}`, name: target };
  }
  return { url: `http://localhost:${port}/demos/${target.replace(/^\/?(demos\/)?/, '')}`, name: path.basename(target, '.html') };
}

const launch = () => chromium.launch({ args: GPU });

/** Wait out shader compiles (they stall a frame for a second or more: 1.5 s with no frame over
 *  250 ms means they're done) and any camera move, then `extra` ms. */
async function settle(page, extra = 1200) {
  await page.evaluate(() => new Promise((res) => {
    let calm = performance.now(), last = calm;
    const give = setTimeout(res, 90000);
    const f = (t) => { if (t - last > 250) calm = t; last = t; if (t - calm > 1500) { clearTimeout(give); res(); } else requestAnimationFrame(f); };
    requestAnimationFrame(f);
  }));
  await page.waitForFunction(() => !(window.LAB && LAB.stage && LAB.stage.isFocusing), null, { timeout: 20000 }).catch(() => {});
  if (extra) await page.waitForTimeout(extra);
}

/** A page at `size`, loaded and settled; a lab is past its intro unless start is false. */
async function openPage(browser, target, { size = '1440x900', dpr = 1, dark = false, port = 8817, start = true, log = console.log } = {}) {
  const [width, height] = size.split('x').map(Number);
  const { url, name } = resolve(target, port);
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: dpr, colorScheme: dark ? 'dark' : 'light' });
  page.on('pageerror', (e) => log(`PAGEERROR ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/_vercel\//.test(m.location().url || '')) log(`console.error ${m.text()}${m.location().url ? ' ' + m.location().url : ''}`); });
  await page.addInitScript(() => { window.__noLiveReload = true; });
  const failed = new Promise((res) => page.once('pageerror', res));
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  // a generated lab is fetched and built after the page has loaded
  if (url.includes('/lab/gen/run.html')) await Promise.race([failed, page.waitForFunction(() => window.LAB && LAB.lesson, null, { timeout: 60000 }).catch(() => {})]);
  await settle(page, 0);
  const isLab = await page.evaluate(() => !!(window.LAB && LAB.lesson));
  if (isLab && start) {
    await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /Start the experiment/.test(x.textContent)); if (b) b.click(); });
    await page.waitForTimeout(1500);
    await settle(page);
  }
  return { page, name, url, isLab };
}

/** Jump a lab to a step (id or index); returns { i, id }. */
async function jump(page, step) {
  const r = await page.evaluate((step) => {
    const i = /^\d+$/.test(String(step)) ? +step : LAB.STEPS.findIndex((s) => s.id === step);
    if (i < 0 || i >= LAB.STEPS.length) return { error: `no step ${step}; steps: ${LAB.STEPS.map((s) => s.id).join(', ')}` };
    LAB.lesson.jumpTo(i);
    return { i, id: LAB.STEPS[i].id };
  }, step);
  if (r.error) throw new Error(r.error);
  await page.waitForTimeout(300);
  await settle(page);
  return r;
}

module.exports = { resolve, launch, settle, openPage, jump };

if (require.main === module) {
  const args = process.argv.slice(2);
  const opt = (k, d = null) => { const i = args.indexOf(k); return i < 0 ? d : args.splice(i, 2)[1]; };
  const flag = (k) => { const i = args.indexOf(k); if (i < 0) return false; args.splice(i, 1); return true; };
  const o = {
    step: opt('--step'), evalJs: opt('--eval'), out: opt('--out'), size: opt('--size', '1440x900'), dpr: +opt('--dpr', 1),
    wait: +opt('--wait', 1200), port: opt('--port', 8817), dark: flag('--dark'), steps: flag('--steps'), start: !flag('--no-start'),
  };
  const target = args[0];
  if (!target) { console.log('usage: node tools/shot.js <lab | path under demos/ | url> [--step id] [--steps] [--eval js] [--out f] [--size WxH] [--dpr n] [--dark]'); process.exit(1); }
  (async () => {
    const browser = await launch();
    try {
      const { page, name, isLab } = await openPage(browser, target, { size: o.size, dpr: o.dpr, dark: o.dark, port: o.port, start: o.start });
      const outDir = o.out && !o.out.endsWith('.png') ? o.out : o.out ? path.dirname(o.out) : path.join(os.tmpdir(), 'kodolab-shots');
      fs.mkdirSync(outDir, { recursive: true });
      let plan = [null];
      if (o.steps || o.step) {
        if (!isLab) throw new Error('--step and --steps need a lab (window.LAB)');
        plan = o.steps ? await page.evaluate(() => LAB.STEPS.map((_, i) => i)) : o.step.split(',');
      }
      for (const step of plan) {
        let tag = '';
        if (step !== null) { const s = await jump(page, step); tag = `-${String(s.i).padStart(2, '0')}-${s.id}`; }
        if (o.evalJs) { await page.evaluate(`(async () => { ${o.evalJs} })()`); await settle(page, 0); }
        if (o.wait) await page.waitForTimeout(o.wait);
        const file = o.out && o.out.endsWith('.png') && plan.length === 1 ? o.out : path.join(outDir, `${name}${tag}${o.dark ? '-dark' : ''}.png`);
        await page.screenshot({ path: file });
        console.log(file);
      }
    } finally { await browser.close(); }
  })().catch((e) => { console.error(e.message); process.exit(1); });
}
