import { describe, expect, it } from 'vitest';
import { generateEntryPoints, hasTooManyEntryPoints, suggestedEntryPoints } from '../src/utils/entryPoints';
import { parseSongSource } from '../src/utils/songSource';

const song = parseSongSource(
  [
    '[Verse 1]',
    '[C]如果有人在灯塔',
    '@ rú guǒ yǒu rén zài dēng tǎ',
    '[G]拨弄她的头发',
    '@ bō nòng tā de tóu fa',
    '[Chorus]',
    '[F]我们的爱情',
    '@ wǒ men de ài qíng',
    '[G]刚刚好',
    '@ gāng gāng hǎo',
    '[Verse 2]',
    '[C]如果感情会挣扎',
    '@ rú guǒ gǎn qíng huì zhēng zhá',
    '[Chorus]',
    '[F]我们的爱情',
    '@ wǒ men de ài qíng',
    '[G]刚刚好',
    '@ gāng gāng hǎo',
  ].join('\n'),
  'Mandarin',
);

describe('entry points', () => {
  it('suggests each section’s first line, counting a repeated chorus once', () => {
    expect(generateEntryPoints(song).length).toBeGreaterThan(4);
    const picked = suggestedEntryPoints(song);
    expect(picked.map((e) => e.lineText)).toEqual(['如果有人在灯塔', '我们的爱情', '如果感情会挣扎']);
    expect(picked.map((e) => e.initialLetter)).toEqual(['R', 'W', 'R']);
  });

  it('flags songs with more than 6', () => {
    const fake = (n: number) => ({ entryPoints: Array.from({ length: n }) as never[] });
    expect(hasTooManyEntryPoints(fake(6))).toBe(false);
    expect(hasTooManyEntryPoints(fake(7))).toBe(true);
  });
});
