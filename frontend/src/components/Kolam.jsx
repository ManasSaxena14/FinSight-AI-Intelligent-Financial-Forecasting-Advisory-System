import { useEffect, useMemo, useState } from 'react';
import { bounds, gridDots, strandPath, traceKolam } from '../lib/kolam';
import { cn } from '../lib/cn';

const UNIT = 40;

function layout(dots) {
  const b = bounds(dots);
  const pad = UNIT * 0.56;
  const ox = pad - b.minX * UNIT;
  const oy = pad - b.minY * UNIT;
  return {
    ox, oy,
    width: (b.maxX - b.minX) * UNIT + pad * 2,
    height: (b.maxY - b.minY) * UNIT + pad * 2,
    paths: traceKolam(dots).map((s) => strandPath(s, UNIT, ox, oy)),
  };
}

/**
 * A kolam that draws itself to `progress` (0..1).
 *  - `running` keeps a length of line travelling round it (working state)
 *  - `draw` starts empty and draws on mount
 *  - colours come from currentColor (line) and `dotClass`
 */
export default function Kolam({
  dots, cols = 4, rows = 3, progress = 1, running = false, draw = false, duration = 1400,
  stroke = 3, dot = 3.4, dotClass = 'fill-zari', trackOpacity = 0.22, className, label, lit,
}) {
  const points = useMemo(() => dots || gridDots(cols, rows), [dots, cols, rows]);
  const { width, height, ox, oy, paths } = useMemo(() => layout(points), [points]);
  const [shown, setShown] = useState(draw ? 0 : progress);

  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(progress));
    return () => cancelAnimationFrame(id);
  }, [progress]);

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className={className} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {paths.map((d, i) => (
        <g key={i}>
          <path d={d} className="kolam-line" stroke="currentColor" strokeOpacity={trackOpacity} strokeWidth={stroke} />
          {running ? (
            <path d={d} pathLength="1" className="kolam-line" stroke="currentColor" strokeWidth={stroke}
              strokeDasharray="0.3 0.7" style={{ animation: 'kolam-run 2.6s linear infinite' }} />
          ) : (
            <path d={d} pathLength="1" className="kolam-line" stroke="currentColor" strokeWidth={stroke}
              strokeDasharray="1.02" strokeDashoffset={1.02 - Math.max(0, Math.min(1, shown)) * 1.02}
              opacity={shown > 0.001 ? 1 : 0}
              style={{ transition: `stroke-dashoffset ${duration}ms var(--ease-in-out), opacity 120ms linear` }} />
          )}
        </g>
      ))}
      {points.map((p, i) => (
        <circle key={i} cx={p.x * UNIT + ox} cy={p.y * UNIT + oy} r={dot}
          className={cn(lit == null || i < lit ? dotClass : 'fill-current opacity-40')}
          style={{ transition: 'fill 240ms ease, opacity 240ms ease' }} />
      ))}
    </svg>
  );
}

/**
 * A row of ten dots with one strand looped through them: one dot is ten
 * percent. Used wherever the product says "this far along".
 */
export function Strand({ value = 0, color = 'var(--color-link)', className, label }) {
  const pct = Math.max(0, Math.min(100, Number(value) || 0));
  const points = useMemo(() => gridDots(10, 1), []);
  const { width, height, ox, oy, paths } = useMemo(() => layout(points), [points]);
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(pct));
    return () => cancelAnimationFrame(id);
  }, [pct]);
  // Ten percent ends exactly where one loop crosses into the next.
  const edge = shown <= 0 ? 0 : shown >= 100 ? 100 : ((ox - UNIT * 0.5 + (shown / 10) * UNIT) / width) * 100;
  const ink = { clipPath: `inset(0 ${100 - edge}% 0 0)`, transition: 'clip-path 1300ms var(--ease-expo)' };
  return (
    <div className={cn('relative w-full', className)} role="img" aria-label={label || `${Math.round(pct)}%`}>
      <svg viewBox={`0 0 ${width} ${height}`} className="block w-full" aria-hidden="true">
        {paths.map((d) => <path key={d} d={d} className="kolam-line" stroke="var(--color-line-strong)" strokeWidth="2.5" />)}
        {points.map((p) => <circle key={p.i} cx={p.x * UNIT + ox} cy={p.y * UNIT + oy} r="3" fill="var(--color-line-strong)" />)}
      </svg>
      <div className="absolute inset-0" style={{ filter: `drop-shadow(0 0 8px ${color})` }} aria-hidden="true">
      <svg viewBox={`0 0 ${width} ${height}`} className="block w-full" style={ink}>
        {paths.map((d) => <path key={d} d={d} className="kolam-line" stroke={color} strokeWidth="3.6" />)}
        {paths.map((d) => <path key={`l${d}`} d={d} pathLength="1" className="kolam-line" stroke="#ffffff" strokeOpacity="0.85" strokeWidth="3.6" strokeDasharray="0.05 0.95" style={{ animation: 'kolam-run 4.5s linear infinite' }} />)}
        {points.map((p) => <circle key={p.i} cx={p.x * UNIT + ox} cy={p.y * UNIT + oy} r="4.2" fill="var(--color-zari)" />)}
      </svg>
      </div>
    </div>
  );
}
