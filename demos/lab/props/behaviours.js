/* Behaviours compose a prop. A maker builds the look, then attaches what the prop can do:
 *
 *   return prop(api, [
 *     container({ capacity, liquid }),           // contents, capacity, caps volume (+ liquid with one to show)
 *     pourable({ neck }),                         // anchors.neck, cap pours
 *     openable({ apply: (k) => turnCap(k) }),     // state open, setOpen/open, clips open + close
 *   ]);
 *
 * Each behaviour brings its state, the reaction that draws the look from that state, its clips,
 * anchors, capabilities and a description, so every prop names them the same way and the names
 * verbs read (AddingAProp.md) come from one place. No THREE here.
 *
 *   p.state                 { open: 0, contents: {}, ... }: named quantities, JSON-able
 *   p.set(partial)          merge into state and redraw whatever reads those keys
 *   p.clips.open            { dur(opts), stages, at(u, from, opts) → partial state }: a named motion
 *                           posed from progress u, `from` the state it starts in. verbs.js's play()
 *                           runs one; spec.js replays every clip up to t on each pose
 *   p.describe()            { behaviours, state, clips, anchors, caps, measures?, reads? }: data, for docs
 *                           and schemas
 *   p.measures              what a ruler held against it measures (verbs.js align): { name: { is,
 *                           at(state, api) local point the ruler's zero mark goes to, axis, face (local
 *                           unit vectors: along the scale, and the way its printed face looks), value(state,
 *                           api) cm } }. The first is the default. level: true keeps the ruler in the
 *                           plane of `at`, not held out in front, for a body too deep to read from there
 *   p.reads                 an instrument's display (verbs.js read): { is, unit, dp, at (an anchor: the
 *                           display), value(state) } at that state
 *   p.heats · p.beam        a heat source's { setpoint, on, min, max, coupling, fixed } and a lamp's
 *                           { head, aim, angle, penumbra, spot } (local), data the bench reads (lab/thermal.js)
 *
 * State is never accumulated across frames: whoever poses the prop hands it the whole state for
 * that moment (spec.js replays the acts up to t), and set() draws it.
 *
 * BEHAVIOURS is each behaviour's description without a prop, for a manifest built with no meshes. */
import { liquidML, layers, layerColor, layerOpacity, cloudOf, isSet, passes, substance, TISSUES, ROOM_C } from '../substances.js';
import { eggOf, egged } from '../eggs.js';
import { HEAT_CLIPS, LIGHT_CLIPS, LIGHT_REF, LIT_MIN, BOIL_C } from '../thermal.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (k) => { k = clamp(k); return k < 0.5 ? 4 * k * k * k : 1 - (2 - 2 * k) ** 3 / 2; };   // core/math.js's Ease.inOut
const lerp = (a, b, k) => a + (b - a) * k;
const ramp = (u, a, b) => smooth((u - a) / (b - a));

export const BEHAVIOURS = {
  container: {
    state: { contents: 'substance → amount (mL; µg for a solute), lab/substances.js' },
    fields: ['capacity', 'liquid'], caps: ['liquid', 'volume'], anchors: ['top', 'floor', 'mouth'],
    does: 'holds contents; takes liquid only where it has a liquid to show it (a powder jar does not); its liquid shows them: blended within a blend group, stacked by density, coloured by what tints it, clouded by cells in it as they are mixed in. mouth: where a pour aims, the top unless the prop says',
  },
  pourable: { caps: ['pours'], anchors: ['spout | neck | nozzle'], does: 'pours from a rim lip (spout), a central mouth (neck), or a squeezed delivery tube (nozzle)' },
  openable: {
    state: { open: '0 closed … 1 open' }, fields: ['setOpen(k)', 'open'], caps: ['opens'],
    clips: { open: 'to 1', close: 'to 0' }, does: 'a cap, lid or hinge; pour plays open before it tips',
  },
  squeezable: {
    state: { squash: '0 … 1, how hard it is pressed' }, fields: ['setSqueeze(k)'], caps: ['bulb'],
    clips: { squish: '{ n, strength, vent }: n presses; vent, the share of trapped air a sealed bag loses' },
    does: 'pressed by hand; a squish also presses whatever is inside',
  },
  sealable: {
    state: { sealed: '0 open … 1 sealed', air: 'mL of air trapped inside' }, caps: ['seals'],
    clips: { seal: 'closes it, trapping its air', unseal: 'opens it' }, does: 'a zip or a heat seal',
  },
  inflates: {
    state: { puff: 'drawn height scale, from its volume, air and squash (read only)' },
    does: 'a soft container whose shape is its contents: liquid and trapped air puff it; liquid poured in or out pushes the air out',
  },
  filters: { caps: ['filters'], does: 'passes liquids and solutes, holds solids; what no vessel takes runs on to waste' },
  becomes: {
    state: { whole: '1 … 0 as it turns into contents', mashed: '0 … 1', pressed: 'its container\'s squash, while whole' },
    does: 'a prop that turns into contents (a berry into pulp and juice) when a rule transforms it',
  },
  forms: {
    state: { formed: '0 … 1, how much has come out of solution', wound: '0 … 1, wound on a spinning tool it is attached to' },
    does: 'what a rule forms in a container (DNA at an alcohol boundary), shown as its own prop',
  },
  osmotic: {
    state: { mass: 'g, what a balance reads', water: 'tissue water relative to fresh (1): more is swollen and firm, less limp', alive: 'share of its cells with intact membranes, 1 fresh; heat kills them for good (rules.js scald)' },
    fields: ['tissue'],
    does: 'plant tissue that takes up or loses water in a solution it sits in (rules.js osmosis), toward the solution\'s water potential, and keeps what it reached when lifted out; cooked (rules.js scald), its dead cells no longer do',
  },
  shelled: {
    state: { shell: 'share of its shell left, 1 whole', water: 'water in it relative to fresh (1)', slack: 'how far its membranes are from full: over 0 wrinkled, under 0 taut', mass: 'g, what a balance reads' },
    fields: ['egg'],
    does: 'an egg: an acid it sits in eats its shell (rules.js shell), then it swells or shrinks in what it sits in (rules.js swell); it keeps both when lifted out. Each egg is a little different, the same every run',
  },
  labelled: {
    state: { label: 'text written on it, in marker (short: a sample code)', ink: 'the marker\'s ink, a hex' }, caps: ['labels'], anchors: ['label'],
    does: 'takes a label: a marker writes on it (label act), shown on its tape; label is where the pen goes',
  },
  weighs: {
    state: { load: 'g resting on it, summed from the mass state (and contents) of every prop on it, set by the bench (read only)', tare: 'g zeroed by the tare clip' },
    clips: { tare: 'zeroes the display on what rests on it now' },
    does: 'a balance: what is set on its pan (or in a weigh boat on it) is weighed, and the display shows load less tare; a read act reads it',
  },
  heats: {
    state: { on: '0 off, 1 on', setpoint: '°C it holds what stands in it at while on' }, fields: ['heats'], caps: ['heats'],
    clips: { on: '{ C }: switches it on, at C °C if given', off: 'switches it off' },
    does: `a heat source (water bath, ice bath, hot plate, incubator), operated by run: a container standing in or on it, anywhere down its supports, approaches the setpoint while it is on, faster the less liquid it holds, and drifts back to room temperature off it; liquid boils at ${BOIL_C} °C`,
  },
  lights: {
    state: { on: '0 off, 1 on' }, fields: ['beam'], caps: ['lights'], anchors: ['head', 'spot'],
    clips: { on: 'switches it on', off: 'switches it off' },
    does: `a lamp, switched by run: a container in its beam gets light, 1 at ${LIGHT_REF} cm on the axis and falling as the inverse square of distance; it is lit at ${LIT_MIN} or more. spot: where the beam's axis is ${LIGHT_REF} cm from the lamp, on the bench`,
  },
  spins: {
    state: { g: '× g at the tip of a tube in it now' }, fields: ['maxG'], caps: ['spins'],
    clips: { spin: '{ g }: brings it up to g × g (600)', stop: 'brings it back to rest' },
    does: 'a centrifuge: what stands in its slots (slot0, slot1 ...) is spun at g × g, and what is dense enough packs into a pellet at the tip; opposite slots balance',
  },
  pellets: {
    does: 'a tube whose packed solids (substances marked pellet) show as a pellet in its tip, the liquid above it',
  },
  senses: {
    state: { temp: '°C at its tip: the container it stands in, else the room (set by the bench, read only)' }, caps: ['senses'],
    does: 'a thermometer: stood in a container it shows that container\'s temperature; a read act reads it',
  },
  catchesGas: {
    state: { fitted: '0 off … 1 stretched over a mouth, by a fit act', rim: 'cm, the outer radius of that mouth', gas: 'mL of gas caught: what its container has given off since it was fitted (read only)', mass: 'g, itself and the gas in it' },
    does: 'a balloon: fitted over the mouth of a bottle, flask or tube, it seals it and swells with the gas the rules give off inside (yeast fermenting, an acid on a carbonate, catalase on peroxide), and stays limp over one that gives off none. The gas is kept, so the container and balloon weigh the same as before it formed; taken off, the gas is lost. Fit one to each container before the wait, and align a ruler to the balloon to measure its width',
  },
  testsPH: {
    state: { pH: 'what it reads (set by the bench, read only)' }, caps: ['tests-pH'],
    does: 'reads pH. A meter: move a container to its under anchor (meter.under), then read it; move the container away before the next. A strip: dip it in a container, then read it; one strip a sample. A read act reads it, unit pH, and a record writes it for the container (or the strip)',
  },
  testsGlucose: {
    state: { glucose: 'mg/dL it was last dipped in (set by the bench, read only)' }, caps: ['tests-glucose'],
    does: 'a strip that reads glucose alone (not sucrose, maltose or starch): dip it in a container, then read it; one strip a sample. A read act reads it, unit mg/dL, and a record writes it for the container (or the strip)',
  },
  dated: {
    state: { start: 'the first day, "YYYY-MM-DD"', days: 'days elapsed since it; in a spec lab the lab\'s real clock sets it' },
    caps: ['dates'], clips: { tear: 'on to the next page torn off' },
    does: 'a calendar: shows the date days after start, and tears its pages off as they pass',
  },
};

const getter = (api, key, get) => Object.defineProperty(api, key, { get, enumerable: true, configurable: true });

/** Compose: base is the maker's api ({ group, ...look }) or a bare Object3D. react(state, api) is the
 *  prop's own look, run last, with `keys` the state it reads (default: all); state: its own
 *  quantities beyond the behaviours' (a bag's foam). */
export function prop(base, behaviours = [], { react = null, keys = null, state = {} } = {}) {
  const api = base && base.isObject3D ? { group: base } : base;
  api.anchors = api.anchors || {};
  api.behaviours = behaviours.map((b) => b.name);
  api.state = { ...state };
  api.clips = {};
  api.caps = [];
  const draws = [];
  for (const b of behaviours) {
    for (const [k, v] of Object.entries(b.state || {})) api.state[k] = v && typeof v === 'object' ? { ...v } : v;
    Object.assign(api.clips, b.clips || {});
    for (const [k, v] of Object.entries(b.anchors || {})) if (v && !api.anchors[k]) api.anchors[k] = v;
    api.caps.push(...(b.caps || []));
    b.attach?.(api);
    if (b.react) draws.push(b);
  }
  if (react) draws.push({ name: 'look', keys, react });
  api.flowHooks = behaviours.filter((b) => b.flow).map((b) => b.flow);
  api.set = (partial = {}) => {
    Object.assign(api.state, partial);
    const changed = Object.keys(partial);
    for (const d of draws) if (!d.keys || d.keys.some((k) => changed.includes(k))) d.react(api.state, api);
    return api;
  };
  api.describe = () => ({
    behaviours: api.behaviours.slice(),
    state: JSON.parse(JSON.stringify(api.state)),
    clips: Object.fromEntries(Object.entries(api.clips).map(([k, c]) => [k, { dur: durOf(c), stages: c.stages, ...(c.opts ? { opts: c.opts } : {}) }])),
    anchors: Object.keys(api.anchors),
    caps: [...new Set(api.caps)],
    ...(api.measures ? { measures: Object.fromEntries(Object.entries(api.measures).map(([k, m]) => [k, m.is])) } : {}),
    ...(api.reads ? { reads: { is: api.reads.is, unit: api.reads.unit } } : {}),
  });
  return api;
}

/** A clip's duration in seconds for these options. */
export const durOf = (clip, opts = {}) => (typeof clip.dur === 'function' ? clip.dur(opts) : clip.dur);

/** Every built prop's description: { key: describe() }. */
export const manifest = (props) => Object.fromEntries(Object.entries(props).filter(([, p]) => p && p.describe).map(([k, p]) => [k, p.describe()]));

/* ---------- the behaviours ---------- */

const OPAQUE = 0.95;   // a liquid as dense as milk hides what is behind it in any vessel
/** Holds contents. liquid: the core/liquid.js liquid that shows them. layer(opacity): a factory for
 *  one more liquid on the same wall (a test tube's addLayer), so blend groups stack; without one
 *  everything shows in `liquid`. clear: the colour a clear liquid shows in this vessel (its
 *  liquidColor), else a substance's own. depth: how deep the liquid reads, for tinted colours.
 *  scatter(R, size): a resting place for a suspended piece, local, R a seeded random (particles).
 *  mouth: where things go in, local (anchors.mouth, the point a pour aims at); default the top. */
export function container({ capacity, liquid = null, layer = null, clear = null, depth = 1, scatter = null, mouth = null } = {}) {
  const made = new Map();   // blend → liquid, for a vessel that stacks layers
  const murky = new Set();   // liquids clouded here, so a cloud a lab sets itself is left alone
  const murk = (liq, s, api) => {
    const C = cloudOf(s.contents, { mixed: s.mixed ?? 1, depth: Math.max(depth, 2 * (api.radius || 0)) });
    if (!C && !murky.has(liq)) return;
    murky.add(liq);
    liq.setCloud(C ? C.k : 0, C ? C.color : null);
  };
  return {
    name: 'container', state: { contents: {} }, keys: ['contents', 'mixed'], caps: ['volume'],
    attach(api) {
      if (capacity != null && api.capacity == null) api.capacity = capacity;
      if (liquid && !api.liquid) api.liquid = liquid;
      if (liquid || layer || api.liquid) api.caps.push('liquid');   // only a vessel that can show a liquid takes one
      if (scatter) api.scatter = scatter;
      if (!api.anchors.mouth && (mouth || api.anchors.top)) api.anchors.mouth = (mouth || api.anchors.top).clone();
      /** Make the layers these contents will need, densest first, before anything is registered. */
      api.prepare = (contents) => { if (layer) for (const L of layers(contents)) if (!made.has(L.blend)) made.set(L.blend, layer(layerOpacity(L.subs))); };
      api.layerOf = (blend) => made.get(blend) || null;
      if (layer && !api.liquid) api.liquid = stackView(api, made, layer);
    },
    react(s, api) {
      if (!layer) {
        if (!api.liquid) return;
        const mL = liquidML(s.contents);
        api.liquid.setVolume(mL);
        api.liquid.setGel?.(isSet(s.contents));
        if (mL > 0) {
          const op = layerOpacity(s.contents);
          if (op >= OPAQUE || api.liquid.opaque) api.liquid.setOpaque?.(op >= OPAQUE ? op : null);
          api.liquid.setColor(layerColor(s.contents, { clear, depth })); murk(api.liquid, s, api);
        }
        return;
      }
      api.prepare(s.contents);
      const L = layers(s.contents), on = new Set(L.map((l) => l.blend));
      for (const [b, liq] of made) if (!on.has(b)) liq.setRange(0, 0);
      let mL = 0;
      for (const l of L) {
        const liq = made.get(l.blend), f0 = liq.levelAt(mL) / liq.max;
        mL += l.mL;
        liq.setRange(f0, liq.levelAt(mL) / liq.max);
        liq.setColor(layerColor(l.subs, { clear, depth }));
        liq.setGel?.(isSet(l.subs));
        if (l.blend === 'aqueous') murk(liq, s, api);
      }
    },
  };
}

/* A stacked vessel's `liquid` as verbs read it: volumes on the shared wall, the surface and base of
   its top layer (a pour's stream lands there, its bubbles rise through it). */
function stackView(api, made, layer) {
  const any = () => { if (!made.size) made.set('aqueous', layer(0.8)); return made.values().next().value; };
  const top = () => { let t = null; for (const l of made.values()) if (l.level - l.base > 0.002 && (!t || l.level > t.level)) t = l; return t || any(); };
  return {
    get group() { return any().group; },
    get max() { return any().max; },
    get level() { return top().level; },
    get base() { return top().base; },
    get volume() { return liquidML(api.state.contents); },
    volumeAt: (lv) => any().volumeAt(lv),
    levelAt: (mL) => any().levelAt(mL),
    radiusAt: (lv) => any().radiusAt(lv),
    yAt: (lv) => any().yAt(lv),
    surfaceY: () => top().surfaceY(),
    setPour() { return this; },
  };
}

/** Pours from a rim lip (spout), a central mouth (neck) or a squeezed delivery tube (nozzle): one only. */
export const pourable = ({ spout = null, neck = null, nozzle = null } = {}) => ({ name: 'pourable', anchors: { spout, neck, nozzle }, caps: ['pours'] });

/** Opens: apply(k) draws it at k (0 closed, 1 open). style sets the clips' pace: 'unscrew' a screw
 *  cap's turns, 'hinge' a snap cap flipping, 'lift' a lid. */
export function openable({ apply, style = 'lift' } = {}) {
  const D = { unscrew: 0.8, hinge: 0.45, lift: 0.5 }[style];
  const to = (end) => ({ dur: D, stages: { [end ? 'open' : 'close']: [0, 1] }, at: (u, s0) => ({ open: lerp(s0.open ?? 0, end, smooth(u)) }) });
  return {
    name: 'openable', style, state: { open: 0 }, keys: ['open'], caps: ['opens'],
    clips: { open: to(1), close: to(0) },
    attach(api) {
      api.setOpen = (k) => api.set({ open: clamp(k) });
      getter(api, 'open', () => api.state.open);
    },
    react: (s) => apply(s.open),
  };
}

/** Pressed by hand: apply(k) draws the squeeze (a bulb's pinch, a bottle's sides). The squish clip
 *  is n presses, done just before the hand lets go; on a sealed bag the pressing forces `vent` of
 *  its trapped air out at the seal. */
export function squeezable({ apply = null } = {}) {
  const squish = {
    dur: ({ n = 1 } = {}) => 0.8 * n,
    stages: { squish: [0, 1] },
    opts: { n: 'presses, 0.8 s each (1)', strength: '0..1 (1)', vent: 'share of a sealed bag\'s trapped air pressed out (0.65)' },
    at(u, s0, { n = 1, strength = 1, vent = 0.65 } = {}) {
      const press = Math.max(0, Math.sin(Math.min(1, u / 0.97) * Math.PI * 2 * n)) ** 2;
      const out = { squash: strength * ramp(u, 0, 0.07) * (1 - ramp(u, 0.9, 1)) * press };
      if (s0.air != null && s0.sealed) out.air = s0.air * (1 - vent * smooth(u));
      return out;
    },
  };
  return {
    name: 'squeezable', state: { squash: 0 }, keys: ['squash'], caps: ['bulb'], clips: { squish },
    attach(api) { api.setSqueeze = (k) => api.set({ squash: clamp(k) }); },
    react: (s) => apply?.(s.squash),
  };
}

/** Seals shut. air: mL a seal traps (a zip bag pressed shut with air in it). */
export function sealable({ air = 0 } = {}) {
  const to = (end) => ({
    dur: 1.2, stages: { [end ? 'seal' : 'unseal']: [0, 1] },
    at: (u, s0) => (end ? { sealed: smooth(u), air: lerp(s0.air ?? 0, air, smooth(u)) } : { sealed: 1 - smooth(u) }),
  });
  return { name: 'sealable', state: { sealed: 0, air: 0 }, caps: ['seals'], clips: { seal: to(1), unseal: to(0) } };
}

/** A soft container whose shape is its contents. Its puff (height scale) runs from `rest`, empty,
 *  to `at` holding `capacity` of liquid and air together. apply(puff, state) draws it and returns
 *  what it drew. Liquid poured in or out pushes trapped air out with it. */
export function inflates({ capacity, at = 3, rest = 0.5, apply }) {
  return {
    name: 'inflates', state: { puff: rest }, keys: ['contents', 'air', 'squash'],
    flow: (k, s0) => (s0.air ? { air: s0.air * (1 - k) } : {}),
    react(s, api) { s.puff = apply(rest + ((at - rest) * (liquidML(s.contents) + (s.air || 0))) / capacity, s, api); },
  };
}

/** A filter: passes liquids and solutes, holds solids. */
export const filters = () => ({ name: 'filters', caps: ['filters'], attach(api) { api.holds = (k) => !passes(k); } });

/** Turns into contents when a rule transforms it: a berry mashed into { pulp, juice }. apply(state)
 *  draws it (squashed as it is mashed, shrinking away at the end). */
export function becomes({ contents, apply }) {
  return {
    name: 'becomes', state: { whole: 1, mashed: 0, pressed: 0 }, keys: ['whole', 'mashed', 'pressed'],
    attach(api) { api.becomes = { ...contents }; },
    react: (s) => apply(s),
  };
}

/** What a rule forms, shown as a prop of its own: apply(state). */
export const forms = ({ apply }) => ({ name: 'forms', state: { formed: 0, wound: 0 }, keys: ['formed', 'wound'], react: (s) => apply(s) });

/** Plant tissue in water relations with what it sits in: TISSUES[tissue] (substances.js) gives the
 *  rule its constants; mass is the prop's own, set by whatever made it (a bore, a cut). apply(state)
 *  draws it. */
export function osmotic({ tissue = 'potato', mass = 0, apply = null } = {}) {
  return {
    name: 'osmotic', state: { mass, water: 1, alive: 1 }, keys: ['mass', 'water', 'alive'],
    attach(api) { api.tissue = TISSUES[tissue]; },
    react: (s) => apply?.(s),
  };
}

/** An egg: its shell goes in acid and then water crosses its membranes (lab/eggs.js, by its spec id).
 *  apply(state) draws it. */
export function shelled({ apply = null } = {}) {
  return {
    name: 'shelled', state: egged(eggOf(null), { s: 1, o: 1, m: 1 }), keys: ['shell', 'water', 'slack'],
    attach(api) { api.egg = true; api.hatch = (id) => egged(eggOf(id), { s: 1, o: 1, m: 1 }); },
    react: (s) => apply?.(s),
  };
}

/** Takes writing (verbs.js label). draw(text, ink) builds the label's mesh, local to `group`, or null
 *  for no label; at: where the pen writes, local (anchors.label). A label the maker drew already is
 *  handed over as `mesh` with its `text`, so a prop built with one shows it unchanged until written on. */
export function labelled({ draw, at, group, text = '', mesh = null }) {
  let shown = `${text}|`, m = mesh;
  return {
    name: 'labelled', state: { label: text, ink: '' }, keys: ['label', 'ink'], caps: ['labels'], anchors: { label: at },
    react(s) {
      const key = `${s.label || ''}|${s.ink || ''}`;
      if (key === shown) return;
      shown = key;
      if (m) { group.remove(m); m.geometry.dispose(); m.material.map?.dispose(); m.material.dispose(); }
      m = s.label ? draw(s.label, s.ink || null) : null;
      if (m) group.add(m);
    },
  };
}

/** A balance. load (g) is what rests on it, which the bench sums at every pose; tare zeroes it on the
 *  load at the moment the tare clip plays. apply(net, state) draws the display. */
export function weighs({ apply }) {
  const tare = { dur: 0.6, stages: { tare: [0, 1] }, at: (u, s0) => (u > 0.5 ? { tare: s0.load || 0 } : {}) };
  return {
    name: 'weighs', state: { load: 0, tare: 0 }, keys: ['load', 'tare'], caps: ['weighs'], clips: { tare },
    attach(api) {
      const dp = (api.d ?? 0.1) < 0.1 ? 2 : 1;
      api.reads = { is: 'grams on its display: what rests on the pan, less the tare', unit: 'g', dp, at: 'screen', value: (s) => +((s.load || 0) - (s.tare || 0)).toFixed(dp) };
    },
    react: (s) => apply((s.load || 0) - (s.tare || 0), s),
  };
}

/** A heat source. setpoint (°C) and on are its state as built; min and max bound what it can be
 *  set to; coupling is lab/thermal.js's: 'bath' for liquid round the vessel, 'air' for an incubator's
 *  air or a hot plate's top. fixed: no clips (an ice bath is 0 °C while it has ice). ramp: °C per
 *  minute its own water warms while on, and cools: minutes its time constant cooling (lab/thermal.js);
 *  without ramp it is at its setpoint the moment it is on. apply(state) draws it, state.temp the
 *  water's °C where it warms. */
export function heats({ setpoint = ROOM_C, on = 0, min = 0, max = 100, coupling = 'bath', fixed = false, ramp = 0, cools = 120, apply = null } = {}) {
  const warms = ramp > 0;
  return {
    name: 'heats', state: { on: on ? 1 : 0, setpoint, ...(warms ? { temp: on ? setpoint : ROOM_C } : {}) }, keys: warms ? ['on', 'setpoint', 'temp'] : ['on', 'setpoint'], caps: ['heats'], clips: fixed ? {} : HEAT_CLIPS,
    attach(api) { api.heats = { setpoint, on: on ? 1 : 0, min, max, coupling, fixed, ...(warms ? { ramp, cools } : {}) }; },
    react: (s) => apply?.(s),
  };
}

/** A lamp. beam: { head, aim, angle, penumbra } in its own space (aim a unit vector, angle the
 *  half-angle in radians), as its spotlight shines; anchors.spot is set where the axis is LIGHT_REF
 *  cm out, dropped to the bench. beam.filter: the name of the coloured film over the head ('red',
 *  'green', 'blue'), absent for white light. apply(state) draws it on or off. */
export function lights({ beam, on = 0, apply = null }) {
  const [hx, hy, hz] = beam.head, [ax, ay, az] = beam.aim;
  const spot = [hx + ax * LIGHT_REF, 0, hz + az * LIGHT_REF];
  return {
    name: 'lights', state: { on: on ? 1 : 0 }, keys: ['on'], caps: ['lights'], clips: LIGHT_CLIPS,
    attach(api) {
      api.beam = { head: beam.head.slice(), aim: beam.aim.slice(), angle: beam.angle, penumbra: beam.penumbra ?? 0.5, spot, ...(beam.filter ? { filter: beam.filter } : {}) };
      if (!api.anchors.spot && api.anchors.head?.clone) api.anchors.spot = api.anchors.head.clone().set(...spot);
    },
    react: (s) => apply?.(s),
  };
}

/** A centrifuge. maxG: the most it is asked for. apply(state) turns the rotor and draws the display. */
export function spins({ maxG = 20000, apply } = {}) {
  return {
    name: 'spins', state: { g: 0 }, keys: ['g'], caps: ['spins'],
    clips: {
      spin: { dur: 2, stages: { spin: [0, 1] }, opts: { g: '× g it comes up to (600)' }, at: (u, s0, { g = 600 } = {}) => ({ g: lerp(s0.g || 0, clamp(g, 0, maxG), smooth(u)) }) },
      stop: { dur: 1.6, stages: { stop: [0, 1] }, at: (u, s0) => ({ g: lerp(s0.g || 0, 0, smooth(u)) }) },
    },
    attach(api) { api.maxG = maxG; },
    react: (s) => apply(s),
  };
}

/** Packed solids in a tube's tip: draw(mL, color) shows them (props/shapes.js pelletIn). It goes after
 *  container, and raises the liquid to lie above them. */
const LEAST_PELLET = 0.05;   // mL: a smaller one is drawn this big, to be seen
export const pellets = ({ draw }) => ({
  name: 'pellets', keys: ['contents'],
  react(s, api) {
    let mL = 0, color = null, most = 0;
    for (const [k, v] of Object.entries(s.contents || {})) {
      if (!(v > 1e-9) || !substance(k).pellet) continue;
      mL += v;
      if (v > most) { most = v; color = substance(k).color; }
    }
    const shown = mL > 0 ? Math.max(LEAST_PELLET, mL) : 0, liquid = liquidML(s.contents);
    draw(shown, color);
    if (shown && liquid > 0) api.liquid?.setVolume(liquid + shown);
  },
});

/** A thermometer. temp is set by the bench from what it stands in; apply(temp) draws the column or
 *  the screen. dp: decimal places it reads to; at: the anchor a read frames. */
export function senses({ dp = 0, at = 'top', apply = null } = {}) {
  return {
    name: 'senses', state: { temp: ROOM_C }, keys: ['temp'], caps: ['senses'],
    attach(api) { api.reads = { is: '°C at its tip: the liquid it stands in, else the room', unit: '°C', dp, at, value: (s) => +(s.temp ?? ROOM_C).toFixed(dp) }; },
    react: (s) => apply?.(s.temp ?? ROOM_C),
  };
}

/** Reads pH, set by the bench (null: dry, or nothing to read). A meter has spot, the anchor a container
 *  stands at to be read, and arm, 1 raised and 0 down in a container whose top is `rest(cm)` low enough;
 *  a strip has none and keeps the pH of what it was last dipped in. apply(state) draws it. */
export function testsPH({ dp = 0, at, spot = null, rest = () => 0, apply }) {
  return {
    name: 'testsPH', state: { pH: null, ...(spot ? { arm: 1, temp: ROOM_C } : {}) }, keys: spot ? ['pH', 'arm', 'temp'] : ['pH'], caps: ['tests-pH'],
    attach(api) {
      if (spot) Object.assign(api, { spot, armRest: rest });
      api.reads = { is: spot ? `the pH of the container moved to its ${spot} anchor` : 'the pH of the container it was last dipped in, to a whole number', unit: 'pH', dp, at, value: (s) => (s.pH == null ? NaN : +s.pH.toFixed(dp)) };
    },
    react: apply,
  };
}

/** A strip that reads glucose, set by the bench (null: dry): mg/dL of the container it was last dipped in.
 *  block(mg): the chart block it is read to. apply(state) draws it. */
export function testsGlucose({ at, block, apply }) {
  return {
    name: 'testsGlucose', state: { glucose: null }, keys: ['glucose'], caps: ['tests-glucose'],
    attach(api) { api.reads = { is: 'the glucose in the container it was last dipped in, to the nearest block of its chart', unit: 'mg/dL', dp: 0, at, value: (s) => (s.glucose == null ? NaN : block(s.glucose)) }; },
    react: apply,
  };
}

/** Seals a mouth and swells with the gas given off under it: mass its own grams. The bench sets fitted and
 *  rim from the fit act and gas from the container's rules (rules.js caught). apply(state) draws it. */
export const catchesGas = ({ mass, apply }) => ({
  name: 'catchesGas', state: { fitted: 0, rim: 0, gas: 0, mass }, keys: ['fitted', 'rim', 'gas'], react: (s) => apply(s),
});

/** A calendar. until(state): the days value at which the next page has come off; lead: how many
 *  days before that the tear clip starts (Infinity: from where it stands, crossing what is left).
 *  apply(state) draws the page. */
export function dated({ start, until, lead = Infinity, apply }) {
  const tear = {
    dur: 1.4, stages: { tear: [0, 1] },
    at: (u, s0) => { const b = until(s0), a = Math.max(s0.days || 0, b - lead); return { days: lerp(a, b, u) }; },
  };
  return { name: 'dated', state: { start, days: 0 }, keys: ['start', 'days'], caps: ['dates'], clips: { tear }, react: (s) => apply(s) };
}
