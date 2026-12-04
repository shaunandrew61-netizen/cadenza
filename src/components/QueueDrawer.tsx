import React from 'react';
import { X, ArrowUp, ArrowDown, Trash2, ListX, Loader2 } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { ArtworkImage } from './ArtworkImage';
import { getCleanArtistSubtitle } from '../utils/formatters';

export const QueueDrawer: React.FC = () => {
  const {
    queueDrawerOpen,
    setQueueDrawerOpen,
    queue,
    currentIndex,
    settings,
    updateSettings,
    isAutoQueueLoading,
    playQueueAtIndex,
    removeQueueItemAtIndex,
    moveQueueItem,
    clearQueue,
  } = usePlayer();

  if (!queueDrawerOpen) return null;

  return (
    <aside className="fixed lg:static inset-y-0 right-0 z-50 w-full sm:w-[308px] 2xl:w-[324px] bg-[#0B0917] border-l border-white/[0.06] flex flex-col shrink-0 shadow-2xl lg:shadow-none">
      <div className="px-5 py-4 border-b border-white/[0.06] space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm font-bold text-[#F8F9FF]">Up Next</h3>
          <div className="flex items-center gap-1">
            {queue.length > 0 && (
              <button
                type="button"
                onClick={clearQueue}
                aria-label="Clear queue"
                className="min-h-[34px] px-2.5 rounded-lg inline-flex items-center gap-1.5 text-xs text-[#A9A5C7] hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
              >
                <ListX className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setQueueDrawerOpen(false)}
              aria-label="Close queue drawer"
              className="w-9 h-9 rounded-full flex items-center justify-center text-[#A9A5C7] hover:text-white hover:bg-white/[0.08] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Autoplay Queue Continuation Toggle */}
        <div className="flex items-center justify-between gap-3 pt-0.5">
          <div>
            <p className="text-xs font-medium text-[#F8F9FF]">Autoplay</p>
            <p className="text-[11px] text-[#A9A5C7]">
              Queue recommended tracks when finished
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-label="Enable Autoplay"
            aria-checked={settings.autoplayEndlessQueue}
            onClick={() =>
              updateSettings({ autoplayEndlessQueue: !settings.autoplayEndlessQueue })
            }
            className={`w-10 h-6 rounded-full transition-colors p-0.5 shrink-0 flex items-center ${
              settings.autoplayEndlessQueue
                ? 'bg-[#8A2BE2] justify-end'
                : 'bg-white/12 justify-start'
            }`}
          >
            <span className="w-5 h-5 rounded-full bg-white shadow-sm" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-1 pb-28">
        {queue.length === 0 ? (
          <div className="py-16 px-4 text-center">
            <p className="text-sm text-[#F8F9FF] font-medium">Nothing queued yet</p>
            <p className="text-xs text-[#A9A5C7] mt-1">
              Select any song, session, or offline track to begin playing.
            </p>
          </div>
        ) : (
          <>
            {queue.map((item, idx) => {
              const active = idx === currentIndex;
              return (
                <div
                  key={`${item.id}_${idx}`}
                  onClick={() => playQueueAtIndex(idx)}
                  className={`group flex items-center gap-3 p-2.5 rounded-2xl cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#8A2BE2]/20 border border-[#8A2BE2]/35'
                      : 'hover:bg-white/[0.04]'
                  }`}
                >
                  <ArtworkImage
                    src={item.thumbnailUrl}
                    alt={item.title}
                    className="w-10 h-10 rounded-xl shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-xs font-medium truncate ${
                        active ? 'text-[#D946EF] font-semibold' : 'text-[#F8F9FF]'
                      }`}
                    >
                      {item.title}
                    </p>
                    <p className="text-[11px] text-[#A9A5C7] truncate mt-0.5">
                      {getCleanArtistSubtitle(item)}
                    </p>
                  </div>

                  <div
                    className="flex items-center gap-0.5 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveQueueItem(idx, idx - 1)}
                      aria-label="Move up"
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-[#A9A5C7] hover:text-white disabled:opacity-30"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === queue.length - 1}
                      onClick={() => moveQueueItem(idx, idx + 1)}
                      aria-label="Move down"
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-[#A9A5C7] hover:text-white disabled:opacity-30"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeQueueItemAtIndex(idx)}
                      aria-label="Remove item"
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-[#A9A5C7] hover:text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}

            {isAutoQueueLoading && (
              <div className="py-3 px-3 flex items-center gap-2 text-xs text-[#A9A5C7]">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D946EF] shrink-0" />
                <span>Adding similar songs to queue...</span>
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
};
