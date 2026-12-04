import { UnifiedTrack, UserPlaylist } from '../types/music';
import { VISUAL_ASSETS } from '../constants/assets';
import { cleanYouTubeMusicMetadata, getTrackSignature } from '../utils/formatters';

const DB_NAME = 'velotune_library_store_v1';
const DB_VERSION = 4;
const LIKED_STORE = 'liked_songs';
const PLAYLIST_STORE = 'local_playlists';
const PROFILE_LIKED_STORE = 'profile_liked_songs';
const PROFILE_PLAYLIST_STORE = 'profile_playlists';
const RECENT_STORE = 'recently_played';
const DOWNLOADS_STORE = 'saved_downloads';
const MAX_RECENT_ITEMS = 24;

interface ProfileLikedEntry {
  scopedId: string;
  profileId: string;
  track: UnifiedTrack;
}

interface ProfilePlaylistEntry {
  scopedId: string;
  profileId: string;
  playlist: UserPlaylist;
}

interface RecentHistoryEntry {
  historyKey: string;
  signature: string;
  playedAt: number;
  track: UnifiedTrack;
}

interface SavedDownloadEntry {
  downloadKey: string;
  signature: string;
  savedAt: number;
  track: UnifiedTrack;
}

function getHistoryKey(track: UnifiedTrack): string {
  if (track.source === 'local' && track.localBlobKey) {
    return `local_${track.localBlobKey}`;
  }
  if (track.youtubeVideoId) {
    return `yt_${track.youtubeVideoId}`;
  }
  return `id_${track.id}`;
}

function normalizeRecentTrack(track: UnifiedTrack): UnifiedTrack {
  if (track.source !== 'youtube') return track;
  const cleaned = cleanYouTubeMusicMetadata(track.title, track.artist);
  return {
    ...track,
    id: track.youtubeVideoId ? `yt_${track.youtubeVideoId}` : track.id,
    title: cleaned.title || track.title,
    artist: cleaned.artist || track.artist,
    albumOrChannel: '',
    categoryId: track.categoryId || '10',
  };
}

async function cacheCoverArtworkAsDataUrl(url: string): Promise<string> {
  if (!url || url.startsWith('data:') || url.startsWith('/')) return url;
  try {
    const res = await fetch(`/api/music/artwork?url=${encodeURIComponent(url)}`);
    if (!res.ok) return url;
    const blob = await res.blob();
    return await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () =>
        resolve(typeof reader.result === 'string' ? reader.result : url);
      reader.onerror = () => resolve(url);
      reader.readAsDataURL(blob);
    });
  } catch {
    return url;
  }
}

function openLibraryDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(LIKED_STORE)) {
        db.createObjectStore(LIKED_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(PLAYLIST_STORE)) {
        db.createObjectStore(PLAYLIST_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(PROFILE_LIKED_STORE)) {
        db.createObjectStore(PROFILE_LIKED_STORE, { keyPath: 'scopedId' });
      }
      if (!db.objectStoreNames.contains(PROFILE_PLAYLIST_STORE)) {
        db.createObjectStore(PROFILE_PLAYLIST_STORE, { keyPath: 'scopedId' });
      }
      if (!db.objectStoreNames.contains(RECENT_STORE)) {
        db.createObjectStore(RECENT_STORE, { keyPath: 'historyKey' });
      }
      if (!db.objectStoreNames.contains(DOWNLOADS_STORE)) {
        db.createObjectStore(DOWNLOADS_STORE, { keyPath: 'downloadKey' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function isNamedLocalProfile(profileId?: string | null): profileId is string {
  return Boolean(profileId && profileId !== 'guest');
}

export async function getSavedLocalLikedTracks(profileId?: string | null): Promise<UnifiedTrack[]> {
  const db = await openLibraryDb();
  if (isNamedLocalProfile(profileId)) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(PROFILE_LIKED_STORE, 'readonly');
      const req = tx.objectStore(PROFILE_LIKED_STORE).getAll();
      req.onsuccess = () => {
        const entries = (req.result || []) as ProfileLikedEntry[];
        resolve(entries.filter((e) => e.profileId === profileId).map((e) => e.track));
      };
      req.onerror = () => reject(req.error);
    });
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction(LIKED_STORE, 'readonly');
    const req = tx.objectStore(LIKED_STORE).getAll();
    req.onsuccess = () => resolve((req.result || []) as UnifiedTrack[]);
    req.onerror = () => reject(req.error);
  });
}

export async function saveLocalLikedTrack(
  track: UnifiedTrack,
  profileId?: string | null
): Promise<void> {
  const db = await openLibraryDb();
  const normalized: UnifiedTrack = {
    ...track,
    id: track.youtubeVideoId ? `yt_${track.youtubeVideoId}` : track.id,
    categoryId: track.categoryId || '10',
  };
  if (isNamedLocalProfile(profileId)) {
    const entry: ProfileLikedEntry = {
      scopedId: `${profileId}::${normalized.id}`,
      profileId,
      track: normalized,
    };
    return new Promise((resolve, reject) => {
      const tx = db.transaction(PROFILE_LIKED_STORE, 'readwrite');
      tx.objectStore(PROFILE_LIKED_STORE).put(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction(LIKED_STORE, 'readwrite');
    tx.objectStore(LIKED_STORE).put(normalized);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function removeLocalLikedTrack(
  videoIdOrTrackId: string,
  profileId?: string | null
): Promise<void> {
  const db = await openLibraryDb();
  if (isNamedLocalProfile(profileId)) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(PROFILE_LIKED_STORE, 'readwrite');
      const store = tx.objectStore(PROFILE_LIKED_STORE);
      store.delete(`${profileId}::${videoIdOrTrackId}`);
      store.delete(`${profileId}::yt_${videoIdOrTrackId}`);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction(LIKED_STORE, 'readwrite');
    const store = tx.objectStore(LIKED_STORE);
    store.delete(videoIdOrTrackId);
    store.delete(`yt_${videoIdOrTrackId}`);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getSavedLocalPlaylists(profileId?: string | null): Promise<UserPlaylist[]> {
  const db = await openLibraryDb();
  if (isNamedLocalProfile(profileId)) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(PROFILE_PLAYLIST_STORE, 'readonly');
      const req = tx.objectStore(PROFILE_PLAYLIST_STORE).getAll();
      req.onsuccess = () => {
        const entries = (req.result || []) as ProfilePlaylistEntry[];
        resolve(entries.filter((e) => e.profileId === profileId).map((e) => e.playlist));
      };
      req.onerror = () => reject(req.error);
    });
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PLAYLIST_STORE, 'readonly');
    const req = tx.objectStore(PLAYLIST_STORE).getAll();
    req.onsuccess = () => resolve((req.result || []) as UserPlaylist[]);
    req.onerror = () => reject(req.error);
  });
}

export async function saveLocalPlaylist(
  playlist: UserPlaylist,
  profileId?: string | null
): Promise<UserPlaylist> {
  const db = await openLibraryDb();
  const tracks = playlist.tracks || [];
  const normalized: UserPlaylist = {
    ...playlist,
    origin: 'local',
    itemCount: tracks.length,
    thumbnailUrl:
      tracks[0]?.thumbnailUrl || playlist.thumbnailUrl || VISUAL_ASSETS.defaultLocalCover,
    tracks,
  };
  if (isNamedLocalProfile(profileId)) {
    const entry: ProfilePlaylistEntry = {
      scopedId: `${profileId}::${normalized.id}`,
      profileId,
      playlist: normalized,
    };
    return new Promise((resolve, reject) => {
      const tx = db.transaction(PROFILE_PLAYLIST_STORE, 'readwrite');
      tx.objectStore(PROFILE_PLAYLIST_STORE).put(entry);
      tx.oncomplete = () => resolve(normalized);
      tx.onerror = () => reject(tx.error);
    });
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PLAYLIST_STORE, 'readwrite');
    tx.objectStore(PLAYLIST_STORE).put(normalized);
    tx.oncomplete = () => resolve(normalized);
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteSavedLocalPlaylist(
  playlistId: string,
  profileId?: string | null
): Promise<void> {
  const db = await openLibraryDb();
  if (isNamedLocalProfile(profileId)) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(PROFILE_PLAYLIST_STORE, 'readwrite');
      tx.objectStore(PROFILE_PLAYLIST_STORE).delete(`${profileId}::${playlistId}`);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PLAYLIST_STORE, 'readwrite');
    tx.objectStore(PLAYLIST_STORE).delete(playlistId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function migrateGuestLibraryToProfile(profileId: string): Promise<void> {
  if (!isNamedLocalProfile(profileId)) return;
  try {
    const [guestLikes, guestPlaylists] = await Promise.all([
      getSavedLocalLikedTracks('guest'),
      getSavedLocalPlaylists('guest'),
    ]);
    await Promise.all([
      ...guestLikes.map((track) => saveLocalLikedTrack(track, profileId)),
      ...guestPlaylists.map((playlist) => saveLocalPlaylist(playlist, profileId)),
    ]);
  } catch {
    // Ignore IndexedDB migration issues
  }
}

export async function getRecentlyPlayedTracks(limit = 20): Promise<UnifiedTrack[]> {
  const db = await openLibraryDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(RECENT_STORE, 'readonly');
    const req = tx.objectStore(RECENT_STORE).getAll();
    req.onsuccess = () => {
      const entries = ((req.result || []) as RecentHistoryEntry[]).sort(
        (a, b) => b.playedAt - a.playedAt
      );
      resolve(entries.slice(0, limit).map((e) => e.track));
    };
    req.onerror = () => reject(req.error);
  });
}

export async function recordRecentlyPlayedTrack(
  rawTrack: UnifiedTrack,
  limit = 20
): Promise<UnifiedTrack[]> {
  const db = await openLibraryDb();
  const normalized = normalizeRecentTrack(rawTrack);
  const historyKey = getHistoryKey(normalized);
  const signature = getTrackSignature(normalized.title, normalized.artist);
  const now = Date.now();

  return new Promise((resolve, reject) => {
    const tx = db.transaction(RECENT_STORE, 'readwrite');
    const store = tx.objectStore(RECENT_STORE);
    const getAllReq = store.getAll();

    getAllReq.onsuccess = () => {
      const existing = (getAllReq.result || []) as RecentHistoryEntry[];
      const kept: RecentHistoryEntry[] = [];

      for (const entry of existing) {
        if (entry.historyKey === historyKey || entry.signature === signature) {
          store.delete(entry.historyKey);
        } else {
          kept.push(entry);
        }
      }

      const freshEntry: RecentHistoryEntry = {
        historyKey,
        signature,
        playedAt: now,
        track: normalized,
      };
      store.put(freshEntry);

      const combined = [freshEntry, ...kept].sort((a, b) => b.playedAt - a.playedAt);
      if (combined.length > MAX_RECENT_ITEMS) {
        for (const stale of combined.slice(MAX_RECENT_ITEMS)) {
          store.delete(stale.historyKey);
        }
      }

      const finalTracks = combined.slice(0, limit).map((e) => e.track);
      tx.oncomplete = () => resolve(finalTracks);
    };

    tx.onerror = () => reject(tx.error);
  });
}

export async function removeRecentlyPlayedTrack(
  targetTrack: UnifiedTrack,
  limit = 20
): Promise<UnifiedTrack[]> {
  const db = await openLibraryDb();
  const targetKey = getHistoryKey(targetTrack);
  const targetSig = getTrackSignature(targetTrack.title, targetTrack.artist);

  return new Promise((resolve, reject) => {
    const tx = db.transaction(RECENT_STORE, 'readwrite');
    const store = tx.objectStore(RECENT_STORE);
    const getAllReq = store.getAll();

    getAllReq.onsuccess = () => {
      const existing = (getAllReq.result || []) as RecentHistoryEntry[];
      const remaining: RecentHistoryEntry[] = [];

      for (const entry of existing) {
        if (entry.historyKey === targetKey || entry.signature === targetSig) {
          store.delete(entry.historyKey);
        } else {
          remaining.push(entry);
        }
      }

      remaining.sort((a, b) => b.playedAt - a.playedAt);
      const finalTracks = remaining.slice(0, limit).map((e) => e.track);
      tx.oncomplete = () => resolve(finalTracks);
    };

    tx.onerror = () => reject(tx.error);
  });
}

export async function clearRecentlyPlayedTracks(): Promise<void> {
  const db = await openLibraryDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(RECENT_STORE, 'readwrite');
    tx.objectStore(RECENT_STORE).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// Persistent Saved Downloads Store (for songs downloaded directly inside VeloTune)
export async function getSavedDownloadedTracks(): Promise<UnifiedTrack[]> {
  const db = await openLibraryDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DOWNLOADS_STORE, 'readonly');
    const req = tx.objectStore(DOWNLOADS_STORE).getAll();
    req.onsuccess = () => {
      const entries = ((req.result || []) as SavedDownloadEntry[]).sort(
        (a, b) => b.savedAt - a.savedAt
      );
      resolve(entries.map((e) => e.track));
    };
    req.onerror = () => reject(req.error);
  });
}

export async function saveDownloadedTrack(rawTrack: UnifiedTrack): Promise<UnifiedTrack> {
  const normalized = normalizeRecentTrack(rawTrack);
  const cachedThumb = await cacheCoverArtworkAsDataUrl(normalized.thumbnailUrl);
  const savedTrack: UnifiedTrack = {
    ...normalized,
    thumbnailUrl: cachedThumb || normalized.thumbnailUrl,
  };
  const downloadKey = getHistoryKey(savedTrack);
  const signature = getTrackSignature(savedTrack.title, savedTrack.artist);
  const db = await openLibraryDb();

  return new Promise((resolve, reject) => {
    const tx = db.transaction(DOWNLOADS_STORE, 'readwrite');
    const store = tx.objectStore(DOWNLOADS_STORE);
    const getAllReq = store.getAll();

    getAllReq.onsuccess = () => {
      const existing = (getAllReq.result || []) as SavedDownloadEntry[];
      for (const entry of existing) {
        if (entry.downloadKey === downloadKey || entry.signature === signature) {
          store.delete(entry.downloadKey);
        }
      }
      store.put({
        downloadKey,
        signature,
        savedAt: Date.now(),
        track: savedTrack,
      } satisfies SavedDownloadEntry);
    };

    tx.oncomplete = () => resolve(savedTrack);
    tx.onerror = () => reject(tx.error);
  });
}

export async function removeDownloadedTrack(targetTrack: UnifiedTrack): Promise<void> {
  const db = await openLibraryDb();
  const targetKey = getHistoryKey(targetTrack);
  const targetSig = getTrackSignature(targetTrack.title, targetTrack.artist);

  return new Promise((resolve, reject) => {
    const tx = db.transaction(DOWNLOADS_STORE, 'readwrite');
    const store = tx.objectStore(DOWNLOADS_STORE);
    const getAllReq = store.getAll();

    getAllReq.onsuccess = () => {
      const existing = (getAllReq.result || []) as SavedDownloadEntry[];
      for (const entry of existing) {
        if (entry.downloadKey === targetKey || entry.signature === targetSig) {
          store.delete(entry.downloadKey);
        }
      }
    };

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearSavedDownloadedTracks(): Promise<void> {
  const db = await openLibraryDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DOWNLOADS_STORE, 'readwrite');
    tx.objectStore(DOWNLOADS_STORE).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearAllLocalLibrary(profileId?: string | null): Promise<void> {
  const db = await openLibraryDb();
  if (isNamedLocalProfile(profileId)) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction([PROFILE_LIKED_STORE, PROFILE_PLAYLIST_STORE], 'readwrite');
      const likedStore = tx.objectStore(PROFILE_LIKED_STORE);
      const plStore = tx.objectStore(PROFILE_PLAYLIST_STORE);

      const req1 = likedStore.getAll();
      req1.onsuccess = () => {
        for (const entry of (req1.result || []) as ProfileLikedEntry[]) {
          if (entry.profileId === profileId) likedStore.delete(entry.scopedId);
        }
      };

      const req2 = plStore.getAll();
      req2.onsuccess = () => {
        for (const entry of (req2.result || []) as ProfilePlaylistEntry[]) {
          if (entry.profileId === profileId) plStore.delete(entry.scopedId);
        }
      };

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction([LIKED_STORE, PLAYLIST_STORE], 'readwrite');
    tx.objectStore(LIKED_STORE).clear();
    tx.objectStore(PLAYLIST_STORE).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
