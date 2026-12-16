import { cx } from '../ui/primitives';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

/** Big, thumb-friendly A–Z grid. Letters with no matches are dimmed but still tappable. */
export function AZKeypad({ value, onChange, counts }: { value: string; onChange: (l: string) => void; counts: Map<string, number> }) {
  return (
    <div role="radiogroup" aria-label="Initial letter" className="grid grid-cols-7 gap-1.5 sm:grid-cols-9 lg:grid-cols-13">
      {LETTERS.map((l) => {
        const n = counts.get(l) ?? 0;
        const active = value === l;
        return (
          <button
            key={l}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={`${l}, ${n} match${n === 1 ? '' : 'es'}`}
            onClick={() => onChange(active ? '' : l)}
            className={cx(
              'relative flex aspect-square min-h-11 items-center justify-center rounded-xl text-xl font-semibold transition-colors active:scale-95',
              active
                ? 'bg-brand-600 text-white dark:bg-brand-300 dark:text-brand-950'
                : n
                  ? 'bg-zinc-100 text-zinc-900 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700'
                  : 'bg-zinc-50 text-zinc-400 dark:bg-zinc-900 dark:text-zinc-600',
            )}
          >
            {l}
            {n > 0 && <span className={cx('absolute top-1 right-1.5 text-[10px] font-medium', active ? 'text-zinc-300 dark:text-zinc-500' : 'text-zinc-400')}>{n}</span>}
          </button>
        );
      })}
    </div>
  );
}
