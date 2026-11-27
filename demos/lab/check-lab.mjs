#!/usr/bin/env node
/* check-lab.mjs: lab/substances.js, lab/rules.js and the behaviours in lab/props/behaviours.js,
 * asserted with no browser. Every reaction rule ships with its assertions here.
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

/* rule: mash */
const [l0, l1] = R.mashCurve('liquid'), [s0, s1] = R.mashCurve('solid');
near(R.mashed([l0, l1], 0), 0, 'mash: nothing before squeezing');
near(R.mashed([l0, l1], 1), 1, 'mash: all the juice out by the end');
near(R.mashed([s0, s1], 1), 1, 'mash: all the pulp by the end');
ok(R.mashed([l0, l1], 0.3) === 0, 'mash: juice waits for the flesh to split');
ok(R.MASH.gone[1] === 1 && R.mashed(R.MASH.gone, 1) === 1, 'mash: the berry is gone when the squeezing ends');

/* rule: lysis */
const bag = { pulp: 12, juice: 64, buffer: 162 };
ok(R.lyses(bag), 'lysis: pulp, detergent and salt');
ok(!R.lyses({ pulp: 12, juice: 64 }), 'lysis: no detergent, no lysis');
ok(!R.lyses({ juice: 64, buffer: 162 }), 'lysis: no cells, nothing to free');
const half = R.lysed(bag, R.RULES.lysis.secs / 2), done = R.lysed(bag, 1e4);
near(half.pulp, -6, 'lysis: half the pulp lysed at half time');
near(done.pulp + done.debris, 0, 'lysis conserves the solid: pulp becomes debris');
near(done.dna, 12 * S.SUBSTANCES.pulp.dna, 'lysis frees all the pulp\'s DNA');
ok(Object.keys(R.lysed(bag, 0)).every((k) => R.lysed(bag, 0)[k] === 0), 'lysis: nothing at the moment they meet');

/* rule: precipitate */
ok(R.precipitates(tube), 'precipitate: DNA and salt under alcohol');
ok(!R.precipitates({ juice: 6, buffer: 14, dna: 5 }), 'precipitate: no alcohol, nothing comes out');
ok(!R.precipitates({ juice: 20, dna: 5, isopropanol: 17 }), 'precipitate: no salt to shield the backbone');
ok(!R.precipitates({ juice: 6, buffer: 14, isopropanol: 17 }), 'precipitate: no dissolved DNA');
near(R.precipitated(0), 0, 'precipitate: none at contact');
near(R.precipitated(150), 0.5, 'precipitate: half at 2.5 min');
near(R.precipitated(300), 1, 'precipitate: done in five minutes');
near(R.precipitated(900), 1, 'precipitate: never more than there was');

/* rule: lather */
near(R.foam(10, []), 0, 'lather: no agitation, no foam');
near(R.foam(10, [[0, 10]]), 1, 'lather: agitated long enough, a full head');
ok(R.foam(R.RULES.lather.lag * 0.9, [[0, 100]]) === 0, 'lather: a head takes a moment');
const { lag, rise, linger, collapse } = R.RULES.lather;
near(R.foam(lag + rise + linger * 0.9, [[0, lag + rise]]), 1, 'lather: it lingers');
near(R.foam(lag + rise + linger + collapse + 0.1, [[0, lag + rise]]), 0, 'lather: then collapses');
near(R.foam(lag + rise + 3, [[0, lag + rise], [lag + rise + 0.2, lag + rise + 3]]), 1, 'lather: more agitation keeps it up');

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
