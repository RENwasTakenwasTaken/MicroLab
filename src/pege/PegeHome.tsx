// PEGE lab index: the eight practicals of the Power Electronics and Green Energy Lab.

import { Icon } from '../ui/icons.tsx';
import { PEGE_EXPERIMENTS } from './experiments.ts';

const CO_NAME: Record<string, string> = {
  CO1: 'Characteristics of power devices',
  CO2: 'Power converters',
  CO3: 'Green energy',
};

export function PegeHome() {
  return (
    <div className="home">
      <header className="home-head">
        <div className="brand">
          <div className="brand-mark"><Icon name="power" size={20} /></div>
          <div>
            <div className="brand-name">Microlab <span>PEGE Lab</span></div>
            <div className="brand-sub">Power Electronics and Green Energy Lab</div>
          </div>
        </div>
        <a className="btn ghost" href="#/"><Icon name="chevronLeft" /> All labs</a>
      </header>
      <main className="home-main">
        <section className="home-intro">
          <h1>PEGE Lab.</h1>
          <p>
            The lab&apos;s kits with its bench supplies, multimeters and patch cords: wire the circuit, set the instruments and
            take the readings yourself. The SCR and MOSFET experiments are ready; the others will follow.
          </p>
        </section>
        {Object.keys(CO_NAME).map((co) => (
          <section key={co} className="exp-group">
            <h2>{co} <span>{CO_NAME[co]}</span></h2>
            <div className="exp-grid">
              {PEGE_EXPERIMENTS.filter((e) => e.co === co).map((e) => {
                const ready = e.status === 'ready';
                return (
                  <a key={e.id} className={`exp-card ${ready ? '' : 'planned'}`} href={ready ? `#/pege/exp/${e.id}` : undefined} aria-disabled={!ready} title={e.title}>
                    <div className="exp-card-top">
                      <span className="exp-no">{String(e.no).padStart(2, '0')}</span>
                      {ready ? <><span className="exp-chip pic18">{e.kit}</span><span className="exp-chip lab3d">3D lab</span></> : <span className="exp-chip">planned</span>}
                    </div>
                    <div className="exp-card-title">{e.card}</div>
                    {ready && <span className="go" aria-hidden><Icon name="chevronRight" size={16} /></span>}
                  </a>
                );
              })}
            </div>
          </section>
        ))}
      </main>
    </div>
  );
}
