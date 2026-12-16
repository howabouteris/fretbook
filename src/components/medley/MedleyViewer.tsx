import { useCallback, useMemo, useState } from 'react';
import { Pencil } from 'lucide-react';
import { useAllSongs, useMedley } from '../../hooks/useLibrary';
import { useLocalSetting } from '../../hooks/useLocalSetting';
import { useConverter } from '../../hooks/useConverters';
import { useWakeLock } from '../../hooks/useWakeLock';
import { useAutoScroll } from '../../hooks/useAutoScroll';
import { usePracticeTimer } from '../../hooks/usePracticeTimer';
import { storage } from '../../services/storageAdapter';
import { getConverter, type ScriptMode } from '../../utils/chinese';
import { buildMedleySong, medleyShapeKey, resolveParts, shiftKey } from '../../utils/medley';
import { CHINESE_LANGUAGES } from '../../utils/songSource';
import { EmptyState } from '../ui/primitives';
import { LyricsView, type ColumnMode, type RomanMode } from '../viewer/LyricsView';
import { PerformanceBar } from '../viewer/PerformanceBar';

/** Plays a medley like one song. Key and capo changes are saved to the medley itself. */
export function MedleyViewer({ id }: { id: string }) {
  const medley = useMedley(id);
  const songs = useAllSongs();
  const [scriptMode, setScriptMode] = useLocalSetting<ScriptMode>('scriptMode', 'original');
  const [romanMode, setRomanMode] = useLocalSetting<RomanMode>('romanMode', 'all');
  const [fontSize, setFontSize] = useLocalSetting<number>('fontSize', 24);
  const [columns, setColumns] = useLocalSetting<ColumnMode>('lyricsColumns', '1');
  const [speed, setSpeed] = useLocalSetting<number>('scrollSpeed', 30);
  const [scrolling, setScrolling] = useState(false);
  const [revealed, setRevealed] = useState<Set<string>>(new Set());

  useConverter(scriptMode);
  useWakeLock(Boolean(medley));
  useAutoScroll(scrolling, speed, () => setScrolling(false));

  const songsById = useMemo(() => new Map((songs ?? []).map((s) => [s.id, s])), [songs]);
  const song = useMemo(() => (medley ? buildMedleySong(medley, songsById) : null), [medley, songsById]);
  const resolved = useMemo(() => (medley ? resolveParts(medley, songsById) : []), [medley, songsById]);
  usePracticeTimer(useMemo(() => [...new Set(resolved.flatMap((r) => (r.song ? [r.song.id] : [])))], [resolved]));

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

  if (medley === undefined || songs === undefined) return <p className="p-8 text-zinc-500">Loading…</p>;
  if (medley === null || !song)
    return (
      <div className="p-8">
        <EmptyState title="Medley not found">
          <a href="#/medleys" className="underline">Back to medleys</a>
        </EmptyState>
      </div>
    );

  const shapes = medleyShapeKey(medley);
  const isChinese = resolved.some((r) => r.song && CHINESE_LANGUAGES.includes(r.song.language));
  const hasRoman = song.sections.some((s) => s.lines.some((l) => l.tokens.some((t) => t.romanized)));
  const missing = resolved.filter((r) => !r.section).length;

  return (
    <article className={`mx-auto w-full ${columns === '1' ? 'max-w-4xl' : 'max-w-4xl lg:max-w-none'} px-4 pt-4 pb-56 lg:px-10 lg:pt-8 lg:pb-32`}>
      <header className="mb-6">
        <a href="#/medleys" className="text-sm text-zinc-500 hover:underline">
          Medleys
        </a>
        <div className="flex items-start gap-3">
          <h1 className="min-w-0 flex-1 text-3xl font-semibold tracking-tight lg:text-4xl">{medley.name}</h1>
          <a href={`#/medley/${encodeURIComponent(medley.id)}/edit`} aria-label="Edit medley" className="rounded-xl p-2 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800">
            <Pencil className="size-5" />
          </a>
        </div>
        <p className="mt-2 text-sm">
          {song.sections.length} pieces · Key <strong>{medley.key}</strong> · {medley.capo ? `Capo ${medley.capo}, play ${shapes} shapes` : `No capo, ${shapes} shapes`}
          {medley.progression && <span className="ml-1 font-mono text-zinc-500">· {medley.progression}</span>}
        </p>
        {missing > 0 && (
          <p className="mt-2 text-sm text-amber-700 dark:text-amber-300">
            {missing} piece{missing === 1 ? ' is' : 's are'} missing (song deleted or section renamed). Fix it in the editor.
          </p>
        )}
        <nav aria-label="Pieces" className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4">
          {resolved
            .filter((r) => r.song && r.section)
            .map((r, i) => (
              <button
                key={r.part.id}
                type="button"
                onClick={() => document.getElementById(`sec-${r.part.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                className="h-8 shrink-0 rounded-full border border-zinc-300 px-3 text-sm dark:border-zinc-700"
              >
                {i + 1}. {r.song!.title}
              </button>
            ))}
        </nav>
      </header>

      {song.sections.length === 0 ? (
        <EmptyState title="Nothing to play yet">
          <a href={`#/medley/${encodeURIComponent(medley.id)}/edit`} className="underline">
            Add some pieces
          </a>
        </EmptyState>
      ) : (
        <LyricsView
          song={song}
          shapeShift={0}
          shapeKey={shapes}
          scriptMode={isChinese ? scriptMode : 'original'}
          convert={isChinese ? getConverter(scriptMode) : null}
          romanMode={romanMode}
          fontSize={fontSize}
          revealed={revealed}
          onReveal={onReveal}
          columns={columns}
        />
      )}

      <PerformanceBar
        transpose={0}
        // The key stepper moves the whole medley (saved), rather than a temporary offset.
        setTranspose={(n) => n !== 0 && void storage.updateMedley(medley.id, { key: shiftKey(medley.key, n) })}
        capo={medley.capo}
        setCapo={(n) => void storage.updateMedley(medley.id, { capo: n })}
        soundingKey={medley.key}
        playedShapeKey={shapes}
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
