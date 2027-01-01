// The SCR experiment as it is wired now: cords join the sockets into nets, the DC solver gives every
// voltage and current, and the SCR remembers whether it is conducting (firing, latching, holding).

import { create } from 'zustand';
import { onBenchReset, usePce, type DmmState } from '../../pce/store.ts';
import type { Source } from '../../pce/wiring.ts';
import type { MeterId, PsuId } from '../bench.ts';
import { createWiring, instruments, meterShows, psuShows, type MeterReading, type PsuReading } from '../circuit.ts';
import { resistor, solveDc, type Elem } from '../solve.ts';
import { JACKS, type ScrNode } from './layout.ts';
import { I_H, I_L, anode, breakover, gate, gateHelp, lamp, rg } from './model.ts';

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
  psu: Record<'vin' | 'vg', PsuReading>;
  meters: Record<MeterId, number>;
}

const PSU_IDS: ('vin' | 'vg')[] = ['vin', 'vg'];
const KIT: ScrNode[] = ['VA', 'IAP', 'A', 'K', 'VGP', 'IGP', 'G'];
export const wiring = createWiring<ScrNode>(KIT, JACKS, PSU_IDS, ['lamp:a', 'lamp:b']);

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

/** Works the bench out again if anything on it has changed. Returns true when it did. */
export function step(): boolean {
  const { plugs, knobs, meters } = usePce.getState();
  if (!meters.m1 || knobs.rg === undefined) return false;
  const w = wiring.nets(plugs), of = w.of, tools = instruments(PSU_IDS, of);
  const key = [w.key, tools.key, knobs.rg].join('|');
  const tick = tools.on('vg') ? Math.floor((performance.now() / 1000) * DRIFT_HZ) : 0, fresh = key !== benchKey;
  if (!fresh && `${tick}` === last) return false;
  last = `${tick}`;
  if (fresh) { const vinNow = `${tools.volts('vin')}`; moved = vinNow === lastVin ? 'gate' : 'anode'; lastVin = vinNow; benchKey = key; }
  if (guessKey !== w.key) { guess = { on: undefined, off: undefined }; guessKey = w.key; }

  const fixed: Elem[] = [lamp(of['lamp:a'], of['lamp:b']), resistor(of.VGP, of.IGP, rg(knobs.rg) * (1 - wander(tick / DRIFT_HZ))), gate(of.G, of.K)];
  fixed.push(...tools.elems);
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
  live = {
    on, latched, ia: now.ia, ig: now.ig, vak: v('A', 'K'), open, vbo,
    lampV: v('lamp:a', 'lamp:b'), lampI: fixed[0].i(v('lamp:a', 'lamp:b')),
    psu: { vin: tools.psu('vin', v), vg: tools.psu('vg', v) },
    meters: { m1: tools.meter('m1', v), m2: tools.meter('m2', v), m3: tools.meter('m3', v) },
  };
  if (fresh || was.on !== on) useScr.setState((s) => ({ tick: s.tick + 1 }));
  return true;
}

// ------------------------------------------------------------ what the instruments show
export const psuDisplay = (id: PsuId) => psuShows(live.psu[id as 'vin' | 'vg']);
export function meterReading(m: MeterId, st: DmmState, wobble = 0): MeterReading { step(); return meterShows(live.meters[m], st, wobble); }

// ------------------------------------------------------------ shared bench interface (no oscilloscope here)
export const syncKit = () => { step(); };
export const tipSource = (): Source | null => null;
export const scopeInfo = (): { ch1: string | null; ch2: string | null; ground: 'ok' | 'off' | 'none' } => ({ ch1: null, ch2: null, ground: 'none' });
