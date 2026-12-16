import { useMemo, useState } from 'react';
import { Archive, Gamepad2, Layers, Library, ListMusic, Music2, Plus, Settings, SlidersHorizontal, X } from 'lucide-react';
import type { Route } from '../../hooks/useRoute';
import { navigate } from '../../hooks/useRoute';
import { useAllPlaylists, useAllSongs, usePlaylists, useSongs } from '../../hooks/useLibrary';
import { useFilters } from '../../context/FiltersContext';
import { useLocalSetting } from '../../hooks/useLocalSetting';
import { storage } from '../../services/storageAdapter';
import { LANGUAGES } from '../../types/song';
import { PRESET_PROGRESSIONS, normaliseProgression } from '../../utils/progressions';
import { Chip, cx, inputClass } from '../ui/primitives';

export function Sidebar({ route }: { route: Route }) {
  const songs = useSongs() ?? [];
  const playlists = usePlaylists() ?? [];
  const archivedCount = (useAllSongs() ?? []).filter((s) => s.archivedAt).length + (useAllPlaylists() ?? []).filter((p) => p.archivedAt).length;
  const { filters, setFilters, toggleLanguage, reset, activeCount } = useFilters();
  const [lastSong] = useLocalSetting<string | null>('lastSong', null);
  const [newList, setNewList] = useState<string | null>(null);
  const [customProg, setCustomProg] = useState('');

  const langCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of songs) m.set(s.language, (m.get(s.language) ?? 0) + 1);
    return m;
  }, [songs]);

  const nav = [
    { label: 'Library', icon: Library, href: '#/', active: route.name === 'library' || route.name === 'artist' },
    { label: 'Play', icon: Music2, href: lastSong ? `#/song/${encodeURIComponent(lastSong)}` : '#/', active: route.name === 'song' },
    { label: 'Game Mode', icon: Gamepad2, href: '#/game/chain', active: route.name === 'game' },
    { label: 'Medleys', icon: Layers, href: '#/medleys', active: route.name === 'medleys' || route.name === 'medley' || route.name === 'medleyEdit' },
    { label: 'Backup & settings', icon: Settings, href: '#/settings', active: route.name === 'settings' },
    ...(archivedCount ? [{ label: `Archive (${archivedCount})`, icon: Archive, href: '#/archive', active: route.name === 'archive' }] : []),
  ];

  const createList = async () => {
    if (!newList?.trim()) return setNewList(null);
    const p = await storage.createPlaylist(newList);
    setNewList(null);
    navigate({ name: 'playlist', id: p.id });
  };

  const applyFilter = () => {
    if (route.name !== 'library') navigate({ name: 'library' });
  };

  return (
    <aside className="sticky top-0 hidden h-svh w-72 shrink-0 flex-col overflow-y-auto border-r border-zinc-200 bg-zinc-50 px-4 py-5 lg:flex dark:border-zinc-800 dark:bg-zinc-900/40">
      <a href="#/" className="mb-6 flex items-center gap-2 px-2 text-lg font-semibold tracking-tight">
        <img src="/favicon.svg" alt="" className="size-7" /> Fretbook
      </a>

      <nav aria-label="Main" className="flex flex-col gap-0.5">
        {nav.map(({ label, icon: Icon, href, active }) => (
          <a
            key={label}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={cx(
              'flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium',
              active ? 'bg-brand-600 text-white dark:bg-brand-300 dark:text-brand-950' : 'text-zinc-700 hover:bg-zinc-200/60 dark:text-zinc-300 dark:hover:bg-zinc-800',
            )}
          >
            <Icon className="size-4" aria-hidden /> {label}
          </a>
        ))}
        <a href="#/new" className="mt-2 flex h-10 items-center gap-3 rounded-xl border border-dashed border-zinc-300 px-3 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800">
          <Plus className="size-4" aria-hidden /> Add a song
        </a>
      </nav>

      <section className="mt-7">
        <div className="mb-2 flex items-center justify-between px-2">
          <h2 className="text-xs font-semibold tracking-wider text-zinc-500 uppercase">Playlists & setlists</h2>
          <button type="button" aria-label="New playlist" className="rounded-md p-1 hover:bg-zinc-200 dark:hover:bg-zinc-800" onClick={() => setNewList('')}>
            <Plus className="size-4" />
          </button>
        </div>
        {newList !== null && (
          <input
            autoFocus
            className={cx(inputClass, 'mb-2 h-9')}
            placeholder="Setlist name, then Enter"
            value={newList}
            onChange={(e) => setNewList(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void createList();
              if (e.key === 'Escape') setNewList(null);
            }}
            onBlur={() => void createList()}
          />
        )}
        <ul className="flex flex-col gap-0.5">
          {playlists.map((p) => (
            <li key={p.id}>
              <a
                href={`#/playlist/${encodeURIComponent(p.id)}`}
                className={cx(
                  'flex h-9 items-center gap-3 rounded-xl px-3 text-sm',
                  route.name === 'playlist' && route.id === p.id ? 'bg-zinc-200 font-medium dark:bg-zinc-800' : 'hover:bg-zinc-200/60 dark:hover:bg-zinc-800',
                )}
              >
                <ListMusic className="size-4 text-zinc-500" aria-hidden />
                <span className="flex-1 truncate">{p.name}</span>
                <span className="text-xs text-zinc-500">{p.songIds.length}</span>
              </a>
            </li>
          ))}
          {!playlists.length && <li className="px-3 text-sm text-zinc-500">No playlists yet.</li>}
        </ul>
      </section>

      <section className="mt-7">
        <div className="mb-2 flex items-center justify-between px-2">
          <h2 className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-zinc-500 uppercase">
            <SlidersHorizontal className="size-3.5" aria-hidden /> Language
          </h2>
          {activeCount > 0 && (
            <button type="button" onClick={reset} className="flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100">
              <X className="size-3" /> Clear filters
            </button>
          )}
        </div>
        <ul className="flex flex-col">
          {LANGUAGES.filter((l) => langCounts.has(l) || filters.languages.includes(l)).map((l) => (
            <li key={l}>
              <label className="flex h-8 cursor-pointer items-center gap-3 rounded-lg px-3 text-sm hover:bg-zinc-200/60 dark:hover:bg-zinc-800">
                <input
                  type="checkbox"
                  className="size-4 accent-brand-600 dark:accent-brand-300"
                  checked={filters.languages.includes(l)}
                  onChange={() => {
                    toggleLanguage(l);
                    applyFilter();
                  }}
                />
                <span className="flex-1">{l}</span>
                <span className="text-xs text-zinc-500">{langCounts.get(l) ?? 0}</span>
              </label>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-7">
        <h2 className="mb-2 px-2 text-xs font-semibold tracking-wider text-zinc-500 uppercase">Progression</h2>
        <div className="flex flex-wrap gap-1.5 px-1">
          {PRESET_PROGRESSIONS.map((p) => (
            <Chip
              key={p.value}
              title={p.hint}
              active={normaliseProgression(filters.progression) === p.value}
              onClick={() => {
                setFilters({ progression: normaliseProgression(filters.progression) === p.value ? '' : p.value });
                applyFilter();
              }}
            >
              {p.label}
            </Chip>
          ))}
        </div>
        <form
          className="mt-2 px-1"
          onSubmit={(e) => {
            e.preventDefault();
            setFilters({ progression: customProg });
            applyFilter();
          }}
        >
          <input className={cx(inputClass, 'h-9')} placeholder="Custom, e.g. 2-5-1 or vi IV I V" value={customProg} onChange={(e) => setCustomProg(e.target.value)} />
        </form>
        <label className="mt-2 flex items-center gap-2 px-2 text-xs text-zinc-600 dark:text-zinc-400">
          <input
            type="checkbox"
            className="accent-brand-600 dark:accent-brand-300"
            checked={filters.includeRotations}
            onChange={(e) => setFilters({ includeRotations: e.target.checked })}
          />
          Match rotations (1-5-6-4 also finds 6-4-1-5)
        </label>
      </section>
    </aside>
  );
}
