import { useState, type CSSProperties } from 'react';
import { ChevronDown, ChevronUp, Minus, Pause, Play, Plus, RotateCcw, Type } from 'lucide-react';
import type { ScriptMode } from '../../utils/chinese';
import type { ColumnMode, RomanMode } from './LyricsView';
import { cx } from '../ui/primitives';

interface Props {
  transpose: number;
  setTranspose: (n: number) => void;
  capo: number;
  setCapo: (n: number) => void;
  soundingKey: string;
  playedShapeKey: string;
  showScript: boolean;
  scriptMode: ScriptMode;
  setScriptMode: (m: ScriptMode) => void;
  showRoman: boolean;
  romanMode: RomanMode;
  setRomanMode: (m: RomanMode) => void;
  scrolling: boolean;
  /** Song tempo. While scrolling, the play button pulses on the beat. */
  bpm?: number;
  setScrolling: (b: boolean) => void;
  speed: number;
  setSpeed: (n: number) => void;
  fontSize: number;
  setFontSize: (n: number) => void;
  columns?: ColumnMode;
  setColumns?: (c: ColumnMode) => void;
}

function Stepper({ label, caption, value, onDec, onInc, display }: { label: string; caption?: string; value: number; onDec: () => void; onInc: () => void; display?: string }) {
  return (
    <div className="flex items-center rounded-xl bg-zinc-100 dark:bg-zinc-800" role="group" aria-label={label}>
      <button type="button" onClick={onDec} aria-label={`${label} down`} className="grid h-9 w-8 place-items-center rounded-l-xl hover:bg-zinc-200 sm:size-10 dark:hover:bg-zinc-700">
        <Minus className="size-4" />
      </button>
      <div className="min-w-10 px-0.5 text-center leading-none whitespace-nowrap sm:min-w-14" aria-live="polite">
        <div className="text-xs font-medium tracking-wide text-zinc-500 uppercase">{caption ?? label}</div>
        <div className="text-xs font-semibold tabular-nums sm:font-mono sm:text-sm">{display ?? value}</div>
      </div>
      <button type="button" onClick={onInc} aria-label={`${label} up`} className="grid h-9 w-8 place-items-center rounded-r-xl hover:bg-zinc-200 sm:size-10 dark:hover:bg-zinc-700">
        <Plus className="size-4" />
      </button>
    </div>
  );
}

export function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: Array<{ value: T; label: string; title?: string }>; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-xl bg-zinc-100 p-1 dark:bg-zinc-800">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          title={o.title}
          onClick={() => onChange(o.value)}
          className={cx(
            'h-8 min-w-9 rounded-lg px-2 text-sm font-medium',
            value === o.value ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-600 dark:text-white' : 'text-zinc-600 dark:text-zinc-300',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Floating performance controls: compact on phones, a full row on larger screens. */
export const ROMAN_OPTIONS: Array<{ value: RomanMode; label: string; title: string }> = [
  { value: 'all', label: 'Show', title: 'Show all romanisation' },
  { value: 'study', label: 'Study', title: 'Tap a word to reveal its romanisation' },
  { value: 'hidden', label: 'Hide', title: 'Hide romanisation' },
];

export function PerformanceBar(p: Props) {
  const [expanded, setExpanded] = useState(false);
  // One pulse per beat; tempos outside 40–240 are probably typos, so no pulse rather than a frantic one.
  const beatMs = p.bpm && p.bpm >= 40 && p.bpm <= 240 ? Math.round(60_000 / p.bpm) : 0;
  const sign = (n: number) => (n > 0 ? `+${n}` : String(n));

  const secondary = (
    <>
      {p.showScript && (
        <Segmented
          label="Chinese script"
          value={p.scriptMode}
          onChange={p.setScriptMode}
          options={[
            { value: 'original', label: '原', title: 'As entered' },
            { value: 'traditional', label: '繁', title: 'Traditional' },
            { value: 'simplified', label: '简', title: 'Simplified' },
          ]}
        />
      )}
      {p.showRoman && (
        <Segmented
          label="Romanisation"
          value={p.romanMode}
          onChange={p.setRomanMode}
          options={ROMAN_OPTIONS}
        />
      )}
      <label className="flex h-10 items-center gap-2 rounded-xl bg-zinc-100 px-3 text-sm dark:bg-zinc-800">
        <span className="text-xs text-zinc-500">Speed</span>
        <input type="range" min={5} max={120} step={1} value={p.speed} onChange={(e) => p.setSpeed(Number(e.target.value))} aria-label="Auto-scroll speed" className="w-28 accent-brand-600 dark:accent-brand-300" />
      </label>
      <div className="flex items-center rounded-xl bg-zinc-100 dark:bg-zinc-800" role="group" aria-label="Text size">
        <button type="button" aria-label="Smaller text" onClick={() => p.setFontSize(Math.max(14, p.fontSize - 2))} className="grid size-10 place-items-center rounded-l-xl hover:bg-zinc-200 dark:hover:bg-zinc-700">
          <Type className="size-3.5" />
        </button>
        <button type="button" aria-label="Larger text" onClick={() => p.setFontSize(Math.min(48, p.fontSize + 2))} className="grid size-10 place-items-center rounded-r-xl hover:bg-zinc-200 dark:hover:bg-zinc-700">
          <Type className="size-5" />
        </button>
      </div>
    </>
  );

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-20 flex justify-center px-2 lg:bottom-4 lg:left-72">
      <div className="pointer-events-auto flex max-w-full flex-col gap-2 rounded-2xl border p-1 sm:p-2 border-zinc-200 bg-white/95 shadow-lg backdrop-blur dark:border-zinc-700 dark:bg-zinc-900/95">
        {expanded && (
          <div className="flex flex-wrap items-center justify-center gap-2 lg:hidden">
            {p.transpose !== 0 && (
              <button type="button" onClick={() => p.setTranspose(0)} className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-zinc-100 px-3 text-sm font-medium sm:hidden dark:bg-zinc-800">
                <RotateCcw className="size-4" /> Back to original key
              </button>
            )}
            {secondary}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-center gap-1 sm:gap-2">
          <Stepper label="Key" value={p.transpose} display={`${p.soundingKey} ${p.transpose ? sign(p.transpose) : ''}`.trim()} onDec={() => p.setTranspose(p.transpose - 1)} onInc={() => p.setTranspose(p.transpose + 1)} />
          <Stepper label="Capo" display={`${p.capo} · ${p.playedShapeKey}`} value={p.capo} onDec={() => p.setCapo(Math.max(0, p.capo - 1))} onInc={() => p.setCapo(Math.min(11, p.capo + 1))} />
          {(p.transpose !== 0) && (
            <button type="button" aria-label="Reset key" onClick={() => p.setTranspose(0)} className="hidden size-10 shrink-0 sm:grid place-items-center rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800">
              <RotateCcw className="size-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => p.setScrolling(!p.scrolling)}
            aria-pressed={p.scrolling}
            aria-label={p.scrolling ? 'Pause auto-scroll' : 'Start auto-scroll'}
            className={cx(
              'grid size-9 shrink-0 place-items-center rounded-xl bg-brand-600 text-white sm:size-10 dark:bg-brand-300 dark:text-brand-950',
              p.scrolling && beatMs > 0 && 'beat-pulse',
            )}
            style={p.scrolling && beatMs > 0 ? ({ '--beat': `${beatMs}ms` } as CSSProperties) : undefined}
          >
            {p.scrolling ? <Pause className="size-5" /> : <Play className="size-5" />}
          </button>
          <div className="hidden flex-wrap items-center justify-center gap-2 lg:flex">
            {secondary}
            {p.columns && p.setColumns && (
              <Segmented
                label="Lyrics columns"
                value={p.columns}
                onChange={p.setColumns}
                options={[
                  { value: '1', label: '1', title: 'One column' },
                  { value: '2', label: '2', title: 'Two columns' },
                  { value: '3', label: '3', title: 'Three columns' },
                  { value: 'fit', label: 'Fit', title: 'As many columns as fit the screen' },
                ]}
              />
            )}
          </div>
          <button
            type="button"
            onClick={() => setExpanded((x) => !x)}
            aria-expanded={expanded}
            aria-label="More controls"
            className="grid size-9 shrink-0 place-items-center rounded-xl hover:bg-zinc-100 sm:size-10 lg:hidden dark:hover:bg-zinc-800"
          >
            {expanded ? <ChevronDown className="size-5" /> : <ChevronUp className="size-5" />}
          </button>
        </div>
      </div>
    </div>
  );
}
