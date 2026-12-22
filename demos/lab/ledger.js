/* The bench's bookkeeping that needs no THREE, so lab/spec.js runs it and lab/gen/replay.js replays a
 * generated lab with it in node, and the two cannot disagree.
 *
 *   realClock(wall, lapses)    → real(t): real seconds at clock t. wall(t): the seconds a stretch of
 *       clock plays over; lapses: [{ over: [c0, c1], secs }], each standing for secs real seconds
 *       across its window. Where windows overlap, that stretch stands for the longest of them, not
 *       their sum: real time is one bench clock. Only lapses begun before t are read (their secs may
 *       be lazy and depend on real time before them).
 *   putBack({ weighs, holdsSample, home })   → clear(acts): a step's acts with the balance's put-backs
 *       inserted. A balance weighs what rests on it; a move onto its pan (or into a vessel standing
 *       on it) first puts back each sample a read of that balance has followed since it landed, to
 *       home (where it last stood off a balance; else beside the balance). An unread sample stays,
 *       so several weighed together add up. A vessel set on the pan stays, tared with it. weighs(id),
 *       holdsSample(id): a balance; a container or anything with a floor. home: Map id → point,
 *       seeded with where each prop starts. The closure keeps the bench's state across steps.
 *   withWeighing(spec, kind)   → the spec with each weigh act's scoop, boat and balance named (the
 *       first of each kind on the bench where the act names none), and a weigh boat added after the
 *       balance if the bench has none. kind(propDef) → 'scoop' | 'boat' | 'balance' | null.
 *   expand({ heaped, home, key })   → expand(acts): a step's acts with each weigh written out as the
 *       acts it stands for (WEIGH_STAGES: the boat onto the pan, tare, scoops into it, read, pour it
 *       into the target, the boat home and the balance zeroed again), and a scoop of more grams than
 *       one heaped load as several trips, the last part full, and drops a transfer pipette draws
 *       (from) past its bulb as full draws and the rest. heaped(scoop, jar): grams one heaped load
 *       carries (capacity x the powder's bulk density), 0 if unknown; bulb(tool): { capacity, drop }
 *       mL, or null; home(id): the point the boat goes back to; key: the field an act's name is in
 *       ('name' in spec.js, 'id' in replay.js).
 *       A run for secs or days is written out as the device switched on, a lapse that long on the
 *       whole bench, and the device switched off.
 *       Each act written carries part: { of, verb, stage, act }, act the one it stands for; an act
 *       left alone is returned as it was.
 *   dropsOf({ n, mL }, drop)   → { n, mL }: a drops act's count and volume from either, drop mL each.
 *   MIXING, unmixed(mixed, L0, add, k)   mixed, from the instant a mix act picks its container up (above
 *       0, so a rule waiting for mixing starts with it); and what is left of it as liquid arrives: of
 *       L0 mL already there, mixed, add mL arriving, k of it so far, unmixed. */

const idOf = (ref) => (typeof ref === 'string' ? ref : ref && typeof ref.at === 'string' ? ref.at : null)?.split('.')[0];

export function realClock(wall, lapses) {
  return (t) => {
    const on = lapses.filter((L) => t > L.over[0] && L.over[1] > L.over[0]);
    if (!on.length) return wall(t);
    const cuts = [...new Set(on.flatMap((L) => L.over.map((c) => Math.min(c, t))))].sort((a, b) => a - b);
    const secs = new Map(on.map((L) => [L, L.secs]));
    let r = wall(t);
    for (let i = 0; i + 1 < cuts.length; i++) {
      const a = cuts[i], b = cuts[i + 1];
      let best = null;
      for (const L of on) if (L.over[0] <= a && L.over[1] >= b) { const s = (secs.get(L) * (b - a)) / (L.over[1] - L.over[0]); if (best == null || s > best) best = s; }
      if (best != null) r += best - (wall(b) - wall(a));
    }
    return r;
  };
}

export function putBack({ weighs, holdsSample, home = new Map() }) {
  const sampleOn = new Map(), vesselOn = new Map();   // balance → [{ id, read }]; vessel → the balance it stands on
  return (acts) => acts.flatMap((a) => {
    if (a.verb === 'bore' && a.core && a.to != null) home.set(a.core, a.to);
    if (a.verb === 'read') { for (const s of sampleOn.get(idOf(a.obj)) || []) s.read = true; return [a]; }
    if (a.verb !== 'move' || typeof a.obj !== 'string') return [a];
    const to = idOf(a.to), bal = weighs(to) ? to : vesselOn.get(to);
    for (const list of sampleOn.values()) { const i = list.findIndex((s) => s.id === a.obj); if (i >= 0) list.splice(i, 1); }
    vesselOn.delete(a.obj);
    if (!bal) { home.set(a.obj, a.to); return [a]; }
    if (to === bal && holdsSample(a.obj)) { vesselOn.set(a.obj, bal); return [a]; }
    if (!sampleOn.has(bal)) sampleOn.set(bal, []);
    const list = sampleOn.get(bal), back = list.filter((s) => s.read);
    for (const s of back) list.splice(list.indexOf(s), 1);
    list.push({ id: a.obj, read: false });
    return [...back.map((s) => ({ verb: 'move', obj: s.id, to: home.get(s.id) ?? { at: bal, add: [-9, 0, 4] } })), a];
  });
}

export const WEIGH_STAGES = ['boat', 'tare', 'scoop', 'read', 'pour', 'back'];
/** Trips a scoop of g grams takes at load grams a heaped scoop. */
export const trips = (g, load) => (load > 0 && g > 0 ? Math.max(1, Math.ceil(g / load - 1e-9)) : 1);

const argsOf = (a) => a.args || a;
export function withWeighing(spec, kind) {
  const weighs = (spec.steps || []).flatMap((s) => s.acts || []).filter((a) => a.verb === 'weigh');
  if (!weighs.length) return spec;
  const first = (k) => spec.props.find((d) => kind(d) === k)?.id;
  let props = spec.props, boat = first('boat');
  if (!boat && weighs.some((a) => argsOf(a).boat == null)) {
    boat = 'weighboat';
    while (props.some((d) => d.id === boat)) boat = '_' + boat;
    const at = props.findIndex((d) => kind(d) === 'balance');
    props = [...props.slice(0, at + 1), { id: boat, prop: 'weighboat' }, ...props.slice(at + 1)];
  }
  const fill = { obj: first('scoop'), boat, on: first('balance') };
  const named = (a) => {
    if (a.verb !== 'weigh') return a;
    const x = argsOf(a), more = Object.fromEntries(Object.entries(fill).filter(([k, v]) => x[k] == null && v != null));
    if (!Object.keys(more).length) return a;
    return a.args ? { ...a, args: { ...x, ...more } } : { ...a, ...more };
  };
  return { ...spec, props, steps: spec.steps.map((s) => ({ ...s, acts: (s.acts || []).map(named) })) };
}

const TIMED = ['span', 'start', 'after', 'delay', 'with'];   // what the first act written keeps of the one it stands for
export function expand({ heaped, home, bulb = () => null, key = 'name' }) {
  return (acts) => acts.flatMap((a) => {
    if (a.verb === 'weigh') return weigh(a);
    if (a.verb === 'run' && (a.secs != null || a.days != null)) return timed(a);
    if (a.verb === 'drops' && a.from != null && typeof a.obj === 'string') return draws(a);
    if (a.verb !== 'scoop' || typeof a.obj !== 'string') return [a];
    const n = trips(a.g, heaped(a.obj, a.from));
    return n > 1 ? scoops(a, a.into, n, { of: a[key], verb: 'scoop', stage: 'scoop', act: a }, true) : [a];
  });
  /** n trips of a's grams into `into`, every one heaped but the last. */
  function scoops(a, into, n, part, keep) {
    const load = n > 1 ? heaped(a.obj, a.from) : 0, out = [];
    for (let i = 0; i < n; i++) {
      const g = i < n - 1 ? load : a.g - load * (n - 1);
      const own = keep ? Object.fromEntries(Object.entries(a).filter(([k]) => !TIMED.includes(k) || i === 0)) : { verb: 'scoop', obj: a.obj, from: a.from };
      out.push({ ...own, [key]: `${part.of}~${part.stage}${i + 1}`, into, g, part });
    }
    return out;
  }
  /** A transfer pipette's drops of more than its bulb holds, as full draws and the rest. */
  function draws(a) {
    const b = bulb(a.obj), mL = b && dropsOf(a, b.drop ?? DROP_ML).mL;
    const n = b && b.capacity > 0 && mL > 0 ? trips(mL, b.capacity) : 1;
    if (n <= 1) return [a];
    const part = { of: a[key], verb: 'drops', stage: 'drops', act: a };
    const rest = { ...a };
    delete rest.n;
    return Array.from({ length: n }, (_, i) => ({
      ...Object.fromEntries(Object.entries(rest).filter(([k]) => !TIMED.includes(k) || i === 0)),
      [key]: `${part.of}~drops${i + 1}`, mL: i < n - 1 ? b.capacity : mL - b.capacity * (n - 1), part,
    }));
  }
  function timed(a) {
    const nm = a[key], { secs, days, ...on } = a;
    const part = (stage) => ({ of: nm, verb: 'run', stage, act: a });
    return [
      { ...on, [key]: `${nm}~on`, part: part('on') },
      { verb: 'lapse', ...(secs != null ? { secs } : { days }), [key]: `${nm}~wait`, part: part('wait') },
      { verb: 'run', obj: a.obj, on: false, [key]: `${nm}~off`, part: part('off') },
    ];
  }
  function weigh(a) {
    const nm = a[key], bal = a.on, boat = a.boat;
    const part = (stage) => ({ of: nm, verb: 'weigh', stage, act: a });
    const at = (stage, k, b) => ({ [key]: `${nm}~${stage}${k || ''}`, ...b, part: part(stage) });
    const timed = Object.fromEntries(TIMED.filter((k) => a[k] != null).map((k) => [k, a[k]]));
    const n = trips(a.g, heaped(a.obj, a.from));
    return [
      { ...timed, ...at('boat', 0, { verb: 'move', obj: boat, to: `${bal}.pan` }) },
      at('tare', 0, { verb: 'play', obj: bal, clip: 'tare' }),
      ...scoops(a, boat, n, part('scoop'), false),
      at('read', 0, { verb: 'read', obj: bal }),
      at('pour', 0, { verb: 'pour', obj: boat, into: a.into, mL: 'all' }),
      at('back', 1, { verb: 'move', obj: boat, to: home(boat) }),
      at('back', 2, { verb: 'play', obj: bal, clip: 'tare' }),
    ];
  }
}
export const DROP_ML = 0.05;   // a drop from a tool that does not say its own: about 20 to the mL
export const dropsOf = ({ n = null, mL = null }, drop = DROP_ML) => {
  const count = n ?? (mL != null ? Math.max(1, Math.round(mL / drop)) : null);
  return { n: count, mL: mL ?? (count != null ? count * drop : null) };
};

export const MIXING = 1e-3;
export const unmixed = (mixed, L0, add, k) => (mixed > 0 && k > 0 ? mixed * (L0 / (L0 + add * k)) : mixed);
