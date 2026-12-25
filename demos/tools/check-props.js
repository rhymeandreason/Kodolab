#!/usr/bin/env node
/* =====================================================================
 *  check-props.js — every prop in lab/props/catalog.js against the names
 *  verbs read (lab/README.md, "Names verbs read"): builds each one in
 *  props.html and tests what it returns, so a number where a mesh belongs
 *  (a beaker's capacity read as its cap) fails here, not in a lab.
 *
 *  Run:  node tools/check-props.js              (dev server on :8817)
 *        node tools/check-props.js --port 8819
 *        node tools/check-props.js --manifest   also print every v2 prop's
 *                                               describe() and BEHAVIOURS, as JSON
 *
 *  Needs the dev server and network access (three.js from the CDN), so an
 *  agent runs it with the Bash sandbox off. Exit 1 on any error.
 * ===================================================================== */
const { launch, openPage } = require('./shot.js');

const port = Number((process.argv.find((a, i) => process.argv[i - 1] === '--port')) || 8817);
const manifest = process.argv.includes('--manifest');

(async () => {
  const browser = await launch();
  const errors = [];
  const { page } = await openPage(browser, 'lab/props.html', { port, dpr: 0.5, log: (m) => errors.push(`page: ${m}`) });
  const out = await page.evaluate(async (manifest) => {
    const { PROPS } = await import('./props/catalog.js');
    const described = {};
    const mat = window.VIEWER.mat;
    const BANNED = ['setLid', 'setCap', 'setFluid', 'setVol', 'capOpen', 'lidOpen', 'capOn', 'capped'];
    const err = [], warn = [];
    const num = (x) => typeof x === 'number' && Number.isFinite(x);
    for (const it of PROPS) {
      let p;
      try { p = it.make(mat); } catch (e) { err.push(`${it.key}: make() threw ${e.message}`); continue; }
      if (!p || !p.group) continue;
      const E = (m) => err.push(`${it.key}: ${m}`), W = (m) => warn.push(`${it.key}: ${m}`);
      if (manifest && p.describe) described[it.key] = p.describe();
      for (const b of BANNED) if (b in p) E(`old name ${b}`);
      if ('capacity' in p && !(num(p.capacity) && p.capacity > 0)) E(`capacity is ${p.capacity}, not mL`);
      if ('cap' in p && !(p.cap && p.cap.isObject3D)) E(`cap is ${typeof p.cap}, not the cap's Object3D`);
      for (const k of ['radius', 'height']) if (k in p && !num(p[k])) E(`${k} is ${typeof p[k]}`);
      const A = p.anchors || {};
      if (A.spout && A.neck) E('both anchors.spout and anchors.neck: a prop pours from one');
      if (p.behaviours?.includes('container') && !(A.mouth && A.mouth.isVector3)) E('a container() with no anchors.mouth');
      if (p.group.userData.ring && !['flat', 'vertical'].includes(p.group.userData.ring)) E(`group.userData.ring is '${p.group.userData.ring}', not flat or vertical`);
      if (p.setOpen) {
        if (!num(p.open)) E('setOpen but no readable open');
        else {
          const o0 = p.open;
          p.setOpen(1); const a = p.open; p.setOpen(0); const b = p.open; p.setOpen(o0);
          if (Math.abs(a - 1) > 1e-6 || Math.abs(b) > 1e-6) E(`setOpen(1)/(0) read back ${a}/${b}`);
        }
      }
      if (p.setFill && 'fill' in p) {
        const f0 = p.fill; p.setFill(0.5); const f = p.fill; p.setFill(f0);
        if (!(num(f) && Math.abs(f - 0.5) < 1e-6)) E(`setFill(0.5) read back ${f}`);
      }
      if (p.setTip && p.setTip.length > 1) E('setTip takes more than on/off: a stain is setStain(color, k)');
      // the hand verbs' names (verbs.js pipette, drops, fit, label)
      if (p.setPlunger && 'max' in p && !(num(p.min) && num(p.max) && p.min < p.max && p.volume >= p.min && p.volume <= p.max)) E(`a micropipette's min/max/volume are µL, min < volume < max: ${p.min}/${p.volume}/${p.max}`);
      if ('dropML' in p && !(num(p.dropML) && p.dropML > 0 && p.dropML < 1)) E(`dropML is ${p.dropML}, not mL per drop`);
      if ('ink' in p && !(typeof p.ink === 'string' && /^#[0-9a-f]{6}$/i.test(p.ink))) E(`ink is ${p.ink}, not a '#hex'`);
      if ('sealer' in p && !(p.sealer && typeof p.sealer.kind === 'string' && typeof p.sealer.color === 'string' && num(p.sealer.opacity))) E('sealer is not { kind, color, opacity }');
      if ('stretches' in p && !(num(p.stretches?.min) && p.stretches.min < p.stretches.max && p.stretches.sleeve > 0 && p.state && 'gas' in p.state)) E('stretches is not { kind, min, max, sleeve } on a prop with a gas state (catchesGas)');
      if (p.state && 'label' in p.state && !(typeof p.state.label === 'string' && A.label && A.label.isVector3)) E('a labelled prop needs state.label text and anchors.label');
      if (p.seatY && 'number' in p && !(num(p.number) && p.seatY(0) === null)) E('a stopper\'s number is a number, and seatY(r) is null where it does not fit');
      if (p.liquid && p.liquid.levelAt) {
        if (!(p.liquid.volumeAt(p.liquid.max) > 0)) E('liquid has no wall or box: setVolume cannot work');
        if (!A.top || !A.floor) W(`a liquid container without anchors.top and anchors.floor${A.mouth || A.top ? '' : ', nor a mouth for a pour to aim at'}`);
        if (!('capacity' in p)) W('a liquid container without capacity');
      } else if (p.liquid) W('liquid is not a core/liquid.js liquid');
    }
    const behaviours = manifest ? (await import('./props/behaviours.js')).BEHAVIOURS : null;
    return { err, warn, n: PROPS.length, described, behaviours };
  }, manifest);
  if (manifest) console.log(JSON.stringify({ behaviours: out.behaviours, props: out.described }, null, 1));
  await browser.close();
  errors.push(...out.err);
  for (const w of out.warn) console.log(`warn  ${w}`);
  for (const e of errors) console.log(`ERROR ${e}`);
  console.log(`${out.n} props, ${errors.length} errors, ${out.warn.length} warnings`);
  process.exit(errors.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
