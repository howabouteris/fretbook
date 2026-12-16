import { useMemo } from 'react';
import { Play, Star } from 'lucide-react';
import type { Song } from '../../types/song';
import { usePractice } from '../../hooks/useLibrary';
import { useLocalSetting } from '../../hooks/useLocalSetting';
import { levelLabel } from '../../utils/progress';
import { SongCover } from './SongCover';
import { StreakCard } from './PracticeCard';

export function greeting(d: Date) {
  const h = d.getHours();
  return h < 5 ? 'Up late' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

/** The song you opened last; failing that, the last one you practised; failing that, one you're learning. */
function useCurrentSong(songs: Song[]) {
  const [lastSong] = useLocalSetting<string | null>('lastSong', null);
  const practice = usePractice();
  return useMemo(() => {
    const byId = new Map(songs.map((s) => [s.id, s]));
    if (lastSong && byId.has(lastSong)) return byId.get(lastSong)!;
    const recent = [...(practice ?? [])].sort((a, b) => b.date.localeCompare(a.date));
    for (const day of recent) for (const id of [...day.songIds].reverse()) if (byId.has(id)) return byId.get(id)!;
    return songs.find((s) => s.progress?.guitar === 'learning');
  }, [songs, lastSong, practice]);
}

function CurrentCard({ song }: { song: Song | undefined }) {
  if (!song)
    return (
      <div className="emboss relative flex min-w-0 items-center rounded-[1.75rem] p-5 col-span-2 lg:col-span-1">
        <p className="text-zinc-500">Open any song and it'll wait for you here, ready to pick up where you left off.</p>
      </div>
    );
  const status = song.progress?.guitar ? `Guitar: ${levelLabel('guitar', song.progress.guitar)}` : song.progress?.heard ? levelLabel('heard', song.progress.heard) : undefined;
  const meta = [song.artist, `Key ${song.originalKey}`, song.bpm ? `${song.bpm} bpm` : ''].filter(Boolean).join(' · ');
  return (
    <a
      href={`#/song/${encodeURIComponent(song.id)}`}
      aria-label={`Continue practising ${song.title}`}
      className="emboss relative col-span-2 flex min-w-0 items-center gap-4 rounded-[1.75rem] p-4 sm:gap-5 sm:p-5 lg:col-span-1"
    >
      {/* A strip of washi tape holding the card to the page. */}
      <span aria-hidden className="washi absolute -top-2.5 left-9 h-5 w-20 -rotate-[4deg] rounded-[2px]" />
      <SongCover song={song} className="size-24 rounded-[1.25rem] sm:size-28 2xl:size-[9.5rem]" />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-bold tracking-[0.08em] text-amber-800 uppercase dark:text-moon">Currently practising</p>
        <p className="mt-1.5 truncate text-2xl font-extrabold sm:text-3xl">{song.title}</p>
        <p className="mt-1 line-clamp-2 text-sm font-medium text-zinc-500 sm:text-[0.9375rem]">{meta}</p>
        {status && <p className="mt-3 inline-flex rounded-full bg-brand-100 px-3 py-1 text-[0.8125rem] font-bold whitespace-nowrap text-brand-800 dark:bg-brand-300/15 dark:text-brand-200">{status}</p>}
      </div>
      <span aria-hidden className="play-orb hidden size-16 shrink-0 items-center justify-center rounded-full sm:flex">
        <Play className="size-6 translate-x-px fill-current" />
      </span>
    </a>
  );
}

function CountTile({ songs }: { songs: Song[] }) {
  const well = songs.filter((s) => s.progress?.guitar === 'yes').length;
  const learning = songs.filter((s) => s.progress?.guitar === 'learning').length;
  const rest = songs.length - well - learning;
  const [n, label] = well ? [well, `song${well === 1 ? '' : 's'} you can play well`] : learning ? [learning, `song${learning === 1 ? '' : 's'} you're learning`] : [songs.length, `song${songs.length === 1 ? '' : 's'} in your library`];
  const pct = (x: number) => `${(x / Math.max(1, songs.length)) * 100}%`;
  return (
    <div className="emboss flex min-w-0 flex-col justify-between gap-3 rounded-[1.75rem] p-4 sm:p-5">
      <Star className="size-7 shrink-0 self-end fill-amber-400 text-amber-500 dark:fill-moon dark:text-moon" aria-hidden />
      <p>
        <span className="block text-5xl leading-none font-extrabold tracking-tight tabular-nums lg:text-6xl">{n}</span>
        <span className="mt-1.5 block text-sm font-semibold text-zinc-500">{label}</span>
      </p>
      {/* Guitar progress across the whole library, in the same colours as the progress picker. */}
      <div className="flex h-2 overflow-hidden rounded-full bg-zinc-200/80 dark:bg-white/10" role="img" aria-label={`Guitar: ${well} got it, ${learning} learning, ${rest} not yet`}>
        <span className="bg-[oklch(52%_0.11_80)] dark:bg-moon" style={{ width: pct(well) }} />
        <span className="bg-[oklch(50%_0.15_265)] dark:bg-[oklch(78%_0.11_265)]" style={{ width: pct(learning) }} />
      </div>
      <p className="flex flex-wrap gap-x-2.5 text-xs leading-snug text-zinc-500">
        <span className="whitespace-nowrap">{well} got it</span>
        <span className="whitespace-nowrap">{learning} learning</span>
        <span className="whitespace-nowrap">{rest} not yet</span>
      </p>
    </div>
  );
}

/** Top of the library: what you're practising, your streak and how many songs you've got down. */
export function Dashboard({ songs }: { songs: Song[] }) {
  const current = useCurrentSong(songs);
  return (
    <div className="mb-6 grid grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-3 sm:gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,0.8fr)] lg:gap-5">
      <CurrentCard song={current} />
      <StreakCard />
      <CountTile songs={songs} />
    </div>
  );
}
