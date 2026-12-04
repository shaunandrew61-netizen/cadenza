import React, { useMemo, useRef, useState } from 'react';
import {
  Upload,
  Download,
  Play,
  Shuffle,
  Search,
  Check,
  X,
  HardDriveDownload,
  Film,
} from 'lucide-react';
import { UnifiedTrack } from '../types/music';
import { usePlayer } from '../context/PlayerContext';
import { TrackCard } from './TrackCard';

interface DownloadsVaultViewProps {
  downloadedTracks: UnifiedTrack[];
  isImporting: boolean;
  isTrackLiked?: (track: UnifiedTrack) => boolean;
  onToggleLike?: (track: UnifiedTrack) => void;
  onAddToPlaylist?: (track: UnifiedTrack) => void;
  onImportFiles: (files: FileList | File[]) => Promise<void>;
  onRequestRemoveDownload: (track: UnifiedTrack) => void;
  onExportLocal: (track: UnifiedTrack) => Promise<void>;
  onSaveMp4ToDevice?: (track: UnifiedTrack) => void;
  onUpdateLocalMetadata: (key: string, title: string, artist: string) => Promise<void>;
  onDownloadTrack?: (track: UnifiedTrack) => void;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 MB';
  const mb = bytes / (1024 * 1024);
  return mb >= 100 ? `${mb.toFixed(0)} MB` : `${mb.toFixed(1)} MB`;
}

export const DownloadsVaultView: React.FC<DownloadsVaultViewProps> = ({
  downloadedTracks,
  isImporting,
  isTrackLiked,
  onToggleLike,
  onAddToPlaylist,
  onImportFiles,
  onRequestRemoveDownload,
  onExportLocal,
  onSaveMp4ToDevice,
  onUpdateLocalMetadata,
  onDownloadTrack,
}) => {
  const { playTrack, toggleShuffle, isShuffled } = usePlayer();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [filterQuery, setFilterQuery] = useState('');
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editArtist, setEditArtist] = useState('');

  const filteredTracks = downloadedTracks.filter((t) => {
    if (!filterQuery.trim()) return true;
    const q = filterQuery.toLowerCase();
    return t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q);
  });

  const { offlineCount, totalBytes } = useMemo(() => {
    let count = 0;
    let bytes = 0;
    for (const t of downloadedTracks) {
      if (t.source === 'local' && t.localBlobKey) {
        count += 1;
        bytes += t.sizeBytes || 0;
      }
    }
    return { offlineCount: count, totalBytes: bytes };
  }, [downloadedTracks]);

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await onImportFiles(e.dataTransfer.files);
    }
  };

  const handlePlayAll = () => {
    if (filteredTracks.length === 0) return;
    playTrack(filteredTracks[0], filteredTracks);
  };

  const handleShuffleAll = () => {
    if (filteredTracks.length === 0) return;
    const randomIdx = Math.floor(Math.random() * filteredTracks.length);
    if (!isShuffled) toggleShuffle();
    playTrack(filteredTracks[randomIdx], filteredTracks);
  };

  const startEdit = (track: UnifiedTrack) => {
    if (!track.localBlobKey) return;
    setEditingKey(track.localBlobKey);
    setEditTitle(track.title);
    setEditArtist(track.artist);
  };

  const saveEdit = async () => {
    if (!editingKey) return;
    await onUpdateLocalMetadata(editingKey, editTitle, editArtist);
    setEditingKey(null);
  };

  return (
    <div className="space-y-7">
      {/* Downloads Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F8F9FF] tracking-tight">
            Offline Vault
          </h1>
          <p className="mt-1 text-sm text-[#A9A5C7] max-w-xl">
            Songs saved on your PC or phone — play offline or export directly to your device Downloads folder as .mp3 or .mp4.
          </p>
          {offlineCount > 0 && (
            <p className="mt-1.5 text-xs text-[#D946EF] font-mono tabular-nums">
              {offlineCount} {offlineCount === 1 ? 'song' : 'songs'} ready offline
              {totalBytes > 0 ? ` · ${formatBytes(totalBytes)}` : ''}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="audio/*,.mp3,.flac,.wav,.m4a,.ogg,.aac,.opus"
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onImportFiles(e.target.files);
                e.target.value = '';
              }
            }}
          />

          <button
            type="button"
            disabled={isImporting}
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[40px] px-5 py-2 rounded-xl bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 hover:opacity-95 transition-opacity disabled:opacity-50 whitespace-nowrap"
          >
            <Upload className="w-4 h-4" />
            <span>{isImporting ? 'Adding Audio...' : 'Add Audio Files'}</span>
          </button>

          {filteredTracks.length > 0 && (
            <>
              <button
                type="button"
                onClick={handlePlayAll}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#17132B] hover:bg-[#1A0B2E] border border-white/[0.08] text-[#F8F9FF] text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current text-[#D946EF]" />
                <span>Play All</span>
              </button>
              <button
                type="button"
                onClick={handleShuffleAll}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#17132B] hover:bg-[#1A0B2E] border border-white/[0.08] text-[#F8F9FF] text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <Shuffle className="w-4 h-4 text-[#D946EF]" />
                <span>Shuffle</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Saved & Local Downloads Grid */}
      {downloadedTracks.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-[#F8F9FF]">Offline MP3 Library</h2>
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-[#A9A5C7] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={filterQuery}
                onChange={(e) => setFilterQuery(e.target.value)}
                placeholder="Filter downloads..."
                className="w-full rounded-xl bg-[#100D20] border border-white/[0.08] pl-9 pr-3.5 py-2 text-xs text-[#F8F9FF] placeholder-[#A9A5C7]/60 focus:outline-none focus:border-[#D946EF]"
              />
            </div>
          </div>

          {filteredTracks.length === 0 ? (
            <div className="rounded-3xl bg-[#17132B] border border-white/[0.06] py-12 text-center text-sm text-[#A9A5C7]">
              No downloaded songs match "{filterQuery}".
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
              {filteredTracks.map((track) => (
                <div key={track.id} className="min-w-0 space-y-2">
                  {track.localBlobKey && editingKey === track.localBlobKey ? (
                    <div className="rounded-2xl bg-[#17132B] border border-[#D946EF]/50 p-3.5 space-y-2.5">
                      <p className="text-xs font-semibold text-[#F8F9FF]">Edit Details</p>
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        placeholder="Song title"
                        className="w-full rounded-lg bg-[#080713] border border-white/15 px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#D946EF]"
                      />
                      <input
                        type="text"
                        value={editArtist}
                        onChange={(e) => setEditArtist(e.target.value)}
                        placeholder="Artist name"
                        className="w-full rounded-lg bg-[#080713] border border-white/15 px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#D946EF]"
                      />
                      <div className="flex items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setEditingKey(null)}
                          className="min-h-[34px] px-3 rounded-lg bg-white/10 text-xs font-medium text-[#A9A5C7] inline-flex items-center gap-1"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Cancel</span>
                        </button>
                        <button
                          type="button"
                          onClick={saveEdit}
                          className="min-h-[34px] px-3 rounded-lg bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-xs font-semibold text-white inline-flex items-center gap-1"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Save</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <TrackCard
                        track={track}
                        contextQueue={filteredTracks}
                        isLiked={isTrackLiked ? isTrackLiked(track) : false}
                        isDownloaded={track.source === 'local' && Boolean(track.localBlobKey)}
                        onToggleLike={onToggleLike}
                        onAddToPlaylist={onAddToPlaylist}
                        onDownloadTrack={
                          track.source === 'youtube' && onDownloadTrack ? onDownloadTrack : undefined
                        }
                        onEditLocal={track.source === 'local' ? startEdit : undefined}
                        onExportLocal={track.source === 'local' ? onExportLocal : undefined}
                        onRemoveTrack={onRequestRemoveDownload}
                        removeActionLabel="Remove download"
                      />
                      {track.source === 'local' && track.localBlobKey && (
                        <div
                          className={`grid gap-1.5 ${
                            onSaveMp4ToDevice && track.youtubeVideoId ? 'grid-cols-2' : 'grid-cols-1'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => onExportLocal(track)}
                            className="w-full min-h-[36px] px-2.5 py-1.5 rounded-xl bg-[#17132B] hover:bg-[#1A0B2E] border border-white/[0.08] text-xs font-medium text-[#F8F9FF] inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                          >
                            <HardDriveDownload className="w-3.5 h-3.5 text-[#D946EF] shrink-0" />
                            <span>Save .MP3</span>
                          </button>
                          {onSaveMp4ToDevice && track.youtubeVideoId && (
                            <button
                              type="button"
                              onClick={() => onSaveMp4ToDevice(track)}
                              className="w-full min-h-[36px] px-2.5 py-1.5 rounded-xl bg-[#17132B] hover:bg-[#1A0B2E] border border-white/[0.08] text-xs font-medium text-[#F8F9FF] inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                            >
                              <Film className="w-3.5 h-3.5 text-[#D946EF] shrink-0" />
                              <span>Save .MP4</span>
                            </button>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Drag-and-Drop Local Audio Import Surface */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`rounded-3xl border border-dashed p-6 sm:p-8 text-center cursor-pointer transition-colors ${
          isDragging
            ? 'border-[#D946EF] bg-[#8A2BE2]/15'
            : 'border-white/15 bg-[#100D20] hover:border-[#8A2BE2]/50 hover:bg-[#17132B]'
        }`}
      >
        <div className="w-11 h-11 rounded-2xl bg-[#17132B] border border-white/10 text-[#D946EF] flex items-center justify-center mx-auto mb-3">
          <Download className="w-5 h-5" />
        </div>
        <p className="text-sm font-medium text-[#F8F9FF]">
          Tap Download MP3 or MP4 on any song, or drop MP3, FLAC, M4A, or WAV files here
        </p>
        <p className="text-xs text-[#A9A5C7] mt-1">
          Stored offline on this device and ready to save to your PC or phone Downloads folder as .mp3 or .mp4 anytime.
        </p>
      </div>
    </div>
  );
};
