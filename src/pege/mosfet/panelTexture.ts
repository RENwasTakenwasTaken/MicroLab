// The printed panel of the MOSFET kit, redrawn from the lab's photograph: magenta circuit on light
// blue, with the "1 kΩ" and "O.K." somebody wrote on it in pen.

import * as THREE from 'three';
import { JACKS, PANEL } from './layout.ts';

const S = 9, INK = '#c4186f', DARK = '#23304a', PEN = '#2b4f66';

export function mosfetPanelTexture() {
  const c = document.createElement('canvas');
  c.width = PANEL.w * S; c.height = PANEL.h * S;
  const g = c.getContext('2d')!;
  g.scale(S, S);
  g.fillStyle = '#a4cde6'; g.fillRect(0, 0, PANEL.w, PANEL.h);
  g.strokeStyle = g.fillStyle = INK;
  g.lineWidth = 0.6; g.lineCap = 'round'; g.lineJoin = 'round';
  const at = Object.fromEntries(JACKS.map((j) => [j.id.slice(4), j]));
  const line = (...p: [number, number][]) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
  const dot = (x: number, y: number, r = 1.1) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const text = (s: string, x: number, y: number, size = 5.2, color = DARK, font = '700', face = '"Times New Roman", serif') => { g.fillStyle = color; g.font = `${font} ${size}px ${face}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y); g.fillStyle = INK; };
  /** V with a small subscript, as in V GS */
  const volt = (subs: string, x: number, y: number) => { text('V', x - 2.4, y, 5.8); text(subs, x + 2.6, y + 1.3, 3.8); };
  const arrow = (x0: number, y0: number, x1: number, y1: number, head = 2.6) => {
    line([x0, y0], [x1, y1]);
    const a = Math.atan2(y1 - y0, x1 - x0);
    g.beginPath(); g.moveTo(x1, y1);
    for (const d of [0.42, -0.42]) g.lineTo(x1 - head * Math.cos(a + d), y1 - head * Math.sin(a + d));
    g.closePath(); g.fill();
  };
  text('V - I  Characteristics  of  MOSFET', PANEL.w / 2, 12, 8.4, INK, '700', 'Arial');

  const top = at['id-'].y, low = 141, gx = 62, dx = 85, gateY = 100, drainY = 81.5;
  // gate circuit
  line([at['vgs+'].x, at['vgs+'].y], [at['vgs+'].x, top], [gx, top], [gx, gateY], [72, gateY]); dot(gx, gateY);
  text('Rg', 41, 34, 5.4);
  text('+', 12, 76, 5.5); text('−', 11.5, 116, 5.5);
  volt('GS', 22, 88); text('( 0 to 5V )', 22, 97, 5);
  // MOSFET: gate plate, broken channel, drain, source and the arrow of an n-channel device
  g.lineWidth = 0.9; line([72.5, 78], [72.5, gateY]); g.lineWidth = 0.6;
  line([75, 78], [75, 84.5]); line([75, 86.8], [75, 93]); line([75, 95.2], [75, 101.5]);
  line([75, drainY], [dx, drainY], [dx, top]); dot(dx, top, 1); arrow(dx, 62, dx, 71);
  line([dx, 90], [77, 90]); arrow(81, 90, 76.2, 90, 3); line([dx, 90], [dx, gateY]); line([75, gateY], [dx, gateY]);
  line([dx, gateY], [dx, low]); arrow(dx, 116, dx, 108.5); dot(dx, low);
  text('D', 94.5, 70, 5.6); text('G', 55.5, 110, 5.6); text('S', 94.5, 109, 5.6);
  // drain circuit: Rd and the ammeter's sockets
  line([dx, top], [99, top]); line([99, top], [100, top - 3.2], [101.6, top + 3.2], [103.2, top - 3.2], [104.8, top + 3.2], [106.4, top - 3.2], [107.4, top], [at['id-'].x, top]);
  text('Rd', 103, 33, 5.4); text('1 kΩ', 104, 53.5, 5.6, PEN, '600', '"Segoe Print", "Comic Sans MS", cursive');
  text('Id', 135, 43.5, 5.2); text('mA', 135.3, 50, 4.8);
  text('−', 122, 32, 5.5); text('+', 144, 32, 5.5); g.lineWidth = 0.35; arrow(146, 58, 129, 58, 2.2); g.lineWidth = 0.6;
  line([at['id+'].x, top], [at['vdd+'].x, top], [at['vdd+'].x, at['vdd+'].y]);
  text('+', 171, 75, 5.5); volt('DD', 160.5, 87); text('( 0 to 24V )', 160.5, 96, 5);
  line([at['vgs-'].x, at['vgs-'].y], [at['vgs-'].x, low], [at['vdd-'].x, low], [at['vdd-'].x, at['vdd-'].y]);
  text('O.K.', 145, 151, 8, PEN, '600', '"Segoe Print", "Comic Sans MS", cursive');

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
