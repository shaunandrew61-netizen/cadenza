import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  Check,
  Heart,
  LayoutGrid,
  List,
  Loader2,
  Play,
  Plus,
  Search,
  Shuffle,
  SlidersHorizontal,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import {
  ActiveView,
  ArtistCatalogItem,
  PreferredArtistItem,
  UnifiedTrack,
} from '../types/music';
import { CURATED_ONBOARDING_ARTISTS } from '../constants/assets';
import { usePlayer } from '../context/PlayerContext';
import {
  fetchArtistsMetadata,
  getCachedArtistPortrait,
  searchCatalogArtists,
} from '../services/youtubeApi';
import { extractCleanArtistNames } from '../utils/tasteProfile';
import { ArtistAvatar } from './ArtistAvatar';
import { TrackCard, TrackCardGridSkeleton } from './TrackCard';

interface ArtistsViewProps {
  likedTracksCount: number;
  recentlyPlayed: UnifiedTrack[];
  likedTracks: UnifiedTrack[];
  onNavigate: (view: ActiveView) => void;
  onOpenArtist: (artistName: string, imageUrl?: string) => void;
  onPlayArtistMix: (artistName: string) => void;
}

export const ArtistsView: React.FC<ArtistsViewProps> = ({
  likedTracksCount,
  recentlyPlayed,
  likedTracks,
  onNavigate,
  onOpenArtist,
  onPlayArtistMix,
}) => {
  const {
    tastePreferences,
    togglePreferredArtist,
    isArtistPreferred,
    setTasteOnboardingOpen,
    pushToast,
  } = usePlayer();

  const [layoutMode, setLayoutMode] = useState<'list' | 'grid'>('grid');
  const [sortMode, setSortMode] = useState<'recent' | 'alpha'>('recent');
  const [filterText, setFilterText] = useState<string>('');
  const [directoryCatalogResults, setDirectoryCatalogResults] = useState<ArtistCatalogItem[]>([]);
  const [isSearchingDirectory, setIsSearchingDirectory] = useState<boolean>(false);
  const [addModalOpen, setAddModalOpen] = useState<boolean>(false);
  const [addSearchQuery, setAddSearchQuery] = useState<string>('');
  const [addSearchResults, setAddSearchResults] = useState<ArtistCatalogItem[]>([]);
  const [isSearchingAdd, setIsSearchingAdd] = useState<boolean>(false);

  // Batch warm portraits for preferred artists
  useEffect(() => {
    const names = tastePreferences.preferredArtists.map((a) => a.name);
    if (names.length > 0) {
      fetchArtistsMetadata(names).catch(() => {});
    }
  }, [tastePreferences.preferredArtists]);

  // Live catalog search right from the Artist Directory search bar
  useEffect(() => {
    const trimmed = filterText.trim();
    if (trimmed.length < 2) {
      setDirectoryCatalogResults([]);
      setIsSearchingDirectory(false);
      return;
    }

    let cancelled = false;
    setIsSearchingDirectory(true);
    const timer = window.setTimeout(() => {
      searchCatalogArtists(trimmed, 12)
        .then((res) => {
          if (!cancelled) setDirectoryCatalogResults(res);
        })
        .finally(() => {
          if (!cancelled) setIsSearchingDirectory(false);
        });
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [filterText]);

  // Live search inside Add Artist modal
  useEffect(() => {
    if (!addModalOpen) return;
    const trimmed = addSearchQuery.trim();
    if (trimmed.length < 2) {
      setAddSearchResults([]);
      setIsSearchingAdd(false);
      return;
    }

    let cancelled = false;
    setIsSearchingAdd(true);
    const timer = window.setTimeout(() => {
      searchCatalogArtists(trimmed, 12)
        .then((res) => {
          if (!cancelled) setAddSearchResults(res);
        })
        .finally(() => {
          if (!cancelled) setIsSearchingAdd(false);
        });
    }, 280);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [addModalOpen, addSearchQuery]);

  const sortedPreferredArtists = useMemo(() => {
    const filtered = tastePreferences.preferredArtists.filter((item) =>
      filterText.trim()
        ? item.name.toLowerCase().includes(filterText.trim().toLowerCase()) ||
          (item.genreTag || '').toLowerCase().includes(filterText.trim().toLowerCase())
        : true
    );
    if (sortMode === 'alpha') {
      return [...filtered].sort((a, b) => a.name.localeCompare(b.name));
    }
    return [...filtered].sort((a, b) => b.addedAt - a.addedAt);
  }, [tastePreferences.preferredArtists, filterText, sortMode]);

  const discoveredArtists = useMemo(() => {
    const preferredSet = new Set(
      tastePreferences.preferredArtists.map((a) => a.name.trim().toLowerCase())
    );
    const seen = new Set<string>();
    const out: Array<{ name: string; imageUrl?: string; genreTag?: string }> = [];

    for (const track of [...likedTracks, ...recentlyPlayed]) {
      for (const cleanName of extractCleanArtistNames(track.artist)) {
        const key = cleanName.toLowerCase();
        if (!preferredSet.has(key) && !seen.has(key)) {
          seen.add(key);
          const seed = CURATED_ONBOARDING_ARTISTS.find(
            (c) => c.name.toLowerCase() === key
          );
          out.push({
            name: cleanName,
            imageUrl: getCachedArtistPortrait(cleanName),
            genreTag: seed?.genreLabel,
          });
          if (out.length >= 10) break;
        }
      }
      if (out.length >= 10) break;
    }

    if (out.length < 12) {
      for (const seed of CURATED_ONBOARDING_ARTISTS) {
        const key = seed.name.toLowerCase();
        if (!preferredSet.has(key) && !seen.has(key)) {
          seen.add(key);
          out.push({
            name: seed.name,
            imageUrl: getCachedArtistPortrait(seed.name),
            genreTag: seed.genreLabel,
          });
          if (out.length >= 12) break;
        }
      }
    }

    if (filterText.trim()) {
      const q = filterText.trim().toLowerCase();
      return out.filter(
        (a) =>
          a.name.toLowerCase().includes(q) ||
          (a.genreTag || '').toLowerCase().includes(q)
      );
    }

    return out;
  }, [tastePreferences.preferredArtists, likedTracks, recentlyPlayed, filterText]);

  useEffect(() => {
    if (discoveredArtists.length > 0) {
      fetchArtistsMetadata(discoveredArtists.map((d) => d.name)).catch(() => {});
    }
  }, [discoveredArtists]);

  const handleToggleFollow = (artist: {
    name: string;
    imageUrl?: string;
    genreTag?: string;
  }) => {
    const added = togglePreferredArtist(artist);
    pushToast(
      added ? `Added ${artist.name}` : `Removed ${artist.name}`,
      added
        ? 'Recommendations and Autoplay will prioritize this artist.'
        : 'Removed from your preferred artists.'
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F8F9FF] tracking-tight">
            Artists
          </h1>
          <p className="text-sm text-[#A9A5C7] mt-1">
            Searchable artist directory shaping your mixes, recommendations, and Autoplay.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTasteOnboardingOpen(true)}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#17132B] hover:bg-[#1A0B2E] border border-white/[0.08] text-xs font-medium text-[#F8F9FF] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#D946EF]" />
            <span>Tune Taste</span>
          </button>

          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            aria-label="Add preferred artist"
            className="min-h-[40px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 hover:opacity-95 transition-opacity whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Add Artist</span>
          </button>
        </div>
      </div>

      {/* Directory Search & Section Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Library sections" className="flex items-center gap-2">
          <button
            type="button"
            role="tab"
            aria-selected={false}
            onClick={() => onNavigate('playlists')}
            className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#100D20] hover:bg-[#17132B] border border-white/[0.08] text-xs font-semibold text-[#A9A5C7] hover:text-white transition-colors whitespace-nowrap"
          >
            Playlists
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={true}
            className="min-h-[38px] px-4 py-1.5 rounded-xl bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white text-xs font-semibold shadow-sm transition-colors whitespace-nowrap"
          >
            Artists
          </button>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-3.5 h-3.5 text-[#A9A5C7] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Search any artist or genre..."
            className="w-full h-9 rounded-xl bg-[#100D20] border border-white/[0.08] pl-9 pr-8 text-xs text-[#F8F9FF] placeholder-[#A9A5C7]/60 focus:outline-none focus:border-[#D946EF]"
          />
          {filterText && (
            <button
              type="button"
              onClick={() => setFilterText('')}
              aria-label="Clear artist search"
              className="w-7 h-7 rounded-full flex items-center justify-center text-[#A9A5C7] hover:text-white absolute right-1 top-1/2 -translate-y-1/2"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Live Catalog Artist Matches when searching */}
      {filterText.trim().length >= 2 && (
        <section className="space-y-3">
          <h2 className="text-sm font-bold text-[#F8F9FF] uppercase tracking-wider">
            Catalog Matches for "{filterText.trim()}"
          </h2>
          {isSearchingDirectory ? (
            <div className="py-6 flex items-center gap-2 text-xs text-[#A9A5C7]">
              <Loader2 className="w-4 h-4 animate-spin text-[#D946EF]" />
              <span>Searching Velo Tune artist catalog...</span>
            </div>
          ) : directoryCatalogResults.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
              {directoryCatalogResults.map((artist) => {
                const preferred = isArtistPreferred(artist.name);
                return (
                  <div
                    key={`cat_artist_${artist.name}`}
                    onClick={() => onOpenArtist(artist.name, artist.imageUrl)}
                    className="group rounded-2xl bg-[#17132B] hover:bg-[#1A0B2E] border border-white/[0.07] hover:border-[#D946EF]/45 p-3.5 flex flex-col items-center text-center cursor-pointer transition-all"
                  >
                    <ArtistAvatar
                      name={artist.name}
                      src={artist.imageUrl}
                      className="w-20 h-20 rounded-full"
                    />
                    <p className="mt-2.5 text-xs sm:text-sm font-semibold text-[#F8F9FF] truncate w-full">
                      {artist.name}
                    </p>
                    <p className="text-[11px] text-[#A9A5C7] truncate w-full">
                      {artist.genreTag || 'Artist'}
                    </p>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggleFollow(artist);
                      }}
                      className={`mt-2 min-h-[30px] px-3 rounded-lg text-[11px] font-semibold transition-colors ${
                        preferred
                          ? 'bg-[#8A2BE2]/25 text-[#D946EF]'
                          : 'bg-white/[0.08] text-white hover:bg-white/15'
                      }`}
                    >
                      {preferred ? 'Following' : 'Follow'}
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-[#A9A5C7]">No additional catalog artists matched.</p>
          )}
        </section>
      )}

      {/* Sort & Layout Mode Toolbar */}
      <div className="flex items-center justify-between gap-3 pt-1">
        <button
          type="button"
          onClick={() => setSortMode((m) => (m === 'recent' ? 'alpha' : 'recent'))}
          className="min-h-[36px] inline-flex items-center gap-2 text-xs font-medium text-[#A9A5C7] hover:text-white transition-colors whitespace-nowrap"
        >
          <ArrowUpDown className="w-3.5 h-3.5 text-[#D946EF]" />
          <span>{sortMode === 'recent' ? 'Recently Added' : 'Alphabetical'}</span>
        </button>

        <button
          type="button"
          onClick={() => setLayoutMode((m) => (m === 'list' ? 'grid' : 'list'))}
          aria-label={layoutMode === 'list' ? 'Switch to grid view' : 'Switch to list view'}
          className="w-9 h-9 rounded-xl bg-[#17132B] hover:bg-[#1A0B2E] border border-white/[0.07] flex items-center justify-center text-[#A9A5C7] hover:text-white transition-colors"
        >
          {layoutMode === 'list' ? (
            <LayoutGrid className="w-4 h-4" />
          ) : (
            <List className="w-4 h-4" />
          )}
        </button>
      </div>

      {/* Preferred Artists Collection */}
      {sortedPreferredArtists.length === 0 ? (
        <div className="rounded-3xl bg-[#17132B] border border-white/[0.07] p-8 sm:p-10 text-center space-y-3">
          <p className="text-base font-semibold text-[#F8F9FF]">
            {tastePreferences.preferredArtists.length > 0
              ? 'No preferred artists matched your search'
              : 'Pick your preferred artists'}
          </p>
          <p className="text-xs sm:text-sm text-[#A9A5C7] max-w-md mx-auto leading-relaxed">
            Personalize your sonic taste or follow artists below so Velo Tune builds mixes and Autoplay around what you love.
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => setTasteOnboardingOpen(true)}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 hover:opacity-95 transition-opacity whitespace-nowrap"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>Personalize Taste</span>
            </button>
            <button
              type="button"
              onClick={() => setAddModalOpen(true)}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-white/[0.08] hover:bg-white/14 text-[#F8F9FF] text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Search Artists</span>
            </button>
          </div>
        </div>
      ) : layoutMode === 'list' ? (
        <div className="divide-y divide-white/[0.05]">
          {sortedPreferredArtists.map((artist: PreferredArtistItem) => (
            <div
              key={artist.name}
              onClick={() => onOpenArtist(artist.name, artist.imageUrl)}
              className="group min-h-[72px] py-2.5 px-2 -mx-2 rounded-2xl hover:bg-white/[0.04] flex items-center justify-between gap-3.5 cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-4 min-w-0 flex-1">
                <ArtistAvatar
                  name={artist.name}
                  src={artist.imageUrl}
                  className="w-14 h-14 rounded-full"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm sm:text-base font-semibold text-[#F8F9FF] truncate">
                    {artist.name}
                  </p>
                  <p className="text-xs text-[#A9A5C7] truncate mt-0.5">
                    Artist{artist.genreTag ? ` · ${artist.genreTag}` : ''}
                  </p>
                </div>
              </div>

              <div
                className="flex items-center gap-1.5 shrink-0"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => onPlayArtistMix(artist.name)}
                  aria-label={`Play ${artist.name} mix`}
                  className="w-10 h-10 rounded-full bg-white/[0.06] hover:bg-gradient-to-br hover:from-[#8A2BE2] hover:to-[#D946EF] text-[#F8F9FF] flex items-center justify-center transition-colors"
                >
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleFollow(artist)}
                  aria-label={`Remove ${artist.name} from preferred artists`}
                  title="Following artist — tap to remove"
                  className="w-10 h-10 rounded-full text-[#D946EF] hover:bg-rose-500/10 flex items-center justify-center transition-colors"
                >
                  <UserCheck className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}

          <div
            onClick={() => onNavigate('liked')}
            className="group min-h-[72px] py-2.5 px-2 -mx-2 rounded-2xl hover:bg-white/[0.04] flex items-center justify-between gap-3.5 cursor-pointer transition-colors"
          >
            <div className="flex items-center gap-4 min-w-0 flex-1">
              <div className="w-14 h-14 rounded-full bg-gradient-to-br from-[#8A2BE2] to-[#D946EF] flex items-center justify-center shrink-0">
                <Heart className="w-6 h-6 text-white fill-current" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm sm:text-base font-semibold text-[#F8F9FF] truncate">
                  Favorites
                </p>
                <p className="text-xs text-[#A9A5C7] truncate mt-0.5 font-mono tabular-nums">
                  Liked Songs · {likedTracksCount} {likedTracksCount === 1 ? 'song' : 'songs'}
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {sortedPreferredArtists.map((artist) => (
            <div
              key={artist.name}
              onClick={() => onOpenArtist(artist.name, artist.imageUrl)}
              className="group rounded-2xl bg-[#17132B] hover:bg-[#1A0B2E] border border-white/[0.07] hover:border-[#8A2BE2]/50 p-4 flex flex-col items-center text-center cursor-pointer transition-all"
            >
              <div className="relative">
                <ArtistAvatar
                  name={artist.name}
                  src={artist.imageUrl}
                  className="w-24 h-24 sm:w-28 sm:h-28 rounded-full"
                />
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onPlayArtistMix(artist.name);
                  }}
                  aria-label={`Play ${artist.name}`}
                  className="absolute right-0 bottom-0 w-10 h-10 rounded-full bg-gradient-to-br from-[#8A2BE2] to-[#D946EF] text-white flex items-center justify-center shadow-lg opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                </button>
              </div>
              <h3 className="mt-3.5 text-sm font-semibold text-[#F8F9FF] truncate w-full">
                {artist.name}
              </h3>
              <p className="mt-0.5 text-xs text-[#A9A5C7] truncate w-full">
                {artist.genreTag || 'Artist'}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Discover Artists Directory */}
      {discoveredArtists.length > 0 && (
        <section className="pt-6 border-t border-white/[0.06] space-y-4">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[#F8F9FF] tracking-tight">
              Discover Artists
            </h2>
            <p className="text-xs text-[#A9A5C7] mt-0.5">
              Tap any artist to view popular tracks and related musicians, or tap Follow
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {discoveredArtists.slice(0, 12).map((item) => (
              <div
                key={item.name}
                onClick={() => onOpenArtist(item.name, item.imageUrl)}
                className="rounded-2xl bg-[#17132B] hover:bg-[#1A0B2E] border border-white/[0.07] hover:border-[#8A2BE2]/45 p-3.5 flex items-center gap-3 cursor-pointer transition-all"
              >
                <ArtistAvatar
                  name={item.name}
                  src={item.imageUrl}
                  className="w-12 h-12 rounded-full"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs sm:text-sm font-semibold text-[#F8F9FF] truncate">
                    {item.name}
                  </p>
                  {item.genreTag && (
                    <p className="text-[11px] text-[#A9A5C7] truncate">{item.genreTag}</p>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleToggleFollow({
                        name: item.name,
                        imageUrl: item.imageUrl,
                        genreTag: item.genreTag,
                      });
                    }}
                    className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[#D946EF] hover:underline whitespace-nowrap"
                  >
                    <UserPlus className="w-3 h-3" />
                    <span>Follow</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Add Artist Search Modal */}
      {addModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Add preferred artists"
          className="fixed inset-0 z-[105] bg-[#080713]/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="w-full sm:max-w-lg max-h-[85vh] rounded-t-3xl sm:rounded-3xl bg-[#100D20] border border-[#8A2BE2]/30 shadow-2xl flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-white/[0.06] flex items-center justify-between gap-3">
              <h3 className="font-display text-base font-bold text-[#F8F9FF]">
                Add Preferred Artists
              </h3>
              <button
                type="button"
                onClick={() => {
                  setAddModalOpen(false);
                  setAddSearchQuery('');
                }}
                aria-label="Close modal"
                className="w-9 h-9 rounded-full flex items-center justify-center text-[#A9A5C7] hover:text-white hover:bg-white/[0.08]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 border-b border-white/[0.06]">
              <div className="relative">
                <Search className="w-4 h-4 text-[#A9A5C7] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  autoFocus
                  value={addSearchQuery}
                  onChange={(e) => setAddSearchQuery(e.target.value)}
                  placeholder="Search artist name..."
                  className="w-full h-11 rounded-xl bg-[#080713] border border-white/10 pl-10 pr-9 text-sm text-[#F8F9FF] placeholder-[#A9A5C7]/60 focus:outline-none focus:border-[#D946EF]"
                />
                {addSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setAddSearchQuery('')}
                    aria-label="Clear search"
                    className="w-8 h-8 rounded-full flex items-center justify-center text-[#A9A5C7] hover:text-white absolute right-1.5 top-1/2 -translate-y-1/2"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 divide-y divide-white/[0.05]">
              {isSearchingAdd ? (
                <div className="py-12 flex items-center justify-center gap-2 text-xs text-[#A9A5C7]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#D946EF]" />
                  <span>Searching artists...</span>
                </div>
              ) : (
                (addSearchQuery.trim().length >= 2
                  ? addSearchResults
                  : CURATED_ONBOARDING_ARTISTS.map((c) => ({
                      name: c.name,
                      imageUrl: getCachedArtistPortrait(c.name) || '',
                      genreTag: c.genreLabel,
                    }))
                ).map((item) => {
                  const preferred = isArtistPreferred(item.name);
                  return (
                    <div
                      key={item.name}
                      className="py-2.5 px-2 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3.5 min-w-0 flex-1">
                        <ArtistAvatar
                          name={item.name}
                          src={item.imageUrl}
                          className="w-12 h-12 rounded-full"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-[#F8F9FF] truncate">
                            {item.name}
                          </p>
                          <p className="text-xs text-[#A9A5C7] truncate">
                            Artist{item.genreTag ? ` · ${item.genreTag}` : ''}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleToggleFollow(item)}
                        className={`min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                          preferred
                            ? 'bg-[#8A2BE2]/25 text-[#D946EF] border border-[#D946EF]/40'
                            : 'bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white hover:opacity-95'
                        }`}
                      >
                        {preferred ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Following</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-3.5 h-3.5" />
                            <span>Follow</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface ArtistDetailViewProps {
  artistName: string;
  artistImageUrl?: string;
  tracks: UnifiedTrack[];
  isLoading: boolean;
  isTrackLiked: (track: UnifiedTrack) => boolean;
  isTrackDownloaded: (track: UnifiedTrack) => boolean;
  onBack: () => void;
  onOpenArtist: (artistName: string, imageUrl?: string) => void;
  onToggleLike: (track: UnifiedTrack) => void;
  onAddToPlaylist: (track: UnifiedTrack) => void;
  onDownloadTrack: (track: UnifiedTrack) => void;
}

export const ArtistDetailView: React.FC<ArtistDetailViewProps> = ({
  artistName,
  artistImageUrl,
  tracks,
  isLoading,
  isTrackLiked,
  isTrackDownloaded,
  onBack,
  onOpenArtist,
  onToggleLike,
  onAddToPlaylist,
  onDownloadTrack,
}) => {
  const {
    playTrack,
    toggleShuffle,
    isShuffled,
    isArtistPreferred,
    togglePreferredArtist,
    tastePreferences,
    pushToast,
  } = usePlayer();

  const preferred = isArtistPreferred(artistName);

  const artistSeed = useMemo(
    () =>
      CURATED_ONBOARDING_ARTISTS.find(
        (c) => c.name.toLowerCase() === artistName.trim().toLowerCase()
      ),
    [artistName]
  );

  const preferredEntry = useMemo(
    () =>
      tastePreferences.preferredArtists.find(
        (a) => a.name.toLowerCase() === artistName.trim().toLowerCase()
      ),
    [tastePreferences.preferredArtists, artistName]
  );

  const genreLabel = preferredEntry?.genreTag || artistSeed?.genreLabel || 'Studio Artist';

  // Derive Related Artists from matching genres + track collaborators
  const relatedArtists = useMemo(() => {
    const currentLower = artistName.trim().toLowerCase();
    const seen = new Set<string>([currentLower]);
    const list: Array<{ name: string; genreTag: string; imageUrl?: string }> = [];

    for (const track of tracks) {
      for (const name of extractCleanArtistNames(track.artist)) {
        const lower = name.toLowerCase();
        if (!seen.has(lower) && list.length < 4) {
          seen.add(lower);
          const seedMatch = CURATED_ONBOARDING_ARTISTS.find(
            (c) => c.name.toLowerCase() === lower
          );
          list.push({
            name,
            genreTag: seedMatch?.genreLabel || 'Featured Collaborator',
            imageUrl: getCachedArtistPortrait(name),
          });
        }
      }
    }

    const matchingGenreIds = new Set(artistSeed?.genreIds || []);
    const candidates =
      matchingGenreIds.size > 0
        ? [
            ...CURATED_ONBOARDING_ARTISTS.filter((c) =>
              c.genreIds.some((gid) => matchingGenreIds.has(gid))
            ),
            ...CURATED_ONBOARDING_ARTISTS,
          ]
        : CURATED_ONBOARDING_ARTISTS;

    for (const seed of candidates) {
      const lower = seed.name.toLowerCase();
      if (!seen.has(lower)) {
        seen.add(lower);
        list.push({
          name: seed.name,
          genreTag: seed.genreLabel,
          imageUrl: getCachedArtistPortrait(seed.name),
        });
        if (list.length >= 8) break;
      }
    }

    return list;
  }, [artistName, tracks, artistSeed]);

  useEffect(() => {
    if (relatedArtists.length > 0) {
      fetchArtistsMetadata(relatedArtists.map((r) => r.name)).catch(() => {});
    }
  }, [relatedArtists]);

  const handleToggleFollow = () => {
    const added = togglePreferredArtist({
      name: artistName,
      imageUrl: artistImageUrl || getCachedArtistPortrait(artistName),
      genreTag: genreLabel,
    });
    pushToast(
      added ? `Following ${artistName}` : `Unfollowed ${artistName}`,
      added
        ? 'Added to your Favorite Artists and recommendation profile.'
        : 'Removed from your Favorite Artists.'
    );
  };

  return (
    <div className="space-y-8">
      <button
        type="button"
        onClick={onBack}
        className="min-h-[38px] inline-flex items-center gap-2 text-xs font-medium text-[#A9A5C7] hover:text-white transition-colors whitespace-nowrap"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Artists</span>
      </button>

      {/* Artist Studio Header */}
      <div className="rounded-3xl bg-gradient-to-br from-[#1A0B2E] via-[#17132B] to-[#100D20] border border-[#8A2BE2]/30 p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="flex items-center gap-5 min-w-0">
          <ArtistAvatar
            name={artistName}
            src={artistImageUrl}
            className="w-20 h-20 sm:w-28 sm:h-28 rounded-full border-2 border-[#D946EF]/40 shadow-[0_12px_30px_rgba(138,43,226,0.3)]"
          />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#D946EF]">
              {preferred ? `Following · ${genreLabel}` : genreLabel}
            </p>
            <h1 className="font-display mt-1 text-2xl sm:text-4xl font-bold text-[#F8F9FF] tracking-tight truncate">
              {artistName}
            </h1>
            <p className="mt-1.5 text-xs sm:text-sm text-[#A9A5C7]">
              {tracks.length > 0
                ? `${tracks.length} standout tracks ready to stream`
                : 'Curating top songs and studio sessions'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {tracks.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => playTrack(tracks[0], tracks)}
                className="min-h-[42px] px-5 py-2 rounded-xl bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 hover:opacity-95 transition-opacity whitespace-nowrap shadow-lg"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Play Mix</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const idx = Math.floor(Math.random() * tracks.length);
                  if (!isShuffled) toggleShuffle();
                  playTrack(tracks[idx], tracks);
                }}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-white/[0.08] hover:bg-white/14 text-[#F8F9FF] text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <Shuffle className="w-4 h-4 text-[#D946EF]" />
                <span>Shuffle</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={handleToggleFollow}
            className={`min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 border transition-colors whitespace-nowrap ${
              preferred
                ? 'bg-[#8A2BE2]/25 border-[#D946EF]/50 text-[#D946EF]'
                : 'bg-white/[0.06] hover:bg-white/12 border-white/15 text-[#F8F9FF]'
            }`}
          >
            {preferred ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            <span>{preferred ? 'Following' : 'Follow'}</span>
          </button>
        </div>
      </div>

      {/* Popular Tracks Grid */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-[#F8F9FF] tracking-tight">Popular Tracks</h2>
        {isLoading ? (
          <TrackCardGridSkeleton count={10} />
        ) : tracks.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {tracks.map((track) => (
              <TrackCard
                key={track.id}
                track={track}
                contextQueue={tracks}
                isLiked={isTrackLiked(track)}
                isDownloaded={isTrackDownloaded(track)}
                onToggleLike={onToggleLike}
                onAddToPlaylist={onAddToPlaylist}
                onDownloadTrack={onDownloadTrack}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-3xl bg-[#17132B] border border-white/[0.06] p-10 text-center">
            <p className="text-sm text-[#A9A5C7]">
              No playable songs found for {artistName} right now.
            </p>
          </div>
        )}
      </section>

      {/* Related Artists */}
      {relatedArtists.length > 0 && (
        <section className="space-y-4 pt-4 border-t border-white/[0.06]">
          <div>
            <h2 className="text-lg font-bold text-[#F8F9FF] tracking-tight">Related Artists</h2>
            <p className="text-xs text-[#A9A5C7] mt-0.5">
              Musicians with similar sonic textures and genre roots
            </p>
          </div>

          <div className="flex items-start gap-4 sm:gap-5 overflow-x-auto no-scrollbar pb-1">
            {relatedArtists.map((rel) => (
              <button
                key={`rel_${rel.name}`}
                type="button"
                onClick={() => onOpenArtist(rel.name, rel.imageUrl)}
                className="group w-24 sm:w-28 shrink-0 text-center flex flex-col items-center"
              >
                <ArtistAvatar
                  name={rel.name}
                  src={rel.imageUrl}
                  className="w-24 h-24 sm:w-28 sm:h-28 rounded-full group-hover:scale-[1.03] group-hover:border-[#D946EF]/60 transition-all"
                />
                <p className="mt-2.5 text-xs sm:text-sm font-semibold text-[#F8F9FF] truncate w-full">
                  {rel.name}
                </p>
                <p className="text-[11px] text-[#A9A5C7] truncate w-full">{rel.genreTag}</p>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
