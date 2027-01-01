#!/usr/bin/env node
/* =====================================================================
 *  check-chemistry.mjs: does the library give the textbook result?
 *
 *    node tools/check-chemistry.mjs              both halves
 *    node tools/check-chemistry.mjs --table      the experiments in lab/experiments.js
 *    node tools/check-chemistry.mjs --pairs      every pair on the shelf, against lab/pairs.js
 *    ... --only yeast        experiments whose id holds 'yeast', every reading printed
 *    ... --with vinegar      what each thing on the shelf does with vinegar
 *    ... --all               the pairs that react, and the blanks
 *
 *  Both run lab/rules.js reactor() on one container, as spec.js does, over
 *  lab/substances.js, acids.js, enzymes.js and eggs.js. A container is held
 *  at the °C given: warming up is lab/thermal.js's, checked in check-lab.mjs.
 *
 *  check-lab.mjs asserts that each rule does what it says. This asks
 *  whether an experiment comes out right and whether anything is missing.
 *
 *  A new rule or substance: add its experiment to lab/experiments.js and its
 *  pairs to lab/pairs.js, from a textbook, before running this.
 *
 *  Exit 1 on a wrong result, and on a gap that has closed (take its note
 *  off). A known gap is listed, not failed.
 * ===================================================================== */
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { load, DEMOS } from './load-esm.mjs';

const S = await load('lab/substances.js');
const R = await load('lab/rules.js');
const { HEATED_C, usable } = await load('lab/thermal.js');

const { EXPERIMENTS, ELSEWHERE, DECLARED } = await load('lab/experiments.js');
const { PAIRS, NOTHING } = await load('lab/pairs.js');

const flag = (k) => process.argv.includes(`--${k}`);
const arg = (k) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : null; };
const ONLY = arg('only'), WITH = arg('with');
const both = !flag('table') && !flag('pairs') && !ONLY && !WITH;
let failed = 0;
const fail = (msg) => { failed++; console.log(`  FAIL ${msg}`); };
const sum = (list) => list.reduce((a, x) => a + x, 0);

/* ---------- a bench of containers, its clock in real seconds ---------- */

class Missing extends Error {}
const amounts = (c) => Object.fromEntries(Object.entries(c).map(([k, v]) => {
  try { S.substance(k); } catch { throw new Missing(`no substance '${k}'`); }
  return [k, typeof v === 'string' ? S.powderML(k, parseFloat(v)) : v];
}));
/** tubes: [{ in, add, C, lit }]; stays: [{ id, box, t0, t1 }] of props { id, tissue | egg } */
function bench(tubes, props = [], stays = [], membranes = []) {
  const boxes = tubes.map((_, i) => `b${i}`), start = tubes.map((a) => amounts(a.in));
  const flows = tubes.flatMap((a, i) => (a.add || []).map(([t, c]) => ({ from: null, into: `b${i}`, moves: amounts(c), start: t, end: t + 1 })));   // poured over a second, as a pour is: enzymes.js reads what is there as one starts
  const steps = tubes.map((a) => (Array.isArray(a.C) ? a.C : [[0, a.C ?? S.ROOM_C]])), sun = (box) => { const a = tubes[+box.slice(1)]; return (a.lit || 0) * usable(a.film); };
  const temp = (box, t) => steps[+box.slice(1)].filter(([t0]) => t0 <= t).at(-1)[1];
  const turns = [...new Set([...steps.flat().map(([t]) => t), ...flows.flatMap((f) => [f.start, f.end]), ...stays.flatMap((s) => [s.t0, s.t1])])].sort((a, b) => a - b);
  const rx = R.reactor({
    boxes, flows, temp, breaks: () => turns, edges: () => turns, moments: () => turns, stays: () => stays.map((s) => { const p = props.find((x) => x.id === s.id); return { ...s, prop: p, tissue: p.tissue, mass: 2 }; }), membranes: () => membranes,
    base: (t) => { const M = new Map(boxes.map((b, i) => [b, { ...start[i] }])); for (const f of flows) if (t > f.start) for (const [k, v] of Object.entries(f.moves)) M.get(f.into)[k] = (M.get(f.into)[k] || 0) + v * Math.min(1, t - f.start); return M; },
    triggers: (box) => flows.filter((f) => f.into === box).map((f) => ({ on: 'pour-in', t0: f.start, t1: f.end, u: (t) => Math.min(1, Math.max(0, t - f.start)) })),
    held: (box, t) => props.filter((p) => stays.some((s) => s.id === p.id && s.box === box && s.t0 <= t && t < s.t1)),
    cond: (box, name, t) => ({ temp: temp(box, t), heated: temp(box, t) >= HEATED_C, lit: (tubes[+box.slice(1)].lit || 0) > 0, light: sun(box), g: tubes[+box.slice(1)].g || 0 })[name],
    real: (t) => t, clockAt: (r) => r,
  });
  return { rx, start, flows, temp, sun, at: (t, i = 0) => rx.contentsAt(t).get(`b${i}`) };
}

/* ---------- reading it ---------- */

/** A raw linear hex as the word a student would write down. */
function colourName(hex) {
  const [r, g, b] = [16, 8, 0].map((n) => ((hex >> n) & 255) / 255).map((c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055));
  const hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo, L = (hi + lo) / 2;
  if (hi < 0.2) return 'black';
  if (d < 0.13) return L > 0.6 ? 'clear' : 'grey';
  const h = 60 * (hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4);
  if (h < 15 || h >= 340) return L > 0.7 ? 'pink' : 'red';
  if (h < 42) return L < 0.4 ? 'brown' : 'orange';
  return h < 72 ? 'yellow' : h < 165 ? 'green' : h < 250 ? 'blue' : h < 300 ? 'violet' : 'pink';
}
const TUBE = 1.33;   // how deep a test tube reads (props/glassware.js)
const layerColour = (L) => (L ? colourName(S.layerColor(L.subs, { depth: TUBE })) : 'empty');
const grams = (c, test) => sum(Object.entries(c).filter(([k, v]) => v > 0 && test(S.substance(k), k)).map(([k, v]) => S.grams(k, v)));
const given = (B) => new Set([...B.start, ...B.flows.map((f) => f.moves)].flatMap((c) => Object.keys(c)));

/* see: the least difference a student would notice; rel: or that share of the larger reading */
const READS = {
  gas: { unit: 'mL', see: 1, rel: 0.05, of: (B, t) => R.caught(B.rx.occurrences(), 'b0', 0, t).mL },
  froth: { unit: 'mL', see: 1, rel: 0.05, of: (B, t) => sum(B.rx.occurrences().filter((o) => o.rule.state).map((o) => o.rule.state(o.k(t), { box: { contents: B.at(t) }, input: () => o.input(t) }).box?.froth || 0)) },
  sugar: { unit: 'g reducing', see: 2e-3, rel: 0.05, of: (B, t) => S.gramsOf(B.at(t), 'reducing-sugar') },
  glucose: { unit: 'mmol', see: 0.1, rel: 0.05, of: (B, t) => S.mmolOf(B.at(t), 'glucose') },
  ethanol: { unit: 'mmol', see: 0.5, rel: 0.05, of: (B, t) => B.at(t).ethanol || 0 },
  curds: { unit: 'g', see: 0.05, rel: 0.05, of: (B, t) => { const had = given(B); return grams(B.at(t), (s, k) => s.phase === 'solid' && !had.has(k)); } },
  undissolved: { unit: 'g', see: 0.1, rel: 0.02, of: (B, t) => grams(B.at(t), (s) => s.powder) },
  dna: { unit: 'µg', see: 1, rel: 0.05, of: (B, t) => B.at(t)['dna-fibres'] || 0 },
  dye: { unit: 'mL blue', see: 0.05, rel: 0.05, of: (B, t) => B.at(t).dpip || 0 },
  pH: { unit: '', see: 0.2, rel: 0, of: (B, t) => S.readPH(B.at(t)) },
  layers: { unit: '', see: 1, rel: 0, of: (B, t) => S.layers(B.at(t)).length },
  colour: { of: (B, t) => layerColour(S.layers(B.at(t))[0]) },
  top: { of: (B, t) => layerColour(S.layers(B.at(t)).at(-1)) },
  warmth: { unit: '°C', see: 0.5, rel: 0, of: (B, t) => B.rx.warmed('b0', t) },
  set: { unit: '% set', see: 5, rel: 0, of: (B, t) => { const c = B.at(t), all = sum(['gelatin-solution', 'gelatin-set', 'gelatin-cut'].map((k) => Math.max(0, c[k] || 0))); return all > 0 ? (100 * (c['gelatin-set'] || 0)) / all : 0; } },
  uptake: { unit: 'mL O2', see: 0.03, rel: 0.05, of: (B, t) => sum(B.rx.occurrences().filter((o) => o.key === 'respire').map((o) => o.k(t))) },
  bagMass: { unit: '% gained', see: 1, rel: 0, of: (B, t) => { const g = (c) => sum(Object.entries(c).map(([k, v]) => S.grams(k, v))); return 100 * (g(B.at(t, 1)) / g(B.at(0, 1)) - 1); } },
  bagColour: { of: (B, t) => layerColour(S.layers(B.at(t, 1))[0]) },
  bathColour: { of: (B, t) => layerColour(S.layers(B.at(t, 0))[0]) },
  // a prop's, after its last soak
  ...Object.fromEntries([['cleared', 'cm', 0.05], ['floats', 'of the gas to float', 0.03], ['front', 'of the paper', 0.03], ['plasmolysed', '', 0.05]].map(([k, unit, see]) => [k, { unit, see, rel: 0, soak: (B) => propAfter(B, B.prop)[1][k === 'floats' ? 'gas' : k] || 0 }])),
  violet: { unit: 'violet left', see: 0.1, rel: 0, soak: (B) => { const s = propAfter(B, B.prop)[1]; return R.violetLeft(B.prop.sample.kind === 'gram-positive', s); } },
  clearedShare: { unit: '% of the cube', see: 3, rel: 0, soak: (B) => { const a = B.prop.agar.size, x = propAfter(B, B.prop)[1].cleared || 0; return 100 * (1 - ((a - 2 * x) / a) ** 3); } },
  drip: { unit: 'mL', see: 0.1, rel: 0.05, soak: (B) => B.at(B.end, B.stays.length - 1).juice || 0 },
  gasOff: { unit: 'mL', see: 1, rel: 0.05, soak: (B) => R.caught(B.rx.occurrences(), 'b0', 0, B.end).mL },
  core: { unit: '%', see: 0.5, rel: 0, soak: (B) => coreAfter(B) },
  shell: { unit: '% left', see: 1, rel: 0, soak: (B) => 100 * B.rx.egg('egg', B.end).shell },
  eggMass: { unit: '%', see: 1, rel: 0, soak: (B) => 100 * (B.rx.egg('egg', B.end).mass / B.rx.egg('egg', B.stays.at(-1).t0).mass - 1) },
};

/** A 1 cm potato core's change in mass over its last soak, as spec.js replays it: each rule's state in
 *  turn, one container after another. */
function coreAfter(B) { const [was, is] = propAfter(B, CORE, { mass: 2, water: 1, diameter: 1, alive: 1 }); return 100 * (is.mass / was.mass - 1); }
/** A prop's state before and after its last soak. */
function propAfter(B, prop, born = {}) {
  let self = born, from = born;
  for (const s of B.stays) {
    from = self;
    const secs = s.t1 - s.t0, t = s.t1 - 1e-6, C = B.temp(s.box, s.t0);
    for (const o of B.rx.occurrences().filter((x) => x.box === s.box && x.rule.each && x.rule.state)) {
      const ctx = { box: { contents: B.rx.contentsAt(t).get(s.box) }, prop, id: prop.id, self, secs, light: (f) => f(B.sun(s.box)) * secs, heat: (min, f) => (C >= min ? f(C) * secs : 0) };
      self = { ...self, ...o.rule.state(o.k(t), ctx).held };
    }
  }
  return [from, self];
}
/* What a row's `prop` names, moved through its soaks. */
const SAMPLES = {
  agar1: { agar: { size: 1 } }, agar2: { agar: { size: 2 } }, agar3: { agar: { size: 3 } }, disk: { leaf: true }, paper: { paper: true },
  elodea: { sample: { kind: 'elodea' } }, positive: { sample: { kind: 'gram-positive' } }, negative: { sample: { kind: 'gram-negative' } }, berry: { becomes: { juice: 10, pulp: 2 } },
};
const CORE = { id: 'core', tissue: S.TISSUES.potato }, EGG = { id: 'egg', egg: true };

function read(row, arm) {
  const M = READS[row.read];
  if (arm.bag) return M.of(bench([{ in: arm.in }, { in: arm.bag }], [], [], [{ bag: 'b1', bath: 'b0', t0: 0, t1: null }]), row.at);
  if (arm.spins) {   // each spin's supernatant goes on to the next; `take` is what is tested, in peroxide
    let c = arm.in, pellet = {};
    for (const [g, secs] of arm.spins) {
      const all = Object.entries(bench([{ in: c, g }]).at(secs)).filter(([, v]) => v > 1e-9);
      pellet = Object.fromEntries(all.filter(([k]) => S.stuck(k))); c = Object.fromEntries(all.filter(([k]) => !S.stuck(k)));
    }
    return M.of(bench([{ in: { peroxide: 5 }, add: [[1, arm.take === 'pellet' ? pellet : c]] }]), 1 + row.at);
  }
  if (!arm.soak) { const last = Math.max(0, ...(arm.add || []).map(([t]) => t)); return M.of(bench([arm]), last + row.at); }
  let t = 0;
  const prop = row.egg ? EGG : arm.prop ? { id: arm.prop, ...SAMPLES[arm.prop] } : CORE, stays = arm.soak.map((s, i) => ({ id: prop.id, box: `b${i}`, t0: t, t1: (t += s.secs) }));
  const B = bench(arm.soak, [prop], stays);
  return M.soak({ ...B, stays, prop, end: t - 1e-6 });
}

/* ---------- the experiments ---------- */

const NUM = '(-?\\d+(?:\\.\\d+)?)';
/** What an expectation gets wrong, or null. */
function wrong(text, got, M) {
  const val = (name) => { if (!(name in got)) throw new Error(`no arm '${name}' in '${text}'`); return got[name]; };
  const gap = (a, b) => Math.max(M.see, M.rel * Math.max(Math.abs(a), Math.abs(b)));
  let m;
  if ((m = text.match(/^(.+) (is|not) ([a-z|]+)$/))) return m[3].split('|').includes(val(m[1])) === (m[2] === 'is') ? null : text;
  if ((m = text.match(new RegExp(`^(.+) ${NUM}\\.\\.${NUM}$`)))) { const v = val(m[1]); return v >= +m[2] && v <= +m[3] ? null : text; }
  if ((m = text.match(new RegExp(`^(.+) ([=<>]) ${NUM}$`))) && !(text.split(/ [=<>] /).at(-1) in got)) {
    const v = val(m[1]), n = +m[3];
    return (m[2] === '=' ? Math.abs(v - n) < M.see : m[2] === '<' ? v < n : v > n) ? null : text;
  }
  const parts = text.split(/ ([<~]) /);
  if (parts.length < 3) throw new Error(`cannot read '${text}'`);
  for (let i = 0; i + 2 < parts.length; i += 2) {
    const a = val(parts[i]), b = val(parts[i + 2]);
    if (parts[i + 1] === '<' ? !(b - a >= gap(a, b)) : Math.abs(a - b) >= gap(a, b)) return `${parts[i]} ${parts[i + 1]} ${parts[i + 2]}`;
  }
  return null;
}
const show = (v) => (typeof v === 'number' ? +v.toPrecision(3) : v);

function table() {
  S.declare(DECLARED);
  const rows = EXPERIMENTS.filter((r) => !ONLY || r.id.includes(ONLY)), gaps = [];
  let right = 0;
  for (const row of rows) {
    if (row.missing) { gaps.push([row, `needs ${row.missing}`]); continue; }
    const M = READS[row.read], got = {};
    let bad;
    try {
      for (const [name, arm] of Object.entries(row.arms)) got[name] = read(row, arm);
      bad = row.expect.map((e) => wrong(e, got, M)).filter(Boolean);
    } catch (e) { if (!(e instanceof Missing)) throw new Error(`${row.id}: ${e.message}`, { cause: e }); bad = [e.message]; }
    const readings = Object.entries(got).map(([k, v]) => `${k} ${show(v)}`).join(', ') + (M.unit ? ` ${M.unit}` : '');
    if (ONLY) console.log(`  ${row.id}: ${readings}`);
    if (!bad.length && row.gap) fail(`${row.id} now comes out right: take its gap note off (${row.gap})`);
    else if (!bad.length) right++;
    else if (row.gap) gaps.push([row, row.gap]);
    else fail(`${row.id}: expected ${bad.join('; ')}. Got ${readings}`);
  }
  S.declare([]);
  if (!ONLY) {
    const slugs = readdirSync(path.join(DEMOS, 'lab/gen/requests')).filter((f) => f.endsWith('.md') && f !== 'README.md').map((f) => f.slice(0, -3));
    const from = new Set(EXPERIMENTS.flatMap((r) => r.from || []));
    for (const s of slugs) if (!from.has(s) === !ELSEWHERE[s]) fail(`request ${s}: ${from.has(s) ? 'in a row and in ELSEWHERE' : 'in no row, and not in ELSEWHERE'}`);
    for (const s of [...from, ...Object.keys(ELSEWHERE)]) if (!slugs.includes(s)) fail(`no request '${s}'`);
  }
  console.log(`\nExperiments: ${right} of ${rows.length} come out right, ${gaps.length} known gaps`);
  for (const [row, why] of gaps) console.log(`  gap  ${row.id}: ${why}`);
}

/* ---------- every pair ---------- */

/* Not on a shelf: what a reaction makes, or a solute that rides in a liquid. */
const MADE = ['debris', 'dpip-reduced', 'starch-iodine', 'benedicts-reduced', 'benedicts-red', 'biuret-violet', 'sudan-oil', 'sudan-fat', 'dna-fibres', 'banana-debris', 'kiwi-debris', 'curd', 'whey', 'egg-white-set', 'egg-white-thin', 'oil-droplets', 'gelatin-set', 'gelatin-cut', 'lugol-spent', 'bradford-blue'];
const SOLUTIONS = ['hcl-0.1M', 'naoh-0.1M', 'nacl-0.5M', 'sucrose-0.5M'], PROPS = ['potato core', 'egg'];
const SHELF = [...Object.keys(S.SUBSTANCES).filter((k) => S.substance(k).phase !== 'solute' && !MADE.includes(k)), ...SOLUTIONS, ...PROPS];
const WHEN = { room: {}, hot: { C: 100 }, lit: { lit: 1 } }, WAIT = 1800;
const isLiquid = (k) => !PROPS.includes(k) && S.substance(k).phase === 'liquid';

/** The rules that run on these together, dry ones in water. */
function runs(keys, when) {
  const c = {};
  for (const k of keys) if (!PROPS.includes(k)) c[k] = isLiquid(k) ? 10 : S.powderML(k, 1);
  if (!keys.some(isLiquid)) c.water = (c.water || 0) + 10;
  const props = [CORE, EGG].filter((p) => keys.includes(p.egg ? 'egg' : 'potato core'));
  const B = bench([{ in: c, ...WHEN[when] }], props, props.map((p) => ({ id: p.id, box: 'b0', t0: 0, t1: WAIT })));
  const ran = B.rx.occurrences().filter((o) => o.k(WAIT - 1) > 1e-3).map((o) => o.key);
  if (keys.some((k) => S.SUBSTANCES[k]?.indicator) && S.pHOf(B.at(WAIT - 1)) != null && !ran.includes('indicator')) ran.push('indicator');   // its colour follows the pH of a dissolved powder with no rule
  return ran;
}
/* Anything wet sets these off, so they answer a pair that was asked about and surprise nobody. */
const ALWAYS = ['indicator', 'osmosis', 'scald'];
const alone = new Map();
const aloneIn = (k, when) => { const id = `${k}:${when}`; if (!alone.has(id)) alone.set(id, runs([k], when)); return alone.get(id); };
/** Rules the pair sets off that neither does alone (a dry one in water). A powder dissolving is no reaction. */
function reacts(a, b, when) {
  const own = a === 'water' || b === 'water' ? [] : [...aloneIn(a, when), ...aloneIn(b, when)];
  return runs([a, b], when).filter((r) => r !== 'dissolve' && (ALWAYS.includes(r) ? isLiquid(a) || isLiquid(b) : !own.includes(r)));
}

function pairs() {
  const asked = new Map();
  for (const [list, nothing] of [[PAIRS, false], [NOTHING, true]]) for (const [as, bs, what, { when = 'room', rule, gap } = {}] of list) for (const a of as) for (const b of bs) {
    for (const k of [a, b]) if (!SHELF.includes(k)) fail(`pairs.js: '${k}' is not on the shelf`);
    const id = [a, b].sort().join(' + ');
    if (asked.has(id)) fail(`pairs.js: ${id} is listed twice`);
    asked.set(id, { what, when, rule, gap, nothing });
  }
  let n = 0, silent = 0;
  const found = [], gaps = new Map(), surprises = new Map(), blanks = [];
  const add = (M, k, v) => M.set(k, [...(M.get(k) || []), v]);
  for (let i = 0; i < SHELF.length; i++) for (let j = i + 1; j < SHELF.length; j++) {
    const a = SHELF[i], b = SHELF[j], id = [a, b].sort().join(' + ');
    if (WITH && a !== WITH && b !== WITH) continue;
    n++;
    const by = Object.fromEntries(Object.keys(WHEN).map((w) => [w, reacts(a, b, w)]));
    const any = [...new Set(Object.values(by).flat())], want = asked.get(id);
    const how = any.map((r) => `${r}${by.room.includes(r) ? '' : by.hot.includes(r) ? ' (hot)' : ' (lit)'}`).join(', ');
    if (WITH) { console.log(`  ${a === WITH ? b : a}: ${how || (want && !want.nothing ? `NOTHING, should: ${want.what}` : '-')}`); continue; }
    if (any.some((r) => want || !ALWAYS.includes(r))) found.push(`${id}: ${how}`); else { silent++; blanks.push(id); }
    if (!want) { for (const r of any) if (!ALWAYS.includes(r)) add(surprises, r, id); continue; }
    if (want.nothing) {
      const ran = any.filter((r) => !ALWAYS.includes(r));
      if (!ran.length && want.gap) fail(`pairs: ${id} now does nothing: take its gap mark off`);
      else if (ran.length && want.gap) add(gaps, want.what, id);
      else if (ran.length) fail(`${id}: ${ran} runs, should do nothing: ${want.what}`);
      continue;
    }
    const hits = by[want.when].filter((r) => (want.rule ? r === want.rule : !ALWAYS.includes(r) || (r === 'indicator' && (S.SUBSTANCES[a]?.indicator || S.SUBSTANCES[b]?.indicator))));
    if (hits.length) { if (want.gap) fail(`pairs: ${id} now reacts (${hits}): take its gap mark off`); }
    else if (want.gap) add(gaps, want.what, id);
    else fail(`${id}: nothing runs${want.when === 'room' ? '' : ` (${want.when})`}, should: ${want.what}`);
  }
  if (WITH) return;
  const list = (M) => { for (const [k, v] of M) console.log(`  ${k}: ${v.join('; ')}`); };
  console.log(`\nPairs: ${n} of ${SHELF.length} things, each at room temperature, boiling and lit. ${found.length} react, ${silent} do nothing`);
  console.log(`\nKnown gaps, ${sum([...gaps.values()].map((v) => v.length))} pairs`); list(gaps);
  if (flag('all')) {
    console.log('\nReact, and not listed in lab/pairs.js'); list(surprises);
    console.log('\nDo nothing'); const by = new Map(); for (const id of blanks) { const [a, b] = id.split(' + '); add(by, a, b); } list(by);
  } else console.log(`\n${new Set([...surprises.values()].flat()).size} react that lab/pairs.js does not list, and ${silent} blanks: --all prints both`);
}

if (both || flag('table') || ONLY) table();
if (both || flag('pairs') || WITH) pairs();
console.log(failed ? `\n${failed} failed` : '\nall as expected');
process.exit(failed ? 1 : 0);
