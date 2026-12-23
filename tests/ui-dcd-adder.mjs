// DCD lab, Expt 4 (IC 7483: adder / subtractor, BCD adder): drives the running dev server (npm run dev) with the system
// Edge/Chrome via playwright-core. Usage: node tests/ui-dcd-adder.mjs [outDir] [shots]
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

await page.goto('http://localhost:5173/#/dcd/exp/bcdadder');
await page.waitForFunction(() => !!window.__pce?.dt && window.__pce.store.getState().exp === 'bcdadder', null, { timeout: 60000 });
await page.waitForSelector('.wf > ol > li', { timeout: 60000 });
await sleep(2000);
ok('top bar says DCD · Expt 4', (await page.$eval('.tb-exp', (e) => e.textContent)) === 'DCD · Expt 4');

const wire = (list, first) => page.evaluate(([l, n]) => { const g = () => window.__pce.store.getState(); return l.every(([a, b], i) => [['a', a], ['b', b]].every(([e, s]) => { g().pick(`c${n + i}:${e}`); return g().attach(`c${n + i}:${e}`, s); })); }, [list, first]);
const place = (z, type) => page.evaluate(([z, t]) => { const g = () => window.__pce.dt.store.getState(); g().take(t); g().lever(z); g().place(z); g().lever(z); }, [z, type]);
const reset = () => page.evaluate(() => { const s = window.__pce.store.getState(); for (const p of Object.values(s.plugs)) if (p.kind === 'sleeve' && p.attachedTo) { window.__pce.store.getState().pick(p.id); window.__pce.store.getState().drop([0, 0, 300]); } });
/** For each entry: sets the switches (bit n = switch n) and reads LEDs 0 to 7. Every read has its own, later bench time, as shown() keeps its result for 4 ms. */
const read = (list) => page.evaluate((all) => all.map((b) => {
  for (let n = 0; n < 12; n++) window.__pce.store.getState().setKnob(`sw${n}`, (b >> n) & 1);
  window.__t = (window.__t ?? performance.now() / 1000 + 1000) + 1;
  return window.__pce.dt.shown(window.__t).led.slice(0, 8);
}), list);
const done = () => page.$$eval('.wf > ol > li', (els) => els.map((e) => e.classList.contains('done')));

const p14 = (z, p) => `${z}.p${p > 7 ? p + 2 : p}`;
const power = () => page.evaluate(() => { const s = window.__pce.store.getState(); s.pick('mains'); s.attach('mains', 'wall'); s.setPowerSw(true); });
const steps = () => page.$$eval('.wf > ol > li', (els) => els.map((e) => [e.classList.contains('done'), e.textContent.slice(0, 40)]));

const A = [10, 8, 3, 1], B = [11, 7, 4, 16], S = [9, 6, 2, 15];
const bitsOf = (x, n = 5) => x.slice(0, n).reduce((v, b, i) => v | (b << i), 0);
await place('u1', '7483'); await power();

// ---- the IC itself: A on switches 0-3, B on 4-7, C0 on 8, sum and C4 on LEDs 0-4
const supply = [['vcc.1', 'u1.p5'], ['gnd.1', 'u1.p12']];
const sumLeds = [...S.map((p, i) => [`u1.p${p}`, `led.${i}`]), ['u1.p14', 'led.4']];
const aIn = A.map((p, i) => [`sw.${i}`, `u1.p${p}`]);
ok('7483 wired', await wire([...supply, ...aIn, ...B.map((p, i) => [`sw.${4 + i}`, `u1.p${p}`]), ['sw.8', 'u1.p13'], ...sumLeds], 1));
const all = Array.from({ length: 512 }, (_, k) => k);
let r = await read(all);
let bad = all.filter((k) => bitsOf(r[k]) !== (k & 15) + ((k >> 4) & 15) + (k >> 8));
ok('C4 and the sum are A + B + C0 for all 512 inputs', !bad.length, bad.slice(0, 4).join());

// ---- adder / subtractor: B through a 7486 with M (switch 8), M to C0
await reset(); await place('u2', '7486');
const X = [[1, 2, 3], [4, 5, 6], [9, 10, 8], [12, 13, 11]];
const addSub = [...supply, ['vcc.2', p14('u2', 14)], ['gnd.2', p14('u2', 7)], ...aIn, ...sumLeds,
  ...X.flatMap(([i, m, o], k) => [[`sw.${4 + k}`, p14('u2', i)], [k ? p14('u2', X[k - 1][1]) : 'sw.8', p14('u2', m)], [p14('u2', o), `u1.p${B[k]}`]]), ['sw.8', 'u1.p13']];
ok(`adder / subtractor wired (${addSub.length} cords)`, await wire(addSub, 1));
r = await read(all);
bad = all.filter((k) => { const a = k & 15, b = (k >> 4) & 15; return bitsOf(r[k]) !== (k >> 8 ? a + 16 - b : a + b); });
ok('M = 0 adds, M = 1 subtracts (all 512 cases)', !bad.length, bad.slice(0, 4).join());
for (const [a, b, m] of [[3, 4, 0], [9, 12, 0], [9, 4, 1], [4, 9, 1]]) { await read([a | (b << 4) | (m << 8)]); await sleep(150); }
ok('guide: adder / subtractor recognised and verified', (await steps()).slice(0, 5).every(([d]) => d), JSON.stringify(await steps()));
ok('guide: no BCD adder claimed yet', !(await steps())[5][0]);
ok('guide: no warnings', !(await page.$$eval('.wf-warn, .wf .warn', (e) => e.map((x) => x.textContent))).length);
if (shots) await page.screenshot({ path: `${out}/dcd-addsub.png` });

// ---- 1-digit BCD adder on two 7483s, a 7408 and a 7432, result on the displays
await reset(); await page.evaluate(() => { const g = () => window.__pce.dt.store.getState(); g().lever('u2'); g().lift('u2'); g().putBack(); g().lever('u2'); });
await place('u2', '7483'); await place('u4', '7408'); await place('u5', '7432');
const s1 = S.map((p) => `u1.p${p}`), carry = p14('u5', 6);
const bcd = [...supply, ['vcc.2', 'u2.p5'], ['gnd.2', 'u2.p12'], ['vcc.3', p14('u4', 14)], ['gnd.3', p14('u4', 7)], ['vcc.4', p14('u5', 14)], ['gnd.4', p14('u5', 7)],
  ...aIn, ...B.map((p, i) => [`sw.${4 + i}`, `u1.p${p}`]), ['gnd.1', 'u1.p13'], ...A.map((p, i) => [s1[i], `u2.p${p}`]),
  [s1[3], p14('u4', 1)], [s1[2], p14('u4', 2)], [p14('u4', 1), p14('u4', 4)], [s1[1], p14('u4', 5)], [p14('u4', 3), p14('u5', 1)], [p14('u4', 6), p14('u5', 2)], [p14('u5', 3), p14('u5', 4)], ['u1.p14', p14('u5', 5)],
  [carry, 'u2.p4'], ['u2.p4', 'u2.p7'], ['gnd.2', 'u2.p11'], ['gnd.5', 'u2.p16'], ['gnd.5', 'u2.p13'],
  ...['a', 'b', 'c', 'd'].map((d, i) => [`u2.p${S[i]}`, `seg.r.${d}`]), [carry, 'seg.l.a'], ['gnd.6', 'seg.l.b'], ['gnd.6', 'seg.l.c'], ['gnd.6', 'seg.l.d']];
ok(`BCD adder with the result on both displays wired (${bcd.length} cords)`, await wire(bcd, 1));
const SEG = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'cdefg', 'abc', 'abcdefg', 'abcfg'];
const digits = await page.evaluate(() => { const o = []; for (let a = 0; a < 10; a++) for (let b = 0; b < 10; b++) { const v = a | (b << 4); for (let n = 0; n < 12; n++) window.__pce.store.getState().setKnob(`sw${n}`, (v >> n) & 1); window.__t += 1; const s = window.__pce.dt.shown(window.__t).seg; o.push([a, b, s.l, s.r]); } return o; });
bad = digits.filter(([a, b, l, x]) => SEG.indexOf(l) * 10 + SEG.indexOf(x) !== a + b);
ok('the displays show a + b for all 100 pairs of digits', !bad.length, JSON.stringify(bad.slice(0, 3)));
for (const [a, b] of [[4, 5], [7, 6], [9, 9]]) { await read([a | (b << 4)]); await sleep(150); }
ok('guide: every step ticked', (await steps()).every(([d]) => d), JSON.stringify(await steps()));
await read([12 | (3 << 4)]); await sleep(150);
ok('guide: warns that 12 is not a BCD digit', (await page.$eval('.board-view', (e) => e.textContent)).includes('is not a BCD digit'));
const cost = await page.evaluate(() => { const g = window.__pce, s = g.store.getState(), d = g.dt.store.getState(), runs = []; for (let i = 0; i < 10; i++) { const t = performance.now(); g.dt.findBinaryAdders(s.plugs, d.ics, true); runs.push(performance.now() - t); } return runs.sort((a, b) => a - b)[2]; });
ok('recognising the circuit is quick', cost < 60, `${cost.toFixed(1)} ms`);
if (shots) { await page.evaluate(() => window.__pce.store.getState().setView('lab')); await sleep(1500); await page.screenshot({ path: `${out}/dcd-bcd.png` }); }
// all 48 cords lie on the desk after a reset
await page.goto('http://localhost:5173/#/dcd/exp/jk'); await sleep(1500);
if (shots) await page.screenshot({ path: `${out}/dcd-bench.png` });
ok('no page errors', !errors.length, errors.slice(0, 2).join(' | '));
await browser.close();
console.log(fails ? `\n${fails} check(s) FAILED` : '\nall checks passed');
process.exit(fails ? 1 : 0);
