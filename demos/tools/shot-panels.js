#!/usr/bin/env node
/* =====================================================================
 *  shot-panels.js — every panel state of the bench labs, for review.
 *
 *  Run:  node tools/shot-panels.js                  (every published lab)
 *        node tools/shot-panels.js gel egg-osmosis  (lab folders or /labs/ slugs)
 *
 *    --out <dir>          default: lab/screenshots/ (gitignored), a folder per slug
 *    --size 1440x900      the window
 *    --dpr 1              2 for a sharp image
 *    --port 8819          a dev server other than 8817
 *
 *  Published = a /labs/ row in lib/lessons.js. All in Hands-on, no zoom levels.
 *  Per step, NN-id[-letter-state].png:
 *    the card on entering; then the blue "why" note after one click, or a
 *    late frame of a time-lapse
 *    a step the student answers: partly filled and wrong states, then right,
 *    played through the real controls
 *    last, the complete card with those answers in place
 *
 *  A step the student answers needs a script in ANSWERS below, or only its
 *  unanswered card is shot and the run says so. Scripts lean on each lab's
 *  window.LAB, its DOM and, for canvas clicks, its drawing constants.
 *
 *  Re-running a lab replaces its NN-*.png files. The "notes" it prints are
 *  page errors, panels that clip, and shots that landed on the wrong step.
 *
 *  Needs what shot.js needs: the dev server, and the Bash sandbox off for an
 *  agent. Takes about a minute and a half per lab.
 * ===================================================================== */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { launch, openPage, settle } = require('./shot.js');

const DEMOS = path.join(__dirname, '..');

/** The published labs: { slug, folder, target }, in lessons.js's order. */
function published() {
  const window = {};
  vm.runInNewContext(fs.readFileSync(path.join(DEMOS, 'lib', 'lessons.js'), 'utf8'), { window });
  return window.Lessons.filter((r) => r.file && /^\/labs\//.test(r.url || '')).map((r) => {
    const target = r.file.replace(/^\/demos\//, '');
    return { slug: r.url.slice('/labs/'.length), folder: target.split('/')[1], target };
  });
}

// =========================================================================
// Student answers: ANSWERS[folder][stepId](t) leaves the step answered.
// t: { page, ev, wait, click, shot(state), settle, hold(), release() }
// hold() stops the lab advancing, so a right answer can be photographed.
// =========================================================================

/** A multiple-choice question on the step card; the lab's text says which is right. */
async function cardQuestion(t) {
  const keys = await t.ev(() => Object.entries(LabText.data.panel.answers).map(([k, a]) => [k, !!a.right]));
  const pick = (right) => `.lab-card button[data-a="${keys.find((k) => k[1] === right)[0]}"]`;
  await t.click(pick(false), 800);
  await t.shot('b-wrong');
  await t.hold();
  await t.click(pick(true), 800);
  await t.shot('c-right');
  await t.release();
}

const ANSWERS = {
  catalase: { read: cardQuestion },

  egg: {
    async predict(t) {
      const pick = (egg, p) => t.click(`.egg-pred[data-i="${egg}"] button[data-p="${p}"]`, 300);
      await pick(0, 'swell'); await pick(1, 'swell'); await t.wait(500);
      await t.shot('b-two-chosen');
      await t.hold(); await pick(2, 'shrink'); await t.wait(500);
      await t.shot('c-all-chosen'); await t.release();
    },
  },

  pigments: {
    async measure(t) {
      // 14, 26 and 16 are main.js's PAD.t, PX and STRIP_X
      const bands = await t.ev(async () => {
        const m = await import('/demos/lab/pigments/model.js');
        const c = document.querySelector('#pigStrip');
        const w = parseFloat(c.style.width), h = parseFloat(c.style.height);
        return m.bandsAt(m.STOP, LAB.R.rf, 1).map((b) => ({ fx: (16 + m.STRIP.w * 13) / w, fy: (14 + (m.STRIP.len - b.y) * 26) / h }));
      });
      const band = async (b) => {
        const r = await t.page.locator('#pigStrip').boundingBox();
        await t.page.mouse.click(r.x + b.fx * r.width, r.y + b.fy * r.height);
        await t.wait(400);
      };
      await band(bands[0]); await band(bands[1]); await t.wait(500);
      await t.shot('b-partly-measured');
      await t.hold();
      for (const b of bands.slice(2)) await band(b);
      await t.wait(600);
      await t.shot('c-all-measured'); await t.release();
    },
    ask: cardQuestion,
  },

  bloodtype: {
    async record(t) {
      const wells = (sel) => t.ev((sel) => [...document.querySelectorAll(sel)].map((b) => `button.nb-obs[data-p="${b.dataset.p}"][data-k="${b.dataset.k}"]`), sel);
      const all = await wells('button.nb-obs');
      for (const w of all.slice(0, 6)) await t.click(w, 150);
      await t.shot('b-partly-filled');
      for (const w of all.slice(6)) await t.click(w, 150);
      await t.click('.nb-check', 700);   // every well marked +, so some are wrong
      await t.shot('c-wrong');
      for (const w of await wells('button.nb-obs.wrong')) await t.click(w, 150);
      await t.shot('d-corrected');
      await t.click('.nb-check', 700);
    },
    async type(t) {
      const types = await t.ev(() => Object.entries(LAB.CASE.types).map(([p, v]) => [p, LAB.typeLabel(v)]));
      const choose = async (p, v) => { await t.page.selectOption(`.nb-panel select[data-p="${p}"]`, v); await t.wait(150); };
      for (const [p] of types) await choose(p, 'O+');
      await t.click('.nb-check', 700);
      await t.shot('b-wrong');
      for (const [p, v] of types) await choose(p, v);
      await t.shot('c-corrected');
      await t.click('.nb-check', 700);
    },
    async solve(t) {
      const father = await t.ev(() => LAB.CASE.father), other = father === 'man1' ? 'man2' : 'man1';
      await t.click(`.nb-panel button[data-man="${father}"]`, 600);
      await t.shot('b-genetics-father');
      await t.click(`.nb-panel button[data-man="${other}"]`, 400);
      await t.click(`.lab-card [data-ans="${other}"]`, 700);
      await t.shot('c-wrong');
      await t.click(`.nb-panel button[data-man="${father}"]`, 400);
      await t.hold(); await t.click(`.lab-card [data-ans="${father}"]`, 700);
      await t.shot('d-right'); await t.release();
    },
  },

  onion: {
    async count(t) {
      const focus = (v) => t.ev((v) => { const e = document.querySelector('.scope-focus'); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, v);
      const lookIn = async () => { await t.ev(() => LAB.lookIn()); await t.wait(3500); await t.settle(800); };
      await lookIn(); await focus(460); await t.wait(800);   // sharp at 4×
      await t.shot('b-microscope');
      // a dividing cell in the middle of the meristem, and its 52 nearest neighbours
      const f = await t.ev(() => {
        const d = LAB.scope.debug, cells = d.cells.map((c, n) => ({ n, x: c.x, y: c.y, s: c.stage }));
        const dividing = cells.filter((c) => c.s > 0);
        const my = dividing.reduce((a, c) => a + c.y, 0) / dividing.length;
        const mid = dividing.sort((a, b) => Math.hypot(a.x, a.y - my) - Math.hypot(b.x, b.y - my))[0];
        d.setObjective(2); d.look(mid.x, mid.y);
        const away = (c) => Math.hypot(c.x - mid.x, c.y - mid.y);
        return { mid, near: cells.sort((a, b) => away(a) - away(b)).slice(0, 52) };
      });
      await t.wait(1500); await focus(545); await t.wait(1500);   // sharp at 40×
      const select = (c) => t.ev((n) => LAB.scope.debug.select(n), c.n);
      const name = (stage) => t.ev((s) => LAB.scope.debug.labelSelected(s), stage);
      const label = (list) => t.ev((list) => { const d = LAB.scope.debug; list.forEach((c) => { d.select(c.n); d.labelSelected(c.s); }); }, list);
      await select(f.mid); await t.wait(600);
      await t.shot('c-cell-selected');
      await name((f.mid.s + 1) % 5); await t.wait(600);
      await t.shot('d-wrong');
      await name(f.mid.s); await t.wait(600);
      await t.shot('e-right');
      await label(f.near.filter((c) => c.n !== f.mid.n).slice(0, 21)); await t.wait(600);
      await t.shot('f-partly-counted');
      await t.click('.scope-back', 800); await t.settle(800);
      await t.shot('g-card-partly-counted');
      await lookIn(); await focus(545); await t.wait(800);
      await label(f.near); await t.wait(800);
      await t.shot('h-counted');
      await t.click('.scope-back', 800);
    },
  },

  gel: {
    async measure(t) {
      await t.ev(() => { LAB.lesson.click('light'); });
      await t.wait(1500); await t.settle(600);
      await t.shot('b-gel-image');
      const m = await t.ev(async () => {
        const g = await import('/demos/lab/gel/model.js');
        const mm = (s) => g.laneState(s, 1, 1, 1).bands.map((b) => b.d * 10);
        const cs = g.SAMPLES.findIndex((s) => s.key === 'cs');
        return { n: g.SAMPLES.length, cs, ladder: mm(g.SAMPLES[0]), csMm: mm(g.SAMPLES[cs]), match: g.MATCH, wrong: g.SUSPECTS.find((s) => s.key !== g.MATCH).key };
      });
      // 34, 42, 44 and 80 are measure.js's photo margins and MM_MAX
      const band = async (lane, mm) => {
        const r = await t.page.locator('.gp-img').boundingBox();
        await t.page.mouse.click(r.x + 34 + (lane + 0.5) * ((r.width - 42) / m.n), r.y + 34 + mm * ((r.height - 44) / 80));
        await t.wait(350);
      };
      for (const d of m.ladder.slice(0, 3)) await band(0, d);
      await t.shot('c-ladder-partly');
      for (const d of m.ladder.slice(3)) await band(0, d);
      await t.wait(400); await t.shot('d-ladder-done');
      for (const d of m.csMm) await band(m.cs, d);
      await t.wait(500); await t.shot('e-sizes-pick-suspect');
      await t.click(`button[data-suspect="${m.wrong}"]`, 800);
      await t.shot('f-wrong');
      await t.hold(); await t.click(`button[data-suspect="${m.match}"]`, 800);
      await t.shot('g-right'); await t.release();
    },
  },
};

/** Extra states of a complete card. */
const COMPLETE = {
  async ecoli(t) { await t.click('.lab-card .uv-toggle', 2200); await t.shot('uv-toggled'); },
};

// =========================================================================
// The walk
// =========================================================================
async function shootLab(browser, lab, { out, port, size, dpr }) {
  const notes = [];
  const note = (m) => notes.push(m);
  const { page, isLab } = await openPage(browser, lab.target, { port, size, dpr, log: note });
  if (!isLab) throw new Error(`${lab.target} exposes no window.LAB.lesson`);
  const dir = path.join(out, lab.slug);
  fs.mkdirSync(dir, { recursive: true });
  for (const f of fs.readdirSync(dir)) if (/^\d\d-.*\.png$/.test(f)) fs.unlinkSync(path.join(dir, f));

  const ev = (f, a) => page.evaluate(f, a);
  const wait = (ms) => page.waitForTimeout(ms);
  const stepNow = () => ev(() => LAB.lesson.step);
  const steps = await ev(() => LAB.STEPS.map((s) => ({ id: s.id, watch: !!s.watch, answers: s.respond ?? !!s.card })));
  const N = steps.length;

  const offBench = () => page.mouse.move(240, 100);   // no hover label in the shot
  async function grab(name, expect) {
    await offBench();
    await wait(250);
    if ((await stepNow()) !== expect) note(`${name}: on step ${await stepNow()}, wanted ${expect}`);
    const png = await page.screenshot();
    const clipped = await ev(() => [...document.querySelectorAll('.panel, .card-body')]
      .filter((e) => e.getBoundingClientRect().height && getComputedStyle(e).overflowY !== 'visible' && e.scrollHeight > e.clientHeight + 4)
      .map((e) => `${e.className} ${e.scrollHeight}>${e.clientHeight}`));
    if (clipped.length) note(`${name}: clipped or scrolls: ${clipped.join('; ')}`);
    return png;
  }
  function save(name, png) {
    fs.writeFileSync(path.join(dir, `${name}.png`), png);
    console.log(`${lab.slug}/${name}`);
  }
  async function jump(i) {
    // an open eyepiece (onion) covers the bench
    if (await ev(() => !!(LAB.scope && LAB.scope.isOpen))) { await page.click('.scope-back'); await wait(800); }
    await ev((i) => LAB.lesson.jumpTo(i), i);
    await wait(500);
    await settle(page, 900);
  }
  const tools = (tag, i) => ({
    page, ev, wait,
    settle: (extra) => settle(page, extra),
    click: async (sel, ms = 500) => { await page.click(sel); await wait(ms); },
    shot: async (state) => save(`${tag}-${state}`, await grab(`${tag}-${state}`, i)),
    hold: () => ev(() => { window.__jump = LAB.lesson.jumpTo; LAB.lesson.jumpTo = () => {}; }),
    release: () => ev(() => { LAB.lesson.jumpTo = window.__jump; }),
  });

  /** The card's why note, shortening the wait until the click's step is still up. */
  async function whyShot(i, name) {
    const has = await ev((i) => { const w = LAB.STEPS[i].why; return !!(typeof w === 'function' ? w() : w); }, i);
    if (!has) return null;
    const showing = () => ev((i) => { const w = document.querySelector('.lab-card .why'); return LAB.lesson.step === i && !!w && !w.hidden; }, i);
    for (const [n, delay] of [2200, 1200, 700, 350, 100].entries()) {
      if (n) await jump(i);
      await offBench();
      const key = await ev(() => LAB.lesson.targets()[0] ?? null);
      if (key === null) return null;
      await ev((k) => { LAB.lesson.click(k); }, key);
      await wait(delay);
      if (!(await showing())) continue;
      const png = await page.screenshot();
      if (await showing()) return png;
    }
    note(`${name}: why note never caught`);
    return null;
  }

  for (const [i, step] of steps.entries()) {
    const tag = `${String(i + 1).padStart(2, '0')}-${step.id}`;
    const answer = (ANSWERS[lab.folder] || {})[step.id];
    if (!answer && step.answers) note(`${tag}: no script in ANSWERS, so only the unanswered card`);
    // the observe step's click opens the eyepiece a few seconds later: let it, so jump() can close it
    if (lab.folder === 'onion' && answer) { await wait(3000); await jump(i); }
    // otherwise an answered step keeps whatever panel arriving at it opened
    else if (!answer || (await stepNow()) !== i) await jump(i);
    else { await wait(500); await settle(page, 900); }
    if (step.watch && (await stepNow()) !== i) await jump(i);

    if (answer) {
      const t = tools(tag, i);
      await t.shot('a');
      await answer(t);
      if ((await stepNow()) === i) await ev((n) => LAB.lesson.jumpTo(n), i + 1);
      await wait(800);
      continue;
    }
    const entry = await grab(tag, i);
    let more = null, state = 'why';
    if (step.watch) {
      state = 'late';
      if ((await stepNow()) !== i) await jump(i);
      await ev((i) => { const w = LAB.STEPS[i].watch; w.set(0.88 * w.duration); }, i);
      await wait(900);
      more = await grab(`${tag}-b-late`, i);
    } else more = await whyShot(i, `${tag}-b-why`);
    save(more ? `${tag}-a` : tag, entry);
    if (more) save(`${tag}-b-${state}`, more);
  }

  if ((await stepNow()) !== N) await jump(N);
  await wait(2500); await settle(page, 1500);
  const tag = `${String(N + 1).padStart(2, '0')}-complete`;
  save(tag, await grab(tag, N));
  if (COMPLETE[lab.folder]) await COMPLETE[lab.folder](tools(tag, N));
  await page.close();
  return notes;
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const opt = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : args.splice(i, 2)[1]; };
  const o = {
    out: path.resolve(opt('--out', path.join(DEMOS, 'lab', 'screenshots'))),
    size: opt('--size', '1440x900'), dpr: +opt('--dpr', 1), port: opt('--port', 8817),
  };
  const all = published();
  // an unpublished lab folder works too, under its folder name
  const labs = !args.length ? all : args.map((a) => {
    const row = all.find((l) => l.slug === a || l.folder === a);
    if (row) return row;
    const dir = path.join(DEMOS, 'lab', a);
    const page = fs.existsSync(dir) && fs.readdirSync(dir).find((f) => f.endsWith('-lab.html'));
    if (!page) { console.error(`no lab '${a}'; published: ${all.map((l) => l.folder).join(', ')}`); process.exit(1); }
    return { slug: a, folder: a, target: `lab/${a}/${page}` };
  });
  (async () => {
    const browser = await launch();
    try {
      for (const lab of labs) {
        try {
          const notes = await shootLab(browser, lab, o);
          console.log(`== ${lab.slug} done; ${notes.length ? 'notes:\n  ' + [...new Set(notes)].join('\n  ') : 'no notes'}`);
        } catch (e) { process.exitCode = 1; console.log(`== ${lab.slug} FAILED ${e.stack}`); }
      }
      console.log(o.out);
    } finally { await browser.close(); }
  })().catch((e) => { console.error(e.message); process.exit(1); });
}
