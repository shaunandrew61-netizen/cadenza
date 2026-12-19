import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Search,
  X,
  ArrowRight,
  ArrowLeft,
  Loader2,
} from 'lucide-react';
import {
  CURATED_ONBOARDING_ARTISTS,
  LISTENING_VIBE_OPTIONS,
  TASTE_GENRE_OPTIONS,
} from '../constants/assets';
import {
  ArtistCatalogItem,
  ListeningVibeId,
  PreferredArtistItem,
} from '../types/music';
import { usePlayer } from '../context/PlayerContext';
import {
  fetchArtistsMetadata,
  getCachedArtistPortrait,
  searchCatalogArtists,
} from '../services/youtubeApi';
import { ArtistAvatar } from './ArtistAvatar';
import { VeloTuneMark } from './BrandLogo';
import { BRAND_NAME, BRAND_TAGLINE } from '../constants/brand';
import { NeonGenreCard } from './NeonGenreCard';

interface TasteOnboardingModalProps {
  open: boolean;
  onClose: () => void;
}

export const TasteOnboardingModal: React.FC<TasteOnboardingModalProps> = ({
  open,
  onClose,
}) => {
  const {
    tastePreferences,
    updateTastePreferences,
    settings,
    updateSettings,
    pushToast,
  } = usePlayer();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedGenres, setSelectedGenres] = useState<string[]>([]);
  const [selectedArtists, setSelectedArtists] = useState<PreferredArtistItem[]>([]);
  const [selectedVibe, setSelectedVibe] = useState<ListeningVibeId>('upbeat-hits');
  const [autoplayChoice, setAutoplayChoice] = useState<boolean>(true);

  const [artistQuery, setArtistQuery] = useState<string>('');
  const [searchedArtists, setSearchedArtists] = useState<ArtistCatalogItem[]>([]);
  const [isSearchingArtists, setIsSearchingArtists] = useState<boolean>(false);
  const [portraitMap, setPortraitMap] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setSelectedGenres(tastePreferences.preferredGenres);
    setSelectedArtists(tastePreferences.preferredArtists);
    setSelectedVibe(tastePreferences.listeningVibe || 'upbeat-hits');
    setAutoplayChoice(settings.autoplayEndlessQueue);
    setArtistQuery('');
    setSearchedArtists([]);
  }, [open, tastePreferences, settings.autoplayEndlessQueue]);

  const prioritizedCuratedArtists = useMemo(() => {
    const genreSet = new Set(selectedGenres);
    if (genreSet.size === 0) return CURATED_ONBOARDING_ARTISTS;

    return [...CURATED_ONBOARDING_ARTISTS].sort((a, b) => {
      const aMatches = a.genreIds.filter((g) => genreSet.has(g)).length;
      const bMatches = b.genreIds.filter((g) => genreSet.has(g)).length;
      return bMatches - aMatches;
    });
  }, [selectedGenres]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const names = prioritizedCuratedArtists.slice(0, 24).map((a) => a.name);
    fetchArtistsMetadata(names).then((map) => {
      if (!cancelled) {
        setPortraitMap((prev) => ({ ...prev, ...map }));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [open, prioritizedCuratedArtists]);

  useEffect(() => {
    if (!open || step !== 2) return;
    const q = artistQuery.trim();
    if (q.length < 2) {
      setSearchedArtists([]);
      setIsSearchingArtists(false);
      return;
    }

    let cancelled = false;
    setIsSearchingArtists(true);
    const timer = window.setTimeout(() => {
      searchCatalogArtists(q, 10)
        .then((items) => {
          if (!cancelled) setSearchedArtists(items);
        })
        .finally(() => {
          if (!cancelled) setIsSearchingArtists(false);
        });
    }, 280);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [artistQuery, open, step]);

  if (!open) return null;

  const toggleGenre = (genreId: string) => {
    setSelectedGenres((prev) =>
      prev.includes(genreId) ? prev.filter((id) => id !== genreId) : [...prev, genreId]
    );
  };

  const isArtistSelected = (name: string): boolean => {
    const lower = name.trim().toLowerCase();
    return selectedArtists.some((a) => a.name.trim().toLowerCase() === lower);
  };

  const toggleArtistChoice = (artist: {
    name: string;
    imageUrl?: string;
    genreTag?: string;
  }) => {
    const cleanName = artist.name.trim();
    const lower = cleanName.toLowerCase();
    const resolvedImage =
      artist.imageUrl ||
      portraitMap[lower] ||
      getCachedArtistPortrait(cleanName);

    setSelectedArtists((prev) => {
      if (prev.some((a) => a.name.trim().toLowerCase() === lower)) {
        return prev.filter((a) => a.name.trim().toLowerCase() !== lower);
      }
      return [
        ...prev,
        {
          name: cleanName,
          imageUrl: resolvedImage,
          genreTag: artist.genreTag,
          addedAt: Date.now(),
        },
      ];
    });
  };

  const handleSkipOrDismiss = () => {
    if (!tastePreferences.onboardingCompleted) {
      updateTastePreferences({ onboardingCompleted: true });
    }
    onClose();
  };

  const handleSaveAndFinish = () => {
    const enrichedArtists = selectedArtists.map((item) => ({
      ...item,
      imageUrl:
        item.imageUrl ||
        portraitMap[item.name.toLowerCase()] ||
        getCachedArtistPortrait(item.name),
    }));

    updateTastePreferences({
      onboardingCompleted: true,
      preferredGenres: selectedGenres,
      preferredArtists: enrichedArtists,
      listeningVibe: selectedVibe,
    });
    updateSettings({ autoplayEndlessQueue: autoplayChoice });

    pushToast(
      `${BRAND_NAME} personalized`,
      enrichedArtists.length > 0 || selectedGenres.length > 0
        ? 'Your dashboard, Browse mixes, and Autoplay are tuned to your sound.'
        : 'Sound preferences saved.',
      'success'
    );
    onClose();
  };

  const displayedArtistGrid =
    artistQuery.trim().length >= 2
      ? searchedArtists.map((a) => ({
          name: a.name,
          imageUrl: a.imageUrl,
          genreTag: a.genreTag || 'Artist',
        }))
      : prioritizedCuratedArtists.map((a) => ({
          name: a.name,
          imageUrl: portraitMap[a.name.toLowerCase()],
          genreTag: a.genreLabel,
        }));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="taste-onboarding-title"
      className="fixed inset-0 z-[110] bg-[#080713]/85 backdrop-blur-lg flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-3xl max-h-[92vh] sm:max-h-[90vh] rounded-t-3xl sm:rounded-3xl bg-[#100D20] border border-[#8A2BE2]/25 shadow-[0_24px_80px_rgba(8,7,19,0.85)] flex flex-col overflow-hidden">
        {/* Top Velo Tune Progress Header */}
        <div className="px-5 sm:px-7 pt-5 pb-4 bg-gradient-to-r from-[#1A0B2E] via-[#100D20] to-[#100D20] border-b border-white/[0.08] space-y-3.5 shrink-0">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <VeloTuneMark size={34} />
              <div>
                <p className="font-display text-xs font-bold tracking-[0.14em] uppercase text-[#F8F9FF] leading-none">
                  {BRAND_NAME} Studio Setup
                </p>
                <p className="text-[11px] text-[#A9A5C7] font-mono tabular-nums mt-1.5 leading-none">
                  Stage {step} of 3 ·{' '}
                  {step === 1
                    ? 'Select Genres'
                    : step === 2
                    ? 'Favorite Artists'
                    : 'Your Sound, Ready'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSkipOrDismiss}
              aria-label="Skip setup"
              className="min-h-[34px] px-3.5 py-1.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-xs font-medium text-[#A9A5C7] hover:text-[#F8F9FF] transition-colors whitespace-nowrap"
            >
              {tastePreferences.onboardingCompleted ? 'Close' : 'Skip'}
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2" aria-hidden="true">
            {[1, 2, 3].map((idx) => (
              <span
                key={idx}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  idx <= step
                    ? 'bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] shadow-[0_0_10px_rgba(217,70,239,0.45)]'
                    : 'bg-white/10'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Scrollable Stage Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-7 py-5 sm:py-6 space-y-5">
          {step === 1 && (
            <>
              <div className="relative rounded-2xl overflow-hidden bg-[#080713] border border-[#8A2BE2]/30 p-5 sm:p-6">
                <div className="absolute inset-0 pointer-events-none">
                  <img
                    src="/genres/hero-banner.jpg"
                    alt="Velo Tune soundwaves and headphones"
                    className="w-full h-full object-cover object-right opacity-85"
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-[#080713] via-[#080713]/82 via-50% to-transparent" />
                </div>
                <div className="relative z-10 max-w-md space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="w-1 h-3.5 rounded-full bg-gradient-to-b from-[#38BDF8] to-[#D946EF]" />
                    <span className="text-[11px] font-semibold text-[#D946EF] tracking-wide">
                      Personalize Your Vibe
                    </span>
                  </div>
                  <h2
                    id="taste-onboarding-title"
                    className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight bg-gradient-to-r from-[#F8F9FF] via-[#E9D5FF] to-[#D946EF] bg-clip-text text-transparent [text-wrap:balance]"
                  >
                    Choose your Genres
                  </h2>
                  <p className="text-xs sm:text-sm text-[#A9A5C7]">
                    Pick the genres you love so {BRAND_NAME} tunes your dashboard, mixes, and autoplay.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
                {TASTE_GENRE_OPTIONS.map((genre) => {
                  const active = selectedGenres.includes(genre.id);
                  return (
                    <NeonGenreCard
                      key={genre.id}
                      id={genre.id}
                      label={genre.label}
                      mode="select"
                      active={active}
                      onClick={() => toggleGenre(genre.id)}
                    />
                  );
                })}
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div className="space-y-3">
                <div>
                  <h2
                    id="taste-onboarding-title"
                    className="font-display text-xl sm:text-2xl font-bold text-[#F8F9FF] tracking-tight [text-wrap:balance]"
                  >
                    Pick artists you resonate with
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm text-[#A9A5C7]">
                    Follow favorites to unlock instant artist mixes and smarter recommendations.
                  </p>
                </div>

                {/* Live Artist Search Bar */}
                <div className="relative">
                  <Search className="w-4 h-4 text-[#A9A5C7] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={artistQuery}
                    onChange={(e) => setArtistQuery(e.target.value)}
                    placeholder="Search artists (e.g., The Weeknd, SZA, Burna Boy)..."
                    className="w-full h-11 rounded-full bg-[#080713] border border-white/12 pl-10 pr-9 text-sm text-[#F8F9FF] placeholder-[#A9A5C7]/60 focus:outline-none focus:border-[#D946EF]"
                  />
                  {artistQuery && (
                    <button
                      type="button"
                      onClick={() => setArtistQuery('')}
                      aria-label="Clear artist search"
                      className="w-8 h-8 rounded-full flex items-center justify-center text-[#A9A5C7] hover:text-white absolute right-1.5 top-1/2 -translate-y-1/2"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {selectedArtists.length > 0 && (
                  <p className="text-xs text-[#F8F9FF]">
                    <span className="font-mono tabular-nums font-semibold text-[#D946EF]">
                      {selectedArtists.length}
                    </span>{' '}
                    {selectedArtists.length === 1 ? 'artist' : 'artists'} selected
                    <span aria-hidden="true"> · </span>
                    <span className="text-[#A9A5C7]">
                      {selectedArtists
                        .slice(0, 4)
                        .map((a) => a.name)
                        .join(', ')}
                      {selectedArtists.length > 4 ? ` +${selectedArtists.length - 4}` : ''}
                    </span>
                  </p>
                )}
              </div>

              {isSearchingArtists ? (
                <div className="py-12 flex items-center justify-center gap-2 text-xs text-[#A9A5C7]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#D946EF]" />
                  <span>Finding artists...</span>
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-3 sm:gap-4">
                  {displayedArtistGrid.map((artist) => {
                    const active = isArtistSelected(artist.name);
                    return (
                      <button
                        key={artist.name}
                        type="button"
                        onClick={() => toggleArtistChoice(artist)}
                        className={`group p-3 rounded-2xl text-center transition-all flex flex-col items-center border ${
                          active
                            ? 'bg-gradient-to-b from-[#8A2BE2]/25 to-[#17132B] border-[#D946EF] shadow-[0_0_20px_rgba(138,43,226,0.26)]'
                            : 'bg-[#17132B]/70 hover:bg-[#17132B] border-white/[0.06] hover:border-white/15'
                        }`}
                      >
                        <div className="relative">
                          <ArtistAvatar
                            name={artist.name}
                            src={artist.imageUrl}
                            className={`w-16 h-16 sm:w-20 sm:h-20 rounded-full transition-all ${
                              active ? 'ring-2 ring-[#D946EF] ring-offset-2 ring-offset-[#100D20]' : ''
                            }`}
                          />
                          {active && (
                            <span className="absolute -right-0.5 -bottom-0.5 w-6 h-6 rounded-full bg-gradient-to-br from-[#8A2BE2] to-[#D946EF] text-white flex items-center justify-center shadow-md border-2 border-[#100D20]">
                              <Check className="w-3.5 h-3.5 stroke-[3]" />
                            </span>
                          )}
                        </div>
                        <p className="mt-2.5 text-xs font-semibold text-[#F8F9FF] truncate w-full">
                          {artist.name}
                        </p>
                        <p className="text-[11px] text-[#A9A5C7] truncate w-full">
                          {artist.genreTag || 'Artist'}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {step === 3 && (
            <>
              <div className="rounded-2xl bg-gradient-to-br from-[#1A0B2E] via-[#17132B] to-[#100D20] border border-[#8A2BE2]/30 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <VeloTuneMark size={44} className="shrink-0" />
                  <div>
                    <h2
                      id="taste-onboarding-title"
                      className="font-display text-lg sm:text-xl font-bold text-[#F8F9FF] tracking-tight"
                    >
                      Welcome to {BRAND_NAME}
                    </h2>
                    <p className="text-xs text-[#A9A5C7] mt-0.5">
                      {BRAND_TAGLINE}{' '}
                      {selectedGenres.length > 0 || selectedArtists.length > 0
                        ? `· ${selectedGenres.length} genres · ${selectedArtists.length} artists calibrated`
                        : '· Choose how your sessions flow'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#A9A5C7]">
                  Listening atmosphere
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {LISTENING_VIBE_OPTIONS.map((vibe) => {
                    const active = selectedVibe === vibe.id;
                    return (
                      <button
                        key={vibe.id}
                        type="button"
                        onClick={() => setSelectedVibe(vibe.id)}
                        className={`p-4 rounded-2xl text-left border transition-all ${
                          active
                            ? 'bg-gradient-to-br from-[#8A2BE2]/25 to-[#17132B] border-[#D946EF] shadow-[0_0_20px_rgba(138,43,226,0.2)]'
                            : 'bg-[#17132B] hover:bg-[#1E1938] border-white/[0.07]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-semibold text-[#F8F9FF]">{vibe.label}</p>
                          <span
                            className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                              active
                                ? 'bg-gradient-to-br from-[#8A2BE2] to-[#D946EF] text-white'
                                : 'border border-white/20 text-transparent'
                            }`}
                          >
                            <Check className="w-3 h-3 stroke-[3]" />
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[#A9A5C7] leading-relaxed">
                          {vibe.subtitle}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-4 border-t border-white/[0.08] flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-[#F8F9FF]">
                    Continuous Autoplay Queue
                  </p>
                  <p className="text-xs text-[#A9A5C7] mt-0.5">
                    Automatically queue tracks from your favorite artists and genres when a session ends.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-label="Enable Continuous Autoplay Queue"
                  aria-checked={autoplayChoice}
                  onClick={() => setAutoplayChoice((v) => !v)}
                  className={`w-12 h-7 rounded-full transition-colors p-1 shrink-0 flex items-center ${
                    autoplayChoice
                      ? 'bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] justify-end'
                      : 'bg-white/12 justify-start'
                  }`}
                >
                  <span className="w-5 h-5 rounded-full bg-white shadow-sm" />
                </button>
              </div>
            </>
          )}
        </div>

        {/* Sticky Footer */}
        <div className="px-5 sm:px-7 py-4 border-t border-white/[0.08] bg-[#080713]/90 flex items-center justify-between gap-3 shrink-0">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              className="min-h-[44px] px-4 py-2 rounded-full bg-[#17132B] hover:bg-white/10 border border-white/10 text-xs sm:text-sm font-medium text-[#F8F9FF] inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
          ) : (
            <span className="text-xs text-[#A9A5C7]">
              {selectedGenres.length > 0
                ? `${selectedGenres.length} ${
                    selectedGenres.length === 1 ? 'genre' : 'genres'
                  } chosen`
                : 'Select one or more genres'}
            </span>
          )}

          {step < 3 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
              className="min-h-[44px] px-6 py-2 rounded-full bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 hover:opacity-95 transition-opacity whitespace-nowrap shadow-[0_8px_24px_rgba(138,43,226,0.35)]"
            >
              <span>Continue</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSaveAndFinish}
              className="min-h-[44px] px-6 py-2 rounded-full bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 hover:opacity-95 transition-opacity whitespace-nowrap shadow-[0_8px_24px_rgba(217,70,239,0.35)]"
            >
              <Check className="w-4 h-4" />
              <span>Enter {BRAND_NAME}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
