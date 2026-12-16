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
                'flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium',
                active ? 'text-zinc-900 dark:text-white' : 'text-zinc-500 dark:text-zinc-400',
              )}
            >
              <Icon className="size-6" strokeWidth={active ? 2.4 : 1.8} aria-hidden />
              {label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
