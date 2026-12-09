import type { Familiarity, Skill, Song, SongProgress } from '../types/song';

export const HEARD_LEVELS: { value: Familiarity; label: string }[] = [
  { value: 'new', label: "Haven't heard it" },
  { value: 'some', label: 'Heard a bit' },
  { value: 'well', label: 'Know it well' },
];
export const SKILL_LEVELS: { value: Skill; label: string }[] = [
  { value: 'no', label: "Can't yet" },
  { value: 'learning', label: 'Learning' },
  { value: 'yes', label: 'Got it' },
];
export const PROGRESS_PARTS = [
  { key: 'heard', label: 'Heard', levels: HEARD_LEVELS },
  { key: 'guitar', label: 'Guitar', levels: SKILL_LEVELS },
  { key: 'vocals', label: 'Vocals', levels: SKILL_LEVELS },
] as const;
export type ProgressKey = keyof SongProgress;

/** Filter value per part: '' = any, 'unset' = not rated yet, otherwise a level. */
export type ProgressFilter = Record<ProgressKey, string>;
export const EMPTY_PROGRESS_FILTER: ProgressFilter = { heard: '', guitar: '', vocals: '' };

export function matchProgress(song: Song, f: ProgressFilter): boolean {
  for (const k of ['heard', 'guitar', 'vocals'] as const) {
    const want = f[k];
    if (!want) continue;
    const have = song.progress?.[k];
    if (want === 'unset' ? have !== undefined : have !== want) return false;
  }
  return true;
}

/** Merge a patch into a song's progress; an undefined value clears that part. */
export function applyProgress(current: SongProgress | undefined, patch: Partial<SongProgress>): SongProgress | undefined {
  const next: SongProgress = { ...current };
  for (const [k, v] of Object.entries(patch) as [ProgressKey, string | undefined][]) {
    if (v === undefined) delete next[k];
    else (next as Record<string, string>)[k] = v;
  }
  return Object.keys(next).length ? next : undefined;
}

export function levelLabel(key: ProgressKey, value: string | undefined) {
  return PROGRESS_PARTS.find((p) => p.key === key)?.levels.find((l) => l.value === value)?.label;
}
