// Setup guide of Expt 2 (MOSFET characteristics): each step is read from the bench as it is now. It
// says what to do and how to notice the result, but leaves the values for the student to find.

import type { GuideData } from '../../pce/Guide.tsx';
import { supplyOn, usePce } from '../../pce/store.ts';
import { mainsStep, meterRoles, meterSteps, meterWarnings, psuWarnings, roleOk, sub, type RoleDef } from '../guide.tsx';
import { MOSFET_SETUP } from './bench.ts';
import type { FetNode } from './layout.ts';
import { VGS_MAX } from './model.ts';
import { live, useFet, wiring } from './signals.ts';

const ROLES: Record<'vgs' | 'id' | 'vdd', RoleDef<FetNode>> = {
  vgs: { label: 'VGS', plus: ['G'], minus: ['S'], amps: false, part: 'the VGS sockets' },
  id: { label: 'ID', plus: ['VDD'], minus: ['IDN'], amps: true },
  vdd: { label: 'VDD', plus: ['VDD', 'IDN'], minus: ['S'], amps: false, part: 'the VDD sockets' },
};

/** How the two drain supplies feed the kit. one: only one of them is used · back: in series, the wrong way round · facing: + to + or − to −, so one works against the other */
type Feed = 'series' | 'one' | 'parallel' | 'back' | 'facing' | null;
function drainFeed(J: (a: string, b: string) => boolean): Feed {
  const across = (p: string) => J(`${p}+`, 'VDD') && J(`${p}-`, 'S');
  for (const [a, b] of [['vin', 'vin2'], ['vin2', 'vin']]) {
    if (J(`${a}-`, 'S') && J(`${a}+`, `${b}-`) && J(`${b}+`, 'VDD')) return 'series';
    if (J(`${a}+`, 'S') && J(`${a}-`, `${b}+`) && J(`${b}-`, 'VDD')) return 'back';
    if ((J(`${a}-`, 'S') && J(`${a}+`, `${b}+`) && J(`${b}-`, 'VDD')) || (J(`${a}+`, 'S') && J(`${a}-`, `${b}-`) && J(`${b}+`, 'VDD'))) return 'facing';
  }
  return across('vin') ? (across('vin2') ? 'parallel' : 'one') : across('vin2') ? 'one' : null;
}

export function useMosfetSetup(): GuideData {
  const plugs = usePce((s) => s.plugs), meters = usePce((s) => s.meters);
  const psu = { vin: usePce((s) => supplyOn('vin', s)), vin2: usePce((s) => supplyOn('vin2', s)), vg: usePce((s) => supplyOn('vg', s)) };
  // the bench is solved in the render loop (MosfetKit); this log changes whenever it was
  const log = useFet();
  const l = live, r = meterRoles(wiring, plugs, ROLES);
  const J = (a: string, b: string) => wiring.joined(plugs, a, b);
  const vgsOk = J('vg+', 'G') && J('vg-', 'S'), feed = drainFeed(J), fed = feed === 'series' || feed === 'one';
  const mOk = { vgs: roleOk(r.vgs, ROLES.vgs, meters), id: roleOk(r.id, ROLES.id, meters), vdd: roleOk(r.vdd, ROLES.vdd, meters) };
  const wired = vgsOk && fed && mOk.vgs && mOk.id && mOk.vdd;
  const ready = wired && (psu.vin || psu.vin2) && psu.vg && l.vdd > 9 && l.vdd < 12 && l.vgs < 2.5;
  const curves = log.runs.filter((q) => q.flat && q.lo < 1 && q.hi > 45).length;
  const line = (to: number) => log.runs.some((q) => q.line && q.lo < 1 && q.hi > to);

  const warn = [
    ...psuWarnings(wiring, plugs, [['vg', 'VGS', 'G', 'S'], ['vin', 'The lower VDD supply', 'VDD', 'S'], ['vin2', 'The upper VDD supply', 'VDD', 'S']], l.psu),
    ...meterWarnings(MOSFET_SETUP, ROLES, r, meters, l.meters),
  ];
  if (Math.abs(l.vgs) > VGS_MAX) warn.push(`VGS is ${l.vgs.toFixed(1)} V: more than ±${VGS_MAX} V destroys the gate of a real MOSFET. Turn it down at once.`);
  else if (l.vgs > 5.5) warn.push(`VGS is ${l.vgs.toFixed(1)} V. The kit is marked 0 to 5 V.`);
  if (feed === 'back') warn.push('The two VDD supplies are connected the wrong way round: the free red post goes to VDD +, the free black post to VDD −.');
  if (feed === 'facing') warn.push('The two VDD supplies work against each other: join the red post of one to the black post of the other.');
  if (feed === 'parallel') warn.push('The two VDD supplies are in parallel, so their voltages do not add up. For 60 V put them in series: red post of the lower one to the black post of the upper one.');
  if (fed && !r.id && (psu.vin || psu.vin2) && l.vdd > 1) warn.push('No drain current can flow: the gap between Id + and Id − has to be closed by the ID meter.');

  const go = (view: 'vin' | 'vg' | 'meters') => () => usePce.getState().setView(view);
  const VT = <b>V<sub>T</sub></b>;
  return {
    title: 'Expt 2 · V-I characteristics of the MOSFET',
    doneNote: 'All steps done: fill in the tables of the lab sheet, which draws both graphs.',
    warn,
    foot: <>VGS <b>{psu.vg ? 'on' : 'off'}</b> · VDD lower <b>{psu.vin ? 'on' : 'off'}</b>, upper <b>{psu.vin2 ? 'on' : 'off'}</b></>,
    steps: [
      mainsStep(MOSFET_SETUP, plugs),
      { key: 'vgs', done: vgsOk, body: <>Gate supply <a onClick={go('vg')}>VGS</a> (left): red post → <b>VGS +</b>, black post → <b>VGS −</b></> },
      { key: 'vdd', done: feed === 'series', body: <>Drain supplies <a onClick={go('vin')}>VDD</a> (right), in series for 60 V{sub([[J('vin-', 'S') || J('vin2-', 'S'), 'Lower: black post → VDD −'], [J('vin+', 'vin2-') || J('vin2+', 'vin-'), 'Lower red post → upper black post'], [J('vin2+', 'VDD') || J('vin+', 'VDD'), 'Upper: red post → VDD +']])}</> },
      { key: 'm1', done: mOk.vgs, body: <><a onClick={go('meters')}>VGS meter</a>, across the gate and source{meterSteps(r.vgs, false, meters, 'Red → VGS +, black → VGS − (on top of the cords)')}</> },
      { key: 'm2', done: mOk.id, body: <>ID meter, in series{meterSteps(r.id, true, meters, 'Red → Id +, black → Id −')}</> },
      { key: 'm3', done: mOk.vdd, body: <>VDD meter, across both drain supplies{meterSteps(r.vdd, false, meters, 'Red → VDD +, black → VDD −')}</> },
      { key: 'set', done: ready || log.vt || log.limited, body: <>Supplies on: VGS at zero, <b>VDD = 10 V</b> from the lower supply, the upper one at zero. I<sub>D</sub> is zero: the MOSFET is off</> },
      { key: 'vt', done: log.vt, body: <>Turn-on: raise VGS slowly, near the end with CV FINE, until I<sub>D</sub> = <b>0.25 mA</b>. The datasheet calls this VGS the threshold {VT}</> },
      { key: 'transfer', done: log.rising.length >= 3 && log.limited, body: <>Transfer characteristic: VDD stays at 10 V. Raise VGS in steps of 0.1 V and note I<sub>D</sub>{sub([[log.rising.length >= 3, 'ID rises: three readings or more'], [log.limited, 'ID stops rising: Rd limits it now']])}</> },
      { key: 'drain', done: curves >= 2, body: <>Drain characteristics: set VGS to <b>3.86 V</b>, leave it, take VDD from 0 to 50 V and note I<sub>D</sub>. Repeat at <b>3.88 V</b>{sub([[curves >= 1, 'First gate voltage'], [curves >= 2, 'Second gate voltage']])}</> },
      { key: 'line', done: line(55), body: <>MOSFET fully on: VGS = <b>4.2 V</b>, VDD from 0 to <b>60 V</b>. I<sub>D</sub> never levels off: this line is Rd, not the MOSFET{sub([[line(28), 'Lower supply: 0 to 30 V'], [line(55), 'Leave it there, raise the upper one: 30 to 60 V']])}</> },
    ],
  };
}
