// Things on the bench that every Power Electronics kit is built from: the pine box with its open lid,
// panel screws and the labelled multimeters.

import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { MecoMeter } from '../pce/Dmm.tsx';
import { woodTexture } from '../pce/sigma3d.tsx';
import { usePce } from '../pce/store.ts';
import { useHover } from '../three/interactive.tsx';
import { LID, meterName, type BoxDims, type MeterId, type PegeSetup } from './bench.ts';
import type { MeterReading } from './circuit.ts';
import type { DmmState } from '../pce/store.ts';

const M = {
  steel: new THREE.MeshStandardMaterial({ color: '#aeb2b6', metalness: 0.5, roughness: 0.4 }),
  slot: new THREE.MeshBasicMaterial({ color: '#4a4d50' }),
  dark: new THREE.MeshStandardMaterial({ color: '#2a1c10', roughness: 0.9 }),
  felt: new THREE.MeshStandardMaterial({ color: '#0f2f1f', roughness: 1 }),
};

/** The box with its lid opened flat behind it. `tone`: colour of the wood; `hinges`, `clasps`: x from the middle. */
export function KitBox({ box, name, info, tone = '#e2bd7f', base = '#dcb878', grain = '132, 88, 38', hinges, clasps = [] }: { box: BoxDims; name: string; info: string; tone?: string; base?: string; grain?: string; hinges: number[]; clasps?: number[] }) {
  const { w, d, h, wall, panel } = box, rim = h - panel;
  const [wood, tex] = useMemo(() => { const t = woodTexture(base, grain); return [new THREE.MeshStandardMaterial({ color: tone, roughness: 0.62, map: t }), t] as const; }, [base, grain, tone]);
  useEffect(() => () => { tex.dispose(); wood.dispose(); }, [tex, wood]);
  const hover = useHover({ name, info });
  return (
    <group {...hover}>
      <mesh position={[0, (panel - 2) / 2, 0]} castShadow receiveShadow material={wood}><boxGeometry args={[w - 0.6, panel - 2, d - 0.6]} /></mesh>
      {[-1, 1].map((s) => <mesh key={`z${s}`} position={[0, panel + rim / 2 - 3, (s * (d - wall)) / 2]} castShadow material={wood}><boxGeometry args={[w, rim + 6, wall]} /></mesh>)}
      {[-1, 1].map((s) => <mesh key={`x${s}`} position={[(s * (w - wall)) / 2, panel + rim / 2 - 3, 0]} castShadow material={wood}><boxGeometry args={[wall, rim + 6, d - 2 * wall]} /></mesh>)}
      <mesh position={[0, panel - 1.5, 0]} rotation={[-Math.PI / 2, 0, 0]} material={M.dark}><planeGeometry args={[w - 4, d - 4]} /></mesh>
      <group position={[0, h, -d / 2]} rotation={[-Math.PI - LID.tilt, 0, 0]}>
        <mesh position={[0, LID.h - 6.3, d / 2]} rotation={[Math.PI / 2, 0, 0]} receiveShadow material={M.felt}><planeGeometry args={[w - 2 * wall, d - 2 * wall]} /></mesh>
        <mesh position={[0, LID.h - 3, d / 2]} castShadow material={wood}><boxGeometry args={[w, 6, d]} /></mesh>
        {[wall / 2, d - wall / 2].map((z) => <mesh key={z} position={[0, LID.h / 2, z]} castShadow material={wood}><boxGeometry args={[w, LID.h, wall]} /></mesh>)}
        {[-1, 1].map((s) => <mesh key={s} position={[(s * (w - wall)) / 2, LID.h / 2, d / 2]} castShadow material={wood}><boxGeometry args={[wall, LID.h, d - 2 * wall]} /></mesh>)}
      </group>
      {/* clasps on the front, two steel hinges on the back edge */}
      {clasps.map((x) => <mesh key={x} position={[x, h - 12, d / 2 + 1.5]} material={M.steel}><boxGeometry args={[18, 18, 3]} /></mesh>)}
      {hinges.map((x) => (
        <group key={x} position={[x, h, -d / 2]}>
          <mesh position={[0, 0.7, wall / 2]} material={M.steel}><boxGeometry args={[26, 1.4, wall]} /></mesh>
          <mesh position={[0, 1.6, 0]} rotation={[0, 0, Math.PI / 2]} material={M.steel}><cylinderGeometry args={[2, 2, 26, 12]} /></mesh>
          {[-7, 7].map((sx) => <mesh key={sx} position={[sx, 1.6, wall / 2 + 1]} material={M.slot}><cylinderGeometry args={[2, 2, 0.5, 12]} /></mesh>)}
        </group>
      ))}
    </group>
  );
}

/** Cross-head screw in the panel. */
export function PanelScrew({ pos }: { pos: [number, number, number] }) {
  return (
    <group position={pos} rotation={[0, pos[0] + pos[2], 0]}>
      <mesh position={[0, 0.9, 0]} material={M.steel}><cylinderGeometry args={[2.8, 3.4, 1.8, 18]} /></mesh>
      {[0, Math.PI / 2].map((r) => <mesh key={r} position={[0, 1.85, 0]} rotation={[0, r, 0]} material={M.slot}><boxGeometry args={[3.6, 0.1, 0.8]} /></mesh>)}
    </group>
  );
}

/** One of the loose MECO multimeters, with a paper label saying what it is for. */
export function LabelledMeter({ setup, id, read }: { setup: PegeSetup; id: MeterId; read: (id: MeterId, st: DmmState, wobble?: number) => MeterReading }) {
  const { pos, rotY, label: word } = setup.meters[id];
  const get = () => usePce.getState().meters[id] ?? { on: false, mode: 'V' as const, ac: false };
  const label = useMemo(() => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 64;
    const g = c.getContext('2d')!;
    g.fillStyle = '#f4f2ea'; g.fillRect(0, 0, 128, 64); g.fillStyle = '#23262e'; g.font = '600 44px "Segoe Print", "Comic Sans MS", cursive'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(word, 64, 34, 120);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }, [word]);
  useEffect(() => () => label.dispose(), [label]);
  return (
    <MecoMeter pos={pos} rotY={rotY} name={`${meterName(setup, id)}: MECO 801 Auto multimeter`}
      info="Volts: red lead in VΩHz, dial on V, connected across the part. Current: red lead moved to the µA mA jack, dial on mA, connected in series. Black lead always in COM. Dial: click for the next function, right-click for the previous."
      get={get} set={(p) => usePce.getState().setMeter(id, p)}
      show={() => { const st = get(), r = read(id, st, (Math.random() - 0.5) * 0.3), dc = st.mode === 'V' || st.mode === 'MA' || st.mode === 'UA' || st.mode === 'A'; return { value: r.value, unit: r.unit, flags: ['AUTO', ...(dc ? [st.ac ? 'AC' : 'DC'] : [])] }; }}
      text={() => (get().on ? read(id, get()).text : 'switched off')}>
      <mesh position={[30, 20.3, -86]} rotation={[-Math.PI / 2, 0, 0.04]}><planeGeometry args={[27, 13.5]} /><meshStandardMaterial map={label} roughness={0.9} /></mesh>
    </MecoMeter>
  );
}
