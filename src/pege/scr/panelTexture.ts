// The printed panel of the SCR kit, redrawn from the lab's photograph: magenta circuit on light blue.

import * as THREE from 'three';
import { JACKS, PANEL, RG_KNOB } from './layout.ts';

const S = 8, INK = '#c4186f', DARK = '#23304a';

export function scrPanelTexture() {
  const c = document.createElement('canvas');
  c.width = PANEL.w * S; c.height = PANEL.h * S;
  const g = c.getContext('2d')!;
  g.scale(S, S);
  g.fillStyle = '#a9cbe3'; g.fillRect(0, 0, PANEL.w, PANEL.h);
  g.strokeStyle = g.fillStyle = INK;
  g.lineWidth = 0.75; g.lineCap = 'round'; g.lineJoin = 'round';
  const at = Object.fromEntries(JACKS.map((j) => [j.id.slice(4), j]));
  const line = (...p: [number, number][]) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
  const dot = (x: number, y: number) => { g.beginPath(); g.arc(x, y, 1.3, 0, 7); g.fill(); };
  const text = (s: string, x: number, y: number, size = 6, color = DARK, font = '700') => { g.fillStyle = color; g.font = `${font} ${size}px Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y); g.fillStyle = INK; };
  const arrow = (x0: number, y0: number, x1: number, y1: number, head = 3) => {
    line([x0, y0], [x1, y1]);
    const a = Math.atan2(y1 - y0, x1 - x0);
    g.beginPath(); g.moveTo(x1, y1);
    for (const d of [0.42, -0.42]) g.lineTo(x1 - head * Math.cos(a + d), y1 - head * Math.sin(a + d));
    g.closePath(); g.fill();
  };
  text('V - I  Characteristics of SCR', PANEL.w / 2 + 2, 11, 9, INK);

  // anode circuit: supply, load, ammeter, SCR and the cathode's way back along the bottom
  const top = at['va+'].y, low = at['va-'].y, kx = 219;
  line([at['va+'].x, top], [at.load.x, top]);
  g.setLineDash([3, 2.4]); line([at.load.x, top], [79, top]); line([95, top], [at['ia+'].x, top]); g.setLineDash([]);
  g.strokeRect(79, top - 4, 16, 8);
  text('Load', 87, top + 11, 6.4);
  const meter = (x: number, y: number, a: string, b: string) => { g.beginPath(); g.arc(x, y, 11, 0, 7); g.stroke(); text(a, x, y - 3.6, 5.4); text(b, x, y + 3.8, 5.4); arrow(x - 9, y - 15, x + 9, y - 15); };
  meter(142, top + 2, 'Ia', 'mA');
  text('+', at['ia+'].x + 3, top - 12, 6.5, INK); text('−', at['ia-'].x - 2, top - 12, 6.5, INK);
  line([at['ia-'].x, top], [194, top]); dot(182, top); text('A', 182, top - 10, 6.4);
  // SCR symbol
  line([194, top - 6], [194, top + 6], [202, top], [194, top - 6]); line([202, top - 6], [202, top + 6]);
  line([202, top], [kx, top], [kx, low]); dot(kx, top); dot(kx, low);
  text('SCR', 200, top - 10, 5.8); text('K', kx, top - 10, 6.4);
  line([202, top + 2], [206, top + 8], [206, at['ig-'].y], [at['ig-'].x, at['ig-'].y]); dot(206, top + 20); text('G', 199, top + 22, 6.4);
  line([at['va-'].x, low], [kx, low]);

  // variable supply: long plate +, short plate -, an arrow across
  const battery = (x: number, y0: number, y1: number, name: string) => {
    const m = (y0 + y1) / 2;
    line([x, y0], [x, m - 1.6]); line([x, m + 1.6], [x, y1]);
    line([x - 7, m - 1.6], [x + 7, m - 1.6]); g.lineWidth = 1.3; line([x - 3.6, m + 1.6], [x + 3.6, m + 1.6]); g.lineWidth = 0.75;
    arrow(x - 11, m + 6, x + 11, m - 7);
    text('+', x - 11, m - 9, 6.5, INK); text('−', x - 11, m + 12, 6.5, INK); text(name, x - 16, m + 1, 6);
  };
  battery(at['va-'].x + 1, top, low, 'Va');
  battery(at['vg-'].x + 1, at['vg+'].y, low, 'Vg');

  // gate circuit: Rg and the gate ammeter
  const gy = at['vg+'].y, r = 120;
  line([at['vg+'].x, gy], [r - 7, gy]);
  line([r - 7, gy], [r - 5.6, gy - 3], [r - 3, gy + 3], [r - 0.4, gy - 3], [r + 2.2, gy + 3], [r + 4.8, gy - 3], [r + 6, gy], [at['ig+'].x, gy]);
  text('Rg', 119, gy - 10, 6.2, DARK, '500');
  meter(169, gy + 3, 'Ig', 'mA');
  text('+', at['ig+'].x - 1, gy - 12, 6.5, INK); text('−', at['ig-'].x - 3, gy - 12, 6.5, INK);
  // direction of the knob, printed in front of it
  g.beginPath(); g.arc(RG_KNOB.x, RG_KNOB.y, 17.5, 0.35 * Math.PI, 0.65 * Math.PI, false); g.stroke();
  arrow(RG_KNOB.x + 7.4, RG_KNOB.y + 15.9, RG_KNOB.x + 9.6, RG_KNOB.y + 14.7, 3.4);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
