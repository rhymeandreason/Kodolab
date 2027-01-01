#!/usr/bin/env node
/* check-lab.mjs: lab/substances.js, lab/rules.js and the behaviours in lab/props/behaviours.js,
 * asserted with no browser. Every reaction rule ships with its assertions here, run through
 * rules.js reactor() on a toy bench, the same code spec.js runs; so does measuring (lab/measure.js:
 * align's pose, the table's derived columns), an instrument's reading and a scoop's grams, and heat and
 * light (lab/thermal.js): a container's temperature and a lamp's light, and the rules that test them;
 * and enzymes (lab/enzymes.js): the rate law's shape, denaturation read from temperature history.
 *
 * The hand verbs (pipette, drops, mix, fit, label) are checked through the validator and the replay
 * on lab/gen/verbs-sampler: the µL ledger, mixed as it is scrubbed, and each refusal.
 *
 *   node lab/check-lab.mjs          exit 1 on any failure */
import { readFileSync, readdirSync } from 'node:fs';

const src = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');
const url = (code) => 'data:text/javascript,' + encodeURIComponent(code);
const acidURL = url(src('./acids.js'));
const A = await import(acidURL);
const subsURL = url(src('./substances.js').replace("'./acids.js'", JSON.stringify(acidURL)));
const S = await import(subsURL);
const thermURL = url(src('./thermal.js').replace("'./substances.js'", JSON.stringify(subsURL)));
const H = await import(thermURL);
const enzURL = url(src('./enzymes.js').replace("'./substances.js'", JSON.stringify(subsURL)));
const Z = await import(enzURL);
const eggURL = url(src('./eggs.js').replace("'./substances.js'", JSON.stringify(subsURL)));
const G = await import(eggURL);
const R = await import(url(src('./rules.js').replace("'./substances.js'", JSON.stringify(subsURL)).replace("'./thermal.js'", JSON.stringify(thermURL)).replace("'./enzymes.js'", JSON.stringify(enzURL)).replace("'./eggs.js'", JSON.stringify(eggURL))));
const B = await import(url(src('./props/behaviours.js').replace("'../substances.js'", JSON.stringify(subsURL)).replace("'../thermal.js'", JSON.stringify(thermURL)).replace("'../eggs.js'", JSON.stringify(eggURL))));

/* Verbs whose roles and options schema.js checks for every verb, with nothing of their own to add. */
const UNCHECKED = ['attach', 'release', 'discard', 'stir', 'spin', 'bore'];

let fails = 0, n = 0;
const ok = (cond, msg) => { n++; if (!cond) { fails++; console.log('  FAIL ' + msg); } };
const near = (a, b, msg, eps = 1e-6) => ok(Math.abs(a - b) <= eps, `${msg}: ${a} vs ${b}`);

/* substances */
for (const [k, s] of Object.entries(S.SUBSTANCES)) {
  ok(['liquid', 'solid', 'solute'].includes(s.phase), `${k}: phase ${s.phase}`);
  if (s.phase !== 'solute') ok(s.density > 0, `${k}: density`);
  if (s.phase === 'liquid') ok(!!s.blend, `${k}: a liquid needs a blend group`);
  ok(typeof s.filterable === 'boolean', `${k}: filterable`);
  if (s.lyses) ok(!!S.SUBSTANCES[s.lyses], `${k}: lyses into ${s.lyses}`);
  if (s.phase === 'solid') ok(!s.filterable, `${k}: a paper filter holds solids`);
}
const tube = { juice: 6, 'extraction-buffer': 14, dna: 5, isopropanol: 17 };
const L = S.layers(tube);
ok(L.length === 2 && L[0].blend === 'aqueous' && L[1].blend === 'alcohol', 'isopropanol floats on the aqueous filtrate');
ok(L[0].subs.dna === 5, 'a solute rides in its blend\'s layer');
near(S.liquidML({ juice: 64, 'extraction-buffer': 162, pulp: 12, dna: 300 }), 226, 'a level counts liquids, not solids or solutes');
const J = S.linear(S.SUBSTANCES.juice.color), hexJ = S.toHex(J);
ok(S.layerColor({ juice: 10 }) === hexJ, 'pure juice at depth 1 is its own colour');
const dil = S.linear(S.layerColor({ juice: 64, 'extraction-buffer': 162 })), deep = S.linear(S.layerColor({ juice: 64, 'extraction-buffer': 162 }, { depth: 2 }));
ok(dil.every((c, i) => c >= J[i] - 1e-3), 'diluting juice in clear buffer lightens it');
ok(deep.every((c, i) => c <= dil[i] + 1e-3), 'a deeper vessel reads darker');
ok(S.layerColor({ 'extraction-buffer': 10 }, { clear: 0x123456 }) === 0x123456, 'a clear liquid shows the vessel\'s clear colour');
ok(!S.passes('pulp') && S.passes('juice') && S.passes('dna'), 'a filter holds pulp, passes juice and dissolved DNA');

/* rules, run through the reactor spec.js uses, on a toy bench: string ids for containers, flows
   linear across [start, end], triggers and held props as given. real(t) is 10 s a clock unit, so a
   rule timed by the clock instead of real seconds fails. */
const lin = (a, b) => (t) => Math.min(1, Math.max(0, (t - a) / (b - a)));
const REAL = 10;
function bench({ init, flows = [], triggers = {}, held = {}, cond = {}, rules, moments = [] }) {
  const boxes = Object.keys(init);
  const fl = flows.map((f) => ({ end: f.start + 1, ...f, k: lin(f.start, f.end ?? f.start + 1) }));
  const base = (t) => {
    const C = new Map(boxes.map((b) => [b, { ...init[b] }]));
    for (const f of fl) for (const [s, v] of Object.entries(f.moves)) {
      if (f.from) C.get(f.from)[s] = (C.get(f.from)[s] || 0) - v * f.k(t);
      if (f.into) C.get(f.into)[s] = (C.get(f.into)[s] || 0) + v * f.k(t);
    }
    return C;
  };
  const trig = (box) => [
    ...fl.filter((f) => f.into === box).map((f) => ({ on: 'pour-in', t0: f.start, t1: f.end, u: lin(f.start, f.end) })),
    ...(triggers[box] || []).map(([on, t0, t1]) => ({ on, t0, t1, u: lin(t0, t1) })),
  ];
  const rx = R.reactor({
    ...(rules ? { rules } : {}), boxes, base, flows: fl, triggers: trig,
    moments: (box) => [...moments, ...(held[box] || []).map(([, since]) => since)],
    held: (box, t) => (held[box] || []).filter(([, since]) => since <= t).map(([p]) => p),
    cond: (box, name, t) => (typeof cond[name] === 'function' ? cond[name](t) : cond[name]),
    real: (t) => t * REAL, clockAt: (r) => r / REAL,
  });
  const at = (t, box) => rx.contentsAt(t).get(box);
  const occ = (key, box) => rx.occurrences().find((o) => o.key === key && o.box === box) || null;
  return { rx, at, occ };
}
const T = (secs) => secs / REAL;   // clock units for real seconds

/* rule: mash. Juice waits for the flesh to split; the berry is gone by the end of the squish */
const berry = { becomes: { pulp: 12, juice: 64 } };
{
  const { at, occ, rx } = bench({ init: { bag: {} }, held: { bag: [[berry, 1]] }, triggers: { bag: [['squish', 2, 3]] } });
  const o = occ('mash', 'bag');
  ok(o && o.on === 1, 'mash: under way once the berry is in the bag');
  near(at(1.9, 'bag').pulp || 0, 0, 'mash: nothing before squeezing');
  near(at(2.3, 'bag').juice || 0, 0, 'mash: juice waits for the flesh to split');
  near(at(3, 'bag').juice, 64, 'mash: all the juice out by the end');
  near(at(3, 'bag').pulp, 12, 'mash: all the pulp by the end');
  const st = R.RULES.mash.state(o.k(3), { box: { squash: 0.4 } }).held;
  near(st.whole, 0, 'mash: the berry is gone when the squeezing ends');
  near(R.RULES.mash.state(o.k(2.5), { box: { squash: 0.4 } }).held.pressed, 0.4, 'mash: the berry is pressed as the bag is');
  ok(rx.made(o).pulp === 12 && rx.made(o).juice === 64, 'mash: makes what the prop becomes');
}
ok(!bench({ init: { bag: {} }, triggers: { bag: [['squish', 2, 3]] } }).occ('mash', 'bag'), 'mash: an empty bag squished makes nothing');
near(bench({ init: { bag: {} }, held: { bag: [[berry, 1]] } }).at(5, 'bag').pulp || 0, 0, 'mash: a berry never squeezed stays whole');

/* rule: lysis. Buffer poured on pulp at t 0..1: the minute runs in real seconds from the first drop */
const lysisBag = (more = {}) => bench({ init: { bag: { pulp: 12, juice: 64 } }, flows: [{ into: 'bag', moves: { 'extraction-buffer': 162 }, start: 0 }], ...more });
{
  const { at, occ } = lysisBag();
  const o = occ('lysis', 'bag'), secs = R.RULES.lysis.secs;
  ok(o && o.on < 1e-3, 'lysis: starts as the buffer meets the pulp');
  near(at(o.on + T(secs / 2), 'bag').pulp, 6, 'lysis: half the pulp lysed half way through its real seconds', 1e-6);
  near(at(o.on + T(secs), 'bag').pulp, 0, 'lysis: done at its secs, in real seconds', 1e-6);
  near(at(9, 'bag').debris, 12, 'lysis conserves the solid: pulp becomes debris');
  near(at(9, 'bag').dna, 12 * S.SUBSTANCES.pulp.dna, 'lysis frees all the pulp\'s DNA');
  near(at(o.on, 'bag').dna || 0, 0, 'lysis: nothing at the moment they meet');
}
ok(!bench({ init: { bag: { pulp: 12, juice: 64 } } }).occ('lysis', 'bag'), 'lysis: no detergent, no lysis');
{   // mixing: unset (no mix act works the container) lets it run; 0 holds it back; under way starts it
  ok(!lysisBag({ cond: { mixed: 0 } }).occ('lysis', 'bag'), 'lysis: waits in a container a mix act works, while unmixed');
  const o = lysisBag({ cond: { mixed: (t) => (t >= 3 ? 1e-3 : 0) }, moments: [3] }).occ('lysis', 'bag');
  ok(o && Math.abs(o.on - 3) < 1e-9, 'lysis: starts the moment the mixing does');
}
ok(!bench({ init: { bag: { juice: 64 } }, flows: [{ into: 'bag', moves: { 'extraction-buffer': 162 }, start: 0 }] }).occ('lysis', 'bag'), 'lysis: no cells, nothing to free');
{   // poured out at clock 2 (20 real s): what had lysed leaves with it, and nothing goes negative
  const { at } = lysisBag({ init: { bag: { pulp: 12, juice: 64 }, cup: {} }, flows: [{ into: 'bag', moves: { 'extraction-buffer': 162 }, start: 0, end: 1e-3 }] });
  const mid = at(2 + 1e-6, 'bag');   // a flow takes its mix just past its start, as spec.js's do
  const B2 = bench({ init: { bag: { pulp: 12, juice: 64 }, cup: {} }, flows: [{ into: 'bag', moves: { 'extraction-buffer': 162 }, start: 0, end: 1e-3 }, { from: 'bag', into: 'cup', moves: mid, start: 2, end: 2.5 }] });
  const after = B2.at(20, 'bag'), cup = B2.at(20, 'cup');
  ok(Object.values(after).every((v) => Math.abs(v) < 1e-3), 'lysis: a bag poured out holds nothing after (to the instant its mix is taken) ' + JSON.stringify(after));
  ok(B2.at(2.5, 'cup').debris >= mid.debris - 1e-6, 'lysis: the cup gets what had lysed when it was poured');
  near(cup.debris + (cup.pulp || 0), 12, 'lysis: and goes on in the cup, conserving the solid');
}

/* rule: precipitate. Alcohol layered on salty DNA at clock 1 */
const tube0 = { juice: 6, 'extraction-buffer': 14, dna: 5 };
{
  const { at, occ } = bench({ init: { tube: tube0 }, flows: [{ into: 'tube', moves: { isopropanol: 17 }, start: 1, end: 1.5 }] });
  const o = occ('precipitate', 'tube'), secs = R.RULES.precipitate.secs;
  ok(o && Math.abs(o.on - 1) < 1e-3, 'precipitate: starts as the alcohol meets the filtrate');
  near(at(o.on + T(150), 'tube')['dna-fibres'], 2.5, 'precipitate: half at 2.5 real minutes', 1e-6);
  near(at(o.on + T(secs), 'tube')['dna-fibres'], 5, 'precipitate: done in five', 1e-6);
  near(at(o.on + T(3 * secs), 'tube')['dna-fibres'], 5, 'precipitate: never more than there was', 1e-6);
  near(R.RULES.precipitate.state(0.3).of.formed, 0.3, 'precipitate: the prop showing it reads how much has formed');
}
ok(R.precipitates({ ...tube0, isopropanol: 17 }), 'precipitate: DNA and salt under alcohol');
ok(!bench({ init: { tube: tube0 } }).occ('precipitate', 'tube'), 'precipitate: no alcohol, nothing comes out');
{   // the fruit's own potassium shields a little of it
  const out = (c) => { const B2 = bench({ init: { tube: c } }); return B2.at(T(600), 'tube')['dna-fibres'] || 0; };
  const own = out({ juice: 20, dna: 5, isopropanol: 17 }), salted = out({ ...tube0, isopropanol: 17 });
  ok(own > 0 && own < 0.6 * salted, `precipitate: with no salt added, much less comes out (${own.toFixed(2)} of ${salted.toFixed(2)})`);
  near(out({ water: 20, dna: 5, isopropanol: 17 }), 0, 'precipitate: with no salts at all, none');
}
ok(!R.precipitates({ juice: 6, 'extraction-buffer': 14, isopropanol: 17 }), 'precipitate: no dissolved DNA');
{   // pulp, buffer and alcohol together: precipitation waits for lysis to finish
  const { occ } = bench({ init: { tube: { pulp: 1, juice: 6, 'extraction-buffer': 14, isopropanol: 17 } } });
  const l = occ('lysis', 'tube'), p = occ('precipitate', 'tube');
  ok(l && p && Math.abs(p.on - (l.on + T(R.RULES.lysis.secs))) < 1e-6, 'precipitate: waits for lysis in the same tube');
}

/* rule: lather. Buffer poured in at 0..1, a squish at 5..6 (clock), foam in real seconds */
near(R.foam(10, []), 0, 'lather: no agitation, no foam');
near(R.foam(10, [[0, 10]]), 1, 'lather: agitated long enough, a full head');
ok(R.foam(R.RULES.lather.lag * 0.9, [[0, 100]]) === 0, 'lather: a head takes a moment');
const { lag, rise, linger, collapse } = R.RULES.lather;
near(R.foam(lag + rise + linger * 0.9, [[0, lag + rise]]), 1, 'lather: it lingers');
near(R.foam(lag + rise + linger + collapse + 0.1, [[0, lag + rise]]), 0, 'lather: then collapses');
near(R.foam(lag + rise + 3, [[0, lag + rise], [lag + rise + 0.2, lag + rise + 3]]), 1, 'lather: more agitation keeps it up');
{
  const { occ } = bench({ init: { bag: {} }, flows: [{ into: 'bag', moves: { 'extraction-buffer': 162 }, start: 0, end: 1 }], triggers: { bag: [['squish', 5, 6]] } });
  const o = occ('lather', 'bag'), f = (t) => R.RULES.lather.state(o.k(t)).box.foam;
  ok(f(1) > 0.9, 'lather: pouring the buffer in builds a head (10 real s)');
  near(f(4), 0, 'lather: gone half a minute after');
  ok(f(5 + T(lag + rise)) > 0.99, 'lather: a squish raises it again');
}
ok(!bench({ init: { bag: {} }, flows: [{ into: 'bag', moves: { water: 100 }, start: 0 }] }).occ('lather', 'bag'), 'lather: no detergent, no foam');

/* rule: dpip. DPIP with chloroplasts, lit from clock 1 */
const blueness = (c) => { const [r, g, b] = S.linear(S.layerColor(c)); return b / (r + g + b); };
const dpipTube = (chl, lit) => bench({ init: { tube: { dpip: 5, [chl]: 1 } }, cond: { lit }, moments: [1] });   // the light switches at 1
{
  const { at, occ } = dpipTube('chloroplasts', (t) => t >= 1);
  const o = occ('dpip', 'tube'), secs = R.RULES.dpip.secs;
  ok(o && o.on === 1, 'dpip: starts when the light comes on');
  near(at(0.5, 'tube').dpip, 5, 'dpip: unchanged in the dark before');
  const half = at(o.on + T(secs / 2), 'tube');
  ok(half['dpip-reduced'] > 2.5 && half['dpip-reduced'] < 5, 'dpip: more than half reduced half way (first order: fastest at the start)');
  ok(at(o.on + T(60), 'tube')['dpip-reduced'] > 0 && at(o.on + T(60), 'tube')['dpip-reduced'] < 1, 'dpip: a minute in, some decolouring and most still blue');
  ok(at(o.on + T(secs), 'tube').dpip < 0.3, `dpip: 95% reduced at its secs (${at(o.on + T(secs), 'tube').dpip.toFixed(2)} of 5 mL left)`);
  near(at(o.on + T(secs), 'tube')['dpip-reduced'] + at(o.on + T(secs), 'tube').dpip, 5, 'dpip: conserves the dye: blue becomes colourless');
  ok(blueness(at(o.on + T(secs), 'tube')) < blueness(at(0, 'tube')) - 0.1, 'dpip: the tube turns from blue toward the chloroplasts\' green');
  ok(secs >= 300, 'dpip: real minutes, not seconds');
}
ok(!dpipTube('chloroplasts-boiled', true).occ('dpip', 'tube'), 'dpip: boiled chloroplasts pass no electrons, it stays blue');
ok(!dpipTube('chloroplasts', false).occ('dpip', 'tube'), 'dpip: in the dark, it stays blue');
near(dpipTube('chloroplasts', false).at(100, 'tube').dpip, 5, 'dpip: in the dark, nothing reduced');
ok(!bench({ init: { tube: { dpip: 5, water: 1 } }, cond: { lit: true } }).occ('dpip', 'tube'), 'dpip: no chloroplasts, no electrons');

/* solutions by molarity, and water potential */
{
  const s = S.substance('sucrose-0.4M');
  ok(s.phase === 'liquid' && s.blend === 'aqueous' && s.molar.sucrose === 0.4, 'solution: sucrose-0.4M is an aqueous liquid carrying 0.4 M sucrose');
  near(S.substance('sucrose-1M').density, 1.128, 'solution: 1 M sucrose is about 1.13 g/mL', 0.005);
  near(S.osmolarity({ 'sucrose-0.4M': 50, water: 50 }), 0.2, 'solution: diluting 0.4 M sucrose with as much water halves it');
  ok(S.osmolarity({ 'nacl-0.1M': 10 }) > 0.17 && S.osmolarity({ 'nacl-0.1M': 10 }) < 0.2, 'solution: NaCl counts its ions, less pairing');
  near(S.waterPotential({ water: 50 }), 0, 'water potential: pure water is 0');
  near(S.waterPotential({ 'sucrose-1M': 50 }, 22), -0.008314 * 295.15, 'water potential: ψs = -iCRT', 1e-9);
  let threw = false;
  try { S.substance('sugar-0.4M'); } catch { threw = true; }
  ok(threw, 'solution: an unknown solute is an error, not water');
}

/* rule: osmosis. A potato core (a held prop with a tissue) in sucrose solutions */
{
  const T = S.TISSUES.potato, O = R.RULES.osmosis, psi = (M) => S.waterPotential({ [`sucrose-${M}M`]: 50 });
  const core = { tissue: T }, self = { mass: 2, water: 1, diameter: 1 };
  const at = (M, secs, id = 'c') => O.state(0, { box: { contents: { [`sucrose-${M}M`]: 50 } }, prop: core, id, self, secs }).held;
  ok(at(0, 3600).mass > 2.1, `osmosis: a core in water gains mass (${at(0, 3600).mass.toFixed(3)} g from 2 in an hour)`);
  ok(at(1, 3600).mass < 1.7, `osmosis: a core in 1.0 M sucrose loses mass (${at(1, 3600).mass.toFixed(3)} g)`);
  ok(at(0, 3600).water > 1 && at(1, 3600).water < 1, 'osmosis: water swells it in water, shrinks it in 1.0 M');
  // where the class's line crosses zero: the molarity at which a core neither gains nor loses
  let lo = 0, hi = 1;
  for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (R.equilibrium(T, psi(m)) > 1) lo = m; else hi = m; }
  ok(lo >= 0.25 && lo <= 0.35, `osmosis: isotonic point ${lo.toFixed(3)} M, inside the 0.25-0.35 M potato cores show`);
  ok(Math.abs(at(+lo.toFixed(4), 7200).mass - 2) < 0.01, 'osmosis: at the isotonic point the mass holds');
  const series = [0, 600, 1800, 3600, 7200, 86400].map((s) => at(0, s).mass), down = [0, 600, 1800, 3600, 7200, 86400].map((s) => at(1, s).mass);
  ok(series.every((m, i) => !i || m > series[i - 1]) && down.every((m, i) => !i || m < down[i - 1]), 'osmosis: the approach is monotone, never turning back');
  const g1 = (at(0, 1800).mass - 2) / (at(0, 86400).mass - 2), g2 = (at(0, 7200).mass - 2) / (at(0, 86400).mass - 2);
  ok(g1 > 0.5 && g1 < 0.85 && g2 > 0.95, `osmosis: most of the change in the first hour or two for a 1 cm core (${(g1 * 100).toFixed(0)}% at 30 min, ${(g2 * 100).toFixed(0)}% at 2 h)`);
  const thin = O.state(0, { box: { contents: { water: 50 } }, prop: core, id: 'c', self: { ...self, diameter: 0.5 }, secs: 600 }).held.mass;
  ok(thin > at(0, 600).mass, 'osmosis: a thinner core gets there sooner (diffusion: diameter²)');
  const gainMax = at(0, 1e7).mass / 2 - 1, lossMax = at(1, 1e7).mass / 2 - 1;
  ok(gainMax > 0.08 && gainMax < 0.2, `osmosis: gain capped by the wall: +${(gainMax * 100).toFixed(1)}% at most in water`);
  ok(lossMax < -0.25 && lossMax > -0.45, `osmosis: loss to plasmolysis, held by wall water: ${(lossMax * 100).toFixed(1)}% in 1.0 M`);
  ok(at(2, 1e7).mass > 2 * (1 - T.water * (1 - T.inactive)), 'osmosis: even 2 M cannot take the water the walls hold');
  // class data: cores differ by a few percent, the same on every load, and the trend survives them
  const a = at(0.6, 3600, 'core3').mass, b = at(0.6, 3600, 'core4').mass;
  ok(a !== b && Math.abs(a / b - 1) < 0.08, `osmosis: two cores in one cup differ a little (${a.toFixed(3)} vs ${b.toFixed(3)} g)`);
  near(at(0.6, 3600, 'core3').mass, a, 'osmosis: seeded by id, the same every time');
  const means = [0, 0.2, 0.4, 0.6, 0.8, 1].map((M) => [1, 2, 3].reduce((s, k) => s + at(M, 3600, `m${M}-${k}`).mass, 0) / 3);
  ok(means.every((m, i) => !i || m < means[i - 1]), 'osmosis: a 0-1.0 M series falls monotonically, variation and all');
  near(O.progress({ secs: O.secs }), 1, 'osmosis: a lapse with no secs waits until the 1 cm core is done');
  ok(O.secs >= 3600, 'osmosis: real hours, not seconds');
  // the reactor: under way once a core sits in liquid
  const cup = (init, held) => bench({ init: { cup: init }, held: { cup: held } });
  ok(cup({ water: 50 }, [[core, 2]]).occ('osmosis', 'cup')?.on === 2, 'osmosis: starts when the core goes in');
  ok(!cup({ water: 50 }, []).occ('osmosis', 'cup'), 'osmosis: no tissue, nothing happens');
  ok(!cup({}, [[core, 2]]).occ('osmosis', 'cup'), 'osmosis: a core in an empty cup stays as it is');
  // heat-killed tissue: no osmometer, in either direction
  const dead = (M) => O.state(0, { box: { contents: { [`sucrose-${M}M`]: 50 } }, prop: core, id: 'c', self: { ...self, alive: 0 }, secs: 7200 }).held;
  ok(Math.abs(dead(0).mass - 2) < 1e-9 && Math.abs(dead(0.8).mass - 2) < 1e-9, 'osmosis: a dead core neither gains in water nor loses in 0.8 M');
  const half = O.state(0, { box: { contents: { 'sucrose-0.8M': 50 } }, prop: core, id: 'c', self: { ...self, alive: 0.5 }, secs: 7200 }).held.mass;
  near(half - 2, (at(0.8, 7200).mass - 2) / 2, 'osmosis: half the cells dead, half the change', 1e-9);

  ok(Object.keys(O.state(0, { box: { contents: { water: 50 } } })).length === 0, 'osmosis: a rule call with no prop sets nothing');
}


/* rule: scald. Heat breaks a tissue's membranes for good, read over the core's stay alone */
{
  const T = S.TISSUES.potato, Sc = R.RULES.scald, core = { tissue: T };
  const at = (C, secs, alive = 1) => Sc.state(0, { prop: core, self: { mass: 2, alive }, heat: (min, f) => (C >= min ? f(C) * secs : 0) }).held.alive;
  ok(at(100, 60) < 1e-3, `scald: a minute at 100 °C kills the core (${at(100, 60).toExponential(1)} left)`);
  near(at(T.Tm, 600), 0.5, `scald: ten minutes at Tm (${T.Tm} °C) leave half`, 1e-9);
  ok(at(40, 3600) > 0.95, `scald: an hour at 40 °C leaves nearly all (${at(40, 3600).toFixed(4)})`);
  ok(at(22, 86400) === 1, 'scald: room temperature does nothing');
  near(at(T.Tm, 600, 0.5), 0.25, 'scald: what an earlier heating left is carried on', 1e-9);
  ok(Sc.state(0, { prop: core, self: { mass: 2, alive: 1 } }).held === undefined, 'scald: no heat integral, nothing set');
  const hot = bench({ init: { pot: { water: 200 } }, held: { pot: [[core, 2]] }, cond: { temp: () => 100 } });
  ok(hot.occ('scald', 'pot')?.on === 2, 'scald: under way once a core sits in hot water');
  const cold = bench({ init: { cup: { water: 50 } }, held: { cup: [[core, 2]] }, cond: { temp: () => 22 } });
  ok(!cold.occ('scald', 'cup'), 'scald: not in a cup at room temperature');
  ok(Object.keys(R.RULES).indexOf('scald') < Object.keys(R.RULES).indexOf('osmosis'), 'scald: comes before osmosis, which reads what it left');
}

/* behaviours: a balance weighs and tares */
{
  let shown = null;
  const bal = B.prop({}, [B.weighs({ apply: (net) => (shown = net) })]);
  bal.set({ load: 3.25 });
  near(shown, 3.25, 'weighs: shows its load');
  const t = bal.clips.tare.at(1, { ...bal.state });
  near(t.tare, 3.25, 'weighs: tare zeroes on the load as it plays');
  bal.set({ ...t, load: 5 });
  near(shown, 1.75, 'weighs: then shows load less tare');
  ok(Object.keys(bal.clips.tare.at(0.2, bal.state)).length === 0, 'weighs: not tared before the press');
  const c = B.prop({}, [B.osmotic({ tissue: 'potato', mass: 2 })]);
  ok(c.tissue === S.TISSUES.potato && c.state.mass === 2 && c.state.water === 1, 'osmotic: a tissue prop carries its constants and mass');
}

/* rule: catalase. Peroxide in a tube from clock 0, yeast scooped in at 1: foam in real seconds */
{
  const { froth, CATALASE } = R;
  const mix = (g, mL = 10) => ({ peroxide: mL, yeast: S.powderML('yeast', g) });
  near(froth(mix(0.5), 0), 0, 'catalase: no time, no foam');
  ok(froth(mix(0.5), 30) < froth(mix(0.5), 120), 'catalase: the foam climbs with time');
  ok(froth(mix(1), 20) > froth(mix(0.25), 20), 'catalase: more yeast, faster');
  near(froth(mix(1), 1e5), froth(mix(0.25), 1e5), 'catalase: in the end the foam is the peroxide\'s, whatever the yeast', 1e-9);
  near(froth(mix(0.5), 1e5), CATALASE.trap * (10 * 0.88 / 2) * CATALASE.gas, 'catalase: 2 H2O2 → O2, 24.2 mL a mmol, trap of it as foam', 1e-6);
  ok(froth({ peroxide: 10 }, 60) === 0 && froth({ water: 10, yeast: 0.6 }, 60) === 0, 'catalase: needs both peroxide and yeast');
  const { occ } = bench({ init: { tube: {} }, flows: [{ into: 'tube', moves: { peroxide: 10 }, start: 0 }, { into: 'tube', moves: { yeast: 0.625 }, start: 1, end: 1 + 1e-6 }] });
  const o = occ('catalase', 'tube');
  ok(o && Math.abs(o.on - 1) < 1e-3, 'catalase: under way when the yeast lands in the peroxide');
  near(R.RULES.catalase.state(o.k(1 + T(60)), { box: { contents: mix(0.5) } }).box.froth, froth(mix(0.5), 60), 'catalase: the state it sets is the froth at its real seconds', 1e-4);
  ok(!bench({ init: { tube: { water: 10, yeast: 1 } } }).occ('catalase', 'tube'), 'catalase: yeast in water makes no foam');
}

/* rule: dissolve. Salt or sugar scooped into water becomes a solution by molarity */
{
  const solOf = (c) => Object.entries(c).find(([k, v]) => v > 1e-9 && /-[\d.]+M$/.test(k)) || [];
  const molar = (k) => +/-([\d.]+)M$/.exec(k)[1];
  const grams = (c) => Object.entries(c).reduce((g, [k, v]) => g + (v > 0 ? v * S.substance(k).density : 0), 0);
  const salt = S.powderML('salt', 2.922), { at, occ } = bench({ init: { cup: { water: 100 } }, flows: [{ into: 'cup', moves: { salt }, start: 1 }] });
  const o = occ('dissolve', 'cup');
  ok(o && Math.abs(o.on - 1) < 1e-3, 'dissolve: under way when salt lands in water');
  const end = at(o.on + T(R.RULES.dissolve.secs) + 1, 'cup'), [key, mL] = solOf(end);
  ok(key && key.startsWith('nacl-') && !(end.salt > 1e-9) && !(end.water > 1e-9), `dissolve: salt and water become one NaCl solution (${key})`);
  ok(Math.abs(molar(key) - 0.494) < 0.005, `dissolve: 2.922 g NaCl (0.05 mol, 58.44 g/mol) in 100 mL of water is about 0.49 M, per litre of solution (${molar(key)} M)`);
  near(grams(end), 100 + 2.922, 'dissolve: mass conserved, salt plus water (to the key\'s four figures)', 0.02);
  near((mL * molar(key)) / 1000, 2.922 / 58.44, 'dissolve: the solution holds the moles scooped in', 1e-6);
  const half = at(o.on + T(R.RULES.dissolve.secs / 2), 'cup');
  ok(half.salt > 0.3 * salt && half.salt < 0.7 * salt, 'dissolve: halfway, about half the salt is still crystals');
  const sug = R.dissolution({ water: 100, sucrose: S.powderML('sucrose', 13.69) }, 1), [sk] = solOf(sug);
  ok(sk && molar(sk) > 0.35 && molar(sk) < 0.38, `dissolve: 13.69 g sucrose in 100 mL is 0.37 M, not 0.40: sugar adds volume (${sk})`);
  const sat = R.dissolution({ water: 100, salt: S.powderML('salt', 50) }, 1), [satK] = solOf(sat);
  near(-sat.salt * S.substance('salt').density, 6.16 * 58.44 * 0.1, 'dissolve: no more than the solubility limit (360 g/kg) goes in; the rest stays solid', 0.01);
  ok(molar(satK) > 5 && molar(satK) < 6, `dissolve: saturated brine is about 5.4 M (${molar(satK)} M)`);
  const more = R.dissolution({ water: 50, 'nacl-0.5M': 50, salt: S.powderML('salt', 2.922) }, 1), [mk] = solOf(more);
  ok(more['nacl-0.5M'] === -50 && molar(mk) > 0.7 && molar(mk) < 0.78, `dissolve: salt into salty water joins it as one stronger solution (${mk})`);
  ok(!bench({ init: { cup: { salt: 1 } } }).occ('dissolve', 'cup'), 'dissolve: salt alone, with no water, stays crystals');
  ok(!bench({ init: { cup: { water: 10, starch: 1 } } }).occ('dissolve', 'cup'), 'dissolve: cornstarch does not dissolve in cold water');
  ok(S.has({ [key]: 10 }, 'salt'), 'dissolve: an NaCl solution carries salt, as a lysis buffer does');
  const core = { tissue: S.TISSUES.potato }, self = { mass: 2, water: 1, diameter: 1 };
  ok(R.RULES.osmosis.state(0, { box: { contents: end }, prop: core, id: 'c', self, secs: 3600 }).held.mass < 1.9, 'dissolve: the osmosis rule reads the salt water it makes (a core loses mass)');
}

/* declared rules: a generated spec's own substances and reactions, through the same reactor */
{
  S.declare([{ id: 'glue', name: 'white glue', phase: 'liquid', color: '#f4f1e6', density: 1.05 }, { id: 'borax', name: 'borax', phase: 'powder', color: '#f8f8f8', density: 0.9 }, { id: 'slime', name: 'slime', phase: 'solid', color: '#e9ece4', density: 1.05 }, { id: 'potato-mash', name: 'potato mash', phase: 'solid', color: '#e8d8a0', density: 1.05, has: ['catalase'] }]);
  ok(S.declared('glue') && S.substance('glue').blend === 'aqueous' && S.substance('glue').phase === 'liquid', 'declare: a declared liquid is aqueous, and the registry resolves it');
  const rules = R.rulesFor({ rules: [{ id: 'set', when: ['glue', 'borax'], secs: 30, makes: 'slime', shows: ['bubbles', 'gas', 'nonsense'] }, { id: 'dissolve', when: ['water'] }] });
  ok(rules.set && rules.set.declared && rules.set.fx.join() === 'bubbles,gas', 'declared rule: marked declared, with only the presets that exist');
  ok(rules.dissolve === R.RULES.dissolve, 'declared rule: cannot replace a library rule');
  ok(Object.keys(rules).indexOf('set') > Object.keys(rules).indexOf('osmosis'), 'declared rule: runs after the library\'s');
  const { at, occ } = bench({ rules, init: { cup: { glue: 30 } }, flows: [{ into: 'cup', moves: { 'borax': 1 }, start: 2 }] });
  const o = occ('set', 'cup');
  ok(o && Math.abs(o.on - 2) < 1e-3, 'declared rule: under way when both inputs are in one container');
  const e = at(o.on + T(30) + 1, 'cup');
  near(e.slime, 31, 'declared rule: the inputs it uses become what it makes, volume for volume', 1e-9);
  ok(!(e.glue > 1e-9) && !(e['borax'] > 1e-9), 'declared rule: and are used up');
  near(at(o.on + T(15), 'cup').slime, 15.5, 'declared rule: over its own real seconds', 1e-6);
  const kept = R.rulesFor({ rules: [{ id: 'eat', when: ['peroxide', 'catalase'], keeps: ['catalase'], makes: { water: 1 } }] });
  const k2 = bench({ rules: kept, init: { tube: { peroxide: 10, 'potato-mash': 2 } } }).at(1000, 'tube');
  ok(k2['potato-mash'] === 2 && !(k2.peroxide > 1e-9) && k2.water > 9.8, 'declared rule: a property in when (catalase, from a declared substance) is kept, and keeps spares a substance');
  ok(!!bench({ rules: R.rulesFor({}), init: { tube: { peroxide: 10, 'potato-mash': 2 } } }).occ('catalase', 'tube'), 'declared substance: its has feeds a library rule (catalase foams on declared potato mash)');
  const lit = R.rulesFor({ rules: [{ id: 'glowy', when: ['glue'], if: { light: true }, shows: ['glow'] }, { id: 'warm', when: ['glue'], if: { temp: { min: 30 } }, makes: 'slime' }, { id: 'room', when: ['glue'], if: { temp: { min: 15, max: 30 } }, makes: 'slime' }] });
  const dark = bench({ rules: lit, init: { cup: { glue: 5 } } });
  ok(!dark.occ('glowy', 'cup') && !dark.occ('warm', 'cup') && !!dark.occ('room', 'cup'), 'declared rule: light needs something lit; temp reads room temperature when nothing sets one');
  ok(!!bench({ rules: lit, init: { cup: { glue: 5 } }, cond: { lit: true } }).occ('glowy', 'cup'), 'declared rule: lit, it runs');
  const foamy = R.declaredRules([{ id: 'f', when: ['glue'], shows: ['foam'] }]).f;
  near(foamy.state(1, { box: { contents: { glue: 10 } } }).box.froth, 5, 'declared rule: foam stands on the liquid, set as froth');
  // a declared rule the library already runs is left out, whatever its id, so no reactant is used twice
  ok(R.coveredBy({ id: 'x', when: ['vinegar', 'baking-soda'], makes: 'slime' }) === 'fizz' && R.coveredBy({ id: 'x', when: ['yeast', 'sucrose'] }) === 'ferment' && R.coveredBy({ id: 'x', when: ['cabbage-juice', 'lemon-juice'] }) === 'indicator', 'coveredBy: fizz, ferment and indicator claim their own reactants, dry ones with water');
  ok(!R.coveredBy({ id: 'x', when: ['glue', 'borax'] }) && R.coveredBy({ id: 'x', when: ['milk', 'vinegar'] }) === 'curdle' && !R.coveredBy({ id: 'x', when: ['salt', 'water'] }), 'coveredBy: glue and borax, and salt in water, are in no library rule; milk and vinegar are');
  ok(!R.declaredRules([{ id: 'x', when: ['vinegar', 'baking-soda'], makes: 'slime' }]).x, 'declaredRules: leaves a covered rule out');
  S.declare([]);
  ok(!S.declared('glue'), 'declare: the next bench starts clean');
}

/* recipes: a reagent prepped before the lab, its properties from its ingredients (substances.js mixed) */
{
  const EB = S.SUBSTANCES['extraction-buffer'];
  ok(!EB.declared && EB.has.includes('detergent') && EB.has.includes('salt'), 'recipe: the extraction buffer has its soap\'s detergent and its salt\'s Na⁺, as the library\'s own claim');
  const benchC = { water: 90, 'dish-soap': 10, salt: S.powderML('salt', 1.5) };
  for (const [k, v] of Object.entries(R.dissolution(benchC, 1))) benchC[k] = (benchC[k] || 0) + v;
  near(S.amountOf({ 'extraction-buffer': 50 }, 'nacl', 'M'), S.amountOf(benchC, 'nacl', 'M'), 'recipe: its NaCl molarity is what the same grams dissolved on the bench make', 1e-5);
  near(S.osmolarity({ 'extraction-buffer': 50 }), S.osmolarity(benchC), 'recipe: and so is its osmolarity', 1e-5);
  S.declare([
    { id: 'soap-water', name: 'soapy water', recipe: [{ of: 'water', mL: 90 }, { of: 'dish-soap', mL: 10 }] },
    { id: 'my-buffer', name: 'my buffer', recipe: [{ of: 'water', mL: 90 }, { of: 'dish-soap', mL: 10 }, { of: 'nacl', g: 2 }] },
    { id: 'goo', name: 'goo', phase: 'liquid', color: '#88cc44', density: 1.1, has: ['detergent'] },
    { id: 'goo-buffer', name: 'goo buffer', recipe: [{ of: 'goo', mL: 10 }, { of: 'water', mL: 90 }, { of: 'salt', g: 1 }] },
    { id: 'green-buffer', name: 'green buffer', recipe: [{ of: 'extraction-buffer', mL: 50 }, { of: 'chloroplasts', mL: 50 }] },
    { id: 'brine', name: 'brine', recipe: [{ of: 'water', mL: 10 }, { of: 'salt', g: 10 }] },
    { id: 'pink', name: 'pink water', recipe: [{ of: 'juice', mL: 10 }, { of: 'water', mL: 90 }] },
  ]);
  const lyses = (k) => !!bench({ init: { bag: { pulp: 12, juice: 64, [k]: 162 } } }).occ('lysis', 'bag');
  ok(lyses('soap-water') && lyses('my-buffer') && !lyses('pink'), 'recipe: soap opens the cells, with salt or without; no soap, none');
  ok(S.substance('green-buffer').has.sort().join() === 'detergent,electron-transport,salt', `recipe: has is the union of its ingredients' (${S.substance('green-buffer').has})`);
  near(S.amountOf({ 'green-buffer': 10 }, 'nacl', 'M'), EB.molar.nacl / 2, 'recipe: a solution among its liquids is diluted by the rest', 1e-9);
  ok(!S.substance('my-buffer').declared && S.substance('goo-buffer').declared && S.substance('goo-buffer').has.includes('detergent'), 'recipe: student-defined only when an ingredient is');
  const over = S.substance('brine').over || [];
  near(over[0]?.g ?? 0, 10 - 6.16 * 58.44 * 0.01, 'recipe: past solubility (360 g/kg), the rest is left out and listed', 1e-6);
  ok(S.substance('brine').molar.nacl > 5 && S.substance('brine').molar.nacl < 6, `recipe: and what went in is saturated brine, about 5.4 M (${S.substance('brine').molar.nacl} M)`);
  const a = S.linear(S.layerColor({ pink: 100 })), b = S.linear(S.layerColor({ juice: 10, water: 90 }));
  ok(a.every((c, i) => Math.abs(c - b[i]) < 2 / 255), 'recipe: a tinted ingredient colours the reagent as it colours the same mix');
  ok(S.mixed('x', [{ of: 'starch', g: 2 }, { of: 'water', mL: 10 }]).problems.length === 1 && !S.mixed('x', [{ of: 'salt', g: 2 }]).sub, 'recipe: a powder that does not dissolve is refused; no liquid, no reagent');
  S.declare([]);
}

/* measuring: lab/measure.js, as spec.js runs it */
{
  const M = await import(url(src('./measure.js')));
  // a tube turned 90° about z and moved: its measure up its local y, face +z, zero beside it
  const c = 0, s = 1, tx = [5, 2, -3];
  const Mt = [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, ...tx, 1];   // column-major: local y → world -x
  const measure = { axis: [0, 1, 0], face: [0, 0, 1], at: (st) => [-1.4, 0.5 + st.h, 0] };
  const scale = { zero: [0, 0.015, 0], axis: [1, 0, 0], face: [0, 1, 0] };
  const A = M.alignPose(Mt, measure, { h: 2 }, null, scale);
  const apply = (v, p = [0, 0, 0]) => [0, 1, 2].map((r) => A.R[r][0] * v[0] + A.R[r][1] * v[1] + A.R[r][2] * v[2] + p[r]);
  const zeroW = apply(scale.zero, A.pos), want = [tx[0] - 2.5, tx[1] - 1.4, tx[2]];
  ok(zeroW.every((v, i) => Math.abs(v - want[i]) < 1e-9), `align: the tool's zero mark lands on the measure's zero point (${zeroW} vs ${want})`);
  ok(apply([1, 0, 0]).every((v, i) => Math.abs(v - [-1, 0, 0][i]) < 1e-9), 'align: the tool\'s scale runs along the measured axis');
  ok(apply([0, 1, 0]).every((v, i) => Math.abs(v - [0, 0, 1][i]) < 1e-9), 'align: its printed face looks the way the measure says');
  const det = A.R[0][0] * (A.R[1][1] * A.R[2][2] - A.R[1][2] * A.R[2][1]) - A.R[0][1] * (A.R[1][0] * A.R[2][2] - A.R[1][2] * A.R[2][0]) + A.R[0][2] * (A.R[1][0] * A.R[2][1] - A.R[1][1] * A.R[2][0]);
  near(det, 1, 'align: a rotation, not a mirror', 1e-9);
  // read: an instrument's value is its state's
  const bal = B.prop({ d: 0.01 }, [B.weighs({ apply: () => {} })]);
  near(bal.reads.value({ load: 7.256, tare: 5.03 }), 2.23, 'read: a 0.01 g balance reads load less tare, to its digit');
  ok(bal.reads.dp === 2 && bal.reads.unit === 'g' && B.prop({}, [B.weighs({ apply: () => {} })]).reads.dp === 1, 'read: its digits follow d');
  ok(bal.describe().reads && bal.describe().reads.unit === 'g', 'describe: an instrument says what it reads');
  // record: derived columns are computed
  const table = { columns: [{ id: 'm0' }, { id: 'm1' }, { id: 'pct', from: ['m0', 'm1'], calc: 'percent' }, { id: 'd', from: ['m0', 'm1'], calc: 'difference' }] };
  const cells = M.fillTable(table, [{ row: 'a', column: 'm0', value: 2 }, { row: 'a', column: 'm1', value: 2.3 }, { row: 'b', column: 'm0', value: 1.5 }, { row: 'b', column: 'm0', value: 1.6 }]);
  near(cells.a.pct, 15, 'record: percent change is (after - before) / before x 100', 1e-9);
  near(cells.a.d, 0.3, 'record: difference is after - before', 1e-9);
  ok(cells.b.m0 === 1.6 && cells.b.pct == null, 'record: a later record wins, and a derived cell waits for both inputs');
  // groups: mean and sample SD of the repeats, by a column's value or named row lists
  const gT = { columns: [{ id: 'M', of: 'sucrose' }, { id: 'pct' }], groups: 'M' };
  const gC = { a: { M: 0.2, pct: 4 }, b: { M: 0.2, pct: 6 }, c: { M: 0.2, pct: 8 }, d: { M: 0.4, pct: -3 }, e: { M: 0.4 } };
  const gs = M.groupsOf(gT, gC, ['a', 'b', 'c', 'd', 'e'], () => 2);
  ok(gs.length === 2 && gs[0].name === 0.2 && gs[0].rows.join() === 'a,b,c' && gs[1].rows.join() === 'd,e', 'groups: rows sharing the column\'s value, in its order');
  near(gs[0].mean.pct, 6, 'groups: the mean of the repeats', 1e-12);
  near(gs[0].sd.pct, 2, 'groups: sample SD (n - 1)', 1e-12);
  ok(gs[1].mean.pct === -3 && gs[1].sd.pct == null && gs[1].n === 1 && !('M' in gs[0].mean), 'groups: one filled row has no SD; the grouping column is not averaged');
  const named = M.groupsOf({ columns: [{ id: 'pct' }], groups: [{ name: 'Raw', rows: ['a', 'b'] }, { name: 'Boiled', rows: ['c', 'x'] }] }, gC, ['a', 'b', 'c'], () => 1);
  ok(named.map((g) => g.name).join() === 'Raw,Boiled' && named[1].rows.join() === 'c' && named[0].mean.pct === 5, 'groups: named lists, rows outside the table dropped');
  near(M.groupsOf({ columns: [{ id: 'pct' }], groups: [{ name: 'g', rows: ['p', 'q'] }] }, { p: { pct: 1.04 }, q: { pct: 1.06 } }, ['p', 'q'], () => 1).at(0).mean.pct, 1.05, 'groups: the mean of the values as the table rounds them (1.0 and 1.1)', 1e-12);
  ok(M.groupsOf({ columns: [] }, {}, [], () => 1).length === 0, 'groups: none without table.groups');
  // scoop: grams through bulk density, conserved
  const jar = { yeast: 100 }, took = S.scoopOf(jar, 0.5), mL = took.yeast;
  near(mL * S.substance('yeast').density, 0.5, 'scoop: half a gram of yeast is its bulk density\'s mL', 1e-12);
  const { at } = bench({ init: { jar: { ...jar }, tube: {} }, flows: [{ from: 'jar', into: 'tube', moves: took, start: 1 }] });
  const mass = (c) => Object.entries(c).reduce((g, [k, v]) => g + v * S.substance(k).density, 0);
  near(mass(at(5, 'jar')) + mass(at(5, 'tube')), mass(jar), 'scoop: the jar loses what the tube gains', 1e-9);
  near(mass(at(5, 'tube')), 0.5, 'scoop: the tube gains the grams asked for', 1e-9);
  ok(Object.keys(S.scoopOf({ water: 10 }, 1)).length === 0 && S.scoopOf({ salt: 0.1 }, 5).salt === 0.1, 'scoop: nothing from a jar of no powder, no more than it holds');
}

/* the table is the code: spec.js names no rule (the words for the model in acts/*.check.js may), and a rule added to RULES runs through it */
const specCode = ['./spec.js', ...readdirSync(new URL('./acts/', import.meta.url)).filter((f) => !f.endsWith('.check.js')).map((f) => `./acts/${f}`)].map(src).join('\n').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
for (const key of Object.keys(R.RULES)) ok(!new RegExp(`\\b${key}\\b`).test(specCode), `spec.js names no rule: '${key}' appears in its code`);
ok(/\breactor\(/.test(specCode) && !/\bRULES\b/.test(specCode), 'spec.js runs the table through reactor() and nothing else');
R.RULES.rust = {   // a toy: iron in water rusts over ten real seconds
  inputs: (c) => c.iron > 0 && c.water > 0, secs: 10,
  product: (c, k) => ({ iron: -c.iron * k, rust: c.iron * k }), why: 'a test rule',
};
S.SUBSTANCES.iron = { name: 'iron', phase: 'solid', density: 7.9, filterable: false };
S.SUBSTANCES.rust = { name: 'rust', phase: 'solid', density: 5.2, filterable: false };
{
  const { at, occ } = bench({ init: { jar: { iron: 2 } }, flows: [{ into: 'jar', moves: { water: 50 }, start: 1 }] });
  ok(!!occ('rust', 'jar'), 'a rule added to the table runs with no other code');
  near(at(occ('rust', 'jar').on + T(5), 'jar').rust, 1, 'a rule added to the table runs on real seconds');
}
delete R.RULES.rust; delete S.SUBSTANCES.iron; delete S.SUBSTANCES.rust;
let threw = false;
try { bench({ init: { a: {} }, rules: { b: { inputs: () => true, secs: 1, waits: 'c' }, c: { inputs: () => true, secs: 1 } } }); } catch { threw = true; }
ok(threw, 'a rule waits only for one before it in the table');

/* behaviours: a fake liquid that records what it was told */
const liq = () => ({ v: 0, c: null, setVolume(m) { this.v = m; return this; }, setColor(c) { this.c = c; return this; } });
const L1 = liq();
let drawn = null;
const p = B.prop({ group: { isObject3D: false } }, [
  B.inflates({ capacity: 250, at: 3, rest: 0.5, apply: (puff) => (drawn = puff) }),
  B.container({ capacity: 250, liquid: L1 }),
  B.pourable({ spout: { x: 1 } }),
  B.squeezable(),
  B.sealable({ air: 100 }),
]);
p.set({ contents: { juice: 125 } });
near(L1.v, 125, 'container: contents set the level');
near(drawn, 0.5 + 2.5 * 0.5, 'inflates: half its capacity puffs it halfway');
ok(L1.c === hexJ, 'container: contents colour it');
const sealed = p.clips.seal.at(1, p.state);
near(sealed.air, 100, 'seal traps its air');
const sq = p.clips.squish;
near(sq.at(0, { ...p.state, ...sealed }, { n: 3 }).squash, 0, 'squish: no press at the start');
near(sq.at(1, { ...p.state, ...sealed }, { n: 3 }).squash, 0, 'squish: let go at the end');
near(sq.at(1, { ...p.state, ...sealed }, { n: 3, vent: 0.5 }).air, 50, 'squish: a sealed bag vents air');
ok(sq.at(1, { ...p.state, sealed: 0, air: 100 }).air == null, 'squish: an open bag keeps what it has');
near(B.durOf(sq, { n: 4 }), 3.2, 'squish: a press takes 0.8 s');
near(p.flowHooks[0](1, { air: 80 }).air, 0, 'inflates: liquid poured in pushes the air out');
let cap = -1;
const o = B.prop({}, [B.openable({ style: 'unscrew', apply: (k) => (cap = k) })]);
o.setOpen(0.4);
ok(o.open === 0.4 && cap === 0.4, 'openable: setOpen draws and open reads back');
near(o.clips.open.at(1, { open: 0 }).open, 1, 'openable: open ends open');
near(o.clips.close.at(1, { open: 1 }).open, 0, 'openable: close ends closed');
const d = p.describe();
ok(d.caps.includes('pours') && d.caps.includes('bulb') && d.caps.includes('volume'), 'describe: capabilities');
ok(d.clips.squish && d.clips.seal && d.anchors.includes('spout'), 'describe: clips and anchors');
ok(Object.keys(B.BEHAVIOURS).every((k) => typeof B[k] === 'function'), 'every described behaviour exists');

/* layout: lab/layout.js on the generated labs, prop boxes from lab/gen/library.json (what
   tools/lab-reference.js measured), as spec.js runs it on a generated spec */
{
  const Y = await import(url(src('./layout.js').replace("'./days.js'", JSON.stringify(url(src('./days.js'))))));
  const lib = JSON.parse(src('./gen/library.json')).props;
  for (const name of ['osmosis-gemini', 'osmosis-sonnet']) {
    const spec = Y.withClocks({ ...JSON.parse(src(`./gen/${name}/spec.json`)), layout: { at: {} } });
    ok(spec.props.some((d) => d.prop === 'timer'), `layout ${name}: a lab that waits gets a timer`);
    const items = Y.benchItems(spec, { footprint: (d) => { const b = lib[d.prop]?.box; return b ? [b[0], b[2], b[3], b[5]] : null; }, holds: (d) => !!lib[d.prop]?.container });
    const pos = Y.layout(items), rects = items.map((it) => [pos[it.id][0] + it.fp[0], pos[it.id][1] + it.fp[1], pos[it.id][0] + it.fp[2], pos[it.id][1] + it.fp[3]]);
    const hits = Y.overlaps(rects).map(([i, j]) => `${items[i].id}/${items[j].id}`);
    ok(!hits.length, `layout ${name}: no two props overlap (${hits.join(', ')})`);
    ok(rects.every((r) => r[0] >= Y.BENCH[0] && r[1] >= Y.BENCH[1] && r[2] <= Y.BENCH[2] && r[3] <= Y.BENCH[3]), `layout ${name}: nothing hangs off the bench`);
    const kept = items.filter((it) => it.at && pos[it.id][0] === it.at[0] && pos[it.id][1] === it.at[1]).length;
    ok(kept >= items.filter((it) => it.at).length / 2, `layout ${name}: a model's clear places are kept (${kept})`);
    const t = items.find((it) => it.near);
    ok(t && Math.hypot(pos[t.id][0] - pos[t.near][0], pos[t.id][1] - pos[t.near][1]) < 16, `layout ${name}: the timer stands by what the first lapse waits on`);
  }
  // no places at all: rows in reading order, like containers together by molarity
  const bare = { layout: { at: {} }, props: [{ id: 'b2', prop: 'beaker50', contents: { 'sucrose-0.4M': 40 } }, { id: 'tile', prop: 'cuttingtile' }, { id: 'b1', prop: 'beaker50', contents: { water: 40 } }, { id: 'bal', prop: 'balance' }],
    steps: [{ acts: [{ verb: 'move', obj: 'tile' }, { verb: 'read', obj: 'bal' }, { verb: 'move', obj: 'b2' }] }] };
  const its = Y.benchItems(bare, { footprint: (d) => { const b = lib[d.prop].box; return [b[0], b[2], b[3], b[5]]; }, holds: (d) => !!lib[d.prop].container });
  const P = Y.layout(its);
  ok(P.tile[0] < P.bal[0] && P.bal[0] < P.b1[0] && P.b1[0] < P.b2[0], 'layout: by first use left to right, a row of like containers by molarity');

  /* landing: a 3 cm core (after cut) by the centre of its base */
  const core = { box: [0, 0, -0.425, 3, 0.85, 0.425] }, R = lib.beaker50.radius;
  const inR = (L, r) => [[L.rect[0], L.rect[1]], [L.rect[2], L.rect[1]], [L.rect[0], L.rect[3]], [L.rect[2], L.rect[3]]].every(([x, z]) => Math.hypot(x, z) <= r + 1e-9);
  const b = { kind: 'round', axis: [0, 0], floor: 0.2, radius: R };
  const L1 = Y.land(core, b);
  ok(L1.tilt === 0 && inR(L1, R) && Math.abs(L1.rect[0] + L1.rect[2]) < 1e-9, `land: a core in a 50 mL beaker lies flat, centred, inside the inner wall (r ${R})`);
  near(L1.pos[1], 0.2, 'land: it rests on the floor');
  const W = { ...b, radius: lib.beaker.radius }, W1 = Y.land(core, W), W2 = Y.land(core, W, { occupants: [W1.rect] });
  ok(W2.tilt === 0 && inR(W2, W.radius) && Y.overlaps([W1.rect, W2.rect]).length === 0, 'land: in a 250 mL beaker a second core lies beside the first, both inside');
  const tube = { kind: 'round', axis: [0, 0], floor: 0.15, radius: lib.tube.radius, lift: (r) => lib.tube.radius - Math.sqrt(Math.max(0, lib.tube.radius ** 2 - r * r)) };
  const T1 = Y.land({ box: [0, 0, -0.425, 4, 0.85, 0.425] }, tube);
  ok(T1.tilt > 0.5 && T1.tilt < Math.PI / 2 && inR(T1, lib.tube.radius), `land: a 4 cm core leans in a test tube, inside its wall (${(T1.tilt * 180 / Math.PI).toFixed(0)}° from flat)`);
  const pan = { kind: 'flat', y: 4, area: [-6, -6, 6, 6] }, P1 = Y.land(core, pan, { want: [0, 0] });
  near((P1.rect[0] + P1.rect[2]) / 2, 0, 'land: a core on a pan sits centred, not by its end');
  const tile = { kind: 'flat', y: 0.67, area: [-7.6, -7.6, 7.6, 7.6] }, potato = [-5, -3.6, 5.4, 2.8, 5.6];
  const K = Y.land(core, tile, { want: [0, -4], occupants: [potato] });
  ok(!Y.overlaps([K.rect, potato.slice(0, 4)]).length && K.rect[1] > potato[3], 'land: a core aimed behind a potato goes where the camera sees it');
}

/* the bench timer: lab/measure.js timerReading, the card's clock (lapseSecs) at every t */
{
  const M = await import(url(src('./measure.js')));
  const A = { over: [10, 14], since: 0, secs: 3600 }, Bl = { over: [20, 22], since: 30, secs: 600 };
  ok(M.timerReading([A, Bl], 5).secs === 0 && !M.timerReading([A, Bl], 5).running, 'timer: reads 0 before any lapse');
  const mid = M.timerReading([A, Bl], 12);
  ok(mid.running && mid.secs === M.lapseSecs(A, 12) && mid.secs === 1800, `timer: mid-lapse it runs and reads the card's clock (${mid.secs} s)`);
  ok(!M.timerReading([A, Bl], 17).running && M.timerReading([A, Bl], 17).secs === 3600, 'timer: holds the last reading between lapses');
  near(M.timerReading([A, Bl], 21).secs, M.lapseSecs(Bl, 21), 'timer: the next lapse takes over, from its own since');
}

/* the days clock (lab/days.js): real dates, which clock shows a lapse, and a calendar's page as a
   pose of the lab's real clock, the same scrubbed back as forward */
{
  const D = await import(url(src('./days.js')));
  const Y = await import(url(src('./layout.js').replace("'./days.js'", JSON.stringify(url(src('./days.js'))))));
  const G = await import(url(src('./ledger.js')));
  const ymd = (x) => `${x.y}-${x.m + 1}-${x.d}`;
  ok(D.dateAt('2026-09-21', 0).wd === 1, 'days: 21 Sep 2026 is a Monday');
  ok(D.dateAt('2026-01-01', 0).wd === 4 && D.dateAt('2026-12-31', 1).wd === 5 && ymd(D.dateAt('2026-12-31', 1)) === '2027-1-1', 'days: 1 Jan 2026 a Thursday, the year rolls to Friday 1 Jan 2027');
  ok(ymd(D.dateAt('2024-02-28', 1)) === '2024-2-29' && ymd(D.dateAt('2024-02-28', 2)) === '2024-3-1' && ymd(D.dateAt('2023-02-28', 1)) === '2023-3-1', 'days: a leap year has 29 Feb, another does not');
  ok(D.monthDays(2000, 1) === 29 && D.monthDays(1900, 1) === 28 && D.monthDays(2026, 8) === 30 && D.monthDays(2026, 9) === 31, 'days: month lengths, centuries included');
  ok(D.monthGrid(2026, 8)[0].join() === '0,0,1,2,3,4,5' && D.monthGrid(2026, 9)[0].join() === '0,0,0,0,1,2,3', 'days: Sep 2026 starts on a Tuesday, Oct on a Thursday, Sunday first');
  ok(ymd(D.dateAt('2026-03-07', 1)) === '2026-3-8' && ymd(D.dateAt('2026-10-31', 1)) === '2026-11-1', 'days: no daylight-saving change skips or repeats a day');
  ok(D.TEAR_OFF_MAX_DAYS === 5 && D.clockFor(3600) === 'timer' && D.clockFor(D.DAY - 1) === 'timer' && D.clockFor(null) === 'timer', 'days: under a day the timer shows a lapse');
  ok(D.clockFor(D.DAY) === 'calendarDay' && D.clockFor(5 * D.DAY) === 'calendarDay' && D.clockFor(5 * D.DAY + 1) === 'calendarMonth' && D.clockFor(14 * D.DAY) === 'calendarMonth', 'days: 1 to 5 days the tear-off calendar, beyond it the month');
  ok(D.waitSecs({ days: 3 }) === 3 * D.DAY && D.waitSecs({ secs: 10, days: 3 }) === 10 && D.waitSecs({}) === null, 'days: a lapse\'s days are seconds, secs first');
  ok(D.lapseReal(0) === 6 && D.lapseReal(1800) === 6 && D.lapseReal(14 * D.DAY) > 6, 'days: a lapse under a day plays its usual 6 s; one of many days longer');
  const demo = Y.withClocks({ ...JSON.parse(src('./gen/days-demo/spec.json')), layout: { at: {} } });
  const kinds = demo.props.map((d) => d.prop);
  ok(kinds.includes('calendarDay') && kinds.includes('calendarMonth') && !kinds.includes('timer'), `days: days-demo gets both calendars and no timer (${kinds.join(', ')})`);
  ok(Y.clockId(demo, { verb: 'lapse', args: { days: 3 } }) === 'calendarDay' && Y.clockId(demo, { verb: 'lapse', days: 14 }) === 'calendarMonth', 'days: each lapse is shown by the calendar of its length');
  const P2 = D.dayPage('2026-09-21', 2), P3 = D.dayPage('2026-09-21', 2.99);
  ok(P2.page.d === 23 && P2.tear === 0 && P3.page.d === 23 && P3.next.d === 24 && P3.tear > 0.9, 'days: the day pad shows day n, its page coming off as the day ends');
  const M9 = D.monthPage('2026-09-21', 9.75), M10 = D.monthPage('2026-09-21', 10), M17 = D.monthPage('2026-09-21', 17), M6 = D.monthPage('2026-09-21', 6);
  ok(M6.m === 8 && M6.crossed.length === 6 && M6.crossed.every((q) => q.k === 1) && M6.crossed[0].d === 21 && M6.today === 27 && M6.start === 21, 'days: after 6 days, 21 to 26 Sep are crossed and 27 is today');
  ok(M9.m === 8 && M9.crossed.length === 10 && M9.tear > 0 && M9.next.m === 9, 'days: the last of September crossed, its page tears to October');
  ok(M10.m === 9 && M10.crossed.length === 0 && M10.tear === 0 && M17.crossed.map((q) => q.d).join() === '1,2,3,4,5,6,7' && M17.today === 8 && M17.start === 0, 'days: October from a clean page, crossing on');
  // a lab's clock: a 3 day lapse then a 14 day one; the calendars read real(t)
  const real = G.realClock((t) => t, [{ over: [10, 16], secs: 3 * D.DAY }, { over: [20, 32], secs: 14 * D.DAY }]);
  const at = (t) => JSON.stringify([D.dayPage(D.START, real(t) / D.DAY), D.monthPage(D.START, real(t) / D.DAY)]);
  const ts = Array.from({ length: 120 }, (_, i) => i * 0.33);
  const fwd = new Map(ts.map((t) => [t, at(t)]));
  ok([...ts].reverse().every((t) => at(t) === fwd.get(t)), 'days: a calendar at t is the same scrubbed back as forward');
  ok(D.dayPage(D.START, real(16) / D.DAY).page.d === 24 && D.monthPage(D.START, real(40) / D.DAY).today === 8, 'days: 3 days then 14 from 21 Sep: the pad on the 24th, the month on 8 Oct');
  // the dated behaviour: the page drawn from the state handed to it, never kept
  const seen = [];
  const cal = B.prop({}, [B.dated({ start: D.START, until: (st) => Math.floor(st.days) + 1, lead: D.TEAR, apply: (st) => seen.push(JSON.stringify(D.dayPage(st.start, st.days))) })]);
  const xs = [0, 0.5, 0.9, 1, 1.7, 2.95, 3], f2 = xs.map((x) => (cal.set({ days: x }), seen.at(-1)));
  ok([...xs].reverse().every((x, i) => (cal.set({ days: x }), seen.at(-1)) === f2[xs.length - 1 - i]), 'days: the dated behaviour draws the same page at the same days either way');
  ok(cal.caps.includes('dates') && cal.clips.tear && Math.abs(cal.clips.tear.at(1, { days: 2.2 }).days - 3) < 1e-9 && Math.abs(cal.clips.tear.at(0, { days: 2.2 }).days - 2.4) < 1e-9, 'days: tear runs on to the next page, starting where the peel does');
}

/* the bench's pure bookkeeping (lab/ledger.js): one real clock, and the balance's put-backs */
{
  const G = await import(url(src('./ledger.js')));
  const wall = (t) => t;
  const ex = G.expand({ heaped: () => 0, home: () => [0, 0, 0] })([{ name: 'inc', verb: 'run', obj: 'oven', to: 37, secs: 1800, start: 2 }]);
  ok(ex.length === 3 && ex[0].verb === 'run' && ex[0].to === 37 && ex[0].secs == null && ex[0].start === 2 && ex[1].verb === 'lapse' && ex[1].secs === 1800 && ex[1].obj == null && ex[2].verb === 'run' && ex[2].on === false && ex.every((a) => a.part.of === 'inc'), 'run { secs }: switched on, a lapse that long on the bench, switched off, all answering to its name');
  ok(G.expand({ heaped: () => 0, home: () => [0, 0, 0] })([{ name: 'r', verb: 'run', obj: 'oven', to: 37 }]).length === 1, 'run with no secs: left on, one act');
  const A = { over: [10, 20], secs: 600 }, Bx = { over: [30, 40], secs: 1200 };
  near(G.realClock(wall, [A, Bx])(50), 50 - 20 + 1800, 'real clock: separate lapses add');
  near(G.realClock(wall, [A, { over: [10, 20], secs: 900 }])(25), 25 - 10 + 900, 'real clock: two lapses over one window stand for the longer, not the sum');
  near(G.realClock(wall, [A, { over: [15, 25], secs: 100 }])(30), 30 - 15 + 300 + Math.max(300, 50) + 50, 'real clock: a partly overlapping stretch stands for the longer of the two');
  const mk = () => G.putBack({ weighs: (id) => id === 'bal', holdsSample: (id) => id === 'boat', home: new Map([['a', [1, 0, 0]], ['b', [2, 0, 0]], ['c', [3, 0, 0]]]) });
  const mv = (obj) => ({ verb: 'move', obj, to: 'bal.pan' }), rd = { verb: 'read', obj: 'bal' };
  const one = mk()([mv('a'), rd, mv('b'), rd]);
  ok(one.length === 5 && one[2].obj === 'a' && one[2].to[0] === 1 && one[3].obj === 'b', 'put-back: a sample read is put back home as the next lands');
  const group = mk()([mv('a'), mv('b'), mv('c'), rd]);
  ok(group.length === 4, 'put-back: samples moved on before any read stay, weighed together');
  const next = mk()([mv('a'), mv('b'), rd, mv('c')]);
  ok(next.length === 6 && next[3].obj === 'a' && next[4].obj === 'b' && next[5].obj === 'c', 'put-back: once read, the whole group goes back before the next sample');
  // scoop trips and weigh, written out
  const X = G.expand({ heaped: (tool) => ({ sc: 1.2, big: 18 }[tool] || 0), home: () => [5, 0, 5] });
  const tripsOf = X([{ name: 's', verb: 'scoop', obj: 'sc', from: 'jar', into: 'cup', g: 10, after: 'x' }]);
  ok(tripsOf.length === 9 && tripsOf.slice(0, 8).every((a) => a.g === 1.2 && a.verb === 'scoop' && a.into === 'cup'), 'scoop trips: 10 g at 1.2 g a heaped scoop is 9 trips, all heaped but the last');
  near(tripsOf[8].g, 0.4, 'scoop trips: the last carries what is left', 1e-9);
  ok(tripsOf[0].after === 'x' && tripsOf.slice(1).every((a) => a.after == null) && tripsOf.every((a) => a.part.of === 's'), 'scoop trips: only the first keeps its timing; each answers to the act it stands for');
  const lone = { name: 'o', verb: 'scoop', obj: 'sc', from: 'jar', into: 'cup', g: 1 };
  ok(X([lone])[0] === lone && G.trips(1.2, 1.2) === 1 && G.trips(1.21, 1.2) === 2, 'scoop trips: one heaped load or less is the act as written');
  const W = X([{ name: 'w', verb: 'weigh', obj: 'sc', boat: 'boat', on: 'bal', from: 'jar', into: 'cup', g: 2.5 }]);
  ok(W.map((a) => a.verb).join() === 'move,play,scoop,scoop,scoop,read,pour,move,play', `weigh: boat on, tare, scoops, read, pour, boat home, tare (${W.map((a) => a.verb).join()})`);
  ok(W[0].obj === 'boat' && W[0].to === 'bal.pan' && W[1].clip === 'tare' && W.slice(2, 5).every((a) => a.into === 'boat' && a.from === 'jar') && W[6].obj === 'boat' && W[6].into === 'cup' && W[6].mL === 'all' && W[7].to[0] === 5, 'weigh: the scoops fill the boat on the pan, the boat pours it all into the target and goes home');
  near(W.filter((a) => a.verb === 'scoop').reduce((g, a) => g + a.g, 0), 2.5, 'weigh: the trips carry the grams asked for', 1e-9);
  ok(W.every((a) => a.part.of === 'w' && G.WEIGH_STAGES.includes(a.part.stage)), 'weigh: every act it writes names its stage');
  ok(X([{ name: 'w', verb: 'weigh', obj: 'big', boat: 'boat', on: 'bal', from: 'jar', into: 'cup', g: 10 }]).filter((a) => a.verb === 'scoop').length === 1, 'weigh: a scoop that holds the grams goes once');
  const kind = (d) => ({ balance: 'balance', scoop15: 'scoop', weighboat: 'boat' }[d.prop] || null);
  const ws = G.withWeighing({ props: [{ id: 'bal', prop: 'balance' }, { id: 'jar', prop: 'saltjar' }, { id: 'sc', prop: 'scoop15' }], steps: [{ acts: [{ id: 'w', verb: 'weigh', args: { from: 'jar', into: 'cup', g: 2 } }] }] }, kind);
  ok(ws.props[1].prop === 'weighboat' && JSON.stringify(ws.steps[0].acts[0].args) === JSON.stringify({ from: 'jar', into: 'cup', g: 2, obj: 'sc', boat: 'weighboat', on: 'bal' }), 'weigh: the bench\'s scoop, boat and balance named, and a boat added beside the balance');
  const M = await import(url(src('./measure.js')));
  {
    /* a setup column: the container a core soaked in, read while it sits there and frozen once it leaves */
    const mv = [{ t0: 0, t1: 2, into: null }, { t0: 10, t1: 12, into: 'cup' }, { t0: 20, t1: 22, into: null }];
    ok(M.holderAt(mv, 5) === null, 'holderAt: nothing before the core goes in a container');
    ok(JSON.stringify(M.holderAt(mv, 15)) === '{"box":"cup","at":15}', 'holderAt: in the cup, read at t');
    ok(JSON.stringify(M.holderAt(mv, 21)) === '{"box":"cup","at":20}' && M.holderAt(mv, 30).at === 20, 'holderAt: lifted out, read as it was when the lift began');
    ok(M.amountDp(10) === 1 && M.amountDp(2.5) === 2 && M.amountDp(0.43) === 3 && M.amountDp(0) === 1, 'amountDp: three significant figures of the largest');
    near(S.amountOf({ salt: S.powderML('salt', 2.5), water: 100 }, 'salt', 'g'), 2.5, 'amountOf: undissolved salt counts in g');
    ok(S.amountOf({ salt: S.powderML('salt', 2.5), water: 100 }, 'nacl', 'M') === 0, 'amountOf: undissolved salt has no molarity');
    near(S.amountOf({ 'nacl-0.5M': 100 }, 'salt', 'g'), 0.05 * 58.44, 'amountOf: dissolved NaCl in g, by molar mass', 1e-9);
    near(S.amountOf({ 'nacl-0.5M': 100, water: 100 }, 'nacl', 'mM'), 250, 'amountOf: molarity of the whole liquid, in mM', 1e-9);
    near(S.amountOf({ water: 40 }, 'water', 'mL'), 40, 'amountOf: a liquid in mL');
    ok(S.amountOf({ water: 40 }, 'salt', 'g') === 0, 'amountOf: none is 0');
  }
  {
    const DG = await import(url(src('./datagraph.js')));
    const app = (await import('node:module')).createRequire(import.meta.url)('../kit/app.js');
    ok(JSON.stringify(DG.GRAPH_FILES) === JSON.stringify(app.USES.Graph) && JSON.stringify([DG.GRAPH_CSS]) === JSON.stringify(app.CSS.Graph), 'datagraph: loads what kit/app.js loads for Graph');
    const D = { rows: ['a', 'b', 'c'], cells: { a: { x: 1.234, y: 5 }, b: { x: 2 }, c: { x: 3, y: -1, k: 7 } } };
    ok(JSON.stringify(DG.graphRows(D, { x: 'x', y: 'y' }, () => 1)) === '[{"x":1.2,"y":5},{"x":3,"y":-1}]', 'graphRows: only rows with x and y, rounded as the table shows them');
    ok(JSON.stringify(DG.graphRows({ rows: ['a', 'b'], cells: { a: { group: 'Raw', y: 2 }, b: { group: '', y: 1 } } }, { x: 'group', y: 'y' }, () => 1)) === '[{"group":"Raw","y":2}]', 'graphRows: a group name on x');
  }
  ok(M.derivedDp('difference', [2, 2], 0.04) === 2 && M.derivedDp('percent', [2, 2], 3.3) === 1 && M.derivedDp('ratio', [2, 2], 1.05) === 2 && M.derivedDp('ratio', [2, 2], 0.987) === 3, 'derived columns: a difference keeps its inputs\' dp, a ratio three figures, a percent one place');
}

/* heat and light: lab/thermal.js, as spec.js and gen/replay.js run it. A toy bench: a 10 mL tube
   placed in a 37 °C water bath at clock 1 and lifted out at 50; REAL s a clock unit */
{
  const tau10 = H.tauOf(10, 'bath');
  near(tau10, H.COUPLING.bath * Math.cbrt(10), 'thermal: tau goes as the cube root of the volume');
  ok(H.tauOf(250, 'air') > H.tauOf(10, 'air') && H.tauOf(10, 'bath') < H.tauOf(10, 'air'), 'thermal: more liquid, or air round it, is slower');
  const toy = ({ inBath = [1, 50], on = () => 1, flows = [], vol = () => 10, setpoint = 37 } = {}) => H.thermal({
    env: (box, t) => (box === 'tube' && t > inBath[0] && t < inBath[1] ? H.setting({ coupling: 'bath' }, { on: on(t), setpoint }) : null),
    volume: (box, t) => vol(box, t), inflows: (box) => flows.filter((f) => f.into === box), edges: () => [...inBath, 70],
    real: (t) => t * REAL, clockAt: (r) => r / REAL,
  });
  const TT = toy();
  near(TT.tempAt('tube', 0.5), S.ROOM_C, 'thermal: room temperature before it goes in');
  near(TT.tempAt('tube', 1 + T(tau10)), 37 + (S.ROOM_C - 37) * Math.exp(-1), 'thermal: one tau in, 63% of the way to the setpoint', 1e-9);
  near(TT.tempAt('tube', 1 + T(3 * tau10)), 37 + (S.ROOM_C - 37) * Math.exp(-3), 'thermal: three tau in, 95%', 1e-9);
  const out = TT.tempAt('tube', 50), later = TT.tempAt('tube', 50 + T(H.tauOf(10, 'air')));
  near(later, S.ROOM_C + (out - S.ROOM_C) * Math.exp(-1), 'thermal: off the source it relaxes to room temperature, through air', 1e-9);
  const fwd = [0.5, 5, 20, 49, 55, 80].map((t) => TT.tempAt('tube', t)), back = toy();
  ok([80, 55, 49, 20, 5, 0.5].map((t) => back.tempAt('tube', t)).reverse().every((v, i) => Math.abs(v - fwd[i]) < 1e-12), 'thermal: scrubbing back gives the same temperature (no state carried between poses)');
  near(toy({ on: () => 0 }).tempAt('tube', 40), S.ROOM_C, 'thermal: a source switched off warms nothing');
  ok(toy({ setpoint: 300, vol: () => 250 }).tempAt('tube', 49) === H.BOIL_C, 'thermal: liquid caps at boiling');
  const c = TT.crossings('tube', 30);
  ok(c.length === 2 && Math.abs(TT.tempAt('tube', c[0]) - 30) < 1e-3 && TT.tempAt('tube', c[0]) >= 30 && TT.tempAt('tube', c[1]) <= 30 + 1e-3, 'thermal: crossings find the moment it passes 30 °C, warming in and cooling out');
  // mixing: 10 mL at 37 °C poured into 30 mL at room temperature, at clock 60..61
  const vols = { tube: (t) => (t < 61 ? 10 : 0), cup: (t) => (t < 61 ? 30 : 40) };
  const M = toy({ inBath: [1, 59], vol: (b, t) => vols[b](t), flows: [{ from: 'tube', into: 'cup', start: 60, end: 61, mL: 10 }] });
  const hot = M.tempAt('tube', 60);
  near(M.tempAt('cup', 61), H.mixed(30, M.tempAt('cup', 61 - 1e-9), 10, hot), 'thermal: liquid poured in mixes by volume', 1e-6);
  ok(M.tempAt('cup', 61) > S.ROOM_C + 2 && M.tempAt('cup', 61) < hot, 'thermal: the mix lands between the two');
  near(H.mixed(0, 5, 10, 37), 37, 'thermal: into an empty vessel, the liquid keeps its own temperature');
  // clips and run
  const hs = { coupling: 'bath' };
  near(H.setting(hs, H.stateAt({ on: 0, setpoint: 25 }, [{ clip: H.HEAT_CLIPS.on, t0: 2, t1: 3, opts: H.runOf(['heats'], { to: 60 }).opts }], 4)).target, 60, 'thermal: run { to } switches a source on at that °C');
  ok(H.setting(hs, H.stateAt({ on: 1, setpoint: 37 }, [{ clip: H.HEAT_CLIPS[H.runOf(['heats'], { on: false }).clip], t0: 2, t1: 3 }], 4)) === null, 'thermal: run { on: false } switches it off');
  ok(H.stateAt({ on: 1, setpoint: 37 }, [{ clip: H.HEAT_CLIPS.off, t0: 2, t1: 3 }], 2.2).on === 1, 'thermal: a clip switches at its middle, not before');
  ok(H.runOf(['lights'], {}).clip === 'on' && H.runOf(['container'], {}) === null, 'thermal: run reads the device\'s capability');
  // a bath whose water warms: on at 60 °C at clock 2, off at 200; a 10 mL tube stands in it throughout
  {
    const wh = { ramp: 1.5, cools: 120, coupling: 'bath' }, plays = [{ clip: H.HEAT_CLIPS.on, t0: 2, t1: 3, opts: { C: 60 } }, { clip: H.HEAT_CLIPS.off, t0: 200, t1: 201 }];
    const warmBench = (born) => H.thermal({
      env: (box, t) => (box === 'tube' ? H.standIn(wh, H.stateAt(born, plays, t), 'bath') : null), volume: () => 10, inflows: () => [], edges: () => [2, 3, 200, 201],
      heater: (p) => (p === 'bath' ? { heats: wh, state: (t) => H.stateAt(born, plays, t) } : null), real: (t) => t * REAL, clockAt: (r) => r / REAL,
    });
    const W = warmBench({ on: 0, setpoint: 25 }), up = (60 - S.ROOM_C) / 1.5 * 60;
    near(W.tempAt('bath', 2 + T(600)), S.ROOM_C + 1.5 * 10, 'bath warming: its water climbs 1.5 °C a minute from cold, from the switch\'s stretch', 1e-6);
    near(W.tempAt('bath', 2 + T(up + 60)), 60, 'bath warming: and holds at its setpoint once there', 1e-9);
    const k = 1.5 / 60, tau = H.tauOf(10, 'bath'), s = 1200;
    near(W.tempAt('tube', 2 + T(s)), H.ramped(S.ROOM_C, S.ROOM_C, k, s, tau), 'bath warming: a tube in it lags the water by the ramp solution', 1e-6);
    ok(W.tempAt('tube', 2 + T(s)) < W.tempAt('bath', 2 + T(s)) - k * tau * 0.9, 'bath warming: about ramp x tau behind the water');
    near(W.tempAt('bath', 200 + T(7200)), S.ROOM_C + (60 - S.ROOM_C) * Math.exp(-1), 'bath warming: switched off it cools toward room temperature over cools minutes', 1e-6);
    ok(Math.abs(W.tempAt('tube', 200 + T(7200)) - W.tempAt('bath', 200 + T(7200))) < 0.5, 'bath warming: a tube left in a switched-off bath follows its water, not room air');
    near(warmBench({ on: 1, setpoint: 60 }).tempAt('bath', 1), 60, 'bath warming: on as the bench starts, it is preheated');
    const c = W.crossings('tube', 50);
    ok(c.length >= 1 && Math.abs(W.tempAt('tube', c[0]) - 50) < 1e-3, `bath warming: crossings find the tube passing 50 °C as the water climbs (${c[0] && W.tempAt('tube', c[0])})`);
    const back = warmBench({ on: 0, setpoint: 25 });
    ok([300, 150, 60, 10, 2.6].map((t) => back.tempAt('tube', t)).reverse().every((v, i) => Math.abs(v - W.tempAt('tube', [2.6, 10, 60, 150, 300][i])) < 1e-9), 'bath warming: scrubbing back gives the same temperature');
  }
  // light: a desk lamp's beam, down from 27.6 cm
  const lamp = { head: [0, 27.6, 0], aim: [0, -1, 0], angle: 0.72, penumbra: 0.65, on: 1 };
  near(H.lightAt(lamp, [0, 27.6 - H.LIGHT_REF, 0]), 1, 'light: 1 at the reference distance on the axis');
  near(H.lightAt(lamp, [0, 27.6 - 2 * H.LIGHT_REF, 0]), 0.25, 'light: inverse square: a quarter at twice the distance');
  ok(H.isLit(H.lightAt(lamp, [0, 4, 0])) && !H.isLit(H.lightAt(lamp, [40, 4, 0])) && !H.isLit(H.lightAt({ ...lamp, on: 0 }, [0, 4, 0])), 'light: lit under the lamp, not 40 cm to the side, not with it off');
  const far = H.lightAt({ ...lamp, head: [0, 0, 0], aim: [1, 0, 0] }, [45, 0, 0]);
  ok(far > 0 && !H.isLit(far), 'light: down the beam past 40 cm it shines but does not light');
  const W = H.beamWorld({ head: [0, 27.6, 24], aim: [0, -1, 0], angle: 0.72 }, [10, 0, 0], Math.PI / 2);
  ok(Math.abs(W.head[0] - 34) < 1e-9 && Math.abs(W.head[2]) < 1e-9, 'light: a turned lamp\'s head turns with it');
  // behaviours
  const hp = B.prop({ group: null }, [B.heats({ setpoint: 25, on: 0, min: 25, max: 500, coupling: 'air' })]);
  ok(hp.caps.includes('heats') && hp.heats.max === 500 && 'on' in hp.clips && hp.state.on === 0, 'heats: state, range and clips');
  ok(Object.keys(B.prop({ group: null }, [B.heats({ setpoint: 0, on: 1, fixed: true })]).clips).length === 0, 'heats: an ice bath has nothing to switch');
  const th = B.prop({ group: null }, [B.senses({ dp: 1 })]);
  near(th.reads.value({ temp: 36.94 }), 36.9, 'senses: a thermometer reads its temp to its places');
  // declared rules with if: temp, heat and light, through the reactor, conditions read from thermal
  const rules = R.declaredRules([
    { id: 'warmrise', when: ['yeast'], keeps: ['yeast'], if: { temp: { min: 30 } }, shows: ['bubbles'], secs: 60 },
    { id: 'cooked', when: ['yeast'], keeps: ['yeast'], if: { heat: true }, shows: ['bubbles'], secs: 60 },
    { id: 'glow', when: ['yeast'], keeps: ['yeast'], if: { light: true }, shows: ['glow'], secs: 60 },
  ]);
  ok(rules.warmrise.conditions.temp.range.min === 30 && rules.cooked.conditions.heated.range.min === H.HEATED_C, 'declared: a temp or heat test carries the °C it turns at');
  const run = (TH, lit) => {
    const rx = R.reactor({ rules, boxes: ['tube'], base: () => new Map([['tube', { yeast: 1, water: 10 }]]), flows: [],
      edges: (box, rule) => [1, 5, 50, ...Object.entries(rule.conditions || {}).flatMap(([, t]) => (t.range ? [t.range.min, t.range.max].filter(Number.isFinite).flatMap((x) => TH.crossings(box, x)) : []))],
      cond: (box, name, t) => (name === 'temp' ? TH.tempAt(box, t) : name === 'heated' ? TH.tempAt(box, t) >= H.HEATED_C : name === 'lit' ? lit(t) : undefined),
      real: (t) => t * REAL, clockAt: (r) => r / REAL });
    return (key) => rx.occurrences().find((o) => o.key === key) || null;
  };
  const occ = run(TT, (t) => t >= 5);
  const o = occ('warmrise');
  ok(o && Math.abs(TT.tempAt('tube', o.on) - 30) < 1e-3, `declared: if temp min 30 fires as the tube warms past 30 °C (${o && TT.tempAt('tube', o.on)})`);
  ok(!occ('cooked'), 'declared: if heat waits for a hot container: 37 °C is not heated');
  ok(occ('glow') && occ('glow').on === 5, 'declared: if light fires when the lamp lights it');
  ok(run(toy({ setpoint: 80 }), () => false)('cooked'), 'declared: if heat fires in an 80 °C bath');
  ok(!run(toy({ setpoint: 25 }), () => false)('warmrise'), 'declared: a 25 °C bath never reaches 30 °C');
}

/* enzymes: lab/enzymes.js, the rate law and denaturation, through the reactor with a container's
   temperature from lab/thermal.js. A toy bench: tubes stand in a bath at the °C env() gives over a
   clock window, else room air; REAL s a clock unit */
{
  const C = Z.paramsOf({ kind: 'catalase' }), f = (T) => Z.tempFactor(C, T);
  near(f(S.ROOM_C), 1, 'enzyme f(T): 1 at room temperature, where the rate constants are fitted');
  ok(f(0) < f(S.ROOM_C) && f(S.ROOM_C) < f(30) && f(30) < f(C.Topt), `enzyme f(T): rises from ice to the optimum (${[0, 22, 30, 37].map((T) => f(T).toFixed(2)).join(', ')})`);
  let best = 0;
  for (let T = 0; T <= 100; T += 0.1) if (f(T) > f(best)) best = T;
  ok(Math.abs(best - C.Topt) < 0.15, `enzyme f(T): peaks at Topt (${best.toFixed(1)} °C)`);
  ok(Math.abs(f(20) / f(10) - Z.Q10) < 0.15, `enzyme f(T): below the optimum, Q10 about 2 (${(f(20) / f(10)).toFixed(2)})`);
  ok(f(C.Topt + 15) < 0.2 * f(C.Topt), `enzyme f(T): falls sharply past the optimum (${(f(C.Topt + 15) / f(C.Topt)).toFixed(2)} of peak 15 °C above)`);
  near(Z.pHFactor(C, null), 1, 'enzyme f(pH): unknown pH reads as optimal');
  near(Z.pHFactor(C, C.pHopt), 1, 'enzyme f(pH): 1 at the optimum');
  ok(Z.pHFactor(C, 3) < 0.5 && Math.abs(Z.pHFactor(C, C.pHopt - 2) - Z.pHFactor(C, C.pHopt + 2)) < 1e-9, 'enzyme f(pH): a bell, falling either side of the optimum');
  near(Math.exp(-Z.denatureRate(C, C.Tm) * Z.T50_SECS), 0.5, 'denaturation: ten minutes at Tm cost half the activity', 1e-9);
  ok(Z.denatureRate(C, S.ROOM_C) * 86400 < 1e-3, 'denaturation: a day at room temperature costs nothing visible');
  ok(Math.exp(-Z.denatureRate(C, 100) * 1) < 1e-6, 'denaturation: a second at 100 °C kills it');
  ok(Z.denatureRate(C, C.Tm + 10) / Z.denatureRate(C, C.Tm) > 10, 'denaturation: steep in temperature');
  for (const [k, E] of Object.entries(Z.ENZYMES)) ok(E.Tm > E.Topt && E.pHspan > 0 && E.substrate && E.product && (E.rule ? !!R.RULES[E.rule] : !!E.needs), `enzyme ${k}: Tm past Topt, a substrate and product, and its rule or what it still needs`);
  ok(Z.enzymeOf('yeast').kind === 'catalase' && S.has({ yeast: 1 }, 'catalase'), 'enzyme: yeast carries catalase as data, and still has the property');
  ok(Z.enzymeOf('pineapple-juice').kind === 'protease' && Z.paramsOf(Z.enzymeOf('pineapple-juice-canned')).active === 0 && Z.paramsOf(Z.enzymeOf('amylase-solution')).Topt === 50, 'enzyme: sources carry their kind; canned juice starts denatured; fungal amylase its own optimum');

  /* the bench: inits, flows, and where each box stands: env(box, t) → { target } or null */
  const ebench = ({ init, flows = [], env = () => null, breaks = [], vol = 10 }) => {
    const boxes = Object.keys(init);
    const fl = flows.map((f) => ({ end: f.start + 1e-6, ...f, k: lin(f.start, f.end ?? f.start + 1e-6) }));
    const base = (t) => {
      const M = new Map(boxes.map((b) => [b, { ...init[b] }]));
      for (const f of fl) for (const [s, v] of Object.entries(f.moves)) {
        if (f.from) M.get(f.from)[s] = (M.get(f.from)[s] || 0) - v * f.k(t);
        if (f.into) M.get(f.into)[s] = (M.get(f.into)[s] || 0) + v * f.k(t);
      }
      return M;
    };
    const TH = H.thermal({
      env: (box, t) => { const e = env(box, t); return e != null ? { target: e, coupling: 'bath' } : null; },
      volume: (box, t) => S.liquidML(base(t).get(box)) || vol, inflows: (box) => fl.filter((f) => f.into === box).map((f) => ({ ...f, mL: S.liquidML(f.moves) })),
      edges: () => breaks, real: (t) => t * REAL, clockAt: (r) => r / REAL,
    });
    const rx = R.reactor({ boxes, base, flows: fl, temp: TH.tempAt, breaks: () => breaks, real: (t) => t * REAL, clockAt: (r) => r / REAL, edges: () => breaks,
      triggers: (box) => fl.filter((f) => f.into === box).map((f) => ({ on: 'pour-in', t0: f.start, t1: f.end, u: f.k })) });
    const occ = (box) => rx.occurrences().find((o) => o.key === 'catalase' && o.box === box) || null;
    const froth = (box, t) => { const o = occ(box); return o ? R.RULES.catalase.state(o.k(t), { box: {}, input: () => o.input(t) }).box.froth : 0; };
    return { rx, TH, occ, froth, at: (t, box) => rx.contentsAt(t).get(box) };
  };
  const yeast = S.powderML('yeast', 0.5);
  // room temperature: the rule as it was, the closed form at f = 1 (before the enzyme rule: froth(contents, secs))
  {
    const { froth, occ } = ebench({ init: { tube: { peroxide: 10 } }, flows: [{ into: 'tube', moves: { yeast }, start: 1 }], breaks: [1] });
    const old = (secs) => R.CATALASE.trap * (10 * 0.88 / 2) * R.CATALASE.gas * -Math.expm1(-R.CATALASE.rate * (0.5 / 10) * secs);
    ok(occ('tube') && [10, 30, 60, 180].every((s) => Math.abs(froth('tube', 1 + T(s)) - old(s)) < 1e-3 * old(s)), `enzyme rule: at room temperature the foam is the old rule's, within 0.1% (${[10, 30, 60, 180].map((s) => `${froth('tube', 1 + T(s)).toFixed(3)}/${old(s).toFixed(3)}`).join(', ')})`);
    const { rx } = ebench({ init: { tube: { peroxide: 10 } }, flows: [{ into: 'tube', moves: { yeast }, start: 1 }], breaks: [1] });
    const left = rx.untilDone('tube', 1 + T(20)).left, k = R.CATALASE.rate * (0.5 / 10);
    near(left, Math.log(100) / k - 20, 'enzyme rule: a lapse with no secs waits until it is 99% done at its present pace, not a fixed 180 s', 0.5);
    near(-Math.expm1(-R.CATALASE.rate * (0.5 / 10) * (20 + left)), R.DONE, 'enzyme rule: and 99% it is', 1e-3);
  }
  // one tube per bath, the peroxide already at the bath's temperature, yeast scooped in at clock 100
  const rateAt = (target) => {
    const B = ebench({ init: { tube: { peroxide: 10 } }, flows: [{ into: 'tube', moves: { yeast }, start: 100 }], env: () => target, breaks: [100] });
    return { foam: B.froth('tube', 100 + T(30)), temp: B.TH.tempAt('tube', 100), B };
  };
  const cold = rateAt(0), room = rateAt(null), warm = rateAt(37), hot = rateAt(70);
  ok(cold.foam < room.foam && room.foam < warm.foam, `enzyme rule: foam at 30 s rises from ice to room to body temperature (${[cold, room, warm].map((x) => x.foam.toFixed(2)).join(', ')} mL)`);
  near(warm.foam, R.froth({ peroxide: 10, yeast }, 30, Z.tempFactor(C, warm.temp)), 'enzyme rule: in a steady bath, the closed form at that temperature\'s factor', 0.02);
  ok(hot.foam < 0.05 * warm.foam, `enzyme rule: in a 70 °C bath the enzyme is denatured as fast as it works (${hot.foam.toFixed(3)} mL)`);
  // boiled, then cooled: yeast in water in a boiling bath from 1 to 50, on the bench to cool until 400, then peroxide
  {
    const B = ebench({ init: { tube: { water: 5, yeast } }, flows: [{ into: 'tube', moves: { peroxide: 5 }, start: 400 }], env: (b, t) => (t > 1 && t < 50 ? 100 : null), breaks: [1, 50, 400] });
    const a = (t) => B.rx.enzyme.active('tube', 'yeast', t);
    ok(a(0.5) > 0.999 && a(50) < 1e-6, `denaturation: boiling kills the yeast's catalase (${a(50).toExponential(1)} left)`);
    ok(B.TH.tempAt('tube', 400) < 30 && a(400) < 1e-6 && a(600) <= a(400), `denaturation: cooled back to ${B.TH.tempAt('tube', 400).toFixed(1)} °C it stays dead: irreversible`);
    ok(B.occ('tube') && B.froth('tube', 400 + T(120)) < 1e-6, 'boiled control: boiled then cooled yeast gives no foam with peroxide');
    near(a(30), B.rx.enzyme.active('tube', 'yeast', 30), 'denaturation: read from history, the same on every pose (scrub)', 0);
    const fwd = [5, 45, 300, 420].map(a), back = ebench({ init: { tube: { water: 5, yeast } }, flows: [{ into: 'tube', moves: { peroxide: 5 }, start: 400 }], env: (b, t) => (t > 1 && t < 50 ? 100 : null), breaks: [1, 50, 400] });
    ok([420, 300, 45, 5].map((t) => back.rx.enzyme.active('tube', 'yeast', t)).reverse().every((v, i) => v === fwd[i]), 'denaturation: scrubbing back gives the same active fraction (nothing carried between poses)');
  }
  // boiled yeast poured into cold peroxide: its active fraction travels with it
  {
    const B = ebench({ init: { pan: { water: 5, yeast }, tube: { peroxide: 10 } }, flows: [{ from: 'pan', into: 'tube', moves: { water: 5, yeast }, start: 200, end: 201 }], env: (b, t) => (b === 'pan' && t > 1 && t < 50 ? 100 : null), breaks: [1, 50, 200, 201] });
    ok(B.occ('tube') && B.froth('tube', 201 + T(60)) < 1e-6 && B.rx.enzyme.active('tube', 'yeast', 202) < 1e-6, 'denaturation: boiled yeast poured into peroxide carries its dead enzyme');
    const F = ebench({ init: { pan: { water: 5, yeast }, tube: { peroxide: 10 } }, flows: [{ from: 'pan', into: 'tube', moves: { water: 5, yeast }, start: 200, end: 201 }], breaks: [200, 201] });
    ok(F.froth('tube', 201 + T(60)) > 1, 'denaturation: the same pour unboiled foams');
  }
  // the peroxide is used: water, less the oxygen that leaves
  {
    const B = ebench({ init: { tube: { peroxide: 10 } }, flows: [{ into: 'tube', moves: { yeast }, start: 1 }], breaks: [1] });
    const end = B.at(1 + T(3600), 'tube'), o = B.occ('tube'), g = (c) => Object.entries(c).reduce((a, [k, v]) => a + (v > 0 ? S.grams(k, v) : 0), 0);
    ok(!(end.peroxide > 1e-4) && end.water > 9.8, `catalase: the peroxide is used up, turned to water (${end.water.toFixed(3)} mL)`);
    near(g(end) + R.RULES.catalase.escapes(o.input(1 + T(3600)), 1), g({ peroxide: 10, yeast }), 'catalase: mass conserved once the oxygen that left is counted', 1e-9);
    near(B.froth('tube', 1 + T(3600)), R.CATALASE.trap * (10 * 0.88 / 2) * R.CATALASE.gas, 'catalase: the foam still counts all the peroxide, used or not', 1e-6);
  }
  // a declared catalase source: potato juice, weaker per gram than dry yeast
  {
    S.declare([{ id: 'potato-juice', name: 'potato juice', phase: 'liquid', color: '#e9e0c0', density: 1.03, enzyme: { kind: 'catalase', strength: 0.1 } }, { id: 'liver', name: 'liver', phase: 'solid', color: '#7a2a2a', density: 1.05, has: ['catalase'] }, { id: 'juice-x', name: 'sour juice', phase: 'liquid', color: '#f4f1e6', density: 1.01, pH: 2.4 }]);
    const pj = ebench({ init: { tube: { peroxide: 10 } }, flows: [{ into: 'tube', moves: { 'potato-juice': 0.5 / 1.03 }, start: 1 }], breaks: [1] });
    const y = ebench({ init: { tube: { peroxide: 10 } }, flows: [{ into: 'tube', moves: { yeast }, start: 1 }], breaks: [1] });
    ok(pj.occ('tube') && pj.froth('tube', 1 + T(30)) > 0 && pj.froth('tube', 1 + T(30)) < y.froth('tube', 1 + T(30)), 'declared enzyme: a student\'s potato juice is a catalase source, at its own strength');
    ok(Z.enzymeOf('liver').kind === 'catalase', 'declared enzyme: has catalase still names the kind');
    const acid = ebench({ init: { tube: { peroxide: 5, 'juice-x': 5 } }, flows: [{ into: 'tube', moves: { yeast }, start: 1 }], breaks: [1] }), neut = ebench({ init: { tube: { peroxide: 5, water: 5 } }, flows: [{ into: 'tube', moves: { yeast }, start: 1 }], breaks: [1] });
    ok(acid.froth('tube', 1 + T(30)) < neut.froth('tube', 1 + T(30)), 'enzyme f(pH): a container whose liquid states a low pH (a declared sour juice) slows catalase');
    const rec = S.mixed('pineapple gel', [{ of: 'pineapple-juice', mL: 20 }, { of: 'water', mL: 80 }]).sub;
    ok(rec.enzyme && rec.enzyme.kind === 'protease' && rec.enzyme.strength > 0.15 && rec.enzyme.strength < 0.25, `recipe: carries its ingredient's enzyme, diluted (${rec.enzyme && rec.enzyme.strength.toFixed(3)})`);
    S.declare([]);
  }
}

/* pH (lab/acids.js, substances.js settle) and what reads it: fizz, indicators, enzymes. Expected values
   are textbook: Henderson-Hasselbalch, and pKas at 25 °C. */
{
  near(A.solvePH({ sid: -0.1 }), 1, 'pH: 0.1 M strong acid', 0.01);
  near(A.solvePH({ sid: 0.1 }), 13, 'pH: 0.1 M strong base', 0.01);
  near(A.solvePH({ acetate: 0.1 }), 2.88, 'pH: 0.1 M acetic acid', 0.02);
  near(A.solvePH({ acetate: 0.1, sid: 0.05 }), 4.76, 'pH: half-neutralised, a weak acid sits at its pKa', 0.01);
  near(A.solvePH({ sid: 0.1, carbonate: 0.1 }), 8.33, 'pH: baking soda in water', 0.03);
  const pH = S.pHOf;
  ok(pH({ water: 10 }) === null && S.readPH({ water: 10 }) === 7 && S.readPH({ 'vegetable-oil': 5 }) === null, 'pH: unknown in plain water, which a meter reads as 7; none in oil');
  near(pH({ vinegar: 10 }), 2.4, 'pH: vinegar reads what it states', 1e-6);
  ok(pH({ vinegar: 1, water: 99 }) > 3.2 && pH({ vinegar: 1, water: 99 }) < 3.6, 'pH: a hundredfold dilution of a weak acid moves it about one unit, not to a volume average');
  near(pH({ 'hcl-0.1M': 10, 'naoh-0.1M': 10 }), 7, 'pH: equal strong acid and base cancel', 0.01);
  const drop = { 'hcl-0.1M': 1 }, plain = 7 - pH({ water: 20, ...drop }), held = 7 - pH({ 'phosphate-buffer': 20, ...drop });
  ok(plain > 4 && held > 0 && held < 0.2, `pH: 1 mL of 0.1 M acid moves 20 mL of water ${plain.toFixed(1)} units and of buffer ${held.toFixed(2)}`);
  for (const n of [2, 4, 7, 10, 12]) near(pH({ [`buffer-pH${n}`]: 10 }), n, `pH: buffer-pH${n}`, 1e-6);
  let threw = false; try { S.substance('buffer-pH14'); } catch { threw = true; } ok(threw, 'pH: no buffer past its range');
  const mix = S.mixed('soda water', [{ of: 'water', mL: 100 }, { of: 'baking-soda', g: 0.84 }]).sub;
  S.declare([{ id: 'soda-water', name: 'soda water', recipe: mix.recipe }, { id: 'sour', name: 'sour', phase: 'liquid', color: '#ffffff', density: 1, pH: 3 }, { id: 'tap', name: 'tap', phase: 'liquid', color: '#ffffff', density: 1, pH: 7.8 }]);
  near(pH({ 'soda-water': 10 }), pH({ 'bicarb-0.1M': 10 }), 'pH: a recipe takes its pH from its ingredients', 0.02);
  ok(pH({ sour: 10, water: 10 }) < 3.3 && pH({ tap: 10, 'hcl-0.1M': 0.1 }) < 4, 'pH: a declared acid is buffered, a declared water is not');
  ok(S.has({ sour: 1 }, 'acid') && S.has({ 'hcl-0.1M': 1 }, 'acid') && S.has({ ammonia: 1 }, 'base') && S.has({ 'baking-soda': 1 }, 'base') && !S.has({ milk: 1, water: 1, 'nacl-0.1M': 1 }, 'acid') && !S.has({ milk: 1, water: 1 }, 'base'), 'acid, base: known from the pH, a declared one too');
  ok(R.coveredBy({ id: 'x', when: ['acid', 'baking-soda'] }) === 'fizz' && R.coveredBy({ id: 'x', when: ['peroxide', 'catalase'] }) === 'catalase' && R.coveredBy({ id: 'x', when: ['egg-white', 'acid'] }) === 'denature' && !R.coveredBy({ id: 'x', when: ['vegetable-oil', 'acid'] }), 'coveredBy: reads a property as a substance that has it');
  S.declare([]);

  // fizz: vinegar on baking soda, through the reactor
  const g = (c) => Object.entries(c).reduce((a, [k, v]) => a + S.grams(k, v), 0), substance0 = (k) => S.substance(k).phase !== 'solid';
  const run = (soda, extra = {}) => { const B = bench({ init: { cup: { vinegar: 30, ...extra } }, flows: [{ into: 'cup', moves: { 'baking-soda': soda }, start: 1 }] }); return { ...B, o: B.occ('fizz', 'cup'), c: B.at(1 + T(200), 'cup') }; };
  const a = run(1), b = run(10);
  ok(a.o && pH(a.c) > 4 && pH(a.c) < 5.2 && !(a.c['baking-soda'] > 1e-9), 'fizz: 1 g of soda in 30 mL of vinegar all goes, and leaves it acid');
  ok(pH(b.c) > 7 && pH(b.c) < 8 && b.c['baking-soda'] > 5, 'fizz: with soda to spare the acid is spent, and the rest stays powder');
  near(a.c['co2-off'], 11.9 - 0.034 * 30, 'fizz: one CO2 for each bicarbonate, less what stays dissolved', 0.1);
  near(g(a.c) + a.c['co2-off'] * 0.04401, g({ vinegar: 30, 'baking-soda': 1 }), 'fizz: mass is conserved once the gas is counted', 1e-9);
  near(R.RULES.fizz.escapes(a.o.input(1 + T(200)), 1), a.c['co2-off'] * 0.04401, 'fizz: the gas it says escapes is the gas that left', 1e-9);
  ok(!bench({ init: { cup: { water: 30, 'baking-soda': 1 } } }).occ('fizz', 'cup') && !bench({ init: { cup: { water: 30, 'calcium-carbonate': 1 } } }).occ('fizz', 'cup'), 'fizz: neither soda nor an antacid fizzes in water');
  { const B = bench({ init: { cup: { 'hcl-0.1M': 50, 'calcium-carbonate': 1 } } }), c = B.at(T(200), 'cup'); near(pH(c), 7, 'fizz: an antacid takes stomach-strength acid to neutral and stops', 0.1); ok(c['calcium-carbonate'] > 0.3, 'fizz: what the acid did not take stays powder'); }
  { // pouring half away, then waiting, neither makes nor loses gas
    const B = bench({ init: { cup: { vinegar: 30, 'bicarb-0.5M': 20 }, sink: {} } }), c0 = B.at(T(200), 'cup'), half = Object.fromEntries(Object.entries(c0).filter(([, v]) => v > 0).map(([k, v]) => [k, v / 2]));
    const P = bench({ init: { cup: { vinegar: 30, 'bicarb-0.5M': 20 }, sink: {} }, flows: [{ from: 'cup', into: 'sink', moves: half, start: T(200) }] });
    const c1 = P.at(T(400), 'cup'), k1 = P.at(T(400), 'sink');
    near(c1['co2-off'], c0['co2-off'] / 2, 'fizz: poured off, half of it stays behind', 1e-6); near(pH(c1), pH(c0), 'fizz: at the same pH', 1e-6); near(pH(k1), pH(c0), 'fizz: in both cups', 1e-6);
  }
  { // most of a cup poured off mid-fizz, then a base: the reaction never takes back what left
    const init = { cup: { vinegar: 5, 'baking-soda': 3 } }, c0 = bench({ init }).at(T(10), 'cup'), most = Object.fromEntries(Object.entries(c0).filter(([, v]) => v > 0).map(([k, v]) => [k, v * (substance0(k) ? 0.9 : 0)]));
    const P = bench({ init: { ...init, sink: {} }, flows: [{ from: 'cup', into: 'sink', moves: most, start: T(10) }, { into: 'cup', moves: { benedicts: 20 }, start: T(20) }] });
    const low = [10.5, 12, 20, 25, 60, 300].flatMap((x) => Object.entries(P.at(T(x), 'cup')).filter(([, v]) => v < -1e-6).map(([k]) => `${k} at ${x} s`));
    ok(!low.length, `fizz: nothing goes below zero after a pour (${low})`);
  }
  const wet = bench({ init: { cup: { 'cabbage-juice': 10, 'baking-soda': 1 } } }).at(T(200), 'cup');
  ok(pH(wet) > 8 && wet['bicarb-dissolved'] > 10, 'dissolve: a powder goes into a liquid that is not plain water');

  // indicators
  const rgb = (c) => S.linear(S.layerColor(c)), cab = (x) => rgb({ 'cabbage-juice': 5, [x]: 5 });
  const [rA, gA, bA] = cab('vinegar'), [rN, , bN] = cab('buffer-pH7'), [rB, gB, bB] = cab('buffer-pH11');
  ok(rA > 2 * bA && rA > 2 * gA, 'indicator: cabbage juice is red in vinegar'); ok(bN > rN, 'indicator: violet-blue at neutral'); ok(gB > rB && gB > bB, 'indicator: green in base');
  const pink = rgb({ 'naoh-0.1M': 10, phenolphthalein: 0.1 }), none = rgb({ 'hcl-0.1M': 10, phenolphthalein: 0.1 });
  ok(pink[1] < 0.8 * pink[0] && none.every((x) => x > 0.95), 'indicator: phenolphthalein is pink in base and colourless in acid');
  ok(bench({ init: { t: { 'cabbage-juice': 5, vinegar: 1 } } }).occ('indicator', 't') && !bench({ init: { t: { 'cabbage-juice': 5 } } }).occ('indicator', 't'), 'indicator: runs once there is something to test');

  // enzymes read the container's pH, baking soda counted as it lands
  const F = (c) => { const B = [0], E = Z.enzymeHistory({ boxes: ['t'], base: () => new Map([['t', c]]), breaks: () => B }); return E.at('t', 'catalase', 1).factor; };
  ok(F({ peroxide: 5, 'buffer-pH4': 5, yeast: 0.5 }) < 0.4 * F({ peroxide: 5, 'buffer-pH7': 5, yeast: 0.5 }) && F({ peroxide: 5, 'buffer-pH11': 5, yeast: 0.5 }) < 0.4 * F({ peroxide: 5, 'buffer-pH7': 5, yeast: 0.5 }), 'enzyme f(pH): catalase is slower in pH 4 and pH 11 buffer than in pH 7');
  ok(F({ peroxide: 5, vinegar: 5, 'baking-soda': 5, yeast: 0.5 }) > 5 * F({ peroxide: 5, vinegar: 5, yeast: 0.5 }), 'enzyme f(pH): soda that neutralises the vinegar brings the enzyme back');
}

/* fermentation: yeast on sugar, against its own warmth, its death, and what it can use */
{
  const g = (c) => Object.entries(c).reduce((a, [k, v]) => a + S.grams(k, v), 0), yeast = 1 / 0.8;
  const run = (c, { C = 22, secs = 3600, active } = {}) => {
    const box = { flask: { ...c } }, rx = R.reactor({ boxes: ['flask'], base: () => new Map([['flask', { ...c }]]), flows: [], temp: () => C, real: (t) => t * REAL, clockAt: (r) => r / REAL });
    const o = rx.occurrences().find((x) => x.key === 'ferment'), t = secs / REAL, input = o && o.input(t);
    return { rx, o, k: o ? o.k(t) : 0, gas: o ? R.fermentGas(input, o.k(t)) : 0, input, c: rx.contentsAt(t).get('flask') };
  };
  const sug = (k) => run({ water: 50, [k]: S.powderML(k, 2), yeast }, { C: 36 });
  const su = sug('sucrose'), gl = sug('glucose'), ma = sug('maltose');
  ok(su.c.ethanol * 24.2 > 70 && su.c.ethanol * 24.2 < 130 && su.gas < su.c.ethanol * 24.2 - 35, `ferment: 1 g of yeast at 36 °C makes about 100 mL of gas in an hour, some of it held by the water (${(su.c.ethanol * 24.2).toFixed(0)}, ${su.gas.toFixed(0)} off)`);
  near(su.gas, gl.gas, 'ferment: glucose and sucrose at one pace: the yeast sets it, not the sugar', 1);
  ok(ma.c.ethanol > 0 && ma.c.ethanol < 0.4 * gl.c.ethanol, 'ferment: maltose is slower');
  ok(!sug('lactose').o && !run({ 'starch-solution': 50, yeast }).o && !run({ water: 50, yeast }).o, 'ferment: none on lactose, starch or water');
  const cold = run({ water: 50, glucose: 3, yeast }, { C: 5 }), room = run({ water: 50, glucose: 3, yeast }), hot = run({ water: 50, glucose: 3, yeast }, { C: 70 });
  ok(cold.k < room.k && room.k < 0.6 * gl.k && hot.k < 0.01, 'ferment: slower at room temperature, slower again in the fridge, dead at 70 °C');
  const end = run({ water: 50, glucose: 0.2, yeast }, { C: 36, secs: 7200 });
  near(end.k, 1, 'ferment: a little sugar runs out', 1e-9);
  near(end.c.ethanol, (2 * S.grams('glucose', 0.2) * 1000) / 180.2, 'ferment: two ethanol from each glucose', 1e-6);
  near(S.amountOf(end.c, 'glucose', 'mg'), 0, 'ferment: a sugar column reads what is left', 1e-6); near(S.gramsOf(end.c, 'reducing-sugar'), 0, 'ferment: and Benedict\'s finds none', 2e-4);
  near(g(su.c) + R.RULES.ferment.escapes(su.input, su.k), g({ water: 50, sucrose: S.powderML('sucrose', 2), yeast }), 'ferment: mass conserved once the gas is counted', 2e-3);
  const early = run({ water: 50, sucrose: 2, yeast }, { secs: 300 });
  ok(early.k > 0 && early.c.co2 > 0 && early.gas < 0.2 * early.c.ethanol * 24.2, `ferment: most of the first gas stays dissolved (${early.gas.toFixed(1)} of ${(early.c.ethanol * 24.2).toFixed(1)} mL off)`); ok(S.pHOf(su.c) < 4.5, 'ferment: and turns the liquid acid');
  ok(su.rx.untilDone('flask', 1).left <= R.FERMENT.wait, 'ferment: an open wait is a class half hour, not until the sugar is gone');
  ok(Z.enzymesOf('yeast').map((e) => e.kind).join() === 'catalase,fermentation', 'yeast: both its enzymes');
  const H = Z.enzymeHistory({ boxes: ['t'], base: () => new Map([['t', { water: 50, yeast }]]), temp: () => 53, breaks: () => [0], real: (t) => t });
  ok(H.active('t', 'yeast', 600, 'fermentation') < H.active('t', 'yeast', 600, 'catalase'), 'yeast: heat stops it fermenting before it takes the catalase');
}

/* clouding: yeast hangs in the liquid, by how much, how deep and how well mixed */
{
  const k = (c, o) => S.cloudOf(c, o)?.k ?? 0, y = (g) => g / 0.8, D = { depth: 6.5 };
  ok(S.cloudOf({ water: 100 }) === null && S.cloudOf({ yeast: 5 }) === null && S.cloudOf({ water: 100, salt: 5 }) === null, 'cloud: none without yeast, or without a liquid');
  ok(k({ water: 100, yeast: y(0.1) }, D) > 0.15 && k({ water: 100, yeast: y(0.1) }, D) < 0.5 && k({ water: 100, yeast: y(7) }, D) > 0.99, 'cloud: a pinch is hazy, 7 g in 100 mL opaque');
  const m = [0, 0.25, 0.5, 1].map((mixed) => k({ water: 100, yeast: y(1) }, { ...D, mixed }));
  ok(m[0] < 0.15 && m.every((v, i) => !i || v > m[i - 1]), 'cloud: comes up as the yeast is mixed in');
  ok(k({ water: 100, yeast: y(0.2) }, D) < k({ water: 50, yeast: y(0.2) }, D) && k({ water: 100, yeast: y(0.2) }, { depth: 1 }) < k({ water: 100, yeast: y(0.2) }, D), 'cloud: thinner diluted, thicker looked through deeper');
  near(k({ 'yeast-suspension': 100 }, { mixed: 0 }), 1 - Math.exp(-55 * 0.1 * 1.03), 'cloud: a ready suspension needs no mixing', 1e-9);
  ok(S.streamColor({ water: 100 }) === S.layerColor({ water: 100 }) && S.streamColor({ water: 100, yeast: y(7) }) !== S.layerColor({ water: 100, yeast: y(7) }), 'cloud: pours out with the liquid');
}

/* the food tests and amylase (rules.js iodine, biuret, benedicts, sudan, amylase): each reads a
   property, not a substance name, on a toy bench with a container's temperature from lab/thermal.js */
{
  const fbench = ({ init, flows = [], env = () => null, breaks = [], cond = {} }) => {
    const boxes = Object.keys(init);
    const fl = flows.map((f) => ({ end: f.start + 1e-6, ...f, k: lin(f.start, f.end ?? f.start + 1e-6) }));
    const base = (t) => {
      const M = new Map(boxes.map((b) => [b, { ...init[b] }]));
      for (const f of fl) for (const [s, v] of Object.entries(f.moves)) {
        if (f.from) M.get(f.from)[s] = (M.get(f.from)[s] || 0) - v * f.k(t);
        if (f.into) M.get(f.into)[s] = (M.get(f.into)[s] || 0) + v * f.k(t);
      }
      return M;
    };
    const edges = [...breaks, ...fl.flatMap((f) => [f.start, f.end])];
    const TH = H.thermal({
      env: (box, t) => { const e = env(box, t); return e != null ? { target: e, coupling: 'bath' } : null; },
      volume: (box, t) => S.liquidML(base(t).get(box)), inflows: (box) => fl.filter((f) => f.into === box).map((f) => ({ ...f, mL: S.liquidML(f.moves) })),
      edges: () => edges, real: (t) => t * REAL, clockAt: (r) => r / REAL,
    });
    const heated = (box, t) => TH.tempAt(box, t) >= H.HEATED_C;
    const rx = R.reactor({ boxes, base, flows: fl, temp: TH.tempAt, breaks: () => edges, real: (t) => t * REAL, clockAt: (r) => r / REAL,
      cond: (box, name, t) => (name === 'heated' ? heated(box, t) : name === 'temp' ? TH.tempAt(box, t) : typeof cond[name] === 'function' ? cond[name](t) : cond[name]),
      edges: (box, rule, lim) => [...edges, ...Object.values(rule.conditions || {}).flatMap((test) => (test.range ? [test.range.min, test.range.max].filter(Number.isFinite).flatMap((c) => TH.crossings(box, c, lim)) : []))],
      triggers: (box) => fl.filter((f) => f.into === box).map((f) => ({ on: 'pour-in', t0: f.start, t1: f.end, u: f.k })) });
    const occ = (key, box) => rx.occurrences().find((o) => o.key === key && o.box === box) || null;
    return { rx, TH, occ, at: (t, box) => rx.contentsAt(t).get(box) };
  };
  const rgb = (c) => S.linear(S.layerColor(c, { depth: 2.6 }));
  const END = 1 + T(3600);

  // properties, not names: what each sample carries
  near(S.pctOf('starch-solution', 'starch'), 1, 'food: starch solution is 1% starch');
  near(S.pctOf('glucose-0.0555M', 'reducing-sugar'), (0.0555 * 180.2) / 10 / S.substance('glucose-0.0555M').density, 'food: a glucose solution\'s reducing sugar comes from its molarity', 1e-9);
  ok(S.pctOf('sucrose-0.1M', 'reducing-sugar') === 0 && S.pctOf('water', 'starch') === 0, 'food: sucrose is not a reducing sugar; water carries nothing');
  near(S.gramsOf({ 'egg-white': 2 }, 'protein'), 2 * 1.035 * 0.109, 'food: grams of protein in 2 mL of egg white', 1e-9);
  S.declare([{ id: 'potato-starch', name: 'potato starch', phase: 'liquid', color: '#eeeeea', density: 1, has: ['starch'] }]);
  near(S.pctOf('potato-starch', 'starch'), S.PCT.starch, 'food: a declared substance with has starch and no pct carries the default');
  S.declare([]);

  // iodine
  {
    const pos = fbench({ init: { tube: { 'starch-solution': 2 } }, flows: [{ into: 'tube', moves: { lugol: 0.15 }, start: 1 }] });
    const neg = fbench({ init: { tube: { water: 2 } }, flows: [{ into: 'tube', moves: { lugol: 0.15 }, start: 1 }] });
    const c = pos.at(END, 'tube'), x = (2 * 1.004 * 10 * R.FOOD.iodineBinds) / (0.15 * R.FOOD.iodineMg);
    ok(pos.occ('iodine', 'tube') && Math.abs(pos.occ('iodine', 'tube').on - 1) < 1e-3, 'iodine: under way as the drops land on the starch');
    near(c['starch-iodine'], 0.15 * x, `iodine: three drops on 2 mL of 1% starch complex ${(x * 100).toFixed(0)}% of the iodine`, 1e-6);
    near(c['starch-solution'], 2, 'iodine: the test leaves the starch it reads');
    ok(!neg.occ('iodine', 'tube') && neg.at(END, 'tube').lugol === 0.15, 'iodine: on water, nothing happens; the iodine stays itself');
    const [pr, , pb] = rgb(c), [nr, ng, nb] = rgb(neg.at(END, 'tube'));
    ok(pb > pr && pr < 0.02 && nr > ng && ng > nb, `iodine: blue-black on starch, amber on water (${rgb(c).map((v) => v.toFixed(3))} vs ${[nr, ng, nb].map((v) => v.toFixed(3))})`);
    const weak = fbench({ init: { tube: { 'starch-solution': 0.2, water: 1.8 } }, flows: [{ into: 'tube', moves: { lugol: 0.15 }, start: 1 }] }).at(END, 'tube');
    ok(weak['starch-iodine'] < c['starch-iodine'] && weak['starch-iodine'] > 0, 'iodine: less starch, less of the iodine turned');
    ok(!!fbench({ init: { tube: { water: 2, starch: S.powderML('starch', 0.05) } }, flows: [{ into: 'tube', moves: { lugol: 0.15 }, start: 1 }] }).occ('iodine', 'tube'), 'iodine: scooped cornstarch has starch too');
  }
  // biuret
  {
    const pos = fbench({ init: { tube: { 'egg-white': 2 } }, flows: [{ into: 'tube', moves: { biuret: 2 }, start: 1 }] }), o = pos.occ('biuret', 'tube');
    ok(o && pos.at(1 + T(30), 'tube')['biuret-violet'] < pos.at(1 + T(300), 'tube')['biuret-violet'], 'biuret: the violet deepens over its minutes');
    near(pos.at(1 + T(R.RULES.biuret.secs), 'tube')['biuret-violet'], 2, 'biuret: egg white saturates 2 mL of reagent', 1e-6);
    ok(!fbench({ init: { tube: { water: 2 } }, flows: [{ into: 'tube', moves: { biuret: 2 }, start: 1 }] }).occ('biuret', 'tube'), 'biuret: on water it stays blue');
    ok(!fbench({ init: { tube: { 'glucose-solution': 2 } }, flows: [{ into: 'tube', moves: { biuret: 2 }, start: 1 }] }).occ('biuret', 'tube'), 'biuret: sugar has no peptide bonds');
    const milk = fbench({ init: { tube: { milk: 0.05, water: 1.95 } }, flows: [{ into: 'tube', moves: { biuret: 2 }, start: 1 }] }).at(END, 'tube');
    near(milk['biuret-violet'], 2 * ((0.05 * 1.03 * 32) / (2 * R.FOOD.biuretMg)), 'biuret: a trace of protein turns a share of the reagent, lilac', 1e-6);
    const [vr, vg, vb] = rgb(pos.at(END, 'tube')), [br, bg, bb] = rgb({ water: 2, biuret: 2 });
    ok(vr > vg && vb > vg && bg > br, 'biuret: violet on protein (red and blue over green), blue without');
  }
  // Benedict's: heat, concentration, reducing sugars only
  {
    const tube = (sample, env, more = {}) => fbench({ init: { tube: { ...sample, benedicts: 2 } }, env, breaks: [1, 1 + T(300)], ...more });
    const boiling = (b, t) => (t > 1 && t < 1 + T(300) ? 100 : null);
    const cold = tube({ 'glucose-solution': 2 }, () => null);
    ok(!cold.occ('benedicts', 'tube') && cold.at(END, 'tube').benedicts === 2, 'Benedict\'s: never heated, it stays blue on glucose');
    const hot = tube({ 'glucose-solution': 2 }, boiling), o = hot.occ('benedicts', 'tube');
    ok(o && hot.TH.tempAt('tube', o.on) >= H.HEATED_C - 1e-6, `Benedict's: it starts as the tube passes ${H.HEATED_C} °C`);
    ok(o.k(1 + T(300)) > 0.9, `Benedict's: 5 minutes in a boiling bath finishes it (${(o.k(1 + T(300)) * 100).toFixed(0)}%)`);
    const cool = [1 + T(300), 1 + T(1200), END].find((t) => hot.TH.tempAt('tube', t) < H.HEATED_C);
    ok(cool < END && Math.abs(o.k(END) - o.k(cool)) < 1e-9, 'Benedict\'s: out of the bath and cooled, it stops where it got to');
    ok(hot.at(END, 'tube')['benedicts-red'] > 1.8, 'Benedict\'s: 2 mL of 1% glucose on 2 mL of reagent: brick red');
    const brief = tube({ 'glucose-solution': 2 }, (b, t) => (t > 1 && t < 1 + T(90) ? 100 : null), { breaks: [1, 1 + T(90)] }).occ('benedicts', 'tube');
    ok(brief && brief.k(END) < 0.5 * o.k(END), `Benedict's: 90 s in the bath, partly done (${(brief.k(END) * 100).toFixed(0)}%)`);
    const warm = tube({ 'glucose-solution': 2 }, (b, t) => (t > 1 ? 50 : null));
    ok(!warm.occ('benedicts', 'tube'), `Benedict's: a 50 °C bath, below ${H.HEATED_C} °C, does nothing`);
    ok(!tube({ water: 2 }, boiling).occ('benedicts', 'tube') && !tube({ 'starch-solution': 2 }, boiling).occ('benedicts', 'tube') && !tube({ 'sucrose-0.1M': 2 }, boiling).occ('benedicts', 'tube'), 'Benedict\'s: water, starch and sucrose stay blue, boiled');
    ok(!!tube({ 'glucose-0.05M': 2 }, boiling).occ('benedicts', 'tube') && !!tube({ milk: 2 }, boiling).occ('benedicts', 'tube'), 'Benedict\'s: a glucose solution by molarity and milk (lactose) are reducing');
    // the chart: green, yellow, orange, brick red as the glucose rises (5 mL reagent, 0.5 mL sample)
    const chart = (pct) => ({ [S.solutionKey('glucose', (pct * 10) / 180.2)]: 0.5, benedicts: 5 }), at = (pct) => R.benedictTest(chart(pct), 1);
    const blue = (d) => 5 + (d.benedicts || 0), red = (d) => d['benedicts-red'] || 0;
    ok(blue(at(0.25)) > blue(at(0.5)) && blue(at(0.5)) > blue(at(0.9)) && blue(at(1.2)) < 1e-9 && red(at(0.9)) < 1e-9 && red(at(1.5)) > 0 && red(at(2.1)) > 4.99, 'Benedict\'s: more glucose leaves less blue, then all yellow-orange at 1%, coarsening to brick red by 2%');
    const hue = (pct) => { const c = chart(pct), d = R.benedictTest(c, 1); for (const [k, v] of Object.entries(d)) c[k] = (c[k] || 0) + v; return rgb(c); };
    const [g0, g1] = [hue(0.5), hue(2.1)];
    ok(g0[1] > g0[0] && g0[1] > g0[2] * 0.8 && g1[0] > g1[1] && g1[0] > g1[2], `Benedict's: green at 0.5% (${g0.map((v) => v.toFixed(2))}), brick red at 2% (${g1.map((v) => v.toFixed(2))})`);
  }
  // Sudan III
  {
    const sud = (sample, cond) => fbench({ init: { tube: { ...sample, sudan: 0.15 } }, cond });
    const oil = sud({ water: 2, 'vegetable-oil': 1 }).at(END, 'tube');
    const L = S.layers(oil);
    ok(L.length === 2 && L[1].blend === 'oil' && L[1].subs['sudan-oil'] === 0.15 && !(oil.sudan > 1e-9), 'Sudan III: with oil, all of the dye moves into the oil layer, floating on top');
    const top = S.linear(S.layerColor(L[1].subs, { depth: 2.6 }));
    ok(top[0] > 3 * top[1] && top[0] > 3 * top[2], 'Sudan III: the oil layer reads red');
    ok(sud({ milk: 2 }).at(END, 'tube')['sudan-fat'] === 0.15, 'Sudan III: in milk, the fat is emulsified: the whole tube stains orange-red');
    ok(!sud({ water: 2 }).occ('sudan', 'tube') && !sud({ 'egg-white': 2 }).occ('sudan', 'tube'), 'Sudan III: with no lipid the dye stays dispersed');
    ok(!sud({ water: 2, 'vegetable-oil': 1 }, { mixed: 0 }).occ('sudan', 'tube') && !!sud({ water: 2, 'vegetable-oil': 1 }, { mixed: 1 }).occ('sudan', 'tube'), 'Sudan III: where a mix act works the tube, it waits until mixed');
    const g = (c) => Object.entries(c).reduce((a, [k, v]) => a + S.grams(k, v), 0);
    near(g(oil), g({ water: 2, 'vegetable-oil': 1, sudan: 0.15 }), 'food tests: a test conserves mass (its product keeps the reagent\'s density)', 1e-9);
  }
  // amylase
  {
    const digest = ({ env = () => null, flows = [], init = { 'starch-solution': 5 }, saliva = { saliva: 1 } } = {}) => fbench({ init: { tube: init, pan: { ...saliva } }, flows: [{ from: 'pan', into: 'tube', moves: saliva, start: 100, end: 101 }, ...flows], env, breaks: [1, 50, 100, 101] });
    const left = (B, secs) => (B.at(101 + T(secs), 'tube')['starch-solution'] || 0) / 5;
    const room = digest();
    ok(room.occ('amylase', 'tube') && Math.abs(room.occ('amylase', 'tube').on - 100) < 1e-3, 'amylase: under way as saliva meets the starch');
    ok([30, 120, 300, 600].map((s) => left(room, s)).every((v, i, a) => i === 0 || v < a[i - 1]), 'amylase: the starch falls with time');
    const r5 = left(room, 300);
    ok(r5 > 0.02 && r5 < 0.1, `amylase: 1 mL of saliva leaves about 5% of 5 mL of 1% starch after 5 minutes at room temperature (${(r5 * 100).toFixed(1)}%)`);
    const end = room.at(101 + T(600), 'tube');
    near((end['starch-solution'] || 0) + (end['maltose-solution'] || 0), 5, 'amylase: starch solution becomes maltose solution, volume for volume', 1e-9);
    const body = digest({ env: (b) => (b === 'tube' ? 37 : null) });
    ok(left(body, 120) < left(room, 120), `amylase: faster at body temperature (${(left(body, 120) * 100).toFixed(0)}% left at 2 min vs ${(left(room, 120) * 100).toFixed(0)}%)`);
    const boiled = digest({ env: (b, t) => (b === 'pan' && t > 1 && t < 50 ? 100 : null) });
    ok(left(boiled, 600) > 0.999, `amylase: boiled saliva, cooled, digests nothing (${(left(boiled, 600) * 100).toFixed(2)}% left)`);
    ok(boiled.rx.enzyme.active('tube', 'saliva', 102) < 1e-6, 'amylase: boiled saliva carries its dead enzyme into the starch');
    ok(!fbench({ init: { tube: { water: 5, starch: S.powderML('starch', 0.05), saliva: 1 } } }).occ('amylase', 'tube'), 'amylase: raw cornstarch granules resist it');
    ok(!fbench({ init: { tube: { 'starch-solution': 1, saliva: 0.2, lugol: 0.05 } } }).occ('amylase', 'tube'), 'amylase: it does not run where iodine is, so a sample keeps its colour');
    // sampling: an aliquot every minute takes made and unmade alike, and the rest keeps going
    const takes = [1, 2, 3].map((m) => 101 + T(60 * m));
    const kAt = (t) => room.occ('amylase', 'tube').k(t);   // the share digested: the same in what is left
    const sampled = digest({ flows: takes.map((t, i) => { const f = (5 / 6) ** i / 6; return { from: 'tube', into: null, start: t, end: t + 1e-6, moves: { 'starch-solution': 5 * f * (1 - kAt(t)), 'maltose-solution': 5 * f * kAt(t), saliva: f } }; }) });
    const share = (c) => (c['maltose-solution'] || 0) / ((c['maltose-solution'] || 0) + (c['starch-solution'] || 0));
    const sc = sampled.at(101 + T(300), 'tube'), rc = room.at(101 + T(300), 'tube');
    near(share(sc), share(rc), 'amylase: sampled every minute, what is left is digested as far as if never touched', 1e-6);
    near(S.liquidML(sc), 6 * (5 / 6) ** 3, 'amylase: each aliquot takes its sixth of the liquid', 1e-6);
    ok(Object.values(sc).every((v) => v > -1e-9), 'amylase: sampling leaves no negative amounts');
    // the digest is a reducing sugar: Benedict's turns positive on it
    const d = room.at(101 + T(600), 'tube');
    ok(S.gramsOf(d, 'reducing-sugar') > 0 && S.gramsOf({ 'starch-solution': 5 }, 'reducing-sugar') === 0, 'amylase: maltose is a reducing sugar, starch is not');
    ok(Object.entries(R.benedictTest({ ...d, benedicts: 2 }, 1)).some(([k, v]) => /^benedicts-re/.test(k) && v > 0), 'amylase: Benedict\'s turns positive on the digest');
  }
}

/* the generated-lab validator: schema.js check() and the bench replayed in node (gen/replay.js),
   each new message on a spec broken for it, from osmosis-sonnet */
{
  const inlined = new Map();
  const modURL = (rel, base = new URL('./', import.meta.url)) => {
    const u = new URL(rel, base).href;
    if (!inlined.has(u)) inlined.set(u, url(readFileSync(new URL(u), 'utf8').replace(/(from\s+)'(\.{1,2}\/[^']+)'/g, (m, f, r) => f + JSON.stringify(modURL(r, u)))));
    return inlined.get(u);
  };
  const { check, inventions } = await import(modURL('./gen/schema.js'));
  const LG = await import(modURL('./ledger.js'));
  const { replay } = await import(modURL('./gen/replay.js'));
  const lib = JSON.parse(src('./gen/library.json'));
  const base = () => ({ spec: JSON.parse(src('./gen/osmosis-sonnet/spec.json')), text: JSON.parse(src('./gen/osmosis-sonnet/text.json')) });
  const run = (spec, text) => {
    const p = check(spec, text, lib);
    if (p.some((x) => x.level === 'error')) return p;
    const r = replay(spec, text, lib);
    return Object.defineProperty([...p, ...r], 'bench', { value: r.bench });
  };
  const says = (ps, level, re) => ps.some((p) => p.level === level && re.test(p.msg));
  /* heat and light in replay: lab/gen/catalase-temperature-test, yeast in ice and in a 37 °C bath */
  {
    const tbase = () => ({ spec: JSON.parse(src('./gen/catalase-temperature-test/spec.json')), text: JSON.parse(src('./gen/catalase-temperature-test/text.json')) });
    const { spec, text } = tbase();
    let I = null;
    const ps = [...check(spec, text, lib), ...replay(spec, text, lib, { inspect: (x) => { I = x; } })];
    ok(!ps.length, `heat replay: the temperature fixture checks clean (${ps.map((p) => p.msg).join('; ')})`);
    const end = I.end, occ = I.rx.occurrences();
    ok(I.temp('cold', end) < 2 && I.temp('warm', end) > 36 && I.temp('warm', end) < 37, `heat replay: ice cools one beaker toward 0 °C and the bath warms the other toward 37 (${I.temp('cold', end).toFixed(1)}, ${I.temp('warm', end).toFixed(1)})`);
    ok(occ.some((o) => o.key === 'rises' && o.box === 'warm') && !occ.some((o) => o.key === 'rises' && o.box === 'cold'), 'heat replay: the declared if: { temp: { min: 30 } } rule runs in the warm beaker only');
    const o = occ.find((x) => x.key === 'rises');
    ok(Math.abs(I.temp('warm', o.on) - 30) < 0.05, 'heat replay: it starts as the beaker passes 30 °C');
    const runAt = I.acts.find((a) => a.id === 'runBath');
    ok(I.temp('warm', 0) === S.ROOM_C && I.temp('warm', runAt.t1) > S.ROOM_C && I.temp('warm', runAt.t1) < 23, 'heat replay: it starts at room temperature and warms only with time');
    const tcol = (s) => { s.table.columns.push({ id: 'set', label: 'Bath', unit: '°C', of: 'temp', in: 'row' }); return s; };
    { const t2 = tbase(); tcol(t2.spec); t2.text.table.set = 'Bath'; let J; replay(t2.spec, t2.text, lib, { inspect: (x) => { J = x; } }); const v = J.setup(J.end); ok(Math.abs(v.warm.set - J.temp('warm', J.end)) < 1e-9 && v.cold.set < 2, 'heat replay: a setup column of temp reads each row\'s °C'); ok(!check(t2.spec, t2.text, lib).some((p) => p.level === 'error'), 'validator: of temp, unit °C, is a setup column'); }
    { const t2 = tbase(); t2.spec.steps[0].acts[0].args.to = 150; ok(says(check(t2.spec, t2.text, lib), 'error', /150 °C is outside what waterbath can hold \(20 to 100/), 'validator: a setpoint out of the source\'s range'); }
    { const t2 = tbase(); t2.spec.steps[0].acts[0].args.to = 4; ok(says(check(t2.spec, t2.text, lib), 'error', /for colder, stand it in an ice bath/), 'validator: a bath set below room temperature points to ice'); }
    { const t2 = tbase(); t2.spec.steps[0].acts[0].args.obj = 'cold'; ok(says(check(t2.spec, t2.text, lib), 'error', /no device run can operate/), 'validator: run on a beaker'); }
    { const t2 = tbase(); t2.spec.props[0].opts = { setpoint: 5 }; ok(says(check(t2.spec, t2.text, lib), 'warn', /holds 0 °C and cannot be set/), 'validator: an ice bath has no setpoint'); }
    { const t2 = tbase(); t2.spec.props[1] = { id: 'bath', prop: 'hotplate' }; t2.spec.props[3].at = 'bath.top'; t2.spec.steps[0].acts[0].args = { obj: 'bath', on: false }; ok(says(replay(t2.spec, t2.text, lib), 'warn', /never switched on/), 'validator: a hot plate something stands on, never switched on'); }
    { const t2 = tbase(); t2.spec.props[1] = { id: 'bath', prop: 'hotplate' }; t2.spec.props[3].at = 'bath.top'; t2.spec.steps[0].acts[0].args.to = 300; let J; replay(t2.spec, t2.text, lib, { inspect: (x) => { J = x; } }); ok(J.temp('warm', J.end) === 100, 'heat replay: a beaker on a 300 °C hot plate boils and holds at 100 °C'); }
    // light: DPIP and chloroplasts under a desk lamp, run on, and the same beaker off to the side
    const lit = (spot, on = true) => {
      const t2 = tbase();
      t2.spec.props.push({ id: 'lamp', prop: 'lamp' }, { id: 'cuv', prop: 'beaker50', contents: { dpip: 10, chloroplasts: 2 } });
      t2.spec.steps.push({ id: 'light', acts: [{ id: 'cuvIn', verb: 'move', args: { obj: 'cuv', to: spot } }, { id: 'lampOn', verb: 'run', args: { obj: 'lamp', on } }, { id: 'glow', verb: 'lapse', args: { obj: 'cuv' } }] });
      t2.spec.phases[1].steps.push('light');
      Object.assign(t2.text.steps, { light: { title: 'Light', hint: 'Click the <b>cuvette</b>', detail: 'Under the lamp', captions: { cuvIn: 'Under the lamp' } } });
      t2.text.objects.cuv = { name: 'Cuvette' }; t2.text.objects.lamp = { name: 'Lamp' };
      let J; const ps = replay(t2.spec, t2.text, lib, { inspect: (x) => { J = x; } });
      return { J, ps, dpip: J.rx.occurrences().find((o) => o.key === 'dpip') };
    };
    { const { J, dpip } = lit('lamp.spot'); ok(dpip && J.light('cuv', J.end) > 0.25, `light replay: under a lamp switched on, DPIP is reduced (light ${J.light('cuv', J.end).toFixed(2)})`); }
    { const { dpip } = lit('lamp.spot', false); ok(!dpip, 'light replay: with the lamp off, DPIP stays blue'); }
    { const { J, dpip } = lit({ at: 'lamp.spot', add: [45, 0, 0] }); ok(!dpip && J.light('cuv', J.end) < 0.25, 'light replay: 45 cm to the side of the beam, DPIP stays blue'); }
  }
  /* the enzyme rule in replay: lab/gen/catalase-temperature, yeast on peroxide in ice, at room
     temperature, at body temperature, and boiled then cooled; foam 30 s after each meets */
  {
    const spec = JSON.parse(src('./gen/catalase-temperature/spec.json')), text = JSON.parse(src('./gen/catalase-temperature/text.json'));
    let I = null;
    const ps = [...check(spec, text, lib), ...replay(spec, text, lib, { inspect: (x) => { I = x; } })];
    ok(!ps.length, `enzyme replay: the catalase-temperature fixture checks clean (${ps.map((p) => p.msg).join('; ')})`);
    const recAt = (id) => I.acts.find((a) => a.id === id).t0, foam = (box, rec) => I.state(box, recAt(rec)).froth || 0;
    const F = { ice: foam('tIce', 'recIce'), room: foam('tRoom', 'recRoom'), warm: foam('tWarm', 'recWarm'), boiled: foam('tBoil', 'recBoil') };
    const T0 = { ice: I.temp('tIce', recAt('recIce')), room: I.temp('tRoom', recAt('recRoom')), warm: I.temp('tWarm', recAt('recWarm')), boiled: I.temp('tBoil', recAt('recBoil')) };
    const say = Object.keys(F).map((k) => `${k} ${T0[k].toFixed(1)} °C ${F[k].toFixed(2)} mL`).join(', ');
    ok(F.ice > 0 && F.ice < F.room && F.room < F.warm && F.boiled < 1e-6, `enzyme replay: foam low in ice, higher at room, highest at body temperature, none boiled (${say})`);
    ok(T0.boiled < 30 && I.temp('tBoil', recAt('poBoil')) < 30, 'enzyme replay: the boiled yeast had cooled before the peroxide went in');
    ok(I.rx.enzyme.active('tBoil', 'yeast', recAt('poBoil')) < 1e-6 && I.rx.enzyme.active('tWarm', 'yeast', recAt('recWarm')) > 0.99, 'enzyme replay: boiled yeast is denatured, 37 °C yeast is not');
    const set = I.setup(I.end);
    ok(set.tIce.temp < 2 && Math.abs(set.tRoom.temp - S.ROOM_C) < 0.1 && Math.abs(set.tWarm.temp - 37) < 0.5, 'enzyme replay: the setup column of temp reads each tube\'s °C');
  }
  { const { spec, text } = base(); const ps = run(spec, text); ok(!ps.some((p) => p.level === 'error'), `validator: osmosis-sonnet replays clean (${ps.filter((p) => p.level === 'error').map((p) => p.msg).join('; ')})`); }
  {
    const { spec, text } = base();
    spec.props.push({ id: 'jw', prop: 'beaker50', contents: { water: 40 } });
    spec.steps.find((s) => s.id === 'soak').acts.push({ id: 'laW', verb: 'lapse', args: { obj: 'jw' } });
    ok(says(run(spec, text), 'error', /stands for 0 s/), 'validator: a lapse where nothing reacts, with no secs, stands for 0 s');
  }
  {
    const { spec, text } = base();
    spec.steps.find((s) => s.id === 'trim').acts.forEach((a) => (a.args.length = 6));
    ok(says(run(spec, text), 'warn', /a cut only shortens/), 'validator: a cut longer than the bored core');
  }
  {
    const { spec, text } = base();
    spec.props.push({ id: 'c6', prop: 'potatocore' });
    spec.steps.find((s) => s.id === 'bore').acts.push({ id: 'bo6', verb: 'bore', args: { obj: 'borer', into: 'potato', core: 'c6', to: 'tile.top' } });
    ok(says(run(spec, text), 'error', /gives 6 cores/), 'validator: more bores than the potato has sites');
  }
  {
    const { spec, text } = base();
    const w = spec.steps.find((s) => s.id === 'weigh').acts;
    w.find((a) => a.id === 'wa1').args.obj = 'c2';   // c2 goes on the pan, c1's row is filled
    ok(says(run(spec, text), 'error', /c1'.*row, but that read \(wr1\) weighed 'c2'/), 'validator: a record whose row the last read did not weigh');
  }
  {
    const { spec, text } = base();
    const w = spec.steps.find((s) => s.id === 'weigh').acts;
    w.find((a) => a.id === 'wa0').args.to = 'towel.top';
    ok(says(run(spec, text), 'warn', /empty pan/), 'validator: a read of an empty pan');
  }
  {
    const { spec, text } = base();
    text.steps.weigh.action = 'Click the core to weigh it';
    text.steps.weigh.hint = 'Click <b>c0</b> first';
    text.steps.weigh.detail = 'Weigh each core to 0.1 g; each is about 1.8 g. Soak 45 minutes in 25 mL.';
    const ps = run(spec, text);
    ok(says(ps, 'warn', /write "weigh it"/), 'validator: an action starting with Click');
    ok(says(ps, 'warn', /names <b>c0<\/b>, a prop id/), 'validator: a prop id in bold in a hint');
    ok(says(ps, 'warn', /balance reads to 0\.0?1 g/), 'validator: a typed balance resolution the balance does not have');
    ok(says(ps, 'warn', /types a mass \(1\.8 g\)/), 'validator: a typed mass the balance owns');
    ok(says(ps, 'warn', /says 45 minutes/), 'validator: a typed wait the spec does not have');
    ok(says(ps, 'warn', /says 25 mL/), 'validator: a typed volume nothing in the spec moves');
  }
  {
    const { spec, text } = base();
    text.steps.weigh.detail = 'The control gets 0 g of salt, and this core goes to the 4 g salt solution. Each core weighs about 1.8 g.';
    const ps = run(spec, text);
    ok(!ps.some((p) => /\(0 g\)/.test(p.msg)), 'validator: 0 g, a control amount, is no typed mass');
    ok(!ps.some((p) => /"to 4 g"|types a mass \(4 g\)/.test(p.msg)), 'validator: an amount of salt is neither a resolution nor a reading');
    ok(says(ps, 'warn', /says 4 g, which no scoop/), 'validator: an amount of salt no scoop carries');
    ok(says(ps, 'warn', /types a mass \(1\.8 g\)/), 'validator: a typed reading beside amounts is still caught');
  }
  {
    const { spec, text } = base();
    spec.props.push({ id: 'rx', prop: 'beaker50', contents: { peroxide: 20 } }, { id: 'yj', prop: 'yeastjar' }, { id: 'sc', prop: 'scoop' });
    spec.steps.push({ id: 'cat', acts: [{ id: 'sy', verb: 'scoop', args: { obj: 'sc', from: 'yj', into: 'rx', g: 1 } }, { id: 'cw', verb: 'lapse', args: { obj: 'rx' } }] });
    spec.steps.push({ id: 'waitAll', acts: [{ id: 'wb', verb: 'lapse', args: { secs: 600 } }] });
    spec.phases[spec.phases.length - 1].steps.push('cat', 'waitAll');
    text.steps.cat = { title: 'Yeast', hint: 'Click the scoop', detail: 'Add yeast.', captions: { sy: 'Add yeast.' } };
    text.steps.waitAll = { title: 'Wait', hint: 'Click the timer', detail: 'Wait.', captions: { wb: 'Wait.' } };
    text.objects.sc = { name: 'Scoop' };
    const ps = run(spec, text);
    ok(says(ps, 'warn', /catalase runs in 'rx'.*shows none of it \(froth\)/), 'validator: catalase foam in a container that cannot show it');
    ok(!ps.some((p) => /waitAll/.test(p.where) && /nothing to click/.test(p.msg)), 'validator: a step that only waits on the whole bench is clickable (the timer)');
  }
  {
    const { spec, text } = base();
    spec.props.push({ id: 'pj', prop: 'jar' });
    ok(says(run(spec, text), 'warn', /a bare jar holds/), 'validator: a bare jar warns of its baking soda');
  }
  {
    const spec = JSON.parse(src('./gen/salt-fizz/spec.json')), text = JSON.parse(src('./gen/salt-fizz/text.json'));
    const ps = run(spec, text), rest = ps.filter((p) => !/weigh it/.test(p.msg));
    ok(!rest.length, `validator: salt-fizz (salt dissolving, vinegar on baking soda) replays clean (${rest.map((p) => p.msg).join('; ')})`);
    ok(says(ps, 'warn', /scoops 1 g straight into 'vin' with a balance on the bench: weigh it/), 'validator: a scoop straight into a liquid, with a balance on the bench, is told to weigh it');
  }
  {
    const { spec, text } = base();
    spec.table.columns[0].unit = 'mg';
    ok(says(run(spec, text), 'error', /column 'm0' is mg; 'balance' reads g/), 'validator: a column whose unit is not the reading\'s');
  }
  {
    const { spec, text } = base();
    spec.props.find((d) => d.id === 'b0').opts = { title: 'Water' };
    ok(says(run(spec, text), 'warn', /beaker50 takes .*label.*; 'title' is ignored/), 'validator: a maker option the maker ignores');
  }
  {
    const { spec, text } = base();
    text.objects.b0 = { name: 'Amylase' };
    text.objects.b1 = { name: 'Beaker 2' };
    const ps = run(spec, text);
    ok(says(ps, 'warn', /'b0' is called "Amylase" but holds water/), 'validator: a reagent named in text that holds only water');
    ok(!ps.some((p) => /'b1' is called/.test(p.msg)), 'validator: a vessel named as a vessel is not a reagent');
  }
  {
    const { spec, text } = base();
    spec.props.push({ id: 'berry', prop: 'strawberry' }, { id: 'narrow', prop: 'tube10' });
    spec.steps[0].acts.push({ id: 'jam', verb: 'move', args: { obj: 'berry', to: 'narrow.floor' } });
    ok(says(run(spec, text), 'warn', /'berry' \(strawberry\) is [\d.]+ cm across at its narrowest; 'narrow' \(tube10\) is 0\.9 cm across inside/), 'validator: a held prop wider than its container');
  }
  {
    const { spec, text } = base();
    spec.substances = [{ id: 'salt', name: 'salt', phase: 'powder', color: '#ffffff', density: 1.2 }, { id: 'goo', name: 'goo', phase: 'gel', color: 'red', density: 1, has: ['sticky'] }];
    spec.rules = [{ id: 'r1', when: ['goo', 'unobtainium'], shows: ['sparkles'] }, { id: 'r2', when: ['water'], if: { light: true }, makes: 'goo' }, { id: 'osmosis', when: ['water'] }];
    const ps = check(spec, text, lib);
    ok(says(ps, 'warn', /'salt' is already a substance: the library's is used/), 'validator: a declared substance does not shadow a library one');
    ok(says(ps, 'error', /is "liquid", "solid" or "powder"/) && says(ps, 'error', /is "#rrggbb"/), 'validator: a declared substance\'s phase and colour');
    ok(says(ps, 'warn', /no rule reads 'sticky'/), 'validator: a property no rule reads');
    ok(says(ps, 'error', /'unobtainium' is no substance or property/), 'validator: a declared rule naming what does not exist');
    ok(says(ps, 'error', /no preset 'sparkles'/), 'validator: an effect preset that does not exist');
    ok(says(ps, 'warn', /sets 'lit' yet, so this rule never runs/), 'validator: a rule waiting for light nothing gives');
    ok(says(ps, 'warn', /'osmosis' is a library rule/), 'validator: a declared rule may not replace a library one');
  }
  {
    const { spec, text } = base();
    spec.substitutes = [{ asked: 'apple corer', used: 'cork borer', why: 'the library has no corer' }, { asked: 'peel the potato' }];
    ok(!run(spec, text).length, 'validator: substitutes, one swapped and one left out, pass clean');
    spec.substitutes = [{ asked: 'apple corer', used: 'balance', note: 'x' }, { used: 'scalpel' }, 'corer'];
    const ps = check(spec, text, lib);
    ok(says(ps, 'error', /unknown field 'note'; a substitute has asked, used, why/), 'validator: a substitute\'s unknown field');
    ok(says(ps, 'error', /request's words for what it asked for/), 'validator: a substitute names what was asked');
    ok(says(ps, 'error', /^must be an object/), 'validator: a substitute is an object');
    ok(says(ps, 'warn', /'balance' is an id; write what a student reads/), 'validator: a substitute in words, not a prop id');
    ok(inventions({ substitutes: [{ asked: 'apple corer', used: 'cork borer' }, { asked: 'peel' }, {}] }).substitutes.length === 2, 'inventions: substitutes, logged with the lab');
  }
  {
    const { spec, text } = base();
    const buf = { id: 'kb', name: 'kitchen buffer', recipe: [{ of: 'water', mL: 90 }, { of: 'dish-soap', mL: 10 }, { of: 'salt', g: 1.5 }] };
    spec.substances = [buf];
    spec.props.push({ id: 'kbb', prop: 'reagentbottle', contents: { kb: 40 } });
    ok(!run(spec, text).some((p) => p.level === 'error'), 'validator: a recipe of listed substances passes, usable in contents');
    spec.substances = [
      buf, { id: 'goo', name: 'goo', phase: 'liquid', color: '#88cc44', density: 1.1, has: ['detergent'] },
      { id: 'r1', name: 'r1', color: '#ffffff', recipe: [{ of: 'unobtainium', mL: 5 }, { of: 'water', mL: 0 }, { of: 'starch', g: 2 }, { of: 'salt', mL: 3 }] },
      { id: 'r2', name: 'r2', recipe: [{ of: 'salt', g: 2 }] }, { id: 'r3', name: 'r3', recipe: [{ of: 'goo', mL: 5 }, { of: 'kb', mL: 5 }] },
    ];
    const ps = check(spec, text, lib);
    ok(says(ps, 'error', /'unobtainium' is no substance or solute/), 'validator: a recipe\'s unknown ingredient');
    ok(says(ps, 'error', /is how much water goes in, in mL: a positive number/), 'validator: a recipe\'s non-positive amount');
    ok(says(ps, 'error', /takes its color from its ingredients: give a recipe or stated properties, not both/), 'validator: a recipe with stated properties too');
    ok(says(ps, 'error', /'starch' is a powder that does not dissolve/) && says(ps, 'error', /'salt' is measured in g/), 'validator: a recipe\'s powder that does not dissolve, and one in mL');
    ok(ps.some((p) => p.level === 'error' && /\(r2\)/.test(p.where) && /needs a liquid/.test(p.msg)), 'validator: a recipe with no liquid');
    const inv = inventions(spec);
    ok(inv.substances.join() === 'goo,r3' && inv.recipes.map((r) => r.id).join() === 'kb,r1,r2,r3' && inv.recipes[0].recipe.length === 3, `inventions: recipes logged with their ingredients; student-defined only with a declared ingredient (${inv.substances})`);
    spec.substances = [{ id: 'brine', name: 'brine', recipe: [{ of: 'water', mL: 20 }, { of: 'salt', g: 10 }] }];
    spec.props[spec.props.length - 1].contents = { brine: 20 };
    ok(says(run(spec, text), 'error', /10 g of NaCl is more than the recipe's water dissolves \(7\.2 g/), 'validator: a recipe past its solubility');
  }
  {
    /* weigh on potato-student-gemini: the cup gets the grams weighed, as a solution of the molarity they make */
    const spec = JSON.parse(src('./gen/potato-student-gemini/spec.json')), text = JSON.parse(src('./gen/potato-student-gemini/text.json'));
    const ps = check(spec, text, lib);
    let bench = null;
    if (!ps.some((p) => p.level === 'error')) ps.push(...replay(spec, text, lib, { inspect: (b) => (bench = b) }));
    ok(!ps.some((p) => p.level === 'error') && bench, `weigh: potato-student-gemini replays with no errors (${ps.filter((p) => p.level === 'error').map((p) => p.msg).join('; ')})`);
    if (bench) {
      const weighs = spec.steps.flatMap((s) => s.acts).filter((a) => a.verb === 'weigh');
      for (const { args: { into, g } } of weighs) {
        const c = bench.at(bench.end, into), [key, mL] = Object.entries(c).find(([k, v]) => k.startsWith('nacl-') && v > 0) || [];
        const M = key ? +key.match(/-(\d*\.?\d+)M$/)[1] : 0;
        ok(key && !(c.salt > 1e-9), `weigh: ${g} g of salt in ${into} has all dissolved (${key})`);
        near(M, g / 58.44 / (mL / 1000), `weigh: ${into}'s molarity is g / 58.44 / its volume`, 5e-4 * M + 1e-4);
      }
      ok(bench.acts.filter((a) => a.verb === 'scoop').length === weighs.length, 'weigh: a 15 mL scoop weighs each amount of salt in one trip');
    }
    if (bench) {
      /* the setup column: each core reads the grams weighed into the cup it soaked in */
      const into = Object.fromEntries(spec.steps.find((s) => s.id === 'soakCores').acts.map((a) => [a.args.obj, a.args.to.split('.')[0]]));
      const gOf = Object.fromEntries(spec.steps.flatMap((s) => s.acts).filter((a) => a.verb === 'weigh').map((a) => [a.args.into, a.args.g]));
      const given = bench.setup(bench.end);
      for (const [core, cup] of Object.entries(into)) near(given[core]?.salt ?? NaN, gOf[cup] || 0, `setup column: ${core} reads the salt in ${cup}`, 1e-3);
      const before = bench.setup(bench.acts.find((a) => a.id === 'in0').t0);
      ok(Object.values(before).every((r) => r.salt == null), 'setup column: empty before the cores go in');
    }
    {
      const g = (f) => { const s2 = JSON.parse(JSON.stringify(spec)); f(s2); return check(s2, text, lib); };
      ok(says(g((s2) => (s2.graph.x = 'mass')), 'error', /no column 'mass'/), 'validator: a graph x that is not a column');
      ok(says(g((s2) => delete s2.graph.y), 'error', /graph\.y|missing: a column id/), 'validator: a graph with no y');
      ok(says(g((s2) => delete s2.table), 'error', /needs spec\.table/), 'validator: a graph with no table');
      ok(says(g((s2) => Object.assign(s2.graph, { kind: 'bar' })), 'error', /not bars/), 'validator: a fit on bars');
      ok(says(g((s2) => (s2.graph.kind = 'pie')), 'error', /is scatter, line, bar/), 'validator: a graph kind');
      ok(says(g((s2) => (s2.graph.y = 'salt')), 'error', /plots 'salt' against itself/), 'validator: a graph of a column against itself');
      ok(says(g((s2) => (s2.table.columns[0].unit = 'mL')), 'error', /reads g, mg, M, mM/), 'validator: a setup column in a unit that does not read its solute');
      ok(says(g((s2) => (s2.table.columns[0].of = 'pixie')), 'error', /'pixie' is no substance or solute/), 'validator: a setup column of nothing');
      ok(says(g((s2) => (s2.table.columns[0].in = 'row')), 'error', /is a row and holds nothing/), 'validator: a setup column reading a core as a container');
      ok(says(g((s2) => s2.steps.find((s) => s.id === 'initialWeights').acts[2].args.column = 'salt'), 'error', /setup column \(of\); it reads the bench/), 'validator: a record into a setup column');
      const flat = JSON.parse(JSON.stringify(spec));
      flat.steps = flat.steps.filter((s) => !/^salt\d$/.test(s.id)); flat.phases[0].steps = flat.phases[0].steps.filter((id) => !/^salt\d$/.test(id));
      ok(says(replay(flat, text, lib), 'warn', /every row reads the same salt/), 'replay: a setup column that varies nothing');
    }
    spec.props.find((d) => d.id === 'scoop').prop = 'scoop';
    spec.steps.find((s) => s.id === 'salt3').acts[0].args.g = 20;
    ok(says(check(spec, text, lib), 'warn', /20 g of salt is 17 trips of 'scoop' \(1\.2 g a heaped scoop\): use a bigger scoop \(scoop30, 30 mL\)/), 'validator: a weigh past six trips names a bigger scoop');
    spec.props = spec.props.filter((d) => d.id !== 'balance');
    ok(says(check(spec, text, lib), 'error', /weigh needs a balance on the bench/), 'validator: a weigh with no balance');
  }
  /* salt-fizz with its last step made the student's own chemistry: glue and borax set into slime */
  const slime = () => {
    const spec = JSON.parse(src('./gen/salt-fizz/spec.json')), text = JSON.parse(src('./gen/salt-fizz/text.json'));
    spec.substances = [{ id: 'glue', name: 'white glue', phase: 'liquid', color: '#f4f1e6', density: 1.05, tint: 0.9 }, { id: 'borax', name: 'borax', phase: 'powder', color: '#f8f8f8', density: 0.9 }, { id: 'slime', name: 'slime', phase: 'solid', color: '#e9ece4', density: 1.05 }];
    spec.rules = [{ id: 'set', when: ['glue', 'borax'], secs: 30, makes: 'slime', shows: ['precipitate'] }];
    spec.props.find((d) => d.id === 'soda').contents = { borax: 60 }; spec.props.find((d) => d.id === 'vin').contents = { glue: 30 };
    return { spec, text };
  };
  {
    const { spec, text } = slime();
    spec.rules.push({ id: 'never', when: ['glue', 'salt'], makes: 'slime' });
    ok(says(run(spec, text), 'warn', /never runs: no container holds glue and salt/), 'validator: a declared rule that never runs on this bench');
  }
  /* the request eval's score (gen/score.js): rules that ran, substances no rule read, water fallbacks */
  {
    const { score, warnClass } = await import(modURL('./gen/score.js'));
    { const f = JSON.parse(src('./gen/salt-fizz/spec.json')), s0 = score(f, JSON.parse(src('./gen/salt-fizz/text.json')), lib);
      ok(s0.rules.library.join() === 'dissolve,fizz,osmosis' && !s0.inert.length, `score: salt-fizz fires the library's dissolve, fizz and osmosis, nothing inert (${s0.rules.library}; ${s0.inert.map((x) => x.substance)})`); }
    const { spec, text } = slime();
    let s = score(spec, text, lib);
    ok(s.runs.replay && s.validates === true, 'score: salt-fizz replays');
    ok(['dissolve', 'osmosis'].every((r) => s.rules.library.includes(r)) && s.rules.declared.join() === 'set', `score: a student's own rule fires beside dissolve and osmosis (${s.rules.library}; ${s.rules.declared})`);
    ok(!s.inert.length && !s.water.length, `score: salt-fizz has nothing inert (${s.inert.map((x) => x.substance)})`);
    spec.substances.push({ id: 'dye', name: 'food dye', phase: 'liquid', color: '#3050d0', density: 1 });
    spec.props.push({ id: 'dyecup', prop: 'beaker50', contents: { dye: 20 } }, { id: 'iod', prop: 'foodcolour' });
    spec.rules.push({ id: 'never', when: ['glue', 'salt'], makes: 'slime' });
    spec.steps.at(-1).acts.push({ id: 'pd', verb: 'pour', args: { obj: 'iod', into: 'dyecup', mL: 5 } });
    s = score(spec, text, lib);
    ok(s.inert.length === 1 && s.inert[0].substance === 'dye' && s.inert[0].declared && s.inert[0].in.join() === 'dyecup', `score: a declared dye no rule reads is inert (${JSON.stringify(s.inert)})`);
    ok(s.water.length === 1 && s.water[0].prop === 'iod' && /food/i.test(s.water[0].name) && !s.water[0].said, `score: food colouring (no container) poured with no substance is plain water (${JSON.stringify(s.water)})`);
    ok(s.rules.idle.join() === 'never' && s.verbs.pour === 1 && s.verbs.scoop === 2, `score: an idle declared rule, acts by verb (${s.rules.idle}; ${JSON.stringify(s.verbs)})`);
    ok(warnClass({ msg: "says \"to 3 g\", but the balance reads to 0.01 g: leave it out" }) === 'says "…", but the balance reads to N g' && warnClass({ msg: "names <b>cup2</b>, a prop id" }) === warnClass({ msg: "names <b>tubeA</b>, a prop id" }), 'score: a warning class drops numbers, quotes and ids');
  }

  const actOf = (spec, id) => spec.steps.flatMap((s) => s.acts).find((a) => a.id === id);
  /* balloons: gas caught from a container's own rules, its width, and what fit refuses */
  {
    const BS = await import(modURL('./props/balloon-shape.js')), W = (mL) => BS.shapeOf(12, mL).width;
    const fixture = () => ({ spec: JSON.parse(src('./gen/yeast-balloons/spec.json')), text: JSON.parse(src('./gen/yeast-balloons/text.json')) });
    const bench = (edit) => { const { spec, text } = fixture(); if (edit) edit(spec, text); let I = null; const ps = [...check(spec, text, lib)]; if (!ps.some((p) => p.level === 'error')) ps.push(...replay(spec, text, lib, { inspect: (x) => { I = x; } })); return { ps, I }; };
    const errs = (ps) => ps.filter((p) => p.level === 'error').map((p) => p.msg).join('; ');
    {
      const steps = Array.from({ length: 301 }, (_, i) => W(i * 10));
      ok(steps.every((w, i) => !i || w > steps[i - 1]), 'balloon: more gas is always wider');
      for (const mL of [100, 450, 2000]) { const { r } = BS.shapeOf(12, mL); near(BS.volumeOf(12, r), mL, `balloon: the body drawn at ${mL} mL holds ${mL} mL`, 0.5); near(W(mL), 2 * r, 'balloon: and its width is that body\'s', 1e-9); }
      const V0 = BS.volumeOf(12, BS.BALLOONS[12].r0); near(W(V0 - 1e-6), W(V0 + 1e-6), 'balloon: no jump in width as the skin starts to stretch', 1e-3);
    }
    {
      const { ps, I } = bench();
      ok(!ps.length && I, `balloon: yeast-balloons replays with no problems (${ps.map((p) => p.msg).join('; ')})`);
      const glu = I.balloon('bGlu', I.end), lac = I.balloon('bLac', I.end), fit = I.acts.find((a) => a.id === 'fit_glu'), hour = I.acts.find((a) => a.id === 'hour');
      ok(W(glu.mL) > 2 * W(lac.mL) && lac.mL === 0, `balloon: glucose swells it, lactose leaves it flat (${glu.mL.toFixed(0)} mL, ${W(glu.mL).toFixed(1)} cm; ${lac.mL} mL, ${W(lac.mL).toFixed(1)} cm)`);
      const o = I.rx.occurrences().find((x) => x.key === 'ferment' && x.box === 'glu'), off = (t) => (t > o.on ? R.fermentGas(o.input(t), o.k(t)) : 0);
      near(glu.mL, off(I.end) - off(fit.t1), 'balloon: it holds fermentGas since it was fitted', 1e-6);
      ok(I.balloon('bGlu', fit.t1).mL === 0 && I.balloon('bGlu', (hour.t0 + hour.t1) / 2).mL < glu.mL, 'balloon: empty when fitted, filling as it waits');
      const mass = (t) => Object.entries(I.at(t, 'glu')).reduce((a, [k, v]) => a + S.grams(k, v), 0);
      near(mass(I.end) + glu.g, mass(fit.t1), 'balloon: a sealed bottle and balloon keep their mass', 5e-3); ok(glu.g > 0.1 && mass(I.end) < mass(fit.t1) - 0.1, 'balloon: which the liquid alone loses');
    }
    {
      const { ps, I } = bench((s, t) => { s.steps.push({ id: 'open', acts: [{ id: 'pull', verb: 'fit', args: { obj: 'bGlu', into: 'glu', off: true } }] }); s.phases[1].steps.push('open'); t.steps.open = { ...t.steps.cover, captions: { pull: 'Pull it off' } }; });
      ok(!errs(ps) && I.balloon('bGlu', I.end).mL === 0, `balloon: taken off, it is empty (${errs(ps)})`);
    }
    const two = (box, ...flows) => { const all = new Map([[box, {}]]); for (const f of flows) for (const [k, v] of Object.entries(f)) all.get(box)[k] = v; const rx = R.reactor({ boxes: [box], base: () => new Map([[box, { ...all.get(box) }]]), flows: [], temp: () => 22, real: (t) => t * REAL, clockAt: (r) => r / REAL }); return { rx, occ: rx.occurrences(), end: 3600 / REAL }; };
    {
      const f = two('b', { vinegar: 50, 'baking-soda': 2 }), z = f.occ.find((x) => x.key === 'fizz'), G = R.caught(f.occ, 'b', 0, f.end);
      near(G.g, z.rule.escapes(z.input(Math.min(f.end, z.stop)), z.k(Math.min(f.end, z.stop))), 'caught: fizz, every gram that escapes', 1e-9); near(G.mL, (G.g / 44.01) * 24200, 'caught: carbon dioxide at 24.2 mL a mmol', 0.5); ok(G.mL > 50, `caught: soda in vinegar fills it (${G.mL.toFixed(0)} mL)`);
      const c = two('b', { peroxide: 50, yeast: 1 }), G2 = R.caught(c.occ, 'b', 0, c.end);
      ok(G2.mL > 100, `caught: catalase's oxygen too (${G2.mL.toFixed(0)} mL)`); near(G2.mL, (G2.g / 32) * 24200, 'caught: oxygen at its own molar mass', 0.5);
      ok(R.caught(f.occ, 'other', 0, f.end).mL === 0 && R.caught(f.occ, 'b', f.end, f.end + 10).mL < 1, 'caught: only from its own container, and nothing once the gas is out');
      ok(Object.entries(R.RULES).every(([k, r]) => !r.escapes || R.GASES[r.gas]), 'caught: every rule that gives off gas says which');
    }
    const bad = (edit, re, msg) => { const { ps } = bench(edit); ok(says(ps, 'error', re), `balloon refuses: ${msg} (${errs(ps)})`); };
    const fitOf = (s, id) => actOf(s, id).args;
    bad((s) => { s.props[0] = { id: 'glu', prop: 'beaker50', contents: { 'glucose-0.5M': 40 } }; }, /a balloon does not go over 'glu' \(beaker50\)/, 'a beaker');
    bad((s) => { fitOf(s, 'fit_lac').obj = 'bGlu'; }, /'bGlu' is on 'glu' already/, 'one balloon on two bottles');
    bad((s) => { s.steps.push(s.steps.splice(0, 1)[0]); s.phases[0].steps = ['mix', 'cover', 'wait']; s.phases[1].steps.push('add'); }, /is closed \(balloon\) then/, 'yeast scooped into a bottle its balloon is on');
    { const { ps } = bench((s) => { s.props[0].contents = { 'lactose-0.5M': 100 }; }); ok(says(ps, 'warn', /no balloon on this bench swells/), 'balloon: warns when no balloon gets any gas'); }
  }

  /* the hand verbs (pipette, drops, mix, fit, label) on verbs-sampler, the fixture that runs all five */
  const sampler = () => ({ spec: JSON.parse(src('./gen/verbs-sampler/spec.json')), text: JSON.parse(src('./gen/verbs-sampler/text.json')) });
  {
    const { spec, text } = sampler(), ps = run(spec, text);
    ok(!ps.length, `hands: verbs-sampler replays with no problems (${ps.map((p) => p.msg).join('; ')})`);
    const B = ps.bench, liq = (t, id) => S.liquidML(B.at(t, id)), all = (t) => B.boxes.reduce((s, id) => s + liq(t, id), 0);
    const A = (id) => B.acts.find((a) => a.id === id);
    near(liq(0, 'buf') - liq(B.end, 'buf'), 1, 'hands: the pipette takes 1000 µL from the beaker, to the µL', 1e-9);
    near(liq(B.end, 't1') - liq(0, 't1'), 1.5, 'hands: the tube gains the pipette\'s 1 mL and ten 0.05 mL drops', 1e-9);
    near(all(B.end) - all(0), 0, 'hands: the ledger conserves what the pipette and the dropper bottle move', 1e-9);
    near((B.at(B.end, 't1')['extraction-buffer'] || 0), 1.5, 'hands: what arrives is the source\'s substance, buffer');
    ok(B.mixedAt('t1', A('plug').t0) === 0 && B.mixedAt('buf', B.end) === undefined, 'hands: a container a mix act works starts unmixed; one none works has no mixed state');
    ok(B.mixedAt('t1', A('invert').t0) > 0 && B.mixedAt('t1', A('invert').t0) < 0.01, 'hands: mixed is under way the instant the mix picks the tube up');
    near(B.mixedAt('t1', A('invert').t1), 1, 'hands: and fully mixed when the strokes end');
    ok(B.mixedAt('t1', A('invert').t0 - 1e-6) === 0, 'hands: scrubbed back before the mix, it is unmixed again');
    const ly = B.occurrences().find((o) => o.key === 'lysis' && o.box === 't1');
    ok(ly && Math.abs(ly.on - A('invert').t0) < 1e-6, `hands: lysis waits for the mixing, not the buffer's arrival (on ${ly && ly.on}, mix at ${A('invert').t0})`);
  }
  {   // buffer pipetted in after the mix unmixes the tube in proportion
    const { spec, text } = sampler();
    spec.steps.push({ id: 'more', acts: [{ id: 'unplug', verb: 'fit', args: { obj: 'stp', into: 't1', off: true } }, { id: 'pipMore', verb: 'pipette', args: { obj: 'pip', from: 'buf', into: 't1', uL: 1000 } }] });
    spec.phases[2].steps.push('more');
    text.steps.more = { title: 'More', hint: 'Click the <b>stopper</b>', detail: 'More buffer.', captions: { unplug: 'Unstopper.' } };
    const ps = run(spec, text), B = ps.bench, a = B.acts.find((x) => x.id === 'pipMore');
    ok(!ps.some((p) => p.level === 'error'), `hands: fit off, then pipette again (${ps.filter((p) => p.level === 'error').map((p) => p.msg).join('; ')})`);
    const L0 = S.liquidML(B.at(a.t0, 't1'));
    near(B.mixedAt('t1', B.end), L0 / (L0 + 1), 'hands: 1 mL arriving in a mixed tube leaves it mixed by the share already there', 1e-9);
    near(LG.unmixed(1, 5, 1, 1), 5 / 6, 'hands: unmixed(), 5 mL mixed and 1 mL in');
  }
  near(LG.dropsOf({ n: 10 }, 0.05).mL, 0.5, 'hands: ten 0.05 mL drops are 0.5 mL');
  ok(LG.dropsOf({ mL: 0.5 }, 0.05).n === 10 && LG.dropsOf({ mL: 0.01 }, 0.05).n === 1, 'hands: mL as drops, rounded, at least one');
  {   // refusals, each the message the model gets back
    const bad = (edit, re, msg) => { const { spec, text } = sampler(); edit(spec, text); ok(says(run(spec, text), 'error', re), `hands refuses: ${msg}`); };
    bad((s) => { actOf(s, 'pipBuf').args.uL = 5000; }, /P1000 sets 100 to 1000 µL, not 5000/, 'a volume past the pipette\'s range');
    bad((s) => { s.props.find((d) => d.id === 'pip').opts = { size: 'P20' }; actOf(s, 'pipBuf').args.uL = 50; }, /P20 sets 2 to 20 µL, not 50: give the micropipette opts \{ size: "P200" \}/, 'a P20 asked for 50 µL, pointed at the P200');
    bad((s) => { s.props.find((d) => d.id === 'buf').contents = { 'extraction-buffer': 0.5 }; }, /takes 1 mL from 'buf', which holds 0.5 mL/, 'a draw from a source that holds less');
    bad((s) => { actOf(s, 'pipBuf').args.uL = undefined; delete actOf(s, 'pipBuf').args.uL; }, /pipette needs uL/, 'a pipette with no volume');
    bad((s, t) => { s.props.push({ id: 'tp', prop: 'transferpipette' }); actOf(s, 'drip').args.obj = 'tp'; t.objects.tp = { name: 'Pipette' }; }, /draws before it drops: give from/, 'a transfer pipette with nothing to draw from');
    bad((s) => { delete actOf(s, 'drip').args.n; }, /drops needs n/, 'drops with no count or volume');
    bad((s) => { s.steps.splice(3, 1); s.phases[2].steps = ['mixIt']; }, /invert needs 't1' closed/, 'an invert of an open tube');
    bad((s) => { actOf(s, 'invert').args.how = 'stir'; }, /is shake, invert, swirl, flick/, 'a mix that is not one of the four');
    bad((s) => { s.props.find((d) => d.id === 'stp').opts = { number: 6 }; }, /stopper #6 fits no stock test tube \(14, 16, 18, 22 mm necks\): give it opts \{ number: 2 \}/, 'a #6 stopper, which no stock tube takes, pointed at one that does');
    bad((s) => { s.props.find((d) => d.id === 't1').opts = { od: 25 }; s.props.find((d) => d.id === 'stp').opts = { number: 6 }; }, /stopper #6 does not fit 't1' \(a \d+ mm neck\): give it opts \{ number: 4 \}/, 'a #6 stopper in a sized tube, pointed at the #4');
    bad((s) => { actOf(s, 'plug').args.off = true; }, /fit off: 't1' has no stopper on it/, 'taking off a stopper that is not there');
    bad((s) => { s.steps.push(s.steps.splice(1, 1)[0]); s.phases[1].steps = ['dropBuf']; s.phases[2].steps.push('addBuf'); }, /'t1' is closed \(stopper\) then: fit it off first/, 'a pipette into a stoppered tube');
    bad((s, t) => { s.props.push({ id: 'mt', prop: 'microtube' }); actOf(s, 'plug').args.into = 'mt'; }, /has its own cap/, 'a stopper into a capped microtube');
    bad((s) => { actOf(s, 'code').args.text = 'SAMPLE-ONE-A1'; }, /label needs text: 1 to 12 characters/, 'a label too long for the tape');
    bad((s) => { actOf(s, 'code').args.on = 'buf'; }, /'buf' \(beaker50\) cannot be the prop written on: it has no 'labels'/, 'a label on a prop with no tape');
    bad((s) => { s.props.push({ id: 'pj', prop: 'jar', contents: { water: 20 } }); }, /'jar' holds powder, not a liquid like water/, 'a liquid in a powder jar');
    bad((s) => { s.props.push({ id: 'pj', prop: 'jar' }); actOf(s, 'drip').args.from = 'pj'; }, /'pj' \(jar\) cannot be the container drawn from: it has no 'liquid'/, 'drops drawn from a powder jar');
  }
  {   // a label act's marker the bench lacks is supplied (schema.js withMarkers), as a weigh's boat is
    const { normalized, toSpec, MARKERS } = await import(modURL('./gen/schema.js'));
    const { spec, text } = sampler();
    spec.props = spec.props.filter((d) => d.id !== 'mk'); actOf(spec, 'code').args.obj = 'marker';
    text.objects.marker = text.objects.mk; delete text.objects.mk;
    const ps = run(spec, text);
    ok(!ps.some((p) => p.level === 'error'), `markers: a label naming an undeclared 'marker' checks and replays (${ps.filter((p) => p.level === 'error').map((p) => p.msg).join('; ')})`);
    ok(toSpec(spec).props.some((d) => d.id === 'marker' && d.prop === 'marker'), 'markers: runLab\'s spec gets the marker');
    const bare = sampler(); delete actOf(bare.spec, 'code').args.obj;
    ok(actOf(normalized(bare.spec), 'code').args.obj === 'mk' && normalized(bare.spec).props.length === bare.spec.props.length, 'markers: a label naming no marker takes the bench\'s own');
    bare.spec.props = bare.spec.props.filter((d) => d.id !== 'mk');
    const n2 = normalized(bare.spec);
    ok(actOf(n2, 'code').args.obj === 'marker' && n2.props.some((d) => d.id === 'marker'), 'markers: and with none on the bench, one is added');
    const marks = Object.keys(lib.props).filter((k) => lib.props[k].caps.includes('marks'));
    ok(marks.join() === MARKERS.join(), `markers: schema.js MARKERS are the catalog's props that mark (${marks})`);
  }
  {   // drops past a transfer pipette's bulb are drawn in trips (ledger.js expand)
    const ex = LG.expand({ heaped: () => 0, home: () => [0, 0, 0], bulb: () => ({ capacity: 3 }), key: 'id' });
    const xs = ex([{ id: 'd', verb: 'drops', obj: 'tp', from: 'b', into: 't', mL: 7, after: 'x' }]);
    ok(xs.map((a) => a.mL).join() === '3,3,1' && xs.every((a) => a.part.of === 'd' && a.from === 'b') && xs[0].after === 'x' && xs[1].after == null, `trips: 7 mL through a 3 mL bulb is three draws, the first keeping its timing (${xs.map((a) => a.mL)})`);
    ok(ex([{ id: 'e', verb: 'drops', obj: 'tp', from: 'b', into: 't', mL: 2 }]).length === 1, 'trips: a draw the bulb holds stays one act');
    const { spec, text } = sampler();
    spec.props.push({ id: 'tp', prop: 'transferpipette' }); text.objects.tp = { name: 'Pipette' };
    Object.assign(actOf(spec, 'drip').args, { obj: 'tp', from: 'buf', mL: 5 }); delete actOf(spec, 'drip').args.n; delete actOf(spec, 'drip').args.substance;
    const ps = run(spec, text);
    ok(!ps.some((p) => p.level === 'error'), `trips: 5 mL through a 3.5 mL transfer pipette checks and replays (${ps.filter((p) => p.level === 'error').map((p) => p.msg).join('; ')})`);
    if (ps.bench) {
      ok(ps.bench.acts.filter((a) => a.part?.of === 'drip').length === 2, 'trips: replayed as two draws');
      near(S.liquidML(ps.bench.at(0, 'buf')) - S.liquidML(ps.bench.at(ps.bench.end, 'buf')), 6, 'trips: the beaker gives the 5 mL and the pipette\'s 1 mL', 1e-9);
    }
    actOf(spec, 'drip').args.mL = 30;
    ok(says(check(spec, text, lib), 'error', /draws 30 mL, 9 bulbfuls of 'tp' \(3\.5 mL each\): pour it, or draw at most 21 mL/), 'trips: past six draws is refused, with the most it may draw');
  }
  {   // a declared substance or rule id takes _ or -, the same id either way (schema.js canonIds)
    const { normalized, toSpec } = await import(modURL('./gen/schema.js'));
    const fizz = slime;
    { const f = fizz().spec; ok(normalized(f) === f, 'ids: a spec already in canonical form comes back as it was'); }
    const { spec, text } = fizz();
    spec.substances[0].id = 'white_glue'; spec.props.find((d) => d.id === 'vin').contents = { 'white_glue': 30 };
    spec.rules[0].id = 'set-up'; spec.rules[0].when = ['white-glue', 'borax'];
    let I = null;
    const ps = [...check(spec, text, lib), ...replay(spec, text, lib, { inspect: (x) => { I = x; } })];
    ok(!ps.some((p) => p.level === 'error'), `ids: white_glue and set-up check and replay (${ps.filter((p) => p.level === 'error').map((p) => p.msg).join('; ')})`);
    ok(I && I.rx.occurrences().some((o) => o.key === 'set_up' && o.box === 'vin'), 'ids: the rule runs, keyed set_up, where white-glue is');
    const T2 = toSpec(spec);
    ok(T2.substances[0].id === 'white-glue' && T2.props.find((d) => d.id === 'vin').contents['white-glue'] === 30 && T2.rules[0].id === 'set_up', 'ids: runLab\'s spec has one spelling of each');
    const dup = fizz(); dup.spec.substances.push({ ...dup.spec.substances[1], id: 'slime-2' }, { ...dup.spec.substances[0], id: 'my_acid' }, { ...dup.spec.substances[0], id: 'my-acid' });
    ok(says(check(dup.spec, dup.text, lib), 'error', /id 'my-acid' is declared twice/), 'ids: my_acid and my-acid are one substance, declared twice');
    const dr = fizz(); dr.spec.rules.push({ ...dr.spec.rules[0], id: 'fizz_2' }, { ...dr.spec.rules[0], id: 'fizz-2' });
    ok(says(check(dr.spec, dr.text, lib), 'error', /rule id 'fizz_2' is used twice/), 'ids: fizz_2 and fizz-2 are one rule, used twice');
  }
  {   // swirling needs no closure, and lysis with nothing mixing it warns
    const { spec, text } = sampler();
    actOf(spec, 'invert').args.how = 'swirl'; spec.steps.splice(3, 1); spec.phases[2].steps = ['mixIt'];
    ok(!run(spec, text).some((p) => p.level === 'error'), 'hands: a swirl needs no stopper');
    const t2 = sampler();
    t2.spec.steps[4].acts = [{ id: 'lyse', verb: 'lapse', args: { obj: 't1', secs: 60 } }];
    t2.text.steps.mixIt.captions = { lyse: 'Wait.' };
    ok(says(run(t2.spec, t2.text), 'warn', /lysis runs in 't1'.*which nothing mixes/), 'hands: lysis where no mix act works the tube warns');
  }
  /* the food tests in replay: lab/gen/food-tests, each test on a positive and a negative, and saliva
     on starch sampled into iodine each minute */
  {
    const food = () => ({ spec: JSON.parse(src('./gen/food-tests/spec.json')), text: JSON.parse(src('./gen/food-tests/text.json')) });
    const { spec, text } = food();
    let I = null;
    const ps = [...check(spec, text, lib), ...replay(spec, text, lib, { inspect: (x) => { I = x; } })];
    ok(!ps.length, `food replay: the food-tests fixture checks clean (${ps.map((p) => p.msg).join('; ')})`);
    const ran = (key, box) => I.rx.occurrences().some((o) => o.key === key && o.box === box);
    ok(ran('iodine', 'iS') && !ran('iodine', 'iW'), 'food replay: iodine turns on the starch, not the water');
    ok(ran('biuret', 'bE') && !ran('biuret', 'bW'), 'food replay: biuret turns on the egg white, not the water');
    ok(ran('benedicts', 'nG') && !ran('benedicts', 'nS') && !ran('benedicts', 'nW'), 'food replay: Benedict\'s turns on glucose, not on starch or water');
    ok(ran('sudan', 'sO') && ran('sudan', 'sM') && !ran('sudan', 'sW'), 'food replay: Sudan III stains the oil and the milk, not the water');
    ok(I.temp('nG', I.acts.find((a) => a.id === 'boil').t1) > 90, 'food replay: the Benedict\'s tubes stood in the boiling bath (the rack in it)');
    const complexed = [0, 1, 2, 3, 4].map((i) => I.at(I.end, `w${i}`)['starch-iodine'] || 0);
    ok(complexed.every((v, i) => i === 0 || v < complexed[i - 1]) && complexed[4] < 0.1 * complexed[0], `food replay: each later sample has less starch for the iodine (${complexed.map((v) => v.toFixed(4)).join(', ')} mL complexed)`);
    ok(!I.rx.occurrences().some((o) => o.key === 'amylase' && /^w/.test(o.box)), 'food replay: amylase stops in the iodine, so each sample keeps its colour');
    const nD = I.at(I.end, 'nD');
    ok(ran('benedicts', 'nD') && (nD['benedicts-red'] || 0) + (nD['benedicts-reduced'] || 0) > 1.5, 'food replay: the digest, once starch, turns Benedict\'s');
    // a Benedict's test never heated, or heated too briefly
    {
      const t = food();
      t.spec.steps = t.spec.steps.filter((s) => !['benHeat', 'benOut'].includes(s.id));
      t.spec.phases[0].steps = t.spec.phases[0].steps.filter((id) => !['benHeat', 'benOut'].includes(id));
      t.spec.steps.find((s) => s.id === 'sugar').acts = t.spec.steps.find((s) => s.id === 'sugar').acts.filter((a) => !/mvD|boilD|outD/.test(a.id));
      for (const k of ['benHeat', 'benOut']) delete t.text.steps[k];
      delete t.text.steps.sugar.captions.mvD;
      ok(says(run(t.spec, t.text), 'warn', /Benedict's test in 'nG'.*never heated/), 'validator: a Benedict\'s test never heated stays blue, and says so');
    }
    {
      const t = food();
      t.spec.steps.find((s) => s.id === 'benHeat').acts.find((a) => a.id === 'boil').args.secs = 60;
      ok(says(run(t.spec, t.text), 'warn', /Benedict's test in 'nG'.*heated too briefly/), 'validator: a Benedict\'s test heated a minute is too brief');
    }
    {
      const t = food();
      delete t.spec.props.find((p) => p.id === 'ben').contents;
      ok(says(run(t.spec, t.text), 'warn', /Benedict's reagent bottle starts empty/), 'validator: a reagent bottle with no contents pours nothing');
    }
  }
  /* every verb has all its pieces. The bench's half needs THREE, so its files are loaded with a stand-in
     for it: the entries are read, nothing is built */
  {
    const code = new Map();
    const collect = (u) => { if (code.has(u)) return; const s = readFileSync(new URL(u), 'utf8'); code.set(u, s); for (const m of s.matchAll(/from\s+'(\.{1,2}\/[^']+)'/g)) collect(new URL(m[1], u).href); };
    collect(new URL('./acts/index.js', import.meta.url).href);
    const names = new Set([...code.values()].flatMap((s) => [...s.matchAll(/THREE\.(\w+)/g)].map((m) => m[1])));
    const three = url([...names].map((k) => `export const ${k} = class { constructor() { return new Proxy(this, { get: (o, p) => p in o ? o[p] : () => this }); } };`).join('\n'));
    const made = new Map();
    const benchURL = (u) => { if (!made.has(u)) made.set(u, url(code.get(u).replace(/(from\s+)'(\.{1,2}\/[^']+|three)'/g, (m, f, r) => f + JSON.stringify(r === 'three' ? three : benchURL(new URL(r, u).href))))); return made.get(u); };
    globalThis.location ??= { search: '' };   // core/tween.js reads the page's address
    const { ACTS } = await import(benchURL(new URL('./acts/index.js', import.meta.url).href));
    const { CHECKS } = await import(modURL('./acts/checks.js'));
    const Verbs = await import(benchURL(new URL('./verbs.js', import.meta.url).href));
    const sheet = new Set([...src('./verb-sheet.js').split('export const ROWS = {')[1].split('\n};')[0].matchAll(/^  (\w+): \[/gm)].map((m) => m[1]));
    const snap = src('../tools/snapshot.js').match(/VERB_LABS = \[(.*?)\]/)[1].match(/[\w/-]+/g);   // the labs that between them run every verb
    const ran = new Set(snap.flatMap((l) => (l.startsWith('gen/') ? JSON.parse(src(`./${l}/spec.json`)).steps.flatMap((s) => s.acts.map((a) => a.verb)) : [...src(`./${l}/lab-spec.js`).matchAll(/verb: '(\w+)'/g)].map((m) => m[1]))));
    const all = Object.keys(ACTS);
    for (const v of all) {
      ok(typeof Verbs[v] === 'function', `verb ${v}: its motion, in verbs.js`);
      ok(typeof ACTS[v].build === 'function', `verb ${v}: build, in acts/`);
      ok(typeof ACTS[v].caption === 'function', `verb ${v}: a default caption, in acts/`);
      ok(sheet.has(v), `verb ${v}: rows on the verb sheet (verb-sheet.js)`);
    }
    for (const v of [...all, 'weigh']) {   // weigh is written out as other acts, so it has no bench half
      const I = CHECKS[v]?.info;
      ok(I && I.does && I.roles && I.opts, `verb ${v}: info, in acts/*.check.js`);
      ok(ran.has(v), `verb ${v}: an act in one of snapshot.js's VERB_LABS`);
      ok(JSON.stringify(lib.verbs[v]?.roles) === JSON.stringify(I?.roles) && JSON.stringify(lib.verbs[v]?.opts) === JSON.stringify(I?.opts), `verb ${v}: library.json is current (node tools/lab-reference.js)`);
      ok(CHECKS[v]?.check || UNCHECKED.includes(v), `verb ${v}: a check, in acts/*.check.js, or a place in UNCHECKED`);
    }
    ok(Object.keys(CHECKS).every((v) => v === 'weigh' || ACTS[v]), 'verbs: every check has its bench half');
    ok(Object.keys(CHECKS).length === all.length + 1, 'verbs: as many checks as verbs');
  }
}

/* eggs: lab/eggs.js and the shell and swell rules, through the reactor, an egg moved from bath to bath.
   The numbers held to are the egg lab's (lab/egg/main.js). */
{
  const HR = 3600, g = (c) => Object.entries(c).reduce((a, [k, v]) => a + S.grams(k, v), 0);
  /* baths: [{ h, c }], each its own container, the eggs in each in turn; flows as the reactor takes them */
  const soak = (baths, { ids = ['egg'], flows = [] } = {}) => {
    let t = 0;
    const boxes = baths.map((_, i) => `b${i}`), stays = baths.flatMap((b, i) => { const t0 = t; t += b.h * HR; return ids.map((id) => ({ id, box: `b${i}`, t0, t1: t })); });
    const base = (at) => { const C = new Map(baths.map((b, i) => [`b${i}`, { ...b.c }])); for (const f of flows) if (at > f.start) for (const [k, v] of Object.entries(f.moves)) { if (f.from) C.get(f.from)[k] = (C.get(f.from)[k] || 0) - v; if (f.into) C.get(f.into)[k] = (C.get(f.into)[k] || 0) + v; } return C; };
    const rx = R.reactor({ boxes, base, flows, stays: () => stays, moments: (b) => stays.filter((s) => s.box === b).map((s) => s.t0),
      held: (b, at) => ids.filter((id) => stays.some((s) => s.id === id && s.box === b && s.t0 <= at && at < s.t1)).map((id) => ({ id, egg: true })) });
    return { rx, egg: (h, id = ids[0]) => rx.egg(id, h * HR - 1), at: (h, i = 0) => rx.contentsAt(h * HR - 1).get(`b${i}`), occ: (k, i = 0) => rx.occurrences().find((o) => o.key === k && o.box === `b${i}`) };
  };
  const E = G.eggOf('egg'), V = { vinegar: 250 };
  for (const id of ['a', 'egg1', 'egg_w', null]) { const e = G.eggOf(id); ok(e.mass >= 51 && e.mass <= 65 && G.eggOf(id) === e, `egg ${id}: a large hen's egg, the same each time (${e.mass.toFixed(1)} g)`); }
  ok(G.eggOf('egg1').mass !== G.eggOf('egg2').mass, 'egg: two eggs differ');

  const v = soak([{ h: 72, c: V }]);
  ok(v.occ('shell') && v.occ('fizz'), 'shell: an egg in vinegar loses shell and gives off gas');
  ok([5, 10, 20, 40].every((h, i, a) => !i || v.egg(h).shell < v.egg(a[i - 1]).shell) && v.egg(10).shell > 0.3 && v.egg(10).shell < 0.7 && v.egg(48).shell === 0, `shell: about half gone in 10 h, all in 48 h (${v.egg(10).shell.toFixed(2)} left at 10 h)`);
  ok(1 - v.egg(5).shell > v.egg(20).shell - v.egg(25).shell, 'shell: fastest at first');
  near(v.egg(48).mass / E.body, 1.3, 'swell: the shell-less egg is about 30% heavier after two days in vinegar', 0.06);
  { const c = v.at(30), f = v.occ('fizz'), gone = E.shell * (1 - v.egg(30).shell);
    near(g(c) + f.rule.escapes(f.input(30 * HR - 1), 1) - g(V), gone, 'shell: what the egg loses is in the liquid or gone as gas', 1e-6);
    ok(c['calcium-bicarbonate'] > 30 && c['co2-off'] > 20 && S.readPH(c) > S.readPH(V) + 1, `shell: calcium in the vinegar, its pH up to ${S.readPH(c).toFixed(1)}`); }
  ok(soak([{ h: 72, c: { vinegar: 150 } }]).egg(72).shell < 0.02, 'shell: 150 mL of vinegar is enough for one egg');
  { const three = soak([{ h: 96, c: { vinegar: 150 } }], { ids: ['a', 'b', 'c'] }), left = ['a', 'b', 'c'].map((id) => three.egg(96, id).shell);
    ok(left.every((s) => s > 0.4 && s < 0.7), `shell: three eggs share its acid, and it runs out (${left.map((s) => s.toFixed(2)).join(', ')} left)`);
    ok(three.occ('shell').k(96 * HR - 1) > 0.97, 'shell: done once the acid is spent, shell or no'); }

  const w = soak([{ h: 72, c: { water: 250 } }]);
  ok(!w.occ('shell') && !w.occ('swell') && w.egg(72).mass === E.mass, 'shell: water leaves a whole egg as it was');
  ok(!soak([{ h: 72, c: { 'corn-syrup': 250 } }]).occ('swell'), 'swell: nor does syrup shrink an egg with its shell on');
  S.declare([{ id: 'test-cola', name: 'cola', phase: 'liquid', color: '#2c1509', density: 1.04, pH: 2.5 }]);
  const cola = soak([{ h: 72, c: { 'test-cola': 150 } }]).egg(72).shell;
  ok(cola > 0.7 && cola < 0.97, `shell: a cola takes only some, though its pH is as low (${cola.toFixed(2)} left)`);
  S.declare([]);

  const after = (c) => { const s = soak([{ h: 48, c: V }, { h: 24, c }]); return { r: s.egg(72).mass / s.egg(48).mass, s, z: s.egg(72) }; };
  const W = after({ water: 250 }), N = after({ 'nacl-0.15M': 250 }), C = after({ 'corn-syrup': 250 });
  near(W.r, 1.12, 'swell: a day in water', 0.04); near(N.r, 0.985, 'swell: a day in saline', 0.025); near(C.r, 0.6, 'swell: a day in corn syrup', 0.06);
  ok(W.z.slack < -0.05 && C.z.slack > 0.3 && Math.abs(N.z.slack) < 0.05, 'swell: taut in water, slack in syrup, neither in saline');
  ok(W.s.occ('swell').on > 0 && W.s.occ('swell').on < 6 * HR, 'swell: starts once the shell is thin, within the wait, with no act to start it');
  near(W.s.egg(48).mass, W.s.rx.egg('egg', 48 * HR).mass, 'swell: moving an egg does not change it', 0.05);
  { const fresh = soak([{ h: 24, c: { vinegar: 100 } }, { h: 48, c: { vinegar: 100 } }]); ok(fresh.egg(24).shell > 0.2 && fresh.egg(72).shell === 0, 'shell: fresh vinegar finishes what spent vinegar left'); }
  { // half the used vinegar poured away mid-soak
    const c0 = v.at(20), moves = Object.fromEntries(Object.entries(c0).filter(([, x]) => x > 0).map(([k, x]) => [k, x / 2]));
    const P = soak([{ h: 72, c: V }, { h: 1, c: {} }], { flows: [{ from: 'b0', into: 'b1', moves, start: 20 * HR, end: 20 * HR }] });
    near(P.at(20.01)['calcium-bicarbonate'], c0['calcium-bicarbonate'] / 2, 'shell: poured off, half its calcium goes', 0.1);
    for (const h of [21, 30, 72]) ok(Object.values(P.at(h)).every((x) => x > -1e-6), `shell: no amount goes negative after a pour (${h} h)`);
    ok(P.egg(30).shell > v.egg(30).shell, 'shell: the half left has less acid, and works slower'); }
  { // the same beaker emptied of its vinegar and refilled with water: as good as a new one
    const c0 = v.at(48), all = Object.fromEntries(Object.entries(c0).filter(([, x]) => x > 0)), at = 48 * HR;
    const P = soak([{ h: 72, c: V }, { h: 1, c: {} }], { flows: [{ from: 'b0', into: 'b1', moves: all, start: at, end: at }, { from: null, into: 'b0', moves: { water: 250 }, start: at + 1, end: at + 1 }] });
    near(P.egg(72).mass, W.z.mass, 'swell: a beaker used for vinegar, emptied and refilled with water', 0.3); near(P.at(72)['calcium-bicarbonate'], 0, 'shell: and nothing left of the acid', 0.05); }
  ok(W.s.rx.untilDone('b1', 60 * HR).since === 12 * HR, 'swell: a wait counts from when the egg went in');
  { const d = v.rx.untilDone('b0', 0).left / HR; ok(d > 36 && d < 72, `shell: a wait with no length stands for ${d.toFixed(0)} h in vinegar`);
    const e = W.s.rx.untilDone('b1', 48 * HR).left / HR; ok(e > 12 && e < 36, `swell: and ${e.toFixed(0)} h in water after it`); }

  const st = B.shelled({}).state;
  ok(st.shell === 1 && st.water === 1 && st.slack === 0 && Math.abs(st.mass - 57.5) < 1e-9, 'shelled: built whole, at the average mass');
}

/* ---------- curds, jelly, membranes, spins, stains: lab/rules.js ----------
   What each makes weighs what it used; the experiment table (lab/experiments.js) holds the rest. */
{
  const g = (c) => Object.entries(c).reduce((a, [k, v]) => a + Math.sign(v) * S.grams(k, Math.abs(v)), 0), even = (d, what) => near(g(d), 0, `${what}: weighs what it used`, 1e-3);
  const acid = { milk: 30, vinegar: 4 };
  even(R.clotted(acid, 1), 'curdle'); ok(R.curdles(acid) > 0.5 && R.curdles({ milk: 30 }) === 0, 'curdle: vinegar turns milk, and milk alone keeps');
  even(R.setWhite({ 'egg-white': 10 }, 1), 'cook'); ok(R.unfolds({ 'egg-white': 10, 'ethanol-95': 10 }) > R.unfolds({ 'egg-white': 10 }), 'denature: alcohol sets egg white');
  even(R.gelatinised({ water: 50, starch: 2 }, 1), 'gelatinise');
  even(R.emulsified({ water: 25, 'vegetable-oil': 5, 'dish-soap': 3 }, 1), 'emulsify');

  const bag = { 'glucose-1.66M': 7.5, 'starch-solution': 7.5 }, [a, b] = R.dialysed(bag, { water: 200, lugol: 4 }, 60);
  near(g(a) + g(b), 0, 'dialysis: what leaves one side is on the other', 2e-3);
  ok(a['glucose-out'] > 0 && b.lugol < 0 && !Object.keys(b).some((k) => /starch/.test(k) && b[k] > 0), 'dialysis: glucose out, iodine in, starch held');

  const slow = R.spunDown({ 'liver-homogenate': 10 }, 600 * 600), fast = R.spunDown({ 'homogenate-spun': 9 }, 10000 * 1200);
  even(slow, 'sediment'); even(fast, 'sediment, the second spin');
  ok(slow['nuclei-pellet'] > 5 * slow['organelle-pellet'] && fast['organelle-pellet'] > 0 && !fast['nuclei-pellet'], 'sediment: nuclei in the slow spin, organelles in the fast one');
  ok(S.stuck('nuclei-pellet') && S.stuck('gelatin-set') && !S.stuck('cytosol'), 'a pellet and a set gel stay when the liquid is poured');

  const done = { crystal: 1, fixed: 1, washed: 1 };
  ok(R.violetLeft(true, done) === 1 && R.violetLeft(false, done) === 0 && R.violetLeft(true, { ...done, fixed: 0 }) === 0, 'gram: violet stays only in a thick wall, and only once iodine fixes it');

  const soak = (size, secs, from = 0) => R.RULES.diffuse.state(1, { box: { contents: { vinegar: 200 } }, prop: { agar: { size } }, self: { cleared: from }, secs }).held.cleared;
  near(soak(2, 300), soak(3, 300), 'diffuse: as deep in a small cube as in a big one', 1e-9);
  near(soak(3, 300, soak(3, 300)), soak(3, 600), 'diffuse: two soaks go as deep as one of the same length', 1e-9);
}

console.log(fails ? `${fails} of ${n} failed` : `all ${n} passed`);
process.exit(fails ? 1 : 0);
