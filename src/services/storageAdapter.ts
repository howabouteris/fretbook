/**
 * Storage abstraction. The UI talks to `storage` (a StorageAdapter), never to
 * Dexie directly, so a cloud-backed adapter (e.g. Supabase) can be added later
 * by implementing this interface and wrapping it around the local one.
 *
 * Reactivity: the Dexie adapter's reads are tracked by `useLiveQuery`. A remote
 * adapter should keep writing through to IndexedDB (local-first) and sync in
 * the background, so the UI keeps working offline.
 */
import { mergeAliasGroups } from '../utils/artists';
import { db } from '../db/db';
import { applyProgress } from '../utils/progress';
import type {
  SongProgress,
  EntryIndexRow,
  ImportMode,
  ImportReport,
  LibraryBackup,
  Medley,
  ArtistAlias,
  PracticeDay,
  Playlist,
  Song,
  SongPrefs,
} from '../types/song';
import { uid } from '../utils/text';
import { validateBackup } from './backupValidation';

export interface StorageAdapter {
  listSongs(): Promise<Song[]>;
  getSong(id: string): Promise<Song | undefined>;
  saveSong(song: Song): Promise<Song>;
  saveSongs(songs: Song[]): Promise<void>;
  deleteSong(id: string): Promise<void>;
  /** Archive or restore songs. Bumps updatedAt so a merge import carries the change across devices. */
  setSongsArchived(ids: string[], archived: boolean): Promise<void>;
  setPlaylistArchived(id: string, archived: boolean): Promise<void>;
  /** Update your progress (heard / guitar / vocals) on songs. An undefined value clears that part. */
  setSongsProgress(ids: string[], patch: Partial<SongProgress>): Promise<void>;

  listPlaylists(): Promise<Playlist[]>;
  getPlaylist(id: string): Promise<Playlist | undefined>;
  createPlaylist(name: string, description?: string): Promise<Playlist>;
  updatePlaylist(id: string, patch: Partial<Pick<Playlist, 'name' | 'description'>>): Promise<void>;
  deletePlaylist(id: string): Promise<void>;
  addToPlaylist(playlistId: string, songIds: string[]): Promise<void>;
  removeFromPlaylist(playlistId: string, songId: string): Promise<void>;
  reorderPlaylist(playlistId: string, orderedSongIds: string[]): Promise<void>;

  listMedleys(): Promise<Medley[]>;
  getMedley(id: string): Promise<Medley | undefined>;
  createMedley(name: string, init?: Partial<Pick<Medley, 'key' | 'capo' | 'progression' | 'parts'>>): Promise<Medley>;
  updateMedley(id: string, patch: Partial<Omit<Medley, 'id' | 'createdAt' | 'updatedAt'>>): Promise<void>;
  deleteMedley(id: string): Promise<void>;
  listArtistAliases(): Promise<ArtistAlias[]>;
  saveArtistAliases(put: ArtistAlias[], remove: string[]): Promise<void>;
  listPractice(): Promise<PracticeDay[]>;
  addPractice(date: string, seconds: number, songIds: string[]): Promise<void>;

  getPrefs(songId: string): Promise<SongPrefs | undefined>;
  savePrefs(prefs: Omit<SongPrefs, 'updatedAt'>): Promise<void>;
  listPrefs(): Promise<SongPrefs[]>;

  queryEntryIndex(letter?: string, language?: string): Promise<EntryIndexRow[]>;

  exportLibrary(): Promise<LibraryBackup>;
  importLibrary(data: unknown, mode: ImportMode): Promise<ImportReport>;

  getMeta<T>(key: string): Promise<T | undefined>;
  setMeta<T>(key: string, value: T): Promise<void>;
}

function indexRows(song: Song) {
  return song.entryPoints.map((e) => ({ ...e, key: `${song.id}|${e.id}`, songId: song.id, language: song.language }));
}

export class DexieStorageAdapter implements StorageAdapter {
  listSongs() {
    return db.songs.orderBy('title').toArray();
  }
  getSong(id: string) {
    return db.songs.get(id);
  }

  async saveSong(song: Song) {
    const saved: Song = { ...song, updatedAt: Date.now() };
    await db.transaction('rw', db.songs, db.entryIndex, async () => {
      await db.songs.put(saved);
      await db.entryIndex.where('songId').equals(saved.id).delete();
      await db.entryIndex.bulkPut(indexRows(saved));
    });
    return saved;
  }

  async saveSongs(songs: Song[]) {
    const now = Date.now();
    await db.transaction('rw', db.songs, db.entryIndex, async () => {
      for (const s of songs) {
        const saved = { ...s, updatedAt: now };
        await db.songs.put(saved);
        await db.entryIndex.where('songId').equals(s.id).delete();
        await db.entryIndex.bulkPut(indexRows(saved));
      }
    });
  }

  async deleteSong(id: string) {
    await db.transaction('rw', [db.songs, db.entryIndex, db.playlists, db.prefs, db.medleys], async () => {
      await db.songs.delete(id);
      const medleys = await db.medleys.filter((m) => m.parts.some((p) => p.songId === id)).toArray();
      for (const m of medleys) await db.medleys.put({ ...m, parts: m.parts.filter((p) => p.songId !== id), updatedAt: Date.now() });
      await db.entryIndex.where('songId').equals(id).delete();
      await db.prefs.delete(id);
      const lists = await db.playlists.filter((p) => p.songIds.includes(id)).toArray();
      for (const p of lists) await db.playlists.put({ ...p, songIds: p.songIds.filter((s) => s !== id), updatedAt: Date.now() });
    });
  }

  async setSongsArchived(ids: string[], archived: boolean) {
    const now = Date.now();
    await db.transaction('rw', db.songs, async () => {
      for (const id of ids) {
        const s = await db.songs.get(id);
        if (!s) continue;
        const { archivedAt: _drop, ...rest } = s;
        await db.songs.put(archived ? { ...rest, archivedAt: now, updatedAt: now } : { ...rest, updatedAt: now });
      }
    });
  }

  async setSongsProgress(ids: string[], patch: Partial<SongProgress>) {
    const now = Date.now();
    await db.transaction('rw', db.songs, async () => {
      for (const id of ids) {
        const s = await db.songs.get(id);
        if (!s) continue;
        const { progress: _old, ...rest } = s;
        const progress = applyProgress(s.progress, patch);
        await db.songs.put(progress ? { ...rest, progress, updatedAt: now } : { ...rest, updatedAt: now });
      }
    });
  }

  async setPlaylistArchived(id: string, archived: boolean) {
    const p = await db.playlists.get(id);
    if (!p) return;
    const now = Date.now();
    const { archivedAt: _drop, ...rest } = p;
    await db.playlists.put(archived ? { ...rest, archivedAt: now, updatedAt: now } : { ...rest, updatedAt: now });
  }

  listPlaylists() {
    return db.playlists.orderBy('name').toArray();
  }
  getPlaylist(id: string) {
    return db.playlists.get(id);
  }

  async createPlaylist(name: string, description?: string) {
    const now = Date.now();
    const p: Playlist = { id: uid('p_'), name: name.trim() || 'Untitled setlist', description, songIds: [], createdAt: now, updatedAt: now };
    await db.playlists.add(p);
    return p;
  }

  async updatePlaylist(id: string, patch: Partial<Pick<Playlist, 'name' | 'description'>>) {
    await db.playlists.update(id, { ...patch, updatedAt: Date.now() });
  }

  async deletePlaylist(id: string) {
    await db.transaction('rw', db.playlists, db.songs, async () => {
      await db.playlists.delete(id);
      await db.songs.where('playlistIds').equals(id).modify((s) => {
        s.playlistIds = s.playlistIds.filter((p) => p !== id);
      });
    });
  }

  async addToPlaylist(playlistId: string, songIds: string[]) {
    await db.transaction('rw', db.playlists, db.songs, async () => {
      const p = await db.playlists.get(playlistId);
      if (!p) return;
      const merged = [...p.songIds, ...songIds.filter((s) => !p.songIds.includes(s))];
      await db.playlists.put({ ...p, songIds: merged, updatedAt: Date.now() });
      await db.songs.where('id').anyOf(songIds).modify((s) => {
        if (!s.playlistIds.includes(playlistId)) s.playlistIds = [...s.playlistIds, playlistId];
      });
    });
  }

  async removeFromPlaylist(playlistId: string, songId: string) {
    await db.transaction('rw', db.playlists, db.songs, async () => {
      const p = await db.playlists.get(playlistId);
      if (p) await db.playlists.put({ ...p, songIds: p.songIds.filter((s) => s !== songId), updatedAt: Date.now() });
      await db.songs.update(songId, (s) => {
        s.playlistIds = s.playlistIds.filter((x) => x !== playlistId);
      });
    });
  }

  async reorderPlaylist(playlistId: string, orderedSongIds: string[]) {
    await db.playlists.update(playlistId, { songIds: orderedSongIds, updatedAt: Date.now() });
  }

  listMedleys() {
    return db.medleys.orderBy('name').toArray();
  }
  getMedley(id: string) {
    return db.medleys.get(id);
  }
  async createMedley(name: string, init: Partial<Pick<Medley, 'key' | 'capo' | 'progression' | 'parts'>> = {}) {
    const now = Date.now();
    const m: Medley = { id: uid('m_'), name: name.trim() || 'Untitled medley', key: init.key ?? 'C', capo: init.capo ?? 0, progression: init.progression, parts: init.parts ?? [], createdAt: now, updatedAt: now };
    await db.medleys.add(m);
    return m;
  }
  async updateMedley(id: string, patch: Partial<Omit<Medley, 'id' | 'createdAt' | 'updatedAt'>>) {
    await db.medleys.update(id, { ...patch, updatedAt: Date.now() });
  }
  async deleteMedley(id: string) {
    await db.medleys.delete(id);
  }
  listPractice() {
    return db.practice.toArray();
  }
  async addPractice(date: string, seconds: number, songIds: string[]) {
    if (seconds <= 0) return;
    await db.transaction('rw', db.practice, async () => {
      const day = await db.practice.get(date);
      await db.practice.put({
        date,
        seconds: Math.min(86_400, (day?.seconds ?? 0) + seconds),
        songIds: [...new Set([...(day?.songIds ?? []), ...songIds])],
        updatedAt: Date.now(),
      });
    });
  }
  listArtistAliases() {
    return db.artistAliases.toArray();
  }
  async saveArtistAliases(put: ArtistAlias[], remove: string[]) {
    await db.transaction('rw', db.artistAliases, async () => {
      if (remove.length) await db.artistAliases.bulkDelete(remove);
      if (put.length) await db.artistAliases.bulkPut(put);
    });
  }

  getPrefs(songId: string) {
    return db.prefs.get(songId);
  }
  async savePrefs(prefs: Omit<SongPrefs, 'updatedAt'>) {
    await db.prefs.put({ ...prefs, updatedAt: Date.now() });
  }
  listPrefs() {
    return db.prefs.toArray();
  }

  async queryEntryIndex(letter?: string, language?: string): Promise<EntryIndexRow[]> {
    let rows;
    if (letter && language) rows = await db.entryIndex.where('[initialLetter+language]').equals([letter, language]).toArray();
    else if (letter) rows = await db.entryIndex.where('initialLetter').equals(letter).toArray();
    else if (language) rows = await db.entryIndex.where('language').equals(language).toArray();
    else rows = await db.entryIndex.toArray();
    return rows.map(({ key: _key, ...r }) => r);
  }

  async exportLibrary(): Promise<LibraryBackup> {
    const [songs, playlists, prefs, medleys, artistAliases] = await Promise.all([db.songs.toArray(), db.playlists.toArray(), db.prefs.toArray(), db.medleys.toArray(), db.artistAliases.toArray()]);
    const practice = await db.practice.toArray();
    return { format: 'fretbook-backup', version: 1, exportedAt: new Date().toISOString(), songs, playlists, prefs, medleys, artistAliases, practice };
  }

  async importLibrary(data: unknown, mode: ImportMode): Promise<ImportReport> {
    const { backup, warnings } = validateBackup(data);
    const report: ImportReport = { mode, songsAdded: 0, songsUpdated: 0, songsSkipped: 0, playlistsAdded: 0, playlistsUpdated: 0, warnings };

    await db.transaction('rw', [db.songs, db.playlists, db.prefs, db.entryIndex, db.medleys, db.artistAliases, db.practice], async () => {
      if (mode === 'overwrite') {
        await Promise.all([db.songs.clear(), db.playlists.clear(), db.prefs.clear(), db.entryIndex.clear(), db.medleys.clear(), db.artistAliases.clear(), db.practice.clear()]);
      }
      for (const song of backup.songs) {
        const existing = mode === 'merge' ? await db.songs.get(song.id) : undefined;
        if (existing && existing.updatedAt >= song.updatedAt) {
          report.songsSkipped++;
          continue;
        }
        if (existing) report.songsUpdated++;
        else report.songsAdded++;
        await db.songs.put(song);
        await db.entryIndex.where('songId').equals(song.id).delete();
        await db.entryIndex.bulkPut(indexRows(song));
      }
      for (const pl of backup.playlists) {
        const existing = mode === 'merge' ? await db.playlists.get(pl.id) : undefined;
        if (existing && existing.updatedAt >= pl.updatedAt) continue;
        if (existing) report.playlistsUpdated++;
        else report.playlistsAdded++;
        await db.playlists.put(pl);
      }
      for (const m of backup.medleys ?? []) {
        const existing = mode === 'merge' ? await db.medleys.get(m.id) : undefined;
        if (existing && existing.updatedAt >= m.updatedAt) continue;
        if (!existing) report.medleysAdded = (report.medleysAdded ?? 0) + 1;
        await db.medleys.put(m);
      }
      if (backup.artistAliases?.length) {
        // Merge by spelling, so the same link made on two devices doesn't end up twice.
        const merged = mergeAliasGroups(await db.artistAliases.toArray(), backup.artistAliases);
        await db.artistAliases.clear();
        await db.artistAliases.bulkPut(merged);
      }
      for (const day of backup.practice ?? []) {
        // The same day practised on two devices: keep the longer time, and every song from both.
        const have = await db.practice.get(day.date);
        await db.practice.put(
          have
            ? { date: day.date, seconds: Math.max(have.seconds, day.seconds), songIds: [...new Set([...have.songIds, ...day.songIds])], updatedAt: Math.max(have.updatedAt, day.updatedAt) }
            : day,
        );
      }
      for (const pr of backup.prefs) {
        const existing = mode === 'merge' ? await db.prefs.get(pr.songId) : undefined;
        if (!existing || existing.updatedAt < pr.updatedAt) await db.prefs.put(pr);
      }
      // Rebuild denormalised song.playlistIds from playlist membership so the two never disagree.
      const allLists = await db.playlists.toArray();
      await db.songs.toCollection().modify((s) => {
        s.playlistIds = allLists.filter((p) => p.songIds.includes(s.id)).map((p) => p.id);
      });
    });
    return report;
  }

  async getMeta<T>(key: string) {
    return (await db.meta.get(key))?.value as T | undefined;
  }
  async setMeta<T>(key: string, value: T) {
    await db.meta.put({ key, value });
  }
}

export const storage: StorageAdapter = new DexieStorageAdapter();
