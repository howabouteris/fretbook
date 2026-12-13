import { describe, expect, it } from 'vitest';
import { parseTitleList, titleKey } from '../src/utils/titleList';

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
});
