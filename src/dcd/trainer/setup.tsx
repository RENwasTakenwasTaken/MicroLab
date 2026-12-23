// Setup guides of the digital trainer's experiments: each step is read from the bench as it is now.
// Expt 1: the adders are recognised from what the LEDs compute, so any correct circuit counts, whichever gates
// it is built from.

import { useEffect, useMemo, useState } from 'react';
import type { GuideData } from '../../pce/Guide.tsx';
import { kitPowered, mainsIn, usePce } from '../../pce/store.ts';
import { ADDER, IC, zifPin } from './ics.ts';
import { ZIF_IDS } from './layout.ts';
import { buildNets, solve } from './logic.ts';
import { analyze, findAdder, findBinaryAdders, switches } from './signals.ts';
import { seated, useDt } from './state.ts';

const GATE_ICS: [string, string][] = [['7400', 'NAND'], ['7408', 'AND'], ['7432', 'OR'], ['7486', 'EX-OR'], ['7402', 'NOR'], ['7404', 'NOT']];
const rowsOf = (type: string) => (type === '7404' ? 2 : 4);

/** The board as it stands, with the warnings, the foot line and the power step every guide has. */
export function useBoard() {
  const plugs = usePce((s) => s.plugs);
  const knobs = usePce((s) => s.knobs);
  const powerSw = usePce((s) => s.powerSw);
  const power = usePce((s) => kitPowered(s)), mains = usePce((s) => mainsIn(s));
  const ics = useDt((s) => s.ics), open = useDt((s) => s.open), hand = useDt((s) => s.hand);
  const a = useMemo(() => analyze(plugs, seated({ ics, open }), power), [plugs, ics, open, power]);
  const sw = switches(knobs);
  const loose = ZIF_IDS.filter((z) => ics[z] && open[z]);
  const placed = ZIF_IDS.filter((z) => ics[z] && !open[z]), fed = placed.filter((z) => a.powered[z]);
  const warn: string[] = [];
  if (a.short) warn.push('Short circuit: a cord joins VCC to GND, so the supply has shut down and nothing works. Take that cord out.');
  if (a.fights) warn.push('Two outputs are wired together and disagree (or an output is wired to a switch or the supply). Outputs must only go to inputs and LEDs.');
  if (a.unstable) warn.push('The circuit does not settle: an output feeds back into its own input through an odd number of inversions.');
  if (loose.length) warn.push(`${loose.map((z) => `IC ${ics[z]} in ${z.toUpperCase()}`).join(', ')} ${loose.length > 1 ? 'are' : 'is'} not locked in: the lever is still up, so the pins make no contact. Push the lever down.`);
  const unfed = power && !a.short ? placed.filter((z) => !a.powered[z]) : [];
  if (unfed.length) {
    const types = [...new Set(unfed.map((z) => ics[z]!))].map((t) => IC[t]);
    const how = types.map((d) => `${types.length > 1 ? `${d.id}: ` : ''}IC pin ${d.vcc} to VCC and pin ${d.gnd} to GND`).join('; ');
    warn.push(`${unfed.map((z) => `${z.toUpperCase()} (IC ${ics[z]})`).join(', ')} ${unfed.length > 1 ? 'have' : 'has'} no supply, so the outputs are dead. Wire ${how}.${types.some((d) => d.pins === 14) ? ' On a 14-pin IC, pin 14 is the top socket of the right-hand column.' : ''}`);
  }
  if (a.openInputs.length) warn.push(`A gate in ${a.openInputs.join(', ')} has an input left open. An open TTL input reads 1, so the output may not be what you expect.`);
  if (placed.length && !power) warn.push('The trainer is off: nothing lights. Mains plug in the wall socket, then the red POWER rocker.');

  const foot = <>
      Trainer: <b className={power ? '' : 'c-err'}>{power ? 'powered' : mains ? 'switched off' : 'no mains'}</b>
      {' · '}in hand: <b>{hand ? `IC ${hand}` : 'nothing'}</b>
      {' · '}sockets: <b>{placed.length + loose.length ? ZIF_IDS.filter((z) => ics[z]).map((z) => `${z.toUpperCase()} ${ics[z]}${open[z] ? ' (lever up)' : ''}`).join(', ') : 'empty'}</b>
    </>;
  const powerStep = { key: 'power', done: power, body: <>
        Power the trainer <span className="dim">(wall socket behind the bench, on the left)</span>
        <ul className="wf-sub">
          <li className={mains ? 'ok' : ''}>Mains plug → wall socket</li>
          <li className={powerSw ? 'ok' : ''}>POWER rocker ON (it lights)</li>
        </ul>
      </> };
  return { plugs, a, sw, ics, open, on: power, placed, fed, warn, foot, power: powerStep };
}

/** Remembers what has been seen on the bench: a step stays ticked after its circuit is changed. */
export function useSeen(now: Record<string, boolean>) {
  const [seen, setSeen] = useState<Record<string, boolean>>({});
  useEffect(() => {
    const fresh = Object.keys(now).filter((k) => now[k] && !seen[k]);
    if (fresh.length) setSeen({ ...seen, ...Object.fromEntries(fresh.map((k) => [k, true])) });
  });
  const did = (k: string) => !!seen[k] || !!now[k];
  const count = (prefix: string) => new Set([...Object.keys(seen), ...Object.keys(now).filter((k) => now[k])].filter((k) => k.startsWith(prefix))).size;
  return { did, count };
}

export function useTrainerSetup(): GuideData {
  const { a, sw, placed, fed, warn, foot, power } = useBoard();
  const ha = useMemo(() => findAdder(a, 2), [a]), fa = useMemo(() => findAdder(a, 3), [a]);
  const combo = (list: number[]) => list.reduce((n, s, i) => n | (sw[s] << i), 0);

  const now: Record<string, boolean> = { ic: placed.length > 0, supply: fed.length > 0, ha: !!ha, fa: !!fa };
  for (const g of a.gates) now[`g:${g.type}:${combo(g.inputs)}`] = true;
  if (ha) now[`ha:${combo(ha.sw)}`] = true;
  if (fa) now[`fa:${combo(fa.sw)}`] = true;
  const { did, count } = useSeen(now);
  const gateDone = (t: string) => count(`g:${t}:`) >= rowsOf(t);

  const rows = (n: number, of: number) => `${Math.min(n, of)} of ${of} rows`;
  return {
    title: 'Expt 1 · Digital trainer, logic gates, adders',
    doneNote: 'All steps done: fill in the truth tables in the lab sheet and write the Boolean expressions for the sum and the carry.',
    warn,
    foot,
    steps: [
      power,
      { key: 'ic', done: did('ic'), body: <>Take an IC from the <a onClick={() => usePce.getState().setView('rack')}>component rack</a> and lock it in a ZIF socket
        <ul className="wf-sub">
          <li>Click a drawer to take the IC</li>
          <li>Pull the socket's lever up <span className="dim">(click the lever of U1 … U6)</span>, then click the socket</li>
          <li className={did('ic') ? 'ok' : ''}>Push the lever down to lock the IC in</li>
        </ul>
      </> },
      { key: 'supply', done: did('supply'), body: <>Give the IC its supply: <b>VCC</b> to pin 14 and <b>GND</b> to pin 7 <span className="dim">(point at a socket to see which pin it is; the chart in the lid has every IC)</span></> },
      { key: 'gates', done: GATE_ICS.every(([t]) => gateDone(t)), body: <>
        Verify each gate: inputs from two switches, output to an LED, try every row of the truth table
        <ul className="wf-sub">
          {GATE_ICS.map(([t, name]) => <li key={t} className={gateDone(t) ? 'ok' : ''}><b>{t}</b> {name}{t === '7402' ? <span className="dim"> (output pin comes first)</span> : null}: {rows(count(`g:${t}:`), rowsOf(t))}</li>)}
        </ul>
      </> },
      { key: 'ha', done: did('ha') && count('ha:') >= 4, body: <>
        Half adder: <b>Sum = A ⊕ B</b> and <b>Carry = A · B</b> on two LEDs
        <ul className="wf-sub">
          <li className={did('ha') ? 'ok' : ''}>Circuit gives the right sum and carry{ha ? <span className="dim"> (switches {ha.sw.join(', ')} → L{ha.sum}, L{ha.carry})</span> : null}</li>
          <li className={count('ha:') >= 4 ? 'ok' : ''}>Truth table tried: {rows(count('ha:'), 4)}</li>
        </ul>
      </> },
      { key: 'fa', done: did('fa') && count('fa:') >= 8, body: <>
        Full adder: <b>Sum = A ⊕ B ⊕ C<sub>in</sub></b> and <b>C<sub>out</sub> = AB + C<sub>in</sub>(A ⊕ B)</b>
        <ul className="wf-sub">
          <li className={did('fa') ? 'ok' : ''}>Circuit gives the right sum and carry{fa ? <span className="dim"> (switches {fa.sw.join(', ')} → L{fa.sum}, L{fa.carry})</span> : null}</li>
          <li className={count('fa:') >= 8 ? 'ok' : ''}>Truth table tried: {rows(count('fa:'), 8)}</li>
        </ul>
      </> },
    ],
  };
}

/** The settled levels of the wiring as it is now, by the pins of a 16-pin IC. */
function useLevels({ plugs, sw, ics, open, on }: ReturnType<typeof useBoard>) {
  const nets = useMemo(() => buildNets(plugs), [plugs]);
  const res = solve(nets, { on, sw, clk: 0, mono: 0, ics: seated({ ics, open }) }, new Map());
  const net = (z: string, pin: number) => nets.of.get(`${z}.p${zifPin(16, pin)}`)!;
  return { level: (z: string, pin: number) => res.level[net(z, pin)], wired: (z: string, pin: number) => nets.members[net(z, pin)].length > 1 };
}

/** Expt 2 (IC 74153 as a multiplexer): general steps that hold for any circuit built around the IC. */
export function useMuxSetup(): GuideData {
  const board = useBoard(), { a, ics, placed, warn, foot, power } = board;
  const { level, wired } = useLevels(board);
  const mux = placed.filter((z) => ics[z] === '74153'), fed = mux.filter((z) => a.powered[z]);
  const now: Record<string, boolean> = { ic: mux.length > 0, supply: fed.length > 0 };
  for (const z of fed) for (const [g, y] of [[1, 7], [15, 9]]) {
    const strobed = level(z, g) === 0, used = wired(z, y);
    const B = level(z, 2), A = level(z, 14);
    if (strobed) now.strobe = true;
    if (used) now.out = true;
    if (strobed && used && A !== null && B !== null) { now.select = true; now[`s:${B}${A}`] = true; }
  }
  const { did, count } = useSeen(now);
  const tried = count('s:');
  return {
    title: 'Expt 2 · IC 74153 as a multiplexer',
    doneNote: 'All steps done: compare what the LED showed with the truth table of your circuit.',
    warn, foot,
    steps: [
      power,
      { key: 'ic', done: did('ic'), body: <>Take a <b>74153</b> from the <a onClick={() => usePce.getState().setView('rack')}>component rack</a> and lock it in a ZIF socket <span className="dim">(lever up, IC in, lever down)</span></> },
      { key: 'supply', done: did('supply'), body: <>Give the IC its supply: <b>VCC</b> to pin 16 and <b>GND</b> to pin 8</> },
      { key: 'strobe', done: did('strobe'), body: <>Enable the multiplexer: its strobe <b>1G</b> (pin 1) or <b>2G</b> (pin 15) LOW <span className="dim">(left open or HIGH, that half's output stays 0)</span></> },
      { key: 'wire', done: did('select') && did('out'), body: <>
        Wire the circuit
        <ul className="wf-sub">
          <li className={did('select') ? 'ok' : ''}>Select lines <b>B</b> (pin 2) and <b>A</b> (pin 14) from logic switches</li>
          <li>Data inputs from switches, VCC or GND, as your circuit needs</li>
          <li className={did('out') ? 'ok' : ''}>Output <b>1Y</b> (pin 7) or <b>2Y</b> (pin 9) to an LED, or to the next gate</li>
        </ul>
      </> },
      { key: 'try', done: tried >= 4, body: <>Verify: step the select lines through every combination and watch the output: {tried} of 4 tried</> },
    ],
  };
}

/** Expt 3 (IC 74138 as a decoder / demultiplexer): general steps that hold for any circuit built around the IC. */
export function useDecoderSetup(): GuideData {
  const board = useBoard(), { a, ics, placed, warn, foot, power } = board;
  const { level, wired } = useLevels(board);
  const dec = placed.filter((z) => ics[z] === '74138'), fed = dec.filter((z) => a.powered[z]);
  const now: Record<string, boolean> = { ic: dec.length > 0, supply: fed.length > 0 };
  for (const z of fed) {
    const enabled = level(z, 6) === 1 && level(z, 4) === 0 && level(z, 5) === 0;
    const used = [15, 14, 13, 12, 11, 10, 9, 7].some((p) => wired(z, p)), cba = [3, 2, 1].map((p) => level(z, p));
    if (enabled) now.enable = true;
    if (used) now.out = true;
    if (cba.every((v) => v !== null)) { now.select = true; if (enabled && used) now[`s:${cba.join('')}`] = true; }
  }
  const { did, count } = useSeen(now);
  const tried = count('s:');
  return {
    title: 'Expt 3 · IC 74138 as a decoder / demultiplexer',
    doneNote: 'All steps done: compare what the LEDs showed with the truth table of your circuit.',
    warn, foot,
    steps: [
      power,
      { key: 'ic', done: did('ic'), body: <>Take a <b>74138</b> from the <a onClick={() => usePce.getState().setView('rack')}>component rack</a> and lock it in a ZIF socket <span className="dim">(lever up, IC in, lever down)</span></> },
      { key: 'supply', done: did('supply'), body: <>Give the IC its supply: <b>VCC</b> to pin 16 and <b>GND</b> to pin 8</> },
      { key: 'enable', done: did('enable'), body: <>Enable the decoder: <b>G1</b> (pin 6) HIGH, <b>G2A</b> (pin 4) and <b>G2B</b> (pin 5) LOW <span className="dim">(otherwise every output stays HIGH)</span></> },
      { key: 'wire', done: did('select') && did('out'), body: <>
        Wire the circuit
        <ul className="wf-sub">
          <li className={did('select') ? 'ok' : ''}>Inputs <b>C</b> (pin 3, MSB), <b>B</b> (pin 2) and <b>A</b> (pin 1) from logic switches</li>
          <li className={did('out') ? 'ok' : ''}>Outputs to LEDs, or the minterms you need to gates <span className="dim">(outputs are active LOW: NAND them for a sum of minterms; two 7408 ANDs and a 7400 NAND make a 4-input NAND)</span></li>
        </ul>
      </> },
      { key: 'try', done: tried >= 8, body: <>Verify: step C B A through every combination and watch the output: {tried} of 8 tried</> },
    ],
  };
}

/** Expt 4 (IC 7483): both circuits are recognised from how the board answers to the switches (see findBinaryAdders). */
export function useBcdAdderSetup(): GuideData {
  const board = useBoard(), { plugs, a, sw, ics, open, on, placed, foot, power } = board;
  const { level, wired } = useLevels(board);
  const uses = useMemo(() => findBinaryAdders(plugs, seated({ ics, open }), on), [plugs, ics, open, on]);
  const add = placed.filter((z) => ics[z] === '7483'), fed = add.filter((z) => a.powered[z]);
  const warn = [...board.warn];
  const inputs: [number, string][] = [...ADDER.a.map((p, i): [number, string] => [p, `A${i + 1}`]), ...ADDER.b.map((p, i): [number, string] => [p, `B${i + 1}`]), [ADDER.c0, 'C0']];
  for (const z of fed) {
    if (!ADDER.s.some((p) => wired(z, p))) continue;
    const loose = inputs.filter(([p]) => !wired(z, p));
    if (loose.length) warn.push(`7483 in ${z.toUpperCase()}: ${loose.map(([p, n]) => `${n} (pin ${p})`).join(', ')} left open. An open TTL input reads 1, so the sum comes out too high: wire what you do not use to GND.`);
  }

  const now: Record<string, boolean> = { ic: add.length > 0, supply: fed.length > 0, bcd: uses.some((u) => u.bcd) };
  const value = (list: number[]) => list.reduce((n, s, i) => n | (sw[s] << i), 0);
  for (const u of uses) {
    const A = value(u.a), B = value(u.b), carry = level(u.zif, ADDER.c0) === 0 ? 0 : 1;
    now.in = true;
    if (u.shown) now.out = true;
    if (u.m !== null) now.mode = true;
    if (u.shown && u.m !== null) {
      if (sw[u.m]) { if (B > 0) now[A >= B ? 'sub:pos' : 'sub:neg'] = true; }
      else if (A > 0 && B > 0) now[A + B > 15 ? 'add:high' : 'add:low'] = true;
    }
    if (u.bcd) {
      const sum = A + B + carry;
      if (A > 9 || B > 9) warn.push(`${[A, B].filter((v) => v > 9).join(' and ')} is not a BCD digit: set A and B between 0 and 9.`);
      else if (A > 0 && B > 0) now[sum < 10 ? 'bcd:ok' : sum < 16 ? 'bcd:invalid' : 'bcd:carry'] = true;
    }
  }
  const { did } = useSeen(now);
  const li = (key: string, body: React.ReactNode) => <li className={did(key) ? 'ok' : ''}>{body}</li>;
  const all = (...keys: string[]) => keys.every(did);
  const as = uses.find((u) => u.m !== null), named = (list: number[]) => [...list].reverse().join(' ');
  return {
    title: 'Expt 4 · IC 7483: adder / subtractor, BCD adder',
    doneNote: 'All steps done: compare what the LEDs showed with your truth tables.',
    warn, foot,
    steps: [
      power,
      { key: 'ic', done: did('ic'), body: <>Take a <b>7483</b> from the <a onClick={() => usePce.getState().setView('rack')}>component rack</a> and lock it in a ZIF socket <span className="dim">(lever up, IC in, lever down)</span></> },
      { key: 'supply', done: did('supply'), body: <>Give the IC its supply: <b>VCC</b> to pin <b>5</b> and <b>GND</b> to pin <b>12</b> <span className="dim">(not the corner pins on this IC)</span></> },
      { key: 'as', done: all('in', 'mode', 'out'), body: <>
        Wire the 4-bit adder / subtractor <span className="dim">(with a 7486)</span>
        <ul className="wf-sub">
          {li('in', <>Four switches to <b>A4 A3 A2 A1</b> (pins 1, 3, 8, 10), four for <b>B4 B3 B2 B1</b> (pins 16, 4, 7, 11){as ? <span className="dim"> (A: {named(as.a)}, B: {named(as.b)})</span> : null}</>)}
          {li('mode', <>Mode switch <b>M</b> to <b>C0</b> (pin 13), and each B bit through an EX-OR with M{as ? <span className="dim"> (M: switch {as.m})</span> : null}</>)}
          {li('out', <><b>Σ4 Σ3 Σ2 Σ1</b> (pins 15, 2, 6, 9) and <b>C4</b> (pin 14) to LEDs</>)}
        </ul>
      </> },
      { key: 'try', done: all('add:low', 'add:high', 'sub:pos', 'sub:neg'), body: <>
        Verify it
        <ul className="wf-sub">
          {li('add:low', <>M = 0, a sum up to 15</>)}
          {li('add:high', <>M = 0, a sum above 15 <span className="dim">(C4 lights)</span></>)}
          {li('sub:pos', <>M = 1, A ≥ B <span className="dim">(C4 lights, Σ is A − B)</span></>)}
          {li('sub:neg', <>M = 1, A &lt; B <span className="dim">(C4 dark, Σ is the 2&apos;s complement of B − A)</span></>)}
        </ul>
      </> },
      { key: 'bcd', done: did('bcd'), body: <>
        Wire the 1-digit BCD adder <span className="dim">(two 7483s, a 7408 and a 7432)</span>
        <ul className="wf-sub">
          <li>First 7483 adds the two digits</li>
          <li>Carry = <b>C4 + Σ4·Σ3 + Σ4·Σ2</b> of the first 7483</li>
          <li>Second 7483 adds 0110 when the carry is 1 <span className="dim">(carry to B3 and B2, GND to B4, B1 and C0)</span></li>
          {li('bcd', <>Result on LEDs or the displays is right for all 100 pairs of digits</>)}
        </ul>
      </> },
      { key: 'trybcd', done: all('bcd:ok', 'bcd:invalid', 'bcd:carry'), body: <>
        Verify it with digits 0 to 9
        <ul className="wf-sub">
          {li('bcd:ok', <>A sum up to 9 <span className="dim">(no correction)</span></>)}
          {li('bcd:invalid', <>A sum from 10 to 15 <span className="dim">(not a BCD code: 6 is added)</span></>)}
          {li('bcd:carry', <>A sum from 16 to 18 <span className="dim">(C4 of the first 7483 is 1)</span></>)}
        </ul>
      </> },
    ],
  };
}
