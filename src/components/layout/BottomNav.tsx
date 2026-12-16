import { Gamepad2, Layers, Library, Music2 } from 'lucide-react';
import type { Route } from '../../hooks/useRoute';
import { useLocalSetting } from '../../hooks/useLocalSetting';
import { cx } from '../ui/primitives';

export function BottomNav({ route }: { route: Route }) {
  const [lastSong] = useLocalSetting<string | null>('lastSong', null);
  const items = [
    { label: 'Library', icon: Library, href: '#/', active: ['library', 'playlist', 'settings', 'edit', 'new', 'artist'].includes(route.name) },
    { label: 'Play', icon: Music2, href: lastSong ? `#/song/${encodeURIComponent(lastSong)}` : '#/', active: route.name === 'song' },
    { label: 'Game Mode', icon: Gamepad2, href: '#/game/chain', active: route.name === 'game' },
    { label: 'Medleys', icon: Layers, href: '#/medleys', active: route.name === 'medleys' || route.name === 'medley' || route.name === 'medleyEdit' },
  ];
  return (
    <nav
      aria-label="Main"
      className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-zinc-200 bg-white/95 backdrop-blur lg:hidden dark:border-zinc-800 dark:bg-zinc-950/95"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-4">
        {items.map(({ label, icon: Icon, href, active }) => (
          <li key={label}>
            <a
              href={href}
              aria-current={active ? 'page' : undefined}
              className={cx(
                'flex h-16 flex-col items-center justify-center gap-0.5 text-xs font-medium',
                active ? 'font-semibold text-brand-700 dark:text-brand-300' : 'text-zinc-500 dark:text-zinc-400',
              )}
            >
              <span className={cx('grid h-8 w-14 place-items-center rounded-full transition-colors', active && 'bg-brand-100 dark:bg-brand-500/20')}>
                <Icon className="size-6" strokeWidth={active ? 2.2 : 1.8} aria-hidden />
              </span>
              {label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
