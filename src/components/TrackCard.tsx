import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  Heart,
  MoreHorizontal,
  ListStart,
  ListPlus,
  FolderPlus,
  Trash2,
  Download,
  Check,
  HardDriveDownload,
  Edit3,
  Film,
} from 'lucide-react';
import { UnifiedTrack } from '../types/music';
import { usePlayer } from '../context/PlayerContext';
import { ArtworkImage } from './ArtworkImage';
import { getCleanArtistSubtitle, getTrackSignature } from '../utils/formatters';
import { buildTrackDownloadUrl } from '../services/youtubeApi';
import { buildMp4FileName } from '../services/localVault';

interface TrackCardProps {
  track: UnifiedTrack;
  contextQueue: UnifiedTrack[];
  variant?: 'grid' | 'carousel';
  isLiked?: boolean;
  isDownloaded?: boolean;
  onToggleLike?: (track: UnifiedTrack) => void;
  onDownloadTrack?: (track: UnifiedTrack) => void;
  onAddToPlaylist?: (track: UnifiedTrack) => void;
  onRemoveTrack?: (track: UnifiedTrack) => void;
  removeActionLabel?: string;
  onExportLocal?: (track: UnifiedTrack) => void;
  onEditLocal?: (track: UnifiedTrack) => void;
}

export const TrackCard: React.FC<TrackCardProps> = ({
  track,
  contextQueue,
  variant = 'grid',
  isLiked = false,
  isDownloaded = false,
  onToggleLike,
  onDownloadTrack,
  onAddToPlaylist,
  onRemoveTrack,
  removeActionLabel = 'Remove song',
  onExportLocal,
  onEditLocal,
}) => {
  const {
    currentTrack,
    isPlaying,
    playTrack,
    togglePlayPause,
    addTrackPlayNext,
    addTrackToEndOfQueue,
    pushToast,
  } = usePlayer();

  const [menuOpen, setMenuOpen] = useState(false);
  const [alignMenuLeft, setAlignMenuLeft] = useState(false);
  const [openAbove, setOpenAbove] = useState(false);
  const cardBottomRef = useRef<HTMLDivElement | null>(null);

  const isActive =
    currentTrack?.id === track.id ||
    (Boolean(track.youtubeVideoId) &&
      currentTrack?.youtubeVideoId === track.youtubeVideoId &&
      currentTrack?.playlistItemId === track.playlistItemId) ||
    (Boolean(currentTrack) &&
      track.source === 'youtube' &&
      currentTrack?.source === 'youtube' &&
      getTrackSignature(currentTrack.title, currentTrack.artist) ===
        getTrackSignature(track.title, track.artist));

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (cardBottomRef.current && !cardBottomRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [menuOpen]);

  const handlePrimaryPlay = () => {
    if (isActive) {
      togglePlayPause();
    } else {
      playTrack(track, contextQueue);
    }
  };

  const handleToggleMenu = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!menuOpen && cardBottomRef.current) {
      const rect = cardBottomRef.current.getBoundingClientRect();
      setAlignMenuLeft(rect.left < window.innerWidth / 2);
      setOpenAbove(rect.bottom > window.innerHeight - 250);
    }
    setMenuOpen((prev) => !prev);
  };

  return (
    <div
      onClick={handlePrimaryPlay}
      className={`group text-left cursor-pointer select-none rounded-2xl bg-[#141126] hover:bg-[#1B1633] border p-2.5 sm:p-3 transition-all duration-200 ${
        isActive
          ? 'border-[#D946EF]/65 shadow-[0_8px_24px_rgba(217,70,239,0.18)]'
          : 'border-white/[0.06] hover:border-[#8A2BE2]/45 shadow-sm'
      } ${variant === 'carousel' ? 'w-40 sm:w-48 shrink-0' : 'w-full min-w-0'}`}
    >
      {/* Square Album Artwork Surface */}
      <div className="relative aspect-square rounded-xl overflow-hidden bg-[#100D20]">
        <ArtworkImage
          src={track.thumbnailUrl}
          alt={track.title}
          className="w-full h-full group-hover:scale-[1.04] transition-transform duration-300"
        />

        {isDownloaded && (
          <span
            title="Saved in Offline Vault"
            className="absolute top-2 left-2 w-7 h-7 rounded-full bg-[#080713]/75 backdrop-blur-md text-[#38BDF8] border border-[#38BDF8]/40 flex items-center justify-center"
          >
            <Check className="w-3.5 h-3.5 stroke-[2.5]" />
          </span>
        )}

        {onToggleLike && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleLike(track);
            }}
            aria-label={isLiked ? 'Remove from Favorites' : 'Save to Favorites'}
            className={`absolute top-2 right-2 w-8 h-8 rounded-full backdrop-blur-md flex items-center justify-center transition-all ${
              isLiked
                ? 'bg-[#080713]/75 text-[#D946EF] opacity-100'
                : 'bg-[#080713]/55 text-white/85 opacity-0 group-hover:opacity-100 hover:bg-[#080713]/80 hover:text-white'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-current' : ''}`} />
          </button>
        )}

        {/* Play / Pause Floating Trigger */}
        <span
          className={`absolute right-2.5 bottom-2.5 w-10 h-10 rounded-full bg-gradient-to-br from-[#38BDF8] via-[#8A2BE2] to-[#D946EF] text-white flex items-center justify-center shadow-[0_6px_18px_rgba(138,43,226,0.5)] transition-all ${
            isActive
              ? 'opacity-100 translate-y-0'
              : 'opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0'
          }`}
        >
          {isActive && isPlaying ? (
            <Pause className="w-4 h-4 fill-current" />
          ) : (
            <Play className="w-4 h-4 fill-current ml-0.5" />
          )}
        </span>
      </div>

      {/* Song Title, Artist & Options Menu */}
      <div
        ref={cardBottomRef}
        className="relative mt-2.5 flex items-start justify-between gap-1"
      >
        <div className="min-w-0 flex-1">
          <p
            className={`text-sm font-semibold truncate ${
              isActive ? 'text-[#38BDF8]' : 'text-[#F8F9FF]'
            }`}
          >
            {track.title}
          </p>
          <p className="mt-0.5 text-xs text-[#A9A5C7] truncate">
            {getCleanArtistSubtitle(track)}
          </p>
        </div>

        <button
          type="button"
          onClick={handleToggleMenu}
          aria-label="Song options"
          className="w-7 h-7 -mr-1 -mt-0.5 rounded-full flex items-center justify-center text-[#A9A5C7] hover:text-white hover:bg-white/[0.08] transition-colors shrink-0"
        >
          <MoreHorizontal className="w-4 h-4" />
        </button>

        {menuOpen && (
          <div
            onClick={(e) => e.stopPropagation()}
            className={`absolute z-50 w-48 rounded-2xl bg-[#17132B] border border-[#8A2BE2]/30 py-1.5 shadow-2xl ${
              alignMenuLeft ? 'left-0' : 'right-0'
            } ${openAbove ? 'bottom-full mb-1.5' : 'top-8'}`}
          >
            {onToggleLike && (
              <button
                type="button"
                onClick={() => {
                  onToggleLike(track);
                  setMenuOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-[#F8F9FF] hover:bg-white/[0.08] transition-colors text-left"
              >
                <Heart
                  className={`w-3.5 h-3.5 shrink-0 ${
                    isLiked ? 'text-[#D946EF] fill-current' : 'text-[#A9A5C7]'
                  }`}
                />
                <span>{isLiked ? 'Favorited' : 'Save to Favorites'}</span>
              </button>
            )}

            {onDownloadTrack && (
              <button
                type="button"
                onClick={() => {
                  onDownloadTrack(track);
                  setMenuOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-[#F8F9FF] hover:bg-white/[0.08] transition-colors text-left"
              >
                {isDownloaded ? (
                  <>
                    <HardDriveDownload className="w-3.5 h-3.5 text-[#D946EF] shrink-0" />
                    <span>Save .MP3 to Device</span>
                  </>
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5 text-[#A9A5C7] shrink-0" />
                    <span>Download MP3</span>
                  </>
                )}
              </button>
            )}

            {track.youtubeVideoId && (
              <button
                type="button"
                onClick={() => {
                  const cleanArtist = getCleanArtistSubtitle(track) || track.artist;
                  const anchor = document.createElement('a');
                  anchor.href = buildTrackDownloadUrl(
                    track.youtubeVideoId!,
                    track.title,
                    cleanArtist,
                    'mp4'
                  );
                  anchor.download = buildMp4FileName(track.title, cleanArtist);
                  document.body.appendChild(anchor);
                  anchor.click();
                  document.body.removeChild(anchor);
                  pushToast('Downloading .MP4 video', `${track.title} · ${cleanArtist}`, 'success');
                  setMenuOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-[#F8F9FF] hover:bg-white/[0.08] transition-colors text-left"
              >
                <Film className="w-3.5 h-3.5 text-[#A9A5C7] shrink-0" />
                <span>Download MP4</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                addTrackPlayNext(track);
                setMenuOpen(false);
              }}
              className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-[#F8F9FF] hover:bg-white/[0.08] transition-colors text-left"
            >
              <ListStart className="w-3.5 h-3.5 text-[#A9A5C7] shrink-0" />
              <span>Play next</span>
            </button>

            <button
              type="button"
              onClick={() => {
                addTrackToEndOfQueue(track);
                setMenuOpen(false);
              }}
              className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-[#F8F9FF] hover:bg-white/[0.08] transition-colors text-left"
            >
              <ListPlus className="w-3.5 h-3.5 text-[#A9A5C7] shrink-0" />
              <span>Add to queue</span>
            </button>

            {onAddToPlaylist && (
              <button
                type="button"
                onClick={() => {
                  onAddToPlaylist(track);
                  setMenuOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-[#F8F9FF] hover:bg-white/[0.08] transition-colors text-left"
              >
                <FolderPlus className="w-3.5 h-3.5 text-[#A9A5C7] shrink-0" />
                <span>Add to playlist</span>
              </button>
            )}

            {track.source === 'local' && onEditLocal && (
              <button
                type="button"
                onClick={() => {
                  onEditLocal(track);
                  setMenuOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-[#F8F9FF] hover:bg-white/[0.08] transition-colors text-left"
              >
                <Edit3 className="w-3.5 h-3.5 text-[#A9A5C7] shrink-0" />
                <span>Edit details</span>
              </button>
            )}

            {track.source === 'local' && onExportLocal && (
              <button
                type="button"
                onClick={() => {
                  onExportLocal(track);
                  setMenuOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-[#F8F9FF] hover:bg-white/[0.08] transition-colors text-left"
              >
                <HardDriveDownload className="w-3.5 h-3.5 text-[#A9A5C7] shrink-0" />
                <span>Save .MP3 file</span>
              </button>
            )}

            {onRemoveTrack && (
              <div className="my-1 border-t border-white/10 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onRemoveTrack(track);
                    setMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-rose-400 hover:bg-rose-500/10 transition-colors text-left"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{removeActionLabel}</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export const TrackCardGridSkeleton: React.FC<{ count?: number }> = ({ count = 8 }) => {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="space-y-2.5 animate-pulse">
          <div className="aspect-square rounded-2xl bg-[#17132B] border border-white/[0.05]" />
          <div className="h-3.5 w-3/4 rounded bg-white/[0.06]" />
          <div className="h-2.5 w-1/2 rounded bg-white/[0.04]" />
        </div>
      ))}
    </div>
  );
};
