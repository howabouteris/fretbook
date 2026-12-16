import { describe, expect, it } from 'vitest';
import { calendarWeeks, levelFor, localDate, streak } from '../src/utils/practice';
import type { PracticeDay } from '../src/types/song';

const day = (date: string, seconds = 120): PracticeDay => ({ date, seconds, songIds: ['a'], updatedAt: 0 });
const today = new Date(2026, 11, 16); // Wed 16 Dec 2026, local time

describe('practice', () => {
  it('uses the local date', () => {
    expect(localDate(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });

  it('counts a streak ending today', () => {
    expect(streak([day('2026-12-14'), day('2026-12-15'), day('2026-12-16')], today)).toEqual({ days: 3, playedToday: true });
  });

  it('keeps yesterday’s streak alive until today ends', () => {
    expect(streak([day('2026-12-14'), day('2026-12-15')], today)).toEqual({ days: 2, playedToday: false });
    expect(streak([day('2026-12-13')], today)).toEqual({ days: 0, playedToday: false });
  });

  it('ignores days under a minute', () => {
    expect(streak([day('2026-12-15', 30), day('2026-12-16', 59)], today).days).toBe(0);
    expect(levelFor(59)).toBe(0);
    expect(levelFor(60)).toBe(1);
    expect(levelFor(45 * 60)).toBe(3);
  });

  it('crosses month ends', () => {
    expect(streak([day('2026-11-30'), day('2026-12-01')], new Date(2026, 11, 1)).days).toBe(2);
  });

  it('lays out Monday-first weeks ending this week', () => {
    const weeks = calendarWeeks([day('2026-12-16', 1800)], today, 3);
    expect(weeks).toHaveLength(3);
    const last = weeks[2]!;
    expect(last[0]!.date).toBe('2026-12-14'); // Monday
    expect(last[2]!.level).toBe(3); // 30 minutes on Wednesday
    expect(last[3]!.future).toBe(true);
    expect(weeks[0]![0]!.date).toBe('2026-11-30');
  });
});
