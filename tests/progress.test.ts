import { describe, expect, it } from 'vitest';
import { applyProgress, matchProgress, EMPTY_PROGRESS_FILTER } from '../src/utils/progress';
import { validateSong } from '../src/services/backupValidation';
import type { Song } from '../src/types/song';

const song = (progress?: Song['progress']) => ({ progress }) as Song;

describe('song progress', () => {
  it('merges and clears parts', () => {
    expect(applyProgress(undefined, { guitar: 'learning' })).toEqual({ guitar: 'learning' });
    expect(applyProgress({ guitar: 'learning', vocals: 'yes' }, { guitar: undefined })).toEqual({ vocals: 'yes' });
    expect(applyProgress({ guitar: 'learning' }, { guitar: undefined })).toBeUndefined();
  });

  it('filters by level and by "not rated"', () => {
    const f = { ...EMPTY_PROGRESS_FILTER, heard: 'well', guitar: 'unset' };
    expect(matchProgress(song({ heard: 'well' }), f)).toBe(true);
    expect(matchProgress(song({ heard: 'well', guitar: 'no' }), f)).toBe(false);
    expect(matchProgress(song(), f)).toBe(false);
    expect(matchProgress(song(), EMPTY_PROGRESS_FILTER)).toBe(true);
  });

  it('keeps only valid progress values from a backup', () => {
    const s = validateSong({ id: 'a', title: 'T', sections: [], progress: { heard: 'well', guitar: 'bogus', vocals: 'no' } });
    expect(s?.progress).toEqual({ heard: 'well', vocals: 'no' });
    expect(validateSong({ id: 'b', title: 'T', sections: [], progress: { guitar: 1 } })?.progress).toBeUndefined();
  });
});
