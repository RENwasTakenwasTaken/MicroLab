// The MOSFET experiment as it is wired now: cords join the sockets into nets and the DC solver gives
// every voltage and current. The gate takes no current; its voltage sets the drain current.

import { create } from 'zustand';
import { onBenchReset, usePce, type DmmState } from '../../pce/store.ts';
import type { Source } from '../../pce/wiring.ts';
import type { MeterId, PsuId } from '../bench.ts';
import { TRIM, createWiring, instruments, meterShows, psuShows, type MeterReading, type PsuReading, type PsuTrim } from '../circuit.ts';
import { resistor, solveDc } from '../solve.ts';
import { JACKS, type FetNode } from './layout.ts';
import { GATE_LEAK, I_VT, RD, bodyDiode, channel, saturation } from './model.ts';

export interface Live {
  /** gate-source, drain-source and supply voltage at the kit (V), drain current (A) */
  vgs: number; vds: number; vdd: number; id: number;
  /** what the drain current would level off at with this gate voltage (A) */
  isat: number;
  psu: Record<PsuId, PsuReading>;
  meters: Record<MeterId, number>;
}
const PSU_IDS: PsuId[] = ['vg', 'vin', 'vin2'];
/** The lab's (lower) drain supply still gives 0.05 V at the end of its knobs. */
const PSU_TRIM: Record<PsuId, PsuTrim> = { vg: TRIM, vin2: TRIM, vin: { ...TRIM, least: 0.05 } };
export const wiring = createWiring<FetNode>(['G', 'S', 'VDD', 'IDN'], JACKS, PSU_IDS, ['D']);

const none = (): PsuReading => ({ on: false, volts: 0, amps: 0, cc: false });
const zero = (): Live => ({ vgs: 0, vds: 0, vdd: 0, id: 0, isat: 0, psu: { vin: none(), vin2: none(), vg: none() }, meters: { m1: 0, m2: 0, m3: 0 } });
export let live = zero();

/** One drain curve: a gate voltage held still while VDD is changed. flat: the current levelled off; line: Rd set the current. */
export interface DrainRun { vgs: number; lo: number; hi: number; flat: boolean; line: boolean }
/** What the guide remembers of this turn, and a counter that moves whenever the readings change. */
interface FetLog {
  tick: number;
  /** the drain current was left standing at 250 µA */
  vt: boolean;
  /** gate voltages (V) at which the drain current was rising, VDD standing still, and whether it then stopped rising */
  rising: number[]; limited: boolean;
  runs: DrainRun[];
}
const noLog = (): FetLog => ({ tick: 0, vt: false, rising: [], limited: false, runs: [] });
export const useFet = create<FetLog>(() => noLog());
let benchKey = '', lastVdd = -1, lastVgs = -1, still = 0, guess: Float64Array | undefined, guessKey = '';
onBenchReset.push(() => { live = zero(); benchKey = guessKey = ''; lastVdd = lastVgs = -1; still = 0; guess = undefined; useFet.setState(noLog()); });

/** Works the bench out again if anything on it has changed. Returns true when it did. */
export function step(): boolean {
  const { plugs, meters } = usePce.getState();
  if (!meters.m1) return false;
  const w = wiring.nets(plugs), of = w.of, tools = instruments(PSU_IDS, of, PSU_TRIM), key = `${w.key}|${tools.key}`;
  if (key === benchKey) {
    // a current that only passes 250 µA while a knob turns is not a reading
    if (!useFet.getState().vt && performance.now() - still > 500 && live.vdd > 5 && Math.abs(live.id - I_VT) < 15e-6) useFet.setState({ vt: true });
    return false;
  }
  benchKey = key; still = performance.now();
  if (guessKey !== w.key) { guess = undefined; guessKey = w.key; }

  const fixed = [...tools.elems, resistor(of.IDN, of.D, RD), bodyDiode(of.S, of.D), resistor(of.G, of.S, GATE_LEAK)];
  const at = (vgs: number) => (guess = solveDc(w.count, [...fixed, channel(of.D, of.S, vgs)], guess));
  // As a rule the gate voltage does not depend on the drain current, so the second round confirms the
  // first. Only odd wiring feeds the drain circuit back to the gate: there the answer is searched for.
  let vgs = live.vgs, x = at(vgs), next = x[of.G] - x[of.S];
  for (let k = 0; k < 4 && Math.abs(next - vgs) > 1e-7; k++) { vgs = next; x = at(vgs); next = x[of.G] - x[of.S]; }
  if (Math.abs(next - vgs) > 1e-7) {
    let lo = -100, hi = 100;
    for (let k = 0; k < 45; k++) { vgs = (lo + hi) / 2; x = at(vgs); if (x[of.G] - x[of.S] > vgs) lo = vgs; else hi = vgs; }
  }
  const v = (a: string, b: string) => x[of[a]] - x[of[b]];
  live = {
    vgs, vds: v('D', 'S'), vdd: v('VDD', 'S'), id: v('IDN', 'D') / RD, isat: saturation(vgs),
    psu: { vin: tools.psu('vin', v), vin2: tools.psu('vin2', v), vg: tools.psu('vg', v) },
    meters: { m1: tools.meter('m1', v), m2: tools.meter('m2', v), m3: tools.meter('m3', v) },
  };
  remember();
  useFet.setState((s) => ({ tick: s.tick + 1 }));
  return true;
}

function remember() {
  const { vgs, vds, vdd, id } = live, log = useFet.getState();
  const moved = Math.abs(vdd - lastVdd) > 0.02;
  // a run starts where VDD stood before its first step, if the gate voltage was already set
  const from = lastVdd >= 0 && Math.abs(vgs - lastVgs) < 0.003 ? lastVdd : vdd;
  lastVdd = vdd; lastVgs = vgs;
  if (!moved && vdd > 5) {
    if (vds > 1 && id > 0.3e-3 && !log.rising.some((g) => Math.abs(g - vgs) < 0.03)) useFet.setState({ rising: [...log.rising, vgs] });
    if (vds < 0.3 && id > 3e-3 && log.rising.length >= 3) useFet.setState({ limited: true });
  }
  if (!moved || vgs < 3) return;
  const old = log.runs.findIndex((r) => Math.abs(r.vgs - vgs) < 0.003), r = old < 0 ? { vgs, lo: vdd, hi: vdd, flat: false, line: false } : { ...log.runs[old] };
  r.lo = Math.min(r.lo, vdd, from); r.hi = Math.max(r.hi, vdd);
  if (vds > 2 && id > 0.2e-3) r.flat = true;
  if (vds < 0.5 && vdd > 15) r.line = true;
  useFet.setState({ runs: old < 0 ? [...log.runs.slice(-29), r] : log.runs.map((q, k) => (k === old ? r : q)) });
}

// ------------------------------------------------------------ what the instruments show
export const psuDisplay = (id: PsuId) => psuShows(live.psu[id], PSU_TRIM[id]);
export function meterReading(m: MeterId, st: DmmState, wobble = 0): MeterReading { step(); return meterShows(live.meters[m], st, wobble); }

// ------------------------------------------------------------ shared bench interface (no oscilloscope here)
export const syncKit = () => { step(); };
export const tipSource = (): Source | null => null;
export const scopeInfo = (): { ch1: string | null; ch2: string | null; ground: 'ok' | 'off' | 'none' } => ({ ch1: null, ch2: null, ground: 'none' });
