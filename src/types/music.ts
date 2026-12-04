export type TrackSource = 'youtube' | 'local';

export interface UnifiedTrack {
  id: string;
  source: TrackSource;
  youtubeVideoId?: string;
  playlistItemId?: string;
  localBlobKey?: string;
  title: string;
  artist: string;
  albumOrChannel: string;
  durationSeconds: number;
  thumbnailUrl: string;
  categoryId?: string;
  publishedAt?: string;
  sizeBytes?: number;
  mimeType?: string;
}

export interface HomeCatalogFeeds {
  featured: UnifiedTrack[];
  trending: UnifiedTrack[];
  newReleases: UnifiedTrack[];
  rnbAfro: UnifiedTrack[];
  chillElectronic: UnifiedTrack[];
}

export interface LyricLine {
  startTimeSec: number;
  text: string;
}

export interface SongLyricsPayload {
  synced: boolean;
  sourceLabel: string;
  lines: LyricLine[];
}

export type ListeningVibeId =
  | 'upbeat-hits'
  | 'late-night-chill'
  | 'deep-discovery'
  | 'focus-flow';

export interface PreferredArtistItem {
  name: string;
  imageUrl?: string;
  genreTag?: string;
  addedAt: number;
}

export interface ArtistCatalogItem {
  name: string;
  imageUrl?: string;
  genreTag?: string;
}

export interface UserTastePreferences {
  onboardingCompleted: boolean;
  preferredGenres: string[];
  preferredArtists: PreferredArtistItem[];
  listeningVibe: ListeningVibeId;
}

export interface TasteProfile {
  topArtists: string[];
  preferredGenres: string[];
  listeningVibe: ListeningVibeId;
  signatureKey: string;
  hasSignals: boolean;
}

export interface ForYouFeedPayload {
  recommended: UnifiedTrack[];
  spotlightArtist: string | null;
  spotlightTracks: UnifiedTrack[];
}

export interface UserPlaylist {
  id: string;
  title: string;
  description: string;
  privacyStatus: 'private' | 'public' | 'unlisted';
  itemCount: number;
  thumbnailUrl: string;
  channelTitle?: string;
  origin?: 'cloud' | 'local';
  tracks?: UnifiedTrack[];
}

export type RepeatMode = 'off' | 'all' | 'one';

export type ActiveView =
  | 'home'
  | 'explore'
  | 'artists'
  | 'artist-detail'
  | 'search'
  | 'liked'
  | 'history'
  | 'playlists'
  | 'playlist-detail'
  | 'downloads'
  | 'settings';

export type EqualizerPresetId =
  | 'flat'
  | 'bass-boost'
  | 'rnb'
  | 'electronic'
  | 'vocal'
  | 'acoustic'
  | 'rock'
  | 'late-night'
  | 'custom';

export type NormalizationTargetLevel = 'quiet' | 'normal' | 'loud';

export interface AudioEnhancementSettings {
  enabled: boolean;
  presetId: EqualizerPresetId;
  bands: [number, number, number, number, number, number];
  bassBoost: number;
  vocalClarity: number;
  preampDb: number;
  loudnessNormalization: boolean;
  normalizationTarget: NormalizationTargetLevel;
  crossfadeEnabled: boolean;
  crossfadeSeconds: number;
}

export interface AppSettings {
  dynamicColors: boolean;
  accentPresetHex: string;
  autoplayEndlessQueue: boolean;
  defaultPlayerView: 'artwork' | 'video';
  audioEnhancement: AudioEnhancementSettings;
}

export interface LocalAudioRecord {
  key: string;
  title: string;
  artist: string;
  album: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  durationSeconds: number;
  addedAt: number;
  audioBlob: Blob;
  youtubeVideoId?: string;
  thumbnailUrl?: string;
  lyrics?: SongLyricsPayload;
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant?: 'default' | 'error' | 'success';
}
