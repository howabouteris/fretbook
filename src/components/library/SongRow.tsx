import { Pencil } from 'lucide-react';
import type { Song } from '../../types/song';
import { normaliseProgression } from '../../utils/progressions';
import { shapeKey } from '../../utils/chords';
import { MAX_ENTRY_POINTS, hasTooManyEntryPoints } from '../../utils/entryPoints';
import { Badge, cx } from '../ui/primitives';
import { ProgressIcons } from '../ui/ProgressIcons';
import { SongCover } from './SongCover';

export function SongRow({ song, highlightProgression, playlistId, className }: { song: Song; highlightProgression?: string; playlistId?: string; className?: string }) {
  const hp = highlightProgression ? normaliseProgression(highlightProgression) : '';
  const link = `#/song/${encodeURIComponent(song.id)}${playlistId ? `?playlist=${encodeURIComponent(playlistId)}` : ''}`;
  return (
    <div className={cx('flex min-w-0 flex-1 items-center gap-3 py-3', className)}>
      <a href={link} className="flex min-w-0 flex-1 items-center gap-3 rounded-lg">
        <SongCover song={song} className="size-11 rounded-xl" />
        <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <span className="truncate text-base font-semibold">{song.title}</span>
          <span className="truncate text-sm text-zinc-500">{song.artist}</span>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-zinc-500">
          <Badge>{song.language}</Badge>
          <ProgressIcons progress={song.progress} />
          {song.tags.includes('ai-check') && <span className="rounded bg-orange-100 px-1 text-orange-800 dark:bg-orange-500/20 dark:text-orange-300">AI: check me</span>}
          {song.sections.length === 0 && <span className="rounded bg-amber-100 px-1 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">no lyrics yet</span>}
          {hasTooManyEntryPoints(song) && (
            <span title={`More than ${MAX_ENTRY_POINTS} entry points. Check them in the editor.`} className="rounded bg-amber-100 px-1 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
              {song.entryPoints.length} entry points
            </span>
          )}
          <span>
            Key {song.originalKey}
            {song.capo ? ` · Capo ${song.capo} (${shapeKey(song.originalKey, song.capo)} shapes)` : ''}
          </span>
          {song.progressions.map((p) => (
            <span
              key={p}
              className={cx(
                'rounded px-1 font-mono',
                hp && normaliseProgression(p).includes(hp) ? 'bg-brand-600 text-white dark:bg-brand-300 dark:text-brand-950' : 'bg-zinc-100 dark:bg-zinc-800',
              )}
            >
              {p}
            </span>
          ))}
        </div>
        </div>
      </a>
      <a href={`#/edit/${encodeURIComponent(song.id)}`} aria-label={`Edit ${song.title}`} className="hidden rounded-lg p-2 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 sm:block dark:hover:bg-zinc-800 dark:hover:text-zinc-100">
        <Pencil className="size-4" />
      </a>
    </div>
  );
}
