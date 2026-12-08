/**
 * Passes a reviewed-but-unsaved draft from the "New song" flows (AI search,
 * import) to the editor. Kept in sessionStorage so a reload doesn't lose it.
 * Read with `peek` during render and `clear` in an effect, which is safe under
 * React StrictMode's double-invoked initialisers.
 */
import type { ImportDraft } from './aiSongAssistant';

const KEY = 'fretbook.pendingDraft';

export function setPendingDraft(d: ImportDraft) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(d));
  } catch {
    /* private mode: draft is lost on navigation, editor opens blank */
  }
}

export function peekPendingDraft(): ImportDraft | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as ImportDraft) : null;
  } catch {
    return null;
  }
}

export function clearPendingDraft() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
