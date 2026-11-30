import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { AlertTriangle, Check, Trash2 } from 'lucide-react';
import { aiService, apiError } from '../api/aiService';
import { CATEGORIES, inr, todayISO } from '../lib/format';
import { cn } from '../lib/cn';
import { Badge, Button } from './ui';

/**
 * Editable review table for AI/import proposals. Nothing is saved until the
 * user presses Save. Likely duplicates start unticked.
 */
export default function ProposalReview({ proposals, source, method, onDone, onCancel, compact = false }) {
  const [rows, setRows] = useState(() => proposals.map((p, i) => ({ ...p, _id: i, _include: !p.duplicate })));
  const [busy, setBusy] = useState(false);

  const included = rows.filter((r) => r._include);
  const totals = useMemo(() => included.reduce((acc, r) => {
    acc[r.type] += Number(r.amount) || 0;
    return acc;
  }, { expense: 0, income: 0 }), [included]);

  const update = (id, patch) => setRows((rs) => rs.map((r) => (r._id === id ? { ...r, ...patch } : r)));

  const save = async () => {
    const valid = included.filter((r) => Number(r.amount) > 0 && r.date);
    if (!valid.length) { toast.error('Nothing selected to save'); return; }
    setBusy(true);
    try {
      const res = await aiService.confirmTransactions(valid, source);
      toast.success(`Saved ${res.added} entr${res.added === 1 ? 'y' : 'ies'}${res.skipped_duplicates ? `, ${res.skipped_duplicates} duplicate(s) skipped` : ''}`);
      onDone?.(res);
    } catch (err) {
      toast.error(apiError(err, 'Could not save these entries'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="title text-lg">Review {rows.length} entr{rows.length === 1 ? 'y' : 'ies'} before saving</p>
        {method && <Badge tone={method === 'ai' || method === 'vision' ? 'ai' : 'neutral'}>{method === 'ai' ? 'Read by AI' : method === 'vision' ? 'Read from photo' : method === 'rules' ? 'Read by rules' : method.toUpperCase()}</Badge>}
      </div>
      <ul className={cn('space-y-2 overflow-y-auto pr-1', compact ? 'max-h-72' : 'max-h-[420px]')}>
        {rows.map((r) => (
          <li key={r._id} className={cn('rounded-ctl border p-3 transition-opacity duration-150', r._include ? 'border-line-strong bg-surface' : 'border-line bg-sunk opacity-60')}>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => update(r._id, { _include: !r._include })} aria-label={r._include ? 'Exclude' : 'Include'} aria-pressed={r._include}
                className={cn('press grid h-10 w-10 shrink-0 place-items-center rounded-[0.625rem] border', r._include ? 'border-link bg-link text-deep-950' : 'border-line-strong')}>
                {r._include && <Check className="h-5 w-5" strokeWidth={2.5} />}
              </button>
              <input type="date" value={r.date} max={todayISO()} onChange={(e) => update(r._id, { date: e.target.value })}
                className="field h-10 w-[148px] px-2.5 text-[15px]" aria-label="Date" />
              <select value={r.type === 'income' ? 'Income' : r.category} aria-label="Category"
                onChange={(e) => update(r._id, e.target.value === 'Income' ? { type: 'income', category: 'Income' } : { type: 'expense', category: e.target.value })}
                className="field h-10 w-[148px] px-2.5 text-[15px]">
                {[...CATEGORIES, 'Income'].map((c) => <option key={c} value={c} className="bg-surface">{c}</option>)}
              </select>
              <input value={r.merchant || ''} placeholder="Merchant" maxLength={40} onChange={(e) => update(r._id, { merchant: e.target.value })}
                className="field h-10 w-auto min-w-[120px] flex-1 px-2.5 text-[15px]" aria-label="Merchant" />
              <div className="relative">
                <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[15px] text-fg-faint">₹</span>
                <input type="number" min="0" step="any" value={r.amount} onChange={(e) => update(r._id, { amount: e.target.value })}
                  className={cn('field num h-10 w-[124px] pl-6 pr-2.5 text-right text-[15px]', r.type === 'income' && 'text-pos')} aria-label="Amount" />
              </div>
              <button type="button" onClick={() => setRows((rs) => rs.filter((x) => x._id !== r._id))} aria-label="Remove"
                className="press grid h-10 w-10 place-items-center rounded-lg text-fg-faint hover:bg-neg/10 hover:text-neg">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
            {(r.duplicate || r.confidence < 0.5 || r.raw) && (
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-fg-faint">
                {r.duplicate && <span className="flex items-center gap-1 text-warn"><AlertTriangle className="h-3 w-3" /> Looks like an entry you already have</span>}
                {!r.duplicate && r.confidence < 0.5 && <span className="text-warn">Check the category</span>}
                {r.raw && <span className="truncate">“{r.raw}”</span>}
              </div>
            )}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
        <p className="text-sm text-fg-muted">
          {included.length} selected, <span className="num text-fg">{inr(totals.expense)}</span> out
          {totals.income > 0 && <>, <span className="num text-pos">{inr(totals.income)}</span> in</>}
        </p>
        <div className="flex gap-2">
          {onCancel && <Button variant="ghost" onClick={onCancel}>Cancel</Button>}
          <Button onClick={save} isLoading={busy} disabled={!included.length}>Save {included.length || ''}</Button>
        </div>
      </div>
    </div>
  );
}
