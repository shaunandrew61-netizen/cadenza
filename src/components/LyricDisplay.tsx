import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Mic2, Loader2, ArrowDownCircle, X } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { formatDuration } from '../utils/formatters';

interface LyricDisplayProps {
  compact?: boolean;
  onClose?: () => void;
  className?: string;
}

export const LyricDisplay: React.FC<LyricDisplayProps> = ({
  compact = false,
  onClose,
  className = '',
}) => {
  const {
    currentTrack,
    lyrics,
    isLoadingLyrics,
    currentTime,
    seekTo,
  } = usePlayer();

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const lineRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const isProgrammaticScrollRef = useRef(false);
  const resumeScrollTimerRef = useRef<number | null>(null);
  const [autoScrollPaused, setAutoScrollPaused] = useState(false);

  const lyricLines = lyrics?.lines || [];

  const activeLyricIndex = useMemo(() => {
    if (lyricLines.length === 0) return -1;
    let activeIdx = -1;
    for (let i = 0; i < lyricLines.length; i++) {
      if (currentTime + 0.3 >= lyricLines[i].startTimeSec) {
        activeIdx = i;
      } else {
        break;
      }
    }
    return activeIdx;
  }, [lyricLines, currentTime]);

  // Reset manual scroll pause when the track changes
  useEffect(() => {
    setAutoScrollPaused(false);
    lineRefs.current = [];
    if (resumeScrollTimerRef.current !== null) {
      window.clearTimeout(resumeScrollTimerRef.current);
      resumeScrollTimerRef.current = null;
    }
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({ top: 0 });
    }
    return () => {
      if (resumeScrollTimerRef.current !== null) {
        window.clearTimeout(resumeScrollTimerRef.current);
        resumeScrollTimerRef.current = null;
      }
    };
  }, [currentTrack?.id]);

  // Smoothly auto-center the active lyric line while playing
  useEffect(() => {
    if (autoScrollPaused || activeLyricIndex < 0) return;

    const container = scrollContainerRef.current;
    const activeEl = lineRefs.current[activeLyricIndex];
    if (!container || !activeEl) return;

    const targetTop =
      activeEl.offsetTop - container.clientHeight / 2 + activeEl.clientHeight / 2;

    isProgrammaticScrollRef.current = true;
    container.scrollTo({
      top: Math.max(0, targetTop),
      behavior: 'smooth',
    });

    const resetTimer = window.setTimeout(() => {
      isProgrammaticScrollRef.current = false;
    }, 450);

    return () => window.clearTimeout(resetTimer);
  }, [activeLyricIndex, autoScrollPaused]);

  const handleUserScrollIntent = () => {
    if (!isProgrammaticScrollRef.current && lyricLines.length > 0) {
      setAutoScrollPaused(true);
    }
  };

  const handleResumeSync = () => {
    setAutoScrollPaused(false);
    const container = scrollContainerRef.current;
    const targetIdx = Math.max(0, activeLyricIndex);
    const activeEl = lineRefs.current[targetIdx];
    if (container && activeEl) {
      isProgrammaticScrollRef.current = true;
      const targetTop =
        activeEl.offsetTop - container.clientHeight / 2 + activeEl.clientHeight / 2;
      container.scrollTo({
        top: Math.max(0, targetTop),
        behavior: 'smooth',
      });
      if (resumeScrollTimerRef.current !== null) {
        window.clearTimeout(resumeScrollTimerRef.current);
      }
      resumeScrollTimerRef.current = window.setTimeout(() => {
        isProgrammaticScrollRef.current = false;
        resumeScrollTimerRef.current = null;
      }, 450);
    }
  };

  if (!currentTrack) return null;

  return (
    <div className={`relative flex flex-col min-h-0 ${className}`}>
      {compact && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/[0.07] shrink-0">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-white truncate">Synced Lyrics</p>
            {lyrics?.sourceLabel && lyricLines.length > 0 && (
              <p className="text-[11px] text-slate-400 truncate">{lyrics.sourceLabel}</p>
            )}
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Hide lyrics"
              className="min-w-[36px] min-h-[36px] rounded-full bg-white/[0.06] hover:bg-white/12 text-slate-300 hover:text-white flex items-center justify-center transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      <div
        ref={scrollContainerRef}
        onWheel={handleUserScrollIntent}
        onTouchMove={handleUserScrollIntent}
        className={`relative flex-1 overflow-y-auto px-3 sm:px-4 ${
          compact ? 'py-6 space-y-4' : 'py-10 space-y-5'
        } scroll-smooth`}
      >
        {isLoadingLyrics ? (
          <div className="h-full min-h-[220px] flex flex-col items-center justify-center text-center gap-3">
            <Loader2 className="w-6 h-6 animate-spin text-[var(--primary)]" />
            <p className="text-xs text-slate-400">
              Syncing lyrics for {currentTrack.title}...
            </p>
          </div>
        ) : lyricLines.length === 0 ? (
          <div className="h-full min-h-[220px] flex flex-col items-center justify-center text-center px-6">
            <Mic2 className="w-7 h-7 text-slate-500 mb-3" />
            <p className="text-sm font-medium text-slate-200">
              Lyrics unavailable for this recording
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Instrumental track or unindexed studio version.
            </p>
          </div>
        ) : (
          <>
            {activeLyricIndex === -1 && lyricLines[0].startTimeSec > 2 && (
              <div className="pb-2 text-xs text-slate-400 tabular-nums">
                Instrumental intro · Lyrics begin at {formatDuration(lyricLines[0].startTimeSec)}
              </div>
            )}

            {lyricLines.map((line, idx) => {
              const isCurrentLine = idx === activeLyricIndex;
              const isPastLine = idx < activeLyricIndex;
              return (
                <button
                  key={`${line.startTimeSec}_${idx}`}
                  ref={(el) => {
                    lineRefs.current[idx] = el;
                  }}
                  type="button"
                  onClick={() => {
                    setAutoScrollPaused(false);
                    seekTo(line.startTimeSec);
                  }}
                  className={`group flex items-baseline justify-between gap-3 w-full text-left rounded-2xl px-3 py-2 -mx-1 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] ${
                    isCurrentLine
                      ? 'bg-[var(--accent)] text-white'
                      : 'hover:bg-white/[0.04]'
                  }`}
                >
                  <span
                    className={`leading-snug transition-all duration-200 ${
                      isCurrentLine
                        ? 'text-lg sm:text-xl font-bold text-white'
                        : isPastLine
                        ? 'text-sm sm:text-base font-medium text-slate-500 group-hover:text-slate-300'
                        : 'text-sm sm:text-base font-medium text-slate-300/85 group-hover:text-white'
                    }`}
                  >
                    {line.text}
                  </span>
                  <span
                    className={`text-[11px] font-mono tabular-nums shrink-0 transition-opacity ${
                      isCurrentLine
                        ? 'text-[var(--primary)] opacity-100'
                        : 'text-slate-500 opacity-0 group-hover:opacity-100'
                    }`}
                  >
                    {formatDuration(line.startTimeSec)}
                  </span>
                </button>
              );
            })}
          </>
        )}
      </div>

      {autoScrollPaused && lyricLines.length > 0 && activeLyricIndex >= 0 && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10">
          <button
            type="button"
            onClick={handleResumeSync}
            className="min-h-[36px] px-3.5 py-1.5 rounded-full bg-[#17132B]/95 border border-[#8A2BE2]/35 text-xs font-semibold text-white shadow-xl backdrop-blur-md inline-flex items-center gap-1.5 hover:bg-[#1A0B2E] transition-colors whitespace-nowrap"
          >
            <ArrowDownCircle className="w-3.5 h-3.5 text-[var(--primary)]" />
            <span>Sync to current line</span>
          </button>
        </div>
      )}
    </div>
  );
};
