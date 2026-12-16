import { ArtistPage } from '../library/ArtistPage';
import { useEffect } from 'react';
import { useRoute } from '../../hooks/useRoute';
import { useTextSize, useTheme } from '../../hooks/useTheme';
import { Backdrop } from './Backdrop';
import { BottomNav } from './BottomNav';
import { Sidebar } from './Sidebar';
import { LibraryPage } from '../library/LibraryPage';
import { PlaylistPage } from '../library/PlaylistPage';
import { SongViewer } from '../viewer/SongViewer';
import { SongEditor } from '../editor/SongEditor';
import { NewSongPage } from '../newsong/NewSongPage';
import { GameMode } from '../game/GameMode';
import { SettingsPage } from '../settings/SettingsPage';
import { ArchivePage } from '../library/ArchivePage';
import { UpdateBanner } from './UpdateBanner';
import { BulkFillStatus } from './BulkFillStatus';
import { MedleysPage } from '../medley/MedleysPage';
import { MedleyBuilder } from '../medley/MedleyBuilder';
import { MedleyViewer } from '../medley/MedleyViewer';

export function AppShell() {
  const route = useRoute();
  useTheme();
  useTextSize();

  // Reset scroll on page change (but not when jumping within a song).
  const pageKey = route.name === 'song' ? `song:${route.id}` : route.name === 'playlist' || route.name === 'edit' || route.name === 'medley' || route.name === 'medleyEdit' ? `${route.name}:${route.id}` : route.name === 'new' ? `new:${route.step}` : route.name;
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pageKey]);

  let page;
  switch (route.name) {
    case 'library':
      page = <LibraryPage />;
      break;
    case 'playlist':
      page = <PlaylistPage id={route.id} />;
      break;
    case 'song':
      page = <SongViewer key={route.id} id={route.id} section={route.section} line={route.line} playlist={route.playlist} />;
      break;
    case 'edit':
      page = <SongEditor key={route.id} id={route.id} />;
      break;
    case 'new':
      page = <NewSongPage step={route.step} />;
      break;
    case 'game':
      page = <GameMode tab={route.tab} />;
      break;
    case 'settings':
      page = <SettingsPage />;
      break;
    case 'archive':
      page = <ArchivePage />;
      break;
    case 'artist':
      page = <ArtistPage key={route.artist} artist={route.artist} />;
      break;
    case 'medleys':
      page = <MedleysPage />;
      break;
    case 'medley':
      page = <MedleyViewer key={route.id} id={route.id} />;
      break;
    case 'medleyEdit':
      page = <MedleyBuilder key={route.id} id={route.id} />;
      break;
  }

  return (
    <div className="flex min-h-svh">
      <Backdrop />
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-white focus:p-2">
        Skip to content
      </a>
      <Sidebar route={route} />
      <main id="main" className="pt-safe min-w-0 flex-1">
        <UpdateBanner />
        <BulkFillStatus />
        {page}
      </main>
      <BottomNav route={route} />
    </div>
  );
}
