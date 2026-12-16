import { Flame, X } from 'lucide-react';
import { usePractice } from '../../hooks/useLibrary';
import { useLocalSetting } from '../../hooks/useLocalSetting';
import { calendarWeeks, streak, type CalendarCell } from '../../utils/practice';
import { cx } from '../ui/primitives';

export const PRACTICE_CALENDAR_SETTING = 'practiceCalendar';
const WEEKS = 18;

// One hue (emerald), more time = deeper. Level 0 is the empty grey.
const LEVEL = [
  'bg-zinc-100 dark:bg-zinc-800',
  'bg-emerald-200 dark:bg-emerald-900',
  'bg-emerald-400 dark:bg-emerald-700',
  'bg-emerald-600 dark:bg-emerald-500',
  'bg-emerald-800 dark:bg-emerald-300',
];

const fmtDay = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const minutes = (s: number) => (s < 60 ? 'under a minute' : `${Math.round(s / 60)} min`);
const describe = (c: CalendarCell) => (c.seconds ? `${fmtDay(c.date)}: ${minutes(c.seconds)}, ${c.songs} song${c.songs === 1 ? '' : 's'}` : `${fmtDay(c.date)}: no practice`);

/** GitHub-style grid of the days you played, with your current streak. */
export function PracticeCard() {
  const days = usePractice();
  const [show, setShow] = useLocalSetting<boolean>(PRACTICE_CALENDAR_SETTING, true);
  // 126 cells: cheap enough to work out on every render, and always on today's date.
  const today = new Date();
  const weeks = calendarWeeks(days ?? [], today, WEEKS);
  const s = streak(days ?? [], today);

  if (!show || !days?.length) return null;
  const active = weeks.flat().filter((c) => c.level > 0).length;

  const headline =
    s.days === 0
      ? 'Play a song for a minute to start a streak'
      : s.playedToday
        ? `${s.days}-day streak. You've played today.`
        : `${s.days}-day streak. Play today to keep it going.`;

  return (
    <section aria-labelledby="practice-h" className="mb-4 rounded-2xl border border-zinc-200 p-3 sm:p-4 dark:border-zinc-800">
      <div className="mb-2 flex items-start gap-2">
        <Flame className={cx('mt-0.5 size-5 shrink-0', s.days ? 'text-amber-600 dark:text-amber-400' : 'text-zinc-400')} aria-hidden />
        <div className="min-w-0 flex-1">
          <h2 id="practice-h" className="text-sm font-semibold">
            {headline}
          </h2>
          <p className="text-xs text-zinc-500">
            {active} day{active === 1 ? '' : 's'} in the last {WEEKS} weeks
          </p>
        </div>
        <button type="button" onClick={() => setShow(false)} aria-label="Hide practice calendar" title="Hide (turn it back on in Settings)" className="-m-1 rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200">
          <X className="size-4" />
        </button>
      </div>
      <div className="flex gap-[3px] overflow-hidden" role="img" aria-label={`Practice calendar: ${active} days practised in the last ${WEEKS} weeks.`}>
        {weeks.map((col, w) => (
          <div key={w} className="flex flex-col gap-[3px]">
            {col.map((c) => (
              <span
                key={c.date}
                title={c.future ? undefined : describe(c)}
                className={cx('size-[11px] rounded-[3px] sm:size-3', c.future ? 'bg-transparent' : LEVEL[c.level])}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="mt-2 flex items-center gap-1 text-[11px] text-zinc-500" aria-hidden>
        Less
        {LEVEL.map((l, i) => (
          <span key={i} className={cx('size-[11px] rounded-[3px]', l)} />
        ))}
        More
      </div>
    </section>
  );
}
