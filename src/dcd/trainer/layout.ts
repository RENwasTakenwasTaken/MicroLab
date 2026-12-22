// PICT E&TC "Digital Trainer Board": geometry measured on the lab's top-view photograph after
// rectifying it (dcd-reference/trainer_top.jpg, warped to 1520 x 1184 px). The 16-pin DIPs on the
// board (19.5 mm) are about 84 px long, so the board is taken as 356 x 277 mm. Positions are kept in
// rectified pixels and px() turns them into millimetres on the board: x to the right, y towards the
// front edge, origin at the board's top-left corner.

import type { V3 } from '../../pce/kit.ts';
import { KIT_POS } from '../../pce/world.ts';

export const PANEL = { w: 356, h: 277 };
/** Wooden tray (outside), its wall thickness, and the lid's depth. */
export const BOX = { w: 388, d: 309, h: 70, wall: 12, lid: 46 };
/** Heights above the desk: board surface, top of a 2 mm socket, rim of the tray. */
export const LEVEL = { panel: 58, sock: 64, rim: 70 };

const S = 1520 / PANEL.w;
export const X = (x: number) => x / S;
export const px = (x: number, y: number): [number, number] => [x / S, y / S];

/** Board coordinates (mm) + height above the board -> world coordinates. */
export function panelToWorld(x: number, y: number, h = 0): V3 {
  return [KIT_POS[0] + x - PANEL.w / 2, KIT_POS[1] + LEVEL.panel + h, KIT_POS[2] + y - PANEL.h / 2];
}

export type ZifId = 'u1' | 'u2' | 'u3' | 'u4' | 'u5' | 'u6';
export const ZIF_IDS: ZifId[] = ['u1', 'u2', 'u3', 'u4', 'u5', 'u6'];
const ROWS_TOP = [70, 130, 190, 250, 310, 370, 430, 490], ROWS_BOT = [690, 750, 810, 870, 932, 992, 1052, 1112];
/** ZIF sockets: centre, the two breakout columns (left = pins 1 to 8 downwards, right = pins 16 to 9) and their rows. */
export const ZIFS: Record<ZifId, { x: number; y: number; left: number; right: number; rows: number[]; label: [number, number] }> = {
  u1: { x: X(437), y: X(258), left: X(335), right: X(538), rows: ROWS_TOP.map(X), label: px(443, 66) },
  u2: { x: X(728), y: X(258), left: X(621), right: X(822), rows: ROWS_TOP.map(X), label: px(731, 66) },
  u3: { x: X(1015), y: X(256), left: X(902), right: X(1104), rows: ROWS_TOP.map(X), label: px(1008, 64) },
  u4: { x: X(437), y: X(890), left: X(337), right: X(540), rows: ROWS_BOT.map(X), label: px(448, 687) },
  u5: { x: X(725), y: X(890), left: X(618), right: X(818), rows: ROWS_BOT.map(X), label: px(733, 685) },
  u6: { x: X(1010), y: X(890), left: X(897), right: X(1100), rows: ROWS_BOT.map(X), label: px(1016, 684) },
};

/** The lever's pivot, from the centre of its ZIF socket (board mm): at the pin-1 end, on the left. */
export const LEVER: [number, number] = [-5.6, -16.5];

/** Every 2 mm socket on the board. kind: plain (silver), vcc (red collar), gnd (black collar), vm (white, the voltmeter). */
export type SockKind = 'io' | 'vcc' | 'gnd' | 'vm';
export interface SockDef { id: string; x: number; y: number; kind: SockKind; label: string }
const sock = (id: string, p: [number, number], label: string, kind: SockKind = 'io'): SockDef => ({ id, x: X(p[0]), y: X(p[1]), kind, label });

/** Logic switches 11 (MSB, top) to 0 (LSB): row heights, and the x of the toggle, its LED and its socket. */
export const SW_Y = [732, 670, 610, 550, 490, 430, 370, 310, 250, 190, 130, 70].map(X);
export const SW_X = { toggle: X(88), led: X(160), sock: X(254), num: X(205) };
/** Output LEDs L11 to L0 (index = number) and their input sockets, staggered in two columns. */
export const LED_Y = [748, 708, 665, 625, 583, 543, 500, 462, 420, 380, 337, 300].map(X);
export const LED_X = X(1458);
const LED_SOCK: [number, number][] = [[1280, 746], [1218, 706], [1280, 666], [1218, 625], [1280, 585], [1218, 545], [1280, 505], [1218, 464], [1280, 424], [1218, 383], [1280, 343], [1218, 302]];

const zifSocks = ZIF_IDS.flatMap((z) => {
  const d = ZIFS[z];
  return d.rows.flatMap((y, i): SockDef[] => [
    { id: `${z}.p${i + 1}`, x: d.left, y, kind: 'io', label: `${z.toUpperCase()} pin ${i + 1}` },
    { id: `${z}.p${16 - i}`, x: d.right, y, kind: 'io', label: `${z.toUpperCase()} pin ${16 - i}` },
  ]);
});
const SUPPLY_X = { vcc: [[328, 392], [620, 683], [910, 975]], gnd: [[475, 538], [762, 825], [1058, 1122]] };

export const SOCKS: SockDef[] = [
  ...SW_Y.map((y, n) => ({ id: `sw.${n}`, x: SW_X.sock, y, kind: 'io' as const, label: `Switch ${n} output` })),
  sock('clk.out', [247, 858], 'ASTABLE CLK output'),
  sock('mono.pos', [248, 1012], 'MONOSTABLE CLK output (positive pulse)'),
  sock('mono.neg', [248, 1113], 'MONOSTABLE CLK output (negative pulse)'),
  ...zifSocks,
  ...SUPPLY_X.vcc.flat().map((x, i) => sock(`vcc.${i + 1}`, [x, 582], 'VCC (+5 V)', 'vcc')),
  ...SUPPLY_X.gnd.flat().map((x, i) => sock(`gnd.${i + 1}`, [x, 582], 'GND', 'gnd')),
  sock('vm.pos', [1198, 222], 'Digital voltmeter +', 'vm'),
  sock('vm.neg', [1280, 222], 'Digital voltmeter −', 'vm'),
  ...LED_SOCK.map((p, n) => sock(`led.${n}`, p, `LED L${n} input`)),
  sock('seg.l.c', [1248, 1050], 'Left display: C'), sock('seg.l.a', [1310, 1048], 'Left display: A (LSB)'),
  sock('seg.l.d', [1217, 1110], 'Left display: D (MSB)'), sock('seg.l.b', [1278, 1110], 'Left display: B'),
  sock('seg.r.c', [1390, 1050], 'Right display: C'), sock('seg.r.a', [1452, 1048], 'Right display: A (LSB)'),
  sock('seg.r.d', [1360, 1110], 'Right display: D (MSB)'), sock('seg.r.b', [1422, 1110], 'Right display: B'),
];
export const SOCK = Object.fromEntries(SOCKS.map((s) => [s.id, s])) as Record<string, SockDef>;

/** Fixed parts and controls (mm). */
export const PARTS = {
  clk: { chip: px(135, 857), toggle: px(98, 917), led: px(182, 917) },
  mono: { chip: px(135, 1015), button: px(120, 1113), led: px(182, 1060) },
  meter: { x: X(1255), y: X(115), w: X(165), h: X(90) },
  rocker: px(1440, 128),
  uln: [px(1360, 385), px(1360, 632)],
  seg: { l: px(1272, 843), r: px(1420, 843), w: X(62), h: X(80) },
  bcd: [px(1258, 993), px(1405, 993)],
  cord: px(1500, 215),
};
/** Printed section borders (mm): [x0, y0, x1, y1]. */
export const BOXES: Record<string, [number, number, number, number]> = {
  sw: [X(22), X(42), X(290), X(785)], clk: [X(22), X(785), X(290), X(948)], mono: [X(22), X(948), X(290), X(1150)],
  ic: [X(292), X(42), X(1165), X(1150)], meter: [X(1167), X(42), X(1492), X(250)], led: [X(1167), X(250), X(1492), X(795)], seg: [X(1167), X(795), X(1492), X(1150)],
};
