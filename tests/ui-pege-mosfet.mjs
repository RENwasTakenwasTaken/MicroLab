// PEGE lab, Expt 2 (V-I characteristics of the MOSFET): drives the running dev server (npm run dev) with
// the system Edge/Chrome via playwright-core. Usage: node tests/ui-pege-mosfet.mjs [outDir] [shots]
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
const view = async (v) => { await page.evaluate((x) => window.__pce.store.getState().setView(x), v); await settled(); };
const shot = async (name) => { if (shots) { await sleep(700); await page.screenshot({ path: `${out}/pege-mosfet-${name}.png` }); } };

await page.goto('http://localhost:5173/#/pege');
await page.waitForSelector('.exp-card');
await page.click('.exp-card[href$="/mosfet"]');
await page.waitForFunction(() => !!window.__pce?.mosfet && !!window.__pce3d && window.__pce.store.getState().kit === 'mosfet', null, { timeout: 60000 });
await page.waitForSelector('.wf > ol > li', { timeout: 60000 });
await sleep(2500);
ok('top bar says PEGE · Expt 2', (await page.$eval('.tb-exp', (e) => e.textContent)) === 'PEGE · Expt 2');
await shot('start');

const G = (fn, arg) => page.evaluate(fn, arg);
const plug = (list) => G((l) => l.map(([p, s]) => { const g = () => window.__pce.store.getState(); g().pick(p); return g().attach(p, s); }).every(Boolean), list);
const pull = (list) => G((l) => l.forEach((p) => { const g = () => window.__pce.store.getState(); g().pick(p); g().drop([-500, 0, 300]); }), list);
const meter = (id, p) => G(([i, q]) => window.__pce.store.getState().setMeter(i, q), [id, p]);
const psu = (id, on) => G(([i, o]) => window.__pce.store.getState().setPsu(i, o), [id, on]);
const live = () => G(() => { window.__pce.mosfet.syncKit(); return JSON.parse(JSON.stringify(window.__pce.mosfet.live)); });
const shown = (id) => G((i) => window.__pce.mosfet.meterReading(i, window.__pce.store.getState().meters[i]).text, id);
const steps = () => page.$$eval('.wf > ol > li', (els) => els.map((e) => e.classList.contains('done')));
const warns = () => page.$$eval('.wf-warn', (e) => e.map((x) => x.textContent));
/** Sets a supply's knobs for this output voltage. */
const volts = (id, v) => G(([i, x]) => { const s = window.__pce.store.getState(), c = Math.max(0, Math.min(1, (x - 0.75) / 29.4)); s.setKnob(`${i}.cv`, c); s.setKnob(`${i}.cvf`, Math.max(0, (x - 29.4 * c) / 1.5)); window.__pce.mosfet.syncKit(); }, [id, v]);
/** VDD (V): the lower drain supply up to 30 V, then the upper one. */
const vdd = async (d) => { const low = Math.min(d, 30); await volts('vin2', d - low); await volts('vin', low); };
const id = async () => (await live()).id * 1000;

// ---- as found, and the usual mistakes
let l = await live();
ok('nothing is live as found', l.id === 0 && l.vgs === 0 && (await steps()).every((d) => !d));
ok('mains plugs go in the switchboards', await plug([['mains:vg', 'ac:l2'], ['mains:vin', 'ac:r2'], ['mains:vin2', 'ac:r1']]));
ok('supplies connected', await plug([['p1:a', 'vg+'], ['p1:b', 'kit:vgs+'], ['p4:a', 'vg-'], ['p4:b', 'kit:vgs-'], ['p2:a', 'vin2+'], ['p2:b', 'kit:vdd+'], ['p3:a', 'vin+'], ['p3:b', 'vin2-'], ['p5:a', 'vin-'], ['p5:b', 'kit:vdd-']]));
ok('VGS meter connected', await plug([['m1r:b', 'kit:vgs+'], ['m1k:b', 'kit:vgs-']]));
ok('VDD meter connected', await plug([['m3r:b', 'kit:vdd+'], ['m3k:b', 'kit:vdd-']]));
await psu('vin', true); await vdd(10); await sleep(500);
ok('guide warns: VGS meter is off', (await warns()).some((w) => /The VGS meter is switched off/.test(w)), JSON.stringify(await warns()));
ok('guide warns: the ID gap is open', (await warns()).some((w) => /No drain current can flow/.test(w)));
await meter('m1', { on: true }); await meter('m3', { on: true });
ok('ID meter in series, still set for volts', await plug([['m2r:b', 'kit:id+'], ['m2k:b', 'kit:id-']]));
await sleep(500);
ok('guide warns: ammeter lead in the V jack', (await warns()).some((w) => /The ID meter is in series.*VΩHz jack/.test(w)));
await plug([['m2r:a', 'm2:ma']]); await meter('m2', { on: true, mode: 'MA' });
await psu('vg', true); await volts('vg', 4.2);
l = await live(); await volts('vg', 0);
ok('upper supply still off: the current passes its output diode', l.id > 8e-3 && l.vdd > 9.3 && l.vdd < 9.9, `VDD ${l.vdd.toFixed(3)} V`);
await psu('vin2', true); await sleep(500);
ok('guide: wired, supplies set, no warnings', (await steps()).slice(0, 7).every(Boolean) && !(await warns()).length, JSON.stringify([await steps(), await warns()]));
await shot('wired');

// ---- transfer characteristic against the lab's table (VDD at 10 V)
ok('display shows 10.0 V', (await G(() => window.__pce.mosfet.psuDisplay('vin').v)) === '10.0');
const TRANSFER = [[0.03, 0], [1, 0], [2, 0], [2.5, 0], [3, 0.01], [3.1, 0.02], [3.2, 0.05], [3.3, 0.17], [3.4, 0.35], [3.5, 0.9], [3.6, 2.26], [3.7, 5.18], [3.8, 9.56], [3.9, 9.69], [4, 9.70]];
for (const [v, want] of TRANSFER) { await volts('vg', v); const i = await id(); ok(`VGS ${v} V: ID ${want} mA`, near(i, want, Math.max(0.0051, want * 0.003)), i.toFixed(3)); }
ok('VGS meter shows 3 decimals below 4 V', (await volts('vg', 3.706), await shown('m1')) === '3.706 V', await shown('m1'));
await sleep(400);
ok('guide: transfer characteristic done', (await steps())[8]);

// ---- threshold: ID left standing at 250 uA
const vt = await G(() => { const s = window.__pce.store.getState(), q = window.__pce.mosfet; let lo = 3, hi = 4; for (let k = 0; k < 40; k++) { const v = (lo + hi) / 2, c = (v - 0.75) / 29.4; s.setKnob('vg.cv', c); s.setKnob('vg.cvf', 0.5); q.syncKit(); if (q.live.id < 250e-6) lo = v; else hi = v; } return q.live.vgs; });
ok('250 µA at 3.35 V, inside the datasheet\'s 2 to 4 V', near(vt, 3.35, 0.02), vt.toFixed(4));
await sleep(1200);
ok('guide: threshold found once the current stands still', (await steps())[7]);
await shot('threshold');

// ---- fully on at VGS 4.2 V: the line of Rd
await volts('vg', 4.2);
let line = true; for (const v of [0, 5, 10, 15, 20, 25, 30]) { await vdd(v); if (!near(await id(), (v || 0.05) / 1.0301, 0.01 + v * 0.003)) line = false; }
ok('fully on: a straight line of 1.03 kΩ up to 30 V', line, (await id()).toFixed(2));
l = await live();
ok('VDS stays a fraction of a volt there', l.vds < 0.15, l.vds.toFixed(4));
await sleep(400);
ok('guide: drain curves not done yet', !(await steps())[9]);

ok('at 30 V the 60 V part is still open', !(await steps())[10]);
for (const v of [35, 45, 60]) await vdd(v);
ok('two supplies in series reach 60 V', near(await id(), 58.1, 0.5), (await id()).toFixed(2));
l = await live();
ok('VDD is the sum of the two supplies', near(l.vdd, l.psu.vin.volts + l.psu.vin2.volts, 0.01) && near(l.vdd, 60, 0.1), `${l.vdd.toFixed(2)} = ${l.psu.vin.volts.toFixed(2)} + ${l.psu.vin2.volts.toFixed(2)}`);
ok('VDD meter reads it', /^(59\.9|60\.0) V$/.test(await shown('m3')), await shown('m3'));
await sleep(400);
ok('guide: fully-on run to 60 V done', (await steps())[10]);
await view('vin'); await shot('vdd-supplies');
ok('the view shows both VDD supplies', /VDD supplies/.test(await page.$eval('.view-toggle', (e) => e.textContent)));
const up = await G(async () => { const m = await import('/src/pege/mosfet/bench.ts'), w = await import('/src/pege/bench.ts'); return w.psuPoint(m.MOSFET_SETUP.psus.find((p) => p.id === 'vin2'), -122, 141, 8); });
const uq = await G((p) => window.__pce3d.project(p), up);
await page.mouse.click(uq.x, uq.y); await sleep(300);
ok('clicking the upper supply\'s MAINS switch works it alone', await G(() => { const s = window.__pce.store.getState().psu; return !s.vin2 && s.vin; }));
await psu('vin2', true);

// ---- drain characteristics: they level off
const VDD = [5, 10, 15, 16, 18, 20, 22, 24, 26, 28, 30, 35, 40, 45, 50];
const RUNS = { 3.86: [4.84, 9.68, 14.46, 15.49, 17.37, 19.26, 20.41, 21.18, 21.88, 22.63, 23.34, 26.1, 28.31, 30.92, 33.98], 3.88: [4.83, 9.72, 14.51, 15.48, 17.44, 19.33, 21.25, 23.10, 24.85, 26.27, 27.22, 28.92, 31.09, 33.56, 36.65] };
for (const [g, want] of Object.entries(RUNS)) {
  await vdd(0); await volts('vg', +g);
  ok(`VGS ${g} V, VDD at its end stop: 0.05 mA`, near(await id(), 0.045, 0.01), (await id()).toFixed(3));
  const seen = []; for (const v of VDD) { await vdd(v); seen.push(await id()); }
  const off = seen.map((x, k) => Math.abs(x / want[k] - 1));
  ok(`VGS ${g} V: the lab's 15 readings up to 50 V within 3 %, those up to 24 V within 0.5 %`, off.every((d, k) => d < (VDD[k] <= 24 ? 0.005 : 0.03)), `largest ${(100 * Math.max(...off)).toFixed(1)} % · ${seen.map((x) => x.toFixed(2)).join(' ')}`);
}
await sleep(500);
ok('guide: every step done', (await steps()).every(Boolean), JSON.stringify(await steps()));

// ---- wiring faults behave as on the bench
await vdd(10); await pull(['p1:b', 'm1r:b']);
ok('gate lead out: the MOSFET is off', (await id()) < 0.001);
await plug([['p1:b', 'kit:id-']]); await volts('vg', 8);
ok('gate supply on the drain side by mistake: still solved', Number.isFinite(await id()), (await id()).toFixed(2));
await plug([['p1:b', 'kit:vgs+'], ['m1r:b', 'kit:vgs+']]); await volts('vg', 0.1);
await plug([['p3:b', 'vin2+'], ['p2:a', 'vin2-']]); await sleep(400);
ok('guide warns: the supplies work against each other', (await warns()).some((w) => /work against each other/.test(w)), JSON.stringify(await warns()));
await plug([['p3:b', 'kit:vdd+'], ['p2:a', 'vin2+'], ['p6:a', 'vin2-'], ['p6:b', 'kit:vdd-']]); await sleep(400);
l = await live();
ok('in parallel the voltages do not add, and the guide says so', l.vdd < 11 && (await warns()).some((w) => /in parallel/.test(w)), l.vdd.toFixed(2));
await pull(['p6:a', 'p6:b', 'p3:a', 'p3:b']);
await plug([['p2:a', 'vin-'], ['p5:a', 'vin+']]); await sleep(400);
l = await live();
ok('drain supply reversed: the body diode conducts with the gate at zero', l.id < -8e-3 && l.vds < -0.4 && l.vds > -0.8, `${(l.id * 1000).toFixed(2)} mA, VDS ${l.vds.toFixed(3)}`);
ok('guide warns about it', (await warns()).some((w) => /VDD supply is connected the wrong way round/.test(w)));
await plug([['p2:a', 'vin+'], ['p5:a', 'vin-']]); await volts('vg', 22); await sleep(400);
ok('guide warns: VGS above 20 V', (await warns()).some((w) => /destroys the gate/.test(w)), JSON.stringify(await warns()));
await volts('vg', 3.7);

// ---- by hand: a plug, the dial, and every view
await view('kit'); await shot('kit');
await pull(['m3r:b']);
await view('top'); await shot('panel');
await view('meters');
const spot = await G(async () => { const m = await import('/src/pege/mosfet/bench.ts'), w = await import('/src/lab3d/world.ts'), { pos, rotY } = m.MOSFET_SETUP.meters.m2; return w.rotateY([0, 27, 34], rotY, pos); });
const q = await G((p) => window.__pce3d.project(p), spot);
await page.mouse.click(q.x, q.y); await sleep(350);
ok('clicking the ID meter\'s dial turns it', (await G(() => window.__pce.store.getState().meters.m2.mode)) === 'A');
await meter('m2', { mode: 'MA' }); await shot('meters');
await view('vg'); await shot('vgs-supply');
ok('the views are named after this kit\'s supplies', /VGS supply/.test(await page.$eval('.view-toggle', (e) => e.textContent)));
await view('lab'); await shot('lab');

// ---- lab sheet: the lab's own readings, their graphs and the threshold estimated from the tangent
await G(() => { localStorage.setItem('vlab.pege.mosfet.obs.v1', JSON.stringify({ vt: '3.4', vdd: '10', rd: '', transfer: [['3', '0.01']], vgs: ['3.86', '', '', ''], drain: [['5', '4.84', '', '', '']] })); window.__vlab.lab.getState().set({ leftOpen: true }); });
await page.waitForSelector('input[aria-label="VGS 1"]', { timeout: 5000 });
const val = (l) => page.inputValue(`input[aria-label="${l}"]`);
ok('a sheet saved by the earlier version is kept', (await val('VGS 1')) === '3' && (await val('ID 1 of set 1')) === '4.84' && (await val('gate voltage of set 1')) === '3.86');
ok('no Result or Theory section', !(await page.$$eval('.pce-sheet h4', (h) => h.map((x) => x.textContent))).some((t) => /Result|Theory/i.test(t)));
ok('no estimate from one reading', (await page.textContent('[data-vt]')) === '—');
const fill = (l, v) => page.fill(`input[aria-label="${l}"]`, String(v));
for (const [k, [g, i]] of TRANSFER.entries()) { await fill(`VGS ${k + 1}`, g); await fill(`ID ${k + 1}`, i); }
await fill('gate voltage of set 2', 3.88);
for (const [k, v] of VDD.entries()) { await fill(`VDD ${k + 1}`, v); await fill(`ID ${k + 1} of set 1`, RUNS[3.86][k]); await fill(`ID ${k + 1} of set 2`, RUNS[3.88][k]); }
ok('tangent between 3.7 and 3.8 V meets ID = 0 at 3.58 V', (await page.textContent('[data-vt]')) === '3.58 V', await page.textContent('[data-vt]'));
ok('two graphs: 15 points, and two curves of 15 in two colours', JSON.stringify(await page.$$eval('.graph', (f) => f.map((g) => [g.querySelectorAll('.g-dot').length, new Set([...g.querySelectorAll('polyline')].map((p) => p.getAttribute('stroke'))).size]))) === '[[15,1],[30,2]]');
ok('the fields lie close together', (await page.$eval('table.tight tbody tr', (e) => e.getBoundingClientRect().height)) <= 22);
const view3 = async (sel, name) => { await page.$eval(sel, (e) => e.scrollIntoView({ block: 'start' })); await shot(name); };
await view3('.pce-sheet .section:has(table.tight)', 'sheet-transfer');
await view3('.pce-sheet .section:has(table.tight) ~ .section', 'sheet-drain');
await page.hover('.graph >> nth=1'); await page.$$eval('.graph', (g) => g[1].scrollIntoView({ block: 'end' }));
const dot = await page.$$eval('.graph', (g) => { const b = g[1].querySelectorAll('.g-dot')[12].getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; });
await page.mouse.move(dot[0], dot[1]); await sleep(150);
ok('the point under the pointer is written out, with VDD as typed', /40\.00 V, 28\.31 mA/.test(await page.textContent('.graph output')), await page.textContent('.graph output'));
await shot('sheet-graph');
const ticks = () => page.$$eval('.graph', (g) => [...g[1].querySelectorAll('text[text-anchor="middle"]:not(.g-name)')].map((t) => +t.textContent));
const tool = (name) => page.click(`.graph >> nth=1 >> button[aria-label="${name}"]`);
const whole = await ticks();
await page.mouse.move(dot[0], dot[1]); await page.keyboard.down('Control'); for (let k = 0; k < 4; k++) await page.mouse.wheel(0, -60); await page.keyboard.up('Control'); await sleep(200);
const near40 = await ticks(), moved = await page.$$eval('.graph', (g) => { const b = g[1].querySelectorAll('.g-dot')[12].getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; });
ok('Ctrl + wheel zooms about the pointer', whole[0] === 0 && whole.at(-1) === 50 && near40[0] > 20 && Math.hypot(moved[0] - dot[0], moved[1] - dot[1]) < 5,   // wheel events carry whole pixels, enlarged by the zoom
  JSON.stringify([whole, near40]));
await shot('sheet-zoom');
await page.mouse.move(dot[0] - 40, dot[1]); await page.mouse.down(); await page.mouse.move(dot[0] + 20, dot[1], { steps: 4 }); await page.mouse.up(); await sleep(150);
ok('dragging moves the zoomed graph', (await ticks())[0] < near40[0], JSON.stringify(await ticks()));
await tool('Show the whole graph'); ok('Reset shows the whole graph', JSON.stringify(await ticks()) === JSON.stringify(whole));
await tool('Zoom in'); ok('the + button zooms in', (await ticks()).at(-1) < 50, JSON.stringify(await ticks()));
await tool('Zoom out'); ok('the − button zooms back out', JSON.stringify(await ticks()) === JSON.stringify(whole));
const scrolled = () => page.$eval('.pce-sheet', (e) => { let n = e; while (n && n.scrollTop === 0) n = n.parentElement; return n?.scrollTop ?? 0; });
const before = await scrolled(); await page.mouse.move(dot[0], dot[1]); await page.mouse.wheel(0, -120); for (let k = 0; k < 12 && (await scrolled()) >= before; k++) await sleep(300);
ok('a plain wheel still scrolls the sheet', (await scrolled()) < before && JSON.stringify(await ticks()) === JSON.stringify(whole));
await G(() => localStorage.removeItem('vlab.pege.mosfet.obs.v1'));

ok('no page errors', !errors.length, errors.slice(0, 3).join(' | '));
console.log(fails ? `\n${fails} FAILED` : '\nall passed');
await browser.close();
process.exit(fails ? 1 : 0);
