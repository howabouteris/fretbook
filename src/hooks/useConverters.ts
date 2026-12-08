import { useEffect, useReducer } from 'react';
import { loadToSimplified, loadToTraditional, onConverterLoaded, type ScriptMode } from '../utils/chinese';

/** Re-render when an OpenCC dictionary finishes loading; trigger loading for the requested mode. */
export function useConverter(mode: ScriptMode) {
  const [, bump] = useReducer((x: number) => x + 1, 0);
  useEffect(() => onConverterLoaded(bump), []);
  useEffect(() => {
    if (mode === 'simplified') void loadToSimplified();
    if (mode === 'traditional') void loadToTraditional();
  }, [mode]);
}
