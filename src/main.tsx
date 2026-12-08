import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import { initDatabase } from './db/init';
import './index.css';

registerSW({
  immediate: true,
  onOfflineReady() {
    window.dispatchEvent(new Event('fretbook:offline-ready'));
  },
});

// Ask the browser not to evict the songbook under storage pressure (best effort).
void navigator.storage?.persist?.().catch(() => undefined);

const root = createRoot(document.getElementById('root')!);
initDatabase()
  .catch((e) => console.error('Database init failed', e))
  .finally(() =>
    root.render(
      <StrictMode>
        <App />
      </StrictMode>,
    ),
  );
