import { Link2, Waypoints } from 'lucide-react';
import { ChainFinder } from './ChainFinder';
import { ProgressionChallenge } from './ProgressionChallenge';
import { cx } from '../ui/primitives';

export function GameMode({ tab }: { tab: 'chain' | 'progression' }) {
  const tabs = [
    { id: 'chain' as const, label: '接歌 Song Chain', short: '接歌 Chain', icon: Link2 },
    { id: 'progression' as const, label: 'Progression Challenge', short: 'Progressions', icon: Waypoints },
  ];
  return (
    <div className="mx-auto w-full max-w-5xl px-4 pt-4 pb-28 lg:px-8 lg:pt-8">
      <h1 className="sr-only">Game Mode</h1>
      <div role="tablist" aria-label="Games" className="mb-5 grid grid-cols-2 gap-1 rounded-2xl bg-zinc-100 p-1 dark:bg-zinc-900">
        {tabs.map(({ id, label, short, icon: Icon }) => (
          <a
            key={id}
            role="tab"
            aria-selected={tab === id}
            href={`#/game/${id}`}
            className={cx(
              'flex h-12 items-center justify-center gap-2 rounded-xl text-sm font-semibold sm:text-base',
              tab === id ? 'bg-white shadow-sm dark:bg-zinc-700' : 'text-zinc-600 dark:text-zinc-400',
            )}
          >
            <Icon className="size-5" aria-hidden /> <span className="sm:hidden">{short}</span>
            <span className="hidden sm:inline">{label}</span>
          </a>
        ))}
      </div>
      <div role="tabpanel">{tab === 'chain' ? <ChainFinder /> : <ProgressionChallenge />}</div>
    </div>
  );
}
