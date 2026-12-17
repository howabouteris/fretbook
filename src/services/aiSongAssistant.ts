/**
 * AI-assisted import pipeline: typed contracts + an offline heuristic
 * implementation + an LLM-ready implementation that is not wired to any
 * provider yet.
 *
 * To plug in an LLM later:
 *   1. Implement `LlmTransport` (call YOUR server endpoint, not the provider
 *      directly: an API key shipped in a PWA bundle is public).
 *   2. `setSongAssistant(new LlmSongAssistant(myTransport))`.
 * Every LLM result goes back through the same review screen before saving.
 */
import type { EntryPoint, Language, RomanizationSystem, Song, SongSection } from '../types/song';
import { chordsOverLyricsToInline, isChordLine, isRomanizable, parseSongSource, sectionLanguage, serializeSections, type SourceMeta } from '../utils/songSource';
import { DEFAULT_ROMANIZATION } from '../utils/languages';
import { generateEntryPoints, suggestedEntryPoints } from '../utils/entryPoints';
import { detectProgressions } from '../utils/progressions';
import { loadToSimplified, loadToTraditional, convertTokens } from '../utils/chinese';

export type AssistantCapability = 'lookup' | 'tempo' | 'romanize' | 'tagProgressions' | 'extractEntryPoints' | 'cleanPaste';

export interface LookupQuery {
  title: string;
  artist?: string;
  language?: Language;
}

export interface TempoResult {
  bpm?: number;
  timeSignature?: string;
  notes: string[];
}

/** Tempos outside this range are almost always a misread (or double/half time), so they're dropped. */
export const BPM_RANGE = [40, 240] as const;

/** Keep an AI-sourced tempo only if it's a plausible whole bpm and a normal time signature. */
export function cleanTempo(bpm: unknown, timeSignature: unknown): { bpm?: number; timeSignature?: string } {
  const n = typeof bpm === 'string' ? Number(bpm) : bpm;
  const ok = typeof n === 'number' && Number.isFinite(n) && n >= BPM_RANGE[0] && n <= BPM_RANGE[1];
  const ts = typeof timeSignature === 'string' ? timeSignature.replace(/\s/g, '') : '';
  return {
    bpm: ok ? Math.round(n) : undefined,
    timeSignature: /^(2|3|4|5|6|7|9|12)\/(2|4|8)$/.test(ts) ? ts : undefined,
  };
}

export interface ImportDraft {
  /** Editor source text (inline chords + @ romanisation lines). */
  source: string;
  meta: SourceMeta & { language?: Language; romanizationSystem?: RomanizationSystem; timeSignature?: string };
  progressions: string[];
  notes: string[];
  /** Where the content came from, for your own records. */
  provenance: 'paste' | 'local-helper' | 'llm';
}

export interface RomanizeRequest {
  language: Language;
  system: RomanizationSystem;
  /** One entry per lyric token that needs a reading, in order. */
  units: string[];
}

export interface SongAssistant {
  readonly name: string;
  readonly capabilities: ReadonlySet<AssistantCapability>;
  /** Normalise raw pasted text (chords-over-lyrics, ChordPro, inline) into editor source. */
  cleanPaste(raw: string, language: Language): Promise<ImportDraft>;
  /** Find chords/lyrics online. Requires a network + backend. */
  lookupSong(query: LookupQuery): Promise<ImportDraft>;
  /** Find the tempo of the original recording (a cheaper call than a full lookup). */
  findTempo(query: LookupQuery): Promise<TempoResult>;
  /** Produce one reading per unit. Offline helper can't do this reliably. */
  romanize(req: RomanizeRequest): Promise<string[]>;
  tagProgressions(song: Song): Promise<string[]>;
  extractEntryPoints(song: Song): Promise<EntryPoint[]>;
}

export class AssistantUnavailableError extends Error {
  constructor(capability: AssistantCapability, reason: string) {
    super(`${capability}: ${reason}`);
    this.name = 'AssistantUnavailableError';
  }
}

/** Deterministic, fully offline helpers. */
export class LocalHeuristicAssistant implements SongAssistant {
  readonly name = 'Offline helpers';
  readonly capabilities = new Set<AssistantCapability>(['cleanPaste', 'tagProgressions', 'extractEntryPoints']);

  async cleanPaste(raw: string, language: Language): Promise<ImportDraft> {
    const notes: string[] = [];
    const hasChordLines = raw.split('\n').some((l) => isChordLine(l));
    let source = raw;
    if (hasChordLines) {
      source = chordsOverLyricsToInline(raw);
      notes.push('Converted chords-above-lyrics layout to inline [Chord] markup. Check chord positions.');
    }
    const parsed = parseSongSource(source, language);
    if (!parsed.sections.some((s) => /verse|chorus|主歌|副歌/i.test(s.label))) {
      notes.push('No section headers found. Add [Verse 1], [Chorus] etc. so Game Mode can find section starts.');
    }
    notes.push(...parsed.warnings);
    return {
      source: serializeSections(parsed.sections, language),
      meta: { ...parsed.meta, language },
      progressions: [],
      notes,
      provenance: 'local-helper',
    };
  }

  async lookupSong(): Promise<ImportDraft> {
    throw new AssistantUnavailableError('lookup', 'Online lookup needs an LLM/search backend. Paste lyrics and chords instead.');
  }

  async findTempo(): Promise<TempoResult> {
    throw new AssistantUnavailableError('tempo', 'Tempo lookup needs an LLM/search backend. Type the bpm in the editor instead.');
  }

  async romanize(): Promise<string[]> {
    throw new AssistantUnavailableError('romanize', 'Automatic romanisation needs an LLM backend; type readings on the "@" lines for now.');
  }

  async tagProgressions(song: Song) {
    return detectProgressions(song);
  }

  async extractEntryPoints(song: Song) {
    return suggestedEntryPoints(song);
  }
}

/** Convert every lyric token of a song between Chinese scripts (alignment-safe). */
export async function convertSongScript(sections: SongSection[], to: 'simplified' | 'traditional'): Promise<SongSection[]> {
  const convert = to === 'simplified' ? await loadToSimplified() : await loadToTraditional();
  return sections.map((s) => ({
    ...s,
    lines: s.lines.map((l) => {
      const texts = convertTokens(l.tokens, convert);
      return { ...l, tokens: l.tokens.map((t, i) => ({ ...t, text: texts[i] ?? t.text })) };
    }),
  }));
}

// ---------------------------------------------------------------------------
// LLM-ready implementation
// ---------------------------------------------------------------------------

export interface LlmRequest {
  task: AssistantCapability | 'test';
  system: string;
  user: string;
  /** JSON schema the response must satisfy (use structured outputs where supported). */
  responseSchema: Record<string, unknown>;
}

/** Your server endpoint. Return the model's raw text (expected to be JSON). */
export type LlmTransport = (req: LlmRequest) => Promise<string>;

/** " (Cantonese)" for the AI's search, or nothing when the language is unknown: "(Other)" only misleads it. */
const inLanguage = (l?: Language) => (l && l !== 'Other' ? ` (${l})` : '');

/** Full names, so the AI can't mistake a short code. */
const SYSTEM_NAMES: Partial<Record<RomanizationSystem, string>> = {
  pinyin: 'Hanyu Pinyin',
  jyutping: 'Jyutping',
  'tai-lo': 'Tâi-lô',
  'peh-oe-ji': 'Pe̍h-ōe-jī',
  'peng-im': 'Peng\'im (Teochew)',
  romaji: 'Hepburn romaji',
  'revised-romanization': 'Revised Romanization of Korean',
  rtgs: 'Royal Thai General System of Transcription (RTGS)',
};
const systemName = (s: RomanizationSystem) => SYSTEM_NAMES[s] ?? s;

export const PROMPTS = {
  system:
    'You help a guitarist build an accurate, multilingual songbook. Never invent lyrics or chords. ' +
    'If unsure, return an empty field and explain in "notes". Output JSON only.',
  lookup: (q: LookupQuery) =>
    `Find the chords and lyrics for "${q.title}"${q.artist ? ` by ${q.artist}` : ''}${inLanguage(q.language)}. ` +
    'Return editor source using [Section] headers, inline [Chord] markup before the syllable, and include source URLs in notes. ' +
    `Only if you are sure a section is sung in a different language from the rest${inLanguage(q.language) && ` (not ${q.language})`}, for example a Cantonese chorus in a Mandarin song, write its header as [Chorus | Cantonese]. Never guess this from the characters alone. ` +
    'If a source states the tempo of the original recording, also return bpm (the beat a guitarist would count) and timeSignature (e.g. "4/4"); otherwise leave them out. ' +
    'Respect copyright: only return content the user is licensed to store.',
  tempo: (q: LookupQuery) =>
    `Find the tempo of the original recording of "${q.title}"${q.artist ? ` by ${q.artist}` : ''}${inLanguage(q.language)}. ` +
    'Prefer song-tempo databases (such as SongBPM, GetSongBPM or Tunebat) and check the result matches this exact song and artist. ' +
    'Return bpm as the main beat a guitarist would count along to, not double or half time, and timeSignature (e.g. "4/4", "3/4", "6/8"). ' +
    'If you cannot find it or sources disagree a lot, leave bpm out. Put source URLs in notes.',
  romanize: (r: RomanizeRequest) =>
    `Give the ${systemName(r.system)} reading for each ${r.language === 'Other' ? '' : `${r.language} `}unit, in order, one string per unit. ` +
    `Use the tone marks or numbers standard for ${systemName(r.system)}, if it has them. Units: ${JSON.stringify(r.units)}`,
  tagProgressions: (source: string, key: string) =>
    `Song in key ${key}. Identify repeating chord progressions as Nashville numbers (e.g. "4-5-3-6", "1-5-6-4"). Source:\n${source}`,
  entryPoints: (source: string) =>
    'List the lines that begin a natural phrase or a section (valid places to start singing in a song-chain game). ' +
    `Never mid-sentence. Return section label + line index. Source:\n${source}`,
} as const;

const SCHEMAS = {
  draft: { type: 'object', properties: { source: { type: 'string' }, title: { type: 'string' }, artist: { type: 'string' }, key: { type: 'string' }, capo: { type: 'number' }, bpm: { type: 'number' }, timeSignature: { type: 'string' }, notes: { type: 'array', items: { type: 'string' } } }, required: ['source'] },
  tempo: { type: 'object', properties: { bpm: { type: 'number' }, timeSignature: { type: 'string' }, notes: { type: 'array', items: { type: 'string' } } } },
  strings: { type: 'object', properties: { items: { type: 'array', items: { type: 'string' } } }, required: ['items'] },
  entries: { type: 'object', properties: { items: { type: 'array', items: { type: 'object', properties: { section: { type: 'string' }, lineIndex: { type: 'number' } } } } }, required: ['items'] },
} as const;

function parseJson<T>(raw: string): T {
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/```$/, '');
  return JSON.parse(cleaned) as T;
}

export class LlmSongAssistant implements SongAssistant {
  readonly name = 'LLM assistant';
  readonly capabilities = new Set<AssistantCapability>(['lookup', 'tempo', 'romanize', 'tagProgressions', 'extractEntryPoints', 'cleanPaste']);
  private readonly local = new LocalHeuristicAssistant();
  private readonly transport: LlmTransport;

  constructor(transport: LlmTransport) {
    this.transport = transport;
  }

  cleanPaste(raw: string, language: Language) {
    return this.local.cleanPaste(raw, language);
  }

  async lookupSong(q: LookupQuery): Promise<ImportDraft> {
    const raw = await this.transport({ task: 'lookup', system: PROMPTS.system, user: PROMPTS.lookup(q), responseSchema: SCHEMAS.draft });
    const r = parseJson<{ source: string; title?: string; artist?: string; key?: string; capo?: number; bpm?: unknown; timeSignature?: unknown; notes?: string[] }>(raw);
    return {
      source: r.source,
      meta: { title: r.title ?? q.title, artist: r.artist ?? q.artist, key: r.key, capo: r.capo, ...cleanTempo(r.bpm, r.timeSignature), language: q.language },
      progressions: [],
      notes: ['Generated by an LLM: verify every line and chord before saving.', ...(r.notes ?? [])],
      provenance: 'llm',
    };
  }

  async findTempo(q: LookupQuery): Promise<TempoResult> {
    const raw = await this.transport({ task: 'tempo', system: PROMPTS.system, user: PROMPTS.tempo(q), responseSchema: SCHEMAS.tempo });
    const r = parseJson<{ bpm?: unknown; timeSignature?: unknown; notes?: string[] }>(raw);
    return { ...cleanTempo(r.bpm, r.timeSignature), notes: Array.isArray(r.notes) ? r.notes.filter((n) => typeof n === 'string') : [] };
  }

  async romanize(req: RomanizeRequest): Promise<string[]> {
    const raw = await this.transport({ task: 'romanize', system: PROMPTS.system, user: PROMPTS.romanize(req), responseSchema: SCHEMAS.strings });
    const items = parseJson<{ items: string[] }>(raw).items;
    if (items.length !== req.units.length) throw new Error(`Expected ${req.units.length} readings, got ${items.length}.`);
    return items;
  }

  async tagProgressions(song: Song) {
    const local = await this.local.tagProgressions(song);
    const raw = await this.transport({
      task: 'tagProgressions',
      system: PROMPTS.system,
      user: PROMPTS.tagProgressions(serializeSections(song.sections, song.language), song.originalKey),
      responseSchema: SCHEMAS.strings,
    });
    return [...new Set([...local, ...parseJson<{ items: string[] }>(raw).items])];
  }

  async extractEntryPoints(song: Song) {
    const raw = await this.transport({
      task: 'extractEntryPoints',
      system: PROMPTS.system,
      user: PROMPTS.entryPoints(serializeSections(song.sections, song.language)),
      responseSchema: SCHEMAS.entries,
    });
    const wanted = parseJson<{ items: Array<{ section: string; lineIndex: number }> }>(raw).items;
    const all = generateEntryPoints(song);
    return all.filter((e) => wanted.some((w) => w.section === e.section && w.lineIndex === e.lineIndex));
  }
}

/** Collect the units that need romanisation, matching the editor's "@" line order. */
export function romanizationUnits(sections: SongSection[]): string[][] {
  return sections.flatMap((s) => s.lines.map((l) => l.tokens.filter(isRomanizable).map((t) => t.text.trim())));
}

/** Lyric tokens that still need a reading, in order (what to send to `romanize`). */
export function missingRomanizationUnits(sections: SongSection[]): string[] {
  return sections.flatMap((s) => s.lines.flatMap((l) => l.tokens.filter((t) => isRomanizable(t) && !t.romanized).map((t) => t.text.trim())));
}

/**
 * The romanisation system for one section: the song's own choice, or, for a section sung in another
 * language (a Cantonese chorus in a Mandarin song), that language's usual system.
 */
export function sectionRomanization(s: SongSection, songLanguage: Language, songSystem: RomanizationSystem): RomanizationSystem {
  const lang = sectionLanguage(s, songLanguage);
  return lang === songLanguage ? songSystem : DEFAULT_ROMANIZATION[lang];
}

export interface RomanizeGroup {
  language: Language;
  system: RomanizationSystem;
  /** Indexes into the song's sections. */
  sections: number[];
  units: string[];
}

/** Missing readings grouped by the language and system they need, one AI request per group. */
export function romanizationGroups(sections: SongSection[], songLanguage: Language, songSystem: RomanizationSystem): RomanizeGroup[] {
  const groups = new Map<string, RomanizeGroup>();
  sections.forEach((s, i) => {
    const system = sectionRomanization(s, songLanguage, songSystem);
    if (system === 'none') return;
    const units = missingRomanizationUnits([s]);
    if (!units.length) return;
    const language = sectionLanguage(s, songLanguage);
    const key = `${language}/${system}`;
    const g = groups.get(key) ?? { language, system, sections: [], units: [] };
    g.sections.push(i);
    g.units.push(...units);
    groups.set(key, g);
  });
  return [...groups.values()];
}

/**
 * Fill missing readings, each section in its own language's system. A failed group leaves its sections
 * as they were and is reported in `error`; the other groups still get their readings.
 */
export async function romanizeSections(
  sections: SongSection[],
  songLanguage: Language,
  songSystem: RomanizationSystem,
  romanize: (req: RomanizeRequest) => Promise<string[]>,
): Promise<{ sections: SongSection[]; error?: unknown }> {
  let out = sections;
  let error: unknown;
  for (const g of romanizationGroups(sections, songLanguage, songSystem)) {
    try {
      const readings = await romanize({ language: g.language, system: g.system, units: g.units });
      const filled = applyRomanization(g.sections.map((i) => out[i]!), readings);
      out = out.map((s, i) => {
        const at = g.sections.indexOf(i);
        return at === -1 ? s : filled[at]!;
      });
    } catch (e) {
      error ??= e;
    }
  }
  return { sections: out, error };
}

/** What "Fill with AI" will do to a song: nothing to do means it's skipped without an AI call. */
export function fillPlan(song: Song): 'lookup' | 'romanise' | 'tempo' | 'none' {
  if (!song.sections.length) return 'lookup';
  if (romanizationGroups(song.sections, song.language, song.romanizationSystem).length) return 'romanise';
  if (!song.bpm) return 'tempo';
  return 'none';
}

/** Fill readings from `missingRomanizationUnits` back into the same tokens. Existing readings are kept. */
export function applyRomanization(sections: SongSection[], readings: string[]): SongSection[] {
  let i = 0;
  return sections.map((s) => ({
    ...s,
    lines: s.lines.map((l) => ({
      ...l,
      tokens: l.tokens.map((t) => {
        if (!isRomanizable(t) || t.romanized) return t;
        const r = readings[i++]?.trim();
        return r ? { ...t, romanized: r } : t;
      }),
    })),
  }));
}

let current: SongAssistant = new LocalHeuristicAssistant();
export const getSongAssistant = () => current;
export const setSongAssistant = (a: SongAssistant) => {
  current = a;
};
