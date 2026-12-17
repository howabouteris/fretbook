/**
 * Defensive validation for imported backup files. A backup may come from an
 * older app version, a hand-edited file, or something that isn't ours at all,
 * so every record is checked and invalid ones are dropped with a warning
 * instead of corrupting the local database.
 */
import {
  LANGUAGES,
  ROMANIZATION_SYSTEMS,
  SECTION_TYPES,
  type EntryPoint,
  type LibraryBackup,
  type LyricLine,
  type Medley,
  type ArtistAlias,
  type PracticeDay,
  type Playlist,
  type Song,
  type SongPrefs,
  type SongSection,
} from '../types/song';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown, fallback = '') => (typeof v === 'string' ? v : fallback);
const num = (v: unknown, fallback = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
const strArr = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

function line(v: unknown): LyricLine | null {
  if (!isObj(v) || !Array.isArray(v.tokens)) return null;
  const tokens = v.tokens.filter(isObj).map((t) => {
    const tok: LyricLine['tokens'][number] = { text: str(t.text) };
    if (typeof t.romanized === 'string') tok.romanized = t.romanized;
    if (typeof t.chord === 'string') tok.chord = t.chord;
    return tok;
  });
  return { tokens, phraseStart: v.phraseStart !== false };
}

function section(v: unknown): SongSection | null {
  if (!isObj(v) || typeof v.id !== 'string' || !Array.isArray(v.lines)) return null;
  const type = SECTION_TYPES.includes(v.type as never) ? (v.type as SongSection['type']) : 'other';
  return {
    id: v.id,
    label: str(v.label, 'Section'),
    type,
    lines: v.lines.map(line).filter((l): l is LyricLine => l !== null),
    ...(typeof v.progression === 'string' ? { progression: v.progression } : {}),
  };
}

function entry(v: unknown): EntryPoint | null {
  if (!isObj(v) || typeof v.id !== 'string' || typeof v.sectionId !== 'string') return null;
  return {
    id: v.id,
    sectionId: v.sectionId,
    section: str(v.section),
    lineIndex: num(v.lineIndex),
    lineText: str(v.lineText),
    firstChar: str(v.firstChar),
    romanizedFirst: str(v.romanizedFirst),
    initialLetter: str(v.initialLetter).toUpperCase().slice(0, 1),
    startingChord: str(v.startingChord),
  };
}

function validateProgress(v: unknown): Song['progress'] {
  if (!isObj(v)) return undefined;
  const pick = <T extends string>(x: unknown, ok: readonly T[]) => (ok.includes(x as T) ? (x as T) : undefined);
  const p: NonNullable<Song['progress']> = {};
  const heard = pick(v.heard, ['new', 'some', 'well'] as const);
  const guitar = pick(v.guitar, ['no', 'learning', 'yes'] as const);
  const vocals = pick(v.vocals, ['no', 'learning', 'yes'] as const);
  if (heard) p.heard = heard;
  if (guitar) p.guitar = guitar;
  if (vocals) p.vocals = vocals;
  return Object.keys(p).length ? p : undefined;
}

export function validateSong(v: unknown): Song | null {
  if (!isObj(v) || typeof v.id !== 'string' || typeof v.title !== 'string' || !Array.isArray(v.sections)) return null;
  const now = Date.now();
  return {
    id: v.id,
    title: v.title,
    artist: str(v.artist),
    language: LANGUAGES.includes(v.language as never) ? (v.language as Song['language']) : 'Other',
    script: (['traditional', 'simplified', 'latin', 'japanese', 'hangul', 'thai', 'mixed'] as const).includes(v.script as never)
      ? (v.script as Song['script'])
      : 'mixed',
    romanizationSystem: ROMANIZATION_SYSTEMS.includes(v.romanizationSystem as never)
      ? (v.romanizationSystem as Song['romanizationSystem'])
      : 'other',
    originalKey: str(v.originalKey, 'C'),
    capo: Math.max(0, Math.min(12, Math.round(num(v.capo)))),
    bpm: typeof v.bpm === 'number' ? v.bpm : undefined,
    timeSignature: typeof v.timeSignature === 'string' ? v.timeSignature : undefined,
    tags: strArr(v.tags),
    playlistIds: strArr(v.playlistIds),
    progressions: strArr(v.progressions),
    sections: v.sections.map(section).filter((s): s is SongSection => s !== null),
    entryPoints: Array.isArray(v.entryPoints) ? v.entryPoints.map(entry).filter((e): e is EntryPoint => e !== null) : [],
    notes: typeof v.notes === 'string' ? v.notes : undefined,
    source: typeof v.source === 'string' ? v.source : undefined,
    archivedAt: typeof v.archivedAt === 'number' ? v.archivedAt : undefined,
    progress: validateProgress(v.progress),
    createdAt: num(v.createdAt, now),
    updatedAt: num(v.updatedAt, now),
  };
}

function playlist(v: unknown): Playlist | null {
  if (!isObj(v) || typeof v.id !== 'string' || typeof v.name !== 'string') return null;
  const now = Date.now();
  return {
    id: v.id,
    name: v.name,
    description: typeof v.description === 'string' ? v.description : undefined,
    songIds: strArr(v.songIds),
    archivedAt: typeof v.archivedAt === 'number' ? v.archivedAt : undefined,
    createdAt: num(v.createdAt, now),
    updatedAt: num(v.updatedAt, now),
  };
}

function medley(v: unknown): Medley | null {
  if (!isObj(v) || typeof v.id !== 'string' || typeof v.name !== 'string' || !Array.isArray(v.parts)) return null;
  const now = Date.now();
  return {
    id: v.id,
    name: v.name,
    ...(typeof v.description === 'string' ? { description: v.description } : {}),
    key: str(v.key, 'C'),
    capo: Math.max(0, Math.min(11, num(v.capo))),
    ...(typeof v.progression === 'string' ? { progression: v.progression } : {}),
    parts: v.parts
      .filter(isObj)
      .filter((p) => typeof p.id === 'string' && typeof p.songId === 'string' && typeof p.sectionId === 'string')
      .map((p) => ({ id: p.id as string, songId: p.songId as string, sectionId: p.sectionId as string })),
    createdAt: num(v.createdAt, now),
    updatedAt: num(v.updatedAt, now),
  };
}

function artistAlias(v: unknown): ArtistAlias | null {
  if (!isObj(v) || typeof v.id !== 'string' || !Array.isArray(v.names)) return null;
  const names = [...new Set(v.names.filter((n): n is string => typeof n === 'string' && n.trim() !== '').map((n) => n.trim()))];
  return names.length >= 2 ? { id: v.id, names, updatedAt: num(v.updatedAt, Date.now()) } : null;
}

function practiceDay(v: unknown): PracticeDay | null {
  if (!isObj(v) || typeof v.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v.date)) return null;
  const songIds = Array.isArray(v.songIds) ? v.songIds.filter((x): x is string => typeof x === 'string') : [];
  return { date: v.date, seconds: Math.max(0, Math.min(86_400, num(v.seconds))), songIds, updatedAt: num(v.updatedAt, Date.now()) };
}

function prefs(v: unknown): SongPrefs | null {
  if (!isObj(v) || typeof v.songId !== 'string') return null;
  return { songId: v.songId, transpose: num(v.transpose), capo: num(v.capo), updatedAt: num(v.updatedAt) };
}

export function validateBackup(data: unknown): { backup: LibraryBackup; warnings: string[] } {
  if (!isObj(data) || data.format !== 'fretbook-backup') {
    throw new Error('This file is not a Fretbook backup (missing "format": "fretbook-backup").');
  }
  if (data.version !== 1) throw new Error(`Unsupported backup version: ${String(data.version)}.`);
  const warnings: string[] = [];
  const pick = <T,>(arr: unknown, fn: (v: unknown) => T | null, label: string): T[] => {
    if (!Array.isArray(arr)) return [];
    const out = arr.map(fn).filter((x): x is T => x !== null);
    if (out.length < arr.length) warnings.push(`${arr.length - out.length} invalid ${label} skipped.`);
    return out;
  };
  const songs = pick(data.songs, validateSong, 'song(s)');
  const songIds = new Set(songs.map((s) => s.id));
  const playlists = pick(data.playlists, playlist, 'playlist(s)');
  return {
    backup: {
      format: 'fretbook-backup',
      version: 1,
      exportedAt: str(data.exportedAt),
      songs,
      playlists,
      prefs: pick(data.prefs, prefs, 'preference record(s)').filter((p) => songIds.has(p.songId)),
      medleys: pick(data.medleys, medley, 'medley(s)'),
      artistAliases: pick(data.artistAliases, artistAlias, 'artist alias(es)'),
      practice: pick(data.practice, practiceDay, 'practice day(s)'),
    },
    warnings,
  };
}
