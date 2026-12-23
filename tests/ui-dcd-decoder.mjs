// DCD lab, Expt 3 (IC 74138 decoder): drives the running dev server (npm run dev) with the system
// Edge/Chrome via playwright-core. Usage: node tests/ui-dcd-decoder.mjs [outDir] [shots]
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

await page.goto('http://localhost:5173/#/dcd/exp/decoder');
await page.waitForFunction(() => !!window.__pce?.dt && window.__pce.store.getState().exp === 'decoder', null, { timeout: 60000 });
await page.waitForSelector('.wf > ol > li', { timeout: 60000 });
await sleep(2000);
ok('top bar says DCD · Expt 3', (await page.$eval('.tb-exp', (e) => e.textContent)) === 'DCD · Expt 3');
ok('the guide is the decoder one', (await page.$eval('.wf > ol', (e) => e.textContent)).includes('74138'));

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

await place('u1', '74138');
await page.evaluate(() => { const s = window.__pce.store.getState(); s.pick('mains'); s.attach('mains', 'wall'); s.setPowerSw(true); });

// ---- the IC itself: sw0-2 = A B C, sw3 = G1, sw4 = G2A, sw5 = G2B, Y0-Y7 on LEDs 0-7
const Y = [15, 14, 13, 12, 11, 10, 9, 7].map((p) => `u1.p${p}`);
ok('74138 wired', await wire([['vcc.1', 'u1.p16'], ['gnd.1', 'u1.p8'], ['sw.0', 'u1.p1'], ['sw.1', 'u1.p2'], ['sw.2', 'u1.p3'], ['sw.3', 'u1.p6'], ['sw.4', 'u1.p4'], ['sw.5', 'u1.p5'], ...Y.map((y, i) => [y, `led.${i}`])], 1));
const cases = Array.from({ length: 64 }, (_, k) => k), got = await read(cases);
const bad = cases.flatMap((v, i) => {
  const want = Array.from({ length: 8 }, (_, n) => ((v >> 3) === 1 && n === (v & 7) ? 0 : 1)).join('');
  return got[i].join('') === want ? [] : [`${v}: ${got[i].join('')} not ${want}`];
});
ok('only the output numbered CBA goes LOW, and only when enabled (all 64 input combinations)', !bad.length, bad.slice(0, 3).join(' | '));
// the guide follows the bench as it is drawn, so step the inputs at a student's pace
for (let k = 0; k < 8; k++) { await read([8 | k]); await sleep(120); }
ok('guide: every step ticked', (await done()).every(Boolean), JSON.stringify(await done()));
if (shots) await page.screenshot({ path: `${out}/dcd-decoder.png` });

/** Sum of four minterms: two 7408 ANDs and a 7400 NAND to an LED. Pins are IC pins; a 14-pin IC's 8-14 sit on socket pins 10-16. */
const p14 = (z, p) => `${z}.p${p > 7 ? p + 2 : p}`;
const GATE = [[1, 2, 3], [4, 5, 6], [9, 10, 8], [12, 13, 11]];
const ands = [...GATE.map((g) => ['u2', g]), ...GATE.map((g) => ['u3', g])];
const sum = (k, m, led) => {
  const [[za, a], [zb, b]] = [ands[2 * k], ands[2 * k + 1]], n = GATE[k];
  return [[Y[m[0]], p14(za, a[0])], [Y[m[1]], p14(za, a[1])], [Y[m[2]], p14(zb, b[0])], [Y[m[3]], p14(zb, b[1])], [p14(za, a[2]), p14('u4', n[0])], [p14(zb, b[2]), p14('u4', n[1])], [p14('u4', n[2]), `led.${led}`]];
};
const base = [['vcc.1', 'u1.p16'], ['gnd.1', 'u1.p8'], ['vcc.1', 'u1.p6'], ['gnd.1', 'u1.p4'], ['gnd.2', 'u1.p5'], ['sw.0', 'u1.p1'], ['sw.1', 'u1.p2'], ['sw.2', 'u1.p3'],
  ...['u2', 'u3', 'u4'].flatMap((z, i) => [[`vcc.${3 + i}`, p14(z, 14)], [`gnd.${3 + i}`, p14(z, 7)]])];
await place('u2', '7408'); await place('u3', '7408'); await place('u4', '7400');
const eight = [0, 1, 2, 3, 4, 5, 6, 7], bits = (k) => [(k >> 2) & 1, (k >> 1) & 1, k & 1];

// ---- full adder and full subtractor together: A B Cin on C B A
await reset();
const addSub = [...base, ...sum(0, [1, 2, 4, 7], 0), ...sum(1, [3, 5, 6, 7], 1), ...sum(2, [1, 2, 3, 7], 2)];
ok(`full adder and subtractor wired (${addSub.length} cords)`, await wire(addSub, 1));
let r = await read(eight);
ok('sum, carry and borrow are right for all eight rows', eight.every((k) => { const [a, b, c] = bits(k); return r[k][0] === (a + b + c) % 2 && r[k][1] === +(a + b + c > 1) && r[k][2] === +(a - b - c < 0); }), r.map((x) => x.slice(0, 3).join('')).join(' '));

// ---- Gray to binary, then binary to Gray: the MSB goes straight through
const converter = async (mid, low) => { await reset(); return (await wire([...base, ['sw.2', 'led.2'], ...sum(0, low, 0), ...sum(1, mid, 1)], 1)) && (await read(eight)).map((x) => x[2] * 4 + x[1] * 2 + x[0]); };
r = await converter([2, 3, 4, 5], [1, 2, 4, 7]);
ok('Gray to binary', !!r && eight.every((b) => r[b ^ (b >> 1)] === b), String(r));
r = await converter([2, 3, 4, 5], [1, 2, 5, 6]);
ok('binary to Gray', !!r && eight.every((b) => r[b] === (b ^ (b >> 1))), String(r));

// ---- Expt 1 still has its own guide
await page.goto('http://localhost:5173/#/dcd/exp/gates');
await page.waitForFunction(() => window.__pce.store.getState().exp === 'gates');
await sleep(800);
ok('Expt 1 shows its own guide, with a fresh bench', (await page.$eval('.wf > ol', (e) => e.textContent)).includes('Half adder') && !(await done()).some(Boolean));
ok('no page errors', !errors.length, errors.slice(0, 2).join(' | '));
await browser.close();
console.log(fails ? `\n${fails} check(s) FAILED` : '\nall checks passed');
process.exit(fails ? 1 : 0);
