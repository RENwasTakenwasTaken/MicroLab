// Setup guide of Expt 1 (SCR characteristics): each step is read from the bench as it is now. It says
// what to do and how to notice the result, but leaves the values for the student to find.

import type { PcePlug } from '../../pce/kit.ts';
import type { GuideData } from '../../pce/Guide.tsx';
import { supplyOn, usePce, type DmmState } from '../../pce/store.ts';
import { METER_FOR, METER_IDS, meterName, setAmps, setVolts, type MeterId, type PsuId } from '../bench.ts';
import { I_L } from './model.ts';
import { joined, live, meterWiring, useScr } from './signals.ts';

type Role = 'ia' | 'ig' | 'vak';
const PAIR: Record<Role, [string, string]> = { ia: ['IAP', 'A'], ig: ['IGP', 'G'], vak: ['A', 'K'] };
/** What each connected meter is doing in the circuit, whatever its dial is set to. */
function roles(plugs: Record<string, PcePlug>) {
  const out: Partial<Record<Role, { id: MeterId; jack: string | null; reversed: boolean }>> = {};
  for (const id of METER_IDS) {
    const w = meterWiring(plugs, id);
    for (const r of Object.keys(PAIR) as Role[]) {
      const [p, m] = PAIR[r], same = w.plus === p && w.minus === m, back = w.plus === m && w.minus === p;
      if (same || back) out[r] ??= { id, jack: w.jack, reversed: back };
    }
  }
  return out;
}

export function useScrSetup(): GuideData {
  const plugs = usePce((s) => s.plugs), knobs = usePce((s) => s.knobs), meters = usePce((s) => s.meters);
  const psu = { vin: usePce((s) => supplyOn('vin', s)), vg: usePce((s) => supplyOn('vg', s)) };
  const plugged = [!!plugs['mains:vin']?.attachedTo, !!plugs['mains:vg']?.attachedTo];
  // the bench is solved in the render loop (ScrKit); this log changes whenever it was
  const log = useScr();
  const l = live, r = roles(plugs);
  const J = (a: string, b: string) => joined(plugs, a, b);
  const vinOk = J('vin+', 'VA') && J('vin-', 'K'), vgOk = J('vg+', 'VGP') && J('vg-', 'K');
  const loadOk = (J('lamp:a', 'VA') && J('lamp:b', 'IAP')) || (J('lamp:b', 'VA') && J('lamp:a', 'IAP'));
  const st = (role: Role): DmmState | null => (r[role] ? meters[r[role]!.id] : null);
  const amps = (role: 'ia' | 'ig') => !!r[role] && r[role]!.jack === 'ma' && st(role)!.on && st(role)!.mode === 'MA' && !st(role)!.ac && !r[role]!.reversed;
  const iaOk = amps('ia'), igOk = amps('ig');
  const vakOk = !!r.vak && r.vak.jack === 'v' && st('vak')!.on && st('vak')!.mode === 'V' && !st('vak')!.ac && !r.vak.reversed;
  const wired = vinOk && vgOk && loadOk && iaOk && igOk && vakOk;
  const vin = psu.vin ? setVolts(knobs, 'vin') : 0, vg = psu.vg ? setVolts(knobs, 'vg') : 0;
  const triggered = log.firings.some((f) => f.vak > 26 && f.by === 'gate');
  const blocked = wired && !l.on && vin > 28 && vg >= 5.4 && vg <= 7.6;
  // two firings count as different gate currents when they are further apart than the current drifts
  const runs = log.firings.filter((f) => f.by === 'anode' && f.vak > 2).map((f) => f.ig).sort((a, b) => a - b);
  const breakovers = runs.filter((ig, k) => !k || ig - runs[k - 1] > 8e-6).length;
  const failed = log.dropped !== null && log.dropped > 0.6 * I_L, latched = log.stayed !== null && log.stayed < 1.5 * I_L;

  const warn: string[] = [];
  for (const [id, name, plus, minus] of [['vin', 'Vin', 'VA', 'K'], ['vg', 'Vg', 'VGP', 'K']] as const) {
    if (J(`${id}+`, `${id}-`)) warn.push(`${name} is short-circuited: its red and black posts are joined by cords.`);
    else if (J(`${id}+`, minus) && J(`${id}-`, plus)) warn.push(`${name} is connected the wrong way round: red goes to the + socket, black to the − socket.`);
    else if (l.psu[id].cc && psu[id]) warn.push(`${name} is at its current limit (CC lamp): it gives ${(setAmps(knobs, id as PsuId) * 1000).toFixed(0)} mA and its voltage falls. Look for a short circuit, or raise CC COARSE.`);
  }
  for (const role of ['ia', 'ig', 'vak'] as Role[]) {
    const m = r[role];
    if (!m) continue;
    const s = meters[m.id], what = role === 'vak' ? 'Vak' : role === 'ia' ? 'Ia' : 'Ig', n = `The ${meterName(m.id)}${METER_FOR[m.id] === what ? '' : ` (used for ${what})`}`;
    if (role !== 'vak' && m.jack === 'v') warn.push(`${n} is in series, but its red lead is in the VΩHz jack: no current gets through. Move that end to the µA mA jack.`);
    else if (role === 'vak' && m.jack !== 'v') warn.push(`${n} is across the SCR with its red lead in a current jack: that is nearly a short circuit. Move that end to VΩHz.`);
    else if (!s.on) warn.push(`${n} is switched off: press its POWER button.`);
    else if (role !== 'vak' && s.mode !== 'MA') warn.push(`${n}: turn the dial to mA.`);
    else if (role === 'vak' && s.mode !== 'V') warn.push(`${n}: turn the dial to V.`);
    else if (s.ac) warn.push(`${n} is on AC: press SELECT for DC.`);
    else if (m.reversed) warn.push(`${n} reads negative: its red and black leads are swapped.`);
  }
  for (const id of METER_IDS) if (meters[id]?.mode === 'MA' && Math.abs(l.meters[id]) >= 0.4) warn.push(`The ${meterName(id)} carries more than its 400 mA range: on the real meter the fuse would blow.`);
  if (vgOk && vg > 8) warn.push(`Vg is ${vg.toFixed(1)} V. Keep it at about 7 V.`);
  if (wired && !l.on && vin > 28 && psu.vg && vg < 5.4 && knobs.rg > 0.98) warn.push('Rg is at its end and the SCR is still off: Vg is too low. Set it to about 7 V.');

  const go = (view: 'vin' | 'vg' | 'meters' | 'kit' | 'mains') => () => usePce.getState().setView(view);
  const sub = (list: [boolean, string][]) => <ul className="wf-sub">{list.map(([ok, t]) => <li key={t} className={ok ? 'ok' : ''}>{t}</li>)}</ul>;
  const ammeter = (role: 'ia' | 'ig', plus: string) => {
    const m = r[role], s = st(role);
    return sub([[m?.jack === 'ma', 'Red lead: meter end moved to the µA mA jack'], [!!s?.on && s.mode === 'MA' && !s.ac, 'POWER on, dial on mA'], [!!m && !m.reversed, plus]]);
  };
  return {
    title: 'Expt 1 · V-I characteristics of the SCR',
    doneNote: 'All steps done: fill in the observation table and plot Ia against Vak.',
    warn,
    foot: <>
      SCR: <b>{l.on ? 'conducting' : 'off'}</b> · Vin <b>{psu.vin ? 'on' : 'off'}</b> · Vg <b>{psu.vg ? 'on' : 'off'}</b>
    </>,
    steps: [
      { key: 'mains', done: plugged.every(Boolean), body: <>Mains plugs of both supplies → the <a onClick={go('mains')}>switchboards</a> at the ends of the table{sub([[plugged[0], 'Vin supply'], [plugged[1], 'Vg supply']])}</> },
      { key: 'vin', done: vinOk, body: <>Anode supply <a onClick={go('vin')}>Vin</a>: red post → <b>Va +</b>, black post → <b>Va −</b></> },
      { key: 'load', done: loadOk, body: <>Load: the lamp&apos;s two leads into the red sockets on either side of the <b>Load</b> box</> },
      { key: 'ia', done: iaOk, body: <><a onClick={go('meters')}>Ia meter</a>, in series{ammeter('ia', 'Red → Ia + (red), black → Ia − (green)')}</> },
      { key: 'vak', done: vakOk, body: <>Vak meter, across the SCR{sub([[r.vak?.jack === 'v' && !r.vak.reversed, 'Red → anode (green Ia −), black → cathode (black)'], [!!st('vak')?.on && st('vak')!.mode === 'V' && !st('vak')!.ac, 'POWER on, dial on V, DC']])}</> },
      { key: 'vg', done: vgOk, body: <>Gate supply <a onClick={go('vg')}>Vg</a>: red post → <b>Vg +</b>, black post → <b>Vg −</b></> },
      { key: 'ig', done: igOk, body: <>Ig meter, in series{ammeter('ig', 'Red → Ig + (orange), black → Ig − (green)')}</> },
      { key: 'set', done: blocked || triggered, body: <>Rg fully anticlockwise, supplies on: <b>Vin = 30 V</b>, <b>Vg = 7 V</b>. Vak reads nearly Vin: the SCR is off</> },
      { key: 'igt', done: triggered, body: <>Turn <b>Rg</b> clockwise slowly until Vak collapses and the lamp glows: note Ig, it is <b>I<sub>GT</sub></b></> },
      { key: 'vbo', done: breakovers >= 2, body: <>V-I characteristics: Vin down to about 1.3 V, set Ig a little above I<sub>GT</sub>, then raise Vin and note Vak and Ia. The last Vak before the collapse is <b>V<sub>BO</sub></b>{sub([[breakovers >= 1, 'First gate current'], [breakovers >= 2, 'Second gate current']])}</> },
      { key: 'il', done: failed && latched, body: <>Latching current <b>I<sub>L</sub></b>: SCR on, gate current flowing: lower Ia slowly and try taking the gate current away <span className="dim">(unplug it, or Vg off)</span>{sub([[latched, 'At a small Ia it still stays on'], [failed, 'A little lower, it goes off at once']])}</> },
      { key: 'ih', done: log.held !== null, body: <>Holding current <b>I<sub>H</sub></b>: SCR on, gate current removed: lower Vin slowly with CV FINE and note Ia just before it drops to zero</> },
    ],
  };
}
