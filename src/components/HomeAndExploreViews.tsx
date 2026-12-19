import React, { useMemo } from 'react';
import {
  Play,
  Pause,
  Shuffle,
  Heart,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Compass,
  Users,
  Download,
  ChevronRight,
  Music2,
  ListStart,
  Check,
  X,
} from 'lucide-react';
import {
  ActiveView,
  ArtistCatalogItem,
  ForYouFeedPayload,
  HomeCatalogFeeds,
  TasteProfile,
  UnifiedTrack,
  UserPlaylist,
} from '../types/music';
import {
  CURATED_ONBOARDING_ARTISTS,
  HOME_CATEGORIES,
  HomeCategoryTab,
  MoodPreset,
  TASTE_GENRE_OPTIONS,
  VISUAL_ASSETS,
  YOUTUBE_MUSIC_MOODS,
} from '../constants/assets';
import { usePlayer } from '../context/PlayerContext';
import { extractCleanArtistNames, resolveGenreLabels } from '../utils/tasteProfile';
import { ArtworkImage } from './ArtworkImage';
import { ArtistAvatar } from './ArtistAvatar';
import { GenresHeroBanner, NeonGenreCard } from './NeonGenreCard';
import { TrackCard, TrackCardGridSkeleton } from './TrackCard';
import { LiveEqualizerBars, LiveStageSpectrum } from './LiveSpectrumBars';
import {
  formatDuration,
  getCleanArtistSubtitle,
  getTrackSignature,
} from '../utils/formatters';

interface HomeViewProps {
  isConnected: boolean;
  userDisplayName?: string | null;
  homeFeeds: HomeCatalogFeeds;
  isLoadingHomeFeeds: boolean;
  homeFeedsError?: string | null;
  tasteProfile: TasteProfile;
  forYouFeed: ForYouFeedPayload;
  isLoadingForYou: boolean;
  forYouError?: string | null;
  selectedCategory: HomeCategoryTab;
  categoryTracks: UnifiedTrack[];
  isLoadingCategory: boolean;
  recentlyPlayed: UnifiedTrack[];
  playlists: UserPlaylist[];
  likedTracks: UnifiedTrack[];
  downloadedTracks: UnifiedTrack[];
  isTrackLiked: (track: UnifiedTrack) => boolean;
  isTrackDownloaded: (track: UnifiedTrack) => boolean;
  onOpenAuth: (tab?: 'profiles' | 'edit-profile') => void;
  onNavigate: (view: ActiveView) => void;
  onSelectCategory: (category: HomeCategoryTab) => void;
  onRefreshForYou: () => void;
  onRetryHomeFeeds?: () => void;
  onRetryCategory?: () => void;
  onPlayArtistMix: (artist: string) => void;
  onOpenArtist: (artistName: string, imageUrl?: string) => void;
  onOpenPlaylist: (playlist: UserPlaylist) => void;
  onCreatePlaylistClick: () => void;
  onSelectMood: (mood: MoodPreset) => void;
  onToggleLike: (track: UnifiedTrack) => void;
  onAddToPlaylist: (track: UnifiedTrack) => void;
  onDownloadTrack: (track: UnifiedTrack) => void;
  onRemoveFromRecent: (track: UnifiedTrack) => void;
}

function getGreeting(displayName?: string | null): string {
  const hour = new Date().getHours();
  const base =
    hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  if (!displayName) return base;
  const firstName = displayName.split(/\s+/)[0]?.replace(/[^a-zA-Z0-9'-]/g, '');
  return firstName ? `${base}, ${firstName}` : base;
}

function isSameTrack(a: UnifiedTrack | null, b: UnifiedTrack | null): boolean {
  if (!a || !b) return false;
  if (a.id === b.id) return true;
  if (
    a.youtubeVideoId &&
    a.youtubeVideoId === b.youtubeVideoId &&
    a.playlistItemId === b.playlistItemId
  ) {
    return true;
  }
  if (a.source === 'youtube' && b.source === 'youtube') {
    return getTrackSignature(a.title, a.artist) === getTrackSignature(b.title, b.artist);
  }
  return false;
}

const SplitHeroSkeleton: React.FC = () => (
  <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch w-full min-w-0">
    <div className="xl:col-span-7 rounded-2xl bg-[#120F22] border border-white/[0.07] p-6 sm:p-7 flex flex-col justify-between gap-6 min-h-[248px] animate-pulse">
      <div className="flex items-start gap-5">
        <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-[#1A1633] shrink-0" />
        <div className="flex-1 min-w-0 space-y-2.5 pt-1">
          <div className="h-3 w-28 rounded bg-white/[0.08]" />
          <div className="h-7 w-3/4 rounded bg-white/[0.09]" />
          <div className="h-3.5 w-1/2 rounded bg-white/[0.06]" />
        </div>
      </div>
      <div className="flex items-center gap-3 pt-2">
        <div className="h-10 w-36 rounded-full bg-white/[0.09]" />
        <div className="h-10 w-28 rounded-full bg-white/[0.06]" />
      </div>
    </div>

    <div className="xl:col-span-5 rounded-2xl bg-[#120F22] border border-white/[0.07] p-5 flex flex-col justify-between gap-4 min-h-[248px] animate-pulse">
      <div className="space-y-3">
        <div className="h-4 w-32 rounded bg-white/[0.08]" />
        {Array.from({ length: 3 }).map((_, idx) => (
          <div key={idx} className="flex items-center gap-3 py-1">
            <div className="w-10 h-10 rounded-lg bg-[#1A1633] shrink-0" />
            <div className="flex-1 min-w-0 space-y-1.5">
              <div className="h-3.5 w-2/3 rounded bg-white/[0.08]" />
              <div className="h-2.5 w-1/2 rounded bg-white/[0.05]" />
            </div>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3 pt-3 border-t border-white/[0.06]">
        <div className="h-10 rounded-xl bg-[#1A1633]" />
        <div className="h-10 rounded-xl bg-[#1A1633]" />
      </div>
    </div>
  </div>
);

const QuickPicksSkeleton: React.FC<{ count?: number }> = ({ count = 9 }) => (
  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5 w-full min-w-0">
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        className="flex items-center gap-3 rounded-xl bg-[#141126] border border-white/[0.06] px-2.5 py-2 min-h-[60px] animate-pulse"
      >
        <div className="w-11 h-11 rounded-lg bg-[#1B1636] shrink-0" />
        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="h-3.5 w-3/4 rounded bg-white/[0.08]" />
          <div className="h-2.5 w-1/2 rounded bg-white/[0.05]" />
        </div>
        <div className="h-3 w-8 rounded bg-white/[0.05] shrink-0" />
      </div>
    ))}
  </div>
);

const CarouselSkeleton: React.FC<{ count?: number }> = ({ count = 5 }) => (
  <div className="flex items-start gap-3.5 sm:gap-4 overflow-hidden pb-1 w-full min-w-0">
    {Array.from({ length: count }).map((_, idx) => (
      <div key={idx} className="w-36 sm:w-44 shrink-0 space-y-2.5 animate-pulse">
        <div className="aspect-square rounded-2xl bg-[#17132B] border border-white/[0.06]" />
        <div className="h-3.5 w-3/4 rounded bg-white/[0.07]" />
        <div className="h-2.5 w-1/2 rounded bg-white/[0.04]" />
      </div>
    ))}
  </div>
);

interface DashboardFeedFallbackProps {
  title: string;
  description: string;
  primaryLabel?: string;
  onPrimary?: () => void;
  isRetrying?: boolean;
  secondaryLabel?: string;
  onSecondary?: () => void;
}

const DashboardFeedFallback: React.FC<DashboardFeedFallbackProps> = ({
  title,
  description,
  primaryLabel,
  onPrimary,
  isRetrying = false,
  secondaryLabel,
  onSecondary,
}) => (
  <div className="w-full min-w-0 rounded-2xl bg-[#141126] border border-white/[0.08] px-5 py-7 sm:px-8 sm:py-9 text-center flex flex-col items-center justify-center gap-4">
    <div className="w-11 h-11 rounded-2xl bg-[#17132B] border border-white/[0.08] flex items-center justify-center text-[#D946EF] shrink-0">
      <Music2 className="w-5 h-5" />
    </div>
    <div className="max-w-md space-y-1.5 min-w-0">
      <h3 className="text-sm sm:text-base font-semibold text-[#F8F9FF] break-words">
        {title}
      </h3>
      <p className="text-xs sm:text-sm text-[#A9A5C7] leading-relaxed break-words">
        {description}
      </p>
    </div>
    {(onPrimary || onSecondary) && (
      <div className="flex flex-wrap items-center justify-center gap-2.5 pt-0.5">
        {onPrimary && primaryLabel && (
          <button
            type="button"
            disabled={isRetrying}
            onClick={onPrimary}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-95 transition-opacity disabled:opacity-50 whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRetrying ? 'animate-spin' : ''}`} />
            <span>{primaryLabel}</span>
          </button>
        )}
        {onSecondary && secondaryLabel && (
          <button
            type="button"
            onClick={onSecondary}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#17132B] hover:bg-[#1A0B2E] border border-white/[0.08] text-[#F8F9FF] text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <span>{secondaryLabel}</span>
          </button>
        )}
      </div>
    )}
  </div>
);

interface CarouselShelfProps {
  title: string;
  subtitle?: string;
  tracks: UnifiedTrack[];
  isLoading?: boolean;
  actionLabel?: string;
  onAction?: () => void;
  isTrackLiked: (track: UnifiedTrack) => boolean;
  isTrackDownloaded: (track: UnifiedTrack) => boolean;
  onToggleLike: (track: UnifiedTrack) => void;
  onAddToPlaylist: (track: UnifiedTrack) => void;
  onDownloadTrack: (track: UnifiedTrack) => void;
  onRemoveTrack?: (track: UnifiedTrack) => void;
  removeActionLabel?: string;
}

const CarouselShelf: React.FC<CarouselShelfProps> = ({
  title,
  subtitle,
  tracks,
  isLoading = false,
  actionLabel,
  onAction,
  isTrackLiked,
  isTrackDownloaded,
  onToggleLike,
  onAddToPlaylist,
  onDownloadTrack,
  onRemoveTrack,
  removeActionLabel,
}) => {
  if (!isLoading && tracks.length === 0) return null;

  return (
    <section className="w-full min-w-0 space-y-3.5">
      <div className="flex items-end justify-between gap-3 min-w-0">
        <div className="min-w-0">
          <h2 className="text-lg sm:text-xl font-bold text-[#F8F9FF] tracking-tight truncate">
            {title}
          </h2>
          {subtitle && (
            <p className="text-xs text-[#A9A5C7] mt-0.5 truncate">{subtitle}</p>
          )}
        </div>

        {actionLabel && onAction && tracks.length > 0 && (
          <button
            type="button"
            onClick={onAction}
            className="text-xs font-semibold text-[#A9A5C7] hover:text-[#D946EF] inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
          >
            <span>{actionLabel}</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {isLoading ? (
        <CarouselSkeleton count={5} />
      ) : (
        <div className="flex items-start gap-3.5 sm:gap-4 overflow-x-auto no-scrollbar pb-1 max-w-full min-w-0">
          {tracks.map((track) => (
            <TrackCard
              key={`${title}_${track.id}`}
              track={track}
              contextQueue={tracks}
              variant="carousel"
              isLiked={isTrackLiked(track)}
              isDownloaded={isTrackDownloaded(track)}
              onToggleLike={onToggleLike}
              onAddToPlaylist={onAddToPlaylist}
              onDownloadTrack={onDownloadTrack}
              onRemoveTrack={onRemoveTrack}
              removeActionLabel={removeActionLabel}
            />
          ))}
        </div>
      )}
    </section>
  );
};

export const HomeView: React.FC<HomeViewProps> = ({
  userDisplayName,
  homeFeeds,
  isLoadingHomeFeeds,
  homeFeedsError,
  tasteProfile,
  forYouFeed,
  isLoadingForYou,
  forYouError,
  selectedCategory,
  categoryTracks,
  isLoadingCategory,
  recentlyPlayed,
  playlists,
  likedTracks,
  downloadedTracks,
  isTrackLiked,
  isTrackDownloaded,
  onNavigate,
  onSelectCategory,
  onRefreshForYou,
  onRetryHomeFeeds,
  onRetryCategory,
  onPlayArtistMix,
  onOpenArtist,
  onOpenPlaylist,
  onCreatePlaylistClick,
  onSelectMood,
  onToggleLike,
  onAddToPlaylist,
  onDownloadTrack,
  onRemoveFromRecent,
}) => {
  const {
    currentTrack,
    isPlaying,
    isBuffering,
    currentTime,
    duration,
    queue,
    currentIndex,
    playTrack,
    playQueueAtIndex,
    togglePlayPause,
    toggleShuffle,
    isShuffled,
    addTrackPlayNext,
    setQueueDrawerOpen,
    tastePreferences,
    setTasteOnboardingOpen,
  } = usePlayer();

  // Order Home categories so All & For You come first, followed by user's preferred genres
  const orderedCategories = useMemo(() => {
    const pinned = HOME_CATEGORIES.slice(0, 2);
    const rest = HOME_CATEGORIES.slice(2);
    const prefSet = new Set(tasteProfile.preferredGenres);
    if (prefSet.size === 0) return HOME_CATEGORIES;
    return [
      ...pinned,
      ...rest.filter((c) => prefSet.has(c.id)),
      ...rest.filter((c) => !prefSet.has(c.id)),
    ];
  }, [tasteProfile.preferredGenres]);

  const preferredGenreLabels = useMemo(
    () => resolveGenreLabels(tasteProfile.preferredGenres),
    [tasteProfile.preferredGenres]
  );

  const allMainTracks = useMemo(
    () => [
      ...forYouFeed.recommended,
      ...homeFeeds.featured,
      ...homeFeeds.trending,
      ...homeFeeds.newReleases,
    ],
    [forYouFeed.recommended, homeFeeds]
  );

  const mostRecentTrack = recentlyPlayed[0] || null;
  const forYouTracks =
    forYouFeed.recommended.length > 0 ? forYouFeed.recommended : homeFeeds.featured;

  const quickPicksTracks = useMemo(() => {
    const seen = new Set<string>();
    const list: UnifiedTrack[] = [];
    const candidates = [
      ...forYouTracks,
      ...homeFeeds.featured,
      ...homeFeeds.trending,
    ];
    for (const track of candidates) {
      const sig = `${track.id}::${getTrackSignature(track.title, track.artist)}`;
      const titleSig = getTrackSignature(track.title, track.artist);
      if (seen.has(sig) || seen.has(titleSig)) continue;
      seen.add(sig);
      seen.add(titleSig);
      list.push(track);
      if (list.length >= 9) break;
    }
    return list;
  }, [forYouTracks, homeFeeds.featured, homeFeeds.trending]);

  const heroTrack =
    currentTrack ||
    mostRecentTrack ||
    quickPicksTracks[0] ||
    homeFeeds.trending[0] ||
    null;

  const isHeroActive = isSameTrack(currentTrack, heroTrack);
  const isHeroPlaying = isHeroActive && isPlaying;
  const heroProgressRatio =
    isHeroActive && duration > 0
      ? Math.min(1, Math.max(0, currentTime / duration))
      : 0;

  const upNextSessionTracks = useMemo(() => {
    if (!currentTrack || currentIndex < 0) return [];
    return queue.slice(currentIndex + 1, currentIndex + 4).map((track, offset) => ({
      track,
      queueIndex: currentIndex + 1 + offset,
    }));
  }, [currentTrack, currentIndex, queue]);

  const sessionDeckMode: 'queue' | 'recent' | 'trending' =
    upNextSessionTracks.length > 0
      ? 'queue'
      : recentlyPlayed.length > 0
      ? 'recent'
      : 'trending';

  const sessionRecentPreview = useMemo(
    () => recentlyPlayed.slice(0, 3),
    [recentlyPlayed]
  );

  const sessionTrendingPreview = useMemo(
    () => homeFeeds.trending.slice(0, 3),
    [homeFeeds.trending]
  );

  // Ordered showcase of all 15 neon genres for "Browse by Genre"
  const genreShowcase = useMemo(() => {
    const core = TASTE_GENRE_OPTIONS;
    const prefSet = new Set(tasteProfile.preferredGenres);
    if (prefSet.size === 0) return core;
    return [
      ...core.filter((g) => prefSet.has(g.id)),
      ...core.filter((g) => !prefSet.has(g.id)),
    ];
  }, [tasteProfile.preferredGenres]);

  const handlePlayLikedTile = () => {
    if (likedTracks.length > 0) {
      playTrack(likedTracks[0], likedTracks);
    } else {
      onNavigate('liked');
    }
  };

  const handleOpenForYouCategory = () => {
    const fy = HOME_CATEGORIES.find((c) => c.id === 'for-you');
    if (fy) onSelectCategory(fy);
  };

  const handleHeroPrimaryAction = () => {
    if (!heroTrack) {
      if (allMainTracks.length > 0) {
        playTrack(allMainTracks[0], allMainTracks);
      } else {
        onSelectMood(YOUTUBE_MUSIC_MOODS[0]);
      }
      return;
    }

    if (isHeroActive) {
      togglePlayPause();
    } else {
      const heroQueue =
        mostRecentTrack && isSameTrack(mostRecentTrack, heroTrack)
          ? recentlyPlayed
          : allMainTracks.length > 0
          ? allMainTracks
          : [heroTrack];
      playTrack(heroTrack, heroQueue);
    }
  };

  const handleShuffleTracks = (pool: UnifiedTrack[]) => {
    if (pool.length === 0) return;
    const randomIdx = Math.floor(Math.random() * pool.length);
    if (!isShuffled) toggleShuffle();
    playTrack(pool[randomIdx], pool);
  };

  const handleSelectGenreCard = (genreId: string) => {
    const matchCategory = HOME_CATEGORIES.find((c) => c.id === genreId);
    if (matchCategory) {
      onSelectCategory(matchCategory);
      return;
    }
    const matchMood = YOUTUBE_MUSIC_MOODS.find((m) => m.id === genreId);
    if (matchMood) {
      onSelectMood(matchMood);
    }
  };

  const adaptiveSubtitle = tasteProfile.hasSignals
    ? [
        tasteProfile.topArtists.length > 0
          ? `Artists: ${tasteProfile.topArtists.slice(0, 3).join(', ')}`
          : '',
        preferredGenreLabels.length > 0
          ? `Genres: ${preferredGenreLabels.slice(0, 3).join(', ')}`
          : '',
      ]
        .filter(Boolean)
        .join(' · ')
    : 'Customize your taste profile or play tracks to shape your personal sonic feed';

  return (
    <div className="w-full min-w-0 space-y-9">
      {/* Top Personalized Welcome & Category Strip */}
      <section className="w-full min-w-0 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 min-w-0">
          <div className="min-w-0">
            <h1 className="font-display text-xl sm:text-2xl md:text-3xl font-bold text-[#F8F9FF] tracking-tight truncate">
              {getGreeting(userDisplayName)}
            </h1>
            <p className="text-xs sm:text-sm text-[#A9A5C7] mt-0.5">
              {preferredGenreLabels.length > 0
                ? `Tuned to ${preferredGenreLabels.slice(0, 3).join(' · ')}`
                : 'Ready for uninterrupted studio listening'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTasteOnboardingOpen(true)}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#17132B] hover:bg-[#1A0B2E] border border-white/[0.08] hover:border-[#8A2BE2]/50 text-xs font-medium text-[#F8F9FF] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#D946EF]" />
              <span>Tune Taste</span>
            </button>
            <button
              type="button"
              onClick={onCreatePlaylistClick}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#17132B] hover:bg-[#1A0B2E] border border-white/[0.08] hover:border-[#8A2BE2]/50 text-xs font-medium text-[#F8F9FF] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5 text-[#D946EF]" />
              <span>New Playlist</span>
            </button>
          </div>
        </div>

        {/* Clean Interactive Genre & Feed Filter Tabs */}
        <div
          role="tablist"
          aria-label="Music categories"
          className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5"
        >
          {orderedCategories.map((cat) => {
            const isActive = selectedCategory.id === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onSelectCategory(cat)}
                className={`min-h-[36px] px-4 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white shadow-[0_6px_18px_rgba(138,43,226,0.35)]'
                    : 'bg-[#100D20] hover:bg-[#17132B] text-[#A9A5C7] hover:text-[#F8F9FF] border border-white/[0.07]'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </section>

      {selectedCategory.id === 'for-you' ? (
        /* Dedicated Adaptive "For You" View */
        <section className="space-y-8">
          <div className="rounded-3xl bg-gradient-to-br from-[#1A0B2E] via-[#17132B] to-[#100D20] border border-[#8A2BE2]/30 p-6 sm:p-7 flex flex-col md:flex-row md:items-end justify-between gap-5">
            <div className="space-y-1.5 max-w-xl">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D946EF]">
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Personalized Feed</span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F8F9FF] tracking-tight">
                Made For You
              </h2>
              <p className="text-xs sm:text-sm text-[#A9A5C7] leading-relaxed">
                {adaptiveSubtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {forYouTracks.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => playTrack(forYouTracks[0], forYouTracks)}
                    className="min-h-[40px] px-5 py-2 rounded-xl bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 hover:opacity-95 transition-opacity whitespace-nowrap shadow-lg"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Play Mix</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleShuffleTracks(forYouTracks)}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-white/[0.08] hover:bg-white/14 text-[#F8F9FF] text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                  >
                    <Shuffle className="w-4 h-4" />
                    <span>Shuffle</span>
                  </button>
                </>
              )}
              <button
                type="button"
                disabled={isLoadingForYou}
                onClick={onRefreshForYou}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/12 text-[#A9A5C7] hover:text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoadingForYou ? 'animate-spin' : ''}`} />
                <span>Refresh Picks</span>
              </button>
            </div>
          </div>

          {tasteProfile.topArtists.length > 0 && (
            <div className="space-y-3">
              <div>
                <h3 className="text-base font-bold text-[#F8F9FF] tracking-tight">
                  Your Favorite Artists
                </h3>
                <p className="text-xs text-[#A9A5C7] mt-0.5">
                  Tap any artist to start a dedicated listening mix
                </p>
              </div>

              <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-1">
                {tasteProfile.topArtists.map((artist) => (
                  <button
                    key={artist}
                    type="button"
                    onClick={() => onPlayArtistMix(artist)}
                    className="group min-h-[42px] px-4 py-2 rounded-2xl bg-[#17132B] hover:bg-[#1A0B2E] border border-white/[0.08] hover:border-[#8A2BE2]/50 text-xs sm:text-sm font-semibold text-[#F8F9FF] inline-flex items-center gap-2.5 transition-colors whitespace-nowrap shrink-0"
                  >
                    <span className="w-6 h-6 rounded-full bg-[#8A2BE2]/25 text-[#D946EF] flex items-center justify-center shrink-0">
                      <Play className="w-3 h-3 fill-current ml-0.5" />
                    </span>
                    <span>{artist}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {forYouFeed.spotlightArtist && forYouFeed.spotlightTracks.length > 0 && (
            <CarouselShelf
              title={`More From ${forYouFeed.spotlightArtist}`}
              subtitle="Selected from your most-played artist sessions"
              tracks={forYouFeed.spotlightTracks}
              actionLabel="Play artist mix"
              onAction={() =>
                forYouFeed.spotlightArtist && onPlayArtistMix(forYouFeed.spotlightArtist)
              }
              isTrackLiked={isTrackLiked}
              isTrackDownloaded={isTrackDownloaded}
              onToggleLike={onToggleLike}
              onAddToPlaylist={onAddToPlaylist}
              onDownloadTrack={onDownloadTrack}
            />
          )}

          {recentlyPlayed.length > 0 && (
            <CarouselShelf
              title="Recently Played"
              subtitle="Songs shaping your recommendations"
              tracks={recentlyPlayed.slice(0, 10)}
              actionLabel="View History"
              onAction={() => onNavigate('history')}
              isTrackLiked={isTrackLiked}
              isTrackDownloaded={isTrackDownloaded}
              onToggleLike={onToggleLike}
              onAddToPlaylist={onAddToPlaylist}
              onDownloadTrack={onDownloadTrack}
              onRemoveTrack={onRemoveFromRecent}
              removeActionLabel="Remove from history"
            />
          )}

          <div className="w-full min-w-0 space-y-4">
            <div className="min-w-0">
              <h3 className="text-lg font-bold text-[#F8F9FF] tracking-tight">
                Recommended for You
              </h3>
              <p className="text-xs text-[#A9A5C7] mt-0.5">
                {tasteProfile.hasSignals
                  ? 'Fresh tracks matched to your listening history and saved songs'
                  : 'Standout picks to kick off your personalized mix'}
              </p>
            </div>

            {isLoadingForYou && forYouTracks.length === 0 ? (
              <TrackCardGridSkeleton count={10} columns={5} />
            ) : forYouTracks.length > 0 ? (
              <div className="space-y-3 w-full min-w-0">
                {forYouError && forYouFeed.recommended.length === 0 && (
                  <div className="rounded-2xl bg-[#141126] border border-white/[0.08] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-[#A9A5C7]">
                      {forYouError} Showing featured tracks for now.
                    </p>
                    <button
                      type="button"
                      disabled={isLoadingForYou}
                      onClick={onRefreshForYou}
                      className="min-h-[34px] px-3 rounded-xl bg-[#17132B] hover:bg-[#1A0B2E] border border-white/[0.08] text-xs font-semibold text-[#F8F9FF] inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 whitespace-nowrap"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isLoadingForYou ? 'animate-spin' : ''}`} />
                      <span>Retry Picks</span>
                    </button>
                  </div>
                )}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 w-full min-w-0">
                  {forYouTracks.map((track) => (
                    <TrackCard
                      key={`foryou_${track.id}`}
                      track={track}
                      contextQueue={forYouTracks}
                      isLiked={isTrackLiked(track)}
                      isDownloaded={isTrackDownloaded(track)}
                      onToggleLike={onToggleLike}
                      onAddToPlaylist={onAddToPlaylist}
                      onDownloadTrack={onDownloadTrack}
                    />
                  ))}
                </div>
              </div>
            ) : (
              <DashboardFeedFallback
                title={
                  forYouError
                    ? 'Unable to load personalized picks'
                    : 'Your personalized mix is ready to build'
                }
                description={
                  forYouError ||
                  'Tap Refresh Picks for curated tracks, or pick a few genres to tune your personal mix.'
                }
                primaryLabel="Refresh Picks"
                onPrimary={onRefreshForYou}
                isRetrying={isLoadingForYou}
                secondaryLabel="Tune Taste"
                onSecondary={() => setTasteOnboardingOpen(true)}
              />
            )}
          </div>
        </section>
      ) : selectedCategory.id !== 'all' ? (
        /* Focused Genre Collection View */
        <section className="space-y-6">
          <div className="relative overflow-hidden flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-[#17132B] border border-[#8A2BE2]/30 p-5 sm:p-6">
            {selectedCategory.coverUrl && (
              <div className="absolute inset-0 pointer-events-none">
                <img
                  src={selectedCategory.coverUrl}
                  alt={selectedCategory.title}
                  className="w-full h-full object-cover object-right opacity-45"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#080713] via-[#100D20]/85 to-[#17132B]/45" />
              </div>
            )}
            <div className="relative z-10">
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#F8F9FF] tracking-tight">
                {selectedCategory.title}
              </h2>
              <p className="text-xs sm:text-sm text-[#A9A5C7] mt-1">
                {selectedCategory.subtitle}
              </p>
            </div>

            {categoryTracks.length > 0 && (
              <div className="relative z-10 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => playTrack(categoryTracks[0], categoryTracks)}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-95 transition-opacity whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Play All</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleShuffleTracks(categoryTracks)}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white/[0.08] hover:bg-white/14 text-[#F8F9FF] text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  <span>Shuffle</span>
                </button>
              </div>
            )}
          </div>

          {isLoadingCategory ? (
            <TrackCardGridSkeleton count={10} columns={5} />
          ) : categoryTracks.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 w-full min-w-0">
              {categoryTracks.map((track) => (
                <TrackCard
                  key={`${selectedCategory.id}_${track.id}`}
                  track={track}
                  contextQueue={categoryTracks}
                  isLiked={isTrackLiked(track)}
                  isDownloaded={isTrackDownloaded(track)}
                  onToggleLike={onToggleLike}
                  onAddToPlaylist={onAddToPlaylist}
                  onDownloadTrack={onDownloadTrack}
                />
              ))}
            </div>
          ) : (
            <DashboardFeedFallback
              title={`Could not load ${selectedCategory.title}`}
              description="The music catalog did not return tracks for this genre right now."
              primaryLabel="Try Again"
              onPrimary={onRetryCategory}
              isRetrying={isLoadingCategory}
              secondaryLabel="All Music"
              onSecondary={() => onSelectCategory(HOME_CATEGORIES[0])}
            />
          )}
        </section>
      ) : (
        /* Lively Adaptive Velo Tune Home Dashboard */
        <>
          {/* 1. Split Hero Stage: Featured / Active Track + Quick Resume & Session Deck */}
          <section aria-label="Featured stage and quick resume" className="w-full min-w-0">
            {(isLoadingHomeFeeds || isLoadingForYou) && !heroTrack ? (
              <SplitHeroSkeleton />
            ) : (
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch w-full min-w-0">
                {/* Left Column: Adaptive Album-Tinted Featured Live Stage */}
                <div
                  className={`xl:col-span-7 relative rounded-2xl overflow-hidden border bg-[#0E0B1D] p-5 sm:p-6 flex flex-col justify-between gap-5 transition-colors duration-300 ${
                    isHeroPlaying
                      ? 'border-[rgba(var(--primary-rgb,138,43,226),0.5)] shadow-[0_18px_46px_rgba(var(--primary-rgb,138,43,226),0.22)]'
                      : 'border-white/[0.08] shadow-[0_18px_45px_rgba(8,5,22,0.55)]'
                  }`}
                >
                  {/* Background Artwork Wash + Dynamic Palette Glow */}
                  <div className="absolute inset-0 pointer-events-none">
                    <ArtworkImage
                      src={heroTrack?.thumbnailUrl || VISUAL_ASSETS.heroStudioBanner}
                      alt=""
                      className="w-full h-full object-cover opacity-20 scale-105 blur-md transition-opacity duration-500"
                    />
                    <div className="absolute inset-0 velotune-stage-glow" />
                    <div className="absolute inset-0 bg-gradient-to-r from-[#080713]/95 via-[#0E0B1D]/85 to-[#0E0B1D]/65" />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#080713]/90 via-transparent to-transparent" />
                  </div>

                  {heroTrack ? (
                    <>
                      <div className="relative z-10 flex flex-col sm:flex-row sm:items-center gap-5 min-w-0">
                        {/* Featured Album Artwork with Adaptive Aura */}
                        <div className="relative w-24 h-24 sm:w-32 sm:h-32 shrink-0">
                          <div
                            aria-hidden="true"
                            className={`absolute -inset-2.5 rounded-2xl bg-[rgba(var(--primary-rgb,138,43,226),0.5)] blur-xl transition-opacity duration-300 ${
                              isHeroPlaying ? 'opacity-80' : 'opacity-40'
                            }`}
                          />
                          <div className="relative w-full h-full rounded-2xl overflow-hidden border border-white/15 bg-[#141126] shadow-xl">
                            <ArtworkImage
                              src={heroTrack.thumbnailUrl}
                              alt={heroTrack.title}
                              className="w-full h-full"
                            />
                          </div>
                        </div>

                        {/* Track Identity, Unboxed Metadata & Live Spectrum */}
                        <div className="flex-1 min-w-0 space-y-2">
                          <div className="flex items-center justify-between gap-3">
                            <p className="text-xs font-semibold tracking-wide text-[#38BDF8]">
                              {isHeroActive
                                ? isHeroPlaying
                                  ? 'Now Playing'
                                  : isBuffering
                                  ? 'Buffering Audio'
                                  : 'Paused in Studio'
                                : mostRecentTrack && isSameTrack(mostRecentTrack, heroTrack)
                                ? 'Ready to Resume'
                                : 'Featured Stage Pick'}
                            </p>
                            <LiveStageSpectrum active={isHeroPlaying} className="shrink-0" />
                          </div>

                          <h2 className="font-display text-xl sm:text-2xl lg:text-[26px] font-bold text-[#F8F9FF] leading-tight tracking-tight line-clamp-2">
                            {heroTrack.title}
                          </h2>

                          <p className="text-xs sm:text-sm text-[#A9A5C7] truncate">
                            {getCleanArtistSubtitle(heroTrack)}
                            {heroTrack.durationSeconds > 0 ? (
                              <span className="font-mono tabular-nums text-[#A9A5C7]/90">
                                {' '}
                                · {formatDuration(heroTrack.durationSeconds)}
                              </span>
                            ) : null}
                          </p>

                          {isHeroActive && duration > 0 && (
                            <div className="pt-1 space-y-1">
                              <div className="h-1 w-full rounded-full bg-white/[0.1] overflow-hidden">
                                <div
                                  className="h-full w-full origin-left rounded-full bg-gradient-to-r from-[#38BDF8] via-[rgb(var(--primary-rgb,138,43,226))] to-[#D946EF] transition-transform duration-300"
                                  style={{ transform: `scaleX(${heroProgressRatio.toFixed(4)})` }}
                                />
                              </div>
                              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#A9A5C7]/85">
                                <span>{formatDuration(currentTime)}</span>
                                <span>{formatDuration(duration)}</span>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="relative z-10 flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          onClick={handleHeroPrimaryAction}
                          className="min-h-[42px] px-5 py-2 rounded-full bg-gradient-to-r from-[#38BDF8] via-[#8A2BE2] to-[#D946EF] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 shadow-[0_10px_24px_rgba(var(--primary-rgb,138,43,226),0.4)] hover:opacity-95 active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
                        >
                          {isHeroPlaying ? (
                            <>
                              <Pause className="w-4 h-4 fill-current" />
                              <span>Pause</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-4 h-4 fill-current" />
                              <span>
                                {isHeroActive
                                  ? 'Resume Track'
                                  : mostRecentTrack && isSameTrack(mostRecentTrack, heroTrack)
                                  ? 'Resume Session'
                                  : 'Play Featured'}
                              </span>
                            </>
                          )}
                        </button>

                        {allMainTracks.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleShuffleTracks(allMainTracks)}
                            className="min-h-[42px] px-4 py-2 rounded-full bg-[#17132B]/85 hover:bg-[#1F193B] border border-white/15 text-[#F8F9FF] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                          >
                            <Shuffle className="w-3.5 h-3.5 text-[#38BDF8]" />
                            <span>Shuffle Mix</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onNavigate('explore')}
                          className="min-h-[42px] px-4 py-2 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-[#A9A5C7] hover:text-[#F8F9FF] text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                        >
                          <Compass className="w-3.5 h-3.5 text-[#D946EF]" />
                          <span>Explore</span>
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="relative z-10 flex flex-col justify-between gap-4 my-auto">
                      <div className="space-y-1.5">
                        <p className="text-xs font-semibold text-[#38BDF8]">
                          Personal audio studio
                        </p>
                        <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F8F9FF] tracking-tight">
                          Your sound. Your world.
                        </h2>
                        <p className="text-xs sm:text-sm text-[#A9A5C7]">
                          Pick a genre or tune your taste profile to ignite your live stage.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => onNavigate('explore')}
                          className="min-h-[42px] px-5 py-2 rounded-full bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap"
                        >
                          <Compass className="w-4 h-4" />
                          <span>Browse Genres</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setTasteOnboardingOpen(true)}
                          className="min-h-[42px] px-4 py-2 rounded-full bg-[#17132B] border border-white/15 text-[#F8F9FF] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap"
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5 text-[#D946EF]" />
                          <span>Tune Taste</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Right Column: Quick Resume & Up Next Session Deck */}
                <div className="xl:col-span-5 rounded-2xl bg-[#120F22] border border-white/[0.08] p-4 sm:p-5 flex flex-col justify-between gap-3.5 min-w-0">
                  <div className="space-y-3 min-w-0">
                    <div className="flex items-center justify-between gap-2 min-w-0">
                      <div className="min-w-0">
                        <h3 className="text-sm sm:text-base font-bold text-[#F8F9FF] tracking-tight truncate">
                          {sessionDeckMode === 'queue'
                            ? 'Up Next in Session'
                            : sessionDeckMode === 'recent'
                            ? 'Quick Resume'
                            : 'Ready to Stream'}
                        </h3>
                        <p className="text-[11px] text-[#A9A5C7] truncate">
                          {sessionDeckMode === 'queue'
                            ? 'Tap any queued track to jump ahead'
                            : sessionDeckMode === 'recent'
                            ? 'Jump back into your latest plays'
                            : 'Top live picks ready for one-tap audio'}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          sessionDeckMode === 'queue'
                            ? setQueueDrawerOpen(true)
                            : sessionDeckMode === 'recent'
                            ? onNavigate('history')
                            : onNavigate('explore')
                        }
                        className="text-xs font-semibold text-[#A9A5C7] hover:text-[#38BDF8] inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
                      >
                        <span>
                          {sessionDeckMode === 'queue'
                            ? 'Queue'
                            : sessionDeckMode === 'recent'
                            ? 'History'
                            : 'Explore'}
                        </span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="space-y-1.5 min-w-0">
                      {sessionDeckMode === 'queue' ? (
                        upNextSessionTracks.map(({ track, queueIndex }) => (
                          <div
                            key={`deck_q_${queueIndex}_${track.id}`}
                            role="button"
                            tabIndex={0}
                            onClick={() => playQueueAtIndex(queueIndex)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                playQueueAtIndex(queueIndex);
                              }
                            }}
                            className="group flex items-center gap-3 rounded-xl px-2.5 py-2 min-h-[50px] bg-white/[0.02] hover:bg-white/[0.06] border border-transparent hover:border-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] cursor-pointer transition-colors"
                          >
                            <div className="relative w-10 h-10 rounded-lg overflow-hidden bg-[#17132B] shrink-0">
                              <ArtworkImage
                                src={track.thumbnailUrl}
                                alt={track.title}
                                className="w-full h-full"
                              />
                              <span className="absolute inset-0 bg-[#080713]/55 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                                <Play className="w-3.5 h-3.5 text-white fill-current" />
                              </span>
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-xs sm:text-sm font-semibold text-[#F8F9FF] truncate">
                                {track.title}
                              </p>
                              <p className="text-[11px] text-[#A9A5C7] truncate">
                                {getCleanArtistSubtitle(track)}
                              </p>
                            </div>
                            {track.durationSeconds > 0 && (
                              <span className="text-[11px] font-mono tabular-nums text-[#A9A5C7]/80 shrink-0">
                                {formatDuration(track.durationSeconds)}
                              </span>
                            )}
                          </div>
                        ))
                      ) : (sessionDeckMode === 'recent'
                          ? sessionRecentPreview
                          : sessionTrendingPreview
                        ).length > 0 ? (
                        (sessionDeckMode === 'recent'
                          ? sessionRecentPreview
                          : sessionTrendingPreview
                        ).map((track) => {
                          const rowActive = isSameTrack(currentTrack, track);
                          const rowQueue =
                            sessionDeckMode === 'recent'
                              ? recentlyPlayed
                              : homeFeeds.trending;

                          return (
                            <div
                              key={`deck_${sessionDeckMode}_${track.id}`}
                              role="button"
                              tabIndex={0}
                              onClick={() =>
                                rowActive
                                  ? togglePlayPause()
                                  : playTrack(track, rowQueue)
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  if (rowActive) togglePlayPause();
                                  else playTrack(track, rowQueue);
                                }
                              }}
                              className={`group flex items-center gap-3 rounded-xl px-2.5 py-2 min-h-[50px] border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] cursor-pointer transition-all ${
                                rowActive
                                  ? 'bg-[rgba(var(--primary-rgb,138,43,226),0.14)] border-[rgba(var(--primary-rgb,217,70,239),0.45)]'
                                  : 'bg-white/[0.02] hover:bg-white/[0.06] border-transparent hover:border-white/[0.08]'
                              }`}
                            >
                              <div className="relative w-10 h-10 rounded-lg overflow-hidden bg-[#17132B] shrink-0">
                                <ArtworkImage
                                  src={track.thumbnailUrl}
                                  alt={track.title}
                                  className="w-full h-full"
                                />
                                {rowActive && isPlaying ? (
                                  <span className="absolute inset-0 bg-[#080713]/65 flex items-center justify-center">
                                    <LiveEqualizerBars active isPlaying size="sm" />
                                  </span>
                                ) : (
                                  <span className="absolute inset-0 bg-[#080713]/55 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                                    {rowActive ? (
                                      <Play className="w-3.5 h-3.5 text-white fill-current" />
                                    ) : (
                                      <Play className="w-3.5 h-3.5 text-white fill-current" />
                                    )}
                                  </span>
                                )}
                              </div>

                              <div className="flex-1 min-w-0">
                                <p
                                  className={`text-xs sm:text-sm font-semibold truncate ${
                                    rowActive ? 'text-[#38BDF8]' : 'text-[#F8F9FF]'
                                  }`}
                                >
                                  {track.title}
                                </p>
                                <p className="text-[11px] text-[#A9A5C7] truncate">
                                  {getCleanArtistSubtitle(track)}
                                </p>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                {track.durationSeconds > 0 && (
                                  <span className="text-[11px] font-mono tabular-nums text-[#A9A5C7]/80">
                                    {formatDuration(track.durationSeconds)}
                                  </span>
                                )}
                                {sessionDeckMode === 'recent' && (
                                  <button
                                    type="button"
                                    aria-label={`Remove ${track.title} from history`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onRemoveFromRecent(track);
                                    }}
                                    className="w-7 h-7 rounded-lg text-[#A9A5C7] hover:text-white hover:bg-white/[0.08] opacity-0 group-hover:opacity-100 focus:opacity-100 flex items-center justify-center transition-opacity"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })
                      ) : (
                        <div className="rounded-xl bg-white/[0.02] border border-white/[0.05] px-3.5 py-4 text-xs text-[#A9A5C7]">
                          Play any song to populate your quick-resume session list.
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Direct Library Shortcuts (Unboxed stats, tabular numerals) */}
                  <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-white/[0.07]">
                    <button
                      type="button"
                      onClick={handlePlayLikedTile}
                      className="min-h-[46px] rounded-xl bg-[#17132B]/90 hover:bg-[#1E1938] border border-white/[0.06] hover:border-[#D946EF]/40 px-3 py-2 flex items-center gap-2.5 text-left transition-colors min-w-0"
                    >
                      <Heart className="w-4 h-4 text-[#D946EF] fill-current shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#F8F9FF] truncate">
                          Favorites
                        </p>
                        <p className="text-[11px] text-[#A9A5C7] tabular-nums truncate">
                          {likedTracks.length} {likedTracks.length === 1 ? 'song' : 'songs'}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onNavigate('downloads')}
                      className="min-h-[46px] rounded-xl bg-[#17132B]/90 hover:bg-[#1E1938] border border-white/[0.06] hover:border-[#38BDF8]/40 px-3 py-2 flex items-center gap-2.5 text-left transition-colors min-w-0"
                    >
                      <Download className="w-4 h-4 text-[#38BDF8] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#F8F9FF] truncate">
                          MP3 Vault
                        </p>
                        <p className="text-[11px] text-[#A9A5C7] tabular-nums truncate">
                          {downloadedTracks.length} ready offline
                        </p>
                      </div>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* 2. Quick Picks — Compact Tap-to-Play Multi-Column Track List */}
          <section className="w-full min-w-0 space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3 min-w-0">
              <div className="min-w-0">
                <h2 className="text-lg sm:text-xl font-bold text-[#F8F9FF] tracking-tight truncate">
                  Quick Picks
                </h2>
                <p className="text-xs text-[#A9A5C7] mt-0.5 truncate">
                  {tasteProfile.topArtists.length > 0
                    ? `Tap to play instantly · Inspired by ${tasteProfile.topArtists.slice(0, 3).join(', ')}`
                    : preferredGenreLabels.length > 0
                    ? `Tap to play instantly · Tuned for ${preferredGenreLabels.slice(0, 2).join(' & ')}`
                    : 'Tap any track to jump straight into audio'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {quickPicksTracks.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() => playTrack(quickPicksTracks[0], quickPicksTracks)}
                      className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-xs font-semibold text-white inline-flex items-center gap-1.5 hover:opacity-95 transition-opacity whitespace-nowrap"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Play All</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleShuffleTracks(quickPicksTracks)}
                      className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#17132B] hover:bg-[#1A0B2E] border border-white/[0.08] text-xs font-medium text-[#F8F9FF] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <Shuffle className="w-3.5 h-3.5 text-[#38BDF8]" />
                      <span>Shuffle</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  disabled={isLoadingForYou}
                  onClick={onRefreshForYou}
                  aria-label="Refresh quick picks"
                  className="min-h-[36px] px-2.5 py-1.5 rounded-xl text-xs font-medium text-[#A9A5C7] hover:text-[#F8F9FF] inline-flex items-center gap-1 transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingForYou ? 'animate-spin' : ''}`} />
                  <span className="hidden sm:inline">Refresh</span>
                </button>
                <button
                  type="button"
                  onClick={handleOpenForYouCategory}
                  className="text-xs font-semibold text-[#A9A5C7] hover:text-[#38BDF8] inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                >
                  <span>See all</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {(isLoadingForYou || isLoadingHomeFeeds) && quickPicksTracks.length === 0 ? (
              <QuickPicksSkeleton count={9} />
            ) : quickPicksTracks.length > 0 ? (
              <div className="space-y-3 w-full min-w-0">
                {forYouError && forYouFeed.recommended.length === 0 && (
                  <div className="rounded-2xl bg-[#141126] border border-white/[0.08] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-[#A9A5C7]">
                      {forYouError} Showing featured tracks instead.
                    </p>
                    <button
                      type="button"
                      disabled={isLoadingForYou}
                      onClick={onRefreshForYou}
                      className="min-h-[34px] px-3 rounded-xl bg-[#17132B] hover:bg-[#1A0B2E] border border-white/[0.08] text-xs font-semibold text-[#F8F9FF] inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 whitespace-nowrap"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isLoadingForYou ? 'animate-spin' : ''}`} />
                      <span>Retry Picks</span>
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5 w-full min-w-0">
                  {quickPicksTracks.map((track) => {
                    const rowActive = isSameTrack(currentTrack, track);
                    const rowLiked = isTrackLiked(track);
                    const rowDownloaded = isTrackDownloaded(track);

                    return (
                      <div
                        key={`quick_${track.id}`}
                        role="button"
                        tabIndex={0}
                        onClick={() =>
                          rowActive
                            ? togglePlayPause()
                            : playTrack(track, quickPicksTracks)
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            if (rowActive) togglePlayPause();
                            else playTrack(track, quickPicksTracks);
                          }
                        }}
                        className={`group flex items-center gap-3 rounded-xl border px-2.5 py-2 min-h-[60px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] cursor-pointer select-none transition-all duration-200 min-w-0 ${
                          rowActive
                            ? 'bg-[rgba(var(--primary-rgb,138,43,226),0.15)] border-[rgba(var(--primary-rgb,217,70,239),0.58)] shadow-[0_8px_22px_rgba(var(--primary-rgb,138,43,226),0.18)]'
                            : 'bg-[#141126] hover:bg-[#1A1632] border-white/[0.06] hover:border-[rgba(var(--primary-rgb,138,43,226),0.4)]'
                        }`}
                      >
                        <div className="relative w-11 h-11 rounded-lg overflow-hidden bg-[#100D20] shrink-0">
                          <ArtworkImage
                            src={track.thumbnailUrl}
                            alt={track.title}
                            className="w-full h-full group-hover:scale-105 transition-transform duration-200"
                          />
                          <div
                            className={`absolute inset-0 flex items-center justify-center transition-opacity duration-150 ${
                              rowActive
                                ? 'bg-[#080713]/65 opacity-100'
                                : 'bg-[#080713]/60 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100'
                            }`}
                          >
                            {rowActive && isPlaying ? (
                              <LiveEqualizerBars active isPlaying size="sm" />
                            ) : rowActive ? (
                              <Pause className="w-4 h-4 text-white fill-current hidden group-hover:block" />
                            ) : (
                              <Play className="w-4 h-4 text-white fill-current ml-0.5" />
                            )}
                            {rowActive && !isPlaying && (
                              <Play className="w-4 h-4 text-white fill-current ml-0.5 group-hover:hidden" />
                            )}
                          </div>
                        </div>

                        <div className="flex-1 min-w-0">
                          <p
                            className={`text-sm font-semibold truncate ${
                              rowActive ? 'text-[#38BDF8]' : 'text-[#F8F9FF]'
                            }`}
                          >
                            {track.title}
                          </p>
                          <p className="text-xs text-[#A9A5C7] truncate mt-0.5">
                            {getCleanArtistSubtitle(track)}
                            {track.durationSeconds > 0 ? (
                              <span className="font-mono tabular-nums text-[#A9A5C7]/75">
                                {' '}
                                · {formatDuration(track.durationSeconds)}
                              </span>
                            ) : null}
                          </p>
                        </div>

                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              addTrackPlayNext(track);
                            }}
                            aria-label={`Play ${track.title} next`}
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#A9A5C7] hover:text-white hover:bg-white/[0.08] opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
                          >
                            <ListStart className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleLike(track);
                            }}
                            aria-label={
                              rowLiked
                                ? `Remove ${track.title} from Favorites`
                                : `Save ${track.title} to Favorites`
                            }
                            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${
                              rowLiked
                                ? 'text-[#D946EF] opacity-100 hover:bg-white/[0.08]'
                                : 'text-[#A9A5C7] hover:text-white hover:bg-white/[0.08] opacity-70 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100'
                            }`}
                          >
                            <Heart className={`w-3.5 h-3.5 ${rowLiked ? 'fill-current' : ''}`} />
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDownloadTrack(track);
                            }}
                            aria-label={
                              rowDownloaded
                                ? `Save ${track.title} .MP3`
                                : `Download ${track.title} MP3`
                            }
                            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${
                              rowDownloaded
                                ? 'text-[#38BDF8] opacity-100 hover:bg-white/[0.08]'
                                : 'text-[#A9A5C7] hover:text-white hover:bg-white/[0.08] opacity-0 group-hover:opacity-100 focus:opacity-100'
                            }`}
                          >
                            {rowDownloaded ? (
                              <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                            ) : (
                              <Download className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <DashboardFeedFallback
                title={
                  forYouError
                    ? 'Could not load personalized picks'
                    : 'No quick picks available yet'
                }
                description={
                  forYouError ||
                  'Refresh picks to load curated tracks or tune your genres and artists.'
                }
                primaryLabel="Refresh Picks"
                onPrimary={onRefreshForYou}
                isRetrying={isLoadingForYou}
                secondaryLabel="Tune Taste"
                onSecondary={() => setTasteOnboardingOpen(true)}
              />
            )}
          </section>

          {/* 2. Made for You — Personal Mixes & Quick Access */}
          <section className="space-y-5">
            <div className="flex items-end justify-between gap-3">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-[#F8F9FF] tracking-tight">
                  Made for You
                </h2>
                <p className="text-xs text-[#A9A5C7] mt-0.5">
                  Personal mixes, favorite artists, and offline collections
                </p>
              </div>
              <button
                type="button"
                onClick={handleOpenForYouCategory}
                className="text-xs font-semibold text-[#A9A5C7] hover:text-[#38BDF8] inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
              >
                <span>See all</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4">
              <button
                type="button"
                onClick={handlePlayLikedTile}
                className="group rounded-2xl bg-[#141126] hover:bg-[#1B1633] border border-white/[0.06] hover:border-[#8A2BE2]/45 p-2.5 sm:p-3 text-left transition-all"
              >
                <div className="aspect-square rounded-xl bg-gradient-to-br from-[#38BDF8] via-[#8A2BE2] to-[#D946EF] flex items-center justify-center mb-2.5 shadow-md">
                  <Heart className="w-10 h-10 text-white fill-current group-hover:scale-110 transition-transform" />
                </div>
                <p className="text-sm font-semibold text-[#F8F9FF] truncate">Favorites Mix</p>
                <p className="text-xs text-[#A9A5C7] truncate mt-0.5">
                  {likedTracks.length} {likedTracks.length === 1 ? 'song' : 'songs'}
                </p>
              </button>

              <button
                type="button"
                onClick={handleOpenForYouCategory}
                className="group rounded-2xl bg-[#141126] hover:bg-[#1B1633] border border-white/[0.06] hover:border-[#8A2BE2]/45 p-2.5 sm:p-3 text-left transition-all"
              >
                <div className="aspect-square rounded-xl overflow-hidden bg-[#100D20] mb-2.5">
                  <ArtworkImage
                    src={forYouTracks[0]?.thumbnailUrl || VISUAL_ASSETS.moodFocusCover}
                    alt="Daily Personal Mix"
                    className="w-full h-full group-hover:scale-[1.04] transition-transform duration-300"
                  />
                </div>
                <p className="text-sm font-semibold text-[#F8F9FF] truncate">Daily Personal Mix</p>
                <p className="text-xs text-[#A9A5C7] truncate mt-0.5">
                  {tasteProfile.topArtists[0]
                    ? `Featuring ${tasteProfile.topArtists[0]}`
                    : 'Adaptive sonic feed'}
                </p>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('downloads')}
                className="group rounded-2xl bg-[#141126] hover:bg-[#1B1633] border border-white/[0.06] hover:border-[#8A2BE2]/45 p-2.5 sm:p-3 text-left transition-all"
              >
                <div className="aspect-square rounded-xl bg-gradient-to-br from-[#100D20] via-[#1A0B2E] to-[#0EA5E9]/35 border border-white/[0.06] flex items-center justify-center mb-2.5 text-[#38BDF8]">
                  <Download className="w-10 h-10 group-hover:scale-110 transition-transform" />
                </div>
                <p className="text-sm font-semibold text-[#F8F9FF] truncate">Offline MP3 Vault</p>
                <p className="text-xs text-[#A9A5C7] truncate mt-0.5">
                  {downloadedTracks.length} ready offline
                </p>
              </button>

              {playlists[0] ? (
                <button
                  type="button"
                  onClick={() => onOpenPlaylist(playlists[0])}
                  className="group rounded-2xl bg-[#141126] hover:bg-[#1B1633] border border-white/[0.06] hover:border-[#8A2BE2]/45 p-2.5 sm:p-3 text-left transition-all"
                >
                  <div className="aspect-square rounded-xl overflow-hidden bg-[#100D20] mb-2.5">
                    <ArtworkImage
                      src={playlists[0].thumbnailUrl}
                      alt={playlists[0].title}
                      className="w-full h-full group-hover:scale-[1.04] transition-transform duration-300"
                    />
                  </div>
                  <p className="text-sm font-semibold text-[#F8F9FF] truncate">
                    {playlists[0].title}
                  </p>
                  <p className="text-xs text-[#A9A5C7] truncate mt-0.5">Custom Playlist</p>
                </button>
              ) : tastePreferences.preferredArtists[0] ? (
                <button
                  type="button"
                  onClick={() =>
                    onOpenArtist(
                      tastePreferences.preferredArtists[0].name,
                      tastePreferences.preferredArtists[0].imageUrl
                    )
                  }
                  className="group rounded-2xl bg-[#141126] hover:bg-[#1B1633] border border-white/[0.06] hover:border-[#8A2BE2]/45 p-2.5 sm:p-3 text-left transition-all"
                >
                  <div className="aspect-square rounded-xl overflow-hidden bg-[#100D20] mb-2.5">
                    <ArtistAvatar
                      name={tastePreferences.preferredArtists[0].name}
                      src={tastePreferences.preferredArtists[0].imageUrl}
                      className="w-full h-full rounded-none"
                    />
                  </div>
                  <p className="text-sm font-semibold text-[#F8F9FF] truncate">
                    {tastePreferences.preferredArtists[0].name} Radio
                  </p>
                  <p className="text-xs text-[#A9A5C7] truncate mt-0.5">Artist Mix</p>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigate('artists')}
                  className="group rounded-2xl bg-[#141126] hover:bg-[#1B1633] border border-white/[0.06] hover:border-[#8A2BE2]/45 p-2.5 sm:p-3 text-left transition-all"
                >
                  <div className="aspect-square rounded-xl bg-[#100D20] border border-white/[0.06] flex items-center justify-center mb-2.5 text-[#D946EF]">
                    <Users className="w-10 h-10 group-hover:scale-110 transition-transform" />
                  </div>
                  <p className="text-sm font-semibold text-[#F8F9FF] truncate">Artist Directory</p>
                  <p className="text-xs text-[#A9A5C7] truncate mt-0.5">Discover artists</p>
                </button>
              )}
            </div>

            {tastePreferences.preferredArtists.length > 0 && (
              <div className="space-y-3 pt-1">
                <div className="flex items-end justify-between gap-3">
                  <h3 className="text-base font-bold text-[#F8F9FF] tracking-tight">
                    Your Preferred Artists
                  </h3>
                  <button
                    type="button"
                    onClick={() => onNavigate('artists')}
                    className="text-xs font-semibold text-[#A9A5C7] hover:text-[#38BDF8] inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Directory</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-start gap-4 sm:gap-5 overflow-x-auto no-scrollbar pb-1">
                  {tastePreferences.preferredArtists.map((artist) => (
                    <button
                      key={`shelf_${artist.name}`}
                      type="button"
                      onClick={() => onOpenArtist(artist.name, artist.imageUrl)}
                      className="group w-24 sm:w-28 shrink-0 text-center flex flex-col items-center"
                    >
                      <ArtistAvatar
                        name={artist.name}
                        src={artist.imageUrl}
                        className="w-24 h-24 sm:w-28 sm:h-28 rounded-full group-hover:scale-[1.03] group-hover:border-[#38BDF8]/60 transition-all duration-200"
                      />
                      <p className="mt-2.5 text-xs sm:text-sm font-semibold text-[#F8F9FF] truncate w-full">
                        {artist.name}
                      </p>
                      <p className="text-[11px] text-[#A9A5C7] truncate w-full">
                        {artist.genreTag || 'Artist'}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* 3. Browse by Genre (5-Column Neon Genre Cards) */}
          <section className="space-y-4">
            <div className="flex items-end justify-between gap-3">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-[#F8F9FF] tracking-tight">
                  Browse by Genre
                </h2>
                <p className="text-xs text-[#A9A5C7] mt-0.5">
                  Find your vibe across 15 signature Velo Tune genres
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('explore')}
                className="text-xs font-semibold text-[#A9A5C7] hover:text-[#D946EF] inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
              >
                <span>See all</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-3.5">
              {genreShowcase.map((genre) => {
                const isPreferred = tasteProfile.preferredGenres.includes(genre.id);
                return (
                  <NeonGenreCard
                    key={genre.id}
                    id={genre.id}
                    label={genre.label}
                    mode="browse"
                    active={isPreferred}
                    onClick={() => handleSelectGenreCard(genre.id)}
                  />
                );
              })}
            </div>
          </section>

          {/* 4. Trending Music */}
          <section className="w-full min-w-0 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 min-w-0">
              <div className="min-w-0">
                <h2 className="text-lg sm:text-xl font-bold text-[#F8F9FF] tracking-tight truncate">
                  Trending Music
                </h2>
                <p className="text-xs text-[#A9A5C7] mt-0.5 truncate">
                  Popular releases streaming right now
                </p>
              </div>

              {homeFeeds.trending.length > 0 && (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => playTrack(homeFeeds.trending[0], homeFeeds.trending)}
                    className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-xs font-semibold text-white inline-flex items-center gap-1.5 hover:opacity-95 transition-opacity whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Play All</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleShuffleTracks(homeFeeds.trending)}
                    className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#17132B] hover:bg-[#1A0B2E] border border-white/[0.08] text-xs font-medium text-[#F8F9FF] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <Shuffle className="w-3.5 h-3.5 text-[#38BDF8]" />
                    <span>Shuffle</span>
                  </button>
                </div>
              )}
            </div>

            {isLoadingHomeFeeds && homeFeeds.trending.length === 0 ? (
              <TrackCardGridSkeleton count={8} columns={4} />
            ) : homeFeeds.trending.length > 0 ? (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4 w-full min-w-0">
                {homeFeeds.trending.slice(0, 8).map((track) => (
                  <TrackCard
                    key={track.id}
                    track={track}
                    contextQueue={homeFeeds.trending}
                    isLiked={isTrackLiked(track)}
                    isDownloaded={isTrackDownloaded(track)}
                    onToggleLike={onToggleLike}
                    onAddToPlaylist={onAddToPlaylist}
                    onDownloadTrack={onDownloadTrack}
                  />
                ))}
              </div>
            ) : (
              <DashboardFeedFallback
                title={homeFeedsError ? 'Could not load trending music' : 'Trending music is currently empty'}
                description={
                  homeFeedsError ||
                  'Retry loading the live catalog or browse curated genres in Explore.'
                }
                primaryLabel={onRetryHomeFeeds ? 'Retry Feed' : undefined}
                onPrimary={onRetryHomeFeeds}
                isRetrying={isLoadingHomeFeeds}
                secondaryLabel="Explore Genres"
                onSecondary={() => onNavigate('explore')}
              />
            )}
          </section>

          {/* 5. Recently Played (Compact shelf when user has > 3 history tracks) */}
          {recentlyPlayed.length > 3 && (
            <CarouselShelf
              title="Recently Played"
              subtitle="More from your listening history"
              tracks={recentlyPlayed.slice(0, 10)}
              actionLabel="Full History"
              onAction={() => onNavigate('history')}
              isTrackLiked={isTrackLiked}
              isTrackDownloaded={isTrackDownloaded}
              onToggleLike={onToggleLike}
              onAddToPlaylist={onAddToPlaylist}
              onDownloadTrack={onDownloadTrack}
              onRemoveTrack={onRemoveFromRecent}
              removeActionLabel="Remove from history"
            />
          )}

          {/* 6. New Releases */}
          <CarouselShelf
            title="New Releases"
            subtitle="Fresh singles and modern studio recordings"
            tracks={homeFeeds.newReleases}
            isLoading={isLoadingHomeFeeds}
            actionLabel="Play all"
            onAction={() =>
              homeFeeds.newReleases[0] &&
              playTrack(homeFeeds.newReleases[0], homeFeeds.newReleases)
            }
            isTrackLiked={isTrackLiked}
            isTrackDownloaded={isTrackDownloaded}
            onToggleLike={onToggleLike}
            onAddToPlaylist={onAddToPlaylist}
            onDownloadTrack={onDownloadTrack}
          />
        </>
      )}
    </div>
  );
};

interface ExploreViewProps {
  selectedMood: MoodPreset | null;
  moodTracks: UnifiedTrack[];
  isLoadingMood: boolean;
  homeFeeds: HomeCatalogFeeds;
  forYouTracks: UnifiedTrack[];
  isTrackLiked: (track: UnifiedTrack) => boolean;
  isTrackDownloaded: (track: UnifiedTrack) => boolean;
  onSelectMood: (mood: MoodPreset) => void;
  onOpenArtist: (artistName: string, imageUrl?: string) => void;
  onNavigate: (view: ActiveView) => void;
  onToggleLike: (track: UnifiedTrack) => void;
  onAddToPlaylist: (track: UnifiedTrack) => void;
  onDownloadTrack: (track: UnifiedTrack) => void;
}

export const ExploreView: React.FC<ExploreViewProps> = ({
  selectedMood,
  moodTracks,
  isLoadingMood,
  homeFeeds,
  forYouTracks,
  isTrackLiked,
  isTrackDownloaded,
  onSelectMood,
  onOpenArtist,
  onNavigate,
  onToggleLike,
  onAddToPlaylist,
  onDownloadTrack,
}) => {
  const { playTrack, toggleShuffle, isShuffled, tastePreferences } = usePlayer();

  const popularArtists = useMemo<ArtistCatalogItem[]>(() => {
    const seen = new Set<string>();
    const list: ArtistCatalogItem[] = [];

    for (const p of tastePreferences.preferredArtists) {
      const k = p.name.toLowerCase();
      if (!seen.has(k)) {
        seen.add(k);
        list.push({ name: p.name, imageUrl: p.imageUrl || '', genreTag: p.genreTag });
      }
    }

    for (const track of [...homeFeeds.trending, ...homeFeeds.featured]) {
      for (const artistName of extractCleanArtistNames(track.artist)) {
        const k = artistName.toLowerCase();
        if (!seen.has(k) && list.length < 12) {
          seen.add(k);
          list.push({ name: artistName, imageUrl: '' });
        }
      }
    }

    for (const seed of CURATED_ONBOARDING_ARTISTS) {
      const k = seed.name.toLowerCase();
      if (!seen.has(k) && list.length < 14) {
        seen.add(k);
        list.push({ name: seed.name, imageUrl: '', genreTag: seed.genreLabel });
      }
    }

    return list;
  }, [tastePreferences.preferredArtists, homeFeeds.trending, homeFeeds.featured]);

  const orderedNeonGenres = useMemo(() => {
    const prefSet = new Set(tastePreferences.preferredGenres);
    if (prefSet.size === 0) return TASTE_GENRE_OPTIONS;
    return [
      ...TASTE_GENRE_OPTIONS.filter((g) => prefSet.has(g.id)),
      ...TASTE_GENRE_OPTIONS.filter((g) => !prefSet.has(g.id)),
    ];
  }, [tastePreferences.preferredGenres]);

  const handleSelectNeonGenre = (genreId: string) => {
    const match = YOUTUBE_MUSIC_MOODS.find((m) => m.id === genreId);
    if (match) {
      onSelectMood(match);
    }
  };

  return (
    <div className="w-full min-w-0 space-y-9">
      {/* Browse · Genres Neon Headphones Hero Banner */}
      <GenresHeroBanner
        kicker="Browse"
        title="Genres"
        subtitle="Find your vibe. Explore music by genre."
        actionButton={
          <button
            type="button"
            onClick={() => onNavigate('artists')}
            className="min-h-[40px] px-4 py-2 rounded-full bg-[#17132B]/90 hover:bg-[#1A0B2E] border border-[#D946EF]/40 backdrop-blur-md text-xs font-semibold text-[#F8F9FF] inline-flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <Users className="w-4 h-4 text-[#D946EF]" />
            <span>Artist Directory</span>
          </button>
        }
      />

      {/* 5-Column Neon Genre Cards Grid */}
      <section className="space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-3.5">
          {orderedNeonGenres.map((genre) => {
            const active = selectedMood?.id === genre.id;
            return (
              <NeonGenreCard
                key={`browse_genre_${genre.id}`}
                id={genre.id}
                label={genre.label}
                mode="browse"
                active={active}
                onClick={() => handleSelectNeonGenre(genre.id)}
              />
            );
          })}
        </div>
      </section>

      {/* Trending Genres — Featured Strip */}
      <section className="space-y-3.5">
        <div className="flex items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-1 h-4 rounded-full bg-gradient-to-b from-[#38BDF8] to-[#D946EF]" />
              <h2 className="text-lg font-bold text-[#F8F9FF] tracking-tight">
                Trending Genres
              </h2>
            </div>
            <p className="text-xs text-[#A9A5C7] mt-0.5">What&apos;s hot right now</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="min-h-[34px] px-3.5 py-1.5 rounded-full bg-[#17132B] hover:bg-[#1A0B2E] border border-white/[0.08] text-xs font-semibold text-[#F8F9FF] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <span>See all</span>
            <ChevronRight className="w-3.5 h-3.5 text-[#D946EF]" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-3.5">
          {orderedNeonGenres.slice(0, 5).map((genre) => (
            <NeonGenreCard
              key={`trending_genre_${genre.id}`}
              id={genre.id}
              label={genre.label}
              mode="browse"
              active={selectedMood?.id === genre.id}
              onClick={() => handleSelectNeonGenre(genre.id)}
            />
          ))}
        </div>
      </section>

      {/* Popular Artists Circular Row */}
      {popularArtists.length > 0 && (
        <section className="space-y-3.5">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[#F8F9FF] tracking-tight">Popular Artists</h2>
              <p className="text-xs text-[#A9A5C7] mt-0.5">
                Tap an artist portrait to open tracks and related musicians
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('artists')}
              className="text-xs font-semibold text-[#A9A5C7] hover:text-[#D946EF] inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
            >
              <span>Search All</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-start gap-4 sm:gap-5 overflow-x-auto no-scrollbar pb-1">
            {popularArtists.map((artist) => (
              <button
                key={`browse_artist_${artist.name}`}
                type="button"
                onClick={() => onOpenArtist(artist.name, artist.imageUrl || undefined)}
                className="group w-24 sm:w-28 shrink-0 text-center flex flex-col items-center"
              >
                <ArtistAvatar
                  name={artist.name}
                  src={artist.imageUrl || undefined}
                  className="w-24 h-24 sm:w-28 sm:h-28 rounded-full group-hover:scale-[1.03] group-hover:border-[#D946EF]/60 transition-all duration-200"
                />
                <p className="mt-2.5 text-xs sm:text-sm font-semibold text-[#F8F9FF] truncate w-full">
                  {artist.name}
                </p>
                <p className="text-[11px] text-[#A9A5C7] truncate w-full">
                  {artist.genreTag || 'Artist'}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Active Collection Tracks */}
      <section className="space-y-4">
        <div className="relative overflow-hidden flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-[#17132B] border border-[#8A2BE2]/25 p-5 sm:p-6">
          {selectedMood?.coverUrl && (
            <div className="absolute inset-0 pointer-events-none">
              <img
                src={selectedMood.coverUrl}
                alt={selectedMood.label}
                className="w-full h-full object-cover object-right opacity-45"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#080713] via-[#100D20]/85 to-[#17132B]/45" />
            </div>
          )}
          <div className="relative z-10">
            <h2 className="text-lg sm:text-xl font-bold text-[#F8F9FF] tracking-tight">
              {selectedMood ? selectedMood.label : 'Select a collection'}
            </h2>
            {selectedMood && (
              <p className="text-xs text-[#A9A5C7] mt-0.5">{selectedMood.subtitle}</p>
            )}
          </div>

          {moodTracks.length > 0 && (
            <div className="relative z-10 flex items-center gap-2">
              <button
                type="button"
                onClick={() => playTrack(moodTracks[0], moodTracks)}
                className="min-h-[38px] px-4 py-1.5 rounded-xl bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Play Collection</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const idx = Math.floor(Math.random() * moodTracks.length);
                  if (!isShuffled) toggleShuffle();
                  playTrack(moodTracks[idx], moodTracks);
                }}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#17132B]/90 hover:bg-[#1A0B2E] border border-white/[0.08] text-[#F8F9FF] text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Shuffle className="w-3.5 h-3.5 text-[#D946EF]" />
                <span>Shuffle</span>
              </button>
            </div>
          )}
        </div>

        {isLoadingMood ? (
          <TrackCardGridSkeleton count={10} columns={5} />
        ) : moodTracks.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 w-full min-w-0">
            {moodTracks.map((track) => (
              <TrackCard
                key={track.id}
                track={track}
                contextQueue={moodTracks}
                isLiked={isTrackLiked(track)}
                isDownloaded={isTrackDownloaded(track)}
                onToggleLike={onToggleLike}
                onAddToPlaylist={onAddToPlaylist}
                onDownloadTrack={onDownloadTrack}
              />
            ))}
          </div>
        ) : (
          <DashboardFeedFallback
            title={
              selectedMood
                ? `Could not load ${selectedMood.label}`
                : 'Select a genre collection'
            }
            description="Tap Try Again to reload tracks for this genre or choose another mood card above."
            primaryLabel={selectedMood ? 'Try Again' : undefined}
            onPrimary={selectedMood ? () => onSelectMood(selectedMood) : undefined}
            isRetrying={isLoadingMood}
          />
        )}
      </section>

      {/* Trending Tracks Shelf */}
      <CarouselShelf
        title="Trending Tracks"
        subtitle="Global hits gaining momentum across Velo Tune"
        tracks={homeFeeds.trending}
        actionLabel="Play all"
        onAction={() =>
          homeFeeds.trending[0] && playTrack(homeFeeds.trending[0], homeFeeds.trending)
        }
        isTrackLiked={isTrackLiked}
        isTrackDownloaded={isTrackDownloaded}
        onToggleLike={onToggleLike}
        onAddToPlaylist={onAddToPlaylist}
        onDownloadTrack={onDownloadTrack}
      />

      {/* Personalized Recommendations Shelf */}
      <CarouselShelf
        title="Personalized Recommendations"
        subtitle="Curated around your listening taste"
        tracks={forYouTracks}
        isTrackLiked={isTrackLiked}
        isTrackDownloaded={isTrackDownloaded}
        onToggleLike={onToggleLike}
        onAddToPlaylist={onAddToPlaylist}
        onDownloadTrack={onDownloadTrack}
      />

      {/* New Releases Shelf */}
      <CarouselShelf
        title="New Releases"
        subtitle="Latest drops & fresh studio sessions"
        tracks={homeFeeds.newReleases}
        isTrackLiked={isTrackLiked}
        isTrackDownloaded={isTrackDownloaded}
        onToggleLike={onToggleLike}
        onAddToPlaylist={onAddToPlaylist}
        onDownloadTrack={onDownloadTrack}
      />
    </div>
  );
};
