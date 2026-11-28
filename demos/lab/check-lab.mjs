#!/usr/bin/env node
/* check-lab.mjs: lab/substances.js, lab/rules.js and the behaviours in lab/props/behaviours.js,
 * asserted with no browser. Every reaction rule ships with its assertions here, run through
 * rules.js reactor() on a toy bench, the same code spec.js runs.
 *
 *   node lab/check-lab.mjs          exit 1 on any failure */
import { readFileSync } from 'node:fs';

const src = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');
const url = (code) => 'data:text/javascript,' + encodeURIComponent(code);
const subsURL = url(src('./substances.js'));
const S = await import(subsURL);
const R = await import(url(src('./rules.js').replace("'./substances.js'", JSON.stringify(subsURL))));
const B = await import(url(src('./props/behaviours.js').replace("'../substances.js'", JSON.stringify(subsURL))));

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
const tube = { juice: 6, buffer: 14, dna: 5, isopropanol: 17 };
const L = S.layers(tube);
ok(L.length === 2 && L[0].blend === 'aqueous' && L[1].blend === 'alcohol', 'isopropanol floats on the aqueous filtrate');
ok(L[0].subs.dna === 5, 'a solute rides in its blend\'s layer');
near(S.liquidML({ juice: 64, buffer: 162, pulp: 12, dna: 300 }), 226, 'a level counts liquids, not solids or solutes');
const J = S.linear(S.SUBSTANCES.juice.color), hexJ = S.toHex(J);
ok(S.layerColor({ juice: 10 }) === hexJ, 'pure juice at depth 1 is its own colour');
const dil = S.linear(S.layerColor({ juice: 64, buffer: 162 })), deep = S.linear(S.layerColor({ juice: 64, buffer: 162 }, { depth: 2 }));
ok(dil.every((c, i) => c >= J[i] - 1e-3), 'diluting juice in clear buffer lightens it');
ok(deep.every((c, i) => c <= dil[i] + 1e-3), 'a deeper vessel reads darker');
ok(S.layerColor({ buffer: 10 }, { clear: 0x123456 }) === 0x123456, 'a clear liquid shows the vessel\'s clear colour');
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
const lysisBag = (more = {}) => bench({ init: { bag: { pulp: 12, juice: 64 } }, flows: [{ into: 'bag', moves: { buffer: 162 }, start: 0 }], ...more });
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
ok(!bench({ init: { bag: { juice: 64 } }, flows: [{ into: 'bag', moves: { buffer: 162 }, start: 0 }] }).occ('lysis', 'bag'), 'lysis: no cells, nothing to free');
{   // poured out at clock 2 (20 real s): what had lysed leaves with it, and nothing goes negative
  const { at } = lysisBag({ init: { bag: { pulp: 12, juice: 64 }, cup: {} }, flows: [{ into: 'bag', moves: { buffer: 162 }, start: 0, end: 1e-3 }] });
  const mid = at(2 + 1e-6, 'bag');   // a flow takes its mix just past its start, as spec.js's do
  const B2 = bench({ init: { bag: { pulp: 12, juice: 64 }, cup: {} }, flows: [{ into: 'bag', moves: { buffer: 162 }, start: 0, end: 1e-3 }, { from: 'bag', into: 'cup', moves: mid, start: 2, end: 2.5 }] });
  const after = B2.at(20, 'bag'), cup = B2.at(20, 'cup');
  ok(Object.values(after).every((v) => Math.abs(v) < 1e-3), 'lysis: a bag poured out holds nothing after (to the instant its mix is taken) ' + JSON.stringify(after));
  ok(B2.at(2.5, 'cup').debris >= mid.debris - 1e-6, 'lysis: the cup gets what had lysed when it was poured');
  near(cup.debris + (cup.pulp || 0), 12, 'lysis: and goes on in the cup, conserving the solid');
}

/* rule: precipitate. Alcohol layered on salty DNA at clock 1 */
const tube0 = { juice: 6, buffer: 14, dna: 5 };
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
ok(!R.precipitates({ juice: 20, dna: 5, isopropanol: 17 }), 'precipitate: no salt to shield the backbone');
ok(!R.precipitates({ juice: 6, buffer: 14, isopropanol: 17 }), 'precipitate: no dissolved DNA');
{   // pulp, buffer and alcohol together: precipitation waits for lysis to finish
  const { occ } = bench({ init: { tube: { pulp: 1, juice: 6, buffer: 14, isopropanol: 17 } } });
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
  const { occ } = bench({ init: { bag: {} }, flows: [{ into: 'bag', moves: { buffer: 162 }, start: 0, end: 1 }], triggers: { bag: [['squish', 5, 6]] } });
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
  near(at(o.on + T(secs), 'tube').dpip, 0, 'dpip: all reduced at its secs', 1e-6);
  near(at(o.on + T(secs), 'tube')['dpip-reduced'], 5, 'dpip: conserves the dye: blue becomes colourless');
  ok(blueness(at(o.on + T(secs), 'tube')) < blueness(at(0, 'tube')) - 0.1, 'dpip: the tube turns from blue toward the chloroplasts\' green');
  ok(secs >= 300, 'dpip: real minutes, not seconds');
}
ok(!dpipTube('chloroplasts-boiled', true).occ('dpip', 'tube'), 'dpip: boiled chloroplasts pass no electrons, it stays blue');
ok(!dpipTube('chloroplasts', false).occ('dpip', 'tube'), 'dpip: in the dark, it stays blue');
near(dpipTube('chloroplasts', false).at(100, 'tube').dpip, 5, 'dpip: in the dark, nothing reduced');
ok(!bench({ init: { tube: { dpip: 5, water: 1 } }, cond: { lit: true } }).occ('dpip', 'tube'), 'dpip: no chloroplasts, no electrons');

/* the table is the code: spec.js names no rule, and a rule added to RULES runs through it */
const specCode = src('./spec.js').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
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

console.log(fails ? `${fails} of ${n} failed` : `all ${n} passed`);
process.exit(fails ? 1 : 0);
