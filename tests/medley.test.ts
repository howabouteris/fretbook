import { describe, expect, it } from 'vitest';
import { buildMedleySong, keyShift, mostCommonKey, suggestParts } from '../src/utils/medley';
import { validateBackup } from '../src/services/backupValidation';
import { parseSongSource } from '../src/utils/songSource';
import type { Medley, Song } from '../src/types/song';

const song = (id: string, key: string, capo: number, source: string, extra: Partial<Song> = {}): Song => ({
  id,
  title: id,
  artist: '',
  language: 'Mandarin',
  script: 'simplified',
  romanizationSystem: 'pinyin',
  originalKey: key,
  capo,
  tags: [],
  playlistIds: [],
  progressions: [],
  sections: parseSongSource(source, 'Mandarin').sections,
  entryPoints: [],
  createdAt: 0,
  updatedAt: 0,
  ...extra,
});

// Canon in C: C G Am Em F C F G
const canonC = '[Chorus]\n[C]我们[G]的爱[Am]情到[Em]这刚[F]刚好[C]剩不[F]多也[G]不少\n[Verse 1]\n[C]如果有人在灯塔';
const canonD = '[Chorus]\n[D]一二[A]三四[Bm]五六[F#m]七八[G]九十[D]一二[G]三四[A]五六';

describe('medleys', () => {
  it('takes the shortest way to the target key, treating minor keys as their relative major', () => {
    expect(keyShift('D', 'C')).toBe(-2);
    expect(keyShift('G', 'C')).toBe(5);
    expect(keyShift('F', 'C')).toBe(-5);
    expect(keyShift('Am', 'C')).toBe(0);
    expect(keyShift('nonsense', 'C')).toBe(0);
  });

  it('moves every piece into the medley key, respecting each song’s capo and the medley capo', () => {
    const a = song('a', 'C', 0, canonC);
    const b = song('b', 'D', 0, canonD);
    // Same D song stored as C shapes with capo 2.
    const c = song('c', 'D', 2, canonC);
    const m: Medley = {
      id: 'm',
      name: 'Canon',
      key: 'G',
      capo: 0,
      parts: [
        { id: 'p1', songId: 'a', sectionId: a.sections[0]!.id },
        { id: 'p2', songId: 'b', sectionId: b.sections[0]!.id },
        { id: 'p3', songId: 'c', sectionId: c.sections[0]!.id },
        { id: 'p4', songId: 'gone', sectionId: 'x' },
      ],
      createdAt: 0,
      updatedAt: 0,
    };
    const out = buildMedleySong(m, new Map([a, b, c].map((s) => [s.id, s])));
    expect(out.sections).toHaveLength(3); // the deleted song is skipped
    const chords = (i: number) => out.sections[i]!.lines.flatMap((l) => l.tokens.map((t) => t.chord).filter(Boolean));
    const canonG = ['G', 'D', 'Em', 'Bm', 'C', 'G', 'C', 'D'];
    expect(chords(0)).toEqual(canonG);
    expect(chords(1)).toEqual(canonG);
    expect(chords(2)).toEqual(canonG);
    expect(out.sections[0]!.label).toBe('a · Chorus');
    // Lyrics and romanisation are untouched.
    expect(out.sections[1]!.lines[0]!.tokens[0]!.text).toBe(b.sections[0]!.lines[0]!.tokens[0]!.text);

    // With capo 5 in G, shapes are D shapes.
    const capoed = buildMedleySong({ ...m, capo: 5 }, new Map([a, b, c].map((s) => [s.id, s])));
    expect(capoed.sections[0]!.lines[0]!.tokens[0]!.chord).toBe('D');
  });

  it('suggests one chorus per song, favouring songs you know and leaving out unheard ones', () => {
    const known = song('known', 'C', 0, canonC, { progress: { vocals: 'yes', heard: 'well' } });
    const meh = song('meh', 'D', 0, canonD);
    const unheard = song('unheard', 'C', 0, canonC, { progress: { heard: 'new' } });
    const plain = song('plain', 'C', 0, '[Verse]\n[C]啊[F]啊[G]啊');
    const parts = suggestParts([unheard, plain, meh, known], '1-5-6-3-4-1-4-5', 2, false, () => 0);
    expect(parts.map((p) => p.songId)).toEqual(['known', 'meh']);
    expect(parts[0]!.sectionId).toBe(known.sections.find((s) => s.type === 'chorus')!.id);
  });

  it('picks the key most pieces share', () => {
    expect(mostCommonKey([song('1', 'G', 0, ''), song('2', 'D', 0, ''), song('3', 'D', 0, '')])).toBe('D');
    expect(mostCommonKey([])).toBeUndefined();
  });

  it('round-trips medleys through backups and drops broken parts', () => {
    const { backup } = validateBackup({
      format: 'fretbook-backup',
      version: 1,
      songs: [],
      playlists: [],
      prefs: [],
      medleys: [{ id: 'm', name: 'Mix', key: 'G', capo: 2, parts: [{ id: 'p', songId: 's', sectionId: 'c' }, { id: 'bad' }] }, { name: 'no id' }],
    });
    expect(backup.medleys).toHaveLength(1);
    expect(backup.medleys![0]!.parts).toEqual([{ id: 'p', songId: 's', sectionId: 'c' }]);
    // Older backups have no medleys at all.
    expect(validateBackup({ format: 'fretbook-backup', version: 1, songs: [], playlists: [], prefs: [] }).backup.medleys).toEqual([]);
  });
});
