import { useCallback, useState } from 'react';
import { useDismiss } from '../../hooks/useDismiss';
import { Check, ListMusic, Plus } from 'lucide-react';
import { usePlaylists } from '../../hooks/useLibrary';
import { storage } from '../../services/storageAdapter';
import type { Song } from '../../types/song';
import { cx, inputClass } from '../ui/primitives';

/** Shows which setlists a song is in and toggles membership. A song can be in any number of playlists. */
export function PlaylistPicker({ song }: { song: Song }) {
  const playlists = usePlaylists() ?? [];
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const inLists = playlists.filter((p) => p.songIds.includes(song.id));
  const ref = useDismiss<HTMLDivElement>(open, useCallback(() => setOpen(false), []));

  const create = async () => {
    const n = name.trim();
    if (!n) return;
    const p = await storage.createPlaylist(n);
    await storage.addToPlaylist(p.id, [song.id]);
    setName('');
  };

  return (
    <div ref={ref} className="flex min-w-0 items-center sm:relative">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-300 px-2.5 text-sm hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
      >
        <ListMusic className="size-4" aria-hidden />
        {inLists.length ? `In ${inLists.length} playlist${inLists.length > 1 ? 's' : ''}` : 'Add to playlist'}
      </button>
      {inLists.length > 0 && (
        <span className="ml-2 truncate text-sm text-zinc-500">{inLists.map((p) => p.name).join(', ')}</span>
      )}
      {open && (
        <div className="popover-card absolute inset-x-0 top-full z-30 mt-2 rounded-2xl sm:right-auto sm:w-max sm:max-w-[min(32rem,calc(100vw-3rem))] p-2 sm:min-w-72">
          <ul className="flex flex-col">
            {playlists.map((p) => {
              const on = p.songIds.includes(song.id);
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={on}
                    onClick={() => void (on ? storage.removeFromPlaylist(p.id, song.id) : storage.addToPlaylist(p.id, [song.id]))}
                    className="flex h-10 w-full items-center gap-3 rounded-xl px-2 text-left text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    <span
                      className={cx(
                        'grid size-5 place-items-center rounded-md border',
                        on ? 'border-brand-600 bg-brand-600 text-white dark:border-brand-300 dark:bg-brand-300 dark:text-brand-950' : 'border-zinc-300 dark:border-zinc-600',
                      )}
                    >
                      {on && <Check className="size-3.5" />}
                    </span>
                    <span className="flex-1 truncate">{p.name}</span>
                    <span className="text-xs text-zinc-500">{p.songIds.length}</span>
                  </button>
                </li>
              );
            })}
            {!playlists.length && <li className="px-2 py-1 text-sm text-zinc-500">No playlists yet.</li>}
          </ul>
          <form
            className="mt-1 flex gap-1 border-t border-zinc-200 pt-2 dark:border-zinc-800"
            onSubmit={(e) => {
              e.preventDefault();
              void create();
            }}
          >
            <input className={cx(inputClass, 'h-9')} placeholder="New playlist name" value={name} onChange={(e) => setName(e.target.value)} aria-label="New playlist name" />
            <button type="submit" disabled={!name.trim()} aria-label="Create playlist with this song" className="grid size-9 shrink-0 place-items-center rounded-lg border border-zinc-300 disabled:opacity-40 dark:border-zinc-700">
              <Plus className="size-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
