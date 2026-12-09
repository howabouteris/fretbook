import { LlmSongAssistant, LocalHeuristicAssistant, setSongAssistant, type LlmTransport } from './aiSongAssistant';

/** localStorage key (same prefix as useLocalSetting) for the AI passcode on this device. */
export const AI_PASSCODE_SETTING = 'aiPasscode';
const STORAGE_KEY = `fretbook.${AI_PASSCODE_SETTING}`;

export class AiRequestError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'AiRequestError';
    this.status = status;
  }
}

/** Calls Fretbook's own /api/ai function. The provider key stays on the server. */
export function createServerTransport(passcode: string): LlmTransport {
  return async (req) => {
    if (!navigator.onLine) throw new AiRequestError("You're offline. AI features need an internet connection.", 0);
    const res = await fetch('/api/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-fretbook-passcode': passcode },
      body: JSON.stringify({
        task: req.task,
        system: req.system,
        // The schema travels in the prompt so it works with and without web search.
        user: `${req.user}\n\nRespond with one JSON object matching this JSON schema, and nothing else:\n${JSON.stringify(req.responseSchema)}`,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as { text?: string; error?: string };
    if (res.status === 404) throw new AiRequestError('AI endpoint not found. It only exists on the deployed site (or `vercel dev`).', 404);
    if (!res.ok || typeof data.text !== 'string') throw new AiRequestError(data.error ?? `AI request failed (${res.status}).`, res.status);
    return data.text;
  };
}

export function readStoredPasscode(): string {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as string) : '';
  } catch {
    return '';
  }
}

/** Use the server-backed assistant when a passcode is saved, otherwise the offline one. */
export function configureAssistant(passcode = readStoredPasscode()) {
  setSongAssistant(passcode ? new LlmSongAssistant(createServerTransport(passcode)) : new LocalHeuristicAssistant());
}

/** Cheap round trip that proves passcode, key, model and API all work. */
export async function testAiConnection(passcode: string): Promise<string> {
  const text = await createServerTransport(passcode)({
    task: 'test',
    system: 'Reply with JSON only.',
    user: 'Return {"items":["ok"]}.',
    responseSchema: { type: 'object', properties: { items: { type: 'array', items: { type: 'string' } } } },
  });
  return text;
}
