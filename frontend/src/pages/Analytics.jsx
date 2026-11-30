import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';
import { expenseService, notifyExpensesUpdated } from '../api/expenseService';
import { mlService } from '../api/mlService';
import ScenarioAnalyzer from '../components/ScenarioAnalyzer';
import ForecastChart, { ForecastLegend } from '../components/ForecastChart';
import { BudgetsPanel, ChangeExplainer, RecurringPanel } from '../components/AIInsights';
import { Strand } from '../components/Kolam';
import { Badge, Button, EmptyState, FeedbackButtons, Meter, PageHeader, Panel, PanelHeader, Skeleton, Stat, StatStrip, Tabs } from '../components/ui';
import { aiService, apiError } from '../api/aiService';
import { CATEGORY_COLORS, CHART, inr, inrCompact, periodLabel } from '../lib/format';
import { revealChildren } from '../lib/motion';

const SpendSkyline = lazy(() => import('../three/SpendSkyline'));

const RISK_TONE = { low: { badge: 'pos', hex: CHART.pos }, medium: { badge: 'warn', hex: CHART.warn }, high: { badge: 'neg', hex: CHART.neg } };

function Recommendations({ items: initial, hidden: initialHidden }) {
  const [items, setItems] = useState(initial);
  const [hidden, setHidden] = useState(initialHidden);

  const rate = async (item, rating) => {
    await aiService.itemFeedback('recommendation', item.key, rating);
    if (rating === 'down') {
      setItems((list) => list.filter((i) => i.key !== item.key));
      setHidden((h) => h + 1);
    } else {
      setItems((list) => list.map((i) => (i.key === item.key ? { ...i, feedback: rating === 'clear' ? null : rating } : i)));
    }
  };

  return (
    <ul className="divide-y divide-line px-5 pb-4 pt-3 sm:px-6">
      {items.map((r) => (
        <li key={r.key} className="flex items-start gap-3 py-4">
          <p className="flex-1 text-[15px] leading-relaxed text-fg">{r.text}</p>
          <FeedbackButtons value={r.feedback} label="this recommendation" onRate={(v) => rate(r, v)} />
        </li>
      ))}
      {items.length === 0 && <li className="py-4 text-fg-muted">No recommendations to show.</li>}
      {hidden > 0 && (
        <li className="py-3">
          <button type="button" className="link py-1 text-sm"
            onClick={async () => {
              try {
                await aiService.resetFeedback('recommendation');
                notifyExpensesUpdated();
              } catch (err) {
                toast.error(apiError(err, 'Could not show them again'));
              }
            }}>
            Show {hidden} hidden
          </button>
        </li>
      )}
    </ul>
  );
}

function Shares({ expenses }) {
  const data = Object.entries(expenses).filter(([, v]) => v > 0).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  const total = data.reduce((s, d) => s + d.value, 0) || 1;
  return (
    <div className="px-5 pb-6 pt-5 sm:px-6">
      <p className="figure text-[2rem]">{inr(total)}</p>
      <div className="mt-4 flex h-7 gap-0.5 overflow-hidden rounded-lg" role="img" aria-label={data.map((d) => `${d.name} ${Math.round((d.value / total) * 100)}%`).join(', ')}>
        {data.map((d) => <div key={d.name} title={`${d.name}: ${inr(d.value)}`} style={{ width: `${(d.value / total) * 100}%`, background: CATEGORY_COLORS[d.name] }} />)}
      </div>
      <ul className="mt-5 divide-y divide-line">
        {data.map((d) => (
          <li key={d.name} className="flex items-center gap-3 py-2.5 text-[15px]">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: CATEGORY_COLORS[d.name] }} aria-hidden="true" />
            <span className="flex-1 text-fg">{d.name}</span>
            <span className="num text-fg-muted">{inr(d.value)}</span>
            <span className="num w-12 text-right font-medium text-fg">{((d.value / total) * 100).toFixed(0)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Analytics() {
  const [months, setMonths] = useState('3');
  const [records, setRecords] = useState(null);
  const [insights, setInsights] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const rootRef = useRef(null);
  const requestRef = useRef(0);

  const load = useCallback(async (horizon) => {
    setLoading(true);
    setError(null);
    const request = ++requestRef.current; // only the latest horizon may update the page
    try {
      const recs = await expenseService.getExpenses();
      const next = recs.length ? await mlService.getInsights(Number(horizon)) : null;
      if (request !== requestRef.current) return;
      setRecords(recs);
      setInsights(next);
    } catch (err) {
      if (request === requestRef.current) setError(apiError(err, 'Could not load analytics right now.'));
    } finally {
      if (request === requestRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => { load(months); }, [months, load]);
  useEffect(() => {
    const refresh = () => load(months);
    window.addEventListener('expenses:updated', refresh);
    return () => window.removeEventListener('expenses:updated', refresh);
  }, [months, load]);

  useLayoutEffect(() => {
    if (loading || !insights) return undefined;
    return revealChildren(rootRef.current);
  }, [loading, insights]);

  const header = (
    <PageHeader
      title="Your money, forecast"
      description="Every number here comes from your own history. The more months you add, the sharper the forecast and the more personal the anomaly checks."
      actions={<Tabs label="Forecast length" value={months} onChange={setMonths} tabs={[{ id: '3', label: '3 months' }, { id: '6', label: '6 months' }, { id: '12', label: '12 months' }]} />}
    />
  );

  if (loading && !insights) {
    return (
      <div className="space-y-6" aria-busy="true">{header}
        <Skeleton className="h-32" />
        <Skeleton className="h-[420px]" />
      </div>
    );
  }
  if (error) return <div className="space-y-6">{header}<EmptyState title="Analytics unavailable" description={error} action={<Button onClick={() => load(months)}>Try again</Button>} /></div>;
  if (!records?.length || !insights) {
    return (
      <div className="space-y-6">{header}
        <EmptyState title="No data yet" description="Add a month of income and spending to see forecasts, risk and anomalies."
          action={<Link to="/add-expense"><Button>Add money</Button></Link>} />
      </div>
    );
  }

  const { forecast, risk, anomalies, health, pattern, benchmarks, model_info: model } = insights;
  const latest = records.find((r) => r.period === insights.latest_period) || records[0];
  const mtd = insights.month_to_date;
  const next = forecast.forecast[0];
  const riskTone = RISK_TONE[risk.risk_level];
  const riskPct = risk.overspend_probability * 100;
  const riskText = riskPct > 0 && riskPct < 1 ? '<1%' : `${Math.round(riskPct)}%`;
  const skyline = Object.entries(latest.expenses).map(([name, amount]) => ({ name, amount }));

  return (
    <div ref={rootRef} className="space-y-6">
      {header}

      <StatStrip data-reveal>
        <Stat label={`${periodLabel(next.period)} forecast${mtd ? ', full month' : ''}`} value={next.predicted_expense} format={inr}
          sub={`80% range ${inrCompact(next.lower)} to ${inrCompact(next.upper)}`} />
        <Stat label="Overspend risk" value={riskPct} format={(v) => (v > 0 && v < 1 ? '<1%' : `${Math.round(v)}%`)}
          tone={risk.risk_level === 'low' ? 'pos' : risk.risk_level === 'medium' ? 'warn' : 'neg'} sub="Chance next month's spending exceeds income" />
        <Stat label="Health score" value={health.score} format={(v) => `${Math.round(v)}`}
          tone={health.score >= 75 ? 'pos' : health.score >= 40 ? 'gold' : 'neg'} sub={`${health.status}, ${health.savings_rate_pct}% saved`} />
        <Stat label="Spending style" value={pattern.archetype} sub={`Largest: ${pattern.dominant_category} (${pattern.dominant_pct}%)`} />
      </StatStrip>

      {mtd && (
        <div data-reveal className="grid gap-4 rounded-panel bg-kesar-deep p-5 sm:grid-cols-[1fr_18rem] sm:items-center sm:p-6">
          <p className="max-w-[70ch] text-[15px] leading-relaxed text-fg">
            <span className="font-semibold">{mtd.label}, day {mtd.day_of_month}.</span>{' '}
            You've spent <span className="num font-semibold">{inr(mtd.spent_so_far)}</span> of a projected <span className="num font-semibold">{inr(mtd.projected_total)}</span>.
            This month is still filling up, so it's left out of the models until it's complete.
          </p>
          <div>
            <Meter value={mtd.spent_share_pct} color={mtd.spent_share_pct > 100 ? 'bg-neg' : 'bg-link'} className="!bg-black/30" />
            <p className="num mt-2 text-sm text-fg-muted">{mtd.spent_share_pct}% of forecast</p>
          </div>
        </div>
      )}

      <Panel data-reveal className="overflow-hidden">
        <PanelHeader title="Spending forecast"
          subtitle={`${forecast.history_months} month(s) of history, trend ${forecast.trend_direction} (${forecast.change_vs_last_pct > 0 ? '+' : ''}${forecast.change_vs_last_pct}% vs last month)`}
          action={<ForecastLegend />} />
        <div className="h-[360px] px-1 pb-3 pt-4 sm:px-3"><ForecastChart records={records} forecast={forecast} monthToDate={mtd} /></div>
        <dl className="grid border-t border-line sm:grid-cols-3 sm:divide-x sm:divide-line">
          {forecast.forecast.slice(0, 3).map((f) => (
            <div key={f.period} className="border-b border-line px-5 py-4 last:border-b-0 sm:border-b-0 sm:px-6">
              <dt className="text-sm text-fg-muted">{f.label}</dt>
              <dd className="figure mt-1.5 text-2xl">{inr(f.predicted_expense)}</dd>
              <dd className={`num mt-1.5 text-sm ${f.savings >= 0 ? 'text-pos' : 'text-neg'}`}>{f.savings >= 0 ? 'Saves' : 'Short by'} {inr(Math.abs(f.savings))}</dd>
            </div>
          ))}
        </dl>
      </Panel>

      <section className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
        <Panel data-reveal>
          <PanelHeader title="Overspend risk" subtitle={`For ${periodLabel(risk.period)}, from the forecast distribution`}
            action={<Badge tone={riskTone.badge} dot>{risk.risk_level}</Badge>} />
          <div className="px-5 pb-5 pt-4 sm:px-6">
            <p className="figure text-[3.5rem]" style={{ color: riskTone.hex }}>{riskText}</p>
            <Strand value={riskPct} color={riskTone.hex} className="mt-3" label={`${riskText} chance of overspending`} />
            <dl className="mt-4 space-y-2 text-[15px]">
              <div className="flex justify-between"><dt className="text-fg-muted">Expected margin</dt><dd className={`num ${risk.expected_margin >= 0 ? 'text-pos' : 'text-neg'}`}>{inr(risk.expected_margin, { sign: true })}</dd></div>
              <div className="flex justify-between"><dt className="text-fg-muted">Chance of saving under 10%</dt><dd className="num">{Math.round(risk.low_savings_probability * 100)}%</dd></div>
            </dl>
            <p className="mt-3 text-sm leading-relaxed text-fg-faint">Probability that spending beats income, using the forecast and its uncertainty.</p>
          </div>
          <div className="border-t border-line px-5 py-4 sm:px-6">
            <h4 className="font-semibold">What's driving it</h4>
            <ul className="mt-2 divide-y divide-line">
              {risk.drivers.slice(0, 4).map((d) => (
                <li key={d.category} className="flex flex-wrap items-center gap-x-3 py-2.5 text-[15px]">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: CATEGORY_COLORS[d.category] }} aria-hidden="true" />
                  <span className="flex-1 text-fg">{d.category}</span>
                  <span className="num text-fg">{inr(d.forecast)}</span>
                  <span className={`num w-full text-right text-sm sm:w-36 ${d.above_peer_median > 0 ? 'text-warn' : 'text-fg-faint'}`}>{inr(d.above_peer_median, { sign: true })} vs peers</span>
                </li>
              ))}
            </ul>
          </div>
        </Panel>

        <div className="space-y-6">
        <Panel data-reveal>
          <PanelHeader title="Unusual spending"
            subtitle={anomalies.baseline === 'personal' ? `Compared with your own last ${anomalies.baseline_months} months` : 'Compared with peers until you have 4+ months'}
            action={<Badge tone={anomalies.anomalies.length ? 'warn' : 'pos'} dot>{anomalies.anomalies.length ? `${anomalies.anomalies.length} flagged` : 'All normal'}</Badge>} />
          <div className="space-y-3 p-5 sm:p-6">
            {anomalies.anomalies.length === 0 && (
              <p className="text-[15px] text-fg-muted">Nothing unusual this month. Every category is within your normal range.</p>
            )}
            {anomalies.anomalies.map((a) => (
              <div key={a.category} className="rounded-ctl bg-warn/10 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-fg">{a.category}</p>
                  <div className="flex gap-1.5">
                    <Badge tone={a.severity === 'critical' ? 'neg' : 'warn'}>{a.severity}</Badge>
                    <Badge className="bg-surface">{a.method === 'personal' ? 'vs your normal' : 'vs peers'}</Badge>
                  </div>
                </div>
                <p className="mt-1.5 text-[15px] leading-relaxed text-fg-muted">{a.message}</p>
              </div>
            ))}
            {insights.alerts.length > 0 && (
              <div className="pt-2">
                <h4 className="font-semibold">Budget alerts</h4>
                <ul className="mt-2 space-y-2">
                  {insights.alerts.map((a) => (
                    <li key={a} className="flex gap-2.5 text-[15px] leading-relaxed text-fg-muted">
                      <AlertTriangle className="mt-1 h-4 w-4 shrink-0 text-warn" aria-hidden="true" />{a.replace(/^(CRITICAL|ALERT|WARNING):\s*/, '')}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </Panel>
        <Panel data-reveal>
          <PanelHeader title="Recommendations" subtitle="Rate them and FinSight reorders tips for you" />
          <Recommendations key={(insights.recommendation_items || []).map((r) => r.key).join('|') + insights.recommendations_hidden}
            items={insights.recommendation_items || insights.recommendations.map((t) => ({ text: t, key: t }))}
            hidden={insights.recommendations_hidden || 0} />
        </Panel>
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div data-reveal className="on-deep lit flex flex-col overflow-hidden rounded-panel bg-ground" style={{ backgroundImage: 'radial-gradient(70% 70% at 60% 60%, var(--glow-rani), transparent 75%)' }}>
          <PanelHeader title="Spending skyline" subtitle={`${periodLabel(latest.period)}, each tower is a category`} />
          <Suspense fallback={<Skeleton className="m-6 h-[300px] " />}>
            <SpendSkyline data={skyline} className="min-h-[340px] flex-1" />
          </Suspense>
        </div>
        <Panel data-reveal>
          <PanelHeader title="Share of spending" subtitle={periodLabel(latest.period)} />
          <Shares expenses={latest.expenses} />
        </Panel>
      </section>

      <section className="grid items-start gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <ChangeExplainer />
          <BudgetsPanel />
        </div>
        <div className="space-y-6">
        <Panel data-reveal>
          <PanelHeader title="You and your peers" subtitle="Income-normalised percentile within your income bracket" />
          <ul className="space-y-5 p-5 sm:p-6">
            {benchmarks.map((b) => (
              <li key={b.category}>
                <div className="mb-1.5 flex items-center justify-between gap-3 text-[15px]">
                  <span className="text-fg">{b.category}</span>
                  <span className="num text-sm text-fg-muted">{inr(b.actual)}, peers {inr(b.peer_median)}</span>
                </div>
                <Meter value={b.peer_percentile} color={b.peer_percentile > 75 ? 'bg-kesar' : 'bg-link'} />
                <p className="mt-1.5 text-sm text-fg-faint">Higher than {Math.round(b.peer_percentile)}% of peers</p>
              </li>
            ))}
          </ul>
          <p className="border-t border-line px-5 py-3.5 text-sm text-fg-faint sm:px-6">Peer data is a synthetic reference set, used only for comparison and cold-start.</p>
        </Panel>
          <RecurringPanel />
        </div>
      </section>

      <ScenarioAnalyzer currentIncome={latest.income} currentExpenses={latest.expenses} />

      <section className="border-t border-line-strong pt-8">
        <h3 className="title text-xl">How these numbers are made</h3>
        <dl className="mt-4 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
          {[
            ['Forecast', model.forecast],
            ['Forecast accuracy', model.backtest ? `${model.backtest.mape_pct}% average error, ${model.backtest.interval_coverage_pct}% inside range (${model.backtest.evaluated_months} months tested)` : 'Shown once you have 4+ months'],
            ['Overspend risk', model.risk],
            ['Anomalies', model.anomalies],
            ['Health score', model.health_score],
            ['Reference data', model.reference_data],
          ].map(([k, v]) => (
            <div key={k} className="border-b border-line py-4">
              <dt className="text-sm text-fg-muted">{k}</dt>
              <dd className="mt-1 text-[15px] text-fg">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-sm text-fg-faint">Estimates, not financial advice.</p>
      </section>
    </div>
  );
}
