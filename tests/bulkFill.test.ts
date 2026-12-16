import { describe, expect, it } from 'vitest';
import { applyRomanization, cleanTempo, fillPlan, missingRomanizationUnits } from '../src/services/aiSongAssistant';
import { parseSongSource } from '../src/utils/songSource';
import { placeholderSong } from '../src/utils/titleList';

describe('romanisation fill', () => {
  it('only asks for missing readings and puts each back on the right word', () => {
    // First line already romanised, second not: readings must not shift onto line one.
    const { sections } = parseSongSource('[Verse]\n好一朵\n@ hǎo yì duǒ\n美麗的', 'Mandarin');
    const missing = missingRomanizationUnits(sections);
    expect(missing).toEqual(['美', '麗', '的']);
    const filled = applyRomanization(sections, ['měi', 'lì', 'de']);
    const readings = filled[0]!.lines.flatMap((l) => l.tokens.map((t) => t.romanized));
    expect(readings).toEqual(['hǎo', 'yì', 'duǒ', 'měi', 'lì', 'de']);
  });
});

describe('fill plan', () => {
  it('looks up empty songs, romanises unromanised ones, skips complete ones', () => {
    const empty = placeholderSong({ title: '晴天', artist: '' }, 'Mandarin');
    expect(fillPlan(empty)).toBe('lookup');
    const lyrics = { ...empty, sections: parseSongSource('[Verse]\n故事的', 'Mandarin').sections };
    expect(fillPlan(lyrics)).toBe('romanise');
    expect(fillPlan({ ...lyrics, bpm: 70, sections: parseSongSource('[Verse]\n故事的\n@ gù shì de', 'Mandarin').sections })).toBe('none');
    const english = { ...placeholderSong({ title: 'Perfect', artist: '' }, 'English'), bpm: 95, sections: parseSongSource('[Verse]\nI found a love', 'English').sections };
    expect(fillPlan(english)).toBe('none');
  });
});

describe('tempo fill', () => {
  it('asks for a tempo only when everything else is there and bpm is missing', () => {
    const song = { ...placeholderSong({ title: 'Perfect', artist: '' }, 'English'), sections: parseSongSource('[Verse]\nI found a love', 'English').sections };
    expect(fillPlan({ ...song, bpm: undefined })).toBe('tempo');
    expect(fillPlan({ ...song, bpm: 95 })).toBe('none');
  });

  it('keeps plausible tempos and drops misreads', () => {
    expect(cleanTempo(76, '4/4')).toEqual({ bpm: 76, timeSignature: '4/4' });
    expect(cleanTempo('95.6', ' 6 / 8 ')).toEqual({ bpm: 96, timeSignature: '6/8' });
    expect(cleanTempo(300, 'four')).toEqual({ bpm: undefined, timeSignature: undefined });
    expect(cleanTempo(0, '4/5')).toEqual({ bpm: undefined, timeSignature: undefined });
    expect(cleanTempo(null, undefined)).toEqual({ bpm: undefined, timeSignature: undefined });
    expect(cleanTempo(Number.NaN, '3/4')).toEqual({ bpm: undefined, timeSignature: '3/4' });
  });
});
