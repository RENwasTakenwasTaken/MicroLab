// The SCR experiment as it is wired now: cords join the sockets into nets, the DC solver gives every
// voltage and current, and the SCR remembers whether it is conducting (firing, latching, holding).

import { create } from 'zustand';
import type { PcePlug } from '../../pce/kit.ts';
import { onBenchReset, supplyOn, usePce, type DmmState } from '../../pce/store.ts';
import type { Source } from '../../pce/wiring.ts';
import { METER_IDS, METER_JACKS, PSUS, setAmps, setVolts, type MeterId, type MeterJack, type PsuId } from '../bench.ts';
import { resistor, solveDc, supply, type Elem } from '../solve.ts';
import { JACKS, type ScrNode } from './layout.ts';
import { I_H, I_L, METER_R, anode, breakover, gate, gateHelp, lamp, rg } from './model.ts';

export type MeterMode = DmmState['mode'];
export interface MeterReading { value: string; unit: string; text: string; /** volts or amps; null when the dial measures neither */ raw: number | null; over: boolean }
export interface PsuReading { on: boolean; volts: number; amps: number; cc: boolean }
/** One firing of the SCR: what made it fire, with the gate current and anode voltage just before. */
export interface Firing { by: 'gate' | 'anode'; ig: number; vak: number }
export interface Live {
  on: boolean; latched: boolean;
  /** anode current, gate current (A), anode-cathode voltage (V) */
  ia: number; ig: number; vak: number;
  /** the anode voltage the SCR would have if it were off, and what it takes to fire it now */
  open: number; vbo: number;
  /** lamp voltage and current */
  lampV: number; lampI: number;
  psu: Record<PsuId, PsuReading>;
  meters: Record<MeterId, number>;
}

// ------------------------------------------------------------ wiring
const KIT: ScrNode[] = ['VA', 'IAP', 'A', 'K', 'VGP', 'IGP', 'G'];
const NODES: string[] = [...KIT, ...PSUS.flatMap((p) => [`${p.id}+`, `${p.id}-`]), 'lamp:a', 'lamp:b', ...METER_IDS.flatMap((m) => METER_JACKS.map(([j]) => `${m}:${j}`))];
const NODE_OF: Record<string, string> = { ...Object.fromEntries(NODES.map((n) => [n, n])), ...Object.fromEntries(JACKS.map((j) => [j.id, j.node])) };
interface Nets { key: string; of: Record<string, number>; count: number }
let nets: Nets = { key: '?', of: {}, count: 0 };
function wire(plugs: Record<string, PcePlug>): Nets {
  const key = Object.values(plugs).map((p) => p.attachedTo ?? '').join();
  if (nets.key === key) return nets;
  const parent: Record<string, string> = Object.fromEntries(NODES.map((n) => [n, n]));
  const find = (a: string): string => (parent[a] === a ? a : (parent[a] = find(parent[a])));
  for (const p of Object.values(plugs)) {
    const here = p.attachedTo && NODE_OF[p.attachedTo];
    if (!here) continue;
    if (p.home) parent[find(p.id)] = find(here);
    else if (p.id.endsWith(':a')) { const far = plugs[`${p.cable}:b`].attachedTo; if (far && NODE_OF[far]) parent[find(here)] = find(NODE_OF[far]); }
  }
  const index = new Map<string, number>(), of: Record<string, number> = {};
  for (const n of NODES) { const r = find(n); if (!index.has(r)) index.set(r, index.size); of[n] = index.get(r)!; }
  return (nets = { key, of, count: index.size });
}
export const joined = (plugs: Record<string, PcePlug>, a: string, b: string) => { const { of } = wire(plugs); return of[a] === of[b]; };

/** What a meter is connected across: the kit nodes at its red jack in use and at COM. */
export interface MeterWiring { jack: MeterJack | null; plus: ScrNode | null; minus: ScrNode | null }
export function meterWiring(plugs: Record<string, PcePlug>, m: MeterId): MeterWiring {
  const { of } = wire(plugs);
  const at = (j: MeterJack) => KIT.find((n) => of[n] === of[`${m}:${j}`]) ?? null;
  const jack = (['v', 'ma', 'a'] as const).find((j) => at(j)) ?? (['v', 'ma', 'a'] as const).find((j) => Object.values(plugs).some((p) => p.attachedTo === `${m}:${j}`)) ?? null;
  return { jack, plus: jack && at(jack), minus: at('com') };
}

// ------------------------------------------------------------ solving
const zero = (): Live => ({
  on: false, latched: false, ia: 0, ig: 0, vak: 0, open: 0, vbo: 200, lampV: 0, lampI: 0,
  psu: { vin: { on: false, volts: 0, amps: 0, cc: false }, vg: { on: false, volts: 0, amps: 0, cc: false } },
  meters: { m1: 0, m2: 0, m3: 0 },
});
export let live = zero();
let last = '', guess: Record<'on' | 'off', Float64Array | undefined> = { on: undefined, off: undefined }, guessKey = '';

/** The gate current is never quite still: supply, pot wiper and junction wander by a few microamperes. scale 0 stops it (tests). */
export const drift = { scale: 1 };
const DRIFT_HZ = 4;
const wander = (t: number) => drift.scale * 4.5e-4 * (Math.sin(t * 0.83) + 0.7 * Math.sin(t * 2.17 + 1) + 0.6 * Math.sin(t * 5.3 + 2));
/** The control moved last, so the guide can tell a gate-triggered firing from a breakover. */
let moved: Firing['by'] = 'gate', lastVin = '', benchKey = '';

/** What the guide remembers of this turn, and a counter that moves whenever the readings change. */
interface ScrLog {
  tick: number; firings: Firing[];
  /** largest anode current at which the SCR still went off, and smallest at which it stayed on, when its gate was taken away (A) */
  dropped: number | null; stayed: number | null;
  /** lowest anode current seen just before it stopped conducting with no gate current helping (A) */
  held: number | null;
}
const noLog = (): ScrLog => ({ tick: 0, firings: [], dropped: null, stayed: null, held: null });
export const useScr = create<ScrLog>(() => noLog());
onBenchReset.push(() => { live = zero(); last = benchKey = lastVin = ''; moved = 'gate'; guess = { on: undefined, off: undefined }; useScr.setState(noLog()); });

/** The shunt or input resistance a meter puts between a jack and COM at this dial position (0: open). */
const inputR = (mode: MeterMode, j: MeterJack) => (j === 'v' ? (mode === 'V' ? METER_R.V : 0) : j === 'a' ? METER_R.A : j === 'ma' ? (mode === 'UA' ? METER_R.UA : mode === 'MA' ? METER_R.MA : 0) : 0);
const READS: Partial<Record<MeterMode, MeterJack>> = { V: 'v', UA: 'ma', MA: 'ma', A: 'a' };

/** Works the bench out again if anything on it has changed. Returns true when it did. */
export function step(): boolean {
  const { plugs, knobs, meters } = usePce.getState();
  if (!meters.m1 || knobs.rg === undefined) return false;
  const psu: Record<PsuId, boolean> = { vin: supplyOn('vin'), vg: supplyOn('vg') };
  const w = wire(plugs), of = w.of;
  const volts = (id: PsuId) => (psu[id] ? setVolts(knobs, id) : 0);
  const key = [w.key, ...PSUS.flatMap((p) => [psu[p.id], volts(p.id), setAmps(knobs, p.id)]), knobs.rg, ...METER_IDS.map((m) => `${meters[m].mode}${meters[m].ac}`)].join('|');
  const tick = psu.vg ? Math.floor((performance.now() / 1000) * DRIFT_HZ) : 0, fresh = key !== benchKey;
  if (!fresh && `${tick}` === last) return false;
  last = `${tick}`;
  if (fresh) { const vinNow = `${volts('vin')}`; moved = vinNow === lastVin ? 'gate' : 'anode'; lastVin = vinNow; benchKey = key; }
  if (guessKey !== w.key) { guess = { on: undefined, off: undefined }; guessKey = w.key; }

  const fixed: Elem[] = [lamp(of['lamp:a'], of['lamp:b']), resistor(of.VGP, of.IGP, rg(knobs.rg) * (1 - wander(tick / DRIFT_HZ))), gate(of.G, of.K)];
  for (const p of PSUS) fixed.push(resistor(of[`${p.id}+`], of[`${p.id}-`], 4700));
  for (const p of PSUS) if (psu[p.id]) fixed.push(supply(of[`${p.id}+`], of[`${p.id}-`], volts(p.id), setAmps(knobs, p.id)));
  for (const m of METER_IDS) for (const [j] of METER_JACKS) { const r = inputR(meters[m].mode, j); if (r) fixed.push(resistor(of[`${m}:${j}`], of[`${m}:com`], r)); }
  const solve = (on: boolean) => {
    const scr = anode(of.A, of.K, on), k = on ? 'on' : 'off';
    const x = (guess[k] = solveDc(w.count, [...fixed, scr], guess[k]));
    const v = (a: string, b: string) => x[of[a]] - x[of[b]];
    return { v, ia: scr.i(v('A', 'K')), ig: Math.max(0, fixed[2].i(v('G', 'K'))) };
  };

  const was = live, off = solve(false), open = off.v('A', 'K'), vbo = breakover(off.ig), gated = open > 0.3 && open >= vbo;
  let on = was.on, latched = was.latched, now = off;
  if (!on && gated) {
    on = true; latched = false;
    useScr.setState((s) => ({ firings: [...s.firings.slice(-19), { by: moved, ig: off.ig, vak: open }] }));
  }
  if (on) {
    now = solve(true);
    // While the gate helps, the SCR stays on below its latching current; take the gate away there and
    // it goes off at once. With no gate current it stays on down to the holding current.
    const help = gateHelp(now.ig), helped = was.on ? gateHelp(was.ig) : help;
    if (now.ia >= I_L) latched = true; else if (help > 0) latched = false;
    if (now.ia < 1e-6 || now.ia < (1 - help) * (latched ? I_H : I_L)) {
      if (help < helped && !latched && now.ia > 1e-4) { const ia = now.ia; useScr.setState((s) => ({ dropped: Math.max(s.dropped ?? 0, ia) })); }
      if (!help && !helped && was.latched && was.ia < 1.5 * I_H) useScr.setState({ held: was.ia });
      on = latched = false; now = off;
    } else if (!help && helped) { const ia = now.ia; useScr.setState((s) => ({ stayed: Math.min(s.stayed ?? 1e9, ia) })); }
  }

  const { v } = now;
  const psuOf = (id: PsuId): PsuReading => {
    const u = v(`${id}+`, `${id}-`), lim = setAmps(knobs, id);
    if (!psu[id]) return { on: false, volts: u, amps: 0, cc: false };
    const amps = Math.min(lim, Math.max(0, (volts(id) - u) / 0.01) - Math.max(0, u) / 4700);
    return { on: true, volts: u, amps: Math.max(0, amps), cc: volts(id) - u > lim * 0.01 + 1e-4 };
  };
  const reading = (m: MeterId) => { const mode = meters[m].mode, j = READS[mode]; if (!j) return 0; const u = v(`${m}:${j}`, `${m}:com`); return mode === 'V' ? u : u / inputR(mode, j); };
  live = {
    on, latched, ia: now.ia, ig: now.ig, vak: v('A', 'K'), open, vbo,
    lampV: v('lamp:a', 'lamp:b'), lampI: fixed[0].i(v('lamp:a', 'lamp:b')),
    psu: { vin: psuOf('vin'), vg: psuOf('vg') },
    meters: { m1: reading('m1'), m2: reading('m2'), m3: reading('m3') },
  };
  if (fresh || was.on !== on) useScr.setState((s) => ({ tick: s.tick + 1 }));
  return true;
}

// ------------------------------------------------------------ what the instruments show
/** The supply's own voltmeter reads a little high: 27.0 on it is 26.9 on a multimeter. One decimal of volts (07.4), three of amps (.004). */
const PSU_ERROR = 1.0037;
export const psuDisplay = (id: PsuId) => { const p = live.psu[id]; return { v: (Math.max(0, p.volts) * PSU_ERROR).toFixed(1).padStart(4, '0'), a: p.amps.toFixed(3).replace(/^0/, '') }; };

/** A 4000-count auto-ranging display. `wobble` (-0.5 to 0.5) is the unrest of the last digit. */
export function meterReading(m: MeterId, st: DmmState, wobble = 0): MeterReading {
  step();
  const raw = live.meters[m];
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

// ------------------------------------------------------------ shared bench interface (no oscilloscope here)
export const syncKit = () => { step(); };
export const tipSource = (): Source | null => null;
export const scopeInfo = (): { ch1: string | null; ch2: string | null; ground: 'ok' | 'off' | 'none' } => ({ ch1: null, ch2: null, ground: 'none' });
