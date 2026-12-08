import type { Song, SongPrefs } from '../types/song';
import { performanceShift, transposeChord } from './chords';

/** Apply a song's remembered transpose/capo to a stored chord shape (used by Game Mode cards). */
export function playedChord(song: Song, prefs: SongPrefs | undefined, chord: string) {
  const shift = performanceShift(song.originalKey, song.capo, prefs?.transpose ?? 0, prefs?.capo ?? song.capo);
  return {
    chord: chord ? transposeChord(chord, shift.shapeShift, shift.playedShapeKey) : '',
    capo: prefs?.capo ?? song.capo,
    soundingKey: shift.soundingKey,
    shapeKey: shift.playedShapeKey,
  };
}
