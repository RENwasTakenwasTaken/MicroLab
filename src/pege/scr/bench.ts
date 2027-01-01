// SCR experiment on the bench: the kit's sockets, two bench supplies, three multimeters and the lamp
// with its two leads.

import { DESK_Y } from '../../lab3d/world.ts';
import type { PcePlug, V3 } from '../../pce/kit.ts';
import { PSU_LEFT, PSU_RIGHT, RED, inFront, inLid, pegeBench, type PegeSetup } from '../bench.ts';
import { KIT_POS } from '../../pce/world.ts';
import { BOX, JACKS, LAMP_POS, panelToWorld } from './layout.ts';

const right = KIT_POS[0] + BOX.w / 2, left = KIT_POS[0] - BOX.w / 2, IG: V3 = [108, DESK_Y, 168];
/** Vak and Ia lie side by side on the open lid, Ig beside the kit. */
export const SCR_SETUP: PegeSetup = {
  box: BOX,
  psus: [
    { id: 'vin', name: 'Anode supply', short: 'Vin', tag: ['Vin', '(0 to 30V)'], ...PSU_LEFT },
    { id: 'vg', name: 'Gate supply', short: 'Vg', ...PSU_RIGHT },
  ],
  meters: {
    m1: { label: 'Ig', pos: IG, rotY: -0.03, free: inFront(IG) },
    m2: { label: 'Ia', pos: inLid(BOX, 58), rotY: -0.02, free: { x: [right + 32, right + 54], z: [-60, 16] } },
    m3: { label: 'Vak', pos: inLid(BOX, -58), rotY: 0.02, free: { x: [left - 46, left - 24], z: [30, 106] } },
  },
};

const Y = DESK_Y + 3, [lx, , lz] = LAMP_POS;
/** Where the lamp's leads leave its holder. */
const LAMP_LEADS: { plug: string; from: V3; dir: V3; wire: string }[] = [
  { plug: 'lamp:a', from: [lx + 14, DESK_Y + 6, lz - 9], dir: [0.8, 0.1, -0.6], wire: RED },
  { plug: 'lamp:b', from: [lx + 14, DESK_Y + 6, lz + 9], dir: [0.8, 0.1, 0.6], wire: RED },
];

export const SCR_BENCH = pegeBench(SCR_SETUP, {
  jacks: JACKS.map((j) => ({ id: j.id, kind: 'jack', pos: panelToWorld(j.x, j.y, BOX.jack - BOX.panel), label: j.label })),
  knobs: { rg: 0 },
  plugs: LAMP_LEADS.map((l, i): PcePlug => ({ id: l.plug, kind: 'banana', cable: 'lamp', label: `Lamp lead ${i + 1}`, attachedTo: null, rest: [lx + 44 + i * 26, Y, lz + 78 + i * 20], color: l.wire, home: l.from })),
  leads: LAMP_LEADS,
});
