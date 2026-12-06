import { LocalAudioRecord, SongLyricsPayload, UnifiedTrack } from '../types/music';
import { VISUAL_ASSETS } from '../constants/assets';
import { getTrackSignature } from '../utils/formatters';
import { normalizeScopeKey, sanitizeDisplayUrl } from '../utils/security';

const DB_NAME = 'velotune_offline_vault_v1';
const SAFE_IMAGE_MIME_REGEX = /^image\/(jpeg|jpg|png|webp|gif|avif)$/i;
const SAFE_AUDIO_MIME_REGEX = /^audio\/[a-z0-9.+-]+$/i;
const MAX_LOCAL_AUDIO_BYTES = 150 * 1024 * 1024;
const MAX_CACHED_ARTWORK_BYTES = 5 * 1024 * 1024;
const DB_VERSION = 2;
const STORE_NAME = 'audio_tracks';

const objectUrlCache = new Map<string, string>();
const localLoudnessCache = new Map<string, number>();

function buildScopedRecordKey(scopeKey: string, rawKey: string): string {
  const scope = normalizeScopeKey(scopeKey);
  if (rawKey.startsWith(`${scope}::`)) return rawKey;
  return `${scope}::${rawKey}`;
}

function openVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browsing context.'));
      return;
    }
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = request.result;
        const tx = request.transaction;
        let store: IDBObjectStore;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          store = db.createObjectStore(STORE_NAME, { keyPath: 'key' });
          store.createIndex('addedAt', 'addedAt', { unique: false });
          store.createIndex('scopeKey', 'scopeKey', { unique: false });
        } else if (tx) {
          store = tx.objectStore(STORE_NAME);
          if (!store.indexNames.contains('scopeKey')) {
            store.createIndex('scopeKey', 'scopeKey', { unique: false });
          }
          // Strict isolation: purge legacy un-scoped vault records on upgrade from v1
          if (event.oldVersion > 0 && event.oldVersion < 2) {
            store.clear();
          }
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('Failed to open local audio vault.'));
    } catch (err) {
      reject(err);
    }
  });
}

function parseFilenameMetadata(fileName: string): { title: string; artist: string } {
  const withoutExt = fileName.replace(/\.[^/.]+$/, '').replace(/_/g, ' ').trim();
  const parts = withoutExt.split(/\s+[-–—]\s+/);
  if (parts.length >= 2) {
    return {
      artist: parts[0].trim() || 'Local Artist',
      title: parts.slice(1).join(' - ').trim() || withoutExt,
    };
  }
  return {
    artist: 'Offline Vault',
    title: withoutExt || 'Untitled Audio',
  };
}

function probeAudioDuration(file: Blob): Promise<number> {
  if (
    typeof Audio === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    return Promise.resolve(0);
  }
  return new Promise((resolve) => {
    let tempUrl = '';
    const cleanup = () => {
      if (tempUrl) {
        try {
          URL.revokeObjectURL(tempUrl);
        } catch {
          // Ignore revoke errors
        }
        tempUrl = '';
      }
    };

    try {
      tempUrl = URL.createObjectURL(file);
      const audio = new Audio();
      audio.preload = 'metadata';

      const timer = window.setTimeout(() => {
        cleanup();
        resolve(0);
      }, 4000);

      audio.onloadedmetadata = () => {
        window.clearTimeout(timer);
        const dur = Number.isFinite(audio.duration) ? Math.round(audio.duration) : 0;
        cleanup();
        resolve(dur);
      };

      audio.onerror = () => {
        window.clearTimeout(timer);
        cleanup();
        resolve(0);
      };

      audio.src = tempUrl;
    } catch {
      cleanup();
      resolve(0);
    }
  });
}

function sanitizeFilePart(value: string): string {
  return value
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
}

export function buildMp3FileName(title: string, artist: string): string {
  const safeArtist = sanitizeFilePart(artist || '');
  const safeTitle = sanitizeFilePart(title || 'Track');
  if (safeArtist && safeArtist !== 'Offline Vault' && safeArtist !== 'Unknown Artist') {
    return `${safeArtist} - ${safeTitle}.mp3`;
  }
  return `${safeTitle}.mp3`;
}

export function saveBlobToDeviceDownloads(blob: Blob, fileName: string): void {
  const tempUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = tempUrl;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(tempUrl), 4000);
}

async function cacheArtworkForOffline(url: string): Promise<string> {
  const safeUrl = sanitizeDisplayUrl(url, VISUAL_ASSETS.defaultLocalCover, {
    allowRelative: true,
    allowSafeDataImage: true,
  });
  if (!safeUrl || safeUrl.startsWith('data:') || safeUrl.startsWith('/')) {
    return safeUrl || VISUAL_ASSETS.defaultLocalCover;
  }
  try {
    const res = await fetch(`/api/music/artwork?url=${encodeURIComponent(safeUrl)}`);
    if (!res.ok) return safeUrl;
    const blob = await res.blob();
    if (!SAFE_IMAGE_MIME_REGEX.test(blob.type) || blob.size === 0 || blob.size > MAX_CACHED_ARTWORK_BYTES) {
      return safeUrl;
    }
    return await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () =>
        resolve(typeof reader.result === 'string' ? reader.result : safeUrl);
      reader.onerror = () => resolve(safeUrl);
      reader.readAsDataURL(blob);
    });
  } catch {
    return safeUrl;
  }
}

export function mapRecordToUnifiedTrack(record: Omit<LocalAudioRecord, 'audioBlob'>): UnifiedTrack {
  return {
    id: `local_${record.key}`,
    source: 'local',
    youtubeVideoId: record.youtubeVideoId,
    localBlobKey: record.key,
    title: record.title,
    artist: record.artist,
    albumOrChannel: record.album || 'Downloads Vault',
    durationSeconds: record.durationSeconds,
    thumbnailUrl: sanitizeDisplayUrl(record.thumbnailUrl, VISUAL_ASSETS.defaultLocalCover, {
      allowRelative: true,
      allowSafeDataImage: true,
    }),
    sizeBytes: record.sizeBytes,
    mimeType: record.mimeType,
  };
}

export async function listLocalTracks(scopeKey?: string | null): Promise<UnifiedTrack[]> {
  const scope = normalizeScopeKey(scopeKey);
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.indexNames.contains('scopeKey')
      ? store.index('scopeKey').getAll(scope)
      : store.getAll();

    req.onsuccess = () => {
      const records = ((req.result || []) as LocalAudioRecord[]).filter(
        (r) => r.scopeKey === scope
      );
      records.sort((a, b) => b.addedAt - a.addedAt);
      resolve(records.map((r) => mapRecordToUnifiedTrack(r)));
    };
    req.onerror = () => reject(req.error);
  });
}

export async function importLocalAudioFiles(
  files: FileList | File[],
  scopeKey?: string | null
): Promise<UnifiedTrack[]> {
  const scope = normalizeScopeKey(scopeKey);
  const fileArray = Array.from(files).filter(
    (f) =>
      f.size > 0 &&
      f.size <= MAX_LOCAL_AUDIO_BYTES &&
      (f.type.startsWith('audio/') ||
        /\.(mp3|flac|wav|m4a|ogg|aac|opus|webm)$/i.test(f.name))
  );

  if (fileArray.length === 0) return [];

  const recordsToSave: LocalAudioRecord[] = [];
  for (const file of fileArray) {
    const durationSeconds = await probeAudioDuration(file);
    const { title, artist } = parseFilenameMetadata(file.name);
    const rawKey = `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    const key = buildScopedRecordKey(scope, rawKey);
    const safeMime = SAFE_AUDIO_MIME_REGEX.test(file.type) ? file.type : 'audio/mpeg';

    recordsToSave.push({
      key,
      scopeKey: scope,
      title: title.slice(0, 200),
      artist: artist.slice(0, 140),
      album: 'Local Audio File',
      fileName: sanitizeFilePart(file.name) || 'track.mp3',
      mimeType: safeMime,
      sizeBytes: file.size,
      durationSeconds,
      addedAt: Date.now(),
      audioBlob: file,
    });
  }

  const db = await openVaultDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    for (const rec of recordsToSave) {
      store.put(rec);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  return recordsToSave.map((r) => mapRecordToUnifiedTrack(r));
}

export async function saveDownloadedMp3ToVault(
  track: UnifiedTrack,
  mp3Blob: Blob,
  lyrics?: SongLyricsPayload | null,
  scopeKey?: string | null
): Promise<UnifiedTrack> {
  const scope = normalizeScopeKey(scopeKey);
  const [durationProbe, offlineThumb] = await Promise.all([
    track.durationSeconds > 0 ? Promise.resolve(track.durationSeconds) : probeAudioDuration(mp3Blob),
    cacheArtworkForOffline(track.thumbnailUrl),
  ]);

  const rawKey = track.youtubeVideoId
    ? `yt_${track.youtubeVideoId}`
    : `dl_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const key = buildScopedRecordKey(scope, rawKey);

  const record: LocalAudioRecord = {
    key,
    scopeKey: scope,
    title: track.title,
    artist: track.artist,
    album: 'Offline MP3',
    fileName: buildMp3FileName(track.title, track.artist),
    mimeType: 'audio/mpeg',
    sizeBytes: mp3Blob.size,
    durationSeconds: durationProbe || track.durationSeconds || 0,
    addedAt: Date.now(),
    audioBlob: mp3Blob,
    youtubeVideoId: track.youtubeVideoId,
    thumbnailUrl: offlineThumb || VISUAL_ASSETS.defaultLocalCover,
    lyrics: lyrics && lyrics.lines.length > 0 ? lyrics : undefined,
  };

  // Clear stale cached object URL if overwriting an existing key
  const existingUrl = objectUrlCache.get(key);
  if (existingUrl) {
    URL.revokeObjectURL(existingUrl);
    objectUrlCache.delete(key);
  }
  localLoudnessCache.delete(key);

  const db = await openVaultDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  return mapRecordToUnifiedTrack(record);
}

export async function findLocalTrackByVideoIdOrSig(
  videoId?: string,
  title?: string,
  artist?: string,
  scopeKey?: string | null
): Promise<UnifiedTrack | null> {
  const scope = normalizeScopeKey(scopeKey);
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.indexNames.contains('scopeKey')
      ? store.index('scopeKey').getAll(scope)
      : store.getAll();
    req.onsuccess = () => {
      const records = ((req.result || []) as LocalAudioRecord[]).filter(
        (r) => r.scopeKey === scope
      );
      const targetSig = title ? getTrackSignature(title, artist || '') : '';
      const scopedVideoKey = videoId ? buildScopedRecordKey(scope, `yt_${videoId}`) : '';
      const match =
        (videoId &&
          records.find(
            (r) => r.youtubeVideoId === videoId || r.key === scopedVideoKey
          )) ||
        (targetSig
          ? records.find((r) => getTrackSignature(r.title, r.artist) === targetSig)
          : undefined);
      resolve(match ? mapRecordToUnifiedTrack(match) : null);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function getLocalTrackLyrics(
  key: string,
  scopeKey?: string | null
): Promise<SongLyricsPayload | null> {
  const scope = normalizeScopeKey(scopeKey);
  const db = await openVaultDb();
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(key);
    req.onsuccess = () => {
      const record = req.result as LocalAudioRecord | undefined;
      if (!record || record.scopeKey !== scope) {
        resolve(null);
        return;
      }
      resolve(record.lyrics || null);
    };
    req.onerror = () => resolve(null);
  });
}

export async function saveLocalTrackLyrics(
  key: string,
  lyrics: SongLyricsPayload,
  scopeKey?: string | null
): Promise<void> {
  if (!lyrics || lyrics.lines.length === 0) return;
  const scope = normalizeScopeKey(scopeKey);
  const db = await openVaultDb();
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const getReq = store.get(key);
    getReq.onsuccess = () => {
      const record = getReq.result as LocalAudioRecord | undefined;
      if (record && record.scopeKey === scope) {
        record.lyrics = lyrics;
        store.put(record);
      }
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

export async function getLocalAudioObjectUrl(
  key: string,
  scopeKey?: string | null
): Promise<string | null> {
  const scope = normalizeScopeKey(scopeKey);
  if (!key.startsWith(`${scope}::`)) {
    return null;
  }
  const cached = objectUrlCache.get(key);
  if (cached) return cached;

  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(key);

    req.onsuccess = () => {
      const record = req.result as LocalAudioRecord | undefined;
      if (!record?.audioBlob || record.scopeKey !== scope) {
        resolve(null);
        return;
      }
      const objectUrl = URL.createObjectURL(record.audioBlob);
      objectUrlCache.set(key, objectUrl);
      resolve(objectUrl);
    };
    req.onerror = () => reject(req.error);
  });
}

/**
 * Measures integrated gated loudness (approximate ITU-R BS.1770 LUFS) of a local audio file
 * across 32 evenly spaced 400ms blocks so offline tracks normalize seamlessly alongside streams.
 */
export async function measureLocalTrackLoudnessLufs(
  key: string,
  scopeKey?: string | null
): Promise<number | null> {
  const scope = normalizeScopeKey(scopeKey);
  if (!key.startsWith(`${scope}::`)) return null;

  const cached = localLoudnessCache.get(key);
  if (typeof cached === 'number') return cached;

  const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
  if (!AudioCtx) return null;

  let decodeCtx: AudioContext | null = null;
  try {
    const db = await openVaultDb();
    const record = await new Promise<LocalAudioRecord | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve(req.result as LocalAudioRecord | undefined);
      req.onerror = () => reject(req.error);
    });

    if (!record?.audioBlob || record.scopeKey !== scope) return null;

    const rawBuf = await record.audioBlob.arrayBuffer();
    decodeCtx = new AudioCtx();
    const audioBuffer = await decodeCtx.decodeAudioData(rawBuf.slice(0));

    const numChannels = audioBuffer.numberOfChannels;
    const totalSamples = audioBuffer.length;
    const sampleRate = audioBuffer.sampleRate || 44100;
    if (numChannels === 0 || totalSamples < sampleRate * 0.5) {
      return null;
    }

    const windowSamples = Math.min(totalSamples, Math.floor(sampleRate * 0.4));
    const windowCount = Math.min(32, Math.max(1, Math.floor(totalSamples / windowSamples)));
    const step =
      windowCount > 1
        ? Math.floor((totalSamples - windowSamples) / (windowCount - 1))
        : 0;

    const channelData: Float32Array[] = [];
    for (let ch = 0; ch < numChannels; ch++) {
      channelData.push(audioBuffer.getChannelData(ch));
    }

    const blockEnergies: number[] = [];
    for (let w = 0; w < windowCount; w++) {
      const start = w * step;
      let sumSq = 0;
      let count = 0;
      for (let i = start; i < start + windowSamples; i += 4) {
        let frameEnergy = 0;
        for (let ch = 0; ch < numChannels; ch++) {
          const s = channelData[ch][i] || 0;
          frameEnergy += s * s;
        }
        sumSq += frameEnergy / numChannels;
        count++;
      }
      if (count > 0) {
        const meanSq = sumSq / count;
        const blockDb = 10 * Math.log10(Math.max(1e-10, meanSq)) - 0.691;
        if (blockDb > -60) {
          blockEnergies.push(meanSq);
        }
      }
    }

    if (blockEnergies.length === 0) return null;

    const ungatedMean =
      blockEnergies.reduce((acc, v) => acc + v, 0) / blockEnergies.length;
    const relativeGateLinear = ungatedMean * 0.1;
    const gatedBlocks = blockEnergies.filter((e) => e >= relativeGateLinear);
    const finalMean =
      (gatedBlocks.length > 0 ? gatedBlocks : blockEnergies).reduce((acc, v) => acc + v, 0) /
      (gatedBlocks.length > 0 ? gatedBlocks.length : blockEnergies.length);

    const integratedLufs = Math.max(
      -32,
      Math.min(-3, Math.round((10 * Math.log10(Math.max(1e-10, finalMean)) - 0.691) * 10) / 10)
    );
    localLoudnessCache.set(key, integratedLufs);
    return integratedLufs;
  } catch {
    return null;
  } finally {
    if (decodeCtx) {
      decodeCtx.close().catch(() => {});
    }
  }
}

export async function updateLocalTrackMetadata(
  key: string,
  title: string,
  artist: string,
  scopeKey?: string | null
): Promise<void> {
  const scope = normalizeScopeKey(scopeKey);
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const getReq = store.get(key);

    getReq.onsuccess = () => {
      const record = getReq.result as LocalAudioRecord | undefined;
      if (!record || record.scopeKey !== scope) {
        resolve();
        return;
      }
      record.title = title.trim().slice(0, 200) || record.title;
      record.artist = artist.trim().slice(0, 140) || record.artist;
      store.put(record);
    };

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function exportLocalTrackToDisk(
  key: string,
  scopeKey?: string | null
): Promise<void> {
  const scope = normalizeScopeKey(scopeKey);
  const db = await openVaultDb();
  const record = await new Promise<LocalAudioRecord | undefined>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(key);
    req.onsuccess = () => resolve(req.result as LocalAudioRecord | undefined);
    req.onerror = () => reject(req.error);
  });

  if (!record?.audioBlob || record.scopeKey !== scope) return;
  const isMp3 = record.mimeType === 'audio/mpeg' || /\.mp3$/i.test(record.fileName || '');
  const fileName = isMp3
    ? buildMp3FileName(record.title, record.artist)
    : record.fileName || buildMp3FileName(record.title, record.artist);
  saveBlobToDeviceDownloads(record.audioBlob, fileName);
}

export async function deleteLocalTrack(
  key: string,
  scopeKey?: string | null
): Promise<void> {
  const scope = normalizeScopeKey(scopeKey);
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const getReq = store.get(key);

    getReq.onsuccess = () => {
      const record = getReq.result as LocalAudioRecord | undefined;
      if (!record || record.scopeKey !== scope) return;
      const cachedUrl = objectUrlCache.get(key);
      if (cachedUrl) {
        URL.revokeObjectURL(cachedUrl);
        objectUrlCache.delete(key);
      }
      localLoudnessCache.delete(key);
      store.delete(key);
    };

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export function revokeScopedObjectUrls(scopeKey?: string | null): void {
  const scope = normalizeScopeKey(scopeKey);
  for (const [key, url] of objectUrlCache.entries()) {
    if (!scopeKey || key.startsWith(`${scope}::`)) {
      URL.revokeObjectURL(url);
      objectUrlCache.delete(key);
      localLoudnessCache.delete(key);
    }
  }
}

export async function clearAllLocalTracks(scopeKey?: string | null): Promise<void> {
  const scope = normalizeScopeKey(scopeKey);
  revokeScopedObjectUrls(scope);

  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.indexNames.contains('scopeKey')
      ? store.index('scopeKey').getAll(scope)
      : store.getAll();

    req.onsuccess = () => {
      const records = (req.result || []) as LocalAudioRecord[];
      for (const rec of records) {
        if (rec.scopeKey === scope) {
          store.delete(rec.key);
        }
      }
    };

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

