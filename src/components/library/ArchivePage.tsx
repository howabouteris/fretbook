import { ArchiveRestore, ListMusic, Trash2 } from 'lucide-react';
import { useAllPlaylists, useAllSongs } from '../../hooks/useLibrary';
import { storage } from '../../services/storageAdapter';
import { useToast } from '../ui/Toast';
import { EmptyState, IconButton } from '../ui/primitives';
import { SongRow } from './SongRow';

/** Archived songs and playlists: out of the way but never lost. Restore, or delete for good. */
export function ArchivePage() {
  const songs = (useAllSongs() ?? []).filter((s) => s.archivedAt);
  const playlists = (useAllPlaylists() ?? []).filter((p) => p.archivedAt);
  const toast = useToast();
  const byNewest = <T extends { archivedAt?: number }>(a: T, b: T) => (b.archivedAt ?? 0) - (a.archivedAt ?? 0);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pt-4 pb-28 lg:px-8 lg:pt-8 lg:pb-12">
      <h1 className="text-2xl font-semibold tracking-tight lg:text-3xl">Archive</h1>
      <p className="mt-1 text-sm text-zinc-500">Hidden from your library, search and Game Mode. Still in backups, and archived songs still show (greyed) in their playlists.</p>

      {!songs.length && !playlists.length && (
        <div className="mt-6">
          <EmptyState title="Nothing archived">Archive a song from its edit page or the library's select mode.</EmptyState>
        </div>
      )}

      {playlists.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-2 text-xs font-semibold tracking-wider text-zinc-500 uppercase">Playlists ({playlists.length})</h2>
          <ul className="flex flex-col divide-y divide-zinc-200 dark:divide-zinc-800">
            {playlists.sort(byNewest).map((p) => (
              <li key={p.id} className="flex items-center gap-2 py-2">
                <a href={`#/playlist/${encodeURIComponent(p.id)}`} className="flex min-w-0 flex-1 items-center gap-3">
                  <ListMusic className="size-4 text-zinc-500" aria-hidden />
                  <span className="truncate font-medium">{p.name}</span>
                  <span className="text-xs text-zinc-500">{p.songIds.length} songs</span>
                </a>
                <IconButton
                  label={`Restore ${p.name}`}
                  onClick={async () => {
                    await storage.setPlaylistArchived(p.id, false);
                    toast(`Restored “${p.name}”`);
                  }}
                >
                  <ArchiveRestore className="size-4" />
                </IconButton>
                <IconButton
                  label={`Delete ${p.name} forever`}
                  onClick={async () => {
                    if (!confirm(`Delete the playlist “${p.name}” forever? Its songs stay in your library.`)) return;
                    await storage.deletePlaylist(p.id);
                    toast('Playlist deleted');
                  }}
                >
                  <Trash2 className="size-4" />
                </IconButton>
              </li>
            ))}
          </ul>
        </section>
      )}

      {songs.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-2 text-xs font-semibold tracking-wider text-zinc-500 uppercase">Songs ({songs.length})</h2>
          <ul className="flex flex-col divide-y divide-zinc-200 dark:divide-zinc-800">
            {songs.sort(byNewest).map((s) => (
              <li key={s.id} className="flex items-center gap-2">
                <SongRow song={s} />
                <IconButton
                  label={`Restore ${s.title}`}
                  onClick={async () => {
                    await storage.setSongsArchived([s.id], false);
                    toast(`Restored “${s.title}”`);
                  }}
                >
                  <ArchiveRestore className="size-4" />
                </IconButton>
                <IconButton
                  label={`Delete ${s.title} forever`}
                  onClick={async () => {
                    if (!confirm(`Delete “${s.title}” forever? It's also removed from every playlist. Export a backup first if unsure.`)) return;
                    await storage.deleteSong(s.id);
                    toast('Song deleted');
                  }}
                >
                  <Trash2 className="size-4" />
                </IconButton>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
