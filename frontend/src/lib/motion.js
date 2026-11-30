import { useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

gsap.defaults({ ease: 'power3.out', duration: 0.28 });

export { gsap, ScrollTrigger };

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const EXPO = 'cubic-bezier(0.16, 1, 0.3, 1)';

/**
 * Play an entrance on every `[data-reveal]` in `scope` the first time it comes
 * into view. Elements are visible by default and only animate on arrival, so a
 * missed trigger can never leave content hidden. Returns a cleanup function.
 */
export function revealChildren(scope, { y = 30 } = {}) {
  if (!scope || prefersReducedMotion() || typeof IntersectionObserver === 'undefined') return () => {};
  const items = [...scope.querySelectorAll('[data-reveal]')].filter((el) => !el.dataset.revealed);
  let batch = 0;
  let last = 0;
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const el = entry.target;
      io.unobserve(el);
      el.dataset.revealed = '1';
      const now = performance.now();
      batch = now - last < 80 ? batch + 1 : 0;
      last = now;
      el.animate(
        [{ opacity: 0, transform: `translateY(${y}px) scale(0.985)`, filter: 'blur(8px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }],
        { duration: 820, delay: Math.min(batch, 5) * 70, easing: EXPO, fill: 'backwards' },
      );
    });
  }, { threshold: 0.02 });
  items.forEach((el) => io.observe(el));
  return () => io.disconnect();
}

/** Arm `.seq` blocks in `scope` and play their children in order on arrival. */
export function playSequences(scope) {
  if (!scope || prefersReducedMotion() || typeof IntersectionObserver === 'undefined') return () => {};
  const items = [...scope.querySelectorAll('[data-seq]')];
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      e.target.classList.replace('seq-armed', 'seq-on');
    });
  }, { threshold: 0.2 });
  items.forEach((el) => { el.classList.add('seq-armed'); io.observe(el); });
  return () => { io.disconnect(); items.forEach((el) => el.classList.remove('seq-armed', 'seq-on')); };
}

/** Tween a number into an element's textContent using a formatter. */
export function countUp(el, to, { from = 0, duration = 1.2, format = (v) => Math.round(v).toLocaleString('en-IN'), delay = 0 } = {}) {
  if (!el) return;
  if (prefersReducedMotion() || !Number.isFinite(to) || document.hidden) {
    el.textContent = format(to);
    return;
  }
  const state = { v: from };
  gsap.to(state, {
    v: to,
    duration,
    delay,
    ease: 'expo.out',
    onUpdate: () => { el.textContent = format(state.v); },
    onComplete: () => { el.textContent = format(to); },
  });
}

/** A short sideways nudge that says "that did not go through". */
export function nudge(el) {
  if (!el || prefersReducedMotion()) return;
  gsap.fromTo(el, { x: -6 }, { x: 0, duration: 0.45, ease: 'elastic.out(1, 0.4)', clearProps: 'transform' });
}

const finePointer = () => typeof window !== 'undefined' && window.matchMedia?.('(hover: hover) and (pointer: fine)').matches;

/** Pull an element slightly toward the pointer. Returns a cleanup function. */
export function magnetic(el, strength = 0.22) {
  if (!el || prefersReducedMotion() || !finePointer()) return () => {};
  const xTo = gsap.quickTo(el, 'x', { duration: 0.5 });
  const yTo = gsap.quickTo(el, 'y', { duration: 0.5 });
  const move = (e) => {
    const r = el.getBoundingClientRect();
    xTo((e.clientX - (r.left + r.width / 2)) * strength);
    yTo((e.clientY - (r.top + r.height / 2)) * strength);
  };
  const leave = () => { xTo(0); yTo(0); };
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerleave', leave);
  return () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); gsap.set(el, { clearProps: 'transform' }); };
}

/** Lean an element in 3D toward the pointer. Returns a cleanup function. */
export function tilt(el, max = 5) {
  if (!el || prefersReducedMotion() || !finePointer()) return () => {};
  gsap.set(el, { transformPerspective: 1200 });
  const rx = gsap.quickTo(el, 'rotationX', { duration: 0.7 });
  const ry = gsap.quickTo(el, 'rotationY', { duration: 0.7 });
  const move = (e) => {
    const r = el.getBoundingClientRect();
    ry(((e.clientX - r.left) / r.width - 0.5) * 2 * max);
    rx(-((e.clientY - r.top) / r.height - 0.5) * 2 * max);
  };
  const leave = () => { rx(0); ry(0); };
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerleave', leave);
  return () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); gsap.set(el, { clearProps: 'transform' }); };
}

/** One listener lights every panel edge near the pointer. */
export function usePanelLight() {
  useEffect(() => {
    if (!finePointer()) return undefined;
    const move = (e) => {
      const el = e.target.closest?.('.panel, .lit');
      if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${e.clientX - r.left}px`);
      el.style.setProperty('--my', `${e.clientY - r.top}px`);
    };
    document.addEventListener('pointermove', move, { passive: true });
    return () => document.removeEventListener('pointermove', move);
  }, []);
}
