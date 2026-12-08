import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

/** Small status strip: offline indicator + "offline ready" confirmation from the service worker. */
export function UpdateBanner() {
  const [online, setOnline] = useState(navigator.onLine);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const on = () => setOnline(navigator.onLine);
    const r = () => {
      setReady(true);
      setTimeout(() => setReady(false), 4000);
    };
    window.addEventListener('online', on);
    window.addEventListener('offline', on);
    window.addEventListener('fretbook:offline-ready', r);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', on);
      window.removeEventListener('fretbook:offline-ready', r);
    };
  }, []);
  if (online && !ready) return null;
  return (
    <div role="status" className="flex items-center justify-center gap-2 bg-zinc-900 px-3 py-1.5 text-xs text-white dark:bg-zinc-100 dark:text-zinc-900">
      {!online ? (
        <>
          <WifiOff className="size-3.5" /> Offline: everything still works
        </>
      ) : (
        'Ready to work offline'
      )}
    </div>
  );
}
