// Lab sheet text of DCD Expt 1, and short general texts for Expts 2 to 7 (to be replaced). The problem statement is the course's list of lab experiments
// (Digital Circuit Design Lab, 2403208); theory and procedure are written for the lab's own trainer.

export const DT_OBJECTIVES = [
  'Get to know the digital trainer kit: logic switches, clocks, ZIF sockets, LEDs, displays and the supply.',
  'Verify the truth tables of the basic logic gate ICs: 7400, 7408, 7432, 7486, 7402 and 7404.',
  'Design and implement a half adder and a full adder with logic gates, and verify their truth tables.',
];

export const DT_APPARATUS = [
  'Digital trainer board (PICT E&TC) with short-circuit indication',
  'ICs from the component rack: 7400, 7408, 7432, 7486, 7402, 7404',
  'Stackable 2 mm patch cords',
];

export const DT_THEORY = [
  'TTL levels: the ICs work from $V_{CC}$ = 5 V. An output gives about 3.4 V for a 1 and about 0.2 V for a 0; an input takes anything above 2 V as 1 and below 0.8 V as 0. An input left open floats high and reads 1: always tie unused inputs to a definite level.',
  'Every IC needs its supply. On the 14-pin gate ICs, pin 14 is $V_{CC}$ and pin 7 is GND. In the 16-pin ZIF socket a 14-pin IC sits at the lever end, so its pins 8 to 14 are on socket pins 10 to 16.',
  'Gates: AND $Y = A·B$ (7408), OR $Y = A + B$ (7432), NOT $Y = A′$ (7404), NAND $Y = (A·B)′$ (7400), NOR $Y = (A + B)′$ (7402), EX-OR $Y = A ⊕ B$ (7486). 7400, 7408, 7432 and 7486 share one pin-out (inputs 1-2, 4-5, 9-10, 12-13; outputs 3, 6, 8, 11); the 7402 is numbered differently, with each output first (1, 4, 10, 13).',
  'Half adder: adds two bits. $S = A ⊕ B$, $C = A·B$. One EX-OR gate and one AND gate.',
  'Full adder: adds two bits and a carry in. $S = A ⊕ B ⊕ C_{in}$, $C_{out} = A·B + C_{in}·(A ⊕ B)$. Two half adders and an OR gate: two EX-OR, two AND, one OR.',
  'NAND and NOR are universal gates: any of the circuits above can be built from 7400s alone, or from 7402s alone.',
];

export const DT_PROCEDURE = [
  'Put the trainer\'s mains plug in the wall socket and switch it on with the red POWER rocker.',
  'Take the IC from the component rack and pull the lever of a ZIF socket up, place the IC in it (pin 1 at the lever end) and push the lever down to lock it. Check its pins on the chart inside the lid.',
  'Wire pin 14 to a VCC socket and pin 7 to a GND socket.',
  'Wire the two inputs of one gate to two logic switches and its output to an output LED.',
  'Set the switches to every combination, note the LED each time, and fill in the truth table. Repeat for 7400, 7408, 7432, 7486, 7402 (note its different pin numbering) and 7404 (one input).',
  'Half adder: with a 7486 and a 7408, wire A and B to both gates; EX-OR output to one LED (sum), AND output to another (carry). Verify all four rows.',
  'Full adder: add the second EX-OR and AND, and a 7432. $A ⊕ B$ goes with $C_{in}$ into the second EX-OR (sum) and the second AND; the two AND outputs go into the OR (carry out). Verify all eight rows.',
  'Optional: measure a HIGH and a LOW output with the digital voltmeter, and watch the astable clock (1 Hz) on an LED.',
];

export const MUX_OBJECTIVES = [
  'Design and implement an 8:1 MUX using IC 74LS153 and verify its truth table.',
  'Design and implement the given 4-variable functions using IC 74LS153 and verify their truth tables.',
];
export const MUX_APPARATUS = [
  'Digital trainer board (PICT E&TC)',
  'ICs from the component rack: 74153, with 7404 and 7432 as the circuit needs',
  'Stackable 2 mm patch cords',
];
export const MUX_PROCEDURE = [
  'Power the trainer, and lock the 74153 in a ZIF socket.',
  'Wire pin 16 to VCC and pin 8 to GND.',
  'Wire the select lines, strobes and data inputs as your circuit needs, and the output to an LED.',
  'Set the switches to every combination and verify the truth table.',
];
export const MUX_THEORY = [
  'IC 74153 holds two 4:1 multiplexers with common select lines B (pin 2) and A (pin 14). Each half has its own strobe G, active LOW: with G HIGH its output is 0; with G LOW its output follows the data input C0 to C3 whose number is BA.',
];

export const DEC_OBJECTIVES = [
  'Design and implement a full adder and a full subtractor using IC 74LS138.',
  'Design and implement a 3-bit code converter (Gray to Binary / Binary to Gray) using IC 74LS138.',
];
export const DEC_APPARATUS = [
  'Digital trainer board (PICT E&TC)',
  'ICs from the component rack: 74138, with 7408 and 7400 to combine its outputs',
  'Stackable 2 mm patch cords',
];
export const DEC_PROCEDURE = [
  'Power the trainer, and lock the 74138 in a ZIF socket.',
  'Wire pin 16 to VCC and pin 8 to GND. Enable the IC: G1 to VCC, G2A and G2B to GND.',
  'Wire C, B and A to three logic switches. Combine the outputs of the minterms you need, and take each result to an LED.',
  'Set the switches to every combination and verify the truth table.',
];
export const DEC_THEORY = [
  'IC 74138 is a 3:8 decoder with active-LOW outputs. With G1 HIGH and G2A, G2B LOW, the output whose number is CBA goes LOW and all the others stay HIGH; otherwise every output is HIGH.',
  'Each output is the complement of one minterm, so the NAND of the chosen outputs gives their sum of minterms.',
];

export const BCD_OBJECTIVES = [
  'Design and implement a 4-bit binary adder and subtractor with a mode control input M using IC 74LS83.',
  'Design and implement a 1-digit BCD adder using IC 74LS83.',
];
export const BCD_APPARATUS = [
  'Digital trainer board (PICT E&TC)',
  'ICs from the component rack: 7483 (two for the BCD adder), 7486, 7408, 7432',
  'Stackable 2 mm patch cords',
];
export const BCD_PROCEDURE = [
  'Power the trainer, and lock the 7483 in a ZIF socket. Wire pin 5 to VCC and pin 12 to GND.',
  'Adder / subtractor: wire A to four switches, B through four EX-OR gates (7486) whose other inputs go to the mode switch M, and M to C0. Take the sum and C4 to LEDs.',
  'Verify additions with M = 0 and subtractions with M = 1.',
  'BCD adder: add the two digits in the first 7483, make the carry with a 7408 and a 7432, and add 0110 in the second 7483 when the carry is 1. Take the result and the carry to LEDs or the displays.',
  'Verify it with digits from 0 to 9.',
];
export const BCD_THEORY = [
  'IC 7483 adds two 4-bit numbers and a carry in: $C_4 Σ_4 Σ_3 Σ_2 Σ_1 = A + B + C_0$. Its supply is on pin 5 ($V_{CC}$) and pin 12 (GND).',
  'Subtraction adds the 2\'s complement: $A − B = A + B′ + 1$. With $B ⊕ M$ on the B inputs and M on $C_0$, the circuit adds for M = 0 and subtracts for M = 1. When subtracting, $C_4$ = 1 means the result is positive or zero; $C_4$ = 0 means it is negative and in 2\'s complement form.',
  'A BCD digit goes up to 9. When the binary sum is above 9, adding 6 (0110) gives the right digit and a carry: $C = C_4 + Σ_4·Σ_3 + Σ_4·Σ_2$.',
];

export const JK_OBJECTIVES = [
  'Verify the truth table of the J-K flip-flop using IC 7476.',
  'Design and implement a counter circuit using J-K flip-flops.',
];
export const JK_APPARATUS = [
  'Digital trainer board (PICT E&TC)',
  'ICs from the component rack: 7476, with 7408, 7432, 7400 or 7404 as the circuit needs',
  'Stackable 2 mm patch cords',
];
export const JK_PROCEDURE = [
  'Power the trainer, and lock the 7476 in a ZIF socket. Wire pin 5 to VCC and pin 13 to GND.',
  'Take PRE to VCC and CLR to a switch. Verify one flip-flop: J and K from two switches, the clock from the monostable, Q to an LED.',
  'Wire your counter, with each Q to an LED. Set CLR LOW once to clear it, then HIGH.',
  'Clock it at 1 Hz or one pulse at a time, note the states and verify the count sequence.',
];
export const JK_THEORY = [
  'IC 7476 holds two J-K flip-flops. On the falling edge of the clock, J K = 00 keeps Q, 01 resets it, 10 sets it and 11 toggles it. PRE and CLR are active LOW and act at once, without a clock.',
  'With J = K = 1 a flip-flop divides its clock by 2. In a ripple counter each Q clocks the next flip-flop: from $Q$ it counts up, from $Q′$ it counts down. In a synchronous counter all flip-flops share one clock and gates make J and K.',
  'n flip-flops give at most $2^n$ states. A counter with N states is a MOD-N counter; clearing it at the count N shortens the sequence.',
];

export const CNT_OBJECTIVES = [
  'Design and implement MOD-N and MOD-NN counters using IC 74LS90.',
  'Design and implement a MOD-N up/down counter using IC 74HC191.',
];
export const CNT_APPARATUS = [
  'Digital trainer board (PICT E&TC)',
  'ICs from the component rack: 7490 (two for MOD-NN), 74191, with 7408 and 7400 to decode the count',
  'Stackable 2 mm patch cords',
];
export const CNT_PROCEDURE = [
  'Power the trainer, and lock a 7490 in a ZIF socket. Wire pin 5 to VCC and pin 10 to GND.',
  'Join QA to CLK B, clock CLK A, and take R9(1) and R9(2) to GND. With R0(1) and R0(2) at GND too it is a MOD-10 counter.',
  'For MOD-N, take the outputs that are 1 at the count N to R0(1) and R0(2).',
  'For MOD-NN, clock a second 7490 (tens) from QD of the first (units), and reset both at the count NN.',
  'Lock a 74191 in a ZIF socket: pin 16 to VCC, pin 8 to GND, ENABLE LOW, LOAD HIGH. Count up with DOWN/UP LOW and down with it HIGH.',
  'For MOD-N, decode the count after the last one with a NAND gate and take it to LOAD, with the first count on the data inputs.',
];
export const CNT_THEORY = [
  'IC 7490 holds a divide-by-2 (CLK A to QA) and a divide-by-5 (CLK B to QD QC QB), both on the falling edge. Joined, they count 0 to 9. R0(1)·R0(2) = 1 clears it and R9(1)·R9(2) = 1 sets it to 9, without a clock.',
  'IC 74191 is a 4-bit synchronous counter: on the rising edge it counts up or down while ENABLE is LOW. LOAD LOW copies the data inputs at once. MAX/MIN is HIGH at the last count (15 going up, 0 going down).',
];

export const SR_OBJECTIVES = [
  'Study the modes of the universal shift register IC 74194.',
  'Design and implement a 4-bit ring counter and a twisted ring counter using IC 74194.',
];
export const SR_APPARATUS = [
  'Digital trainer board (PICT E&TC)',
  'ICs from the component rack: 74194, 7404',
  'Stackable 2 mm patch cords',
];
export const SR_PROCEDURE = [
  'Power the trainer, and lock the 74194 in a ZIF socket. Wire pin 16 to VCC and pin 8 to GND.',
  'Take S1, S0 and CLR to switches, the clock to pin 11, and QA to QD to LEDs.',
  'Ring counter: join QD to SR. Load 1 0 0 0 with S1 S0 = 11 and one clock pulse, then shift right with S1 S0 = 01.',
  'Twisted ring counter: take QD through a NOT gate to SR. Clear the register, then shift right.',
  'Note the states of both counters and verify their state tables.',
];
export const SR_THEORY = [
  'IC 74194 acts on the rising edge of its clock. S1 S0 = 00 holds, 01 shifts right (SR enters at $Q_A$), 10 shifts left (SL enters at $Q_D$), 11 loads A B C D. CLR LOW clears it without a clock.',
  'A ring counter feeds $Q_D$ back to the serial input: a single 1 goes round, so n flip-flops give n states. It must be loaded first.',
  'A twisted ring (Johnson) counter feeds back $Q_D′$: n flip-flops give 2n states. It starts from 0000.',
];
