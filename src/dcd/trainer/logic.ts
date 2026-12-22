// Logic engine of the digital trainer. Patch cords join sockets into nets; the supply, the switches,
// the two clocks and the outputs of powered ICs drive them; LEDs, displays and the voltmeter read them.
//
// Rules, as on the real board:
//  - an IC works only when its VCC pin is wired to VCC and its GND pin to GND;
//  - an input that nothing drives reads 1 (an open TTL input floats high);
//  - two outputs fighting on one net read 0, and the net is reported;
//  - VCC wired to GND is a short circuit: the supply shuts down and the trainer says so.
// Outputs settle by iteration, starting from where they were, so cross-coupled gates latch.

import type { PcePlug } from '../../pce/kit.ts';
import { IC, zifPin } from './ics.ts';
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
 * One settled state of the board. `state` holds the IC outputs from the last call (key "u1.3") and is
 * updated in place: pass a fresh Map to evaluate the wiring as pure combinational logic.
 */
export function solve(nets: Nets, f: Frame, state: Map<string, 0 | 1>): Solved {
  const n = nets.count, net = (id: string) => nets.of.get(id)!;
  const level: Level[] = new Array(n).fill(null), volt: number[] = new Array(n).fill(0);
  const powered = Object.fromEntries(ZIF_IDS.map((z) => [z, false])) as Record<ZifId, boolean>;
  const vccN = net('vcc.1'), gndN = net('gnd.1');
  const out: Solved = { nets, level, volt, short: f.on && vccN === gndN, fights: [], unstable: false, powered };
  if (!f.on || out.short) return out;

  /** fixed drivers: [net, level, volts] */
  const fixed: [number, 0 | 1, number][] = [[vccN, 1, V.supply[1]], [gndN, 0, V.supply[0]]];
  f.sw.forEach((v, i) => fixed.push([net(`sw.${i}`), v ? 1 : 0, V.sw[v ? 1 : 0]]));
  fixed.push([net('clk.out'), f.clk, V.clk[f.clk]], [net('mono.pos'), f.mono, V.clk[f.mono]], [net('mono.neg'), f.mono ? 0 : 1, V.clk[f.mono ? 0 : 1]]);

  const chips = ZIF_IDS.flatMap((z) => {
    const type = f.ics[z], d = type ? IC[type] : null;
    if (!d || !d.outputs) return [];
    powered[z] = net(pinSock(z, d.id, d.vcc)) === vccN && net(pinSock(z, d.id, d.gnd)) === gndN;
    return powered[z] ? [{ z, d }] : [];
  });
  // forget the outputs of ICs that are gone or unpowered
  const live = new Set(chips.flatMap(({ z, d }) => d.outPins.map((p) => `${z}.${p}`)));
  for (const k of [...state.keys()]) if (!live.has(k)) state.delete(k);

  const fights = new Set<number>();
  const settle = () => {
    level.fill(null); volt.fill(0); fights.clear();
    const drive = (i: number, v: 0 | 1, volts: number, strong: boolean) => {
      if (level[i] === null) { level[i] = v; volt[i] = volts; return; }
      if (level[i] !== v) { fights.add(i); if (!strong) { if (i !== vccN && i !== gndN) { level[i] = 0; volt[i] = 0.4; } } }
    };
    for (const [i, v, volts] of fixed) drive(i, v, volts, true);
    for (const { z, d } of chips) for (const p of d.outPins) {
      const v = state.get(`${z}.${p}`);
      if (v !== undefined) drive(net(pinSock(z, d.id, p)), v, V.ic[v], false);
    }
  };
  let changed = true;
  for (let pass = 0; pass < 24 && changed; pass++) {
    settle();
    changed = false;
    for (const { z, d } of chips) {
      const next = d.outputs!((pin) => (level[net(pinSock(z, d.id, pin))] === 0 ? 0 : 1));
      for (const p of d.outPins) {
        const k = `${z}.${p}`;
        if (state.get(k) !== next[p]) { state.set(k, next[p]); changed = true; }
      }
    }
  }
  if (changed) { out.unstable = true; settle(); }
  out.fights = [...fights];
  return out;
}

/** Segments a to g the 7447 lights for a BCD input (15 is blank; 10 to 14 are its odd symbols). */
const SEG7447 = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'cdefg', 'abc', 'abcdefg', 'abcfg', 'deg', 'cdg', 'bfg', 'adfg', 'defg', ''];
export const segments = (code: number) => SEG7447[code & 15];
