// Power Electronics and Green Energy Lab (2626PC33), T.Y. semester VI, 2026-27: the syllabus list.

import type { PceExperiment } from '../pce/experiments.ts';
import { MOSFET_APPARATUS, MOSFET_OBJECTIVES, MOSFET_PROCEDURE } from './mosfet/sheet.ts';
import { SCR_APPARATUS, SCR_OBJECTIVES, SCR_PROCEDURE, SCR_THEORY } from './scr/sheet.ts';

const planned = (no: number, co: string, id: string, card: string, title: string): PceExperiment => ({ id, no, co, lab: 'pege', status: 'planned', card, title, kit: '', objectives: [], apparatus: [], theory: [], procedure: [] });

export const PEGE_EXPERIMENTS: PceExperiment[] = [
  {
    id: 'scr', no: 1, co: 'CO1', lab: 'pege', status: 'ready', kit: 'SCR characteristics kit',
    card: 'V-I characteristics of SCR: latching current, holding current and breakover voltage',
    title: 'Plot the V-I characteristics of SCR and determine the IL, IH and VBO.',
    objectives: SCR_OBJECTIVES, apparatus: SCR_APPARATUS, theory: SCR_THEORY, procedure: SCR_PROCEDURE,
  },
  {
    id: 'mosfet', no: 2, co: 'CO1', lab: 'pege', status: 'ready', kit: 'MOSFET characteristics kit',
    card: 'V-I characteristics of MOSFET: threshold voltage, transfer and drain characteristics',
    title: 'Plot the V-I characteristics of MOSFET and determine the VT for the given power device.',
    objectives: MOSFET_OBJECTIVES, apparatus: MOSFET_APPARATUS, theory: [], procedure: MOSFET_PROCEDURE,
  },
  planned(3, 'CO2', 'semiconv', 'Semi-converter (half controlled bridge)', 'Implement Semi-Converter (Half-Controlled Bridge) and determine the firing angle to calculate the performance parameters.'),
  planned(4, 'CO2', 'fullconv', 'Full converter (fully controlled bridge)', 'Implement Full-Converter (Full-Controlled Bridge) and determine the firing angle to calculate the performance parameters.'),
  planned(5, 'CO2', 'inverter', 'Single-phase PWM bridge inverter', 'Implement the Single-Phase PWM Bridge inverter to calculate the performance parameters.'),
  planned(6, 'CO2', 'chopper', 'DC chopper using power MOSFET', 'Implement the DC chopper using power MOSFET and calculate its performance parameters for different duty cycle.'),
  planned(7, 'CO2', 'acreg', 'Single-phase AC voltage regulator using SCRs', 'Implement the single-Phase AC VOLTAGE REGULATOR using SCRs for R Load and calculate its performance parameters for different firing angle.'),
  planned(8, 'CO3', 'pv', 'Case study: modelling a PV array', 'A case study on Modelling a PV Array.'),
];
