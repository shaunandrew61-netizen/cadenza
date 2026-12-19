# Running Velo Tune in Google Antigravity IDE

This guide walks you through moving **Velo Tune (v3.0.0)** from Google AI Studio into **Google Antigravity IDE** with full-stack playback, **Firebase Auth & Firestore**, **Gemini API**, and **PWA** support working out of the box.

---

## 1. Transfer the Project to Antigravity IDE

Pick whichever transfer option is visible in your AI Studio workspace toolbar:

1. **One-Click Export to Antigravity (Fastest)**
   - Click **Export / Open in Antigravity** in the AI Studio top bar.
   - Choose a local folder when prompted, then open that folder directly inside **Google Antigravity IDE**.
2. **Two-Way GitHub Sync (Best for Ongoing Collaboration)**
   - Connect your GitHub repository in AI Studio settings and push the project.
   - In Antigravity IDE, clone or open that GitHub repository so you can pull/push edits seamlessly between AI Studio and Antigravity.
3. **Download ZIP**
   - Download the project archive from AI Studio, unzip it into a clean folder (avoid paths with special characters), and click **File → Open Folder...** in Antigravity IDE.

---

## 2. Install & Configure Secrets (`.env`)

1. Ensure **Node.js v20.19+ or v22 LTS** is installed (`node -v`).
2. Copy the environment template to create your gitignored local `.env`:
   ```bash
   cp .env.example .env
   ```
   *(On Windows PowerShell: `Copy-Item .env.example .env`)*
3. Open `.env` and add your Gemini API key from [Google AI Studio API Keys](https://aistudio.google.com/apikey):
   ```env
   GEMINI_API_KEY="paste-your-real-gemini-api-key-here"
   PORT="3000"
   APP_URL="http://localhost:3000"
   ```
   - Never commit `.env` (it is already excluded by `.gitignore`).
   - Keep `GEMINI_API_KEY` server-side only; `server.ts` loads it automatically via `dotenv/config` and proxies requests without exposing keys to the browser.
4. *(Optional)* Install **ffmpeg** on your `PATH` (`brew install ffmpeg` on macOS, `winget install Gyan.FFmpeg` on Windows, or `sudo apt install ffmpeg` on Linux) if you want server-side MP3 file conversion when downloading tracks. Streaming playback works without it.

---

## 3. Run the Preflight Readiness Check

Install dependencies and run the built-in Antigravity readiness check:

```bash
npm install
npm run doctor
```

`npm run doctor` verifies without printing any secret values:
- Node.js runtime compatibility
- Required npm packages (`express`, `vite`, `@google/genai`, `firebase`, `vite-plugin-pwa`)
- `.env` presence and `GEMINI_API_KEY` formatting
- `firebase-applet-config.json` and Firestore rules sync (`firestore.rules` vs `DRAFT_firestore.rules`)
- Optional `ffmpeg` availability

---

## 4. Firebase Auth & Firestore in Antigravity IDE

The repository already includes your provisioned Firebase configuration (`firebase-applet-config.json`, `firebase.json`, `.firebaserc`, and `firestore.rules`) wired to project **`pristine-binder-sw1rw`** and Firestore database **`ai-studio-remixvelotune-03da1e7e-fe37-4664-a34e-0f4b207ba813`**.

Keep these two items in mind when previewing in Antigravity:

- **Use `http://localhost:3000` for Google Sign-In**: `localhost` is authorized by Firebase Auth. If Antigravity opens a custom tunneled or forwarded hostname (for example `127.0.0.1` or a port-forwarding subdomain) and Google Sign-In reports `auth/unauthorized-domain`, either switch to `http://localhost:3000` or add that preview domain under **Firebase Console → Authentication → Settings → Authorized domains** (and optionally add its hostname to `TRUSTED_HOSTS` in `.env`).
- **Deploying Updated Firestore Rules**: If you modify `firestore.rules` inside Antigravity, keep `DRAFT_firestore.rules` identical and deploy with Firebase CLI:
  ```bash
  npx firebase-tools login
  npx firebase-tools deploy --only firestore:rules
  ```

---

## 5. Start & Verify Full-Stack Mode

Run the unified Express + Vite dev server:

```bash
npm run dev
```

Open **`http://localhost:3000`** in your browser or Antigravity preview panel.

Run full verification anytime before committing or deploying:

```bash
npm test      # Security, Firestore rules, player queue state, and PWA update tests
npm run lint  # TypeScript check (tsc --noEmit)
npm run build # Production Vite + PWA bundle (dist/)
npm start     # Run production server locally on port 3000
```

---

## 6. Helpful Context Prompt for Antigravity Agents

When starting a task inside Antigravity IDE, you can reference this checklist in your agent prompt:

> Keep `GEMINI_API_KEY` strictly server-side in `server.ts`, preserve all validators in `server/security.ts` and `src/utils/security.ts`, keep `firestore.rules` synced with `DRAFT_firestore.rules`, and verify changes with `npm run doctor && npm test && npm run lint && npm run build`.
