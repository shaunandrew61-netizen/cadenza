# Velo Tune

**Velo Tune** (`v3.0.0`) is a dark-stage full-stack music streaming, local audio vault, and synchronized lyrics Progressive Web App (PWA) built with React, Vite, Express, Firebase Auth/Firestore, and optional Gemini-powered discovery features.

## Features

- **Unified Playback Engine**: Stream YouTube audio tracks alongside local MP3/audio files stored in IndexedDB (`velotune_offline_vault_v1`).
- **Personalized Home & Explore**: Category feeds, mood presets, artist exploration, taste onboarding, and server-side search.
- **Synchronized Lyrics & Audio Controls**: Live lyric scrolling, playback queue drawer, shuffle/repeat, and customizable EQ/audio enhancement presets.
- **Offline Vault & Local Library**: Import local audio files, manage playlists and favorites across local listener profiles or synced Firebase accounts.
- **Playback-Safe PWA Updates (`v3.0.0`)**: Automatic version checking, legacy `Sonara`/`Cadenza` cache migration, and playback-safe update banner that never interrupts active audio.

## Requirements

- **Node.js** `v20.19+` or `v22 LTS`
- **Firebase project configuration** (`firebase-applet-config.json`, `firestore.rules`)
- **Optional**: `GEMINI_API_KEY` for server-side AI-assisted recommendations/features
- **Optional**: `ffmpeg` on `PATH` for server-side MP3 download conversion

## Quick Start

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables:
   ```bash
   cp .env.example .env
   ```
   Set `GEMINI_API_KEY` in `.env` if you want AI-powered backend features enabled. Never expose API keys in client code.
3. Run the readiness check:
   ```bash
   npm run doctor
   ```
4. Start the full-stack dev server (Express + Vite on port `3000`):
   ```bash
   npm run dev
   ```

## Scripts

- `npm run dev` — Run Express + Vite development server on port `3000`
- `npm run build` — Build the production SPA and PWA bundle (`dist/`)
- `npm start` — Start the production server (`node server.ts`)
- `npm run lint` — Run TypeScript type checking (`tsc --noEmit`)
- `npm test` — Run unit and SSR integration tests
- `npm run doctor` — Check runtime, dependencies, `.env`, Firebase config, rules sync, and `ffmpeg`

## Deployment Notes

- Update `firebase.json` if you wish to rename the existing Hosting site (`cadenza-app`) or Cloud Run service (`cadenza`) to match `velotune`.
- Keep `firestore.rules` synchronized with `DRAFT_firestore.rules` before deploying security rules.
- See [`ANTIGRAVITY_SETUP.md`](./ANTIGRAVITY_SETUP.md) for local IDE setup instructions.
