import { registerSW } from 'virtual:pwa-register';

declare const __APP_VERSION__: string;
declare const __BUILD_TIME__: string;

/** Short commit id of this build ("dev" locally) and when it was built. */
export const APP_VERSION = __APP_VERSION__;
export const BUILD_TIME = new Date(__BUILD_TIME__);

let registration: ServiceWorkerRegistration | undefined;

/**
 * Register the service worker. An installed app on a phone usually resumes
 * from the background rather than reloading, and the browser only looks for a
 * new version on a full load. So we also look whenever the app comes back to
 * the foreground or back online. Not on a timer: with autoUpdate a new version
 * reloads the page, and that must not happen in the middle of a song.
 */
export function startAppUpdates() {
  registerSW({
    immediate: true,
    onOfflineReady() {
      window.dispatchEvent(new Event('fretbook:offline-ready'));
    },
    onRegisteredSW(_url, reg) {
      registration = reg;
      const check = () => {
        if (document.visibilityState === 'visible' && navigator.onLine) void reg?.update().catch(() => undefined);
      };
      document.addEventListener('visibilitychange', check);
      window.addEventListener('online', check);
    },
  });
}

/** Look for a new version now. If there is one the page reloads into it; otherwise reload anyway. */
export async function getLatestVersion() {
  try {
    await registration?.update();
    const incoming = registration?.installing ?? registration?.waiting;
    if (incoming) return; // autoUpdate activates it and reloads the page.
  } catch {
    /* offline or no service worker: a plain reload is the best we can do */
  }
  location.reload();
}
