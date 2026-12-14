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
import { chordsOverLyricsToInline, isChordLine, isRomanizable, parseSongSource, serializeSections, type SourceMeta } from '../utils/songSource';
import { generateEntryPoints, suggestedEntryPoints } from '../utils/entryPoints';
import { detectProgressions } from '../utils/progressions';
import { loadToSimplified, loadToTraditional, convertTokens } from '../utils/chinese';

export type AssistantCapability = 'lookup' | 'romanize' | 'tagProgressions' | 'extractEntryPoints' | 'cleanPaste';

export interface LookupQuery {
  title: string;
  artist?: string;
  language?: Language;
}

export interface ImportDraft {
  /** Editor source text (inline chords + @ romanisation lines). */
  source: string;
  meta: SourceMeta & { language?: Language; romanizationSystem?: RomanizationSystem };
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

export const PROMPTS = {
  system:
    'You help a guitarist build an accurate, multilingual songbook. Never invent lyrics or chords. ' +
    'If unsure, return an empty field and explain in "notes". Output JSON only.',
  lookup: (q: LookupQuery) =>
    `Find the chords and lyrics for "${q.title}"${q.artist ? ` by ${q.artist}` : ''}${q.language ? ` (${q.language})` : ''}. ` +
    'Return editor source using [Section] headers, inline [Chord] markup before the syllable, and include source URLs in notes. ' +
    'Respect copyright: only return content the user is licensed to store.',
  romanize: (r: RomanizeRequest) =>
    `Give the ${r.system} reading for each ${r.language} unit, in order, one string per unit. ` +
    `Use tone marks/numbers standard for ${r.system}. Units: ${JSON.stringify(r.units)}`,
  tagProgressions: (source: string, key: string) =>
    `Song in key ${key}. Identify repeating chord progressions as Nashville numbers (e.g. "4-5-3-6", "1-5-6-4"). Source:\n${source}`,
  entryPoints: (source: string) =>
    'List the lines that begin a natural phrase or a section (valid places to start singing in a song-chain game). ' +
    `Never mid-sentence. Return section label + line index. Source:\n${source}`,
} as const;

const SCHEMAS = {
  draft: { type: 'object', properties: { source: { type: 'string' }, title: { type: 'string' }, artist: { type: 'string' }, key: { type: 'string' }, capo: { type: 'number' }, notes: { type: 'array', items: { type: 'string' } } }, required: ['source'] },
  strings: { type: 'object', properties: { items: { type: 'array', items: { type: 'string' } } }, required: ['items'] },
  entries: { type: 'object', properties: { items: { type: 'array', items: { type: 'object', properties: { section: { type: 'string' }, lineIndex: { type: 'number' } } } } }, required: ['items'] },
} as const;

function parseJson<T>(raw: string): T {
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/```$/, '');
  return JSON.parse(cleaned) as T;
}

export class LlmSongAssistant implements SongAssistant {
  readonly name = 'LLM assistant';
  readonly capabilities = new Set<AssistantCapability>(['lookup', 'romanize', 'tagProgressions', 'extractEntryPoints', 'cleanPaste']);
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
    const r = parseJson<{ source: string; title?: string; artist?: string; key?: string; capo?: number; notes?: string[] }>(raw);
    return {
      source: r.source,
      meta: { title: r.title ?? q.title, artist: r.artist ?? q.artist, key: r.key, capo: r.capo, language: q.language },
      progressions: [],
      notes: ['Generated by an LLM: verify every line and chord before saving.', ...(r.notes ?? [])],
      provenance: 'llm',
    };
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

/** What "Fill with AI" will do to a song: nothing to do means it's skipped without an AI call. */
export function fillPlan(song: Song): 'lookup' | 'romanise' | 'none' {
  if (!song.sections.length) return 'lookup';
  if (song.romanizationSystem !== 'none' && missingRomanizationUnits(song.sections).length) return 'romanise';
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
