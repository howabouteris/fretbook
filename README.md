# Fretbook

Offline-first PWA for a guitar-playing singer: multilingual lyrics with chords and stored romanisation, real-time transpose and capo, setlists, and party games (接歌 song chain and progression challenge).

## Run it

Needs Node `^20.19` or `>=22.12` (Vite 8 requirement).

```bash
npm install
```

```bash
npm run dev
```

Open the printed URL (default `http://localhost:5173`). The service worker only runs in a production build, so test offline/installability with:

```bash
npm run build
```

```bash
npm run preview
```

Other scripts:

| Command | What it does |
| --- | --- |
| `npm run typecheck` | TypeScript project check, no emit |
| `npm test` | Vitest unit tests (chords, parser round-trip, entry points, progressions, backup validation) |
| `npm run icons` | Re-render PWA PNG icons from `public/favicon.svg` (needs Playwright + Chromium) |

To use it on your phone during development, run `npm run dev -- --host` and open the LAN URL. Installing as an app requires HTTPS (any static host such as Netlify, Vercel or GitHub Pages works; it's a pure static build in `dist/`).

## Layout

```
src/
  types/song.ts              Data model (Song, sections, tokens, EntryPoint, Playlist, backup)
  db/db.ts                   Dexie schema (songs, playlists, prefs, entryIndex, meta)
  db/seed.ts                 5 sample songs, written in editor source format
  services/storageAdapter.ts StorageAdapter interface + Dexie implementation, import/export
  services/backupValidation.ts  Defensive validation for imported JSON
  services/aiSongAssistant.ts   Assistant contracts, offline helpers, LLM-ready implementation + prompts
  utils/chords.ts            Parse/transpose chords, capo maths, Nashville degrees
  utils/songSource.ts        Editor text format <-> structured sections, chords-over-lyrics converter
  utils/entryPoints.ts       接歌 entry-point generation
  utils/progressions.ts      Progression normalising and matching (from tags and real chords)
  utils/chinese.ts           Lazy OpenCC conversion with chord-alignment guarantee
  components/                layout, library, newsong, viewer, editor, game, settings, ui
```

## Song source format (editor)

```
[Verse 1]
[G]好一朵美[D]麗的[Em]茉莉[C]花
@ hǎo yì duǒ měi lì de mò lì huā
~ this line continues the sentence, so it is not a 接歌 start
[Am]さくら|さくら        "|" splits tokens; "+" joins words in an @ line: @ yayoi+no
```

**Add a song** offers three paths, all ending in the editor for review before anything is saved:

1. **Search online with AI**: title, artist and language go to `SongAssistant.lookupSong`. Shows "Setup needed" until an LLM backend is connected.
2. **Import**: paste text or open a `.txt` / ChordPro file. Chords-above-lyrics layouts are converted to inline chords (full-width CJK counted correctly), ChordPro `{title}`/`{key}`/`{capo}` fill the form, and the language is guessed from the script.
3. **Type it in**: a blank editor.

The editor's **Tools** tab keeps the offline helpers: line up chord rows, Traditional/Simplified conversion, progression detection and auto-romanisation (once a backend is connected).

## Design decisions worth knowing

- **Chords are stored as shapes at the stored capo.** `originalKey` is the sounding key. Changing capo in the viewer keeps the sounding pitch and re-spells shapes; transpose changes the sounding key. Both are remembered per song and applied to Game Mode starting chords.
- **Chord alignment** uses one inline-grid per token (chord / text / romanisation), so script and romanisation toggles can't shift a chord. Chinese conversion converts the whole line for context and only accepts the result if the character count is unchanged; otherwise it falls back per token.
- **Entry points** are section starts plus phrase starts. Mark continuation lines with `~`. You can untick individual entry points in the editor.
- **Progression matching** checks both your tags and the actual chords in each section (relative to the shape key, minor keys via their relative major), so it works in any key. Quality is ignored (3 and 3m are both "3").

## AI assistant (optional)

AI search and auto-romanisation go through `api/ai.ts`, a Vercel Function that holds the Gemini key. The browser only sends a passcode.

Set these in Vercel (Project, Settings, Environment Variables), then redeploy:

| Variable | Value |
| --- | --- |
| `GEMINI_API_KEY` | Your Gemini key. Mark it Sensitive. Never prefix it with `VITE_`. |
| `FRETBOOK_PASSCODE` | A long passphrase you choose. Anyone with it can spend your AI credit. |
| `GEMINI_MODEL` | Optional, defaults to `gemini-3.8-flash`. |
| `GEMINI_API` | Optional: `platform` (default, `aiplatform.googleapis.com`) or `studio` (`generativelanguage.googleapis.com`), whichever your key is allowed to call. |

Then open Backup & settings, AI assistant, and enter the passcode on each device. `/api/ai` doesn't exist under `npm run dev`; use the deployed site or `vercel dev`.

## Known limitations

- **No automatic romanisation offline.** Readings are typed on `@` lines or supplied later by an LLM backend. Adding `pinyin-pro` would cover Mandarin offline, but heteronyms (行, 樂, 長) still need review.
- **AI is passcode-gated, not rate-limited.** Keep the passcode private and set a budget alert on the Google Cloud billing account.
- **Lyrics copyright.** Seed songs are public-domain/traditional lyrics with original sample arrangements. Online lookup of commercial lyrics needs a licensed source.
- **Storage on iOS.** Safari can evict data for sites not added to the home screen. Install the app and export backups regularly; the Settings page shows whether storage is persistent.
- **Sync is manual** (JSON export/import with newest-wins merge by `updatedAt`). Deletions don't propagate through merge; use Overwrite to mirror a device exactly.
- `package.json` overrides `workbox-build`'s `glob` to `^14.0.8` to patch moderate advisories in `glob` and `minimatch` (build-time only). Remove the override once `workbox-build` ships a release that depends on a patched `glob`.
