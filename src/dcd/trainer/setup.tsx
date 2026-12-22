// Setup guide of DCD Expt 1 (digital trainer): each step is read from the bench as it is now. The
// adders are recognised from what the LEDs compute, so any correct circuit counts, whichever gates
// it is built from.

import { useEffect, useMemo, useState } from 'react';
import type { GuideData } from '../../pce/Guide.tsx';
import { kitPowered, mainsIn, usePce } from '../../pce/store.ts';
import { IC } from './ics.ts';
import { ZIF_IDS } from './layout.ts';
import { analyze, findAdder, switches } from './signals.ts';
import { seated, useDt } from './state.ts';

const GATE_ICS: [string, string][] = [['7400', 'NAND'], ['7408', 'AND'], ['7432', 'OR'], ['7486', 'EX-OR'], ['7402', 'NOR'], ['7404', 'NOT']];
const rowsOf = (type: string) => (type === '7404' ? 2 : 4);

export function useTrainerSetup(): GuideData {
  const plugs = usePce((s) => s.plugs);
  const knobs = usePce((s) => s.knobs);
  const powerSw = usePce((s) => s.powerSw);
  const power = usePce((s) => kitPowered(s)), mains = usePce((s) => mainsIn(s));
  const ics = useDt((s) => s.ics), open = useDt((s) => s.open), hand = useDt((s) => s.hand);
  const a = useMemo(() => analyze(plugs, seated({ ics, open }), power), [plugs, ics, open, power]);
  const sw = switches(knobs);
  const ha = useMemo(() => findAdder(a, 2), [a]), fa = useMemo(() => findAdder(a, 3), [a]);
  const combo = (list: number[]) => list.reduce((n, s, i) => n | (sw[s] << i), 0);
  const loose = ZIF_IDS.filter((z) => ics[z] && open[z]);
  const placed = ZIF_IDS.filter((z) => ics[z] && !open[z]), fed = placed.filter((z) => a.powered[z]);

  const now: Record<string, boolean> = { ic: placed.length > 0, supply: fed.length > 0, ha: !!ha, fa: !!fa };
  for (const g of a.gates) now[`g:${g.type}:${combo(g.inputs)}`] = true;
  if (ha) now[`ha:${combo(ha.sw)}`] = true;
  if (fa) now[`fa:${combo(fa.sw)}`] = true;
  const [seen, setSeen] = useState<Record<string, boolean>>({});
  useEffect(() => {
    const fresh = Object.keys(now).filter((k) => now[k] && !seen[k]);
    if (fresh.length) setSeen({ ...seen, ...Object.fromEntries(fresh.map((k) => [k, true])) });
  });
  const did = (k: string) => !!seen[k] || !!now[k];
  const count = (prefix: string) => new Set([...Object.keys(seen), ...Object.keys(now).filter((k) => now[k])].filter((k) => k.startsWith(prefix))).size;
  const gateDone = (t: string) => count(`g:${t}:`) >= rowsOf(t);

  const warn: string[] = [];
  if (a.short) warn.push('Short circuit: a cord joins VCC to GND, so the supply has shut down and nothing works. Take that cord out.');
  if (a.fights) warn.push('Two outputs are wired together and disagree (or an output is wired to a switch or the supply). Outputs must only go to inputs and LEDs.');
  if (a.unstable) warn.push('The circuit does not settle: an output feeds back into its own input through an odd number of inversions.');
  if (loose.length) warn.push(`${loose.map((z) => `IC ${ics[z]} in ${z.toUpperCase()}`).join(', ')} ${loose.length > 1 ? 'are' : 'is'} not locked in: the lever is still up, so the pins make no contact. Push the lever down.`);
  const unfed = power && !a.short ? placed.filter((z) => !a.powered[z]) : [];
  if (unfed.length) {
    const d = IC[ics[unfed[0]]!];
    warn.push(`${unfed.map((z) => `${z.toUpperCase()} (IC ${ics[z]})`).join(', ')} ${unfed.length > 1 ? 'have' : 'has'} no supply, so the outputs are dead: wire IC pin ${d.vcc} to VCC and pin ${d.gnd} to GND.${d.pins === 14 ? ' On a 14-pin IC, pin 14 is the top socket of the right-hand column.' : ''}`);
  }
  if (a.openInputs.length) warn.push(`A gate in ${a.openInputs.join(', ')} has an input left open. An open TTL input reads 1, so the output may not be what you expect.`);
  if (placed.length && !power) warn.push('The trainer is off: nothing lights. Mains plug in the wall socket, then the red POWER rocker.');

  const rows = (n: number, of: number) => `${Math.min(n, of)} of ${of} rows`;
  return {
    title: 'Expt 1 · Digital trainer, logic gates, adders',
    doneNote: 'All steps done: fill in the truth tables in the lab sheet and write the Boolean expressions for the sum and the carry.',
    warn,
    foot: <>
      Trainer: <b className={power ? '' : 'c-err'}>{power ? 'powered' : mains ? 'switched off' : 'no mains'}</b>
      {' · '}in hand: <b>{hand ? `IC ${hand}` : 'nothing'}</b>
      {' · '}sockets: <b>{placed.length + loose.length ? ZIF_IDS.filter((z) => ics[z]).map((z) => `${z.toUpperCase()} ${ics[z]}${open[z] ? ' (lever up)' : ''}`).join(', ') : 'empty'}</b>
    </>,
    steps: [
      { key: 'power', done: power, body: <>
        Power the trainer <span className="dim">(wall socket behind the bench, on the left)</span>
        <ul className="wf-sub">
          <li className={mains ? 'ok' : ''}>Mains plug → wall socket</li>
          <li className={powerSw ? 'ok' : ''}>POWER rocker ON (it lights)</li>
        </ul>
      </> },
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
