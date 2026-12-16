import { useEffect, useState } from 'react';

export type NewSongStep = 'choose' | 'ai' | 'import' | 'list';

export type Route =
  | { name: 'library' }
  | { name: 'playlist'; id: string }
  | { name: 'song'; id: string; section?: string; line?: number; playlist?: string }
  | { name: 'edit'; id: string }
  | { name: 'new'; step: NewSongStep }
  | { name: 'game'; tab: 'chain' | 'progression' }
  | { name: 'settings' }
  | { name: 'archive' }
  | { name: 'artist'; artist: string }
  | { name: 'medleys' }
  | { name: 'medley'; id: string }
  | { name: 'medleyEdit'; id: string };

export function parseHash(hash: string): Route {
  const [path = '', query = ''] = hash.replace(/^#/, '').split('?');
  const q = new URLSearchParams(query);
  const parts = path.split('/').filter(Boolean).map(decodeURIComponent);
  switch (parts[0]) {
    case 'playlist':
      return parts[1] ? { name: 'playlist', id: parts[1] } : { name: 'library' };
    case 'song':
      return parts[1]
        ? {
            name: 'song',
            id: parts[1],
            section: q.get('section') ?? undefined,
            line: q.has('line') ? Number(q.get('line')) : undefined,
            playlist: q.get('playlist') ?? undefined,
          }
        : { name: 'library' };
    case 'edit':
      return parts[1] ? { name: 'edit', id: parts[1] } : { name: 'new', step: 'choose' };
    case 'new':
      return { name: 'new', step: parts[1] === 'ai' || parts[1] === 'import' || parts[1] === 'list' ? parts[1] : 'choose' };
    case 'game':
      return { name: 'game', tab: parts[1] === 'progression' ? 'progression' : 'chain' };
    case 'settings':
      return { name: 'settings' };
    case 'archive':
      return { name: 'archive' };
    case 'artist':
      return parts[1] ? { name: 'artist', artist: parts[1] } : { name: 'library' };
    case 'medleys':
      return { name: 'medleys' };
    case 'medley':
      if (!parts[1]) return { name: 'medleys' };
      return parts[2] === 'edit' ? { name: 'medleyEdit', id: parts[1] } : { name: 'medley', id: parts[1] };
    default:
      return { name: 'library' };
  }
}

export function href(route: Route): string {
  switch (route.name) {
    case 'library':
      return '#/';
    case 'playlist':
      return `#/playlist/${encodeURIComponent(route.id)}`;
    case 'song': {
      const q = new URLSearchParams();
      if (route.section) q.set('section', route.section);
      if (route.line !== undefined) q.set('line', String(route.line));
      if (route.playlist) q.set('playlist', route.playlist);
      const qs = q.toString();
      return `#/song/${encodeURIComponent(route.id)}${qs ? '?' + qs : ''}`;
    }
    case 'edit':
      return `#/edit/${encodeURIComponent(route.id)}`;
    case 'new':
      return route.step === 'choose' ? '#/new' : `#/new/${route.step}`;
    case 'game':
      return `#/game/${route.tab}`;
    case 'settings':
      return '#/settings';
    case 'archive':
      return '#/archive';
    case 'artist':
      return `#/artist/${encodeURIComponent(route.artist)}`;
    case 'medleys':
      return '#/medleys';
    case 'medley':
      return `#/medley/${encodeURIComponent(route.id)}`;
    case 'medleyEdit':
      return `#/medley/${encodeURIComponent(route.id)}/edit`;
  }
}

// The in-app page before the current one, so "Save" can return there.
let previousHash: string | null = null;
if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', (e) => {
    if (e.oldURL) previousHash = new URL(e.oldURL).hash || '#/';
  });
}

/**
 * Leave the current page for the one the user came from (history back), or
 * `fallback` when the app was opened straight onto this page. Editor and
 * add-song pages are never returned to.
 */
export function goBack(fallback: Route) {
  const prev = previousHash ? parseHash(previousHash) : null;
  if (prev && prev.name !== 'edit' && prev.name !== 'new' && prev.name !== 'medleyEdit' && history.length > 1) history.back();
  else navigate(fallback, true);
}

export function navigate(route: Route, replace = false) {
  const h = href(route);
  if (replace) history.replaceState(null, '', h);
  else location.hash = h;
  if (replace) window.dispatchEvent(new HashChangeEvent('hashchange'));
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseHash(location.hash));
  useEffect(() => {
    const on = () => setRoute(parseHash(location.hash));
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}
