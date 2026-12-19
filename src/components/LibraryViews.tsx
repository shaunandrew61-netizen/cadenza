import React, { useEffect, useMemo, useState } from 'react';
import {
  Play,
  Shuffle,
  Plus,
  Heart,
  ListMusic,
  ArrowLeft,
  Edit3,
  Trash2,
  Search,
  Check,
  X,
  Loader2,
  Clock,
  Users,
  Download,
} from 'lucide-react';
import { ActiveView, UnifiedTrack, UserPlaylist } from '../types/music';
import { usePlayer } from '../context/PlayerContext';
import { searchPublicCatalogMusic } from '../services/youtubeApi';
import { extractCleanArtistNames } from '../utils/tasteProfile';
import {
  cleanYouTubeMusicMetadata,
  getCleanArtistSubtitle,
  getTrackSignature,
} from '../utils/formatters';
import { ArtworkImage } from './ArtworkImage';
import { ArtistAvatar } from './ArtistAvatar';
import { TrackCard, TrackCardGridSkeleton } from './TrackCard';

interface LikedMusicViewProps {
  isConnected: boolean;
  likedTracks: UnifiedTrack[];
  playlistsCount?: number;
  downloadedCount?: number;
  isLoading: boolean;
  isTrackDownloaded?: (track: UnifiedTrack) => boolean;
  onOpenAuth: (tab?: 'profiles' | 'edit-profile') => void;
  onNavigate?: (view: ActiveView) => void;
  onOpenArtist?: (artistName: string, imageUrl?: string) => void;
  onRequestUnlikeTrack: (track: UnifiedTrack) => void;
  onAddToPlaylist: (track: UnifiedTrack) => void;
  onDownloadTrack?: (track: UnifiedTrack) => void;
}

export const LikedMusicView: React.FC<LikedMusicViewProps> = ({
  likedTracks,
  playlistsCount = 0,
  downloadedCount = 0,
  isLoading,
  isTrackDownloaded,
  onNavigate,
  onOpenArtist,
  onRequestUnlikeTrack,
  onAddToPlaylist,
  onDownloadTrack,
}) => {
  const { playTrack, toggleShuffle, isShuffled, tastePreferences } = usePlayer();
  const [filterText, setFilterText] = useState<string>('');
  const [favoritesTab, setFavoritesTab] = useState<'songs' | 'artists'>('songs');

  const displayedTracks = likedTracks.filter((t) => {
    if (filterText.trim()) {
      const q = filterText.toLowerCase();
      return t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q);
    }
    return true;
  });

  const favoriteArtists = tastePreferences.preferredArtists;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F8F9FF] tracking-tight">
            Favorites
          </h1>
          <p className="mt-1 text-sm text-[#A9A5C7]">
            Your liked songs, favorite artists, saved playlists, and offline downloads.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {favoritesTab === 'songs' && displayedTracks.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => playTrack(displayedTracks[0], displayedTracks)}
                className="min-h-[40px] px-4 sm:px-5 py-2 rounded-xl bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 hover:opacity-95 transition-opacity whitespace-nowrap shadow-md"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Play All</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const idx = Math.floor(Math.random() * displayedTracks.length);
                  if (!isShuffled) toggleShuffle();
                  playTrack(displayedTracks[idx], displayedTracks);
                }}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#17132B] hover:bg-[#1A0B2E] border border-white/[0.08] text-[#F8F9FF] text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <Shuffle className="w-4 h-4 text-[#D946EF]" />
                <span>Shuffle</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Favorites Hub Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Favorites sections"
          className="flex flex-wrap items-center gap-2"
        >
          <button
            type="button"
            role="tab"
            aria-selected={favoritesTab === 'songs'}
            onClick={() => setFavoritesTab('songs')}
            className={`min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
              favoritesTab === 'songs'
                ? 'bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white shadow-sm'
                : 'bg-[#100D20] hover:bg-[#17132B] border border-white/[0.08] text-[#A9A5C7] hover:text-white'
            }`}
          >
            <Heart className="w-3.5 h-3.5" />
            <span>Liked Songs ({likedTracks.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={favoritesTab === 'artists'}
            onClick={() => setFavoritesTab('artists')}
            className={`min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
              favoritesTab === 'artists'
                ? 'bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white shadow-sm'
                : 'bg-[#100D20] hover:bg-[#17132B] border border-white/[0.08] text-[#A9A5C7] hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Favorite Artists ({favoriteArtists.length})</span>
          </button>

          {onNavigate && (
            <>
              <button
                type="button"
                onClick={() => onNavigate('playlists')}
                className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#100D20] hover:bg-[#17132B] border border-white/[0.08] text-xs font-semibold text-[#A9A5C7] hover:text-white inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <ListMusic className="w-3.5 h-3.5 text-[#D946EF]" />
                <span>Playlists ({playlistsCount})</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('downloads')}
                className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#100D20] hover:bg-[#17132B] border border-white/[0.08] text-xs font-semibold text-[#A9A5C7] hover:text-white inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 text-[#D946EF]" />
                <span>Offline Vault ({downloadedCount})</span>
              </button>
            </>
          )}
        </div>
      </div>

      {favoritesTab === 'artists' ? (
        favoriteArtists.length === 0 ? (
          <div className="rounded-3xl bg-[#17132B] border border-white/[0.07] p-10 text-center space-y-3">
            <Users className="w-9 h-9 text-[#D946EF] mx-auto" />
            <p className="text-sm font-semibold text-[#F8F9FF]">No favorite artists yet.</p>
            <p className="text-xs text-[#A9A5C7] max-w-md mx-auto">
              Follow musicians from the Artist Directory or Browse to prioritize their releases.
            </p>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('artists')}
                className="mt-2 min-h-[40px] px-5 py-2 rounded-xl bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white text-xs font-semibold"
              >
                Explore Artists
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {favoriteArtists.map((artist) => (
              <button
                key={`fav_artist_${artist.name}`}
                type="button"
                onClick={() =>
                  onOpenArtist
                    ? onOpenArtist(artist.name, artist.imageUrl)
                    : onNavigate?.('artists')
                }
                className="group rounded-2xl bg-[#17132B] hover:bg-[#1A0B2E] border border-white/[0.07] hover:border-[#8A2BE2]/50 p-4 flex flex-col items-center text-center transition-all"
              >
                <ArtistAvatar
                  name={artist.name}
                  src={artist.imageUrl}
                  className="w-24 h-24 sm:w-28 sm:h-28 rounded-full group-hover:scale-[1.03] transition-transform"
                />
                <p className="mt-3 text-sm font-semibold text-[#F8F9FF] truncate w-full">
                  {artist.name}
                </p>
                <p className="mt-0.5 text-xs text-[#A9A5C7] truncate w-full">
                  {artist.genreTag || 'Favorite Artist'}
                </p>
              </button>
            ))}
          </div>
        )
      ) : (
        <>
          {/* Filter Bar */}
          {likedTracks.length > 0 && (
            <div className="relative max-w-sm">
              <Search className="w-4 h-4 text-[#A9A5C7] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                placeholder="Filter liked songs..."
                className="w-full rounded-xl bg-[#100D20] border border-white/[0.08] pl-9 pr-3.5 py-2.5 text-xs text-[#F8F9FF] placeholder-[#A9A5C7]/60 focus:outline-none focus:border-[#D946EF]"
              />
            </div>
          )}

          {isLoading && likedTracks.length === 0 ? (
            <TrackCardGridSkeleton count={8} />
          ) : displayedTracks.length === 0 ? (
            <div className="rounded-3xl bg-[#17132B] border border-white/[0.06] p-10 text-center">
              <Heart className="w-9 h-9 text-[#D946EF] mx-auto mb-3" />
              <p className="text-sm font-medium text-[#F8F9FF]">
                {likedTracks.length > 0 ? 'No songs matched your filter.' : 'No liked songs yet.'}
              </p>
              <p className="text-xs text-[#A9A5C7] mt-1 max-w-md mx-auto">
                Tap the heart icon on any song card in Home, Browse, Search, or Downloads to save it here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
              {displayedTracks.map((track) => (
                <TrackCard
                  key={track.id}
                  track={track}
                  contextQueue={displayedTracks}
                  isLiked={true}
                  isDownloaded={isTrackDownloaded ? isTrackDownloaded(track) : false}
                  onToggleLike={onRequestUnlikeTrack}
                  onAddToPlaylist={onAddToPlaylist}
                  onDownloadTrack={onDownloadTrack}
                  onRemoveTrack={onRequestUnlikeTrack}
                  removeActionLabel="Remove from Favorites"
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};

interface HistoryViewProps {
  recentlyPlayed: UnifiedTrack[];
  isTrackLiked: (track: UnifiedTrack) => boolean;
  isTrackDownloaded: (track: UnifiedTrack) => boolean;
  onNavigate: (view: ActiveView) => void;
  onOpenArtist: (artistName: string, imageUrl?: string) => void;
  onToggleLike: (track: UnifiedTrack) => void;
  onAddToPlaylist: (track: UnifiedTrack) => void;
  onDownloadTrack: (track: UnifiedTrack) => void;
  onRemoveFromRecent: (track: UnifiedTrack) => void;
  onRequestClearHistory: () => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  recentlyPlayed,
  isTrackLiked,
  isTrackDownloaded,
  onNavigate,
  onOpenArtist,
  onToggleLike,
  onAddToPlaylist,
  onDownloadTrack,
  onRemoveFromRecent,
  onRequestClearHistory,
}) => {
  const { playTrack, toggleShuffle, isShuffled } = usePlayer();

  const recentArtists = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const track of recentlyPlayed) {
      for (const name of extractCleanArtistNames(track.artist)) {
        const key = name.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          list.push(name);
          if (list.length >= 12) return list;
        }
      }
    }
    return list;
  }, [recentlyPlayed]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F8F9FF] tracking-tight">
            History
          </h1>
          <p className="mt-1 text-sm text-[#A9A5C7]">
            Recently played songs, artists, and listening sessions.
          </p>
        </div>

        {recentlyPlayed.length > 0 && (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => playTrack(recentlyPlayed[0], recentlyPlayed)}
              className="min-h-[40px] px-4 sm:px-5 py-2 rounded-xl bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 hover:opacity-95 transition-opacity whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Resume All</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const idx = Math.floor(Math.random() * recentlyPlayed.length);
                if (!isShuffled) toggleShuffle();
                playTrack(recentlyPlayed[idx], recentlyPlayed);
              }}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#17132B] hover:bg-[#1A0B2E] border border-white/[0.08] text-[#F8F9FF] text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <Shuffle className="w-4 h-4 text-[#D946EF]" />
              <span>Shuffle</span>
            </button>
            <button
              type="button"
              onClick={onRequestClearHistory}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <Trash2 className="w-4 h-4" />
              <span>Clear History</span>
            </button>
          </div>
        )}
      </div>

      {recentlyPlayed.length === 0 ? (
        <div className="rounded-3xl bg-[#17132B] border border-white/[0.07] p-10 text-center space-y-3">
          <Clock className="w-9 h-9 text-[#D946EF] mx-auto" />
          <p className="text-base font-semibold text-[#F8F9FF]">No listening history yet</p>
          <p className="text-xs sm:text-sm text-[#A9A5C7] max-w-md mx-auto">
            Tracks and artists you stream on Velo Tune appear here automatically so you can jump back in anytime.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('explore')}
            className="mt-2 min-h-[40px] px-5 py-2 rounded-xl bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white text-xs font-semibold"
          >
            Browse Music
          </button>
        </div>
      ) : (
        <>
          {recentArtists.length > 0 && (
            <section className="space-y-3.5">
              <h2 className="text-base sm:text-lg font-bold text-[#F8F9FF] tracking-tight">
                Recently Played Artists
              </h2>
              <div className="flex items-start gap-4 overflow-x-auto no-scrollbar pb-1">
                {recentArtists.map((artistName) => (
                  <button
                    key={`hist_artist_${artistName}`}
                    type="button"
                    onClick={() => onOpenArtist(artistName)}
                    className="group w-24 shrink-0 text-center flex flex-col items-center"
                  >
                    <ArtistAvatar
                      name={artistName}
                      className="w-20 h-20 sm:w-24 sm:h-24 rounded-full group-hover:scale-[1.03] group-hover:border-[#D946EF]/60 transition-all"
                    />
                    <p className="mt-2 text-xs font-semibold text-[#F8F9FF] truncate w-full">
                      {artistName}
                    </p>
                    <p className="text-[11px] text-[#A9A5C7]">Artist</p>
                  </button>
                ))}
              </div>
            </section>
          )}

          <section className="space-y-4">
            <h2 className="text-base sm:text-lg font-bold text-[#F8F9FF] tracking-tight">
              Recently Played Tracks ({recentlyPlayed.length})
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
              {recentlyPlayed.map((track) => (
                <TrackCard
                  key={`history_card_${track.id}`}
                  track={track}
                  contextQueue={recentlyPlayed}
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
        </>
      )}
    </div>
  );
};

interface PlaylistsGridViewProps {
  playlists: UserPlaylist[];
  isLoading: boolean;
  onOpenPlaylist: (playlist: UserPlaylist) => void;
  onOpenArtistsTab?: () => void;
  onCreateNewClick: () => void;
  onEditPlaylistClick: (playlist: UserPlaylist) => void;
  onDeletePlaylistClick: (playlist: UserPlaylist) => void;
}

export const PlaylistsGridView: React.FC<PlaylistsGridViewProps> = ({
  playlists,
  isLoading,
  onOpenPlaylist,
  onOpenArtistsTab,
  onCreateNewClick,
  onEditPlaylistClick,
  onDeletePlaylistClick,
}) => {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F8F9FF] tracking-tight">
            Playlists
          </h1>
          <p className="text-sm text-[#A9A5C7] mt-1">
            Create and curate your custom sonic collections and preferred artists.
          </p>
        </div>

        <button
          type="button"
          onClick={onCreateNewClick}
          className="min-h-[40px] px-4 sm:px-5 py-2 rounded-xl bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 hover:opacity-95 transition-opacity whitespace-nowrap shadow-md"
        >
          <Plus className="w-4 h-4" />
          <span>New Playlist</span>
        </button>
      </div>

      {onOpenArtistsTab && (
        <div role="tablist" aria-label="Library sections" className="flex items-center gap-2">
          <button
            type="button"
            role="tab"
            aria-selected={true}
            className="min-h-[38px] px-4 py-1.5 rounded-xl bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white text-xs font-semibold shadow-sm transition-colors whitespace-nowrap"
          >
            Playlists
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={false}
            onClick={onOpenArtistsTab}
            className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#100D20] hover:bg-[#17132B] border border-white/[0.08] text-xs font-semibold text-[#A9A5C7] hover:text-white transition-colors whitespace-nowrap"
          >
            Artists
          </button>
        </div>
      )}

      {isLoading && playlists.length === 0 ? (
        <TrackCardGridSkeleton count={6} />
      ) : playlists.length === 0 ? (
        <div className="rounded-3xl bg-[#17132B] border border-white/[0.06] p-10 text-center">
          <ListMusic className="w-9 h-9 text-[#D946EF] mx-auto mb-3" />
          <p className="text-sm font-medium text-[#F8F9FF]">Create your first custom playlist</p>
          <p className="text-xs text-[#A9A5C7] mt-1 max-w-md mx-auto">
            Name your playlist, search for any song or artist, and mix streamed releases with your personal offline audio files.
          </p>
          <div className="mt-5 flex justify-center">
            <button
              type="button"
              onClick={onCreateNewClick}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 hover:opacity-95 transition-opacity whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Create Playlist</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {playlists.map((pl) => (
            <div
              key={pl.id}
              onClick={() => onOpenPlaylist(pl)}
              className="group rounded-2xl bg-[#17132B] hover:bg-[#1A0B2E] border border-white/[0.07] hover:border-[#8A2BE2]/45 p-3.5 cursor-pointer transition-all flex flex-col"
            >
              <div className="relative aspect-square rounded-xl overflow-hidden bg-[#100D20]">
                <ArtworkImage
                  src={pl.thumbnailUrl}
                  alt={pl.title}
                  className="w-full h-full group-hover:scale-[1.03] transition-transform duration-200"
                />
                <span className="absolute right-2.5 bottom-2.5 w-9 h-9 rounded-full bg-gradient-to-br from-[#8A2BE2] to-[#D946EF] text-white flex items-center justify-center shadow-lg opacity-0 group-hover:opacity-100 transition-opacity">
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                </span>
              </div>
              <h3 className="mt-3 text-sm font-semibold text-[#F8F9FF] truncate">{pl.title}</h3>
              <p className="mt-0.5 text-xs text-[#A9A5C7] truncate">
                {pl.description || 'Custom Playlist'}
              </p>

              <div
                className="mt-3 pt-2.5 border-t border-white/[0.06] flex items-center justify-end gap-1"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => onEditPlaylistClick(pl)}
                  aria-label={`Edit ${pl.title}`}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-[#A9A5C7] hover:text-white hover:bg-white/[0.08] transition-colors"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeletePlaylistClick(pl)}
                  aria-label={`Delete ${pl.title}`}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-[#A9A5C7] hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

interface PlaylistDetailViewProps {
  playlist: UserPlaylist;
  tracks: UnifiedTrack[];
  suggestedTracks: UnifiedTrack[];
  likedTracks: UnifiedTrack[];
  localTracks: UnifiedTrack[];
  isLoading: boolean;
  isTrackLiked: (track: UnifiedTrack) => boolean;
  isTrackDownloaded?: (track: UnifiedTrack) => boolean;
  onBack: () => void;
  onEditPlaylist: (playlist: UserPlaylist) => void;
  onDeletePlaylist: (playlist: UserPlaylist) => void;
  onToggleLike: (track: UnifiedTrack) => void;
  onAddToPlaylist: (track: UnifiedTrack) => void;
  onDownloadTrack?: (track: UnifiedTrack) => void;
  onQuickAddSongToCurrentPlaylist: (track: UnifiedTrack) => Promise<void>;
  onRequestRemoveFromPlaylist: (track: UnifiedTrack) => void;
}

export const PlaylistDetailView: React.FC<PlaylistDetailViewProps> = ({
  playlist,
  tracks,
  suggestedTracks,
  likedTracks,
  localTracks,
  isLoading,
  isTrackLiked,
  isTrackDownloaded,
  onBack,
  onEditPlaylist,
  onDeletePlaylist,
  onToggleLike,
  onAddToPlaylist,
  onDownloadTrack,
  onQuickAddSongToCurrentPlaylist,
  onRequestRemoveFromPlaylist,
}) => {
  const { playTrack, toggleShuffle, isShuffled } = usePlayer();
  const [filterText, setFilterText] = useState('');
  const [showSongFinder, setShowSongFinder] = useState<boolean>(() => tracks.length === 0);
  const [finderSource, setFinderSource] = useState<'catalog' | 'liked' | 'downloads'>('catalog');
  const [finderQuery, setFinderQuery] = useState<string>('');
  const [catalogResults, setCatalogResults] = useState<UnifiedTrack[]>([]);
  const [isSearchingCatalog, setIsSearchingCatalog] = useState<boolean>(false);
  const [addingTrackKey, setAddingTrackKey] = useState<string | null>(null);

  useEffect(() => {
    setShowSongFinder(tracks.length === 0);
    setFilterText('');
    setFinderQuery('');
    setCatalogResults([]);
  }, [playlist.id]);

  const existingSignatures = new Set(
    tracks.map((t) => t.youtubeVideoId || t.localBlobKey || getTrackSignature(t.title, t.artist))
  );

  const handleCatalogSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = finderQuery.trim();
    if (!trimmed) return;
    setFinderSource('catalog');
    setIsSearchingCatalog(true);
    try {
      const results = await searchPublicCatalogMusic(trimmed, 15);
      setCatalogResults(
        results.map((t) => {
          const cleaned = cleanYouTubeMusicMetadata(t.title, t.artist);
          return {
            ...t,
            title: cleaned.title || t.title,
            artist: cleaned.artist || t.artist,
            albumOrChannel: '',
          };
        })
      );
    } catch {
      setCatalogResults([]);
    } finally {
      setIsSearchingCatalog(false);
    }
  };

  const finderCandidates: UnifiedTrack[] =
    finderSource === 'liked'
      ? likedTracks
      : finderSource === 'downloads'
      ? localTracks
      : catalogResults.length > 0
      ? catalogResults
      : suggestedTracks;

  const filtered = tracks.filter((t) => {
    if (!filterText.trim()) return true;
    const q = filterText.toLowerCase();
    return t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-xs font-medium text-[#A9A5C7] hover:text-white transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Playlists</span>
      </button>

      {/* Editorial Playlist Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-end gap-6 rounded-3xl bg-gradient-to-br from-[#1A0B2E] via-[#17132B] to-[#100D20] border border-[#8A2BE2]/25 p-6">
        <div className="w-36 h-36 sm:w-44 sm:h-44 rounded-2xl overflow-hidden shrink-0 bg-[#100D20] shadow-xl border border-white/10">
          <ArtworkImage
            src={tracks[0]?.thumbnailUrl || playlist.thumbnailUrl}
            alt={playlist.title}
            className="w-full h-full"
          />
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <p className="text-xs font-semibold text-[#D946EF]">Custom Playlist</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F8F9FF] [text-wrap:balance]">
            {playlist.title}
          </h1>
          {playlist.description && (
            <p className="text-sm text-[#A9A5C7] line-clamp-2 max-w-2xl">
              {playlist.description}
            </p>
          )}

          <div className="pt-3 flex flex-wrap items-center gap-2.5">
            {tracks.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => playTrack(tracks[0], tracks)}
                  className="min-h-[40px] px-5 py-2 rounded-xl bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 hover:opacity-95 transition-opacity whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Play</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const idx = Math.floor(Math.random() * tracks.length);
                    if (!isShuffled) toggleShuffle();
                    playTrack(tracks[idx], tracks);
                  }}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-white/[0.08] hover:bg-white/14 text-[#F8F9FF] text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                >
                  <Shuffle className="w-4 h-4 text-[#D946EF]" />
                  <span>Shuffle</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setShowSongFinder((prev) => !prev)}
              className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                showSongFinder
                  ? 'bg-[#8A2BE2]/25 text-[#D946EF] border border-[#D946EF]/40'
                  : 'bg-white/[0.08] hover:bg-white/14 text-[#F8F9FF]'
              }`}
            >
              {showSongFinder ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              <span>{showSongFinder ? 'Done Adding' : 'Add Songs'}</span>
            </button>

            <button
              type="button"
              onClick={() => onEditPlaylist(playlist)}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/12 text-[#A9A5C7] hover:text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>

            <button
              type="button"
              onClick={() => onDeletePlaylist(playlist)}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </div>
        </div>
      </div>

      {/* Playlist Songs Grid */}
      {tracks.length > 4 && (
        <div className="relative max-w-sm">
          <Search className="w-4 h-4 text-[#A9A5C7] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Filter playlist songs..."
            className="w-full rounded-xl bg-[#100D20] border border-white/[0.08] pl-9 pr-3.5 py-2.5 text-xs text-[#F8F9FF] placeholder-[#A9A5C7]/60 focus:outline-none focus:border-[#D946EF]"
          />
        </div>
      )}

      {isLoading ? (
        <TrackCardGridSkeleton count={6} />
      ) : filtered.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {filtered.map((track) => (
            <TrackCard
              key={track.id}
              track={track}
              contextQueue={filtered}
              isLiked={isTrackLiked(track)}
              isDownloaded={isTrackDownloaded ? isTrackDownloaded(track) : false}
              onToggleLike={onToggleLike}
              onAddToPlaylist={onAddToPlaylist}
              onDownloadTrack={onDownloadTrack}
              onRemoveTrack={
                playlist.origin === 'local' || track.playlistItemId
                  ? onRequestRemoveFromPlaylist
                  : undefined
              }
              removeActionLabel="Remove from playlist"
            />
          ))}
        </div>
      ) : tracks.length > 0 ? (
        <div className="rounded-3xl bg-[#17132B] border border-white/[0.06] p-8 text-center">
          <p className="text-sm text-[#A9A5C7]">No songs match "{filterText}".</p>
        </div>
      ) : null}

      {/* Built-in Song Finder */}
      {showSongFinder && (
        <section className="rounded-3xl bg-[#17132B] border border-white/[0.08] p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#F8F9FF]">
                Add songs to "{playlist.title}"
              </h2>
              <p className="text-xs text-[#A9A5C7] mt-0.5">
                Search for any song or artist, or pick from your favorites and offline downloads.
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#080713] border border-white/[0.07] self-start">
              {(
                [
                  { id: 'catalog', label: 'Catalog' },
                  { id: 'liked', label: 'Liked' },
                  { id: 'downloads', label: 'Downloads' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFinderSource(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    finderSource === tab.id
                      ? 'bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white'
                      : 'text-[#A9A5C7] hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {finderSource === 'catalog' && (
            <form onSubmit={handleCatalogSearch} className="flex items-center gap-2">
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-[#A9A5C7] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={finderQuery}
                  onChange={(e) => setFinderQuery(e.target.value)}
                  placeholder="Search songs, artists, or albums..."
                  className="w-full h-10 rounded-xl bg-[#080713] border border-white/10 pl-10 pr-9 text-sm text-[#F8F9FF] placeholder-[#A9A5C7]/60 focus:outline-none focus:border-[#D946EF]"
                />
                {finderQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setFinderQuery('');
                      setCatalogResults([]);
                    }}
                    className="w-7 h-7 rounded-full flex items-center justify-center text-[#A9A5C7] hover:text-white absolute right-1.5 top-1/2 -translate-y-1/2"
                    aria-label="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <button
                type="submit"
                disabled={isSearchingCatalog || !finderQuery.trim()}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white text-xs font-semibold hover:opacity-95 transition-opacity disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {isSearchingCatalog ? 'Searching...' : 'Search'}
              </button>
            </form>
          )}

          {isSearchingCatalog ? (
            <div className="py-8 flex items-center justify-center gap-2 text-xs text-[#A9A5C7]">
              <Loader2 className="w-4 h-4 animate-spin text-[#D946EF]" />
              <span>Finding songs...</span>
            </div>
          ) : finderCandidates.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#A9A5C7]">
              {finderSource === 'liked'
                ? 'No liked songs saved yet.'
                : finderSource === 'downloads'
                ? 'No downloaded songs saved yet.'
                : 'Search above to find songs to add.'}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
              {finderCandidates.slice(0, 15).map((candidate) => {
                const candidateKey =
                  candidate.youtubeVideoId ||
                  candidate.localBlobKey ||
                  getTrackSignature(candidate.title, candidate.artist);
                const alreadyAdded = existingSignatures.has(candidateKey);
                const isAddingThis = addingTrackKey === candidate.id;

                return (
                  <div key={`finder_${candidate.id}`} className="flex flex-col min-w-0">
                    <div className="relative aspect-square rounded-2xl overflow-hidden bg-[#080713] border border-white/[0.06]">
                      <ArtworkImage
                        src={candidate.thumbnailUrl}
                        alt={candidate.title}
                        className="w-full h-full"
                      />
                      <button
                        type="button"
                        disabled={alreadyAdded || isAddingThis}
                        onClick={async () => {
                          setAddingTrackKey(candidate.id);
                          try {
                            await onQuickAddSongToCurrentPlaylist(candidate);
                          } finally {
                            setAddingTrackKey(null);
                          }
                        }}
                        className={`absolute right-2 bottom-2 min-h-[34px] px-3 py-1 rounded-xl text-xs font-semibold inline-flex items-center gap-1 shadow-lg transition-colors whitespace-nowrap ${
                          alreadyAdded
                            ? 'bg-black/75 text-white border border-white/15 cursor-default'
                            : 'bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] hover:opacity-95 text-white'
                        }`}
                      >
                        {alreadyAdded ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Added</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-3.5 h-3.5" />
                            <span>{isAddingThis ? 'Adding' : 'Add'}</span>
                          </>
                        )}
                      </button>
                    </div>
                    <p className="mt-2 text-sm font-semibold text-[#F8F9FF] truncate">
                      {candidate.title}
                    </p>
                    <p className="mt-0.5 text-xs text-[#A9A5C7] truncate">
                      {getCleanArtistSubtitle(candidate)}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
