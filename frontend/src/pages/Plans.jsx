import { Check, X } from 'lucide-react';
import { Badge, Button, PageHeader } from '../components/ui';
import { cn } from '../lib/cn';

const PLANS = [
  {
    id: 'basic', name: 'Essential', price: 'Free', current: true,
    features: [
      { name: 'Core Expense Tracking', active: true },
      { name: 'Basic AI Financial Summaries', active: true },
      { name: 'Savings Goals', active: true },
      { name: 'Basic Market Insights', active: false },
      { name: 'Real-time Predictive Engine', active: false },
    ],
  },
  {
    id: 'pro', name: 'Professional', price: '₹1,499',
    features: [
      { name: 'Advanced AI Routing', active: true },
      { name: 'Unlimited Financial Goals', active: true },
      { name: 'What-if budget scenarios', active: true },
      { name: 'Tax planning helpers', active: true },
      { name: 'Custom AI Personas', active: false },
    ],
  },
  {
    id: 'premium', name: 'Elite Wealth', price: '₹4,999', highlight: true,
    features: [
      { name: 'Full spending forecasts', active: true },
      { name: 'Direct Portfolio Management', active: true },
      { name: 'Crypto & Real Estate Assets', active: true },
      { name: '24/7 AI CPA/Tax Consultant', active: true },
      { name: 'API Access for Integrations', active: true },
    ],
  },
];

export default function Plans() {
  return (
    <div className="space-y-9">
      <PageHeader title="Membership" description="Future paid tiers may include deeper AI insights, scenario tools and tax help. Coming soon." />
      <div className="panel grid overflow-hidden lg:grid-cols-3">
        {PLANS.map((p) => (
          <section key={p.id} aria-labelledby={`plan-${p.id}`}
            className={cn('flex flex-col border-b border-line p-6 last:border-b-0 sm:p-8 lg:border-b-0 lg:border-r lg:last:border-r-0', p.highlight && 'on-deep bg-ground')}>
            <div className="flex items-center justify-between gap-3">
              <h2 id={`plan-${p.id}`} className="title text-2xl">{p.name}</h2>
              {p.current ? <Badge tone="pos" dot>Current</Badge> : <Badge tone={p.highlight ? 'warn' : 'neutral'}>Coming soon</Badge>}
            </div>
            <p className="mt-4"><span className="figure text-[2.75rem]">{p.price}</span>{p.price !== 'Free' && <span className="text-fg-muted"> a month</span>}</p>
            <ul className="mt-7 flex-1 space-y-3.5">
              {p.features.map((f) => (
                <li key={f.name} className={cn('flex gap-3 text-base', f.active ? 'text-fg' : 'text-fg-faint')}>
                  {f.active ? <Check className="mt-0.5 h-5 w-5 shrink-0 text-link" aria-hidden="true" /> : <X className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />}
                  {f.name}{!f.active && <span className="sr-only"> (not included)</span>}
                </li>
              ))}
            </ul>
            <Button className="mt-9 w-full" variant={p.highlight ? 'primary' : 'secondary'} disabled>
              {p.current ? 'Current plan' : 'Not available yet'}
            </Button>
          </section>
        ))}
      </div>
    </div>
  );
}
