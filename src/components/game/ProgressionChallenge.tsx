import { useMemo, useState } from 'react';
import { useAllPrefs, useSongs } from '../../hooks/useLibrary';
import { useLocalSetting } from '../../hooks/useLocalSetting';
import { navigate } from '../../hooks/useRoute';
import { PRESET_PROGRESSIONS, matchProgression, normaliseProgression } from '../../utils/progressions';
import { playedChord } from '../../utils/perf';
import { chordAtLineStart } from '../../utils/entryPoints';
import type { Song, SongPrefs } from '../../types/song';
import { Chip, EmptyState, cx, inputClass } from '../ui/primitives';
import { newMedley } from '../medley/MedleysPage';

export function ProgressionChallenge() {
  const [prog, setProg] = useLocalSetting<string>('game.progression', '4-5-3-6');
  const [rotations, setRotations] = useLocalSetting<boolean>('game.rotations', false);
  const [custom, setCustom] = useState('');
  const songs = useSongs();
  const prefs = useAllPrefs();
  const prefMap = useMemo(() => new Map((prefs ?? []).map((p) => [p.songId, p])), [prefs]);

  const normalised = normaliseProgression(prog);
  const matches = useMemo(
    () =>
      (songs ?? [])
        .map((s) => ({ song: s, match: matchProgression(s, normalised, rotations) }))
        .filter((x): x is { song: Song; match: NonNullable<ReturnType<typeof matchProgression>> } => x.match !== null),
    [songs, normalised, rotations],
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:flex-wrap lg:px-0" role="radiogroup" aria-label="Preset progressions">
        {PRESET_PROGRESSIONS.map((p) => (
          <Chip key={p.value} role="radio" aria-checked={normalised === p.value} active={normalised === p.value} onClick={() => setProg(p.value)} className="h-11 px-4 text-base">
            <span className="font-mono">{p.label}</span>
            <span className="hidden text-xs opacity-60 sm:inline">{p.hint}</span>
          </Chip>
        ))}
      </div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (custom.trim()) setProg(custom);
        }}
      >
        <input className={cx(inputClass, 'h-12 text-base')} placeholder="Custom: 2-5-1, vi IV I V, 1645…" value={custom} onChange={(e) => setCustom(e.target.value)} aria-label="Custom progression" />
        <button type="submit" className="h-12 shrink-0 rounded-xl bg-brand-600 px-5 font-medium text-white dark:bg-brand-300 dark:text-brand-950">
          Find
        </button>
      </form>
      <label className="flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
        <input type="checkbox" className="size-4 accent-brand-600 dark:accent-brand-300" checked={rotations} onChange={(e) => setRotations(e.target.checked)} />
        Include rotations of the loop (e.g. 1-5-6-4 also matches 6-4-1-5)
      </label>

      <p className="text-sm text-zinc-500" aria-live="polite">
        <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">{normalised || '—'}</span> · {matches.length} song{matches.length === 1 ? '' : 's'}, any key
        {matches.length > 1 && (
          <button type="button" onClick={() => void newMedley('canon', normalised)} className="ml-2 underline">
            Build a medley from these
          </button>
        )}
      </p>

      {normalised.split('-').length < 2 ? (
        <EmptyState title="Enter at least two chords">Use Nashville numbers like 4-5-3-6.</EmptyState>
      ) : matches.length === 0 ? (
        <EmptyState title="No songs use this progression yet">Tag progressions in the editor, or check the chords in each section.</EmptyState>
      ) : (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {matches.map(({ song, match }) => (
            <ProgressionCard key={song.id} song={song} prefs={prefMap.get(song.id)} sectionIds={match.sectionIds} tagged={match.tagged} />
          ))}
        </ul>
      )}
    </div>
  );
}

function ProgressionCard({ song, prefs, sectionIds, tagged }: { song: Song; prefs?: SongPrefs; sectionIds: string[]; tagged: boolean }) {
  const anyChord = playedChord(song, prefs, '');
  const sections = song.sections.filter((s) => sectionIds.includes(s.id));
  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-zinc-200 p-4 dark:border-zinc-800">
      <button type="button" onClick={() => navigate({ name: 'song', id: song.id })} className="min-w-0 text-left whitespace-normal">
        <div className="flex items-baseline gap-2">
          <span className="text-lg font-semibold">{song.title}</span>
          <span className="truncate text-sm text-zinc-500">{song.artist}</span>
        </div>
        <div className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Key <strong>{anyChord.soundingKey}</strong> · {anyChord.capo ? `Capo ${anyChord.capo}, ${anyChord.shapeKey} shapes` : `${anyChord.shapeKey} shapes`}
          {tagged && !sections.length && <span className="ml-2 text-xs">(tagged)</span>}
        </div>
      </button>
      {sections.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {sections.map((s) => {
            const si = song.sections.indexOf(s);
            const first = playedChord(song, prefs, chordAtLineStart(s, 0, song.sections.slice(0, si))).chord;
            const chords = [...new Set(s.lines.flatMap((l) => l.tokens.map((t) => t.chord).filter((c): c is string => Boolean(c))))]
              .slice(0, 6)
              .map((c) => playedChord(song, prefs, c).chord);
            return (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => navigate({ name: 'song', id: song.id, section: s.id })}
                  className="flex w-full items-center gap-3 rounded-xl bg-zinc-50 px-3 py-2 text-left hover:bg-zinc-100 dark:bg-zinc-900 dark:hover:bg-zinc-800"
                >
                  <span className="w-20 shrink-0 text-sm font-medium">{s.label}</span>
                  <span className="flex-1 truncate font-mono text-sm text-zinc-600 dark:text-zinc-400">{chords.join(' ')}</span>
                  <span className="font-mono text-lg font-bold">{first}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </li>
  );
}
