import {
  ListeningVibeId,
  PreferredArtistItem,
  TasteProfile,
  UnifiedTrack,
  UserPlaylist,
  UserTastePreferences,
} from '../types/music';
import { TASTE_GENRE_OPTIONS } from '../constants/assets';

const LEGACY_TASTE_STORAGE_KEY = 'velotune_taste_prefs_v1';
const TASTE_STORAGE_PREFIX = 'sonara_taste_prefs_v1';

function getTasteStorageKey(scopeKey?: string): string {
  if (!scopeKey || scopeKey === 'guest') return TASTE_STORAGE_PREFIX;
  return `${TASTE_STORAGE_PREFIX}_${scopeKey}`;
}

const IGNORED_ARTISTS = new Set([
  'unknown artist',
  'offline vault',
  'local artist',
  'various artists',
  'youtube music',
]);

const VALID_VIBES: Set<ListeningVibeId> = new Set([
  'upbeat-hits',
  'late-night-chill',
  'deep-discovery',
  'focus-flow',
]);

export const DEFAULT_TASTE_PREFERENCES: UserTastePreferences = {
  onboardingCompleted: false,
  preferredGenres: [],
  preferredArtists: [],
  listeningVibe: 'upbeat-hits',
};

export function loadTastePreferences(scopeKey?: string): UserTastePreferences {
  try {
    const key = getTasteStorageKey(scopeKey);
    let raw = localStorage.getItem(key);
    if (!raw && (!scopeKey || scopeKey === 'guest')) {
      raw = localStorage.getItem(LEGACY_TASTE_STORAGE_KEY);
    }
    if (!raw) return DEFAULT_TASTE_PREFERENCES;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return DEFAULT_TASTE_PREFERENCES;

    const preferredGenres = Array.isArray(parsed.preferredGenres)
      ? parsed.preferredGenres.filter((g: unknown) => typeof g === 'string' && g.trim().length > 0)
      : [];

    const seenArtists = new Set<string>();
    const preferredArtists: PreferredArtistItem[] = [];
    if (Array.isArray(parsed.preferredArtists)) {
      for (const item of parsed.preferredArtists) {
        const name = typeof item?.name === 'string' ? item.name.trim() : '';
        if (!name || seenArtists.has(name.toLowerCase())) continue;
        seenArtists.add(name.toLowerCase());
        preferredArtists.push({
          name,
          imageUrl: typeof item.imageUrl === 'string' ? item.imageUrl : undefined,
          genreTag: typeof item.genreTag === 'string' ? item.genreTag : undefined,
          addedAt: typeof item.addedAt === 'number' ? item.addedAt : Date.now(),
        });
      }
    }

    const listeningVibe: ListeningVibeId = VALID_VIBES.has(parsed.listeningVibe)
      ? parsed.listeningVibe
      : 'upbeat-hits';

    return {
      onboardingCompleted: Boolean(parsed.onboardingCompleted),
      preferredGenres,
      preferredArtists,
      listeningVibe,
    };
  } catch {
    return DEFAULT_TASTE_PREFERENCES;
  }
}

export function saveTastePreferences(prefs: UserTastePreferences, scopeKey?: string): void {
  try {
    localStorage.setItem(getTasteStorageKey(scopeKey), JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

export function extractCleanArtistNames(rawArtist: string): string[] {
  if (!rawArtist) return [];
  return rawArtist
    .split(/\s*(?:,|&|\bx\b|\bfeat\.?\b|\bft\.?\b|\/|;)\s*/i)
    .map((part) => part.trim())
    .filter(
      (name) => name.length >= 2 && name.length <= 42 && !IGNORED_ARTISTS.has(name.toLowerCase())
    );
}

export function resolveGenreSearchPhrases(genreIds: string[]): string[] {
  const map = new Map(TASTE_GENRE_OPTIONS.map((g) => [g.id, g]));
  return genreIds
    .map((id) => map.get(id)?.query || '')
    .filter(Boolean);
}

export function resolveGenreLabels(genreIds: string[]): string[] {
  const map = new Map(TASTE_GENRE_OPTIONS.map((g) => [g.id, g.label]));
  return genreIds
    .map((id) => map.get(id) || '')
    .filter(Boolean);
}

export function buildListenerTasteProfile(
  recentlyPlayed: UnifiedTrack[],
  likedTracks: UnifiedTrack[],
  playlists: UserPlaylist[],
  tastePreferences: UserTastePreferences = DEFAULT_TASTE_PREFERENCES
): TasteProfile {
  const artistScores = new Map<string, { display: string; score: number }>();

  const addScore = (artistRaw: string, points: number) => {
    const names = extractCleanArtistNames(artistRaw);
    names.forEach((name, idx) => {
      const key = name.toLowerCase();
      const weight = idx === 0 ? points : points * 0.55;
      const existing = artistScores.get(key);
      if (existing) {
        existing.score += weight;
      } else {
        artistScores.set(key, { display: name, score: weight });
      }
    });
  };

  // 1. Explicit Preferred Artists chosen in Q&A or followed in Artists tab carry foundational weight
  tastePreferences.preferredArtists.forEach((artist, index) => {
    const orderBonus = Math.max(0, 1.4 - index * 0.12);
    addScore(artist.name, 4.8 + orderBonus);
  });

  // 2. Recent listening carries immediate adaptive weight (most recent plays rank highest)
  recentlyPlayed.forEach((track, index) => {
    const recencyWeight = Math.max(1.1, 3.2 - index * 0.16);
    addScore(track.artist, recencyWeight);
  });

  // 3. Liked songs carry strong explicit preference weight
  likedTracks.forEach((track) => {
    addScore(track.artist, 2.5);
  });

  // 4. Custom playlist tracks reinforce long-term taste
  playlists.forEach((pl) => {
    (pl.tracks || []).forEach((track) => {
      addScore(track.artist, 1.4);
    });
  });

  const ranked = Array.from(artistScores.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, 8)
    .map((entry) => entry.display);

  const preferredGenres = tastePreferences.preferredGenres;
  const listeningVibe = tastePreferences.listeningVibe;

  const artistSig = ranked
    .slice(0, 5)
    .map((a) => a.toLowerCase())
    .join('|');
  const genreSig = preferredGenres.slice(0, 5).join(',');
  const hasSignals = ranked.length > 0 || preferredGenres.length > 0;

  const signatureKey = hasSignals
    ? `${artistSig}::${genreSig}::${listeningVibe}`
    : 'cold-start';

  return {
    topArtists: ranked,
    preferredGenres,
    listeningVibe,
    signatureKey,
    hasSignals,
  };
}
