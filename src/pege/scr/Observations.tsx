// Observation sheet of Expt 1: trigger, latching and holding currents, and the V-I readings for
// up to three gate currents. Everything typed stays in this browser.

import { useState } from 'react';
import { Icon } from '../../ui/icons.tsx';
import { MathText } from '../../ui/MathText.tsx';

const LS = 'vlab.pege.scr.obs.v1', SETS = 3, ROWS = 10;
interface Run { ig: string; vbo: string; rows: [string, string][] }
interface Sheet { igt: string; il: string; ih: string; runs: Run[] }
const blankRun = (): Run => ({ ig: '', vbo: '', rows: Array.from({ length: ROWS }, () => ['', '']) });
const blank = (): Sheet => ({ igt: '', il: '', ih: '', runs: Array.from({ length: SETS }, blankRun) });
function load(): Sheet {
  try {
    const v = JSON.parse(localStorage.getItem(LS) ?? 'null') as Sheet | null;
    if (v && Array.isArray(v.runs) && v.runs.length === SETS && v.runs.every((r) => Array.isArray(r.rows) && r.rows.length === ROWS)) return { ...blank(), ...v };
  } catch { /* storage unavailable or damaged: start empty */ }
  return blank();
}

export function ScrObservations() {
  const [sheet, setSheet] = useState(load);
  const update = (next: Sheet) => { setSheet(next); try { localStorage.setItem(LS, JSON.stringify(next)); } catch { /* storage unavailable */ } };
  const run = (i: number, p: Partial<Run>) => update({ ...sheet, runs: sheet.runs.map((r, j) => (j === i ? { ...r, ...p } : r)) });
  const cell = (value: string, on: (v: string) => void, label: string) => <input type="text" inputMode="decimal" value={value} onChange={(e) => on(e.target.value)} aria-label={label} />;
  const filled = JSON.stringify(sheet) !== JSON.stringify(blank());
  return (
    <>
      <div className="section">
        <h4>Observations</h4>
        <table className="grid obs fm-obs">
          <tbody>
            {([['igt', 'Gate trigger current $I_{GT}$ at Vin = 30 V'], ['il', 'Latching current $I_L$'], ['ih', 'Holding current $I_H$']] as const).map(([k, label]) => (
              <tr key={k}><td><MathText text={label} /></td><td>{cell(sheet[k], (v) => update({ ...sheet, [k]: v }), k)} mA</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="section">
        <h4>V-I characteristics</h4>
        <table className="grid obs units">
          <thead>
            <tr><th>Ig (mA)</th>{sheet.runs.map((r, i) => <th key={i} colSpan={2}>{cell(r.ig, (v) => run(i, { ig: v }), `gate current of set ${i + 1}`)}</th>)}</tr>
            <tr><th>Reading</th>{sheet.runs.map((_, i) => [<th key={`v${i}`}>Vak (V)</th>, <th key={`i${i}`}>Ia (mA)</th>])}</tr>
          </thead>
          <tbody>
            {Array.from({ length: ROWS }, (_, k) => (
              <tr key={k}>
                <td>{k + 1}</td>
                {sheet.runs.map((r, i) => ([0, 1] as const).map((c) => (
                  <td key={`${i}${c}`}>{cell(r.rows[k][c], (v) => run(i, { rows: r.rows.map((row, j) => (j === k ? (c ? [row[0], v] : [v, row[1]]) : row)) }), `${c ? 'Ia' : 'Vak'} ${k + 1} of set ${i + 1}`)}</td>
                )))}
              </tr>
            ))}
            <tr><td><MathText text="$V_{BO}$ (V)" /></td>{sheet.runs.map((r, i) => <td key={i} colSpan={2}>{cell(r.vbo, (v) => run(i, { vbo: v }), `breakover voltage of set ${i + 1}`)}</td>)}</tr>
          </tbody>
        </table>
        <p className="dim obs-note">Take readings both before and after the SCR turns on. Your readings stay in this browser.</p>
        {filled && <button className="btn" onClick={() => { if (confirm('Clear all your readings?')) update(blank()); }}><Icon name="undo" /> Clear readings</button>}
      </div>
    </>
  );
}
