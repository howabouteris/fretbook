import { useEffect, useRef } from 'react';

/** Smooth, frame-rate independent window auto-scroll. `speed` is pixels per second. */
export function useAutoScroll(playing: boolean, speed: number, onEnd: () => void) {
  const speedRef = useRef(speed);
  speedRef.current = speed;
  const endRef = useRef(onEnd);
  endRef.current = onEnd;

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    let carry = 0;
    const step = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      carry += speedRef.current * dt;
      const whole = Math.trunc(carry);
      if (whole >= 1) {
        carry -= whole;
        window.scrollBy(0, whole);
      }
      const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      if (atEnd) return endRef.current();
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing]);
}
