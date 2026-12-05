import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const rulesContent = fs.readFileSync(path.join(rootDir, 'firestore.rules'), 'utf8');
const draftRulesContent = fs.readFileSync(path.join(rootDir, 'DRAFT_firestore.rules'), 'utf8');
const blueprintJson = JSON.parse(
  fs.readFileSync(path.join(rootDir, 'firebase-blueprint.json'), 'utf8')
) as { entities: Record<string, unknown>; firestore: Record<string, unknown> };
const cloudLibraryTs = fs.readFileSync(
  path.join(rootDir, 'src/services/cloudLibrary.ts'),
  'utf8'
);

test('Finalized firestore.rules matches DRAFT_firestore.rules', () => {
  assert.equal(rulesContent, draftRulesContent);
});

test('Firestore rules enforce default deny and block top-level user/private enumeration', () => {
  assert.match(rulesContent, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
  assert.match(rulesContent, /match \/users\/\{userId\}[\s\S]*allow list: if false;/);
  assert.match(rulesContent, /match \/private\/\{docId\}[\s\S]*allow list: if false;/);
});

test('Firestore rules enforce owner isolation, Master Gate, immutable fields, and timestamps', () => {
  assert.match(rulesContent, /function isOwner\(userId\)\s*\{\s*return isSignedIn\(\) && request\.auth\.uid == userId;/);
  assert.match(rulesContent, /function userAccountExists\(userId\)/);
  assert.match(rulesContent, /function playlistOwnedBy\(userId, playlistId\)/);
  assert.match(rulesContent, /incoming\(\)\.uid == existing\(\)\.uid/);
  assert.match(rulesContent, /incoming\(\)\.email == existing\(\)\.email/);
  assert.match(rulesContent, /incoming\(\)\.ownerId == existing\(\)\.ownerId/);
  assert.match(rulesContent, /incoming\(\)\.createdAt == existing\(\)\.createdAt/);
  assert.match(rulesContent, /request\.time/);
});

test('Firestore rules reject ghost fields, malformed emails, and invalid YouTube video IDs', () => {
  assert.match(rulesContent, /data\.keys\(\)\.hasOnly\(/);
  assert.match(rulesContent, /affectedKeys\(\)\.hasOnly\(/);
  assert.match(rulesContent, /data\.email\.matches\(/);
  assert.match(rulesContent, /request\.auth\.token\.email/);
  assert.match(rulesContent, /data\.youtubeVideoId\.matches\(/);
});

test('Blueprint schema and cloudLibrary queries enforce bounded reads', () => {
  assert.ok(blueprintJson.entities.UserAccount);
  assert.ok(blueprintJson.entities.UserPrivateInfo);
  assert.ok(blueprintJson.entities.LikedTrack);
  assert.ok(blueprintJson.entities.CloudPlaylist);
  assert.ok(blueprintJson.entities.CloudPlaylistTrack);

  // Every query(...) call in cloudLibrary.ts must include limit(...)
  const queryMatches: string[] = [];
  const queryRegex = /\bquery\(/g;
  let match: RegExpExecArray | null;
  while ((match = queryRegex.exec(cloudLibraryTs)) !== null) {
    let depth = 1;
    let idx = match.index + match[0].length;
    while (idx < cloudLibraryTs.length && depth > 0) {
      if (cloudLibraryTs[idx] === '(') depth++;
      else if (cloudLibraryTs[idx] === ')') depth--;
      idx++;
    }
    queryMatches.push(cloudLibraryTs.slice(match.index, idx));
  }
  assert.ok(queryMatches.length >= 8);
  for (const q of queryMatches) {
    assert.match(q, /limit\(\d+\)/, `Expected bounded limit() in query: ${q}`);
  }
});
