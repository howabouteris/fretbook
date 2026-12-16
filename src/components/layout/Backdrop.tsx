/**
 * The page behind everything: lavender-mist paper in light mode, a night sky in dark mode.
 * Fixed, behind the content and never clickable. Stars are generated once with a fixed seed
 * so they don't jump between renders. Only a handful twinkle, as HTML spans so the browser can
 * animate their opacity without repainting the whole sky; none move with reduced motion.
 */

import { useEffect, useState, type CSSProperties } from 'react';

interface Star {
  x: number;
  y: number;
  r: number;
  o: number;
}

function makeStars(count: number, seed: number): Star[] {
  let s = seed;
  const rnd = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  return Array.from({ length: count }, () => {
    const y = rnd() * 100;
    return { x: rnd() * 100, y, r: rnd() < 0.12 ? 1.5 : 0.5 + rnd() * 0.7, o: 0.3 + rnd() * 0.6 * (1 - y / 160) };
  });
}

// Laid out on a 1600 × 1000 sky that is scaled evenly to cover the screen, so stars stay round.
const STARS = makeStars(260, 7);
const TWINKLES = makeStars(14, 23).map((t, i) => ({ ...t, delay: (i * 0.73) % 3.2 }));

interface Meteor {
  id: number;
  top: number; // % of the sky
  left: number; // %
  angle: number; // degrees; 90 is straight down
  length: number; // px of tail
  travel: number; // px flown
  duration: number; // ms
}

const METEOR_GAP_MS: [number, number] = [6000, 16000];

function meteorsAllowed() {
  return (
    document.documentElement.classList.contains('dark') &&
    !document.hidden &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * Now and then a meteor streaks across the night sky: one every 6 to 16 seconds at a random spot,
 * sometimes followed by a second. Nothing falls in light mode, with reduced motion, or in a
 * background tab. Each streak only animates transform and opacity, so it stays smooth.
 */
function Meteors() {
  const [meteors, setMeteors] = useState<Meteor[]>([]);

  useEffect(() => {
    let id = 0;
    let timer: number;
    const spawn = () => {
      const m: Meteor = {
        id: ++id,
        top: Math.random() * 35 - 5,
        left: 25 + Math.random() * 80,
        angle: 125 + Math.random() * 30,
        length: 90 + Math.random() * 110,
        travel: 280 + Math.random() * 320,
        duration: 700 + Math.random() * 600,
      };
      setMeteors((list) => [...list, m]);
      window.setTimeout(() => setMeteors((list) => list.filter((x) => x.id !== m.id)), m.duration + 100);
    };
    const schedule = () => {
      const [min, max] = METEOR_GAP_MS;
      timer = window.setTimeout(() => {
        if (meteorsAllowed()) {
          spawn();
          if (Math.random() < 0.25) window.setTimeout(spawn, 300 + Math.random() * 900);
        }
        schedule();
      }, min + Math.random() * (max - min));
    };
    schedule();
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <>
      {meteors.map((m) => (
        <span
          key={m.id}
          className="night-only absolute"
          style={{ top: `${m.top}%`, left: `${m.left}%`, transform: `rotate(${m.angle}deg)`, transformOrigin: '0 0' }}
        >
          <span
            className="meteor"
            style={
              {
                width: m.length,
                '--meteor-travel': `${m.travel}px`,
                animationDuration: `${m.duration}ms`,
              } as CSSProperties
            }
          />
        </span>
      ))}
    </>
  );
}

export function Backdrop() {
  return (
    <div aria-hidden className="backdrop pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {/* Paper: contour lines drifting in from two corners. Hidden in dark mode. */}
      <svg className="paper-only absolute -top-4 right-0 h-[420px] w-[560px] max-w-[90vw]" viewBox="0 0 560 420" preserveAspectRatio="xMaxYMin meet" fill="none">
        <g stroke="currentColor" strokeWidth="1.3">
          <path d="M60 -10c60 60 40 120 120 150s140-10 200 50 60 150 200 170" />
          <path d="M120 -10c50 50 30 100 100 126s120-6 172 44 54 128 180 146" />
          <path d="M180 -10c40 40 22 80 80 100s98-4 144 38 46 104 160 120" />
          <path d="M240 -10c30 32 16 62 60 76s76-2 116 32 38 82 150 96" />
          <path d="M300 -10c22 24 10 44 42 54s54 0 88 26 30 60 140 72" />
        </g>
      </svg>
      <svg className="paper-only absolute bottom-0 left-0 h-[260px] w-[620px] max-w-[95vw] lg:left-72" viewBox="0 0 620 260" preserveAspectRatio="xMinYMax meet" fill="none">
        <g stroke="currentColor" strokeWidth="1.3">
          <path d="M-20 270c40-60 120-70 180-40s140 20 200-30 160-40 260 10" />
          <path d="M20 270c36-46 104-56 158-30s124 16 178-26 140-32 236 8" />
          <path d="M60 270c32-34 88-42 136-20s108 12 156-22 120-24 212 6" />
        </g>
      </svg>

      {/* Night sky: stars, a crescent moon and a cloud band. Hidden in light mode. */}
      <svg className="night-only absolute inset-0 size-full" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
        {STARS.map((s, i) => (
          <circle key={i} cx={s.x * 16} cy={s.y * 10} r={s.r} fill="#fff" opacity={s.o} />
        ))}
      </svg>
      {TWINKLES.map((t, i) => (
        <span
          key={i}
          className="night-only twinkle absolute rounded-full bg-white"
          style={{ left: `${t.x}%`, top: `${t.y * 0.7}%`, width: t.r * 2 + 1, height: t.r * 2 + 1, animationDelay: `${t.delay}s` }}
        />
      ))}
      <svg className="night-only absolute top-1 left-1/2 size-20 -translate-x-1/2 lg:size-24" viewBox="0 0 120 120">
        <defs>
          <radialGradient id="moon-glow">
            <stop offset="0" stopColor="var(--color-moon)" stopOpacity="0.4" />
            <stop offset="0.5" stopColor="var(--color-moon)" stopOpacity="0.1" />
            <stop offset="1" stopColor="var(--color-moon)" stopOpacity="0" />
          </radialGradient>
          <mask id="moon-crescent">
            <rect width="120" height="120" fill="#fff" />
            <circle cx="72" cy="50" r="22" fill="#000" />
          </mask>
        </defs>
        <circle cx="60" cy="60" r="58" fill="url(#moon-glow)" />
        <circle cx="60" cy="60" r="24" fill="var(--color-moon)" mask="url(#moon-crescent)" />
      </svg>
      <Meteors />
      {/* Clouds repeat sideways at their own size, so they look the same on a phone and a wide screen. */}
      <svg className="night-only absolute inset-x-0 bottom-0 h-[140px] w-full">
        <defs>
          {/* Rows of overlapping circles; each tile ends with the circle it starts with, so tiles join seamlessly. */}
          <pattern id="cloud-back" width="260" height="140" patternUnits="userSpaceOnUse">
            <g fill="#3A2C78" opacity="0.35">
              <circle cx="0" cy="124" r="48" />
              <circle cx="70" cy="124" r="60" />
              <circle cx="140" cy="124" r="44" />
              <circle cx="200" cy="124" r="58" />
              <circle cx="260" cy="124" r="48" />
            </g>
          </pattern>
          <pattern id="cloud-front" width="230" height="140" patternUnits="userSpaceOnUse" x="90">
            <g fill="#46358B" opacity="0.45">
              <circle cx="0" cy="146" r="40" />
              <circle cx="55" cy="146" r="50" />
              <circle cx="120" cy="146" r="38" />
              <circle cx="175" cy="146" r="52" />
              <circle cx="230" cy="146" r="40" />
            </g>
          </pattern>
        </defs>
        <rect width="100%" height="140" fill="url(#cloud-back)" />
        <rect width="100%" height="140" fill="url(#cloud-front)" />
      </svg>
    </div>
  );
}
