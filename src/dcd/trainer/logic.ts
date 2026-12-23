// Logic engine of the digital trainer. Patch cords join sockets into nets; the supply, the switches,
// the two clocks and the outputs of powered ICs drive them; LEDs, displays and the voltmeter read them.
//
// Rules, as on the real board:
//  - an IC works only when its VCC pin is wired to VCC and its GND pin to GND;
//  - an input that nothing drives reads 1 (an open TTL input floats high);
//  - two outputs fighting on one net read 0, and the net is reported;
//  - VCC wired to GND is a short circuit: the supply shuts down and the trainer says so.
// Outputs settle by iteration, starting from where they were, so cross-coupled gates latch.
//
// ICs with memory see clock edges: a pass works out every net from the outputs as they stood, then every IC reads
// its inputs. So flip-flops on a common clock all take their inputs from before the edge, and a ripple counter
// changes one stage after another, with the short false counts that a real one has. An IC that has just been powered
// starts at 0 and ignores edges until the board has settled once.

import type { PcePlug } from '../../pce/kit.ts';
import { IC, works, zifPin, type IcDef } from './ics.ts';
import { SOCKS, ZIF_IDS, type ZifId } from './layout.ts';

export type Level = 0 | 1 | null;
export interface Nets { key: string; of: Map<string, number>; count: number; members: string[][] }
export interface Frame { on: boolean; sw: number[]; clk: 0 | 1; mono: 0 | 1; ics: Record<ZifId, string | null> }
export interface Solved {
  nets: Nets;
  /** level of each net (null: nothing drives it) and the voltage a meter would read on it */
  level: Level[]; volt: number[];
  short: boolean;
  /** nets where two drivers disagree */
  fights: number[];
  /** outputs kept changing: a ring of inverters, for instance */
  unstable: boolean;
  powered: Record<ZifId, boolean>;
}

/** Volts of each kind of driver, low and high. */
const V = { supply: [0, 5], sw: [0, 5], clk: [0.1, 4.4], ic: [0.2, 3.4] } as const;

const cordEnd = (p: PcePlug) => p.kind === 'sleeve' && p.id.endsWith(':a');
let cache: Nets | null = null;
/** Sockets joined by the cords (all VCC sockets are one node inside the board, and all GND sockets another). */
export function buildNets(plugs: Record<string, PcePlug>): Nets {
  const key = Object.values(plugs).map((p) => `${p.id}=${p.attachedTo ?? ''}`).join(';');
  if (cache?.key === key) return cache;
  const parent = new Map<string, string>();
  const find = (a: string): string => { const p = parent.get(a)!; if (p === a) return a; const r = find(p); parent.set(a, r); return r; };
  const join = (a: string, b: string) => { parent.set(find(a), find(b)); };
  for (const s of SOCKS) parent.set(s.id, s.id);
  for (const s of SOCKS) { if (s.kind === 'vcc') join(s.id, 'vcc.1'); if (s.kind === 'gnd') join(s.id, 'gnd.1'); }
  for (const p of Object.values(plugs)) {
    if (!cordEnd(p) || !p.attachedTo || !parent.has(p.attachedTo)) continue;
    const far = plugs[`${p.cable}:b`]?.attachedTo;
    if (far && parent.has(far)) join(p.attachedTo, far);
  }
  const index = new Map<string, number>(), of = new Map<string, number>(), members: string[][] = [];
  for (const s of SOCKS) {
    const r = find(s.id);
    if (!index.has(r)) { index.set(r, members.length); members.push([]); }
    of.set(s.id, index.get(r)!); members[index.get(r)!].push(s.id);
  }
  return (cache = { key, of, count: members.length, members });
}

const pinSock = (z: ZifId, type: string, pin: number) => `${z}.p${zifPin(IC[type].pins, pin)}`;

/**
 * What the ICs hold between calls, by keys that start with the socket and the IC ("u1.7476."): each output pin's level
 * ("3"), and for an IC with memory its state ("q") and the inputs as it last saw them, one bit per pin ("in").
 */
export type Memo = Map<string, number>;

interface Chip { z: ZifId; d: IcDef; key: string; /** net of each pin (index = pin number) */ at: number[]; outs: [number, string][] }
interface Plan { ics: string; vcc: number; gnd: number; sw: number[]; clk: number; pos: number; neg: number; chips: Chip[] }
const plans = new WeakMap<Nets, Plan>();
/** What stays the same from one solve to the next while the cords and the ICs do: who is powered, and which net each pin is on. */
function planOf(nets: Nets, ics: Frame['ics']): Plan {
  const key = ZIF_IDS.map((z) => ics[z] ?? '').join(), old = plans.get(nets);
  if (old?.ics === key) return old;
  const net = (id: string) => nets.of.get(id)!, vcc = net('vcc.1'), gnd = net('gnd.1');
  const chips = ZIF_IDS.flatMap((z): Chip[] => {
    const type = ics[z], d = type ? IC[type] : null;
    if (!d || !works(d) || net(pinSock(z, d.id, d.vcc)) !== vcc || net(pinSock(z, d.id, d.gnd)) !== gnd) return [];
    const k = `${z}.${d.id}.`;
    return [{ z, d, key: k, at: Array.from({ length: d.pins + 1 }, (_, p) => (p ? net(pinSock(z, d.id, p)) : -1)), outs: d.outPins.map((p) => [p, k + p]) }];
  });
  const plan = { ics: key, vcc, gnd, sw: Array.from({ length: 12 }, (_, i) => net(`sw.${i}`)), clk: net('clk.out'), pos: net('mono.pos'), neg: net('mono.neg'), chips };
  plans.set(nets, plan);
  return plan;
}

/**
 * One settled state of the board. `state` is updated in place: pass a fresh Map to evaluate the wiring as pure
 * combinational logic. `log` is told what each clock edge found on an IC's control inputs.
 */
export function solve(nets: Nets, f: Frame, state: Memo, log?: (what: string) => void): Solved {
  const n = nets.count, plan = planOf(nets, f.ics);
  const level: Level[] = new Array(n).fill(null), volt: number[] = new Array(n).fill(0);
  const powered = Object.fromEntries(ZIF_IDS.map((z) => [z, false])) as Record<ZifId, boolean>;
  const vccN = plan.vcc, gndN = plan.gnd;
  const out: Solved = { nets, level, volt, short: f.on && vccN === gndN, fights: [], unstable: false, powered };
  if (!f.on || out.short) return out;

  /** fixed drivers: [net, level, volts] */
  const fixed: [number, 0 | 1, number][] = [[vccN, 1, V.supply[1]], [gndN, 0, V.supply[0]]];
  f.sw.forEach((v, i) => fixed.push([plan.sw[i], v ? 1 : 0, V.sw[v ? 1 : 0]]));
  fixed.push([plan.clk, f.clk, V.clk[f.clk]], [plan.pos, f.mono, V.clk[f.mono]], [plan.neg, f.mono ? 0 : 1, V.clk[f.mono ? 0 : 1]]);

  const chips = plan.chips.map((c) => ({ ...c, fresh: !state.has(`${c.key}in`) }));
  for (const c of chips) powered[c.z] = true;
  // forget ICs that are gone or unpowered
  for (const k of [...state.keys()]) if (!chips.some((c) => k.startsWith(c.key))) state.delete(k);

  const fights = new Set<number>();
  const settle = () => {
    level.fill(null); volt.fill(0); fights.clear();
    const drive = (i: number, v: 0 | 1, volts: number, strong: boolean) => {
      if (level[i] === null) { level[i] = v; volt[i] = volts; return; }
      if (level[i] !== v) { fights.add(i); if (!strong) { if (i !== vccN && i !== gndN) { level[i] = 0; volt[i] = 0.4; } } }
    };
    for (const [i, v, volts] of fixed) drive(i, v, volts, true);
    for (const c of chips) for (const [p, k] of c.outs) {
      const v = state.get(k) as 0 | 1 | undefined;
      if (v !== undefined) drive(c.at[p], v, V.ic[v], false);
    }
  };
  let changed = true;
  for (let pass = 0; pass < 48 && changed; pass++) {
    settle();
    changed = false;
    for (const { d, key, fresh, at, outs } of chips) {
      const read = (pin: number) => (level[at[pin]] === 0 ? 0 : 1);
      let next: Record<number, 0 | 1>;
      if (d.memory) {
        let ins = 0;
        for (let p = 1; p <= d.pins; p++) ins |= read(p) << p;
        const last = fresh ? ins : state.get(`${key}in`)!, was = (pin: number) => ((last >> pin) & 1) as 0 | 1;
        const q = d.memory.next(read, was, state.get(`${key}q`) ?? 0);
        if (log && last !== ins) d.memory.edge?.(read, was).forEach(log);
        state.set(`${key}in`, ins); state.set(`${key}q`, q);
        next = d.memory.outputs(read, q);
      } else next = d.outputs!(read);
      for (const [p, k] of outs) if (state.get(k) !== next[p]) { state.set(k, next[p]); changed = true; }
    }
  }
  if (changed) { out.unstable = true; settle(); }
  out.fights = [...fights];
  return out;
}

/** Segments a to g the 7447 lights for a BCD input (15 is blank; 10 to 14 are its odd symbols). */
const SEG7447 = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'cdefg', 'abc', 'abcdefg', 'abcfg', 'deg', 'cdg', 'bfg', 'adfg', 'defg', ''];
export const segments = (code: number) => SEG7447[code & 15];
