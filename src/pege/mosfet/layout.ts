// The "V-I Characteristics of MOSFET" kit: a light blue panel in a hinged pine box. Positions were
// read off the lab's photograph and straightened, in millimetres from the panel's back-left corner.

import type { V3 } from '../../pce/kit.ts';
import { KIT_POS } from '../../pce/world.ts';
import type { BoxDims } from '../bench.ts';

export const PANEL = { w: 180, h: 164 };
export const BOX: BoxDims = { w: 210, d: 194, h: 72, wall: 14, panel: 60, jack: 73 };

export function panelToWorld(x: number, y: number, h = 0): V3 {
  return [KIT_POS[0] + x - PANEL.w / 2, KIT_POS[1] + BOX.panel + h, KIT_POS[2] + y - PANEL.h / 2];
}

/** G: gate · S: source and the bottom line · VDD: supply input, joined to Id + · IDN: Id −, before Rd. The drain D has no socket. */
export type FetNode = 'G' | 'S' | 'VDD' | 'IDN';
export interface JackDef { id: string; x: number; y: number; color: 'red' | 'black'; node: FetNode; label: string; info: string }
export const JACKS: JackDef[] = [
  { id: 'kit:id-', x: 122, y: 44, color: 'black', node: 'IDN', label: 'Id − (black)', info: 'Goes to the drain through Rd. The − lead of the drain-current meter goes here.' },
  { id: 'kit:id+', x: 148, y: 44, color: 'red', node: 'VDD', label: 'Id + (red)', info: 'Joined on the panel to VDD +. The + lead of the drain-current meter goes here.' },
  { id: 'kit:vdd+', x: 160, y: 70, color: 'red', node: 'VDD', label: 'VDD + (red)', info: 'Positive input for the drain supply, 0 to 24 V. The + lead of the VDD meter goes on top of it: the plugs stack.' },
  { id: 'kit:vdd-', x: 161, y: 109, color: 'black', node: 'S', label: 'VDD − (black), source', info: 'Negative input for the drain supply. The bottom line joins it to VGS − and to the source S.' },
  { id: 'kit:vgs+', x: 22, y: 70, color: 'red', node: 'G', label: 'VGS + (red), gate', info: 'Positive input for the gate supply, 0 to 5 V, joined to the gate G. The + lead of the VGS meter goes on top of it: the plugs stack.' },
  { id: 'kit:vgs-', x: 22, y: 109, color: 'black', node: 'S', label: 'VGS − (black), source', info: 'Negative input for the gate supply. The bottom line joins it to VDD − and to the source S.' },
];
export const SCREWS: [number, number][] = [[8, 9], [172, 8], [7, 156], [172, 155]];
