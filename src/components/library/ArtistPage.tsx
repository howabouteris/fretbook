import { useMemo } from 'react';
import { ArrowLeft, Mic2 } from 'lucide-react';
import { useSongs } from '../../hooks/useLibrary';
import { goBack } from '../../hooks/useRoute';
import { artistKey, listArtists, songHasArtist } from '../../utils/artists';
import { sortSongs } from '../../utils/sort';
import { Badge, EmptyState, IconButton } from '../ui/primitives';
import { SongRow } from './SongRow';

/** Every song by one artist, including duets and features. */
export function ArtistPage({ artist }: { artist: string }) {
  const songs = useSongs();
  const key = artistKey(artist);
  const mine = useMemo(() => sortSongs((songs ?? []).filter((s) => songHasArtist(s, key)), 'title'), [songs, key]);
  const name = useMemo(() => listArtists(mine).find((a) => a.key === key)?.name ?? artist, [mine, key, artist]);
  const languages = [...new Set(mine.map((s) => s.language))];
  // Other artists they sing with in this library.
  const partners = useMemo(() => listArtists(mine).filter((a) => a.key !== key), [mine, key]);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pt-4 pb-28 lg:px-8 lg:pt-8 lg:pb-12">
      <div className="mb-2 -ml-2">
        <IconButton label="Back" onClick={() => goBack({ name: 'library' })}>
          <ArrowLeft className="size-5" />
        </IconButton>
      </div>
      <div className="flex items-center gap-3">
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-zinc-100 text-zinc-500 dark:bg-zinc-800">
          <Mic2 className="size-6" aria-hidden />
        </span>
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-semibold tracking-tight lg:text-3xl">{name}</h1>
          <p className="flex flex-wrap items-center gap-1.5 text-sm text-zinc-500">
            {songs ? `${mine.length} song${mine.length === 1 ? '' : 's'}` : ''}
            {languages.map((l) => (
              <Badge key={l}>{l}</Badge>
            ))}
          </p>
        </div>
      </div>

      {partners.length > 0 && (
        <p className="mt-3 text-sm text-zinc-500">
          Also with:{' '}
          {partners.map((p, i) => (
            <span key={p.key}>
              {i > 0 && ', '}
              <a className="underline decoration-zinc-300 underline-offset-2 hover:text-zinc-900 dark:hover:text-zinc-100" href={`#/artist/${encodeURIComponent(p.name)}`}>
                {p.name}
              </a>
            </span>
          ))}
        </p>
      )}

      {songs && !mine.length ? (
        <div className="mt-6">
          <EmptyState title="No songs by this artist">They may be archived, or the artist name is spelt differently.</EmptyState>
        </div>
      ) : (
        <ul className="mt-4 flex flex-col divide-y divide-zinc-200 dark:divide-zinc-800">
          {mine.map((s) => (
            <li key={s.id} className="flex">
              <SongRow song={s} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
