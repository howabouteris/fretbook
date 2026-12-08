import { storage } from '../services/storageAdapter';
import { buildSeedPlaylists, buildSeedSongs } from './seed';
import { loadToSimplified } from '../utils/chinese';

/** Seed sample songs once per device. Deleting them later won't bring them back. */
export async function initDatabase() {
  const seeded = await storage.getMeta<boolean>('seeded');
  if (!seeded) {
    const existing = await storage.listSongs();
    if (existing.length === 0) {
      const songs = buildSeedSongs();
      const playlists = buildSeedPlaylists(songs);
      await storage.importLibrary(
        { format: 'fretbook-backup', version: 1, exportedAt: new Date().toISOString(), songs, playlists, prefs: [] },
        'merge',
      );
    }
    await storage.setMeta('seeded', true);
  }
  // Small (~100 KB) and needed for script-insensitive search; load in the background.
  void loadToSimplified();
}

export async function restoreSampleSongs() {
  const songs = buildSeedSongs();
  const playlists = buildSeedPlaylists(songs);
  return storage.importLibrary({ format: 'fretbook-backup', version: 1, exportedAt: new Date().toISOString(), songs, playlists, prefs: [] }, 'merge');
}
