import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import {
  ACTIVE_CACHE_PREFIX,
  APP_VERSION,
  compareSemver,
  isCanonicalSwScriptUrl,
  isLegacyOrStaleCacheName,
  isLegacySwScriptUrl,
  resolveMigrationSourceVersion,
  shouldAutoReloadForUpdate,
} from '../src/utils/appUpdatePolicy.ts';

test('APP_VERSION and active cache prefix target v2.5.0', () => {
  assert.equal(APP_VERSION, '2.5.0');
  assert.equal(ACTIVE_CACHE_PREFIX, 'cadenza-v2-5');
});

test('isLegacyOrStaleCacheName purges legacy Sonara/VeloTune/old Cadenza caches while keeping fonts and active v2.5 caches', () => {
  assert.equal(isLegacyOrStaleCacheName('sonara-v2-precache-https://cadenza.onrender.com/'), true);
  assert.equal(isLegacyOrStaleCacheName('velotune-precache-v1'), true);
  assert.equal(isLegacyOrStaleCacheName('workbox-precache-v2-https://example.com/'), true);
  assert.equal(isLegacyOrStaleCacheName('cadenza-v2-4-precache'), true);

  assert.equal(isLegacyOrStaleCacheName('cadenza-v2-5-precache-https://cadenza.onrender.com/'), false);
  assert.equal(isLegacyOrStaleCacheName('google-fonts-cache'), false);
  assert.equal(isLegacyOrStaleCacheName('gstatic-fonts-cache'), false);

  // Forced full rotation cleans even cadenza-v2-5 caches while keeping Google Fonts intact
  assert.equal(isLegacyOrStaleCacheName('cadenza-v2-5-precache-https://cadenza.onrender.com/', true), true);
  assert.equal(isLegacyOrStaleCacheName('google-fonts-cache', true), false);
  assert.equal(isLegacyOrStaleCacheName('gstatic-fonts-cache', true), false);
});

test('Service worker URL classifiers separate canonical workers from legacy registrations', () => {
  assert.equal(isCanonicalSwScriptUrl('https://cadenza.onrender.com/sw.js'), true);
  assert.equal(isCanonicalSwScriptUrl('https://localhost:3000/dev-sw.js?dev-sw'), true);
  assert.equal(isLegacySwScriptUrl('https://cadenza.onrender.com/sw.js'), false);
  assert.equal(isLegacySwScriptUrl('https://localhost:3000/dev-sw.js?dev-sw'), false);

  assert.equal(isLegacySwScriptUrl('https://cadenza.onrender.com/service-worker.js'), true);
  assert.equal(isLegacySwScriptUrl('https://cadenza.onrender.com/legacy/sw.js'), true);
});

test('shouldAutoReloadForUpdate protects active playback and preview frames while honoring explicit user reloads', () => {
  // Active playback never auto-reloads
  assert.equal(
    shouldAutoReloadForUpdate({ isPlaying: true, embeddedPreview: false, userInitiated: false }),
    false
  );
  // Embedded preview iframe never auto-reloads
  assert.equal(
    shouldAutoReloadForUpdate({ isPlaying: false, embeddedPreview: true, userInitiated: false }),
    false
  );
  // Idle standalone PWA auto-reloads seamlessly
  assert.equal(
    shouldAutoReloadForUpdate({ isPlaying: false, embeddedPreview: false, userInitiated: false }),
    true
  );
  // Explicit user tap always reloads even during playback
  assert.equal(
    shouldAutoReloadForUpdate({ isPlaying: true, embeddedPreview: true, userInitiated: true }),
    true
  );
});

test('compareSemver and resolveMigrationSourceVersion detect all legacy upgrade paths accurately', () => {
  assert.equal(compareSemver('2.5.0', '2.4.0'), 1);
  assert.equal(compareSemver('2.4.0', '2.5.0'), -1);
  assert.equal(compareSemver('2.5.0', '2.5.0'), 0);

  assert.equal(
    resolveMigrationSourceVersion({
      currentStorageVersion: '2.4.0',
      legacySonaraVersion: null,
      legacyVelotuneVersion: null,
      hadLegacyCaches: false,
    }),
    '2.4.0'
  );
  assert.equal(
    resolveMigrationSourceVersion({
      currentStorageVersion: null,
      legacySonaraVersion: '2.1.0',
      legacyVelotuneVersion: null,
      hadLegacyCaches: true,
    }),
    '2.1.0'
  );
  assert.equal(
    resolveMigrationSourceVersion({
      currentStorageVersion: null,
      legacySonaraVersion: null,
      legacyVelotuneVersion: '1.8.0',
      hadLegacyCaches: true,
    }),
    '1.8.0'
  );
  assert.equal(
    resolveMigrationSourceVersion({
      currentStorageVersion: null,
      legacySonaraVersion: null,
      legacyVelotuneVersion: null,
      hadLegacyCaches: true,
    }),
    'legacy'
  );
  // Fresh install with no prior footprint should not claim an upgrade
  assert.equal(
    resolveMigrationSourceVersion({
      currentStorageVersion: null,
      legacySonaraVersion: null,
      legacyVelotuneVersion: null,
      hadLegacyCaches: false,
    }),
    null
  );
  // Already on v2.5.0
  assert.equal(
    resolveMigrationSourceVersion({
      currentStorageVersion: '2.5.0',
      legacySonaraVersion: '2.4.0',
      legacyVelotuneVersion: null,
      hadLegacyCaches: true,
    }),
    null
  );
});

test('PWAUpdateBanner, useAppUpdate, and App render cleanly under Vite SSR', async () => {
  const vite = await createServer({
    server: { middlewareMode: true, hmr: false, ws: false },
    appType: 'custom',
  });

  try {
    const appUpdateMod = await vite.ssrLoadModule('/src/utils/appUpdate.ts');
    const bannerMod = await vite.ssrLoadModule('/src/components/PWAUpdateBanner.tsx');
    const appMod = await vite.ssrLoadModule('/src/App.tsx');

    assert.equal(appUpdateMod.APP_VERSION, '2.5.0');
    assert.equal(typeof appUpdateMod.reconcileLegacyServiceWorkers, 'function');
    assert.equal(typeof appUpdateMod.applyPendingAppUpdateNow, 'function');

    const idleHtml = renderToStaticMarkup(
      React.createElement(bannerMod.PWAUpdateBanner, { hasPlayer: true })
    );
    assert.equal(idleHtml, '');

    const appHtml = renderToStaticMarkup(React.createElement(appMod.default));
    assert.ok(appHtml.length > 0);
  } finally {
    await vite.close();
  }
});
