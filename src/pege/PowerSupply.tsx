// The department's bench supply, 0 to 30 V, 1 A: mains rocker, two red LED displays, coarse and fine
// knobs for the voltage (CV) and the current limit (CC), a lamp for each mode and two binding posts.

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CanvasScreen, drawDigits } from '../lab3d/screens.ts';
import { PanelPot, busy } from '../pce/parts3d.tsx';
import { supplyOn, usePce } from '../pce/store.ts';
import { useHover } from '../three/interactive.tsx';
import { POST, PSU_BOX, setAmps, setVolts, type PsuPlace } from './bench.ts';

const { w: W, h: H, d: D, feet: F } = PSU_BOX;
const SWEEP = (135 * Math.PI) / 180;
const M = {
  shell: new THREE.MeshStandardMaterial({ color: '#c3c6bd', roughness: 0.55 }),
  rubber: new THREE.MeshStandardMaterial({ color: '#161617', roughness: 0.9 }),
  red: new THREE.MeshStandardMaterial({ color: '#cf2a22', roughness: 0.4 }),
  black: new THREE.MeshStandardMaterial({ color: '#19191b', roughness: 0.4 }),
  metal: new THREE.MeshStandardMaterial({ color: '#cfd2d6', metalness: 0.5, roughness: 0.3 }),
  hole: new THREE.MeshBasicMaterial({ color: '#0b0b0c' }),
  bezel: new THREE.MeshStandardMaterial({ color: '#dfe1de', roughness: 0.5 }),
};
/** Front layout, x from the centre and y from the bottom of the cabinet (mm). */
const AT = { rocker: [-122, 141], vDisp: [-48, 136, 70, 36], aDisp: [77, 136, 66, 34], tag: [14, 135, 40, 28], cv: [-46, 77, 112, 54], cc: [76, 77, 106, 54] } as const;
const KNOBS = [['cv', -80, 72], ['cvf', -13, 72], ['cc', 47, 72], ['ccf', 105, 72]] as const;

function faceTexture(tag?: [string, string]) {
  const s = 6, c = document.createElement('canvas');
  c.width = W * s; c.height = H * s;
  const g = c.getContext('2d')!;
  g.setTransform(s, 0, 0, -s, (W / 2) * s, H * s);
  g.fillStyle = '#c3c6bd'; g.fillRect(-W / 2, 0, W, H);
  g.fillStyle = '#17181b'; g.fillRect(-W / 2 + 4, 4, W - 8, H - 8);
  const text = (t: string, x: number, y: number, size: number, color = '#e4e6e4', font = '500', family = 'Arial') => { g.save(); g.translate(x, y); g.scale(1, -1); g.fillStyle = color; g.font = `${font} ${size}px ${family}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 0, 0); g.restore(); };
  text('MAINS', AT.rocker[0], 119, 5.6);
  text('A', 124, 135, 25, '#eceeec', 'italic 400', 'Georgia'); text('V', 2, 135, 25, '#eceeec', 'italic 400', 'Georgia');
  for (const [x, y, w, h, name] of [[...AT.cv, 'CV'], [...AT.cc, 'CC']] as const) {
    g.strokeStyle = '#eceeec'; g.lineWidth = 1.8; g.strokeRect(x - w / 2, y - h / 2, w, h);
    text('COARSE', x - w / 2 + 23, y + 20.5, 4.6); text(name, x, y + 20.5, 4.8); text('FINE', x + w / 2 - 23, y + 20.5, 4.6);
  }
  // the scale printed round each knob: thicker towards the clockwise end
  g.fillStyle = '#e4e6e4';
  for (const [, x, y] of KNOBS) {
    g.beginPath();
    for (let k = 0; k <= 40; k++) { const a = (225 - k * 6.75) * (Math.PI / 180); g.lineTo(x + 13.2 * Math.cos(a), y + 13.2 * Math.sin(a)); }
    for (let k = 40; k >= 0; k--) { const a = (225 - k * 6.75) * (Math.PI / 180), r = 13.3 + (k / 40) * 2.8; g.lineTo(x + r * Math.cos(a), y + r * Math.sin(a)); }
    g.fill();
  }
  text('+', POST.plus[0] - 13, 33, 7); text('−', POST.minus[0] + 13, 33, 7); text('0 - 30 V, 1 A', 14, 27, 4.6);
  text('Pune Institute of Computer Technology, Pune - 43', 24, 17, 6.6, '#e4e6e4', '600', 'Times New Roman');
  text('Electronics & Telecommunication Department', 24, 9, 6.6, '#e4e6e4', '600', 'Times New Roman');
  g.strokeStyle = '#cfd2d0'; g.lineWidth = 1;
  for (const r of [13.5, 10.5]) { g.beginPath(); g.arc(-116, 22, r, 0, 7); g.stroke(); }
  text('PICT', -116, 22, 7, '#cfd2d0', '700');
  // the paper label stuck between the displays
  if (tag) {
  const [tx, ty, tw, th] = AT.tag;
  g.save(); g.translate(tx, ty); g.rotate(0.05); g.fillStyle = '#f0eee6'; g.fillRect(-tw / 2, -th / 2, tw, th); g.restore();
  text(tag[0], tx - 2, ty + 5, 9, '#23262e', '500', '"Segoe Print", "Comic Sans MS", cursive');
  text(tag[1], tx, ty - 6, 6.4, '#23262e', '500', '"Segoe Print", "Comic Sans MS", cursive');
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

function drawLeds(s: CanvasScreen, on: boolean, value: string) {
  if (!s.begin(`${on}${value}`)) return;
  const g = s.g;
  g.fillStyle = '#2a0605'; g.fillRect(0, 0, s.canvas.width, s.canvas.height);
  drawDigits(g, on ? value.padStart(5, ' ') : '    ', 37, 33, 46, 84, 14, '#ff3b2c', 'rgba(255,59,44,0.09)');
  s.end();
}

function Post({ x, y, m, name, info, socket }: { x: number; y: number; m: THREE.Material; name: string; info: string; socket: string }) {
  const hover = useHover({
    name, info,
    live: () => { const on = Object.values(usePce.getState().plugs).filter((q) => q.attachedTo === socket).map((q) => q.label); return on.length ? `in this post: ${on.join(', ')}` : 'nothing connected'; },
  });
  return (
    <group position={[x, F + y, D / 2]} rotation={[Math.PI / 2, 0, 0]} {...hover}>
      <mesh position={[0, 2, 0]} material={m}><cylinderGeometry args={[7, 7.4, 4, 6]} /></mesh>
      <mesh position={[0, POST.out / 2 + 1, 0]} castShadow material={m}><cylinderGeometry args={[5.8, 6.2, POST.out - 2, 20]} /></mesh>
      <mesh position={[0, POST.out + 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]} material={M.metal}><circleGeometry args={[3.4, 18]} /></mesh>
      <mesh position={[0, POST.out + 0.1, 0]} rotation={[-Math.PI / 2, 0, 0]} material={M.hole}><circleGeometry args={[2.1, 16]} /></mesh>
    </group>
  );
}

/** `read` gives what the displays show; `cc` tells whether the supply is holding its current limit. */
export function PowerSupply({ place, read, cc }: { place: PsuPlace; read: () => { v: string; a: string }; cc: () => boolean }) {
  const { id } = place;
  const face = useMemo(() => faceTexture(place.tag), [place]);
  const volts = useMemo(() => new CanvasScreen(300, 150), []), amps = useMemo(() => new CanvasScreen(300, 150), []);
  useEffect(() => () => face.dispose(), [face]);
  const on = usePce((s) => !!s.psu[id]);
  const mats = useMemo(() => {
    const led = (color: string, glow: string) => new THREE.MeshStandardMaterial({ color, emissive: glow, emissiveIntensity: 0, roughness: 0.35 });
    return { rocker: led('#c8241c', '#ff2a18'), cv: led('#3c5a3c', '#46ff5a'), cc: led('#5a2a26', '#ff3a22') };
  }, []);
  const last = useRef(0);
  useFrame(() => {
    const on = supplyOn(id), limit = on && cc();
    mats.rocker.emissiveIntensity = on ? 0.9 : 0; mats.cv.emissiveIntensity = on && !limit ? 2.2 : 0; mats.cc.emissiveIntensity = limit ? 2.2 : 0;
    const t = performance.now();
    if (t - last.current < 120) return;
    last.current = t;
    const r = read();
    drawLeds(volts, on, r.v); drawLeds(amps, on, r.a);
  });
  const show = () => { const r = read(); return supplyOn(id) ? `${r.v} V · ${r.a} A · ${cc() ? 'CC: holding the current limit' : 'CV: holding the voltage'}` : usePce.getState().psu[id] ? 'switched on, but its mains plug is out' : 'switched off'; };
  const body = useHover({ name: `${place.name}: DC power supply, 0 to 30 V, 1 A`, info: 'CV knobs set the voltage. CC knobs set the most current it will give: when a load asks for more, the CC lamp lights and the voltage falls.', live: show });
  const sw = useHover({ name: 'MAINS switch', info: 'Click to switch the supply on or off.', live: () => (supplyOn(id) ? 'ON' : usePce.getState().psu[id] ? 'ON, but no mains' : 'off') });
  const lampTip = useHover({ name: 'CV and CC lamps', info: 'CV: the supply holds the voltage you set. CC: it holds the current limit, so the voltage is lower than you set.', live: show });
  const k = () => usePce.getState().knobs;
  const tips: Record<string, [string, string, [number, number], () => string]> = {
    cv: ['CV COARSE', 'Output voltage, big steps.', [0.002, 0.02], () => `set to ${setVolts(k(), id).toFixed(1)} V`],
    cvf: ['CV FINE', 'Output voltage, small steps: 1.5 V over its whole travel.', [0.0004, 0.006], () => `set to ${setVolts(k(), id).toFixed(1)} V`],
    cc: ['CC COARSE', 'Current limit, big steps.', [0.01, 0.05], () => `limit ${setAmps(k(), id).toFixed(2)} A`],
    ccf: ['CC FINE', 'Current limit, small steps.', [0.01, 0.05], () => `limit ${setAmps(k(), id).toFixed(3)} A`],
  };
  const z = D / 2 + 0.8;
  return (
    <group position={place.pos} rotation={[0, place.rotY, 0]}>
      <group {...body}>
        <mesh position={[0, F + H / 2, 0]} castShadow receiveShadow material={M.shell}><boxGeometry args={[W, H, D]} /></mesh>
        {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <mesh key={`${sx}${sz}`} position={[sx * (W / 2 - 24), F / 2, sz * (D / 2 - 22)]} material={M.rubber}><cylinderGeometry args={[9, 10, F, 16]} /></mesh>))}
        <mesh position={[0, F + H / 2, D / 2 + 0.6]} receiveShadow><planeGeometry args={[W, H]} /><meshStandardMaterial map={face} roughness={0.5} /></mesh>
        {([[AT.vDisp, volts], [AT.aDisp, amps]] as const).map(([[x, y, w, h], scr], i) => (
          <group key={i} position={[x, F + y, z]}>
            <mesh material={M.bezel}><boxGeometry args={[w + 3, h + 3, 1.6]} /></mesh>
            <mesh position={[0, 0, 1.6]}><planeGeometry args={[w - 2, h - 2]} /><meshBasicMaterial map={scr.texture} toneMapped={false} /></mesh>
          </group>
        ))}
      </group>
      {/* rocker switch: pressed in at the top when on */}
      <group position={[AT.rocker[0], F + AT.rocker[1], D / 2]} {...sw} onClick={(e) => { if (busy() || e.delta > 6) return; e.stopPropagation(); const s = usePce.getState(); s.setPsu(id, !s.psu[id]); }}>
        <mesh position={[0, 0, 1]} material={M.bezel}><boxGeometry args={[21, 30, 3]} /></mesh>
        <mesh position={[0, 0, 2.6]} material={M.black}><boxGeometry args={[17, 26, 1]} /></mesh>
        <mesh position={[0, 0, 4]} rotation={[on ? -0.2 : 0.2, 0, 0]} castShadow material={mats.rocker}><boxGeometry args={[14, 22, 5]} /></mesh>
      </group>
      {KNOBS.map(([key, x, y]) => {
        const [name, info, wheel, live] = tips[key];
        return (
          <group key={key} position={[x, F + y, D / 2]} rotation={[Math.PI / 2, 0, 0]}>
            <PanelPot id={`${id}.${key}`} pos={[0, 0, 0]} r={11} name={name} info={info} sweep={SWEEP} travel={420} wheel={wheel} hint="" live={live} />
          </group>
        );
      })}
      <group {...lampTip}>
        {([['cv', AT.cv[0]], ['cc', AT.cc[0]]] as const).map(([m, x]) => <mesh key={m} position={[x, F + 77, D / 2 + 1]} material={mats[m]}><sphereGeometry args={[2.4, 16, 10]} /></mesh>)}
      </group>
      <Post x={POST.plus[0]} y={POST.plus[1]} m={M.red} socket={`${id}+`} name={`${place.short} + (red post)`} info="Positive output. The banana plug goes in from the front." />
      <Post x={POST.minus[0]} y={POST.minus[1]} m={M.black} socket={`${id}-`} name={`${place.short} − (black post)`} info="Negative output." />
    </group>
  );
}
