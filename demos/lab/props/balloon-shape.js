/* A latex balloon's shape from the mL of gas in it, with no THREE and no imports, so lab/check-lab.mjs
 * and lab/gen/replay.js read the same width the bench draws and a ruler measures.
 *
 *   shapeOf(12, 230)   → { r, L, fill, width }   size 12 (inches), 230 mL: body radius at its widest,
 *                        body length, how full its unstretched skin is (0..1), and the cm across it
 *   profileAt(v, r, neck)   the body's radius a share v (0 neck .. 1 crown) of the way up
 *   volumeOf(size, r)       mL a round body of radius r holds: what shapeOf inverts
 *
 * Gas first rounds out the limp skin (fill 0 to 1) and only then stretches it. A limp body is drawn
 * gathered into four folds whose perimeter is the round skin's, so its width starts at pi/4 of the
 * unstretched diameter and never falls as gas comes in. The pressure of the stretched latex, a few
 * percent of an atmosphere, is left out: the balloon holds the gas at room pressure. */

/** By nominal inflated size in inches: r0 and L0 the unstretched body's radius and length, neck its
 *  neck's radius, max the largest radius it is blown to, grip the
 *  widest mouth (outer radius) the neck goes over (cm); g the mass of the latex. */
export const BALLOONS = {
  9: { r0: 1.6, L0: 6.2, neck: 0.65, max: 11.4, grip: 1.8, g: 2 },
  12: { r0: 1.9, L0: 7.5, neck: 0.75, max: 15.2, grip: 2, g: 3 },
};
export const WIDEST = 0.6;   // share of the body's length its widest ring is at

const clamp = (x) => Math.min(1, Math.max(0, x));
const lerp = (a, b, k) => a + (b - a) * k;

export function profileAt(v, r, neck) {
  if (v < WIDEST) return neck + (r - neck) * Math.sin((Math.PI / 2) * (v / WIDEST)) ** 1.15;
  const q = (v - WIDEST) / (1 - WIDEST);
  return r * Math.sqrt(Math.max(0, 1 - q * q));
}
const lengthOf = (B, r) => B.L0 + (r - B.r0) * 1.9;
export function volumeOf(size, r) {
  const B = BALLOONS[size], L = lengthOf(B, r), N = 200;
  let sum = 0;
  for (let i = 0; i < N; i++) sum += profileAt((i + 0.5) / N, r, B.neck) ** 2;
  return (Math.PI * sum * L) / N;
}
export function shapeOf(size, mL) {
  const B = BALLOONS[size], V0 = volumeOf(size, B.r0), gas = Math.max(0, mL || 0);
  const fill = clamp(gas / V0);
  let r = B.r0;
  if (gas > V0) {
    let lo = B.r0, hi = B.max;
    for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (volumeOf(size, m) < gas) lo = m; else hi = m; }
    r = (lo + hi) / 2;
  }
  const half = r * lerp(Math.PI / 4, 1, fill);
  return { r, L: lengthOf(B, r), fill, half, width: 2 * half };
}
