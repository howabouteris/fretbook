import { useState } from 'react';
import { X } from 'lucide-react';
import { PRESET_PROGRESSIONS, normaliseProgression } from '../../utils/progressions';
import { cx, inputClass } from '../ui/primitives';

export function ProgressionInput({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [text, setText] = useState('');
  const add = (raw: string) => {
    const p = normaliseProgression(raw);
    if (p.split('-').length >= 2 && !value.includes(p)) onChange([...value, p]);
    setText('');
  };
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {value.map((p) => (
        <span key={p} className="inline-flex h-8 items-center gap-1 rounded-lg bg-zinc-900 pr-1 pl-2 font-mono text-sm text-white dark:bg-zinc-100 dark:text-zinc-900">
          {p}
          <button type="button" aria-label={`Remove ${p}`} onClick={() => onChange(value.filter((x) => x !== p))} className="rounded p-0.5 hover:bg-white/20">
            <X className="size-3.5" />
          </button>
        </span>
      ))}
      {PRESET_PROGRESSIONS.filter((p) => !value.includes(p.value)).map((p) => (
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
  );
}
