// A smooth curve through measured points that never turns back on itself (Fritsch-Carlson), so a
// device model follows its readings without ripples between them.

export type Points = readonly (readonly [number, number])[];

/** y(x) through the points (x rising, y always rising or always falling); flat beyond the two ends. */
export function smooth(c: Points): (x: number) => number {
  const slopes = c.map((p, k) => {
    if (!k || k === c.length - 1) { const [a, b] = k ? [c[k - 1], p] : [p, c[1]]; return (b[1] - a[1]) / (b[0] - a[0]); }
    const h0 = p[0] - c[k - 1][0], h1 = c[k + 1][0] - p[0], d0 = (p[1] - c[k - 1][1]) / h0, d1 = (c[k + 1][1] - p[1]) / h1;
    return (3 * (h0 + h1)) / ((2 * h1 + h0) / d0 + (h1 + 2 * h0) / d1);
  });
  return (x) => {
    if (x <= c[0][0]) return c[0][1];
    for (let k = 1; k < c.length; k++) if (x <= c[k][0]) {
      const [x0, y0] = c[k - 1], [x1, y1] = c[k], h = x1 - x0, t = (x - x0) / h, u = 1 - t;
      return u * u * (1 + 2 * t) * y0 + t * t * (3 - 2 * t) * y1 + h * t * u * (u * slopes[k - 1] - t * slopes[k]);
    }
    return c[c.length - 1][1];
  };
}
