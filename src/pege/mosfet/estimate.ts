// What the lab sheet works out from the student's own readings.

export type Point = [number, number];
/** Readings closer together than this (V) give a slope that is mostly reading error. */
const LEAST_STEP = 0.045;

/** Tangent to the transfer characteristic (VGS in V, ID in mA) where it is steepest: its slope, and VT where it meets ID = 0. */
export function tangentVt(readings: Point[]): { slope: number; vt: number } | null {
  const p = [...readings].sort((a, b) => a[0] - b[0]);
  if (p.length < 3) return null;
  let best: { slope: number; vt: number } | null = null;
  p.forEach(([x, y], i) => {
    const q = p.find((r, j) => j > i && r[0] - x >= LEAST_STEP);
    const slope = q ? (q[1] - y) / (q[0] - x) : 0;
    if (slope > 0 && slope > (best?.slope ?? 0)) best = { slope, vt: x - y / slope };
  });
  return best;
}
