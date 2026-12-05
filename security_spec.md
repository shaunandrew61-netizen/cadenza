# Cadenza Firestore Security Specification

## Data Invariants
1. Every document under `/users/{userId}` belongs strictly to the authenticated Firebase UID (`request.auth.uid == userId`).
2. PII (`email`) is isolated to `/users/{userId}/private/info`, validated against email syntax + auth token consistency on write, immutable after creation, and never duplicated in `/users/{userId}`, playlists, or tracks.
3. All subcollection writes (`private`, `preferredArtists`, `likedTracks`, `playlists`) verify parent account existence via `exists()`/`get()` Master Gate, and playlist track items verify parent playlist existence and ownership.
4. `uid`, `email`, `ownerId`, `playlistId`, `createdAt`, `likedAt`, and `addedAt` are immutable after creation, `youtubeVideoId` obeys strict ID regex format, and server timestamps (`request.time`) are mandatory on creation and updates.
5. No client-side role or ghost fields are permitted (`hasOnly()` checks on create and `affectedKeys().hasOnly()` on update).

## The Dirty Dozen Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Cross-user profile read**: User A (`uidA`) executes `get` on `/users/uidB`.
2. **Cross-user PII read**: User A executes `get` on `/users/uidB/private/info`.
3. **Identity spoofing on create**: User A creates `/users/uidA` with `uid: "uidB"`.
4. **Ghost field injection**: User A creates `/users/uidA` with extra field `isAdmin: true`.
5. **Invalid ID poisoning**: User A attempts `create` on `/users/uidA/playlists/bad$id` with disallowed characters.
6. **Client-forged timestamp**: User A creates playlist with `createdAt: Timestamp(2020-01-01)` instead of `request.time`.
7. **Immutable ownerId hijack**: User A updates `/users/uidA/playlists/pl1` attempting to change `ownerId` to `"uidB"`.
8. **Orphaned subcollection write**: User A creates `/users/uidA/playlists/nonexistent/tracks/item1` without parent playlist existing.
9. **Oversized string DoW**: User A creates playlist with 5,000-character `title`.
10. **Unbounded array injection**: User A updates `/users/uidA/private/info` with 50 items in `preferredGenres` (>12 cap).
11. **Non-string element in preferredGenres**: User A updates `preferredGenres: [12345]`.
12. **Blanket cross-user list scraping**: User A attempts `list` on `/users` or `/users/uidB/playlists`.
