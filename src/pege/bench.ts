// What every Power Electronics experiment shares: the department's bench supplies (0-30 V, 1 A), the
// MECO multimeters with their loose test leads and the 4 mm patch cords. Each experiment says which
// supply and meter stands where (a PegeSetup) and builds its bench from these parts.

import { DESK_Y, rotateY } from '../lab3d/world.ts';
import type { CordDef, KitBench, PcePlug, SocketDef, V3 } from '../pce/kit.ts';
import { KIT_POS } from '../pce/world.ts';
import { mainsSockets } from './room.ts';

export const RED = '#c4241d', BLACK = '#1b1b1e';

// ------------------------------------------------------------ bench supplies
/** vin: the supply of the main circuit (anode, drain) · vin2: a second one for it, standing on vin · vg: the gate supply */
export type PsuId = 'vin' | 'vin2' | 'vg';
/** Outside of the cabinet (mm) and the rubber feet it stands on. */
export const PSU_BOX = { w: 290, h: 180, d: 230, feet: 5 };
export interface PsuPlace { id: PsuId; name: string; short: string; /** paper label stuck on the front, over the V */ tag?: [string, string]; /** name of its view, when it is not just its own */ view?: string; pos: V3; rotY: number }
/** Where the two supplies stand: behind the kit, to its left and right, turned towards the student. */
export const PSU_LEFT = { pos: [-500, DESK_Y, -100] as V3, rotY: 0.26 }, PSU_RIGHT = { pos: [302, DESK_Y, -140] as V3, rotY: -0.2 };
/** A second supply standing on the right one. */
export const PSU_RIGHT_TOP = { pos: [PSU_RIGHT.pos[0], DESK_Y + PSU_BOX.h + PSU_BOX.feet, PSU_RIGHT.pos[2]] as V3, rotY: PSU_RIGHT.rotY };
/** Binding posts on the front: x from the centre, y from the bottom of the cabinet, and how far they stand out. */
export const POST = { plus: [-18, 30], minus: [45, 30], out: 17 } as const;
/** A point on a supply's front (x from the centre, y from the bottom of the cabinet) in the world. */
export const psuPoint = (p: PsuPlace, x: number, y: number, out = 0): V3 => rotateY([x, PSU_BOX.feet + y, PSU_BOX.d / 2 + out], p.rotY, p.pos);

/** The front knobs, 0 to 1, as volts and amps. With both CV knobs at the end the display shows 31.0. */
export const setVolts = (k: Record<string, number>, id: PsuId) => 29.4 * k[`${id}.cv`] + 1.5 * k[`${id}.cvf`];
export const setAmps = (k: Record<string, number>, id: PsuId) => 0.005 + 0.93 * k[`${id}.cc`] + 0.07 * k[`${id}.ccf`];
/** As found: voltage at zero, the current limit wherever the last batch left it. */
export const psuKnobs = (id: PsuId): Record<string, number> => ({ [`${id}.cv`]: 0, [`${id}.cvf`]: 0, [`${id}.cc`]: 0.6, [`${id}.ccf`]: 0.4 });

const psuSockets = (psus: PsuPlace[]): SocketDef[] => psus.flatMap((p) => {
  const dir: V3 = rotateY([0, 0, 1], p.rotY, [0, 0, 0]);
  return ([['+', POST.plus, 'red +'], ['-', POST.minus, 'black −']] as const).map(([s, [x, y], label]): SocketDef => ({ id: `${p.id}${s}`, kind: 'jack', pos: psuPoint(p, x, y, POST.out), dir, label: `${p.name} (${p.short}) ${label}` }));
});

/** Each supply's mains plug, found lying on the table beside it, and its cord. */
export const mainsPlugs = (psus: PsuPlace[]): PcePlug[] => psus.map((p) => ({ id: `mains:${p.id}`, kind: 'ac', cable: `mains:${p.id}`, label: `${p.short} supply's mains plug`, attachedTo: null, rest: [p.pos[0] < 0 ? -742 : p.pos[1] > DESK_Y ? 640 : 556, DESK_Y + 9, -215] }));
const mainsLeads = (psus: PsuPlace[]): NonNullable<KitBench['leads']> => psus.map((p) => ({ plug: `mains:${p.id}`, from: rotateY([p.pos[0] < 0 ? -70 : 70, 36, -PSU_BOX.d / 2], p.rotY, p.pos), dir: rotateY([0, 0, -1], p.rotY, [0, 0, 0]), wire: '#1c1c1e', radius: 2.4 }));

// ------------------------------------------------------------ the kit's box
/** A pine box whose lid lies open behind it, resting on its far edge, so the lid slopes back a little. */
export interface BoxDims { w: number; d: number; h: number; wall: number; /** height of the panel, and of the top of a banana socket */ panel: number; jack: number }
export const LID = { h: 59.7, tilt: 0.06 };
/** A meter lying on the open lid, x from the middle of the kit (the lid slopes the way a meter does). */
export const inLid = (box: BoxDims, x: number): V3 => [KIT_POS[0] + x, DESK_Y + box.h - (box.d / 2 + 9) * Math.sin(LID.tilt), KIT_POS[2] - box.d - 9];

// ------------------------------------------------------------ multimeters
export const METER_IDS = ['m1', 'm2', 'm3'] as const;
export type MeterId = (typeof METER_IDS)[number];
export interface MeterPlace {
  pos: V3; rotY: number;
  /** what the paper label on it says it is for */
  label: string;
  /** where the free ends of its leads lie: x of red and black, z of the back and front end of a plug */
  free: { x: [number, number]; z: [number, number] };
}
export interface PegeSetup { box: BoxDims; psus: PsuPlace[]; meters: Record<MeterId, MeterPlace> }
/** Free ends of a meter that lies on the desk: in front of it. */
export const inFront = ([x, , z]: V3): MeterPlace['free'] => ({ x: [x + 32, x + 4], z: [z + 110, z + 172] });
export const meterName = (s: PegeSetup, id: MeterId) => `${s.meters[id].label} meter`;
/** The four jacks along the front edge of a meter. */
export const METER_JACKS = [['a', -30, '20A'], ['ma', -11, 'µA mA'], ['com', 8, 'COM'], ['v', 29, 'VΩHz']] as const;
export type MeterJack = (typeof METER_JACKS)[number][0];
/** The meter lies on the desk with its back edge lowered a little: height of the face at the jacks. */
const JACK_LOCAL: [number, number] = [25.6, 76.5];
const meterSockets = (s: PegeSetup): SocketDef[] => METER_IDS.flatMap((id) => METER_JACKS.map(([j, x, label]): SocketDef => ({ id: `${id}:${j}`, kind: 'jack', pos: rotateY([x, ...JACK_LOCAL], s.meters[id].rotY, s.meters[id].pos), label: `${meterName(s, id)} ${label} jack` })));

/** Test leads: 4 mm plugs at both ends, found in the VΩHz and COM jacks. */
const meterCords = (s: PegeSetup): CordDef[] => METER_IDS.flatMap((id): CordDef[] => [
  { id: `${id}r`, name: `${meterName(s, id)} red lead`, reach: 700, wire: RED, ends: [RED, RED] },
  { id: `${id}k`, name: `${meterName(s, id)} black lead`, reach: 700, wire: BLACK, ends: [BLACK, BLACK] },
]);
function meterPlugs(s: PegeSetup): PcePlug[] {
  const Y = DESK_Y + 3;
  return METER_IDS.flatMap((id) => {
    const { free: { x: [xr, xk], z: [za, zb] } } = s.meters[id], name = meterName(s, id);
    return ([['r', 'v', 'red', xr, RED], ['k', 'com', 'black', xk, BLACK]] as const).flatMap(([c, jack, word, x, color]): PcePlug[] => [
      { id: `${id}${c}:a`, kind: 'banana', cable: `${id}${c}`, label: `${name} ${word} lead, meter end`, attachedTo: `${id}:${jack}`, rest: [x, Y, za], color },
      { id: `${id}${c}:b`, kind: 'banana', cable: `${id}${c}`, label: `${name} ${word} lead, free end`, attachedTo: null, rest: [x, Y, zb], color },
    ]);
  });
}

// ------------------------------------------------------------ the whole bench
/** Six stackable 4 mm patch cords, three red and three black, in front of the left supply. */
const PATCH: CordDef[] = Array.from({ length: 6 }, (_, i) => {
  const c = i < 3 ? RED : BLACK;
  return { id: `p${i + 1}`, name: `Patch cord ${i + 1} (${i < 3 ? 'red' : 'black'})`, reach: 900, wire: c, ends: [c, c] };
});
const patchPlugs = (): PcePlug[] => PATCH.flatMap((c, i) => ([['a', 150], ['b', 262]] as const).map(([e, z]): PcePlug => ({ id: `${c.id}:${e}`, kind: 'banana', cable: c.id, label: `${c.name}, end ${e.toUpperCase()}`, attachedTo: null, rest: [-430 - i * 17, DESK_Y + 3, z], color: c.wire })));

/** What stands on the desk that a cable must go over: centre, footprint, turn, height. */
const benchBlocks = ({ box, psus, meters }: PegeSetup) => [
  ...METER_IDS.map((id) => ({ pos: meters[id].pos, rotY: meters[id].rotY, w: 94, d: 194, top: meters[id].pos[1] - DESK_Y + 26 })),
  { pos: [KIT_POS[0], DESK_Y, KIT_POS[2] - box.d] as V3, rotY: 0, w: box.w, d: box.d, top: box.h },
  ...psus.map((p) => ({ pos: p.pos, rotY: p.rotY, w: PSU_BOX.w, d: PSU_BOX.d, top: p.pos[1] - DESK_Y + PSU_BOX.h + PSU_BOX.feet })),
];

/** The bench of an experiment: supplies, meters and cords as set up, plus the kit's own sockets, knobs and loose parts. */
export function pegeBench(s: PegeSetup, kit: { jacks: SocketDef[]; knobs?: Record<string, number>; plugs?: PcePlug[]; leads?: NonNullable<KitBench['leads']> }): KitBench {
  return {
    sockets: [...kit.jacks, ...psuSockets(s.psus), ...meterSockets(s), ...mainsSockets()],
    cords: [...PATCH, ...meterCords(s)],
    plugs: () => Object.fromEntries([...mainsPlugs(s.psus), ...meterPlugs(s), ...patchPlugs(), ...(kit.plugs ?? [])].map((p) => [p.id, { ...p }])),
    knobs: { ...kit.knobs, ...Object.assign({}, ...s.psus.map((p) => psuKnobs(p.id))) },
    angled: true, noScope: true, flatLid: true,
    supplies: s.psus.map((p) => p.id), meters: [...METER_IDS],
    leads: [...mainsLeads(s.psus), ...(kit.leads ?? [])], blocks: benchBlocks(s),
    cordFoot: [KIT_POS[0], DESK_Y, KIT_POS[2]],
    box: { w: s.box.w, d: s.box.d, top: s.box.jack },
  };
}
