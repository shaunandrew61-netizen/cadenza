import { registerSW } from 'virtual:pwa-register';

export const APP_VERSION = '2.3.7';
const VERSION_STORAGE_KEY = 'sonara_app_version';
const RELOAD_GUARD_KEY = 'sonara_sw_reloaded_at';

const PRESERVED_CACHE_PREFIXES = [
  'sonara-v2',
  'google-fonts-cache',
  'gstatic-fonts-cache',
];

function shouldKeepCache(cacheName: string): boolean {
  return PRESERVED_CACHE_PREFIXES.some((prefix) => cacheName.startsWith(prefix));
}

export async function purgeLegacyAppCaches(forceAllAppCaches = false): Promise<number> {
  if (typeof caches === 'undefined') return 0;
  try {
    const keys = await caches.keys();
    const targets = keys.filter((key) => {
      if (forceAllAppCaches) {
        if (key.startsWith('google-fonts-cache') || key.startsWith('gstatic-fonts-cache')) {
          return false;
        }
        return true;
      }
      if (key.includes('precache') && !key.startsWith('sonara-v2')) return true;
      return !shouldKeepCache(key);
    });
    await Promise.all(targets.map((key) => caches.delete(key)));
    return targets.length;
  } catch {
    return 0;
  }
}

export async function runAppUpdateMigration(): Promise<void> {
  try {
    const prevVersion = window.localStorage.getItem(VERSION_STORAGE_KEY);
    if (prevVersion !== APP_VERSION) {
      await purgeLegacyAppCaches(true);
      window.localStorage.setItem(VERSION_STORAGE_KEY, APP_VERSION);
    }
  } catch {
    // Ignore storage/cache restrictions
  }
}

function reloadOnceForUpdate(): void {
  try {
    const now = Date.now();
    const lastReload = Number(window.sessionStorage.getItem(RELOAD_GUARD_KEY) || '0');
    if (now - lastReload < 8000) return;
    window.sessionStorage.setItem(RELOAD_GUARD_KEY, String(now));
  } catch {
    // Ignore sessionStorage errors
  }
  window.location.reload();
}

function promoteWaitingWorker(registration: ServiceWorkerRegistration): boolean {
  if (registration.waiting) {
    registration.waiting.postMessage({ type: 'SKIP_WAITING' });
    return true;
  }
  return false;
}

function attachRegistrationLifecycle(registration: ServiceWorkerRegistration): void {
  promoteWaitingWorker(registration);

  registration.addEventListener('updatefound', () => {
    const installing = registration.installing;
    if (!installing) return;
    installing.addEventListener('statechange', () => {
      if (installing.state === 'installed' && navigator.serviceWorker.controller) {
        promoteWaitingWorker(registration);
      }
    });
  });
}

let updateCheckInFlight: Promise<'updating' | 'up-to-date' | 'unsupported'> | null = null;
let lastServerVersionCheckAt = 0;

async function checkServerVersionMismatch(force = false): Promise<boolean> {
  if (typeof fetch === 'undefined') return false;
  const now = Date.now();
  if (!force && now - lastServerVersionCheckAt < 15_000) {
    return false;
  }
  lastServerVersionCheckAt = now;

  try {
    const res = await fetch(`/api/app/version?t=${now}`, {
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache' },
    });
    if (!res.ok) return false;
    const payload = (await res.json()) as { version?: string };
    return Boolean(payload?.version && payload.version !== APP_VERSION);
  } catch {
    return false;
  }
}

async function applyFullClientUpdate(): Promise<void> {
  await purgeLegacyAppCaches(true);
  try {
    window.localStorage.removeItem(VERSION_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(
        registrations.map(async (reg) => {
          promoteWaitingWorker(reg);
          await reg.update().catch(() => {});
          promoteWaitingWorker(reg);
        })
      );
    } catch {
      // Ignore registration errors
    }
  }
  reloadOnceForUpdate();
}

export function initAutoAppUpdater(): void {
  void runAppUpdateMigration();

  const runServerVersionSync = async () => {
    const mismatch = await checkServerVersionMismatch(false);
    if (mismatch) {
      await applyFullClientUpdate();
    }
  };

  void runServerVersionSync();

  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return;
  }

  const hadController = Boolean(navigator.serviceWorker.controller);
  let controllerReloaded = false;

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || controllerReloaded) return;
    controllerReloaded = true;
    reloadOnceForUpdate();
  });

  navigator.serviceWorker
    .getRegistrations()
    .then((registrations) => {
      registrations.forEach((reg) => {
        attachRegistrationLifecycle(reg);
        reg.update().catch(() => {});
      });
    })
    .catch(() => {});

  registerSW({
    immediate: true,
    onNeedRefresh() {
      navigator.serviceWorker
        .getRegistration()
        .then((reg) => {
          if (reg && !promoteWaitingWorker(reg)) {
            reloadOnceForUpdate();
          }
        })
        .catch(() => {});
    },
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      attachRegistrationLifecycle(registration);

      const triggerUpdateCheck = () => {
        void runServerVersionSync();
        registration.update().catch(() => {});
        promoteWaitingWorker(registration);
      };

      triggerUpdateCheck();
      window.addEventListener('online', triggerUpdateCheck);
      window.addEventListener('focus', triggerUpdateCheck);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          triggerUpdateCheck();
        }
      });
      window.setInterval(triggerUpdateCheck, 3 * 60 * 1000);
    },
  });
}

export async function checkForAppUpdate(): Promise<'updating' | 'up-to-date' | 'unsupported'> {
  if (updateCheckInFlight) return updateCheckInFlight;

  updateCheckInFlight = (async () => {
    try {
      const hasNewServerVersion = await checkServerVersionMismatch(true);
      if (hasNewServerVersion) {
        await applyFullClientUpdate();
        return 'updating';
      }

      if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
        return 'unsupported';
      }

      await purgeLegacyAppCaches(false);
      const registrations = await navigator.serviceWorker.getRegistrations();
      if (registrations.length === 0) {
        return 'up-to-date';
      }

      let foundPending = false;
      for (const reg of registrations) {
        if (promoteWaitingWorker(reg)) {
          foundPending = true;
        }
        await reg.update().catch(() => {});
        if (promoteWaitingWorker(reg) || Boolean(reg.installing)) {
          foundPending = true;
        }
      }

      return foundPending ? 'updating' : 'up-to-date';
    } catch {
      return 'up-to-date';
    } finally {
      updateCheckInFlight = null;
    }
  })();

  return updateCheckInFlight;
}
