import { useLiveQuery } from 'dexie-react-hooks';
import { storage } from '../services/storageAdapter';

// `undefined` = still loading, `null` = not found.
export const useSongs = () => useLiveQuery(() => storage.listSongs(), []);
export const useSong = (id: string | undefined) => useLiveQuery(async () => (id ? ((await storage.getSong(id)) ?? null) : null), [id]);
export const usePlaylists = () => useLiveQuery(() => storage.listPlaylists(), []);
export const usePlaylist = (id: string | undefined) => useLiveQuery(async () => (id ? ((await storage.getPlaylist(id)) ?? null) : null), [id]);
export const useAllPrefs = () => useLiveQuery(() => storage.listPrefs(), []);
