/** Unicode-aware text helpers shared by the parser, search and Game Mode. */

const HAN_RE = /\p{Script=Han}/u;
const KANA_RE = /[\p{Script=Hiragana}\p{Script=Katakana}]/u;
const HANGUL_RE = /\p{Script=Hangul}/u;
const PUNCT_ONLY_RE = /^[\p{P}\p{S}\s]*$/u;

export const isHan = (ch: string) => HAN_RE.test(ch);
export const isKana = (ch: string) => KANA_RE.test(ch);
export const isHangul = (ch: string) => HANGUL_RE.test(ch);
export const isCjk = (ch: string) => isHan(ch) || isKana(ch) || isHangul(ch);
export const isPunctuationOnly = (s: string) => PUNCT_ONLY_RE.test(s);

/** Strip tone marks/diacritics and tone numbers: "hǎo" -> "hao", "jyut6" -> "jyut", "lo̍h" -> "loh". */
export function stripTones(s: string): string {
  return s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/ⁿ/g, 'nn')
    .replace(/[0-9]/g, '')
    .toLowerCase();
}

/** First A–Z letter of a romanised word, or '' if none. */
export function initialLetterOf(s: string): string {
  const m = /[a-z]/.exec(stripTones(s));
  return m ? m[0].toUpperCase() : '';
}

/** Display width for chords-over-lyrics column math (East Asian wide chars count as 2). */
export function displayWidth(ch: string): number {
  const cp = ch.codePointAt(0) ?? 0;
  if (isCjk(ch)) return 2;
  if (cp >= 0xff01 && cp <= 0xff60) return 2; // full-width forms
  if (cp >= 0x3000 && cp <= 0x303f) return 2; // CJK punctuation
  return 1;
}

export function normaliseForSearch(s: string): string {
  return stripTones(s).replace(/[\p{P}\p{S}]/gu, ' ').replace(/\s+/g, ' ').trim();
}

export function uid(prefix = ''): string {
  const rnd = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36);
  return prefix + rnd;
}
