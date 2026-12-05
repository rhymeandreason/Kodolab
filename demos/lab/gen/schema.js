/* A generated lab: what a model writes, how it becomes a spec for lab/spec.js's runLab, and the
 * structural checks a reply must pass. Plain JSON in, so a fast model writes no code and a reply
 * is checked before anything runs. No imports and no THREE: run.html, tools/check-lab-spec.js and
 * tools/lab-reference.js all load this one file.
 *
 *   toSpec(json)                       the generated spec → runLab's spec
 *   check(spec, text, lib)             [{ level: 'error' | 'warn', where, msg }]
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
  props: '[{ id, prop, opts, at, ry, rot, scale, in, seat, contents, of }], built in order. id: your name for it (letters, digits, _), what acts, text.objects and points use. prop: a catalog key. opts: the maker\'s options (text it prints: "@props.key" reads text.props.key). at: optional, a point, where it stands: rough is fine, and a prop with none goes where the lab reads, left to right by first use, like containers in a row by their contents; the page keeps your places that are clear and moves only what collides. ry: degrees about the vertical; rot: [x, y, z] degrees. scale: a factor. in: an earlier prop id it sits inside, at a local [x, y, z] (none: the origin of the host). seat: "id.anchor", resting on an earlier prop\'s anchor. contents: { substance: amount } a container starts with (mL; µg for a solute). of: a container whose rule product this prop shows (DNA precipitate of the tube). The bench is added if you leave it out',
  steps: '[{ id, acts, view, why }] in order. id: the key of its words in text.steps. acts: what happens, in order, each { id, verb, args }. view: a view key, else the camera frames what the acts touch. why: false for no note',
  phases: '[{ key, steps: [step ids] }]: the procedure list\'s groups, in order; every step in exactly one. Words in text.phases',
  complete: 'optional { icon }: a Phosphor icon name (ph-flask) for the last toast',
  table: 'optional { rows, columns }: the data table shown beside the bench, filled by record acts as the procedure reaches them. rows: prop ids, in order (default: the order records name them). columns: [{ id, label, unit, from, calc }]. label: its words ("@table.key" reads text.table.key; default text.table.<id>); unit: "g", "cm", "%". A derived column has from: [a, b], two column ids, and calc: "percent" ((b - a) / a x 100), "difference" (b - a) or "ratio" (b / a): it is computed, never recorded',
};
export const CALCS = ['percent', 'difference', 'ratio'];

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

/** The generated spec → runLab's spec. */
export function toSpec(g) {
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

/** Problems a model can act on. lib: { props: { key: { caps, anchors, clips, container, capacity } },
 *  verbs: { name: { roles, opts } }, substances: { key: {...} }, roles: spec.js's positional roles }. */
export function check(spec, text, lib) {
  const out = [];
  const err = (where, msg) => out.push({ level: 'error', where, msg });
  const warn = (where, msg) => out.push({ level: 'warn', where, msg });
  if (!isObj(spec)) { err('spec', 'must be an object'); return out; }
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
        else for (const [k, v] of Object.entries(o)) at(v, `${where}.opts.${k}`);
      }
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
        }
        if (info && info.capacity && mL > info.capacity * 1.05) err(where, `contents total ${mL} mL, over its ${info.capacity} mL capacity`);
      }
    }
    P[d.id] = { d, info };
  });
  for (const { d } of Object.values(P)) if (d.of != null && !(P[d.of] && P[d.of].info && P[d.of].info.container)) err(`props (${d.id}).of`, `'${d.of}' is not a container prop`);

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
      for (const k of Object.keys(table)) if (!['rows', 'columns'].includes(k)) err('spec.table', `unknown field '${k}'; a table has rows, columns`);
      table.columns.forEach((c, i) => {
        const where = `table.columns[${i}]${c && c.id ? ` (${c.id})` : ''}`;
        if (!isObj(c) || !ID.test(c.id || '')) return err(where, 'a column is { id, label, unit }, id letters, digits and _');
        if (cols.has(c.id)) err(where, `column id '${c.id}' is used twice`);
        cols.set(c.id, c);
        for (const k of Object.keys(c)) if (!['id', 'label', 'unit', 'from', 'calc'].includes(k)) err(where, `unknown field '${k}'`);
        if (typeof c.label === 'string' && c.label[0] === '@' && textAt(c.label.slice(1)) === undefined) err(`${where}.label`, `'${c.label}' reads text.${c.label.slice(1)}, which the text does not have`);
        if (c.label == null && !(isObj(T.table) && T.table[c.id])) warn(where, `no label: give label, or text.table.${c.id}`);
        if ((c.calc == null) !== (c.from == null)) err(where, 'a derived column has both from: [a, b] and calc');
        if (c.calc != null && !CALCS.includes(c.calc)) err(`${where}.calc`, `is ${CALCS.join(', ')}`);
      });
      for (const c of cols.values()) if (c.from != null) {
        if (!Array.isArray(c.from) || c.from.length !== 2) { err(`table.columns (${c.id}).from`, 'is [a, b], two column ids'); continue; }
        for (const f of c.from) if (!cols.has(f) || cols.get(f).calc) err(`table.columns (${c.id}).from`, `'${f}' is not a recorded column (${[...cols.values()].filter((x) => !x.calc).map((x) => x.id).join(', ')})`);
      }
      if (table.rows != null) {
        if (!Array.isArray(table.rows)) err('table.rows', 'is [prop ids]');
        else for (const r of table.rows) if (!P[r]) err('table.rows', `'${r}' is not a declared prop id`);
      }
    }
  }

  /* steps and acts */
  const stepIds = new Set(), actIds = new Map();   // act id → step index
  const aligned = new Set();   // ruler ids an align has laid down, in act order
  let reads = 0;   // read acts so far: a record needs one before it
  const ledger = new Map();   // container id → mL, as the acts leave it, in order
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
        for (const cap of V.roles[r].needs || []) if (p.info && !p.info.caps.includes(cap)) err(`${aw}.args.${r}`, `'${id}' (${p.d.prop}) cannot be ${V.roles[r].is}: it has no '${cap}'${capHint(cap)}`);
      }
      for (const k of ['at', 'over', 'floor', 'home']) if (args[k] != null && k in V.opts) checkPoint(`${aw}.args.${k}`, args[k]);
      if (a.verb === 'play') {
        const p = P[args.obj];
        if (!args.clip) err(aw, 'play needs clip');
        else if (p && p.info && !(args.clip in p.info.clips)) err(`${aw}.args.clip`, `'${p.d.prop}' has no clip '${args.clip}'; it has ${Object.keys(p.info.clips).join(', ') || 'none'}`);
      }
      for (const k of ['times', 'n', 'turns']) if (args[k] != null && !(Number.isInteger(args[k]) && args[k] > 0)) err(`${aw}.args.${k}`, 'is a whole number');
      measuring(a.verb, args, aw);
      if (a.verb === 'lapse' && P[args.obj] && !(P[args.obj].info && P[args.obj].info.container)) err(aw, `lapse is on a container; '${args.obj}' is not one`);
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
    const subjects = s.acts.map((a) => a && a.args && (a.verb === 'transfer' ? a.args.from : a.args.obj)).filter(Boolean);
    const objs = isObj(T.objects) ? T.objects : {};
    const benchWait = s.acts.some((a) => a && a.verb === 'lapse' && !(isObj(a.args) && a.args.obj != null));
    if (!subjects.some((id) => objs[id]) && !benchWait) err(`steps (${s.id})`, subjects.length ? `nothing to click: name its first act's prop '${subjects[0]}' in text.objects` : 'nothing to click: its acts name no prop; a step that only waits is a lapse with no obj (clicked on the bench clock)');
  });

  if (table != null && isObj(table) && Array.isArray(table.columns)) {
    const recorded = new Set((spec.steps || []).flatMap((s) => (isObj(s) && Array.isArray(s.acts) ? s.acts : [])).filter((a) => a && a.verb === 'record' && a.args).map((a) => a.args.column));
    for (const c of cols.values()) if (!c.calc && !recorded.has(c.id)) warn(`table.columns (${c.id})`, 'no record act fills this column');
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
  for (const { d, info } of Object.values(P)) if (info && info.powder && !(d.contents && Object.keys(d.contents).length) && d.prop === 'jar') warn(`props (${d.id})`, `a bare jar holds ${info.powder}: give contents, or pick a jar the catalog fills with the powder you mean`);
  if (T.why != null && (!Array.isArray(T.why) || T.why.some((w) => !isObj(w) || typeof w.lab !== 'string'))) err('text.why', 'is [{ lab: "..." }], one per phase');
  else if (Array.isArray(T.why) && spec.phases && T.why.length !== spec.phases.length) warn('text.why', `${T.why.length} notes for ${spec.phases.length} phases`);
  if (!isObj(T.complete) || !T.complete.hint) warn('text.complete', 'missing { hint, caption, toast }');

  return out;

  /** align, read, record and scoop: what each needs of the props it names, in act order. */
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
      reads++;
    } else if (verb === 'record') {
      if (table == null) err(aw, 'record needs spec.table');
      else if (args.column == null) err(aw, 'record needs column: a column id of spec.table');
      else if (!cols.has(args.column)) err(`${aw}.args.column`, `no column '${args.column}'; columns: ${[...cols.keys()].join(', ')}`);
      else if (cols.get(args.column).calc) err(`${aw}.args.column`, `'${args.column}' is derived (calc); it fills itself`);
      if (table && Array.isArray(table.rows) && args.obj != null && !table.rows.includes(args.obj)) err(`${aw}.args.obj`, `'${args.obj}' is not one of table.rows`);
      if (!reads) err(aw, 'record before any read: read the instrument (or the aligned ruler) first');
    } else if (verb === 'scoop') {
      if (!(typeof args.g === 'number' && args.g > 0)) err(aw, 'scoop needs g: grams of powder');
      const p = P[args.from];
      if (p) {
        const own = Object.keys(p.d.contents || {}).find((k) => substanceIn(lib, k) && substanceIn(lib, k).powder);
        const sub = own || (p.info && p.info.powder);
        if (!sub) err(`${aw}.args.from`, `'${args.from}' (${p.d.prop}) holds no powder; jars that do: ${with_('powder')}`);
        else if (typeof args.g === 'number' && P[args.obj] && info(args.obj) && info(args.obj).capacity && args.g / (lib.substances[sub].density || 1) > info(args.obj).capacity * 1.05) warn(`${aw}.args.g`, `${args.g} g of ${sub} is more than one heaped scoop (about ${round(info(args.obj).capacity * (lib.substances[sub].density || 1))} g); it is carried as one`);
      }
    }
  }

  function capHint(cap) {
    const which = Object.entries(lib.props).filter(([, p]) => p.caps.includes(cap)).map(([k]) => k);
    return which.length ? ` (props with it include ${which.slice(0, 8).join(', ')})` : '';
  }
}

const vec3 = (v) => Array.isArray(v) && v.length === 3 && v.every((x) => typeof x === 'number' && Number.isFinite(x));
const round = (x) => Math.round(x * 10) / 10;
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

/** A substance the library knows: a listed one, or a '<solute>-<M>M' solution of a listed solute. */
function substanceIn(lib, key) {
  if (lib.substances[key]) return lib.substances[key];
  const m = /^([a-z]+)-(\d*\.?\d+)M$/.exec(key);
  return m && lib.solutes && lib.solutes[m[1]] ? { name: `${m[2]} M ${lib.solutes[m[1]]}`, phase: 'liquid' } : null;
}
