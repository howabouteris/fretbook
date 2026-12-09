import { useState } from 'react';
import { Languages, ListMusic, Wand2, Waypoints } from 'lucide-react';
import type { Song } from '../../types/song';
import { convertSongScript, getSongAssistant, romanizationUnits } from '../../services/aiSongAssistant';
import { CHINESE_LANGUAGES, chordsOverLyricsToInline, isRomanizable, serializeSections } from '../../utils/songSource';
import type { Meta } from './SongEditor';
import { Button } from '../ui/primitives';
import { useToast } from '../ui/Toast';

/** Editor "Tools" tab: offline helpers that rewrite the source. */
export function AssistPanel({ draft, source, onSource, onMeta }: { draft: Song; source: string; onSource: (s: string) => void; onMeta: (m: Partial<Meta>) => void }) {
  const assistant = getSongAssistant();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const isChinese = CHINESE_LANGUAGES.includes(draft.language);

  const run = async (label: string, fn: () => Promise<void>) => {
    setBusy(label);
    try {
      await fn();
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), 'error');
    } finally {
      setBusy(null);
    }
  };

  const card = 'flex flex-col gap-3 rounded-2xl border border-zinc-200 p-4 dark:border-zinc-800';

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-zinc-500">
        Helpers that rewrite the source on the left. Nothing is saved until you press Save.
      </p>

      <section className={card}>
        <h3 className="flex items-center gap-2 font-semibold">
          <ListMusic className="size-4" /> Line up chord rows
        </h3>
        <p className="text-sm text-zinc-500">Pasted chords sitting on their own line above the lyrics? This moves them into place.</p>
        <div>
          <Button size="sm" disabled={!source.trim()} onClick={() => onSource(chordsOverLyricsToInline(source))}>
            Fix chord lines
          </Button>
        </div>
      </section>

      {isChinese && (
        <section className={card}>
          <h3 className="flex items-center gap-2 font-semibold">
            <Languages className="size-4" /> Chinese script (OpenCC, offline)
          </h3>
          <p className="text-sm text-zinc-500">Rewrites the stored lyrics. Chords and romanisation stay on the same syllables. The viewer can also switch scripts on the fly without changing what's stored.</p>
          <div className="flex gap-2">
            <Button
              size="sm"
              disabled={!!busy}
              onClick={() =>
                run('script', async () => {
                  onSource(serializeSections(await convertSongScript(draft.sections, 'simplified'), draft.language));
                  onMeta({ script: 'simplified' });
                })
              }
            >
              To Simplified 简
            </Button>
            <Button
              size="sm"
              disabled={!!busy}
              onClick={() =>
                run('script', async () => {
                  onSource(serializeSections(await convertSongScript(draft.sections, 'traditional'), draft.language));
                  onMeta({ script: 'traditional' });
                })
              }
            >
              To Traditional 繁
            </Button>
          </div>
        </section>
      )}

      <section className={card}>
        <h3 className="flex items-center gap-2 font-semibold">
          <Waypoints className="size-4" /> Tag progressions from chords
        </h3>
        <p className="text-sm text-zinc-500">Reads each section's chords relative to the shape key and suggests Nashville-number tags.</p>
        <div>
          <Button
            size="sm"
            disabled={!!busy}
            onClick={() =>
              run('prog', async () => {
                const found = await assistant.tagProgressions(draft);
                const merged = [...new Set([...draft.progressions, ...found])];
                onMeta({ progressions: merged });
                toast(found.length ? `Found ${found.join(', ')}` : 'No common progressions detected');
              })
            }
          >
            Detect progressions
          </Button>
        </div>
      </section>

      <section className={card}>
        <h3 className="flex items-center gap-2 font-semibold">
          <Wand2 className="size-4" /> Auto-romanise
        </h3>
        <p className="text-sm text-zinc-500">
          {assistant.capabilities.has('romanize')
            ? 'Fills missing readings for every lyric token. Check the results; heteronyms (e.g. 行, 樂) are easy to get wrong.'
            : 'Turn on the AI assistant in Backup & settings (needs your AI passcode). Until then, type readings on the “@” line under each lyric line.'}
        </p>
        <div>
          <Button
            size="sm"
            disabled={!assistant.capabilities.has('romanize') || !!busy || draft.romanizationSystem === 'none'}
            onClick={() =>
              run('roman', async () => {
                const units = romanizationUnits(draft.sections);
                const flat = units.flat();
                const readings = await assistant.romanize({ language: draft.language, system: draft.romanizationSystem, units: flat });
                let i = 0;
                const sections = draft.sections.map((s) => ({
                  ...s,
                  lines: s.lines.map((l) => ({
                    ...l,
                    tokens: l.tokens.map((t) => (isRomanizable(t) ? { ...t, romanized: t.romanized || readings[i++] } : t)),
                  })),
                }));
                onSource(serializeSections(sections, draft.language));
              })
            }
          >
            Romanise missing readings
          </Button>
        </div>
      </section>

      {busy && <p className="text-sm text-zinc-500" aria-live="polite">Working…</p>}
    </div>
  );
}
