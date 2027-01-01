// The electrical side every Power Electronics bench shares: cords join sockets into nets, meters put
// their resistance into the circuit and show what they measure, supplies show what they give.

import type { PcePlug } from '../pce/kit.ts';
import { supplyOn, usePce, type DmmState } from '../pce/store.ts';
import { METER_IDS, METER_JACKS, setAmps, setVolts, type MeterId, type MeterJack, type PsuId } from './bench.ts';
import { junction, resistor, supply, type Elem } from './solve.ts';

export type MeterMode = DmmState['mode'];
export interface MeterReading { value: string; unit: string; text: string; /** volts or amps; null when the dial measures neither */ raw: number | null; over: boolean }
export interface PsuReading { on: boolean; volts: number; amps: number; cc: boolean }

// ------------------------------------------------------------ wiring
/** Node number of every connection point, and how many nodes there are. */
export interface Nets { key: string; of: Record<string, number>; count: number }
/** What a meter is connected across: the kit nodes at its red jack in use and at COM. */
export interface MeterWiring<N extends string> { jack: MeterJack | null; plus: N | null; minus: N | null }
export interface Wiring<N extends string> {
  nets(plugs: Record<string, PcePlug>): Nets;
  joined(plugs: Record<string, PcePlug>, a: string, b: string): boolean;
  meter(plugs: Record<string, PcePlug>, m: MeterId): MeterWiring<N>;
}
/** `kit`: the kit's nodes; `jacks`: which of them each socket belongs to; `inner`: nodes no cord can reach, and loose parts. */
export function createWiring<N extends string>(kit: readonly N[], jacks: { id: string; node: N }[], psus: PsuId[], inner: string[] = []): Wiring<N> {
  const nodes: string[] = [...kit, ...inner, ...psus.flatMap((p) => [`${p}+`, `${p}-`]), ...METER_IDS.flatMap((m) => METER_JACKS.map(([j]) => `${m}:${j}`))];
  const nodeOf: Record<string, string> = { ...Object.fromEntries(nodes.map((n) => [n, n])), ...Object.fromEntries(jacks.map((j) => [j.id, j.node])) };
  let last: Nets = { key: '?', of: {}, count: 0 };
  const nets = (plugs: Record<string, PcePlug>): Nets => {
    const key = Object.values(plugs).map((p) => p.attachedTo ?? '').join();
    if (last.key === key) return last;
    const parent: Record<string, string> = Object.fromEntries(nodes.map((n) => [n, n]));
    const find = (a: string): string => (parent[a] === a ? a : (parent[a] = find(parent[a])));
    for (const p of Object.values(plugs)) {
      const here = p.attachedTo && nodeOf[p.attachedTo];
      if (!here) continue;
      if (p.home) parent[find(p.id)] = find(here);
      else if (p.id.endsWith(':a')) { const far = plugs[`${p.cable}:b`].attachedTo; if (far && nodeOf[far]) parent[find(here)] = find(nodeOf[far]); }
    }
    const index = new Map<string, number>(), of: Record<string, number> = {};
    for (const n of nodes) { const r = find(n); if (!index.has(r)) index.set(r, index.size); of[n] = index.get(r)!; }
    return (last = { key, of, count: index.size });
  };
  return {
    nets,
    joined: (plugs, a, b) => { const { of } = nets(plugs); return of[a] === of[b]; },
    meter: (plugs, m) => {
      const { of } = nets(plugs), jackList = ['v', 'ma', 'a'] as const;
      const at = (j: MeterJack) => kit.find((n) => of[n] === of[`${m}:${j}`]) ?? null;
      const jack = jackList.find((j) => at(j)) ?? jackList.find((j) => Object.values(plugs).some((p) => p.attachedTo === `${m}:${j}`)) ?? null;
      return { jack, plus: jack && at(jack), minus: at('com') };
    },
  };
}

// ------------------------------------------------------------ meters and supplies in the circuit
/** Meter inputs (ohm): volts, and the shunts of the current positions. */
export const METER_R = { V: 10e6, UA: 100, MA: 1.5, A: 0.01 };
/** The shunt or input resistance a meter puts between a jack and COM at this dial position (0: open). */
const inputR = (mode: MeterMode, j: MeterJack) => (j === 'v' ? (mode === 'V' ? METER_R.V : 0) : j === 'a' ? METER_R.A : j === 'ma' ? (mode === 'UA' ? METER_R.UA : mode === 'MA' ? METER_R.MA : 0) : 0);
const READS: Partial<Record<MeterMode, MeterJack>> = { V: 'v', UA: 'ma', MA: 'ma', A: 'a' };
/** Every supply bleeds a little current of its own. */
const BLEED = 4700;
/** The diode across every supply's output: a supply that is off still lets the current of another one in series through. */
const bypass = (minus: number, plus: number): Elem => junction(minus, plus, 0.7, 0.5, 0.05, 30);

/** How a particular supply differs from the ideal one. */
export interface PsuTrim {
  /** its display shows gain x (volts - offset) */
  gain: number; offset: number;
  /** what it still gives with both CV knobs at zero (V) */
  least: number;
}
/** Measured on the lab's supply: 27.0 on its display is 26.9 on a multimeter. */
export const TRIM: PsuTrim = { gain: 1.0037, offset: 0, least: 0 };

/** The supplies and meters as they are set now: a key that changes with any of them, and their parts of the circuit. */
export function instruments(psus: PsuId[], of: Record<string, number>, trim: Partial<Record<PsuId, PsuTrim>> = {}) {
  const { knobs, meters } = usePce.getState();
  const on = (id: PsuId) => supplyOn(id);
  const volts = (id: PsuId) => (on(id) ? Math.max((trim[id] ?? TRIM).least, setVolts(knobs, id)) : 0);
  const elems: Elem[] = psus.flatMap((p) => [resistor(of[`${p}+`], of[`${p}-`], BLEED), bypass(of[`${p}-`], of[`${p}+`])]);
  for (const p of psus) if (on(p)) elems.push(supply(of[`${p}+`], of[`${p}-`], volts(p), setAmps(knobs, p)));
  for (const m of METER_IDS) for (const [j] of METER_JACKS) { const r = inputR(meters[m].mode, j); if (r) elems.push(resistor(of[`${m}:${j}`], of[`${m}:com`], r)); }
  return {
    key: [...psus.flatMap((p) => [on(p), volts(p), setAmps(knobs, p)]), ...METER_IDS.map((m) => `${meters[m].mode}${meters[m].ac}`)].join('|'),
    on, volts, elems,
    /** what each supply gives, once the node voltages are known */
    psu: (id: PsuId, v: (a: string, b: string) => number): PsuReading => {
      const u = v(`${id}+`, `${id}-`), lim = setAmps(knobs, id);
      if (!on(id)) return { on: false, volts: u, amps: 0, cc: false };
      const amps = Math.min(lim, Math.max(0, (volts(id) - u) / 0.01) - Math.max(0, u) / BLEED);
      return { on: true, volts: u, amps: Math.max(0, amps), cc: volts(id) - u > lim * 0.01 + 1e-4 };
    },
    /** volts or amps at a meter's input */
    meter: (m: MeterId, v: (a: string, b: string) => number) => { const mode = meters[m].mode, j = READS[mode]; if (!j) return 0; const u = v(`${m}:${j}`, `${m}:com`); return mode === 'V' ? u : u / inputR(mode, j); },
  };
}

// ------------------------------------------------------------ what the instruments show
/** The supply's own displays: one decimal of volts (07.4), three of amps (.004). */
export const psuShows = (p: PsuReading, t: PsuTrim = TRIM) => ({ v: Math.max(0, (p.volts - t.offset) * t.gain).toFixed(1).padStart(4, '0'), a: p.amps.toFixed(3).replace(/^0/, '') });

/** A 4000-count auto-ranging display. `wobble` (-0.5 to 0.5) is the unrest of the last digit. */
export function meterShows(raw: number, st: DmmState, wobble = 0): MeterReading {
  const show = (x: number, digits: number, unit: string, over = false): MeterReading => {
    const count = 10 ** -digits, y = over ? 0 : Math.abs(x) < count ? 0 : x + wobble * count;
    const value = over ? ' OL' : (Math.abs(y) < count / 2 ? 0 : y).toFixed(digits);
    return { value, unit, text: `${value.trim()} ${unit}`, raw, over };
  };
  // direct current does not get through the meter's AC converter
  const x = st.ac ? 0 : raw, a = Math.abs(x);
  switch (st.mode) {
    case 'V': return a < 0.4 ? show(x * 1e3, 1, 'mV') : show(x, a < 4 ? 3 : a < 40 ? 2 : 1, 'V');
    case 'MA': return show(x * 1e3, a < 0.04 ? 2 : 1, 'mA', a >= 0.4);
    case 'UA': return show(x * 1e6, a < 4e-4 ? 1 : 0, 'µA', a >= 4e-3);
    case 'A': return show(x, a < 4 ? 3 : 2, 'A', a >= 20);
    case 'HZ': return { value: '0.000', unit: 'Hz', text: '0.000 Hz', raw: null, over: false };
    case 'TEMP': return { value: ' OL', unit: '°C', text: 'OL', raw: null, over: true };
    default: return { value: ' OL', unit: 'MΩ', text: 'OL', raw: null, over: true };
  }
}
