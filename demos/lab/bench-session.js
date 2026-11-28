/* The substance bench's session as data: the containers on the bench and what was done to them, in
 * order, written out as a generated spec (lab/gen/schema.js's shape) that says the same thing, so
 * lab/spec.js runs it in substance-bench.html and tools/fuzz-substances.mjs replays it in node. The
 * bench holds no state of its own: every readout is the spec replayed to t. No THREE.
 *
 *   session = { boxes: [{ id, prop }], items: [{ id, prop }], acts: [act, ...] }
 *     boxes: containers (lab/gen/library.json `container`); items: props that go into one (a
 *     strawberry, a potato core)
 *   act
 *     { do: 'add', into, substance, amount }   from a stock bottle off the bench: mL of a liquid, g
 *                                              of a powder or other solid, µg of a solute or of
 *                                              anything counted in µg
 *     { do: 'pour', from, into, mL }           mL a number or 'all'; into null pours to waste
 *     { do: 'mix', obj }                       squeezes a prop with a squish clip, else stirs with a rod
 *     { do: 'drop', obj, into }                an item into a container
 *     { do: 'light' | 'heat', on }             the bench lamp or hotplate, from the next act's start
 *     { do: 'wait', obj, secs }                a lapse on obj (none: the whole bench), secs real
 *                                              seconds, or none for as long as the rules running need
 *
 *   toGenerated(session, lib)   → { spec, text, switches, actOf }
 *       switches [{ name: 'lit' | 'heat', on, act }]: the generated act id a switch takes effect at
 *       (null: nothing after it yet); actOf [id]: the generated act id of each session act (null for
 *       a switch)
 *   switchExpr(switches, name)  → a spec `state` expression of t: 1 while on, else 0
 *   toRuntime(generated)        → lab/spec.js's spec: schema.js toSpec plus the switches as `state`
 *   SWITCHES                    the bench-wide switches, and the rule condition each one is read as */
import { toSpec } from './gen/schema.js';
import { substance, powderML } from './substances.js';

export const SWITCHES = { light: 'lit', heat: 'heat' };
const RACK = { prop: 'rack', holes: 3 };   // tubes stand in racks: a tube on its own lies down

const squeezes = (lib, prop) => !!lib.props[prop]?.clips?.squish;
const pours = (lib, prop) => !!lib.props[prop]?.caps?.includes('pours');
const isTube = (prop) => /^(tube|microtube)/.test(prop);

/** mL the ledger holds for amount of key: a liquid's mL, a powder's grams through its bulk density,
 *  a solute's µg as they are. */
export function ledgerAmount(key, amount) {
  const s = substance(key);
  if (s.phase === 'liquid' || s.phase === 'solute' || s.unit === 'µg') return amount;
  return s.density > 0 ? powderML(key, amount) : amount;
}

export function toGenerated(session, lib) {
  const props = [], steps = [], switches = [], actOf = [];
  const objects = {};
  const name = (id, prop) => { objects[id] = { name: lib.props[prop]?.name || prop }; };
  let racks = 0, seated = 0;
  for (const b of session.boxes) {
    const d = { id: b.id, prop: b.prop };
    if (isTube(b.prop)) {
      if (seated % RACK.holes === 0) { racks++; props.push({ id: `rack${racks}`, prop: RACK.prop }); }
      d.seat = `rack${racks}.hole${seated % RACK.holes}`;
      seated++;
    }
    props.push(d);
    name(b.id, b.prop);
  }
  for (const it of session.items || []) { props.push({ id: it.id, prop: it.prop }); name(it.id, it.prop); }
  const needsRod = session.acts.some((a) => a.do === 'mix' && !squeezes(lib, propOf(session, a.obj)));
  if (needsRod) { props.push({ id: 'rod', prop: 'rod' }); name('rod', 'rod'); }

  const pending = [];   // switches waiting for the next act
  session.acts.forEach((a, i) => {
    if (a.do === 'light' || a.do === 'heat') {
      const sw = { name: SWITCHES[a.do], on: !!a.on, act: null };
      switches.push(sw);
      pending.push(sw);
      actOf.push(null);
      return;
    }
    const id = `a${i}`;
    const act = { id, ...genAct(a, session, lib) };
    for (const sw of pending.splice(0)) sw.act = id;
    steps.push({ id: `s${i}`, acts: [act] });
    actOf.push(id);
  });
  // no phase until there is a step: spec.js frames a phase by its steps' spans
  const spec = { props, steps, phases: steps.length ? [{ key: 'bench', steps: steps.map((s) => s.id) }] : [] };
  const text = {
    title: 'Substance bench',
    intro: { kicker: 'Test bench', title: 'Substance bench', body: 'Pour, mix, heat, light and wait.' },
    phases: { bench: { title: 'Bench', desc: '' } },
    steps: Object.fromEntries(steps.map((s) => {
      const a = s.acts[0], w = `${a.verb} ${Object.values(a.args).join(' ')}`;
      return [s.id, { title: a.verb, short: a.verb, action: a.verb, hint: w, detail: w, captions: { [a.id]: w } }];
    })),
    objects,
    complete: { hint: '', caption: '', toast: '' },
  };
  return { spec, text, switches, actOf };
}

const propOf = (session, id) => [...session.boxes, ...(session.items || [])].find((b) => b.id === id)?.prop;

function genAct(a, session, lib) {
  if (a.do === 'add') return { verb: 'transfer', args: { into: a.into, substance: a.substance, mL: ledgerAmount(a.substance, a.amount) } };
  if (a.do === 'pour') {
    const from = propOf(session, a.from);
    if (a.into && pours(lib, from)) return { verb: 'pour', args: { obj: a.from, into: a.into, mL: a.mL } };
    return { verb: 'transfer', args: { from: a.from, ...(a.into ? { into: a.into } : {}), mL: a.mL } };
  }
  if (a.do === 'mix') {
    if (squeezes(lib, propOf(session, a.obj))) return { verb: 'play', args: { obj: a.obj, clip: 'squish', n: 3 } };
    return { verb: 'stir', args: { obj: 'rod', at: `${a.obj}.floor` } };
  }
  if (a.do === 'drop') return { verb: 'move', args: { obj: a.obj, to: `${a.into}.floor` } };
  if (a.do === 'wait') return { verb: 'lapse', args: { ...(a.obj ? { obj: a.obj } : {}), ...(a.secs != null ? { secs: a.secs } : {}) } };
  throw new Error(`bench-session: no act '${a.do}'`);
}

/** 1 while the switch is on, else 0: on from the start of the act it took effect at. */
export function switchExpr(switches, name) {
  const list = switches.filter((s) => s.name === name && s.act);
  const spans = [];
  for (const s of list) {
    if (s.on && !spans.some((x) => x.off == null)) spans.push({ on: s.act, off: null });
    else if (!s.on) { const open = spans.find((x) => x.off == null); if (open) open.off = s.act; }
  }
  if (!spans.length) return '0';
  return spans.map((x) => `(u(${x.on}) > 0${x.off ? ` && u(${x.off}) <= 0` : ''})`).join(' || ');
}

export function toRuntime({ spec, switches }) {
  const out = toSpec(spec);
  out.state = Object.fromEntries(Object.values(SWITCHES).map((n) => [n, switchExpr(switches, n)]));
  return out;
}
