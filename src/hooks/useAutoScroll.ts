import { useEffect, useRef } from 'react';

/** Marks the element that glides between whole-pixel scroll steps. Must not contain fixed-position children. */
export const AUTOSCROLL_TARGET = 'data-autoscroll-target';

/**
 * Smooth, frame-rate independent window auto-scroll. `speed` is pixels per second.
 * The page scrolls in whole pixels; the leftover fraction is shown by nudging the lyrics with a
 * transform, so even 5 px/s moves on every frame instead of jumping a few times a second.
 */
export function useAutoScroll(playing: boolean, speed: number, onEnd: () => void) {
  const speedRef = useRef(speed);
  speedRef.current = speed;
  const endRef = useRef(onEnd);
  endRef.current = onEnd;

  useEffect(() => {
    if (!playing) return;
    const target = document.querySelector<HTMLElement>(`[${AUTOSCROLL_TARGET}]`);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let last = performance.now();
    let carry = 0;
    const nudge = (px: number) => {
      if (target && !reduced) target.style.transform = px ? `translate3d(0, ${-px}px, 0)` : '';
    };
    const step = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      carry += speedRef.current * dt;
      const whole = Math.trunc(carry);
      if (whole >= 1) {
        carry -= whole;
        window.scrollBy(0, whole);
      }
      nudge(carry);
      const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      if (atEnd) {
        nudge(0);
        return endRef.current();
      }
      raf = requestAnimationFrame(step);
    };
    if (target && !reduced) target.style.willChange = 'transform';
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      if (target) {
        target.style.transform = '';
        target.style.willChange = '';
      }
    };
  }, [playing]);
}
