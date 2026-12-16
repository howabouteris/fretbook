import { useMemo, useState } from 'react';
import { ArrowLeftRight, ListPlus } from 'lucide-react';
import { useAllSongs, usePlaylists } from '../../hooks/useLibrary';
import { navigate } from '../../hooks/useRoute';
import { storage } from '../../services/storageAdapter';
import { LANGUAGES, type Language } from '../../types/song';
import { guessLanguage } from '../../utils/languages';
import { parseTitleList, placeholderSong, titleKey } from '../../utils/titleList';
import { Badge, Button, Field, cx, inputClass } from '../ui/primitives';
import { useToast } from '../ui/Toast';

const NEW_PLAYLIST = '__new__';

/** Paste a list of titles (from Google Docs, Keep, Notes…) and add each as a song with no lyrics yet. */
export function TitleListStep() {
  const toast = useToast();
  const library = useAllSongs() ?? [];
  const playlists = usePlaylists() ?? [];
  const [text, setText] = useState('');
  const [swap, setSwap] = useState(false);
  const [fallback, setFallback] = useState<Language>('Mandarin');
  const [langOverride, setLangOverride] = useState<Record<number, Language>>({});
  const [skipped, setSkipped] = useState<Set<number>>(new Set());
  const [playlist, setPlaylist] = useState('');
  const [newPlaylist, setNewPlaylist] = useState('');
  const [busy, setBusy] = useState(false);

  const existing = useMemo(() => new Set(library.flatMap((s) => [titleKey(s.title, s.artist), titleKey(s.title)])), [library]);
  const rows = useMemo(
    () =>
      parseTitleList(text).map((e, i) => {
        const entry = swap && e.artist ? { title: e.artist, artist: e.title } : e;
        const dupe = existing.has(titleKey(entry.title, entry.artist)) || (!entry.artist && existing.has(titleKey(entry.title)));
        return { ...entry, i, dupe, language: langOverride[i] ?? guessLanguage(entry.title) ?? fallback };
      }),
    [text, swap, existing, langOverride, fallback],
  );
  const chosen = rows.filter((r) => !r.dupe && !skipped.has(r.i));
  const hasArtists = rows.some((r) => r.artist);

  const add = async () => {
    setBusy(true);
    try {
      const songs = chosen.map((r) => placeholderSong(r, r.language));
      await storage.saveSongs(songs);
      let listId = playlist;
      if (playlist === NEW_PLAYLIST) listId = (await storage.createPlaylist(newPlaylist.trim() || 'To learn')).id;
      if (listId)
        await storage.addToPlaylist(
          listId,
          songs.map((s) => s.id),
        );
      toast(`Added ${songs.length} song${songs.length === 1 ? '' : 's'}. Fill in lyrics from each song's page.`);
      navigate(listId ? { name: 'playlist', id: listId } : { name: 'library' });
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not add the list', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <Field label="Paste your list, one song per line" hint='"Title - Artist" works, and so do bullets, numbers and Keep checkboxes.'>
        <textarea
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setLangOverride({});
            setSkipped(new Set());
          }}
          rows={8}
          spellCheck={false}
          placeholder={'左肩 - Lil Yo\n晴天 - 周杰倫\nPerfect - Ed Sheeran\n月亮代表我的心'}
          className={cx(inputClass, 'h-auto py-3 leading-6')}
        />
      </Field>

      {rows.length > 0 && (
        <>
          <div className="flex flex-wrap items-end gap-3">
            <div className="w-44">
              <Field label="Language if unsure" hint="Chinese titles guess Mandarin. Change any row below.">
                <select className={inputClass} value={fallback} onChange={(e) => setFallback(e.target.value as Language)}>
                  {LANGUAGES.map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </select>
              </Field>
            </div>
            {hasArtists && (
              <Button size="sm" onClick={() => setSwap((s) => !s)} title="Your list is Artist - Title instead">
                <ArrowLeftRight className="size-4" /> Swap title and artist
              </Button>
            )}
          </div>

          <ul className="flex flex-col divide-y divide-zinc-200 rounded-2xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800" aria-label="Songs to add">
            {rows.map((r) => (
              <li key={r.i} className={cx('flex items-center gap-3 px-3 py-2', (r.dupe || skipped.has(r.i)) && 'opacity-50')}>
                <input
                  type="checkbox"
                  aria-label={`Add ${r.title}`}
                  disabled={r.dupe}
                  checked={!r.dupe && !skipped.has(r.i)}
                  onChange={() =>
                    setSkipped((s) => {
                      const n = new Set(s);
                      if (n.has(r.i)) n.delete(r.i);
                      else n.add(r.i);
                      return n;
                    })
                  }
                  className="size-4 accent-brand-600 dark:accent-brand-300"
                />
                <span className="min-w-0 flex-1">
                  <span className="font-medium">{r.title}</span>
                  {r.artist && <span className="ml-2 text-sm text-zinc-500">{r.artist}</span>}
                </span>
                {r.dupe ? (
                  <Badge>already in library</Badge>
                ) : (
                  <div className="w-28 shrink-0">
                    <select
                      aria-label={`Language for ${r.title}`}
                      value={r.language}
                      onChange={(e) => setLangOverride((o) => ({ ...o, [r.i]: e.target.value as Language }))}
                      className={cx(inputClass, 'h-8 px-2 py-0 text-xs')}
                    >
                      {LANGUAGES.map((l) => (
                        <option key={l}>{l}</option>
                      ))}
                    </select>
                  </div>
                )}
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap items-end gap-3">
            <div className="w-56">
              <Field label="Also add them to a playlist (optional)">
                <select className={inputClass} value={playlist} onChange={(e) => setPlaylist(e.target.value)}>
                  <option value="">No playlist</option>
                  {playlists.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                  <option value={NEW_PLAYLIST}>New playlist…</option>
                </select>
              </Field>
            </div>
            {playlist === NEW_PLAYLIST && (
              <div className="w-56">
                <Field label="New playlist name">
                  <input className={inputClass} value={newPlaylist} onChange={(e) => setNewPlaylist(e.target.value)} placeholder="To learn" />
                </Field>
              </div>
            )}
          </div>

          <div>
            <Button variant="primary" size="lg" disabled={!chosen.length || busy} onClick={() => void add()} className="w-full sm:w-auto">
              <ListPlus className="size-5" /> Add {chosen.length} song{chosen.length === 1 ? '' : 's'}
            </Button>
            <p className="mt-2 text-sm text-zinc-500">They're added with no lyrics yet. Open any of them later to paste lyrics or find them with AI.</p>
          </div>
        </>
      )}
    </div>
  );
}
