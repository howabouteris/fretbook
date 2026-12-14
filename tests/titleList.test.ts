import { describe, expect, it } from 'vitest';
import { cleanTitle, parseTitleList, titleKey } from '../src/utils/titleList';

describe('title list import', () => {
  it('strips list markers and splits artists', () => {
    const list = parseTitleList(['☐ 左肩 - Lil Yo', '• 晴天 — 周杰倫', '3. Perfect – Ed Sheeran', '- [ ] Ob-La-Di, Ob-La-Da', '', '月亮代表我的心', '[x] Hallelujah | Leonard Cohen'].join('\n'));
    expect(list).toEqual([
      { title: '左肩', artist: 'Lil Yo' },
      { title: '晴天', artist: '周杰倫' },
      { title: 'Perfect', artist: 'Ed Sheeran' },
      { title: 'Ob-La-Di, Ob-La-Da', artist: '' },
      { title: '月亮代表我的心', artist: '' },
      { title: 'Hallelujah', artist: 'Leonard Cohen' },
    ]);
  });

  it('drops repeats, ignoring case, spacing and punctuation', () => {
    expect(parseTitleList('Perfect - Ed Sheeran\nperfect -  ed sheeran\nPerfect!')).toHaveLength(2);
    expect(titleKey('左肩', 'Lil Yo')).toBe(titleKey(' 左肩 ', 'lil yo'));
  });

  it('strips brackets and quotes around titles, but not inside them', () => {
    expect(cleanTitle('《如果我变成回忆》')).toBe('如果我变成回忆');
    expect(cleanTitle(' 「晴天」 ')).toBe('晴天');
    expect(cleanTitle('“Perfect”')).toBe('Perfect');
    expect(cleanTitle('"Hallelujah"')).toBe('Hallelujah');
    expect(cleanTitle('《「左肩」》')).toBe('左肩');
    expect(cleanTitle('Love (Remix)')).toBe('Love (Remix)');
    expect(cleanTitle('(I Can\'t Get No) Satisfaction')).toBe("(I Can't Get No) Satisfaction");
    expect(cleanTitle('「A」和「B」')).toBe('「A」和「B」');
    expect(cleanTitle('《》')).toBe('《》');
  });

  it('cleans list lines, including a bracketed title followed by its artist', () => {
    expect(parseTitleList(['《彩虹》 - 周杰伦', '《寂寞寂寞就好》田馥甄', '• “Perfect” – “Ed Sheeran”', '《心墙》'].join('\n'))).toEqual([
      { title: '彩虹', artist: '周杰伦' },
      { title: '寂寞寂寞就好', artist: '田馥甄' },
      { title: 'Perfect', artist: 'Ed Sheeran' },
      { title: '心墙', artist: '' },
    ]);
  });
});
