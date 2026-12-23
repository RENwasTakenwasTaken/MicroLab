// DCD lab, Expts 5 to 7 (7476, 7490, 74191, 74194): drives the running dev server (npm run dev) with the system
// Edge/Chrome via playwright-core. Usage: node tests/ui-dcd-seq.mjs [outDir] [shots]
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

await page.goto('http://localhost:5173/#/dcd/exp/jk');
await page.waitForFunction(() => !!window.__pce?.dt && window.__pce.store.getState().exp === 'jk', null, { timeout: 60000 });
await page.waitForSelector('.wf > ol > li', { timeout: 60000 });
await sleep(2000);
ok('top bar says DCD · Expt 5', (await page.$eval('.tb-exp', (e) => e.textContent)) === 'DCD · Expt 5');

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

const go = async (exp) => { await page.goto('http://localhost:5173/#/dcd'); await sleep(400); await page.goto(`http://localhost:5173/#/dcd/exp/${exp}`); await page.waitForFunction((e) => window.__pce.store.getState().exp === e, exp); await sleep(900); };
const clear = () => page.evaluate(() => { const g = () => window.__pce.dt.store.getState(); for (const z of ['u1', 'u2', 'u3', 'u4', 'u5', 'u6']) if (g().ics[z]) { g().lever(z); g().lift(z); g().putBack(); g().lever(z); } });
/** Random single switch changes; the LEDs after each. `idle` is the switch word to start from. */
const walk = (n, width, idle) => page.evaluate(([n, width, idle]) => {
  let x = 12345, w = idle; const rnd = () => (x = (x * 1103515245 + 12345) & 0x7fffffff) >> 8, out = [];
  for (let i = -1; i < n; i++) {
    if (i >= 0) w ^= 1 << (rnd() % width);
    for (let k = 0; k < 12; k++) window.__pce.store.getState().setKnob(`sw${k}`, (w >> k) & 1);
    window.__t = (window.__t ?? performance.now() / 1000 + 1000) + 1;
    out.push([w, window.__pce.dt.shown(window.__t).led.map(Math.round)]);
  }
  return out;
}, [n, width, idle]);
/** Compares a walk with a model: model(state, w, was) gives [state, expected LED word as an array]. */
const check = (name, log, start, model) => {
  let st = start, was = log[0][0], bad = null;
  log.forEach(([w, led], i) => { const [n, want] = model(st, w, was); st = n; was = w; if (!bad && want.some((v, k) => v !== led[k])) bad = `step ${i}: switches ${w.toString(2)}, LEDs ${led.slice(0, want.length).join('')} not ${want.join('')}`; });
  ok(name, !bad, bad ?? `${log.length} steps`);
};
const b = (w, i) => (w >> i) & 1, fall = (w, was, i) => b(was, i) && !b(w, i), rise = (w, was, i) => !b(was, i) && b(w, i);
const cycles = () => page.evaluate(() => window.__pce.dt.running().cycles.map((c) => ({ source: c.source, period: c.period, q: c.q })));
/** Pulses a switch n times, slowly enough for the guide to look. The board is read after each change, so a slow test computer cannot skip one. */
const pulse = async (sw, n) => { for (let i = 0; i < n; i++) for (const v of [1, 0]) { await page.evaluate(async ([s, v]) => { window.__pce.store.getState().setKnob(`sw${s}`, v); await new Promise((r) => setTimeout(r, 12)); window.__pce.dt.shown(); }, [sw, v]); await sleep(v ? 60 : 380); } };
const setSw = (sw, v) => page.evaluate(async ([s, v]) => { window.__pce.store.getState().setKnob(`sw${s}`, v); await new Promise((r) => setTimeout(r, 12)); window.__pce.dt.shown(); }, [sw, v]);
const zero = () => page.evaluate(() => { for (let n = 0; n < 12; n++) window.__pce.store.getState().setKnob(`sw${n}`, 0); });

// ============ the ICs against models written here
await power();
await place('u1', '7476');
await wire([['vcc.1', 'u1.p5'], ['gnd.1', 'u1.p13'], ...[1, 2, 3, 4, 16, 6, 7, 8, 9, 12].map((p, i) => [`sw.${i}`, `u1.p${p}`]), ...[15, 14, 11, 10].map((p, i) => [`u1.p${p}`, `led.${i}`])], 1);
const ff = (q, w, was, o) => { const [ck, pre, clr, j, k] = [0, 1, 2, 3, 4].map((i) => i + o); let v = q; if (fall(w, was, ck)) v = b(w, j) && b(w, k) ? 1 - v : b(w, j) ? 1 : b(w, k) ? 0 : v; if (!b(w, pre)) v = 1; else if (!b(w, clr)) v = 0; const both = !b(w, pre) && !b(w, clr); return [v, both ? [1, 1] : [v, 1 - v]]; };
check('7476: both flip-flops follow J, K, CLK, PRE and CLR', await walk(1500, 10, 0b0001000010), [0, 0], ([p, q], w, was) => { const x = ff(p, w, was, 0), y = ff(q, w, was, 5); return [[x[0], y[0]], [...x[1], ...y[1]]]; });

await reset(); await clear(); await place('u1', '7490');
await wire([['vcc.1', 'u1.p5'], ['gnd.1', p14('u1', 10)], ...[14, 1, 2, 3, 6, 7].map((p, i) => [`sw.${i}`, p14('u1', p)]), ...[12, 9, 8, 11].map((p, i) => [p14('u1', p), `led.${i}`])], 1);
check('7490: divide by 2, divide by 5, reset to 0 and set to 9', await walk(2500, 6, 0b001100), [0, 0], ([a, c], w, was) => {
  if (fall(w, was, 0)) a ^= 1; if (fall(w, was, 1)) c = (c + 1) % 5;
  if (b(w, 4) && b(w, 5)) [a, c] = [1, 4]; else if (b(w, 2) && b(w, 3)) [a, c] = [0, 0];
  return [[a, c], [a, c & 1, (c >> 1) & 1, c >> 2]];
});

await reset(); await clear(); await place('u1', '74191');
await wire([['vcc.1', 'u1.p16'], ['gnd.1', 'u1.p8'], ...[14, 4, 5, 11, 15, 1, 10, 9].map((p, i) => [`sw.${i}`, `u1.p${p}`]), ...[3, 2, 6, 7, 12, 13].map((p, i) => [`u1.p${p}`, `led.${i}`])], 1);
check('74191: counts up and down, enable, load, MAX/MIN and ripple clock', await walk(2500, 8, 0), 0, (q, w, was) => {
  if (!b(w, 3)) q = (w >> 4) & 15; else if (rise(w, was, 0) && !b(w, 1)) q = (q + (b(w, 2) ? -1 : 1) + 16) % 16;
  const end = q === (b(w, 2) ? 0 : 15);
  return [q, [b(q, 0), b(q, 1), b(q, 2), b(q, 3), +end, end && !b(w, 1) && !b(w, 0) ? 0 : 1]];
});

await reset(); await clear(); await place('u1', '74194');
await wire([['vcc.1', 'u1.p16'], ['gnd.1', 'u1.p8'], ...[11, 1, 9, 10, 2, 7, 3, 4, 5, 6].map((p, i) => [`sw.${i}`, `u1.p${p}`]), ...[15, 14, 13, 12].map((p, i) => [`u1.p${p}`, `led.${i}`])], 1);
check('74194: hold, shift right, shift left, load, clear', await walk(2500, 10, 0b10), [0, 0, 0, 0], (q, w, was) => {
  if (!b(w, 1)) q = [0, 0, 0, 0]; else if (rise(w, was, 0)) q = b(w, 3) ? (b(w, 2) ? [6, 7, 8, 9].map((i) => b(w, i)) : [q[1], q[2], q[3], b(w, 5)]) : b(w, 2) ? [b(w, 4), q[0], q[1], q[2]] : q;
  return [q, q];
});

// ============ Expt 5: one flip-flop, then a synchronous MOD-8 and a ripple MOD-10
await go('jk'); await power(); await place('u1', '7476');
await wire([['vcc.1', 'u1.p5'], ['gnd.1', 'u1.p13'], ['vcc.1', 'u1.p2'], ['sw.3', 'u1.p3'], ['sw.0', 'u1.p1'], ['sw.1', 'u1.p4'], ['sw.2', 'u1.p16'], ['u1.p15', 'led.0']], 1);
await setSw(3, 1);
for (const [j, k] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { await setSw(1, j); await setSw(2, k); await pulse(0, 1); }
ok('guide: J-K table ticked', (await steps()).slice(0, 5).every(([d]) => d), JSON.stringify(await steps()));
await reset(); await place('u2', '7476'); await place('u4', '7408'); await zero(); await setSw(3, 1);
// Q0 = u1 half 1, Q1 = u1 half 2, Q2 = u2 half 1; common clock on switch 0
const jkSupply = [['vcc.1', 'u1.p5'], ['gnd.1', 'u1.p13'], ['vcc.2', 'u2.p5'], ['gnd.2', 'u2.p13'], ['vcc.3', p14('u4', 14)], ['gnd.3', p14('u4', 7)]];
const qLeds = [['u1.p15', 'led.0'], ['u1.p11', 'led.1'], ['u2.p15', 'led.2']];
ok('synchronous counter wired', await wire([...jkSupply, ...qLeds, ['sw.0', 'u1.p1'], ['u1.p1', 'u1.p6'], ['u1.p6', 'u2.p1'], ['sw.3', 'u1.p3'], ['u1.p3', 'u1.p8'], ['u1.p8', 'u2.p3'],
  ['u1.p15', 'u1.p9'], ['u1.p9', 'u1.p12'], ['u1.p12', p14('u4', 1)], ['u1.p11', p14('u4', 2)], [p14('u4', 3), 'u2.p4'], ['u2.p4', 'u2.p16']], 1));
await sleep(400);
let c = await cycles();
ok('it is MOD-8', c.length === 1 && c[0].period === 8, JSON.stringify(c.map((x) => x.period)));
ok('guide says MOD-8, counts up, L2 first', (await page.$eval('.wf > ol', (e) => e.textContent)).includes('MOD-8, counts up (LEDs, MSB first: L2 L1 L0)'));
await pulse(0, 8);
ok('guide: every step of Expt 5 ticked', (await steps()).every(([d]) => d), JSON.stringify(await steps()));
if (shots) await page.screenshot({ path: `${out}/dcd-jk.png` });
await reset(); await zero();
// ripple counter on four halves, cleared at 1010 through a NAND of Q3 and Q1, on the 1 Hz clock
await place('u5', '7400');
ok('ripple MOD-10 wired', await wire([...jkSupply, ['vcc.4', p14('u5', 14)], ['gnd.4', p14('u5', 7)], ...qLeds, ['u2.p11', 'led.3'], ['clk.out', 'u1.p1'], ['led.0', 'u1.p6'], ['led.1', 'u2.p1'], ['led.2', 'u2.p6'],
  ['led.3', p14('u5', 1)], ['led.1', p14('u5', 2)], [p14('u5', 3), 'u1.p3'], ['u1.p3', 'u1.p8'], ['u1.p8', 'u2.p3'], ['u2.p3', 'u2.p8']], 1));
await sleep(400); c = await cycles();
ok('the astable clock runs it as MOD-10', c.length === 1 && c[0].source === 'clk' && c[0].period === 10, JSON.stringify(c.map((x) => [x.source, x.period])));
// the real clock: read the LEDs for five seconds
const from = Date.now(), seen = []; for (let i = 0; i < 25; i++) { seen.push(await page.evaluate(() => { const l = window.__pce.dt.shown().led; return l[0] + 2 * l[1] + 4 * l[2] + 8 * l[3]; })); await sleep(200); }
const runs = seen.filter((v, i) => !i || v !== seen[i - 1]);
ok('at 1 Hz it counts one by one', Math.abs(runs.length - 1 - (Date.now() - from) / 1000) < 2 && runs.every((v, i) => !i || v === (runs[i - 1] + 1) % 10), runs.join());
// 1 kHz: 100 ms later the picture has gone 100 periods on
const fast = await page.evaluate(() => { const g = window.__pce, s = g.store.getState(); s.setKnob('clk1k', 1); g.dt.shown(5e4); const each = []; let l; for (let i = 1; i <= 60; i++) { const t0 = performance.now(); l = g.dt.shown(5e4 + i / 60).led; each.push(performance.now() - t0); } const ms = each.sort((a, b) => a - b)[15]; s.setKnob('clk1k', 0); return { ms, l: l.slice(0, 4) }; });
ok('at 1 kHz the LEDs glow part-lit, and a picture is worked out quickly', fast.l.every((v) => v > 0.05 && v < 0.95) && fast.ms < 6, `${fast.ms.toFixed(2)} ms, ${fast.l.map((v) => v.toFixed(2))}`);

// ============ Expt 6
await go('counters'); await power(); await place('u1', '7490');
const S90 = (z, i) => [[`vcc.${i}`, `${z}.p5`], [`gnd.${i}`, p14(z, 10)], [p14(z, 12), `${z}.p1`]], Q90 = [12, 9, 8, 11];
const seg = (z, side) => Q90.map((p, i) => [p14(z, p), `seg.${side}.${'abcd'[i]}`]);
await wire([...S90('u1', 1), ...seg('u1', 'r'), ['sw.0', p14('u1', 14)]], 1); await sleep(400);
ok('guide: warns about open reset inputs', (await page.$eval('.board-view', (e) => e.textContent)).includes('held reset to 0'));
await reset(); await zero();
await wire([...S90('u1', 1), ...seg('u1', 'r'), ['sw.0', p14('u1', 14)], ['gnd.2', 'u1.p2'], ['gnd.2', 'u1.p6']], 1); await sleep(400);
c = await cycles(); ok('7490 alone is MOD-10', c[0]?.period === 10); await pulse(0, 10);
await reset(); await zero();
await wire([...S90('u1', 1), ...seg('u1', 'r'), ['sw.0', p14('u1', 14)], ['gnd.2', 'u1.p6'], ['seg.r.b', 'u1.p2'], ['seg.r.c', 'u1.p3']], 1); await sleep(400);
c = await cycles(); ok('QB and QC to R0 make it MOD-6', c[0]?.period === 6, String(c[0]?.period)); await pulse(0, 6);
await reset(); await zero(); await place('u2', '7490'); await place('u4', '7408');
// MOD-24: units QC (4) and tens QB (2) reset both
ok('MOD-24 wired', await wire([...S90('u1', 1), ...seg('u1', 'r'), ...S90('u2', 3), ...seg('u2', 'l'), ['sw.0', p14('u1', 14)], ['seg.r.d', p14('u2', 14)], ['gnd.2', 'u1.p6'], ['gnd.2', 'u2.p6'], ['seg.r.c', 'u1.p2'], ['u1.p2', 'u2.p2'], ['seg.l.b', 'u1.p3'], ['u1.p3', 'u2.p3']], 1)); await sleep(500);
c = await cycles(); ok('two 7490s count MOD-24', c[0]?.period === 24, String(c[0]?.period));
await pulse(0, 3);
await reset(); await zero(); await place('u3', '74191'); await place('u5', '7400');
const S191 = [['vcc.5', 'u3.p16'], ['gnd.5', 'u3.p8'], ['gnd.5', 'u3.p4'], ['sw.0', 'u3.p14'], ['sw.1', 'u3.p5'], ...[3, 2, 6, 7].map((p, i) => [`u3.p${p}`, `led.${i}`])];
await wire([...S191, ['vcc.6', 'u3.p11']], 1); await sleep(400);
c = await cycles(); ok('74191 counts MOD-16 up', c[0]?.period === 16); await setSw(1, 1); await sleep(500); await setSw(1, 0);
await reset(); await zero();
// up MOD-12: 1100 loads 0000
await wire([...S191, ['vcc.4', p14('u5', 14)], ['gnd.4', p14('u5', 7)], ['led.3', p14('u5', 1)], ['led.2', p14('u5', 2)], [p14('u5', 3), 'u3.p11'], ...[15, 1, 10, 9].map((p, i) => [`gnd.${1 + i}`, `u3.p${p}`])], 1); await sleep(500);
c = await cycles(); ok('with LOAD at 1100 it is MOD-12', c[0]?.period === 12, String(c[0]?.period));
ok('guide: every step of Expt 6 ticked', (await steps()).every(([d]) => d), JSON.stringify(await steps()));
if (shots) await page.screenshot({ path: `${out}/dcd-counters.png` });

// ============ Expt 7
await go('shift'); await power(); await place('u1', '74194');
const S194 = [['vcc.1', 'u1.p16'], ['gnd.1', 'u1.p8'], ['sw.0', 'u1.p11'], ['sw.1', 'u1.p1'], ['sw.2', 'u1.p9'], ['sw.3', 'u1.p10'], ...[15, 14, 13, 12].map((p, i) => [`u1.p${p}`, `led.${3 - i}`])];
await wire([...S194, ['vcc.2', 'u1.p3'], ['gnd.2', 'u1.p4'], ['gnd.2', 'u1.p5'], ['gnd.2', 'u1.p6'], ['led.0', 'u1.p2']], 1);
await setSw(1, 1); await setSw(2, 1); await setSw(3, 1); await pulse(0, 1); await setSw(3, 0); await sleep(300);
c = await cycles(); ok('ring counter goes round in 4', c[0]?.period === 4, String(c[0]?.period)); await pulse(0, 4);
await reset(); await place('u4', '7404'); await zero(); await setSw(1, 0); await setSw(2, 1);
await wire([...S194, ['vcc.3', p14('u4', 14)], ['gnd.3', p14('u4', 7)], ['led.0', p14('u4', 1)], [p14('u4', 2), 'u1.p2']], 1); await sleep(200); await setSw(1, 1); await sleep(300);
c = await cycles(); ok('twisted ring counter goes round in 8', c[0]?.period === 8, JSON.stringify(c)); await pulse(0, 8);
ok('guide: every step of Expt 7 ticked', (await steps()).every(([d]) => d), JSON.stringify(await steps()));
if (shots) await page.screenshot({ path: `${out}/dcd-shift.png` });
ok('no page errors', !errors.length, errors.slice(0, 2).join(' | '));
await browser.close();
console.log(fails ? `\n${fails} check(s) FAILED` : '\nall checks passed');
process.exit(fails ? 1 : 0);
