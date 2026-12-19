import React, { useEffect, useRef } from 'react';
import { usePlayer } from '../context/PlayerContext';

interface LiveEqualizerBarsProps {
  active?: boolean;
  isPlaying?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}

const COMPACT_BAR_CONFIG = [
  { restScale: 'scale-y-[0.38]', animClass: '[animation-duration:760ms] [animation-delay:0ms]' },
  { restScale: 'scale-y-[0.72]', animClass: '[animation-duration:620ms] [animation-delay:-240ms]' },
  { restScale: 'scale-y-[0.52]', animClass: '[animation-duration:860ms] [animation-delay:-480ms]' },
  { restScale: 'scale-y-[0.34]', animClass: '[animation-duration:690ms] [animation-delay:-150ms]' },
];

export const LiveEqualizerBars: React.FC<LiveEqualizerBarsProps> = ({
  active = false,
  isPlaying = false,
  size = 'sm',
  className = '',
}) => {
  const animate = active && isPlaying;
  const containerSize = size === 'sm' ? 'h-3.5 gap-[2px]' : 'h-5 gap-[3px]';
  const barWidth = size === 'sm' ? 'w-[2.5px]' : 'w-[3px]';

  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-end ${containerSize} ${className}`.trim()}
    >
      {COMPACT_BAR_CONFIG.map((cfg, idx) => (
        <span
          key={idx}
          className={`${barWidth} h-full rounded-full bg-gradient-to-t from-[#38BDF8] via-[rgb(var(--primary-rgb,138,43,226))] to-[#D946EF] velotune-eq-bar ${
            animate ? `velotune-eq-bar--playing ${cfg.animClass}` : cfg.restScale
          }`}
        />
      ))}
    </span>
  );
};

interface LiveStageSpectrumProps {
  active: boolean;
  className?: string;
}

const STAGE_BAR_CONFIG = [
  { restClass: 'scale-y-[0.26]', animClass: '[animation-duration:840ms] [animation-delay:-120ms]' },
  { restClass: 'scale-y-[0.44]', animClass: '[animation-duration:690ms] [animation-delay:-380ms]' },
  { restClass: 'scale-y-[0.62]', animClass: '[animation-duration:780ms] [animation-delay:-210ms]' },
  { restClass: 'scale-y-[0.36]', animClass: '[animation-duration:640ms] [animation-delay:-520ms]' },
  { restClass: 'scale-y-[0.74]', animClass: '[animation-duration:910ms] [animation-delay:-90ms]' },
  { restClass: 'scale-y-[0.52]', animClass: '[animation-duration:730ms] [animation-delay:-310ms]' },
  { restClass: 'scale-y-[0.86]', animClass: '[animation-duration:660ms] [animation-delay:-460ms]' },
  { restClass: 'scale-y-[0.48]', animClass: '[animation-duration:810ms] [animation-delay:-180ms]' },
  { restClass: 'scale-y-[0.68]', animClass: '[animation-duration:710ms] [animation-delay:-590ms]' },
  { restClass: 'scale-y-[0.40]', animClass: '[animation-duration:880ms] [animation-delay:-270ms]' },
  { restClass: 'scale-y-[0.78]', animClass: '[animation-duration:650ms] [animation-delay:-410ms]' },
  { restClass: 'scale-y-[0.54]', animClass: '[animation-duration:790ms] [animation-delay:-140ms]' },
  { restClass: 'scale-y-[0.38]', animClass: '[animation-duration:720ms] [animation-delay:-510ms]' },
  { restClass: 'scale-y-[0.60]', animClass: '[animation-duration:860ms] [animation-delay:-230ms]' },
  { restClass: 'scale-y-[0.42]', animClass: '[animation-duration:680ms] [animation-delay:-350ms]' },
  { restClass: 'scale-y-[0.28]', animClass: '[animation-duration:820ms] [animation-delay:-470ms]' },
];

export const LiveStageSpectrum: React.FC<LiveStageSpectrumProps> = ({
  active,
  className = '',
}) => {
  const { isPlaying, currentTrack, sampleAudioSpectrum } = usePlayer();
  const barRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const shouldAnimate = active && isPlaying;

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const clearInlineTransforms = () => {
      for (const el of barRefs.current) {
        if (el) el.style.transform = '';
      }
    };

    if (!shouldAnimate || prefersReducedMotion || currentTrack?.source !== 'local') {
      clearInlineTransforms();
      return;
    }

    let rafId = 0;
    let lastTick = 0;
    const count = STAGE_BAR_CONFIG.length;

    const tick = (timestamp: number) => {
      if (timestamp - lastTick >= 55) {
        lastTick = timestamp;
        const bins = sampleAudioSpectrum();
        if (bins && bins.length > 0) {
          for (let i = 0; i < count; i++) {
            const el = barRefs.current[i];
            if (!el) continue;
            const binIdx = Math.min(
              bins.length - 1,
              Math.floor((i / count) * (bins.length * 0.72))
            );
            const norm = Math.max(0.18, Math.min(1, (bins[binIdx] || 0) / 235));
            el.style.transform = `scaleY(${norm.toFixed(3)})`;
          }
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      clearInlineTransforms();
    };
  }, [shouldAnimate, currentTrack?.source, sampleAudioSpectrum]);

  const useCssAnimation = shouldAnimate && currentTrack?.source !== 'local';

  return (
    <div
      aria-hidden="true"
      className={`h-7 flex items-end gap-[3px] ${
        shouldAnimate ? 'opacity-95' : 'opacity-45'
      } transition-opacity duration-300 ${className}`.trim()}
    >
      {STAGE_BAR_CONFIG.map((cfg, idx) => (
        <span
          key={idx}
          ref={(el) => {
            barRefs.current[idx] = el;
          }}
          className={`w-[3px] h-full rounded-full bg-gradient-to-t from-[#38BDF8]/80 via-[rgb(var(--primary-rgb,138,43,226))] to-[#D946EF] velotune-eq-bar ${
            useCssAnimation ? `velotune-eq-bar--playing ${cfg.animClass}` : cfg.restClass
          }`}
        />
      ))}
    </div>
  );
};
