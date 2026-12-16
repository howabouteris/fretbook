import { usePractice } from '../../hooks/useLibrary';
import { useLocalSetting } from '../../hooks/useLocalSetting';
import { calendarWeeks, streak, type CalendarCell } from '../../utils/practice';
import { cx } from '../ui/primitives';

export const PRACTICE_CALENDAR_SETTING = 'practiceCalendar';
const WEEKS = 18;

// One hue (the brand violet), more time = deeper. Level 0 is the empty well.
const LEVEL = [
  'bg-zinc-200/70 dark:bg-white/8',
  'bg-brand-200 dark:bg-brand-900',
  'bg-brand-400 dark:bg-brand-700',
  'bg-brand-600 dark:bg-brand-500',
  'bg-brand-800 dark:bg-brand-300',
];

const fmtDay = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const minutes = (s: number) => (s < 60 ? 'under a minute' : `${Math.round(s / 60)} min`);
const describe = (c: CalendarCell) => (c.seconds ? `${fmtDay(c.date)}: ${minutes(c.seconds)}, ${c.songs} song${c.songs === 1 ? '' : 's'}` : `${fmtDay(c.date)}: no practice`);

/** Your streak, with a GitHub-style grid of the days you played (the grid can be turned off in Settings). */
export function StreakCard({ className }: { className?: string }) {
  const days = usePractice();
  const [showGrid] = useLocalSetting<boolean>(PRACTICE_CALENDAR_SETTING, true);
  // 126 cells: cheap enough to work out on every render, and always on today's date.
  const today = new Date();
  const weeks = calendarWeeks(days ?? [], today, WEEKS);
  const s = streak(days ?? [], today);
  const active = weeks.flat().filter((c) => c.level > 0).length;

  return (
    <section aria-labelledby="streak-h" className={cx('emboss flex min-w-0 flex-col gap-3 rounded-[1.75rem] p-4 sm:p-5', className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <h2 id="streak-h" className="text-lg font-extrabold whitespace-nowrap sm:text-xl">
          {s.days ? `${s.days}-day streak` : 'No streak yet'}
        </h2>
        <p className={cx('text-[0.8125rem] font-semibold', s.playedToday ? 'text-[oklch(52%_0.11_80)] dark:text-moon' : s.days ? 'text-amber-800 dark:text-amber-300' : 'text-zinc-500')}>
          {s.playedToday ? 'Played today' : s.days ? 'Play today to keep it' : 'Play a song for a minute'}
        </p>
      </div>
      <p className="-mt-2 text-xs text-zinc-500">
        {active} day{active === 1 ? '' : 's'} in the last {WEEKS} weeks
      </p>
      {showGrid && (
        <div
          className="flex justify-end gap-[3px] overflow-hidden sm:gap-1"
          role="img"
          aria-label={`Practice calendar: ${active} day${active === 1 ? '' : 's'} practised in the last ${WEEKS} weeks.`}
        >
          {weeks.map((col, w) => (
            <div key={w} className="flex flex-col gap-[3px] sm:gap-1">
              {col.map((c) => (
                <span key={c.date} title={c.future ? undefined : describe(c)} className={cx('size-[11px] shrink-0 rounded-[3px]', c.future ? 'bg-transparent' : LEVEL[c.level])} />
              ))}
            </div>
          ))}
        </div>
      )}
      {showGrid && (
        <div className="-mt-1 flex items-center justify-end gap-1 text-xs text-zinc-500" aria-hidden>
          Less
          {LEVEL.map((l, i) => (
            <span key={i} className={cx('size-[11px] rounded-[3px]', l)} />
          ))}
          More
        </div>
      )}
    </section>
  );
}
