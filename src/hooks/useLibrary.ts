import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { buildAliasIndex } from '../utils/artists';
import { storage } from '../services/storageAdapter';

// `undefined` = still loading, `null` = not found.
const active = <T extends { archivedAt?: number }>(items: T[]) => items.filter((x) => !x.archivedAt);

/** Songs in use (archived ones hidden). Use `useAllSongs` where archived songs must still appear. */
export const useSongs = () => useLiveQuery(async () => active(await storage.listSongs()), []);
export const useAllSongs = () => useLiveQuery(() => storage.listSongs(), []);
export const useSong = (id: string | undefined) => useLiveQuery(async () => (id ? ((await storage.getSong(id)) ?? null) : null), [id]);
/** Playlists in use (archived ones hidden). */
export const usePlaylists = () => useLiveQuery(async () => active(await storage.listPlaylists()), []);
export const useAllPlaylists = () => useLiveQuery(() => storage.listPlaylists(), []);
export const usePlaylist = (id: string | undefined) => useLiveQuery(async () => (id ? ((await storage.getPlaylist(id)) ?? null) : null), [id]);
export const useAllPrefs = () => useLiveQuery(() => storage.listPrefs(), []);
export const useMedleys = () => useLiveQuery(() => storage.listMedleys(), []);
export const useMedley = (id: string | undefined) => useLiveQuery(async () => (id ? ((await storage.getMedley(id)) ?? null) : null), [id]);
export const useArtistAliases = () => useLiveQuery(() => storage.listArtistAliases(), []);
/** Lookup of linked artist spellings. Empty while loading. */
export function useAliasIndex() {
  const groups = useArtistAliases();
  return useMemo(() => buildAliasIndex(groups), [groups]);
}
export const usePractice = () => useLiveQuery(() => storage.listPractice(), []);
