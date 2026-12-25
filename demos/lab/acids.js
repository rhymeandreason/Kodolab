/* Acid-base chemistry as arithmetic: weak acids by pKa, and the pH that balances charge. No
 * substances and no THREE here; substances.js holds what each reagent carries (`ions`) and reads a
 * container's pH from it (pHOf).
 *
 *   SYSTEMS.acetate                    { pK: [...], z0 }: a weak acid's pKas and its charge fully protonated
 *   chargeOf(sys, pH) · co2Share(pH)   mean charge per molecule; the share of a carbonate pool that is CO2
 *   solvePH(ions)                      the pH of { sid, acetate, carbonate, ... } in mol/L
 *   sidFor(ions, pH)                   the strong ions that bring weak acids to a stated pH
 *   neutralised(ions, pH)              mol/L of strong base that takes ions to pH
 *   ventedAt(ions, sat)                { pH, carbonate }: with dissolved CO2 held at sat mol/L
 *   PH_COLORS                          universal indicator, a hex per pH 0..14
 *
 * MODEL. A solution is electrically neutral: strong ions (sid, the mol/L of Na+ and other strong
 * cations less Cl- and other strong anions), H+, OH- and each weak acid's charged forms sum to zero.
 * Every term rises or falls steadily with pH, so one pH balances it, found by bisection. Mixing adds
 * mol of each, which volume averages of pH cannot do: this gives buffers, titrations and neutralisation
 * with no rule for any of them. Ideal: concentrations stand for activities, at 25 °C, so a strong
 * solution reads up to about 0.2 off a real meter. pKas: CRC Handbook. */

export const PKW = 14;
export const SYSTEMS = {
  acetate: { pK: [4.76], z0: 0 },
  citrate: { pK: [3.13, 4.76, 6.4], z0: 0 },
  phosphate: { pK: [2.15, 7.2, 12.35], z0: 0 },
  carbonate: { pK: [6.35, 10.33], z0: 0 },   // the first is CO2 + H2O and H2CO3 together
  borate: { pK: [9.24], z0: 0 },
  ammonium: { pK: [9.25], z0: 1 },
};
/* 'pair4.5': a declared liquid's buffer, one conjugate pair with its pKa at the pH the liquid states. */
const pairs = new Map();
const systemOf = (key) => {
  if (SYSTEMS[key]) return SYSTEMS[key];
  if (!pairs.has(key)) { const pK = parseFloat(key.slice(4)); if (!key.startsWith('pair') || !Number.isFinite(pK)) throw new Error(`acids: no system '${key}'`); pairs.set(key, { pK: [pK], z0: 0 }); }
  return pairs.get(key);
};

/** Mean charge of one molecule of the system at pH. */
export function chargeOf(key, pH) {
  const { pK, z0 } = systemOf(key);
  let p = 1, sum = 1, lost = 0;
  pK.forEach((k, i) => { p *= 10 ** (pH - k); sum += p; lost += (i + 1) * p; });
  return z0 - lost / sum;
}
/** Share of a carbonate pool that is dissolved CO2 at pH. */
export const co2Share = (pH) => { const [a, b] = SYSTEMS.carbonate.pK; return 1 / (1 + 10 ** (pH - a) + 10 ** (2 * pH - a - b)); };
const water = (pH) => 10 ** -pH - 10 ** (pH - PKW);   // [H+] - [OH-]
const weak = (ions, pH) => { let z = 0; for (const [k, C] of Object.entries(ions)) if (k !== 'sid' && C > 0) z += C * chargeOf(k, pH); return z; };

/** The pH at which f, falling with pH, crosses zero. */
function root(f) {
  let lo = -1, hi = 15;
  for (let i = 0; i < 44; i++) { const m = (lo + hi) / 2; if (f(m) > 0) lo = m; else hi = m; }
  return (lo + hi) / 2;
}
export const solvePH = (ions) => root((pH) => (ions.sid || 0) + water(pH) + weak(ions, pH));
export const sidFor = (ions, pH) => -water(pH) - weak(ions, pH);
export const neutralised = (ions, pH) => sidFor(ions, pH) - (ions.sid || 0);
export function ventedAt(ions, sat) {
  const { carbonate, ...rest } = ions;
  const pool = (pH) => sat / co2Share(pH);
  const pH = root((x) => (rest.sid || 0) + water(x) + weak(rest, x) + pool(x) * chargeOf('carbonate', x));
  return { pH, carbonate: pool(pH) };
}

/** Universal indicator: hex per pH 0..14, the colours printed on a standard chart. */
export const PH_COLORS = ['#ee1c25', '#ee1c25', '#f26724', '#f8c611', '#f5ed1c', '#b5d333', '#84c341', '#4db848', '#33a94b', '#22b46b', '#0ab8b6', '#4690cd', '#3853a4', '#5a51a2', '#63459d'];
