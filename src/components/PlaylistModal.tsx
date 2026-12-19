import React, { useState, useEffect, useRef } from 'react';
import { X, Plus, ListMusic } from 'lucide-react';
import { UnifiedTrack, UserPlaylist } from '../types/music';
import { ArtworkImage } from './ArtworkImage';

interface PlaylistFormModalProps {
  open: boolean;
  mode: 'create' | 'edit';
  initialTitle?: string;
  initialDescription?: string;
  isSubmitting?: boolean;
  onClose: () => void;
  onSubmit: (title: string, description: string) => Promise<void>;
}

export const PlaylistFormModal: React.FC<PlaylistFormModalProps> = ({
  open,
  mode,
  initialTitle = '',
  initialDescription = '',
  isSubmitting = false,
  onClose,
  onSubmit,
}) => {
  const [title, setTitle] = useState(initialTitle);
  const [description, setDescription] = useState(initialDescription);
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setTitle(initialTitle);
    setDescription(initialDescription);
    const focusTimer = window.setTimeout(() => nameInputRef.current?.focus(), 30);
    return () => window.clearTimeout(focusTimer);
  }, [open, initialTitle, initialDescription]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await onSubmit(title.trim(), description.trim());
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-3xl bg-[#17132B] border border-white/10 p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold text-white">
              {mode === 'create' ? 'Create Playlist' : 'Edit Playlist'}
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {mode === 'create'
                ? 'Give your custom playlist a name and mood note.'
                : 'Update your playlist details.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-full flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/5 transition-colors shrink-0"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Playlist name
            </label>
            <input
              ref={nameInputRef}
              type="text"
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Midnight Drive, Studio Sessions..."
              className="w-full rounded-xl bg-[#100D20] border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[var(--primary)]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Description (optional)
            </label>
            <textarea
              rows={2}
              maxLength={400}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add a short mood or listening note..."
              className="w-full rounded-xl bg-[#100D20] border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[var(--primary)] resize-none"
            />
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 py-2 rounded-xl text-sm font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting || !title.trim()}
            className="min-h-[42px] px-5 py-2 rounded-xl text-sm font-semibold text-white bg-[var(--primary)] hover:opacity-90 transition-opacity disabled:opacity-50 whitespace-nowrap"
          >
            {isSubmitting
              ? 'Saving...'
              : mode === 'create'
              ? 'Create Playlist'
              : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
};

interface AddToPlaylistPickerModalProps {
  open: boolean;
  track: UnifiedTrack | null;
  playlists: UserPlaylist[];
  isAddingId: string | null;
  onClose: () => void;
  onSelectPlaylist: (playlist: UserPlaylist) => Promise<void>;
  onCreateNewClick: () => void;
}

export const AddToPlaylistPickerModal: React.FC<AddToPlaylistPickerModalProps> = ({
  open,
  track,
  playlists,
  isAddingId,
  onClose,
  onSelectPlaylist,
  onCreateNewClick,
}) => {
  if (!open || !track) return null;

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-3xl bg-[#17132B] border border-white/10 p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="min-w-0 pr-3">
            <h3 className="text-lg font-semibold text-white">Add to Playlist</h3>
            <p className="text-xs text-slate-400 truncate mt-0.5">
              {track.title} · {track.artist}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-full flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/5 transition-colors shrink-0"
            aria-label="Close picker"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-4 max-h-72 overflow-y-auto divide-y divide-white/[0.06]">
          {playlists.length === 0 ? (
            <div className="py-8 text-center">
              <ListMusic className="w-8 h-8 text-slate-500 mx-auto mb-2" />
              <p className="text-sm text-slate-300">No playlists yet.</p>
              <p className="text-xs text-slate-400 mt-1">
                Create a custom playlist below and this song will be added automatically.
              </p>
            </div>
          ) : (
            playlists.map((pl) => (
              <button
                key={pl.id}
                type="button"
                disabled={Boolean(isAddingId)}
                onClick={() => onSelectPlaylist(pl)}
                className="w-full flex items-center gap-3.5 py-3 px-2 hover:bg-white/5 rounded-xl transition-colors text-left disabled:opacity-50"
              >
                <ArtworkImage
                  src={pl.thumbnailUrl}
                  alt={pl.title}
                  className="w-11 h-11 rounded-xl shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-white truncate">{pl.title}</p>
                  <p className="text-xs text-slate-400 truncate">
                    {pl.description || 'Custom Playlist'}
                  </p>
                </div>
                <span className="text-xs font-medium text-[var(--primary)] whitespace-nowrap shrink-0">
                  {isAddingId === pl.id ? 'Adding...' : 'Add'}
                </span>
              </button>
            ))
          )}
        </div>

        <div className="mt-5 pt-4 border-t border-white/10 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onCreateNewClick}
            className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white bg-[var(--primary)] hover:opacity-90 transition-opacity whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>New Playlist</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 py-2 rounded-xl text-sm font-medium text-slate-400 hover:text-white transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
