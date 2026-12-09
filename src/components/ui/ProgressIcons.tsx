import { Ear, Guitar, Mic } from 'lucide-react';
import type { SongProgress } from '../../types/song';
import { PROGRESS_PARTS, levelLabel, type ProgressKey } from '../../utils/progress';
import { cx } from './primitives';

const ICONS = { heard: Ear, guitar: Guitar, vocals: Mic } as const;

/** Colour per level: green = got it / know it well, amber = in progress, rose = not yet. */
export function levelTone(value: string | undefined) {
  if (value === 'yes' || value === 'well') return 'text-emerald-600 dark:text-emerald-400';
  if (value === 'learning' || value === 'some') return 'text-amber-500 dark:text-amber-400';
  if (value === 'no' || value === 'new') return 'text-rose-500 dark:text-rose-400';
  return 'text-zinc-300 dark:text-zinc-600';
}

/** Ear / guitar / mic icons coloured by progress. `showUnset` draws unrated parts in grey. */
export function ProgressIcons({ progress, showUnset = false, className }: { progress?: SongProgress; showUnset?: boolean; className?: string }) {
  const parts = PROGRESS_PARTS.filter((p) => showUnset || progress?.[p.key]);
  if (!parts.length) return null;
  const text = parts.map((p) => `${p.label}: ${levelLabel(p.key, progress?.[p.key]) ?? 'not rated'}`).join(', ');
  return (
    <span className={cx('inline-flex items-center gap-1', className)} role="img" aria-label={text} title={text}>
      {parts.map((p) => {
        const Icon = ICONS[p.key as ProgressKey];
        return <Icon key={p.key} className={cx('size-3.5', levelTone(progress?.[p.key]))} aria-hidden />;
      })}
    </span>
  );
}
