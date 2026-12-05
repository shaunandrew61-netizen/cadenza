import {
  ArtistCatalogItem,
  ForYouFeedPayload,
  HomeCatalogFeeds,
  ListeningVibeId,
  SongLyricsPayload,
  UnifiedTrack,
  UserPlaylist,
} from '../types/music';
import { VISUAL_ASSETS } from '../constants/assets';
import { sanitizeDisplayUrl } from '../utils/security';

// Public Server-Side Music Catalog Endpoints (Zero Google OAuth Coupling)
export async function fetchPublicTrendingMusic(): Promise<UnifiedTrack[]> {
  const res = await fetch('/api/music/trending');
  if (!res.ok) {
    throw new Error('Could not load trending music catalog');
  }
  const data = await res.json();
  return (data.tracks || []) as UnifiedTrack[];
}

export async function fetchHomeCatalogFeeds(
  preferredArtists: string[] = [],
  preferredGenres: string[] = [],
  listeningVibe?: ListeningVibeId
): Promise<HomeCatalogFeeds> {
  try {
    const params = new URLSearchParams();
    if (preferredArtists.length > 0) {
      params.set('artists', preferredArtists.slice(0, 4).join(','));
    }
    if (preferredGenres.length > 0) {
      params.set('genres', preferredGenres.slice(0, 4).join(','));
    }
    if (listeningVibe) {
      params.set('vibe', listeningVibe);
    }
    const qs = params.toString();
    const res = await fetch(qs ? `/api/music/home-feeds?${qs}` : '/api/music/home-feeds');
    if (res.ok) {
      const data = await res.json();
      return {
        featured: (data.featured || []) as UnifiedTrack[],
        trending: (data.trending || []) as UnifiedTrack[],
        newReleases: (data.newReleases || []) as UnifiedTrack[],
        rnbAfro: (data.rnbAfro || []) as UnifiedTrack[],
        chillElectronic: (data.chillElectronic || []) as UnifiedTrack[],
      };
    }
  } catch {
    // Graceful fallback below
  }

  const fallback = await fetchPublicTrendingMusic();
  return {
    featured: fallback.slice(0, 6),
    trending: fallback.slice(6, 18),
    newReleases: fallback.slice(18, 26),
    rnbAfro: [],
    chillElectronic: [],
  };
}

export async function fetchPersonalizedForYouFeed(
  topArtists: string[],
  excludeVideoIds: string[] = [],
  preferredGenres: string[] = [],
  listeningVibe?: ListeningVibeId,
  refreshStep = 0
): Promise<ForYouFeedPayload> {
  const params = new URLSearchParams();
  if (topArtists.length > 0) {
    params.set('artists', topArtists.slice(0, 5).join(','));
  }
  if (preferredGenres.length > 0) {
    params.set('genres', preferredGenres.slice(0, 4).join(','));
  }
  if (listeningVibe) {
    params.set('vibe', listeningVibe);
  }
  if (excludeVideoIds.length > 0) {
    params.set('exclude', excludeVideoIds.slice(0, 20).join(','));
  }
  if (refreshStep > 0) {
    params.set('refresh', String(refreshStep));
  }
  const res = await fetch(`/api/music/for-you?${params.toString()}`);
  if (!res.ok) {
    throw new Error('Could not load personalized picks');
  }
  const data = await res.json();
  return {
    recommended: (data.recommended || []) as UnifiedTrack[],
    spotlightArtist: data.spotlightArtist || null,
    spotlightTracks: (data.spotlightTracks || []) as UnifiedTrack[],
  };
}

const artistPortraitMemoryCache = new Map<string, string>();

export function getCachedArtistPortrait(name: string): string | undefined {
  return artistPortraitMemoryCache.get(name.trim().toLowerCase());
}

export async function fetchArtistsMetadata(names: string[]): Promise<Record<string, string>> {
  const uncached = Array.from(
    new Set(
      names
        .map((n) => n.trim())
        .filter((n) => n.length > 0 && !artistPortraitMemoryCache.has(n.toLowerCase()))
    )
  );

  if (uncached.length > 0) {
    try {
      const params = new URLSearchParams({ names: uncached.slice(0, 30).join(',') });
      const res = await fetch(`/api/music/artists-meta?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        const map = (data?.artists || {}) as Record<string, string>;
        for (const [k, url] of Object.entries(map)) {
          const safeUrl = sanitizeDisplayUrl(url, '', { allowRelative: false });
          if (safeUrl) artistPortraitMemoryCache.set(k.toLowerCase(), safeUrl);
        }
      }
    } catch {
      // Ignore network hiccup
    }
  }

  const out: Record<string, string> = {};
  for (const name of names) {
    const key = name.trim().toLowerCase();
    const url = artistPortraitMemoryCache.get(key);
    if (url) out[key] = url;
  }
  return out;
}

export async function searchCatalogArtists(
  query: string,
  limit = 10
): Promise<ArtistCatalogItem[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const params = new URLSearchParams({
    q: trimmed,
    limit: String(limit),
  });
  const res = await fetch(`/api/music/artist-search?${params.toString()}`);
  if (!res.ok) return [];
  const data = await res.json();
  const artists = (Array.isArray(data?.artists) ? data.artists : []) as ArtistCatalogItem[];
  return artists.map((item) => {
    const safeUrl = sanitizeDisplayUrl(item.imageUrl, '', { allowRelative: false });
    if (item.name && safeUrl) {
      artistPortraitMemoryCache.set(item.name.toLowerCase(), safeUrl);
    }
    return {
      ...item,
      imageUrl: safeUrl || undefined,
    };
  });
}

export async function fetchTrackLyrics(
  title: string,
  artist: string,
  durationSeconds = 0
): Promise<SongLyricsPayload> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { synced: false, sourceLabel: 'Offline', lines: [] };
  }
  const params = new URLSearchParams({
    title: title.trim(),
    artist: artist.trim(),
    duration: String(Math.round(durationSeconds || 0)),
  });
  const res = await fetch(`/api/music/lyrics?${params.toString()}`);
  if (!res.ok) {
    return { synced: false, sourceLabel: 'Unavailable', lines: [] };
  }
  const data = await res.json();
  return {
    synced: Boolean(data.synced),
    sourceLabel: data.sourceLabel || 'Lyrics',
    lines: Array.isArray(data.lines) ? data.lines : [],
  };
}

export function buildMp3DownloadUrl(
  videoId: string,
  title: string,
  artist: string
): string {
  const cleanId = videoId.trim();
  if (!/^[a-zA-Z0-9_-]{11}$/.test(cleanId)) {
    throw new Error('Invalid track identifier for MP3 download');
  }
  const params = new URLSearchParams({
    videoId: cleanId,
    title: title.trim().slice(0, 120),
    artist: artist.trim().slice(0, 80),
  });
  return `/api/music/download?${params.toString()}`;
}

export async function downloadTrackAsMp3Blob(
  videoId: string,
  title: string,
  artist: string
): Promise<Blob> {
  const res = await fetch(buildMp3DownloadUrl(videoId, title, artist));
  if (!res.ok) {
    const errPayload = await res.json().catch(() => ({}));
    throw new Error(errPayload?.error || 'Could not download MP3 audio');
  }
  const blob = await res.blob();
  if (!blob || blob.size < 1024) {
    throw new Error('Downloaded MP3 stream was empty');
  }
  return blob.type === 'audio/mpeg' ? blob : new Blob([blob], { type: 'audio/mpeg' });
}

const trackLoudnessMemoryCache = new Map<string, number | null>();

export async function fetchTrackLoudnessLufs(
  title: string,
  artist: string
): Promise<number | null> {
  const cleanTitle = title.trim();
  const cleanArtist = artist.trim();
  if (!cleanTitle) return null;

  const cacheKey = `${cleanArtist.toLowerCase()}::${cleanTitle.toLowerCase()}`;
  if (trackLoudnessMemoryCache.has(cacheKey)) {
    return trackLoudnessMemoryCache.get(cacheKey) ?? null;
  }

  try {
    const params = new URLSearchParams({
      title: cleanTitle,
      artist: cleanArtist,
    });
    const res = await fetch(`/api/music/track-loudness?${params.toString()}`);
    if (!res.ok) return null;
    const data = await res.json();
    const val =
      typeof data?.integratedLufs === 'number' && Number.isFinite(data.integratedLufs)
        ? data.integratedLufs
        : null;
    trackLoudnessMemoryCache.set(cacheKey, val);
    return val;
  } catch {
    return null;
  }
}

export async function searchPublicCatalogMusic(
  query: string,
  maxResults = 24
): Promise<UnifiedTrack[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const params = new URLSearchParams({
    q: trimmed,
    limit: String(maxResults),
  });
  const url = `/api/music/search?${params.toString()}`;

  let lastError: Error | null = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        return (data.tracks || []) as UnifiedTrack[];
      }
      const errBody = await res.json().catch(() => ({}));
      lastError = new Error(errBody?.error || 'Music catalog search failed');
      if (res.status < 500) {
        break;
      }
    } catch (err) {
      lastError = err instanceof Error ? err : new Error('Music catalog search failed');
    }
    if (attempt === 0) {
      await new Promise((r) => setTimeout(r, 350));
    }
  }

  throw lastError || new Error('Music catalog search failed');
}

export async function importPublicPlaylistByUrl(urlOrId: string): Promise<UserPlaylist> {
  const params = new URLSearchParams({ list: urlOrId.trim() });
  const res = await fetch(`/api/music/playlist?${params.toString()}`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || 'Could not import playlist link.');
  }
  const tracks = (data.tracks || []) as UnifiedTrack[];
  return {
    id: `local_import_${data.id}_${Date.now().toString(36)}`,
    title: data.title || 'Imported Playlist',
    description: data.description || 'Imported Playlist',
    privacyStatus: 'unlisted',
    itemCount: tracks.length,
    thumbnailUrl: data.thumbnailUrl || tracks[0]?.thumbnailUrl || VISUAL_ASSETS.defaultLocalCover,
    origin: 'local',
    tracks,
  };
}

export async function fetchTrendingMusic(): Promise<UnifiedTrack[]> {
  return fetchPublicTrendingMusic();
}

export async function searchYouTubeMusic(
  query: string,
  maxResults = 24
): Promise<UnifiedTrack[]> {
  return searchPublicCatalogMusic(query, maxResults);
}

export async function searchAlternativePlayableTrack(
  title: string,
  artist: string,
  excludeVideoId?: string
): Promise<UnifiedTrack | null> {
  const results = await searchPublicCatalogMusic(`${artist} ${title} official audio topic`, 6);
  const candidate = results.find((r) => r.youtubeVideoId && r.youtubeVideoId !== excludeVideoId);
  return candidate || null;
}
