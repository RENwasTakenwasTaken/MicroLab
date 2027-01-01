// Observation sheet of Expt 2: transfer and drain readings, each with its graph. The threshold voltage
// is estimated from the tangent to the transfer curve. Everything typed stays in this browser.

import { useState } from 'react';
import { Icon } from '../../ui/icons.tsx';
import { MathText } from '../../ui/MathText.tsx';
import { CURVE_COLORS, Graph } from '../Graph.tsx';
import { METER_R } from '../circuit.ts';
import { tangentVt, type Point } from './estimate.ts';
import { RD } from './model.ts';

const LS = 'vlab.pege.mosfet.obs.v1', POINTS = 16, SETS = 4, ROWS = 20;
/** Rd with the ammeter in series (kΩ). */
const RD_K = (RD + METER_R.MA) / 1000;
interface Sheet { vdd: string; transfer: string[][]; vgs: string[]; drain: string[][] }
/** transfer[row]: VGS, ID · drain[row]: VDD, then ID for each gate voltage */
const table = (rows: number, cols: number) => Array.from({ length: rows }, () => Array.from({ length: cols }, () => ''));
const blank = (): Sheet => ({ vdd: '', transfer: table(POINTS, 2), vgs: table(1, SETS)[0], drain: table(ROWS, SETS + 1) });
function load(): Sheet {
  const b = blank();
  try {
    const v = JSON.parse(localStorage.getItem(LS) ?? 'null') as Partial<Sheet> | null;
    // older sheets had fewer rows
    const rows = (t: unknown, empty: string[][]) => empty.map((r, i) => r.map((_, c) => { const x = (t as string[][] | undefined)?.[i]?.[c]; return typeof x === 'string' ? x : ''; }));
    if (v) return { vdd: typeof v.vdd === 'string' ? v.vdd : '', transfer: rows(v.transfer, b.transfer), vgs: rows([v.vgs], [b.vgs])[0], drain: rows(v.drain, b.drain) };
  } catch { /* storage unavailable or damaged: start empty */ }
  return b;
}
const num = (s: string) => { const v = parseFloat(s.replace(',', '.')); return Number.isFinite(v) ? v : null; };
const point = (a: string, b: string): Point[] => { const x = num(a), y = num(b); return x === null || y === null ? [] : [[x, y]]; };
const put = (t: string[][], i: number, c: number, v: string) => t.map((r, j) => (j === i ? r.map((x, n) => (n === c ? v : x)) : r));

export function MosfetObservations() {
  const [sheet, setSheet] = useState(load);
  const update = (p: Partial<Sheet>) => { const next = { ...sheet, ...p }; setSheet(next); try { localStorage.setItem(LS, JSON.stringify(next)); } catch { /* storage unavailable */ } };
  const cell = (value: string, on: (v: string) => void, label: string) => <input type="text" inputMode="decimal" value={value} onChange={(e) => on(e.target.value)} aria-label={label} />;
  const filled = JSON.stringify(sheet) !== JSON.stringify(blank());
  const transfer = sheet.transfer.flatMap(([g, i]) => point(g, i)), tangent = tangentVt(transfer);
  const drain = sheet.vgs.map((g, k) => ({
    name: g.trim() ? `VGS ${g.trim()} V` : `Set ${k + 1}`, color: CURVE_COLORS[k],
    points: sheet.drain.flatMap((r) => point(r[0], r[k + 1])),
  })).filter((c) => c.points.length);
  const half = POINTS / 2;
  return (
    <>
      <div className="section">
        <h4>Transfer characteristic</h4>
        <table className="grid obs units tight">
          <thead>
            <tr><th>VDD (V)</th><th>{cell(sheet.vdd, (v) => update({ vdd: v }), 'VDD of the transfer readings')}</th><th colSpan={2}>contd.</th></tr>
            <tr>{[0, 1].map((b) => [<th key={`g${b}`}>VGS (V)</th>, <th key={`i${b}`}>ID (mA)</th>])}</tr>
          </thead>
          <tbody>
            {Array.from({ length: half }, (_, r) => (
              <tr key={r}>{[r, r + half].map((i) => [0, 1].map((c) => <td key={`${i}.${c}`}>{cell(sheet.transfer[i][c], (v) => update({ transfer: put(sheet.transfer, i, c, v) }), `${c ? 'ID' : 'VGS'} ${i + 1}`)}</td>))}</tr>
            ))}
          </tbody>
        </table>
        <Graph label="Transfer characteristic: drain current against gate voltage" curves={[{ name: 'ID', color: CURVE_COLORS[0], points: transfer }]}
          x={{ sym: ['V', 'GS'], unit: 'V', empty: [0, 4] }} y={{ sym: ['I', 'D'], unit: 'mA', empty: [0, 10] }}
          tangent={tangent && { slope: tangent.slope, at: tangent.vt, name: <>V<tspan dy="3" fontSize="8">T</tspan></> }} />
        <p className="estimate"><span><MathText text="Estimated threshold voltage $V_T$" /></span> <b data-vt>{tangent ? `${tangent.vt.toFixed(2)} V` : '—'}</b></p>
        <p className="dim obs-note"><MathText text="Dashed: the tangent where the curve is steepest. It meets $I_D$ = 0 at $V_T$." /></p>
      </div>
      <div className="section">
        <h4>Drain characteristics <span className="dim" style={{ textTransform: 'none', letterSpacing: 0 }}>(ID in mA)</span></h4>
        <table className="grid obs units tight">
          <thead>
            <tr><th>VGS (V)</th>{sheet.vgs.map((g, k) => <th key={k} style={{ borderTop: `3px solid ${CURVE_COLORS[k]}` }}>{cell(g, (v) => update({ vgs: put([sheet.vgs], 0, k, v)[0] }), `gate voltage of set ${k + 1}`)}</th>)}</tr>
            <tr><th>VDD (V)</th>{sheet.vgs.map((_, k) => <th key={k}>ID</th>)}</tr>
          </thead>
          <tbody>
            {sheet.drain.map((row, i) => <tr key={i}>{row.map((x, c) => <td key={c}>{cell(x, (v) => update({ drain: put(sheet.drain, i, c, v) }), c ? `ID ${i + 1} of set ${c}` : `VDD ${i + 1}`)}</td>)}</tr>)}
          </tbody>
        </table>
        <Graph label="Drain characteristics: drain current against the supply voltage VDD, one curve for each gate voltage" curves={drain}
          x={{ sym: ['V', 'DD'], unit: 'V', empty: [0, 50] }} y={{ sym: ['I', 'D'], unit: 'mA', empty: [0, 40] }} />
        <p className="dim obs-note"><MathText text={`Plotted against $V_{DD}$ as you typed it. Across the MOSFET itself: $V_{DS} = V_{DD} - I_D R_D$, with $R_D$ = ${RD_K.toFixed(2)} kΩ. Your readings stay in this browser.`} /></p>
        {filled && <button className="btn" onClick={() => { if (confirm('Clear all your readings?')) update(blank()); }}><Icon name="undo" /> Clear readings</button>}
      </div>
    </>
  );
}
