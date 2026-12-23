// What the digital trainer adds to the shared bench state: the IC in each ZIF socket, the IC in the
// student's hand, and when the monostable was last fired. Switches and the clock toggle are knobs of
// the shared bench (sw0 ... sw11, clk1k); cords and mains are its plugs.

import { create } from 'zustand';
import { now } from '../../pce/wiring.ts';
import { kitPowered, onBenchReset, usePce } from '../../pce/store.ts';
import { IC, works } from './ics.ts';
import { ZIF_IDS, type ZifId } from './layout.ts';

/** Length of the monostable's pulse (s). */
export const MONO_T = 0.5;

interface DtState {
  ics: Record<ZifId, string | null>;
  /** lever of each ZIF socket: up (open, an IC goes in or comes out) or down (the IC is clamped and makes contact) */
  open: Record<ZifId, boolean>;
  /** IC type in the hand, taken from the rack or lifted out of a socket */
  hand: string | null;
  /** bench time of the last press of the monostable's button (s) */
  monoAt: number;
  take(type: string): void;
  place(z: ZifId): void;
  lift(z: ZifId): void;
  lever(z: ZifId): void;
  putBack(): void;
  fire(): void;
}

const empty = () => Object.fromEntries(ZIF_IDS.map((z) => [z, null])) as Record<ZifId, string | null>;
const shut = () => Object.fromEntries(ZIF_IDS.map((z) => [z, false])) as Record<ZifId, boolean>;
/** The ICs that make contact: in a socket whose lever is down. */
export const seated = (s: Pick<DtState, 'ics' | 'open'>) => Object.fromEntries(ZIF_IDS.map((z) => [z, s.open[z] ? null : s.ics[z]])) as Record<ZifId, string | null>;
const say = (text: string, kind: 'ok' | 'err' | 'info' = 'info', ms = 3000) => usePce.getState().notify(text, kind, ms);

export const useDt = create<DtState>((set, get) => ({
  ics: empty(), open: shut(), hand: null, monoAt: -1e9,
  take(type) {
    const d = IC[type];
    if (!d) return;
    if (!works(d)) { say(`IC ${type} is not used in these practicals: its drawer stays shut`, 'info', 3600); return; }
    set({ hand: type });
    say(`IC ${type} in hand: pull a ZIF socket's lever up (U1 to U6) and click the socket to put it in · a click anywhere else puts it back`, 'ok', 4200);
  },
  place(z) {
    const { hand, ics, open } = get();
    if (!hand) return;
    if (ics[z]) { say(`${z.toUpperCase()} already holds IC ${ics[z]}: take that one out first`, 'err'); return; }
    if (!open[z]) { say(`The lever of ${z.toUpperCase()} is down, so the contacts are shut: pull the lever up first`, 'err', 3600); return; }
    set({ ics: { ...ics, [z]: hand }, hand: null });
    say(`IC ${hand} rests in ${z.toUpperCase()}: push the lever down to lock it in`, 'ok', 4200);
  },
  lift(z) {
    const { hand, ics, open } = get();
    if (hand || !ics[z]) return;
    if (!open[z]) { say(`IC ${ics[z]} is locked in ${z.toUpperCase()}: pull the lever up to release it`, 'err', 3600); return; }
    set({ ics: { ...ics, [z]: null }, hand: ics[z] });
    say(`IC ${ics[z]} out of ${z.toUpperCase()}: click another socket, or anywhere else to put it back in the rack`);
  },
  lever(z) {
    const { ics, open } = get(), up = !open[z], type = ics[z];
    set({ open: { ...open, [z]: up } });
    if (up) say(type ? `${z.toUpperCase()} lever up: IC ${type} is released, click it to take it out` : `${z.toUpperCase()} lever up: the socket is open for an IC`);
    else if (type) { const d = IC[type]; say(`IC ${type} locked in ${z.toUpperCase()}: wire pin ${d.vcc} to VCC and pin ${d.gnd} to GND before it does anything`, 'ok', 4600); }
    else say(`${z.toUpperCase()} lever down`);
  },
  putBack() {
    const { hand } = get();
    if (!hand) return;
    set({ hand: null });
    say(`IC ${hand} back in its drawer`);
  },
  fire() {
    if (!kitPowered()) { say('The trainer has no power: the button does nothing'); return; }
    if (now() - get().monoAt < MONO_T) return;          // a 555 monostable ignores triggers during its pulse
    set({ monoAt: now() });
  },
}));

// a new lab turn starts with empty sockets and every IC in the rack
onBenchReset.push(() => useDt.setState({ ics: empty(), open: shut(), hand: null, monoAt: -1e9 }));
