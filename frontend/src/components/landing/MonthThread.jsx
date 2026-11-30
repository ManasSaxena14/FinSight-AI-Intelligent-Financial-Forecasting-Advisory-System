import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { inr } from '../../lib/format';
import { prefersReducedMotion } from '../../lib/motion';
import { AHEAD, clamp, DAYS, ease, PAST, span, threadGeometry } from './thread';

const N = 1800;

/**
 * The month as one unbroken line around thirty dots. `setProgress(0..1)` pulls
 * the line loose and lays it down as nine past months with the forecast ahead.
 */
const MonthThread = forwardRef(function MonthThread({ className = '' }, ref) {
  const boxRef = useRef(null);
  const lineRef = useRef(null);
  const dotRefs = useRef([]);
  const aheadRef = useRef(null);
  const axisRef = useRef(null);
  const progress = useRef(0);
  const [size, setSize] = useState(null);
  const [hover, setHover] = useState(null);
  const [drawn, setDrawn] = useState(() => prefersReducedMotion());

  useEffect(() => {
    const el = boxRef.current;
    const ro = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect;
      if (width && height) setSize({ w: Math.round(width), h: Math.round(height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const geo = useMemo(() => (size ? threadGeometry(size.w, size.h, N) : null), [size]);

  const render = (p) => {
    if (!geo || !lineRef.current) return;
    const loose = span(p, 0.1, 0.72);
    let d = '';
    for (let i = 0; i < N; i += 1) {
      const t = ease(clamp(loose * 1.55 - (i / N) * 0.55));
      const a = geo.strand[i];
      const b = geo.target[i];
      // A little slack as the thread is pulled straight.
      const sway = Math.sin(t * Math.PI) * Math.sin(i * 0.05 + t * 4) * geo.unit * 0.12;
      const x = a[0] + (b[0] - a[0]) * t;
      const y = a[1] + (b[1] - a[1]) * t + sway;
      d += `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    lineRef.current.setAttribute('d', d);
    geo.dots.forEach((dot, i) => {
      const el = dotRefs.current[i];
      if (!el) return;
      const m = Math.min(PAST.length - 1, Math.floor((i / 30) * PAST.length));
      const t = ease(clamp(loose * 1.5 - (m / PAST.length) * 0.5));
      el.setAttribute('cx', (dot.px + (geo.past[m][0] - dot.px) * t).toFixed(1));
      el.setAttribute('cy', (dot.py + (geo.past[m][1] - dot.py) * t).toFixed(1));
      el.setAttribute('r', (dot.r0 + (5.5 - dot.r0) * t).toFixed(2));
    });
    const ahead = span(p, 0.66, 0.92);
    aheadRef.current.style.clipPath = `inset(-40px ${((1 - ease(ahead)) * 100).toFixed(2)}% -40px 0)`;
    aheadRef.current.style.opacity = ahead > 0 ? 1 : 0;
    axisRef.current.style.opacity = span(p, 0.5, 0.75);
  };

  // Dot size carries the day's spending.
  if (geo) geo.dots.forEach((d) => { d.r0 = DAYS[d.i][0] ? 3.6 + Math.sqrt(Math.min(DAYS[d.i][0], 6000) / 6000) * geo.unit * 0.085 : 2.6; });

  useEffect(() => { render(progress.current); });

  useEffect(() => {
    if (!geo || drawn) return undefined;
    const id = setTimeout(() => setDrawn(true), 2900);
    return () => clearTimeout(id);
  }, [geo, drawn]);

  useImperativeHandle(ref, () => ({
    setProgress(p) {
      progress.current = p;
      if (p > 0.04) { setHover(null); setDrawn(true); }
      render(p);
    },
  }));

  return (
    <div ref={boxRef} className={`relative ${className}`}>
      {geo && (
        <svg width={geo.w} height={geo.h} viewBox={`0 0 ${geo.w} ${geo.h}`} className="absolute inset-0 overflow-visible" role="img"
          aria-label="A sample month drawn as one line around thirty dots. Scrolling unwinds it into nine past months and a three month forecast with an 80% range.">
          <g ref={axisRef} style={{ opacity: 0 }} className="text-[13px]" fill="var(--color-fg-muted)">
            {geo.past.map(([x, , m], i) => ((geo.wide || (i % 2 === 0 && i < PAST.length - 1)) ? <text key={m} x={x} y={geo.h - 8} textAnchor="middle">{m}</text> : null))}
          </g>
          <g ref={aheadRef} style={{ opacity: 0 }}>
            <path fill="var(--color-zari)" fillOpacity="0.22"
              d={`M${geo.past.at(-1)[0]} ${geo.past.at(-1)[1]}${geo.ahead.map((a) => `L${a.x} ${a.hi}`).join('')}${[...geo.ahead].reverse().map((a) => `L${a.x} ${a.lo}`).join('')}Z`} />
            <path fill="none" stroke="var(--color-kesar)" strokeWidth="3" strokeLinecap="round" strokeDasharray="2 9"
              d={`M${geo.past.at(-1)[0]} ${geo.past.at(-1)[1]}${geo.ahead.map((a) => `L${a.x} ${a.y}`).join('')}`} />
            {geo.ahead.map((a, i) => (
              <g key={a.m}>
                <circle cx={a.x} cy={a.y} r="6" fill="var(--color-zari)" />
                {(geo.wide || i !== 1) && <text x={a.x} y={geo.h - 8} textAnchor="middle" className="text-[13px]" fill="var(--color-kesar)">{a.m}</text>}
              </g>
            ))}
            <text x={geo.ahead[0].x - 6} y={geo.ahead[0].hi - 34} textAnchor={geo.wide ? 'middle' : 'end'} className="num text-[20px] font-semibold" fill="var(--color-fg)">{inr(AHEAD[0][1])}</text>
            <text x={geo.ahead[0].x - 6} y={geo.ahead[0].hi - 14} textAnchor={geo.wide ? 'middle' : 'end'} className="num text-[13px]" fill="var(--color-fg-muted)">{inr(AHEAD[0][2])} to {inr(AHEAD[0][3])}</text>
          </g>
          <path ref={lineRef} className="kolam-line" stroke="var(--color-fg)" strokeWidth={geo.wide ? 3.6 : 2.6}
            pathLength={drawn ? undefined : 1} strokeDasharray={drawn ? undefined : '1.01'}
            style={drawn ? undefined : { '--from': 1.01, strokeDashoffset: 0, animation: 'kolam-draw 2400ms var(--ease-in-out) 350ms both' }} />
          {geo.dots.map((dot, i) => (
            <g key={dot.i} style={drawn ? undefined : { animation: `fade-in 300ms ease ${dot.i * 18}ms both` }}>
              <circle ref={(el) => { dotRefs.current[i] = el; }} cx={dot.px} cy={dot.py} r={dot.r0} fill="var(--color-zari)" />
              <circle cx={dot.px} cy={dot.py} r={geo.unit * 0.36} fill="transparent"
                onPointerEnter={() => progress.current < 0.04 && setHover(dot)} onPointerLeave={() => setHover(null)} />
            </g>
          ))}
        </svg>
      )}
      {hover && (
        <div className="pop-in pointer-events-none absolute z-10 -translate-x-1/2 whitespace-nowrap rounded-ctl bg-surface px-3 py-1.5 text-sm text-fg floating"
          style={{ left: clamp(hover.px, 80, geo.w - 80), top: hover.py - geo.unit * 0.5 - 18, transformOrigin: '50% 100%' }}>
          <span className="text-fg-muted">{hover.i + 1} Nov</span>{' '}
          <span className="num font-semibold">{DAYS[hover.i][0] ? `${inr(DAYS[hover.i][0])} ${DAYS[hover.i][1]}` : 'nothing spent'}</span>
        </div>
      )}
    </div>
  );
});

export default MonthThread;
