import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  define: {
    // Shown in Backup & settings so you can tell which version a device is running.
    __APP_VERSION__: JSON.stringify((process.env.VERCEL_GIT_COMMIT_SHA ?? 'dev').slice(0, 7)),
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
  build: {
    // cn2t (Simplified -> Traditional dictionary) is ~1.1 MB by design and lazy-loaded.
    chunkSizeWarningLimit: 1200,
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Fretbook: Songbook & Party Companion',
        short_name: 'Fretbook',
        description: 'A songbook for singing and playing guitar: chords, pinyin and Jyutping, capo-aware shapes and chord charts. Works offline.',
        theme_color: '#6d5ac5',
        background_color: '#090717',
        display: 'standalone',
        orientation: 'any',
        start_url: '/',
        scope: '/',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2,webmanifest}'],
        // Link-preview image is for chat apps and social sites, not needed offline.
        globIgnores: ['**/og-image.png'],
        // The Simplified -> Traditional OpenCC dictionary chunk is ~1.1 MB; make sure it is precached.
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallback: '/index.html',
        // Never answer the AI endpoint from the service worker.
        navigateFallbackDenylist: [/^\/api\//],
        cleanupOutdatedCaches: true,
        // Activate a new version straight away. The plugin only sets these itself when it injects the
        // registration; we register in src/services/appUpdate.ts, so without them updates waited until
        // every copy of the app was fully closed, which on a phone is almost never.
        skipWaiting: true,
        clientsClaim: true,
      },
    }),
  ],
});
