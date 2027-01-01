// Setup guide of Expt 1 (SCR characteristics): each step is read from the bench as it is now. It says
// what to do and how to notice the result, but leaves the values for the student to find.

import type { GuideData } from '../../pce/Guide.tsx';
import { supplyOn, usePce } from '../../pce/store.ts';
import { setVolts } from '../bench.ts';
import { mainsStep, meterRoles, meterSteps, meterWarnings, psuWarnings, roleOk, sub, type RoleDef } from '../guide.tsx';
import { SCR_SETUP } from './bench.ts';
import type { ScrNode } from './layout.ts';
import { I_L } from './model.ts';
import { live, useScr, wiring } from './signals.ts';

const ROLES: Record<'ia' | 'ig' | 'vak', RoleDef<ScrNode>> = {
  ia: { label: 'Ia', plus: ['IAP'], minus: ['A'], amps: true },
  ig: { label: 'Ig', plus: ['IGP'], minus: ['G'], amps: true },
  vak: { label: 'Vak', plus: ['A'], minus: ['K'], amps: false, part: 'the SCR' },
};

export function useScrSetup(): GuideData {
  const plugs = usePce((s) => s.plugs), knobs = usePce((s) => s.knobs), meters = usePce((s) => s.meters);
  const psu = { vin: usePce((s) => supplyOn('vin', s)), vg: usePce((s) => supplyOn('vg', s)) };
  // the bench is solved in the render loop (ScrKit); this log changes whenever it was
  const log = useScr();
  const l = live, r = meterRoles(wiring, plugs, ROLES);
  const J = (a: string, b: string) => wiring.joined(plugs, a, b);
  const vinOk = J('vin+', 'VA') && J('vin-', 'K'), vgOk = J('vg+', 'VGP') && J('vg-', 'K');
  const loadOk = (J('lamp:a', 'VA') && J('lamp:b', 'IAP')) || (J('lamp:b', 'VA') && J('lamp:a', 'IAP'));
  const iaOk = roleOk(r.ia, ROLES.ia, meters), igOk = roleOk(r.ig, ROLES.ig, meters), vakOk = roleOk(r.vak, ROLES.vak, meters);
  const wired = vinOk && vgOk && loadOk && iaOk && igOk && vakOk;
  const vin = psu.vin ? setVolts(knobs, 'vin') : 0, vg = psu.vg ? setVolts(knobs, 'vg') : 0;
  const triggered = log.firings.some((f) => f.vak > 26 && f.by === 'gate');
  const blocked = wired && !l.on && vin > 28 && vg >= 5.4 && vg <= 7.6;
  // two firings count as different gate currents when they are further apart than the current drifts
  const runs = log.firings.filter((f) => f.by === 'anode' && f.vak > 2).map((f) => f.ig).sort((a, b) => a - b);
  const breakovers = runs.filter((ig, k) => !k || ig - runs[k - 1] > 8e-6).length;
  const failed = log.dropped !== null && log.dropped > 0.6 * I_L, latched = log.stayed !== null && log.stayed < 1.5 * I_L;

  const warn = [
    ...psuWarnings(wiring, plugs, [['vin', 'Vin', 'VA', 'K'], ['vg', 'Vg', 'VGP', 'K']], l.psu),
    ...meterWarnings(SCR_SETUP, ROLES, r, meters, l.meters),
  ];
  if (vgOk && vg > 8) warn.push(`Vg is ${vg.toFixed(1)} V. Keep it at about 7 V.`);
  if (wired && !l.on && vin > 28 && psu.vg && vg < 5.4 && knobs.rg > 0.98) warn.push('Rg is at its end and the SCR is still off: Vg is too low. Set it to about 7 V.');

  const go = (view: 'vin' | 'vg' | 'meters') => () => usePce.getState().setView(view);
  return {
    title: 'Expt 1 · V-I characteristics of the SCR',
    doneNote: 'All steps done: fill in the observation table and plot Ia against Vak.',
    warn,
    foot: <>
      SCR: <b>{l.on ? 'conducting' : 'off'}</b> · Vin <b>{psu.vin ? 'on' : 'off'}</b> · Vg <b>{psu.vg ? 'on' : 'off'}</b>
    </>,
    steps: [
      mainsStep(SCR_SETUP, plugs),
      { key: 'vin', done: vinOk, body: <>Anode supply <a onClick={go('vin')}>Vin</a>: red post → <b>Va +</b>, black post → <b>Va −</b></> },
      { key: 'load', done: loadOk, body: <>Load: the lamp&apos;s two leads into the red sockets on either side of the <b>Load</b> box</> },
      { key: 'ia', done: iaOk, body: <><a onClick={go('meters')}>Ia meter</a>, in series{meterSteps(r.ia, true, meters, 'Red → Ia + (red), black → Ia − (green)')}</> },
      { key: 'vak', done: vakOk, body: <>Vak meter, across the SCR{meterSteps(r.vak, false, meters, 'Red → anode (green Ia −), black → cathode (black)')}</> },
      { key: 'vg', done: vgOk, body: <>Gate supply <a onClick={go('vg')}>Vg</a>: red post → <b>Vg +</b>, black post → <b>Vg −</b></> },
      { key: 'ig', done: igOk, body: <>Ig meter, in series{meterSteps(r.ig, true, meters, 'Red → Ig + (orange), black → Ig − (green)')}</> },
      { key: 'set', done: blocked || triggered, body: <>Rg fully anticlockwise, supplies on: <b>Vin = 30 V</b>, <b>Vg = 7 V</b>. Vak reads nearly Vin: the SCR is off</> },
      { key: 'igt', done: triggered, body: <>Turn <b>Rg</b> clockwise slowly until Vak collapses and the lamp glows: note Ig, it is <b>I<sub>GT</sub></b></> },
      { key: 'vbo', done: breakovers >= 2, body: <>V-I characteristics: Vin down to about 1.3 V, set Ig a little above I<sub>GT</sub>, then raise Vin and note Vak and Ia. The last Vak before the collapse is <b>V<sub>BO</sub></b>{sub([[breakovers >= 1, 'First gate current'], [breakovers >= 2, 'Second gate current']])}</> },
      { key: 'il', done: failed && latched, body: <>Latching current <b>I<sub>L</sub></b>: SCR on, gate current flowing: lower Ia slowly and try taking the gate current away <span className="dim">(unplug it, or Vg off)</span>{sub([[latched, 'At a small Ia it still stays on'], [failed, 'A little lower, it goes off at once']])}</> },
      { key: 'ih', done: log.held !== null, body: <>Holding current <b>I<sub>H</sub></b>: SCR on, gate current removed: lower Vin slowly with CV FINE and note Ia just before it drops to zero</> },
    ],
  };
}
