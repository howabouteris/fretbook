import { useEffect, useRef, useState } from 'react';
import { Download, HardDrive, RefreshCw, Monitor, Moon, RotateCcw, Share2, Sparkles, Sun, Upload } from 'lucide-react';
import { storage } from '../../services/storageAdapter';
import { restoreSampleSongs } from '../../db/init';
import { TEXT_SIZES, useTextSize, useTheme, type Theme } from '../../hooks/useTheme';
import { useAllSongs, useAllPlaylists } from '../../hooks/useLibrary';
import type { ImportMode, ImportReport } from '../../types/song';
import { Button, cx, inputClass } from '../ui/primitives';
import { useLocalSetting } from '../../hooks/useLocalSetting';
import { AI_PASSCODE_SETTING, configureAssistant, testAiConnection } from '../../services/llmTransport';
import { useToast } from '../ui/Toast';
import { AUTO_ROMANISE_SETTING } from '../../services/bulkFill';
import { CHORD_DIAGRAMS_SETTING } from '../viewer/ChordDiagram';
import { SOUNDS_SETTING, strumKey } from '../../services/celebrate';
import { PRACTICE_CALENDAR_SETTING } from '../library/PracticeCard';
import { APP_VERSION, BUILD_TIME, getLatestVersion } from '../../services/appUpdate';

function backupFile(json: string) {
  const date = new Date().toISOString().slice(0, 10);
  return new File([json], `fretbook-backup-${date}.json`, { type: 'application/json' });
}

export function SettingsPage() {
  const [theme, setTheme] = useTheme();
  const [textSize, setTextSize] = useTextSize();
  const songs = useAllSongs();
  const playlists = useAllPlaylists();
  const toast = useToast();
  const [chordDiagrams, setChordDiagrams] = useLocalSetting<boolean>(CHORD_DIAGRAMS_SETTING, true);
  const [sounds, setSounds] = useLocalSetting<boolean>(SOUNDS_SETTING, true);
  const [practiceCal, setPracticeCal] = useLocalSetting<boolean>(PRACTICE_CALENDAR_SETTING, true);
  const fileRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<ImportMode>('merge');
  const [report, setReport] = useState<ImportReport | null>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [usage, setUsage] = useState<string>('');

  useEffect(() => {
    void navigator.storage?.persisted?.().then(setPersisted);
    void navigator.storage?.estimate?.().then((e) => e.usage !== undefined && setUsage(`${(e.usage / 1024 / 1024).toFixed(1)} MB used`));
  }, [songs]);

  const exportJson = async () => JSON.stringify(await storage.exportLibrary(), null, 2);

  const download = async () => {
    const file = backupFile(await exportJson());
    const url = URL.createObjectURL(file);
    const a = Object.assign(document.createElement('a'), { href: url, download: file.name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast(`Exported ${songs?.length ?? 0} songs`);
  };

  const share = async () => {
    const file = backupFile(await exportJson());
    try {
      await navigator.share({ files: [file], title: 'Fretbook backup' });
    } catch (e) {
      if ((e as DOMException).name !== 'AbortError') toast('Sharing failed; use Download instead.', 'error');
    }
  };
  const canShareFiles = typeof navigator.canShare === 'function' && navigator.canShare({ files: [backupFile('{}')] });

  const onFile = async (file: File) => {
    try {
      const data: unknown = JSON.parse(await file.text());
      if (mode === 'overwrite' && !confirm('Overwrite replaces your whole library on this device with the file. Continue?')) return;
      const r = await storage.importLibrary(data, mode);
      setReport(r);
      toast('Import complete');
    } catch (e) {
      toast(e instanceof SyntaxError ? 'That file is not valid JSON.' : e instanceof Error ? e.message : 'Import failed', 'error');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const section = 'rounded-2xl border border-zinc-200 p-5 dark:border-zinc-800';

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 pt-4 pb-28 lg:px-8 lg:pt-8">
      <h1 className="text-2xl font-semibold tracking-tight lg:text-3xl">Backup & settings</h1>

      <section className={section}>
        <h2 className="mb-1 text-lg font-semibold">Library backup & transfer</h2>
        <p className="mb-4 text-sm text-zinc-500">
          {songs?.length ?? 0} songs · {playlists?.length ?? 0} playlists. Edit on your laptop, export, then import the file on your phone or tablet (AirDrop, Nearby Share, cloud drive or email all work).
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" onClick={() => void download()}>
            <Download className="size-4" /> Export JSON
          </Button>
          {canShareFiles && (
            <Button onClick={() => void share()}>
              <Share2 className="size-4" /> Share to device…
            </Button>
          )}
        </div>

        <div className="mt-6 border-t border-zinc-200 pt-4 dark:border-zinc-800">
          <h3 className="mb-2 font-medium">Import a backup</h3>
          <fieldset className="mb-3 flex flex-col gap-2 text-sm">
            <legend className="sr-only">Import mode</legend>
            <label className="flex items-start gap-2">
              <input type="radio" name="mode" className="mt-1 accent-brand-600 dark:accent-brand-300" checked={mode === 'merge'} onChange={() => setMode('merge')} />
              <span>
                <strong>Merge</strong>: add new songs, update ones that are newer in the file, keep everything else.
              </span>
            </label>
            <label className="flex items-start gap-2">
              <input type="radio" name="mode" className="mt-1 accent-brand-600 dark:accent-brand-300" checked={mode === 'overwrite'} onChange={() => setMode('overwrite')} />
              <span>
                <strong>Overwrite</strong>: replace this device's library with the file exactly.
              </span>
            </label>
          </fieldset>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => e.target.files?.[0] && void onFile(e.target.files[0])} />
          <Button onClick={() => fileRef.current?.click()} variant={mode === 'overwrite' ? 'danger' : 'secondary'}>
            <Upload className="size-4" /> Choose backup file…
          </Button>
          {report && (
            <div className="mt-3 rounded-xl bg-zinc-50 p-3 text-sm dark:bg-zinc-900">
              {report.mode === 'overwrite' ? 'Replaced library: ' : ''}
              {report.songsAdded} added, {report.songsUpdated} updated, {report.songsSkipped} unchanged (already newer here). Playlists: {report.playlistsAdded} added, {report.playlistsUpdated} updated.{report.medleysAdded ? ` Medleys: ${report.medleysAdded} added.` : ''}
              {report.warnings.map((w) => (
                <div key={w} className="text-amber-700 dark:text-amber-400">
                  {w}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className={section}>
        <h2 className="mb-3 text-lg font-semibold">Appearance</h2>
        <div role="radiogroup" aria-label="Theme" className="inline-flex flex-wrap rounded-xl bg-zinc-100 p-1 dark:bg-zinc-800">
          {(
            [
              ['light', 'Light', Sun],
              ['dark', 'Dark', Moon],
              ['system', 'System', Monitor],
            ] as Array<[Theme, string, typeof Sun]>
          ).map(([v, label, Icon]) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={theme === v}
              onClick={() => setTheme(v)}
              className={cx('inline-flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-medium', theme === v ? 'bg-white shadow-sm dark:bg-zinc-600' : 'text-zinc-600 dark:text-zinc-300')}
            >
              <Icon className="size-4" /> {label}
            </button>
          ))}
        </div>
        <p id="text-size-h" className="mt-4 mb-2 text-sm font-medium">
          Text size
        </p>
        <div role="radiogroup" aria-labelledby="text-size-h" className="inline-flex flex-wrap rounded-xl bg-zinc-100 p-1 dark:bg-zinc-800">
          {TEXT_SIZES.map((t, i) => (
            <button
              key={t.value}
              type="button"
              role="radio"
              aria-checked={textSize === t.value}
              onClick={() => setTextSize(t.value)}
              className={cx('inline-flex h-9 items-baseline gap-1.5 rounded-lg px-3 font-medium whitespace-nowrap', textSize === t.value ? 'bg-white shadow-sm dark:bg-zinc-600' : 'text-zinc-600 dark:text-zinc-300')}
            >
              <span aria-hidden className={['text-xs', 'text-sm', 'text-base'][i]}>A</span>
              <span className="text-sm">{t.label}</span>
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-sm text-zinc-500">Makes all text and buttons bigger. Lyrics also have their own size buttons on the song page.</p>
        <label className="mt-4 flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-0.5" checked={chordDiagrams} onChange={(e) => setChordDiagrams(e.target.checked)} />
          <span>
            Show chord diagrams
            <span className="block text-zinc-500">Hover over a chord (or tap it on a phone) to see the fingering. Turn off if it gets in the way while you play. Shapes from the open-source chords-db by tombatossals (MIT licence).</span>
          </span>
        </label>
        <label className="mt-3 flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            className="mt-0.5"
            checked={sounds}
            onChange={(e) => {
              setSounds(e.target.checked);
              if (e.target.checked) void strumKey('G');
            }}
          />
          <span>
            Sound effects
            <span className="block text-zinc-500">A quick strum when you mark a song “Got it” or “Know it well”.</span>
          </span>
        </label>
        <label className="mt-3 flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-0.5" checked={practiceCal} onChange={(e) => setPracticeCal(e.target.checked)} />
          <span>
            Show practice calendar
            <span className="block text-zinc-500">The grid of days you played (a minute or more with a song open), in the streak card on the library page.</span>
          </span>
        </label>
      </section>

      <AiSection className={section} />

      <section className={section}>
        <h2 className="mb-1 flex items-center gap-2 text-lg font-semibold">
          <HardDrive className="size-5" /> Offline storage
        </h2>
        <p className="text-sm text-zinc-500">
          Your songbook lives in this browser's IndexedDB. {usage}
          {persisted === true && ' Storage is marked persistent, so the browser won’t clear it under pressure.'}
          {persisted === false && ' Storage is not yet persistent: install the app to the home screen and export backups regularly.'}
        </p>
        {persisted === false && (
          <Button
            size="sm"
            className="mt-3"
            onClick={async () => {
              const ok = await navigator.storage.persist();
              setPersisted(ok);
              toast(ok ? 'Storage is now persistent' : 'The browser declined; installing the app usually helps.');
            }}
          >
            Request persistent storage
          </Button>
        )}
        <div className="mt-4 border-t border-zinc-200 pt-4 dark:border-zinc-800">
          <Button
            size="sm"
            variant="ghost"
            onClick={async () => {
              const r = await restoreSampleSongs();
              toast(`Sample songs restored (${r.songsAdded} added)`);
            }}
          >
            <RotateCcw className="size-4" /> Restore sample songs
          </Button>
        </div>
      </section>

      <section className={section}>
        <h2 className="mb-1 text-lg font-semibold">App version</h2>
        <p className="text-sm text-zinc-500">
          Version <strong className="font-mono text-zinc-900 dark:text-zinc-100">{APP_VERSION}</strong>, built{' '}
          {BUILD_TIME.toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}. Updates install by themselves when you
          come back to the app. Missing a new feature? Tap below.
        </p>
        <Button size="sm" className="mt-3" onClick={() => void getLatestVersion()}>
          <RefreshCw className="size-4" /> Get latest version
        </Button>
      </section>
    </div>
  );
}

function AiSection({ className }: { className: string }) {
  const toast = useToast();
  const [saved, setSaved] = useLocalSetting(AI_PASSCODE_SETTING, '');
  const [draft, setDraft] = useState(saved);
  const [busy, setBusy] = useState(false);
  const [autoRomanise, setAutoRomanise] = useLocalSetting<boolean>(AUTO_ROMANISE_SETTING, true);

  const save = (value: string) => {
    setSaved(value);
    configureAssistant(value);
  };

  return (
    <section className={className}>
      <h2 className="mb-1 flex items-center gap-2 text-lg font-semibold">
        <Sparkles className="size-5" /> AI assistant
      </h2>
      <p className="text-sm text-zinc-500">
        Enter the passcode set on your server to turn on AI search and auto-romanisation on this device. The AI key itself stays on the server. AI results always open in the editor for you to check.
      </p>
      <form
        className="mt-3 flex flex-wrap items-center gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          const code = draft.trim();
          if (!code) return;
          setBusy(true);
          try {
            await testAiConnection(code);
            save(code);
            toast('AI connected');
          } catch (err) {
            toast(err instanceof Error ? err.message : 'AI test failed', 'error');
          } finally {
            setBusy(false);
          }
        }}
      >
        <input
          type="password"
          autoComplete="off"
          aria-label="AI passcode"
          placeholder="AI passcode"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          className={cx(inputClass, 'w-56')}
        />
        <Button size="sm" type="submit" disabled={busy || !draft.trim()}>
          {busy ? 'Testing…' : 'Test & save'}
        </Button>
        {saved && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              save('');
              setDraft('');
              toast('AI turned off on this device');
            }}
          >
            Turn off
          </Button>
        )}
      </form>
      <p className="mt-2 text-sm text-zinc-500">{saved ? 'Status: on for this device.' : 'Status: off (offline helpers only).'}</p>
      {saved && (
        <label className="mt-3 flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-0.5" checked={autoRomanise} onChange={(e) => setAutoRomanise(e.target.checked)} />
          <span>
            Auto-romanise when I save a song
            <span className="block text-zinc-500">Missing readings are filled in the background and the song is marked “AI: check me”. Costs roughly 1 to 2 US cents per song (estimate).</span>
          </span>
        </label>
      )}
    </section>
  );
}
