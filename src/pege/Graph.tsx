// A small x-y graph for the lab sheets: the student's readings as points joined by lines, one colour
// for each curve, and a tangent if there is one. The reading under the pointer is written out above.
// It zooms with its buttons, a double click, Ctrl + wheel or a trackpad pinch; dragging moves it.

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

export interface Curve { name: string; color: string; points: [number, number][] }
interface Axis { /** symbol and its subscript */ sym: [string, string]; unit: string; /** range shown while there are no readings */ empty: [number, number] }
/** Curve colours in a fixed order: checked for colour-blind readers on the sheet's dark background. */
export const CURVE_COLORS = ['#3987e5', '#008300', '#d55181', '#c98500'];

const W = 330, H = 216, L = 34, R = 10, T = 12, B = 34, PW = W - L - R, PH = H - T - B;
const MAX_ZOOM = 40;
/** The part of the graph on view: how much it is enlarged, and its left and bottom edge as a share (0 to 1) of the whole. */
interface View { zoom: number; u: number; v: number }
const WHOLE: View = { zoom: 1, u: 0, v: 0 };
const clampView = ({ zoom, u, v }: View): View => { const z = Math.min(MAX_ZOOM, Math.max(1, zoom)), most = 1 - 1 / z, keep = (x: number) => Math.min(most, Math.max(0, x)); return { zoom: z, u: keep(u), v: keep(v) }; };
/** Zooms by a factor about a point of the plot, given as shares of its width and height. */
const zoomAt = (s: View, by: number, fx = 0.5, fy = 0.5): View => { const z = Math.min(MAX_ZOOM, Math.max(1, s.zoom * by)); return clampView({ zoom: z, u: s.u + fx / s.zoom - fx / z, v: s.v + fy / s.zoom - fy / z }); };

const stepFor = (span: number) => { const raw = (span || 1) / 5, mag = 10 ** Math.floor(Math.log10(raw)); return [1, 2, 5, 10].find((m) => m * mag >= raw * 0.999)! * mag; };
/** The whole range of an axis, widened to round values. */
const range = (lo: number, hi: number): [number, number] => { const s = stepFor(hi - lo); return [Math.floor(lo / s + 1e-9) * s, Math.max(Math.ceil(hi / s - 1e-9), Math.floor(lo / s + 1e-9) + 1) * s]; };
/** Round tick values inside lo..hi. */
function ticks(lo: number, hi: number): number[] {
  const s = stepFor(hi - lo), out: number[] = [];
  for (let k = Math.ceil(lo / s - 1e-6); k * s <= hi + s * 1e-6; k++) out.push(+(k * s).toFixed(6));
  return out;
}
const Sym = ({ s }: { s: [string, string] }) => <>{s[0]}<tspan dy="3" fontSize="8">{s[1]}</tspan><tspan dy="-3"> </tspan></>;

export function Graph({ curves, x, y, tangent, label }: { curves: Curve[]; x: Axis; y: Axis; tangent?: { slope: number; at: number; name: ReactNode } | null; label: string }) {
  const [hover, setHover] = useState<{ c: number; k: number } | null>(null);
  const [view, setView] = useState(WHOLE);
  const svg = useRef<SVGSVGElement>(null), drag = useRef<{ x: number; y: number; from: View } | null>(null), clip = useId();
  const shown = curves.map((c) => ({ ...c, points: [...c.points].sort((a, b) => a[0] - b[0]) }));
  const all = shown.flatMap((c) => c.points), drawn = all.length > 1;
  const xs = [...all.map((p) => p[0]), ...(tangent ? [tangent.at] : [])];
  const fx = drawn ? range(Math.min(...xs), Math.max(...xs)) : x.empty, fy = drawn ? range(0, Math.max(...all.map((p) => p[1]), 0.01)) : y.empty;
  const s = drawn ? view : WHOLE;
  const part = ([lo, hi]: [number, number], at: number): [number, number] => [lo + at * (hi - lo), lo + (at + 1 / s.zoom) * (hi - lo)];
  const [x0, x1] = part(fx, s.u), [y0, y1] = part(fy, s.v);
  const X = (v: number) => L + ((v - x0) / (x1 - x0)) * PW, Y = (v: number) => H - B - ((v - y0) / (y1 - y0)) * PH;
  const inside = (p: [number, number]) => { const a = X(p[0]), b = Y(p[1]); return a > L - 3 && a < W - R + 3 && b > T - 3 && b < H - B + 3; };

  /** A pointer position in the graph's own units. */
  const at = (e: { clientX: number; clientY: number }) => { const r = svg.current!.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H]; };
  const zoomTo = (e: { clientX: number; clientY: number }, by: number) => { const [a, b] = at(e), f = (q: number) => Math.min(1, Math.max(0, q)); setHover(null); setView((v) => zoomAt(v, by, f((a - L) / PW), f((H - B - b) / PH))); };
  const wheel = useRef(zoomTo); wheel.current = zoomTo;
  useEffect(() => {
    // not a React handler: those cannot keep the page from zooming. A plain wheel goes on scrolling the sheet.
    const el = svg.current!, on = (e: WheelEvent) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); wheel.current(e, Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.006)); };
    el.addEventListener('wheel', on, { passive: false });
    return () => el.removeEventListener('wheel', on);
  }, []);
  const move = (e: React.PointerEvent<SVGSVGElement>) => {
    const [px, py] = at(e), d0 = drag.current;
    if (d0) { setHover(null); setView(clampView({ zoom: d0.from.zoom, u: d0.from.u - (px - d0.x) / PW / d0.from.zoom, v: d0.from.v + (py - d0.y) / PH / d0.from.zoom })); return; }
    let best: { c: number; k: number } | null = null, d = 26;
    shown.forEach((c, i) => c.points.forEach((p, k) => { const q = inside(p) ? Math.hypot(X(p[0]) - px, Y(p[1]) - py) : 99; if (q < d) { d = q; best = { c: i, k }; } }));
    setHover(best);
  };
  const on = hover && shown[hover.c]?.points[hover.k] ? { p: shown[hover.c].points[hover.k] } : null;
  const top = tangent ? Math.min(fy[1], (fx[1] - tangent.at) * tangent.slope) : 0;
  const button = (name: string, sign: string, next: (v: View) => View, off: boolean) => <button type="button" title={name} aria-label={name} disabled={off} onClick={() => { setHover(null); setView(next); }}>{sign}</button>;
  return (
    <figure className="graph">
      <figcaption>
        {shown.length > 1 && shown.map((c) => <span key={c.name}><i style={{ background: c.color }} />{c.name}</span>)}
        {on && <output>{on.p[0].toFixed(2)} {x.unit}, {on.p[1].toFixed(2)} {y.unit}</output>}
      </figcaption>
      <div className="g-tools">
        {button('Zoom in', '+', (v) => zoomAt(v, 1.6), !drawn || s.zoom >= MAX_ZOOM)}
        {button('Zoom out', '−', (v) => zoomAt(v, 1 / 1.6), !drawn || s.zoom <= 1)}
        {button('Show the whole graph', 'Reset', () => WHOLE, !drawn || s.zoom <= 1)}
        {drawn && <span>{s.zoom > 1 ? `${s.zoom.toFixed(1)}× · drag to move` : 'Ctrl + wheel or double-click to zoom'}</span>}
      </div>
      <svg ref={svg} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className={s.zoom > 1 ? 'zoomed' : ''}
        onPointerDown={(e) => { if (s.zoom <= 1 || e.button) return; const [a, b] = at(e); drag.current = { x: a, y: b, from: s }; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={move} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} onPointerLeave={() => setHover(null)}
        onDoubleClick={(e) => { if (drawn) zoomTo(e, 2); }}>
        <clipPath id={clip}><rect x={L - 5} y={T - 5} width={PW + 10} height={PH + 10} /></clipPath>
        {ticks(y0, y1).map((v) => <g key={v}><line className="g-grid" x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} /><text x={L - 5} y={Y(v) + 3} textAnchor="end">{v}</text></g>)}
        {ticks(x0, x1).map((v) => <g key={v}><line className="g-grid" x1={X(v)} x2={X(v)} y1={T} y2={H - B} /><text x={X(v)} y={H - B + 12} textAnchor="middle">{v}</text></g>)}
        <path className="g-axis" d={`M${L} ${T}V${H - B}H${W - R}`} />
        <text className="g-name" x={L + PW / 2} y={H - 6} textAnchor="middle"><Sym s={x.sym} />({x.unit})</text>
        <text className="g-name" transform={`translate(8 ${T + PH / 2}) rotate(-90)`} textAnchor="middle"><Sym s={y.sym} />({y.unit})</text>
        {!drawn && <text className="g-name" x={L + PW / 2} y={T + PH / 2} textAnchor="middle">Fill in the table to draw the graph</text>}
        {drawn && <g clipPath={`url(#${clip})`}>
          {shown.map((c) => (
            <g key={c.name}>
              <polyline points={c.points.map((p) => `${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(' ')} fill="none" stroke={c.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
              {c.points.map((p, k) => <circle key={k} className="g-dot" cx={X(p[0])} cy={Y(p[1])} r={on?.p === p ? 5 : 3} fill={c.color} />)}
            </g>
          ))}
          {tangent && <>
            <line className="g-tangent" x1={X(tangent.at)} y1={Y(0)} x2={X(tangent.at + top / tangent.slope)} y2={Y(top)} />
            <circle className="g-vt" cx={X(tangent.at)} cy={Y(0)} r={4} />
            <text className="g-mark" x={X(tangent.at) + 9} y={Y(0) - 8}>{tangent.name}</text>
          </>}
        </g>}
      </svg>
    </figure>
  );
}
