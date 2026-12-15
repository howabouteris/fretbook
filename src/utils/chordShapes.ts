import { parseChord } from './chords';

/** One way to play a chord, in the shape of @tombatossals/chords-db (MIT). */
export interface ChordPosition {
  /** Low E to high E. -1 = don't play, 0 = open, n = fret relative to baseFret. */
  frets: number[];
  /** 0 = no finger, 1–4 = index to little finger. */
  fingers: number[];
  /** Fret shown at the top of the diagram. */
  baseFret: number;
  /** Relative frets held down by one finger across several strings. */
  barres: number[];
}

export interface GuitarDb {
  chords: Record<string, Array<{ key: string; suffix: string; positions: ChordPosition[] }>>;
}

export interface ChordLookup {
  /** The name of the shape shown, e.g. "Am7" when "Am7/G" has no shape of its own. */
  shown: string;
  positions: ChordPosition[];
  /** Bass note to add yourself, when the slash chord isn't in the database. */
  bassNote?: string;
}

// The database's own key names (it uses C#, Eb, F#, Ab, Bb).
const DB_KEY = ['C', 'Csharp', 'D', 'Eb', 'E', 'F', 'Fsharp', 'G', 'Ab', 'A', 'Bb', 'B'];
const SHOWN_KEY = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];

// Lead-sheet qualities -> database suffixes. Order doesn't matter: lookups are exact.
const QUALITY: Record<string, string> = {
  '': 'major', M: 'major', maj: 'major',
  m: 'minor', min: 'minor', '-': 'minor',
  '7': '7', dom7: '7',
  m7: 'm7', min7: 'm7', '-7': 'm7',
  maj7: 'maj7', M7: 'maj7', 'Δ': 'maj7', 'Δ7': 'maj7', ma7: 'maj7',
  dim: 'dim', '°': 'dim', o: 'dim',
  dim7: 'dim7', '°7': 'dim7', o7: 'dim7',
  aug: 'aug', '+': 'aug', '#5': 'aug',
  sus: 'sus4', sus4: 'sus4', sus2: 'sus2', '2': 'sus2',
  '7sus4': '7sus4', '7sus': '7sus4',
  '6': '6', m6: 'm6', '69': '69', '6/9': '69', m69: 'm69',
  '9': '9', m9: 'm9', maj9: 'maj9', M9: 'maj9',
  '11': '11', m11: 'm11', maj11: 'maj11',
  '13': '13', maj13: 'maj13',
  add9: 'add9', add2: 'add9', madd9: 'madd9', madd2: 'madd9', 'm(add9)': 'madd9', '(add9)': 'add9',
  m7b5: 'm7b5', 'ø': 'm7b5', 'ø7': 'm7b5', 'm7(b5)': 'm7b5',
  mmaj7: 'mmaj7', mM7: 'mmaj7', 'm(maj7)': 'mmaj7', 'mΔ7': 'mmaj7', mmaj9: 'mmaj9',
  '7b5': '7b5', '7b9': '7b9', '7#9': '7#9', aug7: 'aug7', '7#5': 'aug7', '+7': 'aug7', '9#11': '9#11',
};

/**
 * Find fingerings for a chord name as written in a song (already transposed for capo).
 * Slash chords use their own shape when the database has one (C/E, Am/G…); otherwise the
 * chord without the bass is shown, with the bass note to add.
 */
export function lookupChord(db: GuitarDb, name: string): ChordLookup | null {
  const c = parseChord(name);
  if (!c) return null;
  const suffix = QUALITY[c.quality];
  if (!suffix) return null;
  const list = db.chords[DB_KEY[c.root]!] ?? [];
  const base = SHOWN_KEY[c.root]! + (suffix === 'major' ? '' : suffix === 'minor' ? 'm' : c.quality);
  if (c.bass !== undefined && c.bass !== c.root) {
    const slash = suffix === 'major' ? `/${SHARP[c.bass]}` : suffix === 'minor' ? `m/${SHARP[c.bass]}` : null;
    const flatSlash = suffix === 'major' ? `/${SHOWN_KEY[c.bass]}` : suffix === 'minor' ? `m/${SHOWN_KEY[c.bass]}` : null;
    const hit = list.find((x) => x.suffix === slash || x.suffix === flatSlash);
    if (hit) return { shown: name, positions: hit.positions };
    const plain = list.find((x) => x.suffix === suffix);
    return plain ? { shown: base, positions: plain.positions, bassNote: SHOWN_KEY[c.bass] } : null;
  }
  const hit = list.find((x) => x.suffix === suffix);
  return hit ? { shown: name, positions: hit.positions } : null;
}

let dbPromise: Promise<GuitarDb> | null = null;
/** Loads the chord database once, on first use (about 240 KB, cached for offline use afterwards). */
export function loadGuitarDb(): Promise<GuitarDb> {
  dbPromise ??= import('@tombatossals/chords-db/lib/guitar.json').then((m) => (m.default ?? m) as unknown as GuitarDb);
  return dbPromise;
}
