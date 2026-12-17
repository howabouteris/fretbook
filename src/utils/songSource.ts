/**
 * Plain-text song source format <-> structured sections.
 *
 * The editor works on a compact, keyboard-friendly text format (a superset of
 * ChordPro's inline chords):
 *
 *   [Verse 1]                 section header (also "Chorus:", "## Bridge", {soc})
 *   [Chorus | Cantonese]      a section sung in another language than the song (gets its romanisation)
 *   [G]好一朵美[D]麗的茉莉花     lyric line with inline chords
 *   @ hǎo yì duǒ měi lì de mò lì huā   stored romanisation for the line above
 *   ~ continues the sentence    "~" marks a line that is NOT a phrase start
 *   さくら|さくら               "|" forces a token break (Japanese/Korean grouping)
 *
 * Han characters become one token each for Chinese-family languages so a
 * chord can sit above any syllable. Latin, kana and Hangul split on spaces and "|".
 */
import { LANGUAGES, type Language, type LyricLine, type LyricToken, type SectionType, type SongSection } from '../types/song';
import { isChord } from './chords';
import { displayWidth, isHan, isPunctuationOnly } from './text';

export const CHINESE_LANGUAGES: Language[] = ['Mandarin', 'Cantonese', 'Hokkien', 'Teochew', 'Hakka'];
export const splitsHanPerChar = (lang: Language) => CHINESE_LANGUAGES.includes(lang);

const SECTION_WORDS =
  /^(intro|verse|pre-?chorus|chorus|bridge|interlude|instrumental|solo|outro|hook|refrain|tag|coda|ending|前奏|主歌|導歌|导歌|副歌|間奏|间奏|橋段|桥段|尾奏|結尾|结尾|サビ|Aメロ|Bメロ|Cメロ)(\s*\d+)?$/i;

export function sectionTypeFromLabel(label: string): SectionType {
  const l = label.toLowerCase();
  if (/pre-?chorus|導歌|导歌|bメロ/.test(l)) return 'pre-chorus';
  if (/chorus|副歌|サビ|hook|refrain/.test(l)) return 'chorus';
  if (/verse|主歌|aメロ/.test(l)) return 'verse';
  if (/bridge|橋段|桥段|cメロ/.test(l)) return 'bridge';
  if (/intro|前奏/.test(l)) return 'intro';
  if (/outro|ending|coda|tag|尾奏|結尾|结尾/.test(l)) return 'outro';
  if (/interlude|instrumental|solo|間奏|间奏/.test(l)) return 'interlude';
  return 'other';
}

/**
 * Deterministic section id from its label ("Verse 1" -> "verse-1", second "Chorus" -> "chorus-2"),
 * so ids (and the entry points that reference them) stay stable while the source is edited.
 */
export function sectionSlug(label: string, seen: Map<string, number>): string {
  const base = label.trim().toLowerCase().replace(/[\s_/]+/g, '-').replace(/[^\p{L}\p{N}-]/gu, '') || 'section';
  const n = (seen.get(base) ?? 0) + 1;
  seen.set(base, n);
  return n === 1 ? base : `${base}-${n}`;
}

export interface SourceMeta {
  title?: string;
  artist?: string;
  key?: string;
  capo?: number;
  bpm?: number;
}

export interface ParseResult {
  sections: SongSection[];
  meta: SourceMeta;
  warnings: string[];
}

/** Names accepted after "|" in a section header, besides the English ones in LANGUAGES. */
const LANGUAGE_ALIASES: Record<string, Language> = {
  粵語: 'Cantonese', 粤语: 'Cantonese', 廣東話: 'Cantonese', 广东话: 'Cantonese', 粵: 'Cantonese', 粤: 'Cantonese',
  國語: 'Mandarin', 国语: 'Mandarin', 普通話: 'Mandarin', 普通话: 'Mandarin', 華語: 'Mandarin', 华语: 'Mandarin',
  台語: 'Hokkien', 台语: 'Hokkien', 閩南語: 'Hokkien', 闽南语: 'Hokkien',
  英文: 'English', 英語: 'English', 英语: 'English',
};

export function languageFromName(name: string): Language | undefined {
  const n = name.trim();
  return LANGUAGES.find((l) => l.toLowerCase() === n.toLowerCase()) ?? LANGUAGE_ALIASES[n];
}

/** "Chorus | Cantonese" -> label "Chorus", language Cantonese. Anything after "|" that isn't a language stays in the label. */
export function splitHeader(header: string): { label: string; language?: Language } {
  const m = /^(.*?)\s*\|\s*([^|]+)$/.exec(header);
  const language = m ? languageFromName(m[2]!) : undefined;
  return language && m![1]!.trim() ? { label: m![1]!.trim(), language } : { label: header };
}

/** The language a section is sung in. */
export const sectionLanguage = (s: SongSection, songLanguage: Language): Language => s.language ?? songLanguage;

function headerLabel(line: string): string | null {
  const t = line.trim();
  let m = /^\[([^\]]+)\]$/.exec(t);
  if (m && !isChord(m[1]!)) return m[1]!.trim();
  m = /^#{1,3}\s+(.+)$/.exec(t);
  if (m) return m[1]!.trim();
  m = /^(.+?)\s*[:：]$/.exec(t);
  if (m && SECTION_WORDS.test(m[1]!.trim())) return m[1]!.trim();
  if (SECTION_WORDS.test(t)) return t;
  return null;
}

/** Split a lyric line with inline chords into tokens. */
export function tokenizeLine(raw: string, splitHan: boolean): LyricToken[] {
  const tokens: LyricToken[] = [];
  let open = false; // can the last token accept more characters?
  let pending: string | undefined;
  const newToken = (): LyricToken => {
    const t: LyricToken = { text: '' };
    if (pending !== undefined) {
      t.chord = pending;
      pending = undefined;
    }
    tokens.push(t);
    open = true;
    return t;
  };

  const chars = Array.from(raw);
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i]!;
    if (ch === '[') {
      const end = chars.indexOf(']', i);
      if (end > i) {
        // Two chords in a row: the first gets its own empty token.
        if (pending !== undefined) tokens.push({ text: '', chord: pending });
        pending = chars.slice(i + 1, end).join('').trim();
        open = false;
        i = end;
        continue;
      }
    }
    if (ch === '|') {
      open = false;
      continue;
    }
    const last = tokens[tokens.length - 1];
    if (/\s/.test(ch)) {
      if (pending === undefined && last) last.text += ch;
      else newToken().text += ch;
      continue;
    }
    const prevChar = last ? Array.from(last.text).pop() : undefined;
    const needNew =
      !open ||
      !last ||
      pending !== undefined ||
      /\s$/.test(last.text) ||
      (splitHan && (isHan(ch) || (prevChar !== undefined && isHan(prevChar))));
    (needNew ? newToken() : last).text += ch;
  }
  if (pending !== undefined) tokens.push({ text: '', chord: pending });
  return tokens.filter((t) => t.text !== '' || t.chord !== undefined);
}

export const isRomanizable = (t: LyricToken) => t.text.trim() !== '' && !isPunctuationOnly(t.text);

function applyRomanization(line: LyricLine, raw: string) {
  const parts = raw.trim().split(/\s+/).filter(Boolean);
  let i = 0;
  for (const t of line.tokens) {
    if (!isRomanizable(t)) continue;
    const r = parts[i++];
    if (r === undefined) break;
    if (r === '_') delete t.romanized;
    else t.romanized = r.replace(/\+/g, ' '); // "+" lets one token hold "yayoi+no"
  }
  return parts.length - i;
}

export function parseSongSource(source: string, language: Language): ParseResult {
  const splitHan = splitsHanPerChar(language);
  const sections: SongSection[] = [];
  const meta: SourceMeta = {};
  const warnings: string[] = [];
  let section: SongSection | null = null;
  let lastLine: LyricLine | null = null;
  let verseCount = 0;

  const seen = new Map<string, number>();
  let sectionSplitHan = splitHan;
  const open = (header: string) => {
    const { label, language: own } = splitHeader(header);
    const lang = own && own !== language ? own : undefined;
    section = { id: sectionSlug(label, seen), label, type: sectionTypeFromLabel(label), lines: [], ...(lang && { language: lang }) };
    sectionSplitHan = splitsHanPerChar(lang ?? language);
    sections.push(section);
    lastLine = null;
  };

  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  lines.forEach((rawLine, n) => {
    const line = rawLine.replace(/\s+$/, '');
    const t = line.trim();
    if (!t) return;

    const directive = /^\{\s*([\w_]+)\s*(?::\s*(.*?))?\s*\}$/.exec(t);
    if (directive) {
      const name = directive[1]!.toLowerCase();
      const value = (directive[2] ?? '').trim();
      if (name === 'title' || name === 't') meta.title = value;
      else if (name === 'artist' || name === 'subtitle' || name === 'st') meta.artist = value;
      else if (name === 'key') meta.key = value;
      else if (name === 'capo') meta.capo = Number(value) || 0;
      else if (name === 'tempo' || name === 'bpm') meta.bpm = Number(value) || undefined;
      else if (name === 'soc' || name === 'start_of_chorus') open(value || 'Chorus');
      else if (name === 'sov' || name === 'start_of_verse') open(value || `Verse ${++verseCount}`);
      else if (name === 'sob' || name === 'start_of_bridge') open(value || 'Bridge');
      else if (name === 'c' || name === 'comment') open(value);
      return;
    }

    if (t.startsWith('@')) {
      if (!lastLine) warnings.push(`Line ${n + 1}: romanisation with no lyric line above it.`);
      else {
        const extra = applyRomanization(lastLine, t.slice(1));
        if (extra > 0) warnings.push(`Line ${n + 1}: ${extra} more romanised syllable(s) than lyric tokens.`);
      }
      return;
    }

    const label = headerLabel(t);
    if (label) {
      if (/^verse/i.test(splitHeader(label).label)) verseCount++;
      open(label);
      return;
    }

    if (!section) open(`Verse ${++verseCount}`);
    const continuation = t.startsWith('~');
    const body = continuation ? t.replace(/^~\s?/, '') : line.replace(/^\s+/, '');
    const tokens = tokenizeLine(body, sectionSplitHan);
    const lyricLine: LyricLine = { tokens, phraseStart: !continuation };
    (section as unknown as SongSection).lines.push(lyricLine);
    lastLine = lyricLine;
  });

  return { sections, meta, warnings };
}

function needsSeparator(prev: LyricToken, next: LyricToken, splitHan: boolean): boolean {
  if (next.chord !== undefined) return false;
  if (/\s$/.test(prev.text) || prev.text === '') return false;
  if (/^\s/.test(next.text)) return false;
  if (splitHan) {
    const last = Array.from(prev.text).pop() ?? '';
    const first = Array.from(next.text)[0] ?? '';
    if (isHan(last) || isHan(first)) return false;
  }
  return true;
}

export function serializeSections(sections: SongSection[], language: Language): string {
  const out: string[] = [];
  sections.forEach((s, si) => {
    const own = s.language && s.language !== language ? s.language : undefined;
    const splitHan = splitsHanPerChar(own ?? language);
    if (si > 0) out.push('');
    out.push(own ? `[${s.label} | ${own}]` : `[${s.label}]`);
    for (const line of s.lines) {
      let text = line.phraseStart ? '' : '~ ';
      line.tokens.forEach((tok, i) => {
        const prev = line.tokens[i - 1];
        if (prev && needsSeparator(prev, tok, splitHan)) text += '|';
        if (tok.chord !== undefined) text += `[${tok.chord}]`;
        text += tok.text;
      });
      out.push(text.replace(/\s+$/, ''));
      const roms = line.tokens.filter(isRomanizable).map((t) => (t.romanized ? t.romanized.replace(/\s+/g, '+') : '_'));
      if (roms.some((r) => r !== '_')) out.push('@ ' + roms.join(' '));
    }
  });
  return out.join('\n');
}

/** Detect a "chords-only" line like "G    D/F#   Em  C". */
export function isChordLine(line: string): boolean {
  const parts = line.trim().split(/\s+/).filter(Boolean);
  return parts.length > 0 && parts.every((p) => isChord(p.replace(/[()]/g, '')) || p === '|' || p === '-');
}

/**
 * Convert the common "chords above lyrics" layout (from websites and tab books)
 * into inline [Chord] markup, accounting for full-width CJK characters.
 */
export function chordsOverLyricsToInline(text: string): string {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    if (!isChordLine(line) || headerLabel(line.trim())) {
      out.push(line);
      continue;
    }
    const chords: Array<{ col: number; chord: string }> = [];
    const re = /\S+/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(line))) {
      const c = m[0].replace(/[()]/g, '');
      if (isChord(c)) chords.push({ col: m.index, chord: c });
    }
    const next = lines[i + 1];
    const nextIsLyric = next !== undefined && next.trim() !== '' && !isChordLine(next) && !headerLabel(next.trim()) && !next.trim().startsWith('@');
    if (!nextIsLyric) {
      out.push(chords.map((c) => `[${c.chord}]`).join(' '));
      continue;
    }
    const chars = Array.from(next);
    const colOf: number[] = [];
    let col = 0;
    for (const ch of chars) {
      colOf.push(col);
      col += displayWidth(ch);
    }
    const inserts = new Map<number, string[]>();
    let tail = '';
    for (const c of chords) {
      let idx = colOf.findIndex((x) => x >= c.col);
      if (idx === -1) {
        tail += ` [${c.chord}]`;
        continue;
      }
      // Snap to the start of a word for Latin text so chords don't split words oddly.
      if (idx > 0 && !isHan(chars[idx]!) && /\S/.test(chars[idx - 1]!) && /\s/.test(chars[idx]!)) idx++;
      const arr = inserts.get(idx) ?? [];
      arr.push(c.chord);
      inserts.set(idx, arr);
    }
    let merged = '';
    chars.forEach((ch, idx) => {
      for (const c of inserts.get(idx) ?? []) merged += `[${c}]`;
      merged += ch;
    });
    out.push(merged + tail);
    i++;
  }
  return out.join('\n');
}

export const lineText = (line: LyricLine) => line.tokens.map((t) => t.text).join('').trim();
