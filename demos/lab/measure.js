/* Measuring, with no THREE, so lab/check-lab.mjs asserts it as spec.js runs it: where a scale tool
 * lies when it is lined up with what it measures (verbs.js align), and a lab's data table (spec
 * `table`) filled from its record acts, derived columns computed, never typed.
 *
 *   alignPose(M, measure, state, api, scale)   → { pos: [x,y,z], R: 3x3 row-major }, the tool's
 *       world pose: its scale.zero on the measure's zero point, its scale.axis along the measure's
 *       axis, its printed face (scale.face) the way the measure's face looks. M: the measured prop's
 *       matrixWorld (column-major, 16); measure: one of its `measures` (props/behaviours.js)
 *   CALCS.percent(a, b) · difference · ratio      a derived column from its two `from` columns
 *   derivedDp(calc, dps, v)                       decimal places a derived value shows: a difference
 *       keeps its inputs' (the finer of dps), a percent 1, a ratio three significant figures
 *   fillTable(table, records)                     { row: { column: value } } from [{ row, column,
 *       value }] in clock order, a later record over an earlier, derived columns added
 *   groupsOf(table, cells, rows, dp)              [{ name, rows, n, mean: { col: v }, sd: { col: v } }]:
 *       spec table.groups, the rows that repeat one condition, their mean and sample SD (n - 1) for
 *       each recorded or derived column; sd only where 2 or more rows are filled
 *   GROUP                                         the pseudo column an explicit group list fills
 *   holderAt(moves, t) · amountDp(max)            a setup column (`of`): the container a row prop
 *       soaked in and when to read it, and the places its values show
 *   round(v, dp)
 *   lapseSecs(L, t)                               whole real seconds a lapse's clock reads at clock t
 *       (L: { over: [t0, t1], since, secs }): the card's clock
 *   timerReading(lapses, t)                       { secs, running }: a bench timer's screen, the card's
 *       clock of the last lapse begun by t, running across it, held after, 0 before any */

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };
const point = (M, p) => [0, 1, 2].map((i) => M[i] * p[0] + M[4 + i] * p[1] + M[8 + i] * p[2] + M[12 + i]);
const dir = (M, v) => norm([0, 1, 2].map((i) => M[i] * v[0] + M[4 + i] * v[1] + M[8 + i] * v[2]));
/** An orthonormal frame [axis, face, edge] from an axis and a face direction (made square to it). */
const frame = (axis, face) => {
  const a = norm(axis), f0 = norm(face), d = dot(f0, a), f = norm(f0.map((x, i) => x - a[i] * d));
  return [a, f, cross(a, f)];
};

export function alignPose(M, measure, state, api, scale) {
  const P = point(M, measure.at(state, api));
  const [A, F, E] = frame(dir(M, measure.axis), dir(M, measure.face));
  const [a, f, e] = frame(scale.axis, scale.face);
  // R takes the tool's frame onto the target's: R = [A F E] [a f e]^T
  const R = [0, 1, 2].map((r) => [0, 1, 2].map((c) => A[r] * a[c] + F[r] * f[c] + E[r] * e[c]));
  const z = Array.isArray(scale.zero) ? scale.zero : [scale.zero.x, scale.zero.y, scale.zero.z];
  const pos = [0, 1, 2].map((r) => P[r] - dot(R[r], z));
  return { pos, R, zero: P, axis: A };
}

export const CALCS = {
  percent: (a, b) => ((b - a) / a) * 100,
  difference: (a, b) => b - a,
  ratio: (a, b) => b / a,
};

export function derivedDp(calc, dps, v) {
  if (calc === 'difference') { const d = dps.filter(Number.isFinite); return d.length ? Math.max(...d) : 1; }
  if (calc === 'ratio') return Number.isFinite(v) && v !== 0 ? Math.max(0, 2 - Math.floor(Math.log10(Math.abs(v)))) : 2;
  return 1;
}

export const round = (v, dp) => Math.round(v * 10 ** dp) / 10 ** dp;

export function fillTable(table, records) {
  const out = {};
  for (const r of records) (out[r.row] ??= {})[r.column] = r.value;
  for (const row of Object.values(out)) {
    for (const c of table.columns || []) {
      if (!c.calc) continue;
      const [x, y] = (c.from || []).map((k) => row[k]);
      if (x != null && y != null && Number.isFinite(x) && Number.isFinite(y) && !(c.calc !== 'difference' && x === 0)) row[c.id] = CALCS[c.calc](x, y);
    }
  }
  return out;
}

export const GROUP = 'group';
/** table.groups is a column id (rows with the same value, as the table shows it, repeat one
 *  condition) or [{ name, rows }] named lists of row ids. Each value is taken as the table rounds it,
 *  so the mean is the mean of the numbers the student reads. */
export function groupsOf(table, cells, rows, dp = () => 6) {
  const G = table.groups;
  if (!G) return [];
  let groups;
  if (Array.isArray(G)) groups = G.map((g) => ({ name: g.name, rows: g.rows.filter((r) => rows.includes(r)) }));
  else {
    const by = new Map();
    for (const r of rows) {
      const v = cells[r]?.[G];
      if (!Number.isFinite(v)) continue;
      const k = round(v, dp(G, v));
      if (!by.has(k)) by.set(k, []);
      by.get(k).push(r);
    }
    groups = [...by].sort((a, b) => a[0] - b[0]).map(([k, rs]) => ({ name: k, rows: rs }));
  }
  const cols = (table.columns || []).filter((c) => c.of == null && c.id !== G);
  return groups.map((g) => {
    const mean = {}, sd = {};
    let n = 0;
    for (const c of cols) {
      const xs = g.rows.map((r) => cells[r]?.[c.id]).filter(Number.isFinite).map((v) => round(v, dp(c.id, v)));
      if (!xs.length) continue;
      n = Math.max(n, xs.length);
      const m = xs.reduce((a, b) => a + b, 0) / xs.length;
      mean[c.id] = m;
      if (xs.length > 1) sd[c.id] = Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / (xs.length - 1));
    }
    return { name: g.name, rows: g.rows, n, mean, sd };
  });
}

/** Where a setup column with in: 'holder' reads a row prop's amount: the last container it was put
 *  in by t, read at t while it is still there, else at the moment it was lifted out. moves: the
 *  prop's moves, [{ t0, t1, into }], into a container or null. null before it is put in any. */
export function holderAt(moves, t) {
  const done = moves.filter((m) => m.t1 <= t).sort((a, b) => a.t1 - b.t1);
  for (let i = done.length - 1; i >= 0; i--) {
    if (!done[i].into) continue;
    const out = moves.filter((m) => m !== done[i] && m.t0 >= done[i].t1 - 1e-9).sort((a, b) => a.t0 - b.t0)[0];
    return { box: done[i].into, at: out && out.t0 <= t ? out.t0 : t };
  }
  return null;
}
/** Decimal places a setup column shows: three significant figures of its largest value. */
export const amountDp = (max) => (max > 0 ? Math.max(0, 2 - Math.floor(Math.log10(max))) : 1);

const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const lapseSecs = (L, t) => Math.round(L.since + clamp01((t - L.over[0]) / (L.over[1] - L.over[0])) * L.secs);
export function timerReading(lapses, t) {
  let L = null;
  for (const x of lapses) if (x.over[0] <= t && (!L || x.over[0] >= L.over[0])) L = x;
  return L ? { secs: lapseSecs(L, t), running: t < L.over[1] } : { secs: 0, running: false };
}
