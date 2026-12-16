import { describe, expect, it } from 'vitest';
import { artistKey, listArtists, songHasArtist, splitArtists } from '../src/utils/artists';
import type { Song } from '../src/types/song';

const song = (artist: string) => ({ artist }) as Song;

describe('artists', () => {
  it('splits duets and features', () => {
    expect(splitArtists('周杰伦 / 费玉清')).toEqual(['周杰伦', '费玉清']);
    expect(splitArtists('周杰伦/费玉清')).toEqual(['周杰伦', '费玉清']);
    expect(splitArtists('林俊杰、蔡卓妍')).toEqual(['林俊杰', '蔡卓妍']);
    expect(splitArtists('JJ Lin feat. Anne-Marie')).toEqual(['JJ Lin', 'Anne-Marie']);
    expect(splitArtists('Ed Sheeran & Taylor Swift')).toEqual(['Ed Sheeran', 'Taylor Swift']);
  });

  it('keeps names that contain a slash or an x', () => {
    expect(splitArtists('AC/DC')).toEqual(['AC/DC']);
    expect(splitArtists('Xiao Xiao Bin')).toEqual(['Xiao Xiao Bin']);
    expect(splitArtists('')).toEqual([]);
  });

  it('matches regardless of case and spacing', () => {
    expect(artistKey('JJ Lin')).toBe(artistKey('jj  lin'));
    expect(songHasArtist(song('周杰伦 / 费玉清'), artistKey('费玉清'))).toBe(true);
    expect(songHasArtist(song('周杰伦'), artistKey('周华健'))).toBe(false);
  });

  it('lists each artist once with a count', () => {
    const list = listArtists([song('周杰伦'), song('周杰伦 / 费玉清'), song('JJ Lin'), song('jj lin'), song('')]);
    expect(list.find((a) => a.key === artistKey('周杰伦'))?.count).toBe(2);
    expect(list.find((a) => a.key === artistKey('JJ Lin'))?.count).toBe(2);
    expect(list).toHaveLength(3);
  });
});
