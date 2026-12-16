import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Shuffle, X } from 'lucide-react';
import { storage } from '../../services/storageAdapter';
import { useAllPrefs, useSongs } from '../../hooks/useLibrary';
import { useLocalSetting } from '../../hooks/useLocalSetting';
import { navigate } from '../../hooks/useRoute';
import type { EntryIndexRow, Language, Song, SongPrefs } from '../../types/song';
import { simplifyForSearch } from '../../utils/chinese';
import { playedChord } from '../../utils/perf';
import { stripTones } from '../../utils/text';
import { AZKeypad } from './AZKeypad';
import { Chip, EmptyState, cx, inputClass } from '../ui/primitives';

export function ChainFinder() {
  const [letter, setLetter] = useLocalSetting<string>('game.letter', '');
  const [langs, setLangs] = useLocalSetting<Language[]>('game.languages', []);
  const [syllable, setSyllable] = useState('');
  const allRows = useLiveQuery(() => storage.queryEntryIndex(), []);
  const songs = useSongs();
  const prefs = useAllPrefs();

  const songMap = useMemo(() => new Map((songs ?? []).map((s) => [s.id, s])), [songs]);
  // Archived songs stay indexed (so restoring is instant) but never come up in the game.
  const rows = useMemo(() => allRows?.filter((r) => songMap.has(r.songId)), [allRows, songMap]);
  const prefMap = useMemo(() => new Map((prefs ?? []).map((p) => [p.songId, p])), [prefs]);
  const languages = useMemo(() => [...new Set((songs ?? []).map((s) => s.language))], [songs]);

  const inLang = (r: EntryIndexRow) => !langs.length || langs.includes(r.language);
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of rows ?? []) if (inLang(r)) m.set(r.initialLetter, (m.get(r.initialLetter) ?? 0) + 1);
    return m;
  }, [rows, langs]);

  const q = syllable.trim();
  const results = useMemo(() => {
    const qRoman = stripTones(q).replace(/\s+/g, '');
    const qHan = simplifyForSearch(q);
    return (rows ?? [])
      .filter(inLang)
      .filter((r) => !letter || r.initialLetter === letter)
      .filter((r) => {
        if (!q) return true;
        const rom = stripTones(r.romanizedFirst).replace(/\s+/g, '');
        return (qRoman && rom.startsWith(qRoman)) || simplifyForSearch(r.firstChar) === qHan || r.lineText.startsWith(q);
      })
      .sort((a, b) => a.romanizedFirst.localeCompare(b.romanizedFirst) || a.lineText.localeCompare(b.lineText));
  }, [rows, letter, langs, q]);

  const showResults = Boolean(letter || q);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        <AZKeypad value={letter} onChange={setLetter} counts={counts} />
        <div className="flex gap-2">
          <div className="relative flex-1">
            <input
              className={cx(inputClass, 'h-12 text-base')}
              placeholder="…or type a syllable / character (ai, 好, sa)"
              value={syllable}
              onChange={(e) => setSyllable(e.target.value)}
              aria-label="Starting syllable or character"
              autoCapitalize="off"
              autoCorrect="off"
            />
            {syllable && (
              <button type="button" aria-label="Clear" onClick={() => setSyllable('')} className="absolute top-1/2 right-2 -translate-y-1/2 p-2 text-zinc-400">
                <X className="size-4" />
              </button>
            )}
          </div>
          <button
            type="button"
            disabled={!results.length || !showResults}
            onClick={() => {
              const pick = results[Math.floor(Math.random() * results.length)];
              if (pick) navigate({ name: 'song', id: pick.songId, section: pick.sectionId, line: pick.lineIndex });
            }}
            className="inline-flex h-12 shrink-0 items-center gap-2 rounded-xl bg-brand-600 px-4 font-medium text-white disabled:opacity-30 dark:bg-brand-300 dark:text-brand-950"
          >
            <Shuffle className="size-5" /> <span className="hidden sm:inline">Random</span>
          </button>
        </div>
        {languages.length > 1 && (
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:flex-wrap lg:px-0" role="group" aria-label="Languages">
            <Chip active={!langs.length} onClick={() => setLangs([])}>
              All languages
            </Chip>
            {languages.map((l) => (
              <Chip key={l} active={langs.includes(l)} onClick={() => setLangs(langs.includes(l) ? langs.filter((x) => x !== l) : [...langs, l])}>
                {l}
              </Chip>
            ))}
          </div>
        )}
      </div>

      {!showResults ? (
        <p className="text-center text-sm text-zinc-500">Tap the letter your friend's line ended on. Valid starts only: section openings and natural phrases.</p>
      ) : results.length === 0 ? (
        <EmptyState title={`No entry points for ${letter || q}`}>Try another letter, clear the language filter, or add entry points in the editor.</EmptyState>
      ) : (
        <>
          <p className="text-sm text-zinc-500" aria-live="polite">
            {results.length} starting point{results.length === 1 ? '' : 's'}
          </p>
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {results.map((r) => {
              const song = songMap.get(r.songId);
              return song ? <EntryCard key={`${r.songId}|${r.id}`} row={r} song={song} prefs={prefMap.get(r.songId)} /> : null;
            })}
          </ul>
        </>
      )}
    </div>
  );
}

function EntryCard({ row, song, prefs }: { row: EntryIndexRow; song: Song; prefs?: SongPrefs }) {
  const p = playedChord(song, prefs, row.startingChord);
  const chars = Array.from(row.lineText);
  const firstIdx = chars.indexOf(row.firstChar);
  return (
    <li>
      <button
        type="button"
        onClick={() => navigate({ name: 'song', id: song.id, section: row.sectionId, line: row.lineIndex })}
        className="flex w-full flex-col gap-2 rounded-2xl border border-zinc-200 p-4 text-left whitespace-normal transition-colors hover:border-zinc-400 active:bg-zinc-50 dark:border-zinc-800 dark:hover:border-zinc-600 dark:active:bg-zinc-900"
      >
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-2xl leading-snug font-medium">
              {firstIdx >= 0 ? (
                <>
                  {chars.slice(0, firstIdx).join('')}
                  <mark className="-mx-[0.12em] rounded bg-amber-200 px-[0.12em] text-zinc-900 dark:bg-amber-400">{row.firstChar}</mark>
                  {chars.slice(firstIdx + 1).join('')}
                </>
              ) : (
                row.lineText
              )}
            </p>
            {row.romanizedFirst && (
              <p className="mt-0.5 text-sm text-zinc-500">
                <span className="font-semibold text-zinc-900 dark:text-zinc-100">{row.romanizedFirst}</span>…
              </p>
            )}
          </div>
          <div className="shrink-0 text-right">
            <div className="font-mono text-2xl font-bold">{p.chord || '—'}</div>
            <div className="text-xs text-zinc-500">{p.capo ? `Capo ${p.capo}` : 'No capo'}</div>
          </div>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <span className="truncate font-medium">{song.title}</span>
          <span className="truncate text-zinc-500">{song.artist}</span>
          <span className="ml-auto shrink-0 rounded-md bg-zinc-100 px-1.5 py-0.5 text-xs dark:bg-zinc-800">{row.section}</span>
        </div>
      </button>
    </li>
  );
}
