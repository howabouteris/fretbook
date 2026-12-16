import type { PracticeDay } from '../types/song';

/** A day counts towards the streak after this much time with a song open. */
export const PRACTICE_DAY_SECONDS = 60;

/** Local calendar date, e.g. "2026-12-16" (not UTC, so late-night sessions land on the right day). */
export function localDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function addDays(d: Date, n: number): Date {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() + n);
  return x;
}

export interface Streak {
  /** Days in a row, ending today or yesterday. */
  days: number;
  playedToday: boolean;
}

export function streak(days: PracticeDay[], today: Date): Streak {
  const done = new Set(days.filter((d) => d.seconds >= PRACTICE_DAY_SECONDS).map((d) => d.date));
  const playedToday = done.has(localDate(today));
  let n = 0;
  for (let d = playedToday ? today : addDays(today, -1); done.has(localDate(d)); d = addDays(d, -1)) n++;
  return { days: n, playedToday };
}

export interface CalendarCell {
  date: string;
  seconds: number;
  songs: number;
  /** 0 = nothing (or under a minute), 1–4 = more time. */
  level: 0 | 1 | 2 | 3 | 4;
  future: boolean;
}

export function levelFor(seconds: number): CalendarCell['level'] {
  const min = seconds / 60;
  return seconds < PRACTICE_DAY_SECONDS ? 0 : min < 10 ? 1 : min < 30 ? 2 : min < 60 ? 3 : 4;
}

/** Columns of weeks (Monday first), the last one holding today. */
export function calendarWeeks(days: PracticeDay[], today: Date, weeks: number): CalendarCell[][] {
  const byDate = new Map(days.map((d) => [d.date, d]));
  const mondayOffset = (today.getDay() + 6) % 7;
  const start = addDays(today, -mondayOffset - (weeks - 1) * 7);
  const todayKey = localDate(today);
  const out: CalendarCell[][] = [];
  for (let w = 0; w < weeks; w++) {
    const col: CalendarCell[] = [];
    for (let i = 0; i < 7; i++) {
      const d = addDays(start, w * 7 + i);
      const key = localDate(d);
      const rec = byDate.get(key);
      col.push({ date: key, seconds: rec?.seconds ?? 0, songs: rec?.songIds.length ?? 0, level: levelFor(rec?.seconds ?? 0), future: key > todayKey });
    }
    out.push(col);
  }
  return out;
}
