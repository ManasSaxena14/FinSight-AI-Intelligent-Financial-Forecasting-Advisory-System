/* eslint-disable react-refresh/only-export-components */
import { inr, inrCompact } from '../lib/format';

export const AXIS = {
  stroke: 'transparent',
  tick: { fill: '#8d97aa', fontSize: 12, fontFamily: 'Anek, sans-serif' },
  tickLine: false,
  axisLine: false,
};

export const GRID = { stroke: '#222a3a', strokeDasharray: '0', vertical: false };

export const yMoney = { ...AXIS, tickFormatter: inrCompact, width: 56 };

export const CURSOR = { stroke: '#3a4559', strokeWidth: 1 };

export function ChartTooltip({ active, payload, label, labelFormatter, hide = [] }) {
  if (!active || !payload?.length) return null;
  const rows = payload.filter((p) => p.value != null && !hide.includes(p.dataKey));
  if (!rows.length) return null;
  return (
    <div className="floating rounded-ctl border border-line bg-surface px-3 py-2.5">
      <p className="mb-1.5 text-xs text-fg-faint">{labelFormatter ? labelFormatter(label) : label}</p>
      {rows.map((p) => (
        <div key={p.dataKey} className="flex items-center justify-between gap-6 text-[13px]">
          <span className="flex items-center gap-2 text-fg-muted">
            <span className="h-2 w-2 rounded-full" style={{ background: p.color || p.stroke || p.fill }} />
            {p.name}
          </span>
          <span className="num text-fg">{Array.isArray(p.value) ? `${inr(p.value[0])} – ${inr(p.value[1])}` : inr(p.value)}</span>
        </div>
      ))}
    </div>
  );
}
