import React, { useState } from 'react';
import {
  AudioLines,
  Check,
  ChevronRight,
  Coffee,
  Crown,
  Drum,
  Flame,
  Guitar,
  Landmark,
  Leaf,
  Music2,
  Skull,
  Sparkles,
  Star,
  Zap,
} from 'lucide-react';
import { GENRE_ARTWORK_URLS, VISUAL_ASSETS } from '../constants/assets';

export interface NeonGenreCardProps {
  id: string;
  label: string;
  subtitle?: string;
  mode?: 'browse' | 'select';
  active?: boolean;
  onClick: () => void;
}

interface GenreVisualSpec {
  bgGradient: string;
  glowColor: string;
  badgeBg: string;
  icon: React.ElementType;
}

const GENRE_VISUAL_SPECS: Record<string, GenreVisualSpec> = {
  'pop-hits': {
    bgGradient: 'linear-gradient(135deg, #2B0752 0%, #7E22CE 48%, #D946EF 100%)',
    glowColor: 'rgba(217, 70, 239, 0.55)',
    badgeBg: 'bg-gradient-to-br from-[#F43F5E] via-[#D946EF] to-[#8A2BE2]',
    icon: Star,
  },
  'hiphop-rnb': {
    bgGradient: 'linear-gradient(135deg, #271506 0%, #92400E 50%, #F59E0B 100%)',
    glowColor: 'rgba(245, 158, 11, 0.45)',
    badgeBg: 'bg-gradient-to-br from-[#F59E0B] to-[#D97706]',
    icon: Crown,
  },
  afrobeats: {
    bgGradient: 'linear-gradient(135deg, #2D1203 0%, #B45309 48%, #FBBF24 100%)',
    glowColor: 'rgba(251, 191, 36, 0.45)',
    badgeBg: 'bg-gradient-to-br from-[#F59E0B] to-[#EA580C]',
    icon: Drum,
  },
  'indie-rock': {
    bgGradient: 'linear-gradient(135deg, #04242E 0%, #0E7490 50%, #2DD4BF 100%)',
    glowColor: 'rgba(34, 211, 238, 0.45)',
    badgeBg: 'bg-gradient-to-br from-[#06B6D4] to-[#0284C7]',
    icon: Guitar,
  },
  chill: {
    bgGradient: 'linear-gradient(135deg, #1E0938 0%, #7E22CE 52%, #FB7185 100%)',
    glowColor: 'rgba(192, 132, 252, 0.5)',
    badgeBg: 'bg-gradient-to-br from-[#9333EA] to-[#6366F1]',
    icon: Coffee,
  },
  electronic: {
    bgGradient: 'linear-gradient(135deg, #06133B 0%, #1D4ED8 52%, #D946EF 100%)',
    glowColor: 'rgba(56, 189, 248, 0.5)',
    badgeBg: 'bg-gradient-to-br from-[#0EA5E9] to-[#2563EB]',
    icon: AudioLines,
  },
  kpop: {
    bgGradient: 'linear-gradient(135deg, #24074A 0%, #7C3AED 50%, #EC4899 100%)',
    glowColor: 'rgba(236, 72, 153, 0.5)',
    badgeBg: 'bg-gradient-to-br from-[#A855F7] to-[#EC4899]',
    icon: Star,
  },
  latin: {
    bgGradient: 'linear-gradient(135deg, #330909 0%, #DC2626 50%, #F97316 100%)',
    glowColor: 'rgba(249, 115, 22, 0.45)',
    badgeBg: 'bg-gradient-to-br from-[#F59E0B] to-[#DC2626]',
    icon: Flame,
  },
  acoustic: {
    bgGradient: 'linear-gradient(135deg, #291404 0%, #9A3412 45%, #D97706 100%)',
    glowColor: 'rgba(217, 119, 6, 0.45)',
    badgeBg: 'bg-gradient-to-br from-[#D97706] to-[#B45309]',
    icon: Guitar,
  },
  'rock-classics': {
    bgGradient: 'linear-gradient(135deg, #29070F 0%, #991B1B 50%, #EF4444 100%)',
    glowColor: 'rgba(239, 68, 68, 0.48)',
    badgeBg: 'bg-gradient-to-br from-[#EF4444] to-[#B91C1C]',
    icon: Zap,
  },
  focus: {
    bgGradient: 'linear-gradient(135deg, #061433 0%, #1E40AF 52%, #0284C7 100%)',
    glowColor: 'rgba(59, 130, 246, 0.45)',
    badgeBg: 'bg-gradient-to-br from-[#F59E0B] to-[#D97706]',
    icon: Music2,
  },
  classical: {
    bgGradient: 'linear-gradient(135deg, #241103 0%, #78350F 50%, #CA8A04 100%)',
    glowColor: 'rgba(234, 179, 8, 0.42)',
    badgeBg: 'bg-gradient-to-br from-[#EAB308] to-[#B45309]',
    icon: Landmark,
  },
  reggae: {
    bgGradient: 'linear-gradient(135deg, #052617 0%, #15803D 50%, #EAB308 100%)',
    glowColor: 'rgba(34, 197, 94, 0.45)',
    badgeBg: 'bg-gradient-to-br from-[#22C55E] to-[#15803D]',
    icon: Leaf,
  },
  blues: {
    bgGradient: 'linear-gradient(135deg, #080E2E 0%, #1D4ED8 52%, #4338CA 100%)',
    glowColor: 'rgba(99, 102, 241, 0.48)',
    badgeBg: 'bg-gradient-to-br from-[#6366F1] to-[#3730A3]',
    icon: Guitar,
  },
  metal: {
    bgGradient: 'linear-gradient(135deg, #16072E 0%, #4C1D95 52%, #9333EA 100%)',
    glowColor: 'rgba(147, 51, 234, 0.5)',
    badgeBg: 'bg-gradient-to-br from-[#D946EF] to-[#7E22CE]',
    icon: Skull,
  },
};

const DEFAULT_SPEC: GenreVisualSpec = {
  bgGradient: 'linear-gradient(135deg, #1A0B2E 0%, #8A2BE2 60%, #D946EF 100%)',
  glowColor: 'rgba(217, 70, 239, 0.45)',
  badgeBg: 'bg-gradient-to-br from-[#8A2BE2] to-[#D946EF]',
  icon: Sparkles,
};

export const NeonGenreCard: React.FC<NeonGenreCardProps> = ({
  id,
  label,
  mode = 'browse',
  active = false,
  onClick,
}) => {
  const spec = GENRE_VISUAL_SPECS[id] || DEFAULT_SPEC;
  const BadgeIcon = spec.icon;
  const imageSrc = GENRE_ARTWORK_URLS[id];
  const [imgFailed, setImgFailed] = useState(false);
  const showPicture = Boolean(imageSrc) && !imgFailed;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      style={{
        background: spec.bgGradient,
        boxShadow: active
          ? `0 0 26px ${spec.glowColor}, inset 0 0 0 1px rgba(217,70,239,0.75)`
          : undefined,
      }}
      className={`group relative overflow-hidden rounded-2xl aspect-[16/9] w-full text-left border transition-all duration-200 hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D946EF] ${
        active
          ? 'border-[#D946EF] ring-1 ring-[#D946EF]/75'
          : 'border-white/[0.14] hover:border-[#D946EF]/70'
      }`}
    >
      {showPicture ? (
        <>
          <img
            src={imageSrc}
            alt={label}
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover object-center scale-[1.035] group-hover:scale-[1.07] transition-transform duration-300 pointer-events-none select-none"
          />
          <span className="sr-only">{label}</span>

          {active && mode === 'browse' && (
            <span
              aria-hidden="true"
              className="absolute top-2.5 right-2.5 z-10 w-2.5 h-2.5 rounded-full bg-[#D946EF] shadow-[0_0_12px_#D946EF] ring-2 ring-white/80"
            />
          )}

          {mode === 'select' && (
            <span
              aria-hidden="true"
              className={`absolute right-[3.4%] bottom-[7%] z-10 w-[13.5%] min-w-[26px] max-w-[34px] aspect-square rounded-full flex items-center justify-center border transition-all ${
                active
                  ? 'bg-gradient-to-br from-[#8A2BE2] to-[#D946EF] border-[#F0ABFC]/80 text-white shadow-[0_0_16px_rgba(217,70,239,0.85)]'
                  : 'bg-[#0B061A]/95 border-[#D946EF]/60 text-transparent group-hover:border-[#D946EF]'
              }`}
            >
              <Check className="w-3.5 h-3.5 stroke-[3]" />
            </span>
          )}
        </>
      ) : (
        <>
          <div className="absolute inset-0 pointer-events-none bg-gradient-to-t from-[#080713]/95 via-[#080713]/35 to-transparent" />
          <div className="relative z-10 h-full p-3 sm:p-3.5 flex items-end justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg ${spec.badgeBg} text-white flex items-center justify-center shadow-lg shrink-0`}
              >
                <BadgeIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </span>
              <span className="text-xs sm:text-[13px] font-bold text-[#F8F9FF] leading-tight line-clamp-2">
                {label}
              </span>
            </div>

            {mode === 'select' ? (
              <span
                className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-all border ${
                  active
                    ? 'bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] border-transparent text-white shadow-[0_0_12px_rgba(217,70,239,0.6)]'
                    : 'bg-[#080713]/65 border-white/30 text-transparent group-hover:border-[#D946EF]/70'
                }`}
              >
                <Check className="w-3.5 h-3.5 stroke-[3]" />
              </span>
            ) : (
              <span
                className={`w-7 h-7 rounded-full border flex items-center justify-center shrink-0 transition-all ${
                  active
                    ? 'bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] border-transparent text-white shadow-[0_0_14px_rgba(217,70,239,0.65)]'
                    : 'bg-[#080713]/65 border-[#D946EF]/55 text-[#F8F9FF]'
                }`}
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </span>
            )}
          </div>
        </>
      )}
    </button>
  );
};

interface GenresHeroBannerProps {
  kicker?: string;
  title?: string;
  subtitle?: string;
  actionButton?: React.ReactNode;
}

export const GenresHeroBanner: React.FC<GenresHeroBannerProps> = ({
  kicker = 'Browse',
  title = 'Genres',
  subtitle = 'Find your vibe. Explore music by genre.',
  actionButton,
}) => {
  return (
    <section className="relative rounded-3xl overflow-hidden bg-[#080713] border border-[#8A2BE2]/30 min-h-[168px] sm:min-h-[205px] flex items-center shadow-[0_16px_45px_rgba(12,5,32,0.65)]">
      <div className="absolute inset-0 pointer-events-none">
        <img
          src={VISUAL_ASSETS.genresHeroBanner}
          alt="Cadenza neon soundwaves and headphones"
          className="w-full h-full object-cover object-right opacity-95"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#080713] via-[#080713]/82 via-40% to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#080713]/55 via-transparent to-transparent" />
      </div>

      <div className="relative z-10 w-full px-5 sm:px-8 py-6 flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-lg">
          <div className="flex items-center gap-2">
            <span className="w-1 h-4 rounded-full bg-gradient-to-b from-[#38BDF8] to-[#D946EF]" />
            <span className="text-xs sm:text-sm font-semibold text-[#D946EF] tracking-wide">
              {kicker}
            </span>
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight leading-none bg-gradient-to-r from-[#F8F9FF] via-[#E9D5FF] to-[#D946EF] bg-clip-text text-transparent">
            {title}
          </h1>
          <p className="text-xs sm:text-sm text-[#A9A5C7] pt-0.5">{subtitle}</p>
        </div>

        {actionButton && <div className="shrink-0">{actionButton}</div>}
      </div>
    </section>
  );
};
