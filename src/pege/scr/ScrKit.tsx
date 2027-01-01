// The SCR bench in 3D: the kit in its hinged pine box, the lamp, two supplies and three multimeters.

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BananaJack, PanelPot } from '../../pce/parts3d.tsx';
import { usePce } from '../../pce/store.ts';
import { KIT_POS } from '../../pce/world.ts';
import { LampBody, useHover } from '../../three/interactive.tsx';
import { StaticBatch } from '../../three/perf.tsx';
import { PowerSupply } from '../PowerSupply.tsx';
import { KitBox, LabelledMeter, PanelScrew } from '../KitParts.tsx';
import { METER_IDS } from '../bench.ts';
import { SCR_SETUP } from './bench.ts';
import { BOX, JACKS, LAMP_POS, PANEL, RG_KNOB } from './layout.ts';
import { LAMP, RG_TURNS } from './model.ts';
import { scrPanelTexture } from './panelTexture.ts';
import { live, meterReading, psuDisplay, step } from './signals.ts';

/** Panel millimetres -> the kit's own frame (origin: centre of the box on the desk). */
const at = (x: number, y: number, h = 0): [number, number, number] => [x - PANEL.w / 2, BOX.panel + h, y - PANEL.h / 2];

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
          <KitBox box={BOX} hinges={[-72, 78]} clasps={[-70, 74]} name="V-I Characteristics of SCR kit"
            info="An SCR with its anode, gate and cathode brought out to 4 mm sockets, and a gate resistance Rg with a knob. The two supplies, the load and the meters are all connected from outside." />
          {([[8, 9], [232, 9], [8, 161], [232, 161]] as const).map(([x, y]) => <PanelScrew key={`${x}${y}`} pos={at(x, y)} />)}
        </StaticBatch>
        <mesh position={[0, BOX.panel, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow {...sheet}><planeGeometry args={[PANEL.w, PANEL.h]} /><meshStandardMaterial map={panel} roughness={0.35} /></mesh>
        {JACKS.map((j) => <BananaJack key={j.id} id={j.id} pos={at(j.x, j.y)} color={j.color} height={BOX.jack - BOX.panel} name={j.label} info={j.info} />)}
        <PanelPot id="rg" pos={at(RG_KNOB.x, RG_KNOB.y)} r={13} name="Gate resistance Rg" sweep={RG_TURNS * Math.PI} travel={1300} wheel={[0.0001, 0.003]} hint=" It turns ten times from end to end."
          info="Sets the gate current: fully anticlockwise is the most resistance, so the least current. Turn it clockwise slowly and watch the Ig meter."
          live={() => { const t = usePce.getState().knobs.rg * RG_TURNS; return t < 0.005 ? 'fully anticlockwise' : t > RG_TURNS - 0.005 ? 'fully clockwise' : `${t.toFixed(2)} turns clockwise of ${RG_TURNS}`; }} />
      </group>
      <Lamp />
      {SCR_SETUP.psus.map((p) => <PowerSupply key={p.id} place={p} read={() => { step(); return psuDisplay(p.id); }} cc={() => live.psu[p.id as 'vin' | 'vg'].cc} />)}
      {METER_IDS.map((id) => <LabelledMeter key={id} setup={SCR_SETUP} id={id} read={meterReading} />)}
    </>
  );
}
