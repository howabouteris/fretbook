import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { loadGuitarDb, lookupChord, type ChordLookup, type ChordPosition } from '../../utils/chordShapes';
import { useLocalSetting } from '../../hooks/useLocalSetting';

export const CHORD_DIAGRAMS_SETTING = 'chordDiagrams';

const STRINGS = 6;
const FRETS = 5;
const W = 120;
const H = 150;
const PAD_X = 18;
const TOP = 30;
const GAP_X = (W - PAD_X * 2) / (STRINGS - 1);
const GAP_Y = (H - TOP - 12) / FRETS;

/** A standard chord box: low E on the left, nut at the top, numbers are fingers. */
export function ChordDiagram({ position, name }: { position: ChordPosition; name: string }) {
  const { frets, fingers, baseFret, barres } = position;
  const x = (s: number) => PAD_X + s * GAP_X;
  const y = (f: number) => TOP + (f - 0.5) * GAP_Y;
  const played = frets.map((f, s) => ({ f, s }));
  const describe = frets.map((f) => (f < 0 ? 'x' : f === 0 ? '0' : String(f + baseFret - 1))).join(' ');

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-40 w-32 text-brand-700 dark:text-brand-300" role="img" aria-label={`${name} chord, strings low to high: ${describe}`}>
      {/* nut, or the starting fret number */}
      {baseFret === 1 ? (
        <rect x={PAD_X - 1} y={TOP - 4} width={W - PAD_X * 2 + 2} height={4} fill="currentColor" />
      ) : (
        <text x={4} y={TOP + GAP_Y * 0.62} fontSize={11} fill="currentColor">
          {baseFret}fr
        </text>
      )}
      {Array.from({ length: FRETS + 1 }, (_, i) => (
        <line key={`f${i}`} x1={PAD_X} x2={W - PAD_X} y1={TOP + i * GAP_Y} y2={TOP + i * GAP_Y} stroke="currentColor" strokeOpacity={0.45} />
      ))}
      {Array.from({ length: STRINGS }, (_, s) => (
        <line key={`s${s}`} x1={x(s)} x2={x(s)} y1={TOP} y2={TOP + FRETS * GAP_Y} stroke="currentColor" strokeOpacity={0.7} />
      ))}
      {barres.map((b) => {
        const on = played.filter(({ f }) => f >= b).map(({ s }) => s);
        const from = played.findIndex(({ f }) => f === b);
        const to = on.length ? Math.max(...on) : from;
        if (from < 0 || to <= from) return null;
        return <rect key={`b${b}`} x={x(from) - 7} y={y(b) - 7} width={x(to) - x(from) + 14} height={14} rx={7} fill="currentColor" />;
      })}
      {played.map(({ f, s }) =>
        f < 0 ? (
          <text key={`m${s}`} x={x(s)} y={TOP - 9} fontSize={11} textAnchor="middle" fill="currentColor">
            ×
          </text>
        ) : f === 0 ? (
          <circle key={`m${s}`} cx={x(s)} cy={TOP - 13} r={4} fill="none" stroke="currentColor" />
        ) : (
          <g key={`m${s}`}>
            <circle cx={x(s)} cy={y(f)} r={7} fill="currentColor" />
            {fingers[s] ? (
              <text x={x(s)} y={y(f) + 3.5} fontSize={10} textAnchor="middle" className="fill-white dark:fill-brand-950">
                {fingers[s]}
              </text>
            ) : null}
          </g>
        ),
      )}
    </svg>
  );
}

function useChordLookup(name: string, enabled: boolean) {
  const [found, setFound] = useState<ChordLookup | null | undefined>(undefined);
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    loadGuitarDb()
      .then((db) => live && setFound(lookupChord(db, name)))
      .catch(() => live && setFound(null));
    return () => {
      live = false;
    };
  }, [name, enabled]);
  return found;
}

function ChordCard({ name }: { name: string }) {
  const found = useChordLookup(name, true);
  const [i, setI] = useState(0);
  if (found === undefined) return <p className="p-3 text-sm text-zinc-500">Loading…</p>;
  if (!found) return <p className="max-w-48 p-3 text-sm text-zinc-500">No diagram for {name} yet.</p>;
  const n = found.positions.length;
  const pos = found.positions[i % n]!;
  return (
    <div className="flex flex-col items-center px-2 pt-2 pb-1">
      <p className="font-mono text-base font-bold text-amber-800 dark:text-amber-300">{found.shown}</p>
      {found.bassNote && <p className="text-xs text-zinc-500">play {found.bassNote} in the bass</p>}
      <ChordDiagram position={pos} name={found.shown} />
      {n > 1 && (
        <div className="flex items-center gap-1 text-xs text-zinc-500">
          <button type="button" aria-label="Previous shape" className="rounded p-1 hover:bg-zinc-100 dark:hover:bg-zinc-800" onClick={() => setI((v) => (v + n - 1) % n)}>
            <ChevronLeft className="size-4" />
          </button>
          <span>
            Shape {(i % n) + 1} of {n}
          </span>
          <button type="button" aria-label="Next shape" className="rounded p-1 hover:bg-zinc-100 dark:hover:bg-zinc-800" onClick={() => setI((v) => (v + 1) % n)}>
            <ChevronRight className="size-4" />
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * A chord name that shows its fingering: hover with a mouse, or tap on a touch screen.
 * Taps don't reach the lyric underneath, so study-mode reveals keep working.
 */
export function ChordName({ name, className, children }: { name: string; className?: string; children?: ReactNode }) {
  const [enabled] = useLocalSetting<boolean>(CHORD_DIAGRAMS_SETTING, true);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ left: number; top?: number; bottom?: number } | null>(null);
  const anchor = useRef<HTMLSpanElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const viaHover = useRef(false);
  // Count name changes (transpose, capo) so the label can hop each time, but not on first show.
  const [hops, setHops] = useState(0);
  const firstName = useRef(name);
  useEffect(() => {
    if (name !== firstName.current) setHops((n) => n + 1);
    firstName.current = name;
  }, [name]);
  const label = (
    <span key={hops} className={hops ? 'chord-bump' : undefined}>
      {children ?? name}
    </span>
  );

  const later = (fn: () => void, ms: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(fn, ms);
  };
  const close = useCallback(() => {
    window.clearTimeout(timer.current);
    setOpen(false);
  }, []);

  useLayoutEffect(() => {
    if (!open || !anchor.current) return;
    const r = anchor.current.getBoundingClientRect();
    const cardW = card.current?.offsetWidth ?? 160;
    const left = Math.min(Math.max(8, r.left + r.width / 2 - cardW / 2), window.innerWidth - cardW - 8);
    // Above the chord when there's room (the card grows once the shapes load, so anchor its bottom).
    setPos(r.top > 260 ? { left, bottom: window.innerHeight - r.top + 6 } : { left, top: r.bottom + 6 });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!anchor.current?.contains(t) && !card.current?.contains(t)) close();
    };
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close();
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', key);
    window.addEventListener('scroll', close, { passive: true, capture: true });
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', key);
      window.removeEventListener('scroll', close, { capture: true });
    };
  }, [open, close]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  if (!enabled) return <span className={className}>{label}</span>;

  const hoverIn = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    viaHover.current = true;
    later(() => setOpen(true), 180);
  };
  const hoverOut = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse' || !viaHover.current) return;
    later(() => setOpen(false), 200);
  };

  return (
    <>
      <span
        ref={anchor}
        role="button"
        tabIndex={0}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`chord ${name}, show fingering`}
        className={`${className ?? ''} cursor-pointer rounded hover:bg-zinc-100 dark:hover:bg-zinc-800`}
        onPointerEnter={hoverIn}
        onPointerLeave={hoverOut}
        onClick={(e) => {
          e.stopPropagation();
          e.preventDefault();
          viaHover.current = false;
          window.clearTimeout(timer.current);
          setOpen((v) => !v);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            e.stopPropagation();
            viaHover.current = false;
            setOpen((v) => !v);
          }
        }}
      >
        {label}
      </span>
      {open &&
        createPortal(
          <div
            ref={card}
            role="dialog"
            aria-label={`${name} fingering`}
            data-chord-card
            className="fixed z-50 rounded-xl border border-zinc-200 bg-white text-zinc-900 shadow-lg dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
            style={pos ?? { left: -9999, top: 0 }}
            onPointerEnter={(e) => e.pointerType === 'mouse' && window.clearTimeout(timer.current)}
            onPointerLeave={hoverOut}
          >
            <ChordCard name={name} />
          </div>,
          document.body,
        )}
    </>
  );
}
