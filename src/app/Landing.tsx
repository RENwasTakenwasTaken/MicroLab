// First page: choose a laboratory. EP = Embedded Processors (the microcontroller kits),
// PCE = Principles of Communication Engineering (the communication trainer kits),
// DCD = Digital Circuit Design (the digital trainer board and its ICs),
// PEGE = Power Electronics and Green Energy (device kits with bench supplies and meters).

import { EXPERIMENTS } from '../experiments/experiments.ts';
import { PCE_EXPERIMENTS } from '../pce/experiments.ts';
import { DCD_EXPERIMENTS } from '../dcd/experiments.ts';
import { PEGE_EXPERIMENTS } from '../pege/experiments.ts';
import { Icon } from '../ui/icons.tsx';

const ready = (list: { status: string }[]) => list.filter((e) => e.status === 'ready').length;

export function Landing() {
  const labs = [
    {
      href: '#/ep', icon: 'chip', code: '[2625PC12]', name: 'EP Lab', sub: 'Embedded Processors',
      chips: [`${ready(EXPERIMENTS)} experiments`, 'PIC18F4550', '8051'],
    },
    {
      href: '#/pce', icon: 'wave', code: '[2403105]', name: 'PCE Lab', sub: 'Principles of Communication Engineering',
      chips: [`${ready(PCE_EXPERIMENTS)} of ${PCE_EXPERIMENTS.length} experiments`, 'AM', 'FM', 'Sampling', 'Line codes'],
    },
    {
      href: '#/dcd', icon: 'board', code: '[2403208]', name: 'DCD Lab', sub: 'Digital Circuit Design',
      chips: [`${ready(DCD_EXPERIMENTS)} of ${DCD_EXPERIMENTS.length} experiments`, 'Logic gates', 'Adders'],
    },
    {
      href: '#/pege', icon: 'power', code: '[2626PC33]', name: 'PEGE Lab', sub: 'Power Electronics and Green Energy',
      chips: [`${ready(PEGE_EXPERIMENTS)} of ${PEGE_EXPERIMENTS.length} experiments`, 'SCR', 'MOSFET'],
    },
  ];
  return (
    <div className="home landing">
      <header className="home-head">
        <div className="brand">
          <div className="brand-mark"><Icon name="chip" size={20} /></div>
          <div>
            <div className="brand-name">Microlab - PICT's unofficial lab</div>
          </div>
        </div>
      </header>
      <main className="home-main">
        <section className="home-intro">
          <h1>Welcome to Microlab.</h1>
          <p>Fully-functional 3D Digital Twins of Labs. PICT's lab kits but at your laptop.</p>
        </section>
        <div className="lab-grid">
          {labs.map((l) => (
            <a key={l.code} className="exp-card lab-card" href={l.href}>
              <div className="exp-card-top">
                <span className="lab-mark"><Icon name={l.icon} size={22} /></span>
                <span className="exp-no">{l.code}</span>
              </div>
              <div className="lab-name">{l.name} <span>{l.sub}</span></div>
              {/* <p className="lab-text">{l.text}</p> Removed to simplify cards and no texts were present in any cards. */}
              <div className="lab-chips">{l.chips.map((c) => <span key={c} className="exp-chip">{c}</span>)}</div>
              <span className="go" aria-hidden><Icon name="chevronRight" size={16} /></span>
            </a>
          ))}
        </div>
      </main>
    </div>
  );
}
