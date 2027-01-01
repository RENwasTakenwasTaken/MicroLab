// The IRFP250N on the MOSFET kit as DC curves. Up to 3.88 V on the gate they are fitted to the
// readings of the lab's kit (VGS 3 to 4 V at VDD = 10 V, and VDD 0 to 50 V at VGS = 3.86 and 3.88 V); above that they join the typical
// curves of the datasheet (Infineon IRFP250NPbF, Fig. 1 and 3, 25 °C).

import { smooth } from '../curve.ts';
import { junction, type Elem } from '../solve.ts';

/** Drain resistor inside the kit: written 1 kΩ on the panel. The straight part of the lab's drain runs gives 1030 Ω with the ammeter's 1.5 Ω. */
export const RD = 1028.6;

/** Current the drain levels off at, before it rises with VDS, against gate voltage: [VGS (V), ID (mA)]. */
const ISAT: [number, number][] = [
  [0, 1e-9], [2, 1e-6], [2.5, 0.0006],
  [3, 0.007435], [3.1, 0.01566], [3.2, 0.03916], [3.3, 0.1334], [3.4, 0.2757], [3.5, 0.7164], [3.6, 1.85], [3.7, 4.538],
  [3.8, 9.974], [3.86, 19.61], [3.88, 24.08],
  [4.5, 1120], [5, 5700], [5.5, 15500], [6, 29000], [7, 64000], [8, 100000], [10, 130000],
];
const logIsat = smooth(ISAT.map(([v, ma]) => [v, Math.log10(ma / 1000)] as const));
/** Drain-source voltage over which the drain current levels off: about 0.05 V near threshold, volts once it is well on. */
const KNEE = smooth([[3.88, 0.0495], [4.21, 0.2], [4.5, 1], [6, 2.4], [10, 9]]);
/** In saturation the current still rises with VDS: by LAMBDA for each volt, and because the chip warms itself
 * (without a heat sink): HEAT is the rise for each watt as an exponent, which stops growing at HEAT_MAX. */
const LAMBDA = 0.0278, HEAT = 0.4872, HEAT_MAX = 1.2;

/** Drain current (A) for a gate-source and a drain-source voltage, VDS at least 0. */
export function drainCurrent(vgs: number, vds: number) {
  const i = 10 ** logIsat(vgs);
  return i * (1 - Math.exp(-vds / KNEE(vgs))) * (1 + LAMBDA * vds) * Math.exp(HEAT_MAX * Math.tanh((HEAT * i * vds) / HEAT_MAX));
}
/** What the drain current levels off at with this gate voltage. */
export const saturation = (vgs: number) => 10 ** logIsat(vgs);

/** Drain to source at a given gate-source voltage. With the drain negative, source and drain change places. */
export function channel(d: number, s: number, vgs: number): Elem {
  const i = (v: number) => (v >= 0 ? drainCurrent(vgs, v) : -drainCurrent(vgs - v, -v)) + v * 1e-9, h = 1e-6;
  return { a: d, b: s, i, g: (v) => Math.max(0, (i(v + h) - i(v - h)) / (2 * h)) };
}
/** The body diode, from source to drain: it conducts when the supply is connected the wrong way round. */
export const bodyDiode = (s: number, d: number): Elem => junction(s, d, 0.55, 0.01, 0.04, 30);

/** Threshold voltage as the datasheet defines it: the gate voltage for a drain current of 250 µA. */
export const I_VT = 250e-6;
/** What leaks through the gate (ohm): with its lead out the gate falls back to the source. */
export const GATE_LEAK = 1e9;
/** Largest gate-source voltage the gate oxide stands (datasheet: ±20 V). */
export const VGS_MAX = 20;
