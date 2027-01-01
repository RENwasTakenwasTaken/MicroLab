// PEGE lab, Expt 1 (V-I characteristics of the SCR): drives the running dev server (npm run dev) with the
// system Edge/Chrome via playwright-core. Usage: node tests/ui-pege-scr.mjs [outDir] [shots]
import { chromium } from 'playwright-core';
import { existsSync, mkdirSync } from 'node:fs';

const out = process.argv[2] ?? 'tests/screenshots';
const shots = process.argv.includes('shots');
mkdirSync(out, { recursive: true });
const exe = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'].find(existsSync);
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1680, height: 960 } });
await page.addInitScript(() => { try { sessionStorage.setItem('vlab.gpuNotice.dismissed', '1'); } catch { /* storage unavailable */ } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
let fails = 0;
const ok = (n, c, d = '') => { console.log(`${c ? '  PASS' : '  FAIL'}  ${n}${d !== '' ? '  — ' + d : ''}`); if (!c) fails++; };
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const sleep = (ms) => page.waitForTimeout(ms);
/** Waits until the camera has arrived: a fixed point stays put on the screen. */
const settled = async () => { await sleep(1500); for (let k = 0, a = null, still = 0; k < 40; k++) { const b = await page.evaluate(() => window.__pce3d.project([0, 0, 0])); still = a && Math.hypot(a.x - b.x, a.y - b.y) < 0.05 ? still + 1 : 0; if (still >= 3) return; a = b; await sleep(250); } };
const shot = async (name) => { if (shots) { await sleep(1100); await page.screenshot({ path: `${out}/pege-scr-${name}.png` }); } };

await page.goto('http://localhost:5173/#/pege');
await page.waitForSelector('.exp-card');
ok('index lists 8 practicals, 2 ready', (await page.$$('.exp-card')).length === 8 && (await page.$$('.exp-card:not(.planned)')).length === 2);
await page.click('.exp-card[href$="/scr"]');
await page.waitForFunction(() => !!window.__pce?.scr && window.__pce.store.getState().kit === 'scr', null, { timeout: 60000 });
await page.waitForSelector('.wf > ol > li', { timeout: 60000 });
await sleep(2500);
ok('top bar says PEGE · Expt 1', (await page.$eval('.tb-exp', (e) => e.textContent)) === 'PEGE · Expt 1');
await shot('start');

const G = (fn, arg) => page.evaluate(fn, arg);
const plug = (list) => G((l) => l.map(([p, s]) => { const g = () => window.__pce.store.getState(); g().pick(p); return g().attach(p, s); }).every(Boolean), list);
const pull = (list) => G((l) => l.forEach((p) => { const g = () => window.__pce.store.getState(); g().pick(p); g().drop([-500, 0, 300]); }), list);
const knob = (o) => G((k) => { for (const [id, v] of Object.entries(k)) window.__pce.store.getState().setKnob(id, v); window.__pce.scr.syncKit(); }, o);
const meter = (id, p) => G(([i, q]) => window.__pce.store.getState().setMeter(i, q), [id, p]);
const psu = (id, on) => G(([i, o]) => window.__pce.store.getState().setPsu(i, o), [id, on]);
const live = () => G(() => { window.__pce.scr.syncKit(); return JSON.parse(JSON.stringify(window.__pce.scr.live)); });
const shown = (id) => G((i) => window.__pce.scr.meterReading(i, window.__pce.store.getState().meters[i]).text, id);
const steps = () => page.$$eval('.wf > ol > li', (els) => els.map((e) => e.classList.contains('done')));
const warns = () => page.$$eval('.wf-warn', (e) => e.map((x) => x.textContent));
/** Sets a supply by its knobs to the voltage its display should show. */
const volts = (id, v) => { const x = v / 1.0037, c = Math.max(0, Math.min(1, (x - 0.75) / 29.4)); return knob({ [`${id}.cv`]: c, [`${id}.cvf`]: (x - 29.4 * c) / 1.5 }); };
/** Turns Rg until the gate meter would read this current (Vg at 7 V on its display). */
const setIg = (mA) => G((m) => { const s = window.__pce.store.getState(), sc = window.__pce.scr; let lo = 0, hi = 1; for (let k = 0; k < 30; k++) { const mid = (lo + hi) / 2; s.setKnob('rg', mid); sc.syncKit(); if (sc.live.ig * 1000 < m) lo = mid; else hi = mid; } }, mA);

// ---- as found, and the usual mistakes
let l = await live();
ok('nothing is live as found', !l.on && l.vak === 0 && l.ia === 0 && (await steps()).every((d) => !d));
await psu('vin', true); await volts('vin', 10);
ok('switched on without mains: the supply stays dead', !(await G(() => window.__pce.scr.psuDisplay('vin'))) || (await live()).psu.vin.volts === 0);
await psu('vin', false); await volts('vin', 0);
{
  // by hand: click the Vin plug where it lies, then a socket of the left switchboard
  await page.evaluate(() => window.__pce.store.getState().setView('mains')); await settled();
  const { rest, sock } = await G(async () => { const m = await import('/src/pege/scr/bench.ts'), b = await import('/src/pege/bench.ts'), r = await import('/src/pege/room.ts'); return { rest: b.mainsPlugs(m.SCR_SETUP.psus)[0].rest, sock: r.mainsSockets().find((s) => s.id === 'ac:l1').pos }; });
  for (const p of [rest, sock]) { const c = await G((x) => window.__pce3d.project(x), p); await page.mouse.move(c.x, c.y, { steps: 5 }); await sleep(400); await page.mouse.click(c.x, c.y); await sleep(500); }
  ok('clicking plug, then socket, plugs Vin in', (await G(() => window.__pce.store.getState().plugs['mains:vin'].attachedTo)) === 'ac:l1');
  await shot('switchboards');
  await page.evaluate(() => window.__pce.store.getState().setView('lab'));
}
ok('mains plugs go in the switchboards', await plug([['mains:vin', 'ac:l2'], ['mains:vg', 'ac:r2']]) && !(await G(() => { const g = () => window.__pce.store.getState(); g().pick('mains:vg'); const r = g().attach('mains:vg', 'vin+'); g().attach('mains:vg', 'ac:r2'); return r; })));
await sleep(300);
ok('guide: mains step done', (await steps())[0]);
await shot('mains');
ok('Vin and lamp connected', await plug([['p1:a', 'vin+'], ['p1:b', 'kit:va+'], ['p4:a', 'vin-'], ['p4:b', 'kit:va-'], ['lamp:a', 'kit:load'], ['lamp:b', 'kit:ia+']]));
ok('Ia meter in series, still set for volts', await plug([['m2r:b', 'kit:ia+'], ['m2k:b', 'kit:ia-']]));
await psu('vin', true); await volts('vin', 10); await sleep(500);
ok('guide warns: ammeter lead in the V jack', (await warns()).some((w) => /VΩHz jack: no current/.test(w)), JSON.stringify(await warns()));
await plug([['m2r:a', 'm2:ma']]); await meter('m2', { on: true, mode: 'MA' });
ok('Vak meter connected', await plug([['m3r:b', 'kit:ia-'], ['m3k:b', 'kit:va-']]));
await sleep(500);
ok('guide warns: Vak meter is off', (await warns()).some((w) => /The Vak meter is switched off/.test(w)));
await meter('m3', { on: true });
ok('gate supply connected', await plug([['p2:a', 'vg+'], ['p2:b', 'kit:vg+'], ['p5:a', 'vg-'], ['p5:b', 'kit:vg-']]));
ok('gate meter connected', await plug([['m1r:a', 'm1:ma'], ['m1r:b', 'kit:ig+'], ['m1k:b', 'kit:ig-']]));
await meter('m1', { on: true, mode: 'MA' });
await sleep(500);
ok('guide: mains and the six wiring steps are done, no warnings', (await steps()).slice(0, 7).every(Boolean) && !(await warns()).length, JSON.stringify([await steps(), await warns()]));

// ---- Igt: Vin 30 V, Vg 5 V, Rg turned up slowly (the drift of Ig is stopped for exact readings)
await G(() => { window.__pce.scr.drift.scale = 0; });
await psu('vg', true); await volts('vg', 7); await volts('vin', 30); await sleep(500);
l = await live();
ok('SCR blocks 30 V', !l.on && near(l.vak, 29.89, 0.02), l.vak.toFixed(3));
ok('supply shows 30.0 V, meter 29.88 V', (await G(() => window.__pce.scr.psuDisplay('vin').v)) === '30.0' && (await shown('m3')) === '29.88 V', await shown('m3'));
ok('leakage shows as 0.01 mA or less', parseFloat(await shown('m2')) <= 0.011, await shown('m2'));
ok('guide: supplies set, SCR off', (await steps())[7]);
await shot('blocking');
await G(() => { const s = window.__pce.store.getState(), sc = window.__pce.scr; for (let k = 0; k < 1 && !sc.live.on; k += 0.0001) { s.setKnob('rg', k); sc.syncKit(); } });
l = await live();
ok('fires at Igt = 3.57 mA', l.on && near(l.ig * 1000, 3.57, 0.006), (l.ig * 1000).toFixed(3));
ok('Vak falls to about 0.685 V', near(l.vak, 0.685, 0.002), await shown('m3'));
await sleep(500);
ok('guide: Igt found', (await steps())[8]);
await shot('on');
// ---- the lab's load and gate readings
await knob({ 'vin.cv': 1, 'vin.cvf': 1 }); l = await live();
ok('both CV knobs at the end: 31.0 V and Ia 19.7 mA', (await G(() => window.__pce.scr.psuDisplay('vin').v)) === '31.0' && near(l.ia * 1000, 19.7, 0.05), `${(l.ia * 1000).toFixed(3)} mA, Vak ${l.vak.toFixed(3)}`);
await volts('vin', 7.6); l = await live();
ok('7.6 V: Ia 7.8 mA', l.on && near(l.ia * 1000, 7.8, 0.03), (l.ia * 1000).toFixed(3));
await volts('vg', 7.1); await knob({ rg: 1 }); l = await live();
ok('Rg fully clockwise, Vg 7.1 V: Ig 4.85 mA', near(l.ig * 1000, 4.85, 0.01), (l.ig * 1000).toFixed(3));
await volts('vg', 7); await volts('vin', 30);
await knob({ rg: 0 });
l = await live();
ok('the gate has no control once it has latched', l.on && l.ig < 1.1e-3);

// ---- breakover voltage at fixed gate currents, raising Vin from zero with the coarse and fine knobs together
const breakover = async (ig) => {
  await volts('vin', 0); await setIg(ig);
  return G(() => {
    const s = window.__pce.store.getState(), sc = window.__pce.scr; let peak = 0;
    for (let v = 1.3; v <= 30.5; v += 0.02) { const c = Math.max(0, (v - 0.75) / 29.4); s.setKnob('vin.cv', c); s.setKnob('vin.cvf', (v - 29.4 * c) / 1.5); sc.syncKit(); if (sc.live.on) return peak; peak = sc.live.vak; }
    return null;
  });
};
for (const [ig, vbo, tol] of [[3.595, 28, 0.1], [3.615, 17, 0.1], [3.63, 11, 0.1]]) { const v = await breakover(ig); ok(`Ig ${ig} mA: breaks over near ${vbo} V`, v !== null && near(v, vbo, tol), v?.toFixed(2)); }
ok('Ig 3.50 mA: does not break over up to 30.5 V', (await breakover(3.5)) === null);
await volts('vin', 0); await setIg(3.7); await volts('vin', 1.3);
ok('Ig 3.70 mA: on at 1.3 V, like a diode', (await live()).on);
await sleep(500);
ok('guide: two breakover voltages found', (await steps())[9]);

// ---- latching current, the lab's way: SCR on, gate current flowing, Ia lowered, then the gate lead pulled out
const latch = async (mA) => {
  await volts('vin', 0); await setIg(3.63); await volts('vin', 20);
  const fired = (await live()).on;
  await G((m) => { const s = window.__pce.store.getState(), sc = window.__pce.scr; for (let v = 20; v > 0.8; v -= 0.01) { const c = Math.max(0, (v - 0.75) / 29.4); s.setKnob('vin.cv', c); s.setKnob('vin.cvf', (v - 29.4 * c) / 1.5); sc.syncKit(); if (sc.live.ia * 1000 <= m) return; } }, mA);
  const a = await live();
  await pull(['m1k:b']);
  const b = await live();
  await plug([['m1k:b', 'kit:ig-']]);
  return { fired, ia: a.ia * 1000, before: a.on, after: b.on };
};
const high = await latch(8.1), low = await latch(8.0);
ok('gate removed at Ia just above 8.05 mA: stays on', high.fired && high.before && high.after, JSON.stringify(high));
ok('gate removed at Ia just below 8.05 mA: goes off at once', low.fired && low.before && !low.after, JSON.stringify(low));
const helped = await latch(4);
ok('with the gate current flowing it stays on far below IH', helped.before && helped.ia < 4.05, helped.ia.toFixed(2));
await sleep(500);
ok('guide: latching current found', (await steps())[10]);

// ---- holding current: gate removed at a large Ia, then CV FINE lowered a little at a time
await volts('vin', 0); await setIg(3.63); await volts('vin', 20); await pull(['m1k:b']);
ok('gate removed at a large Ia: stays on', (await live()).on);
const hold = await G(() => { const s = window.__pce.store.getState(), sc = window.__pce.scr; let ia = 0; for (let v = 20; v > 0.8; v -= 0.01) { const c = Math.max(0, (v - 0.75) / 29.4); s.setKnob('vin.cv', c); s.setKnob('vin.cvf', (v - 29.4 * c) / 1.5); sc.syncKit(); if (!sc.live.on) break; ia = sc.live.ia; } return ia; });
l = await live(); await plug([['m1k:b', 'kit:ig-']]);
ok('turns off below IH = 7.90 mA', !l.on && near(hold * 1000, 7.9, 0.06), (hold * 1000).toFixed(3));
await sleep(500);
ok('guide: every step done', (await steps()).every(Boolean), JSON.stringify(await steps()));

// ---- the drift of Ig: a few microamperes, enough to flick the last digit now and then
await G(() => { window.__pce.scr.drift.scale = 1; }); await volts('vin', 1.3); await setIg(3.5925);
const igs = []; for (let k = 0; k < 24; k++) { await sleep(260); igs.push((await live()).ig * 1000); }
const spread = Math.max(...igs) - Math.min(...igs);
ok('Ig drifts by 1 to 8 microamperes', spread > 0.001 && spread < 0.008, `${Math.min(...igs).toFixed(4)} to ${Math.max(...igs).toFixed(4)} mA`);

// ---- wiring faults behave as on the bench
await volts('vin', 10); await knob({ rg: 0 });
await plug([['p3:a', 'vin+'], ['p3:b', 'vin-']]);
await sleep(400); l = await live();
ok('short circuit: the supply goes to its current limit', l.psu.vin.cc && l.psu.vin.volts < 0.01 && near(l.psu.vin.amps, 0.59, 0.03), JSON.stringify(l.psu.vin));
ok('guide warns about the short circuit', (await warns()).some((w) => /short-circuited/.test(w)));
await pull(['p3:a', 'p3:b']);
await plug([['p1:a', 'vin-'], ['p4:a', 'vin+']]); await volts('vin', 25); await knob({ rg: 1 }); await sleep(400);
l = await live();
ok('reversed supply: the SCR blocks even with gate current', !l.on && l.vak < -24, l.vak.toFixed(2));
ok('guide warns about the reversed supply', (await warns()).some((w) => /wrong way round/.test(w)));
await plug([['p1:a', 'vin+'], ['p4:a', 'vin-']]);
await meter('m3', { mode: 'MA' }); await plug([['m3r:a', 'm3:ma']]); await sleep(400);
ok('guide warns: ammeter across the SCR', (await warns()).some((w) => /nearly a short circuit/.test(w)));
await meter('m3', { mode: 'V' }); await plug([['m3r:a', 'm3:v']]);

// ---- real clicks: the MAINS switch, the meter's dial and a plug
await page.evaluate(() => window.__pce.store.getState().setView('vin')); await settled();
const click = async (p, o) => { const q = await G((x) => window.__pce3d.project(x), p); await page.mouse.click(q.x, q.y, o); await sleep(350); };
const at = (id, x, y, z) => G(async ([i, a, b, c]) => { const m = await import('/src/pege/scr/bench.ts'), q = await import('/src/pege/bench.ts'); return q.psuPoint(m.SCR_SETUP.psus.find((p) => p.id === i), a, b, c); }, [id, x, y, z]);
await click(await at('vin', -122, 141, 6));
ok('clicking the rocker switches Vin off', !(await G(() => window.__pce.store.getState().psu.vin)));
await click(await at('vin', -122, 141, 6));
const cv = await at('vin', -80, 72, 14), q = await G((x) => window.__pce3d.project(x), cv), before = await G(() => window.__pce.store.getState().knobs['vin.cv']);
await page.mouse.move(q.x, q.y); await page.mouse.down(); await page.mouse.move(q.x - 60, q.y, { steps: 4 }); await page.mouse.up();
ok('dragging CV COARSE left lowers the voltage', near((await G(() => window.__pce.store.getState().knobs['vin.cv'])) - before, -60 / 420, 0.02));
await shot('vin');
await page.evaluate(() => window.__pce.store.getState().setView('vg')); await shot('vg');
await page.evaluate(() => window.__pce.store.getState().setView('meters')); await settled();
const dial = await G(async () => { const m = await import('/src/pege/scr/bench.ts'), w = await import('/src/lab3d/world.ts'), { pos, rotY } = m.SCR_SETUP.meters.m1; return w.rotateY([0, 27, 34], rotY, pos); });
await click(dial);
ok('clicking a dial turns it (mA to A)', (await G(() => window.__pce.store.getState().meters.m1.mode)) === 'A');
await click(dial, { button: 'right' });
ok('right-click turns it back', (await G(() => window.__pce.store.getState().meters.m1.mode)) === 'MA');
await shot('meters');
await page.evaluate(() => window.__pce.store.getState().setView('kit')); await shot('kit');
await page.evaluate(() => window.__pce.store.getState().setView('top')); await shot('panel');
await page.evaluate(() => window.__pce.store.getState().setView('lab')); await shot('lab');
ok('lab sheet has the observation table', await G(() => { window.__vlab.lab.getState().set({ leftOpen: true }); return true; }) && !!(await page.waitForSelector('input[aria-label="igt"]', { timeout: 5000 })));
await shot('sheet');

ok('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
console.log(fails ? `\n${fails} FAILED` : '\nall passed');
await browser.close();
process.exit(fails ? 1 : 0);
