import type { Song } from '../types/song';
import type { LibraryFilters } from '../context/FiltersContext';
import { simplifierReady, simplifyForSearch } from './chinese';
import { matchProgression } from './progressions';
import { matchProgress } from './progress';
import { normaliseForSearch } from './text';
import { aliasText, songHasArtist, type AliasIndex } from './artists';

const cache = new WeakMap<Song, string>();

/** One normalised haystack per song: title, artist, tags, lyrics (simplified) and romanisation (tone-stripped). */
function haystack(song: Song): string {
  const hit = cache.get(song);
  if (hit) return hit;
  const lyrics = song.sections.map((s) => s.lines.map((l) => l.tokens.map((t) => t.text).join('')).join(' ')).join(' ');
  const roman = song.sections.map((s) => s.lines.map((l) => l.tokens.map((t) => t.romanized ?? '').join(' ')).join(' ')).join(' ');
  const raw = [song.title, song.artist, song.tags.join(' '), song.language, lyrics, roman].join(' \u0000 ');
  const value = normaliseForSearch(simplifyForSearch(raw)) + ' ' + normaliseForSearch(roman).replace(/\s+/g, '');
  if (simplifierReady()) cache.set(song, value);
  return value;
}

export function filterSongs(songs: Song[], f: LibraryFilters, aliases?: AliasIndex): Song[] {
  const terms = normaliseForSearch(simplifyForSearch(f.query)).split(' ').filter(Boolean);
  return songs.filter((s) => {
    if (f.languages.length && !f.languages.includes(s.language)) return false;
    if (f.tag && !s.tags.includes(f.tag)) return false;
    if (f.artist && !songHasArtist(s, f.artist, aliases)) return false;
    if (f.progress && !matchProgress(s, f.progress)) return false;
    if (f.progression && !matchProgression(s, f.progression, f.includeRotations)) return false;
    if (!terms.length) return true;
    const extra = aliasText(s, aliases);
    const h = extra ? haystack(s) + ' ' + normaliseForSearch(simplifyForSearch(extra)) : haystack(s);
    return terms.every((t) => h.includes(t));
  });
}
