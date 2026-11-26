/* What read-bake.js reads out of 5XNL, checked against the bake's own residue counts and against
 * LHCII's known pigment set. Run: node proteins/photosystems/check-read-bake.mjs */
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('./read-bake.js', import.meta.url), 'utf8');
const M = await import('data:text/javascript,' + encodeURIComponent(src));
const json = (f) => JSON.parse(readFileSync(new URL(`./data/${f}`, import.meta.url), 'utf8'));
let bad = 0;
const ok = (c, msg) => { if (!c) { bad++; console.error('FAIL', msg); } };

const b = json('photosystems-5XNL.json'), c = json('photosystems-5XNL-cofactors.json');
const { mols } = M.cofactorMolecules(c, b);
const n = (pred) => mols.filter(pred).length;

/* the formyl rule against the residue names it replaces: CLA is Chl a, CHL Chl b */
const R = c.molecules;
ok(n((m) => m.kind === 'chlA') === R.CLA, `Chl a by formyl rule ${n((m) => m.kind === 'chlA')}, bake has ${R.CLA} CLA`);
ok(n((m) => m.kind === 'chlB') === R.CHL, `Chl b by formyl rule ${n((m) => m.kind === 'chlB')}, bake has ${R.CHL} CHL`);
ok(n((m) => m.kind === 'carotene') === R.BCR, `carotenes ${n((m) => m.kind === 'carotene')}, bake has ${R.BCR} BCR`);
ok(n((m) => m.kind === 'xanthophyll' && m.nO === 2) === R.LUT, `two-O xanthophylls ${n((m) => m.kind === 'xanthophyll' && m.nO === 2)}, bake has ${R.LUT} LUT`);
/* 5XNL deposits some chlorophylls cut short (two Chl b stop at C33, 4 O), so only whole ones must have every O */
ok(mols.every((m) => m.kind !== 'chlA' || !m.whole || m.nO === 5), 'every whole Chl a has five O');
ok(mols.every((m) => m.kind !== 'chlB' || !m.whole || m.nO === 6), 'every whole Chl b has six O');

/* the trimer: three of one name, each with LHCII's 8 Chl a, 6 Chl b, 2 lutein (Liu et al. 2004) */
const ids = M.lhciiTrimer(b);
ok(ids && ids.length === 3, 'an LHCII trimer among the antenna chains');
if (ids) {
  const name = (id) => b.meta.chains.find((x) => x.chain === id).name;
  ok(ids.every((id) => name(id) === name(ids[0])), 'trimer subunits share a name');
  for (const id of ids) {
    const per = (k, o) => n((m) => m.owner === id && m.kind === k && (o == null || m.nO === o));
    ok(per('chlA') === 8 && per('chlB') === 6 && per('xanthophyll', 2) === 2,
      `LHCII ${id}: ${per('chlA')} Chl a, ${per('chlB')} Chl b, ${per('xanthophyll', 2)} lutein (want 8, 6, 2)`);
  }
}

/* the frame is a rotation: right-handed basis in, right-handed out */
const f = M.membraneFrame(b, { centre: [3, -4], theta: 1.1 });
const o = f(0, 0, 0), d = (p) => f(...p).map((v, i) => v - o[i]);
const [X, Y, Z] = [d([1, 0, 0]), d([0, 1, 0]), d([0, 0, 1])];
const det = X[0] * (Y[1] * Z[2] - Y[2] * Z[1]) - X[1] * (Y[0] * Z[2] - Y[2] * Z[0]) + X[2] * (Y[0] * Z[1] - Y[1] * Z[0]);
ok(Math.abs(det - 1) < 1e-9, `membraneFrame determinant ${det.toFixed(6)}, want +1`);
ok(Math.abs(f(0, 0, b.meta.membrane.mid)[1]) < 1e-9, 'the bilayer middle lands on y = 0');

/* dpip's oxygen-evolving cluster */
ok(mols.some((m) => m.cls === 'metal' && ['Mn', 'Ca', 'O'].every((e, i) => m.atoms.filter((a) => c.el[a] === e).length === [4, 1, 5][i])), 'a Mn4CaO5 component');

console.log(bad ? `${bad} failed` : 'read-bake: ok');
process.exit(bad ? 1 : 0);
