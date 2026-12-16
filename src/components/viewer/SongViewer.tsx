import { splitArtists } from '../../utils/artists';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Archive, ArchiveRestore, Check, ChevronLeft, ChevronRight, Pencil, Sparkles } from 'lucide-react';
import { usePlaylist, useSong, useSongs } from '../../hooks/useLibrary';
import { useLocalSetting } from '../../hooks/useLocalSetting';
import { useConverter } from '../../hooks/useConverters';
import { useWakeLock } from '../../hooks/useWakeLock';
import { useAutoScroll } from '../../hooks/useAutoScroll';
import { usePracticeTimer } from '../../hooks/usePracticeTimer';
import { navigate } from '../../hooks/useRoute';
import { storage } from '../../services/storageAdapter';
import { AI_CHECK_TAG, isQueued, markChecked, startBulkFill, useBulkFill } from '../../services/bulkFill';
import { getSongAssistant } from '../../services/aiSongAssistant';
import { performanceShift } from '../../utils/chords';
import { getConverter, type ScriptMode } from '../../utils/chinese';
import { CHINESE_LANGUAGES } from '../../utils/songSource';
import { Badge, EmptyState } from '../ui/primitives';
import { useToast } from '../ui/Toast';
import { LyricsView, type ColumnMode, type RomanMode } from './LyricsView';
import { PerformanceBar, ROMAN_OPTIONS, Segmented } from './PerformanceBar';
import { PlaylistPicker } from './PlaylistPicker';
import { ProgressPicker } from './ProgressPicker';

interface Props {
  id: string;
  section?: string;
  line?: number;
  playlist?: string;
}

export function SongViewer({ id, section, line, playlist: playlistId }: Props) {
  const song = useSong(id);
  const toast = useToast();
  const playlist = usePlaylist(playlistId);
  const activeSongs = useSongs();
  const [, setLastSong] = useLocalSetting<string | null>('lastSong', null);
  const [scriptMode, setScriptMode] = useLocalSetting<ScriptMode>('scriptMode', 'original');
  const [romanMode, setRomanMode] = useLocalSetting<RomanMode>('romanMode', 'all');
  const [fontSize, setFontSize] = useLocalSetting<number>('fontSize', 24);
  const [columns, setColumns] = useLocalSetting<ColumnMode>('lyricsColumns', '1');
  const [speed, setSpeed] = useLocalSetting<number>('scrollSpeed', 30);
  const [scrolling, setScrolling] = useState(false);
  const [revealed, setRevealed] = useState<Set<string>>(new Set());
  const [perf, setPerf] = useState<{ songId: string; transpose: number; capo: number } | null>(null);
  const [highlight, setHighlight] = useState<{ sectionId: string; line: number } | null>(null);
  const saveTimer = useRef<number | undefined>(undefined);

  useConverter(scriptMode);
  useWakeLock(Boolean(song));
  useAutoScroll(scrolling, speed, () => setScrolling(false));
  usePracticeTimer(useMemo(() => (song ? [song.id] : []), [song?.id]));

  useEffect(() => setLastSong(id), [id, setLastSong]);

  // Load remembered transpose/capo for this song.
  useEffect(() => {
    if (!song) return;
    let alive = true;
    void storage.getPrefs(song.id).then((p) => {
      if (alive) setPerf({ songId: song.id, transpose: p?.transpose ?? 0, capo: p?.capo ?? song.capo });
    });
    setRevealed(new Set());
    setScrolling(false);
    return () => {
      alive = false;
    };
  }, [song?.id]);

  const updatePerf = useCallback(
    (patch: Partial<{ transpose: number; capo: number }>) => {
      setPerf((prev) => {
        if (!prev) return prev;
        const next = { ...prev, ...patch };
        window.clearTimeout(saveTimer.current);
        saveTimer.current = window.setTimeout(() => void storage.savePrefs({ songId: next.songId, transpose: next.transpose, capo: next.capo }), 400);
        return next;
      });
    },
    [],
  );

  // Jump to a section/line (from Game Mode cards).
  useEffect(() => {
    if (!song || !section) return;
    const el = document.getElementById(line !== undefined ? `line-${section}-${line}` : `sec-${section}`) ?? document.getElementById(`sec-${section}`);
    if (!el) return;
    requestAnimationFrame(() => el.scrollIntoView({ block: 'center', behavior: 'smooth' }));
    if (line !== undefined) {
      setHighlight({ sectionId: section, line });
      const t = window.setTimeout(() => setHighlight(null), 2500);
      return () => window.clearTimeout(t);
    }
  }, [song, section, line]);

  const onReveal = useCallback(
    (key: string) =>
      setRevealed((prev) => {
        const n = new Set(prev);
        if (n.has(key)) n.delete(key);
        else n.add(key);
        return n;
      }),
    [],
  );

  const fill = useBulkFill();

  const setlistNav = useMemo(() => {
    if (!playlist || !activeSongs) return null;
    // Archived songs are skipped in a set (the current one stays, if it was opened directly).
    const active = new Set(activeSongs.map((s) => s.id));
    const ids = playlist.songIds.filter((s) => active.has(s) || s === id);
    const idx = ids.indexOf(id);
    if (idx < 0) return null;
    return { idx, total: ids.length, prev: ids[idx - 1], next: ids[idx + 1] };
  }, [playlist, activeSongs, id]);

  if (song === undefined) return <p className="p-8 text-zinc-500">Loading…</p>;
  if (song === null)
    return (
      <div className="p-8">
        <EmptyState title="Song not found">
          <a href="#/" className="underline">Back to library</a>
        </EmptyState>
      </div>
    );

  const transpose = perf?.songId === song.id ? perf.transpose : 0;
  const capo = perf?.songId === song.id ? perf.capo : song.capo;
  const shift = performanceShift(song.originalKey, song.capo, transpose, capo);
  const isChinese = CHINESE_LANGUAGES.includes(song.language);
  const hasRoman = song.sections.some((s) => s.lines.some((l) => l.tokens.some((t) => t.romanized)));

  return (
    <article className={`mx-auto w-full ${columns === '1' ? 'max-w-4xl' : 'max-w-4xl lg:max-w-none'} px-4 pt-4 pb-56 lg:px-10 lg:pt-8 lg:pb-32`}>
      <header className="mb-6">
        {setlistNav && playlist && (
          <div className="mb-3 flex items-center gap-2 text-sm text-zinc-500">
            <a href={`#/playlist/${encodeURIComponent(playlist.id)}`} className="truncate underline-offset-2 hover:underline">
              {playlist.name}
            </a>
            <span>
              {setlistNav.idx + 1}/{setlistNav.total}
            </span>
            <div className="ml-auto flex gap-1">
              <button
                type="button"
                disabled={!setlistNav.prev}
                onClick={() => setlistNav.prev && navigate({ name: 'song', id: setlistNav.prev, playlist: playlist.id })}
                className="inline-flex h-9 items-center rounded-lg px-2 hover:bg-zinc-100 disabled:opacity-30 dark:hover:bg-zinc-800"
              >
                <ChevronLeft className="size-4" /> Prev
              </button>
              <button
                type="button"
                disabled={!setlistNav.next}
                onClick={() => setlistNav.next && navigate({ name: 'song', id: setlistNav.next, playlist: playlist.id })}
                className="inline-flex h-9 items-center rounded-lg px-2 hover:bg-zinc-100 disabled:opacity-30 dark:hover:bg-zinc-800"
              >
                Next <ChevronRight className="size-4" />
              </button>
            </div>
          </div>
        )}
        {song.archivedAt && (
          <div className="mb-3 flex items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            <span className="flex-1">This song is archived. It's hidden from your library and search.</span>
            <button type="button" onClick={() => void storage.setSongsArchived([song.id], false)} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-amber-400 px-2.5 font-medium dark:border-amber-700">
              <ArchiveRestore className="size-4" /> Restore
            </button>
          </div>
        )}
        {song.tags.includes(AI_CHECK_TAG) && (
          <div className="mb-3 flex flex-wrap items-center gap-3 rounded-xl border border-orange-300 bg-orange-50 px-3 py-2 text-sm text-orange-900 dark:border-orange-800 dark:bg-orange-950/40 dark:text-orange-200">
            <span className="flex-1">Filled in by AI. Play it along with a recording and fix anything that's off in the editor{song.notes ? ' (its sources are in Notes there)' : ''}.</span>
            <button
              type="button"
              onClick={() => void markChecked(song)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-orange-400 px-2.5 font-medium dark:border-orange-700"
            >
              <Check className="size-4" /> Mark as checked
            </button>
          </div>
        )}
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="text-3xl font-semibold tracking-tight lg:text-4xl">{song.title}</h1>
            <p className="mt-1 text-zinc-500">
              {splitArtists(song.artist).map((a, i) => (
                <span key={i}>
                  {i > 0 && ' / '}
                  <a
                    href={`#/artist/${encodeURIComponent(a)}`}
                    title={`More songs by ${a}`}
                    className="underline decoration-zinc-300 decoration-dotted underline-offset-4 hover:text-zinc-900 hover:decoration-solid dark:decoration-zinc-600 dark:hover:text-zinc-100"
                  >
                    {a}
                  </a>
                </span>
              ))}
            </p>
            {/* Both pickers float over the page when open, anchored to this row, so nothing below moves. */}
            <div className="relative mt-3 flex flex-wrap items-center gap-2">
              <ProgressPicker song={song} />
              {!song.archivedAt && <PlaylistPicker song={song} />}
            </div>
          </div>
          <a href={`#/edit/${encodeURIComponent(song.id)}`} aria-label="Edit song" className="rounded-xl p-2 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800">
            <Pencil className="size-5" />
          </a>
          {!song.archivedAt && (
            <button
              type="button"
              aria-label="Archive song"
              title="Archive: hide from Library and search without deleting"
              onClick={async () => {
                await storage.setSongsArchived([song.id], true);
                toast(`Archived “${song.title}”. Restore it from Archive.`);
              }}
              className="rounded-xl p-2 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              <Archive className="size-5" />
            </button>
          )}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <Badge>{song.language}</Badge>
          <span>
            Key <strong>{shift.soundingKey}</strong>
            {transpose !== 0 && <span className="text-zinc-500"> (orig. {song.originalKey})</span>}
          </span>
          <span className="text-zinc-500">·</span>
          <span>{capo ? `Capo ${capo}, play ${shift.playedShapeKey} shapes` : `No capo, ${shift.playedShapeKey} shapes`}</span>
          {song.bpm && <span className="text-zinc-500">· {song.bpm} bpm{song.timeSignature ? ` · ${song.timeSignature}` : ''}</span>}
        </div>
        {hasRoman ? (
          // Phones: keep this one in reach. Desktop has it in the performance bar.
          <div className="mt-2 flex items-center gap-2 lg:hidden">
            <span className="text-xs text-zinc-500">Romanisation</span>
            <Segmented label="Romanisation" value={romanMode} onChange={setRomanMode} options={ROMAN_OPTIONS} />
          </div>
        ) : (
          song.romanizationSystem !== 'none' && song.sections.length > 0 && (
            <p className="mt-2 text-sm text-zinc-500">
              No romanisation saved for this song yet.{' '}
              <a href={`#/edit/${encodeURIComponent(song.id)}`} className="underline">
                Add it on the edit page
              </a>{' '}
              (type it, or use “Romanise missing readings” if AI is on).
            </p>
          )
        )}
        {song.progressions.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {song.progressions.map((p) => (
              <a key={p} href={`#/game/progression`} className="rounded-md bg-zinc-100 px-1.5 py-0.5 font-mono text-xs text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                {p}
              </a>
            ))}
          </div>
        )}
        <nav aria-label="Sections" className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4">
          {song.sections.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => document.getElementById(`sec-${s.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
              className="h-8 shrink-0 rounded-full border border-zinc-300 px-3 text-sm dark:border-zinc-700"
            >
              {s.label}
            </button>
          ))}
        </nav>
      </header>

      {song.sections.length === 0 ? (
        <div className="mx-auto w-full max-w-3xl px-4 lg:px-8">
          <EmptyState title={fill.running && isQueued(song.id) ? 'AI is finding this song…' : 'No lyrics yet'}>
            {fill.running && isQueued(song.id) ? (
              <>It'll appear here when it's done. Feel free to work on other songs meanwhile.</>
            ) : (
              <>
                {getSongAssistant().capabilities.has('lookup') && (
                  <button
                    type="button"
                    onClick={() => startBulkFill([song])}
                    className="mb-3 inline-flex h-10 items-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-medium text-white dark:bg-brand-300 dark:text-brand-950"
                  >
                    <Sparkles className="size-4" /> Find lyrics &amp; chords in the background
                  </button>
                )}
                <span className="block">
                  Or{' '}
                  <a href={`#/edit/${encodeURIComponent(song.id)}`} className="underline">
                    open the editor
                  </a>{' '}
                  to paste them yourself.
                </span>
              </>
            )}
          </EmptyState>
        </div>
      ) : (
        <LyricsView
          song={song}
          shapeShift={shift.shapeShift}
          shapeKey={shift.playedShapeKey}
          scriptMode={isChinese ? scriptMode : 'original'}
          convert={isChinese ? getConverter(scriptMode) : null}
          romanMode={romanMode}
          fontSize={fontSize}
          revealed={revealed}
          onReveal={onReveal}
          columns={columns}
          highlight={highlight}
        />
      )}

      {song.notes && <p className="mt-10 border-t border-zinc-200 pt-4 text-sm text-zinc-500 dark:border-zinc-800">{song.notes}</p>}

      <PerformanceBar
        bpm={song.bpm}
        transpose={transpose}
        setTranspose={(n) => updatePerf({ transpose: Math.max(-11, Math.min(11, n)) })}
        capo={capo}
        setCapo={(n) => updatePerf({ capo: n })}
        soundingKey={shift.soundingKey}
        playedShapeKey={shift.playedShapeKey}
        showScript={isChinese}
        scriptMode={scriptMode}
        setScriptMode={setScriptMode}
        showRoman={hasRoman}
        romanMode={romanMode}
        setRomanMode={setRomanMode}
        scrolling={scrolling}
        setScrolling={setScrolling}
        speed={speed}
        setSpeed={setSpeed}
        fontSize={fontSize}
        setFontSize={setFontSize}
        columns={columns}
        setColumns={setColumns}
      />
    </article>
  );
}
