// The digital trainer on the bench: reads the switches, the clock, the ICs and the cords, runs the
// logic engine and gives back what the board shows (LEDs, displays, voltmeter). Also the analysis the
// setup guide uses: what each LED computes from the switches, worked out from the wiring itself.

import type { PcePlug } from '../../pce/kit.ts';
import { kitPowered, usePce, type Knobs } from '../../pce/store.ts';
import { now, type Source } from '../../pce/wiring.ts';
import { IC, icPinAt, zifPin } from './ics.ts';
import { ZIF_IDS, type ZifId } from './layout.ts';
import { buildNets, segments, solve, type Frame, type Level, type Solved } from './logic.ts';
import { MONO_T, seated, useDt } from './state.ts';

export const switches = (k: Knobs) => Array.from({ length: 12 }, (_, i) => (k[`sw${i}`] > 0.5 ? 1 : 0));
const frameNow = (t: number, clk?: 0 | 1): Frame => {
  const s = usePce.getState(), d = useDt.getState();
  const fast = s.knobs.clk1k > 0.5;
  return { on: kitPowered(s), sw: switches(s.knobs), clk: clk ?? (fast ? 1 : ((Math.floor(t * 2) % 2) as 0 | 1)), mono: t - d.monoAt < MONO_T ? 1 : 0, ics: seated(d) };
};

/** IC outputs as they stand on the bench (latches remember through this). */
const state = new Map<string, 0 | 1>();

export interface Shown {
  on: boolean; short: boolean; unstable: boolean;
  /** brightness 0 to 1 */
  led: number[]; swLed: number[]; clkLed: number; monoLed: number;
  /** segments lit on each display, e.g. "abcdef" */
  seg: { l: string; r: string };
  /** voltmeter reading (V), null while the trainer is off */
  volts: number | null;
  res: Solved;
}
const memo = { t: -1, v: null as Shown | null };

/** What the board shows at bench time t. On the 1 kHz clock both halves of the cycle are averaged, as the eye does. */
export function shown(t = now()): Shown {
  if (memo.v && Math.abs(t - memo.t) < 0.004) return memo.v;
  const plugs = usePce.getState().plugs, nets = buildNets(plugs);
  const fast = usePce.getState().knobs.clk1k > 0.5;
  const frames = fast ? [frameNow(t, 1), frameNow(t, 0)] : [frameNow(t)];
  const runs = frames.map((f) => solve(nets, f, state));
  const res = runs[runs.length - 1], f = frames[0];
  const lvl = (r: Solved, id: string): Level => r.level[nets.of.get(id)!];
  const mean = (g: (r: Solved, i: number) => number) => runs.reduce((a, r, i) => a + g(r, i), 0) / runs.length;
  const code = (r: Solved, side: 'l' | 'r') => ['a', 'b', 'c', 'd'].reduce((n, p, i) => n | ((lvl(r, `seg.${side}.${p}`) === 0 ? 0 : 1) << i), 0);
  const live = f.on && !res.short;
  const v: Shown = {
    on: f.on, short: res.short, unstable: runs.some((r) => r.unstable), res,
    led: Array.from({ length: 12 }, (_, n) => mean((r) => (lvl(r, `led.${n}`) === 1 ? 1 : 0))),
    swLed: f.sw.map((s) => (live && s ? 1 : 0)),
    clkLed: live ? mean((_, i) => frames[i].clk) : 0,
    monoLed: live ? f.mono : 0,
    seg: { l: live ? segments(code(res, 'l')) : '', r: live ? segments(code(res, 'r')) : '' },
    volts: f.on ? (res.short ? 0 : mean((r) => r.volt[nets.of.get('vm.pos')!] - r.volt[nets.of.get('vm.neg')!])) : null,
  };
  memo.t = t; memo.v = v;
  return v;
}

/** Level of one socket now, for tooltips. */
export function levelAt(id: string): Level {
  const s = shown();
  return s.res.level[s.res.nets.of.get(id)!] ?? null;
}

// ------------------------------------------------------------------ analysis for the setup guide
export interface GateUse { type: string; zif: ZifId; inputs: number[]; led: number }
export interface Analysis {
  short: boolean; fights: boolean; unstable: boolean;
  powered: Record<ZifId, boolean>;
  /** gates whose inputs each come from a different switch and whose output reaches an LED */
  gates: GateUse[];
  /** powered gates with an output on an LED and an input left open */
  openInputs: string[];
  /** switches that are wired to something */
  used: number[];
  /** each LED as a function of the used switches: bit k of table[n] is LED n for input combination k (bit i of k = used[i]); null when too many switches are in use */
  table: number[] | null;
}

/** Input pins of each gate, per IC type: [inputs..., output]. */
const GATES: Record<string, number[][]> = {
  '7400': [[1, 2, 3], [4, 5, 6], [9, 10, 8], [12, 13, 11]], '7408': [[1, 2, 3], [4, 5, 6], [9, 10, 8], [12, 13, 11]],
  '7432': [[1, 2, 3], [4, 5, 6], [9, 10, 8], [12, 13, 11]], '7486': [[1, 2, 3], [4, 5, 6], [9, 10, 8], [12, 13, 11]],
  '7402': [[2, 3, 1], [5, 6, 4], [8, 9, 10], [11, 12, 13]],
  '7404': [[1, 2], [3, 4], [5, 6], [9, 8], [11, 10], [13, 12]],
};

export function analyze(plugs: Record<string, PcePlug>, ics: Record<ZifId, string | null>, on: boolean): Analysis {
  const nets = buildNets(plugs);
  const base: Frame = { on, sw: new Array(12).fill(0), clk: 0, mono: 0, ics };
  const first = solve(nets, base, new Map());
  const only = (n: number, prefix: string) => nets.members[n].filter((id) => id.startsWith(prefix)).map((id) => +id.slice(prefix.length));
  const gates: GateUse[] = [], openInputs: string[] = [];
  for (const z of ZIF_IDS) {
    const type = ics[z], d = type ? IC[type] : null;
    if (!d || !first.powered[z] || !GATES[d.id]) continue;
    for (const g of GATES[d.id]) {
      const netOf = (p: number) => nets.of.get(`${z}.p${zifPin(d.pins, p)}`)!;
      const pins = g.slice(0, -1), outNet = netOf(g[g.length - 1]);
      const leds = only(outNet, 'led.');
      const srcs = pins.map((p) => only(netOf(p), 'sw.'));
      if (!leds.length) continue;
      if (srcs.every((s) => s.length === 1) && new Set(srcs.map((s) => s[0])).size === pins.length) gates.push({ type: d.id, zif: z, inputs: srcs.map((s) => s[0]), led: leds[0] });
      else if (pins.some((p) => nets.members[netOf(p)].length === 1)) openInputs.push(`${z.toUpperCase()} (IC ${d.id})`);
    }
  }
  const used = Array.from({ length: 12 }, (_, i) => i).filter((i) => nets.members[nets.of.get(`sw.${i}`)!].length > 1);
  let table: number[] | null = null;
  if (on && !first.short && used.length <= 6) {
    table = new Array(12).fill(0);
    for (let k = 0; k < 1 << used.length; k++) {
      const sw = new Array(12).fill(0);
      used.forEach((s, i) => { sw[s] = (k >> i) & 1; });
      const r = solve(nets, { ...base, sw }, new Map());
      for (let n = 0; n < 12; n++) if (r.level[nets.of.get(`led.${n}`)!] === 1) table[n] |= 1 << k;
    }
  }
  return { short: first.short, fights: first.fights.length > 0, unstable: first.unstable, powered: first.powered, gates: [...gates], openInputs: [...new Set(openInputs)], used, table };
}

/**
 * Finds an adder in what the LEDs compute. Returns the switches and LEDs of a half adder (two inputs)
 * or a full adder (three inputs): sum = XOR of the inputs, carry = their majority, whatever gates make them.
 */
export function findAdder(a: Analysis, inputs: 2 | 3): { sw: number[]; sum: number; carry: number } | null {
  if (!a.table || a.used.length < inputs) return null;
  const idx = a.used.map((_, i) => i), rows = 1 << a.used.length;
  const pick = (n: number, from: number): number[][] => (n === 0 ? [[]] : idx.filter((i) => i >= from).flatMap((i) => pick(n - 1, i + 1).map((r) => [i, ...r])));
  for (const c of pick(inputs, 0)) {
    let sum = 0, carry = 0;
    for (let k = 0; k < rows; k++) {
      const ones = c.reduce((s, i) => s + ((k >> i) & 1), 0);
      if (ones & 1) sum |= 1 << k;
      if (ones >= 2) carry |= 1 << k;
    }
    const s = a.table.indexOf(sum), cy = a.table.indexOf(carry);
    if (s >= 0 && cy >= 0) return { sw: c.map((i) => a.used[i]), sum: s, carry: cy };
  }
  return null;
}

/** Tooltip text for a ZIF breakout socket: which IC pin it is. */
export function pinInfo(z: ZifId, zif: number): string {
  const type = useDt.getState().ics[z], d = type ? IC[type] : null;
  if (!d) return 'The socket is empty.';
  const p = icPinAt(d.pins, zif);
  if (p === null) return `IC ${d.id} has 14 pins and sits at the lever end: this socket pin is not used.`;
  return `IC ${d.id} pin ${p}: ${d.pinNames[p - 1]}${d.outPins.includes(p) ? ' (output)' : p === d.vcc ? ' (supply: wire to VCC)' : p === d.gnd ? ' (wire to GND)' : ' (input)'}`;
}

// ------------------------------------------------------------------ the bench's instrument interface (no oscilloscope on this bench yet)
export const syncKit = () => {};
export const tipSource = (_ch: 0 | 1): Source | null => null;
export const scopeInfo = () => ({ ch1: null, ch2: null, ground: 'none' } as const);
