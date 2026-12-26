#!/usr/bin/env node
/* =====================================================================
 *  snapshot.js: golden snapshots of a bench lab: every object's pose,
 *  visibility, material and instance data, every liquid's level, and the
 *  card's text, sampled across the whole procedure, so a refactor that must
 *  not change what a lab shows can be checked against a baseline tree.
 *
 *  Run:  node tools/snapshot.js record strawberry --port 8871 --out /tmp/a.json
 *        node tools/snapshot.js diff a.json b.json [--tol 1e-4]
 *        node tools/snapshot.js compare strawberry --base 8871 --port 8817
 *        node tools/snapshot.js compare changed [--ref HEAD] [--port 8817]
 *        node tools/snapshot.js replay [labs...] [--port 8817]
 *
 *  A lab is a folder under lab/ (as shot.js takes it), or gen/<name> for a
 *  generated one; `all`, or no lab for replay, means every folder with a
 *  *-lab.html, and `verbs` the few that between them run every verb of
 *  lab/spec.js (VERB_LABS). compare records the lab from
 *  two dev servers (a baseline worktree on --base, the working tree on --port)
 *  and diffs them. Without --base it makes the baseline itself: a worktree at
 *  --ref (default HEAD) served on a free port. `changed` picks the labs that ran
 *  code changed since --ref (tools/lab-runs.js), out of those that import it
 *  (tools/lab-deps.js), and diffs the generated fixtures' checker output
 *  (tools/check-lab-spec.js) the same way when anything it reads changed: the
 *  usual run while working. A merge still compares all.
 *
 *  Every recording compare makes is kept with the files it loaded and the
 *  functions it ran, the last few per lab, under <tmpdir>/kodolab-snapshots/cache/
 *  whatever --out says. It stands in for the baseline of any commit where those
 *  files are the same, or differ only in code the lab never ran, so the working
 *  tree recorded before a commit is the baseline after it. `all` takes only the
 *  same files, and always records the working tree. None of it is committed.
 *  record and compare also write to --out (a file, or for compare a directory), default
 *  <tmpdir>/kodolab-snapshots/. diff and compare exit 1 on any difference
 *  above --tol; replay jumps each lab to its end and exits 1 on any page error.
 *
 *  A recording has three sweeps, each sample labelled so two files line up:
 *    t:<t>          labs posed from a procedure clock (spec labs: LAB.spec,
 *                   strawberry): S.t swept from 0 to the last step's rest, --dt apart
 *    step:<k>       every step, jumped to (LAB.lesson.jumpTo), and the complete card
 *    play:<k>:<s>   every step played from its start: its targets clicked in turn
 *                   and the clock run, a sample every 0.2 s. A click still busy
 *                   after --limit s (default 30), or one that leaves the step's
 *                   progress() where it was, is waiting on the panel or a scope,
 *                   so the step stops there. A timed (watch) step is set to
 *                   eighths of its duration instead
 *  Per sample: each object under the bench root and under every built zoom
 *  level's scene, a prop keyed by its id wherever it is parented, so moving it
 *  onto another prop changes nothing but its pose (matrixWorld, effective visibility, material colour, opacity
 *  and emissive, and a hash of an InstancedMesh's matrices and colours), each
 *  prop's liquid and layers (level, base, max, surface, colour, visibility),
 *  the step, the card's text and the step's caption.
 *
 *  Pinned, so two runs of one tree match exactly:
 *    randomness     core/random.js's session seed fixed (newSession) before the
 *                   first sample, since it is drawn from Math.random at import
 *                   after a load-dependent number of other calls; each rebuild
 *                   reseeds from it, so session draws (catalase's float times,
 *                   egg masses) repeat. Math.random itself seeded (mulberry32)
 *                   before load and reseeded before every sample, for the code
 *                   that calls it directly (bloodtype's cards, shakers' strobe)
 *    the clock      performance.now, Date.now and requestAnimationFrame are
 *                   virtual once the page settles; a frame is 1/60 s and runs
 *                   only when this tool ticks it, so tweens, streams' wobble and
 *                   every effect fed `now` see the same times
 *    zoom levels    zoom.update always gets dt 0, from load: a level's own clock
 *                   (idle motion, a scene's step()) starts when the level is built,
 *                   at whatever real frame that lands on, so it is held at 0 and a
 *                   level records as a function of lab state alone. Zoom
 *                   transitions never run
 *    drawing        the stage renderer's render() is a no-op while sampling, and
 *                   WebGL draw calls are stubbed for any other renderer: state
 *                   only, so the stage's onBeforeRender hooks never run and its
 *                   billboards stay where code put them
 *  Excluded: the camera (its framing reads the card's layout, and the card's CSS
 *  transitions run on wall time), objects outside the bench root (lights,
 *  interaction markers and halos), the pose and material of a hidden object (only that it is hidden),
 *  geometry vertex data (a liquid is read as its level instead), the DOM beyond
 *  the card, and toasts. Timers (setTimeout) still run on wall time; no lab
 *  step's own animation uses one.
 *
 *  Needs the dev server(s) and network access (three.js from the CDN), so an
 *  agent runs it with the Bash sandbox off. Playwright resolves from demos/
 *  node_modules: run it from the main checkout, or with NODE_PATH set to that.
 * ===================================================================== */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawn } = require('child_process');
const net = require('net');
const http = require('http');
const { launch, openPage } = require('./shot.js');
const crypto = require('crypto');
const deps = require('./lab-deps.js');
const runs = require('./lab-runs.js');

const LAB_DIR = path.join(__dirname, '..', 'lab');
const ALL_LABS = () => fs.readdirSync(LAB_DIR).filter((d) => {
  const p = path.join(LAB_DIR, d);
  return fs.statSync(p).isDirectory() && fs.readdirSync(p).some((f) => f.endsWith('-lab.html'));
}).sort();
const DEFAULT_OUT = path.join(os.tmpdir(), 'kodolab-snapshots');

const PINNED = [
  'core/random.js session seed fixed (newSession) before sampling',
  'Math.random seeded (mulberry32) before load, reseeded before every sample',
  'performance.now, Date.now, requestAnimationFrame virtual after settle; frames of 1/60 s ticked by the tool',
  'zoom.update gets dt 0 from load: levels record as a function of lab state; idle motion and transitions held',
  'stage renderer.render a no-op and WebGL draw calls stubbed while sampling (the stage\'s onBeforeRender hooks do not run)',
];
const EXCLUDED = [
  'the camera: framing reads the card layout, whose CSS transitions run on wall time',
  'objects outside the bench root: lights, interaction markers, halos',
  'pose and material of hidden objects (only that they are hidden)',
  'geometry vertex data (liquids read as levels)',
  'DOM beyond the card text and the step caption; toasts',
];

/* Runs in the page before any script: a seedable Math.random, and zoom levels held at clock 0. */
const SEED_SCRIPT = `(() => {
  let s = 1;
  Math.random = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  window.__snapSeed = (n) => { s = n >>> 0; };
  let lab;
  Object.defineProperty(window, 'LAB', {
    configurable: true,
    get: () => lab,
    set: (v) => {
      lab = v;
      const z = v && v.zoom;
      if (z && z.update) { const u = z.update; z.update = () => u(0); }
    },
  });
})();`;

/* Runs in the page once it has settled: the virtual clock and the sampler, as window.__snap. */
async function installSampler() {
  // the session seed is drawn from Math.random at import, after a load-dependent number of other calls
  const rnd = await import(location.origin + '/demos/lab/core/random.js');
  rnd.newSession(0x5eed);
  const FRAME = 1000 / 60;
  let vnow = 1e7;
  const queue = [];
  performance.now = () => vnow;
  Date.now = () => 1.7e12 + Math.round(vnow);
  window.requestAnimationFrame = (cb) => { queue.push(cb); return queue.length; };
  window.cancelAnimationFrame = () => {};
  LAB.stage.renderer.render = () => {};
  // other renderers (fly's stereo scope has its own) still run three's JS but draw nothing
  for (const C of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
    if (!C) continue;
    for (const f of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) if (C.prototype[f]) C.prototype[f] = () => {};
  }
  const tick = (n = 1) => { for (let i = 0; i < n; i++) { vnow += FRAME; for (const cb of queue.splice(0)) cb(vnow); } };
  const chan = new MessageChannel();
  const yieldTask = () => new Promise((res) => { chan.port1.onmessage = () => res(); chan.port2.postMessage(0); });

  const r = (x, q = 1e6) => Math.round(x * q) / q;
  const hex = (c) => (c && c.isColor ? c.getHexString() : null);
  function hash(arr, n, q) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < n; i++) { h ^= Math.round(arr[i] * q) | 0; h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36);
  }
  const propsOf = () => { const B = LAB.B; return B ? (B.props || B) : {}; };
  function benchRoot() {
    const scene = LAB.stage.scene;
    for (const p of Object.values(propsOf())) {
      let o = p && (p.group || (p.isObject3D ? p : null));
      if (!o || !o.isObject3D) continue;
      while (o.parent && o.parent !== scene) o = o.parent;
      if (o.parent === scene) return o;
    }
    let best = null, n = -1;
    for (const c of scene.children) { let k = 0; c.traverse(() => k++); if (c.isGroup && k > n) { best = c; n = k; } }
    return best;
  }

  function walk(rootKey, root, names, out) {
    const visit = (o, key, vis) => {
      const v = vis && o.visible;
      const rec = { v: v ? 1 : 0 };
      if (names.has(o)) rec.p = names.get(o);
      if (v) {
        rec.m = o.matrixWorld.elements.map((x) => r(x));
        if (o.material) {
          const ms = Array.isArray(o.material) ? o.material : [o.material];
          rec.mat = ms.map((m) => [hex(m.color), r(m.opacity ?? 1, 1e4), hex(m.emissive), m.visible ? 1 : 0]);
        }
        if (o.isInstancedMesh) {
          rec.inst = o.count + ':' + hash(o.instanceMatrix.array, o.count * 16, 1e5)
            + (o.instanceColor ? ':' + hash(o.instanceColor.array, o.count * 3, 1e4) : '');
        }
      }
      out['o:' + key] = rec;
      const seen = {};
      for (const c of o.children) {
        if (names.has(c) && rootKey === 'lab') { visit(c, rootKey + '/' + names.get(c), v); continue; }   // a prop keys by its id, whatever it rests on
        const seg = names.get(c) || c.name || c.type;
        const i = seen[seg] = (seen[seg] ?? -1) + 1;
        visit(c, key + '/' + seg + (i ? '#' + i : ''), v);
      }
    };
    root.updateMatrixWorld(true);
    visit(root, rootKey, true);
  }

  function state() {
    const out = {};
    const props = propsOf();
    const names = new Map();
    for (const [id, p] of Object.entries(props)) {
      const g = p && (p.group || (p.isObject3D ? p : null));
      if (g && g.isObject3D && !names.has(g)) names.set(g, id);
    }
    const root = benchRoot();
    if (root) walk('lab', root, names, out);
    const z = LAB.zoom;
    if (z && z.worlds) for (const [k, w] of Object.entries(z.worlds)) if (k !== 'lab' && w && w.scene) walk('level:' + k, w.scene, new Map(), out);
    const liq = (k, l) => {
      if (!l || typeof l.level !== 'number') return;
      out['l:' + k] = {
        level: r(l.level), base: r(l.base ?? 0), max: r(l.max ?? 0),
        surf: typeof l.surfaceY === 'function' ? r(l.surfaceY()) : null,
        vis: l.mesh ? (l.mesh.visible ? 1 : 0) : null,
        col: l.mesh && l.mesh.material ? hex(l.mesh.material.color) : null,
      };
    };
    for (const [id, p] of Object.entries(props)) {
      if (!p || typeof p !== 'object') continue;
      liq(id, p.liquid);
      if (p.layers) for (const [k, l] of Object.entries(p.layers)) liq(id + '.' + k, l);
    }
    const L = LAB.lesson, s = LAB.STEPS && LAB.STEPS[L.step];
    let cap = s ? s.caption : null;
    if (typeof cap === 'function') { try { cap = cap(); } catch (e) { cap = 'ERR ' + e.message; } }
    const card = document.querySelector('.lab-card');
    out.txt = { step: L.step, card: card ? card.innerText.replace(/\s+/g, ' ').trim() : null, caption: cap == null ? null : JSON.stringify(cap) };
    return out;
  }

  /* Each sample carries only what changed since the one before: d (key → record) and x (keys gone). */
  let prev = {};
  function sample(id, extra = {}) {
    const now = state();
    const d = {}, x = [];
    for (const [k, v] of Object.entries(now)) { const j = JSON.stringify(v); if (prev[k] !== j) { d[k] = v; prev[k] = j; } }
    for (const k of Object.keys(prev)) if (!(k in now)) { x.push(k); delete prev[k]; }
    return { id, ...extra, d, x };
  }

  async function jump(k, seed) {
    window.__snapSeed(seed);
    await LAB.lesson.jumpTo(k);
    tick(1);
  }

  window.__snap = {
    tick, sample,
    async count() { await LAB.lesson.jumpTo(1e6); return LAB.lesson.step; },
    /** The spec clock's last rest, or null for a lab that is not posed from t. */
    tEnd() {
      const sp = LAB.spec;
      if (!sp || !LAB.B || typeof LAB.B.pose !== 'function') return null;
      if (LAB.B.spans) return LAB.B.spans[LAB.B.spans.length - 1][1];   // a step with no run or clicks ends where its acts do
      let t = 0;
      for (const s of sp.steps) { for (const q of s.run || []) if (q.to != null) t = Math.max(t, q.to); for (const c of s.clicks || []) t = Math.max(t, c[0]); }
      return t;
    },
    async sweepT(ts) {
      await jump(0, 7);
      return ts.map((t) => { window.__snapSeed(Math.round(t * 1e4)); LAB.S.t = t; tick(1); return sample('t:' + t.toFixed(4), { t }); });
    },
    async step(k) { await jump(k, 100 + k); return [sample('step:' + k, { step: k })]; },
    async play(k, limit) {
      await jump(k, 10000 + k);
      const out = [sample(`play:${k}:0.0`, { step: k })];
      const s = LAB.STEPS && LAB.STEPS[k];
      if (s && s.watch) {
        for (let j = 1; j <= 8; j++) { s.watch.set((j / 8) * s.watch.duration); tick(1); out.push(sample(`play:${k}:w${j}/8`, { step: k })); }
        return out;
      }
      const L = LAB.lesson;
      let vt = 0, clicks = 0, since = 0, p0 = -1;
      const prog = () => (s && s.progress ? s.progress() : null);
      while (L.step === k && clicks <= 50) {
        if (!L.isBusy()) {
          const p = prog();
          if (p != null && p <= p0) break;   // the last click moved nothing on: it waits on a panel or a scope
          p0 = p ?? -1;
          const tg = L.targets();
          if (!tg.length) break;
          const n = L.log[k].length;
          L.click(tg[0]); clicks++; since = vt;
          if (L.log[k].length === n && !L.isBusy()) break;   // the click was refused
        } else if (vt - since >= limit) break;   // a click waiting on the panel or the scope, not the clock
        for (let f = 0; f < 12; f++) { tick(1); await yieldTask(); }
        vt += 0.2;
        out.push(sample(`play:${k}:${vt.toFixed(1)}`, { step: k }));
      }
      return out;
    },
  };
}

/* ------------------------------------------------------------ helpers */

function args(argv) {
  const pos = [], o = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true;
    else pos.push(argv[i]);
  }
  return { pos, o };
}
/** Every verb spec.js runs, in the fewest labs. verbs-sampler-2 holds the ones no other lab uses. */
const VERB_LABS = ['strawberry', 'gen/verbs-sampler', 'gen/verbs-sampler-2', 'gen/potato-student-gemini', 'gen/yeast-balloons'];
const labsOf = (list) => (!list.length || list.includes('all') ? ALL_LABS() : list.flatMap((l) => (l === 'verbs' ? VERB_LABS : l)));

/** A browser whose pages get the seeded Math.random before any script runs. */
function seeded(browser, ready = async () => {}) {
  return { newPage: async (opts) => { const p = await browser.newPage(opts); await p.addInitScript(SEED_SCRIPT); await ready(p); return p; } };
}

/** What a lab loaded and ran, for lab-runs.js: the served source of each script, V8's count for each
 *  function in it, and the other files by name. */
function whatRan(coverage, served) {
  const js = {};
  for (const e of coverage) {
    const rel = decodeURIComponent(new URL(e.url).pathname.slice(1));
    if (!served.has(rel) || !/\.m?js$/.test(rel) || e.source == null) continue;
    const fns = e.functions.map((f) => [f.ranges[0].startOffset, f.ranges[0].endOffset, f.ranges[0].count]);
    if (!js[rel]) js[rel] = { source: e.source, fns }; else js[rel].fns.push(...fns);
  }
  return { js, other: [...served].filter((rel) => !js[rel]) };
}

async function record(browser, lab, { port, dt = null, limit = 30, quiet = false }) {
  dt ??= lab.startsWith('gen/') ? 0.1 : 0.01;   // a generated lab's clock runs in seconds
  const errors = [];
  const say = quiet ? () => {} : (m) => process.stderr.write(m + '\n');
  const served = new Set();
  const watch = async (p) => {
    p.on('response', (r) => { const u = new URL(r.url()); if (u.port === String(port) && r.ok()) served.add(decodeURIComponent(u.pathname.slice(1))); });
    await p.coverage.startJSCoverage({ resetOnNavigation: false });
  };
  const { page, url } = await openPage(seeded(browser, watch), lab, { port, dpr: 0.5, log: (m) => { errors.push(m); say(`  ${lab}: ${m}`); } });
  try {
    // zoom levels build after the first frame; record them only once all exist
    await page.waitForFunction(() => !LAB.zoom || !LAB.zoom.worlds || !LAB.zoom.names
      || Object.keys(LAB.zoom.names).every((k) => LAB.zoom.worlds[k]), null, { timeout: 60000 }).catch(() => say(`  ${lab}: zoom levels not all built`));
    await page.evaluate(installSampler);
    await page.waitForTimeout(200);   // a frame already queued on the real clock lands in the virtual queue
    await page.evaluate(() => window.__snap.tick(3));
    const N = await page.evaluate(() => window.__snap.count());
    const samples = [];
    const tEnd = await page.evaluate(() => window.__snap.tEnd());
    if (tEnd != null) {
      const ts = [];
      for (let i = 0; i * dt <= tEnd + 1e-9; i++) ts.push(Math.round(i * dt * 1e6) / 1e6);
      for (let i = 0; i < ts.length; i += 100) samples.push(...await page.evaluate((c) => window.__snap.sweepT(c), ts.slice(i, i + 100)));
    }
    for (let k = 0; k <= N; k++) samples.push(...await page.evaluate((k) => window.__snap.step(k), k));
    for (let k = 0; k < N; k++) {
      const t0 = Date.now();
      const got = await page.evaluate(([k, l]) => window.__snap.play(k, l), [k, limit]);
      samples.push(...got);
      say(`  ${lab}: played step ${k + 1}/${N}, ${got.length} samples, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    }
    return { header: { lab, url, steps: N, tEnd, dt: tEnd != null ? dt : null, recorded: new Date().toISOString(), pinned: PINNED, excluded: EXCLUDED }, errors, samples, ran: whatRan(await page.coverage.stopJSCoverage(), served) };
  } finally { await page.close(); }
}

/* ------------------------------------------------------------ diff */

const maxAbs = (a, b) => { if (!a || !b) return a === b ? 0 : Infinity; let m = 0; for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i])); return m; };

/** Each difference between two records of one key, as [category, object, deviation]. */
function compareRec(key, a, b) {
  const out = [];
  if (!a || !b) { out.push(['structure', key.replace(/^o:/, ''), Infinity]); return out; }
  if (key.startsWith('o:')) {
    const obj = key.slice(2);
    if (a.v !== b.v) { out.push(['visible', obj, Infinity]); return out; }
    if (!a.v) return out;
    out.push(['pose', obj, maxAbs(a.m, b.m)]);
    if (a.mat || b.mat) {
      const ma = a.mat || [], mb = b.mat || [];
      let d = ma.length === mb.length ? 0 : Infinity;
      for (let i = 0; i < Math.min(ma.length, mb.length); i++) {
        if (ma[i][0] !== mb[i][0] || ma[i][2] !== mb[i][2] || ma[i][3] !== mb[i][3]) d = Infinity;
        else d = Math.max(d, Math.abs(ma[i][1] - mb[i][1]));
      }
      out.push(['material', obj, d]);
    }
    if ((a.inst || b.inst) && a.inst !== b.inst) out.push(['instances', obj, Infinity]);
  } else if (key.startsWith('l:')) {
    const obj = key.slice(2);
    for (const f of ['level', 'base', 'max', 'surf']) out.push(['liquid ' + f, obj, a[f] == null && b[f] == null ? 0 : Math.abs(a[f] - b[f])]);
    if (a.vis !== b.vis || a.col !== b.col) out.push(['liquid look', obj, Infinity]);
  } else if (key === 'txt') {
    for (const f of ['step', 'card', 'caption']) if (a[f] !== b[f]) out.push(['text ' + f, '', Infinity]);
  }
  return out;
}

/** The object a key reports under: its innermost named prop, or its first two path segments. */
function groupOf(state, obj) {
  if (!obj) return '';
  const parts = obj.split('/');
  for (let i = parts.length; i > 1; i--) { const r = state['o:' + parts.slice(0, i).join('/')]; if (r && r.p) return parts.slice(0, i).join('/'); }
  return parts.slice(0, 2).join('/');
}

function diff(A, B, tol = 1e-4) {
  const worst = new Map();   // "category|group" → { dev, at, key, n }
  const bump = (cat, grp, key, dev, at) => {
    if (!(dev > tol)) return;
    const k = cat + '|' + grp;
    const w = worst.get(k);
    if (!w) worst.set(k, { cat, grp, dev, at, key, n: 1 });
    else { w.n++; if (dev > w.dev) Object.assign(w, { dev, at, key }); }
  };
  const sa = {}, sb = {};
  const apply = (st, s) => { Object.assign(st, s.d); for (const k of s.x) delete st[k]; };
  const idsB = new Set(B.samples.map((s) => s.id)), idsA = new Set(A.samples.map((s) => s.id));
  let j = 0, compared = 0;
  for (const a of A.samples) {
    apply(sa, a);
    if (!idsB.has(a.id)) { bump('samples', 'only in a', a.id, Infinity, a.id); continue; }
    while (j < B.samples.length && B.samples[j].id !== a.id) {
      apply(sb, B.samples[j]);
      if (!idsA.has(B.samples[j].id)) bump('samples', 'only in b', B.samples[j].id, Infinity, B.samples[j].id);
      j++;
    }
    if (j >= B.samples.length) continue;
    apply(sb, B.samples[j++]);
    compared++;
    for (const k of new Set([...Object.keys(a.d), ...Object.keys(B.samples[j - 1].d), ...diffKeys(sa, sb)])) {
      for (const [cat, obj, dev] of compareRec(k, sa[k], sb[k])) bump(cat, groupOf(sa[k] ? sa : sb, obj), obj || k, dev, a.id);
    }
  }
  for (; j < B.samples.length; j++) if (!idsA.has(B.samples[j].id)) bump('samples', 'only in b', B.samples[j].id, Infinity, B.samples[j].id);
  const ea = new Set(A.errors), eb = new Set(B.errors);
  for (const e of eb) if (!ea.has(e)) bump('errors', 'only in b', e, Infinity, 'load');
  for (const e of ea) if (!eb.has(e)) bump('errors', 'only in a', e, Infinity, 'load');
  return { rows: [...worst.values()].sort((x, y) => x.cat.localeCompare(y.cat) || x.grp.localeCompare(y.grp)), compared };
}

/* A key present in only one state: a structure difference at every sample until it is back. */
function diffKeys(sa, sb) {
  const out = [];
  for (const k in sa) if (!(k in sb)) out.push(k);
  for (const k in sb) if (!(k in sa)) out.push(k);
  return out;
}

function report(name, res, tol) {
  const { rows, compared } = res;
  if (!rows.length) { console.log(`${name}: no differences above ${tol} (${compared} samples)`); return 0; }
  console.log(`${name}: ${rows.length} difference group(s) above ${tol} (${compared} samples)`);
  const fmt = (d) => (d === Infinity ? 'changed' : d.toPrecision(3));
  for (const w of rows) {
    console.log(`  ${w.cat.padEnd(14)} ${(w.grp || '-').padEnd(34)} ${fmt(w.dev).padStart(9)}  at ${w.at}  (${w.n} change${w.n > 1 ? 's' : ''})${w.key && w.key !== w.grp ? '  ' + w.key : ''}`);
  }
  return 1;
}

/* ------------------------------------------------------------ the baseline, made and cached */

const git = (args) => execFileSync('git', args, { cwd: deps.ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const freePort = () => new Promise((res, rej) => { const s = net.createServer(); s.listen(0, () => { const p = s.address().port; s.close(() => res(p)); }); s.on('error', rej); });
const up = (port) => new Promise((res) => http.get({ host: 'localhost', port, path: '/demos/lab/' }, (r) => { r.resume(); res(r.statusCode < 500); }).on('error', () => res(false)));

/** A worktree of the repo at sha, served by its own dev server on a free port, made on first use. */
function baseline(sha) {
  let tree = null;
  return {
    sha,
    async dir() {
      if (tree) return tree.dir;
      const dir = path.join(os.tmpdir(), `kodolab-base-${sha.slice(0, 12)}`);
      if (!fs.existsSync(dir)) git(['worktree', 'add', '--detach', dir, sha]);
      tree = { dir };
      return dir;
    },
    async port() {
      if (tree && tree.port) return tree.port;
      const dir = await this.dir(), port = await freePort();
      tree.server = spawn(process.execPath, [path.join(dir, 'demos', 'tools', 'dev-server.js'), String(port)], { stdio: 'ignore' });
      for (let i = 0; !(await up(port)); i++) {
        if (i > 600) throw new Error(`the baseline server in ${dir} did not start in a minute`);
        await new Promise((r) => setTimeout(r, 100));
      }
      return (tree.port = port);
    },
    close() {
      if (!tree) return;
      if (tree.server) tree.server.kill();
      try { git(['worktree', 'remove', '--force', tree.dir]); } catch (e) { process.stderr.write(`  could not remove ${tree.dir}: ${e.message}\n`); }
    },
  };
}

/* ------------------------------------------------------------ recordings, kept by what they ran */

const CACHE = path.join(DEFAULT_OUT, 'cache'), KEEP = 4;
const readJSON = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const writeWhole = (f, text) => { fs.mkdirSync(path.dirname(f), { recursive: true }); const t = `${f}.${process.pid}`; fs.writeFileSync(t, text); fs.renameSync(t, f); };
const srcFile = (sha) => path.join(CACHE, 'src', sha);

/** Recordings of any version of the labs, each with the files it loaded. One serves as a tree's
 *  recording when those files are the same there (exact), or differ only in code the lab never ran. */
function cache(tool) {
  const metas = (lab) => {
    const dir = path.join(CACHE, lab);
    return !fs.existsSync(dir) ? [] : fs.readdirSync(dir).filter((f) => f.endsWith('.meta.json')).map((f) => ({ ...readJSON(path.join(dir, f)), at: path.join(dir, f) }))
      .sort((a, b) => b.time - a.time);
  };
  return {
    /** Keep a recording made from the files under root; false if the server sent something else. */
    keep(lab, data, root) {
      const files = {}, fns = {}, tree = runs.workTree(root);
      for (const [rel, { source, fns: f }] of Object.entries(data.ran.js)) { files[rel] = runs.shaOf(source); fns[rel] = f; }
      for (const rel of data.ran.other) { const sha = tree.sha(rel); if (sha) files[rel] = sha; }
      if (Object.keys(data.ran.js).some((rel) => files[rel] !== tree.sha(rel))) return false;
      if (data.errors.length) return true;
      for (const [rel, { source }] of Object.entries(data.ran.js)) if (!fs.existsSync(srcFile(files[rel]))) writeWhole(srcFile(files[rel]), source);
      const id = crypto.createHash('sha1').update(tool + JSON.stringify(Object.entries(files).sort())).digest('hex').slice(0, 16), at = path.join(CACHE, lab, id);
      const { ran, ...rest } = data;
      writeWhole(`${at}.json`, JSON.stringify(rest));
      writeWhole(`${at}.meta.json`, JSON.stringify({ tool, time: Date.now(), files, fns }));
      for (const old of metas(lab).slice(KEEP)) for (const f of [old.at, old.at.replace('.meta.json', '.json')]) fs.rmSync(f, { force: true });
      return true;
    },
    /** A kept recording that holds for tree, or null. */
    find(lab, tree, { exact = false } = {}) {
      const all = metas(lab).filter((m) => m.tool === tool && fs.existsSync(m.at.replace('.meta.json', '.json')) && Object.keys(m.fns).every((rel) => fs.existsSync(srcFile(m.files[rel]))));
      const same = (m) => Object.entries(m.files).every(([rel, sha]) => tree.sha(rel) === sha);
      const hit = all.find(same) || (!exact && all.find((m) => !runs.touched(ran(m), tree).length));
      return hit ? { ran: ran(hit), data: () => readJSON(hit.at.replace('.meta.json', '.json')) } : null;
    },
  };
}
const ran = (m) => ({ files: m.files, fns: m.fns, src: (sha) => fs.readFileSync(srcFile(sha), 'utf8') });
/** The recorder's own code and browser: a recording made by another is not comparable. */
const toolId = (browser, key) => crypto.createHash('sha1').update([key, browser.version(), SEED_SCRIPT, installSampler, record, openPage, require('./shot.js').settle].join('\n')).digest('hex');

/** A generated fixture's checker output, one problem a line, from the tree at dir. */
function fixtureLines(dir, name) {
  try { return execFileSync(process.execPath, [path.join(dir, 'demos', 'tools', 'check-lab-spec.js'), name], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).split('\n').filter(Boolean); }
  catch (e) { return [...String(e.stdout || '').split('\n').filter(Boolean), `exit ${e.status}`]; }
}

/* ------------------------------------------------------------ main */

const USAGE = `usage:
  node tools/snapshot.js record <lab> [--port N] [--out file] [--dt 0.01] [--limit 30]
  node tools/snapshot.js diff <a.json> <b.json> [--tol 1e-4]
  node tools/snapshot.js compare <lab...|verbs|all|changed> [--base <port> | --ref <commit>] [--port N] [--out dir] [--tol 1e-4]
  node tools/snapshot.js replay [labs...] [--port N]`;

async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  const { pos, o } = args(rest);
  const port = Number(o.port || 8817), tol = Number(o.tol || 1e-4), dt = o.dt ? Number(o.dt) : null, limit = Number(o.limit || 30);
  const load = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
  const save = (f, data) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(data)); };

  if (cmd === 'diff') {
    if (pos.length !== 2) throw new Error(USAGE);
    return report(path.basename(pos[1]), diff(load(pos[0]), load(pos[1]), tol), tol);
  }
  if (cmd === 'record') {
    if (pos.length !== 1) throw new Error(USAGE);
    const out = o.out || path.join(DEFAULT_OUT, `${pos[0].replace('/', '-')}-${port}.json`);
    const browser = await launch();
    try {
      const data = await record(browser, pos[0], { port, dt, limit });
      save(out, data);
      console.log(`${out}  ${data.samples.length} samples, ${data.header.steps} steps, ${data.errors.length} page errors`);
      return data.errors.length ? 1 : 0;
    } finally { await browser.close(); }
  }
  if (cmd === 'compare') {
    const dir = o.out || DEFAULT_OUT;
    const ref = o.ref || 'HEAD';
    const base = o.base ? null : baseline(git(['rev-parse', ref]));
    const changed = pos.includes('changed'), all = ALL_LABS();
    let labs = labsOf(pos.filter((p) => p !== 'changed')), fixtures = null;
    if (changed) {
      const r = deps.reach(deps.changed(ref)), rel = (f) => path.relative(deps.DEMOS, f);
      labs = [...r.labs.keys()];
      fixtures = r.fixtures;
      console.log(`changed since ${ref}: ${labs.length} of ${all.length} bench labs import it, ${fixtures ? fixtures.length : 0} fixtures`);
      if (r.unreached.length) console.log(`  reached by no lab: ${r.unreached.map(rel).join(', ')}`);
    }
    const exact = pos.includes('all') || !pos.length;
    let bad = 0;
    const browser = labs.length ? await launch() : null;
    const kept = browser && cache(toolId(browser, `dt${dt}-l${limit}`)), work = runs.workTree(), from = base && runs.gitTree(base.sha);
    const idle = [];
    try {
      for (const lab of labs) {
        let a = base && kept.find(lab, from, { exact });
        if (!a) {
          const data = await record(browser, lab, { port: base ? await base.port() : Number(o.base), dt, limit, quiet: !!base });
          if (base) kept.keep(lab, data, await base.dir());
          a = (base && kept.find(lab, from, { exact })) || { data: () => data };
        }
        const why = changed && a.ran ? runs.touched(a.ran, work) : null;
        if (why && !why.length) { idle.push(lab); continue; }
        if (why) console.log(`${lab} runs ${why.slice(0, 3).join('; ')}${why.length > 3 ? `; +${why.length - 3}` : ''}`);
        const b = await record(browser, lab, { port, dt, limit, quiet: !!base });
        if (!kept.keep(lab, b, deps.ROOT)) console.log(`  ${lab}: port ${port} served files that differ from ${deps.ROOT}; not kept`);
        save(path.join(dir, `${lab}-base.json`), a.data());
        save(path.join(dir, `${lab}-${port}.json`), b);
        bad |= report(lab, diff(a.data(), b, tol), tol);
      }
      if (idle.length) console.log(`not compared, they run none of the changed code: ${idle.join(' ')}`);
      for (const name of fixtures || []) {
        const cached = base && path.join(CACHE, 'fixtures', base.sha, `${name}.json`);
        let a = cached && fs.existsSync(cached) ? load(cached) : null;
        if (!a) {
          if (!base) { console.log(`fixture ${name}: needs --ref, not --base`); continue; }
          a = fixtureLines(await base.dir(), name);
          save(cached, a);
        }
        const b = fixtureLines(deps.ROOT, name), sa = new Set(a), sb = new Set(b);
        const gone = a.filter((l) => !sb.has(l)), added = b.filter((l) => !sa.has(l));
        if (!gone.length && !added.length) { console.log(`fixture ${name}: same checker output (${b[b.length - 1] || ''})`); continue; }
        bad = 1;
        console.log(`fixture ${name}: checker output differs`);
        for (const l of gone) console.log(`  - ${l}`);
        for (const l of added) console.log(`  + ${l}`);
      }
    } finally { if (browser) await browser.close(); if (base) base.close(); }
    return bad;
  }
  if (cmd === 'replay') {
    const browser = await launch();
    let bad = 0;
    try {
      for (const lab of labsOf(pos)) {
        const errs = [];
        const { page } = await openPage(browser, lab, { port, dpr: 0.5, log: (m) => errs.push(m) });
        const r = await page.evaluate(async () => { await LAB.lesson.jumpTo(1e6); await new Promise((res) => setTimeout(res, 1500)); return LAB.lesson.step; });
        await page.waitForTimeout(500);
        console.log(`${lab.padEnd(16)} step ${r}  ${errs.length ? 'ERRORS:\n  ' + errs.join('\n  ') : 'ok'}`);
        bad += errs.length;
        await page.close();
      }
    } finally { await browser.close(); }
    return bad ? 1 : 0;
  }
  throw new Error(USAGE);
}

module.exports = { record, diff, seeded, installSampler, baseline, cache, toolId, ALL_LABS, VERB_LABS };

if (require.main === module) main().then((code) => process.exit(code || 0), (e) => { console.error(e.message); process.exit(2); });
