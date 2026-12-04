import React from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Repeat1,
  Heart,
  Download,
  Check,
  Loader2,
  Mic2,
  ListMusic,
  ChevronRight,
} from 'lucide-react';
import { ActiveView, UnifiedTrack } from '../types/music';
import { usePlayer } from '../context/PlayerContext';
import { ArtworkImage } from './ArtworkImage';
import { formatDuration, getCleanArtistSubtitle } from '../utils/formatters';

interface NowPlayingPanelProps {
  recentlyPlayed: UnifiedTrack[];
  fallbackTracks: UnifiedTrack[];
  isCurrentTrackLiked: boolean;
  isCurrentTrackDownloaded: boolean;
  isDownloadingCurrent: boolean;
  onToggleCurrentLike: () => void;
  onDownloadCurrentTrack: () => void;
  onNavigate: (view: ActiveView) => void;
  onOpenArtist: (artistName: string) => void;
}

export const NowPlayingPanel: React.FC<NowPlayingPanelProps> = ({
  recentlyPlayed,
  fallbackTracks,
  isCurrentTrackLiked,
  isCurrentTrackDownloaded,
  isDownloadingCurrent,
  onToggleCurrentLike,
  onDownloadCurrentTrack,
  onNavigate,
  onOpenArtist,
}) => {
  const {
    currentTrack,
    isPlaying,
    isBuffering,
    currentTime,
    duration,
    repeatMode,
    isShuffled,
    playTrack,
    togglePlayPause,
    playNext,
    playPrevious,
    seekTo,
    toggleShuffle,
    cycleRepeatMode,
    setPlayerExpanded,
    setPlayerSideTab,
    setQueueDrawerOpen,
  } = usePlayer();

  const activeOrPreviewTrack = currentTrack || recentlyPlayed[0] || fallbackTracks[0] || null;
  const isActuallyPlayingCurrent = Boolean(currentTrack && isPlaying);
  const effectiveDuration =
    currentTrack && duration > 0
      ? duration
      : activeOrPreviewTrack?.durationSeconds || 0;
  const displayTime = currentTrack ? currentTime : 0;
  const progressPercent =
    effectiveDuration > 0 ? Math.min(100, (displayTime / effectiveDuration) * 100) : 0;

  const recentList =
    recentlyPlayed.length > 0 ? recentlyPlayed.slice(0, 6) : fallbackTracks.slice(0, 6);
  const listHeading = recentlyPlayed.length > 0 ? 'Recent Played' : 'Quick Picks';

  const handleMainPlayAction = () => {
    if (currentTrack) {
      togglePlayPause();
    } else if (activeOrPreviewTrack) {
      const pool = recentlyPlayed.length > 0 ? recentlyPlayed : fallbackTracks;
      playTrack(activeOrPreviewTrack, pool.length > 0 ? pool : [activeOrPreviewTrack]);
    }
  };

  return (
    <aside className="hidden xl:flex w-[308px] 2xl:w-[324px] shrink-0 bg-[#0B0917] border-l border-white/[0.06] flex-col overflow-y-auto px-4 py-4 space-y-5 z-20 pb-28">
      {/* Now Playing Studio Card */}
      <div
        className="rounded-2xl border border-white/[0.08] p-4 space-y-4 shadow-[0_18px_40px_rgba(6,4,16,0.55)]"
        style={{
          background:
            'linear-gradient(180deg, rgba(138, 43, 226, 0.22) 0%, rgba(23, 19, 43, 0.94) 55%, rgba(16, 13, 32, 0.98) 100%)',
        }}
      >
        {/* Artwork Preview */}
        <button
          type="button"
          onClick={() => {
            if (currentTrack) {
              setPlayerExpanded(true);
            } else {
              handleMainPlayAction();
            }
          }}
          aria-label={currentTrack ? 'Expand Now Playing' : 'Play featured track'}
          className="group relative block w-full aspect-square max-h-[196px] mx-auto rounded-xl overflow-hidden bg-[#100D20] border border-white/[0.08] shadow-xl"
        >
          {activeOrPreviewTrack ? (
            <ArtworkImage
              src={activeOrPreviewTrack.thumbnailUrl}
              alt={activeOrPreviewTrack.title}
              className="w-full h-full group-hover:scale-[1.03] transition-transform duration-300"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-xs text-[#A9A5C7]">
              Select a track
            </div>
          )}
        </button>

        {/* Track Title & Artist */}
        <div className="text-center space-y-0.5 px-1">
          <p className="text-sm font-bold text-[#F8F9FF] truncate">
            {activeOrPreviewTrack?.title || 'Ready to Play'}
          </p>
          {activeOrPreviewTrack ? (
            <button
              type="button"
              onClick={() => onOpenArtist(getCleanArtistSubtitle(activeOrPreviewTrack))}
              className="text-xs text-[#A9A5C7] hover:text-[#D946EF] truncate max-w-full transition-colors"
            >
              {getCleanArtistSubtitle(activeOrPreviewTrack)}
            </button>
          ) : (
            <p className="text-xs text-[#A9A5C7]">Choose any song to start</p>
          )}
        </div>

        {/* Scrubber & Time Readouts */}
        <div className="space-y-1.5">
          <input
            type="range"
            min={0}
            max={effectiveDuration || 100}
            step={0.5}
            disabled={!currentTrack}
            value={Math.min(displayTime, effectiveDuration || 100)}
            onChange={(e) => seekTo(Number(e.target.value))}
            aria-label="Seek timeline"
            className="m3-slider w-full disabled:opacity-50"
            style={{
              background: `linear-gradient(to right, #38BDF8 0%, #D946EF ${progressPercent}%, rgba(255,255,255,0.14) ${progressPercent}%)`,
              borderRadius: '9999px',
              height: '4px',
            }}
          />
          <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#A9A5C7]">
            <span>{formatDuration(displayTime)}</span>
            <span>{formatDuration(effectiveDuration)}</span>
          </div>
        </div>

        {/* Transport Controls */}
        <div className="flex items-center justify-between px-1">
          <button
            type="button"
            onClick={toggleShuffle}
            aria-label="Toggle shuffle"
            className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
              isShuffled
                ? 'text-[#38BDF8] bg-[#38BDF8]/15'
                : 'text-[#A9A5C7] hover:text-white'
            }`}
          >
            <Shuffle className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={playPrevious}
            disabled={!currentTrack}
            aria-label="Previous track"
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#F8F9FF] hover:bg-white/[0.08] disabled:opacity-40 transition-colors"
          >
            <SkipBack className="w-4 h-4 fill-current" />
          </button>

          <button
            type="button"
            onClick={handleMainPlayAction}
            disabled={!activeOrPreviewTrack}
            aria-label={isActuallyPlayingCurrent ? 'Pause' : 'Play'}
            className="w-11 h-11 rounded-full bg-gradient-to-br from-[#38BDF8] via-[#8A2BE2] to-[#D946EF] text-white flex items-center justify-center shadow-[0_8px_22px_rgba(138,43,226,0.45)] hover:opacity-95 active:scale-95 transition-all disabled:opacity-40"
          >
            {isBuffering && currentTrack ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : isActuallyPlayingCurrent ? (
              <Pause className="w-5 h-5 fill-current" />
            ) : (
              <Play className="w-5 h-5 fill-current ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={playNext}
            disabled={!currentTrack}
            aria-label="Next track"
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#F8F9FF] hover:bg-white/[0.08] disabled:opacity-40 transition-colors"
          >
            <SkipForward className="w-4 h-4 fill-current" />
          </button>

          <button
            type="button"
            onClick={cycleRepeatMode}
            aria-label={`Repeat mode: ${repeatMode}`}
            className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
              repeatMode !== 'off'
                ? 'text-[#D946EF] bg-[#D946EF]/15'
                : 'text-[#A9A5C7] hover:text-white'
            }`}
          >
            {repeatMode === 'one' ? (
              <Repeat1 className="w-4 h-4" />
            ) : (
              <Repeat className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Utility Actions: Favorite, MP3 Save, Lyrics, Up Next */}
        {currentTrack && (
          <div className="pt-2 border-t border-white/[0.07] flex items-center justify-around">
            <button
              type="button"
              onClick={onToggleCurrentLike}
              aria-label={isCurrentTrackLiked ? 'Unlike song' : 'Like song'}
              title={isCurrentTrackLiked ? 'Favorited' : 'Save to Favorites'}
              className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                isCurrentTrackLiked
                  ? 'text-[#D946EF]'
                  : 'text-[#A9A5C7] hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <Heart className={`w-4 h-4 ${isCurrentTrackLiked ? 'fill-current' : ''}`} />
            </button>

            <button
              type="button"
              onClick={onDownloadCurrentTrack}
              disabled={isDownloadingCurrent}
              aria-label="Download MP3"
              title={isCurrentTrackDownloaded ? 'Saved offline as MP3' : 'Download MP3'}
              className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                isCurrentTrackDownloaded
                  ? 'text-[#38BDF8]'
                  : 'text-[#A9A5C7] hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              {isDownloadingCurrent ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : isCurrentTrackDownloaded ? (
                <Check className="w-4 h-4 stroke-[2.5]" />
              ) : (
                <Download className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setPlayerSideTab('lyrics');
                setPlayerExpanded(true);
              }}
              aria-label="Open live lyrics"
              title="Lyrics"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#A9A5C7] hover:text-white hover:bg-white/[0.06] transition-colors"
            >
              <Mic2 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setQueueDrawerOpen(true)}
              aria-label="Open Up Next queue"
              title="Queue"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#A9A5C7] hover:text-white hover:bg-white/[0.06] transition-colors"
            >
              <ListMusic className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Recent Played List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-sm font-bold text-[#F8F9FF] tracking-tight">{listHeading}</h3>
          <button
            type="button"
            onClick={() => onNavigate(recentlyPlayed.length > 0 ? 'history' : 'explore')}
            className="text-xs font-semibold text-[#38BDF8] hover:text-[#D946EF] inline-flex items-center gap-0.5 transition-colors whitespace-nowrap"
          >
            <span>See all</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="space-y-1.5">
          {recentList.map((track) => {
            const active =
              currentTrack?.id === track.id ||
              (Boolean(track.youtubeVideoId) &&
                currentTrack?.youtubeVideoId === track.youtubeVideoId);

            return (
              <button
                key={`panel_recent_${track.id}`}
                type="button"
                onClick={() => playTrack(track, recentList)}
                className={`w-full flex items-center gap-3 p-2 rounded-xl text-left transition-colors ${
                  active
                    ? 'bg-[#17132B] border border-[#8A2BE2]/35'
                    : 'hover:bg-[#17132B]/70 border border-transparent'
                }`}
              >
                <ArtworkImage
                  src={track.thumbnailUrl}
                  alt={track.title}
                  className="w-10 h-10 rounded-lg shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p
                    className={`text-xs font-semibold truncate ${
                      active ? 'text-[#38BDF8]' : 'text-[#F8F9FF]'
                    }`}
                  >
                    {track.title}
                  </p>
                  <p className="text-[11px] text-[#A9A5C7] truncate mt-0.5">
                    {getCleanArtistSubtitle(track)}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
};
