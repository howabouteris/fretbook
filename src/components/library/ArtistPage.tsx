import { useMemo, useState } from 'react';
import { ArrowLeft, Link2, Mic2, X } from 'lucide-react';
import { useAliasIndex, useArtistAliases, useSongs } from '../../hooks/useLibrary';
import { goBack } from '../../hooks/useRoute';
import { storage } from '../../services/storageAdapter';
import { artistKey, canonicalKey, linkArtists, listArtists, showArtistAs, songHasArtist, unlinkArtist, type AliasChange } from '../../utils/artists';
import { sortSongs } from '../../utils/sort';
import { uid } from '../../utils/text';
import { useToast } from '../ui/Toast';
import { Badge, Button, EmptyState, IconButton, cx, inputClass } from '../ui/primitives';
import { SongRow } from './SongRow';

const linkClass = 'underline decoration-zinc-300 underline-offset-2 hover:text-zinc-900 dark:decoration-zinc-600 dark:hover:text-zinc-100';

/** Every song by one artist (any linked spelling), including duets and features. */
export function ArtistPage({ artist }: { artist: string }) {
  const songs = useSongs();
  const groups = useArtistAliases();
  const aliases = useAliasIndex();
  const toast = useToast();
  const key = canonicalKey(artist, aliases);
  const allArtists = useMemo(() => listArtists(songs ?? [], aliases), [songs, aliases]);
  const me = allArtists.find((a) => a.key === key);
  const name = me?.name ?? aliases.get(artistKey(artist))?.display ?? artist;
  const aka = me?.aka ?? aliases.get(artistKey(artist))?.names.filter((n) => artistKey(n) !== artistKey(name)) ?? [];
  const mine = useMemo(() => sortSongs((songs ?? []).filter((s) => songHasArtist(s, key, aliases)), 'title'), [songs, key, aliases]);
  const languages = [...new Set(mine.map((s) => s.language))];
  // Other artists they sing with in this library.
  const partners = useMemo(() => listArtists(mine, aliases).filter((a) => a.key !== key), [mine, aliases, key]);
  const [linking, setLinking] = useState(false);
  const [other, setOther] = useState('');

  const save = async (change: AliasChange, msg: string) => {
    await storage.saveArtistAliases(change.put, change.remove);
    toast(msg);
  };
  const link = async () => {
    const pick = other.trim();
    if (!pick || artistKey(pick) === artistKey(name)) return;
    const shown = allArtists.find((a) => a.key === pick)?.name ?? pick;
    await save(linkArtists(groups ?? [], name, shown, uid('aa_')), `${shown} linked to ${name}`);
    setOther('');
    setLinking(false);
  };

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

      <div className="mt-3 flex flex-col gap-2 text-sm text-zinc-500">
        {aka.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5" aria-label="Also known as">
            <span>Also known as:</span>
            {aka.map((n) => (
              <span key={n} className="inline-flex items-center gap-1 rounded-lg bg-zinc-100 py-0.5 pr-1 pl-2 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                {n}
                <button type="button" className="rounded px-1 text-xs underline hover:bg-zinc-200 dark:hover:bg-zinc-700" onClick={() => void save(showArtistAs(groups ?? [], n), `Showing as ${n}`)}>
                  show as this
                </button>
                <IconButton label={`Unlink ${n}`} className="size-6" onClick={() => void save(unlinkArtist(groups ?? [], n), `${n} is a separate artist again`)}>
                  <X className="size-3.5" />
                </IconButton>
              </span>
            ))}
          </div>
        )}

        {linking ? (
          <form
            className="flex flex-wrap items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void link();
            }}
          >
            <label className="sr-only" htmlFor="alias-pick">
              Same artist as
            </label>
            <input
              id="alias-pick"
              list="alias-artists"
              autoFocus
              placeholder="Other spelling, e.g. JJ Lin"
              value={allArtists.find((a) => a.key === other)?.name ?? other}
              onChange={(e) => {
                const hit = allArtists.find((a) => a.name === e.target.value);
                setOther(hit ? hit.key : e.target.value);
              }}
              className={cx(inputClass, 'h-9 min-w-0 flex-1 py-0 sm:max-w-72')}
            />
            <datalist id="alias-artists">
              {allArtists
                .filter((a) => a.key !== key)
                .map((a) => (
                  <option key={a.key} value={a.name}>
                    {a.count} song{a.count === 1 ? '' : 's'}
                  </option>
                ))}
            </datalist>
            <Button type="submit" variant="primary" disabled={!other.trim()}>
              Link
            </Button>
            <Button type="button" onClick={() => setLinking(false)}>
              Cancel
            </Button>
          </form>
        ) : (
          <button type="button" onClick={() => setLinking(true)} className="inline-flex w-fit items-center gap-1.5 hover:text-zinc-900 dark:hover:text-zinc-100">
            <Link2 className="size-4" /> Same artist, different spelling?
          </button>
        )}

        {partners.length > 0 && (
          <p>
            Also with:{' '}
            {partners.map((p, i) => (
              <span key={p.key}>
                {i > 0 && ', '}
                <a className={linkClass} href={`#/artist/${encodeURIComponent(p.name)}`}>
                  {p.name}
                </a>
              </span>
            ))}
          </p>
        )}
      </div>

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
