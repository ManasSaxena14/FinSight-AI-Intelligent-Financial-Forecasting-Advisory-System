import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Link, Outlet } from 'react-router-dom';
import toast from 'react-hot-toast';
import { API_URL } from '../api/client';
import { markBackendReady } from '../lib/backend';
import Kolam from './Kolam';
import Logo from './Logo';
import { Button } from './ui';

const POLL_MS = 3000;
const REQUEST_TIMEOUT_MS = 8000;
const GIVE_UP_MS = 3 * 60 * 1000;      // free hosts can take 60-90 s to wake; stop nagging after 3 min
const FRESH_MS = 10 * 60 * 1000;       // a successful check this recent means the server is still awake
const KEEPALIVE_MS = 9 * 60 * 1000;    // ping while someone uses the app so the host doesn't sleep mid-session
const IDLE_AFTER_MS = 20 * 60 * 1000;  // no clicks, keys or scrolling for this long: let the host sleep
const STORAGE_KEY = 'finsight:backend-ok-at';
const WAKE_TOAST = 'backend-wake';

const readStamp = () => {
  try { return Number(sessionStorage.getItem(STORAGE_KEY)) || 0; } catch { return 0; }
};
const writeStamp = () => {
  try { sessionStorage.setItem(STORAGE_KEY, String(Date.now())); } catch { /* storage unavailable */ }
};

async function pingBackend() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(`${API_URL}/health`, { signal: controller.signal, cache: 'no-store' });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

const STEPS = [
  'Contacting the server',
  'Waking it up (free hosting sleeps when idle)',
  'Connecting to the database',
  'Almost there',
];

/** The pop-up shown while the API is still starting (or has stopped answering). */
function showWaking(hasFailed) {
  if (hasFailed) toast.error('The server isn’t responding yet. Try again in a moment.', { id: WAKE_TOAST, duration: 6000 });
  else toast.loading('The server is starting. This can take up to a minute.', { id: WAKE_TOAST });
}

const BackendContext = createContext(null);

/**
 * Checks the API in the background from the moment the app opens. It renders its children
 * straight away; routes that need the API are wrapped in <RequireBackend />.
 */
export default function BackendGate({ children }) {
  const [ready, setReady] = useState(() => Date.now() - readStamp() < FRESH_MS);
  const [failed, setFailed] = useState(false);
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [attempt, setAttempt] = useState(0);
  // Set once someone opens a screen that needs the API while it is still starting.
  const needed = useRef(false);

  // Wait for the backend (or re-check quietly in the background if we think it's awake).
  useEffect(() => {
    let cancelled = false;
    let timer;
    const began = Date.now();

    const tick = async () => {
      const ok = await pingBackend();
      if (cancelled) return;
      if (ok) {
        writeStamp();
        setFailed(false);
        setReady(true);
        return;
      }
      // If it looked awake from a recent visit but isn't, fall back to the waiting screen.
      setReady(false);
      if (Date.now() - began > GIVE_UP_MS) {
        setFailed(true);
        return;
      }
      timer = setTimeout(tick, POLL_MS);
    };
    tick();
    return () => { cancelled = true; clearTimeout(timer); };
  }, [attempt]);

  useEffect(() => {
    if (ready) markBackendReady();
  }, [ready]);

  // Keep the host awake only while someone is actually using the app. A hidden or forgotten tab
  // lets it sleep, as an awake server spends the free plan's hours and data. Coming back to the
  // tab after a while pings at once, which wakes the server if it fell asleep.
  useEffect(() => {
    if (!ready) return undefined;
    let lastActive = Date.now();
    const ping = async () => { if (await pingBackend()) writeStamp(); };
    const onActivity = () => { lastActive = Date.now(); };
    const onVisible = () => {
      if (document.hidden) return;
      onActivity();
      if (Date.now() - readStamp() > KEEPALIVE_MS) ping();
    };
    const events = ['pointerdown', 'keydown', 'scroll', 'touchstart'];
    events.forEach((name) => window.addEventListener(name, onActivity, { passive: true }));
    document.addEventListener('visibilitychange', onVisible);
    const id = setInterval(() => {
      if (!document.hidden && Date.now() - lastActive < IDLE_AFTER_MS) ping();
    }, KEEPALIVE_MS);
    return () => {
      clearInterval(id);
      events.forEach((name) => window.removeEventListener(name, onActivity));
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [ready]);

  // Pop-ups only for people who tried to use the API before it was up: one while it starts,
  // one when it is ready. Nothing is shown if the server was already awake.
  useEffect(() => {
    if (!needed.current) return;
    if (ready) {
      toast.success('The server is ready.', { id: WAKE_TOAST, duration: 3000 });
      needed.current = false;
    } else {
      showWaking(failed);
    }
  }, [ready, failed]);

  const markNeeded = useCallback((hasFailed) => {
    if (needed.current) return;
    needed.current = true;
    showWaking(hasFailed);
  }, []);

  const retry = useCallback(() => {
    setFailed(false);
    setStartedAt(Date.now());
    setAttempt((a) => a + 1);
  }, []);

  return (
    <BackendContext.Provider value={{ ready, failed, startedAt, retry, markNeeded }}>
      {children}
    </BackendContext.Provider>
  );
}

const secondsSince = (time) => Math.floor((Date.now() - time) / 1000);

function WaitingScreen({ failed, startedAt, retry }) {
  const [seconds, setSeconds] = useState(() => secondsSince(startedAt));

  useEffect(() => {
    if (failed) return undefined;
    const id = setInterval(() => setSeconds(secondsSince(startedAt)), 500);
    return () => clearInterval(id);
  }, [failed, startedAt]);

  const step = Math.min(STEPS.length - 1, Math.floor(seconds / 12));
  // The line closes over about a minute, the usual wake-up time of the host.
  const drawn = failed ? 0.12 : Math.min(0.96, 0.06 + seconds / 66);
  return (
    <div className="flex min-h-dvh flex-col bg-ground px-6 py-8 sm:px-12">
      <Link to="/welcome" aria-label="FinSight AI home" className="w-fit"><Logo size={44} /></Link>
      <div className="mx-auto grid w-full max-w-4xl flex-1 items-center gap-10 py-10 md:grid-cols-[1fr_1.1fr] md:gap-16">
        <Kolam cols={6} rows={5} progress={drawn} draw duration={1100} lit={Math.round(drawn * 30)} stroke={2.8} className="mx-auto w-full max-w-[340px] text-link drop-shadow-[0_0_14px_rgb(95_207_168/0.45)]" />
        <div role="status" aria-live="polite">
          {failed ? (
            <>
              <h1 className="title text-[2rem]">The server isn't responding</h1>
              <p className="mt-3 max-w-[44ch] text-[17px] leading-relaxed text-fg-muted">
                It may still be starting up, or there may be a connection problem. Your data is safe.
              </p>
              <Button size="lg" className="mt-7" onClick={retry}>Try again</Button>
            </>
          ) : (
            <>
              <h1 className="title text-[2rem]">Starting FinSight AI</h1>
              <p className="mt-3 text-[17px] text-fg-muted">{STEPS[step]}</p>
              <p className="num mt-1 text-[15px] text-fg-faint" aria-hidden="true">{seconds} seconds</p>
              {seconds >= 20 && (
                <p className="mt-6 max-w-[44ch] text-[15px] leading-relaxed text-fg-muted">
                  The first visit after a quiet period can take up to a minute while the server wakes up.
                  You won't need to do anything.
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/** Route wrapper: shows the waiting screen until the API answers /api/health. */
export function RequireBackend() {
  const { ready, markNeeded, ...waiting } = useContext(BackendContext);
  useEffect(() => {
    if (!ready) markNeeded(waiting.failed);
  }, [ready, markNeeded, waiting.failed]);
  return ready ? <Outlet /> : <WaitingScreen {...waiting} />;
}
