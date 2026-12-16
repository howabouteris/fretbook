import type { Song } from '../types/song';
import { simplifyForSearch } from './chinese';
import { byText } from './sort';
import { normaliseForSearch } from './text';

// Between artists: 、 & ， , ; × feat. ft. featuring, and "/" (but not inside Latin names like AC/DC).
const SEPARATORS = /\s*(?:[、&＆,，;；×]|\s(?:feat\.?|ft\.?|featuring|x)\s)\s*|\s+[/／]\s+|(?<![A-Za-z])\s*[/／]\s*|\s*[/／]\s*(?![A-Za-z])/i;

/** "周杰伦 / 费玉清" -> ["周杰伦", "费玉清"]. Duets and features count for each artist. */
export function splitArtists(artist: string): string[] {
  return artist
    .split(SEPARATORS)
    .map((a) => a.trim())
    .filter(Boolean);
}

/** Matching key: case, spacing, punctuation and traditional/simplified differences ignored. */
export function artistKey(name: string): string {
  return normaliseForSearch(simplifyForSearch(name)).toLowerCase().replace(/\s+/g, '');
}

export function songHasArtist(song: Song, key: string): boolean {
  return splitArtists(song.artist).some((a) => artistKey(a) === key);
}

export interface ArtistSummary {
  key: string;
  /** The spelling used most often in the library. */
  name: string;
  count: number;
}

export function listArtists(songs: Song[]): ArtistSummary[] {
  const map = new Map<string, { count: number; spellings: Map<string, number> }>();
  for (const s of songs)
    for (const a of new Set(splitArtists(s.artist))) {
      const key = artistKey(a);
      if (!key) continue;
      const e = map.get(key) ?? { count: 0, spellings: new Map() };
      e.count++;
      e.spellings.set(a, (e.spellings.get(a) ?? 0) + 1);
      map.set(key, e);
    }
  return [...map].map(([key, e]) => ({ key, count: e.count, name: [...e.spellings].sort((x, y) => y[1] - x[1])[0]![0] })).sort((a, b) => byText(a.name, b.name));
}
