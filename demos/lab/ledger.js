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

export const DROP_ML = 0.05;   // a drop from a tool that does not say its own: about 20 to the mL
export const dropsOf = ({ n = null, mL = null }, drop = DROP_ML) => {
  const count = n ?? (mL != null ? Math.max(1, Math.round(mL / drop)) : null);
  return { n: count, mL: mL ?? (count != null ? count * drop : null) };
};

export const MIXING = 1e-3;
export const unmixed = (mixed, L0, add, k) => (mixed > 0 && k > 0 ? mixed * (L0 / (L0 + add * k)) : mixed);
