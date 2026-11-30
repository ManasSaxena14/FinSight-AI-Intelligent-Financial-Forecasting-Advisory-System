import { useMemo, useState } from 'react';
import { bounds, strandPath, traceKolam } from '../lib/kolam';
import { inr, periodLabel, todayISO } from '../lib/format';

const UNIT = 56;
const PAD = 34;
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/**
 * The month as a kolam: one dot per calendar day, sized by what was spent that
 * day. The line is drawn as far as the month has gone, so an unfinished month
 * is an unfinished line. Hover, tap or focus a day to read it.
 */
export default function MonthKolam({ period, transactions = [], className }) {
  const [active, setActive] = useState(null);
  const today = todayISO();

  const model = useMemo(() => {
    const [y, m] = period.split('-').map(Number);
    const count = new Date(y, m, 0).getDate();
    const lead = (new Date(y, m - 1, 1).getDay() + 6) % 7; // Monday first
    const spent = {};
    const entries = {};
    transactions.forEach((t) => {
      if (t.type !== 'expense' || !t.date?.startsWith(period)) return;
      spent[t.date] = (spent[t.date] || 0) + Number(t.amount);
      entries[t.date] = (entries[t.date] || 0) + 1;
    });
    const max = Math.max(1, ...Object.values(spent));
    const dots = Array.from({ length: count }, (_, i) => {
      const n = i + lead;
      const iso = `${period}-${String(i + 1).padStart(2, '0')}`;
      const amount = spent[iso] || 0;
      return { x: n % 7, y: Math.floor(n / 7), day: i + 1, iso, amount, entries: entries[iso] || 0, r: amount ? 5 + Math.sqrt(amount / max) * 12 : 3 };
    });
    const b = bounds(dots);
    return {
      dots,
      width: 6 * UNIT + PAD * 2,
      height: (b.maxY - b.minY) * UNIT + PAD * 2,
      paths: traceKolam(dots).map((s) => strandPath(s, UNIT, PAD, PAD)),
    };
  }, [period, transactions]);

  const elapsed = model.dots.filter((d) => d.iso <= today).length / model.dots.length;
  const shown = active ?? model.dots.find((d) => d.iso === today) ?? null;

  return (
    <figure className={className}>
      <div className="grid grid-cols-7 pb-1 text-center text-xs text-fg-faint" style={{ paddingInline: `${((PAD - UNIT / 2) / model.width) * 100}%` }} aria-hidden="true">
        {DAYS.map((d) => <span key={d}>{d}</span>)}
      </div>
      <svg viewBox={`0 0 ${model.width} ${model.height}`} className="block w-full touch-manipulation" role="group"
        aria-label={`Daily spending for ${periodLabel(period)}`} onPointerLeave={() => setActive(null)}>
        {model.paths.map((d, i) => (
          <g key={i}>
            <path d={d} className="kolam-line" stroke="var(--color-line-strong)" strokeWidth="2" />
            <path d={d} pathLength="1" className="kolam-line" stroke="var(--color-fg)" strokeWidth="3" strokeDasharray="1.02"
              strokeDashoffset={1.02 * (1 - elapsed)} style={{ '--from': 1.02, animation: 'kolam-draw 1600ms var(--ease-in-out) both' }} />
          </g>
        ))}
        {model.dots.map((d) => {
          const cx = d.x * UNIT + PAD;
          const cy = d.y * UNIT + PAD;
          const future = d.iso > today;
          const on = shown?.iso === d.iso;
          return (
            <g key={d.iso} tabIndex={future ? -1 : 0} role="img" aria-label={`${d.day}: ${d.amount ? inr(d.amount) : 'nothing spent'}`}
              onPointerEnter={() => setActive(d)} onFocus={() => setActive(d)} onBlur={() => setActive(null)} className="outline-none">
              <circle cx={cx} cy={cy} r={UNIT / 2} fill="transparent" />
              {on && <circle cx={cx} cy={cy} r={d.r + 5} fill="none" stroke="var(--color-kesar)" strokeWidth="2" />}
              <circle cx={cx} cy={cy} r={d.r} fill={future ? 'var(--color-line-strong)' : d.amount || d.iso === today ? 'var(--color-zari)' : 'var(--color-fg-faint)'} />
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-1 flex min-h-6 items-baseline justify-between gap-3 text-sm" aria-live="polite">
        {shown ? (
          <>
            <span className="text-fg-muted">{new Date(`${shown.iso}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}{shown.iso === today ? ', today' : ''}</span>
            <span className="num text-fg">{shown.amount ? `${inr(shown.amount)} in ${shown.entries} ${shown.entries === 1 ? 'entry' : 'entries'}` : shown.iso > today ? 'Still to come' : 'Nothing spent'}</span>
          </>
        ) : <span className="text-fg-muted">Each dot is a day. Bigger means more was spent.</span>}
      </figcaption>
    </figure>
  );
}
