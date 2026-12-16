import { useCallback, useState } from 'react';
import { useDismiss } from '../../hooks/useDismiss';
import { storage } from '../../services/storageAdapter';
import { floatNotes, strumKey } from '../../services/celebrate';
import type { Song } from '../../types/song';
import { PROGRESS_PARTS } from '../../utils/progress';
import { ProgressIcons, levelTone } from '../ui/ProgressIcons';
import { cx } from '../ui/primitives';

/** Rate how well you know a song: by ear, on guitar, and singing. Tap a chosen level again to clear it. */
export function ProgressPicker({ song }: { song: Song }) {
  const [open, setOpen] = useState(false);
  const rated = PROGRESS_PARTS.some((p) => song.progress?.[p.key]);
  const ref = useDismiss<HTMLDivElement>(open, useCallback(() => setOpen(false), []));

  return (
    <div ref={ref} className="sm:relative">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex h-8 items-center gap-2 rounded-lg border border-zinc-300 px-2.5 text-sm hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
      >
        <ProgressIcons progress={song.progress} showUnset className="[&>svg]:size-4" />
        {rated ? 'My progress' : 'Rate my progress'}
      </button>
      {open && (
        <div className="popover-card absolute inset-x-0 top-full z-30 mt-2 rounded-2xl sm:right-auto sm:w-max sm:max-w-[min(32rem,calc(100vw-3rem))] flex flex-col gap-2 p-3 sm:p-4">
          {PROGRESS_PARTS.map((part) => (
            <div key={part.key} role="radiogroup" aria-label={part.label} className="flex flex-wrap items-center gap-1.5">
              <span className="w-full shrink-0 text-xs sm:w-16 font-semibold tracking-wide text-zinc-500 uppercase">{part.label}</span>
              {part.levels.map((l) => {
                const on = song.progress?.[part.key] === l.value;
                return (
                  <button
                    key={l.value}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={(e) => {
                      void storage.setSongsProgress([song.id], { [part.key]: on ? undefined : l.value });
                      // Celebrate "Got it" on guitar or vocals, and "Know it well".
                      if (!on && (l.value === 'yes' || l.value === 'well')) {
                        floatNotes(e.currentTarget);
                        void strumKey(song.originalKey);
                      }
                    }}
                    className={cx(
                      'h-8 rounded-full border px-3 text-sm',
                      on ? 'border-current bg-current/10 font-semibold ' + levelTone(l.value) : 'border-zinc-300 text-zinc-700 dark:border-zinc-700 dark:text-zinc-300',
                    )}
                  >
                    {l.label}
                  </button>
                );
              })}
            </div>
          ))}
          <p className="text-xs text-zinc-500">Tap a chosen option again to clear it.</p>
        </div>
      )}
    </div>
  );
}
