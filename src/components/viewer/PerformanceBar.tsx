import { useState, type CSSProperties } from 'react';
import { useLocalSetting } from '../../hooks/useLocalSetting';
import { ChevronDown, ChevronUp, Minus, Pause, Play, Plus, RotateCcw, SlidersHorizontal, Type, X } from 'lucide-react';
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

function Stepper({ label, caption, onDec, onInc, display, decDisabled, incDisabled }: { label: string; caption?: string; onDec: () => void; onInc: () => void; display: string; decDisabled?: boolean; incDisabled?: boolean }) {
  const btn = 'dock-soft grid size-9 shrink-0 place-items-center rounded-full disabled:opacity-35 sm:size-10';
  return (
    <div className="flex items-center gap-1" role="group" aria-label={label}>
      <button type="button" onClick={onDec} disabled={decDisabled} aria-label={`${label} down`} className={btn}>
        <Minus className="size-4" />
      </button>
      <div className="min-w-10 text-center leading-tight whitespace-nowrap sm:min-w-12" aria-live="polite">
        <div className="text-xs font-bold tracking-[0.08em] text-zinc-500 uppercase dark:text-zinc-400">{caption ?? label}</div>
        <div className="text-base font-extrabold tabular-nums">{display}</div>
      </div>
      <button type="button" onClick={onInc} disabled={incDisabled} aria-label={`${label} up`} className={btn}>
        <Plus className="size-4" />
      </button>
    </div>
  );
}

export function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: Array<{ value: T; label: string; title?: string }>; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-full bg-zinc-900/5 p-1 dark:bg-white/8">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          title={o.title}
          onClick={() => onChange(o.value)}
          className={cx(
            'h-8 min-w-9 rounded-full px-2.5 text-sm font-medium whitespace-nowrap',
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

const SPEED_BASE = 30; // the scroll speed shown as 1.0×
const SPEED_MIN = 5;
const SPEED_MAX = 120;

/**
 * The player dock: a floating glass bar with the key, a big play button that pulses on the beat
 * while lyrics scroll, and the scroll speed. Everything else (capo on phones, script, romanisation,
 * text size, columns) sits in a panel that opens above it.
 */
export function PerformanceBar(p: Props) {
  const [expanded, setExpanded] = useState(false);
  // Tucked away to a small corner pill so it doesn't cover the lyrics while you play. Remembered between songs.
  const [mini, setMini] = useLocalSetting<boolean>('dockMinimised', false);
  // One pulse per beat; tempos outside 40–240 are probably typos, so no pulse rather than a frantic one.
  const beatMs = p.bpm && p.bpm >= 40 && p.bpm <= 240 ? Math.round(60_000 / p.bpm) : 0;
  const sign = (n: number) => (n > 0 ? `+${n}` : String(n));
  const faster = Math.min(SPEED_MAX, Math.max(p.speed + 1, Math.round(p.speed * 1.15)));
  const slower = Math.max(SPEED_MIN, Math.min(p.speed - 1, Math.round(p.speed / 1.15)));

  const orb = (size: string, icon: string) => (
    <button
      type="button"
      onClick={() => p.setScrolling(!p.scrolling)}
      aria-pressed={p.scrolling}
      aria-label={p.scrolling ? 'Pause auto-scroll' : 'Start auto-scroll'}
      className={cx('play-orb grid shrink-0 place-items-center rounded-full', size, p.scrolling && beatMs > 0 && 'beat-glow')}
      style={p.scrolling && beatMs > 0 ? ({ '--beat': `${beatMs}ms` } as CSSProperties) : undefined}
    >
      {p.scrolling ? <Pause className={cx(icon, 'fill-current')} /> : <Play className={cx(icon, 'translate-x-0.5 fill-current')} />}
    </button>
  );

  if (mini)
    return (
      // A slim upright pill on phones so it hides as little of the lyric lines as possible; a row on desktop.
      <div className="pointer-events-none fixed right-2 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-20 lg:right-8 lg:bottom-5">
        <div className="glass dock pointer-events-auto flex flex-col items-center gap-1 rounded-full p-1 lg:flex-row lg:gap-1.5 lg:p-1.5">
          <button type="button" onClick={() => setMini(false)} aria-label="Show player controls" title="Show player controls" className="dock-soft grid size-11 place-items-center rounded-full lg:order-last lg:size-10">
            <ChevronUp className="size-5" />
          </button>
          {orb('size-11 lg:size-12', 'size-5')}
        </div>
      </div>
    );

  const key = (
    <Stepper label="Key" display={`${p.soundingKey}${p.transpose ? ` ${sign(p.transpose)}` : ''}`} onDec={() => p.setTranspose(p.transpose - 1)} onInc={() => p.setTranspose(p.transpose + 1)} />
  );
  const capo = (
    <Stepper
      label="Capo"
      display={`${p.capo} · ${p.playedShapeKey}`}
      decDisabled={p.capo <= 0}
      incDisabled={p.capo >= 11}
      onDec={() => p.setCapo(Math.max(0, p.capo - 1))}
      onInc={() => p.setCapo(Math.min(11, p.capo + 1))}
    />
  );
  const speed = (
    <Stepper
      label="Scroll speed"
      caption="Speed"
      display={`${(p.speed / SPEED_BASE).toFixed(1)}×`}
      decDisabled={p.speed <= SPEED_MIN}
      incDisabled={p.speed >= SPEED_MAX}
      onDec={() => p.setSpeed(slower)}
      onInc={() => p.setSpeed(faster)}
    />
  );

  return (
    <div className="pointer-events-none fixed inset-x-2 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-20 flex justify-center lg:inset-x-8 lg:bottom-5 lg:left-80">
      <div className="glass dock pointer-events-auto relative flex w-full max-w-md flex-col gap-2 rounded-[1.875rem] p-2 sm:p-2.5 lg:w-auto lg:max-w-none">
        <button
          type="button"
          onClick={() => {
            setExpanded(false);
            setMini(true);
          }}
          aria-label="Hide player controls"
          title="Hide player controls"
          className="glass dock absolute -top-4 left-1/2 grid h-7 w-14 -translate-x-1/2 place-items-center rounded-full border-zinc-300 text-zinc-700 hover:text-zinc-950 dark:border-white/20 dark:text-zinc-200 dark:hover:text-white"
        >
          <ChevronDown className="size-5" />
        </button>
        {expanded && (
          <div id="dock-more" className="flex flex-wrap items-center justify-center gap-2 border-b border-zinc-900/10 px-1 pt-1 pb-3 dark:border-white/10">
            <div className="flex flex-wrap justify-center gap-2 lg:hidden">
              {key}
              {capo}
            </div>
            {p.transpose !== 0 && (
              <button type="button" onClick={() => p.setTranspose(0)} className="dock-soft inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-medium whitespace-nowrap">
                <RotateCcw className="size-4" /> Original key
              </button>
            )}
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
            {p.showRoman && <Segmented label="Romanisation" value={p.romanMode} onChange={p.setRomanMode} options={ROMAN_OPTIONS} />}
            <div className="flex items-center gap-1" role="group" aria-label="Lyrics size">
              <button type="button" aria-label="Smaller lyrics" onClick={() => p.setFontSize(Math.max(14, p.fontSize - 2))} className="dock-soft grid size-10 place-items-center rounded-full">
                <Type className="size-3.5" />
              </button>
              <button type="button" aria-label="Larger lyrics" onClick={() => p.setFontSize(Math.min(48, p.fontSize + 2))} className="dock-soft grid size-10 place-items-center rounded-full">
                <Type className="size-5" />
              </button>
            </div>
            {p.columns && p.setColumns && (
              <div className="hidden lg:block">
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
              </div>
            )}
          </div>
        )}
        <div className="flex items-center justify-between gap-1 sm:gap-2 lg:justify-center lg:gap-4">
          {/* Phones: speed on the left (you change it mid-song), key and the rest behind the button on the right. */}
          <div className="flex items-center gap-2 sm:gap-4">
            <div className="hidden items-center gap-4 lg:flex">
              {key}
              {capo}
            </div>
            <div className="lg:hidden">{speed}</div>
          </div>
          {orb('size-14 sm:size-16', 'size-7')}
          <div className="flex items-center gap-2 sm:gap-4">
            <div className="hidden lg:block">{speed}</div>
            <button
              type="button"
              onClick={() => setExpanded((x) => !x)}
              aria-expanded={expanded}
              aria-controls="dock-more"
              aria-label={expanded ? 'Fewer controls' : 'More controls'}
              title={expanded ? 'Fewer controls' : 'More controls'}
              className={cx('dock-soft hidden size-10 shrink-0 place-items-center rounded-full lg:grid', expanded && 'ring-2 ring-brand-500 dark:ring-brand-300')}
            >
              {expanded ? <X className="size-5" /> : <SlidersHorizontal className="size-5" />}
            </button>
            <button
              type="button"
              onClick={() => setExpanded((x) => !x)}
              aria-expanded={expanded}
              aria-controls="dock-more"
              aria-label={`Key ${p.soundingKey}${p.transpose ? ` ${sign(p.transpose)}` : ''}, capo ${p.capo}. ${expanded ? 'Fewer controls' : 'More controls'}`}
              className={cx('dock-soft flex h-12 shrink-0 items-center gap-1 rounded-full px-2.5 min-[360px]:pr-2 min-[360px]:pl-3 lg:hidden', expanded && 'ring-2 ring-brand-500 dark:ring-brand-300')}
            >
              <span className="text-center leading-tight whitespace-nowrap">
                <span className="block text-xs font-bold tracking-[0.08em] text-zinc-500 uppercase dark:text-zinc-400">Key</span>
                <span className="block text-base font-extrabold">
                  {p.soundingKey}
                  {p.transpose ? <span className="text-xs"> {sign(p.transpose)}</span> : null}
                </span>
              </span>
              {expanded ? <ChevronDown className="hidden size-4 min-[360px]:block" /> : <ChevronUp className="hidden size-4 min-[360px]:block" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
