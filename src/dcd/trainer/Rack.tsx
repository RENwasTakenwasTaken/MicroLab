// The component rack beside the trainer: a black cabinet of 5 x 5 small drawers, each labelled with
// the number of the IC it holds. Click a drawer to take an IC; click the rack with an IC in hand to
// put it back. The drawer of the IC in hand stays pulled out.

import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { DESK_Y } from '../../lab3d/world.ts';
import { useHover } from '../../three/interactive.tsx';
import { busy } from '../../pce/parts3d.tsx';
import type { V3 } from '../../pce/kit.ts';
import { DRAWERS, IC } from './ics.ts';
import { useDt } from './state.ts';
import { drawerLabel } from './textures.ts';

/** Where the rack stands (centre of its base on the desk), turned towards the student. */
export const RACK = { pos: [318, DESK_Y, -60] as V3, rotY: -0.42, w: 300, h: 172, d: 140 };
const COLS = 5, ROWS = 5, FRAME = 7, GAP = 3;
const CW = (RACK.w - 2 * FRAME - (COLS - 1) * GAP) / COLS, CH = (RACK.h - 2 * FRAME - (ROWS - 1) * GAP) / ROWS;
/** Centre of drawer i on the front face, in the rack's own frame. */
export const drawerAt = (i: number): [number, number] => [-RACK.w / 2 + FRAME + (i % COLS) * (CW + GAP) + CW / 2, RACK.h - FRAME - Math.floor(i / COLS) * (CH + GAP) - CH / 2];
/** World position of a drawer's front, for the tests. */
export function drawerWorld(i: number): V3 {
  const [x, y] = drawerAt(i), z = RACK.d / 2 + 2, c = Math.cos(RACK.rotY), s = Math.sin(RACK.rotY);
  return [RACK.pos[0] + x * c + z * s, RACK.pos[1] + y, RACK.pos[2] - x * s + z * c];
}

const body = new THREE.MeshStandardMaterial({ color: '#3a3c41', roughness: 0.6 });
const shell = new THREE.MeshStandardMaterial({ color: '#2b2c30', roughness: 0.65 });
const grip = new THREE.MeshStandardMaterial({ color: '#1b1c1f', roughness: 0.5 });
const smoke = new THREE.MeshStandardMaterial({ color: '#111214', roughness: 0.25, metalness: 0.1 });

function Drawer({ i, type }: { i: number; type: string }) {
  const out = useDt((s) => !!type && s.hand === type);
  const label = useMemo(() => (type ? drawerLabel(type) : null), [type]);
  useEffect(() => () => label?.dispose(), [label]);
  const d = type ? IC[type] : null;
  const hover = useHover({
    name: d ? `IC ${d.id}` : 'Empty drawer',
    info: d ? `${d.name}, ${d.pins} pins (VCC pin ${d.vcc}, GND pin ${d.gnd}).${d.outputs ? '\nClick to take one out.' : `\nUsed from Expt ${d.expt}: not issued yet.`}` : 'Nothing is kept here.',
    live: () => { const h = useDt.getState().hand; return h ? `IC ${h} in hand · click the rack to put it back` : ''; },
  });
  const click = () => { const s = useDt.getState(); if (s.hand) s.putBack(); else if (type) s.take(type); };
  const [x, y] = drawerAt(i);
  return (
    <group position={[x, y, RACK.d / 2 - 12 + (out ? 30 : 0)]} {...hover} onClick={(e) => { if (busy() || e.delta > 6) return; e.stopPropagation(); click(); }}>
      <mesh castShadow material={smoke}><boxGeometry args={[CW, CH, 26]} /></mesh>
      <mesh position={[0, CH / 2 - 2.6, 14]} material={grip}><boxGeometry args={[CW * 0.5, 3, 3]} /></mesh>
      {label && <mesh position={[0, -2.2, 13.1]}><planeGeometry args={[CW * 0.66, CH * 0.46]} /><meshStandardMaterial map={label} roughness={0.8} /></mesh>}
    </group>
  );
}

export function Rack() {
  const { w, h, d } = RACK;
  const hover = useHover({ name: 'Component rack', info: 'Drawers of ICs for the digital trainer. Each drawer carries the number of its IC; the chart inside the trainer\'s lid shows the pins.' });
  return (
    <group position={RACK.pos} rotation={[0, RACK.rotY, 0]}>
      <group {...hover}>
        <mesh position={[0, h / 2, -6]} castShadow receiveShadow material={shell}><boxGeometry args={[w, h, d - 12]} /></mesh>
        {/* the face the drawers sit in */}
        <mesh position={[0, h / 2, d / 2 - 14]} material={body}><boxGeometry args={[w, h, 4]} /></mesh>
      </group>
      {DRAWERS.map((t, i) => <Drawer key={i} i={i} type={t} />)}
    </group>
  );
}
