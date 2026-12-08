/**
 * Traditional <-> Simplified conversion with opencc-js, loaded lazily so the
 * 1.1 MB Simplified->Traditional dictionary is only fetched when needed (the
 * service worker precaches it, so it still works offline).
 *
 * Alignment guarantee: we convert a whole line for context, and only accept
 * the result if it has the same number of code points. Otherwise we fall back
 * to per-token conversion. Either way each token keeps its own chord.
 */
import type { LyricToken } from '../types/song';

export type ScriptMode = 'original' | 'traditional' | 'simplified';
type Convert = (s: string) => string;

let toSimplified: Convert | null = null;
let toTraditional: Convert | null = null;
const listeners = new Set<() => void>();

export async function loadToSimplified(): Promise<Convert> {
  if (toSimplified) return toSimplified;
  const OpenCC = await import('opencc-js/t2cn');
  toSimplified = OpenCC.Converter({ from: 'tw', to: 'cn' });
  listeners.forEach((l) => l());
  return toSimplified;
}

export async function loadToTraditional(): Promise<Convert> {
  if (toTraditional) return toTraditional;
  const OpenCC = await import('opencc-js/cn2t');
  toTraditional = OpenCC.Converter({ from: 'cn', to: 'tw' });
  listeners.forEach((l) => l());
  return toTraditional;
}

export function onConverterLoaded(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getConverter(mode: ScriptMode): Convert | null {
  if (mode === 'simplified') return toSimplified;
  if (mode === 'traditional') return toTraditional;
  return (s) => s;
}

export const simplifierReady = () => toSimplified !== null;

/** Synchronous best-effort simplification for search (identity until loaded). */
export function simplifyForSearch(s: string): string {
  return toSimplified ? toSimplified(s) : s;
}

export function convertTokens(tokens: LyricToken[], convert: Convert): string[] {
  const joined = tokens.map((t) => t.text).join('');
  const converted = Array.from(convert(joined));
  if (converted.length === Array.from(joined).length) {
    const out: string[] = [];
    let i = 0;
    for (const t of tokens) {
      const n = Array.from(t.text).length;
      out.push(converted.slice(i, i + n).join(''));
      i += n;
    }
    return out;
  }
  return tokens.map((t) => convert(t.text));
}
