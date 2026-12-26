#!/usr/bin/env node
/* =====================================================================
 *  bad-acts.js: acts the bench must refuse, and what it says. snapshot.js
 *  covers acts that work; this covers the checks in lab/acts/ and spec.js.
 *  Each case is a small generated lab built by spec.js buildBench, past
 *  gen/schema.js's checks, which would catch most of them first.
 *
 *  Run:  node tools/bad-acts.js [--port 8817]            print each case and its error
 *        node tools/bad-acts.js --base 8871 [--port 8817]   compare with another tree's server
 *
 *  Exits 1 when a case is not refused, or its words differ from --base's.
 *  Needs the network (three.js from a CDN), so an agent runs it with the
 *  Bash sandbox off.
 * ===================================================================== */
const { launch } = require('./shot.js');

const arg = (k, d) => { const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]; };
const port = arg('--port', 8817), base = arg('--base', null);

const rack = { id: 'rack', prop: 'rack' };
const cup = { id: 'cup', prop: 'beaker50', contents: { water: 30 } }, dry = { id: 'dry', prop: 'beaker50' };
const tube = { id: 't', prop: 'tube', seat: 'rack.hole0', contents: { water: 5 } };
const stp = { id: 'stp', prop: 'stopper' }, plug = { verb: 'fit', args: { obj: 'stp', into: 't' } };
const mp = { id: 'mp', prop: 'micropipette' }, pip = { id: 'pip', prop: 'pipette' }, pen = { id: 'pen', prop: 'marker' };
const act = (verb, args) => ({ verb, args });

/* [name, props, acts]: the last act is the bad one. */
const CASES = [
  ['pipette: no amount', [cup, dry, mp], [act('pipette', { obj: 'mp', from: 'cup', into: 'dry' })]],
  ['pipette: over its range', [cup, dry, mp], [act('pipette', { obj: 'mp', from: 'cup', into: 'dry', uL: 5000 })]],
  ['pipette: under its range', [cup, dry, mp], [act('pipette', { obj: 'mp', from: 'cup', into: 'dry', uL: 0.01 })]],
  ['pipette: from no liquid', [rack, dry, mp], [act('pipette', { obj: 'mp', from: 'rack', into: 'dry', uL: 10 })]],
  ['pipette: from an empty beaker', [cup, dry, mp], [act('pipette', { obj: 'mp', from: 'dry', into: 'cup', uL: 10 })]],
  ['pipette: into a stoppered tube', [rack, tube, stp, cup, mp], [plug, act('pipette', { obj: 'mp', from: 'cup', into: 't', uL: 10 })]],
  ['pipette: tips not a tip box', [cup, dry, mp, rack], [act('pipette', { obj: 'mp', from: 'cup', into: 'dry', uL: 10, tips: 'rack' })]],
  ['drops: no amount', [cup, dry, pip], [act('drops', { obj: 'pip', from: 'cup', into: 'dry' })]],
  ['drops: into no liquid', [cup, rack, pip], [act('drops', { obj: 'pip', from: 'cup', into: 'rack', n: 3 })]],
  ['drops: from no liquid', [cup, rack, pip], [act('drops', { obj: 'pip', from: 'rack', into: 'cup', n: 3 })]],
  ['drops: transfer pipette with no source', [cup, pip], [act('drops', { obj: 'pip', into: 'cup', n: 3 })]],
  ['drops: more than the source', [cup, dry, pip], [act('drops', { obj: 'pip', from: 'dry', into: 'cup', n: 3 })]],
  ['drops: into a stoppered tube', [rack, tube, stp, cup, pip], [plug, act('drops', { obj: 'pip', from: 'cup', into: 't', n: 3 })]],
  ['drops: from a stoppered tube', [rack, tube, stp, cup, pip], [plug, act('drops', { obj: 'pip', from: 't', into: 'cup', n: 3 })]],
  ['mix: not a container', [rack], [act('mix', { obj: 'rack' })]],
  ['mix: no such way', [cup], [act('mix', { obj: 'cup', how: 'blend' })]],
  ['mix: shaken open', [cup], [act('mix', { obj: 'cup', how: 'shake' })]],
  ['mix: inverted open', [rack, tube], [act('mix', { obj: 't', how: 'invert' })]],
  ['label: not a marker', [rack, tube, pip], [act('label', { obj: 'pip', on: 't', text: 'A' })]],
  ['label: takes no label', [rack, pen], [act('label', { obj: 'pen', on: 'rack', text: 'A' })]],
  ['label: no text', [rack, tube, pen], [act('label', { obj: 'pen', on: 't' })]],
  ['label: too long', [rack, tube, pen], [act('label', { obj: 'pen', on: 't', text: 'thirteen char' })]],
  ['fit: not a fitting', [rack, tube, pip], [act('fit', { obj: 'pip', into: 't' })]],
  ['fit: not a container', [rack, stp], [act('fit', { obj: 'stp', into: 'rack' })]],
  ['fit: a stopper no neck takes', [cup, stp], [act('fit', { obj: 'stp', into: 'cup' })]],
  ['fit: closed already', [rack, tube, stp, { id: 'film', prop: 'parafilm' }], [plug, act('fit', { obj: 'film', into: 't' })]],
  ['fit: off with nothing on', [rack, tube, stp], [act('fit', { obj: 'stp', into: 't', off: true })]],
  ['fit: over its own cap', [{ id: 'b', prop: 'reagentbottle', contents: { water: 20 } }, stp], [act('fit', { obj: 'stp', into: 'b' })]],
  ['fit: a balloon on a beaker', [cup, { id: 'bal', prop: 'balloon' }], [act('fit', { obj: 'bal', into: 'cup' })]],
  ['fit: a balloon worn already', [rack, tube, { ...tube, id: 'u', seat: 'rack.hole2' }, { id: 'bal', prop: 'balloon' }], [act('fit', { obj: 'bal', into: 't' }), act('fit', { obj: 'bal', into: 'u' })]],
  ['fit: a numbered stopper in a sized tube', [rack, { ...tube, opts: { od: 16 } }, { ...stp, opts: { number: 8 } }], [plug]],
  ['fit: film off a stoppered tube', [rack, tube, stp, { id: 'film', prop: 'parafilm' }], [plug, act('fit', { obj: 'film', into: 't', off: true })]],
  ['align: not a ruler', [cup, pip], [act('align', { obj: 'pip', to: 'cup' })]],
  ['scoop: not a scoop', [cup, dry, pip], [act('scoop', { obj: 'pip', from: 'cup', into: 'dry', g: 1 })]],
  ['read: no display', [cup], [act('read', { obj: 'cup' })]],
  ['record: before a read', [cup], [act('record', { obj: 'cup', column: 'x' })]],
  ['no such prop', [cup], [act('move', { obj: 'gone', to: [0, 0, 0] })]],
  ['no such verb', [cup], [act('juggle', { obj: 'cup' })]],
];

async function run(browser, p) {
  const page = await browser.newPage();
  await page.addInitScript(() => { window.__noLiveReload = true; });
  await page.goto(`http://localhost:${p}/demos/lab/verb-sheet.html`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => document.body.dataset.ready === '1', null, { timeout: 60000 });
  const out = await page.evaluate(async (cases) => {
    const THREE = await import('three'), LAB = await import('/demos/lab/lab.js');
    const { buildBench } = await import('/demos/lab/spec.js'), { toSpec } = await import('/demos/lab/gen/schema.js');
    const st = LAB.createStage({ canvas: document.createElement('canvas') }), mat = LAB.createMaterials(st);
    return cases.map(([name, props, acts]) => {
      const spec = { props, steps: [{ id: 's', acts: acts.map((a, i) => ({ id: `a${i}`, ...a })) }], phases: [{ key: 'p', steps: ['s'] }] };
      try { buildBench(toSpec(JSON.parse(JSON.stringify(spec))), mat, new THREE.Group()); return [name, null]; } catch (e) { return [name, e.message]; }
    });
  }, CASES);
  await page.close();
  return out;
}

(async () => {
  const browser = await launch();
  let bad = 0;
  try {
    const [now, was] = await Promise.all([run(browser, port), base ? run(browser, base) : null]);
    now.forEach(([name, msg], i) => {
      const diff = was && was[i][1] !== msg;
      if (msg == null || diff) bad++;
      if (!was || msg == null || diff) console.log(`${name}: ${msg ?? 'NOT REFUSED'}${diff ? `\n  --base: ${was[i][1] ?? 'not refused'}` : ''}`);
    });
    console.log(`${now.length} bad acts, ${bad} ${was ? 'not refused or worded differently' : 'not refused'}`);
  } finally { await browser.close(); }
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e.message); process.exit(1); });
