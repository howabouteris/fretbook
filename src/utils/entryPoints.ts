import type { EntryPoint, LyricLine, Song, SongSection } from '../types/song';
import { isChord } from './chords';
import { isRomanizable, lineText } from './songSource';
import { initialLetterOf, isCjk } from './text';

/** Chord in effect at the start of a line: its own first chord, else the last chord before it. */
export function chordAtLineStart(section: SongSection, lineIndex: number, prevSections: SongSection[] = []): string {
  const line = section.lines[lineIndex];
  const first = line?.tokens[0];
  if (first?.chord && isChord(first.chord)) return first.chord;
  // If the line has a chord on a later token but none at the start, look backwards first.
  const all = [...prevSections.flatMap((s) => s.lines), ...section.lines.slice(0, lineIndex)];
  for (let i = all.length - 1; i >= 0; i--) {
    const toks = all[i]!.tokens;
    for (let j = toks.length - 1; j >= 0; j--) if (toks[j]!.chord) return toks[j]!.chord!;
  }
  const firstInLine = line?.tokens.find((t) => t.chord);
  return firstInLine?.chord ?? '';
}

function firstUnit(line: LyricLine) {
  const tok = line.tokens.find(isRomanizable);
  if (!tok) return null;
  const trimmed = tok.text.trim();
  const first = Array.from(trimmed)[0] ?? '';
  const firstChar = isCjk(first) ? first : (/[\p{L}\p{N}]/u.exec(trimmed)?.[0] ?? first);
  // For CJK the "first character" is literal; for Latin use the first word.
  const romanizedFirst = tok.romanized?.trim() || (isCjk(first) ? '' : trimmed.split(/\s+/)[0]!);
  return { firstChar, romanizedFirst };
}

/** Is this line a valid 接歌 start? Section starts always are; others need phraseStart. */
export function isValidEntryLine(section: SongSection, lineIndex: number): boolean {
  const line = section.lines[lineIndex];
  if (!line || !line.tokens.some(isRomanizable)) return false;
  const firstLyricIdx = section.lines.findIndex((l) => l.tokens.some(isRomanizable));
  return lineIndex === firstLyricIdx || line.phraseStart;
}

/**
 * Build candidate entry points: every section start plus every natural phrase start.
 * `mode: 'sections'` keeps only section starts (stricter, fewer results in Game Mode).
 */
export function generateEntryPoints(song: Pick<Song, 'sections'>, mode: 'phrases' | 'sections' = 'phrases'): EntryPoint[] {
  const out: EntryPoint[] = [];
  song.sections.forEach((section, si) => {
    const firstLyricIdx = section.lines.findIndex((l) => l.tokens.some(isRomanizable));
    section.lines.forEach((line, li) => {
      if (!isValidEntryLine(section, li)) return;
      if (mode === 'sections' && li !== firstLyricIdx) return;
      const unit = firstUnit(line);
      if (!unit) return;
      out.push({
        id: `${section.id}:${li}`,
        sectionId: section.id,
        section: section.label,
        lineIndex: li,
        lineText: lineText(line),
        firstChar: unit.firstChar,
        romanizedFirst: unit.romanizedFirst,
        initialLetter: initialLetterOf(unit.romanizedFirst),
        startingChord: chordAtLineStart(section, li, song.sections.slice(0, si)),
      });
    });
  });
  return out;
}

/** Refresh stored entry points after an edit, keeping the user's selection where lines still exist. */
export function refreshEntryPoints(song: Song): EntryPoint[] {
  const selected = new Set(song.entryPoints.map((e) => e.id));
  const fresh = generateEntryPoints(song);
  if (!song.entryPoints.length) return fresh;
  return fresh.filter((e) => selected.has(e.id));
}
