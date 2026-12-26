// The Power Electronics lab around the bench: table with its cupboards, back panel, switchboards, wall
// and floor. The panel's own meters and posters are left out on purpose.

import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { DESK_Y } from '../lab3d/world.ts';
import { useHover } from '../three/interactive.tsx';
import { StaticBatch } from '../three/perf.tsx';
import { BACK, STRIP, STRIPS, TABLE } from './room.ts';

const std = (color: string, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...o });
const M = {
  edge: std('#e2d6ba'), side: std('#a9abae', { roughness: 0.8 }), panel: std('#4d4a4e', { roughness: 0.85 }), panelTop: std('#5a575b', { roughness: 0.85 }), wall: std('#e8e4da', { roughness: 0.95 }),
  gap: std('#4a4136'), plinth: std('#1e1e20'), steel: std('#c3c7cb', { metalness: 0.5, roughness: 0.3 }),
  white: std('#f3f2ee', { roughness: 0.4 }), module: std('#fbfaf6', { roughness: 0.35 }), seam: std('#c9c8c3'),
  hole: new THREE.MeshBasicMaterial({ color: '#1d1d20' }), neon: std('#ff3a48', { emissive: '#ff1230', emissiveIntensity: 1.3, roughness: 0.3 }),
};
const FLOOR_Y = DESK_Y - 770;

/** Grey terrazzo in tiles. */
function terrazzo() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d')!;
  g.fillStyle = '#85847f'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) { const v = 90 + Math.random() * 130; g.fillStyle = `rgba(${v}, ${v}, ${v - 6}, 0.55)`; g.beginPath(); g.ellipse(Math.random() * 512, Math.random() * 512, 1 + Math.random() * 3.4, 1 + Math.random() * 2.4, Math.random() * 3, 0, 7); g.fill(); }
  g.strokeStyle = '#5f5e5a'; g.lineWidth = 2; g.strokeRect(0, 0, 512, 512);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(20, 20); t.anisotropy = 8;
  return t;
}

/** Light wood laminate: a plain surface with a fine grain that only shows from close by. */
function laminate(base: string, grain: string) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const g = c.getContext('2d')!;
  g.fillStyle = base; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 240; i++) {
    const y = Math.random() * 512, x0 = Math.random() * 1024 - 300, len = 200 + Math.random() * 900;
    g.strokeStyle = `rgba(${grain}, ${0.03 + Math.random() * 0.06})`; g.lineWidth = 0.6 + Math.random() * 1.2;
    g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + len, y + Math.random() * 3 - 1.5); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}

function Table() {
  const [top, door, floor, maps] = useMemo(() => {
    const a = laminate('#d8c6a2', '158, 134, 98'), b = laminate('#d3c4a6', '150, 130, 100'), f = terrazzo();
    a.repeat.set(1, 2); b.repeat.set(1, 1); b.center.set(0.5, 0.5); b.rotation = Math.PI / 2;
    return [std('#f1e6d2', { map: a, roughness: 0.6 }), std('#efe6d6', { map: b }), std('#ffffff', { map: f, roughness: 0.8 }), [a, b, f]] as const;
  }, []);
  useEffect(() => () => { maps.forEach((t) => t.dispose()); [top, door, floor].forEach((m) => m.dispose()); }, [top, door, floor, maps]);
  const depth = TABLE.front - TABLE.back, z = (TABLE.front + TABLE.back) / 2, board = 18;
  // The cupboards are as wide as the table top and the back panel, so each end of the bench is one flat face:
  // grey, framed by the light edges of the wooden boards (table top and doors).
  const front = TABLE.front - 60, cab = { w: TABLE.w, d: front - TABLE.back, h: 690 }, doorW = cab.w / 4, mid = (front + TABLE.back) / 2;
  return (
    <group>
      <mesh position={[0, DESK_Y - 13, z]} receiveShadow castShadow material={top}><boxGeometry args={[TABLE.w - 2, 26, depth]} /></mesh>
      {[-1, 1].map((s) => <mesh key={s} position={[(s * (TABLE.w - 1)) / 2, DESK_Y - 13, z + 1]} material={M.edge}><boxGeometry args={[1, 26, depth + 2]} /></mesh>)}
      <mesh position={[0, DESK_Y - 13, TABLE.front + 1]} material={M.edge}><boxGeometry args={[TABLE.w, 26, 2]} /></mesh>
      <mesh position={[0, DESK_Y - 26 - cab.h / 2, mid - board / 2 - 1]} castShadow receiveShadow material={M.gap}><boxGeometry args={[cab.w - 4, cab.h, cab.d - board - 2]} /></mesh>
      {[-1, 1].map((s) => <mesh key={s} position={[(s * (cab.w - 2)) / 2, DESK_Y - 26 - cab.h / 2, mid - board / 2]} receiveShadow material={M.side}><boxGeometry args={[2, cab.h, cab.d - board]} /></mesh>)}
      {[-1, 1].map((s) => <mesh key={s} position={[(s * (cab.w - 1)) / 2, DESK_Y - 26 - cab.h / 2, front - board / 2]} material={M.edge}><boxGeometry args={[1, cab.h, board]} /></mesh>)}
      {[0, 1, 2, 3].map((i) => (
        <group key={i} position={[(i - 1.5) * doorW, DESK_Y - 26 - cab.h / 2, front - 10]}>
          <mesh position={[i === 0 ? -0.5 : i === 3 ? 0.5 : 0, 0, 10 - board / 2]} castShadow receiveShadow material={door}><boxGeometry args={[doorW - 3, cab.h - 4, board]} /></mesh>
          <mesh position={[(i % 2 ? -1 : 1) * (doorW / 2 - 28), 150, 24]} material={M.steel}><boxGeometry args={[9, 130, 7]} /></mesh>
          {[-58, 58].map((y) => <mesh key={y} position={[(i % 2 ? -1 : 1) * (doorW / 2 - 28), 150 + y, 16]} material={M.steel}><boxGeometry args={[9, 9, 14]} /></mesh>)}
        </group>
      ))}
      <mesh position={[0, FLOOR_Y + 27, mid - 10]} material={M.plinth}><boxGeometry args={[cab.w, 54, cab.d - 20]} /></mesh>
      <mesh position={[0, FLOOR_Y, 600]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={floor}><planeGeometry args={[6000, 6000]} /></mesh>
      <mesh position={[0, 600, TABLE.back - 1]} receiveShadow material={M.wall}><planeGeometry args={[6000, 2800]} /></mesh>
      <mesh position={[0, DESK_Y + BACK.h / 2, (BACK.face + TABLE.back) / 2]} castShadow receiveShadow material={M.panel}><boxGeometry args={[BACK.w, BACK.h, BACK.face - TABLE.back]} /></mesh>
      <mesh position={[0, DESK_Y + BACK.h + 1, (BACK.face + TABLE.back) / 2]} material={M.panelTop}><boxGeometry args={[BACK.w, 2, BACK.face - TABLE.back]} /></mesh>
    </group>
  );
}

function Switchboard({ strip: { side, pos, modules } }: { strip: (typeof STRIPS)[number] }) {
  const hover = useHover({ name: `${side < 0 ? 'Left' : 'Right'} switchboard (230 V)`, info: 'Two 5-pin sockets with their switches on; the red lamp shows that the mains is there. Put a supply\'s mains plug in a socket.' });
  const { w, h, d } = STRIP;
  return (
    <group position={pos} {...hover}>
      <mesh position={[0, 0, d / 2]} castShadow material={M.white}><boxGeometry args={[w, h, d]} /></mesh>
      {modules.map(({ kind, x }) => (
        <group key={x} position={[x, 0, d]}>
          {kind === 'socket' ? <>
            <mesh position={[0, 0, 0.3]} material={M.module}><boxGeometry args={[44, 48, 0.6]} /></mesh>
            <mesh position={[0, 13, 0.7]} material={M.hole}><circleGeometry args={[4, 18]} /></mesh>
            {[-9.5, 9.5].flatMap((hx) => [-5, 5].map((hy) => <mesh key={`${hx}${hy}`} position={[hx, hy - 9, 0.7]} material={M.hole}><circleGeometry args={[2.7, 16]} /></mesh>))}
          </> : kind === 'neon' ? <mesh position={[0, 0, 1]} material={M.neon}><boxGeometry args={[17, 34, 2]} /></mesh>
            : <mesh position={[0, 0, 1.4]} rotation={[0.1, 0, 0]} castShadow material={M.module}><boxGeometry args={[17, 36, 4]} /></mesh>}
          <mesh position={[(kind === 'socket' ? 46 : 23) / 2, 0, 0.1]} material={M.seam}><boxGeometry args={[0.6, h - 2, 0.3]} /></mesh>
          {[-1, 1].map((s) => <mesh key={s} position={[0, s * (h / 2 - 4.5), 0.2]} material={M.steel}><circleGeometry args={[1.8, 12]} /></mesh>)}
        </group>
      ))}
    </group>
  );
}

export function PegeRoom() {
  return (
    <StaticBatch>
      <Table />
      {STRIPS.map((s) => <Switchboard key={s.side} strip={s} />)}
    </StaticBatch>
  );
}
