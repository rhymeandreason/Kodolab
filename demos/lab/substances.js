/* What can be in a container. A container's `contents` is { substance: amount }, mL for liquids
 * and solids, µg for solutes, and its look follows from them: liquids of one blend group mix into
 * one layer, groups stack by density, tinted liquids colour their layer, solids with a `look` are
 * drawn as particles (props/particles.js). No THREE here, so node checkers load it.
 *
 *   SUBSTANCES.juice                          { phase, color, tint, opacity, density, blend, filterable, has }
 *   liquidML(contents)                        mL of liquid: what a level shows
 *   layers(contents)                          [{ blend, mL, subs, density }], bottom up
 *   layerColor(subs, { clear, depth })        a raw hex (linear) for liquid.setColor
 *   has(contents, 'salt')                     a property any substance present carries
 *
 * Fields
 *   phase       'liquid' | 'solid' (suspended pieces) | 'solute' (dissolved, rides with its liquid)
 *   color       '#hex' as picked, or a number already raw (linear), as spec.js reads colours
 *   tint        how strongly it colours a mix (Beer-Lambert absorbance per unit depth); 0 or
 *               absent: clear, it dilutes and shows the vessel's own clear colour
 *   opacity     the layer's opacity where this is the most tinted thing in it (0.5)
 *   density     g/mL: what stacks under what
 *   blend       liquids that mix into one layer share a blend group
 *   filterable  passes a paper filter (liquids and solutes do; solids do not)
 *   has         properties a rule reads: 'detergent', 'salt', 'electron-transport'
 *   look        a particle preset (props/particles.js PRESETS) for a solid
 *   dna, lyses  µg of DNA a mL of it holds, and what it becomes once lysis has released it */

export const SUBSTANCES = {
  water: { name: 'water', phase: 'liquid', color: 0xcfe3f5, density: 1.0, blend: 'aqueous', filterable: true },
  // dish soap and table salt in water: the soap dissolves membranes, the salt's Na⁺ shields DNA's phosphates
  buffer: { name: 'extraction buffer', phase: 'liquid', color: 0xbfe2f5, density: 1.03, blend: 'aqueous', filterable: true, has: ['detergent', 'salt'] },
  juice: { name: 'strawberry juice', phase: 'liquid', color: '#c8284a', tint: 1, opacity: 0.9, density: 1.04, blend: 'aqueous', filterable: true },
  // dna: µg per mL, an order of magnitude for the ledger, not a measured yield
  pulp: { name: 'strawberry pulp', phase: 'solid', color: '#c9304d', density: 1.05, filterable: false, look: 'pulp', dna: 30, lyses: 'debris' },
  debris: { name: 'lysed pulp', phase: 'solid', color: '#c9304d', density: 1.05, filterable: false, look: 'pulp' },
  /* Isopropanol is miscible with water. Poured gently down the side of the tube, cold, it floats on
     the denser salty filtrate and stays a layer for the minutes the protocol needs, because mixing
     across the boundary is slow diffusion; stirring would mix it. Its own blend group says that. */
  isopropanol: { name: 'isopropyl alcohol 91%', phase: 'liquid', color: 0xc9e3fb, opacity: 0.42, density: 0.79, blend: 'alcohol', filterable: true },
  dna: { name: 'DNA, dissolved', phase: 'solute', unit: 'µg', filterable: true },
  'dna-fibres': { name: 'DNA, precipitated', phase: 'solid', unit: 'µg', color: '#eef0f8', density: 1.7, filterable: false },

  /* DPIP (2,6-dichlorophenolindophenol) is blue oxidized, absorbing near 600 nm, and colourless
     once reduced; rules.js's dpip reduces it with electrons from lit chloroplasts. The two forms are
     the same solution, so they share a blend group and a density. */
  dpip: { name: 'DPIP solution', phase: 'liquid', color: '#2c4fc4', tint: 1, opacity: 0.85, density: 1.0, blend: 'aqueous', filterable: true },
  'dpip-reduced': { name: 'DPIP solution, reduced', phase: 'liquid', color: 0xd6e6f2, density: 1.0, blend: 'aqueous', filterable: true },
  /* Chloroplasts isolated from spinach, suspended in buffer. 'electron-transport' says their
     thylakoid membranes can pass electrons from water when lit. Boiling denatures the photosystems'
     proteins and turns some chlorophyll to olive pheophytin: the same suspension, no transport. */
  chloroplasts: { name: 'chloroplast suspension', phase: 'liquid', color: '#3d8a2c', tint: 0.8, opacity: 0.9, density: 1.02, blend: 'aqueous', filterable: true, has: ['electron-transport'] },
  'chloroplasts-boiled': { name: 'boiled chloroplast suspension', phase: 'liquid', color: '#6f7a34', tint: 0.8, opacity: 0.9, density: 1.02, blend: 'aqueous', filterable: true },
};

export const substance = (key) => {
  const s = SUBSTANCES[key];
  if (!s) throw new Error(`substances: no substance '${key}'`);
  return s;
};

const amounts = (contents) => Object.entries(contents || {}).filter(([, v]) => v > 1e-9);

export const liquidML = (contents) => amounts(contents).reduce((a, [k, v]) => a + (substance(k).phase === 'liquid' ? v : 0), 0);

export const has = (contents, prop) => amounts(contents).some(([k]) => (substance(k).has || []).includes(prop));

/** Liquid layers, densest first. A solute stays with the layer of its blend (aqueous, unless it says). */
export function layers(contents) {
  const by = new Map();
  for (const [k, v] of amounts(contents)) {
    const s = substance(k);
    if (s.phase !== 'liquid') continue;
    const L = by.get(s.blend) || { blend: s.blend, mL: 0, subs: {}, mass: 0 };
    L.mL += v; L.mass += v * s.density; L.subs[k] = v;
    by.set(s.blend, L);
  }
  for (const [k, v] of amounts(contents)) {
    const s = substance(k);
    if (s.phase === 'solute') { const L = by.get(s.blend || 'aqueous'); if (L) L.subs[k] = v; }
  }
  return [...by.values()].map((L) => ({ ...L, density: L.mass / L.mL })).sort((a, b) => b.density - a.density);
}

/* colour arithmetic in linear light, on 0..1 channels */
const fromSRGB = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
export function linear(color) {
  if (typeof color === 'number') return [(color >> 16) & 255, (color >> 8) & 255, color & 255].map((c) => c / 255);
  const h = color.replace('#', '');
  return [0, 2, 4].map((i) => fromSRGB(parseInt(h.slice(i, i + 2), 16) / 255));
}
export const toHex = ([r, g, b]) => [r, g, b].reduce((a, c) => (a << 8) | Math.round(Math.min(1, Math.max(0, c)) * 255), 0);

/** A layer's colour. Tinted substances absorb by Beer-Lambert: each channel transmits
 *  colour^(fraction × tint × depth), so a dye diluted into clear buffer fades toward the clear
 *  colour, and a deeper vessel reads darker. Clear ones show `clear` (the vessel's own colour for a
 *  clear liquid) or, with none, their own, mixed by volume. */
export function layerColor(subs, { clear = null, depth = 1 } = {}) {
  const liq = amounts(subs).filter(([k]) => substance(k).phase === 'liquid');
  const total = liq.reduce((a, [, v]) => a + v, 0);
  if (!total) return clear != null ? clear : toHex(linear(0xcfe3f5));
  const tinted = liq.filter(([k]) => substance(k).tint);
  if (!tinted.length) {
    if (clear != null) return clear;
    const mix = [0, 0, 0];
    for (const [k, v] of liq) linear(substance(k).color).forEach((c, i) => { mix[i] += (c * v) / total; });
    return toHex(mix);
  }
  const out = [1, 1, 1];
  for (const [k, v] of tinted) {
    const s = substance(k), e = (v / total) * s.tint * depth;
    linear(s.color).forEach((c, i) => { out[i] *= Math.max(c, 1e-4) ** e; });
  }
  return toHex(out);
}

/** The opacity a layer is drawn at: its most tinted substance's, else the most plentiful's. */
export function layerOpacity(subs) {
  const liq = amounts(subs).filter(([k]) => substance(k).phase === 'liquid');
  if (!liq.length) return 0.5;
  liq.sort((a, b) => (substance(b[0]).tint || 0) - (substance(a[0]).tint || 0) || b[1] - a[1]);
  return substance(liq[0][0]).opacity ?? 0.5;
}

/** What crosses a filter: everything filterable. */
export const passes = (key) => !!substance(key).filterable;
