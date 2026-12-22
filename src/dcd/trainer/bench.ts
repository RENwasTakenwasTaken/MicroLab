// Digital trainer on the bench: every 2 mm socket of the board, the mains plug and the stackable
// 2 mm patch cords. No oscilloscope on this bench: the component rack stands where it would be.

import { DESK_Y } from '../../lab3d/world.ts';
import type { CordDef, KitBench, PcePlug, SocketDef, V3 } from '../../pce/kit.ts';
import { KIT_POS, WALL_SOCKET } from '../../pce/world.ts';
import { BOX, LEVEL, PANEL, PARTS, SOCKS, panelToWorld } from './layout.ts';

// twelve red cords and twelve black ones
const C = { red: '#d3251f', black: '#1d1e21' };
const COLORS: (keyof typeof C)[] = Array.from({ length: 24 }, (_, i) => (i < 12 ? 'red' : 'black'));
const CORDS: CordDef[] = COLORS.map((c, i) => ({ id: `c${i + 1}`, name: `Cord ${i + 1} (${c})`, reach: 470, wire: C[c], ends: [C[c], C[c]] }));

const Y = DESK_Y + 3;
function plugs(): Record<string, PcePlug> {
  const out: Record<string, PcePlug> = {};
  const add = (id: string, kind: PcePlug['kind'], label: string, cable: string, rest: V3) => { out[id] = { id, kind, label, cable, attachedTo: null, rest }; };
  add('mains', 'ac', 'Trainer mains plug', 'mains', [-470, DESK_Y + 9, -300]);
  // cords laid out side by side on the desk, left of the tray: the red ones behind, the black ones in front
  const left = KIT_POS[0] - BOX.w / 2;
  CORDS.forEach((c, i) => {
    const x = left - 34 - (i % 12) * 13, z = KIT_POS[2] - 60 + Math.floor(i / 12) * 100;
    add(`${c.id}:a`, 'sleeve', `${c.name}, end A`, c.id, [x, Y, z]);
    add(`${c.id}:b`, 'sleeve', `${c.name}, end B`, c.id, [x, Y, z + 70]);
  });
  return out;
}

const sockets: SocketDef[] = [
  ...SOCKS.map((s): SocketDef => ({ id: s.id, kind: 'pin', pos: panelToWorld(s.x, s.y, LEVEL.sock - LEVEL.panel), label: s.label, noClip: true })),
  WALL_SOCKET,
];

// the mains cord leaves through the tray's right wall, near the back
const right = KIT_POS[0] + BOX.w / 2, cz = KIT_POS[2] + PARTS.cord[1] - PANEL.h / 2;
export const DT_BENCH: KitBench = {
  sockets, cords: CORDS, plugs, stack: true, stackMax: 3, angled: true, noScope: true,
  knobs: { ...Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`sw${i}`, 0])), clk1k: 0 },
  cordFoot: [right + 26, DESK_Y + 3.4, cz - 30],
  cordPath: [[right - 2, KIT_POS[1] + 44, cz], [right + 10, KIT_POS[1] + 40, cz - 4], [right + 20, DESK_Y + 14, cz - 18], [right + 26, DESK_Y + 3.4, cz - 30]],
  box: { w: BOX.w, d: BOX.d, top: LEVEL.rim },
};
