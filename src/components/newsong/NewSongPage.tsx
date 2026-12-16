import { useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, ClipboardPaste, FileUp, Globe, ListPlus, PenLine, Sparkles } from 'lucide-react';
import { TitleListStep } from './TitleListStep';
import type { NewSongStep } from '../../hooks/useRoute';
import { navigate } from '../../hooks/useRoute';
import { getSongAssistant } from '../../services/aiSongAssistant';
import { clearPendingDraft, setPendingDraft } from '../../services/draftHandoff';
import { LANGUAGES, type Language } from '../../types/song';
import { guessLanguage } from '../../utils/languages';
import { Badge, Button, Field, cx, inputClass } from '../ui/primitives';
import { useToast } from '../ui/Toast';

/** "Add a song": three clear paths that all end in the editor for review. */
export function NewSongPage({ step }: { step: NewSongStep }) {
  if (step === 'ai') return <AiSearchStep />;
  if (step === 'import') return <ImportStep />;
  if (step === 'list')
    return (
      <Shell back title="Add a list of songs" subtitle="Paste titles from Google Docs, Keep or anywhere. Each becomes a song you can fill in later.">
        <TitleListStep />
      </Shell>
    );
  return <ChooseStep />;
}

function Shell({ title, subtitle, back, children }: { title: string; subtitle?: string; back?: boolean; children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 pt-4 pb-28 lg:px-8 lg:pt-10">
      {back && (
        <a href="#/new" className="mb-4 inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100">
          <ArrowLeft className="size-4" /> Other ways to add a song
        </a>
      )}
      <h1 className="text-2xl font-semibold tracking-tight lg:text-3xl">{title}</h1>
      {subtitle && <p className="mt-1 text-zinc-500">{subtitle}</p>}
      <div className="mt-6">{children}</div>
    </div>
  );
}

function ChooseStep() {
  const aiReady = getSongAssistant().capabilities.has('lookup');
  const options = [
    {
      href: '#/new/ai',
      icon: Sparkles,
      title: 'Search online with AI',
      body: 'Type a title and artist. The AI assistant finds chords and lyrics and fills in the song for you to check.',
      badge: aiReady ? undefined : 'Setup needed',
    },
    {
      href: '#/new/import',
      icon: ClipboardPaste,
      title: 'Import',
      body: 'Paste from a chord website or open a .txt / ChordPro file. Chords above lyrics are lined up automatically.',
    },
    {
      href: '#/new/list',
      icon: ListPlus,
      title: 'Add a list of titles',
      body: 'Paste a list of song names (from Google Docs, Keep or Notes) and add them all at once. Lyrics come later.',
    },
    {
      href: '#/edit/new',
      icon: PenLine,
      title: 'Type it in',
      body: 'Start from a blank song and enter lyrics, chords and romanisation yourself.',
      onClick: clearPendingDraft,
    },
  ];
  return (
    <Shell title="Add a song" subtitle="How would you like to start? You can review everything before it's saved.">
      <ul className="grid grid-cols-1 gap-3">
        {options.map(({ href, icon: Icon, title, body, badge, onClick }) => (
          <li key={href}>
            <a
              href={href}
              onClick={onClick}
              className="group flex items-center gap-4 rounded-2xl border border-zinc-200 p-5 transition-colors hover:border-zinc-400 active:bg-zinc-50 dark:border-zinc-800 dark:hover:border-zinc-600 dark:active:bg-zinc-900"
            >
              <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-zinc-100 dark:bg-zinc-800">
                <Icon className="size-6" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-lg font-semibold">
                  {title}
                  {badge && <Badge className="whitespace-nowrap bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">{badge}</Badge>}
                </span>
                <span className="mt-0.5 block text-sm text-zinc-500">{body}</span>
              </span>
              <ArrowRight className="size-5 shrink-0 text-zinc-400 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </a>
          </li>
        ))}
      </ul>
      <p className="mt-6 text-sm text-zinc-500">
        Moving your whole library between devices? Use{' '}
        <a href="#/settings" className="underline">
          Backup & settings
        </a>{' '}
        instead.
      </p>
    </Shell>
  );
}

function LanguageSelect({ value, onChange }: { value: Language; onChange: (l: Language) => void }) {
  return (
    <select className={inputClass} value={value} onChange={(e) => onChange(e.target.value as Language)}>
      {LANGUAGES.map((l) => (
        <option key={l}>{l}</option>
      ))}
    </select>
  );
}

function AiSearchStep() {
  const assistant = getSongAssistant();
  const ready = assistant.capabilities.has('lookup');
  const toast = useToast();
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [language, setLanguage] = useState<Language>('Mandarin');
  const [busy, setBusy] = useState(false);

  const search = async () => {
    setBusy(true);
    try {
      const draft = await assistant.lookupSong({ title: title.trim(), artist: artist.trim() || undefined, language });
      setPendingDraft({ ...draft, meta: { ...draft.meta, language: draft.meta.language ?? language } });
      navigate({ name: 'edit', id: 'new' });
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Search failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Shell back title="Search online with AI" subtitle="The result opens in the editor so you can check every chord and line before saving.">
      {!ready && (
        <div className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          <p className="font-medium">AI search is off on this device.</p>
          <p className="mt-1">
            Turn it on in{' '}
            <a href="#/settings" className="font-medium underline">
              Backup & settings
            </a>{' '}
            with your AI passcode. Or copy the song from a chord website and use{' '}
            <a href="#/new/import" className="font-medium underline">
              Import
            </a>
            .
          </p>
        </div>
      )}
      <form
        className="grid grid-cols-1 gap-4 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (ready && title.trim()) void search();
        }}
      >
        <div className="sm:col-span-2">
          <Field label="Song title">
            <input className={cx(inputClass, 'h-12 text-base')} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. 月亮代表我的心" autoFocus />
          </Field>
        </div>
        <Field label="Artist (optional)">
          <input className={inputClass} value={artist} onChange={(e) => setArtist(e.target.value)} placeholder="e.g. Teresa Teng" />
        </Field>
        <Field label="Language">
          <LanguageSelect value={language} onChange={setLanguage} />
        </Field>
        <div className="sm:col-span-2">
          <Button type="submit" variant="primary" size="lg" disabled={!ready || !title.trim() || busy || !navigator.onLine} className="w-full sm:w-auto">
            <Globe className="size-5" /> {busy ? 'Searching…' : 'Search'}
          </Button>
          {ready && !navigator.onLine && <p className="mt-2 text-sm text-zinc-500">You're offline. AI search needs an internet connection.</p>}
        </div>
      </form>
    </Shell>
  );
}

const FILE_TYPES = '.txt,.cho,.chopro,.chordpro,.crd,.pro,text/plain';

function ImportStep() {
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState('');
  const [language, setLanguage] = useState<Language>('Mandarin');
  const [languageTouched, setLanguageTouched] = useState(false);
  const [busy, setBusy] = useState(false);

  const updateText = (t: string) => {
    setText(t);
    if (!languageTouched) {
      const g = guessLanguage(t);
      if (g) setLanguage(g);
    }
  };

  const onFile = async (file: File) => {
    if (file.size > 1024 * 1024) return toast('That file is over 1 MB; is it really a song?', 'error');
    if (/\.json$/i.test(file.name)) return toast('That looks like a library backup. Import it from Backup & settings.', 'error');
    setFileName(file.name);
    updateText(await file.text());
  };

  const proceed = async () => {
    setBusy(true);
    try {
      const draft = await getSongAssistant().cleanPaste(text, language);
      const fallbackTitle = fileName.replace(/\.[^.]+$/, '');
      setPendingDraft({ ...draft, meta: { ...draft.meta, title: draft.meta.title || fallbackTitle || undefined, language } });
      navigate({ name: 'edit', id: 'new' });
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Import failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Shell back title="Import" subtitle="Paste a song or open a file. Next you'll check it in the editor before saving.">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <input ref={fileRef} type="file" accept={FILE_TYPES} className="hidden" onChange={(e) => e.target.files?.[0] && void onFile(e.target.files[0])} />
          <Button onClick={() => fileRef.current?.click()}>
            <FileUp className="size-4" /> Open a file
          </Button>
          <span className="text-sm text-zinc-500">{fileName || '.txt or ChordPro (.cho, .chordpro, .crd, .pro)'}</span>
        </div>
        <Field label="…or paste here">
          <textarea
            value={text}
            onChange={(e) => updateText(e.target.value)}
            rows={14}
            spellCheck={false}
            placeholder={'Verse 1\nG         D         Em      C\n好一朵美麗的茉莉花\n\nChorus\nC       D\n讓我來將你摘下'}
            className={cx(inputClass, 'h-auto py-3 font-mono leading-6')}
          />
        </Field>
        <div className="max-w-xs">
          <Field label="Language" hint={languageTouched ? undefined : 'Guessed from the text. Pick Cantonese, Hokkien etc. if needed.'}>
            <LanguageSelect
              value={language}
              onChange={(l) => {
                setLanguage(l);
                setLanguageTouched(true);
              }}
            />
          </Field>
        </div>
        <div>
          <Button variant="primary" size="lg" disabled={!text.trim() || busy} onClick={() => void proceed()} className="w-full sm:w-auto">
            Continue to review <ArrowRight className="size-5" />
          </Button>
        </div>
      </div>
    </Shell>
  );
}
