import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { PageHeader, useCollapse } from '../components/ui';
import ModelCard from '../components/ModelCard';
import { cn } from '../lib/cn';

const KolamScene = lazy(() => import('../three/KolamScene'));

const STEPS = [
  {
    title: 'You log transactions',
    body: 'Single entries or monthly totals. Each one has a date, so it lands in a real month like 2026-07. January 2026 never merges with January 2027.',
  },
  { title: 'Your own forecast',
    body: 'Each category is forecast from your history: a damped trend model once you have 6+ months, exponential smoothing before that. With little data, it leans on a peer baseline for your income bracket. Every forecast carries an 80% range, and is backtested on your past months.',
  },
  {
    title: 'Overspend risk',
    body: 'The chance that next month\'s spending beats your income, read straight from the forecast and its uncertainty. Drivers show which categories push it up.',
  },
  {
    title: 'Anomalies vs. your normal',
    body: 'Once you have 4+ months, each category is compared with your own median using a robust score, scaled to your income, so a raise doesn\'t look like a spending spike.',
  },
  {
    title: 'An advisor that uses tools, not guesses',
    body: 'The advisor is an agent: it calls tools for your snapshot, forecast, goal simulations, budgets and transactions, and searches a sourced Indian personal-finance knowledge base, citing passages as [1], [2]. It can propose entries or goals, but nothing is saved until you confirm. If the AI is unavailable, an offline answer from the knowledge base steps in.',
  },
];

const FAQ = [
  ['Is the health score AI?', 'No, and that is on purpose. It is a transparent rule-based score from your savings rate, with a penalty when one category dominates. You can reason about every point.'],
  ['What is the peer data?', 'A synthetic reference set of 8,000 monthly budgets. It is only used to give new users a sensible starting point and to show percentiles, never as your forecast once you have history.'],
  ['How accurate is the forecast?', 'Analytics shows the measured average error and how often actual spending landed inside the 80% range, tested on your own past months.'],
  ['Where do the advisor’s facts come from?', 'From a curated knowledge base of Indian personal-finance rules (tax regimes, 80C/80D, PPF/EPF/NPS, SIPs, deposits, credit, insurance), each with its official source and an “as of” date. Tax figures change every Budget, so always confirm on incometax.gov.in before filing.'],
  ['How does the goal simulator work?', 'It runs 4,000 possible futures. Each month your savings are drawn from your forecast and its uncertainty, and you pay your plan plus any earlier shortfall when that month allows. The share of futures that reach the goal on time is your probability.'],
  ['Is this financial advice?', 'No. FinSight is an educational tool. It will not recommend specific stocks or funds.'],
];

function FaqItem({ q, a }) {
  const [open, setOpen] = useState(false);
  const { ref, mounted } = useCollapse(open);
  return (
    <div className="border-b border-line last:border-0">
      <button aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex w-full items-center justify-between gap-4 py-5 text-left text-[17px] font-medium text-fg">
        {q}<ChevronDown className={cn('h-5 w-5 shrink-0 text-fg-faint transition-transform duration-200', open && 'rotate-180')} />
      </button>
      {mounted && <div ref={ref} className="overflow-hidden"><p className="max-w-[68ch] pb-5 text-base leading-relaxed text-fg-muted">{a}</p></div>}
    </div>
  );
}

export default function HowItWorks() {
  const listRef = useRef(null);
  const [active, setActive] = useState(0);

  // The line closes one fifth at a time as each step is read.
  useEffect(() => {
    const items = [...listRef.current.querySelectorAll('[data-step]')];
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) setActive(items.indexOf(e.target)); });
    }, { rootMargin: '-45% 0px -45% 0px' });
    items.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const progress = (active + 1) / STEPS.length;

  return (
    <div className="space-y-16">
      <PageHeader
        title="From a few numbers to a forecast you can trust"
        description="Five honest steps. Nothing here pretends to be smarter than the data behind it."
      />

      <section className="grid gap-10 lg:grid-cols-[minmax(0,26rem)_1fr] lg:gap-16">
        <div className="hidden lg:block">
          <div className="on-deep lit sticky top-24 rounded-panel bg-ground p-8" style={{ backgroundImage: 'radial-gradient(70% 60% at 50% 35%, var(--glow-rani), transparent 75%)' }}>
            <Suspense fallback={<div className="h-[300px]" />}><KolamScene cols={5} rows={4} progress={progress} lit={Math.round(progress * 20)} energy={0.3 + progress * 0.5} className="h-[300px] w-full" /></Suspense>
            <p className="mt-6 text-sm text-fg-muted">Step {active + 1} of {STEPS.length}</p>
            <p className="title mt-1 text-xl">{STEPS[active].title}</p>
          </div>
        </div>
        <ol ref={listRef} className="border-t border-line-strong">
          {STEPS.map((s, i) => (
            <li key={s.title} data-step className="grid grid-cols-[2.5rem_1fr] gap-x-4 border-b border-line py-9 sm:grid-cols-[4rem_1fr]">
              <span className={cn('figure text-3xl transition-colors duration-300', i === active ? 'text-link' : 'text-line-strong')}>{i + 1}</span>
              <div>
                <h2 className="title text-2xl">{s.title}</h2>
                <p className="mt-3 max-w-[64ch] text-[17px] leading-relaxed text-fg-muted">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <ModelCard />

      <section className="grid gap-6 lg:grid-cols-[minmax(0,26rem)_1fr] lg:gap-16">
        <h2 className="title text-[2rem]">Questions and answers</h2>
        <div className="border-t border-line-strong">
          {FAQ.map(([q, a]) => <FaqItem key={q} q={q} a={a} />)}
        </div>
      </section>
    </div>
  );
}
