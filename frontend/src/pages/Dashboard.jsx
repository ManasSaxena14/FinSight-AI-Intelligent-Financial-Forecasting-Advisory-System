import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { TrendingDown, TrendingUp } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { expenseService } from '../api/expenseService';
import { mlService } from '../api/mlService';
import { premiumService } from '../api/premiumService';
import { Badge, Button, EmptyState, Meter, Panel, PanelHeader, Skeleton, SplitWords, Stat, StatStrip } from '../components/ui';
import { Strand } from '../components/Kolam';
import MonthKolam3D from '../components/MonthKolam3D';
import ForecastChart, { ForecastLegend } from '../components/ForecastChart';
import { DigestCard } from '../components/AIInsights';
import { CATEGORY_COLORS, dayLabel, greeting, inr, inrCompact, periodLabel } from '../lib/format';
import { revealChildren } from '../lib/motion';

export default function Dashboard() {
  const { user } = useAuth();
  const [state, setState] = useState({ loading: true, records: [], insights: null, summary: null, txs: [], goals: [] });
  const [month, setMonth] = useState({ period: null, txs: [] });
  const rootRef = useRef(null);

  const load = useCallback(async () => {
    const [records, insights, summary, txs, goals] = await Promise.allSettled([
      expenseService.getExpenses(),
      mlService.getInsights(3),
      premiumService.getMonthlySummary(),
      expenseService.getTransactions({ limit: 6 }),
      premiumService.getGoals(),
    ]);
    const value = (r, fallback) => (r.status === 'fulfilled' ? r.value : fallback);
    setState({
      loading: false,
      failed: records.status === 'rejected',
      records: value(records, []),
      insights: value(insights, null),
      summary: value(summary, null),
      txs: value(txs, []),
      goals: value(goals, []),
    });
    // Daily dots for the month kolam. Display only: the page works without it.
    const period = value(records, [])[0]?.period;
    if (period) {
      expenseService.getTransactions({ period, limit: 500 })
        .then((list) => setMonth({ period, txs: list }))
        .catch(() => setMonth({ period, txs: [] }));
    }
  }, []);

  useEffect(() => {
    // load() only sets state after its awaited requests resolve.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
    window.addEventListener('expenses:updated', load);
    return () => window.removeEventListener('expenses:updated', load);
  }, [load]);

  useLayoutEffect(() => {
    if (state.loading) return undefined;
    return revealChildren(rootRef.current);
  }, [state.loading]);

  const { insights, records } = state;
  const firstName = (user?.name || '').split(' ')[0];

  if (state.loading) {
    return (
      <div className="space-y-6" aria-busy="true">
        <Skeleton className="h-[26rem] " />
        <Skeleton className="h-32" />
        <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]"><Skeleton className="h-80" /><Skeleton className="h-80" /></div>
      </div>
    );
  }

  if (state.failed) {
    return (
      <EmptyState title="Your overview didn't load" description="The server couldn't be reached. Your saved data is not affected."
        action={<Button onClick={load}>Try again</Button>} />
    );
  }

  if (!records.length) {
    return (
      <div className="space-y-8">
        <h1 className="title text-[2rem] sm:text-[2.6rem]">{greeting()}{firstName ? `, ${firstName}` : ''}</h1>
        <EmptyState
          title="Add your first month"
          description="Log your income and spending once and FinSight starts forecasting, scoring and advising. Each extra month makes the forecast sharper."
          action={<Link to="/add-expense"><Button size="lg">Add money</Button></Link>}
        />
      </div>
    );
  }

  const latest = records[0];
  const health = insights?.health;
  const forecast = insights?.forecast;
  const risk = insights?.risk;
  const rate = latest.income > 0 ? (latest.savings / latest.income) * 100 : 0;
  const mtd = insights?.month_to_date;
  const categories = Object.entries(latest.expenses).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const maxCat = categories[0]?.[1] || 1;

  return (
    <div ref={rootRef} className="space-y-6">
      {/* The month at the threshold */}
      <section className="on-deep lit grid gap-10 overflow-hidden rounded-panel bg-ground p-6 sm:p-9 xl:grid-cols-[1fr_minmax(0,28rem)] xl:gap-10" data-reveal
        style={{ backgroundImage: 'radial-gradient(60% 80% at 88% 30%, var(--glow-rani), transparent 70%), radial-gradient(40% 60% at 0% 100%, var(--glow-kesar), transparent 70%)' }}>
        <div className="flex min-w-0 flex-col">
          <h1 className="title text-[2rem] sm:text-[2.75rem]"><SplitWords text={`${greeting()}${firstName ? `, ${firstName}` : ''}`} /></h1>
          <p className="mt-2 text-fg-muted">{periodLabel(latest.period)}, {latest.tx_count} {latest.tx_count === 1 ? 'entry' : 'entries'}</p>
          <p className="mt-6 max-w-[58ch] text-lg leading-relaxed sm:text-xl" style={{ animation: 'seq-in 900ms var(--ease-expo) 250ms both' }}>
            {state.summary?.reply || 'Summary unavailable right now.'}
          </p>
          {state.summary?.reply && <p className="mt-3 text-[13px] text-fg-faint">{state.summary.source === 'fallback' ? 'Rule-based summary (AI offline)' : 'AI summary of your own figures'}</p>}
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/advisor"><Button>Ask the advisor</Button></Link>
            <Link to="/analytics"><Button variant="secondary">Full analytics</Button></Link>
          </div>
          <div className="mt-auto pt-10">
            <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
              <p><span className="figure text-[3.25rem]">{health?.score ?? '—'}</span><span className="ml-3 text-fg-muted">Health score{health?.status ? `, ${health.status.toLowerCase()}` : ''}</span></p>
              <p className="text-[13px] text-fg-faint">{insights ? `${insights.latest_label}. ` : ''}Savings rate and spending concentration</p>
            </div>
            <Strand value={health?.score ?? 0} color="var(--color-pos)" className="mt-3" label={`Health score ${health?.score ?? 'not available'} out of 100`} />
          </div>
        </div>
        <MonthKolam3D period={latest.period} transactions={month.period === latest.period ? month.txs : []} className="mx-auto w-full max-w-[30rem] self-center" />
      </section>

      <StatStrip data-reveal>
        <Stat label="Income" value={latest.income} format={inr} sub={mtd ? `${periodLabel(latest.period)} so far` : periodLabel(latest.period)} />
        <Stat label="Spending" value={latest.total_expense} format={inr}
          sub={mtd ? `${Math.round(mtd.spent_share_pct)}% of this month's forecast` : `${categories.length} categories`} />
        <Stat label="Saved" value={latest.savings} format={inr} tone={latest.savings >= 0 ? 'pos' : 'neg'}
          sub={mtd ? 'So far, month in progress' : latest.savings >= 0 ? 'Surplus this month' : 'Deficit this month'} />
        <Stat label="Savings rate" value={rate} format={(v) => `${v.toFixed(1)}%`} tone={rate >= 20 ? 'pos' : rate >= 10 ? 'gold' : 'neg'}
          sub={mtd ? 'So far, target 20% or more' : 'Target: 20% or more'} />
      </StatStrip>

      <section className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <Panel data-reveal>
          <PanelHeader
            title="Spending ahead"
            subtitle={forecast ? `${mtd ? `${periodLabel(forecast.forecast[0].period)} (full month)` : 'Next month'}: about ${inr(forecast.predicted_next_month_expense)}, 80% range ${inrCompact(forecast.forecast[0].lower)} to ${inrCompact(forecast.forecast[0].upper)}` : 'The forecast appears after your first month'}
            action={risk && <Badge tone={risk.risk_level === 'low' ? 'pos' : risk.risk_level === 'medium' ? 'warn' : 'neg'} dot>
              {Math.round(risk.overspend_probability * 100)}% overspend risk
            </Badge>}
          />
          <div className="h-[280px] px-1 pt-4"><ForecastChart records={records} forecast={forecast} monthToDate={mtd} months={6} showIncome={false} showAxis={false} /></div>
          <div className="px-5 pb-5 pt-2 sm:px-6"><ForecastLegend income={false} /></div>
        </Panel>

        <Panel data-reveal>
          <PanelHeader title="Where it went" subtitle={periodLabel(latest.period)} />
          <ul className="space-y-4 px-5 pb-6 pt-5 sm:px-6">
            {categories.map(([cat, amount]) => (
              <li key={cat}>
                <div className="mb-1.5 flex items-center justify-between text-[15px]">
                  <span className="flex items-center gap-2.5 text-fg">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: CATEGORY_COLORS[cat] }} aria-hidden="true" />{cat}
                  </span>
                  <span className="num text-fg">{inr(amount)}</span>
                </div>
                <Meter value={(amount / maxCat) * 100} fill={CATEGORY_COLORS[cat]} />
              </li>
            ))}
          </ul>
        </Panel>
      </section>

      <DigestCard />

      <section className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <Panel data-reveal>
          <PanelHeader title="Recent activity" action={<Link to="/add-expense" className="link py-1 text-[15px]">Add money</Link>} />
          <ul className="divide-y divide-line px-5 pb-3 pt-3 sm:px-6">
            {state.txs.length === 0 && <li className="py-6 text-fg-muted">No transactions yet.</li>}
            {state.txs.map((tx) => (
              <li key={tx.id} className="flex items-center gap-3.5 py-3.5">
                {tx.type === 'income' ? <TrendingUp className="h-5 w-5 shrink-0 text-pos" aria-hidden="true" /> : <TrendingDown className="h-5 w-5 shrink-0" style={{ color: CATEGORY_COLORS[tx.category] }} aria-hidden="true" />}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-medium text-fg">{tx.merchant || tx.category}</p>
                  <p className="text-sm text-fg-faint">{tx.category}, {dayLabel(tx.date)}</p>
                </div>
                <span className={`num text-[15px] ${tx.type === 'income' ? 'text-pos' : 'text-fg'}`}>{tx.type === 'income' ? '+' : '−'}{inr(tx.amount)}</span>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel data-reveal>
          <PanelHeader title="Goals" action={<Link to="/goals" className="link py-1 text-[15px]">Manage goals</Link>} />
          <ul className="divide-y divide-line px-5 pb-4 pt-2 sm:px-6">
            {state.goals.length === 0 && (
              <li className="py-4 text-fg-muted">No goals yet. <Link to="/goals" className="link">Set your first one</Link>.</li>
            )}
            {state.goals.slice(0, 3).map((g) => (
              <li key={g.id} className="py-4">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="truncate text-[15px] font-medium text-fg">{g.name}</p>
                  <p className="num text-[15px] text-fg">{Math.round(g.progress_percentage)}%</p>
                </div>
                <Strand value={g.progress_percentage} className="mt-1.5" label={`${g.name}: ${Math.round(g.progress_percentage)}% saved`} />
                <p className="mt-1 flex justify-between text-sm text-fg-muted">
                  <span className="num">{inr(g.current_savings)} of {inr(g.target_amount)}</span>
                  <span className={g.is_on_track ? 'text-pos' : 'text-warn'}>{g.is_on_track ? 'On track' : 'Behind'}</span>
                </p>
              </li>
            ))}
          </ul>
        </Panel>
      </section>
    </div>
  );
}
