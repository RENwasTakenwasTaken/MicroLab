// The digital trainer in 3D: a pine tray with the pin-configuration chart inside its open lid, the
// green board with its sockets, twelve logic switches and LEDs, the astable and monostable clocks,
// six ZIF sockets that take ICs from the rack, the VCC / GND sockets, the voltmeter, twelve output
// LEDs and two seven-segment displays. Everything the board shows comes from the logic engine.

import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { Dip } from '../../three/parts.tsx';
import { useHover } from '../../three/interactive.tsx';
import { StaticBatch } from '../../three/perf.tsx';
import { busy } from '../../pce/parts3d.tsx';
import { woodTexture } from '../../pce/sigma3d.tsx';
import { kitPowered, usePce } from '../../pce/store.ts';
import { KIT_POS } from '../../pce/world.ts';
import { IC } from './ics.ts';
import { BOX, LED_X, LED_Y, LEVEL, LEVER, PANEL, PARTS, SOCKS, SW_X, SW_Y, ZIFS, ZIF_IDS, type SockDef, type ZifId } from './layout.ts';
import { Rack } from './Rack.tsx';
import { levelAt, pinInfo, shown } from './signals.ts';
import { useDt } from './state.ts';
import { boardTexture, lidTexture, meterTexture } from './textures.ts';

const std = (color: string, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, ...o });
const M = {
  steel: std('#c9cdd2', { metalness: 0.6, roughness: 0.3 }),
  hole: new THREE.MeshBasicMaterial({ color: '#141516' }),
  black: std('#17181a', { roughness: 0.45 }),
  red: std('#d2362b', { roughness: 0.4 }),
  white: std('#ecebe6'),
  teal: std('#3fa6a0', { roughness: 0.55 }),
  tealDark: std('#2b7f7a', { roughness: 0.6 }),
  beige: std('#c9a66b', { roughness: 0.6 }),
  orange: std('#d98a3a'),
  grey: std('#8d9094', { roughness: 0.6 }),
  face: std('#2a2b2e', { roughness: 0.55 }),
  dark: std('#101112', { roughness: 0.9 }),
};
const OPEN = (100 * Math.PI) / 180;

/** Board mm -> the kit's own frame (origin: centre of the tray on the desk). */
const at = (x: number, y: number, h = 0): [number, number, number] => [x - PANEL.w / 2, LEVEL.panel + h, y - PANEL.h / 2];

// ------------------------------------------------------------ small parts
/** A red LED whose brightness comes from the board's state. */
function Lamp({ x, y, get, name, info }: { x: number; y: number; get: () => number; name: string; info: string }) {
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#8f1d16', emissive: '#ff2314', emissiveIntensity: 0, roughness: 0.3 }), []);
  const hover = useHover({ name, info, live: () => (!kitPowered() ? 'trainer off' : get() > 0.95 ? 'lit' : get() > 0.05 ? 'flickering (too fast to follow)' : 'dark') });
  useFrame(() => { const v = get(); mat.emissiveIntensity = 2.6 * v; mat.color.set(v > 0.05 ? '#ff5142' : '#8f1d16'); });
  return (
    <group position={at(x, y)} {...hover}>
      <mesh position={[0, 2.4, 0]} material={mat}><cylinderGeometry args={[1.6, 1.7, 4.8, 14]} /></mesh>
      <mesh position={[0, 4.8, 0]} material={mat}><sphereGeometry args={[1.6, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
    </group>
  );
}

/** A toggle switch on a knob of the bench (0 / 1): the lever leans towards its LED for 1. */
function Toggle({ id, x, y, name, info, live }: { id: string; x: number; y: number; name: string; info: string; live: () => string }) {
  const on = usePce((s) => (s.knobs[id] ?? 0) > 0.5);
  const hover = useHover({ name, info: `${info}\nClick to flip.`, live });
  return (
    <group position={at(x, y)} {...hover} onClick={(e) => { if (busy() || e.delta > 6) return; e.stopPropagation(); usePce.getState().setKnob(id, on ? 0 : 1); }}>
      <mesh position={[0, 1.5, 0]} material={M.steel}><cylinderGeometry args={[3.2, 3.2, 3, 6]} /></mesh>
      <group position={[0, 3, 0]} rotation={[0, 0, on ? -0.42 : 0.42]}>
        <mesh position={[0, 4.2, 0]} castShadow material={M.steel}><cylinderGeometry args={[0.9, 1.3, 8.4, 12]} /></mesh>
      </group>
      <mesh visible={false} position={[0, 6, 0]}><cylinderGeometry args={[5.4, 5.4, 14, 8]} /></mesh>
    </group>
  );
}

function Socket({ s }: { s: SockDef }) {
  const zif = /^u\d\.p\d+$/.test(s.id) ? ([s.id.slice(0, 2), +s.id.slice(4)] as [ZifId, number]) : null;
  const what = s.kind === 'vcc' ? 'Supply socket: +5 V. All six VCC sockets are joined inside the board.'
    : s.kind === 'gnd' ? 'Ground socket. All six GND sockets are joined inside the board.'
    : s.kind === 'vm' ? 'Input of the digital voltmeter. Left open, this side counts as 0 V.'
    : zif ? 'Breakout of the ZIF socket pin beside it.' : s.id.startsWith('led.') ? 'Input of the LED driver (ULN2003): a HIGH here lights the LED. Left open, the LED stays dark.'
    : s.id.startsWith('seg.') ? 'BCD input of the display\'s 7447 decoder. Left open it reads 1, so a display with nothing wired stays blank (1111).'
    : s.id.startsWith('sw.') ? 'Output of the logic switch: 5 V for 1, 0 V for 0.' : s.id === 'clk.out' ? 'Square wave from the 555: 1 Hz or 1 kHz, by the toggle below it.'
    : 'One pulse for each press of the red button: this output goes HIGH for the pulse on the upper socket and LOW for the pulse on the lower one.';
  const hover = useHover({
    name: s.label, info: `${what}\nA 2 mm patch cord goes in; up to three plugs stack.`,
    live: () => {
      const on = Object.values(usePce.getState().plugs).filter((q) => q.attachedTo === s.id).map((q) => q.label);
      const lv = !kitPowered() ? 'trainer off' : (() => { const l = levelAt(s.id); return l === null ? 'open (nothing drives it)' : l ? 'HIGH' : 'LOW'; })();
      return `${zif ? `${pinInfo(zif[0], zif[1])}\n` : ''}${lv}${on.length ? ` · in it: ${on.join(', ')}` : ''}`;
    },
  });
  return <mesh position={at(s.x, s.y, 3)} visible={false} {...hover}><cylinderGeometry args={[4.4, 4.4, 9, 8]} /></mesh>;
}

/** The sockets' bodies: a silver barrel with a dark bore, and a coloured collar for the supply and voltmeter sockets. */
function SocketBody({ s }: { s: SockDef }) {
  const h = LEVEL.sock - LEVEL.panel, collar = s.kind === 'vcc' ? M.red : s.kind === 'gnd' ? M.black : s.kind === 'vm' ? M.white : null;
  return (
    <group position={at(s.x, s.y)}>
      {collar && <mesh position={[0, (h - 0.6) / 2, 0]} castShadow material={collar}><cylinderGeometry args={[4.6, 5, h - 0.6, 20]} /></mesh>}
      <mesh position={[0, h / 2, 0]} castShadow material={M.steel}><cylinderGeometry args={[2.5, 2.7, h, 16]} /></mesh>
      <mesh position={[0, h + 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]} material={M.hole}><circleGeometry args={[1.25, 12]} /></mesh>
    </group>
  );
}

// ------------------------------------------------------------ ZIF sockets and ICs
function Zif({ z }: { z: ZifId }) {
  const type = useDt((s) => s.ics[z]);
  const d = type ? IC[type] : null, g = ZIFS[z];
  const hover = useHover({
    name: `${z.toUpperCase()} · ZIF socket (16 pin)`,
    info: 'Zero-insertion-force socket: pin 1 is at the lever end, on the left. Lever up opens the contacts, so an IC drops in or lifts out; lever down clamps its pins. A 14-pin IC sits at the lever end, so socket pins 8 and 9 stay empty. The sockets either side bring out its pins: 1 to 8 down the left, 16 to 9 down the right.',
    live: () => {
      const s = useDt.getState(), up = s.open[z];
      if (s.ics[z]) return `holds IC ${s.ics[z]} (${IC[s.ics[z]!].name}) · ${up ? 'lever up: not clamped yet · click the IC to take it out' : 'locked · pull the lever up to release it'}`;
      return `empty · lever ${up ? 'up' : 'down'} · ${!up ? 'pull the lever up to open it' : s.hand ? `click to put IC ${s.hand} in` : 'take an IC from the rack'}`;
    },
  });
  const click = () => { const s = useDt.getState(); if (s.hand) s.place(z); else if (s.ics[z]) s.lift(z); else usePce.getState().notify('The socket is empty: take an IC from the rack on the right first', 'info'); };
  return (
    <>
      <group position={at(g.x, g.y)} {...hover} onClick={(e) => { if (busy() || e.delta > 6) return; e.stopPropagation(); click(); }}>
        <mesh position={[0, 4, 0]} castShadow material={M.teal}><boxGeometry args={[15.5, 8, 33]} /></mesh>
        {[-3.81, 3.81].map((x) => <mesh key={x} position={[x, 8.05, 1]} rotation={[-Math.PI / 2, 0, 0]} material={M.tealDark}><planeGeometry args={[3.2, 22]} /></mesh>)}
        {d && <group position={[0, 7.4, -9 + (d.pins * 1.27) / 2]} rotation={[0, -Math.PI / 2, 0]}><Dip pins={d.pins} label={d.id} /></group>}
      </group>
      <Lever z={z} />
    </>
  );
}

/** Lever angles about its pivot (rad): lying beyond the pin-1 end when locked, standing up when open. */
const LEVER_DOWN = -(Math.PI / 2 - 0.1), LEVER_UP = -0.12;
/** The ZIF socket's lever: a steel arm with a teal knob, hinged at the pin-1 end. Up opens the contacts, down clamps the IC. */
function Lever({ z }: { z: ZifId }) {
  const g = ZIFS[z];
  const open = useDt((s) => s.open[z]);
  const arm = useRef<THREE.Group>(null), set = useRef(false);
  useFrame((_, dt) => {
    const a = arm.current, to = open ? LEVER_UP : LEVER_DOWN;
    if (!a) return;
    if (!set.current) { a.rotation.x = to; set.current = true; } else a.rotation.x += (to - a.rotation.x) * Math.min(1, dt * 16);
  });
  const hover = useHover({
    name: `${z.toUpperCase()} · socket lever`,
    info: 'Pull it up to open the socket: an IC then drops in or lifts out with no force. Push it down to clamp the pins; only then does the IC make contact.\nClick to move it.',
    live: () => { const s = useDt.getState(); return s.open[z] ? `up (open)${s.ics[z] ? ` · IC ${s.ics[z]} is loose: push the lever down to lock it` : ''}` : `down (${s.ics[z] ? `IC ${s.ics[z]} locked` : 'closed, empty'})`; },
  });
  return (
    <group position={at(g.x + LEVER[0], g.y + LEVER[1], 6.4)} {...hover} onClick={(e) => { if (busy() || e.delta > 6) return; e.stopPropagation(); useDt.getState().lever(z); }}>
      <mesh rotation={[0, 0, Math.PI / 2]} material={M.steel}><cylinderGeometry args={[1.2, 1.2, 2.6, 12]} /></mesh>
      <group ref={arm}>
        <mesh position={[0, 6.2, 0]} castShadow material={M.steel}><cylinderGeometry args={[0.6, 0.6, 12.4, 10]} /></mesh>
        <mesh position={[0, 13.4, 0]} castShadow material={M.teal}><sphereGeometry args={[2, 14, 10]} /></mesh>
      </group>
      <mesh visible={false} position={[0, 6, -6.5]}><boxGeometry args={[8, 19, 20]} /></mesh>
    </group>
  );
}

/** The IC in the student's hand follows the pointer above the board. */
function HeldIc() {
  const type = useDt((s) => s.hand);
  const ref = useRef<THREE.Group>(null);
  const { camera, pointer, raycaster } = useThree();
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), -(KIT_POS[1] + LEVEL.rim + 26)), []);
  const hit = useMemo(() => new THREE.Vector3(), []);
  useEffect(() => {
    // the IC in the hand must not take the click meant for the socket under it
    ref.current?.traverse((o) => { (o as THREE.Mesh).raycast = () => {}; });
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') useDt.getState().putBack(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [type]);
  useFrame(() => {
    if (!ref.current || !type) return;
    raycaster.setFromCamera(pointer, camera);
    if (raycaster.ray.intersectPlane(plane, hit)) ref.current.position.lerp(new THREE.Vector3(hit.x - KIT_POS[0], hit.y - KIT_POS[1], hit.z - KIT_POS[2]), 0.5);
  });
  if (!type) return null;
  return (
    <group ref={ref} position={[PANEL.w / 2 + 60, LEVEL.rim + 26, -40]} rotation={[0, -Math.PI / 2, 0]}>
      <Dip pins={IC[type].pins} label={type} />
      <mesh position={[0, 2, 0]}><sphereGeometry args={[13, 14, 10]} /><meshBasicMaterial color="#4c9df3" transparent opacity={0.18} depthWrite={false} /></mesh>
    </group>
  );
}

// ------------------------------------------------------------ voltmeter, power, displays, buttons
function Meter() {
  const m = PARTS.meter;
  const { tex, draw } = useMemo(() => meterTexture(), []);
  const last = useRef<string | null>('?');
  useEffect(() => () => tex.dispose(), [tex]);
  useFrame(() => {
    const v = shown().volts, t = v === null ? null : (Math.abs(v) < 0.005 ? 0 : v).toFixed(2);
    if (t !== last.current) { last.current = t; draw(t); }
  });
  const hover = useHover({
    name: 'Digital voltmeter', info: 'Reads the voltage between its two white sockets (+ on the left). TTL levels: a HIGH output is about 3.4 V, a LOW about 0.2 V; a switch or VCC gives 5 V.',
    live: () => { const v = shown().volts; return v === null ? 'trainer off' : `${v.toFixed(2)} V`; },
  });
  return (
    <group position={at(m.x, m.y)} {...hover}>
      <mesh position={[0, 3, 0]} castShadow material={M.black}><boxGeometry args={[m.w, 6, m.h]} /></mesh>
      <mesh position={[0, 6.05, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[m.w - 3, m.h - 3]} /><meshBasicMaterial map={tex} /></mesh>
    </group>
  );
}

function Rocker() {
  const on = usePce((s) => s.powerSw);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#7d1712', emissive: '#ff2a1a', emissiveIntensity: 0, roughness: 0.35 }), []);
  useFrame(() => { const lit = kitPowered(); mat.emissiveIntensity = lit ? 1.1 : 0; mat.color.set(lit ? '#e0352a' : '#7d1712'); });
  const hover = useHover({ name: 'POWER rocker switch', info: 'Switches the trainer on. It lights when the trainer has power: mains plug in the wall socket and this switch ON.\nClick to switch.', live: () => (kitPowered() ? 'ON' : on ? 'ON, but no mains' : 'off') });
  return (
    <group position={at(PARTS.rocker[0], PARTS.rocker[1])} {...hover} onClick={(e) => { if (busy() || e.delta > 6) return; e.stopPropagation(); usePce.getState().setPowerSw(!on); }}>
      <mesh position={[0, 3, 0]} castShadow material={M.black}><boxGeometry args={[15, 6, 20]} /></mesh>
      <mesh position={[0, 6.6, 0]} rotation={[on ? -0.2 : 0.2, 0, 0]} castShadow material={mat}><boxGeometry args={[11, 3, 15]} /></mesh>
    </group>
  );
}

const SEG: Record<string, [number, number, boolean]> = { a: [0, -6.4, true], g: [0, 0, true], d: [0, 6.4, true], f: [-3.3, -3.2, false], b: [3.3, -3.2, false], e: [-3.3, 3.2, false], c: [3.3, 3.2, false] };
function Display({ side }: { side: 'l' | 'r' }) {
  const p = PARTS.seg[side], { w, h } = PARTS.seg;
  const mats = useMemo(() => Object.fromEntries(Object.keys(SEG).map((k) => [k, new THREE.MeshStandardMaterial({ color: '#3b3d41', emissive: '#ff2314', emissiveIntensity: 0, roughness: 0.4 })])), []);
  useFrame(() => { const lit = shown().seg[side]; for (const k of Object.keys(SEG)) { const on = lit.includes(k); mats[k].emissiveIntensity = on ? 2.6 : 0; mats[k].color.set(on ? '#ff4a3a' : '#3b3d41'); } });
  const hover = useHover({
    name: `${side === 'l' ? 'Left' : 'Right'} seven-segment display`, info: 'Common-anode display driven by a 7447 decoder: it shows the BCD number on its sockets D C B A (A is the LSB). Open inputs read 1, so with nothing wired it is blank.',
    live: () => (kitPowered() ? (shown().seg[side] ? `segments ${shown().seg[side]}` : 'blank') : 'trainer off'),
  });
  return (
    <group position={at(p[0], p[1])} {...hover}>
      <mesh position={[0, 4, 0]} castShadow material={M.face}><boxGeometry args={[w, 8, h]} /></mesh>
      {Object.entries(SEG).map(([k, [x, z, flat]]) => <mesh key={k} position={[x, 8.06, z]} rotation={[-Math.PI / 2, 0, 0]} material={mats[k]}><planeGeometry args={flat ? [5, 1.3] : [1.3, 5]} /></mesh>)}
    </group>
  );
}

function MonoButton() {
  const cap = useRef<THREE.Group>(null);
  const hover = useHover({ name: 'Monostable push button', info: 'Each press fires the 555 once: a single clean pulse of about half a second on the two sockets beside it, HIGH-going on the upper one and LOW-going on the lower one. Use it as a manual clock.\nClick to press.' });
  const press = () => { if (cap.current) { cap.current.position.y = -1.2; setTimeout(() => { if (cap.current) cap.current.position.y = 0; }, 160); } useDt.getState().fire(); };
  return (
    <group position={at(PARTS.mono.button[0], PARTS.mono.button[1])} {...hover} onClick={(e) => { if (busy() || e.delta > 6) return; e.stopPropagation(); press(); }}>
      <mesh position={[0, 1.6, 0]} material={M.black}><boxGeometry args={[7, 3.2, 7]} /></mesh>
      <group ref={cap}><mesh position={[0, 5, 0]} castShadow material={M.red}><cylinderGeometry args={[2.6, 2.6, 4, 16]} /></mesh></group>
      <mesh visible={false} position={[0, 5, 0]}><cylinderGeometry args={[6, 6, 12, 8]} /></mesh>
    </group>
  );
}

// ------------------------------------------------------------ the kit
const swName = (n: number) => `Logic switch ${n}${n === 11 ? ' (MSB)' : n === 0 ? ' (LSB)' : ''}`;

export function TrainerKit() {
  const board = useMemo(() => boardTexture(), []);
  const chart = useMemo(() => lidTexture(), []);
  const [wood, grain] = useMemo(() => { const t = woodTexture('#e6cf9f', '150, 110, 60'); return [new THREE.MeshStandardMaterial({ color: '#ecd9ae', roughness: 0.75, map: t }), t] as const; }, []);
  useEffect(() => () => { board.dispose(); chart.dispose(); grain.dispose(); wood.dispose(); }, [board, chart, grain, wood]);
  const { w, d, wall, lid } = BOX, rim = LEVEL.rim;
  const hover = useHover({ name: 'Digital trainer board (PICT E&TC)', info: 'A pine tray with the board in it and the pin-configuration chart inside the lid. Take ICs from the rack on the right, put them in the ZIF sockets and wire them with the patch cords.' });
  const chartHover = useHover({ name: 'Pin configuration chart', info: 'The pin diagram of every IC in the rack. Zoom in to read it; the same names appear when you point at a socket beside an IC.' });
  return (
    <>
      <group position={KIT_POS}>
        <StaticBatch>
          <group {...hover}>
            <mesh position={[0, (LEVEL.panel - 2) / 2, 0]} castShadow receiveShadow material={wood}><boxGeometry args={[w, LEVEL.panel - 2, d]} /></mesh>
            {[-1, 1].map((s) => <mesh key={`x${s}`} position={[(s * (w - wall)) / 2, rim / 2, 0]} castShadow material={wood}><boxGeometry args={[wall, rim, d]} /></mesh>)}
            {[-1, 1].map((s) => <mesh key={`z${s}`} position={[0, rim / 2, (s * (d - wall)) / 2]} castShadow material={wood}><boxGeometry args={[w - 2 * wall, rim, wall]} /></mesh>)}
            {/* lid, hinged along the back edge and standing open */}
            <group position={[0, rim, -d / 2]} rotation={[-OPEN, 0, 0]}>
              <mesh position={[0, lid - 3, d / 2]} castShadow material={wood}><boxGeometry args={[w, 6, d]} /></mesh>
              {[-1, 1].map((s) => <mesh key={`lx${s}`} position={[(s * (w - wall)) / 2, lid / 2, d / 2]} castShadow material={wood}><boxGeometry args={[wall, lid, d]} /></mesh>)}
              {[0, 1].map((s) => <mesh key={`lz${s}`} position={[0, lid / 2, s ? d - wall / 2 : wall / 2]} castShadow material={wood}><boxGeometry args={[w - 2 * wall, lid, wall]} /></mesh>)}
            </group>
          </group>
          {SOCKS.map((s) => <SocketBody key={s.id} s={s} />)}
          {[PARTS.clk.chip, PARTS.mono.chip].map((p, i) => <group key={i} position={at(p[0], p[1])}><Dip pins={8} label="555" /></group>)}
          {PARTS.uln.map((p, i) => <group key={i} position={at(p[0], p[1])} rotation={[0, Math.PI / 2, 0]}><Dip pins={16} label="ULN2003" /></group>)}
          {PARTS.bcd.map((p, i) => <group key={i} position={at(p[0], p[1])}><Dip pins={16} label="7447" /></group>)}
          {/* current-limiting resistors beside the LEDs and under the displays */}
          {SW_Y.map((y, n) => <mesh key={`rs${n}`} position={at(SW_X.led + 2, y + 7.2, 1.2)} rotation={[0, 0, Math.PI / 2]} material={M.beige}><capsuleGeometry args={[0.9, 3.6, 4, 8]} /></mesh>)}
          {LED_Y.map((y, n) => <mesh key={`rl${n}`} position={at(LED_X - 5, y + 4.6, 1.2)} rotation={[0, 0, Math.PI / 2]} material={M.beige}><capsuleGeometry args={[0.9, 3.6, 4, 8]} /></mesh>)}
          {[0, 1].flatMap((k) => Array.from({ length: 7 }, (_, i) => <mesh key={`rd${k}${i}`} position={at((k ? 1355 : 1213) / (1520 / PANEL.w) + i * 3.4, 928 / (1520 / PANEL.w), 1.2)} rotation={[Math.PI / 2, 0, 0]} material={M.beige}><capsuleGeometry args={[0.9, 3.6, 4, 8]} /></mesh>))}
          {[[128, 973], [72, 1070], [62, 857]].map(([x, y], i) => <mesh key={`e${i}`} position={at(x / (1520 / PANEL.w), y / (1520 / PANEL.w), 3)} castShadow material={M.orange}><cylinderGeometry args={[2.4, 2.4, 6, 14]} /></mesh>)}
          {[[6, 6], [PANEL.w - 6, 6], [6, PANEL.h - 6], [PANEL.w - 6, PANEL.h - 6], [PANEL.w / 2, 5], [PANEL.w / 2, PANEL.h - 5]].map(([x, y], i) => <mesh key={`s${i}`} position={at(x, y, 0.6)} material={M.steel}><cylinderGeometry args={[2, 2, 1.2, 12]} /></mesh>)}
          <mesh position={[w / 2 + 1, 44, PARTS.cord[1] - PANEL.h / 2]} rotation={[0, 0, Math.PI / 2]} material={M.black}><cylinderGeometry args={[4.2, 4.2, 6, 14]} /></mesh>
        </StaticBatch>
        <mesh position={[0, LEVEL.panel, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[PANEL.w, PANEL.h]} /><meshStandardMaterial map={board} roughness={0.75} /></mesh>
        <group position={[0, rim, -d / 2]} rotation={[-OPEN, 0, 0]}>
          <mesh position={[0, lid - 6.2, d / 2]} rotation={[Math.PI / 2, 0, 0]} {...chartHover}><planeGeometry args={[w - 2 * wall - 6, d - 2 * wall - 6]} /><meshStandardMaterial map={chart} roughness={0.85} /></mesh>
        </group>
        {SOCKS.map((s) => <Socket key={s.id} s={s} />)}
        {SW_Y.map((y, n) => (
          <group key={n}>
            <Toggle id={`sw${n}`} x={SW_X.toggle} y={y} name={swName(n)} info="Sets the level on the socket beside it: lever towards the LED for 1 (5 V), away for 0." live={() => `${usePce.getState().knobs[`sw${n}`] > 0.5 ? 1 : 0}`} />
            <Lamp x={SW_X.led} y={y} get={() => shown().swLed[n]} name={`LED of switch ${n}`} info="Lit while the switch gives a 1." />
          </group>
        ))}
        {LED_Y.map((y, n) => <Lamp key={n} x={LED_X} y={y} get={() => shown().led[n]} name={`Output LED L${n}`} info="Lights when its input socket is driven HIGH. An input left open keeps it dark." />)}
        <Toggle id="clk1k" x={PARTS.clk.toggle[0]} y={PARTS.clk.toggle[1]} name="Astable clock: 1 Hz / 1 kHz" info="Chooses the frequency of the 555 astable: 1 Hz (slow enough to watch) with the lever to the left, 1 kHz to the right." live={() => (usePce.getState().knobs.clk1k > 0.5 ? '1 kHz' : '1 Hz')} />
        <Lamp x={PARTS.clk.led[0]} y={PARTS.clk.led[1]} get={() => shown().clkLed} name="Astable clock LED" info="Follows the clock output: it blinks at 1 Hz and looks half lit at 1 kHz." />
        <Lamp x={PARTS.mono.led[0]} y={PARTS.mono.led[1]} get={() => shown().monoLed} name="Monostable LED" info="Lit for the length of each pulse." />
        <MonoButton />
        {ZIF_IDS.map((z) => <Zif key={z} z={z} />)}
        <Meter />
        <Rocker />
        <Display side="l" />
        <Display side="r" />
        <HeldIc />
      </group>
      <Rack />
    </>
  );
}
