// Digital Circuit Design Lab (2403208), S.Y. semester IV: the list of lab experiments for 2026-27.
// All eight use the department's digital trainer board; only the ones modelled so far are 'ready'.

import type { PceExperiment } from '../pce/experiments.ts';
import { DT_APPARATUS, DT_OBJECTIVES, DT_PROCEDURE, DT_THEORY } from './trainer/sheet.ts';

const KIT = 'Digital trainer board';
const planned = (no: number, co: string, id: string, card: string, title: string): PceExperiment =>
  ({ id, no, co, lab: 'dcd', status: 'planned', title, card, kit: KIT, objectives: [], apparatus: [], theory: [], procedure: [] });

export const DCD_EXPERIMENTS: PceExperiment[] = [
  {
    id: 'gates', no: 1, co: 'CO1', lab: 'dcd', status: 'ready', kit: KIT,
    card: 'Digital trainer kit: logic gate ICs, half adder and full adder',
    title: 'Study of Digital Trainer Kit. a. Verification of all logic gates ICs. b. Design and implement half adder and full adder circuit using logic gates.',
    objectives: DT_OBJECTIVES, apparatus: DT_APPARATUS, theory: DT_THEORY, procedure: DT_PROCEDURE,
  },
  planned(2, 'CO1', 'mux', 'IC 74LS153 as a multiplexer: 8:1 MUX and 4-variable functions', 'Study of IC-74LS153 as a Multiplexer. a. Design and implement 8:1 MUX using IC-74LS153 and verify its truth table. b. Design and implement the given 4-variable functions using IC 74LS153; verify its truth table.'),
  planned(3, 'CO1', 'decoder', 'IC 74LS138 as a demultiplexer / decoder: adder, subtractor, code converter', 'Study of IC-74LS138 as a Demultiplexer / Decoder. a. Design and implement full adder and subtractor function using IC-74LS138. b. Design and implement 3-bit code converter using IC-74LS138 (Gray to Binary / Binary to Gray).'),
  planned(4, 'CO1', 'bcdadder', 'IC 74LS83: 4-bit adder / subtractor and 1-digit BCD adder', 'Study of IC-74LS83 as a BCD adder. a. Design and implement 4-bit binary adder and subtractor using mode control input (M). b. Design and implement 1-digit BCD adder circuits.'),
  planned(5, 'CO1', 'jk', 'Counters with J-K flip-flops (IC 7476)', 'Study of Counters using J-K flip flop (IC-7476). Design and implement counter circuit using JK flip flop.'),
  planned(6, 'CO1', 'counters', 'Counter ICs 74LS90 and 74HC191: MOD-N and up/down counters', 'Study of Counter ICs (74LS90 / 74HC191). a. Design and implement MOD-N and MOD-NN counter using IC-74LS90. b. Design and implement MOD-N up/down counter using IC 74HC191.'),
  planned(7, 'CO1', 'shift', 'Shift register IC 74194: ring and twisted ring counters', 'Study of shift register (IC-74HC194 / IC-74LS194). Design and implement 4-bit ring counter and twisted ring counter using IC-74194.'),
  planned(8, 'CO2', 'vhdl', 'VHDL: full adder and 4-bit asynchronous up/down counter', 'Design and simulation of basic combinational and sequential logic circuit using VHDL. a. Full adder (all modelling styles). b. 4-bit asynchronous up/down counter (any one modelling style).'),
];
