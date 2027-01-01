/* The verb contact sheet: each verb run against a handful of representative props, a frame at
 * each of its stages, one grid per verb (rows: props, columns: stages). Verbs are where looks break,
 * since a pose depends on two props' shapes; the sheet is scanned by eye in minutes.
 *
 * Every row is a generated lab in miniature ({ props, steps } as a model writes it), run through
 * gen/schema.js toSpec and spec.js buildBench, so the sheet sees what a generated lab gets: layout,
 * landing, chains, the contents ledger. The pipette and drops rows build
 * the bench the same way and call verbs.js directly.
 *
 *   await SHEET.render('pour')   → { png (data URL), rows: [{ label, cols, error }] }
 *   SHEET.verbs                   the verbs with rows, in order
 *
 * Frames are posed from the clock (B.pose(t)), never played, so a background tab draws them.
 * Columns: the act's start, then the end of each of its stages; a verb with fewer than three
 * stages gets five evenly spaced frames instead. Each row draws twice: a wide strip framing its
 * props across every column, and a close-up on the prop acted on or into (row.focus overrides),
 * where a spout misses a mouth or a rod goes through a wall. The tool that moves (row.tint, else
 * the act's obj, else a direct row's p, pip or dropper bottle) is drawn opaque in one loud colour,
 * since a glass rod over a pale bench and a white sky reads as nothing. tools/verb-sheet.js drives
 * this page and writes the PNGs. */
import * as THREE from 'three';
import * as LAB from './lab.js';
import { buildBench } from './spec.js';
import { toSpec } from './gen/schema.js';

const W = 300, H = 250, LABEL = 190, PAD = 6;   // cell px, row label px
const TINT = 0xe0457b;   // the moving tool: no lab material is this colour
const AZ = 28 * Math.PI / 180, EL = 22 * Math.PI / 180;   // camera: from the front, a little right and above

/* Rows. props as a generated spec writes them, plus `fill` (mL of a substance, as contents on a
   v2 container and as mL on a v1 one); acts: the act drawn, id 'act'; pre: acts in a step before it.
   direct(B, root): builds the verb itself (pipette, drops). cols: u values, overriding the stages. */
const water = (n, s = 'water') => ({ [s]: n });
const R = (label, props, act, more = {}) => ({ label, props, act, ...more });
const rack = { id: 'rack', prop: 'rack', at: [0, 0, 0] };
const tubeIn = (id = 'tube', prop = 'tube', hole = 1, fill = null) => ({ id, prop, seat: `rack.hole${hole}`, ...(fill ? { fill } : {}) });
const stopper = { id: 'stp', prop: 'stopper', at: [12, 0, 4] }, plug = (into) => ({ id: 'plug', verb: 'fit', args: { obj: 'stp', into } });
const MIXING = [0, 0.16, 0.25, 0.5, 1];   // mid-stroke: a mix's stages all end upright

export const ROWS = {
  pour: [
    R('beaker50 → tube (in rack)', [rack, tubeIn(), { id: 'src', prop: 'beaker50', at: [-12, 0, 2], fill: water(40) }], { verb: 'pour', args: { obj: 'src', into: 'tube', mL: 10 } }),
    R('beaker 250 → gradcyl10', [{ id: 'dst', prop: 'gradcyl10', at: [0, 0, 0] }, { id: 'src', prop: 'beaker', at: [-12, 0, 2], fill: water(150) }], { verb: 'pour', args: { obj: 'src', into: 'dst', mL: 8 } }),
    R('beaker1000 → beaker50', [{ id: 'dst', prop: 'beaker50', at: [0, 0, 0] }, { id: 'src', prop: 'beaker1000', at: [-16, 0, 2], fill: water(800) }], { verb: 'pour', args: { obj: 'src', into: 'dst', mL: 30 } }),
    R('erlenmeyer → beaker', [{ id: 'dst', prop: 'beaker', at: [0, 0, 0] }, { id: 'src', prop: 'erlenmeyer', at: [-12, 0, 2], fill: water(200) }], { verb: 'pour', args: { obj: 'src', into: 'dst', mL: 100 } }),
    R('reagent bottle (cap) → erlenmeyer50', [{ id: 'dst', prop: 'erlenmeyer50', at: [0, 0, 0] }, { id: 'src', prop: 'reagentbottle', at: [-10, 0, 2], fill: water(50) }], { verb: 'pour', args: { obj: 'src', into: 'dst', mL: 20 } }),
    R('gradcyl → tube (in rack)', [rack, tubeIn(), { id: 'src', prop: 'gradcyl', at: [-12, 0, 2], fill: water(50) }], { verb: 'pour', args: { obj: 'src', into: 'tube', mL: 10 } }),
    R('peroxide bottle → watchglass', [{ id: 'dst', prop: 'watchglass', at: [0, 0, 0] }, { id: 'src', prop: 'peroxide', at: [-12, 0, 2], fill: water(300, 'peroxide') }], { verb: 'pour', args: { obj: 'src', into: 'dst', mL: 10 } }),
    R('kettle → cup', [{ id: 'dst', prop: 'cup', at: [0, 0, 0] }, { id: 'src', prop: 'kettle', at: [-22, 0, 2], fill: water(1000) }], { verb: 'pour', args: { obj: 'src', into: 'dst', mL: 200 } }),
  ],
  move: [
    R('tube: rack hole 0 → hole 2', [rack, tubeIn('tube', 'tube', 0)], { verb: 'move', args: { obj: 'tube', to: 'rack.hole2' } }),
    R('beaker → bench point', [{ id: 'b', prop: 'beaker', at: [-10, 0, 0], fill: water(100) }], { verb: 'move', args: { obj: 'b', to: [10, 0, 0] } }),
    R('potato core → cutting tile', [{ id: 'tile', prop: 'cuttingtile', at: [8, 0, 0] }, { id: 'core', prop: 'potatocore', at: [-8, 0, 0] }], { verb: 'move', args: { obj: 'core', to: 'tile.top' } }),
    R('weigh boat → balance pan', [{ id: 'bal', prop: 'balance', at: [8, 0, 0] }, { id: 'boat', prop: 'weighboat', at: [-10, 0, 0] }], { verb: 'move', args: { obj: 'boat', to: 'bal.pan' } }),
    R('tube → into beaker', [{ id: 'b', prop: 'beaker', at: [8, 0, 0], fill: water(100) }, rack, tubeIn('tube', 'tube', 0)], { verb: 'move', args: { obj: 'tube', to: 'b.floor' } }),
    R('erlenmeyer500 → bench point', [{ id: 'f', prop: 'erlenmeyer500', at: [-10, 0, 0], fill: water(300) }], { verb: 'move', args: { obj: 'f', to: [10, 0, 4] } }),
  ],
  spin: [
    R('beaker', [{ id: 'x', prop: 'beaker', at: [0, 0, 0], fill: water(100) }], { verb: 'spin', args: { obj: 'x' } }),
    R('tube in rack', [rack, tubeIn('x', 'tube', 1, water(20))], { verb: 'spin', args: { obj: 'x' } }),
    R('erlenmeyer', [{ id: 'x', prop: 'erlenmeyer', at: [0, 0, 0], fill: water(100) }], { verb: 'spin', args: { obj: 'x' } }),
    R('agar plate', [{ id: 'x', prop: 'agarplate', at: [0, 0, 0] }], { verb: 'spin', args: { obj: 'x' } }),
    R('potato, tipped axis', [{ id: 'x', prop: 'potato', at: [0, 0, 0] }], { verb: 'spin', args: { obj: 'x', axis: [1, 0, 0] } }),
  ],
  transfer: [
    R('beaker → tube (no carry)', [rack, tubeIn(), { id: 'src', prop: 'beaker', at: [-10, 0, 0], fill: water(100) }], { verb: 'transfer', args: { from: 'src', into: 'tube', mL: 20 } }),
    R('funnel on erlenmeyer, drips', [{ id: 'f', prop: 'erlenmeyer', at: [0, 0, 0] }, { id: 'fun', prop: 'funnel', seat: 'f.top', fill: water(30) }], { verb: 'transfer', args: { from: 'fun', into: 'f', mL: 30 } }),
    R('buchner on filter flask', [{ id: 'f', prop: 'filterflask', at: [0, 0, 0] }, { id: 'b', prop: 'buchner', seat: 'f.top', fill: water(150) }], { verb: 'transfer', args: { from: 'b', into: 'f', mL: 150 } }),
    R('off the bench → cup', [{ id: 'c', prop: 'cup', at: [0, 0, 0] }], { verb: 'transfer', args: { into: 'c', mL: 200 } }),
  ],
  attach: [
    R('tube → test-tube clamp jaw', [{ id: 'cl', prop: 'testtubeclamp', at: [4, 4, 0] }, rack, tubeIn('tube', 'tube', 0)], { verb: 'attach', args: { obj: 'tube', to: 'cl.jaw' } }),
    R('tube → utility clamp jaw', [{ id: 'cl', prop: 'utilityclamp', at: [4, 8, 0] }, rack, tubeIn('tube', 'tube', 0)], { verb: 'attach', args: { obj: 'tube', to: 'cl.jaw' } }),
    R('erlenmeyer50 → utility clamp jaw', [{ id: 'cl', prop: 'utilityclamp', at: [4, 8, 0] }, { id: 'f', prop: 'erlenmeyer50', at: [-8, 0, 0] }], { verb: 'attach', args: { obj: 'f', to: 'cl.jaw' } }),
    R('tube → rack hole 2', [rack, tubeIn('tube', 'tube', 0)], { verb: 'attach', args: { obj: 'tube', to: 'rack.hole2' } }),
  ],
  release: [
    R('tube off clamp jaw → onto rack', [{ id: 'cl', prop: 'testtubeclamp', at: [4, 4, 0] }, rack, tubeIn('tube', 'tube', 0)], { verb: 'release', args: { obj: 'tube', onto: 'rack' } },
      { pre: [{ id: 'hold', verb: 'attach', args: { obj: 'tube', to: 'cl.jaw' } }] }),
    R('tube out of rack → bench', [rack, tubeIn('tube', 'tube', 1)], { verb: 'release', args: { obj: 'tube' } }),
  ],
  discard: [
    R('tube', [{ id: 'bin', prop: 'wastebin', at: [8, 0, 0] }, rack, tubeIn('x', 'tube', 0)], { verb: 'discard', args: { obj: 'x', over: 'bin.top', floor: 'bin.floor' } }),
    R('transfer pipette', [{ id: 'bin', prop: 'wastebin', at: [8, 0, 0] }, { id: 'x', prop: 'transferpipette', at: [-8, 0, 0] }], { verb: 'discard', args: { obj: 'x', over: 'bin.top', floor: 'bin.floor' } }),
    R('coverslip', [{ id: 'bin', prop: 'wastebin', at: [8, 0, 0] }, { id: 'x', prop: 'coverslip', at: [-6, 0, 0] }], { verb: 'discard', args: { obj: 'x', over: 'bin.top', floor: 'bin.floor' } }),
    R('swab', [{ id: 'bin', prop: 'wastebin', at: [8, 0, 0] }, { id: 'x', prop: 'swab', at: [-6, 0, 6] }], { verb: 'discard', args: { obj: 'x', over: 'bin.top', floor: 'bin.floor' } }),
    R('potato core', [{ id: 'bin', prop: 'wastebin', at: [8, 0, 0] }, { id: 'x', prop: 'potatocore', at: [-6, 0, 0] }], { verb: 'discard', args: { obj: 'x', over: 'bin.top', floor: 'bin.floor' } }),
    R('beaker50 (wider than its share of the bin)', [{ id: 'bin', prop: 'wastebin', at: [8, 0, 0] }, { id: 'x', prop: 'beaker50', at: [-8, 0, 0] }], { verb: 'discard', args: { obj: 'x', over: 'bin.top', floor: 'bin.floor' } }),
  ],
  lid: [
    R('reagent bottle', [{ id: 'x', prop: 'reagentbottle', at: [0, 0, 0], fill: water(50) }], { verb: 'lid', args: { obj: 'x', open: true } }),
    R('peroxide (1 L bottle)', [{ id: 'x', prop: 'peroxide', at: [0, 0, 0] }], { verb: 'lid', args: { obj: 'x', open: true } }),
    R('conical 50', [{ id: 'x', prop: 'conical50', at: [0, 0, 0] }], { verb: 'lid', args: { obj: 'x', open: true } }),
    R('microtube', [{ id: 'x', prop: 'microtube', at: [0, 0, 0] }], { verb: 'lid', args: { obj: 'x', open: true } }),
    R('agar plate', [{ id: 'x', prop: 'agarplate', at: [0, 0, 0] }], { verb: 'lid', args: { obj: 'x', open: true } }),
    R('culture tube', [{ id: 'x', prop: 'culturetube', at: [0, 0, 0] }], { verb: 'lid', args: { obj: 'x', open: true } }),
    R('wash bottle', [{ id: 'x', prop: 'washbottle', at: [0, 0, 0] }], { verb: 'lid', args: { obj: 'x', open: true } }),
  ],
  stir: [
    R('rod in beaker', [{ id: 'v', prop: 'beaker', at: [0, 0, 0], fill: water(150) }, { id: 'rod', prop: 'rod', at: [10, 0, 4] }], { verb: 'stir', args: { obj: 'rod', at: 'v.floor' } }),
    R('rod at beaker50 mouth (as a model writes it)', [{ id: 'v', prop: 'beaker50', at: [0, 0, 0], fill: water(40) }, { id: 'rod', prop: 'rod', at: [10, 0, 4] }], { verb: 'stir', args: { obj: 'rod', at: 'v.mouth' } }),
    R('rod in beaker1000', [{ id: 'v', prop: 'beaker1000', at: [0, 0, 0], fill: water(700) }, { id: 'rod', prop: 'rod', at: [14, 0, 4] }], { verb: 'stir', args: { obj: 'rod', at: 'v.floor' } }),
    R('rod in tube (rack)', [rack, tubeIn('v', 'tube', 1, water(25)), { id: 'rod', prop: 'rod', at: [10, 0, 4] }], { verb: 'stir', args: { obj: 'rod', at: 'v.floor' } }),
    R('stir stick in cup', [{ id: 'v', prop: 'cup', at: [0, 0, 0], fill: water(200) }, { id: 'rod', prop: 'stirstick', at: [10, 0, 4] }], { verb: 'stir', args: { obj: 'rod', at: 'v.floor' } }),
    R('skewer in erlenmeyer (neck)', [{ id: 'v', prop: 'erlenmeyer', at: [0, 0, 0], fill: water(150) }, { id: 'rod', prop: 'skewer', at: [10, 0, 4] }], { verb: 'stir', args: { obj: 'rod', at: 'v.floor' } }),
    R('rod in gradcyl10', [{ id: 'v', prop: 'gradcyl10', at: [0, 0, 0], fill: water(8) }, { id: 'rod', prop: 'rod', at: [10, 0, 4] }], { verb: 'stir', args: { obj: 'rod', at: 'v.floor' } }),
    R('rod in watch glass', [{ id: 'v', prop: 'watchglass', at: [0, 0, 0], fill: water(20) }, { id: 'rod', prop: 'rod', at: [10, 0, 4] }], { verb: 'stir', args: { obj: 'rod', at: 'v.floor' } }),
  ],
  dip: [
    R('loop → agar plate', [{ id: 'v', prop: 'agarplate', at: [0, 0, 0] }, { id: 't', prop: 'loop', at: [10, 0, 4] }], { verb: 'dip', args: { obj: 't', at: 'v.floor' } }),
    R('swab → tube (rack)', [rack, tubeIn('v', 'tube', 1, water(25)), { id: 't', prop: 'swab', at: [10, 0, 4] }], { verb: 'dip', args: { obj: 't', at: { at: 'v', level: 0.5 } } }),
    R('forceps → beaker', [{ id: 'v', prop: 'beaker', at: [0, 0, 0], fill: water(150) }, { id: 't', prop: 'forceps', at: [10, 0, 6] }], { verb: 'dip', args: { obj: 't', at: { at: 'v', level: 0.5 } } }),
    R('pH strip → cup', [{ id: 'v', prop: 'cup', at: [0, 0, 0], fill: water(200) }, { id: 't', prop: 'phstrip', at: [10, 0, 4] }], { verb: 'dip', args: { obj: 't', at: { at: 'v', level: 0.5 } } }),
    R('toothpick → tube (rack)', [rack, tubeIn('v', 'tube', 1, water(25)), { id: 't', prop: 'toothpick', at: [10, 0, 6] }], { verb: 'dip', args: { obj: 't', at: { at: 'v', level: 0.5 } } }),
    R('litmus strip → beaker50', [{ id: 'v', prop: 'beaker50', at: [0, 0, 0], fill: water(40) }, { id: 't', prop: 'litmusstrip', at: [10, 0, 4] }], { verb: 'dip', args: { obj: 't', at: { at: 'v', level: 0.5 } } }),
  ],
  play: [
    R('bag: squish ×3', [{ id: 'x', prop: 'bag', at: [0, 0, 0], fill: water(100) }], { verb: 'play', args: { obj: 'x', clip: 'squish', n: 3 } }),
    R('reagent bottle: open', [{ id: 'x', prop: 'reagentbottle', at: [0, 0, 0], fill: water(50) }], { verb: 'play', args: { obj: 'x', clip: 'open' } }),
    R('wash bottle: squish', [{ id: 'x', prop: 'washbottle', at: [0, 0, 0], fill: water(300) }], { verb: 'play', args: { obj: 'x', clip: 'squish' } }),
    R('microtube: open', [{ id: 'x', prop: 'microtube', at: [0, 0, 0], fill: water(1) }], { verb: 'play', args: { obj: 'x', clip: 'open' } }),
    R('balance: tare', [{ id: 'x', prop: 'balance', at: [0, 0, 0] }], { verb: 'play', args: { obj: 'x', clip: 'tare' } }),
  ],
  bore: [
    R('cork borer → potato, core → tile', [{ id: 'pot', prop: 'potato', at: [0, 0, 0] }, { id: 'tile', prop: 'cuttingtile', at: [16, 0, 0] }, { id: 'bor', prop: 'corkborer', at: [-12, 0, 4] }, { id: 'core', prop: 'potatocore' }],
      { verb: 'bore', args: { obj: 'bor', into: 'pot', core: 'core', to: 'tile.top' } }),
    R('second site, after a first bore', [{ id: 'pot', prop: 'potato', at: [0, 0, 0] }, { id: 'tile', prop: 'cuttingtile', at: [16, 0, 0] }, { id: 'bor', prop: 'corkborer', at: [-12, 0, 4] }, { id: 'c1', prop: 'potatocore' }, { id: 'core', prop: 'potatocore' }],
      { verb: 'bore', args: { obj: 'bor', into: 'pot', core: 'core', to: 'tile.top' } },
      { pre: [{ id: 'first', verb: 'bore', args: { obj: 'bor', into: 'pot', core: 'c1', to: 'tile.top' } }] }),
    R('depth 2 cm', [{ id: 'pot', prop: 'potato', at: [0, 0, 0] }, { id: 'tile', prop: 'cuttingtile', at: [16, 0, 0] }, { id: 'bor', prop: 'corkborer', at: [-12, 0, 4] }, { id: 'core', prop: 'potatocore' }],
      { verb: 'bore', args: { obj: 'bor', into: 'pot', core: 'core', to: 'tile.top', depth: 2 } }),
  ],
  cut: [
    R('scalpel trims core to 2 cm', [{ id: 'tile', prop: 'cuttingtile', at: [0, 0, 0] }, { id: 'core', prop: 'potatocore', seat: 'tile.top' }, { id: 'k', prop: 'scalpel', at: [12, 0, 6] }], { verb: 'cut', args: { obj: 'k', into: 'core', length: 2 } }),
    R('razor blade', [{ id: 'tile', prop: 'cuttingtile', at: [0, 0, 0] }, { id: 'core', prop: 'potatocore', seat: 'tile.top' }, { id: 'k', prop: 'razor', at: [12, 0, 6] }], { verb: 'cut', args: { obj: 'k', into: 'core', length: 2 } }),
    R('scissors', [{ id: 'tile', prop: 'cuttingtile', at: [0, 0, 0] }, { id: 'core', prop: 'potatocore', seat: 'tile.top' }, { id: 'k', prop: 'scissors', at: [12, 0, 6] }], { verb: 'cut', args: { obj: 'k', into: 'core', length: 2 } }),
    R('scalpel, core freshly bored', [{ id: 'pot', prop: 'potato', at: [-12, 0, 0] }, { id: 'tile', prop: 'cuttingtile', at: [4, 0, 0] }, { id: 'bor', prop: 'corkborer', at: [-24, 0, 4] }, { id: 'core', prop: 'potatocore' }, { id: 'k', prop: 'scalpel', at: [16, 0, 6] }],
      { verb: 'cut', args: { obj: 'k', into: 'core', length: 2 } },
      { pre: [{ id: 'b', verb: 'bore', args: { obj: 'bor', into: 'pot', core: 'core', to: 'tile.top' } }] }),
  ],
  align: [
    R('ruler → tube liquid (rack)', [rack, tubeIn('v', 'tube', 1, water(25)), { id: 'r', prop: 'ruler', at: [0, 0, 12] }], { verb: 'align', args: { obj: 'r', to: 'v', what: 'liquid' } }),
    R('ruler → tube10 liquid', [rack, tubeIn('v', 'tube10', 1, water(6)), { id: 'r', prop: 'ruler', at: [0, 0, 12] }], { verb: 'align', args: { obj: 'r', to: 'v', what: 'liquid' } }),
    R('ruler → tube25 liquid', [rack, tubeIn('v', 'tube25', 1, water(15)), { id: 'r', prop: 'ruler', at: [0, 0, 12] }], { verb: 'align', args: { obj: 'r', to: 'v', what: 'liquid' } }),
    R('ruler → tube foam (catalase)', [rack, tubeIn('v', 'tube', 1, water(10, 'peroxide')), { id: 'jar', prop: 'yeastjar', at: [12, 0, 0] }, { id: 's', prop: 'scoop', at: [18, 0, 6] }, { id: 'r', prop: 'ruler', at: [0, 0, 14] }],
      { verb: 'align', args: { obj: 'r', to: 'v', what: 'foam' } },
      { pre: [{ id: 'y', verb: 'scoop', args: { obj: 's', from: 'jar', into: 'v', g: 0.5 } }, { id: 'w', verb: 'lapse', args: { obj: 'v' } }] }),
    R('ruler → potato core length', [{ id: 'tile', prop: 'cuttingtile', at: [0, 0, 0] }, { id: 'core', prop: 'potatocore', seat: 'tile.top' }, { id: 'r', prop: 'ruler', at: [0, 0, 12] }], { verb: 'align', args: { obj: 'r', to: 'core' } }),
  ],
  scoop: [
    R('yeast jar → tube (rack)', [rack, tubeIn('v', 'tube', 1, water(10)), { id: 'jar', prop: 'yeastjar', at: [-12, 0, 0] }, { id: 's', prop: 'scoop', at: [12, 0, 6] }], { verb: 'scoop', args: { obj: 's', from: 'jar', into: 'v', g: 0.5 } }),
    R('salt jar → beaker', [{ id: 'v', prop: 'beaker', at: [0, 0, 0], fill: water(100) }, { id: 'jar', prop: 'saltjar', at: [-12, 0, 0] }, { id: 's', prop: 'scoop', at: [12, 0, 6] }], { verb: 'scoop', args: { obj: 's', from: 'jar', into: 'v', g: 2 } }),
    R('jar → reagent bottle 100 (neck)', [{ id: 'v', prop: 'reagentbottle100', at: [0, 0, 0], fill: water(60) }, { id: 'jar', prop: 'jar', at: [-12, 0, 0] }, { id: 's', prop: 'scoop', at: [12, 0, 6] }], { verb: 'scoop', args: { obj: 's', from: 'jar', into: 'v', g: 1 } }),
    R('yeast jar → cup', [{ id: 'v', prop: 'cup', at: [0, 0, 0] }, { id: 'jar', prop: 'yeastjar', at: [-12, 0, 0] }, { id: 's', prop: 'scoop', at: [12, 0, 6] }], { verb: 'scoop', args: { obj: 's', from: 'jar', into: 'v', g: 0.5 } }),
    R('salt jar → beaker1000', [{ id: 'v', prop: 'beaker1000', at: [0, 0, 0], fill: water(500) }, { id: 'jar', prop: 'saltjar', at: [-16, 0, 0] }, { id: 's', prop: 'scoop', at: [16, 0, 6] }], { verb: 'scoop', args: { obj: 's', from: 'jar', into: 'v', g: 2 } }),
    R('yeast jar → beaker50', [{ id: 'v', prop: 'beaker50', at: [0, 0, 0], fill: water(30) }, { id: 'jar', prop: 'yeastjar', at: [-12, 0, 0] }, { id: 's', prop: 'scoop', at: [12, 0, 6] }], { verb: 'scoop', args: { obj: 's', from: 'jar', into: 'v', g: 0.5 } }),
    R('salt jar → cup', [{ id: 'v', prop: 'cup', at: [0, 0, 0], fill: water(150) }, { id: 'jar', prop: 'saltjar', at: [-12, 0, 0] }, { id: 's', prop: 'scoop', at: [12, 0, 6] }], { verb: 'scoop', args: { obj: 's', from: 'jar', into: 'v', g: 1 } }),
    R('jar → microtube',[{ id: 'v', prop: 'microtube', at: [0, 0, 0], fill: water(1) }, { id: 'jar', prop: 'jar', at: [-12, 0, 0] }, { id: 's', prop: 'scoop', at: [12, 0, 6] }], { verb: 'scoop', args: { obj: 's', from: 'jar', into: 'v', g: 0.5 } }),
  ],
  read: [
    R('balance, weigh boat on pan', [{ id: 'bal', prop: 'balance', at: [0, 0, 0] }, { id: 'boat', prop: 'weighboat', seat: 'bal.pan' }], { verb: 'read', args: { obj: 'bal' } }, { cols: [0, 1] }),
    R('ruler laid on tube', [rack, tubeIn('v', 'tube', 1, water(25)), { id: 'r', prop: 'ruler', at: [0, 0, 12] }], { verb: 'read', args: { obj: 'r' } },
      { cols: [0, 1], pre: [{ id: 'al', verb: 'align', args: { obj: 'r', to: 'v', what: 'liquid' } }] }),
  ],
  lapse: [
    R('catalase foam in tube', [rack, tubeIn('v', 'tube', 1, water(10, 'peroxide')), { id: 'jar', prop: 'yeastjar', at: [12, 0, 0] }, { id: 's', prop: 'scoop', at: [18, 0, 6] }],
      { verb: 'lapse', args: { obj: 'v' } }, { pre: [{ id: 'y', verb: 'scoop', args: { obj: 's', from: 'jar', into: 'v', g: 0.5 } }] }),
    R('potato core in salt water (osmosis)', [{ id: 'v', prop: 'beaker', at: [0, 0, 0], fill: { water: 150, salt: 9 } }, { id: 'core', prop: 'potatocore', at: [12, 0, 0] }],
      { verb: 'lapse', args: { obj: 'v', secs: 1800 } }, { pre: [{ id: 'in', verb: 'move', args: { obj: 'core', to: 'v.floor' } }] }),
  ],
  pipette: [
    R('microtube → microtube, tip box, bin', [{ id: 'a', prop: 'microtube', at: [-6, 0, 0], fill: water(1) }, { id: 'b', prop: 'microtube', at: [0, 0, 0] }, { id: 'tips', prop: 'tipbox', at: [-16, 0, -4] }, { id: 'bin', prop: 'wastebin', at: [10, 0, 0] }, { id: 'pip', prop: 'micropipette', at: [18, 0, 4] }],
      null, { direct: micro('a', 'b') }),
    R('beaker50 → tube (rack)', [{ id: 'a', prop: 'beaker50', at: [-10, 0, 0], fill: water(40) }, rack, tubeIn('b', 'tube', 1), { id: 'tips', prop: 'tipbox', at: [-20, 0, -4] }, { id: 'bin', prop: 'wastebin', at: [10, 0, 0] }, { id: 'pip', prop: 'micropipette', at: [18, 0, 4] }],
      null, { direct: micro('a', 'b') }),
  ],
  mix: [
    R('shake, stoppered tube', [rack, tubeIn('x', 'tube', 1, water(15)), stopper], { verb: 'mix', args: { obj: 'x', how: 'shake' } }, { cols: MIXING, pre: [plug('x')] }),
    R('invert, stoppered tube', [rack, tubeIn('x', 'tube', 1, water(15)), stopper], { verb: 'mix', args: { obj: 'x', how: 'invert' } }, { cols: MIXING, pre: [plug('x')] }),
    R('invert, capped microtube', [{ id: 'x', prop: 'microtube', at: [0, 0, 0], fill: water(1) }], { verb: 'mix', args: { obj: 'x', how: 'invert' } }, { cols: MIXING }),
    R('swirl, erlenmeyer', [{ id: 'x', prop: 'erlenmeyer', at: [0, 0, 0], fill: water(100) }], { verb: 'mix', args: { obj: 'x', how: 'swirl' } }, { cols: MIXING }),
    R('flick, microtube', [{ id: 'x', prop: 'microtube', at: [0, 0, 0], fill: water(1) }], { verb: 'mix', args: { obj: 'x', how: 'flick' } }, { cols: MIXING }),
  ],
  fit: [
    R('stopper → tube (rack)', [rack, tubeIn('x', 'tube', 1, water(15)), stopper], { verb: 'fit', args: { obj: 'stp', into: 'x' } }),
    R('stopper off', [rack, tubeIn('x', 'tube', 1, water(15)), stopper], { verb: 'fit', args: { obj: 'stp', into: 'x', off: true } }, { pre: [plug('x')] }),
    R('parafilm → beaker50', [{ id: 'x', prop: 'beaker50', at: [0, 0, 0], fill: water(30) }, { id: 'film', prop: 'parafilm', at: [12, 0, 0] }], { verb: 'fit', args: { obj: 'film', into: 'x' } }),
    R('balloon → erlenmeyer', [{ id: 'x', prop: 'erlenmeyer', at: [0, 0, 0], fill: water(100) }, { id: 'bal', prop: 'balloon', at: [12, 0, 4] }], { verb: 'fit', args: { obj: 'bal', into: 'x' } }),
    R('balloon → tube25 (rack)', [rack, tubeIn('x', 'tube25', 1, water(15)), { id: 'bal', prop: 'balloon', at: [14, 0, 6] }], { verb: 'fit', args: { obj: 'bal', into: 'x' } }),
  ],
  label: [
    R('tube (rack)', [rack, tubeIn('x', 'tube', 1), { id: 'pen', prop: 'marker', at: [12, 0, 6] }], { verb: 'label', args: { obj: 'pen', on: 'x', text: 'A1' } }),
    R('microtube', [{ id: 'x', prop: 'microtube', at: [0, 0, 0] }, { id: 'pen', prop: 'marker', at: [10, 0, 4] }], { verb: 'label', args: { obj: 'pen', on: 'x', text: 'B' } }),
    R('12 characters', [rack, tubeIn('x', 'tube', 1), { id: 'pen', prop: 'marker', at: [12, 0, 6] }], { verb: 'label', args: { obj: 'pen', on: 'x', text: 'ABCDEFGHIJKL' } }),
  ],
  run: [   // untinted: what shows is the display and the glow
    R('water bath to 60 °C', [{ id: 'x', prop: 'waterbath', at: [0, 0, 0] }], { verb: 'run', args: { obj: 'x', to: 60 } }, { tint: 'none' }),
    R('hot plate on', [{ id: 'x', prop: 'hotplate', at: [0, 0, 0] }], { verb: 'run', args: { obj: 'x', to: 200 } }, { tint: 'none' }),
    R('lamp on', [{ id: 'x', prop: 'lamp', at: [0, 0, 0] }], { verb: 'run', args: { obj: 'x' } }, { tint: 'none' }),
  ],
  record: [   // no motion: the bench holds still while the table takes the reading
    R('balance reading', [{ id: 'bal', prop: 'balance', at: [0, 0, 0] }, { id: 'boat', prop: 'weighboat', seat: 'bal.pan' }], { verb: 'record', args: { obj: 'boat', column: 'mass' } },
      { cols: [0, 1], table: { columns: [{ id: 'mass', label: 'Mass', unit: 'g' }] }, pre: [{ id: 'r', verb: 'read', args: { obj: 'bal' } }] }),
  ],
  drops: [
    R('bulb pipette: beaker → slide', [{ id: 'a', prop: 'beaker', at: [-8, 0, 0], fill: water(100) }, { id: 'sl', prop: 'slide', at: [4, 0, 0] }, { id: 'p', prop: 'pipette', at: [14, 0, 4] }], null, { direct: squeeze('a', 'sl') }),
    R('transfer pipette: tube → watch glass', [rack, tubeIn('a', 'tube', 0, water(20)), { id: 'sl', prop: 'watchglass', at: [10, 0, 0] }, { id: 'p', prop: 'transferpipette', at: [18, 0, 4] }], null, { direct: squeeze('a', 'sl') }),
    R('pasteur: beaker50 → tube (rack)', [{ id: 'a', prop: 'beaker50', at: [-10, 0, 0], fill: water(40) }, rack, tubeIn('sl', 'tube', 1, water(10)), { id: 'p', prop: 'pasteur', at: [14, 0, 4] }], null, { direct: squeeze('a', 'sl') }),
    R('dropper bottle (lift): → slide', [{ id: 'a', prop: 'dropperbottle', at: [-6, 0, 0] }, { id: 'sl', prop: 'slide', at: [6, 0, 0] }], null, { direct: dropper('a', 'sl') }),
  ],
};
export const verbs = Object.keys(ROWS);

/* ---------- direct rows: verbs spec.js does not offer yet ---------- */

const world = (p, a) => (p.inner || p.group).localToWorld(p.anchors[a].clone());
const surfaceY = (p) => (p.liquid && p.liquid.surfaceY ? p.liquid.surfaceY() : world(p, p.anchors.floor ? 'floor' : 'top').y);
function micro(from, into) {
  return (B, root) => {
    const pip = B.props.pip, a = B.props[from], b = B.props[into], box = B.props.tips, bin = B.props.bin;
    root.updateMatrixWorld(true);
    const top = (p) => world(p, 'top'), xz = (p) => top(p);
    return LAB.pipette(pip, {
      tip: { at: box.group.localToWorld(box.tips ? (box.tips.isVector3 ? box.tips.clone() : box.tips[0].clone()) : box.anchors.top.clone()), onSeat: () => {} },
      from: { above: xz(a).add(new THREE.Vector3(0, 1.4, 0)), into: xz(a).setY(surfaceY(a) - 0.3) },
      to: { above: xz(b).add(new THREE.Vector3(0, 1.4, 0)), into: world(b, 'floor').add(new THREE.Vector3(0, 0.3, 0)) },
      eject: { parent: root, over: top(bin).add(new THREE.Vector3(0, 3, 0)), floor: world(bin, 'floor').add(new THREE.Vector3(0, 0.4, 0)), within: 1.7 },
    });
  };
}
function squeeze(from, onto) {
  return (B, root) => {
    const p = B.props.p, a = B.props[from], s = B.props[onto];
    root.updateMatrixWorld(true);
    const at = world(a, 'top');
    const dst = world(s, 'top');
    return LAB.drops(p, {
      draw: { above: at.clone().add(new THREE.Vector3(0, 1.5, 0)), into: at.clone().setY(surfaceY(a) - 0.5) },
      at: { at: dst.clone().add(new THREE.Vector3(0, 2.2, 0)), toY: surfaceY(s), n: 2 },
      fill: p.setFill ? (f) => p.setFill(f) : null, material: B.dropMat,
    });
  };
}
function dropper(bottle, onto) {
  return (B, root) => {
    const b = B.props[bottle], s = B.props[onto];
    root.updateMatrixWorld(true);
    const dst = world(s, 'top');
    return LAB.drops(b, {
      move: b.dropper || b.group, lift: { parent: root, up: 6 }, at: { at: dst.clone().add(new THREE.Vector3(0, 2.2, 0)), toY: dst.y, n: 2 },
      charge: 0.8, fill: b.setFill ? (f) => b.setFill(f) : null, material: B.dropMat,
    });
  };
}

/* ---------- a row's bench ---------- */

let LIB = null;
async function library() { return (LIB ??= await fetch(new URL('gen/library.json', import.meta.url)).then((r) => r.json())); }

/** The row as a generated spec: fill becomes contents on a v2 container, mL on a v1 one. */
function specOf(row) {
  const props = row.props.map(({ fill, ...d }) => {
    if (!fill) return d;
    const info = LIB.props[d.prop] || {};
    if (info.container) return { ...d, contents: fill };
    const [s, n] = Object.entries(fill)[0];
    return { ...d, mL: n, ...(s !== 'water' ? { substance: s } : {}) };
  });
  const steps = [];
  if (row.pre) steps.push({ id: 'pre', acts: row.pre });
  steps.push({ id: 'act', acts: row.act ? [{ id: 'act', ...row.act }] : [] });
  return { props, steps, phases: [{ key: 'p', steps: steps.map((s) => s.id) }], ...(row.table ? { table: row.table } : {}) };
}

/** The frames of a row: [{ name, u, t }] and a pose(t) that draws them. */
function framesOf(row, B, root) {
  if (row.direct) {
    B.pose(0);
    const v = row.direct(B, root);
    return { v, pose: (u) => v.pose(u), frames: cols(v, row).map(([name, u]) => ({ name, u, k: u })) };
  }
  const rec = B.acts.act;
  if (!rec) throw new Error('no act built');
  return { v: rec.v, pose: (k) => { B.pose(k); B.tick(k, 0); }, frames: cols(rec.v, row).map(([name, u]) => ({ name, u, k: lerp(rec.t0, rec.t1, u) })) };
}
const lerp = (a, b, k) => a + (b - a) * k;
/** The prop the close-up frames: row.focus, else what the act goes into or onto, else its obj. */
function focusOf(row) {
  if (row.focus) return row.focus;
  const a = (row.act && row.act.args) || {}, id = (r) => (typeof r === 'string' ? r : r && typeof r.at === 'string' ? r.at : null)?.split('.')[0];
  if (row.direct) return row.props.find((d) => d.id === 'b' || d.id === 'sl')?.id;
  return id(a.into) || (typeof a.on === 'string' && a.on) || id(a.at) || id(a.over) || id(a.to) || id(a.obj);
}
function cols(v, row) {
  if (row.cols) return row.cols.map((u) => [v.stage(u), u]);
  const st = Object.entries(v.stages || {});
  if (st.length >= 3) return [['start', 0], ...st.map(([n, [, u1]]) => [n, u1])];
  return [0, 0.25, 0.5, 0.75, 1].map((u) => [v.stage ? v.stage(u) : '', u]);
}

/* ---------- drawing ---------- */

/** The moving tool's id: row.tint, the act's obj, or the tool a direct row drives. */
function toolOf(row) {
  if (row.tint) return row.tint;
  const o = row.act && row.act.args && row.act.args.obj;
  if (o) return o;
  return ['p', 'pip', 'a'].find((id) => row.props.some((d) => d.id === id));
}
/** Paint every mesh under g opaque TINT, on fresh materials so shared ones stay as they are. */
function tint(g) {
  const m = new THREE.MeshStandardMaterial({ color: TINT, roughness: 0.55 });
  g.traverse((o) => { if (o.isMesh) o.material = m; });
}

let S = null;
function stage() {
  if (S) return S;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const st = LAB.createStage({ canvas });
  st.renderer.setPixelRatio(1);
  st.renderer.setSize(W, H, false);
  st.camera.aspect = W / H;
  st.camera.updateProjectionMatrix();
  return (S = { st, mat: LAB.createMaterials(st), canvas });
}

/** Frame box b from the sheet's angle. */
function aim(cam, b, k = 1.05) {
  const c = b.getCenter(new THREE.Vector3()), r = Math.max(4, b.getSize(new THREE.Vector3()).length() / 2);
  const dir = new THREE.Vector3(Math.sin(AZ) * Math.cos(EL), Math.sin(EL), Math.cos(AZ) * Math.cos(EL));
  const d = (r / Math.sin((cam.fov * Math.PI / 180) / 2)) * k;
  cam.position.copy(c).addScaledVector(dir, d);
  cam.near = Math.max(0.1, d - r * 3); cam.far = d + r * 4;
  cam.lookAt(c);
  cam.updateProjectionMatrix();
}

/** One row: build, pose each frame, render. → { label, cells: [{ name, u, img }], error } */
async function renderRow(row) {
  const { st, mat } = stage();
  const root = new THREE.Group();
  st.scene.add(root);
  const out = { label: row.label, cells: [], error: null };
  try {
    const B = buildBench(toSpec(specOf(row)), mat, root);
    B.dropMat = mat.make.liquid(0x5aa9e6, 0.85);
    const F = framesOf(row, B, root);
    const tool = B.props[toolOf(row)];
    if (tool) tint(tool.dropper || tool.group);
    const ids = row.props.map((d) => d.id);
    const box = new THREE.Box3(), tmp = new THREE.Box3();
    for (const f of F.frames) {
      F.pose(f.k);
      root.updateMatrixWorld(true);
      for (const id of ids) { const p = B.props[id]; if (p) { tmp.setFromObject(p.group); if (!tmp.isEmpty()) box.union(tmp); } }
    }
    // close: the prop acted on or into, as it stands at the start, where contact breaks show
    const fid = focusOf(row), near = new THREE.Box3();
    F.pose(F.frames[0].k);
    root.updateMatrixWorld(true);
    if (fid && B.props[fid]) near.setFromObject(B.props[fid].group);
    if (near.isEmpty()) near.copy(box);
    near.expandByScalar(1);
    for (const [strip, b, k] of [['cells', box, 1.05], ['close', near, 0.85]]) {
      aim(st.camera, b, k);
      out[strip] = [];
      for (const f of F.frames) {
        F.pose(f.k);
        root.updateMatrixWorld(true);
        st.renderer.render(st.scene, st.camera);
        out[strip].push({ name: f.name, u: f.u, img: await createImageBitmap(st.renderer.domElement) });
      }
    }
    F.v.dispose?.();
  } catch (e) {
    out.error = e.message;
    console.error(row.label, e);
  }
  st.scene.remove(root);
  LAB.disposeTree(root);
  return out;
}

/** The sheet for one verb: a PNG data URL and what each row did. */
export async function render(verb) {
  await library();
  const rows = [];
  for (const row of ROWS[verb]) rows.push(await renderRow(row));
  const ncol = Math.max(1, ...rows.map((r) => r.cells.length));
  const HEAD = 34, RH = 2 * (H + PAD) + 8;   // a row: the wide strip over the close one
  const cv = document.createElement('canvas');
  cv.width = LABEL + ncol * (W + PAD) + PAD; cv.height = HEAD + rows.length * RH + PAD;
  const g = cv.getContext('2d');
  g.fillStyle = '#f4f2ee'; g.fillRect(0, 0, cv.width, cv.height);
  g.fillStyle = '#17181a'; g.font = '600 18px system-ui, sans-serif'; g.textBaseline = 'middle';
  g.fillText(verb, 12, HEAD / 2 + 2);
  rows.forEach((r, i) => {
    const y = HEAD + i * RH;
    if (i) { g.fillStyle = '#d6d3cc'; g.fillRect(0, y - 5, cv.width, 2); }
    g.fillStyle = '#17181a'; g.font = '600 13px system-ui, sans-serif'; g.textBaseline = 'top';
    wrap(g, r.label, 10, y + 8, LABEL - 18, 17);
    g.fillStyle = '#6b6b6b'; g.font = '12px system-ui, sans-serif';
    g.fillText('close-up', 10, y + H + PAD + 8);
    if (r.error) { g.fillStyle = '#b91c1c'; g.font = '12px ui-monospace, monospace'; wrap(g, r.error, LABEL, y + 10, ncol * (W + PAD) - 20, 16); }
    [r.cells, r.close].forEach((strip, s) => (strip || []).forEach((c, j) => {
      const x = LABEL + j * (W + PAD), yy = y + s * (H + PAD);
      g.drawImage(c.img, x, yy, W, H);
      g.fillStyle = 'rgba(255,255,255,.82)'; g.fillRect(x, yy, 128, 20);
      g.fillStyle = '#17181a'; g.font = '11px ui-monospace, monospace'; g.textBaseline = 'middle';
      g.fillText(`${c.name} u=${c.u.toFixed(2)}`, x + 5, yy + 10);
    }));
  });
  return { png: cv.toDataURL('image/png'), rows: rows.map((r) => ({ label: r.label, cols: r.cells.map((c) => c.name), error: r.error })) };
}

function wrap(g, text, x, y, w, lh) {
  let line = '';
  for (const word of String(text).split(/\s+/)) {
    const next = line ? line + ' ' + word : word;
    if (g.measureText(next).width > w && line) { g.fillText(line, x, y); y += lh; line = word; } else line = next;
  }
  if (line) g.fillText(line, x, y);
}
