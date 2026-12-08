import type { Song } from '../types/song';
import { chordDegree, shapeKey } from './chords';

export const CANON = '1-5-6-3-4-1-4-5';

export const PRESET_PROGRESSIONS: Array<{ label: string; value: string; hint: string }> = [
  { label: '4-5-3-6', value: '4-5-3-6', hint: 'Royal Road (王道進行)' },
  { label: '1-5-6-4', value: '1-5-6-4', hint: 'Axis / “four chords”' },
  { label: '6-4-1-5', value: '6-4-1-5', hint: 'Sensitive female' },
  { label: '1-6-4-5', value: '1-6-4-5', hint: 'Doo-wop / 50s' },
  { label: 'Canon', value: CANON, hint: 'Pachelbel 卡農' },
];

/** Normalise user input like "IV V iii vi", "4 5 3 6", "4536" or "canon" into "4-5-3-6". */
export function normaliseProgression(input: string): string {
  const raw = input.trim().toLowerCase();
  if (!raw) return '';
  if (raw === 'canon' || raw === '卡農' || raw === '卡农') return CANON;
  const roman: Record<string, string> = { i: '1', ii: '2', iii: '3', iv: '4', v: '5', vi: '6', vii: '7' };
  let parts: string[];
  if (/^[1-7]+$/.test(raw)) parts = raw.split('');
  else parts = raw.split(/[\s\-–—,>|]+/).filter(Boolean);
  const out = parts.map((p) => {
    const m = /^([b#]?)(vii|iii|vi|iv|ii|v|i|[1-7])/.exec(p);
    if (!m) return '';
    const deg = roman[m[2]!] ?? m[2]!;
    return (m[1] ?? '') + deg;
  });
  return out.filter(Boolean).join('-');
}

export function progressionParts(p: string): string[] {
  return normaliseProgression(p).split('-').filter(Boolean);
}

/** True if `needle` occurs contiguously in `hay` (optionally treating hay as a loop). */
export function containsSequence(hay: string[], needle: string[], cyclic: boolean): boolean {
  if (!needle.length || needle.length > hay.length * (cyclic ? 2 : 1)) return false;
  const h = cyclic ? [...hay, ...hay.slice(0, needle.length - 1)] : hay;
  outer: for (let i = 0; i + needle.length <= h.length; i++) {
    for (let j = 0; j < needle.length; j++) if (h[i + j] !== needle[j]) continue outer;
    return true;
  }
  return false;
}

/** All rotations of a loop progression, e.g. 1-5-6-4 -> 5-6-4-1, 6-4-1-5, 4-1-5-6. */
export function rotations(p: string[]): string[][] {
  return p.map((_, i) => [...p.slice(i), ...p.slice(0, i)]);
}

/** Degrees of the chords in a section, with consecutive repeats collapsed. */
export function sectionDegrees(song: Song, sectionId: string): string[] {
  const key = shapeKey(song.originalKey, song.capo);
  const section = song.sections.find((s) => s.id === sectionId);
  if (!section) return [];
  const out: string[] = [];
  for (const line of section.lines)
    for (const t of line.tokens) {
      if (!t.chord) continue;
      const d = chordDegree(t.chord, key);
      if (d && out[out.length - 1] !== d) out.push(d);
    }
  return out;
}

export interface ProgressionMatch {
  songId: string;
  /** Section ids where the progression was found in the actual chords. */
  sectionIds: string[];
  /** True when the song is explicitly tagged with the progression. */
  tagged: boolean;
}

export function matchProgression(song: Song, query: string, includeRotations: boolean): ProgressionMatch | null {
  const needle = progressionParts(query);
  if (needle.length < 2) return null;
  const needles = includeRotations ? rotations(needle) : [needle];
  const tagged = song.progressions.some((p) => {
    const parts = progressionParts(p);
    return needles.some((n) => containsSequence(parts, n, true));
  }) || song.sections.some((s) => s.progression && needles.some((n) => containsSequence(progressionParts(s.progression!), n, true)));
  const sectionIds = song.sections
    .filter((s) => needles.some((n) => containsSequence(sectionDegrees(song, s.id), n, false)))
    .map((s) => s.id);
  if (!tagged && !sectionIds.length) return null;
  return { songId: song.id, sectionIds, tagged };
}

/** Suggest progression tags for a song from its chords (for the editor / assistant). */
export function detectProgressions(song: Song): string[] {
  const found = new Set<string>();
  const candidates = PRESET_PROGRESSIONS.map((p) => p.value).concat(['1-4-5-1', '1-4-1-5', '2-5-1', '1-6-2-5', '6-4-5-1', '4-5-6-1']);
  for (const s of song.sections) {
    const degrees = sectionDegrees(song, s.id);
    for (const c of candidates) if (containsSequence(degrees, progressionParts(c), false)) found.add(c);
  }
  return [...found];
}
