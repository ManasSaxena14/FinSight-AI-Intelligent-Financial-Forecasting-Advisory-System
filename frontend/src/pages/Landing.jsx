import { Suspense, lazy, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Camera, Check, FileSpreadsheet, MessageSquareText, Mic, PenLine } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Logo from '../components/Logo';
import MonthThread from '../components/landing/MonthThread';
import { Button, SplitWords } from '../components/ui';
import { cn } from '../lib/cn';
import { CATEGORY_COLORS, inr } from '../lib/format';
import { magnetic, playSequences, prefersReducedMotion, revealChildren, ScrollTrigger, tilt, usePanelLight } from '../lib/motion';

const HeroWeave = lazy(() => import('../three/HeroWeave'));
const SpikeTowers = lazy(() => import('../three/SpikeTowers'));
const KolamScene = lazy(() => import('../three/KolamScene'));

const WRAP = 'mx-auto w-full max-w-[1320px] px-4 sm:px-8 lg:px-12';

const NAV = [['Forecast', '#forecast'], ['Advisor', '#advisor'], ['Unusual spending', '#unusual'], ['Logging', '#logging']];

// Sample figures for the public page; every block that uses them says so.
const SHOPPING = [['Jun', 4900], ['Jul', 5300], ['Aug', 5100], ['Sep', 5600], ['Oct', 5200], ['Nov', 16318]];

const LOGGING = [
  { icon: PenLine, way: 'Type it', give: '450 on Swiggy and 1.2k Uber yesterday', read: [['Food', 450, 'Swiggy'], ['Travel', 1200, 'Uber']] },
  { icon: Mic, way: 'Say it', give: 'kal 650 ka Netflix aur 300 chai', read: [['Entertainment', 650, 'Netflix'], ['Food', 300, 'Chai']] },
  { icon: Camera, way: 'Photograph a bill', give: 'A receipt from Chai Point', read: [['Food', 186, 'Chai Point']] },
  { icon: MessageSquareText, way: 'Paste an SMS', give: 'Rs.250.00 debited from A/c XX1234 to VPA swiggy@icici', read: [['Food', 250, 'Swiggy']] },
  { icon: FileSpreadsheet, way: 'Import a statement', give: 'CSV or PDF from your bank', read: [['Bills', 999, 'Airtel'], ['Shopping', 2890, 'Myntra']] },
];

const TICKER = [
  ['450 on Swiggy', 'Food'], ['kal 650 ka Netflix', 'Entertainment'], ['1.2k Uber yesterday', 'Travel'], ['Airtel 999', 'Bills'], ['Myntra 2,890', 'Shopping'],
  ['rent paid 21000', 'Rent'], ['BigBasket 1,240', 'Food'], ['IRCTC 1,310', 'Travel'], ['BookMyShow 760', 'Entertainment'], ['BESCOM 1,650', 'Bills'],
];

function Pill({ category, amount, merchant }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full bg-sunk-2 px-3 py-1 text-sm">
      <span className="h-2 w-2 rounded-full" style={{ background: CATEGORY_COLORS[category] }} aria-hidden="true" />
      <span className="text-fg">{merchant}</span>
      <span className="num text-fg-muted">{inr(amount)}</span>
      <span className="text-fg-faint">{category}</span>
    </span>
  );
}

function AdvisorFrame() {
  return (
    <div data-tilt className="panel floating overflow-hidden lg:grid lg:grid-cols-[17rem_1fr]">
      <div className="hidden border-r border-line bg-sunk p-4 lg:block">
        <p className="px-2 pb-3 text-sm font-semibold text-fg">Conversations</p>
        <ul className="space-y-1 text-sm">
          {['Goa trip in March', 'Why did my score fall?', 'Old or new tax regime', 'Subscriptions I pay for'].map((t, i) => (
            <li key={t} className={cn('truncate rounded-ctl px-3 py-2.5', i === 0 ? 'bg-surface font-medium text-fg' : 'text-fg-muted')}>{t}</li>
          ))}
        </ul>
      </div>
      <div data-seq className="space-y-5 p-5 sm:p-8">
        <p style={{ '--i': 100 }} className="ml-auto w-fit max-w-[34ch] rounded-2xl rounded-br-md bg-deep-800 px-4 py-2.5 text-white">Can I afford a Goa trip in March? And log 450 on Swiggy today.</p>
        <ul style={{ '--i': 600 }} className="flex flex-wrap gap-2 text-[13px] text-fg-muted" aria-label="Steps the advisor took">
          {['Reading your numbers', 'Simulating your goal', 'Searching the knowledge base', 'Preparing entries'].map((t) => (
            <li key={t} className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1"><Check className="h-3.5 w-3.5 text-pos" aria-hidden="true" />{t}</li>
          ))}
        </ul>
        <p style={{ '--i': 1200 }} className="max-w-[62ch] text-[17px] leading-relaxed text-fg">
          Yes, with a <span className="num font-semibold">86%</span> chance. ₹45,000 by March needs <span className="num font-semibold">₹11,250</span> a month, and you have saved about ₹33,000 a month recently. Keep three to six months of expenses in your emergency fund first.
          <span className="mx-1 inline-grid h-5 min-w-5 place-items-center rounded-md bg-ai/12 px-1 align-middle text-xs font-semibold text-ai">1</span>
        </p>
        <div style={{ '--i': 1800 }} className="grid gap-3 md:grid-cols-2">
          <div className="rounded-ctl bg-ai/8 p-4 text-sm">
            <p className="flex items-center gap-2 font-semibold text-ai"><BookOpen className="h-4 w-4" aria-hidden="true" /> Emergency fund basics</p>
            <p className="mt-1.5 text-fg-muted">The passage the answer quotes, with its source and the date it was checked.</p>
          </div>
          <div className="rounded-ctl border border-line-strong p-4 text-sm">
            <p className="font-semibold text-fg">Add this entry?</p>
            <p className="mt-1.5 flex items-center justify-between text-fg-muted"><span>Swiggy, Food, today</span><span className="num text-fg">₹450</span></p>
            <p className="mt-3 text-fg-faint">Waiting for your yes. Nothing is saved yet.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Landing() {
  const { token } = useAuth();
  const rootRef = useRef(null);
  const threadRef = useRef(null);
  const boxRef = useRef(null);
  const barRef = useRef(null);
  const copyA = useRef(null);
  const copyB = useRef(null);
  const [scrolled, setScrolled] = useState(false);
  const [reduced] = useState(prefersReducedMotion);
  const [flat, setFlat] = useState(reduced);

  usePanelLight();

  // Entrances, sequences, leaning frames and magnetic buttons.
  useEffect(() => {
    const root = rootRef.current;
    const cleanups = [revealChildren(root), playSequences(root),
      ...[...root.querySelectorAll('[data-tilt]')].map((el) => tilt(el, 3)),
      ...[...root.querySelectorAll('[data-magnet]')].map((el) => magnetic(el))];
    const bar = ScrollTrigger.create({ start: 0, end: 'max', onUpdate: (self) => { if (barRef.current) barRef.current.style.transform = `scaleX(${self.progress})`; } });
    return () => { cleanups.forEach((c) => c()); bar.kill(); };
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // The page's one moment: the month's line is pulled straight into the forecast.
  useLayoutEffect(() => {
    if (reduced) return undefined;
    const apply = (p) => {
      threadRef.current?.setProgress(p);
      const a = Math.min(1, Math.max(0, (p - 0.04) / 0.2));
      const b = Math.min(1, Math.max(0, (p - 0.3) / 0.2));
      if (copyA.current) {
        copyA.current.style.opacity = String(1 - a);
        copyA.current.style.transform = `translateY(${-24 * a}px)`;
        copyA.current.inert = a > 0.9;
      }
      if (copyB.current) {
        copyB.current.style.opacity = String(b);
        copyB.current.style.transform = `translateY(${24 * (1 - b)}px)`;
      }
    };
    const st = ScrollTrigger.create({ trigger: '[data-thread]', start: 'top top', end: 'bottom bottom', scrub: 0.5, onUpdate: (self) => apply(self.progress) });
    apply(st.progress);
    return () => st.kill();
  }, [reduced]);

  const cta = token ? { to: '/', label: 'Open your dashboard' } : { to: '/register', label: 'Start a free account' };

  const forecastCopy = (
    <>
      <h2 className="headline max-w-[16ch] text-[2.25rem] sm:text-[3.25rem] lg:text-[4rem]">Next month’s forecast, with an 80% range</h2>
      <p className="mt-5 max-w-[52ch] text-[17px] leading-relaxed text-fg-muted sm:text-lg">
        Each of your six categories is forecast from your own months. FinSight tests every forecast against months you have already lived and shows you the average error.
      </p>
    </>
  );

  return (
    <div ref={rootRef} className="min-h-dvh overflow-x-clip bg-ground text-fg">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-ctl focus:bg-brand-400 focus:px-4 focus:py-2 focus:text-deep-950">Skip to content</a>

      <header className={cn('fixed inset-x-0 top-0 z-50 border-b transition-colors duration-300', scrolled ? 'border-line bg-ground/85 backdrop-blur-xl' : 'border-transparent')}>
        <span ref={barRef} aria-hidden="true" className="absolute inset-x-0 bottom-[-1px] h-0.5 origin-left scale-x-0 bg-brand-400" />
        <nav aria-label="Main" className={cn(WRAP, 'flex h-[72px] items-center gap-8')}>
          <Link to="/welcome" aria-label="FinSight AI home"><Logo size={42} /></Link>
          <ul className="ml-auto hidden items-center gap-1 lg:flex">
            {NAV.map(([label, href]) => (
              <li key={href}><a href={href} className="press rounded-ctl px-3 py-2.5 text-[15px] text-fg-muted hover:bg-sunk-2 hover:text-fg">{label}</a></li>
            ))}
          </ul>
          <div className="ml-auto flex items-center gap-2 lg:ml-0">
            {!token && <Link to="/login" className="press hidden rounded-ctl px-3 py-2.5 text-[15px] text-fg-muted hover:bg-sunk-2 hover:text-fg sm:block">Sign in</Link>}
            <Link to={cta.to} className="btn-primary inline-flex h-11 items-center rounded-ctl px-4 text-[15px] font-semibold">{token ? 'Dashboard' : 'Start free'}</Link>
          </div>
        </nav>
      </header>

      <main id="main">
        {/* The month, then the forecast it becomes */}
        <section data-thread id="forecast" className={cn('relative bg-ground', reduced ? '' : 'h-[230svh]')}>
          <div className={cn('flex flex-col overflow-hidden pt-[72px]', reduced ? 'min-h-svh' : 'sticky top-0 h-svh min-h-[620px]')}>
            <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(60% 55% at 72% 78%, var(--glow-jamun), transparent 70%), radial-gradient(45% 40% at 12% 92%, var(--glow-kesar), transparent 70%)' }} />
            {!flat && <Suspense fallback={null}><HeroWeave ref={threadRef} boxRef={boxRef} onUnsupported={() => setFlat(true)} className="absolute inset-0" /></Suspense>}
            <div className={cn(WRAP, 'relative z-10 pt-[clamp(1rem,4.5svh,3.25rem)]')}>
              <div ref={copyA}>
                <h1 className="headline max-w-[22ch] text-[2.6rem] sm:text-[4rem] lg:text-[clamp(3.5rem,5.6vw,5rem)]"><SplitWords text="Personal spending forecasts, built for India" delay={120} /></h1>
                <p className="mt-4 max-w-[62ch] text-[17px] leading-relaxed text-fg-muted sm:text-lg" style={{ animation: 'seq-in 900ms var(--ease-expo) 620ms both' }}>
                  Thirty days, one line. FinSight reads the month you lived and shows what the next one will cost, with a range you can trust and an advisor who knows your numbers.
                </p>
                <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3" style={{ animation: 'seq-in 900ms var(--ease-expo) 780ms both' }}>
                  <Link to={cta.to} data-magnet className="inline-block"><Button size="lg">{cta.label}</Button></Link>
                  {!token && <Link to="/login" className="link py-2 text-base sm:hidden">Sign in</Link>}
                  <a href="#advisor" className="link hidden py-2 text-base sm:inline-block">See the advisor</a>
                </div>
              </div>
              {!reduced && <div ref={copyB} style={{ opacity: 0 }} className="pointer-events-none absolute inset-x-4 top-[clamp(1rem,4.5svh,3.25rem)] sm:inset-x-8 lg:inset-x-12">{forecastCopy}</div>}
            </div>
            <div className={cn(WRAP, 'min-h-[230px] flex-1 pb-3 pt-6')}>
              <div ref={boxRef} className="h-full min-h-[230px] w-full">
                {flat && <MonthThread ref={threadRef} className="h-full min-h-[230px] w-full" />}
              </div>
            </div>
            {reduced && <div className={cn(WRAP, 'relative z-10 pb-20')}>{forecastCopy}</div>}
            <p className={cn(WRAP, 'relative z-10 pb-4 text-[13px] text-fg-faint')}>Sample data. Bigger beads are days with more spending.</p>
          </div>
        </section>

        {/* What people log, as they say it */}
        <div className="relative overflow-hidden border-y border-line bg-surface py-5" aria-hidden="true">
          <div className="marquee">
            {[...TICKER, ...TICKER].map(([t, c], i) => (
              <span key={i} className="mr-10 flex items-center gap-3 whitespace-nowrap text-[17px] text-fg-muted">
                {t}<span className="rounded-full px-2.5 py-0.5 text-sm font-medium text-white" style={{ background: `color-mix(in srgb, ${CATEGORY_COLORS[c]} 78%, black)` }}>{c}</span>
              </span>
            ))}
          </div>
        </div>

        {/* Advisor */}
        <section id="advisor" className="scroll-mt-[72px] py-20 lg:flex lg:min-h-[calc(100svh-72px)] lg:flex-col lg:justify-center lg:py-14">
          <div className={WRAP}>
            <div className="mb-8 grid gap-4 lg:grid-cols-2 lg:items-end lg:gap-16">
              <h2 data-reveal className="headline max-w-[15ch] text-[2.25rem] sm:text-[3.25rem]">An advisor that shows its sources</h2>
              <p className="max-w-[52ch] text-[17px] leading-relaxed text-fg-muted">
                It answers in English, Hindi or Hinglish. Every figure comes from your data, every rule from a dated source, and it saves nothing until you confirm.
              </p>
            </div>
            <div data-reveal><AdvisorFrame /></div>
            <p className="mt-4 text-[13px] text-fg-faint">Sample conversation.</p>
          </div>
        </section>

        {/* Unusual spending */}
        <section id="unusual" className="on-deep relative scroll-mt-[72px] overflow-hidden bg-ground py-20 lg:flex lg:min-h-[calc(100svh-72px)] lg:flex-col lg:justify-center lg:py-14">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(50% 60% at 82% 40%, var(--glow-rani), transparent 70%)' }} />
          <div className={cn(WRAP, 'relative grid gap-10 lg:grid-cols-[1fr_1.35fr] lg:items-center lg:gap-16')}>
            <div>
              <h2 data-reveal className="headline max-w-[14ch] text-[2.25rem] sm:text-[3.25rem]">Alerts for spending that is unusual for you</h2>
              <p data-reveal className="mt-5 max-w-[46ch] text-[17px] leading-relaxed text-fg-muted">
                Each category is compared with your own earlier months and scaled to your income, so a pay rise never reads as a spike.
              </p>
              <dl data-reveal className="mt-8 grid max-w-md grid-cols-2 gap-6 border-t border-line-strong pt-6">
                <div><dt className="text-[15px] text-fg-muted">Above your usual</dt><dd className="figure mt-1 text-[2.25rem] text-brand-300">₹11,098</dd></div>
                <div><dt className="text-[15px] text-fg-muted">Chance of overspending</dt><dd className="figure mt-1 text-[2.25rem] text-pos">4%</dd></div>
              </dl>
            </div>
            <div data-reveal>
              <Suspense fallback={<div className="h-[320px] sm:h-[460px]" />}>
                <SpikeTowers data={SHOPPING} className="h-[320px] sm:h-[460px]" label="Sample shopping spend by month: about 5,000 rupees from June to October, 16,318 in November." />
              </Suspense>
              <ul className="grid grid-cols-6 text-center text-sm">
                {SHOPPING.map(([m, v], i) => <li key={m} className={i === SHOPPING.length - 1 ? 'text-brand-300' : 'text-fg-muted'}><span className="num block font-semibold">{inr(v)}</span>{m}</li>)}
              </ul>
              <p className="mt-4 text-[13px] text-fg-faint">Shopping by month. Sample data.</p>
            </div>
          </div>
        </section>

        {/* Logging */}
        <section id="logging" className="scroll-mt-[72px] bg-ground py-20 lg:flex lg:min-h-[calc(100svh-72px)] lg:flex-col lg:justify-center lg:py-14">
          <div className={WRAP}>
            <div className="mb-8 grid gap-4 lg:grid-cols-2 lg:items-end lg:gap-16">
              <h2 data-reveal className="headline max-w-[14ch] text-[2.25rem] sm:text-[3.25rem]">Five ways to log your spending</h2>
              <p className="max-w-[52ch] text-[17px] leading-relaxed text-fg-muted">Whatever you give it, you check the entries before they are saved. Likely duplicates start unticked.</p>
            </div>
            <ul className="border-t border-line-strong">
              {LOGGING.map((row) => (
                <li key={row.way} data-reveal className="group grid gap-2 border-b border-line py-5 transition-colors duration-300 hover:bg-surface md:grid-cols-[13rem_1fr_auto] md:items-center md:gap-8">
                  <span className="title flex items-center gap-3 text-lg"><row.icon className="h-5 w-5 text-link transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6" strokeWidth={1.9} aria-hidden="true" />{row.way}</span>
                  <span className="text-[17px] text-fg-muted">{row.give}</span>
                  <span className="flex flex-wrap gap-2 md:justify-end">{row.read.map(([c, a, m]) => <Pill key={m} category={c} amount={a} merchant={m} />)}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      {/* Close */}
      <footer className="relative flex min-h-[calc(100svh-72px)] flex-col overflow-hidden bg-ground">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(55% 60% at 74% 46%, var(--glow-jamun), transparent 70%)' }} />
        <div className={cn(WRAP, 'relative grid flex-1 items-center gap-10 py-16 lg:grid-cols-[1fr_1.1fr]')}>
          <div>
            <h2 data-reveal className="headline max-w-[13ch] text-[2.75rem] sm:text-[4.25rem]">Your first month takes a minute</h2>
            <p className="mt-5 max-w-[46ch] text-[17px] leading-relaxed text-fg-muted">Add one month of totals and the forecast starts. Free while FinSight is in early access.</p>
            <div className="mt-8"><Link to={cta.to} data-magnet className="inline-block"><Button size="lg">{cta.label}</Button></Link></div>
          </div>
          <Suspense fallback={<div className="h-[340px] lg:h-[560px]" />}><KolamScene cols={6} rows={5} energy={0.6} spin={0.4} lean={-0.5} className="h-[340px] w-full lg:h-[560px]" /></Suspense>
        </div>
        <div className="border-t border-line">
          <div className={cn(WRAP, 'flex flex-col gap-4 py-7 text-sm text-fg-muted sm:flex-row sm:items-center sm:justify-between')}>
            <Logo size={34} />
            <p>Educational tool. Not investment, tax or legal advice.</p>
            <p>© {new Date().getFullYear()} FinSight AI</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
