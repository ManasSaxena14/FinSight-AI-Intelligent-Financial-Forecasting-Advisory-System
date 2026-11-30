import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { expenseService } from '../api/expenseService';
import { Button, PageHeader, Panel, PanelHeader, Skeleton, Stat } from '../components/ui';
import { inr, periodLabel } from '../lib/format';
import { revealChildren } from '../lib/motion';

export default function Profile() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [records, setRecords] = useState(null);
  const rootRef = useRef(null);

  const [failed, setFailed] = useState(false);

  useEffect(() => {
    expenseService.getExpenses().then(setRecords).catch(() => { setFailed(true); setRecords([]); });
  }, []);

  useLayoutEffect(() => {
    if (records === null) return undefined;
    return revealChildren(rootRef.current);
  }, [records]);

  const signOut = () => {
    logout();
    toast.success('Signed out');
    navigate('/welcome');
  };

  if (!user) return null;
  const totals = (records || []).reduce((acc, r) => ({ income: acc.income + r.income, saved: acc.saved + r.savings }), { income: 0, saved: 0 });

  return (
    <div ref={rootRef} className="space-y-8">
      <PageHeader title={user.name || 'Your account'} description="Your account details and full monthly history." />

      <section className="panel grid overflow-hidden lg:grid-cols-[1.5fr_1fr]">
        <div>
          <div className="flex items-center gap-4 p-5 sm:p-7">
            <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-deep-800 text-2xl font-semibold text-white">
              {(user.name || user.email || 'U').charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="title truncate text-xl">{user.name}</p>
              <p className="truncate text-fg-muted">{user.email}</p>
            </div>
          </div>
          <dl className="grid grid-cols-1 divide-y divide-line border-t border-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <Stat label="Months logged" value={records && !failed ? records.length : null} format={(v) => `${Math.round(v)}`} />
            <Stat label="Total income" value={failed ? null : totals.income} format={inr} />
            <Stat label="Total saved" value={failed ? null : totals.saved} format={inr} tone={totals.saved >= 0 ? 'pos' : 'neg'} />
          </dl>
        </div>
        <div className="on-deep flex flex-col justify-between gap-8 bg-ground p-6 sm:p-7">
          <div>
            <h2 className="title text-xl">Essential plan</h2>
            <p className="mt-2 text-fg-muted">All core features are free while FinSight is in early access. You are signed in with a secure, expiring token.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" onClick={() => navigate('/plans')}>View plans</Button>
            <Button variant="danger" onClick={signOut}><LogOut className="h-4 w-4" aria-hidden="true" /> Sign out</Button>
          </div>
        </div>
      </section>

      <Panel data-reveal>
        <PanelHeader title="Monthly history" subtitle="Every month you've logged, newest first" />
        <div className="p-5 sm:p-6">
          {records === null ? <Skeleton className="h-40" /> : records.length === 0 ? (
            <p className="text-sm text-fg-faint">{failed ? 'Your history could not be loaded. Reload the page to try again.' : 'No months logged yet.'}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-[15px]">
                <thead>
                  <tr className="text-left text-sm text-fg-muted">
                    <th className="pb-3 font-normal">Month</th><th className="pb-3 text-right font-normal">Income</th>
                    <th className="pb-3 text-right font-normal">Spending</th><th className="pb-3 text-right font-normal">Saved</th>
                    <th className="pb-3 text-right font-normal">Entries</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {records.map((r) => (
                    <tr key={r.id}>
                      <td className="py-3 text-fg">{periodLabel(r.period)}</td>
                      <td className="num py-3 text-right">{inr(r.income)}</td>
                      <td className="num py-3 text-right">{inr(r.total_expense)}</td>
                      <td className={`num py-3 text-right ${r.savings >= 0 ? 'text-pos' : 'text-neg'}`}>{inr(r.savings)}</td>
                      <td className="num py-3 text-right text-fg-muted">{r.tx_count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Panel>
    </div>
  );
}
