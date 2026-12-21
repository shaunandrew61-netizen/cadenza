import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  hasConfiguredGeminiKey,
  isSupportedNodeVersion,
  parseEnvContent,
  runDoctorChecks,
  validateFirebaseAppletConfig,
} from '../scripts/antigravity-doctor.mjs';

test('parseEnvContent handles comments, quoted strings, and blank lines cleanly', () => {
  const parsed = parseEnvContent(`
# Comment line
GEMINI_API_KEY="test-example-key-1234567890"
PORT='3000'
APP_URL=http://localhost:3000
EMPTY=""
`) as Record<string, string>;
  assert.equal(parsed.GEMINI_API_KEY, 'test-example-key-1234567890');
  assert.equal(parsed.PORT, '3000');
  assert.equal(parsed.APP_URL, 'http://localhost:3000');
  assert.equal(parsed.EMPTY, '');
});

test('isSupportedNodeVersion enforces Node v20.19+ or v22+', () => {
  assert.equal(isSupportedNodeVersion('22.23.4'), true);
  assert.equal(isSupportedNodeVersion('20.19.0'), true);
  assert.equal(isSupportedNodeVersion('v21.0.0'), true);
  assert.equal(isSupportedNodeVersion('20.18.1'), false);
  assert.equal(isSupportedNodeVersion('18.20.4'), false);
});

test('validateFirebaseAppletConfig verifies required fields and rejects placeholders', () => {
  assert.equal(
    validateFirebaseAppletConfig({
      projectId: 'pristine-binder-sw1rw',
      appId: '1:123:web:abc',
      apiKey: 'test-firebase-web-key',
      authDomain: 'pristine-binder-sw1rw.firebaseapp.com',
      firestoreDatabaseId: 'ai-studio-db',
    }).ok,
    true
  );

  assert.equal(
    validateFirebaseAppletConfig({
      projectId: 'remixed-project-id',
      appId: '1:123:web:abc',
      apiKey: 'test-firebase-web-key',
      authDomain: 'example.firebaseapp.com',
      firestoreDatabaseId: '(default)',
    }).ok,
    false
  );
});

test('hasConfiguredGeminiKey rejects placeholders and accepts real-looking keys without exposing them', () => {
  assert.equal(hasConfiguredGeminiKey({ GEMINI_API_KEY: 'MY_GEMINI_API_KEY' }, {}), false);
  assert.equal(hasConfiguredGeminiKey({ GEMINI_API_KEY: '' }, {}), false);
  assert.equal(
    hasConfiguredGeminiKey({ GEMINI_API_KEY: 'test-portable-key-12345678' }, {}),
    true
  );
  assert.equal(
    hasConfiguredGeminiKey({}, { GEMINI_API_KEY: 'test-env-injected-key-123456' }),
    true
  );
});

test('runDoctorChecks passes workspace checks and reports failures cleanly on incomplete directories', () => {
  const workspaceReport = runDoctorChecks(process.cwd(), { checkFfmpeg: () => true });
  assert.equal(workspaceReport.ok, true);
  assert.equal(workspaceReport.failures, 0);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'velotune-doctor-test-'));
  try {
    const brokenReport = runDoctorChecks(tmpDir, {
      nodeVersion: '18.0.0',
      processEnv: {},
      checkFfmpeg: () => false,
    });
    assert.equal(brokenReport.ok, false);
    assert.ok(brokenReport.failures >= 2);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
