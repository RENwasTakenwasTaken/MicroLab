// The MOSFET bench in 3D: the kit in its hinged pine box, three supplies and three multimeters.

import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { BananaJack } from '../../pce/parts3d.tsx';
import { KIT_POS } from '../../pce/world.ts';
import { useHover } from '../../three/interactive.tsx';
import { StaticBatch } from '../../three/perf.tsx';
import { KitBox, LabelledMeter, PanelScrew } from '../KitParts.tsx';
import { PowerSupply } from '../PowerSupply.tsx';
import { METER_IDS } from '../bench.ts';
import { MOSFET_SETUP } from './bench.ts';
import { BOX, JACKS, PANEL, SCREWS } from './layout.ts';
import { mosfetPanelTexture } from './panelTexture.ts';
import { live, meterReading, psuDisplay, step } from './signals.ts';

/** Panel millimetres -> the kit's own frame (origin: centre of the box on the desk). */
const at = (x: number, y: number): [number, number, number] => [x - PANEL.w / 2, BOX.panel, y - PANEL.h / 2];

export function MosfetKit() {
  const panel = useMemo(() => mosfetPanelTexture(), []);
  useEffect(() => () => panel.dispose(), [panel]);
  // the circuit is worked out again in the render loop, whenever a cord, knob or switch has moved
  useFrame(() => { step(); });
  const sheet = useHover({ name: 'MOSFET kit panel', info: 'Left: the gate supply VGS, straight to the gate G. Right: the drain supply VDD, the drain-current meter Id and Rd, 1 kΩ, in series with the drain D. The bottom line is the source S. The drain itself has no socket.' });
  return (
    <>
      <group position={KIT_POS}>
        <StaticBatch>
          <KitBox box={BOX} hinges={[-52, 38]} clasps={[-52, 52]} tone="#ecd596" base="#e6cf8c" grain="150, 112, 52" name="V-I Characteristics of MOSFET kit"
            info="An IRFP250N n-channel power MOSFET (200 V, 30 A) with its gate, source and, through a 1 kΩ resistor, its drain brought out to 4 mm sockets. The supplies and the meters are connected from outside." />
          {SCREWS.map(([x, y]) => <PanelScrew key={`${x}${y}`} pos={at(x, y)} />)}
        </StaticBatch>
        <mesh position={[0, BOX.panel, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow {...sheet}><planeGeometry args={[PANEL.w, PANEL.h]} /><meshStandardMaterial map={panel} roughness={0.35} /></mesh>
        {JACKS.map((j) => <BananaJack key={j.id} id={j.id} pos={at(j.x, j.y)} color={j.color} height={BOX.jack - BOX.panel} name={j.label} info={j.info} />)}
      </group>
      {MOSFET_SETUP.psus.map((p) => <PowerSupply key={p.id} place={p} read={() => { step(); return psuDisplay(p.id); }} cc={() => live.psu[p.id].cc} />)}
      {METER_IDS.map((id) => <LabelledMeter key={id} setup={MOSFET_SETUP} id={id} read={meterReading} />)}
    </>
  );
}
