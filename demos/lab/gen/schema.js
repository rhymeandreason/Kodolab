/* A generated lab: what a model writes, how it becomes a spec for lab/spec.js's runLab, and the
 * structural checks a reply must pass. Plain JSON in, so a fast model writes no code and a reply
 * is checked before anything runs. No imports and no THREE: run.html, tools/check-lab-spec.js and
 * tools/lab-reference.js all load this one file.
 *
 *   toSpec(json)                       the generated spec → runLab's spec
 *   check(spec, text, lib)             [{ level: 'error' | 'warn', where, msg }]
 *   inventions(spec)                   { substances, recipes, rules, substitutes }: what a spec declared, prepped or swapped
 *   FIELDS, DENIED, POINT, TEXT        what the reference prints
 *
 * The generated shape differs from a hand-written spec in four ways, each a seam for stored labs:
 * an act is { id, verb, args } with a unique id (runLab's `name`); rotations are degrees, since
 * JSON has no PI; a step's captions are the text's, keyed by act id; and nothing on the clock is
 * written (DENIED). `lib` is lab/gen/library.json, written by tools/lab-reference.js from the
 * library's own self-descriptions. */

export const FIELDS = {
  theme: 'optional accent: green, teal, sky, blue, indigo, violet, rose or orange',
  views: 'optional cameras { key: { t: [x,y,z] target, p: [x,y,z] position } }, cm. Default: one overview of the whole bench',
  start: 'optional view key the page opens on',
  props: '[{ id, prop, opts, at, ry, rot, scale, in, seat, contents, of }], built in order. id: your name for it (letters, digits, _), what acts, text.objects and points use. prop: a catalog key. opts: the maker\'s options (text it prints: "@props.key" reads text.props.key); a heat source [heats] takes setpoint (°C, in its range) and on (true or false), what it starts at, and a lamp [lights] takes on. at: optional, a point, where it stands: rough is fine, and a prop with none goes where the lab reads, left to right by first use, like containers in a row by their contents; the page keeps your places that are clear and moves only what collides. ry: degrees about the vertical; rot: [x, y, z] degrees. scale: a factor. in: an earlier prop id it sits inside, at a local [x, y, z] (none: the origin of the host). seat: "id.anchor", resting on an earlier prop\'s anchor. contents: { substance: amount } a container starts with (mL; µg for a solute). of: a container whose rule product this prop shows (DNA precipitate of the tube). The bench is added if you leave it out',
  steps: '[{ id, acts, view, why }] in order. id: the key of its words in text.steps. acts: what happens, in order, each { id, verb, args }. view: a view key, else the camera frames what the acts touch. why: false for no note',
  phases: '[{ key, steps: [step ids] }]: the procedure list\'s groups, in order; every step in exactly one. Words in text.phases',
  complete: 'optional { icon }: a Phosphor icon name (ph-flask) for the last toast',
  table: 'optional { rows, columns, groups }: the data table shown beside the bench, filled by record acts as the procedure reaches them. rows: prop ids, in order (default: the order records name them). columns: [{ id, label, unit, from, calc, of, in }]. label: its words ("@table.key" reads text.table.key; default text.table.<id>); unit: "g", "cm", "%"; the unit of what fills it (a ruler reads cm, a balance g). A derived column has from: [a, b], two column ids, and calc: "percent" ((b - a) / a x 100), "difference" (b - a) or "ratio" (b / a): it is computed, never recorded. A setup column has of and in, and reads the bench, never recorded: what each row was given, the independent variable a graph puts on x. of: a substance or solute ("salt" or "nacl", "sucrose", "water"), "temp", the container\'s temperature (unit "°C"), or "pH", its pH (unit "pH"); unit: what it reads, "g", "mg", "M" or "mM" for a solute (dissolved and undissolved for g, dissolved per litre for M), "mL", "g" or "mg" for anything else. in: "row", the row\'s prop is the container (rows are cups); "holder", the container the row\'s prop was put in (rows are cores, each soaked in a cup), read while it sits there. groups: optional, for repeated trials, the rows that repeat one condition, each shown as its mean ± SD under the rows (the class average a procedure asks for, never a column you compute): a column id, rows sharing its value (three cores in each concentration: the setup column), or [{ name, rows }] for a condition no column reads (raw and boiled cores: [{ "name": "Raw", "rows": [...] }, { "name": "Boiled", "rows": [...] }]), whose names a graph may put on x as the column "group"',
  graph: 'optional { kind, x, y, color, fit, error }: a graph under the data table, filled as the table is. kind: "scatter" (default), "line" or "bar". x, y: column ids, axis words and units from the columns (x the setup column, y the result: salt against percent change). color: optional column id that splits the points into series. fit: "linear" draws the least-squares line (scatter or line). error: "sd" (or "sem") plots each x\'s repeats as their mean with an error bar; give it with table.groups. Needs spec.table',
  substances: 'optional [{ id, name, phase, color, density, pH, buffer, indicator, has, enzyme, blend, tint } | { id, name, recipe }]: substances the list below lacks, declared for this lab, usable in contents and rules like a listed one. id: lowercase letters, digits and - (or _, the same id), not a listed key. phase: "liquid", "solid" (pieces) or "powder" (scooped, in g; density is its bulk density). color: "#hex". density: g/mL. pH: a liquid\'s, for any acid, base or buffer; a mix\'s pH follows from what went in, and enzymes, indicators, meters and baking soda read it. buffer: optional, mol/L of weak acid and its conjugate base holding that pH (0.05 for a stated pH under 6 or over 8, else 0). indicator: optional [[pH, "#hex"], ...], the colours a pH indicator turns. has: properties the reaction rules read (listed below). enzyme: optional { kind, strength, Topt, Tm, pHopt, active }, the enzyme it carries (kinds listed below), so a student\'s potato juice is a catalase source: kind is required; strength, its activity per gram against the kind\'s reference source (1); Topt, Tm and pHopt (°C, °C, pH) only where this source differs from the kind; active 0 for one already denatured (canned, cooked). blend: liquids sharing one mix into a layer (default "aqueous"; give another, with its density, for a liquid that floats or sinks as its own layer). tint: how strongly a liquid colours its layer, 0 clear to 1 (0.5). Shown as student-defined: nothing checks it. A reagent made up before the lab (a buffer, a salt solution, a student\'s own mix) is declared by its recipe instead, and nothing else: recipe: [{ of, mL | g }], each a listed (or earlier declared) liquid in mL, or a powder that dissolves or a solute in g. Its density, colour, properties (has) and molarity follow from the ingredients, the powders as if dissolved in its water on the bench, up to their solubility (table salt about 36 g per 100 mL); pH is not derived. It starts in a container labelled with its name. A recipe of listed substances is checked by the library, so it is not student-defined; one holding a declared substance is',
  rules: 'optional [{ id, when, if, secs, makes, keeps, shows }]: reactions the rules below lack, declared for this lab, run like a listed rule in any container that meets them. when: [substance or property, ...], all present in one container. if: optional conditions (listed below). secs: real seconds it takes (60). makes: the substance the used inputs turn into, volume for volume, or { substance: share } to split them. keeps: when entries it does not use up (an enzyme, a catalyst). shows: effect presets (listed below). Shown as student-defined: nothing checks its science',
  substitutes: 'optional [{ asked, used, why }]: one for everything the request names that this lab does not model as asked: a tool, step or substance swapped for the nearest listed one, or left out. asked: the request\'s words ("apple corer", "peel the potato"). used: what the lab does instead, in words a student reads ("cork borer"); leave it out for something left out. why: optional, a few words. The page lists them, so the student sees what changed',
};
export const CALCS = ['percent', 'difference', 'ratio'];
export const GRAPH_KINDS = ['scatter', 'line', 'bar'];
const SETUP_UNITS = { solute: ['g', 'mg', 'M', 'mM'], other: ['mL', 'g', 'mg'], temp: ['°C'], pH: ['pH'] };   // substances.js AMOUNT_UNITS; temp is lab/thermal.js's

const GROUP = 'group';   // measure.js GROUP: the pseudo column a group list fills

/* Keys a generated spec may not hold, and why: the clock is derived (Watch, captions, lapses),
   and anything that needs code is a hand-built lab's. */
export const DENIED = {
  spec: { levels: 'zoom levels need scene code', state: 'expressions need code', bind: 'expressions need code', frame: 'expressions need code', watch: 'the Watch camera is derived', controls: 'orbit limits are the library\'s', targets: 'clickable props are the ones text.objects names' },
  step: { run: 'a clock number: a step plays its acts at their own seconds', clicks: 'a clock number: use times on a play act', clock: 'a clock number: a lapse act sizes the time-lapse', beat: 'the beat is the phase\'s index', captions: 'captions are text.steps.<id>.captions, keyed by act id', caption: 'captions are text.steps.<id>.captions, keyed by act id', targets: 'the student clicks the first act\'s prop (the bench clock, a timer or calendar, for a step that only waits)' },
  act: { len: 'a clock number', start: 'a clock number', span: 'a clock number', delay: 'a clock number', lead: 'a clock number', trail: 'a clock number', dur: 'a clock number', durs: 'clock numbers', flow: 'a clock number', hold: 'a clock number', fade: 'a clock number', name: 'the act\'s id is its name', ease: 'motion curves are the library\'s' },
};

export const POINT = 'A point is [x, y, z] in cm on the bench (y up, the bench top at 0, the camera looks from +z); "id", a prop\'s origin; "id.anchor", one of its anchors; or { at: "id" | "id.anchor", add: [dx, dy, dz], level: f, rest: dy, ry, rot }. level: y at that fraction of the prop\'s liquid height; rest: y where the moved prop rests on the bench, plus dy; ry or rot (degrees) also turn a moved prop. A move to a container\'s anchor (tube.floor, bag.floor) puts the prop inside it, and one to a surface (tile.top, balance.pan, a bench point) sets it down there: either way it lands by the middle of its base, inside the wall or on the surface, clear of what is already there, so the point can be rough';

export const TEXT = {
  title: 'the lab\'s name',
  icon: 'optional Phosphor icon (ph-flask)',
  intro: '{ kicker, title, body }: the title card. title may hold <em>; body is two sentences: what the student will find out',
  phases: '{ key: { title, desc } } for every phase',
  steps: '{ id: { title, short, action, hint, detail, captions, hintMore } } for every step. action: the words after "Click to" on the prop\'s tooltip, a verb phrase ("weigh the core"), never starting with Click. hint: the card\'s instruction, naming the prop to click in <b>. detail: the procedure in a sentence or two, real amounts. captions: { actId: "words" | { text, note } }, what Watch shows from that act on: at least the step\'s first act. hintMore: for a step with times, "Click the <b>bag</b> to keep going · <b>{n}/{total}</b>"',
  objects: '{ propId: { name, short, desc } }: every prop a student clicks (each step\'s first act\'s prop), and any worth a hover name. A prop named here is clickable',
  why: 'optional [{ lab }]: one blue note per phase, in phase order: the science of what just happened',
  complete: '{ hint, caption, toast }: the end card\'s line, Watch\'s last caption, and a toast',
  props: 'optional { key: value }: words printed on props, read by opts "@props.key"',
  table: 'optional { title, <column id>: label }: the data table\'s words',
};

const RAD = Math.PI / 180;
const deg = (v) => (Array.isArray(v) ? v.map((x) => x * RAD) : v * RAD);
const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);

/** A point with ry / rot in degrees → radians, anything else as it is. */
function pointRad(p) {
  if (!isObj(p)) return p;
  const o = { ...p };
  if (o.ry != null) o.ry = deg(o.ry);
  if (o.rot) o.rot = deg(o.rot);
  return o;
}

export const DEFAULT_VIEWS = { overview: { t: [0, 3, 0], p: [0, 44, 66] } };

/** The generated spec as the library reads it: its declared ids in one form, and the marker a label
 *  act names supplied. check, toSpec, inventions, replay and score all read it, so they cannot
 *  disagree; a spec that needs neither comes back as it was. */
export function normalized(g) {
  return isObj(g) ? withMarkers(canonIds(g)) : g;
}

/* A declared substance or rule id may join its words with _ or -, and either spelling is the same
   id. A substance's is written with - as the library's keys are (dish-soap), a rule's with _ as an
   act's is, so a spec that already passes is unchanged. Two ids that differ only so are declared
   twice. */
const subKey = (s) => s.replace(/_/g, '-');
const ruleKey = (s) => s.replace(/-/g, '_');
function canonIds(g) {
  const D = Array.isArray(g.substances) ? g.substances : null, Rs = Array.isArray(g.rules) ? g.rules : null;
  const mine = new Set((D || []).filter((d) => isObj(d) && typeof d.id === 'string').map((d) => subKey(d.id)));
  const needs = (D || []).some((d) => isObj(d) && typeof d.id === 'string' && d.id.includes('_')) || (Rs || []).some((r) => isObj(r) && typeof r.id === 'string' && r.id.includes('-'));
  if (!needs) return g;
  const sub = (k) => (typeof k === 'string' && k.includes('_') && mine.has(subKey(k)) ? subKey(k) : k);
  const keys = (o) => (isObj(o) ? Object.fromEntries(Object.entries(o).map(([k, v]) => [sub(k), v])) : o);
  const list = (xs) => (Array.isArray(xs) ? xs.map(sub) : xs);
  const out = { ...g };
  if (D) out.substances = D.map((d) => (!isObj(d) ? d : { ...d, ...(typeof d.id === 'string' ? { id: subKey(d.id) } : {}), ...(Array.isArray(d.recipe) ? { recipe: d.recipe.map((r) => (isObj(r) ? { ...r, of: sub(r.of) } : r)) } : {}) }));
  if (Rs) out.rules = Rs.map((r) => {
    if (!isObj(r)) return r;
    const o = { ...r };
    if (typeof r.id === 'string') o.id = ruleKey(r.id);
    if (r.when != null) o.when = list(r.when);
    if (r.keeps != null) o.keeps = list(r.keeps);
    if (r.makes != null) o.makes = typeof r.makes === 'string' ? sub(r.makes) : keys(r.makes);
    return o;
  });
  if (Array.isArray(g.props)) out.props = g.props.map((d) => (isObj(d) && isObj(d.contents) ? { ...d, contents: keys(d.contents) } : d));
  if (isObj(g.table) && Array.isArray(g.table.columns)) out.table = { ...g.table, columns: g.table.columns.map((c) => (isObj(c) && c.of != null ? { ...c, of: sub(c.of) } : c)) };
  if (Array.isArray(g.steps)) out.steps = g.steps.map((s) => (!isObj(s) || !Array.isArray(s.acts) ? s : { ...s, acts: s.acts.map((a) => (isObj(a) && isObj(a.args) && a.args.substance != null ? { ...a, args: { ...a.args, substance: sub(a.args.substance) } } : a)) }));
  return out;
}

/** Catalog keys of the markers a label act writes with (props marked marks; check-lab.mjs holds them equal). */
export const MARKERS = ['marker', 'markerRed'];
/* A label act names its marker, and a bench that lacks the one it names gets it, as a bench that
   weighs gets a weigh boat (lab/ledger.js withWeighing): an act naming no marker takes the bench's
   first, else one added as 'marker'; one naming an id no prop has gets a marker of that id. */
function withMarkers(g) {
  if (!Array.isArray(g.steps) || !Array.isArray(g.props)) return g;
  const ids = new Set(g.props.filter(isObj).map((d) => d.id));
  const add = [];
  let first = g.props.find((d) => isObj(d) && MARKERS.includes(d.prop))?.id;
  const markerFor = (id) => {
    if (id == null) {
      if (first == null) { first = 'marker'; while (ids.has(first)) first = '_' + first; }
      id = first;
    }
    if (!ids.has(id)) { ids.add(id); add.push({ id, prop: 'marker' }); }
    return id;
  };
  const supply = (a) => {
    if (!isObj(a) || a.verb !== 'label' || !isObj(a.args)) return a;
    const id = a.args.obj;
    if (id != null && (typeof id !== 'string' || !ID.test(id) || ids.has(id))) return a;
    return { ...a, args: { ...a.args, obj: markerFor(id) } };
  };
  const steps = g.steps.map((s) => {
    if (!isObj(s) || !Array.isArray(s.acts)) return s;
    const acts = s.acts.map(supply);
    return acts.some((a, i) => a !== s.acts[i]) ? { ...s, acts } : s;
  });
  return steps.some((s, i) => s !== g.steps[i]) ? { ...g, props: [...g.props, ...add], steps } : g;
}

/** The generated spec → runLab's spec. */
export function toSpec(g) {
  g = normalized(g);
  const props = (g.props || []).map((d) => {
    const o = { ...d };
    for (const k of ['ry', 'rot', 'orient']) if (o[k] != null) o[k] = deg(o[k]);
    return o;
  });
  if (!props.some((d) => d.prop === 'bench')) props.unshift({ id: 'bench', prop: 'bench' });
  const steps = (g.steps || []).map((s) => {
    const { acts = [], ...rest } = s;
    return {
      ...rest,
      acts: acts.map((a) => {
        const args = { ...(a.args || {}) };
        for (const k of ['to', 'home']) if (args[k] != null) args[k] = pointRad(args[k]);
        return { name: a.id, verb: a.verb, ...args };
      }),
    };
  });
  const views = g.views && Object.keys(g.views).length ? g.views : DEFAULT_VIEWS;
  // the bench lays itself out (lab/layout.js); layout.at is a student's own { id: [x, z] }
  return { ...g, layout: { at: {}, ...(g.layout || {}) }, views, start: g.start && views[g.start] ? g.start : Object.keys(views)[0], props, steps };
}

/* ---------- checks ---------- */

const ID = /^[A-Za-z][A-Za-z0-9_]*$/;

/** Problems a model can act on. lib: { props: { key: { caps, anchors, clips, container, capacity, opts } },
 *  verbs: { name: { roles, opts } }, substances: { key: {...} }, roles: spec.js's positional roles }. */
export function check(spec, text, lib) {
  const out = [];
  const err = (where, msg) => out.push({ level: 'error', where, msg });
  const warn = (where, msg) => out.push({ level: 'warn', where, msg });
  if (!isObj(spec)) { err('spec', 'must be an object'); return out; }
  spec = normalized(spec);
  if (!isObj(text)) { err('text', 'must be an object'); text = {}; }

  for (const k of Object.keys(spec)) {
    if (k === 'layout') { if (!isObj(spec.layout) || (spec.layout.at != null && !(isObj(spec.layout.at) && Object.values(spec.layout.at).every((v) => Array.isArray(v) && v.length === 2 && v.every(Number.isFinite))))) err('spec.layout', 'a student\'s layout is { at: { propId: [x, z] } }'); continue; }   // written by a layout editor, not the model
    if (DENIED.spec[k]) err(`spec.${k}`, `not allowed in a generated lab: ${DENIED.spec[k]}`);
    else if (!FIELDS[k]) err(`spec.${k}`, `unknown field; a spec has ${Object.keys(FIELDS).join(', ')}`);
  }

  /* views */
  const views = spec.views || {};
  for (const [k, v] of Object.entries(views)) if (!isObj(v) || !vec3(v.t) || !vec3(v.p)) err(`views.${k}`, 'a view is { t: [x,y,z], p: [x,y,z] }');
  if (spec.start != null && !views[spec.start]) err('spec.start', `no view '${spec.start}'`);

  lib = declarations(spec, lib, err, warn);

  /* props */
  const P = {};   // id → { d, info }
  const T = text;
  const textAt = (path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), T);
  if (!Array.isArray(spec.props) || !spec.props.length) err('spec.props', 'must be a non-empty array');
  (spec.props || []).forEach((d, i) => {
    const where = `props[${i}]${d && d.id ? ` (${d.id})` : ''}`;
    if (!isObj(d)) return err(where, 'must be an object');
    if (!ID.test(d.id || '')) return err(where, 'id must be letters, digits and _, starting with a letter');
    if (P[d.id]) return err(where, `id '${d.id}' is used twice`);
    const info = d.prop === 'bench' ? { caps: [], anchors: [], clips: {} } : lib.props[d.prop];
    if (!info) err(where, `no prop '${d.prop}' in the catalog${near(d.prop, Object.keys(lib.props))}`);
    for (const k of Object.keys(d)) if (!['id', 'prop', 'opts', 'at', 'ry', 'rot', 'scale', 'in', 'seat', 'contents', 'of', 'orient', 'pivot', 'ring'].includes(k)) err(where, `unknown field '${k}'`);
    if (d.in != null) { if (!P[d.in]) err(where, `in: '${d.in}' is not a prop declared before it`); if (d.at != null && !vec3(d.at)) err(where, 'with in, at is a local [x, y, z] (none: the host\'s origin)'); }
    if (d.seat != null) checkAnchorRef(where + '.seat', d.seat, true);
    if (d.at != null && d.in == null) checkPoint(where + '.at', d.at, true);
    if (d.rot != null) { if (!vec3(d.rot)) err(where, 'rot is [x, y, z] in degrees'); else radians(where + '.rot', d.rot); }
    if (d.ry != null) { if (typeof d.ry !== 'number') err(where, 'ry is a number of degrees'); else radians(where + '.ry', [d.ry]); }
    if (d.scale != null && !(d.scale > 0)) err(where, 'scale is a positive number');
    if (d.opts != null) {
      // an object, '@text.path', or a list of either merged in order
      const parts = Array.isArray(d.opts) ? d.opts : [d.opts];
      const at = (v, w) => { if (typeof v === 'string' && v[0] === '@' && textAt(v.slice(1)) === undefined) err(w, `'${v}' reads text.${v.slice(1)}, which the text does not have`); };
      for (const o of parts) {
        if (typeof o === 'string') at(o, `${where}.opts`);
        else if (!isObj(o)) err(where, 'opts is an object of the maker\'s options');
        else for (const [k, v] of Object.entries(o)) {
          at(v, `${where}.opts.${k}`);
          if (info && Array.isArray(info.opts) && !info.opts.includes(k)) warn(`${where}.opts.${k}`, `${d.prop} takes ${info.opts.join(', ') || 'no options'}; '${k}' is ignored`);
        }
      }
    }
    if (info && info.heats && isObj(d.opts) && d.opts.setpoint != null) {
      if (info.heats.fixed) warn(`${where}.opts.setpoint`, `${d.prop} holds ${info.heats.setpoint} °C and cannot be set; leave setpoint out`);
      else setpointIn(`${where}.opts.setpoint`, { d, info }, d.opts.setpoint);
    }
    if (d.contents != null) {
      if (!isObj(d.contents)) err(where, 'contents is { substance: amount }');
      else {
        if (info && !info.container) err(where, `contents: '${d.prop}' is not a container. Containers: props marked [holds]`);
        let mL = 0;
        for (const [s, v] of Object.entries(d.contents)) {
          const sub = substanceIn(lib, s);
          if (!sub) err(`${where}.contents`, `no substance '${s}'; substances: ${Object.keys(lib.substances).join(', ')}`);
          if (!(typeof v === 'number' && v >= 0)) err(`${where}.contents.${s}`, 'an amount is a number (mL; µg for a solute)');
          else if (sub && sub.phase !== 'solute') mL += v;
          if (sub && sub.phase === 'liquid' && info && info.container && !info.caps.includes('liquid')) err(`${where}.contents.${s}`, `'${d.prop}' holds powder, not a liquid like ${s}: use a liquid container${capHint('liquid')}`);
        }
        if (info && info.capacity && mL > info.capacity * 1.05) err(where, `contents total ${mL} mL, over its ${info.capacity} mL capacity`);
      }
    }
    P[d.id] = { d, info };
  });
  for (const { d } of Object.values(P)) if (d.of != null && !(P[d.of] && P[d.of].info && P[d.of].info.container)) err(`props (${d.id}).of`, `'${d.of}' is not a container prop`);

  /** A °C a heat source is set to: a number in its range. */
  function setpointIn(where, p, v) {
    const h = p.info.heats, C = typeof v === 'string' ? parseFloat(v) : v;
    if (typeof C !== 'number' || !Number.isFinite(C)) return err(where, 'is a temperature in °C, a number');
    if (h.fixed) return err(where, `${p.d.prop} holds ${h.setpoint} °C and cannot be set`);
    if (C < h.min || C > h.max) err(where, `${C} °C is outside what ${p.d.prop} can hold (${h.min} to ${h.max} °C)${C < h.min ? `: for colder, stand it in an ice bath (${lib.props.icebath?.heats?.setpoint ?? 0} °C)` : ''}`);
  }
  function checkAnchorRef(where, ref, declaredOnly) {
    if (typeof ref !== 'string') return err(where, 'is "id.anchor"');
    const [id, anchor, more] = ref.split('.');
    if (more != null) return err(where, `'${ref}': one dot only, "id.anchor"`);
    const p = P[id];
    if (!p) return err(where, `'${id}' is not a prop${declaredOnly ? ' declared before it' : ''}`);
    if (anchor && p.info && !p.info.anchors.includes(anchor)) err(where, `'${p.d.prop}' has no anchor '${anchor}'; it has ${p.info.anchors.join(', ') || 'none'}`);
  }
  function checkPoint(where, v, declaredOnly) {
    if (Array.isArray(v)) { if (!vec3(v)) err(where, 'a point array is [x, y, z]'); return; }
    if (typeof v === 'string') return checkAnchorRef(where, v, declaredOnly);
    if (!isObj(v) || typeof v.at !== 'string') return err(where, 'a point is [x,y,z], "id", "id.anchor" or { at, add, level, rest, ry, rot }');
    checkAnchorRef(where + '.at', v.at, declaredOnly);
    for (const k of Object.keys(v)) if (!['at', 'add', 'level', 'rest', 'ry', 'rot', 'live'].includes(k)) err(where, `unknown point field '${k}'`);
    if (v.add != null && !vec3(v.add)) err(where + '.add', 'is [dx, dy, dz]');
    if (v.rot != null && !vec3(v.rot)) err(where + '.rot', 'is [x, y, z] degrees');
    if (v.level != null && !(v.level >= 0 && v.level <= 1)) err(where + '.level', 'is a fraction 0..1');
  }
  function radians(where, xs) {
    if (xs.some((x) => x !== 0) && xs.every((x) => Math.abs(x) <= 6.3) && xs.some((x) => !Number.isInteger(x))) warn(where, `${JSON.stringify(xs)} looks like radians; rotations are degrees`);
  }

  /* the data table */
  const table = spec.table;
  const cols = new Map();   // column id → column
  if (table != null) {
    if (!isObj(table) || !Array.isArray(table.columns) || !table.columns.length) err('spec.table', 'is { rows, columns: [{ id, label, unit }] }');
    else {
      for (const k of Object.keys(table)) if (!['rows', 'columns', 'groups'].includes(k)) err('spec.table', `unknown field '${k}'; a table has rows, columns, groups`);
      table.columns.forEach((c, i) => {
        const where = `table.columns[${i}]${c && c.id ? ` (${c.id})` : ''}`;
        if (!isObj(c) || !ID.test(c.id || '')) return err(where, 'a column is { id, label, unit }, id letters, digits and _');
        if (cols.has(c.id)) err(where, `column id '${c.id}' is used twice`);
        cols.set(c.id, c);
        for (const k of Object.keys(c)) if (!['id', 'label', 'unit', 'from', 'calc', 'of', 'in'].includes(k)) err(where, `unknown field '${k}'`);
        if (typeof c.label === 'string' && c.label[0] === '@' && textAt(c.label.slice(1)) === undefined) err(`${where}.label`, `'${c.label}' reads text.${c.label.slice(1)}, which the text does not have`);
        if (c.label == null && !(isObj(T.table) && T.table[c.id])) warn(where, `no label: give label, or text.table.${c.id}`);
        if ((c.calc == null) !== (c.from == null)) err(where, 'a derived column has both from: [a, b] and calc');
        if (c.calc != null && !CALCS.includes(c.calc)) err(`${where}.calc`, `is ${CALCS.join(', ')}`);
        if (c.of != null || c.in != null) setupColumn(where, c);
      });
      for (const c of cols.values()) if (c.from != null) {
        if (!Array.isArray(c.from) || c.from.length !== 2) { err(`table.columns (${c.id}).from`, 'is [a, b], two column ids'); continue; }
        for (const f of c.from) if (!cols.has(f) || cols.get(f).calc) err(`table.columns (${c.id}).from`, `'${f}' is not a recorded or setup column (${[...cols.values()].filter((x) => !x.calc).map((x) => x.id).join(', ')})`);
      }
      if (table.rows != null) {
        if (!Array.isArray(table.rows)) err('table.rows', 'is [prop ids]');
        else for (const r of table.rows) if (!P[r]) err('table.rows', `'${r}' is not a declared prop id`);
      }
      const G = table.groups;
      if (typeof G === 'string') { if (!cols.has(G)) err('table.groups', `no column '${G}'; columns: ${[...cols.keys()].join(', ')}`); else if (cols.get(G).calc) err('table.groups', `'${G}' is derived: group by what was varied (a setup column), or list the groups`); }
      else if (Array.isArray(G)) {
        const names = new Set(), seen = new Set();
        G.forEach((g, i) => {
          const where = `table.groups[${i}]`;
          if (!isObj(g) || typeof g.name !== 'string' || !g.name || !Array.isArray(g.rows) || !g.rows.length) return err(where, 'is { name, rows: [prop ids] }');
          for (const k of Object.keys(g)) if (!['name', 'rows'].includes(k)) err(where, `unknown field '${k}'; a group has name, rows`);
          if (names.has(g.name)) err(`${where}.name`, `'${g.name}' is used twice`);
          names.add(g.name);
          for (const r of g.rows) { if (!P[r]) err(`${where}.rows`, `'${r}' is not a declared prop id`); else if (seen.has(r)) err(`${where}.rows`, `'${r}' is in two groups`); seen.add(r); }
          if (g.rows.length < 2) warn(where, 'one row: a mean of one reading has no spread');
        });
        if (G.length && cols.has(GROUP)) err('table.groups', `a column is named '${GROUP}', which a group list fills`);
        if (G.length) cols.set(GROUP, { id: GROUP, group: true });
      } else if (G != null) err('table.groups', 'is a column id, or [{ name, rows }]');
    }
  }
  /** A setup column: of a substance or solute, in a unit that reads it, in the row or its holder. */
  function setupColumn(where, c) {
    if (c.calc != null || c.from != null) err(where, 'a column is derived (from, calc) or setup (of, in), not both');
    const solute = typeof c.of === 'string' && (lib.solutes?.[c.of] || lib.substances[c.of]?.dissolves);
    if (typeof c.of !== 'string' || !(c.of === 'temp' || c.of === 'pH' || solute || substanceIn(lib, c.of))) err(`${where}.of`, `'${c.of}' is no substance or solute; solutes: ${Object.keys(lib.solutes || {}).join(', ')}, a substance below, "temp" or "pH"`);
    else {
      const units = SETUP_UNITS[c.of === 'temp' || c.of === 'pH' ? c.of : solute ? 'solute' : 'other'];
      if (!units.includes(c.unit)) err(`${where}.unit`, `a setup column of ${c.of} reads ${units.join(', ')}; give one as unit`);
    }
    if (!['row', 'holder'].includes(c.in)) err(`${where}.in`, 'is "row" (the row\'s prop is the container) or "holder" (the container the row\'s prop was put in)');
  }

  /* steps and acts */
  const stepIds = new Set(), actIds = new Map();   // act id → step index
  const wetted = new Set();   // pH meters something has stood under, strips dipped
  const aligned = new Set();   // ruler ids an align has laid down, in act order
  let reads = 0;   // read acts so far: a record needs one before it
  let lastRead = null;   // { id, unit } of the last read: what a record writes
  const cutTo = new Map();   // prop id → cm a cut has trimmed it to, in act order
  for (const { d } of Object.values(P)) if (typeof d.at === 'string' && d.at.endsWith('.under')) wetted.add(d.at.split('.')[0]);
  for (const { d } of Object.values(P)) if (d.in != null && P[d.in]) fits(d.id, d.in, `props (${d.id}).in`);
  const ledger = new Map();   // container id → mL, as the acts leave it, in order
  const worn = new Map();   // balloon id → the container it is on
  const closed = new Map(), opened = new Set();   // container id → what closes it (fit), and capped ones a lid act opened
  for (const [id, { d, info }] of Object.entries(P)) if (info && info.container) ledger.set(id, sumML(d.contents));
  if (!Array.isArray(spec.steps) || !spec.steps.length) err('spec.steps', 'must be a non-empty array');
  const TS = isObj(T.steps) ? T.steps : {};
  (spec.steps || []).forEach((s, si) => {
    const where = `steps[${si}]${s && s.id ? ` (${s.id})` : ''}`;
    if (!isObj(s)) return err(where, 'must be an object');
    if (!ID.test(s.id || '')) return err(where, 'id must be letters, digits and _');
    if (stepIds.has(s.id)) err(where, `step id '${s.id}' is used twice`);
    stepIds.add(s.id);
    for (const k of Object.keys(s)) {
      if (DENIED.step[k]) err(`${where}.${k}`, `not allowed in a generated lab: ${DENIED.step[k]}`);
      else if (!['id', 'acts', 'view', 'why'].includes(k)) err(where, `unknown field '${k}'`);
    }
    if (s.view != null && !views[s.view]) err(`${where}.view`, `no view '${s.view}'`);
    if (!Array.isArray(s.acts) || !s.acts.length) return err(where, 'acts must be a non-empty array');
    const mine = [];
    s.acts.forEach((a, ai) => {
      const aw = `${where}.acts[${ai}]${a && a.id ? ` (${a.id})` : ''}`;
      if (!isObj(a)) return err(aw, 'an act is { id, verb, args }');
      for (const k of Object.keys(a)) if (!['id', 'verb', 'args'].includes(k)) err(aw, `'${k}' belongs in args: an act is { id, verb, args }`);
      if (!ID.test(a.id || '')) err(aw, 'every act needs an id: letters, digits and _');
      else if (actIds.has(a.id)) err(aw, `act id '${a.id}' is used twice; act ids are unique across the lab`);
      else actIds.set(a.id, si);
      const V = lib.verbs[a.verb];
      if (!V) return err(aw, `no verb '${a.verb}'; verbs: ${Object.keys(lib.verbs).join(', ')}`);
      const args = isObj(a.args) ? a.args : (err(aw, 'args must be an object'), {});
      const roles = Object.keys(V.roles);
      for (const k of Object.keys(args)) {
        if (DENIED.act[k]) err(`${aw}.args.${k}`, `not allowed in a generated lab: ${DENIED.act[k]}`);
        else if (!roles.includes(k) && !(k in V.opts) && !['after', 'with'].includes(k)) err(`${aw}.args.${k}`, `${a.verb} takes ${[...roles, ...Object.keys(V.opts), 'after', 'with'].join(', ')}`);
      }
      for (const k of ['after', 'with']) if (args[k] != null && !mine.includes(args[k]) && !actIds.has(args[k])) err(`${aw}.args.${k}`, `'${args[k]}' is not an earlier act's id`);
      // roles: a prop id each, except a point (move.to) and an anchor (attach.to); transfer's may be absent
      for (const r of roles) {
        const v = args[r];
        if (a.verb === 'move' && r === 'to') { if (v == null) err(aw, 'move needs to: a point'); else checkPoint(`${aw}.args.to`, v); continue; }
        if (a.verb === 'attach' && r === 'to') { if (v == null) err(aw, 'attach needs to: "id.anchor"'); else checkAnchorRef(`${aw}.args.to`, v); continue; }
        if (v == null) { if (a.verb !== 'transfer' && a.verb !== 'lapse') err(aw, `${a.verb} needs ${r}: ${V.roles[r].is}`); continue; }
        const id = typeof v === 'string' ? v.split('.')[0] : null;
        const p = id && P[id];
        if (!p) { err(`${aw}.args.${r}`, `'${v}' is not a declared prop id`); continue; }
        for (const need of V.roles[r].needs || []) {   // 'a | b': either will do
          const any = need.split('|').map((c) => c.trim());
          if (p.info && !any.some((c) => p.info.caps.includes(c))) err(`${aw}.args.${r}`, `'${id}' (${p.d.prop}) cannot be ${V.roles[r].is}: it has no '${any.join("' or '")}'${any.map(capHint).join('')}`);
        }
      }
      for (const k of ['at', 'over', 'floor', 'home']) if (args[k] != null && k in V.opts) checkPoint(`${aw}.args.${k}`, args[k]);
      if (a.verb === 'cut' && typeof args.length === 'number' && P[args.into]) cutTo.set(args.into, args.length);
      if (a.verb === 'move' && args.to != null) {
        const ref = typeof args.to === 'string' ? args.to : isObj(args.to) && typeof args.to.at === 'string' && !args.to.add ? args.to.at : null;
        const [host, anchor] = ref ? ref.split('.') : [];
        if (host && (!anchor || ['floor', 'mouth'].includes(anchor))) fits(args.obj, host, aw);
      }
      const wet = a.verb === 'move' ? args.to : a.verb === 'dip' ? args.at : null;
      if (wet != null) {
        const tool = P[args.obj]?.info, onto = String((typeof wet === 'string' ? wet : wet.at) || '').split('.'), host = P[onto[0]]?.info;
        if (host?.caps.includes('tests-pH') && host.anchors.includes('under')) {
          if (onto[1] === 'under') wetted.add(onto[0]); else err(`${aw}.args.to`, `a container is read by '${onto[0]}' at '${onto[0]}.under'`);
        }
        if (tool?.caps.includes('tests-pH')) {
          if (tool.anchors.includes('under')) { if (a.verb === 'dip') err(aw, `'${args.obj}' stays where it stands: move the container to '${args.obj}.under' instead`); } else if (host?.container) wetted.add(args.obj);
        }
      }
      if (a.verb === 'play') {
        const p = P[args.obj];
        if (!args.clip) err(aw, 'play needs clip');
        else if (p && p.info && !(args.clip in p.info.clips)) err(`${aw}.args.clip`, `'${p.d.prop}' has no clip '${args.clip}'; it has ${Object.keys(p.info.clips).join(', ') || 'none'}`);
      }
      if (a.verb === 'run') {
        const p = P[args.obj], caps = (p && p.info && p.info.caps) || [];
        if (p && p.info && !caps.includes('heats') && !caps.includes('lights')) err(`${aw}.args.obj`, `'${args.obj}' (${p.d.prop}) is no device run can operate: a heat source (heats) or a lamp (lights)`);
        if (args.on != null && typeof args.on !== 'boolean') err(`${aw}.args.on`, 'is true or false');
        if (args.to != null && !caps.includes('heats')) err(`${aw}.args.to`, 'to is the °C a heat source is set to');
        else if (args.to != null && args.on === false) err(`${aw}.args.to`, 'a device switched off has no setting: leave to out');
        else if (args.to != null) setpointIn(`${aw}.args.to`, p, args.to);
        for (const k of ['secs', 'days']) if (args[k] != null && !(typeof args[k] === 'number' && args[k] > 0)) err(`${aw}.args.${k}`, k === 'secs' ? 'is real seconds, a positive number' : 'is days, a positive number');
        if ((args.secs != null || args.days != null) && args.on === false) err(aw, 'a run for secs switches the device on for that long, then off: leave on out');
        if (args.secs != null && args.days != null) err(aw, 'give secs or days, not both');
      }
      for (const k of ['times', 'n', 'turns']) if (args[k] != null && !(Number.isInteger(args[k]) && args[k] > 0)) err(`${aw}.args.${k}`, 'is a whole number');
      measuring(a.verb, args, aw);
      hands(a.verb, args, aw);
      if (a.verb === 'lapse' && P[args.obj] && !(P[args.obj].info && P[args.obj].info.container)) err(aw, `lapse is on a container; '${args.obj}' is not one`);
      if (a.verb === 'scoop' && P[args.into] && !(P[args.into].info && P[args.into].info.container)) err(`${aw}.args.into`, `scoop tips into a container that keeps a ledger; '${args.into}' (${P[args.into].d.prop}) does not: use a beaker, cup or tube`);
      if (a.verb === 'pour' || a.verb === 'transfer') {
        const src = a.verb === 'pour' ? args.obj : args.from;
        const v = args.mL;
        if (v == null) { if (a.verb === 'transfer') err(aw, 'transfer needs mL'); else warn(aw, 'a pour with no mL moves nothing; give real mL or "all"'); }
        else if (!(v === 'all' || (typeof v === 'number' && v > 0))) err(`${aw}.args.mL`, 'is a positive number of mL, or "all"');
        if (a.verb === 'pour' && typeof v === 'number') for (const r of ['obj', 'into']) {
          const p = P[args[r]];
          if (p && p.info && !p.info.caps.includes('volume')) err(`${aw}.args.${r}`, `'${args[r]}' (${p.d.prop}) has no measured volume, so it cannot take a pour in mL`);
        }
        if (args.substance != null && !substanceIn(lib, args.substance)) err(`${aw}.args.substance`, `no substance '${args.substance}'`);
        // the ledger: a container poured from must hold something by then
        const has = src != null && ledger.has(src) ? ledger.get(src) : null;
        if (has != null && has <= 1e-6) err(aw, `pours from '${src}', which holds nothing at that point: give it contents, or fill it first`);
        else if (has != null && typeof v === 'number' && v > has * 1.05) warn(aw, `pours ${v} mL from '${src}', which holds about ${round(has)} mL then`);
        if (src != null && ledger.has(src) && P[src].info && P[src].info.container && args.substance != null) warn(`${aw}.args.substance`, `'${src}' has contents, so what flows is what it holds; substance is ignored`);
        const moved = v === 'all' ? (has ?? 0) : typeof v === 'number' ? v : 0;
        if (has != null) ledger.set(src, Math.max(0, has - moved));
        const into = args.into;
        if (into != null && ledger.has(into)) {
          ledger.set(into, ledger.get(into) + moved);
          const cap = P[into].info.capacity;
          if (cap && !P[into].info.caps.includes('filters') && ledger.get(into) > cap * 1.05) warn(aw, `'${into}' would hold ${round(ledger.get(into))} mL, over its ${cap} mL`);
        }
      }
      mine.push(a.id);
    });
    // words for the step
    const ts = TS[s.id];
    if (!isObj(ts)) return err(`text.steps.${s.id}`, 'missing: every step needs { title, hint, detail, captions }');
    for (const k of ['title', 'hint', 'detail']) if (typeof ts[k] !== 'string' || !ts[k]) err(`text.steps.${s.id}.${k}`, 'missing');
    const caps = isObj(ts.captions) ? ts.captions : {};
    if (!Object.keys(caps).length) err(`text.steps.${s.id}.captions`, `missing: { actId: "words" }, at least for '${mine[0]}'`);
    for (const k of Object.keys(caps)) {
      const [act, stage] = k.split('.');
      if (!mine.includes(act)) { err(`text.steps.${s.id}.captions.${k}`, `'${act}' is not an act of this step (${mine.join(', ')}); a caption is keyed by its act's id`); continue; }
      if (stage == null) continue;
      const a = s.acts.find((x) => x.id === act), args = (a && a.args) || {};
      const stages = a.verb === 'play' ? ((P[args.obj] && P[args.obj].info && P[args.obj].info.clips[args.clip]) || {}).stages : (lib.verbs[a.verb] || {}).stages;
      if (stages && !stages.includes(stage)) err(`text.steps.${s.id}.captions.${k}`, `${a.verb === 'play' ? `clip ${args.clip}` : a.verb} has no stage '${stage}'; its stages: ${stages.join(', ')}`);
    }
    if (Object.keys(caps).length && !Object.keys(caps).some((k) => k.split('.')[0] === mine[0])) warn(`text.steps.${s.id}.captions`, `nothing captions the first act '${mine[0]}': a generated caption shows until the first one you wrote`);
    if (s.acts.some((a) => a.args && a.args.times) && !ts.hintMore) warn(`text.steps.${s.id}`, 'a step with times wants hintMore ({n}/{total})');
    // what a student clicks: the first act's prop that text.objects names (spec.js runLab), else,
    // for a step that waits on the whole bench (a lapse with no obj), the bench clock
    const subjects = s.acts.map((a) => a && a.args && (a.verb === 'transfer' ? a.args.from : a.verb === 'weigh' ? a.args.obj ?? a.args.from : a.args.obj)).filter(Boolean);
    const objs = isObj(T.objects) ? T.objects : {};
    const benchWait = s.acts.some((a) => a && a.verb === 'lapse' && !(isObj(a.args) && a.args.obj != null));
    if (!subjects.some((id) => objs[id]) && !benchWait) err(`steps (${s.id})`, subjects.length ? `nothing to click: name its first act's prop '${subjects[0]}' in text.objects` : 'nothing to click: its acts name no prop; a step that only waits is a lapse with no obj (clicked on the bench clock)');
  });

  if (table != null && isObj(table) && Array.isArray(table.columns)) {
    const recorded = new Set((spec.steps || []).flatMap((s) => (isObj(s) && Array.isArray(s.acts) ? s.acts : [])).filter((a) => a && a.verb === 'record' && a.args).map((a) => a.args.column));
    for (const c of cols.values()) if (!c.calc && !c.group && c.of == null && !recorded.has(c.id)) warn(`table.columns (${c.id})`, 'no record act fills this column');
    // a setup column in: 'row' reads the row's own contents, so every row is a container
    const rows = Array.isArray(table.rows) ? table.rows : [...new Set((spec.steps || []).flatMap((s) => (isObj(s) && Array.isArray(s.acts) ? s.acts : [])).filter((a) => a && a.verb === 'record' && a.args).map((a) => a.args.obj))];
    for (const c of cols.values()) if (c.of != null && c.in === 'row') for (const r of rows) if (P[r] && P[r].info && !P[r].info.container) err(`table.columns (${c.id}).in`, `'${r}' (${P[r].d.prop}) is a row and holds nothing: use in: "holder" for the container it was put in`);
  }

  /* the graph */
  if (spec.graph != null) {
    const g = spec.graph;
    if (!isObj(g)) err('spec.graph', 'is { kind, x, y, color, fit }');
    else if (table == null) err('spec.graph', 'needs spec.table: a graph plots two of its columns');
    else {
      for (const k of Object.keys(g)) if (!['kind', 'x', 'y', 'color', 'fit', 'error'].includes(k)) err('spec.graph', `unknown field '${k}'; a graph has kind, x, y, color, fit, error`);
      if (g.error != null && g.error !== 'sd' && g.error !== 'sem') err('graph.error', 'is "sd" or "sem"');
      if (g.error != null && table.groups == null) warn('graph.error', 'error bars need repeats: give table.groups, the rows that repeat each condition');
      if (g.y === GROUP) err('graph.y', `'${GROUP}' is a name, not a measurement`);
      if (g.kind != null && !GRAPH_KINDS.includes(g.kind)) err('graph.kind', `is ${GRAPH_KINDS.join(', ')}`);
      for (const k of ['x', 'y', 'color']) {
        if (g[k] == null) { if (k !== 'color') err(`graph.${k}`, `missing: a column id of spec.table (${[...cols.keys()].join(', ')})`); continue; }
        if (!cols.has(g[k])) err(`graph.${k}`, `no column '${g[k]}'; columns: ${[...cols.keys()].join(', ')}`);
      }
      if (g.x != null && g.x === g.y) err('graph.y', `plots '${g.y}' against itself; x is what was varied, y what was measured`);
      if (g.fit != null && g.fit !== 'linear' && g.fit !== 'none') err('graph.fit', 'is "linear"');
      if (g.fit === 'linear' && g.kind === 'bar') err('graph.fit', 'a fit line goes on a scatter or line graph, not bars');
    }
  }

  /* phases */
  if (!Array.isArray(spec.phases) || !spec.phases.length) err('spec.phases', 'must be a non-empty array');
  const inPhase = new Map();
  (spec.phases || []).forEach((p, i) => {
    const where = `phases[${i}]${p && p.key ? ` (${p.key})` : ''}`;
    if (!isObj(p) || !ID.test(p.key || '') || !Array.isArray(p.steps)) return err(where, 'a phase is { key, steps: [step ids] }');
    if (!(isObj(T.phases) && isObj(T.phases[p.key]) && T.phases[p.key].title)) err(`text.phases.${p.key}`, 'missing { title, desc }');
    for (const id of p.steps) {
      if (!stepIds.has(id)) err(where, `no step '${id}'`);
      if (inPhase.has(id)) err(where, `step '${id}' is already in phase '${inPhase.get(id)}'`);
      inPhase.set(id, p.key);
    }
  });
  const order = (spec.phases || []).flatMap((p) => (p && Array.isArray(p.steps) ? p.steps : []));
  for (const id of stepIds) if (!inPhase.has(id)) err('spec.phases', `step '${id}' is in no phase`);
  if (order.join() !== [...stepIds].filter((id) => inPhase.has(id)).join()) warn('spec.phases', 'phases list steps out of the steps\' order; the steps play in steps order');

  /* text */
  for (const k of Object.keys(T)) if (!TEXT[k] && !['info', 'levels'].includes(k)) warn(`text.${k}`, `unknown key; text has ${Object.keys(TEXT).join(', ')}`);
  if (!T.title) err('text.title', 'missing');
  if (!isObj(T.intro) || !T.intro.title || !T.intro.body) err('text.intro', 'missing { kicker, title, body }');
  for (const id of Object.keys(isObj(T.objects) ? T.objects : {})) {
    if (!P[id]) err(`text.objects.${id}`, `no prop '${id}': objects are keyed by prop id`);
    else if (!T.objects[id] || !T.objects[id].name) err(`text.objects.${id}`, 'needs a name');
  }
  for (const id of Object.keys(TS)) if (!stepIds.has(id)) warn(`text.steps.${id}`, 'no step with this id');
  for (const [id, ts] of Object.entries(TS)) {
    if (!isObj(ts)) continue;
    if (typeof ts.action === 'string' && /^\s*click\b/i.test(ts.action)) warn(`text.steps.${id}.action`, `it follows "Click to" on the tooltip: write "${ts.action.replace(/^\s*click\s+(?:on\s+)?(?:[^]*?\s)?to\s+/i, '')}", not "${ts.action}"`);
    const bare = (x) => String(x).toLowerCase().replace(/[^a-z0-9]/g, '');
    for (const k of ['hint', 'hintMore', 'detail']) for (const m of String(ts[k] ?? '').matchAll(/<b>\s*([A-Za-z][A-Za-z0-9_]*)\s*<\/b>/g)) {
      const o = isObj(T.objects) && T.objects[m[1]];
      if (P[m[1]] && o && o.name && ![o.name, o.short].some((n) => n && bare(n) === bare(m[1]))) warn(`text.steps.${id}.${k}`, `names <b>${m[1]}</b>, a prop id: use its name in text.objects ("${o.short || o.name}")`);
    }
  }
  // a reagent's own bottle (lugol, benedicts, peroxide) is filled by its contents, not its label
  for (const { d, info } of Object.values(P)) if (info && info.container && !info.powder && lib.substances && lib.substances[d.prop] && !(d.contents && Object.keys(d.contents).length)) warn(`props (${d.id})`, `the ${info.name} bottle starts empty, so nothing pours from it: give contents: { "${d.prop}": mL }`);
  for (const { d, info } of Object.values(P)) if (info && info.powder && !(d.contents && Object.keys(d.contents).length) && d.prop === 'jar') warn(`props (${d.id})`, `a bare jar holds ${info.powder}: give contents, or pick a jar the catalog fills with the powder you mean`);
  // a container the text names as a reagent, holding water: the fallback, and no rule will run on it
  for (const { d, info } of Object.values(P)) {
    const keys = Object.keys(d.contents || {}).filter((k) => d.contents[k] > 0);
    const nm = isObj(T.objects) && isObj(T.objects[d.id]) && typeof T.objects[d.id].name === 'string' ? T.objects[d.id].name.replace(/<[^>]*>/g, '') : '';
    if (!info || !info.container || !keys.length || keys.some((k) => k !== 'water') || !nm || WATERY.test(nm)) continue;
    if (nm.toLowerCase().replace(VESSEL, ' ').replace(/[^a-z]+/g, ' ').trim()) warn(`props (${d.id})`, `'${d.id}' is called "${nm}" but holds water: no rule will run on it. Use the substance it is, declare it in spec.substances, or name it as water`);
  }
  if (T.why != null && (!Array.isArray(T.why) || T.why.some((w) => !isObj(w) || typeof w.lab !== 'string'))) err('text.why', 'is [{ lab: "..." }], one per phase');
  else if (Array.isArray(T.why) && spec.phases && T.why.length !== spec.phases.length) warn('text.why', `${T.why.length} notes for ${spec.phases.length} phases`);
  if (!isObj(T.complete) || !T.complete.hint) warn('text.complete', 'missing { hint, caption, toast }');

  return out;

  /** The hand verbs, in act order: a pipette's volume against its range, drops' count, how a mix
   *  goes, what a fit closes and a label says; containers closed and opened as the acts leave them,
   *  and the mL ledger the pipettes and droppers move. */
  function hands(verb, args, aw) {
    const info = (id) => (P[id] && P[id].info) || null;
    const isBox = (id) => !!(info(id) && info(id).container);
    const stoppered = (role) => { const id = args[role]; if (id != null && closed.has(id)) err(`${aw}.args.${role}`, `'${id}' is closed (${closed.get(id)}) then: fit it off first`); };
    if (!['fit', 'pipette', 'drops'].includes(verb)) for (const role of ['from', 'into']) if (closed.get(args[role]) === 'balloon') stoppered(role);
    const take = (src, mL) => {   // the ledger, as pour's
      const has = src != null && ledger.has(src) ? ledger.get(src) : null;
      if (has != null && has + 1e-9 < mL) err(aw, `takes ${round3(mL)} mL from '${src}', which holds ${round3(has)} mL then`);
      if (has != null) ledger.set(src, Math.max(0, has - mL));
    };
    const give = (into, mL) => { if (into != null && ledger.has(into)) ledger.set(into, ledger.get(into) + mL); };
    if (verb === 'pipette') {
      const uL = typeof args.uL === 'number' ? args.uL : typeof args.mL === 'number' ? args.mL * 1000 : null;
      if (!(uL > 0)) return err(aw, 'pipette needs uL: the µL it moves (or mL)');
      const i = info(args.obj), size = optsOf(P[args.obj] && P[args.obj].d).size ?? (i && i.size), range = i && i.ranges && i.ranges[size];
      if (range && (uL < range[0] - 1e-9 || uL > range[1] + 1e-9)) {
        const fits = Object.entries(i.ranges).filter(([, [lo, hi]]) => uL >= lo && uL <= hi).map(([k]) => k);
        err(`${aw}.args.uL`, `a ${size} sets ${range[0]} to ${range[1]} µL, not ${uL}${fits.length ? `: give the micropipette opts { size: "${fits[fits.length - 1]}" }` : ''}`);
      }
      stoppered('from'); stoppered('into');
      take(args.from, uL / 1000); give(args.into, uL / 1000);
    } else if (verb === 'drops') {
      const i = info(args.obj), drop = (i && i.drop) || 0.05;
      const n = typeof args.n === 'number' ? args.n : typeof args.mL === 'number' ? Math.max(1, Math.round(args.mL / drop)) : null;
      if (!(n > 0)) return err(aw, 'drops needs n (how many drops) or mL');
      const mL = typeof args.mL === 'number' ? args.mL : n * drop;
      const src = args.from != null ? args.from : isBox(args.obj) ? args.obj : null;
      if (args.from != null && !P[args.from]) err(`${aw}.args.from`, `'${args.from}' is not a declared prop id`);
      else if (args.from != null && P[args.from].info && !P[args.from].info.caps.includes('liquid')) err(`${aw}.args.from`, `'${args.from}' (${P[args.from].d.prop}) cannot be the container drawn from: it has no 'liquid'${capHint('liquid')}`);
      if (src == null && i && !i.dropper) err(aw, `'${args.obj}' (${P[args.obj].d.prop}) draws before it drops: give from, the container it draws from`);
      if (args.substance != null && !substanceIn(lib, args.substance)) err(`${aw}.args.substance`, `no substance '${args.substance}'`);
      // past one bulbful the bench draws again (lab/ledger.js expand), up to MAX_TRIPS draws
      if (args.from != null && i && i.capacity && trips(mL, i.capacity) > MAX_TRIPS) err(aw, `draws ${round3(mL)} mL, ${trips(mL, i.capacity)} bulbfuls of '${args.obj}' (${i.capacity} mL each): pour it, or draw at most ${MAX_TRIPS * i.capacity} mL`);
      stoppered('from'); stoppered('into');
      take(src, mL); give(args.into, mL);
    } else if (verb === 'mix') {
      const how = args.how ?? 'shake';
      if (!MIX_HOW.includes(how)) return err(`${aw}.args.how`, `is ${MIX_HOW.join(', ')}`);
      if (P[args.obj] && !isBox(args.obj)) err(aw, `mix is on a container; '${args.obj}' is not one`);
      const capped = (info(args.obj) && (info(args.obj).state || []).includes('open')) && !opened.has(args.obj);
      if ((how === 'shake' || how === 'invert') && !closed.has(args.obj) && !capped) err(aw, `${how} needs '${args.obj}' closed: fit a stopper, parafilm or tape first (or swirl it open)`);
    } else if (verb === 'fit') {
      const f = info(args.obj), box = info(args.into);
      if (!f || !box) return;
      const kind = f.film || (f.caps.includes('stopper') ? 'stopper' : f.caps.includes('balloon') ? 'balloon' : null);
      if (!box.container) return err(`${aw}.args.into`, `'${args.into}' is not a container`);
      if ((box.state || []).includes('open')) return err(`${aw}.args.into`, `'${args.into}' (${P[args.into].d.prop}) has its own cap: open or close it with lid`);
      if (args.off) {
        if (closed.get(args.into) !== kind) err(aw, `fit off: '${args.into}' has no ${kind} on it then`);
        closed.delete(args.into);
        worn.delete(args.obj);
        return;
      }
      if (kind === 'balloon') {
        const [lo, hi] = f.stretches, R = box.outer, own = P[args.into].d, auto = own.prop === 'tube' && ['od', 'r', 'h'].every((k) => optsOf(own)[k] == null);   // a tube sized by the bench is always one it grips
        if (!auto && !(R >= lo && R <= hi)) err(`${aw}.args.into`, `a balloon does not go over '${args.into}' (${own.prop}): it needs a round mouth ${round(2 * lo)} to ${round(2 * hi)} cm across; use ${Object.entries(lib.props).filter(([, p]) => p.container && p.outer >= lo && p.outer <= hi && !(p.state || []).includes('open')).map(([k]) => k).slice(0, 6).join(', ')}`);
        if (worn.has(args.obj)) err(`${aw}.args.obj`, `'${args.obj}' is on '${worn.get(args.obj)}' already: give each container a balloon of its own`);
        worn.set(args.obj, args.into);
      }
      if (closed.has(args.into)) err(aw, `'${args.into}' is closed already (${closed.get(args.into)})`);
      const td = P[args.into] && P[args.into].d, sized = td && td.prop !== 'tube' || ['od', 'r', 'h'].some((k) => optsOf(td)[k] != null);
      if (kind === 'stopper' && f.seats && box.radius && sized) {
        const n = optsOf(P[args.obj].d).number ?? f.number, s = f.seats[n], ok = Object.entries(f.seats).filter(([, [lo, hi]]) => lo < box.radius && box.radius < hi).map(([k]) => k);
        if (s && !(s[0] < box.radius && box.radius < s[1])) err(`props (${args.obj})`, `stopper #${n} does not fit '${args.into}' (a ${Math.round(box.radius * 20)} mm neck)${ok.length ? `: give it opts { number: ${ok[ok.length - 1]} }` : ''}`);
      } else if (kind === 'stopper' && f.seats && !sized) {   // a tube with no size is sized to its stopper: the stopper needs only to fit some stock tube
        const n = optsOf(P[args.obj].d).number, s = n != null && f.seats[n], ok = Object.entries(f.seats).filter(([, [lo, hi]]) => STOCK_MOUTHS.some((r) => lo < r && r < hi)).map(([k]) => k);
        if (s && !STOCK_MOUTHS.some((r) => s[0] < r && r < s[1])) err(`props (${args.obj})`, `stopper #${n} fits no stock test tube (${STOCK_MOUTHS.map((r) => Math.round(r * 20)).join(', ')} mm necks): give it opts { number: ${ok[Math.floor((ok.length - 1) / 2)]} }, or leave number out and it takes the tube's`);
      }
      closed.set(args.into, kind);
    } else if (verb === 'label') {
      if (!(typeof args.text === 'string' && args.text.trim() && args.text.trim().length <= 12)) err(`${aw}.args.text`, 'label needs text: 1 to 12 characters (a code for a blind design)');
    } else if (verb === 'lid' && args.obj != null) {
      if (args.open === false) opened.delete(args.obj); else opened.add(args.obj);
    }
  }

  /** align, read, record, scoop and weigh: what each needs of the props it names, in act order. */
  function measuring(verb, args, aw) {
    const info = (id) => (P[id] && P[id].info) || null;
    const with_ = (key) => Object.entries(lib.props).filter(([, p]) => p[key]).map(([k]) => k).slice(0, 8).join(', ');
    if (verb === 'align') {
      const m = info(args.to) && info(args.to).measures;
      if (P[args.to] && !m) err(`${aw}.args.to`, `'${args.to}' (${P[args.to].d.prop}) offers nothing to measure; props that do: ${with_('measures')}`);
      else if (m && args.what != null && !m[args.what]) err(`${aw}.args.what`, `'${args.to}' measures ${Object.keys(m).join(', ')}`);
      if (P[args.obj] && info(args.obj) && info(args.obj).caps.includes('scale')) aligned.add(args.obj);
    } else if (verb === 'read') {
      const i = info(args.obj);
      if (i && !i.reads) {
        if (!i.caps.includes('scale')) err(`${aw}.args.obj`, `'${args.obj}' (${P[args.obj].d.prop}) has no display or reading; instruments that do: ${with_('reads')}, or a ruler after an align`);
        else if (!aligned.has(args.obj)) err(aw, `read '${args.obj}': align it against something first`);
      }
      if (i && i.caps.includes('tests-pH') && args.obj) {
        const meter = i.anchors.includes('under');
        if (!wetted.has(args.obj)) err(aw, meter ? `read '${args.obj}': move a container to '${args.obj}.under' first, so its electrode is in something` : `read '${args.obj}': dip it in a container first`);
      }
      lastRead = i ? { id: args.obj, unit: i.reads ? i.reads.unit : i.caps.includes('scale') ? 'cm' : null } : null;
      reads++;
    } else if (verb === 'record') {
      if (table == null) err(aw, 'record needs spec.table');
      else if (args.column == null) err(aw, 'record needs column: a column id of spec.table');
      else if (!cols.has(args.column)) err(`${aw}.args.column`, `no column '${args.column}'; columns: ${[...cols.keys()].join(', ')}`);
      else if (cols.get(args.column).group) err(`${aw}.args.column`, `'${args.column}' holds the group names table.groups gives`);
      else if (cols.get(args.column).calc) err(`${aw}.args.column`, `'${args.column}' is derived (calc); it fills itself`);
      else if (cols.get(args.column).of != null) err(`${aw}.args.column`, `'${args.column}' is a setup column (of); it reads the bench itself`);
      else if (lastRead && lastRead.unit && typeof cols.get(args.column).unit === 'string' && cols.get(args.column).unit.trim() && cols.get(args.column).unit.trim() !== lastRead.unit) err(`${aw}.args.column`, `column '${args.column}' is ${cols.get(args.column).unit.trim()}; ${P[lastRead.id] && P[lastRead.id].info && P[lastRead.id].info.caps.includes('scale') ? 'the ruler' : `'${lastRead.id}'`} reads ${lastRead.unit}: give the column unit "${lastRead.unit}"`);
      if (table && Array.isArray(table.rows) && args.obj != null && !table.rows.includes(args.obj)) err(`${aw}.args.obj`, `'${args.obj}' is not one of table.rows`);
      if (!reads) err(aw, 'record before any read: read the instrument (or the aligned ruler) first');
    } else if (verb === 'scoop' || verb === 'weigh') {
      if (!(typeof args.g === 'number' && args.g > 0)) err(aw, `${verb} needs g: grams of powder`);
      const p = P[args.from];
      const sub = p && (Object.keys(p.d.contents || {}).find((k) => substanceIn(lib, k) && substanceIn(lib, k).powder) || (p.info && p.info.powder));
      if (p && !sub) err(`${aw}.args.from`, `'${args.from}' (${p.d.prop}) holds no powder; jars that do: ${with_('powder')}`);
      const balances = Object.keys(P).filter((id) => P[id].info && P[id].info.caps.includes('weighs'));
      let tool = args.obj;
      if (verb === 'weigh') {
        const own = (k, cap, what) => {
          if (args[k] == null) return null;
          if (!P[args[k]]) { err(`${aw}.args.${k}`, `'${args[k]}' is not a declared prop id`); return null; }
          if (!cap(P[args[k]].info || { caps: [] })) err(`${aw}.args.${k}`, `'${args[k]}' (${P[args[k]].d.prop}) is not ${what}`);
          return args[k];
        };
        own('obj', (i) => i.caps.includes('scoops'), 'a scoop');
        own('boat', (i) => i.container && i.caps.includes('pours'), 'a weigh boat (a container that pours)');
        own('on', (i) => i.caps.includes('weighs'), 'a balance');
        tool = args.obj ?? Object.keys(P).find((id) => P[id].info && P[id].info.caps.includes('scoops'));
        if (tool == null) err(aw, `weigh needs a scoop on the bench: add one (${scoopKeys().join(', ')})`);
        if (args.on == null && !balances.length) err(aw, 'weigh needs a balance on the bench: add one (balance)');
      } else if (balances.length && ledger.get(args.into) > 1e-6) warn(aw, `scoops ${args.g} g straight into '${args.into}' with a balance on the bench: weigh it (verb weigh), so the balance shows the grams`);
      const cap = info(tool) && info(tool).capacity, dens = sub && lib.substances[sub] ? lib.substances[sub].density || 1 : null;
      if (typeof args.g === 'number' && cap && dens) {
        const n = trips(args.g, cap * dens);
        if (n > MAX_TRIPS) {
          const fit = scoopKeys().find((k) => trips(args.g, lib.props[k].capacity * dens) === 1) || scoopKeys().slice(-1)[0];
          warn(`${aw}.args.g`, `${args.g} g of ${sub} is ${n} trips of '${tool}' (${round(cap * dens)} g a heaped scoop): use a bigger scoop (${fit}, ${lib.props[fit].capacity} mL)`);
        }
      }
    }
  }

  /** The catalog's scoops, smallest first. */
  function scoopKeys() { return Object.keys(lib.props).filter((k) => lib.props[k].caps.includes('scoops') && lib.props[k].capacity).sort((a, b) => lib.props[a].capacity - lib.props[b].capacity); }

  /** A prop put into a round container: a warning when it is wider at its narrowest than the
   *  container is inside, or too long to lean in it without standing out of the top. */
  function fits(id, host, where) {
    const p = P[id], h = P[host];
    if (!p || !h || !p.info || !h.info || !h.info.container || !(h.info.radius > 0) || !p.info.box || !h.info.box) return;
    const b = p.info.box, s = (p.d.scale || 1);
    const dims = [b[3] - b[0], b[4] - b[1], b[5] - b[2]].map((x) => x * s).sort((x, y) => x - y);
    if (cutTo.has(id)) dims[2] = Math.max(dims[1], Math.min(dims[2], cutTo.get(id)));
    const across = 2 * h.info.radius * (h.d.scale || 1), tall = h.info.box[4] * (h.d.scale || 1);
    const name = (x) => `'${x}' (${P[x].d.prop})`;
    if (dims[0] > across * 1.02) warn(where, `${name(id)} is ${round(dims[0])} cm across at its narrowest; ${name(host)} is ${round(across)} cm across inside, so it cannot go in: pick a wider container`);
    else if (dims[2] > Math.hypot(tall, across) * 1.05 && !p.info.caps.includes('senses')) warn(where, `${name(id)} is ${round(dims[2])} cm long; ${name(host)} is ${round(across)} cm across and ${round(tall)} cm tall, so it stands out of the top: pick a larger container, or cut it shorter`);
  }

  function capHint(cap) {
    const which = Object.entries(lib.props).filter(([, p]) => p.caps.includes(cap)).map(([k]) => k);
    return which.length ? ` (props with it include ${which.slice(0, 8).join(', ')})` : '';
  }
}

/* ---------- declared substances, rules and substitutes ---------- */

const SUB_ID = /^[a-z][a-z0-9-]*$/;
const SUB_KEYS = ['id', 'name', 'phase', 'color', 'density', 'pH', 'buffer', 'indicator', 'has', 'enzyme', 'blend', 'tint', 'recipe'];
const ENZYME_KEYS = { strength: [0, 100], Topt: [0, 100], Tm: [0, 120], pHopt: [0, 14], active: [0, 1] };   // lab/enzymes.js OWN
const STATED = SUB_KEYS.filter((k) => !['id', 'name', 'recipe'].includes(k));   // what a recipe derives instead
const RULE_KEYS = ['id', 'when', 'if', 'secs', 'makes', 'keeps', 'shows'];
const SWAP_KEYS = ['asked', 'used', 'why'];
const ROOM_C = 22;   // substances.js ROOM_C: a generated bench's temperature

/** spec.substances, spec.rules and spec.substitutes checked; → lib with the declared substances in it, so contents,
 *  pours and rules can name them. lib.shows, lib.conditions, lib.properties, lib.enzymes: rules.js SHOWS
 *  and IF, substances.js PROPERTIES and enzymes.js ENZYMES, as tools/lab-reference.js wrote them. */
function declarations(spec, lib, err, warn) {
  const subs = { ...lib.substances };
  const props = lib.properties || {}, shows = lib.shows || {}, conds = lib.conditions || {};
  const D = spec.substances, Rs = spec.rules;
  if (D != null && !Array.isArray(D)) err('spec.substances', 'is [{ id, name, phase, color, density, ... }]');
  (Array.isArray(D) ? D : []).forEach((d, i) => {
    const where = `substances[${i}]${d && d.id ? ` (${d.id})` : ''}`;
    if (!isObj(d)) return err(where, 'must be an object');
    for (const k of Object.keys(d)) if (!SUB_KEYS.includes(k)) err(where, `unknown field '${k}'; a substance has ${SUB_KEYS.join(', ')}`);
    if (!SUB_ID.test(d.id || '')) return err(where, 'id is lowercase letters, digits and - or _, starting with a letter');
    if (lib.substances[d.id]) return warn(where, `'${d.id}' is already a substance: the library's is used and this one is ignored. Leave it out, or give yours another id if it is something else`);
    if (/^[a-z]+-\d*\.?\d+M$|^buffer-pH/.test(d.id)) return err(where, `'${d.id}' reads as a solution by molarity or a buffer by pH; give it another id`);
    if (subs[d.id]) return err(where, `id '${d.id}' is declared twice`);
    if (typeof d.name !== 'string' || !d.name) err(where, 'needs a name');
    if (d.recipe != null) return recipe(d, where);
    if (!['liquid', 'solid', 'powder'].includes(d.phase)) err(`${where}.phase`, 'is "liquid", "solid" or "powder"');
    if (!/^#[0-9a-fA-F]{6}$/.test(d.color || '')) err(`${where}.color`, 'is "#rrggbb"');
    if (!(typeof d.density === 'number' && d.density > 0)) err(`${where}.density`, 'is g/mL, a positive number');
    else if (d.density < 0.3 || d.density > 5) warn(`${where}.density`, `${d.density} g/mL is unusual for a bench substance (water is 1.0, a loose powder 0.5 to 1.2)`);
    if (d.pH != null && !(typeof d.pH === 'number' && d.pH >= 0 && d.pH <= 14)) err(`${where}.pH`, 'is a number 0 to 14');
    if (d.buffer != null && !(typeof d.buffer === 'number' && d.buffer >= 0 && d.buffer <= 5)) err(`${where}.buffer`, 'is mol/L of weak acid and its conjugate base, 0 to 5');
    if (d.buffer != null && d.pH == null) err(`${where}.buffer`, 'needs the pH it holds');
    if (d.pH != null && d.phase !== 'liquid') warn(`${where}.pH`, 'only a liquid has a pH: this one is ignored');
    if (d.indicator != null) {
      if (!Array.isArray(d.indicator) || d.indicator.length < 2 || d.indicator.some((x) => !Array.isArray(x) || !(x[0] >= 0 && x[0] <= 14) || !/^#[0-9a-fA-F]{6}$/.test(x[1]))) err(`${where}.indicator`, 'is [[pH, "#rrggbb"], ...], at least two');
      else if (d.phase !== 'liquid' || d.tint === 0) warn(`${where}.indicator`, 'an indicator is a liquid with a tint above 0, or its colour never shows');
    }
    if (d.tint != null && !(typeof d.tint === 'number' && d.tint >= 0 && d.tint <= 1)) err(`${where}.tint`, 'is 0 (clear) to 1');
    if (d.blend != null && !/^[a-z]+$/.test(d.blend)) err(`${where}.blend`, 'is a lowercase word ("aqueous", "oil")');
    if ((d.blend != null || d.tint != null) && d.phase !== 'liquid') warn(where, 'blend and tint are for liquids');
    if (d.has != null) {
      if (!Array.isArray(d.has) || d.has.some((x) => typeof x !== 'string')) err(`${where}.has`, 'is [property, ...]');
      else for (const x of d.has) if (!props[x]) warn(`${where}.has`, `no rule reads '${x}'; the properties rules read: ${Object.keys(props).join(', ')}. Declare a rule that names it in when`);
    }
    if (d.enzyme != null) enzyme(d.enzyme, `${where}.enzyme`);
    subs[d.id] = { name: d.name, phase: d.phase === 'liquid' ? 'liquid' : 'solid', ...(d.phase === 'powder' ? { powder: true, density: d.density } : {}), ...(d.phase === 'liquid' && d.pH != null ? { pH: d.pH } : {}), ...(Array.isArray(d.has) ? { has: d.has } : {}), ...(isObj(d.enzyme) ? { enzyme: d.enzyme } : {}), declared: true };
  });
  function enzyme(e, where) {
    const kinds = lib.enzymes || {};
    if (!isObj(e)) return err(where, `is { kind, strength, Topt, Tm, pHopt, active }; kinds: ${Object.keys(kinds).join(', ')}`);
    for (const k of Object.keys(e)) if (k !== 'kind' && !ENZYME_KEYS[k]) err(where, `unknown field '${k}'; an enzyme has kind, ${Object.keys(ENZYME_KEYS).join(', ')}`);
    if (!kinds[e.kind]) return err(`${where}.kind`, `no enzyme kind '${e.kind}'${typeof e.kind === 'string' ? near(e.kind, Object.keys(kinds)) : ''}; kinds: ${Object.keys(kinds).join(', ')}`);
    for (const [k, [lo, hi]] of Object.entries(ENZYME_KEYS)) if (e[k] != null && !(typeof e[k] === 'number' && e[k] >= lo && e[k] <= hi)) err(`${where}.${k}`, `is a number ${lo} to ${hi}`);
    const Topt = e.Topt ?? kinds[e.kind].Topt, Tm = e.Tm ?? kinds[e.kind].Tm;
    if (typeof Topt === 'number' && typeof Tm === 'number' && Tm <= Topt) err(where, `Tm (${Tm} °C, where ten minutes cost half its activity) must be above Topt (${Topt} °C, where it is fastest)`);
    const named = Array.isArray(spec.rules) && spec.rules.some((r) => isObj(r) && Array.isArray(r.when) && r.when.includes(e.kind));
    if (!kinds[e.kind].rule && !named) warn(`${where}.kind`, `no library rule acts on ${e.kind} yet (${kinds[e.kind].needs}): name it in a declared rule's when, or expect nothing to happen`);
  }
  /* A recipe: library or earlier-declared liquids in mL, powders that dissolve (or solutes) in g.
     substances.js mixed() derives the rest; the bench replay reports what is past solubility. */
  function recipe(d, where) {
    const stated = STATED.filter((k) => d[k] != null);
    if (stated.length) err(where, `a recipe substance takes its ${stated.join(', ')} from its ingredients: give a recipe or stated properties, not both`);
    if (!Array.isArray(d.recipe) || !d.recipe.length) return err(`${where}.recipe`, 'is [{ of, mL | g }, ...], at least one');
    let liquid = false, declared = false;
    d.recipe.forEach((r, j) => {
      const at = `${where}.recipe[${j}]`;
      if (!isObj(r)) return err(at, 'is { of, mL } for a liquid, { of, g } for a powder that dissolves');
      for (const k of Object.keys(r)) if (!['of', 'mL', 'g'].includes(k)) err(at, `unknown field '${k}'; an ingredient has of, and mL or g`);
      const sub = typeof r.of === 'string' ? substanceIn({ ...lib, substances: subs }, r.of) : null, solute = typeof r.of === 'string' && !sub && lib.solutes?.[r.of];
      if (!sub && !solute) return err(`${at}.of`, `'${r.of}' is no substance or solute${typeof r.of === 'string' ? near(r.of, [...Object.keys(subs), ...Object.keys(lib.solutes || {})]) : ''}; declare it earlier in spec.substances`);
      if (r.of === d.id) return err(`${at}.of`, 'a recipe cannot hold itself');
      if (sub?.declared) declared = true;
      const isLiquid = sub && sub.phase === 'liquid', dissolves = solute || sub?.dissolves;
      const unit = isLiquid ? 'mL' : dissolves ? 'g' : null;
      if (!unit) return err(`${at}.of`, `'${r.of}' is a ${sub.powder ? 'powder' : 'solid'} that does not dissolve: a recipe is a liquid of liquids and powders that dissolve`);
      if (r[unit === 'mL' ? 'g' : 'mL'] != null) err(at, `'${r.of}' is measured in ${unit}`);
      if (!(typeof r[unit] === 'number' && r[unit] > 0)) err(`${at}.${unit}`, `is how much ${r.of} goes in, in ${unit}: a positive number`);
      if (isLiquid) liquid = true;
    });
    if (!liquid) err(`${where}.recipe`, 'needs a liquid to make it of (water)');
    subs[d.id] = { name: d.name, phase: 'liquid', recipe: d.recipe, ...(declared ? { declared: true } : {}) };
  }
  const out = { ...lib, substances: subs };
  const declaredProps = new Set(Object.values(subs).flatMap((s) => [...(s.has || []), ...(s.enzyme?.kind ? [s.enzyme.kind] : []), ...(s.cells?.kind ? [s.cells.kind] : [])]));
  const isProp = (w) => !!props[w] || declaredProps.has(w);
  if (Rs != null && !Array.isArray(Rs)) err('spec.rules', 'is [{ id, when, makes, shows, ... }]');
  const ruleIds = new Set();
  (Array.isArray(Rs) ? Rs : []).forEach((r, i) => {
    const where = `rules[${i}]${r && r.id ? ` (${r.id})` : ''}`;
    if (!isObj(r)) return err(where, 'must be an object');
    for (const k of Object.keys(r)) if (!RULE_KEYS.includes(k)) err(where, `unknown field '${k}'; a rule has ${RULE_KEYS.join(', ')}`);
    if (!ID.test(r.id || '')) return err(where, 'id must be letters, digits and _ or -, starting with a letter');
    if ((lib.rules || []).includes(r.id)) return warn(where, `'${r.id}' is a library rule, which runs by itself, so this one is ignored: leave it out, or give yours another id if it does something else`);
    if (ruleIds.has(r.id)) err(where, `rule id '${r.id}' is used twice`);
    ruleIds.add(r.id);
    if (!Array.isArray(r.when) || !r.when.length) err(`${where}.when`, 'is [substance or property, ...], at least one');
    else for (const w of r.when) if (!substanceIn(out, w) && !isProp(w)) err(`${where}.when`, `'${w}' is no substance or property${near(w, [...Object.keys(subs), ...Object.keys(props)])}; declare it in spec.substances`);
    if (r.if != null) {
      if (!isObj(r.if)) err(`${where}.if`, `is { ${Object.keys(conds).join(', ')} }`);
      else for (const [k, v] of Object.entries(r.if)) {
        if (!conds[k]) { err(`${where}.if.${k}`, `conditions: ${Object.keys(conds).join(', ')}`); continue; }
        if (k === 'temp') {
          if (!isObj(v) || ['min', 'max'].some((m) => v[m] != null && typeof v[m] !== 'number')) err(`${where}.if.temp`, 'is { min, max } in °C');
          else if (((v.min ?? -Infinity) > ROOM_C || (v.max ?? Infinity) < ROOM_C) && !(spec.props || []).some((d) => isObj(d) && lib.props[d.prop]?.heats)) warn(`${where}.if.temp`, `the bench is at room temperature (${ROOM_C} °C), outside this range, and nothing on it heats or cools: this rule never runs. Add a heat source (catalog: heats) and stand the container in or on it`);
        } else if (v !== true) err(`${where}.if.${k}`, 'is true');
        else if (!Object.values(lib.props).some((p) => (p.state || []).includes(conds[k].state))) warn(`${where}.if.${k}`, `no prop on a generated bench sets '${conds[k].state}' yet, so this rule never runs: leave if out, or expect nothing to happen`);
      }
    }
    if (r.secs != null && !(typeof r.secs === 'number' && r.secs > 0)) err(`${where}.secs`, 'is real seconds, a positive number');
    if (r.makes != null) {
      const m = typeof r.makes === 'string' ? { [r.makes]: 1 } : r.makes;
      if (!isObj(m)) err(`${where}.makes`, 'is a substance, or { substance: share }');
      else for (const [s, v] of Object.entries(m)) {
        if (!substanceIn(out, s)) err(`${where}.makes`, `no substance '${s}'; declare it in spec.substances`);
        if (!(typeof v === 'number' && v > 0)) err(`${where}.makes.${s}`, 'a share is a positive number');
      }
    }
    if (r.keeps != null && (!Array.isArray(r.keeps) || r.keeps.some((k) => !(r.when || []).includes(k)))) err(`${where}.keeps`, 'is [when entries it does not use up]');
    if (r.shows != null) {
      if (!Array.isArray(r.shows)) err(`${where}.shows`, `is [preset, ...]: ${Object.keys(shows).join(', ')}`);
      else for (const x of r.shows) if (!shows[x]) err(`${where}.shows`, `no preset '${x}'${near(x, Object.keys(shows))}; presets: ${Object.keys(shows).join(', ')}`);
    }
    if (r.makes == null && !(Array.isArray(r.shows) && r.shows.length)) warn(where, 'makes nothing and shows nothing: it changes nothing a student sees');
  });
  const Ss = spec.substitutes;
  if (Ss != null && !Array.isArray(Ss)) err('spec.substitutes', 'is [{ asked, used, why }]');
  const named = (lib.props && Object.fromEntries(Object.entries(lib.props).map(([k, p]) => [k, p.name]))) || {};
  (Array.isArray(Ss) ? Ss : []).forEach((x, i) => {
    const where = `substitutes[${i}]`;
    if (!isObj(x)) return err(where, 'must be an object');
    for (const k of Object.keys(x)) if (!SWAP_KEYS.includes(k)) err(where, `unknown field '${k}'; a substitute has ${SWAP_KEYS.join(', ')}`);
    if (typeof x.asked !== 'string' || !x.asked.trim()) err(`${where}.asked`, 'is the request\'s words for what it asked for');
    for (const k of ['used', 'why']) if (x[k] != null && typeof x[k] !== 'string') err(`${where}.${k}`, 'is words');
    if (typeof x.used === 'string' && (named[x.used] || (spec.props || []).some((d) => d && d.id === x.used))) warn(`${where}.used`, `'${x.used}' is an id; write what a student reads${named[x.used] ? ` ("${String(named[x.used]).toLowerCase()}")` : ''}`);
  });
  return out;
}

/** What a generated spec invented or swapped, for the page's notes and the generation log. */
export function inventions(spec) {
  spec = normalized(spec);
  const ids = (xs) => (Array.isArray(xs) ? xs.filter(isObj).map((x) => x.id).filter(Boolean) : []);
  const swaps = Array.isArray(spec && spec.substitutes) ? spec.substitutes.filter((x) => isObj(x) && typeof x.asked === 'string' && x.asked) : [];
  /* student-defined: stated properties, or a recipe holding something student-defined; a recipe of
     library substances is the library's claim, logged as a recipe for the builder to show */
  const own = new Set(), recipes = [];
  for (const d of (Array.isArray(spec && spec.substances) ? spec.substances : []).filter((x) => isObj(x) && x.id)) {
    if (!Array.isArray(d.recipe)) { own.add(d.id); continue; }
    recipes.push({ id: d.id, name: d.name, recipe: d.recipe });
    if (d.recipe.some((r) => isObj(r) && own.has(r.of))) own.add(d.id);
  }
  return { substances: [...own], recipes, rules: ids(spec && spec.rules), substitutes: swaps.map(({ asked, used, why }) => ({ asked, ...(used ? { used } : {}), ...(why ? { why } : {}) })) };
}

/* Names that say water, and the words a vessel's name is made of besides what it holds. */
const WATERY = /\b(water|distilled|deionized|deionised|tap|h2o|h₂o|control|blank|rinse|wash)\b|(?<![\d.])0(?:\.0+)?\s*(?:m|mol|%)(?![a-z])/i;
const VESSEL = /\b(beaker|cup|tube|test|flask|bottle|jar|container|vessel|dish|glass|cylinder|graduated|measuring|wash|empty|sample|small|large|big|left|right|first|second|third|fourth|fifth|the|a|an|of|for|with|ml|no|number|set|[a-z])\b|\d+/g;

const vec3 = (v) => Array.isArray(v) && v.length === 3 && v.every((x) => typeof x === 'number' && Number.isFinite(x));
const round = (x) => Math.round(x * 10) / 10;
/* Trips a scoop of g grams takes at load grams a heaped scoop (lab/ledger.js trips, restated: this file imports nothing). */
const trips = (g, load) => (load > 0 && g > 0 ? Math.max(1, Math.ceil(g / load - 1e-9)) : 1);
const MAX_TRIPS = 6;
/** Inner radii (cm) of the stock test tubes a generated tube with no size is drawn from (glassware.js STOCK_TUBES, tubeMouth; check-lab.mjs holds them equal). */
export const STOCK_MOUTHS = [0.7, 0.79, 0.88, 1.12];
const round3 = (x) => Math.round(x * 1000) / 1000;
/** A prop entry's opts merged (an object, or a list of them; '@text' entries skipped). */
const optsOf = (d) => Object.assign({}, ...[].concat((d && d.opts) || []).filter(isObj));
/** How a mix act may go: verbs.js MIX_HOW (check-lab.mjs holds them equal). */
export const MIX_HOW = ['shake', 'invert', 'swirl', 'flick'];
function sumML(c) { return Object.values(c || {}).reduce((a, v) => a + (typeof v === 'number' ? v : 0), 0); }

/** ", did you mean 'x'?" for the closest key by edit distance, or ''. */
function near(word, keys) {
  if (typeof word !== 'string') return '';
  const d = (a, b) => {
    const m = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) m[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return m[a.length][b.length];
  };
  const best = keys.map((k) => [k, d(word.toLowerCase(), k.toLowerCase())]).sort((x, y) => x[1] - y[1])[0];
  return best && best[1] <= Math.max(2, word.length / 3) ? `; did you mean '${best[0]}'?` : '';
}

/** A substance the library knows: a listed one, a '<solute>-<M>M' solution of a listed solute, or a
 *  'buffer-pH<n>' in lib.bufferPH's range. */
function substanceIn(lib, key) {
  if (lib.substances[key]) return lib.substances[key];
  const m = /^([a-z]+)-(\d*\.?\d+)M$/.exec(key);
  if (m) return lib.solutes && lib.solutes[m[1]] ? { name: `${m[2]} M ${lib.solutes[m[1]]}`, phase: 'liquid' } : null;
  const b = /^buffer-pH(\d+\.?\d*)$/.exec(key), [lo, hi] = lib.bufferPH || [2, 12];
  return b && +b[1] >= lo && +b[1] <= hi ? { name: `pH ${b[1]} buffer`, phase: 'liquid', pH: +b[1] } : null;
}
