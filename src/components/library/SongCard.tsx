import type { Song } from '../../types/song';
import { normaliseProgression } from '../../utils/progressions';
import { hasTooManyEntryPoints } from '../../utils/entryPoints';
import { ProgressIcons } from '../ui/ProgressIcons';
import { SongCover } from './SongCover';

/** A song as a tile: cover, title, artist and key. Flags that need attention stay visible. */
export function SongCard({ song, highlightProgression }: { song: Song; highlightProgression?: string }) {
  const hp = highlightProgression ? normaliseProgression(highlightProgression) : '';
  const match = hp ? song.progressions.find((p) => normaliseProgression(p).includes(hp)) : undefined;
  return (
    <a href={`#/song/${encodeURIComponent(song.id)}`} className="emboss flex min-w-0 flex-1 items-center gap-3.5 rounded-[1.375rem] p-3">
      <SongCover song={song} className="size-[4.5rem] sm:size-20" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[1.0625rem] font-bold">{song.title}</p>
        <p className="mt-0.5 truncate text-sm font-medium text-zinc-500">{song.artist || song.language}</p>
        {/* Key and flags on the left; progress icons pinned to the bottom-right corner. */}
        <div className="mt-2 flex items-end gap-2">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1 text-[0.8125rem]">
            <span className="font-bold whitespace-nowrap text-amber-800 dark:text-moon">Key {song.originalKey}</span>
            {match && <span className="rounded bg-brand-600 px-1 font-mono text-xs text-white dark:bg-brand-300 dark:text-brand-950">{match}</span>}
            {song.tags.includes('ai-check') && <span className="rounded bg-orange-100 px-1 text-xs whitespace-nowrap text-orange-800 dark:bg-orange-500/20 dark:text-orange-300">AI: check me</span>}
            {song.sections.length === 0 && <span className="rounded bg-amber-100 px-1 text-xs whitespace-nowrap text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">no lyrics yet</span>}
            {hasTooManyEntryPoints(song) && (
              <span className="rounded bg-amber-100 px-1 text-xs whitespace-nowrap text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">{song.entryPoints.length} entry points</span>
            )}
          </div>
          <ProgressIcons progress={song.progress} className="shrink-0 pb-0.5 [&>svg]:size-4" />
        </div>
      </div>
    </a>
  );
}
