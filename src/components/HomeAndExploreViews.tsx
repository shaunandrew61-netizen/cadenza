import React, { useMemo } from 'react';
import {
  Play,
  Shuffle,
  Heart,
  Plus,
  RotateCcw,
  RefreshCw,
  SlidersHorizontal,
  Compass,
  Clock,
  Users,
  Download,
  ChevronRight,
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

interface HomeViewProps {
  isConnected: boolean;
  userDisplayName?: string | null;
  homeFeeds: HomeCatalogFeeds;
  isLoadingHomeFeeds: boolean;
  tasteProfile: TasteProfile;
  forYouFeed: ForYouFeedPayload;
  isLoadingForYou: boolean;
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

const CarouselSkeleton: React.FC<{ count?: number }> = ({ count = 5 }) => (
  <div className="flex items-start gap-3.5 sm:gap-4 overflow-hidden pb-1">
    {Array.from({ length: count }).map((_, idx) => (
      <div key={idx} className="w-36 sm:w-44 shrink-0 space-y-2.5 animate-pulse">
        <div className="aspect-square rounded-2xl bg-[#17132B] border border-white/[0.06]" />
        <div className="h-3.5 w-3/4 rounded bg-white/[0.07]" />
        <div className="h-2.5 w-1/2 rounded bg-white/[0.04]" />
      </div>
    ))}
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
    <section className="space-y-3.5">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-[#F8F9FF] tracking-tight">
            {title}
          </h2>
          {subtitle && (
            <p className="text-xs text-[#A9A5C7] mt-0.5">{subtitle}</p>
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
        <div className="flex items-start gap-3.5 sm:gap-4 overflow-x-auto no-scrollbar pb-1">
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
  tasteProfile,
  forYouFeed,
  isLoadingForYou,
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
    playTrack,
    togglePlayPause,
    toggleShuffle,
    isShuffled,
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

  const handleResumeRecent = () => {
    if (!mostRecentTrack) return;
    if (currentTrack?.id === mostRecentTrack.id) {
      togglePlayPause();
    } else {
      playTrack(mostRecentTrack, recentlyPlayed);
    }
  };

  const handleOpenForYouCategory = () => {
    const fy = HOME_CATEGORIES.find((c) => c.id === 'for-you');
    if (fy) onSelectCategory(fy);
  };

  const handleStartListening = () => {
    if (currentTrack) {
      togglePlayPause();
      return;
    }
    if (allMainTracks.length > 0) {
      playTrack(allMainTracks[0], allMainTracks);
    } else {
      onSelectMood(YOUTUBE_MUSIC_MOODS[0]);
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
    <div className="space-y-9">
      {/* Top Personalized Welcome & Category Strip */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-xl sm:text-2xl md:text-3xl font-bold text-[#F8F9FF] tracking-tight">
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

          <div className="space-y-4">
            <div>
              <h3 className="text-lg font-bold text-[#F8F9FF] tracking-tight">
                Recommended for You
              </h3>
              <p className="text-xs text-[#A9A5C7] mt-0.5">
                {tasteProfile.hasSignals
                  ? 'Fresh tracks matched to your listening history and saved songs'
                  : 'Standout picks to kick off your personalized mix'}
              </p>
            </div>

            {isLoadingForYou ? (
              <TrackCardGridSkeleton count={10} />
            ) : forYouTracks.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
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
            ) : (
              <div className="rounded-3xl bg-[#17132B] border border-white/[0.06] p-8 sm:p-10 text-center space-y-4">
                <p className="text-sm text-[#A9A5C7]">
                  Tap Refresh Picks for global standout tracks, or pick a few genres to tune your
                  mix.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={onRefreshForYou}
                    className="min-h-[38px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Refresh Picks</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTasteOnboardingOpen(true)}
                    className="min-h-[38px] px-4 py-2 rounded-xl bg-white/[0.08] hover:bg-white/14 text-[#F8F9FF] text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 text-[#D946EF]" />
                    <span>Tune Taste</span>
                  </button>
                </div>
              </div>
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
            <TrackCardGridSkeleton count={10} />
          ) : categoryTracks.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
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
            <div className="rounded-3xl bg-[#17132B] border border-white/[0.06] p-10 text-center">
              <p className="text-sm text-[#A9A5C7]">
                Could not load songs for {selectedCategory.title} right now.
              </p>
            </div>
          )}
        </section>
      ) : (
        /* Full SONARA Home Dashboard */
        <>
          {/* SONARA Wide Editorial Hero Banner */}
          <section className="relative rounded-2xl overflow-hidden border border-white/[0.08] bg-[#100D20] min-h-[195px] sm:min-h-[220px] flex items-center shadow-[0_18px_45px_rgba(8,5,22,0.55)]">
            <div className="absolute inset-0">
              <ArtworkImage
                src={VISUAL_ASSETS.heroStudioBanner}
                alt="Cadenza acoustic stage"
                className="w-full h-full object-cover opacity-85"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#080713] via-[#130C24]/85 to-[#080713]/20" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#080713]/80 via-transparent to-transparent" />
            </div>

            <div className="relative z-10 p-6 sm:p-8 max-w-xl space-y-3.5">
              <p className="text-xs font-medium text-[#38BDF8] tracking-wide">
                Your personal sound studio
              </p>
              <div className="space-y-1.5">
                <h2 className="font-display text-2xl sm:text-3xl lg:text-[36px] font-bold text-[#F8F9FF] leading-[1.15] tracking-tight">
                  Your sound.
                  <br />
                  <span className="bg-gradient-to-r from-[#F8F9FF] via-[#38BDF8] to-[#D946EF] bg-clip-text text-transparent">
                    Your world.
                  </span>
                </h2>
                <p className="text-xs sm:text-sm text-[#A9A5C7]">
                  Discover. Listen. Feel.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
                <button
                  type="button"
                  onClick={handleStartListening}
                  className="min-h-[40px] px-5 py-2 rounded-full bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#080713] text-xs sm:text-sm font-bold inline-flex items-center gap-2 shadow-[0_8px_22px_rgba(14,165,233,0.35)] active:scale-[0.98] transition-all whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Start Listening</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('explore')}
                  className="min-h-[40px] px-4 py-2 rounded-full bg-[#17132B]/85 hover:bg-[#17132B] border border-white/15 hover:border-[#D946EF]/45 backdrop-blur-md text-[#F8F9FF] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                >
                  <Compass className="w-3.5 h-3.5 text-[#D946EF]" />
                  <span>Explore</span>
                </button>
              </div>
            </div>
          </section>

          {/* 1. Recommended for You (4-Column Showcase Grid) */}
          <section className="space-y-4">
            <div className="flex items-end justify-between gap-3">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-[#F8F9FF] tracking-tight">
                  Recommended for You
                </h2>
                <p className="text-xs text-[#A9A5C7] mt-0.5">
                  {tasteProfile.topArtists.length > 0
                    ? `Inspired by ${tasteProfile.topArtists.slice(0, 3).join(', ')}`
                    : preferredGenreLabels.length > 0
                    ? `Matched to your ${preferredGenreLabels.slice(0, 2).join(' & ')} taste`
                    : 'Curated mixes adapted to what you play and favorite'}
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

            {isLoadingForYou && forYouTracks.length === 0 ? (
              <TrackCardGridSkeleton count={4} />
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4">
                {forYouTracks.slice(0, 8).map((track) => (
                  <TrackCard
                    key={`home_rec_${track.id}`}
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
                  Find your vibe across 15 signature Cadenza genres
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
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-[#F8F9FF] tracking-tight">
                  Trending Music
                </h2>
                <p className="text-xs text-[#A9A5C7] mt-0.5">
                  Popular releases streaming right now
                </p>
              </div>

              {homeFeeds.trending.length > 0 && (
                <div className="flex items-center gap-2">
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

            {isLoadingHomeFeeds ? (
              <TrackCardGridSkeleton count={8} />
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4">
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
            )}
          </section>

          {/* 5. Recently Played (Compact shelf for smaller screens & quick resume) */}
          {recentlyPlayed.length > 0 ? (
            <section className="space-y-3.5 xl:hidden">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <h2 className="text-lg sm:text-xl font-bold text-[#F8F9FF] tracking-tight">
                    Recently Played
                  </h2>
                  <p className="text-xs text-[#A9A5C7] mt-0.5">
                    Pick up right where you left off
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleResumeRecent}
                    className="min-h-[34px] px-3.5 py-1.5 rounded-xl bg-[#17132B] hover:bg-[#1A0B2E] border border-white/[0.08] text-xs font-semibold text-[#F8F9FF] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-[#38BDF8]" />
                    <span>Resume</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('history')}
                    className="text-xs font-semibold text-[#A9A5C7] hover:text-[#38BDF8] inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                  >
                    <span>History</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex items-start gap-3.5 sm:gap-4 overflow-x-auto no-scrollbar pb-1">
                {recentlyPlayed.map((track) => (
                  <TrackCard
                    key={`recent_${track.id}`}
                    track={track}
                    contextQueue={recentlyPlayed}
                    variant="carousel"
                    isLiked={isTrackLiked(track)}
                    isDownloaded={isTrackDownloaded(track)}
                    onToggleLike={onToggleLike}
                    onAddToPlaylist={onAddToPlaylist}
                    onDownloadTrack={onDownloadTrack}
                    onRemoveTrack={onRemoveFromRecent}
                    removeActionLabel="Remove from history"
                  />
                ))}
              </div>
            </section>
          ) : (
            <section className="rounded-2xl bg-[#141126] border border-white/[0.07] px-5 py-4 flex flex-wrap items-center justify-between gap-3 xl:hidden">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#17132B] border border-white/[0.06] flex items-center justify-center text-[#38BDF8] shrink-0">
                  <Clock className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-[#F8F9FF]">Recently Played</h2>
                  <p className="text-xs text-[#A9A5C7] truncate">
                    Songs and artists you stream appear here for instant resume.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleStartListening}
                className="min-h-[36px] px-4 py-1.5 rounded-xl bg-[#17132B] hover:bg-[#1A0B2E] border border-[#8A2BE2]/35 text-xs font-semibold text-[#F8F9FF] whitespace-nowrap"
              >
                Play First Track
              </button>
            </section>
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
    <div className="space-y-9">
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
          <TrackCardGridSkeleton count={8} />
        ) : moodTracks.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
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
        ) : null}
      </section>

      {/* Trending Tracks Shelf */}
      <CarouselShelf
        title="Trending Tracks"
        subtitle="Global hits gaining momentum across Cadenza"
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
