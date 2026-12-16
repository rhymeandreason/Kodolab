/* The data panel's graph (spec `graph`): Graph (graph/graph.js, on Observable Plot) loaded only for
 * a lab that has one, its rows read from the table at t, so it fills as records land and un-fills
 * on a scrub back. No THREE, so lab/check-lab.mjs asserts graphRows.
 *
 *   loadGraph()              → Promise: graph.css, then d3, Plot and graph.js as classic scripts in order
 *   graphRows(D, graph, dp)  → [{ x, y, color column ids: value }]: the table's rows (B.table(t)) with
 *                              both x and y filled (x a number, or a group's name), each value rounded as the table shows it, dp(column, v)
 *   GRAPH_FILES              kit/app.js's USES.Graph, which check-lab.mjs holds this list to
 *
 * Labs are ES modules and Graph is a classic global, so this loads it by script tag; it becomes an
 * import when components move to modules (docs/Architecture.md §7). */
export const GRAPH_FILES = [
  'https://cdn.jsdelivr.net/npm/d3@7/dist/d3.min.js',
  'https://cdn.jsdelivr.net/npm/@observablehq/plot@0.6.16/dist/plot.umd.min.js',
  'graph/graph.js',
];
export const GRAPH_CSS = 'graph/graph.css';

let loading = null;
export function loadGraph() {
  if (typeof Graph !== 'undefined') return Promise.resolve();
  const base = new URL('../', import.meta.url);
  return (loading ??= (async () => {
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = new URL(GRAPH_CSS, base).href;
    document.head.append(css);
    for (const f of GRAPH_FILES) {
      await new Promise((res, rej) => {
        const s = document.createElement('script');
        s.src = new URL(f, base).href;
        s.onload = res;
        s.onerror = () => rej(new Error(`datagraph: ${f} did not load`));
        document.head.append(s);
      });
    }
  })());
}

const round = (v, dp) => Math.round(v * 10 ** dp) / 10 ** dp;

export function graphRows(D, g, dp = () => 6) {
  const fields = [g.x, g.y, g.color].filter(Boolean);
  return D.rows
    .filter((r) => (Number.isFinite(D.cells[r]?.[g.x]) || (typeof D.cells[r]?.[g.x] === 'string' && D.cells[r][g.x])) && Number.isFinite(D.cells[r]?.[g.y]))
    .map((r) => Object.fromEntries(fields.map((f) => [f, Number.isFinite(D.cells[r][f]) ? round(D.cells[r][f], dp(f, D.cells[r][f])) : D.cells[r][f]])));
}
