import type { ArtistAlias, Song } from '../types/song';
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

/** `key` is an artistKey(); with aliases, any spelling of the artist matches. */
export function songHasArtist(song: Song, key: string, idx?: AliasIndex): boolean {
  const want = canonicalKey(key, idx, true);
  return splitArtists(song.artist).some((a) => canonicalKey(a, idx) === want);
}

export interface ArtistSummary {
  key: string;
  /** The alias group's chosen name, or else the spelling used most often in the library. */
  name: string;
  count: number;
  /** Other spellings linked to this artist. */
  aka: string[];
}

export function listArtists(songs: Song[], idx?: AliasIndex): ArtistSummary[] {
  const map = new Map<string, { count: number; spellings: Map<string, number> }>();
  for (const s of songs) {
    const seen = new Set<string>();
    for (const a of splitArtists(s.artist)) {
      const key = canonicalKey(a, idx);
      if (!key) continue;
      const e = map.get(key) ?? { count: 0, spellings: new Map() };
      if (!seen.has(key)) e.count++;
      seen.add(key);
      e.spellings.set(a, (e.spellings.get(a) ?? 0) + 1);
      map.set(key, e);
    }
  }
  return [...map]
    .map(([key, e]) => {
      const group = idx?.get(key);
      const name = group?.display ?? [...e.spellings].sort((x, y) => y[1] - x[1])[0]![0];
      const aka = group ? group.names.filter((n) => artistKey(n) !== artistKey(name)) : [];
      return { key, count: e.count, name, aka };
    })
    .sort((a, b) => byText(a.name, b.name));
}

// ---------------------------------------------------------------------------
// Aliases: one artist under several spellings (林俊杰 / JJ Lin).

export interface AliasEntry {
  /** Key of the name shown for the whole group. */
  canonKey: string;
  display: string;
  names: string[];
  groupId: string;
}
export type AliasIndex = Map<string, AliasEntry>;

export function buildAliasIndex(groups: ArtistAlias[] | undefined): AliasIndex {
  const idx: AliasIndex = new Map();
  for (const g of groups ?? []) {
    const display = g.names[0];
    if (!display) continue;
    const entry = { canonKey: artistKey(display), display, names: g.names, groupId: g.id };
    for (const n of g.names) idx.set(artistKey(n), entry);
  }
  return idx;
}

/** The key that stands for this artist, whichever spelling is used. */
export function canonicalKey(nameOrKey: string, idx?: AliasIndex, isKey = false): string {
  const k = isKey ? nameOrKey : artistKey(nameOrKey);
  return idx?.get(k)?.canonKey ?? k;
}

/** Other spellings to search on, e.g. "JJ Lin" for a song saved as 林俊杰. */
export function aliasText(song: Song, idx?: AliasIndex): string {
  if (!idx?.size) return '';
  return splitArtists(song.artist)
    .flatMap((a) => idx.get(artistKey(a))?.names ?? [])
    .join(' ');
}

/** Groups that share a spelling become one group. Earlier groups keep their id and display name. */
export function mergeAliasGroups(...lists: ArtistAlias[][]): ArtistAlias[] {
  const out: ArtistAlias[] = [];
  for (const g of lists.flat()) {
    const keys = new Set(g.names.map(artistKey));
    const hits = out.filter((o) => o.names.some((n) => keys.has(artistKey(n))));
    if (!hits.length) {
      out.push({ ...g, names: dedupe(g.names) });
      continue;
    }
    const [first, ...rest] = hits;
    first!.names = dedupe([...first!.names, ...rest.flatMap((r) => r.names), ...g.names]);
    first!.updatedAt = Math.max(first!.updatedAt, g.updatedAt, ...rest.map((r) => r.updatedAt));
    for (const r of rest) out.splice(out.indexOf(r), 1);
  }
  return out.filter((g) => g.names.length >= 2);
}

function dedupe(names: string[]): string[] {
  const seen = new Set<string>();
  return names.filter((n) => {
    const k = artistKey(n);
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

export interface AliasChange {
  put: ArtistAlias[];
  remove: string[];
}

function diff(before: ArtistAlias[], after: ArtistAlias[]): AliasChange {
  const ids = new Set(after.map((g) => g.id));
  return { put: after, remove: before.filter((g) => !ids.has(g.id)).map((g) => g.id) };
}

/** Say that `other` is the same artist as `name`. `name`'s spelling stays the one shown. */
export function linkArtists(groups: ArtistAlias[], name: string, other: string, newId: string, now = Date.now()): AliasChange {
  const cloned = groups.map((g) => ({ ...g, names: [...g.names] }));
  const own = cloned.find((g) => g.names.some((n) => artistKey(n) === artistKey(name)));
  const seed: ArtistAlias = own ? { ...own, names: [...own.names, other], updatedAt: now } : { id: newId, names: [name, other], updatedAt: now };
  const after = mergeAliasGroups([seed], cloned.filter((g) => g !== own));
  return diff(groups, after);
}

/** Take one spelling back out of its group. */
export function unlinkArtist(groups: ArtistAlias[], name: string, now = Date.now()): AliasChange {
  const k = artistKey(name);
  const after = groups
    .map((g) => (g.names.some((n) => artistKey(n) === k) ? { ...g, names: g.names.filter((n) => artistKey(n) !== k), updatedAt: now } : g))
    .filter((g) => g.names.length >= 2);
  return diff(groups, after);
}

/** Show this spelling for the whole group. */
export function showArtistAs(groups: ArtistAlias[], name: string, now = Date.now()): AliasChange {
  const k = artistKey(name);
  const after = groups.map((g) => {
    const hit = g.names.find((n) => artistKey(n) === k);
    return hit ? { ...g, names: [hit, ...g.names.filter((n) => n !== hit)], updatedAt: now } : g;
  });
  return diff(groups, after);
}
