// Parts of the setup guides the Power Electronics experiments share: finding out what each meter is
// doing in the circuit, and the warnings about supplies and meters.

import type { ReactNode } from 'react';
import type { PcePlug } from '../pce/kit.ts';
import { supplyOn, usePce, type DmmState } from '../pce/store.ts';
import { METER_IDS, meterName, setAmps, type MeterId, type PegeSetup, type PsuId } from './bench.ts';
import type { PsuReading, Wiring } from './circuit.ts';

/** A place in the circuit for a meter: the kit nodes for its red and black lead (any of several), and what it measures there. */
export interface RoleDef<N extends string> { label: string; plus: N[]; minus: N[]; amps: boolean; /** the part it is connected across, for the warnings */ part?: string }
export interface RoleNow { id: MeterId; jack: string | null; reversed: boolean }

/** What each connected meter is doing in the circuit, whatever its dial is set to. */
export function meterRoles<N extends string, R extends string>(w: Wiring<N>, plugs: Record<string, PcePlug>, defs: Record<R, RoleDef<N>>): Partial<Record<R, RoleNow>> {
  const out: Partial<Record<R, RoleNow>> = {};
  for (const id of METER_IDS) {
    const { jack, plus, minus } = w.meter(plugs, id);
    if (!plus || !minus) continue;
    for (const r of Object.keys(defs) as R[]) {
      const d = defs[r], same = d.plus.includes(plus) && d.minus.includes(minus), back = d.plus.includes(minus) && d.minus.includes(plus);
      if (same || back) out[r] ??= { id, jack, reversed: back };
    }
  }
  return out;
}
/** The meter in this place is connected, switched on and set so that it reads what it should. */
export const roleOk = (m: RoleNow | undefined, d: { amps: boolean }, meters: Record<string, DmmState>) => {
  const s = m && meters[m.id];
  return !!m && !!s && m.jack === (d.amps ? 'ma' : 'v') && s.on && s.mode === (d.amps ? 'MA' : 'V') && !s.ac && !m.reversed;
};

export function psuWarnings<N extends string>(w: Wiring<N>, plugs: Record<string, PcePlug>, list: [PsuId, string, N, N][], now: Partial<Record<PsuId, PsuReading>>): string[] {
  const warn: string[] = [], knobs = usePce.getState().knobs, J = (a: string, b: string) => w.joined(plugs, a, b);
  for (const [id, name, plus, minus] of list) {
    if (J(`${id}+`, `${id}-`)) warn.push(`${name} is short-circuited: its red and black posts are joined by cords.`);
    else if (J(`${id}+`, minus) && J(`${id}-`, plus)) warn.push(`${name} is connected the wrong way round: red goes to the + socket, black to the − socket.`);
    else if (now[id]?.cc && supplyOn(id)) warn.push(`${name} is at its current limit (CC lamp): it gives ${(setAmps(knobs, id) * 1000).toFixed(0)} mA and its voltage falls. Look for a short circuit, or raise CC COARSE.`);
  }
  return warn;
}
export function meterWarnings<N extends string, R extends string>(setup: PegeSetup, defs: Record<R, RoleDef<N>>, roles: Partial<Record<R, RoleNow>>, meters: Record<string, DmmState>, amps: Record<MeterId, number>): string[] {
  const warn: string[] = [];
  for (const role of Object.keys(defs) as R[]) {
    const m = roles[role], d = defs[role];
    if (!m) continue;
    const s = meters[m.id], n = `The ${meterName(setup, m.id)}${setup.meters[m.id].label === d.label ? '' : ` (used for ${d.label})`}`;
    if (d.amps && m.jack === 'v') warn.push(`${n} is in series, but its red lead is in the VΩHz jack: no current gets through. Move that end to the µA mA jack.`);
    else if (!d.amps && m.jack !== 'v') warn.push(`${n} is across ${d.part} with its red lead in a current jack: that is nearly a short circuit. Move that end to VΩHz.`);
    else if (!s.on) warn.push(`${n} is switched off: press its POWER button.`);
    else if (d.amps && s.mode !== 'MA') warn.push(`${n}: turn the dial to mA.`);
    else if (!d.amps && s.mode !== 'V') warn.push(`${n}: turn the dial to V.`);
    else if (s.ac) warn.push(`${n} is on AC: press SELECT for DC.`);
    else if (m.reversed) warn.push(`${n} reads negative: its red and black leads are swapped.`);
  }
  for (const id of METER_IDS) if (meters[id]?.mode === 'MA' && Math.abs(amps[id]) >= 0.4) warn.push(`The ${meterName(setup, id)} carries more than its 400 mA range: on the real meter the fuse would blow.`);
  return warn;
}

// ------------------------------------------------------------ steps
export const sub = (list: [boolean, string][]): ReactNode => <ul className="wf-sub">{list.map(([ok, t]) => <li key={t} className={ok ? 'ok' : ''}>{t}</li>)}</ul>;
/** The sub-steps of connecting a meter; `leads` says where its two leads go. */
export const meterSteps = (m: RoleNow | undefined, amps: boolean, meters: Record<string, DmmState>, leads: string): ReactNode => {
  const s = m && meters[m.id];
  return amps
    ? sub([[m?.jack === 'ma', 'Red lead: meter end moved to the µA mA jack'], [!!s?.on && s.mode === 'MA' && !s.ac, 'POWER on, dial on mA'], [!!m && !m.reversed, leads]])
    : sub([[m?.jack === 'v' && !m.reversed, leads], [!!s?.on && s.mode === 'V' && !s.ac, 'POWER on, dial on V, DC']]);
};
/** First step of every experiment: every supply gets its mains. */
export const mainsStep = (setup: PegeSetup, plugs: Record<string, PcePlug>) => {
  const list = setup.psus.map((p): [boolean, string] => [!!plugs[`mains:${p.id}`]?.attachedTo, `${p.short} supply`]);
  return { key: 'mains', done: list.every(([ok]) => ok), body: <>Mains plugs of {setup.psus.length > 2 ? 'all' : 'both'} supplies → the <a onClick={() => usePce.getState().setView('mains')}>switchboards</a> at the ends of the table{sub(list)}</> };
};
