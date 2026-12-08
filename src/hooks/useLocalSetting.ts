import { useCallback, useEffect, useState } from 'react';

const EVENT = 'fretbook:setting';

/** Small localStorage-backed state shared across components (device-level UI prefs). */
export function useLocalSetting<T>(key: string, initial: T): [T, (v: T | ((prev: T) => T)) => void] {
  const storageKey = `fretbook.${key}`;
  const read = useCallback((): T => {
    try {
      const raw = localStorage.getItem(storageKey);
      return raw === null ? initial : (JSON.parse(raw) as T);
    } catch {
      return initial;
    }
  }, [storageKey]);
  const [value, setValue] = useState<T>(read);

  useEffect(() => {
    const on = (e: Event) => {
      if ((e as CustomEvent<string>).detail === storageKey) setValue(read());
    };
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, [storageKey, read]);

  const set = useCallback(
    (v: T | ((prev: T) => T)) => {
      const next = typeof v === 'function' ? (v as (p: T) => T)(read()) : v;
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        /* storage full or private mode: keep in memory */
      }
      setValue(next);
      window.dispatchEvent(new CustomEvent(EVENT, { detail: storageKey }));
    },
    [storageKey, read],
  );
  return [value, set];
}
