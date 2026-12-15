import { describe, expect, it } from 'vitest';
import guitar from '@tombatossals/chords-db/lib/guitar.json';
import { lookupChord, type GuitarDb } from '../src/utils/chordShapes';

const db = guitar as unknown as GuitarDb;
const first = (name: string) => lookupChord(db, name)?.positions[0]?.frets.join(' ');

describe('chord diagrams', () => {
  it('finds open shapes for everyday chords', () => {
    expect(first('C')).toBe('-1 3 2 0 1 0');
    expect(first('Am')).toBe('-1 0 2 2 1 0');
    expect(first('G')).toBeTruthy();
    expect(first('Dm7')).toBeTruthy();
    expect(first('Fmaj7')).toBeTruthy();
    expect(first('Em7')).toBeTruthy();
  });

  it('handles sharps, flats and alternative spellings', () => {
    expect(first('F#m')).toBeTruthy();
    expect(first('Bb')).toBeTruthy();
    expect(first('Db')).toBe(first('C#'));
    expect(first('A#')).toBe(first('Bb'));
    expect(first('CM7')).toBe(first('Cmaj7'));
    expect(first('Bdim')).toBeTruthy();
    expect(first('Gsus')).toBe(first('Gsus4'));
    expect(first('Cadd9')).toBeTruthy();
    expect(first('Bm7b5')).toBeTruthy();
  });

  it('uses a slash chord shape when there is one, else the chord plus a bass note', () => {
    const ce = lookupChord(db, 'C/E');
    expect(ce?.shown).toBe('C/E');
    expect(ce?.bassNote).toBeUndefined();
    expect(ce?.positions[0]?.frets[0]).toBe(0); // low E string open
    const am7g = lookupChord(db, 'Am7/G');
    expect(am7g?.shown).toBe('Am7');
    expect(am7g?.bassNote).toBe('G');
  });

  it('gives up cleanly on things that are not chords', () => {
    expect(lookupChord(db, 'N.C.')).toBeNull();
    expect(lookupChord(db, 'x')).toBeNull();
    expect(lookupChord(db, 'C5')).toBeNull();
  });
});
