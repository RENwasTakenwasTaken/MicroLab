// MOSFET experiment on the bench: the kit, the gate supply on its left (VGS side), two drain supplies
// on its right (VDD side), one standing on the other, and three multimeters. In series the two give 60 V.

import { DESK_Y } from '../../lab3d/world.ts';
import type { V3 } from '../../pce/kit.ts';
import { KIT_POS } from '../../pce/world.ts';
import { PSU_LEFT, PSU_RIGHT, PSU_RIGHT_TOP, inFront, inLid, pegeBench, type PegeSetup } from '../bench.ts';
import { BOX, JACKS, panelToWorld } from './layout.ts';

const right = KIT_POS[0] + BOX.w / 2, left = KIT_POS[0] - BOX.w / 2, VGS: V3 = [-334, DESK_Y, 180];
/** ID and VDD lie side by side on the open lid, VGS beside the kit on the gate's side. */
export const MOSFET_SETUP: PegeSetup = {
  box: BOX,
  psus: [
    { id: 'vg', name: 'Gate supply', short: 'VGS', ...PSU_LEFT },
    { id: 'vin', name: 'Drain supply', short: 'Lower VDD', view: 'VDD supplies', ...PSU_RIGHT },
    { id: 'vin2', name: 'Drain supply', short: 'Upper VDD', ...PSU_RIGHT_TOP },
  ],
  meters: {
    m1: { label: 'VGS', pos: VGS, rotY: 0.03, free: inFront(VGS) },
    m2: { label: 'ID', pos: inLid(BOX, -50), rotY: 0.01, free: { x: [left - 52, left - 28], z: [10, 86] } },
    m3: { label: 'VDD', pos: inLid(BOX, 50), rotY: -0.01, free: { x: [right + 32, right + 54], z: [-40, 36] } },
  },
};
export const MOSFET_BENCH = pegeBench(MOSFET_SETUP, {
  jacks: JACKS.map((j) => ({ id: j.id, kind: 'jack', pos: panelToWorld(j.x, j.y, BOX.jack - BOX.panel), label: j.label })),
});
