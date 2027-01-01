/* An ES module and its relative imports as data: URLs, for a checker: node reads this folder's .js
 * files as CommonJS. load('lab/rules.js') takes a path under demos/. */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const DEMOS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const inlined = new Map();
function moduleURL(file) {
  if (inlined.has(file)) return inlined.get(file);
  const src = readFileSync(file, 'utf8').replace(/(from\s+)'(\.{1,2}\/[^']+)'/g, (m, f, rel) => f + JSON.stringify(moduleURL(path.resolve(path.dirname(file), rel))));
  const url = 'data:text/javascript,' + encodeURIComponent(src);
  inlined.set(file, url);
  return url;
}
export const load = (rel) => import(moduleURL(path.join(DEMOS, rel)));
