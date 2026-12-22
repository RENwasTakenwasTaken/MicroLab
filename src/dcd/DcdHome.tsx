// DCD lab index: the eight practicals of the Digital Circuit Design Lab, all on one trainer board.

import { Icon } from '../ui/icons.tsx';
import { DCD_EXPERIMENTS } from './experiments.ts';

const CO_NAME: Record<string, string> = {
  CO1: 'Combinational and sequential circuits with ICs',
  CO2: 'VHDL design and simulation',
};

export function DcdHome() {
  return (
    <div className="home">
      <header className="home-head">
        <div className="brand">
          <div className="brand-mark"><Icon name="board" size={20} /></div>
          <div>
            <div className="brand-name">PICT KA μLab <span>DCD Lab</span></div>
            <div className="brand-sub">Digital Circuit Design Lab</div>
          </div>
        </div>
        <a className="btn ghost" href="#/"><Icon name="chevronLeft" /> All labs</a>
      </header>
      <main className="home-main">
        <section className="home-intro">
          <h1>DCD Lab.</h1>
          <p>
            The department&apos;s digital trainer board in 3D, with a rack of ICs beside it: take an IC, put it in a ZIF socket,
            wire it with patch cords and watch the LEDs. The first practical is ready; the others will follow.
          </p>
        </section>
        {Object.keys(CO_NAME).map((co) => (
          <section key={co} className="exp-group">
            <h2>{co} <span>{CO_NAME[co]}</span></h2>
            <div className="exp-grid">
              {DCD_EXPERIMENTS.filter((e) => e.co === co).map((e) => {
                const ready = e.status === 'ready';
                return (
                  <a key={e.id} className={`exp-card ${ready ? '' : 'planned'}`} href={ready ? `#/dcd/exp/${e.id}` : undefined} aria-disabled={!ready} title={e.title}>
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
