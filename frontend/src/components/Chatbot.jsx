import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Maximize2, X } from 'lucide-react';
import { gsap, prefersReducedMotion } from '../lib/motion';
import Kolam from './Kolam';
import AgentChat from './advisor/AgentChat';

/** Floating advisor launcher + compact chat window (hidden on the Advisor page). */
export default function Chatbot() {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [conversationId, setConversationId] = useState(null);
  const windowRef = useRef(null);

  if (open && !mounted) setMounted(true);

  useLayoutEffect(() => {
    if (!open && windowRef.current) {
      gsap.to(windowRef.current, { opacity: 0, y: 8, scale: 0.98, duration: prefersReducedMotion() ? 0 : 0.14, onComplete: () => setMounted(false) });
    }
  }, [open]);

  useLayoutEffect(() => {
    if (open && mounted && windowRef.current) {
      gsap.fromTo(windowRef.current, { opacity: 0, y: 12, scale: 0.97, transformOrigin: 'bottom right' },
        { opacity: 1, y: 0, scale: 1, duration: prefersReducedMotion() ? 0 : 0.24, overwrite: true });
    }
  }, [open, mounted]);

  useEffect(() => {
    if (!open) return undefined;
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [open]);

  return (
    <>
      {mounted && (
        <div ref={windowRef} role="dialog" aria-label="AI advisor"
          className="panel floating fixed bottom-[9.5rem] right-4 z-50 flex h-[min(640px,calc(100dvh-14rem))] w-[calc(100vw-2rem)] flex-col overflow-hidden sm:right-6 sm:w-[420px] lg:bottom-24 lg:h-[min(660px,calc(100dvh-8rem))]">
          <div className="on-deep flex items-center gap-3 bg-ground px-4 py-3">
            <Kolam cols={4} rows={3} running={thinking} stroke={4} dot={4.4} className="w-11 text-fg" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-fg">FinSight advisor</p>
              <p className="text-[13px] text-fg-muted">{thinking ? 'Working on it' : 'Saved to your conversations'}</p>
            </div>
            <Link to="/advisor" onClick={() => setOpen(false)} title="Open full advisor" aria-label="Open full advisor" className="press grid h-11 w-11 place-items-center rounded-ctl text-fg-muted hover:bg-sunk-2 hover:text-fg">
              <Maximize2 className="h-4 w-4" aria-hidden="true" />
            </Link>
            <button onClick={() => setOpen(false)} title="Close" aria-label="Close" className="press grid h-11 w-11 place-items-center rounded-ctl text-fg-muted hover:bg-sunk-2 hover:text-fg">
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <AgentChat compact conversationId={conversationId} onConversation={(id) => setConversationId(id)}
            onThinking={setThinking} className="min-h-0 flex-1" />
        </div>
      )}

      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? 'Close advisor' : 'Open advisor'}
        className="fixed bottom-[5.25rem] right-4 z-50 h-14 rounded-full sm:right-6 lg:bottom-6"
      >
        {!open && <span aria-hidden="true" className="absolute inset-0 rounded-full bg-brand-400 blur-xl" style={{ animation: 'halo 3.2s ease-in-out infinite' }} />}
        <span className="btn-primary flex h-full items-center gap-2.5 rounded-full pl-4 pr-5 font-semibold">
        {open ? <X className="h-5 w-5" aria-hidden="true" /> : <Kolam cols={3} rows={2} running stroke={5.4} dot={5} dotClass="fill-deep-950" className="w-9" />}
        {open ? 'Close' : 'Ask'}
        </span>
      </button>
    </>
  );
}
