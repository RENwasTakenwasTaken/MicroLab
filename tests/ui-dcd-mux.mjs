// DCD lab, Expt 2 (IC 74153 multiplexer): drives the running dev server (npm run dev) with the system
// Edge/Chrome via playwright-core. Usage: node tests/ui-dcd-mux.mjs [outDir] [shots]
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
let fails = 0;
const ok = (n, c, d = '') => { console.log(`${c ? '  PASS' : '  FAIL'}  ${n}${d ? '  — ' + d : ''}`); if (!c) fails++; };
const sleep = (ms) => page.waitForTimeout(ms);

await page.goto('http://localhost:5173/#/dcd/exp/mux');
await page.waitForFunction(() => !!window.__pce?.dt && window.__pce.store.getState().exp === 'mux', null, { timeout: 60000 });
await page.waitForSelector('.wf > ol > li', { timeout: 60000 });
await sleep(2000);
ok('top bar says DCD · Expt 2', (await page.$eval('.tb-exp', (e) => e.textContent)) === 'DCD · Expt 2');
ok('the guide is the multiplexer one', (await page.$eval('.wf > ol', (e) => e.textContent)).includes('74153'));

const wire = (list, first) => page.evaluate(([l, n]) => { const g = () => window.__pce.store.getState(); return l.every(([a, b], i) => [['a', a], ['b', b]].every(([e, s]) => { g().pick(`c${n + i}:${e}`); return g().attach(`c${n + i}:${e}`, s); })); }, [list, first]);
const place = (z, type) => page.evaluate(([z, t]) => { const g = () => window.__pce.dt.store.getState(); g().take(t); g().lever(z); g().place(z); g().lever(z); }, [z, type]);
const reset = () => page.evaluate(() => { const s = window.__pce.store.getState(); for (const p of Object.values(s.plugs)) if (p.kind === 'sleeve' && p.attachedTo) { window.__pce.store.getState().pick(p.id); window.__pce.store.getState().drop([0, 0, 300]); } });
/** For each entry: sets the switches (bit n = switch n) and reads LEDs 0 and 1. Every read has its own, later bench time, as shown() keeps its result for 4 ms. */
const read = (list) => page.evaluate((all) => all.map((b) => {
  for (let n = 0; n < 12; n++) window.__pce.store.getState().setKnob(`sw${n}`, (b >> n) & 1);
  window.__t = (window.__t ?? performance.now() / 1000 + 1000) + 1;
  return window.__pce.dt.shown(window.__t).led.slice(0, 2);
}), list);
const done = () => page.$$eval('.wf > ol > li', (els) => els.map((e) => e.classList.contains('done')));

await place('u1', '74153');
await page.evaluate(() => { const s = window.__pce.store.getState(); s.pick('mains'); s.attach('mains', 'wall'); s.setPowerSw(true); });

// ---- the IC itself: sw0 = A, sw1 = B, sw2 = 1G, sw3 = 2G, sw4-7 = 1C0-1C3, sw8-11 = 2C0-2C3
ok('74153 wired', await wire([['vcc.1', 'u1.p16'], ['gnd.1', 'u1.p8'], ['sw.0', 'u1.p14'], ['sw.1', 'u1.p2'], ['sw.2', 'u1.p1'], ['sw.3', 'u1.p15'],
  ['sw.4', 'u1.p6'], ['sw.5', 'u1.p5'], ['sw.6', 'u1.p4'], ['sw.7', 'u1.p3'], ['sw.8', 'u1.p10'], ['sw.9', 'u1.p11'], ['sw.10', 'u1.p12'], ['sw.11', 'u1.p13'], ['u1.p7', 'led.0'], ['u1.p9', 'led.1']], 1));
const cases = [];
for (let c = 0; c < 16; c++) for (let hot = 0; hot < 8; hot++) for (const inv of [0, 255]) cases.push(c | (((1 << hot) ^ inv) << 4));
const got = await read(cases);
const bad = cases.flatMap((v, i) => {
  const data = v >> 4, sel = v & 3, want = [v & 4 ? 0 : (data >> sel) & 1, v & 8 ? 0 : (data >> (4 + sel)) & 1];
  return got[i][0] === want[0] && got[i][1] === want[1] ? [] : [`${v}: ${got[i]} not ${want}`];
});
ok('both halves select C0 to C3 by BA, and a HIGH strobe forces 0 (256 cases)', !bad.length, bad.slice(0, 3).join(' | '));
// the guide follows the bench as it is drawn, so step the select lines at a student's pace
for (let k = 0; k < 4; k++) { await read([k]); await sleep(120); }
ok('guide: every step ticked', (await done()).every(Boolean), JSON.stringify(await done()));
if (shots) await page.screenshot({ path: `${out}/dcd-mux.png` });

// ---- 8:1 MUX: S2 to 1G, NOT S2 to 2G, 1Y OR 2Y to an LED; data D0-D7 = 1 0 0 1 0 1 1 0 from VCC / GND
await reset(); await place('u2', '7404'); await place('u3', '7432');
const D = [1, 0, 0, 1, 0, 1, 1, 0], pins = [6, 5, 4, 3, 10, 11, 12, 13];
let v = 0, g = 0;
const rail = (d) => (d ? `vcc.${3 + (v++ >> 1)}` : `gnd.${3 + (g++ >> 1)}`);
ok('8:1 MUX wired', await wire([['vcc.1', 'u1.p16'], ['gnd.1', 'u1.p8'], ['vcc.1', 'u2.p16'], ['gnd.1', 'u2.p7'], ['vcc.2', 'u3.p16'], ['gnd.2', 'u3.p7'],
  ['sw.0', 'u1.p14'], ['sw.1', 'u1.p2'], ['sw.2', 'u1.p1'], ['sw.2', 'u2.p1'], ['u2.p2', 'u1.p15'], ['u1.p7', 'u3.p1'], ['u1.p9', 'u3.p2'], ['u3.p3', 'led.0'],
  ...D.map((d, i) => [rail(d), `u1.p${pins[i]}`])], 1));
const y = (await read([0, 1, 2, 3, 4, 5, 6, 7])).map((r) => r[0]).join('');
ok('8:1 MUX passes D0 to D7 in turn', y === D.join(''), y);

// ---- Expt 1 still has its own guide
await page.goto('http://localhost:5173/#/dcd/exp/gates');
await page.waitForFunction(() => window.__pce.store.getState().exp === 'gates');
await sleep(800);
ok('Expt 1 shows its own guide, with a fresh bench', (await page.$eval('.wf > ol', (e) => e.textContent)).includes('Half adder') && !(await done()).some(Boolean));
ok('no page errors', !errors.length, errors.slice(0, 2).join(' | '));
await browser.close();
console.log(fails ? `\n${fails} check(s) FAILED` : '\nall checks passed');
process.exit(fails ? 1 : 0);
