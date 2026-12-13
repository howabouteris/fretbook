import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { initDatabase } from './db/init';
import { configureAssistant } from './services/llmTransport';
import { startAppUpdates } from './services/appUpdate';
import './index.css';

startAppUpdates();

// Ask the browser not to evict the songbook under storage pressure (best effort).
void navigator.storage?.persist?.().catch(() => undefined);

// Use the server-backed AI assistant if this device has an AI passcode saved.
configureAssistant();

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
