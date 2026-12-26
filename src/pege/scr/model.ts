// The parts of the SCR experiment as DC curves, fitted to readings taken on the lab's kit:
// it fires at about 30 V for Ig = 3.57 mA, breaks over at 28 V for 3.59 to 3.60 mA, 17 V for 3.61 to
// 3.62 mA and 11 V for 3.63 mA, drops 0.684 V when it conducts, latches at 8.05 mA and holds to 7.90 mA.

import { junction, resistor, type Elem } from '../solve.ts';

/** Latching and holding current of the SCR (A). */
export const I_L = 8.05e-3, I_H = 7.9e-3;

/** Forward breakover voltage against gate current: [mA, V]. Measured from 3.57 to 3.63 mA; the rest carries the curve on. */
const VBO_CURVE: [number, number][] = [[0, 200], [2.5, 90], [3.3, 46], [3.5, 33.8], [3.57, 29.8], [3.595, 28], [3.615, 17], [3.63, 11], [3.655, 1], [3.75, 0.75], [4.1, 0.62]];
/** Slope at each point of a smooth curve that never turns back on itself (Fritsch-Carlson). */
const SLOPES = VBO_CURVE.map((p, k, c) => {
  if (!k || k === c.length - 1) { const [a, b] = k ? [c[k - 1], p] : [p, c[1]]; return (b[1] - a[1]) / (b[0] - a[0]); }
  const h0 = p[0] - c[k - 1][0], h1 = c[k + 1][0] - p[0], d0 = (p[1] - c[k - 1][1]) / h0, d1 = (c[k + 1][1] - p[1]) / h1;
  return (3 * (h0 + h1)) / ((2 * h1 + h0) / d0 + (h1 + 2 * h0) / d1);
});
/** Anode voltage at which the SCR breaks over with this gate current (A). */
export function breakover(ig: number): number {
  const m = ig * 1000, c = VBO_CURVE;
  if (m <= 0) return c[0][1];
  for (let k = 1; k < c.length; k++) if (m <= c[k][0]) {
    const [x0, y0] = c[k - 1], [x1, y1] = c[k], h = x1 - x0, t = (m - x0) / h, u = 1 - t;
    return u * u * (1 + 2 * t) * y0 + t * t * (3 - 2 * t) * y1 + h * t * u * (u * SLOPES[k - 1] - t * SLOPES[k]);
  }
  return c[c.length - 1][1];
}

/** How far a gate current (A) helps a conducting SCR to stay on: 0 not at all, 1 it needs no anode current of its own. */
export const gateHelp = (ig: number) => Math.min(1, Math.max(0, (ig * 1000 - 1.5) / (3.57 - 1.5)));

/** Gate resistance Rg: a fixed part and the 10-turn pot on the panel (0 = fully anticlockwise = most
 * resistance). Fully clockwise the lab read 4.85 mA with Vg at 7.1 V, which gives the fixed part. */
export const RG_FIXED = 1309, RG_POT = 5000, RG_TURNS = 10;
export const rg = (k: number) => RG_FIXED + RG_POT * (1 - k);

/**
 * The lamp, fitted to the lab's readings: 19.7 mA with 31.0 V on the supply's display and 7.8 mA with 7.6 V.
 * Its filament has `cold` ohms up to about `warm` volts, then its resistance grows as v^EXP. Carried on to
 * 230 V this is a 15 W mains bulb. `full`: the power (W) it takes at the supply's maximum, a dim glow.
 */
export const LAMP = { cold: 639.6, warm: 3.423, full: 0.594 };
const EXP = 0.4, warm = LAMP.warm;
export function lamp(a: number, b: number): Elem {
  const s = (v: number) => 1 + (v / warm) ** 2;
  return { a, b, i: (v) => (v / LAMP.cold) * s(v) ** (-EXP / 2), g: (v) => (s(v) ** (-EXP / 2 - 1) * (s(v) - EXP * (v / warm) ** 2)) / LAMP.cold };
}

/** Anode to cathode: a junction while it conducts, otherwise a few microamperes of leakage. */
export const anode = (a: number, k: number, on: boolean): Elem => (on ? junction(a, k, 0.684, 0.018, 0.03, 20) : resistor(a, k, 6e6));
/** Gate to cathode. */
export const gate = (g: number, k: number): Elem => junction(g, k, 0.7, 3.16e-3, 0.045, 1);

/** Meter inputs (ohm): volts, and the shunts of the current positions. */
export const METER_R = { V: 10e6, UA: 100, MA: 1.5, A: 0.01 };
