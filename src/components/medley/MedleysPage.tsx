import { Layers, Play, Plus, Shuffle } from 'lucide-react';
import { useMedleys } from '../../hooks/useLibrary';
import { navigate } from '../../hooks/useRoute';
import { storage } from '../../services/storageAdapter';
import { CANON } from '../../utils/progressions';
import { Button, EmptyState } from '../ui/primitives';

/** Start a medley and open the builder. A canon medley starts on the progression finder. */
export async function newMedley(kind: 'canon' | 'mashup', progression?: string) {
  const m = await storage.createMedley(kind === 'canon' ? `${progression && progression !== CANON ? progression : 'Canon'} medley` : 'New mashup', {
    progression: kind === 'canon' ? (progression ?? CANON) : undefined,
  });
  navigate({ name: 'medleyEdit', id: m.id });
}

export function MedleysPage() {
  const medleys = useMedleys();

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pt-4 pb-28 lg:px-8 lg:pt-8">
      <header className="mb-5">
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight lg:text-3xl">
          <Layers className="size-6" /> Medleys & mashups
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          Stitch together sections of your songs, all in one key. They stay linked, so fixing a lyric in the original fixes it here too.
        </p>
      </header>

      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => void newMedley('canon')}
          className="flex flex-col items-start gap-1 rounded-2xl border border-zinc-200 p-4 text-left whitespace-normal hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900"
        >
          <span className="flex items-center gap-2 font-medium">
            <Shuffle className="size-4" /> Canon medley
          </span>
          <span className="text-sm text-zinc-500">Bits of songs that share a progression (卡農 by default, or 4-5-3-6, 1-5-6-4…). Fretbook finds them and can draft one for you.</span>
        </button>
        <button
          type="button"
          onClick={() => void newMedley('mashup')}
          className="flex flex-col items-start gap-1 rounded-2xl border border-zinc-200 p-4 text-left whitespace-normal hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900"
        >
          <span className="flex items-center gap-2 font-medium">
            <Plus className="size-4" /> Free mashup
          </span>
          <span className="text-sm text-zinc-500">Pick any sections from any songs, in any order.</span>
        </button>
      </div>

      {medleys === undefined ? null : medleys.length === 0 ? (
        <EmptyState title="No medleys yet">Start one above.</EmptyState>
      ) : (
        <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
          {medleys.map((m) => (
            <li key={m.id} className="flex items-center gap-3 py-3">
              <a href={`#/medley/${encodeURIComponent(m.id)}/edit`} className="min-w-0 flex-1">
                <span className="block truncate font-medium">{m.name}</span>
                <span className="text-sm text-zinc-500">
                  {m.parts.length} piece{m.parts.length === 1 ? '' : 's'} · Key {m.key}
                  {m.capo ? ` · Capo ${m.capo}` : ''}
                  {m.progression ? ` · ${m.progression}` : ''}
                </span>
              </a>
              <Button size="sm" disabled={!m.parts.length} onClick={() => navigate({ name: 'medley', id: m.id })}>
                <Play className="size-4" /> Play
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
