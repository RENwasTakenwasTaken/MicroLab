// Printed surfaces of the digital trainer, redrawn from the lab's photographs: the green board with
// its white legend, and the "Pin Configuration for Digital IC's" chart inside the lid (drawn from
// the same pin tables the ICs use, so the chart and the simulation cannot disagree).

import * as THREE from 'three';
import { IC } from './ics.ts';
import { BOXES, LED_X, LED_Y, PANEL, PARTS, SOCKS, SW_X, SW_Y, X, ZIFS, ZIF_IDS } from './layout.ts';

type Align = 'left' | 'center' | 'right';
const finish = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

export function boardTexture(): THREE.CanvasTexture {
  const S = 7, c = document.createElement('canvas');
  c.width = Math.round(PANEL.w * S); c.height = Math.round(PANEL.h * S);
  const g = c.getContext('2d')!;
  g.scale(S, S);
  g.fillStyle = '#17713a'; g.fillRect(0, 0, PANEL.w, PANEL.h);
  const INK = '#eef3ec';
  g.strokeStyle = INK; g.fillStyle = INK; g.lineCap = 'round'; g.lineJoin = 'round'; g.textBaseline = 'middle';
  const text = (t: string, x: number, y: number, size = 2.4, align: Align = 'center', weight = 700) => { g.font = `${weight} ${size}px Georgia, 'Times New Roman', serif`; g.textAlign = align; g.fillText(t, x, y); };
  const line = (pts: number[], w = 0.35) => { g.lineWidth = w; g.beginPath(); for (let i = 0; i < pts.length; i += 2) { if (i) g.lineTo(pts[i], pts[i + 1]); else g.moveTo(pts[i], pts[i + 1]); } g.stroke(); };
  const ring = (x: number, y: number, r: number, w = 0.3) => { g.lineWidth = w; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); };

  for (const [x0, y0, x1, y1] of Object.values(BOXES)) { g.lineWidth = 0.5; g.strokeRect(x0, y0, x1 - x0, y1 - y0); }
  text('PICT–DEPARTMENT OF ELECTRONICS AND TELECOMMUNICATION ENGG.', X(895), X(20), 4.4, 'center', 700);
  text('DIGITAL TRAINER BOARD', X(757), X(1168), 3.6, 'center', 700);

  // switches
  SW_Y.forEach((y, n) => {
    text(String(n), SW_X.num, y, 3.2);
    ring(SW_X.toggle, y, 3.4); ring(SW_X.led, y, 2.2);
    g.lineWidth = 0.3; g.strokeRect(SW_X.led - 1.6, y + 6.4, 7, 1.6);
    ring(X(42), y, 1.1);
  });
  text('MSB', SW_X.num, SW_Y[11] - 4.6, 2.6); text('LSB', SW_X.num, SW_Y[0] - 4.6, 2.6);

  // clocks
  text('ASTABLE', X(212), X(797), 3); text('CLK', X(204), X(815), 3);
  line([X(232), X(836), X(232), X(826), X(242), X(826), X(242), X(836), X(252), X(836), X(252), X(826), X(262), X(826), X(262), X(836), X(272), X(836)], 0.45);
  text('1 Hz', X(52), X(917), 3); text('1KHz', X(146), X(917), 3);
  text('MONOSTABLE', X(226), X(962), 3); text('CLK', X(218), X(981), 3);
  line([X(205), X(1019), X(211), X(1019), X(211), X(1006), X(221), X(1006), X(221), X(1019), X(227), X(1019)], 0.45);
  line([X(203), X(1106), X(209), X(1106), X(214), X(1122), X(222), X(1106), X(228), X(1106)], 0.45);
  for (const k of [PARTS.clk.chip, PARTS.mono.chip]) { g.lineWidth = 0.3; g.strokeRect(k[0] - 6.4, k[1] - 5.6, 12.8, 11.2); }

  // IC area
  for (const z of ZIF_IDS) text(z.toUpperCase(), ZIFS[z].label[0], ZIFS[z].label[1], 3);
  for (const [x, t] of [[360, 'VCC'], [506, 'GND'], [651, 'VCC'], [793, 'GND'], [942, 'VCC'], [1090, 'GND']] as const) text(t, X(x), X(543), 3);
  for (const s of SOCKS) ring(s.x, s.y, s.kind === 'io' ? 3.3 : s.kind === 'vm' ? 4.6 : 5.6, 0.25);

  // voltmeter
  { const m = PARTS.meter; g.lineWidth = 0.6; g.strokeRect(m.x - m.w / 2, m.y - m.h / 2, m.w, m.h); }
  text('V', X(1362), X(120), 9, 'center', 400); text('DIGITAL  VOLTMETER', X(1258), X(180), 2.9);

  // output LEDs
  text('MSB', X(1190), X(275), 2.6); text('LSB', X(1190), X(776), 2.6);
  LED_Y.forEach((y, n) => {
    const s = SOCKS.find((q) => q.id === `led.${n}`)!;
    text(String(n), X(1186), s.y, 3);
    if (n % 2 === 0) line([X(1198), s.y, s.x - 4, s.y], 0.3);
    text(`L${n}`, LED_X + 4.6, y + 0.4, 2.3, 'left');
  });
  line([X(1320), X(270), X(1378), X(270)], 0.3); ring(X(1320), X(270), 0.9); ring(X(1378), X(270), 0.9);

  // displays
  text('7 SEGMENT', X(1338), X(830), 2.9); text('DISPLAY', X(1338), X(853), 2.9);
  for (const [x, y, t] of [[1280, 1050, 'C'], [1342, 1048, 'A'], [1248, 1110, 'D'], [1308, 1110, 'B'], [1420, 1050, 'C'], [1482, 1048, 'A'], [1390, 1110, 'D'], [1452, 1110, 'B']] as const) text(t, X(x), X(y), 3);
  text('LSB', X(1345), X(1028), 2.5); text('LSB', X(1474), X(1020), 2.5);
  return finish(c);
}

/** The chart glued inside the lid: one DIP outline per IC with its pin names, grouped as on the real sheet. */
export function lidTexture(): THREE.CanvasTexture {
  const W = 2048, H = 1536, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = '#f4f4f1'; g.fillRect(0, 0, W, H);
  g.textBaseline = 'middle'; g.lineJoin = 'round';
  const RED = '#c8202a', INK = '#1c1c1e';
  const text = (t: string, x: number, y: number, size: number, color = INK, align: Align = 'center', weight = 700) => { g.font = `${weight} ${size}px Arial, Helvetica, sans-serif`; g.textAlign = align; g.fillStyle = color; g.fillText(t, x, y); };
  const frame = (x: number, y: number, w: number, h: number, color: string) => { g.strokeStyle = color; g.lineWidth = 5; g.beginPath(); g.roundRect(x, y, w, h, 14); g.stroke(); };
  /** one IC: centre x, top y; ids listed inside the body */
  const dip = (cx: number, y0: number, ids: string[], title: string) => {
    const d = IC[ids[0]], n = d.pins / 2, pitch = 28, bw = 150, bh = n * pitch + 14;
    g.strokeStyle = INK; g.lineWidth = 2.5; g.strokeRect(cx - bw / 2, y0, bw, bh);
    g.fillStyle = INK; g.beginPath(); g.arc(cx - bw / 2 + 14, y0 + 12, 4, 0, 7); g.fill();
    title.split('\n').forEach((t, i) => text(t, cx, y0 + 40 + i * 19, 15, RED));
    ids.forEach((id, i) => text(id, cx, y0 + bh - 26 - (ids.length - 1 - i) * 26, 21, INK));
    for (let i = 0; i < n; i++) {
      const y = y0 + 21 + i * pitch, r = d.pins - i;
      g.lineWidth = 1.6; g.strokeRect(cx - bw / 2 - 26, y - 10, 26, 20); g.strokeRect(cx + bw / 2, y - 10, 26, 20);
      text(String(i + 1), cx - bw / 2 - 13, y, 13, INK, 'center', 600); text(String(r), cx + bw / 2 + 13, y, 13, INK, 'center', 600);
      text(d.pinNames[i], cx - bw / 2 - 32, y, 14, INK, 'right'); text(d.pinNames[r - 1], cx + bw / 2 + 32, y, 14, INK, 'left');
    }
  };
  text("Pin Configuration for Digital IC's", W / 2, 66, 56, RED);
  // row 1: gates and comparator (blue frame), driver and decoder (red frame)
  frame(40, 120, 1290, 330, '#27357e'); frame(1350, 120, 658, 330, RED);
  dip(210, 160, ['7400', '7408', '7432', '7486'], 'Logic\nGates'); dip(530, 160, ['7402'], 'NOR\nGate'); dip(850, 160, ['7404'], 'NOT\nGate'); dip(1160, 150, ['7485'], '4 BIT\nMAGNITUDE\nCOMPARATOR');
  dip(1530, 150, ['ULN2003'], 'DRIVER IC\n(DARLINGTON\nARRAY)'); dip(1850, 150, ['7447'], 'BCD TO\n7 SEGMENT\nDECODER');
  // row 2: counters, register, flip-flops (green frame)
  frame(40, 470, 1968, 330, '#2e7d4f');
  dip(190, 520, ['7490'], 'DECADE\nCOUNTER'); dip(520, 500, ['74191'], 'SYNCHRONOUS\nUP / DOWN\nCOUNTER'); dip(850, 520, ['7493'], '4 BIT\nRIPPLE\nCOUNTER');
  dip(1170, 500, ['74194'], '4 BIT\nUNIVERSAL\nSHIFT REGISTER'); dip(1500, 500, ['7476'], 'DUAL\nMS\nJ-K FF'); dip(1830, 520, ['7474'], 'DUAL\nD FF');
  // banner
  g.strokeStyle = INK; g.lineWidth = 3; g.strokeRect(40, 820, 1968, 150);
  text('Digital Trainer', 820, 898, 120, RED); text('with short circuit indication', 1440, 922, 32, INK);
  g.strokeStyle = '#27357e'; g.lineWidth = 5; g.beginPath(); g.arc(160, 895, 52, 0, 7); g.stroke(); text('PICT', 160, 895, 28, '#27357e');
  // row 3: multiplexers, parity, flip-flop, adder, decoder (pink frame)
  frame(40, 990, 1968, 500, '#c2185b');
  dip(190, 1030, ['74151'], '8:1\nMUX'); dip(520, 1050, ['74180'], '8 BIT\nPARITY\nGENERATOR'); dip(850, 1030, ['4027'], 'DUAL\nM-S\nJ-K FF');
  dip(1170, 1030, ['7483'], '4 BIT BINARY\nFull Adder'); dip(1500, 1030, ['74138'], '3:8\nDECODER'); dip(1830, 1030, ['74153'], 'Dual\n4:1\nMUX');
  return finish(c);
}

/** Small white label of a rack drawer. */
export function drawerLabel(t: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 96;
  const g = c.getContext('2d')!;
  g.fillStyle = '#f3f1ea'; g.fillRect(0, 0, 256, 96);
  g.fillStyle = '#17181a'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `700 ${t.length > 5 ? 44 : 56}px Arial, Helvetica, sans-serif`; g.fillText(t, 128, 52);
  return finish(c);
}

/** The voltmeter's red digits. */
export function meterTexture(): { tex: THREE.CanvasTexture; draw(t: string | null): void } {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d')!, tex = finish(c);
  const draw = (t: string | null) => {
    g.fillStyle = '#1a0d0c'; g.fillRect(0, 0, 256, 128);
    if (t !== null) { g.fillStyle = '#ff3b2a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = "700 84px 'Courier New', monospace"; g.fillText(t, 128, 70); }
    tex.needsUpdate = true;
  };
  draw(null);
  return { tex, draw };
}
