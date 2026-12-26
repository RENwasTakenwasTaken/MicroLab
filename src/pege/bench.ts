// What every Power Electronics experiment shares: the department's bench supplies (0-30 V, 1 A) and
// the MECO multimeters with their loose test leads, and where they stand.

import { DESK_Y, rotateY } from '../lab3d/world.ts';
import type { CordDef, KitBench, PcePlug, SocketDef, V3 } from '../pce/kit.ts';
import { KIT_POS } from '../pce/world.ts';
import { BOX, LID } from './scr/layout.ts';

export const RED = '#c4241d', BLACK = '#1b1b1e';

// ------------------------------------------------------------ bench supplies
export type PsuId = 'vin' | 'vg';
/** Outside of the cabinet (mm) and the rubber feet it stands on. */
export const PSU_BOX = { w: 290, h: 180, d: 230, feet: 5 };
export interface PsuPlace { id: PsuId; name: string; short: string; /** paper label stuck on the front, over the V */ tag?: [string, string]; pos: V3; rotY: number }
export const PSUS: PsuPlace[] = [
  { id: 'vin', name: 'Anode supply', short: 'Vin', tag: ['Vin', '(0 to 30V)'], pos: [-500, DESK_Y, -100], rotY: 0.26 },
  { id: 'vg', name: 'Gate supply', short: 'Vg', pos: [302, DESK_Y, -140], rotY: -0.2 },
];
/** Binding posts on the front: x from the centre, y from the bottom of the cabinet, and how far they stand out. */
export const POST = { plus: [-18, 30], minus: [45, 30], out: 17 } as const;
/** A point on a supply's front (x from the centre, y from the bottom of the cabinet) in the world. */
export const psuPoint = (p: PsuPlace, x: number, y: number, out = 0): V3 => rotateY([x, PSU_BOX.feet + y, PSU_BOX.d / 2 + out], p.rotY, p.pos);

/** The front knobs, 0 to 1, as volts and amps. With both CV knobs at the end the display shows 31.0. */
export const setVolts = (k: Record<string, number>, id: PsuId) => 29.4 * k[`${id}.cv`] + 1.5 * k[`${id}.cvf`];
export const setAmps = (k: Record<string, number>, id: PsuId) => 0.005 + 0.93 * k[`${id}.cc`] + 0.07 * k[`${id}.ccf`];
/** As found: voltage at zero, the current limit wherever the last batch left it. */
export const psuKnobs = (id: PsuId): Record<string, number> => ({ [`${id}.cv`]: 0, [`${id}.cvf`]: 0, [`${id}.cc`]: 0.6, [`${id}.ccf`]: 0.4 });

export const psuSockets = (): SocketDef[] => PSUS.flatMap((p) => {
  const dir: V3 = rotateY([0, 0, 1], p.rotY, [0, 0, 0]);
  return ([['+', POST.plus, 'red +'], ['-', POST.minus, 'black −']] as const).map(([s, [x, y], label]): SocketDef => ({ id: `${p.id}${s}`, kind: 'jack', pos: psuPoint(p, x, y, POST.out), dir, label: `${p.name} (${p.short}) ${label}` }));
});

/** Each supply's mains plug, found lying on the table beside it, and its cord. */
const MAINS_REST: Record<PsuId, V3> = { vin: [-742, DESK_Y + 9, -215], vg: [556, DESK_Y + 9, -215] };
export const mainsPlugs = (): PcePlug[] => PSUS.map((p) => ({ id: `mains:${p.id}`, kind: 'ac', cable: `mains:${p.id}`, label: `${p.short} supply's mains plug`, attachedTo: null, rest: MAINS_REST[p.id] }));
export const mainsLeads = (): NonNullable<KitBench['leads']> => PSUS.map((p) => ({ plug: `mains:${p.id}`, from: rotateY([p.id === 'vin' ? -70 : 70, 36, -PSU_BOX.d / 2], p.rotY, p.pos), dir: rotateY([0, 0, -1], p.rotY, [0, 0, 0]), wire: '#1c1c1e', radius: 2.4 }));

// ------------------------------------------------------------ multimeters
export const METER_IDS = ['m1', 'm2', 'm3'] as const;
export type MeterId = (typeof METER_IDS)[number];
/** Vak and Ia lie side by side on the open lid (it slopes the way a meter does), Ig beside the kit. */
const inLid = (x: number): V3 => [KIT_POS[0] + x, DESK_Y + BOX.h - 112 * Math.sin(LID.tilt), KIT_POS[2] - BOX.d / 2 - 112];
export const METER_AT: Record<MeterId, { pos: V3; rotY: number }> = {
  m1: { pos: [108, DESK_Y, 168], rotY: -0.03 },
  m2: { pos: inLid(58), rotY: -0.02 },
  m3: { pos: inLid(-58), rotY: 0.02 },
};
/** What the paper label on each meter says it is for. */
export const METER_FOR: Record<MeterId, 'Ig' | 'Ia' | 'Vak'> = { m1: 'Ig', m2: 'Ia', m3: 'Vak' };
export const meterName = (id: MeterId) => `${METER_FOR[id]} meter`;
/** The four jacks along the front edge of a meter. */
export const METER_JACKS = [['a', -30, '20A'], ['ma', -11, 'µA mA'], ['com', 8, 'COM'], ['v', 29, 'VΩHz']] as const;
export type MeterJack = (typeof METER_JACKS)[number][0];
/** The meter lies on the desk with its back edge lowered a little: height of the face at the jacks. */
const JACK_LOCAL: [number, number] = [25.6, 76.5];
export const meterSockets = (): SocketDef[] => METER_IDS.flatMap((id) => METER_JACKS.map(([j, x, label]): SocketDef => ({ id: `${id}:${j}`, kind: 'jack', pos: rotateY([x, ...JACK_LOCAL], METER_AT[id].rotY, METER_AT[id].pos), label: `${meterName(id)} ${label} jack` })));

/** Test leads: 4 mm plugs at both ends, found in the VΩHz and COM jacks. */
export const meterCords = (): CordDef[] => METER_IDS.flatMap((id) => [
  { id: `${id}r`, name: `${meterName(id)} red lead`, reach: 700, wire: RED, ends: [RED, RED] },
  { id: `${id}k`, name: `${meterName(id)} black lead`, reach: 700, wire: BLACK, ends: [BLACK, BLACK] },
] as CordDef[]);
export function meterPlugs(): PcePlug[] {
  const Y = DESK_Y + 3;
  return METER_IDS.flatMap((id) => {
    // free ends lie on the table: Ig's in front of the meter, the other two on their own side of the kit
    const [px, , pz] = METER_AT[id].pos, right = KIT_POS[0] + BOX.w / 2, left = KIT_POS[0] - BOX.w / 2;
    const [xr, xk, za, zb] = id === 'm1' ? [px + 32, px + 4, pz + 110, pz + 172] : id === 'm2' ? [right + 32, right + 54, -60, 16] : [left - 46, left - 24, 30, 106];
    return ([['r', 'v', 'red', xr, RED], ['k', 'com', 'black', xk, BLACK]] as const).flatMap(([c, jack, word, x, color]): PcePlug[] => [
      { id: `${id}${c}:a`, kind: 'banana', cable: `${id}${c}`, label: `${meterName(id)} ${word} lead, meter end`, attachedTo: `${id}:${jack}`, rest: [x, Y, za], color },
      { id: `${id}${c}:b`, kind: 'banana', cable: `${id}${c}`, label: `${meterName(id)} ${word} lead, free end`, attachedTo: null, rest: [x, Y, zb], color },
    ]);
  });
}
/** What stands on the desk that a cable must go over: centre, footprint, turn, height. */
export const benchBlocks = () => [
  ...METER_IDS.map((id) => ({ pos: METER_AT[id].pos, rotY: METER_AT[id].rotY, w: 94, d: 194, top: METER_AT[id].pos[1] - DESK_Y + 26 })),
  { pos: [KIT_POS[0], DESK_Y, KIT_POS[2] - BOX.d] as V3, rotY: 0, w: BOX.w, d: BOX.d, top: BOX.h },
  ...PSUS.map((p) => ({ pos: p.pos, rotY: p.rotY, w: PSU_BOX.w, d: PSU_BOX.d, top: PSU_BOX.h + PSU_BOX.feet })),
];
