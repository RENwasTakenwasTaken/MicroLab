// Lab sheet text of Expt 1 (V-I characteristics of the SCR).

export const SCR_OBJECTIVES = [
  'Find the gate current $I_{GT}$ that triggers the SCR.',
  'Plot the forward V-I characteristics of the SCR for different gate currents.',
  'Find the forward breakover voltage $V_{BO}$ for each gate current.',
  'Find the latching current $I_L$ and the holding current $I_H$.',
];

export const SCR_APPARATUS = [
  'V-I Characteristics of SCR kit',
  'Two DC power supplies, 0 to 30 V, 1 A: Vin for the anode, Vg for the gate',
  'Three MECO 801 multimeters: two as ammeters (Ia and Ig), one as DC voltmeter (Vak)',
  'Load: incandescent lamp',
  '4 mm banana patch cords',
];

export const SCR_PROCEDURE = [
  'Put the mains plugs of both supplies in the switchboards at the ends of the table.',
  'With both supplies off, connect Vin: red post to the red Va + socket, black post to the black Va − socket.',
  'Connect the load: one lead of the lamp in the second red socket, the other in the red socket after the Load box (Ia +).',
  'Anode-current meter: move its red lead to the µA mA jack, switch it on and turn the dial to mA. Connect it in series: red lead to Ia +, black lead to Ia − (green).',
  'Vak meter: leave its red lead in VΩHz and the dial on DC volts. Connect it across the SCR: red lead on the anode (the green Ia − socket), black lead on the cathode (a black socket). The plugs stack.',
  'Connect the gate supply: red post to Vg +, black post to Vg −.',
  'Gate-current meter: set it to mA like the first one. Red lead to Ig + (orange), black lead to Ig − (green).',
  'Turn Rg fully anticlockwise. Set Vin to about 30 V and Vg to about 7 V. The SCR blocks: nearly all of Vin appears across it and Ia is zero.',
  'Turn Rg clockwise slowly and watch Vak. When it falls to well under 1 V and the lamp glows, the SCR has turned on. The gate current now is $I_{GT}$: note it.',
  'V-I characteristics: switch the SCR off (Vin to zero), start Vin near 1.3 V and set a fixed gate current a little above $I_{GT}$. A change of 0.01 mA in Ig moves $V_{BO}$ by several volts, so turn Rg in very small steps. If the SCR conducts straight away, the gate current is too high.',
  'Raise Vin in steps and note Vak and Ia. The highest Vak just before it collapses is $V_{BO}$ for this gate current. Go on for a few more readings with the SCR on. Repeat for other gate currents.',
  'Latching current: turn the SCR on and leave the gate current flowing. Lower Ia slowly with the Vin knobs, and every now and then take the gate current away (unplug the gate lead or switch Vg off). While Ia is large enough the SCR stays on: give the gate current back and lower Ia a little more. The Ia at which removing the gate current turns it off at once is $I_L$.',
  'Holding current: turn the SCR on with a larger Ia, take the gate current away, then lower Vin slowly with CV FINE while watching Ia. The smallest Ia just before it drops to zero is $I_H$.',
  'Plot Ia against Vak for each gate current, and mark $V_{BO}$, $I_L$ and $I_H$.',
];

export const SCR_THEORY = [
  'An SCR is a four-layer PNPN device with an anode, a cathode and a gate. It has three states: reverse blocking, forward blocking (off) and forward conduction (on).',
  'Forward blocking: the anode is positive but the middle junction $J_2$ is reverse biased, so only a small leakage current flows. If Vak reaches the forward breakover voltage $V_{BO}$, $J_2$ breaks down and the SCR turns on.',
  'Gate triggering: a gate current injects carriers near $J_2$, so the SCR turns on at a lower anode voltage. The larger the gate current, the lower $V_{BO}$; with enough of it the SCR behaves like a diode.',
  'Once on, Vak falls to about 0.7 V to 1.5 V, and the anode current is set by the supply and the load: $I_A = (V_{in} - V_{AK}) / R_{load}$.',
  'Latching current $I_L$: the smallest anode current that keeps the SCR on when the gate signal is removed just after it turns on.',
  'Holding current $I_H$: the anode current below which a conducting SCR turns off. $I_L$ is a little larger than $I_H$; in this experiment the two are nearly equal.',
  'After the SCR has latched, the gate has no control: it is switched off only by bringing its anode current below $I_H$.',
  'A lamp is not a fixed resistance: its filament resistance rises as it heats up, so Ia is not proportional to Vin.',
];
