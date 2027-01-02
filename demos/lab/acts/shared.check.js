/* Helpers the acts/*.check.js files share. No THREE. */

export const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
export const round = (x) => Math.round(x * 10) / 10;
export const round3 = (x) => Math.round(x * 1000) / 1000;
/** A number, else null: a reply may hold anything. */
export const num = (x) => (typeof x === 'number' ? x : null);
/** A prop entry's opts merged (an object, or a list of them; '@text' entries skipped). */
export const optsOf = (d) => Object.assign({}, ...[].concat((d && d.opts) || []).filter(isObj));

/** Most trips or draws one act takes before the checker asks for a bigger tool. */
export const MAX_TRIPS = 6;

/** What container id holds as the acts before leave it, mL; null when it keeps no ledger. */
export const holds = (C, id) => (id != null && C.ledger.has(id) ? C.ledger.get(id) : null);
/** mL drawn out of `from` and into `into` by a tool: an error when `from` has too little. */
export function carry({ from, into, mL }, C, at) {
  const has = holds(C, from);
  if (has != null && has + 1e-9 < mL) C.err(at, `takes ${round3(mL)} mL from '${from}', which holds ${round3(has)} mL then`);
  if (has != null) C.ledger.set(from, Math.max(0, has - mL));
  if (holds(C, into) != null) C.ledger.set(into, holds(C, into) + mL);
}

/** An error when the container in a role is closed (a stopper, a film, a balloon) by then. */
export function stoppered(role, args, C, at) {
  const id = args[role];
  if (id != null && C.closed.has(id)) C.err(`${at}.args.${role}`, `'${id}' is closed (${C.closed.get(id)}) then: fit it off first`);
}

/** A pH meter's electrode or a test strip wetted, by what act moves or dips to (ref). */
export function wets(ref, args, C, at, { dipped = false } = {}) {
  const tool = C.info(args.obj), [id, anchor] = String((typeof ref === 'string' ? ref : ref.at) || '').split('.'), host = C.info(id);
  if (host?.caps.includes('tests-pH') && host.anchors.includes('under')) {
    if (anchor === 'under') C.wetted.add(id); else C.err(`${at}.args.to`, `a container is read by '${id}' at '${id}.under'`);
  }
  if (!tool?.caps.some((c) => c === 'tests-pH' || c === 'tests-glucose')) return;
  if (!tool.anchors.includes('under')) { if (host?.container) C.wetted.add(args.obj); } else if (dipped) C.err(at, `'${args.obj}' stays where it stands: move the container to '${args.obj}.under' instead`);
}
