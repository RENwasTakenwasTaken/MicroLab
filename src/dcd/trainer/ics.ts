// The ICs in the component rack: pin names as on the chart inside the trainer's lid, and for the
// ICs modelled so far the logic itself. The number on an IC is only its label: what it does comes
// from `outputs` (or `memory`). An IC with neither can be read on the chart but stays in its drawer.

type Read = (pin: number) => 0 | 1;
/** An IC with memory (flip-flops, counters, registers): its state is one number, bit 0 first. */
export interface Memory {
  /** clock input pins */
  clocks: number[];
  /** state after the inputs went from `was` to `r`: clock edges first, then the asynchronous inputs, which win */
  next: (r: Read, was: Read, q: number) => number;
  outputs: (r: Read, q: number) => Record<number, 0 | 1>;
  /** what a clock edge found on the control inputs, for the setup guide */
  edge?: (r: Read, was: Read) => string[];
}
export interface IcDef {
  id: string;
  /** what the chart calls it */
  name: string;
  pins: 14 | 16;
  vcc: number;
  gnd: number;
  /** pin 1 first */
  pinNames: string[];
  /** experiment that first uses it (0: on the chart, but none of the practicals needs it) */
  expt: number;
  /** output pins from the input levels; read(pin) is 0 or 1 (an open TTL input reads 1) */
  outputs?: (read: Read) => Record<number, 0 | 1>;
  /** instead of `outputs`, for an IC with memory */
  memory?: Memory;
  /** pins that are outputs (for tooltips and the short-circuit check) */
  outPins: number[];
}

const QUAD = ['1A', '1B', '1Y', '2A', '2B', '2Y', 'GND', '3Y', '3A', '3B', '4Y', '4A', '4B', 'VCC'];
/** Four 2-input gates on the 7400 pin-out: inputs (1,2) (4,5) (9,10) (12,13), outputs 3, 6, 8, 11. */
const quad = (id: string, name: string, f: (a: number, b: number) => number): IcDef => ({
  id, name, pins: 14, vcc: 14, gnd: 7, pinNames: QUAD, expt: 1, outPins: [3, 6, 8, 11],
  outputs: (r) => ({ 3: bit(f(r(1), r(2))), 6: bit(f(r(4), r(5))), 8: bit(f(r(9), r(10))), 11: bit(f(r(12), r(13))) }),
});
const bit = (v: number): 0 | 1 => (v ? 1 : 0);
const chart = (id: string, name: string, expt: number, vcc: number, gnd: number, outPins: number[], pinNames: string[]): IcDef =>
  ({ id, name, pins: pinNames.length as 14 | 16, vcc, gnd, pinNames, expt, outPins });

/** Pins of the two halves of the 7476. */
const JK = [{ clk: 1, pre: 2, clr: 3, j: 4, k: 16, q: 15, nq: 14 }, { clk: 6, pre: 7, clr: 8, j: 9, k: 12, q: 11, nq: 10 }];
/** ICs that can be taken from the rack. */
export const works = (d: IcDef) => !!(d.outputs || d.memory);
/** Pins of the 7483, least significant bit first. */
export const ADDER = { a: [10, 8, 3, 1], b: [11, 7, 4, 16], s: [9, 6, 2, 15], c0: 13, c4: 14 } as const;

export const ICS: IcDef[] = [
  quad('7400', 'Quad 2-input NAND', (a, b) => 1 - (a & b)),
  {
    // the NOR package is numbered differently: each gate's output comes first
    id: '7402', name: 'Quad 2-input NOR', pins: 14, vcc: 14, gnd: 7, expt: 1, outPins: [1, 4, 10, 13],
    pinNames: ['1Y', '1A', '1B', '2Y', '2A', '2B', 'GND', '3A', '3B', '3Y', '4A', '4B', '4Y', 'VCC'],
    outputs: (r) => ({ 1: bit(1 - (r(2) | r(3))), 4: bit(1 - (r(5) | r(6))), 10: bit(1 - (r(8) | r(9))), 13: bit(1 - (r(11) | r(12))) }),
  },
  {
    id: '7404', name: 'Hex inverter (NOT)', pins: 14, vcc: 14, gnd: 7, expt: 1, outPins: [2, 4, 6, 8, 10, 12],
    pinNames: ['1A', '1Y', '2A', '2Y', '3A', '3Y', 'GND', '4Y', '4A', '5Y', '5A', '6Y', '6A', 'VCC'],
    outputs: (r) => ({ 2: bit(1 - r(1)), 4: bit(1 - r(3)), 6: bit(1 - r(5)), 8: bit(1 - r(9)), 10: bit(1 - r(11)), 12: bit(1 - r(13)) }),
  },
  quad('7408', 'Quad 2-input AND', (a, b) => a & b),
  quad('7432', 'Quad 2-input OR', (a, b) => a | b),
  quad('7486', 'Quad 2-input EX-OR', (a, b) => a ^ b),
  chart('7447', 'BCD to 7-segment decoder / driver', 0, 16, 8, [9, 10, 11, 12, 13, 14, 15], ['B', 'C', 'LT', 'BI/RBO', 'RBI', 'D', 'A', 'GND', 'e', 'd', 'c', 'b', 'a', 'g', 'f', 'VCC']),
  chart('7474', 'Dual D flip-flop', 0, 14, 7, [5, 6, 8, 9], ['1CLR', '1D', '1CLK', '1PRE', '1Q', '1Q̅', 'GND', '2Q̅', '2Q', '2PRE', '2CLK', '2D', '2CLR', 'VCC']),
  {
    ...chart('7476', 'Dual M-S J-K flip-flop', 5, 5, 13, [10, 11, 14, 15], ['1CLK', '1PRE', '1CLR', '1J', 'VCC', '2CLK', '2PRE', '2CLR', '2J', '2Q̅', '2Q', '2K', 'GND', '1Q̅', '1Q', '1K']),
    // each half takes J and K on the falling edge of its clock; PRE and CLR are active low and need no clock
    memory: {
      clocks: [1, 6],
      next: (r, was, q) => JK.reduce((n, f, i) => {
        let v = (q >> i) & 1;
        if (was(f.clk) && !r(f.clk)) v = r(f.j) ? (r(f.k) ? 1 - v : 1) : r(f.k) ? 0 : v;
        if (!r(f.pre)) v = 1; else if (!r(f.clr)) v = 0;
        return n | (v << i);
      }, 0),
      outputs: (r, q) => Object.fromEntries(JK.flatMap((f, i) => {
        const v = (q >> i) & 1, both = !r(f.pre) && !r(f.clr);
        return [[f.q, bit(both ? 1 : v)], [f.nq, bit(both ? 1 : 1 - v)]];
      })),
      edge: (r, was) => JK.filter((f) => was(f.clk) && !r(f.clk) && r(f.pre) && r(f.clr)).map((f) => `jk:${r(f.j)}${r(f.k)}`),
    },
  },
  {
    ...chart('7483', '4-bit binary full adder', 4, 5, 12, [2, 6, 9, 14, 15], ['A4', 'Σ3', 'A3', 'B3', 'VCC', 'Σ2', 'B2', 'A2', 'Σ1', 'A1', 'B1', 'GND', 'C0', 'C4', 'Σ4', 'B4']),
    // C4 Σ4 Σ3 Σ2 Σ1 = A + B + C0
    outputs: (r) => {
      const word = (pins: readonly number[]) => pins.reduce((n, p, i) => n | (r(p) << i), 0);
      const sum = word(ADDER.a) + word(ADDER.b) + r(ADDER.c0);
      return Object.fromEntries([...ADDER.s, ADDER.c4].map((p, i) => [p, bit((sum >> i) & 1)]));
    },
  },
  chart('7485', '4-bit magnitude comparator', 0, 16, 8, [5, 6, 7], ['B3', 'A<B in', 'A=B in', 'A>B in', 'A>B', 'A=B', 'A<B', 'GND', 'B0', 'A0', 'B1', 'A1', 'A2', 'B2', 'A3', 'VCC']),
  {
    ...chart('7490', 'Decade counter', 6, 5, 10, [8, 9, 11, 12], ['CLK B', 'R0(1)', 'R0(2)', 'NC', 'VCC', 'R9(1)', 'R9(2)', 'QC', 'QB', 'GND', 'QD', 'QA', 'NC', 'CLK A']),
    // a divide-by-2 (CLK A to QA) and a divide-by-5 (CLK B to QD QC QB), both on falling edges; R0(1)·R0(2) clears, R9(1)·R9(2) sets 9
    memory: {
      clocks: [14, 1],
      next: (r, was, q) => {
        let a = q & 1, b = q >> 1;
        if (was(14) && !r(14)) a = 1 - a;
        if (was(1) && !r(1)) b = b >= 4 ? 0 : b + 1;
        return r(6) && r(7) ? 9 : r(2) && r(3) ? 0 : (b << 1) | a;
      },
      outputs: (_, q) => ({ 12: bit(q & 1), 9: bit(q & 2), 8: bit(q & 4), 11: bit(q & 8) }),
    },
  },
  chart('7493', '4-bit ripple counter', 0, 5, 10, [8, 9, 11, 12], ['CLK B', 'R0(1)', 'R0(2)', 'NC', 'VCC', 'NC', 'NC', 'QC', 'QB', 'GND', 'QD', 'QA', 'NC', 'CLK A']),
  {
    ...chart('74138', '3 : 8 decoder', 3, 16, 8, [7, 9, 10, 11, 12, 13, 14, 15], ['A', 'B', 'C', 'G2A', 'G2B', 'G1', 'Y7', 'GND', 'Y6', 'Y5', 'Y4', 'Y3', 'Y2', 'Y1', 'Y0', 'VCC']),
    // enabled by G1 HIGH with G2A and G2B LOW: the output numbered CBA goes LOW, every other one stays HIGH
    outputs: (r) => {
      const n = r(6) && !r(4) && !r(5) ? (r(3) << 2) | (r(2) << 1) | r(1) : -1;
      return Object.fromEntries([15, 14, 13, 12, 11, 10, 9, 7].map((pin, i) => [pin, bit(i === n ? 0 : 1)]));
    },
  },
  chart('74151', '8 : 1 multiplexer', 0, 16, 8, [5, 6], ['D3', 'D2', 'D1', 'D0', 'Y', 'W', 'G', 'GND', 'C', 'B', 'A', 'D7', 'D6', 'D5', 'D4', 'VCC']),
  {
    ...chart('74153', 'Dual 4 : 1 multiplexer', 2, 16, 8, [7, 9], ['1G', 'B', '1C3', '1C2', '1C1', '1C0', '1Y', 'GND', '2Y', '2C0', '2C1', '2C2', '2C3', 'A', '2G', 'VCC']),
    // the select lines B A are common to both halves; each half's strobe G is active low, and a half that is not strobed gives 0
    outputs: (r) => {
      const s = (r(2) << 1) | r(14);
      return { 7: r(1) ? 0 : r([6, 5, 4, 3][s]), 9: r(15) ? 0 : r([10, 11, 12, 13][s]) };
    },
  },
  chart('74180', '8-bit parity generator / checker', 0, 14, 7, [5, 6], ['G', 'H', 'EVEN in', 'ODD in', 'Σ EVEN', 'Σ ODD', 'GND', 'A', 'B', 'C', 'D', 'E', 'F', 'VCC']),
  {
    ...chart('74191', 'Synchronous up / down counter', 6, 16, 8, [2, 3, 6, 7, 12, 13], ['DATA B', 'QB', 'QA', 'ENABLE', 'DOWN/UP', 'QC', 'QD', 'GND', 'DATA D', 'DATA C', 'LOAD', 'MAX/MIN', 'RIPPLE CLK', 'CLOCK', 'DATA A', 'VCC']),
    // counts on the rising edge while ENABLE is low, up with DOWN/UP low; LOAD low copies the data inputs without a clock
    memory: {
      clocks: [14],
      next: (r, was, q) => {
        if (!r(11)) return r(15) | (r(1) << 1) | (r(10) << 2) | (r(9) << 3);
        return !was(14) && r(14) && !r(4) ? (q + (r(5) ? 15 : 1)) & 15 : q;
      },
      outputs: (r, q) => {
        const end = q === (r(5) ? 0 : 15);
        return { 3: bit(q & 1), 2: bit(q & 2), 6: bit(q & 4), 7: bit(q & 8), 12: bit(+end), 13: bit(+!(end && !r(4) && !r(14))) };
      },
    },
  },
  {
    ...chart('74194', '4-bit universal shift register', 7, 16, 8, [12, 13, 14, 15], ['CLR', 'SR', 'A', 'B', 'C', 'D', 'SL', 'GND', 'S0', 'S1', 'CLK', 'QD', 'QC', 'QB', 'QA', 'VCC']),
    // on the rising edge: S1 S0 = 00 hold, 01 shift right (SR to QA ... QD), 10 shift left (SL to QD ... QA), 11 load A B C D; CLR low clears without a clock
    memory: {
      clocks: [11],
      next: (r, was, q) => {
        if (!r(1)) return 0;
        if (was(11) || !r(11)) return q;
        if (r(10)) return r(9) ? r(3) | (r(4) << 1) | (r(5) << 2) | (r(6) << 3) : (q >> 1) | (r(7) << 3);
        return r(9) ? ((q << 1) & 15) | r(2) : q;
      },
      outputs: (_, q) => ({ 15: bit(q & 1), 14: bit(q & 2), 13: bit(q & 4), 12: bit(q & 8) }),
      edge: (r, was) => (!was(11) && r(11) && r(1) ? [`sr:${r(10)}${r(9)}`] : []),
    },
  },
  chart('4027', 'Dual M-S J-K flip-flop (CMOS)', 0, 16, 8, [1, 2, 14, 15], ['Q2', 'Q̅2', 'CLK2', 'RESET2', 'K2', 'J2', 'SET2', 'VSS', 'SET1', 'J1', 'K1', 'RESET1', 'CLK1', 'Q̅1', 'Q1', 'VDD']),
  chart('ULN2003', 'Driver IC (Darlington array)', 1, 9, 8, [10, 11, 12, 13, 14, 15, 16], ['1B', '2B', '3B', '4B', '5B', '6B', '7B', 'E', 'COM', '7C', '6C', '5C', '4C', '3C', '2C', '1C']),
];
export const IC = Object.fromEntries(ICS.map((d) => [d.id, d])) as Record<string, IcDef>;

/** The rack's drawers, row by row from the top-left (empty string: an empty drawer). */
export const DRAWERS = [
  '7400', '7402', '7404', '7408', '7432',
  '7486', '7447', '7474', '7476', '7483',
  '7485', '7490', '7493', '74138', '74151',
  '74153', '74180', '74191', '74194', '4027',
  '', '', '', '', '',
];

/**
 * A 14-pin IC sits at the lever end of the 16-pin ZIF socket: its pins 1 to 7 are on socket pins 1 to
 * 7 and its pins 8 to 14 on socket pins 10 to 16. Socket pins 8 and 9 stay empty.
 */
export const zifPin = (pins: 14 | 16, icPin: number) => (pins === 16 || icPin <= 7 ? icPin : icPin + 2);
export const icPinAt = (pins: 14 | 16, zif: number): number | null => (pins === 16 || zif <= 7 ? zif : zif >= 10 ? zif - 2 : null);
