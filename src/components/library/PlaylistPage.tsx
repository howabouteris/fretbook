import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, GripVertical, Play, Plus, Trash2, X } from 'lucide-react';
import { usePlaylist, useSongs } from '../../hooks/useLibrary';
import { navigate } from '../../hooks/useRoute';
import { storage } from '../../services/storageAdapter';
import { filterSongs } from '../../utils/search';
import { Button, EmptyState, IconButton, cx, inputClass } from '../ui/primitives';
import { SongRow } from './SongRow';

export function PlaylistPage({ id }: { id: string }) {
  const playlist = usePlaylist(id);
  const songs = useSongs() ?? [];
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState('');
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  const byId = useMemo(() => new Map(songs.map((s) => [s.id, s])), [songs]);
  if (playlist === undefined) return <p className="p-8 text-zinc-500">Loading…</p>;
  if (playlist === null) return <p className="p-8">Playlist not found.</p>;

  const ordered = playlist.songIds.map((sid) => byId.get(sid)).filter((s) => s !== undefined);
  const candidates = filterSongs(songs, { query: q, languages: [], progression: '', tag: '', includeRotations: false }).filter(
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
            className="w-full bg-transparent text-2xl font-semibold tracking-tight focus:outline-none lg:text-3xl"
          />
          <input
            aria-label="Description"
            placeholder="Add a description"
            defaultValue={playlist.description ?? ''}
            key={playlist.id + 'd'}
            onBlur={(e) => e.target.value !== (playlist.description ?? '') && void storage.updatePlaylist(playlist.id, { description: e.target.value })}
            className="mt-1 w-full bg-transparent text-sm text-zinc-500 focus:outline-none"
          />
        </div>
        <Button variant="primary" disabled={!ordered.length} onClick={() => navigate({ name: 'song', id: ordered[0]!.id, playlist: playlist.id })}>
          <Play className="size-4" /> Start set
        </Button>
        <Button onClick={() => setAdding((a) => !a)}>
          {adding ? <X className="size-4" /> : <Plus className="size-4" />} {adding ? 'Done' : 'Add songs'}
        </Button>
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
              <SongRow song={s} playlistId={playlist.id} className="pl-2" />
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
