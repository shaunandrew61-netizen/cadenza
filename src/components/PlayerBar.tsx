import React from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Repeat1,
  Volume2,
  VolumeX,
  ListMusic,
  Maximize2,
  Heart,
  Download,
  Check,
  Mic2,
  Loader2,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { ArtworkImage } from './ArtworkImage';
import { formatDuration, getCleanArtistSubtitle } from '../utils/formatters';

interface PlayerBarProps {
  isCurrentTrackLiked: boolean;
  isCurrentTrackDownloaded: boolean;
  isDownloadingCurrent: boolean;
  canManageYoutube: boolean;
  onToggleCurrentLike: () => void;
  onDownloadCurrentTrack: () => void;
}

export const PlayerBar: React.FC<PlayerBarProps> = ({
  isCurrentTrackLiked,
  isCurrentTrackDownloaded,
  isDownloadingCurrent,
  canManageYoutube,
  onToggleCurrentLike,
  onDownloadCurrentTrack,
}) => {
  const {
    currentTrack,
    isPlaying,
    isBuffering,
    currentTime,
    duration,
    volume,
    isMuted,
    repeatMode,
    isShuffled,
    queueDrawerOpen,
    playerExpanded,
    playerSideTab,
    togglePlayPause,
    playNext,
    playPrevious,
    seekTo,
    setVolume,
    toggleMute,
    cycleRepeatMode,
    toggleShuffle,
    setPlayerExpanded,
    setPlayerSideTab,
    setQueueDrawerOpen,
  } = usePlayer();

  if (!currentTrack) {
    return null;
  }

  const effectiveDuration = duration > 0 ? duration : currentTrack.durationSeconds || 0;
  const progressPercent =
    effectiveDuration > 0 ? Math.min(100, (currentTime / effectiveDuration) * 100) : 0;

  return (
    <div
      className="fixed left-0 right-0 bottom-[60px] lg:bottom-0 z-40 border-t border-white/[0.08] bg-[#0B0917]/95 backdrop-blur-2xl transition-colors duration-300 shadow-[0_-12px_40px_rgba(4,3,12,0.85)]"
      style={{
        backgroundImage:
          'linear-gradient(90deg, rgba(138, 43, 226, 0.14) 0%, rgba(11, 9, 23, 0.96) 50%, rgba(56, 189, 248, 0.08) 100%)',
      }}
    >
      {/* Top interactive seek hairline across the full PlayerBar */}
      <div className="relative w-full h-1 bg-white/[0.08] group/seek">
        <div
          className="h-full bg-gradient-to-r from-[#38BDF8] via-[#8A2BE2] to-[#D946EF] transition-transform duration-150 origin-left"
          style={{ transform: `scaleX(${progressPercent / 100})` }}
        />
        <input
          type="range"
          min={0}
          max={effectiveDuration || 100}
          step={0.5}
          value={Math.min(currentTime, effectiveDuration || 100)}
          onChange={(e) => seekTo(Number(e.target.value))}
          aria-label="Seek timeline"
          className="hidden lg:block absolute inset-0 w-full h-2 -top-0.5 opacity-0 cursor-pointer z-10"
        />
      </div>

      <div className="h-[68px] lg:h-[78px] px-3.5 sm:px-6 flex items-center justify-between gap-2.5 sm:gap-4">
        {/* Left: Artwork, Song Title, Artist */}
        <div className="flex items-center gap-3 min-w-0 flex-1 lg:w-[28%] lg:flex-none">
          <button
            type="button"
            onClick={() => setPlayerExpanded(true)}
            aria-label="Expand Now Playing"
            className="group relative w-11 h-11 lg:w-12 lg:h-12 rounded-xl overflow-hidden shrink-0 bg-[#17132B] border border-white/10 shadow-md"
          >
            <ArtworkImage
              src={currentTrack.thumbnailUrl}
              alt={currentTrack.title}
              className="w-full h-full"
            />
            <span className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
              <Maximize2 className="w-4 h-4" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => setPlayerExpanded(true)}
            className="min-w-0 text-left flex-1"
          >
            <p className="text-sm font-semibold text-[#F8F9FF] truncate">
              {currentTrack.title}
            </p>
            <p className="text-xs text-[#A9A5C7] truncate mt-0.5">
              {getCleanArtistSubtitle(currentTrack)}
            </p>
          </button>

          {/* Mobile Quick Actions */}
          <div className="flex lg:hidden items-center gap-0.5 shrink-0">
            {canManageYoutube && (
              <button
                type="button"
                onClick={onToggleCurrentLike}
                aria-label={isCurrentTrackLiked ? 'Unlike song' : 'Like song'}
                className={`flex min-w-[36px] min-h-[36px] rounded-full items-center justify-center transition-colors ${
                  isCurrentTrackLiked
                    ? 'text-[#D946EF]'
                    : 'text-[#A9A5C7] hover:text-white'
                }`}
              >
                <Heart className={`w-4 h-4 ${isCurrentTrackLiked ? 'fill-current' : ''}`} />
              </button>
            )}
            <button
              type="button"
              disabled={isDownloadingCurrent}
              onClick={onDownloadCurrentTrack}
              aria-label={isCurrentTrackDownloaded ? 'Offline MP3 ready' : 'Download MP3'}
              className={`flex min-w-[36px] min-h-[36px] rounded-full items-center justify-center transition-colors ${
                isCurrentTrackDownloaded
                  ? 'text-[#38BDF8]'
                  : 'text-[#A9A5C7] hover:text-white'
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
          </div>
        </div>

        {/* Center: Clean Studio Transport */}
        <div className="flex items-center justify-end lg:justify-center gap-1.5 sm:gap-3 lg:w-[40%] shrink-0">
          <button
            type="button"
            onClick={toggleShuffle}
            aria-label="Toggle shuffle"
            className={`hidden lg:flex min-w-[34px] min-h-[34px] rounded-full items-center justify-center transition-colors ${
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
            aria-label="Previous track"
            className="hidden sm:flex min-w-[36px] min-h-[36px] rounded-full items-center justify-center text-[#F8F9FF] hover:bg-white/[0.08] transition-colors"
          >
            <SkipBack className="w-4 h-4 fill-current" />
          </button>

          <button
            type="button"
            onClick={togglePlayPause}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="w-10 h-10 lg:w-11 lg:h-11 rounded-full bg-[#F8F9FF] text-[#080713] flex items-center justify-center shadow-[0_4px_20px_rgba(248,249,255,0.22)] hover:scale-105 active:scale-95 transition-transform"
          >
            {isBuffering ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : isPlaying ? (
              <Pause className="w-5 h-5 fill-current" />
            ) : (
              <Play className="w-5 h-5 fill-current ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={playNext}
            aria-label="Next track"
            className="min-w-[36px] min-h-[36px] rounded-full items-center justify-center flex text-[#F8F9FF] hover:bg-white/[0.08] transition-colors"
          >
            <SkipForward className="w-4 h-4 fill-current" />
          </button>

          <button
            type="button"
            onClick={cycleRepeatMode}
            aria-label={`Repeat mode: ${repeatMode}`}
            className={`hidden lg:flex min-w-[34px] min-h-[34px] rounded-full items-center justify-center transition-colors ${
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

        {/* Right: Favorite, Live Duration Readout, Volume, Lyrics, Download, Queue, Expand */}
        <div className="hidden lg:flex items-center justify-end gap-2 lg:w-[32%]">
          {canManageYoutube && (
            <button
              type="button"
              onClick={onToggleCurrentLike}
              aria-label={isCurrentTrackLiked ? 'Unlike song' : 'Like song'}
              className={`min-w-[34px] min-h-[34px] rounded-full flex items-center justify-center transition-colors ${
                isCurrentTrackLiked
                  ? 'text-[#D946EF]'
                  : 'text-[#A9A5C7] hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <Heart className={`w-4 h-4 ${isCurrentTrackLiked ? 'fill-current' : ''}`} />
            </button>
          )}

          <span className="text-xs font-mono tabular-nums text-[#A9A5C7] whitespace-nowrap px-1">
            {formatDuration(currentTime)} / {formatDuration(effectiveDuration)}
          </span>

          <div className="flex items-center gap-1.5 w-24 xl:w-28">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={isMuted ? 'Unmute' : 'Mute'}
              className="min-w-[32px] min-h-[32px] rounded-full flex items-center justify-center text-[#A9A5C7] hover:text-white shrink-0"
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="w-4 h-4 text-[#A9A5C7]/60" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={100}
              value={isMuted ? 0 : volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              aria-label="Volume"
              className="m3-slider w-full"
              style={{
                background: `linear-gradient(to right, #38BDF8 ${
                  isMuted ? 0 : volume
                }%, rgba(255,255,255,0.14) ${isMuted ? 0 : volume}%)`,
                borderRadius: '9999px',
                height: '4px',
              }}
            />
          </div>

          <button
            type="button"
            disabled={isDownloadingCurrent}
            onClick={onDownloadCurrentTrack}
            aria-label={isCurrentTrackDownloaded ? 'Offline MP3 ready' : 'Download MP3'}
            title={isCurrentTrackDownloaded ? 'Saved offline as MP3' : 'Download MP3'}
            className={`min-w-[34px] min-h-[34px] rounded-full flex items-center justify-center transition-colors ${
              isCurrentTrackDownloaded
                ? 'text-[#38BDF8] bg-[#38BDF8]/15'
                : 'text-[#A9A5C7] hover:text-white hover:bg-white/[0.08]'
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
            className={`min-w-[34px] min-h-[34px] rounded-full flex items-center justify-center transition-colors ${
              playerExpanded && playerSideTab === 'lyrics'
                ? 'bg-[#8A2BE2]/25 text-[#D946EF]'
                : 'text-[#A9A5C7] hover:text-white hover:bg-white/[0.08]'
            }`}
          >
            <Mic2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setQueueDrawerOpen(!queueDrawerOpen)}
            aria-label="Toggle Up Next queue"
            title="Up Next Queue"
            className={`min-w-[34px] min-h-[34px] rounded-full flex items-center justify-center transition-colors ${
              queueDrawerOpen
                ? 'bg-[#8A2BE2]/25 text-[#D946EF]'
                : 'text-[#A9A5C7] hover:text-white hover:bg-white/[0.08]'
            }`}
          >
            <ListMusic className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
