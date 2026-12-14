import type { Medley, MedleyPart, Song, SongSection } from '../types/song';
import { majorTonic, parseKey, shapeKey, transposeChord, transposeKey } from './chords';
import { matchProgression } from './progressions';
import { uid } from './text';

const mod12 = (n: number) => ((n % 12) + 12) % 12;

/** Shape key the whole medley is played in: its sounding key moved down by its capo. */
export const medleyShapeKey = (m: Pick<Medley, 'key' | 'capo'>) => shapeKey(m.key, m.capo);

/**
 * Semitones a song moves to sound in `targetKey`, from -5 to +6 (the closest way).
 * Minor keys count as their relative major, so a song in Am fits a medley in C with no change.
 */
export function keyShift(fromKey: string, targetKey: string): number {
  const a = parseKey(fromKey);
  const b = parseKey(targetKey);
  if (!a || !b) return 0;
  const d = mod12(majorTonic(b) - majorTonic(a));
  return d > 6 ? d - 12 : d;
}

/** A song's section with its chords moved from the song's own shapes into the medley's shapes. */
export function transposeSection(song: Song, section: SongSection, m: Pick<Medley, 'key' | 'capo'>): SongSection {
  const target = medleyShapeKey(m);
  const shift = keyShift(shapeKey(song.originalKey, song.capo), target);
  if (!shift) return section;
  return {
    ...section,
    lines: section.lines.map((l) => ({ ...l, tokens: l.tokens.map((t) => (t.chord ? { ...t, chord: transposeChord(t.chord, shift, target) } : t)) })),
  };
}

export interface ResolvedPart {
  part: MedleyPart;
  song?: Song;
  section?: SongSection;
  /** How far the song moved to reach the medley key (sounding semitones). */
  shift: number;
}

export function resolveParts(m: Medley, songsById: Map<string, Song>): ResolvedPart[] {
  return m.parts.map((part) => {
    const song = songsById.get(part.songId);
    const section = song?.sections.find((s) => s.id === part.sectionId);
    return { part, song, section, shift: song ? keyShift(song.originalKey, m.key) : 0 };
  });
}

/**
 * The medley as one playable song: each part becomes a section labelled with its song,
 * chords already in the medley's key. Parts whose song or section is gone are left out.
 */
export function buildMedleySong(m: Medley, songsById: Map<string, Song>): Song {
  const resolved = resolveParts(m, songsById).filter((r): r is Required<ResolvedPart> => !!r.song && !!r.section);
  const first = resolved[0]?.song;
  return {
    id: `medley:${m.id}`,
    title: m.name,
    artist: '',
    language: first?.language ?? 'Other',
    script: first?.script ?? 'mixed',
    romanizationSystem: resolved.find((r) => r.song.romanizationSystem !== 'none')?.song.romanizationSystem ?? 'none',
    originalKey: m.key,
    capo: m.capo,
    tags: [],
    playlistIds: [],
    progressions: m.progression ? [m.progression] : [],
    sections: resolved.map(({ part, song, section }) => ({
      ...transposeSection(song, section, m),
      id: part.id,
      label: `${song.title} · ${section.label}`,
    })),
    entryPoints: [],
    createdAt: m.createdAt,
    updatedAt: m.updatedAt,
  };
}

/** The key most parts are already in (ties go to the earliest), so the fewest songs move. */
export function mostCommonKey(songs: Song[]): string | undefined {
  const counts = new Map<string, number>();
  for (const s of songs) if (parseKey(s.originalKey)) counts.set(s.originalKey, (counts.get(s.originalKey) ?? 0) + 1);
  let best: string | undefined;
  for (const [k, n] of counts) if (!best || n > counts.get(best)!) best = k;
  return best;
}

/** Move a sounding key by semitones, keeping minor/major. */
export const shiftKey = (key: string, semitones: number) => transposeKey(key, semitones);

export interface PieceCandidate {
  song: Song;
  section: SongSection;
}

/** Every section in these songs whose chords contain the progression. */
export function findPieces(songs: Song[], progression: string, includeRotations: boolean): PieceCandidate[] {
  const out: PieceCandidate[] = [];
  for (const song of songs) {
    const m = matchProgression(song, progression, includeRotations);
    if (!m) continue;
    for (const id of m.sectionIds) {
      const section = song.sections.find((s) => s.id === id);
      if (section) out.push({ song, section });
    }
  }
  return out;
}

/** How well you know a song, from your progress marks. Higher is better; songs you haven't heard score lowest. */
function familiarity(song: Song): number {
  const p = song.progress ?? {};
  let score = 0;
  if (p.vocals === 'yes') score += 3;
  else if (p.vocals === 'learning') score += 2;
  if (p.guitar === 'yes') score += 1;
  if (p.heard === 'well') score += 1;
  if (p.heard === 'new') score -= 5;
  return score;
}

const SECTION_PREFERENCE: Record<SongSection['type'], number> = {
  chorus: 0,
  verse: 1,
  'pre-chorus': 2,
  bridge: 3,
  other: 4,
  outro: 5,
  intro: 6,
  interlude: 7,
};

/**
 * Draft a medley: one matching piece per song (choruses first), favouring songs you
 * know and leaving out ones you've marked as not heard yet, unless there aren't enough.
 * `random` is injectable so tests are repeatable.
 */
export function suggestParts(songs: Song[], progression: string, count: number, includeRotations: boolean, random: () => number = Math.random): MedleyPart[] {
  const bySong = new Map<string, PieceCandidate[]>();
  for (const c of findPieces(songs, progression, includeRotations)) bySong.set(c.song.id, [...(bySong.get(c.song.id) ?? []), c]);
  const picks = [...bySong.values()].map((cands) => {
    const best = [...cands].sort((a, b) => SECTION_PREFERENCE[a.section.type] - SECTION_PREFERENCE[b.section.type])[0]!;
    return { ...best, score: familiarity(best.song) + random() * 1.5 };
  });
  picks.sort((a, b) => b.score - a.score);
  return picks.slice(0, count).map((p) => ({ id: uid('mp_'), songId: p.song.id, sectionId: p.section.id }));
}
