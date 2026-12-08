/** Chord parsing, transposition and Nashville-number helpers. Pure functions, no DOM. */

const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
const FLAT_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'] as const;
/** Conventional spelling in C / A minor: sharps for F# and C#, flats for Bb, Eb, Ab. */
const MIXED_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'] as const;

const LETTER_PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export type Spelling = 'sharp' | 'flat' | 'mixed';

export interface ParsedChord {
  root: number;
  quality: string;
  bass?: number;
}

const CHORD_RE = /^([A-G])([#b♯♭]?)([^/\s]*)(?:\/([A-G])([#b♯♭]?))?$/;

/** Valid quality suffixes are a loose superset of what lead sheets use. */
const QUALITY_RE = /^(?:m|min|maj|M|dim|aug|sus|add|\+|-|°|ø|Δ|\d|\(|\)|b|#|♭|♯|alt|no|omit|,)*$/;

function accidental(acc: string): number {
  if (acc === '#' || acc === '♯') return 1;
  if (acc === 'b' || acc === '♭') return -1;
  return 0;
}

const mod12 = (n: number) => ((n % 12) + 12) % 12;

export function parseNote(note: string): number | null {
  const m = /^([A-G])([#b♯♭]?)$/.exec(note.trim());
  if (!m) return null;
  return mod12(LETTER_PC[m[1]!]! + accidental(m[2] ?? ''));
}

export function parseChord(chord: string): ParsedChord | null {
  const m = CHORD_RE.exec(chord.trim());
  if (!m) return null;
  const quality = m[3] ?? '';
  if (!QUALITY_RE.test(quality)) return null;
  const root = mod12(LETTER_PC[m[1]!]! + accidental(m[2] ?? ''));
  const bass = m[4] ? mod12(LETTER_PC[m[4]]! + accidental(m[5] ?? '')) : undefined;
  return { root, quality, bass };
}

export function isChord(s: string): boolean {
  const t = s.trim();
  if (!t) return false;
  if (/^(N\.?C\.?|x|%)$/i.test(t)) return true;
  return parseChord(t) !== null;
}

export function noteName(pc: number, spelling: Spelling): string {
  const table = spelling === 'sharp' ? SHARP_NAMES : spelling === 'flat' ? FLAT_NAMES : MIXED_NAMES;
  return table[mod12(pc)]!;
}

export interface ParsedKey {
  tonic: number;
  minor: boolean;
}

export function parseKey(key: string): ParsedKey | null {
  const m = /^([A-G][#b♯♭]?)(m|min|minor)?$/.exec(key.trim());
  if (!m) return null;
  const tonic = parseNote(m[1]!);
  if (tonic === null) return null;
  return { tonic, minor: Boolean(m[2]) };
}

/** Pitch class of the relative major's tonic (used for Nashville numbering). */
export function majorTonic(key: ParsedKey): number {
  return key.minor ? mod12(key.tonic + 3) : key.tonic;
}

/** Choose a sensible accidental spelling for a key (by its relative major). */
export function spellingForKey(key: string): Spelling {
  const k = parseKey(key);
  if (!k) return 'mixed';
  const major = majorTonic(k);
  // Flat-side majors: F, Bb, Eb, Ab, Db, Gb
  if ([5, 10, 3, 8, 1, 6].includes(major)) return 'flat';
  if (major === 0) return 'mixed';
  return 'sharp';
}

export function transposeKey(key: string, semitones: number, preferFlatsOnTritone = false): string {
  const k = parseKey(key);
  if (!k) return key;
  const tonic = mod12(k.tonic + semitones);
  const major = k.minor ? mod12(tonic + 3) : tonic;
  // Pick key name: flat-side majors spelled with flats; Gb/F# ambiguity resolved by preference.
  // Minor keys follow their relative major (Dm -> F -> flats, Em -> G -> sharps).
  let spelling: Spelling = [5, 10, 3, 8, 1].includes(major) ? 'flat' : 'sharp';
  if (major === 6) spelling = preferFlatsOnTritone ? 'flat' : 'sharp';
  return noteName(tonic, spelling) + (k.minor ? 'm' : '');
}

/**
 * Transpose a single chord symbol. Unknown symbols (N.C., %, typos) pass through untouched.
 * `targetKey` (already transposed) decides sharps vs flats.
 */
export function transposeChord(chord: string, semitones: number, targetKey?: string): string {
  const parsed = parseChord(chord);
  if (!parsed) return chord;
  const spelling = targetKey ? spellingForKey(targetKey) : semitones < 0 ? 'flat' : 'sharp';
  const root = noteName(parsed.root + semitones, spelling);
  const bass = parsed.bass !== undefined ? '/' + noteName(parsed.bass + semitones, spelling) : '';
  return root + parsed.quality + bass;
}

/** Shape key = sounding key moved down by the capo. */
export function shapeKey(soundingKey: string, capo: number): string {
  return transposeKey(soundingKey, -capo);
}

export interface PerformanceShift {
  /** Semitones to apply to stored chord shapes. */
  shapeShift: number;
  /** Resulting sounding key after transposition. */
  soundingKey: string;
  /** Key the player's shapes are in, given the capo they are using now. */
  playedShapeKey: string;
}

/**
 * Stored chords are shapes at `song.capo`. If the player transposes by T and
 * uses capo C', shapes move by T - (C' - song.capo) so the sounding pitch is right.
 */
export function performanceShift(originalKey: string, storedCapo: number, transpose: number, playCapo: number): PerformanceShift {
  const soundingKey = transposeKey(originalKey, transpose);
  const shapeShift = transpose - (playCapo - storedCapo);
  const playedShapeKey = transposeKey(originalKey, transpose - playCapo);
  return { shapeShift, soundingKey, playedShapeKey };
}

/** Best capo (0–7) to play a sounding key with open-friendly shapes. */
export function suggestCapo(soundingKey: string): { capo: number; shapeKey: string } {
  const k = parseKey(soundingKey);
  if (!k) return { capo: 0, shapeKey: soundingKey };
  const friendlyMajor = [0, 7, 2, 9, 4]; // C G D A E
  const friendlyMinor = [9, 4, 2]; // Am Em Dm
  for (let capo = 0; capo <= 7; capo++) {
    const t = mod12(k.tonic - capo);
    if ((k.minor ? friendlyMinor : friendlyMajor).includes(t)) {
      return { capo, shapeKey: transposeKey(soundingKey, -capo) };
    }
  }
  return { capo: 0, shapeKey: soundingKey };
}

const DEGREE_BY_INTERVAL: Record<number, string> = {
  0: '1', 1: 'b2', 2: '2', 3: 'b3', 4: '3', 5: '4', 6: 'b5', 7: '5', 8: 'b6', 9: '6', 10: 'b7', 11: '7',
};

/** Nashville degree of a chord's root relative to the (relative major) key tonic. */
export function chordDegree(chord: string, key: string): string | null {
  const c = parseChord(chord);
  const k = parseKey(key);
  if (!c || !k) return null;
  return DEGREE_BY_INTERVAL[mod12(c.root - majorTonic(k))] ?? null;
}

/** Diatonic triads of a key (relative-major based), handy for quick insertion. */
export function diatonicChords(key: string): string[] {
  const k = parseKey(key);
  if (!k) return [];
  const t = majorTonic(k);
  const spelling = spellingForKey(key);
  const steps: Array<[number, string]> = [[0, ''], [2, 'm'], [4, 'm'], [5, ''], [7, ''], [9, 'm'], [11, 'dim']];
  return steps.map(([iv, q]) => noteName(t + iv, spelling) + q);
}

export const ALL_KEYS = [
  'C', 'C#', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B',
  'Cm', 'C#m', 'Dm', 'D#m', 'Ebm', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'Bbm', 'Bm',
];
