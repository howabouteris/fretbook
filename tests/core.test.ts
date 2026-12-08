import { describe, expect, it } from 'vitest';
import { transposeChord, transposeKey, performanceShift, chordDegree, parseChord } from '../src/utils/chords';
import { parseSongSource, serializeSections, chordsOverLyricsToInline, tokenizeLine } from '../src/utils/songSource';
import { normaliseProgression, matchProgression } from '../src/utils/progressions';
import { buildSeedSongs } from '../src/db/seed';
import { initialLetterOf } from '../src/utils/text';
import { validateBackup } from '../src/services/backupValidation';

describe('chords', () => {
  it('transposes with key-appropriate spelling', () => {
    expect(transposeChord('C', 1, 'Db')).toBe('Db');
    expect(transposeChord('C', 1, 'D')).toBe('C#');
    expect(transposeChord('D/F#', -2, 'C')).toBe('C/E');
    expect(transposeChord('Bbmaj7', 2, 'C')).toBe('Cmaj7');
    expect(transposeChord('F#m7b5', 1, 'G')).toBe('Gm7b5');
    expect(transposeChord('N.C.', 3, 'C')).toBe('N.C.');
    expect(transposeKey('G', 3)).toBe('Bb');
    expect(transposeKey('Em', 1)).toBe('Fm');
    expect(parseChord('Csus4')).not.toBeNull();
    expect(parseChord('Hello')).toBeNull();
  });
  it('keeps sounding pitch when capo changes', () => {
    const s = performanceShift('D', 2, 0, 0); // stored C shapes capo 2 -> play capo 0
    expect(s.shapeShift).toBe(2);
    expect(s.soundingKey).toBe('D');
    expect(s.playedShapeKey).toBe('D');
  });
  it('computes Nashville degrees, minor keys use relative major', () => {
    expect(chordDegree('Em', 'G')).toBe('6');
    expect(chordDegree('F', 'Am')).toBe('4');
  });
});

describe('song source', () => {
  it('splits Han per character and keeps chords on the right syllable', () => {
    const t = tokenizeLine('[G]好一朵美[D]麗的', true);
    expect(t.map((x) => x.text).join('')).toBe('好一朵美麗的');
    expect(t[0]).toEqual({ text: '好', chord: 'G' });
    expect(t[4]).toEqual({ text: '麗', chord: 'D' });
  });
  it('handles mid-word chords in English', () => {
    const t = tokenizeLine('be[C]lieved [D]', false);
    expect(t).toEqual([{ text: 'be' }, { text: 'lieved ', chord: 'C' }, { text: '', chord: 'D' }]);
  });
  it('round-trips through serialise', () => {
    for (const song of buildSeedSongs()) {
      const src = serializeSections(song.sections, song.language);
      const again = parseSongSource(src, song.language).sections;
      expect(serializeSections(again, song.language)).toBe(src);
      expect(again.map((s) => s.lines.map((l) => l.tokens))).toEqual(song.sections.map((s) => s.lines.map((l) => l.tokens)));
    }
  });
  it('converts chords-over-lyrics including CJK widths', () => {
    const out = chordsOverLyricsToInline('G       D\n好一朵美麗的');
    expect(out).toBe('[G]好一朵美[D]麗的');
    expect(chordsOverLyricsToInline('G       C\nAmazing grace')).toBe('[G]Amazing [C]grace');
  });
});

describe('seed + game mode data', () => {
  const songs = buildSeedSongs();
  it('every seeded song has romanised entry points with letters', () => {
    for (const s of songs) {
      expect(s.entryPoints.length).toBeGreaterThan(1);
      for (const e of s.entryPoints) {
        expect(e.initialLetter).toMatch(/^[A-Z]$/);
        expect(e.startingChord).not.toBe('');
      }
    }
    const jasmine = songs.find((s) => s.id === 'seed-jasmine')!;
    expect(jasmine.entryPoints.map((e) => e.initialLetter)).toEqual(['H', 'H', 'F', 'Y', 'R', 'S', 'M', 'H', 'M', 'W', 'Y']);
    const grace = songs.find((s) => s.id === 'seed-amazing-grace')!;
    expect(grace.entryPoints.map((e) => e.romanizedFirst)).toEqual(['Amazing', 'I', "'Twas", 'How']);
    expect(initialLetterOf('lo̍h')).toBe('L');
  });
  it('romanisation counts match lyric tokens', () => {
    for (const s of songs)
      for (const sec of s.sections)
        for (const l of sec.lines) {
          const lyric = l.tokens.filter((t) => t.text.trim());
          if (s.romanizationSystem !== 'none') expect(lyric.every((t) => t.romanized)).toBe(true);
        }
  });
  it('matches progressions from real chords, regardless of key', () => {
    expect(normaliseProgression('IV V iii vi')).toBe('4-5-3-6');
    expect(normaliseProgression('4536')).toBe('4-5-3-6');
    const tian = songs.find((s) => s.id === 'seed-tian-oo-oo')!;
    const m = matchProgression(tian, '4-5-3-6', false)!;
    expect(m.sectionIds.length).toBe(1);
    const grace = songs.find((s) => s.id === 'seed-amazing-grace')!;
    expect(matchProgression(grace, 'canon', false)?.sectionIds.length).toBe(1);
    const moon = songs.find((s) => s.id === 'seed-moonlight')!; // capo 2, C shapes in D
    expect(matchProgression(moon, '6-4-1-5', false)?.sectionIds.length).toBe(1);
  });
});

describe('backup validation', () => {
  it('rejects foreign files and drops invalid songs', () => {
    expect(() => validateBackup({ hello: 1 })).toThrow();
    const { backup, warnings } = validateBackup({ format: 'fretbook-backup', version: 1, songs: [{ id: 1 }, ...buildSeedSongs()], playlists: [], prefs: [] });
    expect(backup.songs.length).toBe(5);
    expect(warnings.length).toBe(1);
  });
});

import { guessLanguage } from '../src/utils/languages';
describe('language guess for import', () => {
  it('detects scripts, ignoring chord markup', () => {
    expect(guessLanguage('[G]好一朵美[D]麗的')).toBe('Mandarin');
    expect(guessLanguage('我哋喺度唱歌')).toBe('Cantonese');
    expect(guessLanguage('さくら 見わたす限り')).toBe('Japanese');
    expect(guessLanguage('사랑해요')).toBe('Korean');
    expect(guessLanguage('[G]Amazing grace')).toBe('English');
    expect(guessLanguage('[G] [D]')).toBeNull();
  });
});
