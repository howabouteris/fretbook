import Dexie, { type EntityTable } from 'dexie';
import type { ArtistAlias, PracticeDay, EntryIndexRow, Medley, Playlist, Song, SongPrefs } from '../types/song';

export interface MetaRow {
  key: string;
  value: unknown;
}

export class FretbookDB extends Dexie {
  songs!: EntityTable<Song, 'id'>;
  playlists!: EntityTable<Playlist, 'id'>;
  prefs!: EntityTable<SongPrefs, 'songId'>;
  /** Flattened Game Mode index, rebuilt from `song.entryPoints` on every save. */
  entryIndex!: EntityTable<EntryIndexRow & { key: string }, 'key'>;
  meta!: EntityTable<MetaRow, 'key'>;
  medleys!: EntityTable<Medley, 'id'>;
  artistAliases!: EntityTable<ArtistAlias, 'id'>;
  practice!: EntityTable<PracticeDay, 'date'>;

  constructor() {
    super('fretbook');
    this.version(1).stores({
      songs: 'id, title, artist, language, *tags, *playlistIds, *progressions, updatedAt',
      playlists: 'id, name, updatedAt',
      prefs: 'songId',
      entryIndex: 'key, songId, initialLetter, language, [initialLetter+language]',
      meta: 'key',
    });
    this.version(2).stores({ medleys: 'id, name, updatedAt' });
    this.version(3).stores({ artistAliases: 'id, updatedAt' });
    this.version(4).stores({ practice: 'date' });
  }
}

export const db = new FretbookDB();
