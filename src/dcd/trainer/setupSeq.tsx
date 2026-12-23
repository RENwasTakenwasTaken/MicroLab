// Setup guides of the practicals with memory: Expt 5 (J-K flip-flops), 6 (counter ICs), 7 (shift register). Counters
// are recognised from how a copy of the board goes on when its clock keeps pulsing (see cycles.ts).

import { useEffect, useState, type ReactNode } from 'react';
import type { GuideData } from '../../pce/Guide.tsx';
import { usePce } from '../../pce/store.ts';
import { counts, direction, type Cycle } from './cycles.ts';
import { IC, zifPin } from './ics.ts';
import type { ZifId } from './layout.ts';
import { useBoard, useSeen } from './setup.tsx';
import { running, type Running } from './signals.ts';

/** The board in operation, looked at five times a second. */
function useRunning(): Running {
  const [r, setR] = useState(running);
  useEffect(() => {
    let last = '';
    const id = setInterval(() => {
      const now = running(), key = JSON.stringify([now.res.nets.key, now.res.level, now.q, now.edges.size, now.cycles.map((c) => c.period)]);
      if (key !== last) { last = key; setR(now); }
    }, 200);
    return () => clearInterval(id);
  }, []);
  return r;
}

/** A counter made of the ICs of one type, on its own even when another circuit runs beside it. */
interface Counter { n: number; zifs: ZifId[]; words: string[]; /** joint state of its ICs after each pulse */ q: number[][]; /** every state looks different on the LEDs or displays */ shown: boolean }
function counterOf(cycles: Cycle[], type: string, ics: Record<ZifId, string | null>): Counter | null {
  let best: Counter | null = null;
  for (const c of cycles) {
    const zifs = (Object.keys(c.q) as ZifId[]).filter((z) => ics[z] === type && new Set(c.q[z]).size > 1);
    if (!zifs.length) continue;
    const q = c.words.map((_, i) => zifs.map((z) => c.q[z]![i])), key = q.map((x) => x.join());
    let n = 1;
    while (n < c.period && !(c.period % n === 0 && key.every((k, i) => k === key[i % n]))) n++;
    if (!best || n > best.n) best = { n, zifs, q: q.slice(0, n), words: c.words.slice(0, n), shown: new Set(c.words.slice(0, n)).size === n };
  }
  return best;
}

function useSeqBoard(type: string) {
  const board = useBoard(), run = useRunning();
  const zifs = board.placed.filter((z) => board.ics[z] === type), fed = zifs.filter((z) => board.a.powered[z]);
  const at = (z: ZifId, pin: number) => run.res.nets.of.get(`${z}.p${zifPin(IC[board.ics[z]!].pins, pin)}`)!;
  return {
    ...board, run, zifs, fed,
    level: (z: ZifId, pin: number) => (run.res.level[at(z, pin)] === 0 ? 0 : 1),
    wired: (z: ZifId, pin: number) => run.res.nets.members[at(z, pin)].length > 1,
    counter: (t = type) => counterOf(run.cycles, t, board.ics),
  };
}
const list = (did: (k: string) => boolean) => (key: string, body: ReactNode) => <li className={did(key) ? 'ok' : ''}>{body}</li>;
const icStep = (done: boolean, type: string) => ({ key: `ic${type}`, done, body: <>Take a <b>{type}</b> from the <a onClick={() => usePce.getState().setView('rack')}>component rack</a> and lock it in a ZIF socket <span className="dim">(lever up, IC in, lever down)</span></> });
const supplyStep = (done: boolean, type: string, note = '') => ({ key: `supply${type}`, done, body: <>Give the IC its supply: <b>VCC</b> to pin <b>{IC[type].vcc}</b> and <b>GND</b> to pin <b>{IC[type].gnd}</b>{note && <span className="dim"> {note}</span>}</> });
const CLOCK = <span className="dim">(astable at 1 Hz to watch it, or the monostable button for one pulse at a time)</span>;

/** Marks the states of a counter as they turn up on the LEDs, and says how many have. */
function mark(now: Record<string, boolean>, tag: string, c: Counter | null, word: string) {
  if (c?.shown && c.words.includes(word)) now[`${tag}:${c.n}:${word}`] = true;
}
const met = (did: (k: string) => boolean, tag: string, c: Counter | null) => (c?.shown ? c.words.filter((w) => did(`${tag}:${c.n}:${w}`)).length : 0);

/** Expt 5: J-K flip-flops (IC 7476) as a counter. */
export function useJkSetup(): GuideData {
  const b = useSeqBoard('7476'), { fed, run } = b;
  const c = b.counter(), dir = c?.shown ? direction(c.words) : null;
  const now: Record<string, boolean> = {
    ic: b.zifs.length > 0, supply: fed.length > 0,
    free: fed.some((z) => [[1, 2, 3], [6, 7, 8]].some(([clk, pre, clr]) => b.wired(z, clk) && b.level(z, pre) === 1 && b.level(z, clr) === 1)),
    count: !!c && c.n >= 3 && c.shown,
  };
  for (const e of run.edges) now[e] = true;
  if (now.count) mark(now, 'jk5', c, run.word);
  const { did } = useSeen(now), li = list(did), seen = now.count ? met(did, 'jk5', c) : 0;
  const { did: full } = useSeen({ all: !!now.count && seen === c!.n });
  return {
    title: 'Expt 5 · Counters with J-K flip-flops (IC 7476)',
    doneNote: 'All steps done: compare the states you saw with the count sequence of your design.',
    warn: b.warn, foot: b.foot,
    steps: [
      b.power, icStep(did('ic'), '7476'), supplyStep(did('supply'), '7476', '(not the corner pins on this IC)'),
      { key: 'free', done: did('free'), body: <>Clock to <b>CLK</b> (pin 1 or 6), and <b>PRE</b> (pins 2, 7) and <b>CLR</b> (pins 3, 8) HIGH <span className="dim">(they are active LOW; take CLR to a switch to be able to reset)</span></> },
      { key: 'table', done: ['jk:00', 'jk:01', 'jk:10', 'jk:11'].every(did), body: <>
        Verify one flip-flop: J and K from switches, Q to an LED, then a clock pulse <span className="dim">(Q changes on the falling edge)</span>
        <ul className="wf-sub">
          {li('jk:00', <>J K = 0 0: no change</>)}
          {li('jk:01', <>J K = 0 1: reset</>)}
          {li('jk:10', <>J K = 1 0: set</>)}
          {li('jk:11', <>J K = 1 1: toggle</>)}
        </ul>
      </> },
      { key: 'count', done: did('count'), body: <>
        Wire your counter, each Q to an LED {CLOCK}
        {now.count ? <div className="dim">Your circuit repeats after {c!.n} pulses: MOD-{c!.n}{dir ? `, counts ${dir.up ? 'up' : 'down'} (LEDs, MSB first: ${dir.msbFirst.map((l) => `L${l}`).join(' ')})` : ''}</div>
          : c && !c.shown && c.n > 1 ? <div className="dim">It runs, but some states look alike: take every Q to an LED</div> : null}
      </> },
      { key: 'watch', done: full('all'), body: <>Clock it through the whole sequence{now.count ? <>: {seen} of {c!.n} states seen</> : null}</> },
    ],
  };
}

/** Expt 6: counter ICs 7490 (MOD-N, MOD-NN) and 74191 (up / down). */
export function useCounterSetup(): GuideData {
  const b = useSeqBoard('7490'), { run } = b, warn = [...b.warn];
  const zifs191 = b.placed.filter((z) => b.ics[z] === '74191'), fed191 = zifs191.filter((z) => b.a.powered[z]);
  const c90 = b.counter(), c191 = b.counter('74191');
  const step = c191 && c191.zifs.length === 1 ? counts(c191.q.map((x) => x[0])) : 0;
  const one = c90?.zifs.length === 1 && c90.shown ? c90 : null, two = c90 && c90.zifs.length > 1 && c90.n > 10 && c90.shown ? c90 : null;
  const ud = c191 && c191.shown && c191.n > 2 && step ? c191 : null;
  const now: Record<string, boolean> = {
    ic: b.zifs.length > 0, supply: b.fed.length > 0,
    r0: b.fed.some((z) => !(b.level(z, 2) && b.level(z, 3)) && !(b.level(z, 6) && b.level(z, 7))),
    ten: one?.n === 10, n: !!one && one.n < 10 && one.n > 2, nn: !!two,
    ic191: zifs191.length > 0, supply191: fed191.length > 0,
    en: fed191.some((z) => !b.level(z, 4) && b.level(z, 11) === 1),
    up: !!ud && step > 0, down: !!ud && step < 0, load: !!ud && ud.n < 16,
  };
  mark(now, 'c90', one ?? two, run.word); mark(now, 'c191', ud, run.word);
  for (const z of b.fed) {
    const held = [[2, 3, 'R0(1) and R0(2)', 'reset to 0'], [6, 7, 'R9(1) and R9(2)', 'set to 9']] as const;
    for (const [p, q, name, what] of held) if (!b.wired(z, p) && !b.wired(z, q)) warn.push(`7490 in ${z.toUpperCase()}: ${name} (pins ${p}, ${q}) are left open and read 1, so the counter is held ${what}. Wire at least one of the two to GND.`);
  }
  const { did } = useSeen(now), li = list(did);
  const seen = (tag: string, c: Counter | null) => (c ? <span className="dim"> · {met(did, tag, c)} of {c.n} states seen</span> : null);
  return {
    title: 'Expt 6 · Counter ICs 7490 and 74191',
    doneNote: 'All steps done: compare the states you saw with the count sequence of your design.',
    warn, foot: b.foot,
    steps: [
      b.power, icStep(did('ic'), '7490'), supplyStep(did('supply'), '7490', '(a 14-pin IC with its supply on pins 5 and 10)'),
      { key: 'r0', done: did('r0'), body: <>Let it count: <b>R0(1), R0(2)</b> (pins 2, 3) and <b>R9(1), R9(2)</b> (pins 6, 7) must not both be HIGH in either pair <span className="dim">(GND the ones you do not use)</span></> },
      { key: 'n', done: did('ten') && did('n'), body: <>
        Count with one 7490: clock to <b>CLK A</b> (pin 14), <b>QA</b> (pin 12) to <b>CLK B</b> (pin 1), QD QC QB QA (pins 11, 8, 9, 12) to LEDs or a display {CLOCK}
        <ul className="wf-sub">
          {li('ten', <>MOD-10{now.ten ? seen('c90', one) : null}</>)}
          {li('n', <>MOD-N: the count N resets it through R0(1) · R0(2){now.n ? <span className="dim"> (yours: MOD-{one!.n})</span> : null}{now.n ? seen('c90', one) : null}</>)}
        </ul>
      </> },
      { key: 'nn', done: did('nn'), body: <>
        MOD-NN: a second 7490 for the tens, clocked by <b>QD</b> of the first; decode NN and reset both <span className="dim">(a 7408 joins the outputs)</span>
        {two ? <div className="dim">Yours: MOD-{two.n}{seen('c90', two)}</div> : null}
      </> },
      icStep(did('ic191'), '74191'), supplyStep(did('supply191'), '74191'),
      { key: 'en', done: did('en'), body: <>Let it count: <b>ENABLE</b> (pin 4) LOW and <b>LOAD</b> (pin 11) HIGH</> },
      { key: 'ud', done: did('up') && did('down') && did('load'), body: <>
        Up / down counter: clock to pin 14, <b>DOWN/UP</b> (pin 5) from a switch, QD QC QB QA (pins 7, 6, 2, 3) to LEDs
        <ul className="wf-sub">
          {li('up', <>DOWN/UP LOW: counts up{now.up ? <span className="dim"> (MOD-{ud!.n})</span> : null}{now.up ? seen('c191', ud) : null}</>)}
          {li('down', <>DOWN/UP HIGH: counts down{now.down ? <span className="dim"> (MOD-{ud!.n})</span> : null}{now.down ? seen('c191', ud) : null}</>)}
          {li('load', <>MOD-N: decode the count after the last one and take it to LOAD, with the first count on DATA D C B A (pins 9, 10, 1, 15)</>)}
        </ul>
      </> },
    ],
  };
}

const rotate = (q: number, right: boolean, twist: number) => (right ? ((q << 1) & 15) | (((q >> 3) & 1) ^ twist) : (q >> 1) | (((q & 1) ^ twist) << 3));
/** Expt 7: ring and twisted ring counters with the shift register 74194. */
export function useShiftSetup(): GuideData {
  const b = useSeqBoard('74194'), { fed, run } = b, warn = [...b.warn];
  const c = b.counter(), q = c?.zifs.length === 1 ? c.q.map((x) => x[0]) : [];
  const goes = (twist: number) => q.length > 1 && [true, false].some((right) => q.every((v, i) => q[(i + 1) % q.length] === rotate(v, right, twist)));
  const ring = !!c?.shown && q.length === 4 && goes(0), twisted = !!c?.shown && q.length === 8 && goes(1) && q.includes(0);
  if (q.length === 8 && goes(1) && !q.includes(0)) warn.push('The twisted ring runs through the eight states that do not belong to it: clear the register (CLR LOW, then HIGH) and start again.');
  const now: Record<string, boolean> = {
    ic: b.zifs.length > 0, supply: fed.length > 0, free: fed.some((z) => b.level(z, 1) === 1 && b.wired(z, 11)),
    ring, twisted,
  };
  for (const e of run.edges) now[e] = true;
  mark(now, 'ring', ring ? c : null, run.word); mark(now, 'twist', twisted ? c : null, run.word);
  const { did } = useSeen(now), li = list(did);
  const nr = ring ? met(did, 'ring', c) : 0, nt = twisted ? met(did, 'twist', c) : 0;
  const { did: full } = useSeen({ ring: nr === 4, twist: nt === 8 });
  return {
    title: 'Expt 7 · Shift register IC 74194: ring and twisted ring counters',
    doneNote: 'All steps done: compare the states you saw with the state tables of the two counters.',
    warn, foot: b.foot,
    steps: [
      b.power, icStep(did('ic'), '74194'), supplyStep(did('supply'), '74194'),
      { key: 'free', done: did('free'), body: <>Clock to <b>CLK</b> (pin 11) and <b>CLR</b> (pin 1) HIGH; QA QB QC QD (pins 15, 14, 13, 12) to LEDs {CLOCK}</> },
      { key: 'modes', done: did('sr:11') && (did('sr:01') || did('sr:10')), body: <>
        Mode inputs <b>S1</b> (pin 10) and <b>S0</b> (pin 9) from switches; each acts on the next rising edge
        <ul className="wf-sub">
          {li('sr:11', <>S1 S0 = 1 1: loads A B C D (pins 3, 4, 5, 6)</>)}
          {li('sr:01', <>S1 S0 = 0 1: shifts right, SR (pin 2) enters at QA</>)}
          {li('sr:10', <>S1 S0 = 1 0: shifts left, SL (pin 7) enters at QD <span className="dim">(optional)</span></>)}
        </ul>
      </> },
      { key: 'ring', done: full('ring'), body: <>
        Ring counter: <b>QD</b> to <b>SR</b>; load 1 0 0 0, then shift right
        <ul className="wf-sub">
          {li('ring', <>The pattern goes round in 4 pulses{ring ? <span className="dim"> · {nr} of 4 states seen</span> : null}</>)}
        </ul>
      </> },
      { key: 'twist', done: full('twist'), body: <>
        Twisted ring (Johnson) counter: <b>QD</b> through a 7404 to <b>SR</b>; clear, then shift right
        <ul className="wf-sub">
          {li('twisted', <>It goes round in 8 pulses, from 0 0 0 0{twisted ? <span className="dim"> · {nt} of 8 states seen</span> : null}</>)}
        </ul>
      </> },
    ],
  };
}
