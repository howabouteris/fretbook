import { useMemo, useState } from 'react';
import { Archive, ArchiveRestore, ArrowDown, ArrowUp, GripVertical, Play, Plus, Trash2, X } from 'lucide-react';
import { useAllSongs, usePlaylist } from '../../hooks/useLibrary';
import { navigate } from '../../hooks/useRoute';
import { storage } from '../../services/storageAdapter';
import { filterSongs } from '../../utils/search';
import { EMPTY_PROGRESS_FILTER } from '../../utils/progress';
import { Badge, Button, EmptyState, IconButton, cx, inputClass } from '../ui/primitives';
import { useToast } from '../ui/Toast';
import { SongRow } from './SongRow';

export function PlaylistPage({ id }: { id: string }) {
  const playlist = usePlaylist(id);
  // All songs, so archived ones keep their place in the setlist.
  const songs = useAllSongs() ?? [];
  const toast = useToast();
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState('');
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  const byId = useMemo(() => new Map(songs.map((s) => [s.id, s])), [songs]);
  if (playlist === undefined) return <p className="p-8 text-zinc-500">Loading…</p>;
  if (playlist === null) return <p className="p-8">Playlist not found.</p>;

  const ordered = playlist.songIds.map((sid) => byId.get(sid)).filter((s) => s !== undefined);
  const firstPlayable = ordered.find((s) => !s.archivedAt);
  const candidates = filterSongs(songs.filter((s) => !s.archivedAt), { query: q, languages: [], progression: '', tag: '', artist: '', includeRotations: false, progress: EMPTY_PROGRESS_FILTER }).filter(
    (s) => !playlist.songIds.includes(s.id),
  );

  const move = (from: number, to: number) => {
    if (to < 0 || to >= ordered.length || from === to) return;
    const ids = ordered.map((s) => s.id);
    const [m] = ids.splice(from, 1);
    ids.splice(to, 0, m!);
    void storage.reorderPlaylist(playlist.id, ids);
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pt-4 pb-28 lg:px-8 lg:pt-8">
      <header className="mb-5 flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <input
            aria-label="Playlist name"
            defaultValue={playlist.name}
            key={playlist.id + playlist.name}
            onBlur={(e) => e.target.value.trim() && e.target.value !== playlist.name && void storage.updatePlaylist(playlist.id, { name: e.target.value.trim() })}
            className="w-full bg-transparent text-2xl font-semibold rounded-lg tracking-tight focus-visible:outline-offset-4 lg:text-3xl"
          />
          <input
            aria-label="Description"
            placeholder="Add a description"
            defaultValue={playlist.description ?? ''}
            key={playlist.id + 'd'}
            onBlur={(e) => e.target.value !== (playlist.description ?? '') && void storage.updatePlaylist(playlist.id, { description: e.target.value })}
            className="mt-1 w-full bg-transparent rounded text-sm text-zinc-500 focus-visible:outline-offset-4"
          />
        </div>
        {playlist.archivedAt && (
          <p className="w-full rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">This setlist is archived, so it's hidden from the sidebar.</p>
        )}
        <Button variant="primary" disabled={!firstPlayable} onClick={() => firstPlayable && navigate({ name: 'song', id: firstPlayable.id, playlist: playlist.id })}>
          <Play className="size-4" /> Start set
        </Button>
        <Button onClick={() => setAdding((a) => !a)}>
          {adding ? <X className="size-4" /> : <Plus className="size-4" />} {adding ? 'Done' : 'Add songs'}
        </Button>
        <IconButton
          label={playlist.archivedAt ? 'Restore playlist' : 'Archive playlist'}
          onClick={async () => {
            const archive = !playlist.archivedAt;
            await storage.setPlaylistArchived(playlist.id, archive);
            toast(archive ? `Archived “${playlist.name}”. Find it under Archive.` : `Restored “${playlist.name}”`);
          }}
        >
          {playlist.archivedAt ? <ArchiveRestore className="size-4" /> : <Archive className="size-4" />}
        </IconButton>
        <IconButton
          label="Delete playlist"
          onClick={async () => {
            if (!confirm(`Delete “${playlist.name}”? Songs stay in your library.`)) return;
            await storage.deletePlaylist(playlist.id);
            navigate({ name: 'library' });
          }}
        >
          <Trash2 className="size-4" />
        </IconButton>
      </header>

      {adding && (
        <div className="mb-6 rounded-2xl border border-zinc-200 p-3 dark:border-zinc-800">
          <input autoFocus className={inputClass} placeholder="Search library to add…" value={q} onChange={(e) => setQ(e.target.value)} />
          <ul className="mt-2 max-h-72 overflow-y-auto">
            {candidates.map((s) => (
              <li key={s.id} className="flex items-center gap-2 border-b border-zinc-100 py-2 last:border-0 dark:border-zinc-800">
                <span className="flex-1 truncate">
                  {s.title} <span className="text-sm text-zinc-500">{s.artist}</span>
                </span>
                <Button size="sm" onClick={() => void storage.addToPlaylist(playlist.id, [s.id])}>
                  <Plus className="size-4" /> Add
                </Button>
              </li>
            ))}
            {!candidates.length && <li className="py-2 text-sm text-zinc-500">Nothing else to add.</li>}
          </ul>
        </div>
      )}

      {ordered.length === 0 ? (
        <EmptyState title="This setlist is empty">Use “Add songs” to build it.</EmptyState>
      ) : (
        <ol className="flex flex-col">
          {ordered.map((s, i) => (
            <li
              key={s.id}
              draggable
              onDragStart={() => setDragIdx(i)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (dragIdx !== null) move(dragIdx, i);
                setDragIdx(null);
              }}
              className={cx('flex items-center gap-1 border-b border-zinc-200 dark:border-zinc-800', dragIdx === i && 'opacity-50')}
            >
              <GripVertical className="hidden size-4 cursor-grab text-zinc-400 lg:block" aria-hidden />
              <span className="w-7 text-right font-mono text-sm text-zinc-500">{i + 1}</span>
              <SongRow song={s} playlistId={playlist.id} className={cx('pl-2', !!s.archivedAt && 'opacity-50')} />
              {s.archivedAt && (
                <>
                  <Badge className="shrink-0">archived</Badge>
                  <IconButton label={`Restore ${s.title}`} onClick={() => void storage.setSongsArchived([s.id], false)}>
                    <ArchiveRestore className="size-4" />
                  </IconButton>
                </>
              )}
              <IconButton label={`Move ${s.title} up`} disabled={i === 0} onClick={() => move(i, i - 1)}>
                <ArrowUp className="size-4" />
              </IconButton>
              <IconButton label={`Move ${s.title} down`} disabled={i === ordered.length - 1} onClick={() => move(i, i + 1)}>
                <ArrowDown className="size-4" />
              </IconButton>
              <IconButton label={`Remove ${s.title} from playlist`} onClick={() => void storage.removeFromPlaylist(playlist.id, s.id)}>
                <X className="size-4" />
              </IconButton>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
