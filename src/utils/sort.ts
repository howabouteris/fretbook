import type { Song } from '../types/song';
import { hasTooManyEntryPoints } from './entryPoints';

/** Same value as AI_CHECK_TAG in services/bulkFill (not imported, to keep this file free of browser-only code). */
const AI_CHECK_TAG_NAME = 'ai-check';

export const SORT_OPTIONS = [
  { value: 'title', label: 'Title A–Z' },
  { value: 'artist', label: 'Artist A–Z' },
  { value: 'added', label: 'Newest added' },
  { value: 'edited', label: 'Recently edited' },
  { value: 'known', label: 'Know best first' },
  { value: 'learn', label: 'Still learning first' },
  { value: 'todo', label: 'Needs work first' },
] as const;
export type SortMode = (typeof SORT_OPTIONS)[number]['value'];

// Chinese sorts by pinyin, numbers naturally (2 before 10).
const collator = new Intl.Collator(['zh-Hans-u-co-pinyin', 'en'], { sensitivity: 'base', numeric: true });

// The first character (in pinyin order) of each initial letter. Pinyin has no I, U or V initials.
const PINYIN_BOUNDS = '阿八嚓哒妸发旮哈讥咔垃妈拏噢妑七呥仨他屲夕丫帀';
const PINYIN_LETTERS = 'ABCDEFGHJKLMNOPQRSTWXYZ';
const HAN = /\p{Script=Han}/u;

/** A–Z bucket for a title: the Latin letter, or the pinyin initial of a Chinese character. '#' for anything else. */
export function sortLetter(text: string): string {
  const ch = [...text.trim()].find((c) => /[\p{L}\p{N}]/u.test(c)) ?? '';
  if (/[a-z]/i.test(ch)) return ch.toUpperCase();
  if (!HAN.test(ch)) return /\p{N}/u.test(ch) ? '0' : '#';
  let letter = '#';
  for (let i = 0; i < PINYIN_BOUNDS.length; i++) if (collator.compare(ch, PINYIN_BOUNDS[i]!) >= 0) letter = PINYIN_LETTERS[i]!;
  return letter;
}

/** English and Chinese mixed by first letter (爱情转移 next to Always Online), then pinyin/alphabetical. */
export const byText = (a: string, b: string) => {
  // Titles with no A–Z letter (kana, Hangul, symbols) go after Z.
  const la = sortLetter(a).replace('#', '~');
  const lb = sortLetter(b).replace('#', '~');
  return la === lb ? collator.compare(a, b) : la < lb ? -1 : 1;
};
const byTitle = (a: Song, b: Song) => byText(a.title, b.title);

const SKILL = { yes: 2, learning: 1, no: 0 } as const;
const HEARD = { well: 2, some: 1, new: 0 } as const;
/** Higher = you know it better. Unrated parts count as zero. */
export function knowScore(s: Song): number {
  const p = s.progress ?? {};
  return (p.vocals ? SKILL[p.vocals] : 0) * 3 + (p.guitar ? SKILL[p.guitar] : 0) * 3 + (p.heard ? HEARD[p.heard] : 0);
}
const isLearning = (s: Song) => s.progress?.guitar === 'learning' || s.progress?.vocals === 'learning';
/** 0 = no lyrics yet, 1 = AI result to check, 2 = too many entry points, 3 = fine. */
const workRank = (s: Song) => (!s.sections.length ? 0 : s.tags.includes(AI_CHECK_TAG_NAME) ? 1 : hasTooManyEntryPoints(s) ? 2 : 3);

export function sortSongs(songs: Song[], mode: SortMode): Song[] {
  const out = [...songs];
  const then = (cmp: (a: Song, b: Song) => number) => (a: Song, b: Song) => cmp(a, b) || byTitle(a, b);
  switch (mode) {
    case 'artist':
      // Songs with no artist go last.
      return out.sort(then((a, b) => Number(!a.artist) - Number(!b.artist) || byText(a.artist, b.artist)));
    case 'added':
      return out.sort(then((a, b) => b.createdAt - a.createdAt));
    case 'edited':
      return out.sort(then((a, b) => b.updatedAt - a.updatedAt));
    case 'known':
      return out.sort(then((a, b) => knowScore(b) - knowScore(a)));
    case 'learn':
      return out.sort(then((a, b) => Number(isLearning(b)) - Number(isLearning(a))));
    case 'todo':
      return out.sort(then((a, b) => workRank(a) - workRank(b)));
    default:
      return out.sort(byTitle);
  }
}
