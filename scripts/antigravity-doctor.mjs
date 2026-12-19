import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { pathToFileURL } from 'url';

const PLACEHOLDER_API_KEYS = new Set(['', 'MY_GEMINI_API_KEY', 'YOUR_GEMINI_API_KEY', 'changeme']);

export function parseEnvContent(raw) {
  const result = {};
  for (const line of String(raw || '').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    let value = trimmed.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    result[key] = value;
  }
  return result;
}

export function isSupportedNodeVersion(versionString) {
  const clean = String(versionString || '').replace(/^v/i, '');
  const [majorStr, minorStr] = clean.split('.');
  const major = Number.parseInt(majorStr || '0', 10);
  const minor = Number.parseInt(minorStr || '0', 10);
  if (major > 20) return true;
  if (major === 20 && minor >= 19) return true;
  return false;
}

export function validateFirebaseAppletConfig(config) {
  if (!config || typeof config !== 'object') {
    return { ok: false, reason: 'firebase-applet-config.json is empty or invalid JSON' };
  }
  const requiredFields = ['projectId', 'appId', 'apiKey', 'authDomain', 'firestoreDatabaseId'];
  for (const field of requiredFields) {
    const val = typeof config[field] === 'string' ? config[field].trim() : '';
    if (!val || val === 'remixed-project-id' || val === 'DEFAULT_GHP_PROJECT') {
      return { ok: false, reason: `Missing or placeholder Firebase field: ${field}` };
    }
  }
  return {
    ok: true,
    projectId: config.projectId,
    firestoreDatabaseId: config.firestoreDatabaseId,
    authDomain: config.authDomain,
  };
}

export function hasConfiguredGeminiKey(envMap, processEnv = process.env) {
  const candidate = String(processEnv.GEMINI_API_KEY || envMap.GEMINI_API_KEY || '').trim();
  return Boolean(candidate && !PLACEHOLDER_API_KEYS.has(candidate) && candidate.length >= 16);
}

export function runDoctorChecks(rootDir = process.cwd(), options = {}) {
  const checks = [];
  const checkFfmpeg = options.checkFfmpeg ?? (() => {
    try {
      execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' });
      return true;
    } catch {
      return false;
    }
  });
  const nodeVersion = options.nodeVersion ?? process.versions.node;
  const processEnv = options.processEnv ?? process.env;

  // 1. Node runtime
  if (isSupportedNodeVersion(nodeVersion)) {
    checks.push({
      id: 'node',
      level: 'ok',
      label: `Node.js v${nodeVersion}`,
      detail: 'Compatible with Vite 8, Express, and native TypeScript server execution.',
    });
  } else {
    checks.push({
      id: 'node',
      level: 'fail',
      label: `Node.js v${nodeVersion} is too old`,
      detail: 'Install Node.js v20.19+ or v22 LTS before starting the server.',
    });
  }

  // 2. Dependencies
  const requiredPackages = ['express', 'vite', '@google/genai', 'firebase', 'vite-plugin-pwa'];
  const missingPackages = requiredPackages.filter(
    (pkg) => !fs.existsSync(path.join(rootDir, 'node_modules', ...pkg.split('/'), 'package.json'))
  );
  if (missingPackages.length === 0) {
    checks.push({
      id: 'deps',
      level: 'ok',
      label: 'Dependencies installed',
      detail: 'Core client, server, Firebase, Gemini, and PWA packages present.',
    });
  } else {
    checks.push({
      id: 'deps',
      level: 'fail',
      label: `Missing installed packages (${missingPackages.join(', ')})`,
      detail: 'Run `npm install` in the project root.',
    });
  }

  // 3. .env & Gemini key (zero-secret logging)
  const envPath = path.join(rootDir, '.env');
  const envExists = fs.existsSync(envPath);
  const envMap = envExists ? parseEnvContent(fs.readFileSync(envPath, 'utf8')) : {};
  const geminiReady = hasConfiguredGeminiKey(envMap, processEnv);

  if (geminiReady) {
    checks.push({
      id: 'gemini',
      level: 'ok',
      label: 'GEMINI_API_KEY configured',
      detail: envExists
        ? 'Loaded safely from local environment / .env.'
        : 'Injected from active process environment.',
    });
  } else {
    checks.push({
      id: 'gemini',
      level: 'warn',
      label: envExists ? 'GEMINI_API_KEY is unset or placeholder' : 'No local .env file found',
      detail: 'Copy `.env.example` to `.env` and set GEMINI_API_KEY to enable AI features.',
    });
  }

  // 4. Firebase web config + rules alignment
  const fbConfigPath = path.join(rootDir, 'firebase-applet-config.json');
  if (!fs.existsSync(fbConfigPath)) {
    checks.push({
      id: 'firebase-config',
      level: 'fail',
      label: 'firebase-applet-config.json missing',
      detail: 'Restore firebase-applet-config.json from AI Studio before booting.',
    });
  } else {
    try {
      const parsed = JSON.parse(fs.readFileSync(fbConfigPath, 'utf8'));
      const validated = validateFirebaseAppletConfig(parsed);
      if (validated.ok) {
        checks.push({
          id: 'firebase-config',
          level: 'ok',
          label: `Firebase project "${validated.projectId}"`,
          detail: `Database "${validated.firestoreDatabaseId}" · Auth domain "${validated.authDomain}".`,
        });
      } else {
        checks.push({
          id: 'firebase-config',
          level: 'fail',
          label: 'Invalid Firebase web configuration',
          detail: validated.reason,
        });
      }
    } catch {
      checks.push({
        id: 'firebase-config',
        level: 'fail',
        label: 'firebase-applet-config.json is invalid JSON',
        detail: 'Fix JSON syntax in firebase-applet-config.json.',
      });
    }
  }

  const rulesPath = path.join(rootDir, 'firestore.rules');
  const draftRulesPath = path.join(rootDir, 'DRAFT_firestore.rules');
  if (fs.existsSync(rulesPath) && fs.existsSync(draftRulesPath)) {
    const activeRules = fs.readFileSync(rulesPath, 'utf8').trim();
    const draftRules = fs.readFileSync(draftRulesPath, 'utf8').trim();
    if (activeRules === draftRules) {
      checks.push({
        id: 'firestore-rules',
        level: 'ok',
        label: 'Firestore security rules synced',
        detail: 'firestore.rules matches DRAFT_firestore.rules.',
      });
    } else {
      checks.push({
        id: 'firestore-rules',
        level: 'warn',
        label: 'Firestore rules differ from draft',
        detail: 'Sync DRAFT_firestore.rules -> firestore.rules before deploying.',
      });
    }
  }

  // 5. Optional FFmpeg binary for MP3 conversion
  if (checkFfmpeg()) {
    checks.push({
      id: 'ffmpeg',
      level: 'ok',
      label: 'ffmpeg available on PATH',
      detail: 'MP3 export & audio conversion supported.',
    });
  } else {
    checks.push({
      id: 'ffmpeg',
      level: 'warn',
      label: 'ffmpeg not found on PATH (optional)',
      detail: 'Streaming works without it; install ffmpeg for server-side MP3 downloads.',
    });
  }

  const failures = checks.filter((c) => c.level === 'fail').length;
  const warnings = checks.filter((c) => c.level === 'warn').length;
  return { checks, failures, warnings, ok: failures === 0 };
}

const isCliEntry =
  typeof process.argv[1] === 'string' &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isCliEntry) {
  const strict = process.argv.includes('--strict');
  const report = runDoctorChecks(process.cwd());
  console.log('\nVelo Tune · Google Antigravity Readiness Check\n');
  for (const item of report.checks) {
    const badge = item.level === 'ok' ? '[OK]  ' : item.level === 'warn' ? '[WARN]' : '[FAIL]';
    console.log(`${badge} ${item.label}`);
    console.log(`       ${item.detail}`);
  }
  console.log(
    `\nSummary: ${report.checks.length - report.failures - report.warnings} passed, ${report.warnings} warnings, ${report.failures} failures.\n`
  );
  if (report.failures > 0 || (strict && report.warnings > 0)) {
    process.exit(1);
  }
}
