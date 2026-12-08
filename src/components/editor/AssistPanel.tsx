import { useState } from 'react';
import { Globe, Languages, ListMusic, Wand2, Waypoints } from 'lucide-react';
import type { Song } from '../../types/song';
import { convertSongScript, getSongAssistant, romanizationUnits, type ImportDraft } from '../../services/aiSongAssistant';
import { CHINESE_LANGUAGES, isRomanizable, serializeSections } from '../../utils/songSource';
import { chordsOverLyricsToInline } from '../../utils/songSource';
import type { Meta } from './SongEditor';
import { Button, cx, inputClass } from '../ui/primitives';
import { useToast } from '../ui/Toast';

export function AssistPanel({ draft, source, onSource, onMeta }: { draft: Song; source: string; onSource: (s: string) => void; onMeta: (m: Partial<Meta>) => void }) {
  const assistant = getSongAssistant();
  const toast = useToast();
  const [raw, setRaw] = useState('');
  const [notes, setNotes] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [lookup, setLookup] = useState({ title: draft.title, artist: draft.artist });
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

  const applyDraft = (d: ImportDraft, mode: 'replace' | 'append') => {
    onSource(mode === 'replace' || !source.trim() ? d.source : `${source.trim()}\n\n${d.source}`);
    const meta: Partial<Meta> = {};
    if (d.meta.title && !draft.title) meta.title = d.meta.title;
    if (d.meta.artist && !draft.artist) meta.artist = d.meta.artist;
    if (d.meta.key) meta.originalKey = d.meta.key;
    if (d.meta.capo !== undefined) meta.capo = d.meta.capo;
    if (d.meta.bpm) meta.bpm = String(d.meta.bpm);
    if (d.progressions.length) meta.progressions = [...new Set([...draft.progressions, ...d.progressions])];
    if (Object.keys(meta).length) onMeta(meta);
    setNotes(d.notes);
  };

  const card = 'flex flex-col gap-3 rounded-2xl border border-zinc-200 p-4 dark:border-zinc-800';

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-zinc-500">
        Assistant: <strong className="text-zinc-900 dark:text-zinc-100">{assistant.name}</strong>. Everything lands in the editor for you to review before saving.
      </p>

      <section className={card}>
        <h3 className="flex items-center gap-2 font-semibold">
          <ListMusic className="size-4" /> Paste lyrics & chords
        </h3>
        <textarea
          value={raw}
          onChange={(e) => setRaw(e.target.value)}
          rows={8}
          spellCheck={false}
          placeholder={'Paste chords-above-lyrics, ChordPro or inline [C]chords.\n\nVerse 1:\nG         D\n好一朵美麗的茉莉花'}
          className={cx(inputClass, 'h-auto py-2 font-mono')}
        />
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" size="sm" disabled={!raw.trim() || !!busy} onClick={() => run('paste', async () => applyDraft(await assistant.cleanPaste(raw, draft.language), 'replace'))}>
            Clean & replace source
          </Button>
          <Button size="sm" disabled={!raw.trim() || !!busy} onClick={() => run('paste', async () => applyDraft(await assistant.cleanPaste(raw, draft.language), 'append'))}>
            Append
          </Button>
          <Button size="sm" variant="ghost" disabled={!source.trim()} onClick={() => onSource(chordsOverLyricsToInline(source))} title="Convert chord lines already in the source">
            Fix chord lines in source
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
            : 'Needs an LLM backend (see src/services/aiSongAssistant.ts). Until then, type readings on the “@” line under each lyric line.'}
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

      <section className={card}>
        <h3 className="flex items-center gap-2 font-semibold">
          <Globe className="size-4" /> Online lookup
        </h3>
        <div className="grid gap-2 sm:grid-cols-2">
          <input className={inputClass} placeholder="Title" value={lookup.title} onChange={(e) => setLookup({ ...lookup, title: e.target.value })} />
          <input className={inputClass} placeholder="Artist" value={lookup.artist} onChange={(e) => setLookup({ ...lookup, artist: e.target.value })} />
        </div>
        <p className="text-sm text-zinc-500">
          {assistant.capabilities.has('lookup')
            ? 'Results are a draft: verify chords and lyrics against a source you trust.'
            : 'Not connected. Lyrics are usually copyrighted, so lookups should go through a licensed source on your own server.'}
        </p>
        <div>
          <Button
            size="sm"
            disabled={!assistant.capabilities.has('lookup') || !lookup.title.trim() || !!busy || !navigator.onLine}
            onClick={() => run('lookup', async () => applyDraft(await assistant.lookupSong({ ...lookup, language: draft.language }), 'replace'))}
          >
            Look up
          </Button>
        </div>
      </section>

      {busy && <p className="text-sm text-zinc-500" aria-live="polite">Working…</p>}
      {notes.length > 0 && (
        <ul className="list-disc rounded-2xl bg-amber-50 py-3 pr-4 pl-8 text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
          {notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
