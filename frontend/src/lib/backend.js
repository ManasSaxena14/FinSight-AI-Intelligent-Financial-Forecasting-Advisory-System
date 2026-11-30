/**
 * Startup coordination with an API that may still be waking up.
 * Public pages render at once; anything that needs the API waits.
 */

let release;
const ready = new Promise((resolve) => { release = resolve; });

/** Called by BackendGate the first time the API is known to be reachable. */
export const markBackendReady = () => release();

/** Resolves once the API is reachable. */
export const whenBackendReady = () => ready;

/**
 * Entry rule, applied once before the first render: signed-out visitors, and anyone opening
 * /login or /register directly, start on the welcome page.
 */
export function redirectToWelcomeOnEntry() {
  try {
    const { pathname } = window.location;
    if (pathname === '/welcome') return;
    if (!localStorage.getItem('token') || pathname === '/login' || pathname === '/register') {
      window.history.replaceState(null, '', '/welcome');
    }
  } catch {
    /* storage unavailable */
  }
}
