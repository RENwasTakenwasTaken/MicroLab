// The "V-I Characteristics of SCR" kit: a light blue panel in a hinged pine box. Positions were read
// off the lab's photograph and straightened, in millimetres from the panel's back-left corner.

import { DESK_Y } from '../../lab3d/world.ts';
import type { V3 } from '../../pce/kit.ts';
import { KIT_POS } from '../../pce/world.ts';

export const PANEL = { w: 240, h: 170 };
export const BOX = { w: 276, d: 206, h: 72, wall: 13 };
/** The lid lies open behind the box, resting on its far edge, so it slopes back a little. */
export const LID = { h: 59.7, tilt: 0.06 };
/** Heights above the desk: the panel, and the top of a banana socket. */
export const LEVEL = { panel: 60, jack: 73 };

export function panelToWorld(x: number, y: number, h = 0): V3 {
  return [KIT_POS[0] + x - PANEL.w / 2, KIT_POS[1] + LEVEL.panel + h, KIT_POS[2] + y - PANEL.h / 2];
}

/** VA: anode supply + · IAP: after the load · A: anode · K: cathode rail · VGP: gate supply + · IGP: after Rg · G: gate */
export type ScrNode = 'VA' | 'IAP' | 'A' | 'K' | 'VGP' | 'IGP' | 'G';
export interface JackDef { id: string; x: number; y: number; color: 'red' | 'black' | 'green' | 'orange'; node: ScrNode; label: string; info: string }
export const JACKS: JackDef[] = [
  { id: 'kit:va+', x: 22, y: 33, color: 'red', node: 'VA', label: 'Va + (red)', info: 'Positive input for the anode supply (Vin). Joined on the panel to the red socket beside it.' },
  { id: 'kit:load', x: 52, y: 33, color: 'red', node: 'VA', label: 'Load, supply side (red)', info: 'One lead of the load goes here, the other in the red socket after the Load box.' },
  { id: 'kit:ia+', x: 121, y: 33, color: 'red', node: 'IAP', label: 'Ia + (red)', info: 'After the load. The + lead of the anode-current meter goes here, on top of the load\'s lead: the plugs stack.' },
  { id: 'kit:ia-', x: 163, y: 33, color: 'green', node: 'A', label: 'Ia − (green), anode', info: 'Joined to the anode A of the SCR. The − lead of the anode-current meter goes here, and the + lead of the Vak meter on top of it.' },
  { id: 'kit:vg+', x: 92, y: 86, color: 'red', node: 'VGP', label: 'Vg + (red)', info: 'Positive input for the gate supply.' },
  { id: 'kit:ig+', x: 147, y: 86, color: 'orange', node: 'IGP', label: 'Ig + (orange)', info: 'After the gate resistance Rg. The + lead of the gate-current meter goes here.' },
  { id: 'kit:ig-', x: 191, y: 86, color: 'green', node: 'G', label: 'Ig − (green), gate', info: 'Joined to the gate G of the SCR. The − lead of the gate-current meter goes here.' },
  { id: 'kit:va-', x: 20, y: 141, color: 'black', node: 'K', label: 'Va − (black), cathode', info: 'Negative input for the anode supply. The bottom line joins it to Vg − and to the cathode K.' },
  { id: 'kit:vg-', x: 90, y: 141, color: 'black', node: 'K', label: 'Vg − (black), cathode', info: 'Negative input for the gate supply. The bottom line joins it to Va − and to the cathode K, so the − lead of the Vak meter can go here too.' },
];
export const RG_KNOB = { x: 126, y: 112 };
/** Lamp in its holder, in front of the anode supply. */
export const LAMP_POS: V3 = [-330, DESK_Y, 172];
