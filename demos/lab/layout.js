/* Where props go on a generated bench, and where a sample lands in or on what it is moved to. Plain
 * numbers in and out, no THREE: spec.js measures the built props and calls these, and
 * check-lab.mjs runs them on footprints from lab/gen/library.json. Hand-tuned labs place their own
 * props, so spec.js runs layout() only for a spec with `layout` (schema.js toSpec sets it).
 *
 *   withClocks(spec)                   the spec, with the clocks its lapses need added (days.js clockFor)
 *   clockId(spec, act)                 the prop that shows a lapse act's time: its timer or calendar
 *   benchItems(spec, { footprint, holds })   → the props standing on the bench, as layout() takes them
 *   layout(items, { bounds, gap })     → { id: [x, z] } every item's origin on the bench
 *   land(sample, host, { want, occupants, clear })   → { pos, yaw, tilt, rect } in host space
 *   overlaps(rects, margin)            → [[i, j]] pairs of footprints that touch
 *
 * A footprint is a rect [x0, z0, x1, z1] in cm. A box is [x0, y0, z0, x1, y1, z1] in the prop's
 * own space, as built (its rest pose). */
import { clockFor, waitSecs, waits } from './days.js';

export const TIMERS = ['timer', 'stopwatch'];
export const CALENDARS = ['calendarDay', 'calendarMonth'];
const lapses = (spec) => (spec.steps || []).flatMap((s) => s.acts || []).filter(waits);
const kindOf = (a) => clockFor(waitSecs({ ...(a.args || {}), ...a }) ?? 0);   // a wait the rules size runs minutes
const isKind = (d, kind) => (kind === 'timer' ? TIMERS.includes(d.prop) : d.prop === kind);
/** A generated spec that waits gets the clock each of its lapses needs and it lacks: a timer under a
 *  day, a tear-off calendar to TEAR_OFF_MAX_DAYS, a month calendar beyond. The layout stands each
 *  by what its first lapse waits on. */
export function withClocks(spec) {
  if (!spec.layout) return spec;
  const add = [];
  for (const kind of new Set(lapses(spec).map(kindOf))) {
    if (spec.props.some((d) => isKind(d, kind))) continue;
    let id = kind;
    while (spec.props.some((d) => d.id === id)) id = '_' + id;
    add.push({ id, prop: kind });
  }
  return add.length ? { ...spec, props: [...spec.props, ...add] } : spec;
}
/** The clock prop showing a lapse act: of its kind, else any timer or calendar. */
export function clockId(spec, a) {
  const kind = kindOf(a);
  return (spec.props.find((d) => isKind(d, kind)) || spec.props.find((d) => TIMERS.includes(d.prop) || CALENDARS.includes(d.prop)))?.id;
}

const idOf = (ref) => (typeof ref === 'string' ? ref : ref && typeof ref.at === 'string' ? ref.at : null)?.split('.')[0];
/** The spec's props standing on the bench, as layout() takes them. footprint(d): its rect about its
 *  origin, riders included, or null for one that is not on the bench; holds(d): a container. Props
 *  placed on or in another, the bench, and cores before their bore are left out. Rank is the first
 *  act naming a prop or anything resting on it; like containers group by catalog key, in order of
 *  molarity (water 0); a timer stands in front of the container its first lapse waits on, a calendar
 *  behind the container its first lapse of that length waits on, or the bench's middle. riders:
 *  ids of props standing in this one by coordinates, to move with it. */
export function benchItems(spec, { footprint, holds }) {
  const acts = (spec.steps || []).flatMap((s) => s.acts || []).map((a) => ({ verb: a.verb, ...(a.args || {}), ...a }));
  const ids = new Set(spec.props.map((d) => d.id));
  const made = new Set(acts.filter((a) => a.verb === 'bore' && a.core).map((a) => a.core));
  const hostId = (d) => { const h = d.in || (d.seat ? d.seat.split('.')[0] : idOf(d.at)); return h && ids.has(h) ? h : null; };
  const rank = {};
  acts.forEach((a, i) => { for (const v of Object.values(a)) { const id = idOf(v); if (id && ids.has(id) && rank[id] == null) rank[id] = i; } });
  for (const d of spec.props) { const h = hostId(d); if (h && rank[d.id] != null) rank[h] = Math.min(rank[h] ?? Infinity, rank[d.id]); }
  const free = spec.props.filter((d) => d.prop !== 'bench' && !made.has(d.id) && !hostId(d));
  const kinds = {};
  for (const d of free) if (holds(d)) kinds[d.prop] = (kinds[d.prop] || 0) + 1;
  const molar = (c) => { const k = Object.keys(c || {})[0]; if (!k) return null; if (k === 'water') return 0; const m = k.match(/-(\d*\.?\d+)M$/); return m ? +m[1] : null; };
  const user = (spec.layout && spec.layout.at) || {};
  const nearOf = (d) => {
    const own = acts.find((a) => a.verb === 'lapse' && isKind(d, kindOf(a))), lapse = own || acts.find((a) => a.verb === 'lapse');
    if (CALENDARS.includes(d.prop) && own && !own.obj) return null;   // a wait on the whole bench: behind the middle of it
    let near = lapse && (lapse.obj || spec.props.find(holds)?.id);
    for (let h = spec.props.find((x) => x.id === near); h && hostId(h); h = spec.props.find((x) => x.id === near)) near = hostId(h);
    return near;
  };
  const all = free.map((d, i) => ({ d, i, fp: footprint(d) })).filter((x) => x.fp);
  /* A prop placed by bare coordinates up off the bench, over another's footprint (tubes at a rack's
     holes), stands in that one: it goes where its host goes, and is no collision of its own. */
  const over = (x, h) => Array.isArray(h.d.at) && x.d.at[0] > h.d.at[0] + h.fp[0] && x.d.at[0] < h.d.at[0] + h.fp[2] && x.d.at[2] > h.d.at[2] + h.fp[1] && x.d.at[2] < h.d.at[2] + h.fp[3];
  const hostOf = new Map();
  for (const x of all) if (Array.isArray(x.d.at) && x.d.at[1] > 0.3 && !user[x.d.id]) { const h = all.find((y) => y !== x && !(Array.isArray(y.d.at) && y.d.at[1] > 0.3) && over(x, y)); if (h) hostOf.set(x, h); }
  return all.filter((x) => !hostOf.has(x)).map(({ d, i, fp }) => ({
    id: d.id, fp, at: user[d.id] || (Array.isArray(d.at) ? [d.at[0], d.at[2]] : null), fixed: !!user[d.id],
    rank: Math.min(rank[d.id] ?? Infinity, ...all.filter((x) => hostOf.get(x)?.d === d).map((x) => rank[x.d.id] ?? Infinity)),
    group: kinds[d.prop] > 1 ? d.prop : null, order: molar(d.contents) ?? 100 + i,
    near: (TIMERS.includes(d.prop) || CALENDARS.includes(d.prop)) && !d.at ? nearOf(d) : null, behind: CALENDARS.includes(d.prop),
    riders: all.filter((x) => hostOf.get(x)?.d === d).map((x) => x.d.id),
  }));
}

/** The bench top a layout may use: the 152 x 76 bench less a rim. */
export const BENCH = [-68, -30, 68, 30];
const ROW = 104;   // the widest a row runs, so the overview frames it

const hit = (a, b, m = 0) => a[0] < b[2] + m && b[0] < a[2] + m && a[1] < b[3] + m && b[1] < a[3] + m;
const inside = (r, b) => r[0] >= b[0] && r[1] >= b[1] && r[2] <= b[2] && r[3] <= b[3];
const at = (it, x, z) => [x + it.fp[0], z + it.fp[1], x + it.fp[2], z + it.fp[3]];

/** Pairs of footprints closer than margin. */
export function overlaps(rects, margin = 0) {
  const out = [];
  for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) if (hit(rects[i], rects[j], margin)) out.push([i, j]);
  return out;
}

/** Positions for props standing on the bench. items: [{ id, fp, at, rank, group, order, fixed }] in
 *  the spec's order. fp: the footprint about the origin; at: [x, z] the spec gave, or null; rank:
 *  the index of the first act that uses it (Infinity: none); group: like containers share one (six
 *  beakers of a series) and keep together, in `order` (their molarity); fixed: a student's own
 *  placement, kept as it is; near: an item's id it stands just in front of (a timer by the container
 *  it times), or just behind with behind (a calendar, too tall to stand in front; with no near, behind
 *  the middle of the bench), placed after the rest.
 *  The spec's places stay where they are sane (on the bench, clear of every prop placed before).
 *  With none given, the bench is laid out in reading order: by first use, left to right, in rows
 *  from the front, a group of like containers kept in one run. A prop with no place, or whose place
 *  collides, goes to the free spot nearest where it was meant: its own place, else just right of
 *  the prop before it in reading order. */
export function layout(items, { bounds = BENCH, gap = 2.5 } = {}) {
  const pos = {}, placed = [];
  const groupRank = {};
  for (const it of items) if (it.group != null) groupRank[it.group] = Math.min(groupRank[it.group] ?? Infinity, it.rank);
  const idx = new Map(items.map((it, i) => [it, i]));
  const key = (it) => [it.group != null ? groupRank[it.group] : it.rank, it.group != null ? 0 : 1, it.group ?? '', it.order ?? 0, idx.get(it)];
  const cmp = (a, b) => { const x = key(a), y = key(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1; return 0; };
  const order = [...items].sort(cmp);
  const free = (r) => inside(r, bounds) && !placed.some((q) => hit(r, q, gap * 0.4));
  const put = (it, x, z) => { pos[it.id] = [x, z]; placed.push(at(it, x, z)); };

  for (const it of items) if (it.fixed && it.at) put(it, ...it.at);
  const late = (x) => x.near || x.behind;
  if (!items.some((it) => it.at && !it.fixed)) rows(order.filter((it) => !pos[it.id] && !late(it)), bounds, gap, put);
  for (const it of order) if (!pos[it.id] && it.at && free(at(it, ...it.at))) put(it, ...it.at);
  let prev = null, row = null;
  for (const it of [...order.filter((x) => !late(x)), ...order.filter(late)]) {
    if (late(it) && !row) row = placed.length ? [Math.min(...placed.map((r) => r[0])), Math.min(...placed.map((r) => r[1])), Math.max(...placed.map((r) => r[2]))] : [0, 0, 0];
    if (pos[it.id]) { prev = it; continue; }
    let want = it.at;
    const by = it.near && pos[it.near] && items.find((x) => x.id === it.near);
    if (!want && by) {
      const r = at(by, ...pos[by.id]);
      const x = (r[0] + r[2]) / 2 - (it.fp[0] + it.fp[2]) / 2;
      want = it.behind ? [x, r[1] - gap - it.fp[3]] : [x, r[3] + gap - it.fp[1]];   // just behind it, or in front
    }
    if (!want && it.behind) want = [(row[0] + row[2]) / 2 - (it.fp[0] + it.fp[2]) / 2, row[1] - gap - it.fp[3]];   // behind the middle of the row
    if (!want && prev) { const r = at(prev, ...pos[prev.id]); want = [r[2] + gap - it.fp[0], pos[prev.id][1]]; }
    want ??= [bounds[0] - it.fp[0] + gap, 0];
    put(it, ...nearest(it, want, free));
    prev = it;
  }
  return pos;
}

/** Reading order in rows from the front, each row centred; a group starts a new row rather than split. */
function rows(list, bounds, gap, put) {
  const runs = [];
  for (const it of list) {
    const last = runs[runs.length - 1];
    if (it.group != null && last && last.group === it.group) last.items.push(it);
    else runs.push({ group: it.group, items: [it] });
  }
  const width = (its) => its.reduce((w, it) => w + it.fp[2] - it.fp[0], 0) + gap * (its.length - 1);
  const lines = [[]];
  for (const run of runs) {
    const line = lines[lines.length - 1], w = width([...line, ...run.items]);
    if (line.length && w > ROW) lines.push([...run.items]); else line.push(...run.items);
  }
  let front = Math.min(bounds[3] - gap, 12);
  for (const line of lines) {
    const deep = Math.max(...line.map((it) => it.fp[3] - it.fp[1]));
    let x = -width(line) / 2;
    for (const it of line) {
      const zc = front - deep / 2;
      put(it, x - it.fp[0], zc - (it.fp[1] + it.fp[3]) / 2);
      x += it.fp[2] - it.fp[0] + gap;
    }
    front -= deep + gap * 2;
  }
}

/** The free origin nearest want, searched in rings 1 cm apart. */
function nearest(it, want, free) {
  if (free(at(it, ...want))) return want;
  for (let r = 1; r < 140; r += 1) {
    const n = Math.max(8, Math.round(r * 2 * Math.PI));
    let best = null;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2, x = want[0] + r * Math.cos(a), z = want[1] - r * Math.sin(a);
      if (free(at(it, x, z)) && (!best || Math.abs(z - want[1]) < Math.abs(best[1] - want[1]))) best = [x, z];   // along the row first
    }
    if (best) return best;
  }
  return want;
}

/* ---------- landing ---------- */

const yawBox = (b) => [b[2], b[1], -b[3], b[5], b[4], -b[0]];   // turned 90° about y: x' = z, z' = -x
const corners = (b) => { const out = []; for (const x of [b[0], b[3]]) for (const y of [b[1], b[4]]) for (const z of [b[2], b[5]]) out.push([x, y, z]); return out; };
const tiltPt = ([x, y, z], f) => [x * Math.cos(f) - y * Math.sin(f), x * Math.sin(f) + y * Math.cos(f), z];

/** Where a moved sample comes to rest, in the host's own space. The sample sits by the centre of
 *  its base (its box at rest), not its origin, so a core whose origin is one end lands centred.
 *  sample: { box }. host: a container { kind: 'round', axis: [x, z], floor: y, radius, lift(r) }
 *  (lift: how far above the floor the inner wall first reaches radius r; none, a flat floor), or
 *  a surface { kind: 'flat', y, area: rect } (a tile, a towel, a balance's pan, the bench).
 *  want: [x, z] where it was aimed; occupants: footprints of what already rests there, kept 0.6 cm
 *  off on a surface so a sample does not read as tucked under its neighbour. An occupant may carry
 *  its height fifth ([x0, z0, x1, z1, h]): on a surface, the strip that deep behind one much taller
 *  than the sample is taken too, since the camera looks from +z and would not see it there.
 *  In a container it lies flat if it fits inside the inner wall with `clear` to spare, beside
 *  what is already in; longer than that, it leans against the wall at the shallowest angle that
 *  fits (standing, if even that does not), its long axis turned along x so the lean faces the
 *  camera. On a surface it lies as it is, at the free spot nearest want, inside the surface.
 *  → { pos: [x, y, z] its origin, yaw (radians about y, applied first), tilt (radians about z,
 *  raising its +x end), rect: its footprint }. */
export function land(sample, host, { want = null, occupants = [], clear = 0.12 } = {}) {
  let box = sample.box, yaw = 0;
  if (host.kind === 'round' && box[5] - box[2] > box[3] - box[0] + 1e-6) { box = yawBox(box); yaw = Math.PI / 2; }
  const fp = (b, x, z) => [x + b[0], z + b[2], x + b[3], z + b[5]];
  const cx = (box[0] + box[3]) / 2, cz = (box[2] + box[5]) / 2;
  if (host.kind !== 'round') {
    const w = want || [(host.area[0] + host.area[2]) / 2, (host.area[1] + host.area[3]) / 2];
    const tall = (box[4] - box[1]) * 2, hid = occupants.map((q) => (q[4] > tall ? [q[0], q[1] - q[4], q[2], q[3]] : q));   // behind a tall neighbour, from the camera at +z, is out of sight
    const ok = (x, z) => { const r = fp(box, x, z); return inside(r, host.area) && !hid.some((q) => hit(r, q, 0.6)); };
    let o = [w[0] - cx, w[1] - cz];
    if (!ok(...o)) {
      found: for (let r = 0.4; r < 40; r += 0.4) {
        const n = Math.max(8, Math.round(r * 2 * Math.PI / 0.4));
        for (let k = 0; k < n; k++) {
          const a = (k / n) * Math.PI * 2, x = o[0] + r * Math.cos(a), z = o[1] - r * Math.sin(a);
          if (ok(x, z)) { o = [x, z]; break found; }
        }
      }
    }
    return { pos: [o[0], host.y - box[1], o[1]], yaw, tilt: 0, rect: fp(box, ...o) };
  }
  const R = host.radius - clear, [ax, az] = host.axis, lift = host.lift || (() => 0);
  const L = box[3] - box[0], H = box[4] - box[1], W = box[5] - box[2];
  const within = (r) => corners([r[0], 0, r[1], r[2], 0, r[3]]).every(([x, , z]) => Math.hypot(x - ax, z - az) <= R + 1e-9);
  const seat = (f, x, z) => {   // origin y so no corner sinks below the floor or into a curved bottom
    const pts = corners(box).map((c) => tiltPt(c, f));
    const y = Math.max(...pts.map(([px, py, pz]) => host.floor + lift(Math.hypot(px + x - ax, pz + z - az)) - py));
    const xs = pts.map((p) => p[0] + x), zs = pts.map((p) => p[2] + z);
    return { pos: [x, y, z], yaw, tilt: f, rect: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] };
  };
  if (want) {   // a vessel stood in a bath goes where it was aimed, if there is room
    const x = want[0] - cx, z = want[1] - cz, r = fp(box, x, z);
    if (within(r) && !occupants.some((q) => hit(r, q, 0.05))) return seat(0, x, z);
  }
  // flat, at the centre, else beside what is in already, stepping across the long axis
  const step = W + 0.15;
  for (let k = 0; k < 9; k++) {
    const dz = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * step;
    const x = ax - cx, z = az + dz - cz, r = fp(box, x, z);
    if (within(r) && !occupants.some((q) => hit(r, q, 0.05))) return seat(0, x, z);
  }
  // leaning: the shallowest angle from flat whose span across the tube fits, its middle on the axis
  let f = Math.PI / 2;
  for (let a = 0; a <= 90; a += 0.5) { const t = (a * Math.PI) / 180; if (L * Math.cos(t) + H * Math.sin(t) <= 2 * R) { f = t; break; } }
  if (occupants.length % 2) f = -f;   // a second sample leans the other way
  const mid = tiltPt([cx, (box[1] + box[4]) / 2, cz], f);
  return seat(f, ax - mid[0], az - mid[2]);
}
