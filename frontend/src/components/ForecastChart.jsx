import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AXIS, ChartTooltip, CURSOR, GRID, yMoney } from './charts';
import { CHART, periodLabel } from '../lib/format';

/** Past spending, the forecast ahead and its 80% band. An in-progress month is shown as a point, not trained on. */
export default function ForecastChart({ records, forecast, monthToDate, months = 12, showIncome = true, showAxis = true }) {
  const data = [...records].reverse().filter((r) => r.period !== monthToDate?.period).slice(-months).map((r) => ({
    name: periodLabel(r.period, { short: true }), Actual: r.total_expense, Income: r.income,
  }));
  const anchor = data.length - 1;
  (forecast?.forecast || []).forEach((f) => data.push({
    name: periodLabel(f.period, { short: true }),
    Forecast: f.predicted_expense,
    Range: [f.lower, f.upper],
    Income: f.predicted_income,
    SoFar: f.period === monthToDate?.period ? monthToDate.spent_so_far : undefined,
  }));
  if (anchor >= 0) {
    data[anchor].Forecast = data[anchor].Actual;
    data[anchor].Range = [data[anchor].Actual, data[anchor].Actual];
  }
  return (
    <ResponsiveContainer width="100%" height="100%">
      <ComposedChart data={data} margin={{ top: 12, right: 28, left: showAxis ? 4 : 28, bottom: 0 }}>
        <CartesianGrid {...GRID} />
        <XAxis dataKey="name" {...AXIS} minTickGap={18} tickMargin={8} />
        {showAxis && <YAxis {...yMoney} />}
        <Tooltip content={<ChartTooltip />} cursor={CURSOR} />
        <Area dataKey="Range" name="80% range" stroke="none" fill={CHART.ahead} fillOpacity={0.16} animationDuration={1500} />
        {showIncome && <Line dataKey="Income" name="Income" stroke={CHART.income} strokeWidth={2} dot={false} animationDuration={1500} />}
        <Line type="monotone" dataKey="Actual" name="Spent" stroke={CHART.actual} strokeWidth={2.5} dot={{ r: 4, fill: CHART.actual, strokeWidth: 0 }} activeDot={{ r: 6 }} animationDuration={1500} />
        <Line dataKey="SoFar" name="Spent so far" stroke="none" dot={{ r: 5, fill: '#121722', stroke: CHART.actual, strokeWidth: 2.5 }} isAnimationActive={false} />
        <Line dataKey="Forecast" name="Forecast" stroke={CHART.ahead} strokeWidth={2.5} strokeDasharray="1 7" strokeLinecap="round" dot={{ r: 4, fill: CHART.ahead, strokeWidth: 0, strokeDasharray: '0' }} activeDot={{ r: 6 }} animationDuration={1500} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

export function ForecastLegend({ income = true }) {
  const items = [['Spent', CHART.actual, 'line'], ['Forecast', CHART.ahead, 'dots'], ['80% range', CHART.ahead, 'band']];
  if (income) items.push(['Income', CHART.income, 'line']);
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-[13px] text-fg-muted">
      {items.map(([label, color, kind]) => (
        <li key={label} className="flex items-center gap-2">
          <svg width="22" height="10" aria-hidden="true">
            {kind === 'band' ? <rect width="22" height="10" rx="3" fill={color} fillOpacity="0.28" />
              : <line x1="2" x2="20" y1="5" y2="5" stroke={color} strokeWidth="3" strokeLinecap="round" strokeDasharray={kind === 'dots' ? '1 6' : undefined} />}
          </svg>
          {label}
        </li>
      ))}
    </ul>
  );
}
