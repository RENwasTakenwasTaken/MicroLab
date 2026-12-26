// The SCR bench in 3D: the kit in its hinged pine box, the lamp, two supplies and three multimeters.

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { MecoMeter } from '../../pce/Dmm.tsx';
import { BananaJack, PanelPot } from '../../pce/parts3d.tsx';
import { woodTexture } from '../../pce/sigma3d.tsx';
import { usePce } from '../../pce/store.ts';
import { KIT_POS } from '../../pce/world.ts';
import { LampBody, useHover } from '../../three/interactive.tsx';
import { StaticBatch } from '../../three/perf.tsx';
import { PowerSupply } from '../PowerSupply.tsx';
import { METER_AT, METER_FOR, METER_IDS, PSUS, meterName, type MeterId } from '../bench.ts';
import { BOX, JACKS, LAMP_POS, LEVEL, LID, PANEL, RG_KNOB } from './layout.ts';
import { LAMP, RG_TURNS } from './model.ts';
import { scrPanelTexture } from './panelTexture.ts';
import { live, meterReading, psuDisplay, step } from './signals.ts';

const M = {
  steel: new THREE.MeshStandardMaterial({ color: '#aeb2b6', metalness: 0.5, roughness: 0.4 }),
  slot: new THREE.MeshBasicMaterial({ color: '#4a4d50' }),
  dark: new THREE.MeshStandardMaterial({ color: '#2a1c10', roughness: 0.9 }),
  felt: new THREE.MeshStandardMaterial({ color: '#0f2f1f', roughness: 1 }),
  paper: new THREE.MeshStandardMaterial({ color: '#f4f2ea', roughness: 0.9 }),
};
/** Panel millimetres -> the kit's own frame (origin: centre of the box on the desk). */
const at = (x: number, y: number, h = 0): [number, number, number] => [x - PANEL.w / 2, LEVEL.panel + h, y - PANEL.h / 2];

function Case() {
  const { w, d, h, wall } = BOX, rim = h - LEVEL.panel;
  const [wood, tex] = useMemo(() => { const t = woodTexture('#dcb878', '132, 88, 38'); return [new THREE.MeshStandardMaterial({ color: '#e2bd7f', roughness: 0.62, map: t }), t] as const; }, []);
  useEffect(() => () => { tex.dispose(); wood.dispose(); }, [tex, wood]);
  const hover = useHover({ name: 'V-I Characteristics of SCR kit', info: 'An SCR with its anode, gate and cathode brought out to 4 mm sockets, and a gate resistance Rg with a knob. The two supplies, the load and the meters are all connected from outside.' });
  return (
    <group {...hover}>
      <mesh position={[0, (LEVEL.panel - 2) / 2, 0]} castShadow receiveShadow material={wood}><boxGeometry args={[w - 0.6, LEVEL.panel - 2, d - 0.6]} /></mesh>
      {[-1, 1].map((s) => <mesh key={`z${s}`} position={[0, LEVEL.panel + rim / 2 - 3, (s * (d - wall)) / 2]} castShadow material={wood}><boxGeometry args={[w, rim + 6, wall]} /></mesh>)}
      {[-1, 1].map((s) => <mesh key={`x${s}`} position={[(s * (w - wall)) / 2, LEVEL.panel + rim / 2 - 3, 0]} castShadow material={wood}><boxGeometry args={[wall, rim + 6, d - 2 * wall]} /></mesh>)}
      <mesh position={[0, LEVEL.panel - 1.5, 0]} rotation={[-Math.PI / 2, 0, 0]} material={M.dark}><planeGeometry args={[w - 4, d - 4]} /></mesh>
      <group position={[0, h, -d / 2]} rotation={[-Math.PI - LID.tilt, 0, 0]}>
        <mesh position={[0, LID.h - 6.3, d / 2]} rotation={[Math.PI / 2, 0, 0]} receiveShadow material={M.felt}><planeGeometry args={[w - 2 * wall, d - 2 * wall]} /></mesh>
        <mesh position={[0, LID.h - 3, d / 2]} castShadow material={wood}><boxGeometry args={[w, 6, d]} /></mesh>
        {[wall / 2, d - wall / 2].map((z) => <mesh key={z} position={[0, LID.h / 2, z]} castShadow material={wood}><boxGeometry args={[w, LID.h, wall]} /></mesh>)}
        {[-1, 1].map((s) => <mesh key={s} position={[(s * (w - wall)) / 2, LID.h / 2, d / 2]} castShadow material={wood}><boxGeometry args={[wall, LID.h, d - 2 * wall]} /></mesh>)}
      </group>
      {/* clasps on the front, two steel hinges on the back edge */}
      {[-70, 74].map((x) => <mesh key={x} position={[x, h - 12, d / 2 + 1.5]} material={M.steel}><boxGeometry args={[18, 18, 3]} /></mesh>)}
      {[-72, 78].map((x) => (
        <group key={x} position={[x, h, -d / 2]}>
          <mesh position={[0, 0.7, wall / 2]} material={M.steel}><boxGeometry args={[26, 1.4, wall]} /></mesh>
          <mesh position={[0, 1.6, 0]} rotation={[0, 0, Math.PI / 2]} material={M.steel}><cylinderGeometry args={[2, 2, 26, 12]} /></mesh>
        </group>
      ))}
    </group>
  );
}

function Screw({ x, y }: { x: number; y: number }) {
  return (
    <group position={at(x, y)} rotation={[0, x + y, 0]}>
      <mesh position={[0, 0.9, 0]} material={M.steel}><cylinderGeometry args={[2.8, 3.4, 1.8, 18]} /></mesh>
      {[0, Math.PI / 2].map((r) => <mesh key={r} position={[0, 1.85, 0]} rotation={[0, r, 0]} material={M.slot}><boxGeometry args={[3.6, 0.1, 0.8]} /></mesh>)}
    </group>
  );
}

function Lamp() {
  const glow = useRef(0);
  const hover = useHover({
    name: 'Incandescent lamp (the load)',
    info: 'The load in the anode circuit: it carries the anode current, so it glows when the SCR conducts. One lead goes to the red socket before the Load box, the other to the red socket after it.',
    live: () => { step(); return `${Math.abs(live.lampV).toFixed(2)} V across it`; },
  });
  // on the half watt this circuit gives it, it only glows dimly; a filament takes about a tenth of a second to heat up and to cool down
  const level = () => { const p = Math.abs(live.lampV * live.lampI) / LAMP.full; glow.current += (Math.min(1.7, 0.4 * p ** 1.3) - glow.current) * 0.16; return glow.current; };
  return (
    <group position={LAMP_POS} scale={2} {...hover}>
      <LampBody level={level} />
    </group>
  );
}

function Meter({ id }: { id: MeterId }) {
  const { pos, rotY } = METER_AT[id];
  const get = () => usePce.getState().meters[id] ?? { on: false, mode: 'V' as const, ac: false };
  const label = useMemo(() => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 64;
    const g = c.getContext('2d')!;
    g.fillStyle = '#f4f2ea'; g.fillRect(0, 0, 128, 64); g.fillStyle = '#23262e'; g.font = '600 44px "Segoe Print", "Comic Sans MS", cursive'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(METER_FOR[id], 64, 34);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }, [id]);
  useEffect(() => () => label.dispose(), [label]);
  return (
    <MecoMeter pos={pos} rotY={rotY} name={`${meterName(id)}: MECO 801 Auto multimeter`}
      info="Volts: red lead in VΩHz, dial on V, connected across the part. Current: red lead moved to the µA mA jack, dial on mA, connected in series. Black lead always in COM. Dial: click for the next function, right-click for the previous."
      get={get} set={(p) => usePce.getState().setMeter(id, p)}
      show={() => { const st = get(), r = meterReading(id, st, (Math.random() - 0.5) * 0.3), dc = st.mode === 'V' || st.mode === 'MA' || st.mode === 'UA' || st.mode === 'A'; return { value: r.value, unit: r.unit, flags: ['AUTO', ...(dc ? [st.ac ? 'AC' : 'DC'] : [])] }; }}
      text={() => (get().on ? meterReading(id, get()).text : 'switched off')}>
      <mesh position={[30, 20.3, -86]} rotation={[-Math.PI / 2, 0, 0.04]}><planeGeometry args={[27, 13.5]} /><meshStandardMaterial map={label} roughness={0.9} /></mesh>
    </MecoMeter>
  );
}

export function ScrKit() {
  const panel = useMemo(() => scrPanelTexture(), []);
  useEffect(() => () => panel.dispose(), [panel]);
  // the circuit is worked out again in the render loop, whenever a cord, knob or switch has moved
  useFrame(() => { step(); });
  const sheet = useHover({ name: 'SCR kit panel', info: 'Top row: anode supply Va, the load, the anode-current meter Ia and the SCR. Below: the gate supply Vg, the gate resistance Rg and the gate-current meter Ig. The bottom line is the cathode.' });
  return (
    <>
      <group position={KIT_POS}>
        <StaticBatch>
          <Case />
          {([[8, 9], [232, 9], [8, 161], [232, 161]] as const).map(([x, y]) => <Screw key={`${x}${y}`} x={x} y={y} />)}
        </StaticBatch>
        <mesh position={[0, LEVEL.panel, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow {...sheet}><planeGeometry args={[PANEL.w, PANEL.h]} /><meshStandardMaterial map={panel} roughness={0.35} /></mesh>
        {JACKS.map((j) => <BananaJack key={j.id} id={j.id} pos={at(j.x, j.y)} color={j.color} height={LEVEL.jack - LEVEL.panel} name={j.label} info={j.info} />)}
        <PanelPot id="rg" pos={at(RG_KNOB.x, RG_KNOB.y)} r={13} name="Gate resistance Rg" sweep={RG_TURNS * Math.PI} travel={1300} wheel={[0.0001, 0.003]} hint=" It turns ten times from end to end."
          info="Sets the gate current: fully anticlockwise is the most resistance, so the least current. Turn it clockwise slowly and watch the Ig meter."
          live={() => { const t = usePce.getState().knobs.rg * RG_TURNS; return t < 0.005 ? 'fully anticlockwise' : t > RG_TURNS - 0.005 ? 'fully clockwise' : `${t.toFixed(2)} turns clockwise of ${RG_TURNS}`; }} />
      </group>
      <Lamp />
      {PSUS.map((p) => <PowerSupply key={p.id} place={p} read={() => { step(); return psuDisplay(p.id); }} cc={() => live.psu[p.id].cc} />)}
      {METER_IDS.map((id) => <Meter key={id} id={id} />)}
    </>
  );
}
