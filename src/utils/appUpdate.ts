import { registerSW } from 'virtual:pwa-register';
import {
  APP_VERSION,
  LEGACY_VERSION_STORAGE_KEYS,
  RELOAD_GUARD_KEY,
  UPGRADED_FROM_KEY,
  VERSION_STORAGE_KEY,
  compareSemver,
  isCanonicalSwScriptUrl,
  isLegacyOrStaleCacheName,
  isLegacySwScriptUrl,
  resolveMigrationSourceVersion,
  shouldAutoReloadForUpdate,
} from './appUpdatePolicy';

export { APP_VERSION };

export type AppUpdateStatus = 'idle' | 'checking' | 'update-available' | 'updating' | 'up-to-date';

export interface AppUpdateSnapshot {
  currentVersion: string;
  availableVersion: string | null;
  status: AppUpdateStatus;
  dismissed: boolean;
  upgradedFromVersion: string | null;
  lastCheckedAt: number | null;
}

let updateSnapshot: AppUpdateSnapshot = {
  currentVersion: APP_VERSION,
  availableVersion: null,
  status: 'idle',
  dismissed: false,
  upgradedFromVersion: null,
  lastCheckedAt: null,
};

const listeners = new Set<() => void>();
let playbackActive = false;
let updaterInitialized = false;
let lifecycleListenersAttached = false;
const attachedRegistrations = new WeakSet<ServiceWorkerRegistration>();
let updateCheckInFlight: Promise<'updating' | 'up-to-date' | 'unsupported'> | null = null;
let lastServerVersionCheckAt = 0;

function emitSnapshot(patch: Partial<AppUpdateSnapshot>): void {
  updateSnapshot = { ...updateSnapshot, ...patch };
  listeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // Ignore subscriber errors
    }
  });
}

export function getAppUpdateSnapshot(): AppUpdateSnapshot {
  return updateSnapshot;
}

export function subscribeAppUpdate(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function isEmbeddedPreview(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function setAppUpdatePlaybackActive(isPlaying: boolean): void {
  playbackActive = Boolean(isPlaying);
}

export function dismissAppUpdateBanner(): void {
  emitSnapshot({ dismissed: true });
}

export function consumeUpgradedFromVersion(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const value = window.sessionStorage.getItem(UPGRADED_FROM_KEY);
    if (value) {
      window.sessionStorage.removeItem(UPGRADED_FROM_KEY);
      emitSnapshot({ upgradedFromVersion: value });
      return value;
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

export async function purgeLegacyAppCaches(forceAllAppCaches = false): Promise<number> {
  if (typeof caches === 'undefined') return 0;
  try {
    const keys = await caches.keys();
    const targets = keys.filter((key) => isLegacyOrStaleCacheName(key, forceAllAppCaches));
    await Promise.all(targets.map((key) => caches.delete(key)));
    return targets.length;
  } catch {
    return 0;
  }
}

export async function runAppUpdateMigration(): Promise<string | null> {
  if (typeof window === 'undefined') return null;
  try {
    const currentStorageVersion = window.localStorage.getItem(VERSION_STORAGE_KEY);
    const legacyCadenzaVersion = window.localStorage.getItem(LEGACY_VERSION_STORAGE_KEYS[0]);
    const legacySonaraVersion = window.localStorage.getItem(LEGACY_VERSION_STORAGE_KEYS[1]);

    if (currentStorageVersion === APP_VERSION) {
      for (const legacyKey of LEGACY_VERSION_STORAGE_KEYS) {
        window.localStorage.removeItem(legacyKey);
      }
      await purgeLegacyAppCaches(false);
      return null;
    }

    let hadLegacyCaches = false;
    if (typeof caches !== 'undefined') {
      try {
        const keys = await caches.keys();
        hadLegacyCaches = keys.some((key) => isLegacyOrStaleCacheName(key, false));
      } catch {
        hadLegacyCaches = false;
      }
    }

    const upgradedFrom = resolveMigrationSourceVersion({
      currentStorageVersion,
      legacyCadenzaVersion,
      legacySonaraVersion,
      hadLegacyCaches,
    });

    await purgeLegacyAppCaches(true);
    window.localStorage.setItem(VERSION_STORAGE_KEY, APP_VERSION);
    for (const legacyKey of LEGACY_VERSION_STORAGE_KEYS) {
      window.localStorage.removeItem(legacyKey);
    }

    if (upgradedFrom) {
      try {
        window.sessionStorage.setItem(UPGRADED_FROM_KEY, upgradedFrom);
      } catch {
        // Ignore sessionStorage restrictions
      }
      emitSnapshot({ upgradedFromVersion: upgradedFrom });
    }
    return upgradedFrom;
  } catch {
    return null;
  }
}

function reloadOnceForUpdate(userInitiated = false): boolean {
  if (
    !shouldAutoReloadForUpdate({
      isPlaying: playbackActive,
      embeddedPreview: isEmbeddedPreview(),
      userInitiated,
    })
  ) {
    return false;
  }

  try {
    const now = Date.now();
    const lastReload = Number(window.sessionStorage.getItem(RELOAD_GUARD_KEY) || '0');
    if (now - lastReload < 8000) return false;
    window.sessionStorage.setItem(RELOAD_GUARD_KEY, String(now));
  } catch {
    // Ignore sessionStorage errors
  }

  window.location.reload();
  return true;
}

function stageSafeUpdateBanner(targetVersion: string | null = null): void {
  emitSnapshot({
    status: 'update-available',
    availableVersion: targetVersion || APP_VERSION,
    dismissed: false,
  });
}

function promoteWaitingWorker(registration: ServiceWorkerRegistration): boolean {
  if (registration.waiting) {
    try {
      registration.waiting.postMessage({ type: 'SKIP_WAITING' });
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

export async function reconcileLegacyServiceWorkers(): Promise<void> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  try {
    const registrations = await navigator.serviceWorker.getRegistrations();
    if (registrations.length === 0) return;

    const canonicalActive = registrations.some((reg) => {
      const url = reg.active?.scriptURL || reg.waiting?.scriptURL || reg.installing?.scriptURL || '';
      return isCanonicalSwScriptUrl(url) && Boolean(reg.active);
    });

    await Promise.all(
      registrations.map(async (reg) => {
        const scriptUrl =
          reg.active?.scriptURL || reg.waiting?.scriptURL || reg.installing?.scriptURL || '';
        if (canonicalActive && isLegacySwScriptUrl(scriptUrl)) {
          await reg.unregister().catch(() => {});
          return;
        }
        await reg.update().catch(() => {});
      })
    );
  } catch {
    // Ignore unsupported registration environments
  }
}

function handleDetectedUpdate(targetVersion: string | null = null, userInitiated = false): void {
  const canAutoReload = shouldAutoReloadForUpdate({
    isPlaying: playbackActive,
    embeddedPreview: isEmbeddedPreview(),
    userInitiated,
  });

  if (!canAutoReload) {
    if (!isEmbeddedPreview() || userInitiated) {
      stageSafeUpdateBanner(targetVersion);
    }
    return;
  }

  emitSnapshot({
    status: 'updating',
    availableVersion: targetVersion || APP_VERSION,
  });
  reloadOnceForUpdate(userInitiated);
}

function attachRegistrationLifecycle(registration: ServiceWorkerRegistration): void {
  if (registration.waiting) {
    if (
      shouldAutoReloadForUpdate({
        isPlaying: playbackActive,
        embeddedPreview: isEmbeddedPreview(),
        userInitiated: false,
      })
    ) {
      promoteWaitingWorker(registration);
    } else if (!isEmbeddedPreview()) {
      stageSafeUpdateBanner(APP_VERSION);
    }
  }

  if (attachedRegistrations.has(registration)) {
    return;
  }
  attachedRegistrations.add(registration);

  registration.addEventListener('updatefound', () => {
    const installing = registration.installing;
    if (!installing) return;
    installing.addEventListener('statechange', () => {
      if (installing.state === 'installed' && navigator.serviceWorker.controller) {
        if (
          shouldAutoReloadForUpdate({
            isPlaying: playbackActive,
            embeddedPreview: isEmbeddedPreview(),
            userInitiated: false,
          })
        ) {
          promoteWaitingWorker(registration);
        } else if (!isEmbeddedPreview()) {
          stageSafeUpdateBanner(APP_VERSION);
        }
      }
    });
  });
}

async function checkServerVersionMismatch(
  force = false
): Promise<{ mismatch: boolean; serverVersion: string | null }> {
  if (typeof fetch === 'undefined') {
    return { mismatch: false, serverVersion: null };
  }
  const now = Date.now();
  if (!force && now - lastServerVersionCheckAt < 15_000) {
    return { mismatch: false, serverVersion: null };
  }
  lastServerVersionCheckAt = now;

  try {
    const res = await fetch(`/api/app/version?t=${now}`, {
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache' },
    });
    if (!res.ok) return { mismatch: false, serverVersion: null };
    const payload = (await res.json()) as { version?: string };
    const serverVersion = typeof payload?.version === 'string' ? payload.version.trim() : null;
    if (!serverVersion) return { mismatch: false, serverVersion: null };

    const mismatch = serverVersion !== APP_VERSION && compareSemver(serverVersion, APP_VERSION) >= 0;
    return { mismatch, serverVersion };
  } catch {
    return { mismatch: false, serverVersion: null };
  }
}

async function applyFullClientUpdate(
  userInitiated = false,
  targetVersion: string | null = null
): Promise<void> {
  await purgeLegacyAppCaches(true);
  try {
    window.localStorage.removeItem(VERSION_STORAGE_KEY);
    for (const legacyKey of LEGACY_VERSION_STORAGE_KEYS) {
      window.localStorage.removeItem(legacyKey);
    }
  } catch {
    // Ignore storage errors
  }

  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(
        registrations.map(async (reg) => {
          if (userInitiated || !playbackActive) {
            promoteWaitingWorker(reg);
          }
          await reg.update().catch(() => {});
          if (userInitiated || !playbackActive) {
            promoteWaitingWorker(reg);
          }
        })
      );
    } catch {
      // Ignore registration errors
    }
  }

  handleDetectedUpdate(targetVersion, userInitiated);
}

export async function applyPendingAppUpdateNow(): Promise<void> {
  const targetVersion = updateSnapshot.availableVersion || APP_VERSION;
  emitSnapshot({ status: 'updating', dismissed: false });
  await applyFullClientUpdate(true, targetVersion);
}

export function initAutoAppUpdater(): void {
  if (updaterInitialized) return;
  updaterInitialized = true;

  void runAppUpdateMigration();

  const runServerVersionSync = async () => {
    const { mismatch, serverVersion } = await checkServerVersionMismatch(false);
    if (mismatch) {
      if (
        shouldAutoReloadForUpdate({
          isPlaying: playbackActive,
          embeddedPreview: isEmbeddedPreview(),
          userInitiated: false,
        })
      ) {
        await applyFullClientUpdate(false, serverVersion);
      } else if (!isEmbeddedPreview()) {
        stageSafeUpdateBanner(serverVersion);
      }
    }
  };

  void runServerVersionSync();

  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return;
  }

  const hadController = Boolean(navigator.serviceWorker.controller);
  let controllerHandled = false;

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || controllerHandled) return;
    controllerHandled = true;
    handleDetectedUpdate(APP_VERSION, false);
  });

  void reconcileLegacyServiceWorkers();

  navigator.serviceWorker
    .getRegistrations()
    .then((registrations) => {
      registrations.forEach((reg) => {
        attachRegistrationLifecycle(reg);
      });
    })
    .catch(() => {});

  registerSW({
    immediate: true,
    onNeedRefresh() {
      navigator.serviceWorker
        .getRegistration()
        .then((reg) => {
          if (
            reg &&
            shouldAutoReloadForUpdate({
              isPlaying: playbackActive,
              embeddedPreview: isEmbeddedPreview(),
              userInitiated: false,
            })
          ) {
            if (!promoteWaitingWorker(reg)) {
              handleDetectedUpdate(APP_VERSION, false);
            }
          } else if (!isEmbeddedPreview()) {
            stageSafeUpdateBanner(APP_VERSION);
          }
        })
        .catch(() => {});
    },
    onNeedReload() {
      handleDetectedUpdate(APP_VERSION, false);
    },
    onRegisterError() {
      // Ignore registration errors in restricted preview iframes
    },
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      attachRegistrationLifecycle(registration);

      const triggerUpdateCheck = () => {
        void runServerVersionSync();
        void reconcileLegacyServiceWorkers();
        registration.update().catch(() => {});
      };

      triggerUpdateCheck();
      if (!lifecycleListenersAttached) {
        lifecycleListenersAttached = true;
        window.addEventListener('online', triggerUpdateCheck);
        window.addEventListener('focus', triggerUpdateCheck);
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            triggerUpdateCheck();
          }
        });
        window.setInterval(triggerUpdateCheck, 3 * 60 * 1000);
      }
    },
  });
}

export async function checkForAppUpdate(): Promise<'updating' | 'up-to-date' | 'unsupported'> {
  if (updateCheckInFlight) return updateCheckInFlight;

  emitSnapshot({ status: 'checking', lastCheckedAt: Date.now() });

  updateCheckInFlight = (async () => {
    try {
      const { mismatch, serverVersion } = await checkServerVersionMismatch(true);
      if (mismatch) {
        const canAutoUpdate = shouldAutoReloadForUpdate({
          isPlaying: playbackActive,
          embeddedPreview: isEmbeddedPreview(),
          userInitiated: false,
        });
        if (canAutoUpdate) {
          await applyFullClientUpdate(false, serverVersion);
        } else {
          stageSafeUpdateBanner(serverVersion);
        }
        return 'updating';
      }

      if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
        emitSnapshot({ status: 'up-to-date' });
        return 'unsupported';
      }

      await purgeLegacyAppCaches(false);
      await reconcileLegacyServiceWorkers();

      const registrations = await navigator.serviceWorker.getRegistrations();
      if (registrations.length === 0) {
        emitSnapshot({ status: 'up-to-date' });
        return 'up-to-date';
      }

      const canAutoPromote = shouldAutoReloadForUpdate({
        isPlaying: playbackActive,
        embeddedPreview: isEmbeddedPreview(),
        userInitiated: false,
      });

      let foundPending = false;
      for (const reg of registrations) {
        if (reg.waiting || reg.installing) {
          foundPending = true;
          if (canAutoPromote) {
            promoteWaitingWorker(reg);
          }
        }
        await reg.update().catch(() => {});
        if (reg.waiting || reg.installing) {
          foundPending = true;
          if (canAutoPromote) {
            promoteWaitingWorker(reg);
          }
        }
      }

      if (foundPending) {
        stageSafeUpdateBanner(APP_VERSION);
        return 'updating';
      }

      emitSnapshot({ status: 'up-to-date', availableVersion: null });
      return 'up-to-date';
    } catch {
      emitSnapshot({ status: 'up-to-date' });
      return 'up-to-date';
    } finally {
      updateCheckInFlight = null;
    }
  })();

  return updateCheckInFlight;
}
