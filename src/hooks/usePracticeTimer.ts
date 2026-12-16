import { useEffect, useRef } from 'react';
import { storage } from '../services/storageAdapter';
import { localDate } from '../utils/practice';

const TICK_MS = 5_000;
/** No tap, key or scroll for this long (auto-scroll counts) and the timer pauses. */
const IDLE_MS = 5 * 60_000;
const FLUSH_SECONDS = 15;

/**
 * Logs time spent with these songs open, for the practice calendar. Only counts while the page is
 * visible and you've been active recently, so a phone left on the music stand doesn't rack up hours.
 */
export function usePracticeTimer(songIds: string[]) {
  const ids = useRef(songIds);
  ids.current = songIds;
  const key = songIds.join(',');

  useEffect(() => {
    if (!key) return;
    let lastActive = Date.now();
    let pending = 0;
    let pendingDate = localDate(new Date());
    const flush = () => {
      if (pending > 0) void storage.addPractice(pendingDate, pending, ids.current);
      pending = 0;
    };
    const active = () => {
      lastActive = Date.now();
    };
    const tick = () => {
      if (document.visibilityState !== 'visible' || Date.now() - lastActive > IDLE_MS) return;
      const today = localDate(new Date());
      if (today !== pendingDate) {
        flush();
        pendingDate = today;
      }
      pending += TICK_MS / 1000;
      if (pending >= FLUSH_SECONDS) flush();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
      else active();
    };
    const timer = window.setInterval(tick, TICK_MS);
    const opts = { passive: true } as const;
    window.addEventListener('pointerdown', active, opts);
    window.addEventListener('keydown', active, opts);
    window.addEventListener('scroll', active, opts);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', flush);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('pointerdown', active);
      window.removeEventListener('keydown', active);
      window.removeEventListener('scroll', active);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, [key]);
}
