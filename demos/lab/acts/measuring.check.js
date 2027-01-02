/* align, scoop, read, record and weigh: what the model is told, and the rules the bench and the
 * checker share (acts/checks.js). weigh has no bench code: lab/ledger.js expand writes it out as
 * move, play, scoop, read and pour. */
import { trips } from '../ledger.js';
import { round, MAX_TRIPS } from './shared.check.js';

/* ---------- rules ---------- */

/** What fills a table column that no record may write: 'group' (table.groups' names), 'calc' (a
 *  derived column), 'of' (a setup column, read from the bench), or null. */
export const filledBy = (col) => (col.group ? 'group' : col.calc ? 'calc' : col.of != null ? 'of' : null);
/** Whether a read shows anything: an instrument's own display, or a scale an align has laid down. */
export const readable = (p, aligned) => !!p.reads || aligned;
/** Grams an act moves, as written. */
export const isGrams = (g) => typeof g === 'number' && g > 0;

/* ---------- checks ---------- */

/** The first catalog props that have key, for a message. */
const propsWith = (C, key) => Object.entries(C.lib.props).filter(([, p]) => p[key]).map(([k]) => k).slice(0, 8).join(', ');

export const align = {
  info: { does: 'carries a ruler to a prop and lays it against it, its zero mark on the prop\'s own zero (a core\'s end face, a tube\'s floor, the liquid\'s surface) along what it measures. It stays there until moved', roles: { obj: { is: 'the ruler', needs: ['scale'] }, to: { is: 'the prop measured: one the catalog marks measures' } }, opts: { what: 'which of its measures, when it has more than one (default the first)' } },
  check(args, C, at) {
    const m = C.info(args.to)?.measures;
    if (C.P[args.to] && !m) C.err(`${at}.args.to`, `'${args.to}' (${C.P[args.to].d.prop}) offers nothing to measure; props that do: ${propsWith(C, 'measures')}`);
    else if (m && args.what != null && !m[args.what]) C.err(`${at}.args.what`, `'${args.to}' measures ${Object.keys(m).join(', ')}`);
    if (C.info(args.obj)?.caps.includes('scale')) C.aligned.add(args.obj);
  },
};

export const read = {
  info: { does: 'the camera looks close at an instrument\'s display (a balance) or at an aligned ruler\'s mark for a beat; the reading is the display\'s own value at that moment, or what the ruler shows of the measured prop\'s state (a core\'s length, a foam\'s height)', roles: { obj: { is: 'the instrument (catalog: reads), or a ruler an earlier align laid down' } }, opts: {} },
  check(args, C, at) {
    const i = C.info(args.obj), scale = !!i?.caps.includes('scale');
    if (i && !i.reads && !scale) C.err(`${at}.args.obj`, `'${args.obj}' (${C.P[args.obj].d.prop}) has no display or reading; instruments that do: ${propsWith(C, 'reads')}, or a ruler after an align`);
    else if (i && !readable(i, C.aligned.has(args.obj))) C.err(at, `read '${args.obj}': align it against something first`);
    if (i && i.caps.some((c) => c === 'tests-pH' || c === 'tests-glucose') && !C.wetted.has(args.obj)) C.err(at, i.anchors.includes('under') ? `read '${args.obj}': move a container to '${args.obj}.under' first, so its electrode is in something` : `read '${args.obj}': dip it in a container first`);
    C.lastRead = { id: args.obj, what: scale ? 'the ruler' : `'${args.obj}'`, unit: i?.reads ? i.reads.unit : scale ? 'cm' : null };
  },
};

export const record = {
  info: { does: 'writes the last reading into the lab\'s table, in the row for obj and the column given; a derived column fills itself once its inputs are in', roles: { obj: { is: 'the row: a prop id, the thing the value belongs to' } }, opts: { column: 'a column id of spec.table, not a derived one (required)' } },
  check(args, C, at) {
    const { table, cols, lastRead } = C, col = cols.get(args.column), where = `${at}.args.column`;
    const unit = typeof col?.unit === 'string' ? col.unit.trim() : '';
    if (table == null) C.err(at, 'record needs spec.table');
    else if (args.column == null) C.err(at, 'record needs column: a column id of spec.table');
    else if (!col) C.err(where, `no column '${args.column}'; columns: ${[...cols.keys()].join(', ')}`);
    else if (filledBy(col)) C.err(where, { group: `'${args.column}' holds the group names table.groups gives`, calc: `'${args.column}' is derived (calc); it fills itself`, of: `'${args.column}' is a setup column (of); it reads the bench itself` }[filledBy(col)]);
    else if (lastRead?.unit && unit && unit !== lastRead.unit) C.err(where, `column '${args.column}' is ${unit}; ${lastRead.what} reads ${lastRead.unit}: give the column unit "${lastRead.unit}"`);
    if (table && Array.isArray(table.rows) && args.obj != null && !table.rows.includes(args.obj)) C.err(`${at}.args.obj`, `'${args.obj}' is not one of table.rows`);
    if (!lastRead) C.err(at, 'record before any read: read the instrument (or the aligned ruler) first');
  },
};

/** The catalog's scoops, smallest first. */
const scoopKeys = ({ lib }) => Object.keys(lib.props).filter((k) => lib.props[k].caps.includes('scoops') && lib.props[k].capacity).sort((a, b) => lib.props[a].capacity - lib.props[b].capacity);
const balancesOf = (C) => Object.keys(C.P).filter((id) => C.info(id)?.caps.includes('weighs'));

/** What a scoop and a weigh both need: grams, and a jar of powder. → load(tool): the check that they
 *  are a few trips of that scoop. */
function powder(verb, args, C, at) {
  if (!isGrams(args.g)) C.err(at, `${verb} needs g: grams of powder`);
  const p = C.P[args.from], sub = p && (Object.keys(p.d.contents || {}).find((k) => C.substance(k)?.powder) || p.info?.powder);
  if (p && !sub) C.err(`${at}.args.from`, `'${args.from}' (${p.d.prop}) holds no powder; jars that do: ${propsWith(C, 'powder')}`);
  return (tool) => {
    const cap = C.info(tool)?.capacity, dens = sub && C.lib.substances[sub] ? C.lib.substances[sub].density || 1 : null;
    if (typeof args.g !== 'number' || !cap || !dens) return;
    const n = trips(args.g, cap * dens);
    if (n <= MAX_TRIPS) return;
    const keys = scoopKeys(C), better = keys.find((k) => trips(args.g, C.lib.props[k].capacity * dens) === 1) || keys[keys.length - 1];
    C.warn(`${at}.args.g`, `${args.g} g of ${sub} is ${n} trips of '${tool}' (${round(cap * dens)} g a heaped scoop): use a bigger scoop (${better}, ${C.lib.props[better].capacity} mL)`);
  };
}

export const scoop = {
  info: { does: 'dips a scoop into a jar of powder, lifts a heaped load, carries it level over the target, tips it in, taps and goes home (scoops in a row go from one target to the next and home once); the powder moves from the jar\'s contents to the target\'s. More grams than one heaped load (the scoop\'s mL x the powder\'s bulk density) take several trips on their own. With a balance on the bench, weigh instead', roles: { obj: { is: 'the scoop', needs: ['scoops'] }, from: { is: 'the jar of powder (catalog: powder)' }, into: { is: 'the container it goes into', needs: ['liquid'] } }, opts: { g: 'grams of powder (required): protocols give powders by mass, and a balance reads the same grams' } },
  check(args, C, at) {
    const load = powder('scoop', args, C, at);
    if (balancesOf(C).length && C.ledger.get(args.into) > 1e-6) C.warn(at, `scoops ${args.g} g straight into '${args.into}' with a balance on the bench: weigh it (verb weigh), so the balance shows the grams`);
    load(args.obj);
    if (C.P[args.into] && !C.isBox(args.into)) C.err(`${at}.args.into`, `scoop tips into a container that keeps a ledger; '${args.into}' (${C.P[args.into].d.prop}) does not: use a beaker, cup or tube`);
  },
  moves: (a) => ({ from: a.from, into: a.into, g: a.g }),
};

export const weigh = {
  info: { does: 'to add a powder by mass when a balance is on the bench, weigh it: a weigh boat onto the balance, tare, scoop the grams into the boat (as many trips as they need), read the balance, pour the boat into the target, the boat back and the balance zeroed. One click for all of it', roles: { from: { is: 'the jar of powder (catalog: powder)' }, into: { is: 'the container the powder goes into', needs: ['liquid'] } }, opts: { g: 'grams of powder (required)', obj: 'the scoop (default the one on the bench); pick a size whose heaped load is near the grams', boat: 'the weigh boat (default the one on the bench; one is added if there is none)', on: 'the balance (default the one on the bench)' } },
  check(args, C, at) {
    const load = powder('weigh', args, C, at);
    for (const [k, is, what] of [
      ['obj', (i) => i.caps.includes('scoops'), 'a scoop'],
      ['boat', (i) => i.container && i.caps.includes('pours'), 'a weigh boat (a container that pours)'],
      ['on', (i) => i.caps.includes('weighs'), 'a balance'],
    ]) {
      if (args[k] == null) continue;
      if (!C.P[args[k]]) C.err(`${at}.args.${k}`, `'${args[k]}' is not a declared prop id`);
      else if (!is(C.info(args[k]) || { caps: [] })) C.err(`${at}.args.${k}`, `'${args[k]}' (${C.P[args[k]].d.prop}) is not ${what}`);
    }
    const tool = args.obj ?? Object.keys(C.P).find((id) => C.info(id)?.caps.includes('scoops'));
    if (tool == null) C.err(at, `weigh needs a scoop on the bench: add one (${scoopKeys(C).join(', ')})`);
    if (args.on == null && !balancesOf(C).length) C.err(at, 'weigh needs a balance on the bench: add one (balance)');
    load(tool);
  },
};
