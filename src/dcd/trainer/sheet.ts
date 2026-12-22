// Lab sheet text of DCD Expt 1. The problem statement is the course's list of lab experiments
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
