import { memo, useMemo } from 'react';
import type { LyricLine, Song } from '../../types/song';
import { transposeChord } from '../../utils/chords';
import { ChordName } from './ChordDiagram';
import { AUTOSCROLL_TARGET } from '../../hooks/useAutoScroll';
import { convertTokens, type ScriptMode } from '../../utils/chinese';
import { isRomanizable } from '../../utils/songSource';
import { cx } from '../ui/primitives';

/** Latin opening quotes. CJK brackets take a full character cell and don't hang in Chinese typesetting. */
const HANGING_QUOTE = /^[“"‘'«„]/;

export type RomanMode = 'all' | 'hidden' | 'study';
/** Lyrics columns on large screens: 1, 2, 3, or as many as fit at the current text size. Phones always use one. */
export type ColumnMode = '1' | '2' | '3' | 'fit';
const COLUMN_CLASS: Record<ColumnMode, string> = {
  '1': 'flex flex-col gap-8',
  '2': 'flex flex-col gap-8 lg:block lg:columns-2 lg:gap-x-12',
  '3': 'flex flex-col gap-8 lg:block lg:columns-3 lg:gap-x-12',
  // em, so columns get narrower or wider with the text size
  fit: 'flex flex-col gap-8 lg:block lg:[columns:15em] lg:gap-x-12',
};

export interface LyricsViewProps {
  song: Song;
  shapeShift: number;
  shapeKey: string;
  scriptMode: ScriptMode;
  /** Converter for the chosen script (null while its dictionary loads). */
  convert: ((s: string) => string) | null;
  romanMode: RomanMode;
  fontSize: number;
  revealed: Set<string>;
  onReveal: (key: string) => void;
  highlight?: { sectionId: string; line: number } | null;
  columns?: ColumnMode;
}

/**
 * Each token is an inline-grid with three rows (chord / text / romanisation).
 * Rows are kept per-line when any token in that line uses them, so chords stay
 * locked above their syllable regardless of script or romanisation toggles.
 */
export const LyricsView = memo(function LyricsView(props: LyricsViewProps) {
  const { song, shapeShift, shapeKey, scriptMode, convert, romanMode, fontSize, revealed, onReveal, highlight, columns = '1' } = props;

  const converted = useMemo(() => {
    if (!convert || scriptMode === 'original') return null;
    return song.sections.map((s) => s.lines.map((l) => convertTokens(l.tokens, convert)));
  }, [song, convert, scriptMode]);

  const chord = (c: string) => (shapeShift ? transposeChord(c, shapeShift, shapeKey) : c);

  return (
    <div className={cx('lyrics-sheet', COLUMN_CLASS[columns])} style={{ fontSize }} {...{ [AUTOSCROLL_TARGET]: '' }}>
      {song.sections.map((section, si) => (
        <section key={section.id} id={`sec-${section.id}`} aria-labelledby={`lbl-${section.id}`} className={cx('scroll-mt-24', columns !== '1' && 'break-inside-avoid lg:mb-8')}>
          <h2 id={`lbl-${section.id}`} className="mb-2 text-[0.6em] font-semibold tracking-widest text-zinc-500 uppercase">
            {section.label}
            {/* Sung in another language than the rest of the song, so its romanisation differs too. */}
            {section.language && section.language !== song.language && (
              <span className="ml-2 rounded-full border border-current px-1.5 tracking-normal normal-case">{section.language}</span>
            )}
            {section.progression && <span className="ml-2 font-mono normal-case">{section.progression}</span>}
          </h2>
          <div className="flex flex-col gap-[0.55em]">
            {section.lines.map((line, li) => (
              <Line
                key={li}
                id={`line-${section.id}-${li}`}
                line={line}
                texts={converted?.[si]?.[li]}
                chord={chord}
                romanMode={romanMode}
                revealedPrefix={`${si}-${li}-`}
                revealed={revealed}
                onReveal={onReveal}
                highlighted={highlight?.sectionId === section.id && highlight.line === li}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
});

function Line({
  id,
  line,
  texts,
  chord,
  romanMode,
  revealedPrefix,
  revealed,
  onReveal,
  highlighted,
}: {
  id: string;
  line: LyricLine;
  texts?: string[];
  chord: (c: string) => string;
  romanMode: RomanMode;
  revealedPrefix: string;
  revealed: Set<string>;
  onReveal: (key: string) => void;
  highlighted: boolean;
}) {
  const hasChords = line.tokens.some((t) => t.chord);
  const hasRoman = romanMode !== 'hidden' && line.tokens.some((t) => t.romanized);
  const chordOnly = line.tokens.every((t) => !t.text.trim());

  if (chordOnly) {
    return (
      <div id={id} className="flex flex-wrap gap-x-4 font-mono text-[0.8em] chord-glow font-bold text-amber-800 dark:text-moon">
        {line.tokens.map((t, i) => (t.chord ? <ChordName key={i} name={chord(t.chord)} /> : null))}
      </div>
    );
  }

  return (
    <div
      id={id}
      className={cx(
        'scroll-mt-32 rounded-lg leading-tight transition-colors duration-700',
        !line.phraseStart && 'pl-[0.5em]',
        highlighted && 'bg-amber-100 ring-4 ring-amber-100 dark:bg-moon/15 dark:ring-moon/15',
      )}
    >
      {line.tokens.map((t, ti) => {
        const key = revealedPrefix + ti;
        const canReveal = romanMode === 'study' && Boolean(t.romanized) && isRomanizable(t);
        const showRoman = romanMode === 'all' || (romanMode === 'study' && revealed.has(key));
        const text = texts?.[ti] ?? t.text;
        const Tag = canReveal ? 'button' : 'span';
        return (
          <Tag
            key={ti}
            {...(canReveal
              ? { type: 'button' as const, onClick: () => onReveal(key), 'aria-label': `${t.text.trim()}: show pronunciation`, 'aria-expanded': showRoman }
              : {})}
            className={cx('lyric-token text-left', canReveal && 'cursor-help rounded decoration-zinc-400 decoration-dotted underline-offset-4 hover:underline')}
          >
            {hasChords && (
              <span className="min-h-[1.15em] pr-[0.3em] font-mono text-[0.78em] chord-glow font-bold text-amber-800 dark:text-moon" aria-label={t.chord ? `chord ${chord(t.chord)}` : undefined}>
                {t.chord ? <ChordName name={chord(t.chord)} /> : ''}
              </span>
            )}
            <span className="text-zinc-800 dark:text-zinc-200">
              {ti === 0 && HANGING_QUOTE.test(text) ? (
                <>
                  {/* An opening quote hangs into the margin so the words line up with the lines around it. */}
                  <span className="-ml-[0.42em]">{text[0]}</span>
                  {text.slice(1)}
                </>
              ) : (
                text || ' '
              )}
            </span>
            {hasRoman && (
              <span className="min-h-[1.1em] pr-[0.25em] text-[0.55em] text-zinc-500 dark:text-zinc-400">
                {showRoman && t.romanized ? t.romanized : ''}
              </span>
            )}
          </Tag>
        );
      })}
    </div>
  );
}
