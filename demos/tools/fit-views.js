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
 *  Opens and settles pages with tools/shot.js, so its notes apply: the dev
 *  server, network access, Chromium on the Metal GPU.
 * ===================================================================== */
const fs = require('fs');
const path = require('path');
const { launch, openPage, jump, settle } = require('./shot.js');

const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i < 0 ? null : args.splice(i, 2)[1]; };
const shots = opt('--shots'), port = opt('--port') || 8817, size = opt('--size') || '1440x900';
const labs = args;
if (!labs.length) { console.log('usage: node tools/fit-views.js <lab folder>... [--shots dir] [--size WxH] [--port n]'); process.exit(1); }

const r1 = (a) => a.map((x) => +x.toFixed(1)).join(', ');
const hist = (page) => page.evaluate(() => LAB.follow.stats.history.filter((x) => x.kind === 'hands-on').map((x) => x.detail));
const say = (m, pre = '') => console.log(`  ${pre}MOVES ${m.keys} by ${m.dx},${m.dy} px  box=${m.box}  free=${m.free}`);

async function walk(browser, lab) {
  const { page, url } = await openPage(browser, lab, { size, port, log: (m) => console.log(`  ${m}`) });
  console.log(`${url}  ${size}`);
  if (!(await page.evaluate(() => !!(window.LAB && LAB.follow)))) { console.log('  no LAB.follow: the page failed to start (errors above)'); await page.close(); return; }
  // the first step as a student meets it, coming out of the intro (jump below skips that path)
  await settle(page);
  let seen = await hist(page);
  seen.forEach((m) => say(m, 'intro '));
  const n = await page.evaluate(() => LAB.STEPS.length);
  for (let i = 0; i < n; i++) {
    await jump(page, i);
    await settle(page);   // a target-fit slide starts as the step's own glide ends
    const s = await page.evaluate((i) => {
      const lv = LAB.stage.lastView, v = LAB.STEPS[i].view;
      return { id: LAB.STEPS[i].id, view: typeof v === 'string' ? v : '(object)', marked: LAB.ix.marked, t: lv.t.toArray(), p: lv.p.toArray() };
    }, i);
    const all = await hist(page), moves = all.slice(seen.length);
    seen = all;
    console.log(`  ${i} ${s.id}  view=${s.view}  targets=${s.marked.join(',') || '-'}  t=(${r1(s.t)}) p=(${r1(s.p)})`);
    moves.forEach((m) => say(m, '   '));
    if (shots) await page.screenshot({ path: path.join(shots, `${lab}-${String(i).padStart(2, '0')}-${s.id}.png`) });
  }
  await page.close();
}

(async () => {
  if (shots) fs.mkdirSync(shots, { recursive: true });
  const browser = await launch();
  for (const lab of labs) await walk(browser, lab);
  await browser.close();
})();
