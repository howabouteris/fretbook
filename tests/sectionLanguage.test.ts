import { describe, expect, it } from 'vitest';
import { parseSongSource, serializeSections, splitHeader } from '../src/utils/songSource';
import { fillPlan, romanizationGroups, romanizeSections, type RomanizeRequest } from '../src/services/aiSongAssistant';
import type { Song } from '../src/types/song';

const MIXED = `[Verse 1]
[G]我愛你

[Chorus | Cantonese]
[C]我愛你

[Bridge | 國語]
[D]你好`;

describe('section language', () => {
  it('reads the language after "|" in a header and keeps the label clean', () => {
    expect(splitHeader('Chorus | Cantonese')).toEqual({ label: 'Chorus', language: 'Cantonese' });
    expect(splitHeader('Chorus | 粵語')).toEqual({ label: 'Chorus', language: 'Cantonese' });
    expect(splitHeader('Chorus|english')).toEqual({ label: 'Chorus', language: 'English' });
    // Not a language: the whole thing stays the label.
    expect(splitHeader('Verse | part two')).toEqual({ label: 'Verse | part two' });
  });

  it('parses per-section languages, dropping one that matches the song', () => {
    const { sections } = parseSongSource(MIXED, 'Mandarin');
    expect(sections.map((s) => [s.label, s.language])).toEqual([
      ['Verse 1', undefined],
      ['Chorus', 'Cantonese'],
      ['Bridge', undefined], // 國語 is Mandarin, the song's own language
    ]);
    expect(sections[1]!.id).toBe('chorus');
    expect(sections[1]!.lines[0]!.tokens.map((t) => t.text)).toEqual(['我', '愛', '你']);
  });

  it('round-trips through the editor text', () => {
    const { sections } = parseSongSource(MIXED, 'Mandarin');
    const text = serializeSections(sections, 'Mandarin');
    expect(text).toContain('[Chorus | Cantonese]');
    expect(text).toContain('[Bridge]');
    expect(parseSongSource(text, 'Mandarin').sections).toEqual(sections);
  });

  it('romanises each language with its own system, one request per group', async () => {
    const { sections } = parseSongSource(MIXED, 'Mandarin');
    const groups = romanizationGroups(sections, 'Mandarin', 'pinyin');
    expect(groups.map((g) => [g.language, g.system, g.sections, g.units.join('')])).toEqual([
      ['Mandarin', 'pinyin', [0, 2], '我愛你你好'],
      ['Cantonese', 'jyutping', [1], '我愛你'],
    ]);
    const READINGS: Record<string, string[]> = { pinyin: ['wǒ', 'ài', 'nǐ', 'nǐ', 'hǎo'], jyutping: ['ngo5', 'oi3', 'nei5'] };
    const asked: RomanizeRequest[] = [];
    const r = await romanizeSections(sections, 'Mandarin', 'pinyin', async (req) => (asked.push(req), READINGS[req.system]!));
    expect(asked).toHaveLength(2);
    expect(r.error).toBeUndefined();
    const read = (i: number) => r.sections[i]!.lines[0]!.tokens.map((t) => t.romanized).join(' ');
    expect(read(0)).toBe('wǒ ài nǐ');
    expect(read(1)).toBe('ngo5 oi3 nei5');
    expect(read(2)).toBe('nǐ hǎo');
  });

  it('keeps what worked when one language fails', async () => {
    const { sections } = parseSongSource(MIXED, 'Mandarin');
    const r = await romanizeSections(sections, 'Mandarin', 'pinyin', async (req) => {
      if (req.system === 'jyutping') throw new Error('busy');
      return req.units.map(() => 'x');
    });
    expect((r.error as Error).message).toBe('busy');
    expect(r.sections[0]!.lines[0]!.tokens.every((t) => t.romanized === 'x')).toBe(true);
    expect(r.sections[1]!.lines[0]!.tokens.some((t) => t.romanized)).toBe(false);
  });

  it('skips sections that need no romanisation and plans Fill with AI per section', () => {
    const { sections } = parseSongSource('[Verse]\n[G]我愛你\n\n[Rap | English]\n[C]hello there', 'Mandarin');
    expect(romanizationGroups(sections, 'Mandarin', 'pinyin').map((g) => g.language)).toEqual(['Mandarin']);
    const song = { sections, language: 'English', romanizationSystem: 'none', bpm: 90 } as unknown as Song;
    const cantoneseBit = parseSongSource('[Verse]\nhello\n\n[Hook | Cantonese]\n[G]你好', 'English').sections;
    expect(fillPlan({ ...song, sections: cantoneseBit })).toBe('romanise');
    expect(fillPlan({ ...song, sections: parseSongSource('[Verse]\nhello', 'English').sections })).toBe('none');
  });
});
