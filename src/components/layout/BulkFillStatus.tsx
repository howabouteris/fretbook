import { useState } from 'react';
import { Loader2, Sparkles, X } from 'lucide-react';
import { dismissBulkFill, stopBulkFill, useBulkFill, type FillOutcome } from '../../services/bulkFill';
import { cx } from '../ui/primitives';

const LABEL: Record<FillOutcome, string> = { filled: 'Filled', romanised: 'Romanised', skipped: 'Skipped', failed: 'Failed' };
const TONE: Record<FillOutcome, string> = {
  filled: 'text-emerald-600 dark:text-emerald-400',
  romanised: 'text-emerald-600 dark:text-emerald-400',
  skipped: 'text-zinc-500',
  failed: 'text-rose-600 dark:text-rose-400',
};

/** Floating progress for "Fill with AI". Keeps running while you move around the app. */
export function BulkFillStatus() {
  const s = useBulkFill();
  const [open, setOpen] = useState(false);
  if (!s.total) return null;
  const done = s.results.length;
  const count = (o: FillOutcome) => s.results.filter((r) => r.outcome === o).length;
  const ok = count('filled') + count('romanised');

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-2 top-2 z-40 mx-auto max-w-md rounded-2xl border border-zinc-200 bg-white/95 p-3 text-sm shadow-lg backdrop-blur lg:right-4 lg:left-auto dark:border-zinc-700 dark:bg-zinc-900/95"
    >
      <div className="flex items-center gap-2">
        {s.running ? <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden /> : <Sparkles className="size-4 shrink-0" aria-hidden />}
        <span className="min-w-0 flex-1 truncate">
          {s.running ? (
            <>
              AI filling {Math.min(done + 1, s.total)} of {s.total}
              {s.current && <span className="text-zinc-500">: {s.current}</span>}
            </>
          ) : (
            <>
              Done: {ok} filled{count('failed') ? `, ${count('failed')} failed` : ''}
              {count('skipped') ? `, ${count('skipped')} skipped` : ''}
            </>
          )}
        </span>
        {done > 0 && (
          <button type="button" className="text-xs underline" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
            {open ? 'Hide' : 'Details'}
          </button>
        )}
        {s.running ? (
          <button type="button" className="rounded-lg border border-zinc-300 px-2 py-0.5 text-xs dark:border-zinc-600" onClick={stopBulkFill}>
            Stop
          </button>
        ) : (
          <button type="button" aria-label="Close" className="rounded p-1 hover:bg-zinc-100 dark:hover:bg-zinc-800" onClick={dismissBulkFill}>
            <X className="size-4" />
          </button>
        )}
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
        <div className="h-full bg-zinc-900 transition-all dark:bg-zinc-100" style={{ width: `${(done / s.total) * 100}%` }} />
      </div>
      {s.stopped && <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">{s.stopped}</p>}
      {!s.running && ok > 0 && <p className="mt-2 text-xs text-zinc-500">Filled songs are marked “AI: check me”. Play them along with a recording and fix anything that's off.</p>}
      {open && (
        <ul className="mt-2 max-h-60 overflow-y-auto border-t border-zinc-200 pt-2 dark:border-zinc-800">
          {s.results.map((r) => (
            <li key={r.id} className="flex gap-2 py-0.5 text-xs">
              <span className={cx('w-16 shrink-0 font-medium', TONE[r.outcome])}>{LABEL[r.outcome]}</span>
              <span className="min-w-0 flex-1">
                <a href={`#/song/${encodeURIComponent(r.id)}`} className="underline">
                  {r.title}
                </a>
                {r.message && <span className="text-zinc-500"> · {r.message}</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
