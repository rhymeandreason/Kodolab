#!/usr/bin/env node
/* check-lab-page.js: api/_lab-builder.js on every lab/gen fixture, with no browser.
 *   toPage → fromPage gives back { title, spec, text } exactly, framed or not, and isLab knows the page;
 *   check() reports what `tools/check-lab-spec.js <name>` prints, line for line.
 *
 *   node tools/check-lab-page.js      exit 1 on any failure */
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const assert = require('assert');
const labs = require('../../api/_lab-builder.js');

const DEMOS = path.join(__dirname, '..'), GEN = path.join(DEMOS, 'lab', 'gen');
const fixtures = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!e.isDirectory()) continue;
    const d = path.join(dir, e.name);
    if (fs.existsSync(path.join(d, 'spec.json'))) fixtures.push(path.relative(GEN, d));
    else walk(d);
  }
})(GEN);

let fails = 0;
(async () => {
  for (const name of fixtures) {
    const read = (f) => JSON.parse(fs.readFileSync(path.join(GEN, name, f), 'utf8'));
    const spec = read('spec.json'), text = read('text.json'), lab = { title: text.title || name, spec, text };
    try {
      const html = labs.toPage(lab);
      assert.ok(labs.isLab(html), 'isLab');
      assert.deepStrictEqual(labs.fromPage(html), lab);
      // as stored and framed: a history comment after the doctype, apps-client.js's <base> in the head
      const framed = html.replace('<!doctype html>', '<!doctype html>\n<!-- requests:\n  1. a lab\n-->').replace('<head>', '<head>\n<base href="http://x/demos/build/">');
      assert.deepStrictEqual(labs.fromPage(framed), lab);
      const cli = spawnSync('node', [path.join(__dirname, 'check-lab-spec.js'), name], { cwd: DEMOS, encoding: 'utf8' }).stdout.split('\n').filter((l) => /^(ERROR|warn )/.test(l));
      assert.deepStrictEqual((await labs.check(spec, text)).map(labs.fmt), cli);
      console.log(`ok   ${name}  ${cli.length} problems`);
    } catch (e) {
      fails++;
      console.log(`FAIL ${name}: ${e.message.split('\n')[0]}`);
    }
  }
  console.log(`${fixtures.length} fixtures, ${fails} failures`);
  process.exit(fails ? 1 : 0);
})();
