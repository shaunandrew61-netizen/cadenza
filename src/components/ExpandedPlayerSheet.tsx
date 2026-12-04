import React, { useState } from 'react';
import {
  ChevronDown,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Repeat1,
  Heart,
  FolderPlus,
  Download,
  Check,
  Mic2,
  Moon,
  Trash2,
  Loader2,
  SlidersHorizontal,
  HardDriveDownload,
  Film,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { ArtworkImage } from './ArtworkImage';
import { LyricDisplay } from './LyricDisplay';
import { formatDuration, getCleanArtistSubtitle } from '../utils/formatters';
import { UnifiedTrack } from '../types/music';

interface ExpandedPlayerSheetProps {
  isCurrentTrackLiked: boolean;
  isCurrentTrackDownloaded: boolean;
  isDownloadingCurrent: boolean;
  canManageYoutube: boolean;
  onToggleCurrentLike: () => void;
  onDownloadCurrentTrack: () => void;
  onSaveMp3ToDevice?: (track: UnifiedTrack) => void;
  onSaveMp4ToDevice?: (track: UnifiedTrack) => void;
  onAddTrackToPlaylist: (track: UnifiedTrack) => void;
  onOpenArtist?: (artistName: string) => void;
}

export const ExpandedPlayerSheet: React.FC<ExpandedPlayerSheetProps> = ({
  isCurrentTrackLiked,
  isCurrentTrackDownloaded,
  isDownloadingCurrent,
  canManageYoutube,
  onToggleCurrentLike,
  onDownloadCurrentTrack,
  onSaveMp3ToDevice,
  onSaveMp4ToDevice,
  onAddTrackToPlaylist,
  onOpenArtist,
}) => {
  const {
    playerExpanded,
    setPlayerExpanded,
    currentTrack,
    queue,
    currentIndex,
    isPlaying,
    isBuffering,
    currentTime,
    duration,
    repeatMode,
    isShuffled,
    playbackRate,
    sleepTimerRemainingSec,
    mediaViewMode,
    setMediaViewMode,
    playerSideTab,
    setPlayerSideTab,
    palette,
    settings,
    updateSettings,
    lyrics,
    isAutoQueueLoading,
    togglePlayPause,
    playNext,
    playPrevious,
    seekTo,
    cycleRepeatMode,
    toggleShuffle,
    setPlaybackRate,
    setSleepTimerMinutes,
    playQueueAtIndex,
    removeQueueItemAtIndex,
  } = usePlayer();

  const [optionsOpen, setOptionsOpen] = useState(false);
  const lyricLines = lyrics?.lines || [];

  if (!playerExpanded || !currentTrack) return null;

  const effectiveDuration = duration > 0 ? duration : currentTrack.durationSeconds || 0;
  const progressPercent =
    effectiveDuration > 0 ? Math.min(100, (currentTime / effectiveDuration) * 100) : 0;

  return (
    <div
      className="fixed inset-0 z-[70] bg-[#080713] flex flex-col overflow-y-auto"
      style={{
        backgroundImage: `radial-gradient(circle at 26% 18%, rgba(${palette.primaryRgb}, 0.28) 0%, rgba(26, 11, 46, 0.45) 42%, rgba(8, 7, 19, 0.98) 78%)`,
      }}
    >
      {/* Top Sheet Header */}
      <div className="flex items-center justify-between px-4 sm:px-8 h-16 sm:h-20 shrink-0">
        <button
          type="button"
          onClick={() => {
            setMediaViewMode('artwork');
            setPlayerExpanded(false);
          }}
          className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-[#F8F9FF] hover:bg-white/10 transition-colors"
          aria-label="Minimize Now Playing"
        >
          <ChevronDown className="w-6 h-6" />
        </button>

        {/* Audio / Video Segmented Switch */}
        {currentTrack.source === 'youtube' ? (
          <div className="flex items-center gap-1 p-1 rounded-full bg-[#100D20] border border-white/10">
            <button
              type="button"
              onClick={() => setMediaViewMode('artwork')}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap ${
                mediaViewMode === 'artwork'
                  ? 'bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white'
                  : 'text-[#A9A5C7] hover:text-white'
              }`}
            >
              Audio
            </button>
            <button
              type="button"
              onClick={() => setMediaViewMode('video')}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap ${
                mediaViewMode === 'video'
                  ? 'bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white'
                  : 'text-[#A9A5C7] hover:text-white'
              }`}
            >
              Video
            </button>
          </div>
        ) : (
          <span className="font-display text-xs font-semibold tracking-wider text-[#A9A5C7] uppercase">
            Now Playing
          </span>
        )}

        {/* Playback Settings Popover Trigger */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setOptionsOpen((o) => !o)}
            aria-label="Playback options"
            className={`min-w-[42px] min-h-[42px] rounded-full flex items-center justify-center transition-colors ${
              optionsOpen || sleepTimerRemainingSec !== null || playbackRate !== 1
                ? 'bg-[#8A2BE2]/25 text-[#D946EF]'
                : 'text-[#A9A5C7] hover:text-white hover:bg-white/10'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>

          {optionsOpen && (
            <div className="absolute right-0 top-12 w-52 rounded-2xl bg-[#17132B] border border-[#8A2BE2]/30 p-3 shadow-2xl z-30 space-y-3">
              <div>
                <p className="text-xs font-medium text-[#A9A5C7] mb-1.5">Playback Speed</p>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      { rate: 0.75, label: 'Slow' },
                      { rate: 1, label: 'Normal' },
                      { rate: 1.25, label: 'Fast' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.rate}
                      type="button"
                      onClick={() => setPlaybackRate(opt.rate)}
                      className={`py-1.5 rounded-lg text-xs font-medium transition-colors ${
                        playbackRate === opt.rate
                          ? 'bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white'
                          : 'bg-white/5 text-[#A9A5C7] hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-white/10">
                <p className="text-xs font-medium text-[#A9A5C7] mb-1.5 flex items-center gap-1.5">
                  <Moon className="w-3.5 h-3.5 text-[#D946EF]" />
                  <span>Sleep Timer</span>
                </p>
                <div className="grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setSleepTimerMinutes(15);
                      setOptionsOpen(false);
                    }}
                    className="py-1.5 px-2 rounded-lg text-xs font-medium bg-white/5 hover:bg-white/10 text-[#F8F9FF]"
                  >
                    Short (15m)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSleepTimerMinutes(45);
                      setOptionsOpen(false);
                    }}
                    className="py-1.5 px-2 rounded-lg text-xs font-medium bg-white/5 hover:bg-white/10 text-[#F8F9FF]"
                  >
                    Long (45m)
                  </button>
                </div>
                {sleepTimerRemainingSec !== null && (
                  <button
                    type="button"
                    onClick={() => {
                      setSleepTimerMinutes(null);
                      setOptionsOpen(false);
                    }}
                    className="mt-1.5 w-full py-1.5 rounded-lg text-xs font-medium text-rose-400 hover:bg-rose-500/10"
                  >
                    Turn off timer
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Main 2-Column Listening Stage */}
      <div className="flex-1 max-w-6xl w-full mx-auto px-5 sm:px-8 pb-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        {/* Left Stage: Artwork / Video / Mobile Synced Lyrics + Actions + Transport */}
        <div className="lg:col-span-7 flex flex-col items-center">
          {playerSideTab === 'lyrics' &&
          !(mediaViewMode === 'video' && currentTrack.source === 'youtube') ? (
            <>
              <div className="lg:hidden w-full max-w-[440px] h-[340px] sm:h-[380px] rounded-3xl bg-[#100D20]/90 border border-[#8A2BE2]/25 overflow-hidden shadow-2xl flex flex-col">
                <LyricDisplay
                  compact
                  onClose={() => setPlayerSideTab('queue')}
                  className="flex-1 min-h-0"
                />
              </div>
              <div className="hidden lg:block w-full max-w-[380px] aspect-square rounded-[28px] overflow-hidden shadow-[0_24px_60px_rgba(138,43,226,0.28)] border border-white/10 bg-[#17132B]">
                <ArtworkImage
                  src={currentTrack.thumbnailUrl}
                  alt={currentTrack.title}
                  className="w-full h-full"
                />
              </div>
            </>
          ) : mediaViewMode === 'video' && currentTrack.source === 'youtube' ? (
            <div className="w-[min(90vw,540px)] aspect-video rounded-3xl bg-black/40 border border-white/10" />
          ) : (
            <div className="w-full max-w-[330px] sm:max-w-[380px] aspect-square rounded-[28px] overflow-hidden shadow-[0_24px_60px_rgba(138,43,226,0.28)] border border-white/10 bg-[#17132B]">
              <ArtworkImage
                src={currentTrack.thumbnailUrl}
                alt={currentTrack.title}
                className="w-full h-full"
              />
            </div>
          )}

          {/* Track Title, Clean Artist & Primary Actions */}
          <div className="w-full max-w-[440px] mt-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="text-xl sm:text-2xl font-bold text-[#F8F9FF] truncate">
                  {currentTrack.title}
                </h2>
                {onOpenArtist ? (
                  <button
                    type="button"
                    onClick={() => {
                      const cleanName = getCleanArtistSubtitle(currentTrack).replace(/\s*·\s*Offline$/i, '');
                      setPlayerExpanded(false);
                      onOpenArtist(cleanName);
                    }}
                    className="text-sm text-[#A9A5C7] hover:text-[#D946EF] truncate mt-1 block text-left transition-colors"
                  >
                    {getCleanArtistSubtitle(currentTrack)}
                  </button>
                ) : (
                  <p className="text-sm text-[#A9A5C7] truncate mt-1">
                    {getCleanArtistSubtitle(currentTrack)}
                  </p>
                )}
              </div>

              {canManageYoutube && (
                <button
                  type="button"
                  onClick={onToggleCurrentLike}
                  aria-label={isCurrentTrackLiked ? 'Unlike song' : 'Like song'}
                  className={`min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center transition-colors shrink-0 ${
                    isCurrentTrackLiked
                      ? 'text-[#D946EF] bg-[#8A2BE2]/20'
                      : 'text-[#A9A5C7] hover:text-white hover:bg-white/[0.08]'
                  }`}
                >
                  <Heart className={`w-5 h-5 ${isCurrentTrackLiked ? 'fill-current' : ''}`} />
                </button>
              )}
            </div>

            {/* Action Bar: Offline MP3 Download + Save MP3/MP4 + Add to Playlist + Lyrics Toggle */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isDownloadingCurrent}
                onClick={onDownloadCurrentTrack}
                className={`min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
                  isCurrentTrackDownloaded
                    ? 'bg-[#8A2BE2]/25 text-[#D946EF] border border-[#D946EF]/40'
                    : 'bg-[#17132B] hover:bg-[#1A0B2E] text-[#F8F9FF] border border-white/10'
                }`}
              >
                {isDownloadingCurrent ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Saving MP3...</span>
                  </>
                ) : isCurrentTrackDownloaded ? (
                  <>
                    <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>Offline Ready</span>
                  </>
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5" />
                    <span>Download MP3</span>
                  </>
                )}
              </button>

              {onSaveMp3ToDevice && (currentTrack.youtubeVideoId || currentTrack.localBlobKey) && (
                <button
                  type="button"
                  onClick={() => onSaveMp3ToDevice(currentTrack)}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#17132B] hover:bg-[#1A0B2E] border border-white/[0.08] text-xs font-medium text-[#A9A5C7] hover:text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <HardDriveDownload className="w-3.5 h-3.5" />
                  <span>Save .MP3</span>
                </button>
              )}

              {onSaveMp4ToDevice && currentTrack.youtubeVideoId && (
                <button
                  type="button"
                  onClick={() => onSaveMp4ToDevice(currentTrack)}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#17132B] hover:bg-[#1A0B2E] border border-white/[0.08] text-xs font-medium text-[#A9A5C7] hover:text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <Film className="w-3.5 h-3.5" />
                  <span>Save .MP4</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => onAddTrackToPlaylist(currentTrack)}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#17132B] hover:bg-[#1A0B2E] border border-white/[0.08] text-xs font-medium text-[#A9A5C7] hover:text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <FolderPlus className="w-3.5 h-3.5" />
                <span>Playlist</span>
              </button>

              <button
                type="button"
                aria-pressed={playerSideTab === 'lyrics'}
                onClick={() => {
                  const nextTab = playerSideTab === 'lyrics' ? 'queue' : 'lyrics';
                  if (nextTab === 'lyrics' && mediaViewMode === 'video') {
                    setMediaViewMode('artwork');
                  }
                  setPlayerSideTab(nextTab);
                }}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  playerSideTab === 'lyrics'
                    ? 'bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white font-semibold'
                    : 'bg-[#17132B] hover:bg-[#1A0B2E] border border-white/[0.08] text-[#A9A5C7] hover:text-white'
                }`}
              >
                <Mic2 className="w-3.5 h-3.5" />
                <span>Lyrics</span>
              </button>
            </div>
          </div>

          {/* Seek Slider + Live Current / Total Duration */}
          <div className="w-full max-w-[440px] mt-6 space-y-2">
            <input
              type="range"
              min={0}
              max={effectiveDuration || 100}
              step={0.5}
              value={Math.min(currentTime, effectiveDuration || 100)}
              onChange={(e) => seekTo(Number(e.target.value))}
              aria-label="Track progress"
              className="m3-slider w-full"
              style={{
                background: `linear-gradient(to right, #D946EF ${progressPercent}%, rgba(255,255,255,0.16) ${progressPercent}%)`,
                borderRadius: '9999px',
                height: '6px',
              }}
            />
            <div className="flex items-center justify-between text-xs font-mono tabular-nums text-[#A9A5C7]">
              <span>{formatDuration(currentTime)}</span>
              <span>{formatDuration(effectiveDuration)}</span>
            </div>
          </div>

          {/* Transport Controls */}
          <div className="w-full max-w-[440px] mt-4 flex items-center justify-between">
            <button
              type="button"
              onClick={toggleShuffle}
              aria-label="Shuffle"
              className={`min-w-[46px] min-h-[46px] rounded-full flex items-center justify-center transition-colors ${
                isShuffled
                  ? 'text-[#D946EF] bg-[#8A2BE2]/20'
                  : 'text-[#A9A5C7] hover:text-white hover:bg-white/5'
              }`}
            >
              <Shuffle className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={playPrevious}
              aria-label="Previous"
              className="min-w-[52px] min-h-[52px] rounded-full bg-[#17132B] hover:bg-[#1A0B2E] border border-white/10 text-[#F8F9FF] flex items-center justify-center transition-colors"
            >
              <SkipBack className="w-5 h-5 fill-current" />
            </button>

            <button
              type="button"
              onClick={togglePlayPause}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-full bg-gradient-to-br from-[#8A2BE2] to-[#D946EF] text-white flex items-center justify-center shadow-[0_10px_30px_rgba(138,43,226,0.5)] hover:opacity-95 active:scale-95 transition-transform"
            >
              {isBuffering ? (
                <Loader2 className="w-7 h-7 animate-spin" />
              ) : isPlaying ? (
                <Pause className="w-7 h-7 fill-current" />
              ) : (
                <Play className="w-7 h-7 fill-current ml-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={playNext}
              aria-label="Next"
              className="min-w-[52px] min-h-[52px] rounded-full bg-[#17132B] hover:bg-[#1A0B2E] border border-white/10 text-[#F8F9FF] flex items-center justify-center transition-colors"
            >
              <SkipForward className="w-5 h-5 fill-current" />
            </button>

            <button
              type="button"
              onClick={cycleRepeatMode}
              aria-label="Repeat"
              className={`min-w-[46px] min-h-[46px] rounded-full flex items-center justify-center transition-colors ${
                repeatMode !== 'off'
                  ? 'text-[#D946EF] bg-[#8A2BE2]/20'
                  : 'text-[#A9A5C7] hover:text-white hover:bg-white/5'
              }`}
            >
              {repeatMode === 'one' ? (
                <Repeat1 className="w-5 h-5" />
              ) : (
                <Repeat className="w-5 h-5" />
              )}
            </button>
          </div>
        </div>

        {/* Right Stage: Segmented Up Next Queue & Live Auto-Synced Lyrics */}
        <div
          className={`lg:col-span-5 rounded-3xl bg-[#100D20]/95 border border-white/[0.08] p-5 flex-col h-[480px] sm:h-[540px] ${
            playerSideTab === 'lyrics' &&
            !(mediaViewMode === 'video' && currentTrack.source === 'youtube')
              ? 'hidden lg:flex'
              : 'flex'
          }`}
        >
          <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-white/[0.06] shrink-0">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#080713] border border-white/[0.07]">
              <button
                type="button"
                onClick={() => setPlayerSideTab('queue')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  playerSideTab === 'queue'
                    ? 'bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white'
                    : 'text-[#A9A5C7] hover:text-white'
                }`}
              >
                Up Next
              </button>
              <button
                type="button"
                onClick={() => setPlayerSideTab('lyrics')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  playerSideTab === 'lyrics'
                    ? 'bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white'
                    : 'text-[#A9A5C7] hover:text-white'
                }`}
              >
                Lyrics
              </button>
            </div>

            {playerSideTab === 'queue' ? (
              <button
                type="button"
                role="switch"
                aria-checked={settings.autoplayEndlessQueue}
                onClick={() =>
                  updateSettings({ autoplayEndlessQueue: !settings.autoplayEndlessQueue })
                }
                className="inline-flex items-center gap-2 text-xs text-[#A9A5C7] hover:text-white transition-colors"
              >
                <span className="whitespace-nowrap">Autoplay</span>
                <span
                  className={`w-9 h-5 rounded-full transition-colors p-0.5 flex items-center ${
                    settings.autoplayEndlessQueue
                      ? 'bg-[#8A2BE2] justify-end'
                      : 'bg-white/12 justify-start'
                  }`}
                >
                  <span className="w-4 h-4 rounded-full bg-white shadow-sm" />
                </span>
              </button>
            ) : (
              lyrics?.sourceLabel &&
              lyricLines.length > 0 && (
                <span className="text-[11px] text-[#A9A5C7] truncate">
                  {lyrics.sourceLabel}
                </span>
              )
            )}
          </div>

          {playerSideTab === 'lyrics' ? (
            <LyricDisplay className="flex-1 mt-1" />
          ) : (
            <div className="mt-2 flex-1 overflow-y-auto space-y-1 pr-1">
              {queue.map((item, idx) => {
                const active = idx === currentIndex;
                return (
                  <div
                    key={`${item.id}_${idx}`}
                    onClick={() => playQueueAtIndex(idx)}
                    className={`group flex items-center gap-3 p-2.5 rounded-2xl cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#8A2BE2]/20 border border-[#8A2BE2]/35'
                        : 'hover:bg-white/[0.05]'
                    }`}
                  >
                    <ArtworkImage
                      src={item.thumbnailUrl}
                      alt={item.title}
                      className="w-10 h-10 rounded-xl shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-xs sm:text-sm font-medium truncate ${
                          active ? 'text-[#D946EF] font-semibold' : 'text-[#F8F9FF]'
                        }`}
                      >
                        {item.title}
                      </p>
                      <p className="text-xs text-[#A9A5C7] truncate">
                        {getCleanArtistSubtitle(item)}
                      </p>
                    </div>
                    {!active && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeQueueItemAtIndex(idx);
                        }}
                        aria-label="Remove from queue"
                        className="w-8 h-8 rounded-full flex items-center justify-center text-[#A9A5C7] hover:text-rose-400 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}

              {isAutoQueueLoading && (
                <div className="py-3 px-3 flex items-center gap-2 text-xs text-[#A9A5C7]">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D946EF] shrink-0" />
                  <span>Adding similar songs to queue...</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
