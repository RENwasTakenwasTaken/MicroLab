// DCD lab, Expt 1 (digital trainer: logic gates, half and full adder): drives the running dev server
// (npm run dev) with the system Edge/Chrome via playwright-core. Usage: node tests/ui-dcd-gates.mjs [outDir] [shots]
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
const ok = (n, c, d = '') => { console.log(`${c ? '  PASS' : '  FAIL'}  ${n}${d ? '  — ' + d : ''}`); if (!c) fails++; };
const shot = async (name) => { if (shots) await page.screenshot({ path: `${out}/dcd-${name}.png` }); };
const sleep = (ms) => page.waitForTimeout(ms);

// ---- landing and the DCD list
await page.goto('http://localhost:5173/#/');
await page.waitForSelector('a[href="#/dcd"]', { timeout: 60000 });
ok('landing page offers the DCD lab', true);
await page.goto('http://localhost:5173/#/dcd');
await page.waitForSelector('.exp-card', { timeout: 30000 });
const cards = await page.$$eval('.exp-card', (els) => els.map((e) => [e.getAttribute('href'), e.classList.contains('planned')]));
ok('DCD lab lists 7 experiments; all are ready', cards.length === 7 && ['gates', 'mux', 'decoder', 'bcdadder', 'jk', 'counters', 'shift'].every((id, i) => cards[i][0] === `#/dcd/exp/${id}` && !cards[i][1]), JSON.stringify(cards));

await page.goto('http://localhost:5173/#/dcd/exp/gates');
await page.waitForSelector('.pce-lab canvas', { timeout: 60000 });
await page.waitForFunction(() => !!window.__pce?.dt && window.__pce.store.getState().kit === 'dt', null, { timeout: 60000 });
await sleep(2500);
ok('trainer bench loads without page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
ok('top bar says DCD · Expt 1', (await page.$eval('.tb-exp', (e) => e.textContent)) === 'DCD · Expt 1');
await shot('lab');
const view = async (v, name) => { await page.evaluate((x) => window.__pce.store.getState().setView(x), v); await sleep(1500); if (name) await shot(name); };
await view('kit', 'kit'); await view('top', 'top'); await view('rack', 'rack');

const st = (fn, ...a) => page.evaluate(([f, args]) => new Function('s', 'a', `return (${f})(s, ...a)`)(window.__pce.store, args), [fn.toString(), a]);
const attach = (plug, socket) => st((s, p, k) => { s.getState().pick(p); return s.getState().attach(p, k); }, plug, socket);
let cord = 0;
/** Patch the next free cord between two sockets. */
const wire = async (a, b) => { cord++; return (await attach(`c${cord}:a`, a)) && (await attach(`c${cord}:b`, b)); };
/** Take every cord off the board and start counting cords again. */
const freeAll = async () => { await st((s) => { for (const p of Object.values(s.getState().plugs)) if (p.kind === 'sleeve' && p.attachedTo) { s.getState().pick(p.id); s.getState().drop([0, 760, 300]); } }); cord = 0; };
const sw = (n, v) => st((s, k, x) => s.getState().setKnob(k, x), `sw${n}`, v);
/** Lever up, IC in, lever down. */
const place = (z, type) => page.evaluate(([z, t]) => { const g = () => window.__pce.dt.store.getState(); g().take(t); if (!g().open[z]) g().lever(z); g().place(z); g().lever(z); }, [z, type]);
const leds = async () => { await sleep(80); return page.evaluate(() => window.__pce.dt.shown(performance.now() / 1000 + Math.random()).led.map((v) => Math.round(v))); };
const seen = () => page.evaluate(() => { const s = window.__pce.dt.shown(performance.now() / 1000 + Math.random()); return { short: s.short, volts: s.volts, seg: s.seg, clk: s.clkLed }; });
const warns = () => page.$$eval('.wf-warn', (els) => els.map((e) => e.textContent));

// ---- nothing works without power
await place('u1', '7400');
ok('an IC goes into a ZIF socket', (await page.evaluate(() => window.__pce.dt.store.getState().ics.u1)) === '7400');
await wire('vcc.1', 'u1.p16'); await wire('gnd.1', 'u1.p7');
await wire('sw.0', 'u1.p1'); await wire('sw.1', 'u1.p2'); await wire('u1.p3', 'led.0');
ok('trainer off: LED dark', (await leds())[0] === 0);
await attach('mains', 'wall');
await st((s) => s.getState().setPowerSw(true));
ok('mains plug and POWER rocker power the trainer', (await page.$eval('.tb-status .tag', (e) => e.textContent)) === 'kit powered');

// ---- 7400: NAND, and the 14-pin IC's pins 8..14 are on socket pins 10..16
const table = async (ins, led) => { let t = ''; for (let k = 0; k < 1 << ins.length; k++) { for (let i = 0; i < ins.length; i++) await sw(ins[i], (k >> i) & 1); t += (await leds())[led]; } return t; };
ok('7400 in U1: NAND truth table on L0 (rows 00, 10, 01, 11)', (await table([0, 1], 0)) === '1110');
await wire('sw.2', 'u1.p11'); await wire('sw.3', 'u1.p12'); await wire('u1.p10', 'led.1');   // IC pins 9, 10 -> 8
ok('7400 third gate (IC pins 9, 10 → 8) sits on socket pins 11, 12 → 10', (await table([2, 3], 1)) === '1110');

// ---- supply rules
await st((s) => { s.getState().pick('c1:a'); s.getState().drop([0, 760, 300]); });
ok('without its VCC wire the IC is dead and the guide says so', (await leds())[0] === 0 && (await warns()).some((w) => /has no supply/.test(w)));
await attach('c1:a', 'vcc.3');
ok('any VCC socket will do (they are joined inside the board)', (await table([0, 1], 0)) === '1110');

// ---- the other gate ICs, one per socket
const GATES = { 7408: '0001', 7432: '0111', 7486: '0110' };
let zi = 2;
for (const [type, want] of Object.entries(GATES)) {
  const z = `u${zi++}`;
  await place(z, type);
  await wire('vcc.2', `${z}.p16`); await wire('gnd.2', `${z}.p7`);
  await wire('sw.4', `${z}.p1`); await wire('sw.5', `${z}.p2`); await wire(`${z}.p3`, `led.${zi}`);
  const got = await table([4, 5], zi);
  ok(`${type}: truth table ${want}`, got === want, got);
  // free the switches for the next IC
  await st((s, a, b) => { for (const p of [a, b]) { s.getState().pick(p); s.getState().drop([0, 760, 300]); } }, `c${cord - 2}:a`, `c${cord - 1}:a`);
}
await freeAll();
await place('u5', '7402');
await wire('vcc.4', 'u5.p16'); await wire('gnd.4', 'u5.p7');
await wire('sw.6', 'u5.p2'); await wire('sw.7', 'u5.p3'); await wire('u5.p1', 'led.8');
ok('7402 (output on pin 1, inputs on 2 and 3): NOR 1000', (await table([6, 7], 8)) === '1000');
await place('u6', '7404');
await wire('vcc.5', 'u6.p16'); await wire('gnd.5', 'u6.p7');
await wire('sw.8', 'u6.p1'); await wire('u6.p2', 'led.9');
ok('7404: NOT 10', (await table([8], 9)) === '10');
await shot('gates');
const g1 = await page.$$eval('.wf > ol > li', (els) => els.map((e) => e.classList.contains('done')));
ok('guide: power, IC, supply and all six gate ICs ticked', g1.slice(0, 4).every(Boolean), JSON.stringify(g1));

// ---- open TTL input reads 1; voltmeter; short circuit
await freeAll();
await wire('vcc.1', 'u1.p16'); await wire('gnd.1', 'u1.p7'); await wire('sw.0', 'u1.p1'); await wire('u1.p3', 'led.0');   // U1 pin 2 left open
await sw(0, 1);
ok('an open TTL input reads 1: NAND(1, open) = 0', (await leds())[0] === 0);
await wire('sw.1', 'u1.p2'); await sw(1, 0);
await wire('u1.p3', 'vm.pos');
ok('voltmeter: a HIGH TTL output reads about 3.4 V', Math.abs((await seen()).volts - 3.4) < 0.05, String((await seen()).volts));
await sw(1, 1);
ok('voltmeter: a LOW output reads about 0.2 V', Math.abs((await seen()).volts - 0.2) < 0.05);
const before = cord;
await wire('vcc.6', 'gnd.6');
const s1 = await seen();
ok('VCC wired to GND: short circuit, everything goes dark, the guide says so', s1.short && (await leds()).every((v) => v === 0) && (await warns()).some((w) => /Short circuit/.test(w)));
await st((s, id) => { s.getState().pick(id); s.getState().drop([0, 760, 300]); }, `c${before + 1}:a`);
ok('removing the cord brings the supply back', !(await seen()).short);

// ---- clocks and displays
await wire('clk.out', 'led.11');
const blink = await page.evaluate(() => { const d = window.__pce.dt; return [0.25, 0.75].map((t) => Math.round(d.shown(1000 + t).led[11])).join(''); });
ok('astable 1 Hz: LED on for half a second, off for half', blink === '10' || blink === '01', blink);
await st((s) => s.getState().setKnob('clk1k', 1));
ok('astable 1 kHz: the LED looks half lit', Math.abs((await page.evaluate(() => window.__pce.dt.shown(2000.3).led[11])) - 0.5) < 0.01);
await st((s) => s.getState().setKnob('clk1k', 0));
ok('displays are blank with nothing wired (open inputs read 1111)', (await seen()).seg.l === '' && (await seen()).seg.r === '');
await wire('gnd.3', 'seg.l.d'); await wire('gnd.3', 'seg.l.c'); await wire('sw.10', 'seg.l.b'); await wire('sw.11', 'seg.l.a');
await sw(10, 1); await sw(11, 1);
ok('left display: D C B A = 0 0 1 1 shows 3 (segments a b c d g)', (await seen()).seg.l === 'abcdg', (await seen()).seg.l);
await page.evaluate(() => window.__pce.dt.store.getState().fire());
const mono = await page.evaluate(() => { const d = window.__pce.dt, t = performance.now() / 1000; return [d.shown(t + 0.1).monoLed, d.shown(t + 0.9).monoLed]; });
ok('monostable: one pulse of about half a second per press', mono[0] === 1 && mono[1] === 0, mono.join());
await shot('displays');

// ---- adders on a fresh bench (the guide must recognise them from the LEDs)
await page.evaluate(() => { window.location.hash = '#/dcd'; });
await sleep(500);
await page.goto('http://localhost:5173/#/dcd/exp/gates');
await page.waitForFunction(() => !!window.__pce?.dt && window.__pce.store.getState().kit === 'dt' && !window.__pce.store.getState().powerSw, null, { timeout: 60000 });
await sleep(1500);
cord = 0;
ok('a new visit starts with empty sockets', (await page.evaluate(() => Object.values(window.__pce.dt.store.getState().ics).every((v) => v === null))));
await attach('mains', 'wall'); await st((s) => s.getState().setPowerSw(true));
await place('u1', '7486'); await place('u2', '7408'); await place('u3', '7432');
for (const z of ['u1', 'u2', 'u3']) { await wire('vcc.1', `${z}.p16`); await wire('gnd.1', `${z}.p7`); }
// half adder: A = sw0, B = sw1; sum L0, carry L1
await wire('sw.0', 'u1.p1'); await wire('sw.1', 'u1.p2'); await wire('sw.0', 'u2.p1'); await wire('sw.1', 'u2.p2');
await wire('u1.p3', 'led.0'); await wire('u2.p3', 'led.1');
let rows = '';
for (let k = 0; k < 4; k++) { await sw(0, k & 1); await sw(1, k >> 1); const l = await leds(); rows += `${l[1]}${l[0]} `; await sleep(250); }
ok('half adder: carry, sum = 00 01 01 10', rows.trim() === '00 01 01 10', rows);
let steps = await page.$$eval('.wf > ol > li', (els) => els.map((e) => e.classList.contains('done')));
ok('guide recognises the half adder and its four rows', steps[4] === true, JSON.stringify(steps));
await shot('half-adder');
// full adder: Cin = sw2; sum = (A^B)^Cin -> L2; carry = AB + Cin(A^B) -> L3
await wire('u1.p3', 'u1.p4'); await wire('sw.2', 'u1.p5'); await wire('u1.p6', 'led.2');
await wire('u1.p3', 'u2.p4'); await wire('sw.2', 'u2.p5');
await wire('u2.p3', 'u3.p1'); await wire('u2.p6', 'u3.p2'); await wire('u3.p3', 'led.3');
rows = '';
for (let k = 0; k < 8; k++) { await sw(0, k & 1); await sw(1, (k >> 1) & 1); await sw(2, k >> 2); const l = await leds(); rows += `${l[3]}${l[2]} `; await sleep(250); }
ok('full adder: carry, sum for A B Cin = 000 … 111', rows.trim() === '00 01 01 10 01 10 10 11', rows);
steps = await page.$$eval('.wf > ol > li', (els) => els.map((e) => e.classList.contains('done')));
ok('guide recognises the full adder and its eight rows', steps[5] === true, JSON.stringify(steps));
ok('three plugs stack in one socket (U1 pin 3 feeds an LED and two gates)', (await st((s) => Object.values(s.getState().plugs).filter((p) => p.attachedTo === 'u1.p3').length)) === 3);
await view('top', 'full-adder');

// ---- 3D: take an IC from the rack by clicking its drawer, place it by clicking a socket, flip a switch
await view('rack');
const click = async (p) => { const q = await page.evaluate((w) => window.__pce3d.project(w), p); await page.mouse.move(q.x, q.y, { steps: 4 }); await sleep(250); await page.mouse.click(q.x, q.y); await sleep(500); };
await click(await page.evaluate(() => window.__pce3d.rackDrawer(2)));     // third drawer: 7404
ok('clicking the 7404 drawer puts a 7404 in the hand', (await page.evaluate(() => window.__pce.dt.store.getState().hand)) === '7404');
await click(await page.evaluate(() => window.__pce3d.rackDrawer(6)));     // any drawer puts it back
ok('clicking the rack again puts it back', (await page.evaluate(() => window.__pce.dt.store.getState().hand)) === null);
await click(await page.evaluate(() => window.__pce3d.rackDrawer(6)));     // 7447: not issued yet
ok('the 7447 drawer stays shut for now (later experiment)', (await page.evaluate(() => window.__pce.dt.store.getState().hand)) === null);
await click(await page.evaluate(() => window.__pce3d.rackDrawer(2)));
await view('top');
const L = await page.evaluate(async () => { const m = await import('/src/dcd/trainer/layout.ts'); return { u5: m.ZIFS.u5, lever: [m.ZIFS.u5.x + m.LEVER[0], m.ZIFS.u5.y + m.LEVER[1] - 8], sw: [m.SW_X.toggle, m.SW_Y[5]] }; });
const dt = () => page.evaluate(() => { const d = window.__pce.dt.store.getState(); return { ic: d.ics.u5, open: d.open.u5, hand: d.hand }; });
const lever = () => page.evaluate(([x, y]) => window.__pce3d.dtPanel(x, y, 8), L.lever);
const socket = () => page.evaluate(([x, y]) => window.__pce3d.dtPanel(x, y, 9), [L.u5.x, L.u5.y]);
await click(await socket());
ok('with the lever down the socket does not take the IC', (await dt()).ic === null && (await dt()).hand === '7404');
await click(await lever());
ok('clicking the lever pulls it up', (await dt()).open === true);
await click(await socket());
ok('clicking ZIF socket U5 now places the IC there', (await dt()).ic === '7404');
await click(await lever());
ok('clicking the lever again pushes it down and locks the IC', (await dt()).open === false && (await dt()).ic === '7404');
await click(await socket());
ok('a locked IC does not come out', (await dt()).ic === '7404' && (await dt()).hand === null);
await click(await lever());
await click(await socket());
ok('lever up: clicking the IC lifts it out again', (await page.evaluate(() => { const d = window.__pce.dt.store.getState(); return d.ics.u5 === null && d.hand === '7404'; })));
await click(await page.evaluate(() => window.__pce3d.dtPanel(178, 150, 1)));     // bare board, between the sockets
ok('dropping the IC on the board puts it back in the rack', (await page.evaluate(() => window.__pce.dt.store.getState().hand)) === null);
await page.evaluate(() => window.__pce.dt.store.getState().take('7404'));
await click(await lever());
ok('the lever still works with an IC in hand (the IC stays)', (await dt()).hand === '7404');
await click(await page.evaluate(() => window.__pce3d.dtPanel(-9, 150, 12)));     // the tray's wooden rim
ok('dropping the IC on the tray puts it back in the rack', (await dt()).hand === null);
await page.evaluate(() => window.__pce.dt.store.getState().take('7404'));
await page.keyboard.press('Escape'); await sleep(200);
ok('Esc puts the IC in hand back in the rack', (await page.evaluate(() => window.__pce.dt.store.getState().hand)) === null);
await click(await page.evaluate(([x, y]) => window.__pce3d.dtPanel(x, y, 8), L.sw));
ok('clicking logic switch 5 flips it', (await st((s) => s.getState().knobs.sw5)) === 1);

// ---- a plug let go over the kit lies on the kit, not under it
await freeAll();
const lie = (id) => st((s, k) => { const p = s.getState().plugs[k]; return { at: p.rest, on: p.on ?? null, held: s.getState().carrying }; }, id);
const letGo = async (id, p) => { await st((s, k) => s.getState().pick(k), id); await sleep(200); await click(p); return lie(id); };
const top = await page.evaluate(async () => (await import('/src/pce/world.ts')).KIT_POS[1] + (await import('/src/dcd/trainer/layout.ts')).LEVEL.rim);
let d = await letGo('c1:a', await page.evaluate(() => window.__pce3d.dtPanel(178, 150, 1)));
ok('a plug dropped on the board lies on top of the kit', d.held === null && d.on === top, JSON.stringify(d));
await attach('c1:b', 'sw.8');
d = await letGo('c2:a', await page.evaluate(() => window.__pce3d.dtPanel(-9, 150, 12)));
ok('a plug dropped on the tray\'s rim lies on it', d.on === top, JSON.stringify(d));
await view('lab');
d = await letGo('c3:a', await page.evaluate(() => { const p = window.__pce3d.dtPanel(178, 0, 0); return [p[0], p[1] + 200, p[2] - 45]; }));
ok('a plug dropped against the lid slides down onto the kit', d.on === top, JSON.stringify(d));
d = await letGo('c4:a', [150, -7, 330]);
ok('a plug dropped on the desk lies on the desk', d.on === null && Math.abs(d.at[1] + 4) < 0.1, JSON.stringify(d));
await st((s) => s.getState().pick('c1:a')); await page.keyboard.press('Escape'); await sleep(200);
ok('Esc puts the carried plug down', (await lie('c1:a')).held === null);
d = await letGo('c1:a', await page.evaluate(() => window.__pce3d.dtPanel(178, 150, 1)));
await page.evaluate(() => { const [x, , z] = window.__pce3d.dtPanel(178, 150, 1); window.__pce3d.look([x - 120, 230, z + 240], [x, 60, z]); }); await sleep(700); await shot('dropped');

ok('no page errors during the run', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
console.log(fails ? `\n${fails} check(s) FAILED` : '\nall checks passed');
process.exit(fails ? 1 : 0);
