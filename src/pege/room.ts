// The Power Electronics bench: a laminate table with a plain dark panel along its back edge and a
// switchboard at each end of it. Sizes in millimetres, estimated from the lab's photograph.

import { DESK_Y } from '../lab3d/world.ts';
import type { SocketDef, V3 } from '../pce/kit.ts';

export const TABLE = { w: 1800, back: -520, front: 390 };
/** The back panel stands on the table against the wall, its ends in line with the ends of the table; `face` is the z of its front. */
export const BACK = { w: TABLE.w, h: 480, face: -405 };

/** Modules of a switchboard from its outer end to its inner end: switch, lit indicator, 5-pin socket. */
export type Module = 'sw' | 'neon' | 'socket';
const MODULES: Module[] = ['sw', 'neon', 'sw', 'socket', 'sw', 'socket'];
export const MODULE_W: Record<Module, number> = { sw: 23, neon: 23, socket: 46 };
export const STRIP = { w: 184, h: 62, d: 8 };
/** side -1: left end of the panel, 1: right end (the mirror image). */
export const STRIPS = ([-1, 1] as const).map((side) => {
  let x = STRIP.w / 2;
  const modules = MODULES.map((kind) => { const w = MODULE_W[kind], at = side * (x - w / 2); x -= w; return { kind, x: at }; });
  return { side, pos: [side * 750, DESK_Y + 98, BACK.face] as V3, modules };
});
export const mainsSockets = (): SocketDef[] => STRIPS.flatMap(({ side, pos, modules }) =>
  modules.filter((m) => m.kind === 'socket').map((m, i): SocketDef => ({ id: `ac:${side < 0 ? 'l' : 'r'}${i + 1}`, kind: 'ac', pos: [pos[0] + m.x, pos[1] - 5, pos[2] + STRIP.d + 0.6], label: `${side < 0 ? 'Left' : 'Right'} switchboard, socket ${i + 1} (230 V)` })));
