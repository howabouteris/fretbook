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

import { buildAliasIndex, linkArtists, mergeAliasGroups, showArtistAs, unlinkArtist } from '../src/utils/artists';
import type { ArtistAlias } from '../src/types/song';

describe('artist aliases', () => {
  const apply = (groups: ArtistAlias[], c: { put: ArtistAlias[]; remove: string[] }) => [
    ...groups.filter((g) => !c.remove.includes(g.id) && !c.put.some((p) => p.id === g.id)),
    ...c.put,
  ];

  it('treats linked spellings as one artist', () => {
    let groups: ArtistAlias[] = [];
    groups = apply(groups, linkArtists(groups, '林俊杰', 'JJ Lin', 'a1', 1));
    const idx = buildAliasIndex(groups);
    const list = listArtists([song('林俊杰'), song('JJ Lin'), song('jj lin / 蔡卓妍')], idx);
    const jj = list.find((a) => a.name === '林俊杰');
    expect(jj?.count).toBe(3);
    expect(jj?.aka).toEqual(['JJ Lin']);
    expect(songHasArtist(song('JJ Lin'), artistKey('林俊杰'), idx)).toBe(true);
    expect(songHasArtist(song('林俊杰'), artistKey('jj lin'), idx)).toBe(true);
  });

  it('joins groups, renames and unlinks', () => {
    let groups: ArtistAlias[] = [{ id: 'g1', names: ['林俊杰', 'JJ Lin'], updatedAt: 1 }];
    groups = apply(groups, linkArtists(groups, 'Lin Junjie', 'JJ Lin', 'g2', 2));
    expect(groups).toHaveLength(1);
    expect(groups[0]!.names.sort()).toEqual(['JJ Lin', 'Lin Junjie', '林俊杰'].sort());
    groups = apply(groups, showArtistAs(groups, 'JJ Lin', 3));
    expect(groups[0]!.names[0]).toBe('JJ Lin');
    groups = apply(groups, unlinkArtist(groups, 'Lin Junjie', 4));
    groups = apply(groups, unlinkArtist(groups, '林俊杰', 5));
    expect(groups).toHaveLength(0); // one name left is not a group
  });

  it('merges groups from a backup that overlap', () => {
    const merged = mergeAliasGroups([{ id: 'a', names: ['林俊杰', 'JJ Lin'], updatedAt: 1 }], [{ id: 'b', names: ['jj lin', 'Lin Junjie'], updatedAt: 2 }]);
    expect(merged).toEqual([{ id: 'a', names: ['林俊杰', 'JJ Lin', 'Lin Junjie'], updatedAt: 2 }]);
  });
});
