/**
 * Fretbook AI endpoint (Vercel Function).
 *
 * The browser never sees the provider key. It sends a passcode, which this
 * function checks before calling Gemini.
 *
 * Environment variables (set them in Vercel, never in the repo):
 *   GEMINI_API_KEY     required, server-side only (no VITE_ prefix)
 *   FRETBOOK_PASSCODE  required, shared with the people allowed to use AI
 *   GEMINI_MODEL       optional, default "gemini-3.8-flash"
 *   GEMINI_API         optional, "platform" (default, aiplatform.googleapis.com)
 *                      or "studio" (generativelanguage.googleapis.com)
 */
import { createHash, timingSafeEqual } from 'node:crypto';

const TASKS = new Set(['lookup', 'tempo', 'romanize', 'tagProgressions', 'extractEntryPoints', 'test']);
const MAX_INPUT_CHARS = 24_000;

interface AiRequestBody {
  task?: unknown;
  system?: unknown;
  user?: unknown;
}

const UPSTREAM_TIMEOUT_MS = 240_000;

const json = (status: number, body: unknown) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

function passcodeMatches(given: string, expected: string): boolean {
  // Hash both so the comparison is constant-time regardless of length.
  const a = createHash('sha256').update(given).digest();
  const b = createHash('sha256').update(expected).digest();
  return timingSafeEqual(a, b);
}

function endpoint(model: string): string {
  const m = encodeURIComponent(model);
  return process.env.GEMINI_API === 'studio'
    ? `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`
    : `https://aiplatform.googleapis.com/v1/publishers/google/models/${m}:generateContent`;
}

interface GeminiResponse {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string }> }; finishReason?: string }>;
  promptFeedback?: { blockReason?: string };
  error?: { code?: number; message?: string; status?: string };
}

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== 'POST') return json(405, { error: 'Use POST.' });

    const key = process.env.GEMINI_API_KEY;
    const passcode = process.env.FRETBOOK_PASSCODE;
    if (!key || !passcode) return json(503, { error: 'AI is not configured on the server yet.' });

    if (!passcodeMatches(request.headers.get('x-fretbook-passcode') ?? '', passcode)) {
      return json(401, { error: 'Wrong AI passcode.' });
    }

    let body: AiRequestBody;
    try {
      body = (await request.json()) as AiRequestBody;
    } catch {
      return json(400, { error: 'Body must be JSON.' });
    }
    const { task, system, user } = body;
    if (typeof task !== 'string' || !TASKS.has(task)) return json(400, { error: 'Unknown task.' });
    if (typeof system !== 'string' || typeof user !== 'string') return json(400, { error: 'system and user must be strings.' });
    if (system.length + user.length > MAX_INPUT_CHARS) return json(413, { error: 'Song is too long for one request.' });

    const model = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
    // Song and tempo lookups need live web results; everything else is pure text work and returns JSON.
    const useSearch = task === 'lookup' || task === 'tempo';
    const payload = {
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: user }] }],
      generationConfig: useSearch ? {} : { responseMimeType: 'application/json' },
      ...(useSearch ? { tools: [{ googleSearch: {} }] } : {}),
    };

    let upstream: Response;
    try {
      upstream = await fetch(endpoint(model), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify(payload),
        // Search-grounded lookups can take over a minute. Stay under the function's 300s limit.
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      });
    } catch (e) {
      const timedOut = e instanceof Error && (e.name === 'TimeoutError' || e.name === 'AbortError');
      console.error(`ai: ${task} ${timedOut ? 'timed out' : 'fetch failed'}`, e instanceof Error ? e.name : e);
      return timedOut
        ? json(504, { error: `Gemini took longer than ${UPSTREAM_TIMEOUT_MS / 1000}s to answer. Try again in a minute.` })
        : json(502, { error: 'Could not reach Gemini. Try again.' });
    }

    const data = (await upstream.json().catch(() => ({}))) as GeminiResponse;
    if (!upstream.ok) {
      // Pass Google's message through (it never contains the key) so setup problems are diagnosable.
      return json(upstream.status === 429 ? 429 : 502, {
        error: `Gemini error ${upstream.status}: ${data.error?.message ?? 'unknown error'}`,
        model,
        api: process.env.GEMINI_API === 'studio' ? 'studio' : 'platform',
      });
    }

    const candidate = data.candidates?.[0];
    const text = candidate?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
    const finish = candidate?.finishReason ?? data.promptFeedback?.blockReason;
    if (finish === 'RECITATION') {
      return json(422, { error: 'Gemini declined to reproduce these lyrics (copyright). Paste them from a source you trust and use Import.' });
    }
    if (!text) return json(502, { error: `Gemini returned no text${finish ? ` (${finish})` : ''}.` });
    return json(200, { text, model });
  },
};
