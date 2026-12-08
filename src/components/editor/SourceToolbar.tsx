import type { RefObject } from 'react';
import { Brackets, CornerDownRight, Heading } from 'lucide-react';
import type { Language } from '../../types/song';
import { CHINESE_LANGUAGES } from '../../utils/songSource';
import { cx } from '../ui/primitives';

/** Insert text at the caret (wrapping any selection) and return the new value. */
export function insertAtCursor(ta: HTMLTextAreaElement, before: string, after = ''): string {
  const { selectionStart: s, selectionEnd: e, value } = ta;
  const selected = value.slice(s, e);
  ta.setRangeText(before + selected + after, s, e, 'end');
  if (after && !selected) ta.setSelectionRange(s + before.length, s + before.length);
  ta.focus();
  return ta.value;
}

/** Toggle the "~" continuation marker on the caret's line. */
export function toggleContinuation(ta: HTMLTextAreaElement): string {
  const { selectionStart: pos, value } = ta;
  const start = value.lastIndexOf('\n', pos - 1) + 1;
  const line = value.slice(start);
  if (line.startsWith('~ ')) ta.setRangeText('', start, start + 2, 'preserve');
  else if (line.startsWith('~')) ta.setRangeText('', start, start + 1, 'preserve');
  else ta.setRangeText('~ ', start, start, 'preserve');
  ta.focus();
  return ta.value;
}

const SECTIONS = ['Intro', 'Verse 1', 'Verse 2', 'Pre-Chorus', 'Chorus', 'Bridge', 'Interlude', 'Outro'];
const SECTIONS_ZH = ['前奏', '主歌', '導歌', '副歌', '橋段', '間奏', '尾奏'];

export function SourceToolbar({
  textarea,
  palette,
  onChange,
  language,
}: {
  textarea: RefObject<HTMLTextAreaElement | null>;
  palette: string[];
  onChange: (v: string) => void;
  language: Language;
}) {
  const run = (fn: (ta: HTMLTextAreaElement) => string) => {
    if (textarea.current) onChange(fn(textarea.current));
  };
  const btn = 'inline-flex h-8 shrink-0 items-center gap-1 rounded-lg px-2 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800';
  const labels = CHINESE_LANGUAGES.includes(language) ? [...SECTIONS, ...SECTIONS_ZH] : SECTIONS;
  return (
    <div className="flex flex-wrap items-center gap-1 border-b border-zinc-200 p-2 dark:border-zinc-800">
      <span className="px-1 text-xs text-zinc-500">Chords</span>
      {palette.map((c, i) => (
        <button
          key={c}
          type="button"
          title={`Insert [${c}]  (Alt+${i + 1})`}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => run((ta) => insertAtCursor(ta, `[${c}]`))}
          className={cx(btn, 'font-mono font-semibold')}
        >
          {c}
        </button>
      ))}
      <span className="mx-1 h-5 w-px bg-zinc-200 dark:bg-zinc-700" aria-hidden />
      <button type="button" title="Chord brackets (Ctrl/⌘ K)" onMouseDown={(e) => e.preventDefault()} onClick={() => run((ta) => insertAtCursor(ta, '[', ']'))} className={btn}>
        <Brackets className="size-4" /> [ ]
      </button>
      <button type="button" title="Toggle continuation line (Ctrl/⌘ J)" onMouseDown={(e) => e.preventDefault()} onClick={() => run(toggleContinuation)} className={btn}>
        <CornerDownRight className="size-4" /> ~
      </button>
      <label className={cx(btn, 'relative')}>
        <Heading className="size-4" />
        <select
          aria-label="Insert section header"
          value=""
          onChange={(e) => {
            const v = e.target.value;
            if (v) run((ta) => insertAtCursor(ta, `${ta.selectionStart > 0 ? '\n\n' : ''}[${v}]\n`));
          }}
          className="bg-transparent text-sm focus:outline-none"
        >
          <option value="">Section…</option>
          {labels.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
