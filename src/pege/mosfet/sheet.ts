// Lab sheet text of Expt 2 (V-I characteristics of the MOSFET and its threshold voltage).

export const MOSFET_OBJECTIVES = [
  'Find the threshold voltage $V_T$ of the given power MOSFET.',
  'Plot its transfer characteristic: $I_D$ against $V_{GS}$.',
  'Plot its drain characteristics: $I_D$ against $V_{DS}$ for different gate voltages.',
];

export const MOSFET_APPARATUS = [
  'V-I Characteristics of MOSFET kit: IRFP250N, with a 1 kΩ drain resistor Rd',
  'Three DC power supplies, 0 to 30 V, 1 A: VGS for the gate, two in series for VDD (0 to 60 V)',
  'Three MECO 801 multimeters: two as DC voltmeters (VGS and VDD), one as ammeter (ID)',
  '4 mm banana patch cords',
];

export const MOSFET_PROCEDURE = [
  'Put the mains plugs of all three supplies in the switchboards at the ends of the table.',
  'With all supplies off, connect the gate supply: red post to VGS +, black post to VGS −.',
  'Put the two drain supplies in series: lower black post to VDD −, lower red post to upper black post, upper red post to VDD +. Their voltages add up: VDD is the sum, up to 60 V.',
  'VGS meter: leave its red lead in VΩHz and the dial on DC volts. Connect it across VGS + and VGS −. The plugs stack on the cords.',
  'ID meter: move its red lead to the µA mA jack, switch it on and turn the dial to mA. Connect it in series: red lead to Id +, black lead to Id −.',
  'VDD meter: DC volts, across VDD + and VDD −.',
  'Turn the voltage knobs of all supplies to zero and switch them on. Set VDD to 10 V with the lower supply and leave the upper one at zero. $I_D$ is zero: the MOSFET is off.',
  'Turn-on: raise VGS slowly. Nothing happens below about 3 V. Then use CV FINE and stop when $I_D$ = 0.25 mA: the datasheet calls this VGS the threshold voltage.',
  'Transfer characteristic: with VDD at 10 V, raise VGS in steps of 0.1 V from 3 V and note $I_D$. When $I_D$ stops rising near 10 mA, stop: from here on Rd limits the current, not the MOSFET.',
  'Drain characteristics: set VGS to 3.86 V and do not touch it again. Raise VDD from 0 to 50 V and note $I_D$, with small steps from 15 V to 30 V where the curve bends. Repeat for VGS = 3.88 V.',
  'The kit has no socket at the drain, so $V_{DS}$ is not measured but calculated: $V_{DS} = V_{DD} - I_D R_D$. The voltage at the VDD sockets is not $V_{DS}$.',
  'MOSFET fully on: set VGS to 4.2 V and take VDD from 0 to 30 V with the lower supply, then leave it there and go on to 60 V with the upper one. $I_D$ rises in a straight line, about 1 mA for each volt. The slope gives $R_D = V_{DD} / I_D$, about 1.03 kΩ with the ammeter. Above the 24 V marked on the kit Rd gets warm (3.5 W at 60 V): take these readings quickly and turn VDD down again.',
  'Type the readings into the tables below: the graphs are drawn from them. The tangent to the steepest part of the transfer characteristic meets $I_D$ = 0 at the estimated $V_T$. On the drain characteristics mark the ohmic and the saturation region.',
];
