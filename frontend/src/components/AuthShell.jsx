import { Suspense, lazy, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { prefersReducedMotion } from '../lib/motion';
import Kolam from './Kolam';
import Logo from './Logo';
import { SplitWords } from './ui';

const KolamScene = lazy(() => import('../three/KolamScene'));
const PulliField = lazy(() => import('../three/PulliField'));

const POINTS = [
  'Forecasts from your own months, each with an 80% range',
  'Unusual spending judged against your normal',
  'An advisor that cites sources and saves nothing without you',
];

/**
 * Split auth layout. The line on the left is drawn as the form is filled in,
 * and closes when sign-in succeeds (`leaving`), after which `onLeft` fires.
 */
export default function AuthShell({ title, subtitle, children, footer, leaving = false, onLeft }) {
  const cardRef = useRef(null);
  const [filled, setFilled] = useState(0);

  useEffect(() => {
    const card = cardRef.current;
    if (!card) return undefined;
    const measure = () => {
      const inputs = [...card.querySelectorAll('input[required]')];
      setFilled(inputs.length ? inputs.filter((i) => i.value && i.checkValidity()).length / inputs.length : 0);
    };
    measure();
    card.addEventListener('input', measure);
    return () => card.removeEventListener('input', measure);
  }, []);

  useLayoutEffect(() => {
    if (!leaving) return undefined;
    const id = setTimeout(() => onLeft?.(), prefersReducedMotion() ? 0 : 1000);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaving]);

  const progress = leaving ? 1 : 0.2 + filled * 0.62;

  return (
    <div className="grid min-h-dvh bg-ground lg:grid-cols-[1.15fr_1fr]">
      <section className="on-deep relative hidden flex-col justify-between overflow-hidden bg-ground p-12 lg:flex xl:p-16"
        style={{ backgroundImage: 'radial-gradient(60% 55% at 50% 34%, var(--glow-rani), transparent 70%), radial-gradient(50% 40% at 0% 100%, var(--glow-kesar), transparent 70%)' }}>
        <Link to="/welcome" aria-label="FinSight AI home" className="relative z-10 w-fit"><Logo size={38} /></Link>
        <Suspense fallback={null}>
          <KolamScene cols={6} rows={5} progress={progress} lit={Math.round(progress * 30)} energy={leaving ? 1.4 : 0.3 + filled * 0.6} leaving={leaving} spin={0.22} lean={-0.4}
            className="absolute inset-x-0 top-16 h-[62%]" />
        </Suspense>
        <div className="relative z-10 max-w-xl">
          <h2 className="headline text-[2.6rem] xl:text-[3.1rem]"><SplitWords text="Know what next month will cost" delay={300} /></h2>
          <ul className="mt-6 space-y-2 text-[17px] text-fg-muted">
            {POINTS.map((p) => <li key={p} className="flex gap-3"><span className="mt-[0.6em] h-2 w-2 shrink-0 rounded-full bg-brand-400" aria-hidden="true" />{p}</li>)}
          </ul>
        </div>
      </section>

      <section className="relative flex flex-col overflow-hidden px-4 py-5 sm:px-10">
        <Suspense fallback={null}><PulliField className="absolute inset-0" tint={0.35} /></Suspense>
        <Link to="/welcome" className="press relative z-10 inline-flex h-11 w-fit items-center gap-2 rounded-ctl border border-line-strong bg-surface px-4 text-[15px] font-medium text-fg hover:bg-sunk">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Home
        </Link>
        <div className="page-in relative z-10 mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center py-10">
          <div className="mb-8 flex items-center justify-between lg:hidden">
            <Logo size={38} />
            <Kolam cols={4} rows={3} progress={progress} draw lit={Math.round(progress * 12)} stroke={4} dot={4} className="w-20 text-link" />
          </div>
          <div ref={cardRef}>
            <h1 className="title text-[2.1rem]">{title}</h1>
            {subtitle && <p className="mt-2 text-fg-muted">{subtitle}</p>}
            <div className="mt-8">{children}</div>
          </div>
          {footer && <p className="mt-7 text-[15px] text-fg-muted">{footer}</p>}
          <p className="mt-10 border-t border-line pt-5 text-sm text-fg-faint">Passwords are hashed with bcrypt. Sessions expire on their own.</p>
        </div>
      </section>
    </div>
  );
}
