/**
 * Core data model for Fretbook.
 *
 * Design notes
 * - Lyrics are stored as structured sections -> lines -> tokens. A token is the
 *   smallest unit a chord can sit above: one Han character for Chinese
 *   languages, a word (or a hand-grouped phrase) for Latin, kana and Hangul.
 * - Romanisation is *stored* per token, so it never has to be regenerated
 *   offline and never drifts out of alignment with the chords.
 * - Chords are stored as the shapes you actually play with `song.capo` on.
 *   `song.originalKey` is the *sounding* key. Shape key = originalKey - capo.
 */

export const LANGUAGES = [
  'Mandarin',
  'Cantonese',
  'Hokkien',
  'Teochew',
  'Hakka',
  'Bahasa',
  'Japanese',
  'Korean',
  'Vietnamese',
  'Thai',
  'Spanish',
  'English',
  'Other',
] as const;
export type Language = (typeof LANGUAGES)[number];

export const ROMANIZATION_SYSTEMS = [
  'pinyin',
  'jyutping',
  'tai-lo',
  'peh-oe-ji',
  'peng-im',
  'romaji',
  'revised-romanization',
  'rtgs',
  'none',
  'other',
] as const;
export type RomanizationSystem = (typeof ROMANIZATION_SYSTEMS)[number];

/** Which written form the lyrics were entered in. */
export type ScriptVariant = 'traditional' | 'simplified' | 'latin' | 'japanese' | 'hangul' | 'thai' | 'mixed';

export const SECTION_TYPES = [
  'intro',
  'verse',
  'pre-chorus',
  'chorus',
  'bridge',
  'interlude',
  'outro',
  'other',
] as const;
export type SectionType = (typeof SECTION_TYPES)[number];

export interface LyricToken {
  /** Original characters/words exactly as entered (may include trailing space). */
  text: string;
  /** Stored phonetic reading (Pinyin, Jyutping, Romaji...). */
  romanized?: string;
  /** Chord shape sitting above the first character of this token. */
  chord?: string;
}

export interface LyricLine {
  tokens: LyricToken[];
  /**
   * True when this line begins a natural phrase (a valid 接歌 starting point).
   * Lines that continue a sentence from the previous line are `false`.
   */
  phraseStart: boolean;
}

/** How well you know a song by ear. */
export type Familiarity = 'new' | 'some' | 'well';
/** How far along you are with guitar or vocals. */
export type Skill = 'no' | 'learning' | 'yes';
/** Your own progress with a song. Each part is optional: unset means "not rated yet". */
export interface SongProgress {
  heard?: Familiarity;
  guitar?: Skill;
  vocals?: Skill;
}

export interface SongSection {
  id: string;
  /** Display label, e.g. "Verse 1", "Chorus". */
  label: string;
  type: SectionType;
  lines: LyricLine[];
  /** Optional hand-tagged progression for this section, e.g. "4-5-3-6". */
  progression?: string;
  /**
   * Set when this section is sung in a different language from the rest of the song, e.g. a Cantonese
   * chorus in a Mandarin song. It then gets that language's romanisation (Jyutping rather than Pinyin).
   * Unset means the song's own language.
   */
  language?: Language;
}

/** A pre-indexed valid place to start singing in Game Mode (接歌). */
export interface EntryPoint {
  id: string;
  sectionId: string;
  /** Section label at the time of indexing, e.g. "Chorus". */
  section: string;
  lineIndex: number;
  lineText: string;
  firstChar: string;
  romanizedFirst: string;
  /** Upper-case A–Z, derived from the romanised first syllable/word. */
  initialLetter: string;
  /** Chord shape at (or nearest before) the start of the line, untransposed. */
  startingChord: string;
}

export interface Song {
  id: string;
  title: string;
  artist: string;
  language: Language;
  script: ScriptVariant;
  romanizationSystem: RomanizationSystem;
  /** Sounding key, e.g. "G", "Bb", "F#m". */
  originalKey: string;
  /** Capo fret the stored chord shapes assume. */
  capo: number;
  bpm?: number;
  timeSignature?: string;
  tags: string[];
  /** Denormalised for filtering; `Playlist.songIds` holds the order. */
  playlistIds: string[];
  /** Nashville-number progressions relative to the shape key, e.g. "1-5-6-4". */
  progressions: string[];
  sections: SongSection[];
  entryPoints: EntryPoint[];
  notes?: string;
  source?: string;
  /** Set when archived: hidden from Library, search and Game Mode, kept in backups and playlists. */
  archivedAt?: number;
  progress?: SongProgress;
  createdAt: number;
  updatedAt: number;
}

export interface Playlist {
  id: string;
  name: string;
  description?: string;
  /** Ordered song ids (setlist order). */
  songIds: string[];
  /** Set when archived: hidden from the sidebar, restorable from the Archive page. */
  archivedAt?: number;
  createdAt: number;
  updatedAt: number;
}

/** One piece of a medley: a section of a song, linked (edits to the song show up here). */
export interface MedleyPart {
  id: string;
  songId: string;
  sectionId: string;
}

/** A medley / mashup: sections from different songs, all played in one shared key. */
export interface Medley {
  id: string;
  name: string;
  description?: string;
  /** Sounding key every part is transposed to. */
  key: string;
  /** Capo for the whole medley (chord shapes follow it). */
  capo: number;
  /** Progression the medley was built around, e.g. the Canon. Informational. */
  progression?: string;
  parts: MedleyPart[];
  createdAt: number;
  updatedAt: number;
}

/** Per-song performance preferences, remembered between sessions. */
export interface SongPrefs {
  songId: string;
  transpose: number;
  /** Capo the player is using right now (shapes adjust to keep the sounding key). */
  capo: number;
  updatedAt: number;
}

/** Flattened row in the Game Mode index table. */
export interface EntryIndexRow extends EntryPoint {
  songId: string;
  language: Language;
}

/** Time spent with songs open on one local calendar day ("YYYY-MM-DD"). */
export interface PracticeDay {
  date: string;
  seconds: number;
  songIds: string[];
  updatedAt: number;
}

/** Spellings of one artist, e.g. ["林俊杰", "JJ Lin"]. The first is the name shown. */
export interface ArtistAlias {
  id: string;
  names: string[];
  updatedAt: number;
}

export interface LibraryBackup {
  format: 'fretbook-backup';
  version: 1;
  exportedAt: string;
  songs: Song[];
  playlists: Playlist[];
  prefs: SongPrefs[];
  /** Added later; older backups have none. */
  medleys?: Medley[];
  artistAliases?: ArtistAlias[];
  practice?: PracticeDay[];
}

export type ImportMode = 'merge' | 'overwrite';

export interface ImportReport {
  mode: ImportMode;
  songsAdded: number;
  songsUpdated: number;
  songsSkipped: number;
  playlistsAdded: number;
  playlistsUpdated: number;
  medleysAdded?: number;
  warnings: string[];
}
