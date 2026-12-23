// How a sequential circuit on the trainer goes on: a copy of the board is pulsed until its ICs come back to
// a state they have been in. The setup guides read the modulus of a counter, its direction and the
// pattern of a ring counter from this, so any correct circuit counts, however it is wired.

import { IC, zifPin } from './ics.ts';
import { ZIF_IDS, type ZifId } from './layout.ts';
import { solve, type Frame, type Memo, type Nets, type Solved } from './logic.ts';

export interface Cycle {
  /** what is pulsed: the astable clock, the monostable, or a switch wired to a clock pin */
  source: 'clk' | 'mono' | number;
  /** pulses until everything repeats */
  period: number;
  /** what the LEDs and displays show after each pulse of the period */
  words: string[];
  /** state of each IC with memory after each pulse of the period */
  q: Partial<Record<ZifId, number[]>>;
  /** every state on the way in and round the cycle, as JSON of { socket: state } */
  states: Set<string>;
}

/** Levels of the twelve LEDs (L0 first), then the codes of the left and the right display (D C B A). */
export function word(r: Solved): string {
  const lv = (id: string) => r.level[r.nets.of.get(id)!];
  const code = (s: string) => ['d', 'c', 'b', 'a'].map((p) => (lv(`seg.${s}.${p}`) === 0 ? 0 : 1)).join('');
  return `${Array.from({ length: 12 }, (_, n) => (lv(`led.${n}`) === 1 ? 1 : 0)).join('')} ${code('l')} ${code('r')}`;
}

/** Two decade counters go round in 100; anything longer than this is not one of the practicals. */
const LIMIT = 260;

export function findCycles(nets: Nets, now: Frame, state: Memo): Cycle[] {
  if (!now.on) return [];
  const base = solve(nets, now, new Map(state));
  const mem = ZIF_IDS.filter((z) => base.powered[z] && now.ics[z] && IC[now.ics[z]!].memory);
  if (!mem.length || base.short) return [];
  const used = (id: string) => nets.members[nets.of.get(id)!].length > 1;
  const clockNets = new Set(mem.flatMap((z) => { const d = IC[now.ics[z]!]; return d.memory!.clocks.map((p) => nets.of.get(`${z}.p${zifPin(d.pins, p)}`)!); }));
  const sources: Cycle['source'][] = [
    ...(used('clk.out') ? ['clk' as const] : []), ...(used('mono.pos') || used('mono.neg') ? ['mono' as const] : []),
    ...now.sw.map((_, i) => i).filter((i) => clockNets.has(nets.of.get(`sw.${i}`)!)),
  ];
  return sources.flatMap((source): Cycle[] => {
    const mine: Memo = new Map(state);
    const at = (v: 0 | 1): Frame => (source === 'clk' ? { ...now, clk: v } : source === 'mono' ? { ...now, mono: v } : { ...now, sw: now.sw.map((x, i) => (i === source ? v : x)) });
    const words: string[] = [], qs: number[][] = [], seen = new Map<string, number>(), states = new Set<string>();
    const note = () => { const q = mem.map((z) => mine.get(`${z}.${now.ics[z]}.q`) ?? 0); states.add(JSON.stringify(Object.fromEntries(mem.map((z, i) => [z, q[i]])))); return q; };
    note(); solve(nets, at(0), mine); note();
    for (let n = 0; n < LIMIT; n++) {
      solve(nets, at(1), mine); note();
      const r = solve(nets, at(0), mine);
      if (r.unstable) return [];
      const q = note(), key = [...mine].map(([k, v]) => `${k}${v}`).join();
      if (seen.has(key)) {
        const from = seen.get(key)!;
        return [{ source, period: n - from, words: words.slice(from), q: Object.fromEntries(mem.map((z, i) => [z, qs.slice(from).map((x) => x[i])])), states }];
      }
      seen.set(key, n); words.push(word(r)); qs.push(q);
    }
    return [];
  });
}

/** Reads the LEDs that change as a binary number that goes up or down by one at a time; null when no order of the LEDs does. */
export function direction(words: string[]): { up: boolean; msbFirst: number[] } | null {
  const n = words.length, on = Array.from({ length: 12 }, (_, i) => i).filter((i) => words.some((w) => w[i] !== words[0][i]));
  if (n < 3 || on.length > 5) return null;
  const orders = (left: number[]): number[][] => (left.length ? left.flatMap((x) => orders(left.filter((y) => y !== x)).map((r) => [x, ...r])) : [[]]);
  for (const o of orders(on)) {
    const v = words.map((w) => o.reduce((sum, i, k) => sum | (+w[i] << k), 0)), step = counts(v);
    if (step) return { up: step > 0, msbFirst: [...o].reverse() };
  }
  return null;
}
/** +1 or -1 when the numbers go round one by one (with a single jump back), else 0. */
export function counts(v: number[]): 1 | -1 | 0 {
  const step = v.map((x, i) => v[(i + 1) % v.length] - x);
  return step.filter((d) => d === 1).length === v.length - 1 ? 1 : step.filter((d) => d === -1).length === v.length - 1 ? -1 : 0;
}
