import { useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { PRESET_PROGRESSIONS, normaliseProgression } from '../../utils/progressions';
import { cx, inputClass } from '../ui/primitives';

/**
 * Progression tags. `detected` holds progressions found in the song's actual chords
 * (offline, relative to the key); they're suggested first so tagging is one tap.
 */
export function ProgressionInput({ value, onChange, detected = [] }: { value: string[]; onChange: (v: string[]) => void; detected?: string[] }) {
  const [text, setText] = useState('');
  const add = (raw: string) => {
    const p = normaliseProgression(raw);
    if (p.split('-').length >= 2 && !value.includes(p)) onChange([...value, p]);
    setText('');
  };
  const suggestions = detected.filter((p) => !value.includes(p));
  return (
    <div className="flex flex-col gap-2">
      {suggestions.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-emerald-50 p-2 dark:bg-emerald-500/10" aria-label="Detected in your chords">
          <span className="flex items-center gap-1 text-xs font-medium text-emerald-800 dark:text-emerald-300">
            <Sparkles className="size-3.5" aria-hidden /> Found in your chords:
          </span>
          {suggestions.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => add(p)}
              className="h-8 rounded-lg border border-emerald-300 bg-white px-2 font-mono text-sm text-emerald-900 hover:border-emerald-500 dark:border-emerald-500/40 dark:bg-zinc-900 dark:text-emerald-200"
            >
              + {PRESET_PROGRESSIONS.find((x) => x.value === p)?.label ?? p}
            </button>
          ))}
          {suggestions.length > 1 && (
            <button type="button" onClick={() => onChange([...value, ...suggestions])} className="h-8 px-2 text-sm font-medium text-emerald-800 underline dark:text-emerald-300">
              Add all
            </button>
          )}
        </div>
      )}
    <div className="flex flex-wrap items-center gap-1.5">
      {value.map((p) => (
        <span key={p} className="inline-flex h-8 items-center gap-1 rounded-lg bg-brand-600 pr-1 pl-2 font-mono text-sm text-white dark:bg-brand-300 dark:text-brand-950">
          {p}
          <button type="button" aria-label={`Remove ${p}`} onClick={() => onChange(value.filter((x) => x !== p))} className="rounded p-0.5 hover:bg-white/20">
            <X className="size-3.5" />
          </button>
        </span>
      ))}
      {PRESET_PROGRESSIONS.filter((p) => !value.includes(p.value) && !suggestions.includes(p.value)).map((p) => (
        <button key={p.value} type="button" onClick={() => add(p.value)} title={p.hint} className="h-8 rounded-lg border border-dashed border-zinc-300 px-2 font-mono text-sm text-zinc-500 hover:text-zinc-900 dark:border-zinc-700 dark:hover:text-zinc-100">
          + {p.label}
        </button>
      ))}
      <input
        className={cx(inputClass, 'h-8 w-40')}
        placeholder="Custom + Enter"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            add(text);
          }
        }}
        aria-label="Add custom progression"
      />
    </div>
    </div>
  );
}
