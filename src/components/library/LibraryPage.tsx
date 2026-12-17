import { useEffect, useMemo, useRef, useState } from 'react';
import { Archive, CheckSquare, LayoutGrid, List, Pencil, SlidersHorizontal, Sparkles, Plus, Search, Settings, Square, Tag, Trash2, Wand2, X } from 'lucide-react';
import { useFilters } from '../../context/FiltersContext';
import { useAliasIndex, useAllSongs, usePlaylists, useSongs } from '../../hooks/useLibrary';
import { filterSongs } from '../../utils/search';
import { storage } from '../../services/storageAdapter';
import { LANGUAGES, type Song } from '../../types/song';
import { normaliseProgression } from '../../utils/progressions';
import { PROGRESS_PARTS, levelLabel } from '../../utils/progress';
import { MAX_ENTRY_POINTS, hasTooManyEntryPoints, suggestedEntryPoints } from '../../utils/entryPoints';
import { getSongAssistant } from '../../services/aiSongAssistant';
import { COST_PER_SONG_USD, TEMPO_COST_SHARE, fillPlan, startBulkFill, useBulkFill } from '../../services/bulkFill';
import { useToast } from '../ui/Toast';
import { Badge, Button, EmptyState, cx, inputClass } from '../ui/primitives';
import { SongRow } from './SongRow';
import { Dashboard, greeting } from './Dashboard';
import { SongCard } from './SongCard';
import { FiltersDialog } from './FiltersDialog';
import { cleanTitle } from '../../utils/titleList';
import { SORT_OPTIONS, sortSongs, type SortMode } from '../../utils/sort';
import { useLocalSetting } from '../../hooks/useLocalSetting';
import { useDragSelect } from '../../hooks/useDragSelect';
import { DEFAULT_ROMANIZATION, defaultScript } from '../../utils/languages';
import { canonicalKey, listArtists } from '../../utils/artists';

export function LibraryPage() {
  const songs = useSongs();
  const allSongs = useAllSongs();
  const archivedSongs = (allSongs ?? []).filter((s) => s.archivedAt).length;
  // Titles (or artists) wrapped in 《》, 「」 or quotes, usually from a pasted list.
  const untidy = useMemo(() => (allSongs ?? []).filter((s) => cleanTitle(s.title) !== s.title || cleanTitle(s.artist) !== s.artist), [allSongs]);
  const crowded = useMemo(() => (allSongs ?? []).filter(hasTooManyEntryPoints), [allSongs]);
  const trimEntries = async () => {
    const after = crowded.map((s) => ({ song: s, entryPoints: suggestedEntryPoints(s) }));
    const stillOver = after.filter((a) => a.entryPoints.length > MAX_ENTRY_POINTS).length;
    const lines = [
      `Trim ${crowded.length} song(s) to their suggested entry points?`,
      '',
      'Each song keeps the first line of each section, with repeated sections counted once. Any you picked by hand in those songs are replaced.',
      stillOver ? `\n${stillOver} will still have more than ${MAX_ENTRY_POINTS} (lots of different sections) and stay flagged for you to check.` : '',
    ];
    if (!confirm(lines.join('\n'))) return;
    await storage.saveSongs(after.filter((a) => a.song.id !== fill.currentId).map((a) => ({ ...a.song, entryPoints: a.entryPoints })));
    toast(`Trimmed entry points in ${crowded.length} song${crowded.length === 1 ? '' : 's'}`);
  };
  const tidyTitles = async () => {
    const examples = untidy.slice(0, 3).map((s) => `${s.title} → ${cleanTitle(s.title)}`);
    if (!confirm(`Remove the brackets or quotes around ${untidy.length} song title(s)?\n\n${examples.join('\n')}${untidy.length > 3 ? '\n…' : ''}`)) return;
    // Leave the song AI is filling right now; it would otherwise see the edit and skip its save.
    await storage.saveSongs(untidy.filter((s) => s.id !== fill.currentId).map((s) => ({ ...s, title: cleanTitle(s.title), artist: cleanTitle(s.artist) })));
    toast(`Tidied ${untidy.length} title${untidy.length === 1 ? '' : 's'}`);
  };
  const playlists = usePlaylists() ?? [];
  const { filters, setFilters, reset, activeCount } = useFilters();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [view, setView] = useLocalSetting<'tiles' | 'list'>('library.view', 'tiles');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkTag, setBulkTag] = useState('');
  const [selectMode, setSelectMode] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const fill = useBulkFill();
  const aiOn = getSongAssistant().capabilities.has('lookup');
  const fillWithAi = () => {
    const todo = chosen.filter((s) => fillPlan(s) !== 'none');
    if (!todo.length) return toast('Those songs already have lyrics, romanisation and tempo.');
    const plans = todo.map(fillPlan);
    const lookups = plans.filter((p) => p === 'lookup').length;
    const romanOnly = plans.filter((p) => p === 'romanise').length;
    const tempoOnly = plans.filter((p) => p === 'tempo').length;
    // Songs that get lyrics or romanisation but no tempo from the lookup need one extra tempo search.
    const extraTempo = todo.filter((s) => fillPlan(s) === 'romanise' && !s.bpm).length;
    const [lo, hi] = COST_PER_SONG_USD;
    // Romanisation alone is roughly a third of a full lookup.
    const est = (per: number) => (lookups * per + romanOnly * per * 0.3 + (tempoOnly + extraTempo) * per * TEMPO_COST_SHARE).toFixed(2);
    const lines = [
      `Fill ${todo.length} song(s) with AI?`,
      '',
      [lookups && `${lookups} need lyrics and chords found`, romanOnly && `${romanOnly} need romanisation`, tempoOnly && `${tempoOnly} only need a tempo (bpm)`].filter(Boolean).join('; ') + '.',
      'Songs without a bpm also get one looked up. AI tempos can be off, so check them while you play.',
      chosen.length > todo.length ? `${chosen.length - todo.length} already complete will be skipped.` : '',
      '',
      `Estimated Gemini cost: about US$${est(lo)} to ${est(hi)} (rough estimate).`,
      'Results are saved straight away and marked "AI: check me".',
      fill.running ? 'AI is already working, so these join the end of the queue.' : '',
    ];
    if (!confirm(lines.filter((l, i) => l || i === 1 || i === 5).join('\n'))) return;
    void startBulkFill(todo);
    setSelected(new Set());
    setSelectMode(false);
  };

  const aliases = useAliasIndex();
  const [sort, setSort] = useLocalSetting<SortMode>('library.sort', 'title');
  const results = useMemo(() => (songs ? sortSongs(filterSongs(songs, filters, aliases), sort) : []), [songs, filters, sort, aliases]);
  const allTags = useMemo(() => [...new Set((songs ?? []).flatMap((s) => s.tags))].sort(), [songs]);
  const artists = useMemo(() => listArtists(songs ?? [], aliases), [songs, aliases]);
  const artistName = artists.find((a) => a.key === canonicalKey(filters.artist, aliases, true))?.name ?? filters.artist;
  const languagesInUse = useMemo(() => LANGUAGES.filter((l) => songs?.some((s) => s.language === l)), [songs]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
      if (e.key === '/' && !typing) {
        e.preventDefault();
        searchRef.current?.focus();
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'a' && !typing) {
        e.preventDefault();
        setSelected(new Set(results.map((s) => s.id)));
      }
      if (e.key === 'Escape' && !typing) setSelected(new Set());
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [results]);

  // Drag across songs with the mouse to tick them; songs already ticked stay ticked.
  const dragBase = useRef<Set<string>>(new Set());
  const drag = useDragSelect({
    onStart: () => (dragBase.current = selected),
    onChange: (ids) => setSelected(new Set([...dragBase.current, ...ids])),
  });

  const chosen = (songs ?? []).filter((s) => selected.has(s.id));
  const toggle = (id: string) =>
    setSelected((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const bulk = async (fn: (s: Song) => Song, msg: string) => {
    await storage.saveSongs(chosen.map(fn));
    toast(msg);
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pt-4 pb-28 lg:px-8 lg:pt-8 lg:pb-12">
      <header className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-3 lg:mb-7">
        <div className="min-w-0 flex-1">
          <p className="text-[0.9375rem] font-semibold text-zinc-500">{greeting(new Date())}</p>
          <h1 className="mt-0.5 text-3xl font-extrabold tracking-tight lg:text-[2.5rem] lg:leading-tight">Ready to play?</h1>
        </div>
        <div className="relative order-last w-full lg:order-none lg:w-[22rem]">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-zinc-500" aria-hidden />
          <input
            ref={searchRef}
            type="search"
            inputMode="search"
            aria-label="Search songs"
            placeholder={songs?.length ? `Search ${songs.length} songs, lyrics, pinyin` : 'Search songs, lyrics, pinyin'}
            value={filters.query}
            onChange={(e) => setFilters({ query: e.target.value })}
            className="well h-12 w-full rounded-full pr-10 pl-11 text-base text-zinc-900 placeholder:text-zinc-500 focus-visible:outline-offset-2 dark:text-zinc-100 dark:placeholder:text-zinc-400"
          />
          <kbd className="absolute top-1/2 right-4 hidden -translate-y-1/2 rounded border border-zinc-300 px-1.5 text-xs text-zinc-500 lg:block dark:border-zinc-700">/</kbd>
        </div>
        <div className="flex items-center gap-1 sm:gap-2">
          <a href="#/settings" aria-label="Backup & settings" className="rounded-full p-2.5 hover:bg-zinc-900/5 lg:hidden dark:hover:bg-white/10">
            <Settings className="size-5" />
          </a>
          <a
            href="#/new"
            aria-label="New song"
            className="inline-flex h-12 items-center gap-2 rounded-full bg-brand-600 px-4 text-[0.9375rem] font-bold whitespace-nowrap text-white shadow-[0_10px_20px_-10px_oklch(40%_0.14_288/0.7)] sm:px-5 dark:bg-brand-300 dark:text-brand-950 dark:shadow-none"
          >
            <Plus className="size-5" /> <span className="hidden sm:inline">New song</span>
          </a>
        </div>
      </header>

      {songs && songs.length > 0 && <Dashboard songs={songs} />}

      {crowded.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-2xl bg-amber-50 px-4 py-2.5 text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
          <span className="min-w-0 flex-1 basis-60">
            {crowded.length} song{crowded.length === 1 ? ' has' : 's have'} more than {MAX_ENTRY_POINTS} entry points. Trim them to each section's first line, or check them one by one (look for the amber “entry points” tag).
          </span>
          <Button size="sm" onClick={() => void trimEntries()}>
            Trim to suggested
          </Button>
        </div>
      )}
      {untidy.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-2xl bg-zinc-100 px-4 py-2.5 text-sm dark:bg-white/5">
          <span className="min-w-0 flex-1 basis-60">
            {untidy.length} song title{untidy.length === 1 ? ' has' : 's have'} brackets or quotes around {untidy.length === 1 ? 'it' : 'them'}, like {untidy[0]!.title}.
          </span>
          <Button size="sm" onClick={() => void tidyTitles()}>
            <Wand2 className="size-4" /> Tidy titles
          </Button>
        </div>
      )}

      <div data-drag-zone-top className="mt-2 mb-4 flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="min-w-0">
          <h2 className="text-xl font-extrabold whitespace-nowrap lg:text-[1.375rem]">Your songs</h2>
          <p className="text-[0.8125rem] text-zinc-500">
            {songs ? (results.length === songs.length ? `${songs.length} song${songs.length === 1 ? '' : 's'}` : `${results.length} of ${songs.length}`) : ''} · {SORT_OPTIONS.find((o) => o.value === sort)?.label}
          </p>
        </div>
        <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              if (selectMode) setSelected(new Set());
              setSelectMode((m) => !m);
            }}
            className="h-10 rounded-full px-3 text-sm font-semibold whitespace-nowrap hover:bg-zinc-900/5 lg:hidden dark:hover:bg-white/10"
          >
            {selectMode ? 'Done' : 'Select'}
          </button>
          <div className="press flex h-10 items-center rounded-full p-1" role="group" aria-label="View">
            {(
              [
                ['tiles', LayoutGrid, 'Tiles'],
                ['list', List, 'List'],
              ] as const
            ).map(([v, Icon, label]) => (
              <button
                key={v}
                type="button"
                aria-pressed={view === v}
                aria-label={`${label} view`}
                title={`${label} view`}
                onClick={() => setView(v)}
                className={cx(
                  'flex h-8 w-9 items-center justify-center rounded-full transition-colors',
                  view === v ? 'bg-brand-600 text-white dark:bg-brand-300 dark:text-brand-950' : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white',
                )}
              >
                <Icon className="size-4" />
              </button>
            ))}
          </div>
          <button type="button" onClick={() => setFiltersOpen(true)} className="press inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-bold whitespace-nowrap">
            <SlidersHorizontal className="size-4" aria-hidden />
            Filters{activeCount > 0 && <span className="rounded-full bg-brand-600 px-1.5 text-xs leading-5 text-white tabular-nums dark:bg-brand-300 dark:text-brand-950">{activeCount}</span>}
          </button>
        </div>
      </div>
      <FiltersDialog
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        shown={results.length}
        languages={languagesInUse}
        tags={allTags}
        artists={artists}
        aliases={aliases}
        sort={sort}
        setSort={setSort}
      />

      {activeCount > 0 && (
        <div className="mb-3 flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
          Filtering by{' '}
          {[
            ...filters.languages,
            filters.progression && `progression ${normaliseProgression(filters.progression)}`,
            filters.tag && `#${filters.tag}`,
            filters.artist && artistName,
            ...PROGRESS_PARTS.map((p) =>
              filters.progress[p.key] === 'unset' ? `${p.label} not rated` : filters.progress[p.key] && `${p.label} ${levelLabel(p.key, filters.progress[p.key])?.toLowerCase()}`,
            ),
          ]
            .filter(Boolean)
            .join(', ')}
          <button type="button" onClick={reset} className="inline-flex items-center gap-1 underline">
            <X className="size-3" /> clear
          </button>
        </div>
      )}

      {/* Bulk-edit bar (phones reach it through Select) */}
      {selected.size > 0 && (
        <div data-no-drag className="sticky top-2 z-20 mb-3 flex flex-wrap items-center gap-2 rounded-2xl border border-zinc-200 bg-white p-2 shadow-sm dark:border-zinc-700 dark:bg-zinc-900">
          <Badge>{selected.size} selected</Badge>
          <Button
            size="sm"
            variant="ghost"
            className="whitespace-nowrap"
            onClick={() => {
              setSelected(new Set());
              setSelectMode(false);
            }}
          >
            <X className="size-4" /> Deselect all
          </Button>
          <form
            className="flex items-center gap-1"
            onSubmit={(e) => {
              e.preventDefault();
              const t = bulkTag.trim().toLowerCase();
              if (!t) return;
              void bulk((s) => ({ ...s, tags: [...new Set([...s.tags, t])] }), `Tagged ${chosen.length} song(s) #${t}`);
              setBulkTag('');
            }}
          >
            <Tag className="size-4 text-zinc-500" aria-hidden />
            <input className={cx(inputClass, 'h-8 w-32')} placeholder="tag" value={bulkTag} onChange={(e) => setBulkTag(e.target.value)} aria-label="Tag to add or remove" />
            <Button size="sm" type="submit">Add</Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                const t = bulkTag.trim().toLowerCase();
                if (t) void bulk((s) => ({ ...s, tags: s.tags.filter((x) => x !== t) }), `Removed #${t}`);
              }}
            >
              Remove
            </Button>
          </form>
          <div className="grid w-full grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))] gap-2 lg:contents">
            {PROGRESS_PARTS.map((part) => (
              <select
                key={part.key}
                className={cx(inputClass, 'h-8 py-0 text-sm lg:w-auto')}
                value=""
                aria-label={`Set ${part.label} for selected`}
                onChange={async (e) => {
                  const v = e.target.value;
                  if (!v) return;
                  await storage.setSongsProgress([...selected], {
                    [part.key]: v === 'clear' ? undefined : v,
                  });
                  toast(v === 'clear' ? `Cleared ${part.label} on ${selected.size} song(s)` : `${part.label}: ${levelLabel(part.key, v)} on ${selected.size} song(s)`);
                }}
              >
                <option value="">Set {part.label.toLowerCase()}…</option>
                {part.levels.map((l) => (
                  <option key={l.value} value={l.value}>
                    {l.label}
                  </option>
                ))}
                <option value="clear">Clear</option>
              </select>
            ))}
            <select
              className={cx(inputClass, 'h-8 py-0 text-sm lg:w-auto')}
              value=""
              aria-label="Set language for selected"
              onChange={(e) => {
                const language = e.target.value as Song['language'];
                if (!language) return;
                // Same as picking it in the editor: the language's usual romanisation and script come with it.
                void bulk(
                  (s) => ({
                    ...s,
                    language,
                    romanizationSystem: s.language === language ? s.romanizationSystem : DEFAULT_ROMANIZATION[language],
                    script: defaultScript(language, s.script),
                    // A section marked with the song's new language no longer needs its own marker.
                    sections: s.sections.map(({ language: own, ...sec }) => (own && own !== language ? { ...sec, language: own } : sec)),
                  }),
                  `Language set to ${language} on ${selected.size} song(s)`,
                );
              }}
            >
              <option value="">Set language…</option>
              {LANGUAGES.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
            <select
              className={cx(inputClass, 'h-8 py-0 text-sm lg:w-auto')}
              value=""
              aria-label="Add selected to playlist"
              onChange={async (e) => {
                if (!e.target.value) return;
                await storage.addToPlaylist(e.target.value, [...selected]);
                toast('Added to playlist');
              }}
            >
              <option value="">Add to playlist…</option>
              {playlists.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <span className="hidden lg:contents">
          <Button
            size="sm"
            variant="ghost"
            title="Re-index every section and phrase start for Game Mode"
            onClick={() => void bulk((s) => ({ ...s, entryPoints: suggestedEntryPoints(s) }), 'Entry points reset to the suggested ones')}
          >
            <Wand2 className="size-4" /> Rebuild entry points
          </Button>
          </span>
          {aiOn && (
            <Button size="sm" variant="ghost" title="Find lyrics, chords and romanisation for the selected songs" onClick={fillWithAi}>
              <Sparkles className="size-4" /> {fill.running ? 'Add to AI queue' : 'Fill with AI'}
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            title="Hide from Library and Game Mode without deleting"
            onClick={async () => {
              await storage.setSongsArchived([...selected], true);
              toast(`Archived ${selected.size} song(s). Find them under Archive.`);
              setSelected(new Set());
            }}
          >
            <Archive className="size-4" /> Archive
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="text-red-600"
            onClick={async () => {
              if (!confirm(`Delete ${selected.size} song(s)? Export a backup first if unsure.`)) return;
              for (const id of selected) await storage.deleteSong(id);
              setSelected(new Set());
              toast('Deleted');
            }}
          >
            <Trash2 className="size-4" /> Delete
          </Button>
        </div>
      )}

      {!songs ? (
        <p className="text-zinc-500">Loading…</p>
      ) : results.length === 0 ? (
        <EmptyState title={songs.length ? 'No songs match' : 'Your library is empty'}>
          {songs.length ? (
            'Try fewer filters or a different spelling.'
          ) : (
            <a href="#/new" className="underline">
              Add your first song
            </a>
          )}
        </EmptyState>
      ) : (
        <div ref={drag.ref}>
        {view === 'tiles' ? (
          // As many columns as fit at 16rem or more each, never more than 3, so it tracks both window width and text size.
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,max(16rem,calc((100%_-_2rem)/3))),1fr))] gap-4">
            {results.map((s) => (
              <li key={s.id} data-select-id={s.id} className="group relative flex">
                <SongCard song={s} highlightProgression={filters.progression} />
                <button
                  type="button"
                  aria-label={selected.has(s.id) ? `Deselect ${s.title}` : `Select ${s.title}`}
                  aria-pressed={selected.has(s.id)}
                  data-drag-handle
                  onClick={() => toggle(s.id)}
                  className={cx(
                    'absolute top-1.5 left-1.5 rounded-lg bg-white/85 p-1 text-zinc-600 shadow-sm transition-opacity hover:text-zinc-900 dark:bg-zinc-900/80 dark:text-zinc-300 dark:hover:text-white',
                    selectMode || selected.size > 0 ? 'opacity-100' : 'hidden lg:block lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100',
                  )}
                >
                  {selected.has(s.id) ? <CheckSquare className="size-5 text-brand-700 dark:text-brand-300" /> : <Square className="size-5" />}
                </button>
                {/* Desktop only: shows on hover or keyboard focus. Phones edit from the song page. */}
                <a
                  href={`#/edit/${encodeURIComponent(s.id)}`}
                  aria-label={`Edit ${s.title}`}
                  title="Edit song"
                  className="absolute top-1.5 right-1.5 hidden rounded-lg bg-white/85 p-1.5 text-zinc-600 shadow-sm transition-opacity hover:text-zinc-900 lg:block lg:opacity-0 lg:group-focus-within:opacity-100 lg:group-hover:opacity-100 dark:bg-zinc-900/80 dark:text-zinc-300 dark:hover:text-white"
                >
                  <Pencil className="size-4" />
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <ul className="emboss flex flex-col divide-y divide-zinc-200 rounded-[1.75rem] px-2 sm:px-3 dark:divide-white/8">
            {results.map((s) => (
              <li key={s.id} data-select-id={s.id} className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label={selected.has(s.id) ? `Deselect ${s.title}` : `Select ${s.title}`}
                  aria-pressed={selected.has(s.id)}
                  data-drag-handle
                  onClick={() => toggle(s.id)}
                  className={cx(selectMode ? 'block' : 'hidden', 'p-2 text-zinc-400 hover:text-zinc-900 lg:block dark:hover:text-zinc-100')}
                >
                  {selected.has(s.id) ? <CheckSquare className="size-5 text-brand-700 dark:text-brand-300" /> : <Square className="size-5" />}
                </button>
                <SongRow song={s} highlightProgression={filters.progression} />
              </li>
            ))}
          </ul>
        )}
        {drag.box && <div aria-hidden className="pointer-events-none fixed z-40 rounded-md border border-brand-500 bg-brand-500/15 dark:border-brand-300 dark:bg-brand-300/15" style={drag.box} />}
        </div>
      )}
      {archivedSongs > 0 && (
        <p className="mt-6 text-center text-sm text-zinc-500">
          <a href="#/archive" className="inline-flex items-center gap-1.5 underline">
            <Archive className="size-4" aria-hidden /> {archivedSongs} archived song{archivedSongs > 1 ? 's' : ''}, view archive
          </a>
        </p>
      )}
      <p className="mt-6 hidden text-xs text-zinc-500 lg:block">
        Shortcuts: <kbd>/</kbd> search · drag across songs to select · <kbd>Ctrl/⌘ A</kbd> select all · <kbd>Esc</kbd> clear selection
      </p>
    </div>
  );
}
