import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { useFilters } from '../../context/FiltersContext';
import type { Language } from '../../types/song';
import { PRESET_PROGRESSIONS, normaliseProgression } from '../../utils/progressions';
import { PROGRESS_PARTS } from '../../utils/progress';
import { SORT_OPTIONS, type SortMode } from '../../utils/sort';
import { canonicalKey, type AliasIndex, type ArtistSummary } from '../../utils/artists';
import { Chip, cx, inputClass } from '../ui/primitives';

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-xs font-bold tracking-[0.08em] text-zinc-500 uppercase">{title}</legend>
      <div className="flex flex-wrap gap-2">{children}</div>
    </fieldset>
  );
}

/**
 * Every library filter and the sort order in one sheet, opened from a single Filters button.
 * A bottom sheet on phones, a centred panel on bigger screens. Built on <dialog>, so focus,
 * Esc and the backdrop behave as people expect.
 */
export function FiltersDialog({
  open,
  onClose,
  shown,
  languages,
  tags,
  artists,
  aliases,
  sort,
  setSort,
}: {
  open: boolean;
  onClose: () => void;
  shown: number;
  languages: Language[];
  tags: string[];
  artists: ArtistSummary[];
  aliases: AliasIndex | undefined;
  sort: SortMode;
  setSort: (s: SortMode) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const { filters, setFilters, toggleLanguage, reset, activeCount } = useFilters();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const artistKey = filters.artist && canonicalKey(filters.artist, aliases, true);
  const prog = normaliseProgression(filters.progression);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      aria-labelledby="filters-h"
      className={cx(
        'emboss fixed inset-x-0 bottom-0 mx-auto mt-auto mb-0 max-h-[85svh] w-full max-w-none overflow-hidden rounded-t-[1.75rem] p-0 text-zinc-900 backdrop:bg-zinc-950/40 dark:text-zinc-100',
        'sm:inset-0 sm:my-auto sm:max-w-lg sm:rounded-[1.75rem]',
      )}
    >
      <div className="flex max-h-[85svh] flex-col bg-[oklch(99.2%_0.004_292)] dark:bg-[oklch(17%_0.05_285)]">
        <header className="flex items-center gap-2 px-5 pt-4 pb-2">
          <h2 id="filters-h" className="text-lg font-extrabold">
            Filters and sort
          </h2>
          <button type="button" onClick={onClose} aria-label="Close filters" className="-mr-2 ml-auto rounded-full p-2 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/10">
            <X className="size-5" />
          </button>
        </header>

        <div className="flex flex-col gap-5 overflow-y-auto px-5 py-3">
          <label className="flex flex-col gap-2">
            <span className="text-xs font-bold tracking-[0.08em] text-zinc-500 uppercase">Sort by</span>
            <select value={sort} onChange={(e) => setSort(e.target.value as SortMode)} className={inputClass}>
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>

          {languages.length > 1 && (
            <Group title="Language">
              {languages.map((l) => (
                <Chip key={l} active={filters.languages.includes(l)} onClick={() => toggleLanguage(l)}>
                  {l}
                </Chip>
              ))}
            </Group>
          )}

          {PROGRESS_PARTS.map((part) => {
            const value = filters.progress[part.key];
            const set = (v: string) => setFilters({ progress: { ...filters.progress, [part.key]: value === v ? '' : v } });
            return (
              <Group key={part.key} title={part.label}>
                {part.levels.map((l) => (
                  <Chip key={l.value} active={value === l.value} onClick={() => set(l.value)}>
                    {l.label}
                  </Chip>
                ))}
                <Chip active={value === 'unset'} onClick={() => set('unset')}>
                  Not rated
                </Chip>
              </Group>
            );
          })}

          <label className="flex flex-col gap-2">
            <span className="text-xs font-bold tracking-[0.08em] text-zinc-500 uppercase">Artist</span>
            <select value={artistKey} onChange={(e) => setFilters({ artist: e.target.value })} className={inputClass}>
              <option value="">Any artist ({artists.length})</option>
              {filters.artist && !artists.some((a) => a.key === artistKey) && <option value={filters.artist}>{filters.artist}</option>}
              {artists.map((a) => (
                <option key={a.key} value={a.key}>
                  {a.name}
                  {a.aka.length ? ` · ${a.aka.join(' · ')}` : ''} ({a.count})
                </option>
              ))}
            </select>
          </label>

          <Group title="Chord progression">
            {PRESET_PROGRESSIONS.map((p) => (
              <Chip key={p.value} active={prog === p.value} onClick={() => setFilters({ progression: prog === p.value ? '' : p.value })}>
                {p.label}
              </Chip>
            ))}
            <label className="flex w-full items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
              <input type="checkbox" className="accent-brand-600 dark:accent-brand-300" checked={filters.includeRotations} onChange={(e) => setFilters({ includeRotations: e.target.checked })} />
              Match rotations (1-5-6-4 also finds 6-4-1-5)
            </label>
          </Group>

          {tags.length > 0 && (
            <Group title="Tag">
              {tags.map((t) => (
                <Chip key={t} active={filters.tag === t} onClick={() => setFilters({ tag: filters.tag === t ? '' : t })}>
                  #{t}
                </Chip>
              ))}
            </Group>
          )}
        </div>

        <footer className="flex items-center gap-3 border-t border-zinc-200 px-5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] dark:border-white/10">
          <button type="button" onClick={reset} disabled={!activeCount} className="h-11 rounded-full px-4 text-sm font-semibold whitespace-nowrap underline-offset-4 hover:underline disabled:opacity-40">
            Clear all
          </button>
          <button
            type="button"
            onClick={onClose}
            className="ml-auto h-11 rounded-full bg-brand-600 px-5 text-sm font-bold whitespace-nowrap text-white dark:bg-brand-300 dark:text-brand-950"
          >
            Show {shown} song{shown === 1 ? '' : 's'}
          </button>
        </footer>
      </div>
    </dialog>
  );
}
