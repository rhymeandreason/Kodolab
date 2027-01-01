#!/usr/bin/env node
/* =====================================================================
 *  lab-reference.js: docs/LabSpec.md and lab/gen/library.json, from the
 *  lab library's own self-descriptions, so the reference a model writes a
 *  bench lab from cannot drift from the code that runs it.
 *
 *  Run:  node tools/lab-reference.js               (starts its own dev server)
 *        node tools/lab-reference.js --port 8993   (one already running)
 *        node tools/lab-reference.js --check       exit 1 if either file is stale
 *
 *  Builds every catalog prop the way lab/spec.js does (makerOf) in a headless
 *  page and reads what it can do: capabilities (verbs.js can), anchors, v2
 *  describe(), capacity. Verbs from lab/acts/checks.js info, their defaults from
 *  each function's own signature and their stages from a sample build; the
 *  generated spec's fields from lab/gen/schema.js; behaviours, substances and
 *  rules from their tables. The only prose here is the short frame around
 *  them. library.json is what tools/check-lab-spec.js validates against.
 *
 *  Needs Playwright (the main checkout's node_modules: NODE_PATH) and network
 *  for three.js, so an agent runs it with the Bash sandbox off.
 * ===================================================================== */
const fs = require('fs');
const path = require('path');
const net = require('net');
const { spawn } = require('child_process');

const DEMOS = path.join(__dirname, '..');
const OUT_MD = path.join(DEMOS, 'docs', 'LabSpec.md');
const OUT_LIB = path.join(DEMOS, 'lab', 'gen', 'library.json');
const argv = process.argv.slice(2);
const opt = (k) => { const i = argv.indexOf(k); return i < 0 ? null : argv[i + 1]; };
const CHECK = argv.includes('--check');

const freePort = () => new Promise((res) => { const s = net.createServer(); s.listen(0, () => { const p = s.address().port; s.close(() => res(p)); }); });

async function serve() {
  const given = opt('--port');
  if (given) return { port: Number(given), stop: () => {} };
  const port = await freePort();
  const child = spawn(process.execPath, [path.join(__dirname, 'dev-server.js'), String(port)], { stdio: 'ignore' });
  for (let i = 0; i < 50; i++) {
    const up = await new Promise((res) => { const c = net.connect(port, '127.0.0.1', () => { c.end(); res(true); }); c.on('error', () => res(false)); });
    if (up) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  return { port, stop: () => child.kill() };
}

/** Everything the page knows: built in props.html, where VIEWER.mat exists. */
async function harvest(port) {
  const { launch, openPage } = require('./shot.js');
  const browser = await launch();
  const errors = [];
  try {
    const { page } = await openPage(browser, 'lab/props.html', { port, dpr: 0.5, log: (m) => errors.push(m) });
    return await page.evaluate(async () => {
      const THREE = await import('three');
      const { PROPS } = await import('./props/catalog.js');
      const V = await import('./verbs.js');
      const { VOCAB, makerOf } = await import('./spec.js');
      const { BEHAVIOURS } = await import('./props/behaviours.js');
      const { SUBSTANCES, SOLUTES, PROPERTIES, BUFFER_PH } = await import('./substances.js');
      const { RULES, SHOWS, IF } = await import('./rules.js');
      const { ENZYMES } = await import('./enzymes.js');
      const LABM = await import('./lab.js');
      const { WEIGH_STAGES } = await import('./ledger.js');
      const { PIPETTE_RANGES, STOPPER_TAPERS } = await import('./limits.js');
      const { CHECKS } = await import('./acts/checks.js');
      const mat = window.VIEWER.mat;
      const CAPS = ['pours', 'liquid', 'volume', 'bulb', 'opens', 'pipette', 'clips', 'scale', 'scoops', 'marks', 'labels', 'stopper', 'film', 'balloon'];
      const props = {}, skipped = [], built = {};
      for (const it of PROPS) {
        if (it.handBuilt) { skipped.push(`${it.key}: hand-built only (${it.handBuilt})`); continue; }
        let p;
        try { p = makerOf(it.key)(mat, {}); } catch (e) { skipped.push(`${it.key}: ${e.message}`); continue; }
        if (!p || !p.group) { skipped.push(`${it.key}: no group`); continue; }
        built[it.key] = p;
        const d = p.describe ? p.describe() : null;
        const caps = [...new Set([...CAPS.filter((c) => V.can(p, c)), ...(d ? d.caps : [])])];
        let capacity = typeof p.capacity === 'number' ? p.capacity : null;
        if (capacity == null && p.liquid && p.liquid.volumeAt && p.liquid.max) { const v = p.liquid.volumeAt(p.liquid.max); if (v > 0) capacity = Math.round(v); }
        const maker = (it.call.match(/^make(\w+)\(mat(,?)/) || []);
        const fn = LABM['make' + maker[1]], lit = (it.call.match(/^make\w+\(mat,\s*([^]*)\)$/) || [])[1];
        props[it.key] = {
          name: it.name, group: it.group, desc: it.desc || '', variant: !!maker[2] && maker[1].toLowerCase() !== it.key.toLowerCase(),
          // the maker's source, for the options it takes; none when the catalog call passes them anywhere but second
          makerSrc: fn && (!lit || /^\{[^]*\}$/.test(lit.trim())) ? fn.toString().slice(0, 3000) : null,
          caps, anchors: Object.keys(p.anchors || {}),
          // its box as built, cm, for lab/layout.js run with no browser (check-lab.mjs); radius: a container's inner one
          box: (() => { const b = new THREE.Box3().setFromObject(p.group); return b.isEmpty() ? null : [b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z].map((v) => +v.toFixed(2)); })(),
          ...(typeof p.radius === 'number' && p.state && p.state.contents ? { radius: +p.radius.toFixed(3) } : {}), ...(typeof p.outerRadius === 'number' && p.state && p.state.contents ? { outer: +p.outerRadius.toFixed(3) } : {}),
          container: !!(p.state && p.state.contents), capacity,
          ...(p.measures ? { measures: Object.fromEntries(Object.entries(p.measures).map(([k, m]) => [k, m.is])) } : {}),
          ...(p.reads ? { reads: { is: p.reads.is, unit: p.reads.unit, dp: p.reads.dp ?? 1 } } : {}),
          // a heat source's range and a lamp's beam, for lab/thermal.js in node (gen/replay.js)
          ...(caps.includes('heats') ? { heats: { ...p.heats } } : {}), ...(caps.includes('lights') ? { beam: JSON.parse(JSON.stringify(p.beam)) } : {}),
          // what lab/gen/replay.js needs to run the rules and the bores in node
          ...(p.sites && p.clips?.bore ? { sites: p.sites.map((x) => x.depth) } : {}), ...(p.tissue ? { tissue: true } : {}), ...(p.egg ? { egg: true } : {}), ...Object.fromEntries(['agar', 'leaf', 'paper', 'sample', 'membrane', 'view'].filter((k) => p[k]).map((k) => [k, p[k] === true || (Object.getPrototypeOf(p[k]) === Object.prototype && !p[k].isObject3D && Object.values(p[k]).every((v) => typeof v !== 'object')) ? p[k] : null]).filter(([, v]) => v)), ...(p.becomes ? { becomes: p.becomes } : {}),
          ...(() => { const k = Object.keys((p.state && p.state.contents) || {}).find((x) => SUBSTANCES[x] && SUBSTANCES[x].powder); return k ? { powder: k } : Object.keys((p.state && p.state.contents) || {}).length ? { contents: p.state.contents } : {}; })(),
          // what the hand verbs check with no browser: a micropipette's range per size, a dropper's drop, a stopper's taper per number, a film's kind
          ...(V.can(p, 'pipette') && p.size ? { size: p.size, ranges: PIPETTE_RANGES } : {}), ...(typeof p.dropML === 'number' ? { drop: p.dropML } : {}), ...(p.dropper ? { dropper: true } : {}),
          ...(V.can(p, 'stopper') ? { number: p.number, seats: STOPPER_TAPERS } : {}), ...(V.can(p, 'film') ? { film: p.sealer.kind } : {}), ...(V.can(p, 'balloon') ? { stretches: [p.stretches.min, p.stretches.max] } : {}),
          ...(d ? { behaviours: d.behaviours, state: Object.keys(d.state), clips: Object.fromEntries(Object.entries(d.clips).map(([k, c]) => [k, { stages: Object.keys(c.stages || {}), ...(c.opts ? { opts: c.opts } : {}) }])) } : { clips: {} }),
        };
      }
      // each verb's stages, from one sample build on props that can take it
      const find = (...need) => Object.values(built).find((p) => need.every((c) => V.can(p, c)));
      const any = built.tube || Object.values(built)[0], o = new THREE.Vector3();
      const samples = {
        pour: () => V.pour(find('pours', 'volume'), find('volume'), { mL: 5, levels: false }),
        move: () => V.move(any, o), spin: () => V.spin(any), transfer: () => V.transfer(find('volume'), find('volume'), { mL: 1, levels: false }),
        attach: () => V.attach(any, built.skewer || any), release: () => V.release(any), lid: () => V.lid(find('opens')),
        stir: () => V.stir(built.rod || any, { at: o }), dip: () => V.dip(any, { at: o }), discard: () => V.discard(any, { over: o, floor: o }),
        lapse: () => V.lapse(0), play: () => null, run: () => V.run(built.waterbath, { to: 37 }),
        align: () => V.align(built.ruler, { to: null, carry: new THREE.Group() }), scoop: () => V.scoop(built.scoop, built.yeastjar, any, { carry: new THREE.Group() }), read: () => V.read(any), record: () => V.record(any),
        weigh: () => ({ stages: Object.fromEntries(WEIGH_STAGES.map((x) => [x, 0])) }),
        pipette: () => V.pipette(built.micropipette, { tip: { at: o }, from: { above: o, into: o }, to: { above: o, into: o }, eject: { parent: new THREE.Group(), over: o, floor: o } }),   // with tips and bin: every stage
        drops: () => V.drops(built.dropperbottle, { move: built.dropperbottle.dropper, draw: { above: o, into: o }, at: { at: o, toY: 0 } }),
        mix: () => V.mix(any), fit: () => V.fit(built.stopper, { seat: { pos: o, quat: new THREE.Quaternion() } }), label: () => V.label(built.marker, { at: o }),
      };
      const verbs = {};
      for (const name of VOCAB.verbs) {
        let stages = null;
        try { const v = samples[name] && samples[name](); if (v && v.stages) stages = Object.keys(v.stages); } catch { /* listed without stages */ }
        verbs[name] = { ...CHECKS[name]?.info, stages, src: V[name] ? V[name].toString().slice(0, 1500) : '' };
      }
      const rules = Object.fromEntries(Object.entries(RULES).map(([k, r]) => [k, {
        needs: r.needs || null, makes: r.makes || null, on: r.on || null, secs: r.secs || null, waits: r.waits || null,
        conditions: r.conditions ? Object.keys(r.conditions) : null, enzyme: r.enzyme || null, why: r.why || null,
        shows: r.state ? Object.keys((() => { try { return r.state(1, { box: { contents: {} } }) || {}; } catch { return {}; } })().box || {}) : null,   // the container state it sets
      }]));
      return { props, skipped, verbs, vocab: VOCAB, behaviours: BEHAVIOURS, substances: SUBSTANCES, solutes: Object.fromEntries(Object.entries(SOLUTES).map(([k, v]) => [k, v.name])), bufferPH: BUFFER_PH, rules,
        shows: SHOWS, conditions: Object.fromEntries(Object.entries(IF).map(([k, c]) => [k, { state: c.state, is: c.is }])), properties: PROPERTIES,
        enzymes: Object.fromEntries(Object.entries(ENZYMES).map(([k, e]) => [k, { name: e.name, Topt: e.Topt, Tm: e.Tm, pHopt: e.pHopt, substrate: e.substrate, product: e.product, rule: e.rule, ...(e.needs ? { needs: e.needs } : {}) }])) };
    });
  } finally {
    await browser.close();
    if (errors.length) console.error(errors.join('\n'));
  }
}

/** The defaults in a function's destructured options: "{ mL = null, arc = 4 } = {}" → { mL: 'null', arc: '4' }. */
function defaultsOf(src) {
  const open = src.indexOf('{', src.indexOf('('));
  if (open < 0) return {};
  let depth = 0, end = open;
  for (let i = open; i < src.length; i++) {
    const c = src[i];
    if ('{[('.includes(c)) depth++;
    else if ('}])'.includes(c) && --depth === 0) { end = i; break; }
  }
  const body = src.slice(open + 1, end), out = {};
  let d = 0, cur = '';
  const parts = [];
  for (const c of body) { if ('{[('.includes(c)) d++; if ('}])'.includes(c)) d--; if (c === ',' && d === 0) { parts.push(cur); cur = ''; } else cur += c; }
  parts.push(cur);
  for (const p of parts) { const m = p.trim().match(/^(\w+)\s*=\s*([^]*)$/); if (m) out[m[1]] = m[2].trim(); }
  return out;
}

/** The option names a maker destructures from its second parameter, "(mat, { a = 1, b } = {})" →
 *  ['a', 'b']; null when it takes them some other way or passes the rest on (...o), so any is used. */
function optsOf(src) {
  if (!src) return null;
  const open = src.indexOf('(');
  const comma = src.indexOf(',', open), close = src.indexOf(')', open);
  if (comma < 0 || comma > close || src.slice(comma + 1).trimStart()[0] !== '{') return null;
  const brace = src.indexOf('{', comma);
  let depth = 0, end = brace;
  for (let i = brace; i < src.length; i++) { const c = src[i]; if ('{[('.includes(c)) depth++; else if ('}])'.includes(c) && --depth === 0) { end = i; break; } }
  const body = src.slice(brace + 1, end), parts = [];
  let d = 0, cur = '';
  for (const c of body) { if ('{[('.includes(c)) d++; if ('}])'.includes(c)) d--; if (c === ',' && d === 0) { parts.push(cur); cur = ''; } else cur += c; }
  parts.push(cur);
  const names = [];
  for (const p of parts.map((x) => x.trim()).filter(Boolean)) {
    if (p.startsWith('...')) return null;
    const m = p.match(/^(\w+)/);
    if (m) names.push(m[1]);
  }
  return names;
}

const firstSentence = (s, max = 150) => {
  const m = String(s).match(/^[^]*?[.!?](?=\s|$)/);
  let t = (m ? m[0] : String(s)).trim();
  if (t.length > max) t = t.slice(0, max - 1).replace(/\s+\S*$/, '') + '…';
  return t;
};
const pad = (s) => (s ? ` ${s}` : '');
/** JSON two levels deep, each value below that on one line. */
const compact = (x) => '{\n' + Object.entries(x).map(([k, v]) => (v && typeof v === 'object'
  ? ` "${k}": {\n${Object.entries(v).map(([k2, v2]) => `  "${k2}": ${JSON.stringify(v2)}`).join(',\n')}\n }`
  : ` "${k}": ${JSON.stringify(v)}`)).join(',\n') + '\n}';

function render(H, schema) {
  const { FIELDS, DENIED, POINT, TEXT } = schema;
  const L = [];
  const add = (...xs) => L.push(...xs);

  add('<!-- KIND: reference, generated by tools/lab-reference.js from the lab library; do not edit by hand. The whole of what a model is handed to write a bench lab as JSON (tools/gen-lab.js). Load when working on generated labs, the lab schema or gen-lab.js. -->', '');
  add('# Writing a bench lab', '');
  add('A bench lab is a 3D lab bench a student works through step by step: props on a bench, and a procedure of acts (pour, move, play a prop\'s clip) with real amounts. You write it as data, a fixed page runs it. In **Hands-on** the student clicks the prop each step names; **Watch** plays the steps itself, captioned. Prop state (what each container holds, what has formed) follows from the acts and the reaction rules below, so you never state the chemistry, only the procedure.', '');
  add('## The reply', '');
  add('One JSON object: `{ "title": "...", "spec": {...}, "text": {...} }`. `spec` is the bench and the procedure; `text` is every word the student reads, keyed by the spec\'s ids. Nothing else: no code, no comments.', '');
  add('```json', compact({
    title: '<lab name>',
    spec: {
      theme: 'teal',
      props: [{ id: 'flask', prop: '<catalog key>', at: [-10, 0, 0], contents: { '<substance>': 100 } }, { id: 'tube', prop: '<catalog key>', at: [10, 0, 0] }],
      steps: [{ id: 'add', acts: [{ id: 'pourIn', verb: 'pour', args: { obj: 'flask', into: 'tube', mL: 10 } }] }],
      phases: [{ key: 'setup', steps: ['add'] }],
    },
    text: {
      title: '<lab name>',
      intro: { kicker: 'Interactive 3D lab', title: '<a question, with <em>one word</em> stressed>', body: '<two sentences>' },
      phases: { setup: { title: '<group title>', desc: '<a few words>' } },
      steps: { add: { title: '<step title>', short: '<one word>', action: '<verb phrase>', hint: 'Click the <b>flask</b> to ...', detail: '<the procedure, real amounts>', captions: { pourIn: 'Slowly pour 10 mL into the tube' } } },
      objects: { flask: { name: '<hover name>', short: '<marker label>', desc: '<what it is for>' }, tube: { name: '...', desc: '...' } },
      why: [{ lab: '<the science of this phase>' }],
      complete: { hint: '<b>Done.</b> ...', caption: '<last Watch caption>', toast: '<short>' },
    },
  }), '```', '');

  add('## Rules', '');
  add('- **No timing.** Every act takes its verb\'s or clip\'s own seconds; Watch, the camera and captions are derived. Never write durations, start times or clock numbers. A wait the protocol needs (a minute of mixing, five minutes for a precipitate) is a `lapse` act: on a container, the rules running in it size the wait; with no obj, the whole bench waits at once, as long as the slowest rule running anywhere. A wait where no rule runs needs `secs` (the protocol\'s real seconds), or it stands for no time.');
  add('- **Real units.** Positions in cm on the bench (y up, the bench top at y = 0; x left to right, about -40 to 40; z toward the camera, about -20 to 20). Amounts in mL (µg for a solute). Rotations in degrees.');
  add('- **One caption per step at least**, in `text.steps.<id>.captions`, keyed by the act it starts with: `"actId"` from the act\'s start, `"actId.stage"` from a stage of its verb (the stages are listed below). Captions are instructions in words a student would follow at the bench, with technique words (gently, slowly, down the side); `{ "text", "note" }` adds a smaller second line.');
  add('- **Layout is optional.** Leave `at` out and the page lays the bench out in the order the procedure uses it, like containers in a row by their contents; a rough `at` is kept where it is clear and moved only if it collides. Samples moved into or onto something land inside it on their own. The student moves things later.');
  add('- **Every step\'s first act names the prop the student clicks**, and that prop needs an entry in `text.objects`. A step that only waits (a `lapse` with no obj) is clicked on the bench timer.');
  add('- **Measure, never type a measured number.** `align` a ruler to a prop the catalog marks `measures:` and `read` the ruler; or `read` an instrument marked `reads`. `record` writes the last reading into `spec.table`, and a derived column (percent change) computes itself; a setup column (`of`) reads what each row was given from the bench, and `spec.graph` plots it against a result. Readings follow the rules: a core that took up water weighs more. To add a powder by mass when a balance is on the bench, `weigh` it.');
  add('- **Only what is listed exists**: catalog keys, verbs, anchors, clips, and the substances and rules below. When the request needs a substance or a reaction the library lacks, declare it (`spec.substances`, `spec.rules`, "Declaring what the library lacks" below): it runs like a listed one and the page marks it student-defined. A substance no rule uses is coloured liquid and nothing more. A prop the catalog lacks: pick the nearest one whose name or label says what it holds, and record the swap in `spec.substitutes`.', '');

  add('## spec', '');
  for (const [k, v] of Object.entries(FIELDS)) add(`- \`${k}\`: ${v}`);
  add('', POINT + '.', '');
  add(`Not allowed (the page derives them, or they need code): ${[...Object.keys(DENIED.spec), ...Object.keys(DENIED.step).map((k) => 'step.' + k), ...Object.keys(DENIED.act).map((k) => 'act.' + k)].map((k) => '`' + k + '`').join(', ')}.`, '');

  add('## text', '');
  for (const [k, v] of Object.entries(TEXT)) add(`- \`${k}\`: ${v}`);
  add('', 'Markup allowed in text: `<b>`, `<i>`, `<em>`, `<sup>`, `<sub>`.', '');

  add('## Verbs', '');
  add('An act is `{ "id", "verb", "args" }`. `id` is unique across the lab (letters, digits, _). `args` holds the roles and options below; `after` or `with` (an earlier act\'s id) start it after, or alongside, that act instead of after the one before it. Defaults are in brackets.', '');
  for (const [name, v] of Object.entries(H.verbs)) {
    const defs = defaultsOf(v.src);
    const roles = Object.entries(v.roles || {}).map(([r, x]) => `\`${r}\` ${x.is}${x.needs ? ` (needs ${x.needs.join(', ')})` : ''}`).join('; ');
    Object.assign(defs, (H.vocab.defaults || {})[name]);
    const lit = (x) => x != null && /^(-?[\d.]+|true|false|'[^']*')$/.test(String(x));
    const opts = Object.entries(v.opts || {}).map(([o, m]) => `\`${o}\`${lit(defs[o]) ? ` [${defs[o]}]` : ''}: ${m}`).join('; ');
    add(`- **${name}**: ${v.does}. Roles: ${roles}.${opts ? ` Options: ${opts}.` : ''}${v.stages ? ` Stages: ${v.stages.join(', ')}.` : ''}`);
  }
  add('', 'Capabilities a role may need: `pours` (a spout or neck), `liquid` (holds liquid), `volume` (measured in mL), `opens` (a cap or lid), `clips` (has clips), `pipette` (a micropipette), `bulb` (squeezed: a dropper), `marks` (a marker), `labels` (takes a label), `stopper`, `film` or `balloon` (closes a mouth). The catalog lists each prop\'s.', '');

  add('## Behaviours', '', 'What a v2 prop is made of, and what each brings.', '');
  for (const [k, b] of Object.entries(H.behaviours)) {
    const clips = b.clips ? ` Clips: ${Object.entries(b.clips).map(([c, m]) => `${c} (${m})`).join(', ')}.` : '';
    const state = b.state ? ` State: ${Object.entries(b.state).map(([s, m]) => `${s} (${m})`).join(', ')}.` : '';
    add(`- **${k}**: ${b.does}.${state}${clips}`);
  }
  add('');

  add('## Substances', '', 'What `contents` may hold. Liquids of one blend group mix into one layer; groups stack by density; a solid is held back by a filter.', '');
  for (const [k, s] of Object.entries(H.substances)) {
    if (s.unit === 'mmol') continue;   // what the rules leave dissolved
    const bits = [s.powder ? 'powder (scoop it, in g)' : s.phase, s.dissolves ? `dissolves, in water into \`${s.dissolves}-<M>M\`` : null, s.unit ? `in ${s.unit}` : null, s.density ? `${+s.density.toFixed(3)} g/mL${s.powder ? ' bulk' : ''}` : null, s.blend ? `blend ${s.blend}` : null, s.filterable ? 'passes a filter' : 'held by a filter', s.has ? `has ${s.has.join(', ')}` : null, s.pct ? Object.entries(s.pct).map(([p, v]) => `${+v.toFixed(2)}% ${p}`).join(', ') : null, s.pH != null ? `pH ${s.pH}` : null, s.indicator ? `turns ${s.indicator.map(([p, c]) => `${c} at pH ${p}`).join(', ')}` : null, s.cells ? `cells ${s.cells.kind}` : null, s.enzyme ? `enzyme ${s.enzyme.kind}${s.enzyme.active === 0 ? ' (denatured)' : ''}${['Topt', 'Tm', 'pHopt'].some((k) => s.enzyme[k] != null) ? ` (${['Topt', 'Tm', 'pHopt'].filter((k) => s.enzyme[k] != null).map((k) => `${k} ${s.enzyme[k]}`).join(', ')})` : ''}` : null, s.lyses ? `lyses into ${s.lyses}` : null, s.recipe ? `prepped from ${s.recipe.map((r) => `${r.mL ?? r.g} ${r.mL != null ? 'mL' : 'g'} ${r.of}`).join(', ')}` : null].filter(Boolean);
    add(`- \`${k}\`: ${s.name}; ${bits.join(', ')}`);
  }
  add(`- \`<solute>-<molarity>M\`: a clear aqueous solution at any concentration, e.g. \`sucrose-0.4M\`; solutes ${Object.keys(H.solutes).map((k) => `\`${k}\``).join(', ')}. \`water\` is distilled water. An acid or a base is a solution too: \`hcl-0.1M\`, \`naoh-0.1M\`, \`bicarb-0.5M\`.`);
  add(`- \`buffer-pH<n>\`: a buffer that holds its pH, ${H.bufferPH[0]} to ${H.bufferPH[1]}, e.g. \`buffer-pH4\`: the way to set an enzyme\'s pH.`);
  add('- **pH is worked out, never declared for a mix**: every container\'s follows from the acids, bases and buffers in it, plain water 7. Read it with a `phmeter` or a `phstrip`, or see it with an indicator.');
  add('');

  const BENCH_SET = { lit: 'lights', light: 'lights', temp: 'heats', heated: 'heats' };
  add('## Reaction rules', '', 'They run by themselves in any container whose contents meet their needs. Seconds are real time; a `lapse` act covers them.', '');
  for (const [k, r] of Object.entries(H.rules)) {
    const when = r.on ? `when the container gets ${r.on.join(' or ')}` : r.secs ? `over ${r.secs >= 60 ? `${r.secs / 60} min` : `${r.secs} s`}` : '';
    const conds = (r.conditions || []).filter((c) => !(r.needs || '').includes(c));   // needs usually says them in words
    const unset = (r.conditions || []).filter((c) => !Object.values(H.props).some((p) => (p.state || []).includes(c) || p.caps.includes(BENCH_SET[c])) && !Object.values(H.verbs).some((v) => (v.sets || []).includes(c)));   // no prop's state, device the bench reads (lab/thermal.js) or verb can meet it
    const shown = r.shows && r.shows.length ? Object.entries(H.props).filter(([, p]) => r.shows.every((x) => (p.state || []).includes(x))).map(([key]) => `\`${key}\``) : [];
    add(`- **${k}**: needs ${r.needs || '(undescribed)'}${conds.length ? ` and ${conds.join(', ')}` : ''}; makes ${r.makes || '(undescribed)'}${shown.length ? ` (shown by ${shown.join(', ')})` : ''}; ${when}${r.waits ? `, after ${r.waits} finishes` : ''}.${unset.length ? ` Not available in a generated lab: nothing on the bench sets ${unset.join(', ')}.` : ''} ${r.why ? r.why[0].toUpperCase() + r.why.slice(1) + '.' : ''}`);
  }
  add('');

  add('## Enzymes', '', 'An enzyme is data on the substance that carries it (`enzyme: { kind }`), and a rule naming its kind runs at the pace the container gives it: faster with warmth up to the kind\'s optimum (Topt, °C), then slower; destroyed for good by heat past Tm (°C, ten minutes there cost half its activity), so a boiled source stays dead once cooled; slower away from its optimum pH where something in the container states one (compare \`buffer-pH4\`, \`buffer-pH7\`, \`buffer-pH10\`). Its temperature is the container\'s (a heat source it stands in or on, `run` to set it). Kinds:', '');
  for (const [k, e] of Object.entries(H.enzymes)) add(`- \`${k}\`: ${e.name}; ${e.substrate} → ${e.product}; Topt ${e.Topt}, Tm ${e.Tm}, pH ${e.pHopt}; ${e.rule ? `the \`${e.rule}\` rule shows it` : `no rule shows it yet: it needs ${e.needs}`}.`);
  add('');

  add('## Declaring what the library lacks', '');
  add('Declare only what the lists above lack; a listed substance or rule always wins, since it is checked. Prefer a listed rule acting on a declared substance (a declared substance with `enzyme: { kind: "catalase" }` foams with peroxide) to a declared rule. A declared rule is a claim nothing checks, so the page shows it as student-defined: keep it to what a student would see at the bench, with real amounts.', '');
  const lists = (x) => '{\n' + Object.entries(x).map(([k, v]) => ` "${k}": [\n${v.map((it) => '  ' + JSON.stringify(it)).join(',\n')}\n ]`).join(',\n') + '\n}';
  add('```json', lists({
    substances: [{ id: 'glue', name: 'white glue', phase: 'liquid', color: '#f4f3ee', density: 1.05, tint: 0.9 }, { id: 'borax', name: 'borax solution', phase: 'liquid', color: '#eef3f6', density: 1.02, pH: 9.2, tint: 0.1 }, { id: 'slime', name: 'slime', phase: 'solid', color: '#e9ece4', density: 1.05 }],
    rules: [{ id: 'set', when: ['glue', 'borax'], secs: 60, makes: 'slime', shows: ['precipitate'] }],
  }), '```', '');
  add(`Properties a substance may have (\`has\`), each read by a rule: ${Object.entries(H.properties).map(([k, v]) => `\`${k}\`: ${v}`).join('; ')}.`, '');
  add(`Conditions a rule may name (\`if\`): ${Object.entries(H.conditions).map(([k, c]) => `\`${k}\` ${c.is}`).join('; ')}. A container is lit or warmed only by a device the procedure runs (\`run\`): a lamp switched on over it, a heat source it stands in or on.`, '');
  add('Effect presets a rule may show (`shows`):');
  for (const [k, v] of Object.entries(H.shows)) add(`- \`${k}\`: ${v}`);
  add('');

  add('## Catalog', '');
  add('Every prop, `key`: name. What it is. Tags: `[holds N mL]` a container whose `contents` you set and that rules run in; `[N mL]` measured liquid without contents; `pours`, `opens`, `clips: …`; `@` its anchors (for points and seat). A prop without `[holds]` takes no `contents`.', '');
  const byGroup = {};
  for (const [k, p] of Object.entries(H.props)) (byGroup[p.group] = byGroup[p.group] || []).push([k, p]);
  for (const [g, list] of Object.entries(byGroup)) {
    add(`### ${g}`, '');
    for (const [k, p] of list) {
      const tags = [];
      const ml = p.capacity ? ` ${p.capacity >= 10 ? Math.round(p.capacity) : Math.round(p.capacity * 10) / 10} mL` : '';
      if (p.container) tags.push(`[holds${ml}]`);
      else if (p.caps.includes('volume') && p.capacity) tags.push(`[${ml.trim()}]`);
      for (const c of ['pours', 'opens']) if (p.caps.includes(c)) tags.push(c);
      if (Object.keys(p.clips).length) tags.push(`clips: ${Object.keys(p.clips).join(', ')}`);
      if (p.measures) tags.push(`measures: ${Object.entries(p.measures).map(([m, is]) => `${m} (${is})`).join('; ')}`);
      if (p.reads) tags.push(`reads ${p.reads.unit}`);
      if (p.heats) tags.push(p.heats.fixed ? `heats: holds ${p.heats.setpoint} °C` : `heats: ${p.heats.min} to ${p.heats.max} °C, ${p.heats.setpoint} °C ${p.heats.on ? 'and on' : 'and off'} unless set`);
      if (p.beam) tags.push('lights');
      if (p.sites) tags.push(`sites: ${p.sites.length} (cores it gives)`);
      for (const c of ['scale', 'scoops', 'pipette', 'marks', 'labels', 'stopper', 'film', 'balloon']) if (p.caps.includes(c)) tags.push(c === 'scoops' && p.capacity ? `scoops ${p.capacity} mL heaped` : c);
      if (p.ranges && p.size) tags.push(`sets ${p.ranges[p.size].join(' to ')} µL (opts size: ${Object.entries(p.ranges).map(([s, r]) => `${s} ${r.join('-')}`).join(', ')})`);
      if (p.drop) tags.push(`drop ${p.drop} mL`);
      if (p.seats) tags.push(`#${p.number} (opts number: ${Object.keys(p.seats)[0]} to ${Object.keys(p.seats).pop()}, by neck)`);
      if (p.powder) tags.push(`powder: ${p.powder}`);
      if (p.anchors.length) tags.push('@' + p.anchors.join(','));
      add(`- \`${k}\`: ${p.name}.${p.variant ? '' : pad(firstSentence(p.desc))}${pad(tags.join(' '))}`);
    }
    add('');
  }

  add('## v2 props in full', '', 'The props whose state the acts drive: their behaviours, state and clips. A clip\'s stages name `actId.stage` captions on a `play` act; a clip whose only stage is its own name has none listed.', '');
  const same = new Map();
  for (const [k, p] of Object.entries(H.props)) {
    if (!p.behaviours) continue;
    const clips = Object.entries(p.clips).map(([c, x]) => `${c}${x.stages.length && x.stages.join() !== c ? ` (stages ${x.stages.join(', ')})` : ''}${x.opts ? ` ${JSON.stringify(x.opts)}` : ''}`).join('; ');
    const line = `${p.behaviours.join(', ')}. State: ${p.state.join(', ')}.${clips ? ` Clips: ${clips}.` : ''}`;
    same.set(line, [...(same.get(line) || []), k]);
  }
  for (const [line, keys] of same) add(`- ${keys.map((k) => '`' + k + '`').join(', ')}: ${line}`);
  add('');
  return L.join('\n');
}

/** The slice of the harvest the validator reads. */
function library(H) {
  return {
    props: Object.fromEntries(Object.entries(H.props).map(([k, p]) => [k, { name: p.name, caps: p.caps, anchors: p.anchors, clips: p.clips, container: p.container, capacity: p.capacity, ...(p.measures ? { measures: p.measures } : {}), ...(p.reads ? { reads: p.reads } : {}), ...(p.heats ? { heats: p.heats } : {}), ...(p.beam ? { beam: p.beam } : {}), ...(p.powder ? { powder: p.powder } : {}), ...(p.contents ? { contents: p.contents } : {}), box: p.box, ...(p.radius != null ? { radius: p.radius } : {}), ...(p.outer != null ? { outer: p.outer } : {}),
      ...(p.state ? { state: p.state } : {}), ...(p.sites ? { sites: p.sites } : {}), ...(p.tissue ? { tissue: true } : {}), ...(p.egg ? { egg: true } : {}), ...Object.fromEntries(['agar', 'leaf', 'paper', 'sample', 'membrane', 'view'].filter((k) => p[k]).map((k) => [k, p[k] === true || (Object.getPrototypeOf(p[k]) === Object.prototype && !p[k].isObject3D && Object.values(p[k]).every((v) => typeof v !== 'object')) ? p[k] : null]).filter(([, v]) => v)), ...(p.becomes ? { becomes: p.becomes } : {}),
      ...Object.fromEntries(['size', 'ranges', 'drop', 'dropper', 'number', 'seats', 'film', 'stretches'].filter((f) => p[f] != null).map((f) => [f, p[f]])),
      ...(optsOf(p.makerSrc) ? { opts: optsOf(p.makerSrc) } : {}) }])),
    verbs: Object.fromEntries(Object.entries(H.verbs).map(([k, v]) => [k, { roles: v.roles, opts: v.opts, stages: v.stages }])),
    substances: Object.fromEntries(Object.entries(H.substances).map(([k, s]) => [k, { name: s.name, phase: s.phase, ...(s.powder ? { powder: true, density: s.density } : {}), ...(s.has ? { has: s.has } : {}), ...(s.enzyme ? { enzyme: s.enzyme } : {}), ...(s.cells ? { cells: s.cells } : {}), ...(s.pH != null ? { pH: s.pH } : {}), ...(s.dissolves ? { dissolves: s.dissolves } : {}) }])),
    solutes: H.solutes, bufferPH: H.bufferPH,
    rules: Object.keys(H.rules),
    shows: H.shows, conditions: H.conditions, properties: H.properties, enzymes: H.enzymes,
  };
}

/** Each verb's info roles against how spec.js reads an act: a role list that drifted fails here. */
function assertRoles(H) {
  const bad = [];
  for (const [name, v] of Object.entries(H.verbs)) {
    if (!v.roles) { bad.push(`${name}: no info in lab/acts/*.check.js`); continue; }
    const want = H.vocab.roles[name] || ['obj'];
    const have = Object.keys(v.roles);
    if (want.some((r) => !have.includes(r))) bad.push(`${name}: spec.js reads ${want.join(', ')}, its info says ${have.join(', ')}`);
  }
  if (bad.length) throw new Error('lab/acts/checks.js info is out of step with spec.js:\n  ' + bad.join('\n  '));
}

(async () => {
  const schema = await require('../../api/_lab-builder.js').lib();   // schema.js's exports, its imports inlined
  const srv = await serve();
  let H;
  try { H = await harvest(srv.port); } finally { srv.stop(); }
  assertRoles(H);
  const md = render(H, schema);
  const lib = JSON.stringify(library(H), null, 1) + '\n';
  if (CHECK) {
    const stale = [[OUT_MD, md], [OUT_LIB, lib]].filter(([f, s]) => !fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== s).map(([f]) => path.relative(DEMOS, f));
    if (stale.length) { console.log(`stale: ${stale.join(', ')}; run node tools/lab-reference.js`); process.exit(1); }
    console.log('LabSpec.md and library.json are current');
    return;
  }
  fs.mkdirSync(path.dirname(OUT_LIB), { recursive: true });
  fs.writeFileSync(OUT_MD, md);
  fs.writeFileSync(OUT_LIB, lib);
  const n = Object.keys(H.props).length;
  console.log(`${path.relative(DEMOS, OUT_MD)}: ${md.length} chars, ~${Math.round(md.length / 3.8)} tokens; ${n} props, ${Object.keys(H.verbs).length} verbs, ${Object.keys(H.substances).length} substances, ${Object.keys(H.rules).length} rules`);
  if (H.skipped.length) console.log(`not buildable by a spec, left out (${H.skipped.length}):\n  ${H.skipped.join('\n  ')}`);
})().catch((e) => { console.error(e.message || e); process.exit(1); });
