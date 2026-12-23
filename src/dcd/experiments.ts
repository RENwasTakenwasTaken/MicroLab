// Digital Circuit Design Lab (2403208), S.Y. semester IV: the list of lab experiments for 2026-27.
// All of them use the department's digital trainer board. The list's Expt 8 (VHDL) is left out on purpose.

import type { PceExperiment } from '../pce/experiments.ts';
import {
  BCD_APPARATUS, BCD_OBJECTIVES, BCD_PROCEDURE, BCD_THEORY,
  CNT_APPARATUS, CNT_OBJECTIVES, CNT_PROCEDURE, CNT_THEORY,
  DEC_APPARATUS, DEC_OBJECTIVES, DEC_PROCEDURE, DEC_THEORY,
  DT_APPARATUS, DT_OBJECTIVES, DT_PROCEDURE, DT_THEORY,
  JK_APPARATUS, JK_OBJECTIVES, JK_PROCEDURE, JK_THEORY,
  MUX_APPARATUS, MUX_OBJECTIVES, MUX_PROCEDURE, MUX_THEORY,
  SR_APPARATUS, SR_OBJECTIVES, SR_PROCEDURE, SR_THEORY,
} from './trainer/sheet.ts';

const KIT = 'Digital trainer board';

export const DCD_EXPERIMENTS: PceExperiment[] = [
  {
    id: 'gates', no: 1, co: 'CO1', lab: 'dcd', status: 'ready', kit: KIT,
    card: 'Digital trainer kit: logic gate ICs, half adder and full adder',
    title: 'Study of Digital Trainer Kit. a. Verification of all logic gates ICs. b. Design and implement half adder and full adder circuit using logic gates.',
    objectives: DT_OBJECTIVES, apparatus: DT_APPARATUS, theory: DT_THEORY, procedure: DT_PROCEDURE,
  },
  {
    id: 'mux', no: 2, co: 'CO1', lab: 'dcd', status: 'ready', kit: KIT,
    card: 'IC 74LS153 as a multiplexer: 8:1 MUX and 4-variable functions',
    title: 'Study of IC-74LS153 as a Multiplexer. a. Design and implement 8:1 MUX using IC-74LS153 and verify its truth table. b. Design and implement the given 4-variable functions using IC 74LS153; verify its truth table.',
    objectives: MUX_OBJECTIVES, apparatus: MUX_APPARATUS, theory: MUX_THEORY, procedure: MUX_PROCEDURE,
  },
  {
    id: 'decoder', no: 3, co: 'CO1', lab: 'dcd', status: 'ready', kit: KIT,
    card: 'IC 74LS138 as a demultiplexer / decoder: adder, subtractor, code converter',
    title: 'Study of IC-74LS138 as a Demultiplexer / Decoder. a. Design and implement full adder and subtractor function using IC-74LS138. b. Design and implement 3-bit code converter using IC-74LS138 (Gray to Binary / Binary to Gray).',
    objectives: DEC_OBJECTIVES, apparatus: DEC_APPARATUS, theory: DEC_THEORY, procedure: DEC_PROCEDURE,
  },
  {
    id: 'bcdadder', no: 4, co: 'CO1', lab: 'dcd', status: 'ready', kit: KIT,
    card: 'IC 74LS83: 4-bit adder / subtractor and 1-digit BCD adder',
    title: 'Study of IC-74LS83 as a BCD adder. a. Design and implement 4-bit binary adder and subtractor using mode control input (M). b. Design and implement 1-digit BCD adder circuits.',
    objectives: BCD_OBJECTIVES, apparatus: BCD_APPARATUS, theory: BCD_THEORY, procedure: BCD_PROCEDURE,
  },
  {
    id: 'jk', no: 5, co: 'CO1', lab: 'dcd', status: 'ready', kit: KIT,
    card: 'Counters with J-K flip-flops (IC 7476)',
    title: 'Study of Counters using J-K flip flop (IC-7476). Design and implement counter circuit using JK flip flop.',
    objectives: JK_OBJECTIVES, apparatus: JK_APPARATUS, theory: JK_THEORY, procedure: JK_PROCEDURE,
  },
  {
    id: 'counters', no: 6, co: 'CO1', lab: 'dcd', status: 'ready', kit: KIT,
    card: 'Counter ICs 74LS90 and 74HC191: MOD-N and up/down counters',
    title: 'Study of Counter ICs (74LS90 / 74HC191). a. Design and implement MOD-N and MOD-NN counter using IC-74LS90. b. Design and implement MOD-N up/down counter using IC 74HC191.',
    objectives: CNT_OBJECTIVES, apparatus: CNT_APPARATUS, theory: CNT_THEORY, procedure: CNT_PROCEDURE,
  },
  {
    id: 'shift', no: 7, co: 'CO1', lab: 'dcd', status: 'ready', kit: KIT,
    card: 'Shift register IC 74194: ring and twisted ring counters',
    title: 'Study of shift register (IC-74HC194 / IC-74LS194). Design and implement 4-bit ring counter and twisted ring counter using IC-74194.',
    objectives: SR_OBJECTIVES, apparatus: SR_APPARATUS, theory: SR_THEORY, procedure: SR_PROCEDURE,
  },
];
