import { Ear, Guitar, Mic } from 'lucide-react';
import type { SongProgress } from '../../types/song';
import { PROGRESS_PARTS, levelLabel, type ProgressKey } from '../../utils/progress';
import { cx } from './primitives';

const ICONS = { heard: Ear, guitar: Guitar, vocals: Mic } as const;

/**
 * Colour per level, from the night sky: dusty rose = not yet, indigo = learning, moonlight gold =
 * got it / know it well. Each passes 4.5:1 as text on paper and in the night sky; the words always
 * say the level too, so colour is never the only cue.
 */
export function levelTone(value: string | undefined) {
  if (value === 'yes' || value === 'well') return 'text-[oklch(52%_0.11_80)] dark:text-moon';
  if (value === 'learning' || value === 'some') return 'text-[oklch(50%_0.15_265)] dark:text-[oklch(78%_0.11_265)]';
  if (value === 'no' || value === 'new') return 'text-[oklch(53%_0.13_358)] dark:text-[oklch(80%_0.08_358)]';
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
