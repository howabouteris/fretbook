import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Check, ChevronDown, ChevronRight, Play, Plus, Search, Sparkles, Trash2, X } from 'lucide-react';
import { useAllSongs, useMedley } from '../../hooks/useLibrary';
import { navigate } from '../../hooks/useRoute';
import { storage } from '../../services/storageAdapter';
import type { Medley, MedleyPart, Song, SongSection } from '../../types/song';
import { ALL_KEYS } from '../../utils/chords';
import { findPieces, mostCommonKey, resolveParts, suggestParts } from '../../utils/medley';
import { PRESET_PROGRESSIONS, normaliseProgression } from '../../utils/progressions';
import { lineText } from '../../utils/songSource';
import { uid } from '../../utils/text';
import { Button, Chip, EmptyState, IconButton, cx, inputClass } from '../ui/primitives';
import { useToast } from '../ui/Toast';

const firstLine = (section: SongSection) => {
  const l = section.lines.find((x) => lineText(x));
  return l ? lineText(l) : '';
};
const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

/** How far a song moves to reach the medley key, flagged when it's a big jump for the voice. */
function ShiftBadge({ shift }: { shift: number }) {
  if (!shift) return <span className="text-xs text-zinc-500">same key</span>;
  const big = Math.abs(shift) >= 4;
  return (
    <span
      title={big ? 'A big jump from the original. Check it still sits in your vocal range.' : 'Semitones moved from the original key'}
      className={cx('rounded px-1.5 py-0.5 font-mono text-xs', big ? 'bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200' : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300')}
    >
      {signed(shift)}
    </span>
  );
}

export function MedleyBuilder({ id }: { id: string }) {
  const medley = useMedley(id);
  const allSongs = useAllSongs();
  const toast = useToast();
  const [tab, setTab] = useState<'progression' | 'browse' | null>(null);

  const songsById = useMemo(() => new Map((allSongs ?? []).map((s) => [s.id, s])), [allSongs]);
  const activeSongs = useMemo(() => (allSongs ?? []).filter((s) => !s.archivedAt && s.sections.length), [allSongs]);

  if (medley === undefined || allSongs === undefined) return <p className="p-8 text-zinc-500">Loading…</p>;
  if (medley === null) return <p className="p-8">Medley not found.</p>;

  const activeTab = tab ?? (medley.progression ? 'progression' : 'browse');
  const update = (patch: Partial<Omit<Medley, 'id' | 'createdAt' | 'updatedAt'>>) => void storage.updateMedley(medley.id, patch);
  const resolved = resolveParts(medley, songsById);
  const partSongs = resolved.map((r) => r.song).filter((s): s is Song => !!s);
  const commonKey = mostCommonKey(partSongs);
  const has = (songId: string, sectionId: string) => medley.parts.some((p) => p.songId === songId && p.sectionId === sectionId);

  const add = (song: Song, section: SongSection) => {
    const part: MedleyPart = { id: uid('mp_'), songId: song.id, sectionId: section.id };
    // The first piece sets the key, so a one-song start sounds just like the original.
    update(medley.parts.length ? { parts: [...medley.parts, part] } : { parts: [part], key: song.originalKey, capo: song.capo });
  };
  const toggle = (song: Song, section: SongSection) => {
    if (has(song.id, section.id)) update({ parts: medley.parts.filter((p) => !(p.songId === song.id && p.sectionId === section.id)) });
    else add(song, section);
  };
  const move = (from: number, to: number) => {
    if (to < 0 || to >= medley.parts.length) return;
    const parts = [...medley.parts];
    const [m] = parts.splice(from, 1);
    parts.splice(to, 0, m!);
    update({ parts });
  };

  return (
    <div className="mx-auto w-full max-w-4xl px-4 pt-4 pb-28 lg:px-8 lg:pt-8">
      <header className="mb-4 flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <a href="#/medleys" className="text-sm text-zinc-500 hover:underline">
            Medleys
          </a>
          <input
            aria-label="Medley name"
            defaultValue={medley.name}
            key={medley.id + medley.name}
            onBlur={(e) => e.target.value.trim() && e.target.value !== medley.name && update({ name: e.target.value.trim() })}
            className="w-full bg-transparent text-2xl font-semibold rounded-lg tracking-tight focus-visible:outline-offset-4 lg:text-3xl"
          />
        </div>
        <Button variant="primary" disabled={!medley.parts.length} onClick={() => navigate({ name: 'medley', id: medley.id })}>
          <Play className="size-4" /> Play
        </Button>
        <IconButton
          label="Delete medley"
          onClick={async () => {
            if (!confirm(`Delete “${medley.name}”? Your songs are not affected.`)) return;
            await storage.deleteMedley(medley.id);
            toast(`Deleted “${medley.name}”`);
            navigate({ name: 'medleys' }, true);
          }}
        >
          <Trash2 className="size-4" />
        </IconButton>
      </header>

      <div className="mb-5 flex flex-wrap items-end gap-3 rounded-2xl border border-zinc-200 p-3 dark:border-zinc-800">
        <label className="flex flex-col gap-1 text-xs text-zinc-500">
          Key for every piece
          <select className={cx(inputClass, 'h-10 w-24')} value={medley.key} onChange={(e) => update({ key: e.target.value })}>
            {[...new Set([medley.key, ...ALL_KEYS])].map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-zinc-500">
          Capo
          <select className={cx(inputClass, 'h-10 w-20')} value={medley.capo} onChange={(e) => update({ capo: Number(e.target.value) })}>
            {Array.from({ length: 10 }, (_, i) => (
              <option key={i} value={i}>
                {i}
              </option>
            ))}
          </select>
        </label>
        {commonKey && commonKey !== medley.key && (
          <Button size="sm" onClick={() => update({ key: commonKey })}>
            Use {commonKey} (most pieces are in it)
          </Button>
        )}
        <p className="basis-full text-xs text-zinc-500">
          Chords are moved into this key. Numbers show how far each song moved; amber means a big jump, so check it's still comfortable to sing.
        </p>
      </div>

      <section className="mb-8">
        <h2 className="mb-2 text-sm font-semibold tracking-wider text-zinc-500 uppercase">
          Running order ({medley.parts.length})
        </h2>
        {!medley.parts.length ? (
          <EmptyState title="No pieces yet">Add sections below, or let Fretbook suggest a medley.</EmptyState>
        ) : (
          <ol className="flex flex-col gap-2">
            {resolved.map(({ part, song, section, shift }, i) => (
              <li key={part.id} className="flex items-center gap-2 rounded-xl border border-zinc-200 px-3 py-2 dark:border-zinc-800">
                <span className="w-5 text-right font-mono text-sm text-zinc-400">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  {song && section ? (
                    <>
                      <div className="flex flex-wrap items-center gap-x-2">
                        <a href={`#/song/${encodeURIComponent(song.id)}?section=${encodeURIComponent(section.id)}`} className="truncate font-medium hover:underline">
                          {song.title}
                        </a>
                        <span className="text-sm text-zinc-500">{section.label}</span>
                        <span className="text-xs text-zinc-500">
                          {song.originalKey} → {medley.key}
                        </span>
                        <ShiftBadge shift={shift} />
                      </div>
                      <p className="truncate text-sm text-zinc-500">{firstLine(section)}</p>
                    </>
                  ) : (
                    <span className="text-sm text-amber-700 dark:text-amber-300">Missing: that {song ? 'section was renamed or removed' : 'song was deleted'}.</span>
                  )}
                </div>
                <IconButton label="Move up" disabled={i === 0} onClick={() => move(i, i - 1)} className="h-8 min-w-8">
                  <ArrowUp className="size-4" />
                </IconButton>
                <IconButton label="Move down" disabled={i === medley.parts.length - 1} onClick={() => move(i, i + 1)} className="h-8 min-w-8">
                  <ArrowDown className="size-4" />
                </IconButton>
                <IconButton label="Remove" onClick={() => update({ parts: medley.parts.filter((p) => p.id !== part.id) })} className="h-8 min-w-8">
                  <X className="size-4" />
                </IconButton>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section>
        <div className="mb-3 flex items-center gap-2">
          <h2 className="mr-auto text-sm font-semibold tracking-wider text-zinc-500 uppercase">Add pieces</h2>
          <Chip active={activeTab === 'progression'} onClick={() => setTab('progression')}>
            By progression
          </Chip>
          <Chip active={activeTab === 'browse'} onClick={() => setTab('browse')}>
            Browse songs
          </Chip>
        </div>
        {activeTab === 'progression' ? (
          <ProgressionPicker medley={medley} songs={activeSongs} has={has} toggle={toggle} update={update} />
        ) : (
          <BrowsePicker songs={activeSongs} has={has} toggle={toggle} />
        )}
      </section>
    </div>
  );
}

interface PickerProps {
  has: (songId: string, sectionId: string) => boolean;
  toggle: (song: Song, section: SongSection) => void;
}

function PieceRow({ song, section, added, onToggle, showSong = true }: { song: Song; section: SongSection; added: boolean; onToggle: () => void; showSong?: boolean }) {
  return (
    <li className="flex items-center gap-3 py-2">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2">
          {showSong && <span className="truncate font-medium">{song.title}</span>}
          <span className={showSong ? 'text-sm text-zinc-500' : 'text-sm font-medium'}>{section.label}</span>
          {showSong && <span className="text-xs text-zinc-500">{song.originalKey}</span>}
        </div>
        <p className="truncate text-sm text-zinc-500">{firstLine(section)}</p>
      </div>
      <Button size="sm" variant={added ? 'primary' : 'secondary'} onClick={onToggle} aria-pressed={added}>
        {added ? <Check className="size-4" /> : <Plus className="size-4" />} {added ? 'Added' : 'Add'}
      </Button>
    </li>
  );
}

function ProgressionPicker({ medley, songs, has, toggle, update }: PickerProps & { medley: Medley; songs: Song[]; update: (p: Partial<Medley>) => void }) {
  const toast = useToast();
  const [custom, setCustom] = useState('');
  const [rotations, setRotations] = useState(false);
  const [count, setCount] = useState(5);
  const prog = normaliseProgression(medley.progression ?? '');
  const pieces = useMemo(() => (prog.split('-').length >= 2 ? findPieces(songs, prog, rotations) : []), [songs, prog, rotations]);
  const songCount = new Set(pieces.map((p) => p.song.id)).size;

  const suggest = () => {
    if (medley.parts.length && !confirm('Replace the current running order with a suggested one?')) return;
    const parts = suggestParts(songs, prog, count, rotations);
    if (!parts.length) return toast('No songs match this progression yet.', 'error');
    const picked = parts.map((p) => songs.find((s) => s.id === p.songId)!).filter(Boolean);
    update({ parts, key: mostCommonKey(picked) ?? medley.key });
    toast(`Suggested ${parts.length} piece${parts.length === 1 ? '' : 's'}. Tap Suggest again for a different mix.`);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:flex-wrap lg:px-0">
        {PRESET_PROGRESSIONS.map((p) => (
          <Chip key={p.value} active={prog === p.value} onClick={() => update({ progression: p.value })}>
            <span className="font-mono">{p.label}</span>
            <span className="hidden text-xs opacity-60 sm:inline">{p.hint}</span>
          </Chip>
        ))}
      </div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (custom.trim()) update({ progression: normaliseProgression(custom) });
        }}
      >
        <input className={inputClass} placeholder="Other progression: 2-5-1, vi IV I V…" value={custom} onChange={(e) => setCustom(e.target.value)} aria-label="Custom progression" />
        <Button type="submit">Find</Button>
      </form>
      <label className="flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
        <input type="checkbox" className="size-4" checked={rotations} onChange={(e) => setRotations(e.target.checked)} />
        Include rotations (1-5-6-4 also finds 6-4-1-5)
      </label>

      <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-zinc-50 p-3 dark:bg-zinc-900">
        <span className="flex-1 text-sm">
          <span className="font-mono font-semibold">{prog || '—'}</span>: {pieces.length} section{pieces.length === 1 ? '' : 's'} in {songCount} song{songCount === 1 ? '' : 's'}
        </span>
        <select aria-label="How many pieces" className={cx(inputClass, 'h-8 w-auto py-0')} value={count} onChange={(e) => setCount(Number(e.target.value))}>
          {[3, 4, 5, 6, 7, 8, 10].map((n) => (
            <option key={n} value={n}>
              {n} pieces
            </option>
          ))}
        </select>
        <Button size="sm" variant="primary" disabled={!pieces.length} onClick={suggest}>
          <Sparkles className="size-4" /> Suggest a medley
        </Button>
      </div>
      <p className="text-xs text-zinc-500">
        Suggestions pick one section per song (choruses first), favour songs you've marked as known, and use ones marked “haven't heard” only if there aren't enough others. Matches come from the chords you've saved, so songs without chords won't show up.
      </p>

      {pieces.length === 0 ? (
        <EmptyState title="No matching sections">Try another progression, turn on rotations, or browse songs instead.</EmptyState>
      ) : (
        <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
          {pieces.map(({ song, section }) => (
            <PieceRow key={song.id + section.id} song={song} section={section} added={has(song.id, section.id)} onToggle={() => toggle(song, section)} />
          ))}
        </ul>
      )}
    </div>
  );
}

function BrowsePicker({ songs, has, toggle }: PickerProps & { songs: Song[] }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const query = q.trim().toLowerCase();
  const list = useMemo(
    () => (query ? songs.filter((s) => s.title.toLowerCase().includes(query) || s.artist.toLowerCase().includes(query)) : songs).slice(0, 60),
    [songs, query],
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-400" aria-hidden />
        <input type="search" className={cx(inputClass, 'pl-9')} placeholder="Find a song by title or artist" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Find a song" />
      </div>
      <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
        {list.map((song) => {
          const isOpen = open === song.id;
          const n = song.sections.filter((s) => has(song.id, s.id)).length;
          return (
            <li key={song.id}>
              <button type="button" onClick={() => setOpen(isOpen ? null : song.id)} aria-expanded={isOpen} className="flex w-full items-center gap-2 py-2.5 text-left">
                {isOpen ? <ChevronDown className="size-4 shrink-0" /> : <ChevronRight className="size-4 shrink-0" />}
                <span className="min-w-0 flex-1 truncate font-medium">{song.title}</span>
                <span className="truncate text-sm text-zinc-500">{song.artist}</span>
                <span className="text-xs text-zinc-500">{song.originalKey}</span>
                {n > 0 && <span className="rounded bg-brand-600 px-1.5 text-xs text-white dark:bg-brand-300 dark:text-brand-950">{n}</span>}
              </button>
              {isOpen && (
                <ul className="mb-2 ml-6 divide-y divide-zinc-100 dark:divide-zinc-900">
                  {song.sections.map((section) => (
                    <PieceRow key={section.id} song={song} section={section} showSong={false} added={has(song.id, section.id)} onToggle={() => toggle(song, section)} />
                  ))}
                </ul>
              )}
            </li>
          );
        })}
        {!list.length && <li className="py-4 text-sm text-zinc-500">No songs match “{q}”.</li>}
      </ul>
    </div>
  );
}

