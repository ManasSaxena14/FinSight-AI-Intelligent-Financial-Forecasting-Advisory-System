import { Suspense, lazy, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  AlertTriangle, Bell, Bot, CheckCircle2, Crown, HelpCircle, Info, LayoutDashboard,
  LineChart, LogOut, Menu, PlusCircle, Target, User, X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { premiumService } from '../api/premiumService';
import { cn } from '../lib/cn';
import { gsap, prefersReducedMotion, usePanelLight } from '../lib/motion';
import Chatbot from './Chatbot';
import Logo from './Logo';

const PulliField = lazy(() => import('../three/PulliField'));

const NAVIGATION = [
  { name: 'Overview', href: '/', icon: LayoutDashboard, tint: 'text-kesar' },
  { name: 'Add money', href: '/add-expense', icon: PlusCircle, tint: 'text-link' },
  { name: 'Analytics', href: '/analytics', icon: LineChart, tint: 'text-firozi' },
  { name: 'AI Advisor', href: '/advisor', icon: Bot, tint: 'text-neel' },
  { name: 'Goals', href: '/goals', icon: Target, tint: 'text-zari' },
  { name: 'How it works', href: '/how-it-works', icon: HelpCircle, tint: 'text-pos' },
  { name: 'Membership', href: '/plans', icon: Crown, tint: 'text-fg-muted' },
];

// The five places people go daily, within thumb reach on phones.
const TABS = [NAVIGATION[0], NAVIGATION[2], NAVIGATION[1], NAVIGATION[3], NAVIGATION[4]];

const SEVERITY = {
  critical: { icon: AlertTriangle, color: 'text-neg' },
  warning: { icon: AlertTriangle, color: 'text-warn' },
  success: { icon: CheckCircle2, color: 'text-pos' },
  info: { icon: Info, color: 'text-info' },
};

function useConfirmLogout() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  return () =>
    toast((t) => (
      <div className="flex flex-col gap-3">
        <p>Sign out of FinSight?</p>
        <div className="flex gap-2">
          <button
            onClick={() => { toast.dismiss(t.id); logout(); navigate('/welcome'); }}
            className="btn-primary h-10 flex-1 rounded-ctl px-4 text-sm font-semibold"
          >
            Sign out
          </button>
          <button onClick={() => toast.dismiss(t.id)} className="press h-10 flex-1 rounded-ctl px-4 text-sm font-medium text-white hover:bg-white/10">
            Cancel
          </button>
        </div>
      </div>
    ), { duration: 6000 });
}

function NavItems({ onNavigate }) {
  const location = useLocation();
  const listRef = useRef(null);
  const indicatorRef = useRef(null);
  const placed = useRef(false);

  useLayoutEffect(() => {
    const active = listRef.current?.querySelector('[aria-current="page"]');
    const el = indicatorRef.current;
    if (!el) return;
    if (!active) { gsap.set(el, { opacity: 0 }); placed.current = false; return; }
    const to = { y: active.offsetTop, height: active.offsetHeight, opacity: 1 };
    if (placed.current && !prefersReducedMotion()) gsap.to(el, { ...to, duration: 0.5, ease: 'expo.out', overwrite: true });
    else gsap.set(el, to);
    placed.current = true;
  }, [location.pathname]);

  return (
    <nav ref={listRef} aria-label="Main" className="relative space-y-1">
      <span ref={indicatorRef} aria-hidden="true" className="absolute left-0 right-0 top-0 rounded-ctl bg-brand-400 opacity-0 shadow-[0_8px_28px_-10px_rgb(230_199_136/0.6)]" />
      {NAVIGATION.map((item) => (
        <NavLink
          key={item.href}
          to={item.href}
          end={item.href === '/'}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn('press group relative z-10 flex h-11 items-center gap-3 rounded-ctl px-3.5 text-[15px]',
              isActive ? 'font-semibold text-deep-950' : 'text-fg-muted hover:text-fg')
          }
        >
          {({ isActive }) => (
            <>
              <item.icon className={cn('h-[19px] w-[19px] transition-transform duration-300 group-hover:scale-115', !isActive && item.tint)} strokeWidth={1.9} aria-hidden="true" />
              {item.name}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}

function SidebarContent({ onNavigate }) {
  const { user } = useAuth();
  const confirmLogout = useConfirmLogout();
  return (
    <div className="flex h-full flex-col">
      <Link to="/" onClick={onNavigate} className="mx-3 mb-6 mt-5 w-fit rounded-ctl px-2 py-1.5" aria-label="FinSight AI overview">
        <Logo size={44} tagline />
      </Link>
      <div className="flex-1 overflow-y-auto px-3">
        <NavItems onNavigate={onNavigate} />
      </div>
      <div className="flex items-center gap-2 border-t border-line p-3">
        <Link to="/profile" onClick={onNavigate} className="press flex min-w-0 flex-1 items-center gap-3 rounded-ctl p-2 hover:bg-sunk-2">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-sunk-2 font-semibold text-fg">
            {(user?.name || user?.email || 'U').charAt(0).toUpperCase()}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[15px] font-medium text-fg">{user?.name || 'Member'}</span>
            <span className="block truncate text-[13px] text-fg-faint">{user?.email}</span>
          </span>
        </Link>
        <button onClick={confirmLogout} title="Sign out" aria-label="Sign out" className="press grid h-11 w-11 shrink-0 place-items-center rounded-ctl text-fg-muted hover:bg-sunk-2 hover:text-fg">
          <LogOut className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

function Notifications() {
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    const load = () =>
      premiumService.getNotifications()
        .then((res) => { setItems(res.notifications); setUnread(res.unread_count); })
        .catch(() => {});
    load();
    window.addEventListener('expenses:updated', load);
    return () => window.removeEventListener('expenses:updated', load);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (!wrapRef.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', esc); };
  }, [open]);

  return (
    <div ref={wrapRef} className="relative">
      <button
        onClick={() => { setOpen((o) => !o); setUnread(0); }}
        className="press relative grid h-11 w-11 place-items-center rounded-ctl text-fg-muted hover:bg-sunk-2 hover:text-fg"
        aria-label={unread > 0 ? `Notifications, ${unread} new` : 'Notifications'}
        aria-expanded={open}
      >
        <Bell className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" />
        {unread > 0 && (
          <span className="num absolute right-0.5 top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-brand-400 px-1 text-xs font-semibold text-deep-950">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>
      {open && (
        <div className="panel floating pop-in absolute right-0 z-50 mt-2 w-[min(calc(100vw-2rem),400px)] origin-top-right overflow-hidden">
          <p className="flex items-center justify-between border-b border-line px-5 py-3.5 font-semibold">Notifications <span className="num font-normal text-fg-faint">{items.length}</span></p>
          <ul className="max-h-[60vh] divide-y divide-line overflow-y-auto">
            {items.length === 0 && <li className="px-5 py-8 text-fg-muted">You're all caught up.</li>}
            {items.map((n) => {
              const s = SEVERITY[n.severity] || SEVERITY.info;
              return (
                <li key={n.id} className="flex gap-3 px-5 py-4">
                  <s.icon className={cn('mt-0.5 h-[18px] w-[18px] shrink-0', s.color)} strokeWidth={2} aria-hidden="true" />
                  <div>
                    <p className="text-[15px] font-semibold text-fg">{n.title}</p>
                    <p className="mt-0.5 text-[15px] leading-relaxed text-fg-muted">{n.message}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

export default function Layout() {
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerRef = useRef(null);
  usePanelLight();
  const current = NAVIGATION.find((n) => (n.href === '/' ? location.pathname === '/' : location.pathname.startsWith(n.href)));

  useLayoutEffect(() => { window.scrollTo({ top: 0 }); }, [location.pathname]);

  useLayoutEffect(() => {
    if (drawerOpen && drawerRef.current && !prefersReducedMotion()) {
      gsap.fromTo(drawerRef.current, { xPercent: -100 }, { xPercent: 0, duration: 0.34, ease: 'power4.out' });
    }
  }, [drawerOpen]);

  useEffect(() => {
    if (!drawerOpen) return undefined;
    drawerRef.current?.querySelector('button')?.focus();
    const esc = (e) => e.key === 'Escape' && setDrawerOpen(false);
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [drawerOpen]);

  return (
    <div className="flex min-h-dvh bg-ground text-fg">
      <a href="#content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-ctl focus:bg-brand-400 focus:px-4 focus:py-2 focus:text-deep-950">Skip to content</a>

      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0">
        <div className="absolute inset-0" style={{ background: 'radial-gradient(50% 45% at 85% 0%, var(--glow-jamun), transparent 70%), radial-gradient(40% 40% at 30% 100%, var(--glow-firozi), transparent 70%)' }} />
        <Suspense fallback={null}><PulliField className="absolute inset-0" /></Suspense>
      </div>

      <aside className="sticky top-0 z-20 hidden h-dvh w-[17rem] shrink-0 border-r border-line bg-surface lg:block">
        <SidebarContent />
      </aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button aria-label="Close menu" tabIndex={-1} onClick={() => setDrawerOpen(false)} className="absolute inset-0 cursor-default bg-deep-950/60" style={{ animation: 'fade-in 200ms ease both' }} />
          <aside ref={drawerRef} className="relative h-full w-[84vw] max-w-xs border-r border-line bg-surface">
            <button onClick={() => setDrawerOpen(false)} className="press absolute right-3 top-5 z-10 grid h-11 w-11 place-items-center rounded-ctl text-fg-muted hover:bg-sunk-2" aria-label="Close menu">
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
            <SidebarContent onNavigate={() => setDrawerOpen(false)} />
          </aside>
        </div>
      )}

      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-2 border-b border-line bg-ground/80 px-4 backdrop-blur-xl sm:px-6 lg:px-10">
          <button onClick={() => setDrawerOpen(true)} className="press -ml-2 grid h-11 w-11 place-items-center rounded-ctl text-fg hover:bg-sunk-2 lg:hidden" aria-label="Open menu">
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
          <span className="truncate font-semibold text-fg">{current?.name || (location.pathname === '/profile' ? 'Profile' : '')}</span>
          <div className="ml-auto flex items-center gap-1">
            {location.pathname !== '/add-expense' && <Link to="/add-expense" className="press mr-1 hidden h-10 items-center gap-2 rounded-ctl btn-primary px-4 text-[15px] font-semibold sm:flex">
              <PlusCircle className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" /> Add money
            </Link>}
            <Notifications />
            <Link to="/profile" className="press grid h-11 w-11 place-items-center rounded-ctl text-fg-muted hover:bg-sunk-2 hover:text-fg" aria-label="Profile">
              <User className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" />
            </Link>
          </div>
        </header>

        <main id="content" className="flex-1 overflow-x-clip">
          <div key={location.pathname} className="page-in mx-auto w-full max-w-[1320px] px-4 pb-40 pt-6 sm:px-6 lg:px-10 lg:pb-24 lg:pt-9">
            <Outlet />
          </div>
        </main>
      </div>

      <nav aria-label="Quick" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
        {TABS.map((item) => (
          <NavLink key={item.href} to={item.href} end={item.href === '/'}
            className={({ isActive }) => cn('press flex h-16 flex-col items-center justify-center gap-1 text-[13px]', isActive ? 'font-semibold text-link' : 'text-fg-faint')}>
            <item.icon className="h-[22px] w-[22px]" strokeWidth={1.9} aria-hidden="true" />
            {{ '/add-expense': 'Add', '/advisor': 'Advisor' }[item.href] || item.name}
          </NavLink>
        ))}
      </nav>

      {location.pathname !== '/advisor' && <Chatbot />}
    </div>
  );
}
