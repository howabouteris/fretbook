import type { EntryPoint } from '../../types/song';
import { MAX_ENTRY_POINTS } from '../../utils/entryPoints';
import { Button } from '../ui/primitives';

export function EntryPointsPanel({
  candidates,
  excluded,
  suggestedIds,
  onChange,
}: {
  candidates: EntryPoint[];
  excluded: Set<string>;
  suggestedIds: Set<string>;
  onChange: (s: Set<string>) => void;
}) {
  const chosen = candidates.filter((c) => !excluded.has(c.id)).length;
  const firstOfSection = new Set<string>();
  const seen = new Set<string>();
  for (const c of candidates) if (!seen.has(c.sectionId)) (seen.add(c.sectionId), firstOfSection.add(c.id));

  const toggle = (id: string) => {
    const n = new Set(excluded);
    if (n.has(id)) n.delete(id);
    else n.add(id);
    onChange(n);
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-zinc-500">
        Valid 接歌 starts are section openings and lines that begin a phrase. Mark sentence continuations with <code>~</code> in the source so they never appear here. Untick any you don't want in Game Mode.
      </p>
      {chosen > MAX_ENTRY_POINTS && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          {chosen} entry points ticked. Aim for {MAX_ENTRY_POINTS} or fewer: keep the lines you'd actually jump in on, like each section's first line. “Suggested” does that for you.
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant={chosen > MAX_ENTRY_POINTS ? 'primary' : 'secondary'} onClick={() => onChange(new Set(candidates.filter((c) => !suggestedIds.has(c.id)).map((c) => c.id)))} title="Each section's first line, repeated sections counted once">
          Suggested ({suggestedIds.size})
        </Button>
        <Button size="sm" onClick={() => onChange(new Set())}>All</Button>
        <Button size="sm" onClick={() => onChange(new Set(candidates.map((c) => c.id)))}>None</Button>
      </div>
      <table className="w-full text-left text-sm">
        <thead className="text-xs text-zinc-500">
          <tr>
            <th className="w-8 py-1"><span className="sr-only">Include</span></th>
            <th className="w-10">A–Z</th>
            <th>Line</th>
            <th className="w-20">Chord</th>
            <th className="w-24">Section</th>
          </tr>
        </thead>
        <tbody>
          {candidates.map((c) => (
            <tr key={c.id} className="border-t border-zinc-100 dark:border-zinc-800">
              <td className="py-2">
                <input type="checkbox" className="size-4 accent-brand-600 dark:accent-brand-300" checked={!excluded.has(c.id)} onChange={() => toggle(c.id)} aria-label={`Include “${c.lineText}”`} />
              </td>
              <td className="font-mono text-lg font-bold">{c.initialLetter || <span className="text-xs font-normal text-amber-600" title="Add romanisation so this line gets a letter">?</span>}</td>
              <td>
                <div className="truncate">{c.lineText}</div>
                <div className="text-xs text-zinc-500">{c.romanizedFirst || 'no romanisation'}</div>
              </td>
              <td className="font-mono">{c.startingChord || '—'}</td>
              <td className="text-xs text-zinc-500">
                {c.section}
                {firstOfSection.has(c.id) && ' · start'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!candidates.length && <p className="text-sm text-zinc-500">No lyric lines yet.</p>}
    </div>
  );
}
