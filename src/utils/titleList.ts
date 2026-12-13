import type { Language, Song } from '../types/song';
import { DEFAULT_ROMANIZATION, defaultScript } from './languages';
import { uid } from './text';

export interface TitleEntry {
  title: string;
  artist: string;
}

// List markers from Google Docs, Keep checklists, numbered lists and Markdown.
const MARKER = /^(?:[-*+•·▪◦‣–—]|[☐☑☒✓✔✗□■]|\[[ xX✓]?\]|\d{1,3}[.)、:]|[（(]\d{1,3}[)）])\s*/u;
// "Title - Artist": spaced hyphen/dash or pipe, or any long dash (unspaced is fine for those).
const SEPARATOR = /\s+[-|/]\s+|\s*[–—－]\s*/u;

/** One song per line. Strips bullets and checkboxes, splits "Title - Artist", drops blanks and repeats. */
export function parseTitleList(text: string): TitleEntry[] {
  const seen = new Set<string>();
  const out: TitleEntry[] = [];
  for (const raw of text.split(/\r?\n/)) {
    let line = raw.trim();
    for (let i = 0; i < 3 && MARKER.test(line); i++) line = line.replace(MARKER, '').trim();
    if (!line) continue;
    const m = SEPARATOR.exec(line);
    const entry = m ? { title: line.slice(0, m.index).trim(), artist: line.slice(m.index + m[0].length).trim() } : { title: line, artist: '' };
    if (!entry.title) continue;
    const k = titleKey(entry.title, entry.artist);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(entry);
  }
  return out;
}

/** Loose identity for spotting songs already in the library. */
export function titleKey(title: string, artist = '') {
  const n = (s: string) => s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}]+/gu, '');
  return `${n(title)}|${n(artist)}`;
}

/** An empty song (no lyrics yet) to fill in later. */
export function placeholderSong({ title, artist }: TitleEntry, language: Language): Song {
  const now = Date.now();
  return {
    id: uid('song_'),
    title,
    artist,
    language,
    script: defaultScript(language),
    romanizationSystem: DEFAULT_ROMANIZATION[language],
    originalKey: 'C',
    capo: 0,
    tags: [],
    playlistIds: [],
    progressions: [],
    sections: [],
    entryPoints: [],
    createdAt: now,
    updatedAt: now,
  };
}
