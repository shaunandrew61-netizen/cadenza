import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  Timestamp,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  buildHandleFromName,
  pickAvatarColor,
} from './auth';
import { sanitizeDisplayUrl, sanitizeHexColor } from '../utils/security';
import {
  ListeningVibeId,
  PreferredArtistItem,
  UnifiedTrack,
  UserPlaylist,
  UserTastePreferences,
} from '../types/music';
import { VISUAL_ASSETS } from '../constants/assets';

export interface CloudUserProfileDoc {
  uid: string;
  displayName: string;
  handle: string;
  avatarColor: string;
}

export interface CloudPrivateInfoDoc {
  uid: string;
  email: string;
  onboardingCompleted: boolean;
  listeningVibe: ListeningVibeId;
  preferredGenres: string[];
}

function sanitizeId(raw: string, fallbackPrefix = 'item'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
  if (cleaned.length >= 1 && cleaned.length <= 128) return cleaned;
  if (cleaned.length > 128) return cleaned.slice(0, 128);
  return `${fallbackPrefix}_${Date.now().toString(36)}`;
}

function sanitizeUrlForFirestore(raw?: string): string {
  return sanitizeDisplayUrl(raw, '', {
    allowRelative: false,
    allowHttp: false,
    allowSafeDataImage: false,
    allowBlob: false,
    maxLength: 512,
  });
}

function normalizeLikedDocId(track: UnifiedTrack): string {
  if (track.youtubeVideoId) {
    return sanitizeId(`yt_${track.youtubeVideoId}`, 'yt');
  }
  return sanitizeId(track.id, 'track');
}

function normalizeArtistDocId(name: string): string {
  return sanitizeId(`artist_${name.toLowerCase()}`, 'artist');
}

const VALID_LISTENING_VIBES = new Set<ListeningVibeId>([
  'upbeat-hits',
  'late-night-chill',
  'deep-discovery',
  'focus-flow',
]);

function normalizeListeningVibe(raw?: string): ListeningVibeId {
  return VALID_LISTENING_VIBES.has(raw as ListeningVibeId)
    ? (raw as ListeningVibeId)
    : 'upbeat-hits';
}

function normalizeAccountEmail(rawEmail: string | null | undefined, uid: string): string {
  const trimmed = (rawEmail || '').trim().slice(0, 160);
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    return trimmed;
  }
  return `listener-${uid.slice(0, 8)}@users.velotune.invalid`;
}

export function sanitizeLikedTrackDocId(track: UnifiedTrack): string {
  return normalizeLikedDocId(track);
}

export async function ensureCloudAccountDoc(
  user: User,
  overrides?: {
    displayName?: string;
    avatarColor?: string;
    initialTaste?: UserTastePreferences;
  }
): Promise<CloudUserProfileDoc> {
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  const displayName = (
    overrides?.displayName ||
    user.displayName ||
    user.email?.split('@')[0] ||
    'Listener'
  )
    .trim()
    .slice(0, 60);
  const handle = buildHandleFromName(displayName, `listener_${user.uid.slice(0, 6).toLowerCase()}`);
  const avatarColor =
    overrides?.avatarColor && /^#[0-9a-fA-F]{6}$/.test(overrides.avatarColor)
      ? overrides.avatarColor
      : pickAvatarColor(user.uid);

  let profileData: CloudUserProfileDoc = {
    uid: user.uid,
    displayName,
    handle,
    avatarColor,
  };

  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        ...profileData,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const data = snap.data();
      profileData = {
        uid: user.uid,
        displayName:
          typeof data.displayName === 'string' && data.displayName ? data.displayName : displayName,
        handle: typeof data.handle === 'string' && data.handle ? data.handle : handle,
        avatarColor:
          typeof data.avatarColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(data.avatarColor)
            ? data.avatarColor
            : avatarColor,
      };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, userPath);
  }

  const privatePath = `users/${user.uid}/private/info`;
  const privateRef = doc(db, 'users', user.uid, 'private', 'info');
  try {
    const privSnap = await getDoc(privateRef);
    if (!privSnap.exists()) {
      const taste = overrides?.initialTaste;
      const genres = Array.isArray(taste?.preferredGenres)
        ? taste.preferredGenres
            .map((g) => String(g).trim().slice(0, 40))
            .filter(Boolean)
            .slice(0, 12)
        : [];
      await setDoc(privateRef, {
        uid: user.uid,
        email: normalizeAccountEmail(user.email, user.uid),
        onboardingCompleted: Boolean(taste?.onboardingCompleted),
        listeningVibe: normalizeListeningVibe(taste?.listeningVibe),
        preferredGenres: genres,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, privatePath);
  }

  return profileData;
}

export async function updateCloudAccountProfile(
  uid: string,
  updates: { displayName: string; avatarColor: string }
): Promise<CloudUserProfileDoc> {
  const path = `users/${uid}`;
  const cleanName = updates.displayName.trim().slice(0, 60) || 'Listener';
  const handle = buildHandleFromName(cleanName, `listener_${uid.slice(0, 6).toLowerCase()}`);
  const avatarColor = /^#[0-9a-fA-F]{6}$/.test(updates.avatarColor)
    ? updates.avatarColor
    : pickAvatarColor(uid);

  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: cleanName,
      handle,
      avatarColor,
      updatedAt: serverTimestamp(),
    });
    return { uid, displayName: cleanName, handle, avatarColor };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export function subscribeCloudLibrary(
  uid: string,
  callbacks: {
    onProfile: (profile: CloudUserProfileDoc) => void;
    onPrivateInfo: (info: CloudPrivateInfoDoc) => void;
    onPreferredArtists: (artists: PreferredArtistItem[]) => void;
    onLikedTracks: (tracks: UnifiedTrack[]) => void;
    onPlaylists: (playlists: UserPlaylist[]) => void;
  }
): () => void {
  const unsubProfile = onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (!snap.exists()) return;
      const d = snap.data();
      callbacks.onProfile({
        uid,
        displayName: String(d.displayName || 'Listener'),
        handle: String(d.handle || 'listener'),
        avatarColor: sanitizeHexColor(d.avatarColor, '#8a2be2'),
      });
    },
    (error) => handleFirestoreError(error, OperationType.GET, `users/${uid}`)
  );

  const unsubPrivate = onSnapshot(
    doc(db, 'users', uid, 'private', 'info'),
    (snap) => {
      if (!snap.exists()) return;
      const d = snap.data();
      callbacks.onPrivateInfo({
        uid,
        email: String(d.email || ''),
        onboardingCompleted: Boolean(d.onboardingCompleted),
        listeningVibe: d.listeningVibe || 'upbeat-hits',
        preferredGenres: Array.isArray(d.preferredGenres)
          ? d.preferredGenres.filter((g): g is string => typeof g === 'string').slice(0, 12)
          : [],
      });
    },
    (error) => handleFirestoreError(error, OperationType.GET, `users/${uid}/private/info`)
  );

  const artistsQuery = query(
    collection(db, 'users', uid, 'preferredArtists'),
    where('ownerId', '==', uid),
    limit(200)
  );
  const unsubArtists = onSnapshot(
    artistsQuery,
    (snapshot) => {
      const items: PreferredArtistItem[] = snapshot.docs
        .map((docSnap) => {
          const d = docSnap.data();
          const ts = d.addedAt instanceof Timestamp ? d.addedAt.toMillis() : Date.now();
          const safeImg = sanitizeUrlForFirestore(typeof d.imageUrl === 'string' ? d.imageUrl : '');
          return {
            name: String(d.name || ''),
            imageUrl: safeImg || undefined,
            genreTag: d.genreTag ? String(d.genreTag) : undefined,
            addedAt: ts,
          };
        })
        .sort((a, b) => b.addedAt - a.addedAt);
      callbacks.onPreferredArtists(items.filter((a) => Boolean(a.name)));
    },
    (error) => handleFirestoreError(error, OperationType.LIST, `users/${uid}/preferredArtists`)
  );

  const likedQuery = query(
    collection(db, 'users', uid, 'likedTracks'),
    where('ownerId', '==', uid),
    limit(200)
  );
  const unsubLiked = onSnapshot(
    likedQuery,
    (snapshot) => {
      const items: UnifiedTrack[] = [...snapshot.docs]
        .sort((a, b) => {
          const tsA = a.data().likedAt instanceof Timestamp ? a.data().likedAt.toMillis() : 0;
          const tsB = b.data().likedAt instanceof Timestamp ? b.data().likedAt.toMillis() : 0;
          return tsB - tsA;
        })
        .map((docSnap) => {
          const d = docSnap.data();
          const safeThumb = sanitizeDisplayUrl(d.thumbnailUrl, VISUAL_ASSETS.defaultLocalCover);
          return {
            id: String(d.id || docSnap.id),
            source: d.source === 'local' ? 'local' : 'youtube',
            youtubeVideoId: d.youtubeVideoId ? String(d.youtubeVideoId) : undefined,
            title: String(d.title || 'Untitled Track'),
            artist: String(d.artist || 'Unknown Artist'),
            albumOrChannel: String(d.albumOrChannel || ''),
            durationSeconds: Number(d.durationSeconds) || 0,
            thumbnailUrl: safeThumb,
          };
        });
      callbacks.onLikedTracks(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, `users/${uid}/likedTracks`)
  );

  const playlistsQuery = query(
    collection(db, 'users', uid, 'playlists'),
    where('ownerId', '==', uid),
    limit(200)
  );
  const unsubPlaylists = onSnapshot(
    playlistsQuery,
    (snapshot) => {
      const items: UserPlaylist[] = [...snapshot.docs]
        .sort((a, b) => {
          const tsA = a.data().updatedAt instanceof Timestamp ? a.data().updatedAt.toMillis() : 0;
          const tsB = b.data().updatedAt instanceof Timestamp ? b.data().updatedAt.toMillis() : 0;
          return tsB - tsA;
        })
        .map((docSnap) => {
          const d = docSnap.data();
          const safeThumb = sanitizeDisplayUrl(d.thumbnailUrl, VISUAL_ASSETS.defaultLocalCover);
          return {
            id: String(d.id || docSnap.id),
            title: String(d.title || 'Untitled Playlist'),
            description: String(d.description || ''),
            privacyStatus: 'private',
            itemCount: Number(d.itemCount) || 0,
            thumbnailUrl: safeThumb,
            origin: 'cloud',
          };
        });
      callbacks.onPlaylists(items);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, `users/${uid}/playlists`)
  );

  return () => {
    unsubProfile();
    unsubPrivate();
    unsubArtists();
    unsubLiked();
    unsubPlaylists();
  };
}

export async function saveCloudLikedTrack(uid: string, track: UnifiedTrack): Promise<void> {
  const trackId = normalizeLikedDocId(track);
  const path = `users/${uid}/likedTracks/${trackId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'likedTracks', trackId), {
      id: trackId,
      ownerId: uid,
      source: track.source === 'local' ? 'local' : 'youtube',
      youtubeVideoId: (track.youtubeVideoId || '').slice(0, 32),
      title: (track.title || 'Untitled Track').trim().slice(0, 200) || 'Untitled Track',
      artist: (track.artist || 'Unknown Artist').trim().slice(0, 140) || 'Unknown Artist',
      albumOrChannel: (track.albumOrChannel || '').trim().slice(0, 140),
      durationSeconds: Math.max(0, Math.min(86400, Number(track.durationSeconds) || 0)),
      thumbnailUrl: sanitizeUrlForFirestore(track.thumbnailUrl),
      likedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function removeCloudLikedTrack(uid: string, track: UnifiedTrack): Promise<void> {
  const trackId = normalizeLikedDocId(track);
  const path = `users/${uid}/likedTracks/${trackId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'likedTracks', trackId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function createCloudPlaylist(
  uid: string,
  params: {
    title: string;
    description: string;
    initialTracks?: UnifiedTrack[];
  }
): Promise<UserPlaylist> {
  const playlistId = sanitizeId(`pl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`, 'pl');
  const path = `users/${uid}/playlists/${playlistId}`;
  const cleanTitle = params.title.trim().slice(0, 120) || 'Untitled Playlist';
  const cleanDescription = params.description.trim().slice(0, 400);
  const tracks = params.initialTracks || [];
  const firstThumb = sanitizeUrlForFirestore(tracks[0]?.thumbnailUrl);

  try {
    await setDoc(doc(db, 'users', uid, 'playlists', playlistId), {
      id: playlistId,
      ownerId: uid,
      title: cleanTitle,
      description: cleanDescription,
      thumbnailUrl: firstThumb,
      itemCount: tracks.length,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    for (let i = 0; i < tracks.length; i++) {
      const t = tracks[i];
      const itemId = sanitizeId(`item_${Date.now().toString(36)}_${i}`, 'item');
      await setDoc(doc(db, 'users', uid, 'playlists', playlistId, 'tracks', itemId), {
        id: itemId,
        ownerId: uid,
        playlistId,
        source: t.source === 'local' ? 'local' : 'youtube',
        youtubeVideoId: (t.youtubeVideoId || '').slice(0, 32),
        title: (t.title || 'Untitled Track').trim().slice(0, 200) || 'Untitled Track',
        artist: (t.artist || 'Unknown Artist').trim().slice(0, 140) || 'Unknown Artist',
        albumOrChannel: (t.albumOrChannel || '').trim().slice(0, 140),
        durationSeconds: Math.max(0, Math.min(86400, Number(t.durationSeconds) || 0)),
        thumbnailUrl: sanitizeUrlForFirestore(t.thumbnailUrl),
        addedAt: serverTimestamp(),
      });
    }

    return {
      id: playlistId,
      title: cleanTitle,
      description: cleanDescription,
      privacyStatus: 'private',
      itemCount: tracks.length,
      thumbnailUrl: firstThumb || VISUAL_ASSETS.defaultLocalCover,
      origin: 'cloud',
      tracks,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateCloudPlaylistMeta(
  uid: string,
  playlistId: string,
  title: string,
  description: string
): Promise<void> {
  const safeId = sanitizeId(playlistId, 'pl');
  const path = `users/${uid}/playlists/${safeId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'playlists', safeId), {
      title: title.trim().slice(0, 120) || 'Untitled Playlist',
      description: description.trim().slice(0, 400),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteCloudPlaylist(uid: string, playlistId: string): Promise<void> {
  const safeId = sanitizeId(playlistId, 'pl');
  const path = `users/${uid}/playlists/${safeId}`;
  try {
    const itemsSnap = await getDocs(
      query(
        collection(db, 'users', uid, 'playlists', safeId, 'tracks'),
        where('ownerId', '==', uid),
        limit(500)
      )
    );
    for (const itemDoc of itemsSnap.docs) {
      await deleteDoc(itemDoc.ref);
    }
    await deleteDoc(doc(db, 'users', uid, 'playlists', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchCloudPlaylistTracks(
  uid: string,
  playlistId: string
): Promise<UnifiedTrack[]> {
  const safeId = sanitizeId(playlistId, 'pl');
  const path = `users/${uid}/playlists/${safeId}/tracks`;
  try {
    const q = query(
      collection(db, 'users', uid, 'playlists', safeId, 'tracks'),
      where('ownerId', '==', uid),
      limit(500)
    );
    const snap = await getDocs(q);
    return [...snap.docs]
      .sort((a, b) => {
        const tsA = a.data().addedAt instanceof Timestamp ? a.data().addedAt.toMillis() : 0;
        const tsB = b.data().addedAt instanceof Timestamp ? b.data().addedAt.toMillis() : 0;
        return tsA - tsB;
      })
      .map((docSnap) => {
        const d = docSnap.data();
        const safeThumb = sanitizeDisplayUrl(d.thumbnailUrl, VISUAL_ASSETS.defaultLocalCover);
        return {
          id: String(d.id || docSnap.id),
          playlistItemId: String(d.id || docSnap.id),
          source: d.source === 'local' ? 'local' : 'youtube',
          youtubeVideoId: d.youtubeVideoId ? String(d.youtubeVideoId) : undefined,
          title: String(d.title || 'Untitled Track'),
          artist: String(d.artist || 'Unknown Artist'),
          albumOrChannel: String(d.albumOrChannel || ''),
          durationSeconds: Number(d.durationSeconds) || 0,
          thumbnailUrl: safeThumb,
        };
      });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function addTrackToCloudPlaylist(
  uid: string,
  playlist: UserPlaylist,
  track: UnifiedTrack
): Promise<UnifiedTrack> {
  const safePlId = sanitizeId(playlist.id, 'pl');
  const itemId = sanitizeId(`item_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`, 'item');
  const path = `users/${uid}/playlists/${safePlId}/tracks/${itemId}`;
  const thumb = sanitizeUrlForFirestore(track.thumbnailUrl);

  try {
    await setDoc(doc(db, 'users', uid, 'playlists', safePlId, 'tracks', itemId), {
      id: itemId,
      ownerId: uid,
      playlistId: safePlId,
      source: track.source === 'local' ? 'local' : 'youtube',
      youtubeVideoId: (track.youtubeVideoId || '').slice(0, 32),
      title: (track.title || 'Untitled Track').trim().slice(0, 200) || 'Untitled Track',
      artist: (track.artist || 'Unknown Artist').trim().slice(0, 140) || 'Unknown Artist',
      albumOrChannel: (track.albumOrChannel || '').trim().slice(0, 140),
      durationSeconds: Math.max(0, Math.min(86400, Number(track.durationSeconds) || 0)),
      thumbnailUrl: thumb,
      addedAt: serverTimestamp(),
    });

    const nextCount = Math.max(1, (playlist.itemCount || 0) + 1);
    const nextThumb =
      playlist.itemCount === 0 || !playlist.thumbnailUrl || playlist.thumbnailUrl.startsWith('data:')
        ? thumb || sanitizeUrlForFirestore(playlist.thumbnailUrl)
        : sanitizeUrlForFirestore(playlist.thumbnailUrl);

    await updateDoc(doc(db, 'users', uid, 'playlists', safePlId), {
      itemCount: nextCount,
      thumbnailUrl: nextThumb,
      updatedAt: serverTimestamp(),
    });

    return {
      ...track,
      id: itemId,
      playlistItemId: itemId,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function removeTrackFromCloudPlaylist(
  uid: string,
  playlist: UserPlaylist,
  itemId: string,
  remainingTracks: UnifiedTrack[]
): Promise<void> {
  const safePlId = sanitizeId(playlist.id, 'pl');
  const safeItemId = sanitizeId(itemId, 'item');
  const path = `users/${uid}/playlists/${safePlId}/tracks/${safeItemId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'playlists', safePlId, 'tracks', safeItemId));
    const nextThumb = sanitizeUrlForFirestore(remainingTracks[0]?.thumbnailUrl);
    await updateDoc(doc(db, 'users', uid, 'playlists', safePlId), {
      itemCount: remainingTracks.length,
      thumbnailUrl: nextThumb,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function syncTastePreferencesToCloud(
  uid: string,
  email: string,
  prefs: UserTastePreferences
): Promise<void> {
  const privPath = `users/${uid}/private/info`;
  const genres = prefs.preferredGenres
    .map((g) => String(g).trim().slice(0, 40))
    .filter(Boolean)
    .slice(0, 12);

  try {
    const privRef = doc(db, 'users', uid, 'private', 'info');
    const privSnap = await getDoc(privRef);
    if (!privSnap.exists()) {
      await setDoc(privRef, {
        uid,
        email: normalizeAccountEmail(email, uid),
        onboardingCompleted: Boolean(prefs.onboardingCompleted),
        listeningVibe: normalizeListeningVibe(prefs.listeningVibe),
        preferredGenres: genres,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(privRef, {
        onboardingCompleted: Boolean(prefs.onboardingCompleted),
        listeningVibe: normalizeListeningVibe(prefs.listeningVibe),
        preferredGenres: genres,
        updatedAt: serverTimestamp(),
      });
    }

    const existingSnap = await getDocs(
      query(
        collection(db, 'users', uid, 'preferredArtists'),
        where('ownerId', '==', uid),
        limit(200)
      )
    );
    const desiredMap = new Map<string, PreferredArtistItem>();
    for (const artist of prefs.preferredArtists.slice(0, 30)) {
      const id = normalizeArtistDocId(artist.name);
      if (!desiredMap.has(id)) desiredMap.set(id, artist);
    }

    for (const existingDoc of existingSnap.docs) {
      if (!desiredMap.has(existingDoc.id)) {
        await deleteDoc(existingDoc.ref);
      }
    }

    const existingIds = new Set(existingSnap.docs.map((d) => d.id));
    for (const [artistId, artist] of desiredMap.entries()) {
      if (!existingIds.has(artistId)) {
        await setDoc(doc(db, 'users', uid, 'preferredArtists', artistId), {
          id: artistId,
          ownerId: uid,
          name: artist.name.trim().slice(0, 80),
          imageUrl: sanitizeUrlForFirestore(artist.imageUrl),
          genreTag: (artist.genreTag || '').trim().slice(0, 48),
          addedAt: serverTimestamp(),
        });
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, privPath);
  }
}

export async function migrateLocalLibraryToCloud(
  uid: string,
  email: string,
  data: {
    likedTracks: UnifiedTrack[];
    playlists: UserPlaylist[];
    tastePreferences: UserTastePreferences;
  }
): Promise<{ importedLikes: number; importedPlaylists: number }> {
  let importedLikes = 0;
  let importedPlaylists = 0;

  try {
    const existingLikesSnap = await getDocs(
      query(
        collection(db, 'users', uid, 'likedTracks'),
        where('ownerId', '==', uid),
        limit(500)
      )
    );
    const existingLikeIds = new Set(existingLikesSnap.docs.map((d) => d.id));

    for (const track of data.likedTracks) {
      const docId = normalizeLikedDocId(track);
      if (!existingLikeIds.has(docId)) {
        await saveCloudLikedTrack(uid, track);
        existingLikeIds.add(docId);
        importedLikes++;
      }
    }

    const existingPlaylistsSnap = await getDocs(
      query(
        collection(db, 'users', uid, 'playlists'),
        where('ownerId', '==', uid),
        limit(500)
      )
    );
    const existingTitles = new Set(
      existingPlaylistsSnap.docs.map((d) => String(d.data().title || '').trim().toLowerCase())
    );

    for (const pl of data.playlists) {
      const titleKey = pl.title.trim().toLowerCase();
      if (!titleKey || existingTitles.has(titleKey)) continue;
      await createCloudPlaylist(uid, {
        title: pl.title,
        description: pl.description,
        initialTracks: (pl.tracks || []).slice(0, 50),
      });
      existingTitles.add(titleKey);
      importedPlaylists++;
    }

    if (
      data.tastePreferences.onboardingCompleted ||
      data.tastePreferences.preferredArtists.length > 0 ||
      data.tastePreferences.preferredGenres.length > 0
    ) {
      await syncTastePreferencesToCloud(uid, email, data.tastePreferences);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
  }

  return { importedLikes, importedPlaylists };
}
