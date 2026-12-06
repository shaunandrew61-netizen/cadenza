import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        useCredentials: true,
        includeAssets: [
          'genres/*.jpg',
          'sonara-apple-touch-v2.png',
          'sonara-icon-192-v2.png',
          'sonara-icon-512-v2.png',
          'sonara-maskable-512-v2.png',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
          'assets/aistudio/S_letter_logo_with_sound_wave_flow_72c371f8.jpg',
        ],
        manifest: {
          id: '/',
          name: 'Cadenza',
          short_name: 'Cadenza',
          description:
            'Cadenza — Your sound. Your world. Music streaming, artist discovery, synced lyrics, playlists, and offline MP3 downloads.',
          theme_color: '#080713',
          background_color: '#080713',
          display: 'standalone',
          display_override: ['standalone', 'minimal-ui'],
          orientation: 'any',
          start_url: '/',
          scope: '/',
          categories: ['music', 'entertainment'],
          launch_handler: {
            client_mode: ['focus-existing', 'auto'],
          },
          file_handlers: [
            {
              action: '/?view=downloads',
              accept: {
                'audio/*': ['.mp3', '.wav', '.flac', '.ogg', '.m4a', '.aac'],
              },
            },
          ],
          shortcuts: [
            {
              name: 'Search Music',
              short_name: 'Search',
              url: '/?view=search',
              icons: [{ src: '/sonara-icon-192-v2.png', sizes: '192x192', type: 'image/png' }],
            },
            {
              name: 'My Playlists',
              short_name: 'Playlists',
              url: '/?view=playlists',
              icons: [{ src: '/sonara-icon-192-v2.png', sizes: '192x192', type: 'image/png' }],
            },
            {
              name: 'Listening History',
              short_name: 'History',
              url: '/?view=history',
              icons: [{ src: '/sonara-icon-192-v2.png', sizes: '192x192', type: 'image/png' }],
            },
            {
              name: 'Offline Files',
              short_name: 'Offline',
              url: '/?view=downloads',
              icons: [{ src: '/sonara-icon-192-v2.png', sizes: '192x192', type: 'image/png' }],
            },
          ],
          icons: [
            {
              src: '/sonara-icon-192-v2.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/sonara-icon-512-v2.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/sonara-maskable-512-v2.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          cacheId: 'cadenza-v2-5',
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          globPatterns: ['**/*.{js,css,html,ico,png,jpg,jpeg,webp,svg,woff,woff2}'],
          globIgnores: ['**/node_modules/**/*', 'assets/aistudio/**/*'],
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api\//, /^\/__\//, /^\/robots\.txt$/, /^\/sitemap\.xml$/],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
