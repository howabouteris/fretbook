import type { Song } from '../../types/song';
import { cx } from '../ui/primitives';

/** Little landscapes: a sky, a sun or moon, and two hills. Picked from the song id so each song keeps its own. */
const SCENES = [
  { sky: '#DCEAF9', sun: '#F6E281', hill1: '#B9B0D6', hill2: '#809BC4' },
  { sky: '#C9D6F0', sun: '#FFF3C4', hill1: '#8EA3D4', hill2: '#6C7FBE' },
  { sky: '#F5DDEE', sun: '#F6E281', hill1: '#C9A6DC', hill2: '#9F86C9' },
  { sky: '#DDE6D2', sun: '#F6E281', hill1: '#A9BE96', hill2: '#7F9A74' },
  { sky: '#FBE3F2', sun: '#FFFFFF', hill1: '#E4A9CB', hill2: '#C084AE' },
  { sky: '#E9E4F6', sun: '#F6C66B', hill1: '#B9AEDD', hill2: '#9384C8' },
] as const;

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** First character of the title (a whole Han character or letter), for the corner of the cover. */
export const coverGlyph = (title: string) => Array.from(title.trim())[0]?.toUpperCase() ?? '♪';

export function SongCover({ song, className }: { song: Pick<Song, 'id' | 'title'>; className?: string }) {
  const s = SCENES[hash(song.id) % SCENES.length]!;
  return (
    <svg aria-hidden viewBox="0 0 76 76" className={cx('shrink-0 rounded-2xl dark:brightness-90', className)}>
      <rect width="76" height="76" fill={s.sky} />
      <circle cx="54" cy="22" r="10" fill={s.sun} />
      <path d="M0 50c12-10 24-12 36-6s22 4 40-6v38H0z" fill={s.hill1} />
      <path d="M0 62c14-8 30-8 44-1s22 3 32-2v17H0z" fill={s.hill2} />
      <text x="8" y="70" fontSize="20" fontWeight="700" fill="#fff">
        {coverGlyph(song.title)}
      </text>
    </svg>
  );
}
