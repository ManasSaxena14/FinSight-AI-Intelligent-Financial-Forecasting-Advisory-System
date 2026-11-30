/* eslint-disable react-refresh/only-export-components */
import { Fragment, Suspense, forwardRef, lazy, useEffect, useLayoutEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Loader2, ThumbsDown, ThumbsUp } from 'lucide-react';
import { cn } from '../../lib/cn';
import { countUp, gsap, prefersReducedMotion } from '../../lib/motion';
import Kolam from '../Kolam';

const KolamScene = lazy(() => import('../../three/KolamScene'));

// ── Button ─────────────────────────────────────────────────────────────────

const BUTTON_VARIANTS = {
  primary: 'btn-primary',
  secondary: 'border border-line-strong bg-surface text-fg hover:border-fg-faint hover:bg-sunk',
  ghost: 'text-fg-muted hover:bg-sunk-2 hover:text-fg',
  danger: 'border border-neg/40 bg-transparent text-neg hover:bg-neg/10',
};
const BUTTON_SIZES = {
  sm: 'h-9 gap-1.5 rounded-[0.625rem] px-3.5 text-sm',
  md: 'h-11 gap-2 rounded-ctl px-4.5 text-[15px]',
  lg: 'h-13 gap-2.5 rounded-ctl px-6 text-base',
  icon: 'h-10 w-10 rounded-ctl',
};

export const Button = forwardRef(function Button(
  { variant = 'primary', size = 'md', isLoading = false, className, children, disabled, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      className={cn(
        'press inline-flex select-none items-center justify-center whitespace-nowrap font-semibold disabled:opacity-50',
        BUTTON_VARIANTS[variant],
        BUTTON_SIZES[size],
        className,
      )}
      {...props}
    >
      {isLoading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
});

// ── Panel ──────────────────────────────────────────────────────────────────

export function Panel({ className, children, ...props }) {
  return <div className={cn('panel', className)} {...props}>{children}</div>;
}

export function PanelHeader({ title, subtitle, action, className }) {
  return (
    <div className={cn('flex flex-wrap items-start justify-between gap-x-4 gap-y-2 px-5 pt-5 sm:px-6 sm:pt-6', className)}>
      <div className="min-w-0">
        <h3 className="title text-xl text-fg">{title}</h3>
        {subtitle && <p className="mt-1 text-sm text-fg-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

// ── Form fields ────────────────────────────────────────────────────────────

export const Field = forwardRef(function Field({ label, hint, error, prefix, className, id, ...props }, ref) {
  const inputId = id || props.name;
  const noteId = error || hint ? `${inputId}-note` : undefined;
  return (
    <div className="w-full">
      {label && <label htmlFor={inputId} className="field-label">{label}</label>}
      <div className="relative">
        {prefix && <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[15px] text-fg-muted">{prefix}</span>}
        <input ref={ref} id={inputId} aria-invalid={error ? true : undefined} aria-describedby={noteId}
          className={cn('field', prefix && 'pl-8', error && 'border-neg', className)} {...props} />
      </div>
      {error ? <p id={noteId} className="mt-1.5 text-sm text-neg">{error}</p> : hint ? <p id={noteId} className="mt-1.5 text-sm text-fg-faint">{hint}</p> : null}
    </div>
  );
});

export function Select({ label, className, children, id, ...props }) {
  return (
    <div className="w-full">
      {label && <label htmlFor={id} className="field-label">{label}</label>}
      <select id={id} className={cn('field cursor-pointer appearance-none bg-[length:16px] bg-[right_12px_center] bg-no-repeat pr-9', className)}
        style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%238d97aa' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")" }}
        {...props}>
        {children}
      </select>
    </div>
  );
}

// ── Badge ──────────────────────────────────────────────────────────────────

const BADGE_TONES = {
  neutral: 'bg-sunk-2 text-fg-muted',
  gold: 'bg-kesar-deep text-kesar',
  pos: 'bg-pos/12 text-pos',
  neg: 'bg-neg/12 text-neg',
  warn: 'bg-warn/14 text-warn',
  ai: 'bg-ai/12 text-ai',
};

export function Badge({ tone = 'neutral', className, children, dot = false }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[13px] font-medium', BADGE_TONES[tone], className)}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

// ── Animated number ────────────────────────────────────────────────────────

export function AnimatedNumber({ value, format, className, duration = 1.2, delay = 0 }) {
  const ref = useRef(null);
  const last = useRef(0);
  useEffect(() => {
    if (value == null || !Number.isFinite(Number(value))) return;
    countUp(ref.current, Number(value), { from: last.current, duration, delay, format });
    last.current = Number(value);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return <span ref={ref} className={className}>{value == null ? '—' : format ? format(0) : '0'}</span>;
}

// ── Figure: one number in a ruled strip ────────────────────────────────────

const FIGURE_TONES = { neutral: 'text-fg', gold: 'text-link', pos: 'text-pos', neg: 'text-neg', warn: 'text-warn' };

/** A strip of related numbers sharing one sheet, divided by rules instead of boxed one by one. */
export function StatStrip({ children, className, ...props }) {
  return (
    <dl className={cn('panel stat-strip', className)} {...props}>
      {children}
    </dl>
  );
}

export function Stat({ label, value, format, sub, tone = 'neutral', className, delay = 0 }) {
  return (
    <div className={cn('min-w-0 px-4 py-5 sm:px-6', className)}>
      <dt className="text-sm text-fg-muted">{label}</dt>
      <dd className={cn('figure mt-2 truncate text-[1.6rem] sm:text-[2rem]', FIGURE_TONES[tone])}>
        {typeof value === 'number' ? <AnimatedNumber value={value} format={format} delay={delay} /> : value ?? '—'}
      </dd>
      {sub && <dd className="mt-2 text-[13px] leading-snug text-fg-faint">{sub}</dd>}
    </div>
  );
}

// ── Headline words that rise in turn ───────────────────────────────────────

export function SplitWords({ text, delay = 0 }) {
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" style={{ '--d': `${delay}ms` }}>
        {text.split(' ').map((w, i, all) => (
          <Fragment key={i}><span className="word" style={{ '--i': i }}><span>{w}</span></span>{i < all.length - 1 ? ' ' : ''}</Fragment>
        ))}
      </span>
    </>
  );
}

// ── Page header ────────────────────────────────────────────────────────────

export function PageHeader({ title, accent, description, actions, className }) {
  return (
    <header className={cn('flex flex-col gap-5 md:flex-row md:items-end md:justify-between', className)}>
      <div className="max-w-2xl">
        <h1 className="title text-[2rem] text-fg sm:text-[2.6rem]"><SplitWords text={`${title}${accent ? ` ${accent}` : ''}`} /></h1>
        {description && <p className="mt-3 max-w-[62ch] text-base text-fg-muted" style={{ animation: 'seq-in 700ms var(--ease-expo) 260ms both' }}>{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

// ── Tabs with a sliding indicator ──────────────────────────────────────────

export function Tabs({ tabs, value, onChange, className, label }) {
  const listRef = useRef(null);
  const pillRef = useRef(null);
  const ready = useRef(false);
  useLayoutEffect(() => {
    const place = (animate) => {
      const active = listRef.current?.querySelector(`[data-tab="${value}"]`);
      if (!active || !pillRef.current) return;
      const to = { x: active.offsetLeft, width: active.offsetWidth };
      if (animate && !prefersReducedMotion()) gsap.to(pillRef.current, { ...to, duration: 0.24, overwrite: true });
      else gsap.set(pillRef.current, to);
    };
    place(ready.current);
    ready.current = true;
    const ro = new ResizeObserver(() => place(false));
    ro.observe(listRef.current);
    return () => ro.disconnect();
  }, [value, tabs.length]);
  const onKeyDown = (e) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const i = tabs.findIndex((t) => t.id === value);
    const next = tabs[(i + step + tabs.length) % tabs.length];
    onChange(next.id);
    listRef.current?.querySelector(`[data-tab="${next.id}"]`)?.focus();
  };
  return (
    <div ref={listRef} role="tablist" aria-label={label} onKeyDown={onKeyDown}
      className={cn('scrollbar-none relative inline-flex max-w-full overflow-x-auto rounded-ctl bg-sunk-2 p-1', className)}>
      <span ref={pillRef} aria-hidden="true" className="absolute bottom-1 left-0 top-1 rounded-[0.55rem] bg-surface shadow-[0_1px_0_rgb(255_255_255/0.06)_inset,0_2px_8px_rgb(0_0_0/0.45)]" style={{ width: 0 }} />
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={value === t.id}
          tabIndex={value === t.id ? 0 : -1}
          data-tab={t.id}
          onClick={() => onChange(t.id)}
          className={cn('relative z-10 inline-flex h-9 shrink-0 items-center gap-2 rounded-[0.55rem] px-3.5 text-sm font-medium transition-colors duration-150',
            value === t.id ? 'text-fg' : 'text-fg-muted hover:text-fg')}
        >
          {t.icon && <t.icon className="h-4 w-4" strokeWidth={2} aria-hidden="true" />}
          {t.label}
        </button>
      ))}
    </div>
  );
}

// ── Segmented choice (two or more equal options) ───────────────────────────

export function Segmented({ options, value, onChange, label, className }) {
  return (
    <div role="radiogroup" aria-label={label} className={cn('grid gap-1 rounded-ctl bg-sunk-2 p-1', className)} style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={value === o.id} onClick={() => onChange(o.id)}
          className={cn('press flex h-10 items-center justify-center gap-2 rounded-[0.55rem] text-sm font-medium',
            value === o.id ? 'bg-surface text-fg shadow-[0_1px_0_rgb(255_255_255/0.06)_inset,0_2px_8px_rgb(0_0_0/0.45)]' : 'text-fg-muted hover:text-fg')}>
          {o.icon && <o.icon className="h-4 w-4" aria-hidden="true" />}{o.label}
        </button>
      ))}
    </div>
  );
}

// ── Meter (horizontal bar) ─────────────────────────────────────────────────

export function Meter({ value = 0, color = 'bg-link', fill, className, label }) {
  const pct = Math.max(0, Math.min(100, Number(value) || 0));
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(pct));
    return () => cancelAnimationFrame(id);
  }, [pct]);
  return (
    <div className={cn('h-2 w-full overflow-hidden rounded-full bg-track', className)} role={label ? 'img' : undefined} aria-label={label}>
      <div className={cn('h-full w-full origin-left rounded-full', !fill && color)}
        style={{ background: fill, transform: `translateX(${shown - 100}%)`, transition: 'transform 1200ms var(--ease-expo)', boxShadow: fill ? `0 0 16px ${fill}66` : undefined }} />
    </div>
  );
}

// ── Skeleton & empty state ─────────────────────────────────────────────────

export function Skeleton({ className }) {
  return <div className={cn('skeleton rounded-panel', className)} aria-hidden="true" />;
}

export function EmptyState({ title, description, action, className }) {
  return (
    <div className={cn('panel grid items-center gap-8 px-6 py-10 sm:px-10 md:grid-cols-[1fr_auto]', className)}>
      <div>
        <h2 className="title text-2xl text-fg">{title}</h2>
        {description && <p className="mt-2 max-w-[56ch] text-fg-muted">{description}</p>}
        {action && <div className="mt-6">{action}</div>}
      </div>
      <Suspense fallback={<div className="hidden h-60 w-72 md:block" />}><KolamScene cols={5} rows={4} progress={0.22} lit={4} className="hidden h-60 w-72 md:block" /></Suspense>
    </div>
  );
}

/** Small working indicator: a line travelling round a six-dot kolam. */
export function Working({ className = 'w-9', label = 'Working' }) {
  return <Kolam cols={3} rows={2} running stroke={5} dot={5} trackOpacity={0.15} className={cn('text-link', className)} label={label} />;
}

// ── Disclosure helper used by tips/anomaly lists ──────────────────────────

export function useCollapse(open) {
  const ref = useRef(null);
  const [mounted, setMounted] = useState(open);
  // Mount immediately when opening (state adjusted during render, not in an effect).
  if (open && !mounted) setMounted(true);
  useLayoutEffect(() => {
    if (!ref.current) return;
    if (open) gsap.fromTo(ref.current, { height: 0, opacity: 0 }, { height: 'auto', opacity: 1, duration: 0.26 });
    else gsap.to(ref.current, { height: 0, opacity: 0, duration: 0.18, onComplete: () => setMounted(false) });
  }, [open, mounted]);
  return { ref, mounted };
}

// ── Thumbs feedback ────────────────────────────────────────────────────────

export function FeedbackButtons({ value, onRate, className, label = 'this' }) {
  const [busy, setBusy] = useState(false);
  const rate = async (rating) => {
    if (busy) return;
    setBusy(true);
    try {
      await onRate(value === rating ? 'clear' : rating);
    } catch {
      toast.error('Could not save your rating');
    } finally {
      setBusy(false);
    }
  };
  return (
    <span className={cn('inline-flex items-center gap-0.5', className)}>
      {[{ rating: 'up', icon: ThumbsUp, text: 'Helpful' }, { rating: 'down', icon: ThumbsDown, text: 'Not helpful' }].map((b) => (
        <button key={b.rating} type="button" disabled={busy} onClick={() => rate(b.rating)} aria-pressed={value === b.rating}
          aria-label={`${b.text}: ${label}`} title={b.text}
          className={cn('press grid h-9 w-9 place-items-center rounded-[0.625rem] disabled:opacity-50',
            value === b.rating ? (b.rating === 'up' ? 'bg-pos/12 text-pos' : 'bg-neg/12 text-neg') : 'text-fg-faint hover:bg-sunk-2 hover:text-fg')}>
          <b.icon className="h-4 w-4" fill={value === b.rating ? 'currentColor' : 'none'} />
        </button>
      ))}
    </span>
  );
}
