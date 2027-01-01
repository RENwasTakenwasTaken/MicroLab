// The PCE laboratory in 3D: the trainer kit on the bench with the oscilloscope beside it, probes
// and patch cords, camera views, the setup guide (each step read from the real state of the bench)
// and tooltips. Bench, wall, camera keys and tooltips are shared with the EP lab.

import { Suspense, memo, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Canvas, useThree, type ThreeEvent } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { audio } from '../app/audio.ts';
import { useBench } from '../app/bench.ts';
import { useLab } from '../app/store.ts';
import { GpuNotice, HoverTip, KeyboardNav, gpuInfo, isTyping, navInterrupt, navMotion, pointer, type Controls } from '../lab3d/LabView.tsx';
import { WallBoard } from '../lab3d/Mains.tsx';
import { Room } from '../lab3d/Room.tsx';
import { DESK_Y } from '../lab3d/world.ts';
import { BoardCtx, type HoverInfo } from '../three/interactive.tsx';
import { PerfRenderer, StaticBatch } from '../three/perf.tsx';
import { Icon } from '../ui/icons.tsx';
import { AmKit } from './AmKit.tsx';
import { LEVEL, panelToWorld } from './am/layout.ts';
import { useAmSetup } from './am/setup.tsx';
import { Dmm } from './Dmm.tsx';
import { FmKit } from './fm/FmKit.tsx';
import { panelToWorld as fmPanelToWorld } from './fm/layout.ts';
import { useFmSetup } from './fm/setup.tsx';
import { SetupPanel } from './Guide.tsx';
import { PamKit } from './pam/PamKit.tsx';
import { panelToWorld as pamPanelToWorld } from './pam/layout.ts';
import { usePamSetup } from './pam/setup.tsx';
import { LcKit } from './lc/LcKit.tsx';
import { panelToWorld as lcPanelToWorld } from './lc/layout.ts';
import { useLcSetup } from './lc/setup.tsx';
import { MfKit } from './mf/MfKit.tsx';
import { panelToWorld as mfPanelToWorld } from './mf/layout.ts';
import { useMfSetup } from './mf/setup.tsx';
import { FskKit } from './fsk/FskKit.tsx';
import { panelToWorld as fskPanelToWorld } from './fsk/layout.ts';
import { useFskSetup } from './fsk/setup.tsx';
import { DsssKit } from './dsss/DsssKit.tsx';
import { panelToWorld as dsssPanelToWorld } from './dsss/layout.ts';
import { useDsssSetup } from './dsss/setup.tsx';
import { PcmKit } from './pcm/PcmKit.tsx';
import { panelToWorld as pcmPanelToWorld } from './pcm/layout.ts';
import { usePcmSetup } from './pcm/setup.tsx';
import { TrainerKit } from '../dcd/trainer/TrainerKit.tsx';
import { panelToWorld as dtPanelToWorld } from '../dcd/trainer/layout.ts';
import { RACK, drawerWorld } from '../dcd/trainer/Rack.tsx';
import { useBcdAdderSetup, useDecoderSetup, useMuxSetup, useTrainerSetup } from '../dcd/trainer/setup.tsx';
import { useCounterSetup, useJkSetup, useShiftSetup } from '../dcd/trainer/setupSeq.tsx';
import { useDt } from '../dcd/trainer/state.ts';
import { METER_IDS, psuPoint, type PegeSetup } from '../pege/bench.ts';
import { PegeRoom } from '../pege/PegeRoom.tsx';
import { ScrKit } from '../pege/scr/ScrKit.tsx';
import { panelToWorld as scrPanelToWorld } from '../pege/scr/layout.ts';
import { SCR_SETUP } from '../pege/scr/bench.ts';
import { useScrSetup } from '../pege/scr/setup.tsx';
import { MosfetKit } from '../pege/mosfet/MosfetKit.tsx';
import { MOSFET_SETUP } from '../pege/mosfet/bench.ts';
import { panelToWorld as mosfetPanelToWorld } from '../pege/mosfet/layout.ts';
import { useMosfetSetup } from '../pege/mosfet/setup.tsx';
import { BenchCords, CarryController, SocketTargets, carryPos, putDown } from './Cords.tsx';
import { scopeLive } from './scope/menus.ts';
import { Tds1002 } from './scope/Tds1002.tsx';
import { BENCH, usePce, type PceView } from './store.ts';
import { FILM, FilmStage, useFilmBare } from '../three/film.tsx';
import { DMM, KIT_POS, SCOPE, WALL_POS, scopePoint } from './world.ts';
import '../three/board.css';
import '../lab3d/lab.css';
import './pce.css';

/** Where the supplies and meters of a Power Electronics kit stand. */
const PEGE: Partial<Record<keyof typeof BENCH, PegeSetup>> = { scr: SCR_SETUP, mosfet: MOSFET_SETUP };

// ------------------------------------------------------------ camera
function poseFor(view: PceView) {
  const pege = PEGE[usePce.getState().kit] ?? SCR_SETUP;
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const [kx, , kz] = KIT_POS;
  switch (view) {
    case 'kit': return { pos: v(kx + 60, 470, kz + 360), target: v(kx + 46, DESK_Y + LEVEL.panel, kz + 4) };
    case 'top': return { pos: v(kx + 48, 640, kz + 1), target: v(kx + 48, DESK_Y + LEVEL.panel, kz) };
    case 'scope': {
      const c = scopePoint(46, 0, 0), n = [Math.sin(SCOPE.rotY), 0, Math.cos(SCOPE.rotY)];
      return { pos: v(c[0] + n[0] * 520, c[1] + 50, c[2] + n[2] * 520), target: v(c[0], c[1], c[2]) };
    }
    case 'dmm': return { pos: v(DMM.pos[0] + 30, 330, DMM.pos[2] + 190), target: v(DMM.pos[0], 20, DMM.pos[2]) };
    case 'rack': return { pos: v(RACK.pos[0] + Math.sin(RACK.rotY) * 640, 250, RACK.pos[2] + Math.cos(RACK.rotY) * 640), target: v(RACK.pos[0], RACK.pos[1] + RACK.h / 2, RACK.pos[2]) };
    case 'vin': case 'vg': {
      // a supply standing on this one is shown with it, from further back
      const p = pege.psus.find((q) => q.id === view)!, stack = pege.psus.some((q) => q !== p && q.pos[0] === p.pos[0]);
      const c = psuPoint(p, 0, stack ? 178 : 90), n = [Math.sin(p.rotY), Math.cos(p.rotY)], far = stack ? 800 : 460;
      return { pos: v(c[0] + n[0] * far, c[1] + 70, c[2] + n[1] * far), target: v(c[0], c[1], c[2]) };
    }
    case 'meters': {
      // over the middle of the three, a little to the right of it: the guide covers the right edge
      const xs = METER_IDS.map((id) => pege.meters[id].pos[0]), x = (Math.min(...xs) + Math.max(...xs)) / 2 + 48;
      return { pos: v(x, 900, 390), target: v(x, 20, 48) };
    }
    // both switchboards, looking down over the supplies; the guide covers the right edge
    case 'mains': return { pos: v(235, 1480, 1420), target: v(235, 40, -290) };
    // a Power Electronics bench reaches from the left supply to the right one, clear of the guide on the right
    default: return BENCH[usePce.getState().kit].supplies ? { pos: v(110, 760, 1330), target: v(110, 70, -50) } :
      // the trainer's bench: cords on the left of the kit, the rack on its right
      BENCH[usePce.getState().kit].noScope ? { pos: v(-40, 640, 1150), target: v(-60, 80, -60) } : { pos: v(170, 640, 1150), target: v(150, 80, -60) };
  }
}

/** Animates the camera to the chosen view; the movement keys take over at once. */
function CameraRig() {
  const { camera, controls } = useThree();
  const view = usePce((s) => s.view);
  const nonce = usePce((s) => s.viewNonce);
  useEffect(() => {
    const ctl = controls as unknown as Controls;
    const to = poseFor(view);
    const from = camera.position.clone(), fromT = ctl?.target.clone() ?? new THREE.Vector3();
    navMotion.vel.set(0, 0, 0); navMotion.yaw = navMotion.pitch = 0;
    let raf = 0;
    const t0 = performance.now();
    const anim = () => {
      if (navInterrupt.at > t0) return;
      const k = Math.min(1, (performance.now() - t0) / 850);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      camera.position.lerpVectors(from, to.pos, e);
      if (ctl) { ctl.target.lerpVectors(fromT, to.target, e); ctl.update(); } else camera.lookAt(to.target);
      if (k < 1) raf = requestAnimationFrame(anim);
    };
    anim();
    return () => cancelAnimationFrame(raf);
  }, [view, nonce, camera, controls]);
  return null;
}

/** Dev-only: lets the UI tests click real 3D objects by projecting world points. */
function DevProbe() {
  const { camera, size, gl, controls } = useThree();
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    (window as unknown as { __pce3d: unknown }).__pce3d = {
      /** world position of a panel point (mm, height above the panel) and of a point on the scope's face */
      panel: panelToWorld, fmPanel: fmPanelToWorld, pamPanel: pamPanelToWorld, lcPanel: lcPanelToWorld, mfPanel: mfPanelToWorld, fskPanel: fskPanelToWorld, dsssPanel: dsssPanelToWorld, pcmPanel: pcmPanelToWorld, dtPanel: dtPanelToWorld, scrPanel: scrPanelToWorld, mosfetPanel: mosfetPanelToWorld, psuPoint, rackDrawer: drawerWorld, scope: scopePoint,
      project(p: [number, number, number]) {
        const v = new THREE.Vector3(...p).project(camera);
        const r = gl.domElement.getBoundingClientRect();
        return { x: r.left + ((v.x + 1) / 2) * size.width, y: r.top + ((1 - v.y) / 2) * size.height };
      },
      look(pos: [number, number, number], target: [number, number, number]) {
        const ctl = controls as unknown as Controls;
        camera.position.set(...pos);
        if (ctl) { ctl.target.set(...target); ctl.update(); } else camera.lookAt(...target);
      },
    };
  }, [camera, size, gl, controls]);
  return null;
}

function onSceneClick(e: ThreeEvent<MouseEvent>) {
  // an IC in the hand that is let go anywhere but in a ZIF socket goes back to its drawer
  // (the sockets, their levers and the board's controls take their own clicks before this)
  if (useDt.getState().hand && e.delta <= 6) { e.stopPropagation(); useDt.getState().putBack(); return; }
  const st = usePce.getState();
  if (!st.carrying || e.delta > 6) return;
  e.stopPropagation();
  if (st.snap) st.attach(st.carrying, st.snap);
  else putDown(e.point, e.face ? e.face.normal.clone().transformDirection(e.object.matrixWorld).y : 0, e.camera.position);
}

function CarryHint() {
  const label = usePce((s) => (s.carrying ? s.plugs[s.carrying]?.label : ''));
  useEffect(() => {
    const key = (e: KeyboardEvent) => { const st = usePce.getState(); if (e.key === 'Escape' && st.carrying) putDown(carryPos.clone().setY(DESK_Y), 1); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  if (!label) return null;
  return <div className="carry-hint">Carrying <b>{label}</b> — click a green pin to connect it · click anywhere else to put it down · Esc</div>;
}

function Toast() {
  const toast = usePce((s) => s.toast);
  const [, force] = useState(0);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => force((n) => n + 1), toast.ms + 100); return () => clearTimeout(t); }, [toast]);
  if (!toast || Date.now() - toast.at > toast.ms) return null;
  return <div className={`lab-toast ${toast.kind}`}>{toast.text}</div>;
}

const VIEWS: [PceView, string][] = [['lab', 'Lab'], ['kit', 'Kit'], ['top', 'Panel'], ['scope', 'Scope'], ['dmm', 'Meter'], ['rack', 'Rack'], ['vin', 'Vin supply'], ['vg', 'Vg supply'], ['meters', 'Meters'], ['mains', 'Switchboards']];
/** Which views a kit has: the meter only with the FM kit, the rack only with the digital trainer (which has no oscilloscope), supplies and meters with the Power Electronics kits. */
const viewName = (v: PceView, label: string, kit: keyof typeof BENCH) => { const p = PEGE[kit]?.psus.find((q) => q.id === v); return p ? p.view ?? `${p.short} supply` : label; };
const hasView = (v: PceView, kit: keyof typeof BENCH) => (v === 'dmm' ? kit === 'fm' : v === 'rack' ? kit === 'dt' : v === 'vin' || v === 'vg' || v === 'meters' || v === 'mains' ? !!BENCH[kit].supplies : v === 'scope' ? !BENCH[kit].noScope : true);

/** Each kit's setup guide is its own hook, so each gets its own component. */
function AmGuide() { return <SetupPanel data={useAmSetup()} />; }
function FmGuide() { return <SetupPanel data={useFmSetup()} />; }
function PamGuide() { return <SetupPanel data={usePamSetup()} />; }
function LcGuide() { return <SetupPanel data={useLcSetup()} />; }
function MfGuide() { return <SetupPanel data={useMfSetup()} />; }
function FskGuide() { return <SetupPanel data={useFskSetup()} />; }
function DsssGuide() { return <SetupPanel data={useDsssSetup()} />; }
function PcmGuide() { return <SetupPanel data={usePcmSetup()} />; }
function GatesGuide() { return <SetupPanel data={useTrainerSetup()} />; }
function MuxGuide() { return <SetupPanel data={useMuxSetup()} />; }
function DecoderGuide() { return <SetupPanel data={useDecoderSetup()} />; }
function BcdAdderGuide() { return <SetupPanel data={useBcdAdderSetup()} />; }
function JkGuide() { return <SetupPanel data={useJkSetup()} />; }
function CounterGuide() { return <SetupPanel data={useCounterSetup()} />; }
function ShiftGuide() { return <SetupPanel data={useShiftSetup()} />; }
function ScrGuide() { return <SetupPanel data={useScrSetup()} />; }
function MosfetGuide() { return <SetupPanel data={useMosfetSetup()} />; }
const TRAINER_GUIDES: Record<string, () => ReactNode> = { gates: GatesGuide, mux: MuxGuide, decoder: DecoderGuide, bcdadder: BcdAdderGuide, jk: JkGuide, counters: CounterGuide, shift: ShiftGuide };
/** The digital trainer serves several experiments, each with its own guide. */
function TrainerGuide() {
  const exp = usePce((s) => s.exp);
  const Guide = TRAINER_GUIDES[exp] ?? GatesGuide;
  return <Guide />;
}

/** The trainer for the experiment, and the instruments that go with it. */
function KitOnBench() {
  const kit = usePce((s) => s.kit);
  return kit === 'fm' ? <><FmKit /><Dmm /></> : kit === 'pam' ? <PamKit /> : kit === 'lc' ? <LcKit /> : kit === 'mf' ? <MfKit /> : kit === 'fsk' ? <FskKit /> : kit === 'dsss' ? <DsssKit /> : kit === 'pcm' ? <PcmKit /> : kit === 'dt' ? <TrainerKit /> : kit === 'scr' ? <ScrKit /> : kit === 'mosfet' ? <MosfetKit /> : <AmKit />;
}
/** The oscilloscope, on every bench that has one. */
function ScopeOnBench() {
  const kit = usePce((s) => s.kit);
  return BENCH[kit].noScope ? null : <Tds1002 />;
}
const CAMERA = { position: [170, 640, 1150] as [number, number, number], fov: 32, near: 2, far: 9000 };
const WALL_INFO = 'Switchboard on the wall behind the bench. Put the kit\'s mains plug in the socket, then switch the kit ON with its own toggle.';

/** The room with the wall socket for a kit's own mains plug; the Power Electronics lab has its own table with switchboards. */
function LabRoom() {
  const kit = usePce((s) => s.kit);
  return BENCH[kit].supplies ? <PegeRoom /> : <><StaticBatch><Room /></StaticBatch><WallBoard pos={WALL_POS} info={WALL_INFO} /></>;
}

/** Everything inside the Canvas: memoised and prop-less, so overlay re-renders never re-render the 3D parts. */
const Scene3D = memo(function Scene3D() {
  return (
    <>
      <color attach="background" args={[FILM ? '#000000' : '#cdbfb1']} />
      <hemisphereLight args={['#fff6ec', '#6b5a4a', 0.9]} />
      <directionalLight position={[300, 1400, 700]} intensity={1.7} castShadow
        shadow-mapSize={[2048, 2048]} shadow-camera-left={-1100} shadow-camera-right={1100} shadow-camera-top={700} shadow-camera-bottom={-700} shadow-camera-far={4000} shadow-bias={-0.0003} />
      <directionalLight position={[-900, 600, 400]} intensity={0.45} />
      <pointLight position={[0, 900, 300]} intensity={2.4e5} distance={3000} decay={2} color="#fff4e6" />
      <Suspense fallback={null}>
        <group onClick={onSceneClick}>
          {FILM ? <FilmStage /> : <LabRoom />}
          <KitOnBench />
          <ScopeOnBench />
          <BenchCords />
          <SocketTargets />
        </group>
      </Suspense>
      <CarryController />
      <OrbitControls makeDefault enableDamping dampingFactor={0.12} minDistance={30} maxDistance={2600} maxPolarAngle={Math.PI * 0.47} target={[150, 80, -60]} />
      <CameraRig />
      <KeyboardNav />
      <PerfRenderer />
      <DevProbe />
    </>
  );
});

export function PceLab() {
  const kit = usePce((s) => s.kit);
  const [hover, setHover] = useState<HoverInfo | null>(null);
  const [viewsOpen, setViewsOpen] = useState(false);
  const view = usePce((s) => s.view);
  const perf = useLab((s) => s.perfMode);
  const bare = useFilmBare();
  const wrap = useRef<HTMLDivElement>(null);
  const gpu = gpuInfo();
  const hoverCtx = useMemo(() => ({ hover: setHover }), []);
  const gl = useMemo(() => ({ antialias: FILM || !gpu.software, powerPreference: 'high-performance' as const, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.0 }), [gpu.software]);
  const dpr = useMemo<number | [number, number]>(() => (FILM ? window.devicePixelRatio : gpu.software || perf ? 1 : [1, 2]), [gpu.software, perf]);
  // the shared movement keys stand aside only for the EP lab's computer view, which this lab does not have
  useEffect(() => { useBench.setState({ view: 'lab' }); scopeLive.acq = null; }, []);
  return (
    <div className="board-view lab-view pce-lab" ref={wrap}
      onContextMenu={(e) => e.preventDefault()}
      onPointerMove={(e) => { const r = wrap.current!.getBoundingClientRect(); pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top; }}
      onPointerDown={() => { audio.unlock(); if (isTyping(document.activeElement)) (document.activeElement as HTMLElement).blur(); }}>
      <BoardCtx.Provider value={hoverCtx}>
        <Canvas shadows={FILM || (!gpu.software && !perf)} dpr={dpr} camera={CAMERA} gl={gl} onPointerMissed={() => useDt.getState().putBack()}>
          <Scene3D />
        </Canvas>
      </BoardCtx.Provider>
      {!bare && <>
      <div className="board-toolbar">
        <div className={`seg view-seg ${viewsOpen ? 'open' : ''}`}>
          <button className="seg-btn view-toggle" onClick={() => setViewsOpen(!viewsOpen)} aria-expanded={viewsOpen} title={viewsOpen ? 'Hide views' : 'Show all views'}>
            <Icon name="eye" size={13} /> View{!viewsOpen && <b>{viewName(view, VIEWS.find(([v]) => v === view)?.[1] ?? '', kit)}</b>}
            <Icon name={viewsOpen ? 'chevronLeft' : 'chevronRight'} size={12} />
          </button>
          {viewsOpen && VIEWS.filter(([v]) => hasView(v, kit)).map(([v, l]) => <button key={v} className={`seg-btn ${view === v ? 'on' : ''}`} onClick={() => { usePce.getState().setView(v); setViewsOpen(false); }}>{viewName(v, l, kit)}</button>)}
        </div>
        <div className="seg">
          <button className={`seg-btn perf-toggle ${perf ? 'on' : ''}`} aria-pressed={perf} onClick={() => useLab.getState().setPerfMode(!perf)}
            title={perf ? 'Performance mode is ON: fixed parts merged, no shadows, 1x resolution. Click for full quality.' : 'Performance mode: fewer draw calls, no shadows, 1x resolution. For slow computers.'}>
            <Icon name="gauge" size={13} /> Performance{perf && <b>ON</b>}
          </button>
        </div>
      </div>
      {kit === 'fm' ? <FmGuide /> : kit === 'pam' ? <PamGuide /> : kit === 'lc' ? <LcGuide /> : kit === 'mf' ? <MfGuide /> : kit === 'fsk' ? <FskGuide /> : kit === 'dsss' ? <DsssGuide /> : kit === 'pcm' ? <PcmGuide /> : kit === 'dt' ? <TrainerGuide /> : kit === 'scr' ? <ScrGuide /> : kit === 'mosfet' ? <MosfetGuide /> : <AmGuide />}
      {gpu.software && <GpuNotice renderer={gpu.renderer} />}
      <CarryHint />
      <Toast />
      <div className="board-hint">WASD / arrows: move · Q/E: down/up · Shift: faster · drag: orbit · right-drag: pan · scroll: zoom · {kit === 'dt' ? 'click a drawer, then a ZIF socket, to place an IC · click cords to move them' : BENCH[kit].supplies ? 'click a plug to move it · drag or scroll a knob to turn it (Shift: faster)' : 'click probes and cords to move them · drag or scroll a pot to turn it'}</div>
      {hover && <HoverTip hover={hover} wrap={wrap} />}
      </>}
    </div>
  );
}
