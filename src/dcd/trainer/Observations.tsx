// Observation sheet of DCD Expt 1: truth tables to fill in from the LEDs (kept in the browser).

import { useState } from 'react';

const LS = 'vlab.dcd.gates.obs.v1';
const GATES: [string, string, number][] = [['7400', 'NAND', 2], ['7408', 'AND', 2], ['7432', 'OR', 2], ['7486', 'EX-OR', 2], ['7402', 'NOR', 2], ['7404', 'NOT', 1]];
type Sheet = Record<string, string>;
function load(): Sheet {
  try { const v = JSON.parse(localStorage.getItem(LS) ?? 'null'); if (v && typeof v === 'object') return v; } catch { /* storage unavailable or damaged: start empty */ }
  return {};
}
const bits = (k: number, n: number) => Array.from({ length: n }, (_, i) => (k >> (n - 1 - i)) & 1);

export function TrainerObservations() {
  const [sheet, setSheet] = useState(load);
  const cell = (key: string) => (
    <input type="text" inputMode="numeric" maxLength={1} value={sheet[key] ?? ''} aria-label={key} style={{ width: '2.4em', textAlign: 'center' }}
      onChange={(e) => { const next = { ...sheet, [key]: e.target.value.replace(/[^01]/g, '') }; setSheet(next); try { localStorage.setItem(LS, JSON.stringify(next)); } catch { /* storage unavailable */ } }} />
  );
  const adder = (id: string, ins: string[], outs: string[]) => (
    <table className="grid obs">
      <thead><tr>{ins.map((h) => <th key={h}>{h}</th>)}{outs.map((h) => <th key={h}>{h}</th>)}</tr></thead>
      <tbody>{Array.from({ length: 1 << ins.length }, (_, k) => (
        <tr key={k}>{bits(k, ins.length).map((b, i) => <td key={i}>{b}</td>)}{outs.map((o) => <td key={o}>{cell(`${id}:${o}:${k}`)}</td>)}</tr>
      ))}</tbody>
    </table>
  );
  return (
    <>
      <div className="section">
        <h4>Observations: logic gates</h4>
        <table className="grid obs">
          <thead><tr><th>A</th><th>B</th>{GATES.filter((g) => g[2] === 2).map(([t, n]) => <th key={t} title={`IC ${t}`}>{n}<br /><span className="dim">{t}</span></th>)}</tr></thead>
          <tbody>{[0, 1, 2, 3].map((k) => (
            <tr key={k}><td>{k >> 1}</td><td>{k & 1}</td>{GATES.filter((g) => g[2] === 2).map(([t]) => <td key={t}>{cell(`g:${t}:${k}`)}</td>)}</tr>
          ))}</tbody>
        </table>
        <table className="grid obs" style={{ marginTop: 10 }}>
          <thead><tr><th>A</th><th>NOT<br /><span className="dim">7404</span></th></tr></thead>
          <tbody>{[0, 1].map((k) => <tr key={k}><td>{k}</td><td>{cell(`g:7404:${k}`)}</td></tr>)}</tbody>
        </table>
        <p className="dim obs-note">Write the LED you see for each row: 1 for lit, 0 for dark. Your readings stay in this browser.</p>
      </div>
      <div className="section"><h4>Half adder</h4>{adder('ha', ['A', 'B'], ['Sum', 'Carry'])}</div>
      <div className="section"><h4>Full adder</h4>{adder('fa', ['A', 'B', 'Cin'], ['Sum', 'Cout'])}</div>
    </>
  );
}
