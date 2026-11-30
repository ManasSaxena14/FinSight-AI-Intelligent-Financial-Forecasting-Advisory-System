import { Suspense, lazy, useMemo, useState } from 'react';
import { inr, periodLabel, todayISO } from '../lib/format';
import { prefersReducedMotion } from '../lib/motion';
import MonthKolam from './MonthKolam';

const KolamScene = lazy(() => import('../three/KolamScene'));
const webgl = (() => {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
})();

/**
 * The month woven in 3D: one bead per day, sized by that day's spending, the
 * line drawn as far as the month has gone. The flat version takes over where
 * WebGL or motion is unavailable; a list of days stays available to screen readers.
 */
export default function MonthKolam3D({ period, transactions = [], className }) {
  const [hover, setHover] = useState(-1);
  const today = todayISO();
  const model = useMemo(() => {
    const [y, m] = period.split('-').map(Number);
    const count = new Date(y, m, 0).getDate();
    const lead = (new Date(y, m - 1, 1).getDay() + 6) % 7;
    const spent = {};
    const entries = {};
    transactions.forEach((t) => {
      if (t.type !== 'expense' || !t.date?.startsWith(period)) return;
      spent[t.date] = (spent[t.date] || 0) + Number(t.amount);
      entries[t.date] = (entries[t.date] || 0) + 1;
    });
    const max = Math.max(1, ...Object.values(spent));
    const days = Array.from({ length: count }, (_, i) => {
      const iso = `${period}-${String(i + 1).padStart(2, '0')}`;
      const n = i + lead;
      return { x: n % 7, y: Math.floor(n / 7), i, iso, amount: spent[iso] || 0, entries: entries[iso] || 0 };
    });
    return { days, radii: days.map((d) => (d.amount ? 0.1 + Math.sqrt(d.amount / max) * 0.17 : 0.06)) };
  }, [period, transactions]);

  if (!webgl || prefersReducedMotion()) return <MonthKolam period={period} transactions={transactions} className={className} />;

  const elapsed = model.days.filter((d) => d.iso <= today).length;
  const shown = model.days[hover] ?? model.days.find((d) => d.iso === today) ?? null;
  return (
    <figure className={className}>
      <Suspense fallback={<div className="h-[320px] sm:h-[380px]" />}>
        <KolamScene dots={model.days} radii={model.radii} progress={elapsed / model.days.length} lit={elapsed} energy={0.4} spin={0.12} lean={-0.3} fit={1.05}
          onHover={setHover} className="h-[320px] w-full sm:h-[380px]" label={`Daily spending for ${periodLabel(period)}`} />
      </Suspense>
      <figcaption className="flex min-h-6 items-baseline justify-between gap-3 text-sm">
        {shown ? (
          <>
            <span className="text-fg-muted">{new Date(`${shown.iso}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}{shown.iso === today ? ', today' : ''}</span>
            <span className="num text-fg">{shown.amount ? `${inr(shown.amount)} in ${shown.entries} ${shown.entries === 1 ? 'entry' : 'entries'}` : shown.iso > today ? 'Still to come' : 'Nothing spent'}</span>
          </>
        ) : <span className="text-fg-muted">Each bead is a day. Bigger means more was spent.</span>}
      </figcaption>
      <ul className="sr-only">{model.days.filter((d) => d.amount).map((d) => <li key={d.iso}>{d.i + 1}: {inr(d.amount)}</li>)}</ul>
    </figure>
  );
}
