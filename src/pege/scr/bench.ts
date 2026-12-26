// SCR experiment on the bench: the kit's sockets, two bench supplies, three multimeters, the lamp
// with its two leads, and stackable 4 mm patch cords.

import { DESK_Y } from '../../lab3d/world.ts';
import type { CordDef, KitBench, PcePlug, SocketDef, V3 } from '../../pce/kit.ts';
import { KIT_POS } from '../../pce/world.ts';
import { BLACK, METER_IDS, PSUS, RED, benchBlocks, mainsLeads, mainsPlugs, meterCords, meterPlugs, meterSockets, psuKnobs, psuSockets } from '../bench.ts';
import { mainsSockets } from '../room.ts';
import { BOX, JACKS, LAMP_POS, LEVEL, panelToWorld } from './layout.ts';

const PATCH: CordDef[] = Array.from({ length: 6 }, (_, i) => {
  const c = i < 3 ? RED : BLACK;
  return { id: `p${i + 1}`, name: `Patch cord ${i + 1} (${i < 3 ? 'red' : 'black'})`, reach: 900, wire: c, ends: [c, c] };
});

const Y = DESK_Y + 3, [lx, , lz] = LAMP_POS;
/** Where the lamp's leads leave its holder. */
export const LAMP_LEADS: { plug: string; from: V3; dir: V3; wire: string }[] = [
  { plug: 'lamp:a', from: [lx + 14, DESK_Y + 6, lz - 9], dir: [0.8, 0.1, -0.6], wire: RED },
  { plug: 'lamp:b', from: [lx + 14, DESK_Y + 6, lz + 9], dir: [0.8, 0.1, 0.6], wire: RED },
];

function plugs(): Record<string, PcePlug> {
  const list: PcePlug[] = [...mainsPlugs(), ...meterPlugs()];
  PATCH.forEach((c, i) => {
    const x = -430 - i * 17;
    for (const [e, z] of [['a', 150], ['b', 262]] as const) list.push({ id: `${c.id}:${e}`, kind: 'banana', cable: c.id, label: `${c.name}, end ${e.toUpperCase()}`, attachedTo: null, rest: [x, Y, z], color: c.wire });
  });
  LAMP_LEADS.forEach((l, i) => list.push({ id: l.plug, kind: 'banana', cable: 'lamp', label: `Lamp lead ${i + 1}`, attachedTo: null, rest: [lx + 44 + i * 26, Y, lz + 78 + i * 20], color: l.wire, home: l.from }));
  return Object.fromEntries(list.map((p) => [p.id, p]));
}

const sockets: SocketDef[] = [
  ...JACKS.map((j): SocketDef => ({ id: j.id, kind: 'jack', pos: panelToWorld(j.x, j.y, LEVEL.jack - LEVEL.panel), label: j.label })),
  ...psuSockets(),
  ...meterSockets(),
  ...mainsSockets(),
];

export const SCR_BENCH: KitBench = {
  sockets, cords: [...PATCH, ...meterCords()], plugs, angled: true, noScope: true,
  knobs: { rg: 0, ...psuKnobs('vin'), ...psuKnobs('vg') },
  supplies: PSUS.map((p) => p.id), meters: [...METER_IDS],
  leads: [...mainsLeads(), ...LAMP_LEADS], flatLid: true, blocks: benchBlocks(),
  cordFoot: [KIT_POS[0], DESK_Y, KIT_POS[2]],
  box: { w: BOX.w, d: BOX.d, top: LEVEL.jack },
};
