// DC solver for the Power Electronics bench. Every part between two nodes is given by its current
// as a rising function of its voltage (a supply, a filament, a junction, a meter's shunt), so the
// circuit has exactly one solution whatever the student wires up: Newton's method with a line search
// always reaches it.

export interface Elem {
  a: number; b: number;
  /** current from a to b through the part, at v = V(a) - V(b); never falls as v rises */
  i(v: number): number;
  /** its slope, at least 0 */
  g(v: number): number;
}

/** Leak from every node to the reference, so parts that are connected to nothing still have a voltage. */
const GMIN = 1e-10;

export const resistor = (a: number, b: number, r: number): Elem => ({ a, b, i: (v) => v / r, g: () => 1 / r });

/** Junction: i = iRef at vRef, one e-fold per `n` volts; carries on in a straight line above `max` amps. */
export function junction(a: number, b: number, vRef: number, iRef: number, n: number, max: number): Elem {
  const vMax = vRef + n * Math.log(max / iRef), i0 = iRef * Math.exp(-vRef / n);
  return {
    a, b,
    i: (v) => (v > vMax ? max + ((v - vMax) * max) / n : iRef * Math.exp((v - vRef) / n) - i0),
    g: (v) => (v > vMax ? max / n : (iRef / n) * Math.exp((v - vRef) / n)),
  };
}

/** Bench supply from + (a) to - (b): holds `volts` until the load asks for more than `amps`, then holds the current. */
export function supply(a: number, b: number, volts: number, amps: number): Elem {
  const rs = 0.01, leak = 1e-7;
  const out = (v: number) => Math.min(amps, Math.max(0, (volts - v) / rs));
  return { a, b, i: (v) => v * leak - out(v), g: (v) => { const o = (volts - v) / rs; return leak + (o > 0 && o < amps ? 1 / rs : 0); } };
}

/** Solves A x = b in place for a symmetric positive definite A (row-major n x n). */
function cholesky(A: Float64Array, b: Float64Array, n: number) {
  for (let j = 0; j < n; j++) {
    let d = A[j * n + j];
    for (let k = 0; k < j; k++) d -= A[j * n + k] ** 2;
    const l = Math.sqrt(Math.max(d, 1e-30));
    A[j * n + j] = l;
    for (let i = j + 1; i < n; i++) {
      let s = A[i * n + j];
      for (let k = 0; k < j; k++) s -= A[i * n + k] * A[j * n + k];
      A[i * n + j] = s / l;
    }
  }
  for (let i = 0; i < n; i++) { let s = b[i]; for (let k = 0; k < i; k++) s -= A[i * n + k] * b[k]; b[i] = s / A[i * n + i]; }
  for (let i = n - 1; i >= 0; i--) { let s = b[i]; for (let k = i + 1; k < n; k++) s -= A[k * n + i] * b[k]; b[i] = s / A[i * n + i]; }
}

/** Node voltages of the circuit (n nodes, numbered from 0), starting the search from x0. */
export function solveDc(n: number, elems: Elem[], x0?: Float64Array): Float64Array {
  const parts = elems.filter((e) => e.a !== e.b);
  const x = x0 && x0.length === n ? x0.slice() : new Float64Array(n);
  const residual = (at: Float64Array) => {
    const f = new Float64Array(n);
    for (let k = 0; k < n; k++) f[k] = GMIN * at[k];
    for (const e of parts) { const i = e.i(at[e.a] - at[e.b]); f[e.a] += i; f[e.b] -= i; }
    return f;
  };
  const trial = new Float64Array(n);
  for (let iter = 0; iter < 300; iter++) {
    const f = residual(x), J = new Float64Array(n * n), d = new Float64Array(n);
    for (let k = 0; k < n; k++) { J[k * n + k] = GMIN; d[k] = -f[k]; }
    for (const e of parts) {
      const g = e.g(x[e.a] - x[e.b]);
      J[e.a * n + e.a] += g; J[e.b * n + e.b] += g; J[e.a * n + e.b] -= g; J[e.b * n + e.a] -= g;
    }
    cholesky(J, d, n);
    const slope = (t: number) => { for (let k = 0; k < n; k++) trial[k] = x[k] + t * d[k]; const r = residual(trial); let s = 0; for (let k = 0; k < n; k++) s += r[k] * d[k]; return s; };
    let t = 1;
    const s0 = Math.abs(slope(0));
    if (slope(1) > 0.1 * s0) {
      let lo = 0, hi = 1;
      for (let k = 0; k < 40; k++) { t = (lo + hi) / 2; const s = slope(t); if (Math.abs(s) <= 0.1 * s0) break; if (s > 0) hi = t; else lo = t; }
    }
    let step = 0;
    for (let k = 0; k < n; k++) { x[k] += t * d[k]; step = Math.max(step, Math.abs(t * d[k])); }
    if (step < 1e-9) break;
  }
  return x;
}
