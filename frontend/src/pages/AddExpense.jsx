import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Car, ChevronLeft, ChevronRight, Clapperboard, FileUp, Home, Layers, ListPlus, MessageSquareText, ShoppingBag, Trash2, TrendingUp, Utensils, Zap,
} from 'lucide-react';
import { expenseService } from '../api/expenseService';
import { aiService, apiError } from '../api/aiService';
import { ImportStatement, SmartAdd } from '../components/SmartInput';
import { Button, Field, PageHeader, Panel, PanelHeader, Segmented, Select, Tabs } from '../components/ui';
import { cn } from '../lib/cn';
import { CATEGORIES, CATEGORY_COLORS, CHART, currentPeriod, dayLabel, inr, periodLabel, shiftPeriod, todayISO } from '../lib/format';
import { gsap, nudge, prefersReducedMotion } from '../lib/motion';

const ICONS = { Food: Utensils, Travel: Car, Rent: Home, Shopping: ShoppingBag, Bills: Zap, Entertainment: Clapperboard };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function SingleEntry({ onSaved }) {
  const [type, setType] = useState('expense');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Food');
  const [date, setDate] = useState(todayISO());
  const [merchant, setMerchant] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [autoCat, setAutoCat] = useState(null);
  const amountRef = useRef(null);

  // Suggest a category from the merchant (your history first, then merchant rules).
  const suggestCategory = async () => {
    if (type !== 'expense' || merchant.trim().length < 3) return;
    try {
      const r = await aiService.categorize(merchant.trim());
      if (r.category) {
        setCategory(r.category);
        setAutoCat(r.source);
      }
    } catch {
      // suggestion is optional
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    const value = parseFloat(amount);
    if (!Number.isFinite(value) || value <= 0) {
      toast.error('Enter an amount greater than 0');
      nudge(amountRef.current);
      return;
    }
    setBusy(true);
    try {
      await expenseService.addTransaction({
        date, type, amount: value,
        category: type === 'expense' ? category : undefined,
        merchant: merchant || undefined, note: note || undefined,
      });
      toast.success(type === 'income' ? `Income of ${inr(value)} added` : `${inr(value)} added to ${category}`);
      setAmount(''); setMerchant(''); setNote(''); setAutoCat(null);
      onSaved(date.slice(0, 7));
      amountRef.current?.focus();
    } catch (err) {
      toast.error(apiError(err, 'Could not save that entry'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-6 p-5 sm:p-6">
      <Segmented label="Entry type" value={type} onChange={setType} options={[{ id: 'expense', label: 'Expense' }, { id: 'income', label: 'Income' }]} />

      <div>
        <label htmlFor="amount" className="field-label">Amount</label>
        <div className="relative">
          <span className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-3xl text-fg-faint">₹</span>
          <input ref={amountRef} id="amount" type="number" inputMode="decimal" min="0" step="any" autoFocus value={amount}
            onChange={(e) => setAmount(e.target.value)} placeholder="0"
            className="well figure h-20 w-full pl-12 pr-5 text-[2.5rem] text-fg outline-none placeholder:text-line-strong" />
        </div>
      </div>

      {type === 'expense' && (
        <div>
          <p className="field-label">Category {autoCat && <span className="ml-1 text-ai">auto-picked from {autoCat}</span>}</p>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-3 2xl:grid-cols-6">
            {CATEGORIES.map((c) => {
              const Icon = ICONS[c];
              const active = category === c;
              return (
                <button key={c} type="button" onClick={() => { setCategory(c); setAutoCat(null); }}
                  className={cn('press flex min-h-[4.5rem] flex-col items-center justify-center gap-1.5 rounded-ctl border-2 px-1 py-2.5 text-[13px]',
                    active ? 'bg-sunk font-semibold text-fg' : 'border-line text-fg-muted hover:border-line-strong hover:text-fg')}
                  style={active ? { borderColor: CATEGORY_COLORS[c] } : undefined} aria-pressed={active}>
                  <Icon className="h-5 w-5" style={{ color: CATEGORY_COLORS[c] }} strokeWidth={2} aria-hidden="true" />
                  {c}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Date" type="date" name="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} required />
        <Field label={type === 'income' ? 'Source (optional)' : 'Merchant (optional)'} name="merchant" maxLength={80}
          value={merchant} onChange={(e) => setMerchant(e.target.value)} onBlur={suggestCategory}
          placeholder={type === 'income' ? 'Salary, freelance…' : 'Swiggy, Uber, BigBasket…'} />
      </div>
      <Field label="Note (optional)" name="note" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Anything to remember" />

      <Button type="submit" size="lg" className="w-full" isLoading={busy}>
        Add {type}
      </Button>
    </form>
  );
}

function MonthlyTotals({ period, setPeriod, onSaved }) {
  const [income, setIncome] = useState('');
  const [values, setValues] = useState(() => Object.fromEntries(CATEGORIES.map((c) => [c, ''])));
  const [busy, setBusy] = useState(false);
  const [year, month] = period.split('-').map(Number);
  const now = currentPeriod();
  const years = Array.from({ length: 6 }, (_, i) => new Date().getFullYear() - i);

  const total = CATEGORIES.reduce((s, c) => s + (parseFloat(values[c]) || 0), 0);
  const inc = parseFloat(income) || 0;

  const setYM = (y, m) => {
    const p = `${y}-${String(m).padStart(2, '0')}`;
    setPeriod(p > now ? now : p);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (inc <= 0 && total <= 0) {
      toast.error('Add income or at least one expense');
      return;
    }
    setBusy(true);
    try {
      await expenseService.addMonthlyTotals({
        period, income: inc,
        expenses: Object.fromEntries(CATEGORIES.map((c) => [c, parseFloat(values[c]) || 0])),
      });
      toast.success(`${periodLabel(period)} updated`);
      setIncome('');
      setValues(Object.fromEntries(CATEGORIES.map((c) => [c, ''])));
      onSaved(period);
    } catch (err) {
      toast.error(apiError(err, 'Could not save these totals'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-6 p-5 sm:p-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Select id="month" label="Month" value={month} onChange={(e) => setYM(year, Number(e.target.value))}>
          {MONTHS.map((m, i) => <option key={m} value={i + 1} className="bg-surface">{m}</option>)}
        </Select>
        <Select id="year" label="Year" value={year} onChange={(e) => setYM(Number(e.target.value), month)}>
          {years.map((y) => <option key={y} value={y} className="bg-surface">{y}</option>)}
        </Select>
        <Field label="Income" name="income" type="number" min="0" step="any" prefix="₹" value={income}
          onChange={(e) => setIncome(e.target.value)} placeholder="0" />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {CATEGORIES.map((c) => {
          const Icon = ICONS[c];
          return (
            <label key={c} className="well flex cursor-text items-center gap-3 px-4 py-1.5">
              <Icon className="h-4 w-4 shrink-0" style={{ color: CATEGORY_COLORS[c] }} strokeWidth={1.75} />
              <span className="w-28 shrink-0 text-[15px] text-fg">{c}</span>
              <span className="text-sm text-fg-faint">₹</span>
              <input type="number" min="0" step="any" value={values[c]} placeholder="0"
                onChange={(e) => setValues((v) => ({ ...v, [c]: e.target.value }))}
                className="num h-9 min-w-0 flex-1 bg-transparent text-right text-[17px] text-fg outline-none placeholder:text-fg-faint" />
            </label>
          );
        })}
      </div>

      <div className="grid grid-cols-3 gap-3 rounded-ctl bg-sunk p-4">
        <div><p className="text-sm text-fg-muted">Income</p><p className="num mt-1 text-fg">{inr(inc)}</p></div>
        <div><p className="text-sm text-fg-muted">Spending</p><p className="num mt-1 text-fg">{inr(total)}</p></div>
        <div><p className="text-sm text-fg-muted">Saved</p><p className={cn('num mt-1', inc - total >= 0 ? 'text-pos' : 'text-neg')}>{inr(inc - total)}</p></div>
      </div>
      <p className="text-sm text-fg-muted">These amounts are added to anything already logged for {periodLabel(period)}.</p>

      <Button type="submit" size="lg" className="w-full" isLoading={busy}>
        Save {periodLabel(period)}
      </Button>
    </form>
  );
}

export default function AddExpense() {
  const navigate = useNavigate();
  const [tab, setTab] = useState('smart');
  const [period, setPeriod] = useState(currentPeriod());
  const [txs, setTxs] = useState([]);
  const [month, setMonth] = useState(null);
  const [loadingTxs, setLoadingTxs] = useState(true);
  const formRef = useRef(null);
  const redirectTimerRef = useRef(null);
  const requestRef = useRef(0);

  // Cancel any pending redirect on unmount
  useEffect(() => () => {
    if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
  }, []);

  const scheduleRedirect = () => {
    if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
    toast('Redirecting to overview in 7 s…', {
      duration: 7000,
      id: 'redirect-toast',
    });
    redirectTimerRef.current = setTimeout(() => navigate('/'), 7000);
  };

  const loadMonth = useCallback(async (p) => {
    setLoadingTxs(true);
    const request = ++requestRef.current; // a slow earlier month must not overwrite a later one
    try {
      const [list, records] = await Promise.all([
        expenseService.getTransactions({ period: p, limit: 200 }),
        expenseService.getExpenses(),
      ]);
      if (request !== requestRef.current) return;
      setTxs(list);
      setMonth(records.find((r) => r.period === p) || null);
    } catch {
      if (request !== requestRef.current) return;
      setTxs([]);
      setMonth(null);
      toast.error('Could not load that month');
    } finally {
      if (request === requestRef.current) setLoadingTxs(false);
    }
  }, []);

  useEffect(() => { loadMonth(period); }, [period, loadMonth]);

  useLayoutEffect(() => {
    if (formRef.current && !prefersReducedMotion()) gsap.fromTo(formRef.current, { opacity: 0 }, { opacity: 1, duration: 0.18 });
  }, [tab]);

  const onSaved = (p) => {
    if (p !== period) setPeriod(p);
    else loadMonth(p);
    scheduleRedirect();
  };

  const onBatchSaved = (res) => {
    const latest = res?.periods?.[res.periods.length - 1];
    if (latest && latest !== period) setPeriod(latest);
    else loadMonth(period);
    scheduleRedirect();
  };

  const remove = async (tx) => {
    try {
      await expenseService.deleteTransaction(tx.id);
      toast.success('Entry removed');
      loadMonth(period);
    } catch {
      toast.error('Could not remove that entry');
    }
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Log what came in and what went out"
        description="Type or say it, snap a receipt, import a bank statement, or enter a whole month. You review everything before it's saved."
      />

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <Panel>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
            <Tabs value={tab} onChange={setTab} tabs={[
              { id: 'smart', label: 'Smart add', icon: MessageSquareText },
              { id: 'single', label: 'Single entry', icon: ListPlus },
              { id: 'import', label: 'Import', icon: FileUp },
              { id: 'monthly', label: 'Monthly totals', icon: Layers },
            ]} />
          </div>
          <div ref={formRef}>
            {tab === 'smart' && <SmartAdd onSaved={(res) => onBatchSaved(res)} />}
            {tab === 'single' && <SingleEntry onSaved={onSaved} />}
            {tab === 'import' && <ImportStatement onSaved={(res) => onBatchSaved(res)} />}
            {tab === 'monthly' && <MonthlyTotals period={period} setPeriod={setPeriod} onSaved={onSaved} />}
          </div>
        </Panel>

        <Panel className="flex flex-col">
          <PanelHeader
            title={periodLabel(period)}
            subtitle={month ? `${month.tx_count} entries, saved ${inr(month.savings)}` : 'No entries yet'}
            action={
              <div className="flex gap-1">
                <Button variant="ghost" size="icon" onClick={() => setPeriod(shiftPeriod(period, -1))} aria-label="Previous month"><ChevronLeft className="h-5 w-5" /></Button>
                <Button variant="ghost" size="icon" disabled={period >= currentPeriod()} onClick={() => setPeriod(shiftPeriod(period, 1))} aria-label="Next month"><ChevronRight className="h-5 w-5" /></Button>
              </div>
            }
          />
          {month && (
            <div className="mx-5 mt-4 grid grid-cols-3 gap-2 sm:mx-6">
              <div className="panel-inset p-3"><p className="text-sm text-fg-muted">In</p><p className="num text-sm text-pos">{inr(month.income)}</p></div>
              <div className="panel-inset p-3"><p className="text-sm text-fg-muted">Out</p><p className="num text-sm">{inr(month.total_expense)}</p></div>
              <div className="panel-inset p-3"><p className="text-sm text-fg-muted">Saved</p><p className={cn('num text-sm', month.savings >= 0 ? 'text-pos' : 'text-neg')}>{inr(month.savings)}</p></div>
            </div>
          )}
          <ul className="mt-3 max-h-[560px] flex-1 divide-y divide-line overflow-y-auto px-5 pb-3 sm:px-6">
            {!loadingTxs && txs.length === 0 && (
              <li className="py-10 text-fg-muted">Nothing logged for {periodLabel(period)}.</li>
            )}
            {txs.map((tx) => {
              const Icon = tx.type === 'income' ? TrendingUp : ICONS[tx.category];
              return (
                <li key={tx.id} className="group flex items-center gap-3.5 py-2.5">
                  {Icon && <Icon className="h-5 w-5 shrink-0" aria-hidden="true" style={{ color: tx.type === 'income' ? CHART.pos : CATEGORY_COLORS[tx.category] }} strokeWidth={1.75} />}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-medium text-fg">{tx.merchant || tx.category}</p>
                    <p className="truncate text-sm text-fg-faint">
                      {dayLabel(tx.date)}
                      {tx.note ? `, ${tx.note}` : ''}{tx.source === 'monthly-form' ? ', monthly total' : ''}
                    </p>
                  </div>
                  <span className={cn('num text-[15px]', tx.type === 'income' ? 'text-pos' : 'text-fg')}>{tx.type === 'income' ? '+' : '−'}{inr(tx.amount)}</span>
                  <button onClick={() => remove(tx)} aria-label={`Delete ${tx.merchant || tx.category}, ${inr(tx.amount)}`}
                    className="press -mr-2 grid h-10 w-10 shrink-0 place-items-center rounded-ctl text-fg-faint hover:bg-neg/10 hover:text-neg">
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="border-t border-line px-5 py-4 sm:px-6">
            <Link to="/analytics" className="link py-1 text-[15px]">
              See the forecast for this data
            </Link>
          </div>
        </Panel>
      </div>
    </div>
  );
}
