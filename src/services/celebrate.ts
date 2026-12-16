import { loadGuitarDb, lookupChord } from '../utils/chordShapes';

export const SOUNDS_SETTING = 'sounds';

const soundsOn = () => {
  try {
    return localStorage.getItem(`fretbook.${SOUNDS_SETTING}`) !== 'false';
  } catch {
    return true;
  }
};
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

let ctx: AudioContext | null = null;

/** One plucked string (Karplus–Strong): a burst of noise fed round a short, slightly lossy loop. */
function pluck(ac: AudioContext, freq: number, seconds = 2.2): AudioBuffer {
  const rate = ac.sampleRate;
  const buf = ac.createBuffer(1, Math.floor(rate * seconds), rate);
  const out = buf.getChannelData(0);
  const n = Math.max(2, Math.round(rate / freq));
  for (let i = 0; i < n; i++) out[i] = Math.random() * 2 - 1;
  // Soften the attack so it sounds like a nylon-ish pick, not a click.
  for (let i = 1; i < n; i++) out[i] = 0.5 * (out[i]! + out[i - 1]!);
  for (let i = n; i < out.length; i++) out[i] = 0.497 * (out[i - n]! + out[i - n + 1]!);
  return buf;
}

/** Strum a chord (sounding MIDI notes, low to high), as a gentle downstroke. */
export function strum(midi: number[]) {
  if (!soundsOn() || !midi.length) return;
  try {
    ctx ??= new AudioContext();
    const ac = ctx;
    void ac.resume();
    const master = ac.createGain();
    master.gain.value = 0.22;
    master.connect(ac.destination);
    const t0 = ac.currentTime + 0.02;
    midi.forEach((m, i) => {
      const src = ac.createBufferSource();
      src.buffer = pluck(ac, 440 * 2 ** ((m - 69) / 12));
      const g = ac.createGain();
      const at = t0 + i * 0.028;
      g.gain.setValueAtTime(0.9, at);
      g.gain.setTargetAtTime(0, at + 1.2, 0.35);
      src.connect(g).connect(master);
      src.start(at);
      src.stop(at + 2.2);
    });
  } catch {
    // No audio (old browser, or blocked): the visual celebration still runs.
  }
}

/** The song's key as a chord ("Am" -> A minor), or a C chord if it can't be found. */
export async function strumKey(key: string) {
  if (!soundsOn()) return;
  try {
    const db = await loadGuitarDb();
    const found = lookupChord(db, key) ?? lookupChord(db, 'C');
    const pos = found?.positions[0] as { midi?: number[] } | undefined;
    strum(pos?.midi ?? [48, 52, 55, 60, 64]);
  } catch {
    strum([48, 52, 55, 60, 64]);
  }
}

const NOTES = ['♪', '♫', '♪', '♬', '♩'];

/** Little notes float up from an element. Skipped when the device asks for reduced motion. */
export function floatNotes(from: Element) {
  if (reducedMotion()) return;
  const r = from.getBoundingClientRect();
  const group = document.createElement('div');
  group.setAttribute('aria-hidden', 'true');
  group.className = 'note-burst';
  group.style.left = `${r.left + r.width / 2}px`;
  group.style.top = `${r.top}px`;
  NOTES.forEach((n, i) => {
    const s = document.createElement('span');
    s.textContent = n;
    s.style.setProperty('--dx', `${(i - 2) * 14 + (Math.random() * 8 - 4)}px`);
    s.style.setProperty('--rot', `${(i - 2) * 9}deg`);
    s.style.animationDelay = `${i * 45}ms`;
    group.appendChild(s);
  });
  document.body.appendChild(group);
  window.setTimeout(() => group.remove(), 1400);
  // Web Animations rather than a class: React re-renders the button as it becomes selected and
  // would wipe a class added here.
  from.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.12)', offset: 0.4 }, { transform: 'scale(1)' }], {
    duration: 420,
    easing: 'cubic-bezier(0.3, 0.7, 0.4, 1)',
  });
}
