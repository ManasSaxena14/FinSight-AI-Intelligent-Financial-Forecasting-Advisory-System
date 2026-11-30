import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { ChevronDown, Plus, Trash2, X } from 'lucide-react';
import GoalPlanner from './GoalPlanner';
import { apiError } from '../api/aiService';
import { premiumService } from '../api/premiumService';
import { CHART, dayLabel, inr, todayISO } from '../lib/format';
import { cn } from '../lib/cn';
import { Badge, Button, EmptyState, Field, Panel, Skeleton, useCollapse } from './ui';
import { Strand } from './Kolam';

function NewGoalForm({ open, onClose, onCreated }) {
  const { ref, mounted } = useCollapse(open);
  const [form, setForm] = useState({ name: '', target_amount: '', target_date: '' });
  const [busy, setBusy] = useState(false);
  const tomorrow = todayISO(new Date(Date.now() + 86400000));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await premiumService.createGoal({ ...form, target_amount: parseFloat(form.target_amount) });
      toast.success('Goal created');
      setForm({ name: '', target_amount: '', target_date: '' });
      onCreated();
      onClose();
    } catch (err) {
      toast.error(apiError(err, 'Could not create the goal'));
    } finally {
      setBusy(false);
    }
  };

  if (!mounted) return null;
  return (
    <div ref={ref} className="overflow-hidden">
      <form onSubmit={submit} className="panel mb-2 grid gap-4 p-5 sm:grid-cols-[1.4fr_1fr_1fr_auto] sm:items-end">
        <Field label="Goal" name="goal-name" required maxLength={100} value={form.name} placeholder="Emergency fund, Goa trip…"
          onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <Field label="Target" name="goal-target" type="number" min="1" required prefix="₹" value={form.target_amount}
          onChange={(e) => setForm({ ...form, target_amount: e.target.value })} />
        <Field label="By" name="goal-date" type="date" min={tomorrow} required value={form.target_date}
          onChange={(e) => setForm({ ...form, target_date: e.target.value })} />
        <div className="flex gap-2">
          <Button type="submit" isLoading={busy}>Create</Button>
          <Button type="button" variant="ghost" size="icon" onClick={onClose} aria-label="Cancel"><X className="h-4 w-4" /></Button>
        </div>
      </form>
    </div>
  );
}

function GoalCard({ goal, available, onChanged }) {
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  const planCollapse = useCollapse(planOpen);
  const done = goal.progress_percentage >= 100;
  const color = done ? CHART.ahead : goal.is_on_track ? CHART.pos : CHART.warn;

  const contribute = async (e) => {
    e.preventDefault();
    const value = parseFloat(amount);
    if (!value || value <= 0) return;
    setBusy(true);
    try {
      await premiumService.contributeToGoal(goal.id, value);
      toast.success(`${inr(value)} added to ${goal.name}`);
      setAmount('');
      onChanged();
    } catch (err) {
      toast.error(apiError(err, 'Could not add to this goal'));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm(`Delete "${goal.name}"?`)) return;
    try {
      await premiumService.deleteGoal(goal.id);
      toast.success('Goal deleted');
      onChanged();
    } catch {
      toast.error('Could not delete the goal');
    }
  };

  return (
    <Panel className="page-in p-5 sm:p-7">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="title truncate text-xl">{goal.name}</h2>
          <p className="mt-1 text-[15px] text-fg-muted">
            {goal.days_remaining > 0 ? `${goal.days_remaining} days left` : 'Deadline passed'}, {dayLabel(goal.target_date, { day: 'numeric', month: 'short', year: 'numeric' })}
          </p>
        </div>
        <div className="flex items-center gap-1">
          {done ? <Badge tone="gold">Reached</Badge>
            : <Badge tone={goal.is_on_track ? 'pos' : 'warn'} dot>{goal.is_on_track ? 'On track' : 'Behind'}</Badge>}
          <button onClick={remove} aria-label={`Delete ${goal.name}`} className="press -mr-2 grid h-11 w-11 place-items-center rounded-ctl text-fg-faint hover:bg-neg/10 hover:text-neg">
            <Trash2 className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="mt-5 flex items-baseline justify-between gap-4">
        <p><span className="figure text-[2rem]">{inr(goal.current_savings)}</span> <span className="text-fg-muted">of {inr(goal.target_amount)}</span></p>
        <p className="figure text-2xl" style={{ color }}>{Math.round(goal.progress_percentage)}%</p>
      </div>
      <Strand value={goal.progress_percentage} color={color} className="mt-3" label={`${Math.round(goal.progress_percentage)}% saved`} />

      {!done && goal.track_reason && <p className="mt-4 text-[15px] leading-relaxed text-fg-muted">{goal.track_reason}</p>}

      {!done && (
        <>
          <button type="button" onClick={() => setPlanOpen((o) => !o)} aria-expanded={planOpen}
            className="press mt-5 flex min-h-11 w-full items-center justify-between rounded-ctl border border-line-strong px-4 text-[15px] font-medium text-fg hover:border-fg-faint hover:bg-sunk">
            Simulate whether I make it
            <ChevronDown className={cn('h-5 w-5 transition-transform duration-200', planOpen && 'rotate-180')} aria-hidden="true" />
          </button>
          {planCollapse.mounted && (
            <div ref={planCollapse.ref} className="overflow-hidden">
              <div className="pt-5"><GoalPlanner goalId={goal.id} target={goal.target_amount} /></div>
            </div>
          )}
        </>
      )}

      {!done && (
        <form onSubmit={contribute} className="mt-3 flex gap-2">
          <div className="relative flex-1">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-fg-muted">₹</span>
            <input type="number" min="1" step="any" value={amount} onChange={(e) => setAmount(e.target.value)}
              placeholder={`Up to ${inr(available)}`} className="field pl-8" aria-label={`Add savings to ${goal.name}`} />
          </div>
          <Button type="submit" variant="secondary" isLoading={busy} disabled={!amount}>Add savings</Button>
        </form>
      )}
    </Panel>
  );
}

export default function GoalTracker() {
  const [goals, setGoals] = useState(null);
  const [adding, setAdding] = useState(false);

  const [failed, setFailed] = useState(false);

  const load = useCallback(() => premiumService.getGoals()
    .then((list) => { setGoals(list); setFailed(false); })
    .catch(() => setFailed(true)), []);
  useEffect(() => { load(); }, [load]);

  if (failed && goals === null) {
    return <EmptyState title="Your goals didn't load" description="The server couldn't be reached. Your saved goals are not affected."
      action={<Button onClick={load}>Try again</Button>} />;
  }
  if (goals === null) {
    return <div className="grid gap-6 xl:grid-cols-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-72" />)}</div>;
  }

  const available = goals[0]?.available_savings_balance ?? 0;
  const capacity = goals[0]?.monthly_savings_capacity;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <span className="chip">Unallocated savings <span className="num text-fg">{inr(available)}</span></span>
          {capacity != null && <span className="chip">Recent monthly savings <span className="num text-fg">{inr(capacity)}</span></span>}
        </div>
        {!adding && <Button onClick={() => setAdding(true)}><Plus className="h-4 w-4" /> New goal</Button>}
      </div>
      <NewGoalForm open={adding} onClose={() => setAdding(false)} onCreated={load} />
      {goals.length === 0 && !adding ? (
        <EmptyState title="No goals yet" description="Set a target and a date. We'll check it against what you actually save each month."
          action={<Button onClick={() => setAdding(true)}><Plus className="h-4 w-4" /> Create a goal</Button>} />
      ) : (
        <div className="grid items-start gap-6 xl:grid-cols-2">
          {goals.map((g) => <GoalCard key={g.id} goal={g} available={available} onChanged={load} />)}
        </div>
      )}
    </div>
  );
}
