import { describe, expect, it } from 'vitest';
import { sortLetter, sortSongs } from '../src/utils/sort';
import type { Song } from '../src/types/song';

const s = (title: string, extra: Partial<Song> = {}) => ({ id: title, title, artist: '', tags: [], sections: [{}], entryPoints: [], createdAt: 0, updatedAt: 0, ...extra }) as unknown as Song;
const titles = (list: Song[]) => list.map((x) => x.title);

describe('library sort', () => {
  it('mixes English and Chinese titles by first letter (pinyin), with numbers in natural order', () => {
    const out = titles(sortSongs([s('三人游'), s('forever love'), s('一千年以后'), s('Always Online'), s('爱情转移'), s('Track 10'), s('Track 2'), s('周末'), s('さくら')], 'title'));
    // ài / Always · forever · sān · Track 2, 10 · yī · zhōu
    expect(out).toEqual(['爱情转移', 'Always Online', 'forever love', '三人游', 'Track 2', 'Track 10', '一千年以后', '周末', 'さくら']);
  });

  it('finds the pinyin initial of Chinese titles', () => {
    expect([...'爱不彩寂林蓬晴如三她王下一周'].map(sortLetter).join('')).toBe('ABCJLPQRSTWXYZ');
  });

  it('puts newest first, songs needing work first, and best-known first', () => {
    expect(titles(sortSongs([s('a', { createdAt: 1 }), s('b', { createdAt: 3 }), s('c', { createdAt: 2 })], 'added'))).toEqual(['b', 'c', 'a']);
    const many = Array.from({ length: 7 }, () => ({})) as Song['entryPoints'];
    const todo = [s('ok'), s('crowded', { entryPoints: many }), s('check', { tags: ['ai-check'] }), s('empty', { sections: [] })];
    expect(titles(sortSongs(todo, 'todo'))).toEqual(['empty', 'check', 'crowded', 'ok']);
    const known = [s('new', { progress: { heard: 'new' } }), s('sing', { progress: { vocals: 'yes', guitar: 'yes' } }), s('half', { progress: { guitar: 'learning' } })];
    expect(titles(sortSongs(known, 'known'))).toEqual(['sing', 'half', 'new']);
    expect(titles(sortSongs(known, 'learn'))[0]).toBe('half');
  });

  it('puts songs without an artist last when sorting by artist', () => {
    expect(titles(sortSongs([s('x'), s('y', { artist: '周杰伦' }), s('z', { artist: 'Adele' })], 'artist'))).toEqual(['z', 'y', 'x']);
  });
});
