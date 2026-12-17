import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Archive, ArchiveRestore, ArrowLeft, Eye, Keyboard, ListChecks, Save, Sparkles, Trash2, Wrench, X } from 'lucide-react';
import { useSong } from '../../hooks/useLibrary';
import { goBack, navigate } from '../../hooks/useRoute';
import { storage } from '../../services/storageAdapter';
import { LANGUAGES, ROMANIZATION_SYSTEMS, type Language, type RomanizationSystem, type ScriptVariant, type Song } from '../../types/song';
import { parseSongSource, serializeSections, splitsHanPerChar } from '../../utils/songSource';
import { defaultEntryPoints, generateEntryPoints } from '../../utils/entryPoints';
import { ALL_KEYS, diatonicChords, parseKey, shapeKey } from '../../utils/chords';
import { DEFAULT_ROMANIZATION, defaultScript } from '../../utils/languages';
import { clearPendingDraft, peekPendingDraft } from '../../services/draftHandoff';
import { getSongAssistant, missingRomanizationUnits, romanizationGroups, romanizeSections, type ImportDraft } from '../../services/aiSongAssistant';
import { AI_CHECK_TAG, AUTO_ROMANISE_SETTING, isQueued, startBulkFill, useBulkFill } from '../../services/bulkFill';
import { useLocalSetting } from '../../hooks/useLocalSetting';
import { uid } from '../../utils/text';
import { LyricsView } from '../viewer/LyricsView';
import { Button, Field, cx, inputClass } from '../ui/primitives';
import { useToast } from '../ui/Toast';
import { EntryPointsPanel } from './EntryPointsPanel';
import { AssistPanel } from './AssistPanel';
import { ProgressionInput } from './ProgressionInput';
import { detectProgressions } from '../../utils/progressions';
import { SourceToolbar, insertAtCursor, toggleContinuation } from './SourceToolbar';

export interface Meta {
  title: string;
  artist: string;
  language: Language;
  script: ScriptVariant;
  romanizationSystem: RomanizationSystem;
  originalKey: string;
  capo: number;
  bpm: string;
  timeSignature: string;
  tags: string;
  progressions: string[];
  notes: string;
}

const BLANK: Meta = {
  title: '',
  artist: '',
  language: 'Mandarin',
  script: 'traditional',
  romanizationSystem: 'pinyin',
  originalKey: 'C',
  capo: 0,
  bpm: '',
  timeSignature: '',
  tags: '',
  progressions: [],
  notes: '',
};

type Pane = 'preview' | 'entries' | 'tools';

const SOURCE_PLACEHOLDER = `[Verse 1]
[C]Type lyrics with [G]chords in brackets
@ romanisation for the line above (optional)

[Chorus]
[F]Next section starts with a header`;

/** Meta for a new song, seeded from an AI search / import draft when there is one. */
function initialMeta(d: ImportDraft | null): Meta {
  if (!d) return BLANK;
  const language = d.meta.language ?? BLANK.language;
  return {
    ...BLANK,
    title: d.meta.title ?? '',
    artist: d.meta.artist ?? '',
    language,
    script: defaultScript(language),
    romanizationSystem: d.meta.romanizationSystem ?? DEFAULT_ROMANIZATION[language],
    originalKey: d.meta.key && parseKey(d.meta.key) ? d.meta.key : BLANK.originalKey,
    capo: d.meta.capo ?? 0,
    bpm: d.meta.bpm ? String(d.meta.bpm) : '',
    timeSignature: d.meta.bpm ? d.meta.timeSignature ?? '' : '',
    progressions: d.progressions,
  };
}

export function SongEditor({ id }: { id: string }) {
  const isNew = id === 'new';
  const existing = useSong(isNew ? undefined : id);
  const toast = useToast();
  const textRef = useRef<HTMLTextAreaElement>(null);

  const [pending] = useState(() => (isNew ? peekPendingDraft() : null));
  const [meta, setMeta] = useState<Meta>(() => initialMeta(pending));
  const [source, setSource] = useState(pending?.source ?? '');
  const [draftNotes, setDraftNotes] = useState<string[]>(pending?.notes ?? []);
  const [excluded, setExcluded] = useState<Set<string>>(new Set());
  // Until you pick entry points yourself, the suggested ones (section openings, no repeats) are used.
  const [entriesCustom, setEntriesCustom] = useState(false);
  const [loadedId, setLoadedId] = useState<string | null>(isNew ? 'new' : null);
  const [dirty, setDirty] = useState(Boolean(pending));
  const [pane, setPane] = useState<Pane>('preview');

  useEffect(() => {
    if (isNew) clearPendingDraft();
  }, [isNew]);
  const [showHelp, setShowHelp] = useState(false);

  // Load an existing song into the form once.
  useEffect(() => {
    if (!existing || loadedId === existing.id) return;
    const src = serializeSections(existing.sections, existing.language);
    const reparsed = parseSongSource(src, existing.language).sections;
    const chosen = new Set(
      existing.entryPoints.map((e) => {
        const idx = existing.sections.findIndex((s) => s.id === e.sectionId);
        return `${reparsed[idx]?.id ?? e.sectionId}:${e.lineIndex}`;
      }),
    );
    const candidates = generateEntryPoints({ sections: reparsed });
    setExcluded(new Set(existing.entryPoints.length ? candidates.filter((c) => !chosen.has(c.id)).map((c) => c.id) : []));
    setEntriesCustom(existing.entryPoints.length > 0);
    setMeta({
      title: existing.title,
      artist: existing.artist,
      language: existing.language,
      script: existing.script,
      romanizationSystem: existing.romanizationSystem,
      originalKey: existing.originalKey,
      capo: existing.capo,
      bpm: existing.bpm ? String(existing.bpm) : '',
      timeSignature: existing.timeSignature ?? '',
      tags: existing.tags.join(', '),
      progressions: existing.progressions,
      notes: existing.notes ?? '',
    });
    setSource(src);
    setLoadedId(existing.id);
    setDirty(false);
  }, [existing, loadedId]);

  const parsed = useMemo(() => parseSongSource(source, meta.language), [source, meta.language]);
  const candidates = useMemo(() => generateEntryPoints({ sections: parsed.sections }), [parsed]);
  const suggestedIds = useMemo(() => new Set(defaultEntryPoints(candidates).map((c) => c.id)), [candidates]);
  const effectiveExcluded = useMemo(
    () => (entriesCustom ? excluded : new Set(candidates.filter((c) => !suggestedIds.has(c.id)).map((c) => c.id))),
    [entriesCustom, excluded, candidates, suggestedIds],
  );

  const draft = useMemo<Song>(() => {
    const now = Date.now();
    return {
      id: isNew ? 'draft' : id,
      title: meta.title.trim(),
      artist: meta.artist.trim(),
      language: meta.language,
      script: meta.script,
      romanizationSystem: meta.romanizationSystem,
      originalKey: meta.originalKey,
      capo: meta.capo,
      bpm: meta.bpm ? Number(meta.bpm) || undefined : undefined,
      timeSignature: meta.timeSignature || undefined,
      tags: [...new Set(meta.tags.split(/[,，]/).map((t) => t.trim().toLowerCase()).filter(Boolean))],
      playlistIds: existing?.playlistIds ?? [],
      progressions: meta.progressions,
      sections: parsed.sections,
      entryPoints: candidates.filter((c) => !effectiveExcluded.has(c.id)),
      notes: meta.notes || undefined,
      source: existing?.source,
      archivedAt: existing?.archivedAt,
      progress: existing?.progress,
      createdAt: existing?.createdAt ?? now,
      updatedAt: existing?.updatedAt ?? now,
    };
  }, [meta, parsed, candidates, effectiveExcluded, existing, id, isNew]);

  const updateMeta = (patch: Partial<Meta>) => {
    setMeta((m) => ({ ...m, ...patch }));
    setDirty(true);
  };
  const [finding, setFinding] = useState<false | 'lyrics' | 'roman'>(false);
  const [autoRomanise] = useLocalSetting<boolean>(AUTO_ROMANISE_SETTING, true);
  /** Fill an empty song (e.g. one added from a title list) from an AI search, then add romanisation. Doesn't save. */
  const findWithAi = async () => {
    setFinding('lyrics');
    try {
      const assistant = getSongAssistant();
      const d = await assistant.lookupSong({ title: meta.title, artist: meta.artist || undefined, language: meta.language });
      let src = d.source;
      const notes = [...d.notes];
      if (assistant.capabilities.has('romanize')) {
        const sections = parseSongSource(src, meta.language).sections;
        if (romanizationGroups(sections, meta.language, meta.romanizationSystem).length) {
          setFinding('roman');
          // Each section in its own language: a "[Chorus | Cantonese]" in a Mandarin song gets Jyutping.
          const r = await romanizeSections(sections, meta.language, meta.romanizationSystem, (req) => assistant.romanize(req));
          src = serializeSections(r.sections, meta.language);
          if (r.error) notes.unshift(`Some romanisation didn't come through (${r.error instanceof Error ? r.error.message : 'AI error'}). Use Tools > Romanise missing readings.`);
        }
      }
      setSource(src);
      setMeta((m) => ({
        ...m,
        artist: m.artist || d.meta.artist || '',
        originalKey: d.meta.key && parseKey(d.meta.key) ? d.meta.key : m.originalKey,
        capo: d.meta.capo ?? m.capo,
        bpm: m.bpm || (d.meta.bpm ? String(d.meta.bpm) : ''),
        timeSignature: m.timeSignature || (!m.bpm && d.meta.bpm ? d.meta.timeSignature ?? '' : ''),
        progressions: [...new Set([...m.progressions, ...d.progressions])],
      }));
      setDraftNotes(notes);
      setDirty(true);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'AI search failed', 'error');
    } finally {
      setFinding(false);
    }
  };
  const fill = useBulkFill();
  const filling = !isNew && fill.running && isQueued(draft.id);
  /** Hand this song to the background filler (saving any title/artist changes first) and leave the editor. */
  const fillInBackground = async () => {
    const saved = await storage.saveSong({ ...draft, sections: [], entryPoints: [] });
    setDirty(false);
    startBulkFill([saved]);
    toast(`AI is finding “${saved.title}” in the background. Carry on with other songs.`);
    goBack({ name: 'library' });
  };
  const updateSource = (s: string) => {
    setSource(s);
    setDirty(true);
  };

  // Progressions read straight from the chords (offline, no AI needed), offered as one-tap suggestions.
  const detectedProgressions = useMemo(() => detectProgressions(draft), [draft]);
  /** Saves; returns the saved song's id, or null if it couldn't be saved. */
  const save = useCallback(async (): Promise<string | null> => {
    if (!draft.title) {
      toast('Add a title before saving.', 'error');
      return null;
    }
    if (!draft.sections.length) {
      toast('Add some lyrics before saving.', 'error');
      return null;
    }
    // Saving here counts as checking an AI-filled song.
    const toSave = { ...draft, id: isNew ? uid('song_') : draft.id, tags: draft.tags.filter((t) => t !== AI_CHECK_TAG) };
    const saved = await storage.saveSong(toSave);
    setDirty(false);
    // Fill any missing readings in the background; the floating AI panel shows progress.
    const romaniseLater =
      autoRomanise &&
      saved.romanizationSystem !== 'none' &&
      getSongAssistant().capabilities.has('romanize') &&
      missingRomanizationUnits(saved.sections).length > 0;
    toast(`Saved “${saved.title}”${romaniseLater ? ' · adding romanisation…' : ` · ${saved.entryPoints.length} entry points`}`);
    if (romaniseLater) void startBulkFill([saved]);
    if (isNew) {
      setLoadedId(saved.id);
      navigate({ name: 'edit', id: saved.id }, true);
    }
    return saved.id;
  }, [draft, isNew, toast, autoRomanise]);

  /** Save button: save, then return to where you came from (a new song opens its own page). */
  const saveAndLeave = async () => {
    const savedId = await save();
    if (!savedId) return;
    if (isNew) navigate({ name: 'song', id: savedId }, true);
    else goBack({ name: 'song', id: savedId });
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void save();
      } else if (mod && e.key === 'Enter') {
        e.preventDefault();
        void save().then((sid) => sid && navigate({ name: 'song', id: sid }, true));
      } else if (mod && e.shiftKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setPane('preview');
      } else if (mod && e.shiftKey && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        setPane('entries');
      } else if (e.key === 'F1' || (mod && e.key === '/')) {
        e.preventDefault();
        setShowHelp((x) => !x);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [save, id, isNew]);

  // Unsaved-changes guard
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);

  const palette = diatonicChords(shapeKey(meta.originalKey, meta.capo));

  const onSourceKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const ta = e.currentTarget;
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      updateSource(insertAtCursor(ta, '[', ']'));
    } else if (mod && e.key.toLowerCase() === 'j') {
      e.preventDefault();
      updateSource(toggleContinuation(ta));
    } else if (e.altKey && /^Digit[1-7]$/.test(e.code)) {
      e.preventDefault();
      const c = palette[Number(e.code.slice(5)) - 1];
      if (c) updateSource(insertAtCursor(ta, `[${c}]`));
    } else if (e.key === 'Tab' && !e.shiftKey) {
      // Jump to the end of the current [chord] bracket instead of leaving the textarea.
      const after = ta.value.slice(ta.selectionStart);
      const close = after.indexOf(']');
      const nextOpen = after.indexOf('[');
      if (close >= 0 && (nextOpen === -1 || close < nextOpen)) {
        e.preventDefault();
        ta.setSelectionRange(ta.selectionStart + close + 1, ta.selectionStart + close + 1);
      }
    }
  };

  if (!isNew && existing === undefined) return <p className="p-8 text-zinc-500">Loading…</p>;
  if (!isNew && existing === null) return <p className="p-8">Song not found.</p>;

  const romanMissing = splitsHanPerChar(meta.language) || meta.language === 'Japanese' || meta.language === 'Korean'
    ? parsed.sections.reduce((n, s) => n + s.lines.filter((l) => l.tokens.some((t) => t.text.trim() && !t.romanized)).length, 0)
    : 0;

  return (
    <div className="mx-auto flex w-full max-w-[1600px] flex-col px-4 pt-4 pb-28 lg:px-6 lg:pt-6 lg:pb-8">
      <header className="mb-4 flex flex-wrap items-center gap-2">
        {isNew && (
          <a href="#/new" aria-label="Other ways to add a song" className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800">
            <ArrowLeft className="size-5" />
          </a>
        )}
        <h1 className="mr-auto text-xl font-semibold tracking-tight lg:text-2xl">
          {isNew ? 'New song' : 'Edit song'}
          {dirty && <span className="ml-2 align-middle text-xs font-normal text-amber-600">● unsaved</span>}
        </h1>
        <Button variant="ghost" size="sm" onClick={() => setShowHelp((x) => !x)} className="hidden lg:inline-flex">
          <Keyboard className="size-4" /> Shortcuts
        </Button>
        {!isNew && existing && (
          <Button
            variant="ghost"
            size="sm"
            title={existing.archivedAt ? 'Show this song in Library and Game Mode again' : 'Hide from Library and Game Mode without deleting'}
            onClick={async () => {
              const archive = !existing.archivedAt;
              await storage.setSongsArchived([id], archive);
              toast(archive ? `Archived “${meta.title}”. Find it under Archive.` : `Restored “${meta.title}”`);
              if (archive) navigate({ name: 'library' });
            }}
          >
            {existing.archivedAt ? <ArchiveRestore className="size-4" /> : <Archive className="size-4" />} {existing.archivedAt ? 'Restore' : 'Archive'}
          </Button>
        )}
        {!isNew && (
          <Button
            variant="ghost"
            size="sm"
            className="text-red-600"
            onClick={async () => {
              if (!confirm(`Delete “${meta.title}”? This can't be undone unless you have a backup.`)) return;
              await storage.deleteSong(id);
              navigate({ name: 'library' });
            }}
          >
            <Trash2 className="size-4" /> Delete
          </Button>
        )}
        {!isNew && (
          <Button size="sm" onClick={() => navigate({ name: 'song', id })}>
            <Eye className="size-4" /> View
          </Button>
        )}
        <Button variant="primary" title="Save and go back (Ctrl/⌘ S saves and stays here)" onClick={() => void saveAndLeave()}>
          <Save className="size-4" /> Save
        </Button>
      </header>

      {showHelp && (
        <div className="mb-4 grid gap-x-8 gap-y-1 rounded-2xl border border-zinc-200 p-4 text-sm sm:grid-cols-2 dark:border-zinc-800">
          {[
            ['Ctrl/⌘ S', 'Save and keep editing'],
            ['Ctrl/⌘ Enter', 'Save and open in viewer'],
            ['Ctrl/⌘ K', 'Insert [ ] chord brackets (wraps selection)'],
            ['Alt 1…7', 'Insert diatonic chord I…vii of the shape key'],
            ['Tab', 'Jump out of the current [chord]'],
            ['Ctrl/⌘ J', 'Toggle “~” continuation (not a 接歌 start)'],
            ['Ctrl/⌘ Shift P / E', 'Preview / Entry points pane'],
            ['F1 or Ctrl/⌘ /', 'Toggle this help'],
          ].map(([k, v]) => (
            <div key={k} className="flex gap-3">
              <kbd className="w-40 shrink-0 font-mono text-xs text-zinc-500">{k}</kbd>
              <span>{v}</span>
            </div>
          ))}
          <p className="mt-2 text-xs text-zinc-500 sm:col-span-2">
            Format: <code>[Verse 1]</code> headers · <code>[Chorus | Cantonese]</code> a section sung in another language (it gets that language’s romanisation) · <code>[G]</code> inline chords · <code>@ hǎo yì duǒ</code> romanisation for the line above (<code>_</code> skips a token, <code>+</code> joins words) ·{' '}
            <code>~</code> line continues a sentence · <code>|</code> splits tokens.
          </p>
        </div>
      )}

      {!isNew && !source.trim() && filling && (
        <div className="mb-4 rounded-2xl border border-zinc-200 p-4 text-sm dark:border-zinc-800">
          AI is filling this song in the background{fill.currentId === draft.id ? ' right now' : ' (queued)'}. You can leave this page and work on other songs; it'll be saved when it's done.
        </div>
      )}
      {!isNew && !source.trim() && !filling && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-zinc-200 p-4 text-sm dark:border-zinc-800">
          <span className="flex-1">No lyrics yet. Paste them into the box below, or let AI find them.</span>
          {getSongAssistant().capabilities.has('lookup') ? (
            <>
              <Button size="sm" variant="primary" disabled={!!finding || !meta.title.trim()} onClick={() => void fillInBackground()} title="Saves straight away, marked “AI: check me”. You can work on other songs meanwhile.">
                <Sparkles className="size-4" /> Fill in background
              </Button>
              <Button size="sm" disabled={!!finding || !meta.title.trim()} onClick={() => void findWithAi()} title="Wait here and check the result before saving">
                {finding === 'lyrics' ? 'Searching…' : finding === 'roman' ? 'Adding romanisation…' : 'Find here & review'}
              </Button>
            </>
          ) : (
            <a href="#/settings" className="underline">
              Turn on AI in Backup &amp; settings
            </a>
          )}
        </div>
      )}

      {draftNotes.length > 0 && (
        <div className="mb-4 flex items-start gap-3 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
          <ul className="flex-1 list-disc pl-4">
            <li className="font-medium">Check the song below, then save.</li>
            {draftNotes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
          <button type="button" aria-label="Dismiss" onClick={() => setDraftNotes([])} className="rounded p-1 hover:bg-amber-100 dark:hover:bg-amber-500/20">
            <X className="size-4" />
          </button>
        </div>
      )}

      <MetaForm meta={meta} onChange={updateMeta} detected={detectedProgressions} />

      <div className="mt-4 grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="flex min-h-[60svh] flex-col rounded-2xl border border-zinc-200 dark:border-zinc-800">
          <SourceToolbar textarea={textRef} palette={palette} onChange={updateSource} language={meta.language} />
          <textarea
            ref={textRef}
            value={source}
            onChange={(e) => updateSource(e.target.value)}
            onKeyDown={onSourceKeyDown}
            spellCheck={false}
            aria-label="Song source"
            placeholder={SOURCE_PLACEHOLDER}
            className="min-h-[50svh] flex-1 resize-none bg-transparent p-4 font-mono text-[0.9375rem] leading-7 focus-visible:-outline-offset-2"
          />
          {(parsed.warnings.length > 0 || romanMissing > 0) && (
            <ul className="border-t border-zinc-200 px-4 py-2 text-xs text-amber-700 dark:border-zinc-800 dark:text-amber-400">
              {parsed.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
              {romanMissing > 0 && <li>{romanMissing} line(s) have lyrics without stored romanisation; Game Mode letters need it.</li>}
            </ul>
          )}
        </section>

        <section className="flex min-h-[60svh] flex-col rounded-2xl border border-zinc-200 dark:border-zinc-800">
          <div role="tablist" className="flex gap-1 border-b border-zinc-200 p-2 dark:border-zinc-800">
            {(
              [
                ['preview', 'Preview', Eye],
                ['entries', `Entry points (${draft.entryPoints.length}/${candidates.length})`, ListChecks],
                ['tools', 'Tools', Wrench],
              ] as const
            ).map(([k, label, Icon]) => (
              <button
                key={k}
                role="tab"
                type="button"
                aria-selected={pane === k}
                onClick={() => setPane(k)}
                className={cx('inline-flex h-9 min-w-0 items-center gap-2 rounded-lg px-2.5 text-sm font-medium sm:px-3', pane === k ? 'bg-zinc-100 dark:bg-zinc-800' : 'text-zinc-500')}
              >
                <Icon className="size-4 shrink-0" /> <span className="truncate">{label}</span>
              </button>
            ))}
          </div>
          <div className="min-h-0 flex-1 overflow-auto p-4">
            {pane === 'preview' && (
              <LyricsView
                song={draft}
                shapeShift={0}
                shapeKey={shapeKey(meta.originalKey, meta.capo)}
                scriptMode="original"
                convert={null}
                romanMode="all"
                fontSize={20}
                revealed={new Set()}
                onReveal={() => {}}
              />
            )}
            {pane === 'entries' && (
              <EntryPointsPanel
                candidates={candidates}
                excluded={effectiveExcluded}
                suggestedIds={suggestedIds}
                onChange={(x) => {
                  setExcluded(x);
                  setEntriesCustom(true);
                  setDirty(true);
                }}
              />
            )}
            {pane === 'tools' && (
              <AssistPanel
                draft={draft}
                source={source}
                onSource={(s) => {
                  updateSource(s);
                  setPane('preview');
                }}
                onMeta={updateMeta}
              />
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

function MetaForm({ meta, onChange, detected }: { meta: Meta; onChange: (p: Partial<Meta>) => void; detected: string[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8">
      <div className="col-span-2">
        <Field label="Title">
          <input className={inputClass} value={meta.title} onChange={(e) => onChange({ title: e.target.value })} placeholder="Song title" />
        </Field>
      </div>
      <div className="col-span-2">
        <Field label="Artist">
          <input className={inputClass} value={meta.artist} onChange={(e) => onChange({ artist: e.target.value })} placeholder="Artist" />
        </Field>
      </div>
      <Field label="Language">
        <select
          className={inputClass}
          value={meta.language}
          onChange={(e) => {
            const language = e.target.value as Language;
            onChange({
              language,
              romanizationSystem: DEFAULT_ROMANIZATION[language],
              script: defaultScript(language, meta.script),
            });
          }}
        >
          {LANGUAGES.map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
      </Field>
      <Field label="Romanisation">
        <select className={inputClass} value={meta.romanizationSystem} onChange={(e) => onChange({ romanizationSystem: e.target.value as RomanizationSystem })}>
          {ROMANIZATION_SYSTEMS.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
      </Field>
      <Field label="Key (sounding)">
        <select className={inputClass} value={meta.originalKey} onChange={(e) => onChange({ originalKey: e.target.value })}>
          {ALL_KEYS.map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </Field>
      <Field label="Capo" hint={`Chords are ${shapeKey(meta.originalKey, meta.capo)} shapes`}>
        <input className={inputClass} type="number" min={0} max={11} value={meta.capo} onChange={(e) => onChange({ capo: Math.max(0, Math.min(11, Number(e.target.value) || 0)) })} />
      </Field>
      <Field label="BPM">
        <input className={inputClass} inputMode="numeric" value={meta.bpm} onChange={(e) => onChange({ bpm: e.target.value.replace(/\D/g, '') })} placeholder="e.g. 76" />
      </Field>
      <Field label="Time">
        <input className={inputClass} value={meta.timeSignature} onChange={(e) => onChange({ timeSignature: e.target.value })} placeholder="4/4" />
      </Field>
      {splitsHanPerChar(meta.language) && (
        <Field label="Script entered">
          <select className={inputClass} value={meta.script} onChange={(e) => onChange({ script: e.target.value as ScriptVariant })}>
            <option value="traditional">Traditional</option>
            <option value="simplified">Simplified</option>
            <option value="mixed">Mixed</option>
          </select>
        </Field>
      )}
      <div className="col-span-2">
        <Field label="Tags" hint="Comma-separated: style, difficulty, mood">
          <input className={inputClass} value={meta.tags} onChange={(e) => onChange({ tags: e.target.value })} placeholder="ballad, easy, duet" />
        </Field>
      </div>
      <div className="col-span-2 md:col-span-4">
        <Field label="Progressions">
          <ProgressionInput value={meta.progressions} detected={detected} onChange={(progressions) => onChange({ progressions })} />
        </Field>
      </div>
      <div className="col-span-2 md:col-span-4 xl:col-span-8">
        <Field label="Notes">
          <input className={inputClass} value={meta.notes} onChange={(e) => onChange({ notes: e.target.value })} placeholder="Strumming pattern, source, who sings which part…" />
        </Field>
      </div>
    </div>
  );
}
