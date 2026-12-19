export const APP_VERSION = '3.0.0';
export const ACTIVE_CACHE_PREFIX = 'velotune-v3-0';
export const VERSION_STORAGE_KEY = 'velotune_app_version';
export const LEGACY_VERSION_STORAGE_KEYS = [
  'cadenza_app_version',
  'sonara_app_version',
] as const;
export const UPGRADED_FROM_KEY = 'velotune_upgraded_from_version';
export const RELOAD_GUARD_KEY = 'velotune_sw_reloaded_at';

const PRESERVED_FONT_CACHE_PREFIXES = ['google-fonts-cache', 'gstatic-fonts-cache'] as const;

export function isLegacyOrStaleCacheName(cacheName: string, forceAllAppCaches = false): boolean {
  if (!cacheName) return false;
  if (PRESERVED_FONT_CACHE_PREFIXES.some((prefix) => cacheName.startsWith(prefix))) {
    return false;
  }
  if (forceAllAppCaches) {
    return true;
  }
  if (cacheName.startsWith(ACTIVE_CACHE_PREFIX)) {
    return false;
  }
  return true;
}

export function isCanonicalSwScriptUrl(scriptUrl: string): boolean {
  if (!scriptUrl) return false;
  try {
    const pathname = new URL(scriptUrl, 'https://localhost').pathname;
    return pathname === '/sw.js' || pathname === '/dev-sw.js';
  } catch {
    return scriptUrl.endsWith('/sw.js') || scriptUrl.endsWith('/dev-sw.js');
  }
}

export function isLegacySwScriptUrl(scriptUrl: string): boolean {
  if (!scriptUrl) return false;
  try {
    const pathname = new URL(scriptUrl, 'https://localhost').pathname.toLowerCase();
    if (pathname === '/sw.js' || pathname === '/dev-sw.js') {
      return false;
    }
    return true;
  } catch {
    return !isCanonicalSwScriptUrl(scriptUrl);
  }
}

export function shouldAutoReloadForUpdate(params: {
  isPlaying: boolean;
  embeddedPreview: boolean;
  userInitiated: boolean;
}): boolean {
  if (params.userInitiated) return true;
  if (params.embeddedPreview) return false;
  if (params.isPlaying) return false;
  return true;
}

export function compareSemver(a: string, b: string): number {
  const parse = (value: string) =>
    value
      .replace(/^v/i, '')
      .split('.')
      .slice(0, 3)
      .map((part) => {
        const num = Number.parseInt(part, 10);
        return Number.isFinite(num) && num >= 0 ? num : 0;
      });
  const pa = parse(a);
  const pb = parse(b);
  for (let i = 0; i < 3; i++) {
    const da = pa[i] ?? 0;
    const db = pb[i] ?? 0;
    if (da > db) return 1;
    if (da < db) return -1;
  }
  return 0;
}

export function resolveMigrationSourceVersion(params: {
  currentStorageVersion: string | null;
  legacyCadenzaVersion?: string | null;
  legacySonaraVersion: string | null;
  legacyVelotuneVersion?: string | null;
  hadLegacyCaches: boolean;
}): string | null {
  if (params.currentStorageVersion === APP_VERSION) {
    return null;
  }
  const candidates = [
    params.currentStorageVersion,
    params.legacyCadenzaVersion,
    params.legacySonaraVersion,
    params.legacyVelotuneVersion,
  ];
  for (const raw of candidates) {
    const trimmed = typeof raw === 'string' ? raw.trim() : '';
    if (trimmed && trimmed !== APP_VERSION) {
      return trimmed;
    }
  }
  return params.hadLegacyCaches ? 'legacy' : null;
}
