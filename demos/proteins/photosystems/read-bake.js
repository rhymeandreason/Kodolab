/* Reading a photosystems bake (tools/prep.js's output): chains in OPM's membrane frame, and the
 * cofactors as bonded molecules. No THREE and no DOM, so check-read-bake.js runs it in node.
 *
 *   const { b, c } = await loadBake('5XNL');            // c is null with { cofactors: false }
 *   const toW = membraneFrame(b, { centre: [x, y], theta, make: (x, y, z) => new THREE.Vector3(x, y, z) });
 *   const ids = lhciiTrimer(b);                          // three chain ids
 *   const mols = cofactorMolecules(c, b);                // [{ atoms, cls, owner, centroid, kind, nO, nC, formyl }]
 *
 * The world frame puts the stroma up (+y). OPM's membrane normal is z, the bilayer middle is
 * meta.membrane.mid and the lumen face meta.lumen; (x, y, z) → (x, up·(z − mid), −up·y) is a
 * rotation, never a mirror, so handedness survives.
 *
 * A pigment's kind is read from its atoms, since the cofactor bake carries a class per atom but no
 * residue name. Chlorophyll b is told from a by its formyl group: a terminal O on a carbon with one
 * other heavy neighbour (Chl a has five O and no such group, Chl b six). A carotenoid with no O is
 * a carotene, with any a xanthophyll; nO tells lutein (two) from neoxanthin and violaxanthin (four).
 * `whole` is false where the deposited phytol or polyene tail is cut short. */

const DATA = (id) => new URL(`./data/photosystems-${id}.json`, import.meta.url);
const COF = (id) => new URL(`./data/photosystems-${id}-cofactors.json`, import.meta.url);

/* Å between the centroids of two subunits of one LHCII trimer (5XNL: ~34). */
export const TRIMER = 38;

const getJSON = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status} for ${u}`); return r.json(); });

export function loadBake(id, { chains = true, cofactors = true } = {}) {
  return Promise.all([chains ? getJSON(DATA(id)) : null, cofactors ? getJSON(COF(id)) : null])
    .then(([b, c]) => ({ b, c }));
}

export function chainCentroid(b, id) {
  const CA = b.chains[id].CA, m = [0, 0, 0];
  for (const p of CA) { m[0] += p[0]; m[1] += p[1]; m[2] += p[2]; }
  return m.map((x) => x / CA.length);
}

const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);

/* OPM coordinates → world, stroma up, centred on centre (OPM x, y) and turned theta about the normal. */
export function membraneFrame(b, { centre = [0, 0], theta = 0, make = (x, y, z) => [x, y, z] } = {}) {
  const { mid } = b.meta.membrane, up = b.meta.lumen === '+z' ? -1 : 1;
  const cs = Math.cos(theta), sn = Math.sin(theta), [cx, cy] = centre;
  return (x, y, z) => {
    const X = x - cx, Yw = up * (z - mid), Z = -up * (y - cy);
    return make(X * cs + Z * sn, Yw, -X * sn + Z * cs);
  };
}

/* The first three antenna chains of one name whose centroids sit within gap Å of each other.
   The minor antennas (CP29, CP26, CP24) are monomers and never form one. */
export function lhciiTrimer(b, { gap = TRIMER, among = null } = {}) {
  const ant = b.meta.chains
    .filter((x) => x.role === 'antenna' && (!among || among.includes(x.chain)))
    .map((x) => ({ id: x.chain, name: x.name, c: chainCentroid(b, x.chain) }));
  for (const x of ant) {
    const nb = ant.filter((y) => y !== x && y.name === x.name && dist(x.c, y.c) < gap);
    if (nb.length === 2 && dist(nb[0].c, nb[1].c) < gap) return [x.id, nb[0].id, nb[1].id];
  }
  return null;
}

/* Every bonded component of the cofactor bake. With b, each gets the chain whose Cα is nearest its
   centroid as owner. nbrs is the bond list per atom, for callers that walk a molecule's bonds. */
export function cofactorMolecules(c, b = null) {
  const n = c.el.length, par = new Int32Array(n).map((_, i) => i);
  const find = (i) => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; };
  const nbrs = Array.from({ length: n }, () => []);
  for (let k = 0; k < c.bonds.length; k += 2) {
    const i = c.bonds[k], j = c.bonds[k + 1];
    nbrs[i].push(j); nbrs[j].push(i);
    const a = find(i), d = find(j);
    if (a !== d) par[a] = d;
  }
  const comps = new Map();
  for (let i = 0; i < n; i++) { const r = find(i); if (!comps.has(r)) comps.set(r, []); comps.get(r).push(i); }

  const allCA = [];
  if (b) for (const id of b.order) for (const p of b.chains[id].CA) allCA.push({ id, p });
  const heavy = (i) => nbrs[i].filter((j) => c.el[j] !== 'H');

  const mols = [];
  for (const atoms of comps.values()) {
    const cls = c.classes[c.cls[atoms[0]]];
    const centroid = [0, 1, 2].map((k) => atoms.reduce((s, i) => s + c.xyz[3 * i + k], 0) / atoms.length);
    let owner = null;
    if (b) {
      let bd = Infinity;
      for (const { id, p } of allCA) { const d = (p[0] - centroid[0]) ** 2 + (p[1] - centroid[1]) ** 2 + (p[2] - centroid[2]) ** 2; if (d < bd) { bd = d; owner = id; } }
    }
    const count = (e) => atoms.reduce((s, i) => s + (c.el[i] === e), 0);
    const nO = count('O'), nC = count('C');
    let kind = null, formyl = null, whole = true;
    if (cls === 'chlorophyll') {
      const f = atoms.find((i) => c.el[i] === 'O' && heavy(i).length === 1 && c.el[heavy(i)[0]] === 'C' && heavy(heavy(i)[0]).length === 2);
      formyl = f == null ? null : f;
      kind = formyl != null ? 'chlB' : 'chlA';
      whole = nC === 55;
    } else if (cls === 'carotenoid') {
      kind = nO === 0 ? 'carotene' : 'xanthophyll';
      whole = nC === 40;
    }
    mols.push({ atoms, cls, owner, centroid, kind, formyl, nO, nC, whole });
  }
  return { mols, nbrs };
}

/* Bonds inside one molecule, as pairs of its own atom indices (positions in mol.atoms). */
export function localBonds(mol, nbrs) {
  const loc = new Map(mol.atoms.map((g, k) => [g, k])), out = [];
  for (const [g, k] of loc) for (const j of nbrs[g]) if (j > g && loc.has(j)) out.push([k, loc.get(j)]);
  return out;
}
