import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { useLab } from './app/store.ts';
import { Home } from './app/Home.tsx';
import { Landing } from './app/Landing.tsx';
import { Workspace } from './app/Workspace.tsx';
import { getExperiment } from './experiments/experiments.ts';
import { PceHome } from './pce/PceHome.tsx';
import { PceWorkspace } from './pce/PceWorkspace.tsx';
import { getPceExperiment } from './pce/experiments.ts';
import { DcdHome } from './dcd/DcdHome.tsx';
import { PegeHome } from './pege/PegeHome.tsx';
import './styles.css';
import './app/app.css';

/**
 * Routes: #/ choose a lab · #/ep EP experiments · #/ep/exp/<id> an EP experiment ·
 * #/pce PCE experiments · #/pce/exp/<id> a PCE experiment · #/dcd DCD experiments ·
 * #/dcd/exp/<id> a DCD experiment (on the PCE lab's bench) · #/pege and #/pege/exp/<id> the same for
 * the PEGE lab. #/exp/<id> (links from before the
 * PCE lab existed) still opens the EP experiment.
 */
function parseHash() {
  const h = location.hash;
  const pce = h.match(/^#\/(pce|dcd|pege)(?:\/exp\/(\w+))?/);
  if (pce) {
    const lab = pce[1] as 'pce' | 'dcd' | 'pege', exp = pce[2] && getPceExperiment(pce[2]);
    return exp && exp.status === 'ready' && (exp.lab ?? 'pce') === lab ? ({ page: 'pce-exp', id: exp.id } as const) : ({ page: lab } as const);
  }
  const ep = h.match(/^#\/(?:ep\/)?exp\/(\w+)/);
  if (ep) {
    const exp = getExperiment(ep[1]);
    if (exp && exp.status === 'ready') return { page: 'exp', id: exp.id } as const;
  }
  return /^#\/(ep|exp)\b/.test(h) ? ({ page: 'home' } as const) : ({ page: 'landing' } as const);
}

function App() {
  const route = useLab((s) => s.route);
  useEffect(() => {
    const on = () => useLab.getState().setRoute(parseHash());
    on();
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  switch (route.page) {
    case 'exp': return <Workspace key={route.id} expId={route.id} />;
    case 'home': return <Home />;
    case 'pce-exp': return <PceWorkspace key={route.id} expId={route.id} />;
    case 'pce': return <PceHome />;
    case 'dcd': return <DcdHome />;
    case 'pege': return <PegeHome />;
    default: return <Landing />;
  }
}

if (import.meta.env.DEV) {
  // automation hooks for the UI tests (dev server only)
  Promise.all([import('./app/bench.ts'), import('./app/sim.ts'), import('./app/store.ts'), import('./pce/store.ts'), import('./pce/signals.ts'), import('./pce/fm/signals.ts'), import('./pce/Dmm.tsx'), import('./pce/pam/signals.ts'), import('./pce/lc/signals.ts'), import('./pce/mf/signals.ts'), import('./pce/fsk/signals.ts'), import('./pce/dsss/signals.ts'), import('./pce/pcm/signals.ts'), import('./dcd/trainer/signals.ts'), import('./dcd/trainer/state.ts'), import('./pege/scr/signals.ts'), import('./pege/mosfet/signals.ts')]).then(([bench, simMod, store, pce, signals, fm, dmm, pam, lc, mf, fsk, dsss, pcm, dt, dtState, scr, mosfet]) => {
    const w = window as unknown as { __vlab: unknown; __pce: unknown };
    w.__vlab = { bench: bench.useBench, sim: simMod.sim, frame: store.useFrame, lab: store.useLab };
    w.__pce = { store: pce.usePce, signals, fm, pam, lc, mf, fsk, dsss, pcm, scr, mosfet, dt: { ...dt, store: dtState.useDt }, dmm: dmm.dmmLive };
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
