/* Every prop in the library, for the gallery (gallery.html) and the prop viewer
 * (props.html). Add a prop here when you add it to Lab/props, and both pages show it.
 *
 *   { key, group, name, file, call, desc, make(mat), controls[] }
 *   control: { label, min, max, step, value, unit, set(prop, v) } or { toggle, label, value, set(prop, on) }
 *
 * make() returns the prop resting on y = 0; the pages apply each control's value
 * as the starting state.
 */
import {
  Q, SYRINGE_ML, SYRINGE_BOT,
  makeBeaker, makeCup, makeSyringe, makePipette, makeSerologicalPipette, makeDish, makeRod, makeTray, makeLamp, makeTimer, makeAnalyzer, makePunch,
  makeJar, makeJarLid, makeScoop, makeSqueezeBottle, makeWorkMat, makePaperTowel,
  makeTestTube, makeTubeRack, makeFunnel, makeZipBag, makeIVBag, makeReagentBottle, makeIceBath, makeSkewer,
  makeStrawberry, makeCalyx, makePlate, makeBowl, makeDnaPrecipitate, makeWasteBin, makeLeaf, makeLeafDisk,
  makeMicroTube, makeAgarPlate, makeLoop, makeToolHolder, makeWaterBath, makeUvLamp, makeBenchCard,
  makeOnion, makeScalpel, makeForceps, makePencil, makeSlide, makeCoverslip, makeFilterPaper, makePaperDisk, makeMicroscope,
  makeGelBox, makeAgaroseGel, makeGelComb, makePowerSupply, makeTransilluminator, makeMicropipette, makeTipBox, makePipetteStand, makePipetteRack,
  makeHotPlate, makeMicrocentrifuge, makeWatchGlass, makeDropperBottle,
  makeFly, makeNozzleBottle, makeTypingTray, makeStirStick, makeStickCup, makeEgg, makeBalance,
  makePea, makePeaPod, makePeaFlower, makePot, makePeaPlant, makePlantTag, makeBrush, makePollinationBag,
} from '../lab.js';
import { V3, toLinear, makeChromaStrip, makeChromaTube, makeCoin, makeRuler, makeSpectrophotometer, makeCuvette, makeFlyVial, makeFlySwarm, makeFlyPad, makeCO2Gun, makeStereoScope, makeMorgue } from '../lab.js';

// fly room demos: a 3 red : 1 white brood, adults half each sex, and a pile of knocked-out flies
const flyEyes = (n) => Array.from({ length: n }, (_, i) => (i % 4 === 3 ? 'white' : 'red'));
const flyAdults = (n) => Array.from({ length: n }, (_, i) => ({ id: i, sex: i % 2 ? 'm' : 'f', eye: i % 4 === 3 ? 'white' : 'red' }));
function flyPile(swarm, n, r, y = 0) {
  swarm.count = 0;
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996, d = r * Math.sqrt((i + 0.5) / n);
    swarm.set(i, V3(Math.cos(a) * d, y, Math.sin(a) * d), Q(0, i * 1.7, 0), { sex: i % 2 ? 'm' : 'f', eye: i % 4 === 3 ? 'white' : 'red' });
  }
  swarm.commit();
}

// chromatography demo: spinach pigments in 9:1 petroleum ether : acetone (pigments/model.js is the lab's copy)
const DEMO_PIGMENTS = [['#f0a020', 0.95, 0.32], ['#e2cc22', 0.71, 0.42], ['#1e8c63', 0.55, 1.0], ['#8aa43a', 0.41, 0.38]];
function stripDemo(s, o) {
  const d = (s.demo = Object.assign(s.demo || { front: 0, line: 1, mark: false }, o));
  const run = Math.max(0, d.front - s.origin);
  s.setPigment(d.line);
  s.setWet(d.front);
  s.setBands(DEMO_PIGMENTS.map(([color, rf, amount]) => ({ color, y: s.origin + rf * run, sigma: 0.07 + 0.042 * Math.sqrt(rf * run), amount: amount * d.line })), { color: '#5d6a35', amount: 0.25 * d.line });
  s.setFrontMark(d.mark && d.front > s.origin ? d.front : null);
}

// spectrophotometry demos: DPIP blue fading as it is reduced, over the chloroplast suspension's green
const mixHex = (a, b, t) => { const p = (h, k) => (h >> k) & 255, m = (k) => Math.round(p(a, k) + (p(b, k) - p(a, k)) * t); return (m(16) << 16) | (m(8) << 8) | m(0); };
function cuvetteDemo(c, o) {
  const d = (c.demo = Object.assign(c.demo || { ox: 1, chl: 0.35, tint: '#7fae4a' }, o));
  const base = mixHex(toLinear('#f2f6f8'), toLinear(d.tint), Math.min(1, d.chl * 1.8));
  c.liquid.setColor(mixHex(base, toLinear('#2f52c9'), d.ox * 0.97));
  c.liquid.setCloud(d.chl * 0.3);
}
function spectroDemo(s, o) {
  const d = (s.demo = Object.assign(s.demo || { nm: 605, abs: false, T: 42.3, on: true }, o));
  const value = !d.on ? null : d.abs ? 2 - Math.log10(Math.max(d.T, 0.01)) : d.T;
  s.setReading({ nm: d.nm, mode: d.abs ? 'Abs' : '%T', value });
}

const slider = (label, min, max, step, value, unit, set) => ({ label, min, max, step, value, unit, set });
const toggle = (label, value, set) => ({ toggle: true, label, value, set });
const syringeFill = (s, v) => { s.setVol(v); s.setPlunger(SYRINGE_BOT + v * SYRINGE_ML + 0.4); };

export const PROPS = [
  { key: 'beaker', group: 'Glassware', name: 'Beaker 250 mL', file: 'glassware.js',
    call: "makeBeaker(mat, { label: 'Water', sub: 'control' })",
    desc: 'Glass beaker with printed graduations and a tape label. liquid.setVolume(mL) matches the printed scale; the surface stays level when you tilt it, and setCloud() clouds it with undissolved powder.',
    make: (mat) => makeBeaker(mat, { label: 'Water', sub: 'control' }),
    controls: [slider('Volume', 0, 300, 1, 199, 'mL', (p, v) => p.liquid.setVolume(v)), slider('Tilt', 0, 1.2, 0.01, 0, 'rad', (p, v) => { p.group.rotation.z = -v; }), slider('Cloud', 0, 1, 0.01, 0, '', (p, v) => p.liquid.setCloud(v))] },
  { key: 'beaker50', group: 'Glassware', name: 'Beaker 50 mL', file: 'glassware.js',
    call: "makeBeaker(mat, { r: 2.2, h: 4.8, cap: 50, label: 'Soap 1%' })",
    desc: 'The same beaker at a smaller size, with a yellow soap solution.',
    make: (mat) => makeBeaker(mat, { r: 2.2, h: 4.8, level: 1.9, cap: 50, label: 'Soap 1%', color: '#ca8a04', liquidColor: 0xe0d64a }),
    controls: [slider('Volume', 0, 60, 0.5, 25, 'mL', (p, v) => p.liquid.setVolume(v)), slider('Cloud', 0, 1, 0.01, 0, '', (p, v) => p.liquid.setCloud(v))] },
  { key: 'dish', group: 'Glassware', name: 'Petri dish', file: 'glassware.js', call: 'makeDish(mat)',
    desc: 'Glass petri dish. Its center anchor is where samples go.', make: (mat) => makeDish(mat), controls: [] },
  { key: 'rod', group: 'Glassware', name: 'Stirring rod', file: 'tools.js', call: 'makeRod(mat)',
    desc: 'Glass stirring rod, 18 cm. Built standing up; shown here lying on the bench.',
    make: (mat) => { const r = makeRod(mat); r.group.rotation.z = Math.PI / 2; r.group.position.y = 0.24; return r; }, controls: [] },
  { key: 'cup', group: 'Plastic', name: 'Plastic cup', file: 'glassware.js', call: "makeCup(mat, { label: 'Cup A', sub: 'sample' })",
    desc: 'Clear tapered cup. liquid.setVolume(mL) solves for the height in the taper.',
    make: (mat) => { const c = makeCup(mat, { label: 'Cup A', sub: 'sample', color: '#16a34a' }); c.liquid.setVolume(150); return c; },
    controls: [slider('Volume', 0, 300, 1, 150, 'mL', (p, v) => p.liquid.setVolume(v))] },
  { key: 'wastebin', group: 'Plastic', name: 'Waste bin', file: 'surfaces.js', call: "makeWasteBin(mat, { label: 'WASTE', symbol: null })",
    desc: 'Red plastic waste bin (from BloodType). Defaults to a BIOHAZARD label with the symbol.',
    make: (mat) => makeWasteBin(mat), controls: [] },
  { key: 'syringe', group: 'Plastic', name: 'Syringe 10 mL', file: 'tools.js', call: 'makeSyringe(mat)',
    desc: 'Plastic syringe with a printed mL scale, a removable plunger and a tip cap. Origin at the nozzle.',
    make: (mat) => makeSyringe(mat),
    controls: [slider('Volume', 0, 10, 0.1, 4, 'mL', syringeFill), toggle('Tip cap', false, (p, on) => { p.cap.visible = on; })] },
  { key: 'pipette', group: 'Plastic', name: 'Transfer pipette', file: 'tools.js', call: 'makePipette(mat)',
    desc: 'LDPE transfer pipette. Origin at the tip, bulb up.',
    make: (mat) => makePipette(mat),
    controls: [slider('Fluid', 0, 5, 0.05, 2, 'cm', (p, v) => p.setFluid(v)), slider('Squeeze', 0, 1, 0.01, 0, '', (p, v) => p.setSqueeze(v))] },
  { key: 'serological', group: 'Plastic', name: 'Serological pipette 10 mL', file: 'tools.js', call: 'makeSerologicalPipette(mat)',
    desc: 'Disposable 10 mL serological pipette in a thumbwheel pump. Scale reads 0 at the top to 10 at the tip; orange band is the 10 mL code. Origin at the tip.',
    make: (mat) => makeSerologicalPipette(mat),
    controls: [slider('Fill', 0, 10, 0.1, 6, 'mL', (p, v) => p.setFill(v, 0x5aa9e6)), slider('Wheel', 0, 1, 0.01, 0.6, '', (p, v) => p.setWheel(v))] },
  { key: 'tray', group: 'Plastic', name: 'Tray', file: 'surfaces.js', call: 'makeTray(mat)',
    desc: 'Shallow sky-blue plastic tray for syringes and small tools.', make: (mat) => makeTray(mat), controls: [] },
  { key: 'jar', group: 'Reagents', name: 'Powder jar', file: 'bottles.js', call: "makeJar(mat, { ingredient: 'bakingSoda' })",
    desc: 'Open jar of white powder, coloured by ingredient (props/ingredients.js). dome is the powder surface.', make: (mat) => makeJar(mat), controls: [] },
  { key: 'saltjar', group: 'Reagents', name: 'Salt jar', file: 'bottles.js', call: "makeJar(mat, { ingredient: 'salt' })",
    desc: 'The same jar for table salt. Every ingredient has its own colour.', make: (mat) => makeJar(mat, { ingredient: 'salt' }), controls: [] },
  { key: 'yeastjar', group: 'Reagents', name: 'Yeast jar', file: 'bottles.js', call: "makeJar(mat, { ingredient: 'yeast' })",
    desc: 'Active dry baker\'s yeast: ochre jar, brown label, tan granules.', make: (mat) => makeJar(mat, { ingredient: 'yeast' }), controls: [] },
  { key: 'jarlid', group: 'Reagents', name: 'Jar lid', file: 'bottles.js', call: "makeJarLid(mat, { ingredient: 'bakingSoda' })",
    desc: 'Screw lid in the ingredient\'s label colour.', make: (mat) => makeJarLid(mat), controls: [] },
  { key: 'scoop', group: 'Reagents', name: 'Scoop', file: 'tools.js', call: 'makeScoop(mat)',
    desc: 'Steel scoop lying along +x. The bowl is at the origin.',
    make: (mat) => { const s = makeScoop(mat); s.group.position.y = 0.38; return s; },
    controls: [toggle('Powder heap', false, (p, on) => { p.heap.visible = on; })] },
  { key: 'squeeze', group: 'Reagents', name: 'Squeeze bottle', file: 'bottles.js', call: 'makeSqueezeBottle(mat)',
    desc: 'Dish soap squeeze bottle with a nozzle anchor.', make: (mat) => makeSqueezeBottle(mat), controls: [] },
  { key: 'lamp', group: 'Equipment', name: 'Desk lamp', file: 'equipment.js', call: 'makeLamp(mat)',
    desc: 'Teal desk lamp with a working spotlight and a yellow glow. The head reaches 24 cm forward of the base.',
    make: (mat) => makeLamp(mat),
    controls: [slider('Light', 0, 1, 0.01, 1, '', (p, v) => p.setOn(v)), slider('Switch', 0, 1, 0.01, 1, '', (p, v) => p.setLever(v))] },
  { key: 'analyzer', group: 'Equipment', name: 'Blood analyzer', file: 'equipment.js', call: 'makeAnalyzer(mat)',
    desc: 'Benchtop blood analyzer (from Calf). anchors.port is the sample port on top. setScreen({ title, progress, rows }) shows a run bar, then rows of { name, value, unit, flag }.',
    make: (mat) => { const a = makeAnalyzer(mat); a.setScreen({ title: 'RESULTS', rows: [{ name: 'Na⁺', value: 110, unit: 'mEq/L', flag: 'L' }, { name: 'K⁺', value: 5.1, unit: 'mEq/L' }] }); return a; },
    controls: [slider('Run', 0, 1, 0.01, 1, '', (p, v) => p.setScreen(v < 1 ? { title: 'ANALYZING', progress: v } : { title: 'RESULTS', rows: [{ name: 'Na⁺', value: 110, unit: 'mEq/L', flag: 'L' }] }))] },
  { key: 'timer', group: 'Equipment', name: 'Lab timer', file: 'equipment.js', call: 'makeTimer(mat)',
    desc: 'Digital timer. draw(seconds, running) repaints the screen.',
    make: (mat) => makeTimer(mat),
    controls: [slider('Time', 0, 3599, 1, 754, 's', (p, v) => { p._sec = v; p.draw(v, !!p._run); }),
               toggle('Running', true, (p, on) => { p._run = on; p.draw(p._sec || 0, on); })] },
  { key: 'punch', group: 'Equipment', name: 'Hole punch', file: 'tools.js', call: 'makePunch(mat)',
    desc: 'Single-hole punch lying flat. The die (cutting point) is at the origin.',
    make: (mat) => { const p = makePunch(mat); p.group.position.y = 0.95; return p; },
    controls: [slider('Press', 0, 1, 0.01, 0, '', (p, v) => p.setPress(v))] },
  { key: 'workmat', group: 'Bench', name: 'Work mat', file: 'surfaces.js', call: 'makeWorkMat(mat, { w: 16, d: 12 })',
    desc: 'Silicone work mat: an alternative work surface to the bench, not laid on top of it.', make: (mat) => makeWorkMat(mat, { w: 16, d: 12 }), controls: [] },
  { key: 'towel', group: 'Bench', name: 'Paper towel', file: 'surfaces.js', call: 'makePaperTowel(mat)',
    desc: 'Folded paper towel for drying and spills.', make: (mat) => makePaperTowel(mat), controls: [] },
  { key: 'tube', group: 'Glassware', name: 'Test tube', file: 'glassware.js', call: 'makeTestTube(mat)',
    desc: 'Glass test tube, 13 cm. addLayer(color) gives a liquid; setRange(f0, f1) fills it between two fractions of the height, so layers can stack (filtrate under alcohol).',
    make: (mat) => { const t = makeTestTube(mat); t.layers = [t.addLayer(0xef7593, 0.85), t.addLayer(0xc9e3fb, 0.42)]; t.layers[0].setRange(0, 0.42); t.layers[1].setRange(0.42, 0.72); return t; },
    controls: [slider('Filtrate', 0, 1, 0.01, 0.42, '', (p, v) => { p.lo = v; p.layers[0].setRange(0, v); p.layers[1].setRange(v, Math.max(v, p.hi ?? 0.72)); }),
               slider('Alcohol top', 0, 1, 0.01, 0.72, '', (p, v) => { p.hi = v; const lo = Math.min(p.lo ?? 0.42, v); p.layers[1].setRange(lo, v); })] },
  { key: 'rack', group: 'Glassware', name: 'Tube rack', file: 'racks.js', call: 'makeTubeRack(mat)',
    desc: 'Two-tier rack with posts. holes[] are the local positions tubes stand at.', make: (mat) => makeTubeRack(mat), controls: [] },
  { key: 'funnel', group: 'Glassware', name: 'Funnel + coffee filter', file: 'glassware.js', call: 'makeFunnel(mat)',
    desc: 'Glass funnel with a pleated coffee filter. Origin at the stem tip, so it drops into a tube mouth. liquid.setFraction() fills the cone.',
    make: (mat) => makeFunnel(mat), controls: [slider('Liquid', 0, 1, 0.01, 0, '', (p, v) => p.liquid.setFraction(v)), toggle('Filter paper', true, (p, on) => { p.paper.visible = on; })] },
  { key: 'bag', group: 'Plastic', name: 'Zip-top bag', file: 'bag.js', call: 'makeZipBag(mat)',
    desc: 'Lies flat with its zip on the -z edge. setPuff() inflates the pillow, liquid.setFraction() and setFoam() set the contents.',
    make: (mat) => { const b = makeZipBag(mat); b.setPuff(1.6); b.liquid.setFraction(0.6); return b; },
    controls: [slider('Puff', 0.35, 3, 0.01, 1.6, '', (p, v) => { p.setPuff(v); p.setFoam(p.foamA || 0); }),
               slider('Fill', 0, 1, 0.01, 0.6, '', (p, v) => { p.liquid.setFraction(v); p.setFoam(p.foamA || 0); }),
               slider('Foam', 0, 1, 0.01, 0, '', (p, v) => { p.foamA = v; p.setFoam(v); })] },
  { key: 'ivbag', group: 'Plastic', name: 'IV fluid bag', file: 'bag.js', call: "makeIVBag(mat, { name: '3% NaCl', sub: '500 mL', band: '#dc2626' })",
    desc: 'Lies flat, printed face up: a colour band, the fluid and its volume. Ports at +z (anchors.port), hanger hole at -z.',
    make: (mat) => makeIVBag(mat, { name: '3% NaCl', sub: '500 mL', band: '#dc2626' }), controls: [] },
  { key: 'reagentbottle', group: 'Reagents', name: 'Reagent bottle', file: 'bottles.js', call: 'makeReagentBottle(mat)',
    desc: 'Narrow-neck bottle with a printed label and a cap (isopropyl alcohol by default). anchors.spout is the neck; liquid.setFraction() fills the body.',
    make: (mat) => makeReagentBottle(mat), controls: [slider('Level', 0, 1, 0.01, 0.8, '', (p, v) => p.liquid.setFraction(v)), slider('Tilt', 0, 1.6, 0.01, 0, 'rad', (p, v) => { p.group.rotation.z = v; p.liquid.setPour(v / 1.6); }), toggle('Cap', true, (p, on) => { p.cap.visible = on; })] },
  { key: 'dropperbottle', group: 'Reagents', name: 'Dropper bottle', file: 'bottles.js', call: "makeDropperBottle(mat, { title: '1 M HCl' })",
    desc: '30 mL glass dropper bottle, from OnionRoot. dropper lifts out as its own group; setSqueeze() squeezes the bulb, setFill() fills the pipe.',
    make: (mat) => makeDropperBottle(mat), controls: [slider('Level', 0, 1, 0.01, 0.75, '', (p, v) => p.liquid.setFraction(v)), slider('Squeeze', 0, 1, 0.01, 0, '', (p, v) => p.setSqueeze(v)), slider('Lift', 0, 8, 0.1, 0, 'cm', (p, v) => { p.dropper.position.y = 5.88 + v; p.setFill(v > 0 ? 0.8 : 0); })] },
  { key: 'watchglass', group: 'Glassware', name: 'Watch glass', file: 'glassware.js', call: 'makeWatchGlass(mat)',
    desc: 'Shallow 9 cm watch glass, from OnionRoot. liquid.setLevel(cm) fills it from the centre out.',
    make: (mat) => makeWatchGlass(mat), controls: [slider('Level', 0, 1, 0.01, 0.45, 'cm', (p, v) => p.liquid.setLevel(v))] },
  { key: 'icebath', group: 'Equipment', name: 'Ice bath', file: 'kitchen.js', call: 'makeIceBath(mat)',
    desc: 'Glass bowl of ice water with cubes, for keeping a reagent cold.', make: (mat) => makeIceBath(mat), controls: [] },
  { key: 'skewer', group: 'Hand tools', name: 'Wooden skewer', file: 'tools.js', call: 'makeSkewer(mat)',
    desc: 'Wooden skewer, 15 cm. Origin at the pointed tip; shown here lying on the bench.',
    make: (mat) => { const s = makeSkewer(mat); s.group.quaternion.copy(Q(0, 0, Math.PI / 2)); s.group.position.y = 0.17; return s; }, controls: [] },
  { key: 'strawberry', group: 'Food', name: 'Strawberry', file: 'specimens.js', call: 'makeStrawberry(mat, { calyx: true })',
    desc: 'Ripe strawberry with seeds set into the skin. Origin at the tip; seed changes the shape and seed pattern. Shown lying on its side.',
    make: (mat) => { const s = makeStrawberry(mat, { calyx: true }); s.group.quaternion.copy(Q(0, 0, Math.PI / 2)); s.group.position.y = 2.05; return s; },
    controls: [toggle('Calyx', true, (p, on) => { p.calyx.group.visible = on; })] },
  { key: 'calyx', group: 'Food', name: 'Calyx', file: 'specimens.js', call: 'makeCalyx(mat)',
    desc: 'The green sepals and stem, on their own. minY says how far the tips hang below the origin.',
    make: (mat) => { const c = makeCalyx(mat); c.group.position.y = -c.minY + 0.05; return c; }, controls: [] },
  { key: 'egg', group: 'Food', name: 'Egg', file: 'animals.js', call: 'makeEgg(mat)',
    desc: 'Hen\'s egg lying on its side, origin at its centre. setShell(d) dissolves the shell in patches; then the membranes show the yolk through. setShape and setSize swell or shrivel it (Egg osmosis lab).',
    make: (mat) => { const e = makeEgg(mat); e.group.position.y = e.bottom() + 0.02; return e; },
    controls: [
      slider('Shell', 0, 1, 0.01, 0, '', (p, v) => p.setShell(v)),
      slider('Size', 0.7, 1.15, 0.01, 1, '', (p, v) => { p.setSize(v); p.group.position.y = p.bottom() + 0.02; }),
      slider('Swell', 0, 1, 0.01, 0, '', (p, v) => p.setShape({ swell: v })),
      slider('Shrivel', 0, 1, 0.01, 0, '', (p, v) => p.setShape({ wrinkle: v, sag: v })),
    ] },
  { key: 'balance', group: 'Equipment', name: 'Top-loading balance', file: 'measuring.js', call: 'makeBalance(mat)',
    desc: 'Digital balance, 0.1 g. show(grams) prints the reading; anchors.pan is the top of the pan.',
    make: (mat) => makeBalance(mat),
    controls: [slider('Reading', 0, 100, 0.1, 0, 'g', (p, v) => p.show(v > 0 ? v : null))] },
  { key: 'plate', group: 'Food', name: 'Plate', file: 'kitchen.js', call: 'makePlate(mat)',
    desc: 'Sage china plate, 9 cm.', make: (mat) => makePlate(mat), controls: [] },
  { key: 'bowl', group: 'Food', name: 'Bowl', file: 'kitchen.js', call: 'makeBowl(mat)',
    desc: 'Cornflower serving bowl, 10.6 cm.', make: (mat) => makeBowl(mat), controls: [] },
  { key: 'dna', group: 'Results', name: 'DNA precipitate', file: 'specimens.js', call: 'makeDnaPrecipitate(mat)',
    desc: 'White DNA strands that form where alcohol meets the filtrate, then wind into a glob on a skewer. set(appear, wind).',
    make: (mat) => { const d = makeDnaPrecipitate(mat); d.state = [1, 0]; d.set(1, 0); d.group.position.y = 1.2; return d; },
    controls: [slider('Appear', 0, 1, 0.01, 1, '', (p, v) => { p.state[0] = v; p.set(p.state[0], p.state[1]); }),
               slider('Wind', 0, 1, 0.01, 0, '', (p, v) => { p.state[1] = v; p.set(p.state[0], p.state[1]); p.glob.material.opacity = 0.55 * Math.max(0, (v - 0.35) / 0.55); })] },
  { key: 'leaf', group: 'Specimens', name: 'Spinach leaf', file: 'specimens.js', call: 'makeLeaf(mat, { seed: 1 })',
    desc: 'Spinach leaf lying flat, with 20 punch spots. punchHole(spot) cuts a disk out of it.',
    make: (mat) => { const l = makeLeaf(mat, { seed: 1 }); l.group.position.y = 0.2; return l; },
    controls: [slider('Holes punched', 0, 20, 1, 0, '', (p, v) => { p._n = p._n || 0; while (p._n < v) p.punchHole(p.spots[p._n++]); })] },
  { key: 'leafdisk', group: 'Specimens', name: 'Leaf disk', file: 'specimens.js', call: 'makeLeafDisk(mat, { shade: 0 })',
    desc: 'A 6 mm disk punched from the leaf. setInfiltrated(true) darkens it, as when water replaces the air inside.',
    make: (mat) => { const d = makeLeafDisk(mat); d.group.position.y = 0.03; return d; },
    controls: [toggle('Infiltrated', false, (p, on) => p.setInfiltrated(on))] },
  { key: 'microtube', group: 'Plastic', name: 'Microcentrifuge tube', file: 'glassware.js', call: "makeMicroTube(mat, { label: '+' })",
    desc: '1.5 mL snap-cap tube, 5.2 cm tall, from Ecoli. Origin at the tip. setCap(0..1) flips the cap open on its hinge; liquid works like every other container.',
    make: (mat) => { const t = makeMicroTube(mat, { label: '+' }); t.liquid.setLevel(2.3); return t; },
    controls: [slider('Cap', 0, 1, 0.01, 0, '', (p, v) => p.setCap(v)), slider('Level', 0, 4.8, 0.05, 2.3, 'cm', (p, v) => p.liquid.setLevel(v))] },
  { key: 'agarplate', group: 'Culture', name: 'Agar plate', file: 'culture.js', call: 'makeAgarPlate(mat, { colonies: 46, glow: true })',
    desc: 'Petri dish of agar with a lid, from Ecoli. Colonies (or a streak, or a lawn) grow in with setGrowth(); with glow: true they fluoresce green under UV (setGlow).',
    make: (mat) => makeAgarPlate(mat, { colonies: 46, glow: true, seed: 4 }),
    controls: [slider('Lid', 0, 1, 0.01, 0, '', (p, v) => p.setLid(v)), slider('Growth', 0, 1, 0.01, 1, '', (p, v) => p.setGrowth(v)), slider('UV glow', 0, 1, 0.01, 0, '', (p, v) => p.setGlow(v))] },
  { key: 'streakplate', group: 'Culture', name: 'Streak plate', file: 'culture.js', call: 'makeAgarPlate(mat, { streak: true })',
    desc: 'A starter plate of colonies along a streak.', make: (mat) => makeAgarPlate(mat, { streak: true, seed: 2, agar: '#eac77a' }), controls: [slider('Lid', 0, 1, 0.01, 0, '', (p, v) => p.setLid(v))] },
  { key: 'lawnplate', group: 'Culture', name: 'Lawn plate', file: 'culture.js', call: 'makeAgarPlate(mat, { lawn: true })',
    desc: 'Growth over the whole agar: what you get with no antibiotic.', make: (mat) => makeAgarPlate(mat, { lawn: true, seed: 5 }), controls: [slider('Growth', 0, 1, 0.01, 1, '', (p, v) => p.setGrowth(v))] },
  { key: 'loop', group: 'Hand tools', name: 'Inoculation loop', file: 'tools.js', call: 'makeLoop(mat)',
    desc: 'Disposable plastic loop, 7.5 cm, from Ecoli. Origin at the loop. setBlob() picks up a colony, setFilm() a film of liquid.',
    make: (mat) => { const l = makeLoop(mat); l.group.position.y = 0.3; return l; },
    controls: [slider('Colony', 0, 1, 0.01, 0, '', (p, v) => p.setBlob(v)), slider('Film', 0, 1, 0.01, 0, '', (p, v) => p.setFilm(v))] },
  { key: 'blockrack', group: 'Equipment', name: 'Block rack', file: 'racks.js', call: 'makeTubeRack(mat, { block: true, holes: 2, spacing: 4, holeR: 1.05 })',
    desc: 'A low block rack for microcentrifuge tubes, from Ecoli. holes[] are where the tubes stand, sunk depth cm into the block.',
    make: (mat) => makeTubeRack(mat, { block: true, holes: 2, spacing: 4, holeR: 1.05, color: 0xc3cdf4 }), controls: [] },
  { key: 'toolholder', group: 'Equipment', name: 'Tool holder', file: 'racks.js', call: 'makeToolHolder(mat)',
    desc: 'Small cup a pipette or loop stands in, from Ecoli.', make: (mat) => makeToolHolder(mat), controls: [] },
  { key: 'waterbath', group: 'Equipment', name: 'Water bath', file: 'equipment.js', call: "makeWaterBath(mat, { setpoint: '42.0' })",
    desc: 'Open tank with a float rack and a control panel, from Ecoli. slots[] are where tubes go; setActive() lights the panel; update(time) ripples the water.',
    make: (mat) => makeWaterBath(mat), controls: [toggle('Heating', false, (p, on) => p.setActive(on))] },
  { key: 'microfuge', group: 'Equipment', name: 'Microcentrifuge', file: 'equipment.js', call: 'makeMicrocentrifuge(mat)',
    desc: '12-place fixed-angle rotor for 1.5 mL tubes at 45°, hinged lid with a window. seat(tube, i) puts a tube in slot i, hinge out; slots[i].pellet is where the pellet forms. setSpeed(rpm) spins it (blurs when fast), setImbalance(k) shakes it, setScreen() shows ×g from rcf(rpm), which reads the rotor radius rMax.',
    make: (mat) => {
      const m = makeMicrocentrifuge(mat);
      [0, 6].forEach((i) => { const t = makeMicroTube(mat, { color: toLinear(i ? '#94a3b8' : '#6366f1') }); t.liquid.setLevel(2.2); m.seat(t, i); });
      return m;
    },
    controls: [
      slider('Lid', 0, 1, 0.01, 1, '', (p, v) => p.setLid(v)),
      slider('Speed', 0, 14000, 100, 0, 'rpm', (p, v) => { p.setSpeed(v); p.setScreen({ rpm: v, time: 60, running: v > 0 }); }),
      slider('Imbalance', 0, 1, 0.01, 0, '', (p, v) => p.setImbalance(v)),
      toggle('Show rpm', false, (p, on) => p.setScreen({ rpm: p.rpm, time: 60, running: p.rpm > 0, units: on ? 'rpm' : 'rcf' })),
    ] },
  { key: 'hotplate', group: 'Equipment', name: 'Hot plate', file: 'equipment.js', call: 'makeHotPlate(mat)',
    desc: 'Small hot plate, from OnionRoot. anchors.plate is the top of the plate; setHeat(0..1) glows it and lights the LED.',
    make: (mat) => makeHotPlate(mat), controls: [slider('Heat', 0, 1, 0.01, 0, '', (p, v) => p.setHeat(v))] },
  { key: 'uvlamp', group: 'Equipment', name: 'UV lamp', file: 'equipment.js', call: 'makeUvLamp(mat)',
    desc: 'Handheld UV lamp, from Ecoli, with a spotlight pointing down. Origin at the centre of its top face; setOn(0..1).',
    make: (mat) => { const l = makeUvLamp(mat); l.group.position.y = 6; return l; }, controls: [slider('On', 0, 1, 0.01, 0, '', (p, v) => p.setOn(v))] },
  { key: 'benchcard', group: 'Bench', name: 'Bench card', file: 'surfaces.js', call: "makeBenchCard(mat, { title: 'LB / amp', sub: '+ plasmid' })",
    desc: 'A printed card lying on the bench, naming what stands behind it.', make: (mat) => makeBenchCard(mat, { title: 'LB / amp', sub: '+ plasmid', subColor: '#4f46e5' }), controls: [] },
  { key: 'onion', group: 'Specimens', name: 'Onion with roots', file: 'onion.js', call: 'makeOnion(mat)',
    desc: 'Onion bulb sprouted over water, from OnionRoot. Origin at the basal plate; the roots hang below it. tip is the last 5 mm of one root, a group of its own to cut free; setTip(color, k) tints it.',
    make: (mat) => { const o = makeOnion(mat); o.group.position.y = 5; return o; },
    controls: [slider('Stain', 0, 1, 0.01, 0, '', (p, v) => p.setTip(0x6e1238, v))] },
  { key: 'scalpel', group: 'Hand tools', name: 'Scalpel', file: 'tools.js', call: 'makeScalpel(mat)',
    desc: 'Disposable scalpel, 14.5 cm: #10 blade, blue plastic handle, lying flat. Origin on the belly; edge faces -x, handle along -z.', make: (mat) => makeScalpel(mat), controls: [] },
  { key: 'forceps', group: 'Hand tools', name: 'Forceps', file: 'tools.js', call: 'makeForceps(mat)',
    desc: 'Stainless forceps, 11.5 cm, lying flat. Origin at the closed tips; the legs run along -z. setOpen(0..1) spreads the tips to 1 cm. anchors.tip is where a held disk sits.',
    make: (mat) => makeForceps(mat),
    controls: [slider('Open', 0, 1, 0.01, 0, '', (p, v) => p.setOpen(v))] },
  { key: 'pencil', group: 'Hand tools', name: 'Pencil', file: 'tools.js', call: 'makePencil(mat)',
    desc: 'HB pencil with an eraser, 17 cm. Origin at the eraser, the end that presses a coverslip. Built standing up; shown lying down.',
    make: (mat) => { const p = makePencil(mat); p.group.rotation.z = Math.PI / 2; p.group.position.set(8.4, 0.34, 0); return p; }, controls: [] },
  { key: 'slide', group: 'Microscopy', name: 'Microscope slide', file: 'microscopy.js', call: 'makeSlide(mat)',
    desc: 'Glass slide, 76 × 26 mm, with a frosted label end. setDrop() puts a drop of stain on it; setSmear() is tissue squashed out under a coverslip.',
    make: (mat) => makeSlide(mat),
    controls: [slider('Drop', 0, 1, 0.01, 1, '', (p, v) => p.setDrop(v, 0x8e1d47)), slider('Smear', 0, 1, 0.01, 0, '', (p, v) => p.setSmear(v, 0xa82d5c))] },
  { key: 'coverslip', group: 'Microscopy', name: 'Coverslip', file: 'microscopy.js', call: 'makeCoverslip(mat)',
    desc: 'Glass coverslip, 22 mm square.', make: (mat) => makeCoverslip(mat), controls: [] },
  { key: 'filterpaper', group: 'Microscopy', name: 'Filter paper', file: 'microscopy.js', call: 'makeFilterPaper(mat)',
    desc: 'A 3 cm square of filter paper. setSpot() is stain it has soaked up.', make: (mat) => makeFilterPaper(mat),
    controls: [slider('Spot', 0, 1, 0.01, 0, '', (p, v) => p.setSpot(v, 0x8e1d47))] },
  { key: 'paperdisk', group: 'Microscopy', name: 'Paper disk', file: 'microscopy.js', call: 'makePaperDisk(mat)',
    desc: 'Filter paper disk from a 1/4 inch punch, 6.4 mm across. Origin at its centre, lying flat. setSoak() takes up yeast suspension; setBubbles() grows O2 bubbles on both faces and the rim.',
    make: (mat) => { const d = makePaperDisk(mat); d.group.position.y = 0.06; return d; },
    controls: [slider('Soak', 0, 1, 0.01, 0, '', (p, v) => p.setSoak(v)), slider('Bubbles', 0, 1, 0.01, 0, '', (p, v) => p.setBubbles(v))] },
  { key: 'microscope', group: 'Microscopy', name: 'Compound microscope', file: 'microscopy.js', call: 'makeMicroscope(mat)',
    desc: 'Compound light microscope, about 40 cm, from OnionRoot: lamp, mechanical stage, four objectives on a revolving nosepiece, binocular head. anchors.stage is where a slide goes.',
    make: (mat) => makeMicroscope(mat),
    controls: [slider('Lamp', 0, 1, 0.01, 0, '', (p, v) => p.setLamp(v)), slider('Nosepiece', 0, 6.28, 0.01, 0, 'rad', (p, v) => { p.nose.rotation.y = v; })] },
  { key: 'gelbox', group: 'Electrophoresis', name: 'Gel box', file: 'electrophoresis.js', call: 'makeGelBox(mat)',
    desc: 'Mini gel box, 10.2 × 21 cm, from Gel. Long axis z: black (−) electrode at −z, red (+) at +z. setBuffer(cm) fills it; setCurrent(0..1) and update(time) bubble the electrodes, twice as many at the cathode. Its lid is a group you can move.',
    make: (mat) => { const b = makeGelBox(mat); b.setBuffer(3); return b; },
    controls: [slider('Buffer', 0, 4, 0.05, 3, 'cm', (p, v) => p.setBuffer(v)), toggle('Lid', true, (p, on) => { p.lid.visible = on; })] },
  { key: 'agarosegel', group: 'Electrophoresis', name: 'Agarose gel', file: 'electrophoresis.js', call: 'makeAgaroseGel(mat, { lanes: 5 })',
    desc: 'Agarose gel, 7 × 10 × 0.6 cm, wells at −z. setLanes([{ loaded, dyes, bands }]) paints loading dye and bands; setStain(0..1) fades the bands in as an additive glow, for the transilluminator.',
    make: (mat) => {
      const g = makeAgaroseGel(mat);
      g.setLanes(g.laneX.map((_, i) => ({ loaded: 0, dyes: [{ d: 5, color: '#3730a3', a: 0.8 }, { d: 2.2, color: '#0e7490', a: 0.8 }], bands: [1.6 + i * 0.3, 3, 4.6 - i * 0.2].map((d) => ({ d, a: 0.8, w: 0.12 })) })));
      return g;
    },
    controls: [slider('Stain', 0, 1, 0.01, 0, '', (p, v) => p.setStain(v))] },
  { key: 'gelcomb', group: 'Electrophoresis', name: 'Gel comb', file: 'electrophoresis.js', call: 'makeGelComb(mat, { xs: gel.laneX })',
    desc: 'Well comb: one tooth per lane. Origin at the teeth bottoms.', make: (mat) => makeGelComb(mat), controls: [] },
  { key: 'powersupply', group: 'Electrophoresis', name: 'Power supply', file: 'electrophoresis.js', call: 'makePowerSupply(mat)',
    desc: 'Electrophoresis power supply, 14 × 10 cm: screen, rocker switch, black and red jacks. setDisplay({ on, volts, mA, time }).',
    make: (mat) => makePowerSupply(mat),
    controls: [toggle('On', false, (p, on) => p.setDisplay({ on, volts: 100, mA: 64 }))] },
  { key: 'transilluminator', group: 'Electrophoresis', name: 'Blue-light transilluminator', file: 'electrophoresis.js', call: 'makeTransilluminator(mat)',
    desc: 'Blue-light box with an amber filter on a hinge. setOn(0..1) lights the window; setCover(0..1) lowers the filter.',
    make: (mat) => makeTransilluminator(mat),
    controls: [slider('Light', 0, 1, 0.01, 0, '', (p, v) => p.setOn(v)), slider('Filter', 0, 1, 0.01, 0, '', (p, v) => p.setCover(v))] },
  { key: 'micropipette', group: 'Plastic', name: 'Micropipette', file: 'micropipette.js', call: "makeMicropipette(mat, { size: 'P20', volume: 10 })",
    desc: 'Adjustable micropipette, P10 · P20 · P200 · P1000, 19 cm without a tip. Origin at the tip point. setPlunger(k): 0.75 first stop, 1 second. setEject(k), setTip(on), setFill(f) fills to the height f of the set volume reaches in the tip, setVolume(µL).',
    make: (mat) => { const p = makeMicropipette(mat); p.setFill(1); return p; },
    controls: [slider('Volume', 2, 20, 0.1, 10, 'µL', (p, v) => p.setVolume(v)), slider('Plunger', 0, 1, 0.01, 0, '', (p, v) => p.setPlunger(v)), slider('Eject', 0, 1, 0.01, 0, '', (p, v) => p.setEject(v)), slider('Fill', 0, 1, 0.01, 1, '', (p, v) => p.setFill(v)), toggle('Tip', true, (p, on) => p.setTip(on))] },
  { key: 'tipbox', group: 'Plastic', name: 'Pipette tip box', file: 'micropipette.js', call: 'makeTipBox(mat)',
    desc: 'Box of 96 tips, lid hinged open. tips[i] is a tip point; setTaken(n) empties the first n holes.',
    make: (mat) => makeTipBox(mat),
    controls: [slider('Taken', 0, 96, 1, 0, '', (p, v) => p.setTaken(v))] },
  { key: 'pipettestand', group: 'Plastic', name: 'Pipette stand', file: 'micropipette.js', call: 'makePipetteStand(mat)',
    desc: 'One micropipette hangs on its upright by the finger hook. rest(pip) is where the pipette goes.',
    make: (mat) => { const s = makePipetteStand(mat), p = makeMicropipette(mat); p.setTip(false); p.group.position.copy(s.rest(p)); s.group.add(p.group); return s; }, controls: [] },
  { key: 'pipetterack', group: 'Plastic', name: 'Pipette rack', file: 'micropipette.js', call: 'makePipetteRack(mat, { slots: 3 })',
    desc: 'Linear rack: pipettes hang on the bar by their hooks. hang(pip, i) adds one at slot i; rest(pip, i) and ry place one by hand.',
    make: (mat) => { const r = makePipetteRack(mat, { slots: 3 }); ['P20', 'P200', 'P1000'].forEach((size, i) => { const p = makeMicropipette(mat, { size }); p.setTip(false); r.hang(p, i); }); return r; }, controls: [] },
  { key: 'nozzlebottle', group: 'Reagents', name: 'Nozzle dropper bottle', file: 'bottles.js', call: "makeNozzleBottle(mat, { title: 'Anti-A' })",
    desc: 'Squeeze bottle with a pointed nozzle, from BloodType: antisera and blood samples. anchors.tip is where a drop forms.',
    make: (mat) => makeNozzleBottle(mat), controls: [slider('Level', 0, 1, 0.01, 0.7, '', (p, v) => p.liquid.setFraction(v))] },
  { key: 'typingtray', group: 'Plastic', name: 'Blood typing tray', file: 'serology.js', call: "makeTypingTray(mat, { name: 'Mother' })",
    desc: 'Three-well tray (A, B, Rh), from BloodType. wells[i].set({ blood, serum, mixed, clump, swirl, amount }) draws a drop, stirring, and agglutination.',
    make: (mat) => { const t = makeTypingTray(mat, { name: 'Mother' }); t.wells.forEach((w) => w.set({ blood: true, serum: true })); return t; },
    controls: [slider('Mixed', 0, 1, 0.01, 0, '', (p, v) => p.wells.forEach((w) => w.set({ mixed: v, swirl: v * 6 }))), slider('Clump A', 0, 1, 0.01, 0, '', (p, v) => p.wells[0].set({ clump: v })), slider('Clump Rh', 0, 1, 0.01, 0, '', (p, v) => p.wells[2].set({ clump: v })), slider('Ring', 0, 1, 0.01, 0, '', (p, v) => p.wells[1].setRing(v))] },
  { key: 'stirstick', group: 'Plastic', name: 'Stir stick', file: 'serology.js', call: 'makeStirStick(mat)',
    desc: 'Flat plastic stir stick, 9 cm. setTip(hex) stains its end.', make: (mat) => makeStirStick(mat),
    controls: [toggle('Blood on tip', false, (p, on) => p.setTip(on ? '#6a0711' : null))] },
  { key: 'stickcup', group: 'Plastic', name: 'Cup of stir sticks', file: 'serology.js', call: 'makeStickCup(mat)',
    desc: 'White cup with a red band holding a bunch of stir sticks (sticks[]).', make: (mat) => makeStickCup(mat), controls: [] },
  { key: 'pot', group: 'Plants', name: 'Plant pot', file: 'garden.js', call: "makePot(mat, { label: 'yy', sub: 'green seeds' })",
    desc: 'Terracotta pot, 13 cm across and 11 tall, rolled rim, dark potting mix. Origin at the base; anchors.soil is the centre of the soil, where a plant goes. color tints the clay; label puts tape on the front.',
    make: (mat) => makePot(mat, { label: 'yy', sub: 'green seeds' }), controls: [] },
  { key: 'peaPlant', group: 'Plants', name: 'Pea plant', file: 'plants.js', call: 'makePeaPlant(mat, { seed: 3, sites: 4 })',
    desc: 'Garden pea on a bamboo cane, shown in a pot. Leafy stipules at each node, pinnate leaves ending in tendrils, white flowers in the upper axils. setGrowth(g): 0.05 hooked shoot, to 0.6 node by node, 0.6-0.8 buds and flowers, then pods swell and dry. sites[i] hold a flower and a pod; setManual(true) leaves them to you. Origin where the stem leaves the soil.',
    make: (mat) => { const pot = makePot(mat); const p = makePeaPlant(mat, { seed: 3, sites: 4, peas: [['Y', 'y', 'Y', 'Y', 'y'], ['Y', 'Y', 'Y', 'y', 'Y', 'Y'], ['y', 'Y', 'Y', 'Y'], ['Y', 'Y', 'y', 'Y', 'Y', 'Y', 'y']] }); p.group.position.copy(pot.anchors.soil); pot.group.add(p.group); return { ...p, group: pot.group, anchors: pot.anchors }; },
    controls: [slider('Growth', 0, 1, 0.005, 1, '', (p, v) => p.setGrowth(v))] },
  { key: 'plantTag', group: 'Plants', name: 'Plant tag', file: 'garden.js', call: "makePlantTag(mat, { title: 'F1 #1', sub: 'Yy, selfed' })",
    desc: 'White plastic plant stake, 2.4 × 11 cm, printed. Origin at the point, pushed into the soil.',
    make: (mat) => makePlantTag(mat, { title: 'F1 #1', sub: 'Yy, selfed' }), controls: [] },
  { key: 'pea', group: 'Peas', name: 'Pea seed', file: 'peas.js', call: "makePea(mat, { color: 'yellow' })",
    desc: 'One dry pea, 0.8 cm: dimpled, flattened where its neighbours pressed, a pale hilum. Yellow (Y_) or green (yy). PEA_COLORS, peaMaterial and peaGeometry draw many as an InstancedMesh.',
    make: (mat) => { const p = makePea(mat, { color: 'yellow' }); p.group.position.y = p.r * 0.95; return p; },
    controls: [toggle('Green', false, (p, on) => p.setColor(on ? 'green' : 'yellow'))] },
  { key: 'peaPod', group: 'Peas', name: 'Pea pod', file: 'peas.js', call: "makePeaPod(mat, { peas: ['Y', 'y', 'Y', 'Y', 'y', 'Y'] })",
    desc: 'Pod, 6 to 9.5 cm with its seeds. Origin at the stalk, hanging along -y; shown on its side, ventral seam up. Seeds are green while they fill; the Y ones turn yellow once it is half dry. setOpen splits the ventral seam, each seed riding in its valve. peaLocal(i) is seed i.',
    make: (mat) => { const p = makePeaPod(mat, { peas: ['Y', 'y', 'Y', 'Y', 'y', 'Y'] }); p.group.quaternion.copy(Q(0, 0, Math.PI / 2)); p.group.position.y = 0.7; return p; },
    controls: [
      slider('Growth', 0, 1, 0.01, 1, '', (p, v) => p.setGrowth(v)),
      slider('Dry', 0, 1, 0.01, 1, '', (p, v) => p.setDry(v)),
      slider('Open', 0, 1, 0.01, 1, '', (p, v) => p.setOpen(v)),
      slider('Seeds', 4, 9, 1, 6, '', (p, v) => p.setPeas(['Y', 'y', 'Y', 'Y', 'y', 'Y', 'Y', 'y', 'Y'].slice(0, v))),
    ] },
  { key: 'peaFlower', group: 'Peas', name: 'Pea flower', file: 'flower.js', call: 'makePeaFlower(mat)',
    desc: 'White pea flower, 2 cm: banner, wings, and the keel round ten stamens (nine fused, one free) and the pistil. Open 0.5 is the full-size bud, when Mendel emasculated it. Keel open parts the keel; anthers 1 to 0 plucks them one by one; shed splits them, dusty with pollen; pollen dusts the stigma.',
    make: (mat) => { const f = makePeaFlower(mat); f.group.position.y = 1.4; return f; },
    controls: [
      slider('Open', 0, 1, 0.01, 1, '', (p, v) => p.setOpen(v)),
      slider('Keel open', 0, 1, 0.01, 0, '', (p, v) => p.setKeelOpen(v)),
      slider('Anthers', 0, 1, 0.1, 1, '', (p, v) => p.setAnthers(v)),
      slider('Shed', 0, 1, 0.01, 0, '', (p, v) => p.setShed(v)),
      slider('Pollen', 0, 1, 0.01, 0, '', (p, v) => p.setPollen(v)),
      slider('Wither', 0, 1, 0.01, 0, '', (p, v) => p.setWither(v)),
    ] },
  { key: 'brush', group: 'Hand tools', name: 'Fine paintbrush', file: 'garden.js', call: 'makeBrush(mat)',
    desc: 'Fine round brush, 16 cm, for moving pollen. Same convention as the forceps: origin under the tip, lying flat, handle along -z; anchors.tip is the point. setPollen(p) loads the tip.',
    make: (mat) => makeBrush(mat), controls: [slider('Pollen', 0, 1, 0.01, 0, '', (p, v) => p.setPollen(v))] },
  { key: 'pollinationBag', group: 'Plants', name: 'Pollination bag', file: 'garden.js', call: 'makePollinationBag(mat)',
    desc: 'Glassine bag, 5 × 8 cm, to keep stray pollen off a crossed flower. Origin at the mouth, body along +y (shown mouth up). setOpen 0 flat, 1 open; setTie gathers the mouth with a twist tie.',
    make: (mat) => { const b = makePollinationBag(mat); b.group.rotation.x = Math.PI; b.group.position.y = 8.05; return b; },
    controls: [slider('Open', 0, 1, 0.01, 1, '', (p, v) => p.setOpen(v)), slider('Tie', 0, 1, 0.01, 0, '', (p, v) => p.setTie(v))] },
  { key: 'chromaStrip', group: 'Chromatography', name: 'Chromatography strip', file: 'chromatography.js', call: 'makeChromaStrip(mat)',
    desc: 'Chromatography paper, 16 × 1.8 cm, the bottom 1 cm cut to a point. Origin at the tip, standing along +y, printed face +z. anchors tip, origin (pencil line, 1.5 up), top, clip (0.4 below the top). setPencil(k) draws the line; setPigment(line) the coin-rolled green; setWet(front) solvent up to front cm; setBands(bandsAt(...), RESIDUE) Gaussian bands and the residue at the origin; setFrontMark(y|null); setDry(k). One shader, so every setter is cheap enough to call each frame. Front here runs a local copy of bandsAt.',
    make: (mat) => { const s = makeChromaStrip(mat); s.group.position.y = 0.015; return s; },
    controls: [
      slider('Pencil', 0, 1, 0.01, 1, '', (p, v) => p.setPencil(v)),
      slider('Pigment', 0, 1, 0.01, 1, '', (p, v) => stripDemo(p, { line: v })),
      slider('Front', 0, 15, 0.01, 15, 'cm', (p, v) => stripDemo(p, { front: v })),
      toggle('Front mark', true, (p, on) => stripDemo(p, { mark: on })),
      slider('Dry', 0, 1, 0.01, 0, '', (p, v) => p.setDry(v)),
    ] },
  { key: 'chromaTube', group: 'Chromatography', name: 'Chromatography tube', file: 'chromatography.js', call: 'makeChromaTube(mat)',
    desc: 'Round-bottomed glass tube, 25 × 200 mm, standing in makeTubeRack(mat) (shown). Origin at the lowest point; anchors mouth, floor, seat (the cork\'s seated position). liquid is the solvent (setLevel cm, default 1.2). cork is a removable #4 stopper { group, anchors: { clip, bottom, top } } with a bent paper clip: a strip at cork.anchors.clip − strip.anchors.clip hangs centred, tip 0.6 cm under 1.2 cm of solvent.',
    make: (mat) => {
      const rack = makeTubeRack(mat, { holes: 1 }), t = makeChromaTube(mat), s = makeChromaStrip(mat);
      t.group.position.copy(rack.holes[0]); rack.group.add(t.group);
      s.group.position.copy(t.cork.anchors.clip).sub(s.anchors.clip); t.cork.group.add(s.group);
      s.setPencil(1);
      return { ...t, strip: s, group: rack.group };
    },
    controls: [
      slider('Solvent', 0, 3, 0.01, 1.2, 'cm', (p, v) => p.liquid.setLevel(v)),
      slider('Front', 0, 15, 0.01, 8, 'cm', (p, v) => stripDemo(p.strip, { front: v })),
      slider('Cork lift', 0, 12, 0.01, 0, 'cm', (p, v) => { p.cork.group.position.copy(p.anchors.seat).y += v; }),
      toggle('Strip', true, (p, on) => { p.strip.group.visible = on; }),
    ] },
  { key: 'coin', group: 'Chromatography', name: 'Coin', file: 'chromatography.js', call: 'makeCoin(mat)',
    desc: 'Generic silver coin, 2.4 cm: raised rim, a leaf on one face and a star on the other, reeded edge. Lying flat, origin at the centre of its base; anchors center, top. Rolled on edge over a leaf to load a chromatography strip.',
    make: (mat) => makeCoin(mat),
    controls: [toggle('On edge', false, (p, on) => { p.group.rotation.set(on ? Math.PI / 2 : 0, 0, 0); p.group.position.set(0, on ? p.r + 0.015 : 0, on ? p.t / 2 + 0.015 : 0); })] },
  { key: 'ruler', group: 'Chromatography', name: 'Ruler 30 cm', file: 'chromatography.js', call: 'makeRuler(mat, { len: 30 })',
    desc: 'Clear plastic ruler printed in mm and cm. Lying flat; origin at the 0 mark on the measuring edge (+z), scale along +x. anchors zero, end, center.',
    make: (mat) => makeRuler(mat), controls: [] },
  { key: 'spectro', group: 'Spectrophotometry', name: 'Spectrophotometer', file: 'spectro.js', call: 'makeSpectrophotometer(mat)',
    desc: 'Benchtop visible spectrophotometer, 28 × 24 cm, no brand: sample port with a hinged lid on the deck, wavelength knob with a printed 340-950 nm scale (it turns with nm), sloped panel with a seven-segment display, 0 %T and 100 %T knobs, MODE and PRINT keys, power lamp. setReading({ nm, mode: \'%T\' | \'Abs\', value | null }) repaints the display, dashes for null; setLid(k) opens the lid. anchors well (a cuvette\'s origin, index mark to +z, lined up with the collar tick), lid, screen, top. Shown with a cuvette in the well.',
    make: (mat) => {
      const s = makeSpectrophotometer(mat), c = makeCuvette(mat, { label: '2' });
      c.liquid.setVolume(5); cuvetteDemo(c, { ox: 0.55 });
      c.group.position.copy(s.anchors.well); s.group.add(c.group);
      return { ...s, cuvette: c };
    },
    controls: [
      slider('%T', 0, 100, 0.1, 42.3, '%', (p, v) => spectroDemo(p, { T: v })),
      slider('Wavelength', 340, 950, 1, 605, 'nm', (p, v) => spectroDemo(p, { nm: v })),
      toggle('Absorbance', false, (p, on) => spectroDemo(p, { abs: on })),
      toggle('Reading', true, (p, on) => spectroDemo(p, { on })),
      slider('Lid', 0, 1, 0.01, 0.75, '', (p, v) => p.setLid(v)),
      toggle('Cuvette', true, (p, on) => { p.cuvette.group.visible = on; }),
    ] },
  { key: 'cuvette', group: 'Spectrophotometry', name: 'Cuvette 13 × 100 mm', file: 'spectro.js', call: "makeCuvette(mat, { label: '2' })",
    desc: 'Round glass spectrophotometer tube, 1.3 × 10 cm, bore 1.1, a flattened round bottom. White index line near the top and a write-on patch with label. Origin at the lowest point; anchors top, floor. liquid: setVolume(mL) (5 mL stands 5.35 cm), setColor, setCloud for chloroplast turbidity. setFoil(k) wraps crinkled foil 0..1 up from the bottom; setFilm(on) Parafilm over the mouth. Here DPIP blue over a green suspension.',
    make: (mat) => { const c = makeCuvette(mat, { label: '2' }); c.liquid.setVolume(5); return c; },
    controls: [
      slider('Volume', 0, 8, 0.05, 5, 'mL', (p, v) => p.liquid.setVolume(v)),
      slider('DPIP oxidized', 0, 1, 0.01, 0.8, '', (p, v) => cuvetteDemo(p, { ox: v })),
      slider('Chloroplasts', 0, 1, 0.01, 0.35, '', (p, v) => cuvetteDemo(p, { chl: v })),
      slider('Foil', 0, 1, 0.01, 0, '', (p, v) => p.setFoil(v)),
      toggle('Parafilm', false, (p, on) => p.setFilm(on)),
    ] },
  { key: 'cuvetteRack', group: 'Spectrophotometry', name: 'Cuvette rack (5)', file: 'racks.js', call: 'makeTubeRack(mat, { holes: 5, spacing: 2.6, holeR: 0.8 })',
    desc: 'The two-tier tube rack sized for five 13 mm cuvettes; each stands at rack.holes[i]. Shown as the DPIP set: 1 blank (chloroplasts, no DPIP), 2 light, 3 dark (foil), 4 boiled, 5 no chloroplasts.',
    make: (mat) => {
      const rack = makeTubeRack(mat, { holes: 5, spacing: 2.6, holeR: 0.8 });
      const set = [[0, '#7fae4a', 0.35], [1, '#7fae4a', 0.35], [1, '#7fae4a', 0.35], [1, '#9a9a52', 0.35], [1, '#7fae4a', 0]];
      const tubes = set.map(([ox, tint, chl], i) => {
        const c = makeCuvette(mat, { label: String(i + 1) });
        c.liquid.setVolume(5); cuvetteDemo(c, { ox, tint, chl });
        c.group.position.copy(rack.holes[i]); rack.group.add(c.group);
        return c;
      });
      return { ...rack, tubes };
    },
    controls: [
      slider('Reduced (2)', 0, 1, 0.01, 0.3, '', (p, v) => cuvetteDemo(p.tubes[1], { ox: 1 - v })),
      slider('Foil (3)', 0, 1, 0.01, 1, '', (p, v) => p.tubes[2].setFoil(v)),
      toggle('Parafilm', false, (p, on) => p.tubes.forEach((t) => t.setFilm(on))),
    ] },
  { key: 'stockTube', group: 'Spectrophotometry', name: 'Stock tube on ice', file: 'spectro.js', call: "makeCuvette(mat, { h: 15, r: 0.8, label: 'Chl' })",
    desc: 'The cuvette at 16 × 150 mm: the chloroplast suspension kept cold, standing in makeIceBath(mat) (shown).',
    make: (mat) => {
      const bath = makeIceBath(mat), c = makeCuvette(mat, { h: 15, r: 0.8, label: 'Chl' });
      c.liquid.setVolume(8); c.liquid.setColor(toLinear('#3f7a2a')); c.liquid.setCloud(0.25);
      c.group.position.copy(bath.anchors.floor); bath.group.add(c.group);
      return { ...bath, tube: c };
    },
    controls: [slider('Volume', 0, 16, 0.1, 8, 'mL', (p, v) => p.tube.liquid.setVolume(v)), toggle('Parafilm', true, (p, on) => p.tube.setFilm(on))] },
  { key: 'fly', group: 'Fly room', name: 'Fruit fly ♀', file: 'fly.js', call: "makeFly(mat, { sex: 'f', eye: 'red' })",
    desc: 'Drosophila, built to be sexed at 40×: faceted eyes, aristae, ocelli, bristles, veined wings, halteres; the female 2.5 mm, pointed and banded with an ovipositor. Shown 10× life size. setPose 0 standing, 1 anesthetized on its side; setTwitch(t); setEye.',
    make: (mat) => { const f = makeFly(mat, { sex: 'f', eye: 'red' }); f.group.scale.setScalar(10); return f; },
    controls: [slider('Pose', 0, 1, 0.01, 0, '', (p, v) => p.setPose(v)), toggle('White eyes', false, (p, on) => p.setEye(on ? 'white' : 'red'))] },
  { key: 'flyMale', group: 'Fly room', name: 'Fruit fly ♂', file: 'fly.js', call: "makeFly(mat, { sex: 'm', eye: 'white' })",
    desc: 'The male: 2.0 mm, abdomen rounded with a solid black tip, genital arch, and a sex comb on each foreleg. Shown 10× life size.',
    make: (mat) => { const f = makeFly(mat, { sex: 'm', eye: 'white' }); f.group.scale.setScalar(10); return f; },
    controls: [slider('Pose', 0, 1, 0.01, 0, '', (p, v) => p.setPose(v)), toggle('White eyes', true, (p, on) => p.setEye(on ? 'white' : 'red'))] },
  { key: 'flyvial', group: 'Fly room', name: 'Fly vial', file: 'flyroom.js', call: "makeFlyVial(mat, { label: 'C', sub: 'F1 × F1', seed: 3 })",
    desc: 'Narrow Drosophila vial, 25 × 95 mm polystyrene: cornmeal food under live yeast, a cellulose plug. Origin at the base; anchors mouth, top (plug), floor (food surface), center. setLife({ day, eyes }) runs the brood: eggs, larvae churning the food, wanderers, pupae darkening on the wall with the eye colour showing from day 8, empty cases. setAdults(list) and update(time) for crawling flies; setAsleep(k) drops them onto whichever wall faces down. Tilt lays it on its side.',
    make: (mat) => { const v = makeFlyVial(mat, { label: 'C', sub: 'F1 × F1', seed: 3 }); v.setLife({ day: 7, eyes: flyEyes(80) }); v.plug.children[0].onBeforeRender = () => v.update(performance.now() / 1000); return v; },
    controls: [
      slider('Day', 0, 12, 0.05, 7, '', (p, v) => p.setLife({ day: v })),
      slider('Adults', 0, 40, 1, 12, '', (p, v) => p.setAdults(flyAdults(v))),
      slider('Asleep', 0, 1, 0.01, 0, '', (p, v) => p.setAsleep(v)),
      slider('Plug', 0, 1, 0.01, 0, '', (p, v) => p.setPlug(v)),
      slider('Tilt', 0, 1.571, 0.01, 0, 'rad', (p, v) => { p.group.rotation.z = v; p.group.position.y = 1.25 * Math.sin(v); }),
    ] },
  { key: 'flyswarm', group: 'Fly room', name: 'Flies (instanced)', file: 'flyroom.js', call: 'makeFlySwarm(mat, 200)',
    desc: 'Bench-scale flies, the vial\'s look: female 2.5 mm with a banded abdomen, male 2.0 mm with a dark tip, red or white eyes, veined wings. set(i, pos, quat, { sex, eye, pose }) then commit(); pose \'side\' (default) lies a knocked-out fly on its flank, \'stand\' stands it.',
    make: (mat) => { const s = makeFlySwarm(mat, 200); flyPile(s, 30, 1.6, 0.015); return s; },
    controls: [slider('Flies', 1, 200, 1, 30, '', (p, v) => flyPile(p, v, 0.3 * Math.sqrt(v), 0.015))] },
  { key: 'flypad', group: 'Fly room', name: 'CO₂ fly pad', file: 'flyroom.js', call: 'makeFlyPad(mat)',
    desc: 'Porous polyethylene pad in a grey frame, 9.6 × 7.1 cm, hose barb at the back. anchors.top is the pad surface, anchors.barb the hose end. setGas(k) is a faint shimmer of CO₂. Shown with sleeping flies.',
    make: (mat) => { const p = makeFlyPad(mat), s = makeFlySwarm(mat, 60); s.group.position.copy(p.anchors.top); flyPile(s, 40, 2.4); p.group.add(s.group); return p; },
    controls: [slider('Gas', 0, 1, 0.01, 1, '', (p, v) => p.setGas(v))] },
  { key: 'co2gun', group: 'Fly room', name: 'CO₂ blowgun', file: 'flyroom.js', call: 'makeCO2Gun(mat)',
    desc: 'Pistol-grip blowgun with an 18 G blunt needle and a hose at the butt. Origin at the needle tip, needle along +x, grip toward −y; shown lying on its side. anchors.grip; setTrigger(k).',
    make: (mat) => { const gn = makeCO2Gun(mat); gn.group.rotation.x = -Math.PI / 2; gn.group.position.set(8, 1.36, -4); return gn; },
    controls: [slider('Trigger', 0, 1, 0.01, 0, '', (p, v) => p.setTrigger(v))] },
  { key: 'stereoscope', group: 'Fly room', name: 'Stereo microscope', file: 'flyroom.js', call: 'makeStereoScope(mat)',
    desc: 'Dissecting microscope, 38 cm: stage plate, pillar, focus block, zoom body, eyepieces at 45°, LED ring light. Faces +z. anchors.stage is where the pad sits (shown on it), lens the ring light, eyepiece the eyepoint with eyeAxis. setLight(k).',
    make: (mat) => { const sc = makeStereoScope(mat), p = makeFlyPad(mat), s = makeFlySwarm(mat, 60); p.group.position.copy(sc.anchors.stage); s.group.position.copy(p.anchors.top); flyPile(s, 40, 2.4); p.group.add(s.group); sc.group.add(p.group); return sc; },
    controls: [slider('Light', 0, 1, 0.01, 1, '', (p, v) => p.setLight(v))] },
  { key: 'morgue', group: 'Fly room', name: 'Morgue', file: 'flyroom.js', call: "makeMorgue(mat, { label: 'Morgue' })",
    desc: 'Squat glass jar of mineral oil with a tape label, where counted flies go. anchors top, floor; liquid is the oil; setDead(n) sinks n flies to the bottom.',
    make: (mat) => makeMorgue(mat),
    controls: [slider('Oil', 0, 4.5, 0.05, 3.9, 'cm', (p, v) => p.liquid.setLevel(v)), slider('Dead flies', 0, 60, 1, 14, '', (p, v) => p.setDead(v))] },
];
