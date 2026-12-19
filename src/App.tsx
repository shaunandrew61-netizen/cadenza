import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Home,
  Compass,
  Heart,
  ListMusic,
  Download,
  Search,
  Plus,
  X,
  LogOut,
  Play,
  Shuffle,
  CheckCircle2,
  AlertCircle,
  Cloud,
  ArrowLeft,
  Settings,
  Users,
  Edit3,
  Smartphone,
  History,
  Bell,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { PlayerProvider, usePlayer } from './context/PlayerContext';
import {
  ActiveView,
  ForYouFeedPayload,
  HomeCatalogFeeds,
  ListeningVibeId,
  PreferredArtistItem,
  UnifiedTrack,
  UserPlaylist,
} from './types/music';
import {
  HOME_CATEGORIES,
  HomeCategoryTab,
  MoodPreset,
  VISUAL_ASSETS,
  YOUTUBE_MUSIC_MOODS,
} from './constants/assets';
import {
  ActiveAccountSession,
  buildHandleFromName,
  createLocalProfile,
  deleteLocalProfileById,
  ensureAutoDeviceLogin,
  loadLocalProfiles,
  LocalListenerProfile,
  logout,
  pickAvatarColor,
  setActiveLocalProfileId,
  subscribeAuthState,
  updateLocalProfileDetails,
} from './services/auth';
import { verifyFirestoreConnection } from './services/firebase';
import {
  addTrackToCloudPlaylist,
  CloudUserProfileDoc,
  createCloudPlaylist,
  deleteCloudPlaylist,
  ensureCloudAccountDoc,
  fetchCloudPlaylistTracks,
  removeCloudLikedTrack,
  removeTrackFromCloudPlaylist,
  saveCloudLikedTrack,
  subscribeCloudLibrary,
  syncTastePreferencesToCloud,
  updateCloudAccountProfile,
  updateCloudPlaylistMeta,
} from './services/cloudLibrary';
import {
  buildMp3DownloadUrl,
  downloadTrackAsMp3Blob,
  fetchHomeCatalogFeeds,
  fetchPersonalizedForYouFeed,
  fetchPublicTrendingMusic,
  fetchTrackLyrics,
  searchYouTubeMusic,
} from './services/youtubeApi';
import {
  buildMp3FileName,
  clearAllLocalTracks,
  deleteLocalTrack,
  exportLocalTrackToDisk,
  findLocalTrackByVideoIdOrSig,
  importLocalAudioFiles,
  listLocalTracks,
  saveBlobToDeviceDownloads,
  saveDownloadedMp3ToVault,
  updateLocalTrackMetadata,
} from './services/localVault';
import {
  clearAllLocalLibrary,
  clearSavedDownloadedTracks,
  deleteSavedLocalPlaylist,
  getSavedDownloadedTracks,
  getSavedLocalLikedTracks,
  getSavedLocalPlaylists,
  migrateGuestLibraryToProfile,
  purgeScopedUserLibrary,
  removeDownloadedTrack,
  removeLocalLikedTrack,
  saveLocalLikedTrack,
  saveLocalPlaylist,
} from './services/localLibrary';
import { cleanYouTubeMusicMetadata, getTrackSignature } from './utils/formatters';
import {
  buildListenerTasteProfile,
  clearSessionTastePreferences,
  loadTastePreferences,
} from './utils/tasteProfile';
import { BrandLogo } from './components/BrandLogo';
import { AuthModal, AuthModalTab } from './components/AuthModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomeView, ExploreView } from './components/HomeAndExploreViews';
import {
  LikedMusicView,
  HistoryView,
  PlaylistsGridView,
  PlaylistDetailView,
} from './components/LibraryViews';
import { DownloadsVaultView } from './components/DownloadsVaultView';
import { SettingsView } from './components/SettingsView';
import { TrackCard, TrackCardGridSkeleton } from './components/TrackCard';
import { PlayerBar } from './components/PlayerBar';
import { ExpandedPlayerSheet } from './components/ExpandedPlayerSheet';
import { QueueDrawer } from './components/QueueDrawer';
import { NowPlayingPanel } from './components/NowPlayingPanel';
import {
  PlaylistFormModal,
  AddToPlaylistPickerModal,
} from './components/PlaylistModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import { ArtworkImage } from './components/ArtworkImage';
import { ArtistsView, ArtistDetailView } from './components/ArtistsView';
import { TasteOnboardingModal } from './components/TasteOnboardingModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { PWAUpdateBanner } from './components/PWAUpdateBanner';
import { consumeUpgradedFromVersion, setAppUpdatePlaybackActive } from './utils/appUpdate';
import { APP_VERSION } from './utils/appUpdatePolicy';
import { BRAND_NAME } from './constants/brand';

type ConfirmActionState =
  | { type: 'delete-playlist'; playlist: UserPlaylist }
  | { type: 'remove-playlist-item'; track: UnifiedTrack; playlist: UserPlaylist }
  | { type: 'unlike-track'; track: UnifiedTrack }
  | { type: 'remove-download'; track: UnifiedTrack }
  | { type: 'clear-history' }
  | { type: 'reset-local-library' }
  | { type: 'clear-local-downloads' }
  | null;

function sanitizeToastDescription(raw?: string): string | undefined {
  if (!raw) return undefined;
  const withoutUrls = raw.replace(/https?:\/\/\S+/g, '').replace(/\s{2,}/g, ' ').trim();
  return withoutUrls.length > 110 ? `${withoutUrls.slice(0, 107)}...` : withoutUrls;
}

function normalizeStoredTrack(track: UnifiedTrack): UnifiedTrack {
  if (track.source !== 'youtube') return track;
  const cleaned = cleanYouTubeMusicMetadata(track.title, track.artist);
  return {
    ...track,
    title: cleaned.title || track.title,
    artist: cleaned.artist || track.artist,
    albumOrChannel: '',
  };
}

function VeloTuneWorkspace() {
  const {
    currentTrack,
    isPlaying,
    queueDrawerOpen,
    setQueueDrawerOpen,
    playTrack,
    toggleShuffle,
    isShuffled,
    recentlyPlayed,
    removeFromRecentlyPlayed,
    clearRecentlyPlayed,
    syncAccountScope,
    clearQueue,
    tastePreferences,
    tasteMutationVersion,
    replaceTastePreferences,
    tasteOnboardingOpen,
    setTasteOnboardingOpen,
    toasts,
    pushToast,
    dismissToast,
  } = usePlayer();

  useEffect(() => {
    setAppUpdatePlaybackActive(isPlaying);
  }, [isPlaying]);

  useEffect(() => {
    const upgradedFrom = consumeUpgradedFromVersion();
    if (upgradedFrom) {
      pushToast(
        `Updated to ${BRAND_NAME} v${APP_VERSION}`,
        upgradedFrom === 'legacy'
          ? 'Legacy app caches migrated safely.'
          : `Upgraded from v${upgradedFrom.replace(/^v/i, '')}.`
      );
    }
  }, [pushToast]);

  const mainScrollRef = useRef<HTMLElement | null>(null);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);
  const notificationsRef = useRef<HTMLDivElement | null>(null);
  const mobileSearchInputRef = useRef<HTMLInputElement | null>(null);
  const homeCategoryCacheRef = useRef<Map<string, UnifiedTrack[]>>(new Map());
  const lastSyncedTasteVersionRef = useRef<number>(tasteMutationVersion);

  // Navigation & Search State (supports Android PWA launcher ?view= shortcuts)
  const [activeView, setActiveView] = useState<ActiveView>(() => {
    try {
      const param = new URLSearchParams(window.location.search).get('view');
      if (
        param === 'home' ||
        param === 'explore' ||
        param === 'search' ||
        param === 'liked' ||
        param === 'history' ||
        param === 'playlists' ||
        param === 'artists' ||
        param === 'downloads' ||
        param === 'settings'
      ) {
        return param;
      }
    } catch {
      // Ignore invalid URL context
    }
    return 'home';
  });
  const [previousView, setPreviousView] = useState<ActiveView>('home');
  const [searchInput, setSearchInput] = useState<string>('');
  const [submittedQuery, setSubmittedQuery] = useState<string>('');
  const [searchResults, setSearchResults] = useState<UnifiedTrack[]>([]);
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState<boolean>(false);

  // Standalone Account State (Auto-logged-in Device Account)
  const manualLoggedOutRef = useRef<boolean>(false);
  const initialDeviceLogin = useMemo(() => ensureAutoDeviceLogin(), []);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [cloudProfile, setCloudProfile] = useState<CloudUserProfileDoc | null>(null);
  const [localProfiles, setLocalProfiles] = useState<LocalListenerProfile[]>(() =>
    loadLocalProfiles()
  );
  const [activeLocalProfile, setActiveLocalProfile] = useState<LocalListenerProfile | null>(
    () => initialDeviceLogin.profile
  );
  const [accountMenuOpen, setAccountMenuOpen] = useState<boolean>(false);
  const [notificationsOpen, setNotificationsOpen] = useState<boolean>(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [authModalState, setAuthModalState] = useState<{ open: boolean; tab: AuthModalTab }>({
    open: false,
    tab: 'profiles',
  });

  const cloudTasteStateRef = useRef<{
    uid: string | null;
    hasInfo: boolean;
    hasArtists: boolean;
    onboardingCompleted: boolean;
    listeningVibe: ListeningVibeId;
    preferredGenres: string[];
    preferredArtists: PreferredArtistItem[];
  }>({
    uid: null,
    hasInfo: false,
    hasArtists: false,
    onboardingCompleted: false,
    listeningVibe: 'upbeat-hits',
    preferredGenres: [],
    preferredArtists: [],
  });

  // Catalog & Library State
  const [homeFeeds, setHomeFeeds] = useState<HomeCatalogFeeds>({
    featured: [],
    trending: [],
    newReleases: [],
    rnbAfro: [],
    chillElectronic: [],
  });
  const [isLoadingHomeFeeds, setIsLoadingHomeFeeds] = useState<boolean>(true);
  const [homeFeedsError, setHomeFeedsError] = useState<string | null>(null);
  const [forYouFeed, setForYouFeed] = useState<ForYouFeedPayload>({
    recommended: [],
    spotlightArtist: null,
    spotlightTracks: [],
  });
  const [isLoadingForYou, setIsLoadingForYou] = useState<boolean>(false);
  const [forYouError, setForYouError] = useState<string | null>(null);
  const [selectedHomeCategory, setSelectedHomeCategory] = useState<HomeCategoryTab>(
    HOME_CATEGORIES[0]
  );
  const [categoryTracks, setCategoryTracks] = useState<UnifiedTrack[]>([]);
  const [isLoadingCategory, setIsLoadingCategory] = useState<boolean>(false);

  const [cloudPlaylists, setCloudPlaylists] = useState<UserPlaylist[]>([]);
  const [savedPlaylists, setSavedPlaylists] = useState<UserPlaylist[]>([]);
  const [isLoadingPlaylists, setIsLoadingPlaylists] = useState<boolean>(false);

  const [selectedPlaylist, setSelectedPlaylist] = useState<UserPlaylist | null>(null);
  const [playlistTracks, setPlaylistTracks] = useState<UnifiedTrack[]>([]);
  const [isLoadingPlaylistDetail, setIsLoadingPlaylistDetail] = useState<boolean>(false);

  const [selectedArtist, setSelectedArtist] = useState<{
    name: string;
    imageUrl?: string;
  } | null>(null);
  const [artistDetailTracks, setArtistDetailTracks] = useState<UnifiedTrack[]>([]);
  const [isLoadingArtistDetail, setIsLoadingArtistDetail] = useState<boolean>(false);

  const [cloudLikedTracks, setCloudLikedTracks] = useState<UnifiedTrack[]>([]);
  const [savedLikedTracks, setSavedLikedTracks] = useState<UnifiedTrack[]>([]);
  const [isLoadingLiked, setIsLoadingLiked] = useState<boolean>(false);

  // Explore Session State
  const [selectedMood, setSelectedMood] = useState<MoodPreset | null>(YOUTUBE_MUSIC_MOODS[0]);
  const [moodTracks, setMoodTracks] = useState<UnifiedTrack[]>([]);
  const [isLoadingMood, setIsLoadingMood] = useState<boolean>(false);

  // Saved & Offline Downloads State
  const [savedDownloadedTracks, setSavedDownloadedTracks] = useState<UnifiedTrack[]>([]);
  const [localTracks, setLocalTracks] = useState<UnifiedTrack[]>([]);
  const [isImportingLocal, setIsImportingLocal] = useState<boolean>(false);
  const [downloadingTrackId, setDownloadingTrackId] = useState<string | null>(null);

  // Modals & Confirmation State
  const [playlistModalState, setPlaylistModalState] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    target?: UserPlaylist;
  }>({ open: false, mode: 'create' });
  const [isSavingPlaylist, setIsSavingPlaylist] = useState<boolean>(false);

  const [trackForPlaylistPicker, setTrackForPlaylistPicker] = useState<UnifiedTrack | null>(null);
  const [addingToPlaylistId, setAddingToPlaylistId] = useState<string | null>(null);

  const [confirmAction, setConfirmAction] = useState<ConfirmActionState>(null);
  const [isConfirmLoading, setIsConfirmLoading] = useState<boolean>(false);

  const accountSession = useMemo<ActiveAccountSession>(() => {
    if (firebaseUser) {
      const displayName =
        cloudProfile?.displayName ||
        firebaseUser.displayName ||
        firebaseUser.email?.split('@')[0] ||
        'Listener';
      return {
        mode: 'cloud',
        uid: firebaseUser.uid,
        displayName,
        handle:
          cloudProfile?.handle ||
          buildHandleFromName(displayName, `listener_${firebaseUser.uid.slice(0, 6).toLowerCase()}`),
        email: firebaseUser.email || undefined,
        avatarColor: cloudProfile?.avatarColor || pickAvatarColor(firebaseUser.uid),
      };
    }
    if (activeLocalProfile) {
      return {
        mode: 'local',
        uid: activeLocalProfile.id,
        displayName: activeLocalProfile.displayName,
        handle: activeLocalProfile.handle,
        avatarColor: activeLocalProfile.avatarColor,
      };
    }
    return {
      mode: 'guest',
      uid: 'guest',
      displayName: 'Guest',
      handle: 'guest',
      avatarColor: '#8A2BE2',
    };
  }, [firebaseUser, cloudProfile, activeLocalProfile]);

  const isConnected = accountSession.mode !== 'guest';
  const localProfileScopeId =
    accountSession.mode === 'local' ? accountSession.uid : 'guest';
  const activeAccountScopeKey =
    accountSession.mode === 'cloud'
      ? `cloud_${accountSession.uid}`
      : accountSession.mode === 'local'
        ? accountSession.uid
        : 'guest';

  useEffect(() => {
    syncAccountScope(activeAccountScopeKey);
  }, [activeAccountScopeKey, syncAccountScope]);

  const openAuthModal = useCallback((tab: AuthModalTab = 'profiles') => {
    setAccountMenuOpen(false);
    setNotificationsOpen(false);
    setAuthModalState({ open: true, tab });
  }, []);

  // Auto-focus mobile search bar when opened
  useEffect(() => {
    if (!mobileSearchOpen) return;
    const focusTimer = window.setTimeout(() => mobileSearchInputRef.current?.focus(), 20);
    return () => window.clearTimeout(focusTimer);
  }, [mobileSearchOpen]);

  // Close account & notifications dropdowns when clicking outside
  useEffect(() => {
    if (!accountMenuOpen && !notificationsOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
      if (notificationsRef.current && !notificationsRef.current.contains(e.target as Node)) {
        setNotificationsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [accountMenuOpen, notificationsOpen]);

  // Navigate cleanly and reset scroll position so headers never clip
  const handleNavigate = useCallback(
    (nextView: ActiveView) => {
      if (nextView !== activeView) {
        setPreviousView(activeView);
      }
      setActiveView(nextView);
      setMobileSearchOpen(false);
      if (nextView !== 'search') {
        setSearchInput('');
      }
      mainScrollRef.current?.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    },
    [activeView]
  );

  // Merge playlists based on active mode (Cloud Account vs Device Profile / Guest)
  const allPlaylists = useMemo(() => {
    if (accountSession.mode === 'cloud') {
      return cloudPlaylists;
    }
    return savedPlaylists;
  }, [accountSession.mode, cloudPlaylists, savedPlaylists]);

  // Filter Continue Listening so deleted local downloads never leave broken entries
  const continueListeningTracks = useMemo(() => {
    const validLocalKeys = new Set(
      localTracks.map((t) => t.localBlobKey).filter(Boolean) as string[]
    );
    return recentlyPlayed.filter(
      (t) => t.source !== 'local' || (t.localBlobKey && validLocalKeys.has(t.localBlobKey))
    );
  }, [recentlyPlayed, localTracks]);

  const suggestedCatalogTracks = useMemo(
    () => [...homeFeeds.featured, ...homeFeeds.trending, ...homeFeeds.newReleases],
    [homeFeeds]
  );

  // Active Liked Songs deduplicated by ID and track signature
  const allLikedTracks = useMemo(() => {
    const sourceList =
      accountSession.mode === 'cloud' ? cloudLikedTracks : savedLikedTracks;
    const seenIds = new Set<string>();
    const seenSigs = new Set<string>();
    const merged: UnifiedTrack[] = [];

    for (const rawItem of sourceList) {
      const item = normalizeStoredTrack(rawItem);
      const idKey = item.youtubeVideoId || item.localBlobKey || item.id;
      const sigKey = getTrackSignature(item.title, item.artist);
      if (!seenIds.has(idKey) && !seenSigs.has(sigKey)) {
        seenIds.add(idKey);
        seenSigs.add(sigKey);
        merged.push(item);
      }
    }
    return merged;
  }, [accountSession.mode, cloudLikedTracks, savedLikedTracks]);

  const { likedIdSet, likedSigSet } = useMemo(() => {
    const ids = new Set<string>();
    const sigs = new Set<string>();
    for (const t of allLikedTracks) {
      if (t.youtubeVideoId) ids.add(t.youtubeVideoId);
      if (t.localBlobKey) ids.add(t.localBlobKey);
      ids.add(t.id);
      sigs.add(getTrackSignature(t.title, t.artist));
    }
    return { likedIdSet: ids, likedSigSet: sigs };
  }, [allLikedTracks]);

  const isTrackLiked = useCallback(
    (track: UnifiedTrack | null | undefined): boolean => {
      if (!track) return false;
      if (track.youtubeVideoId && likedIdSet.has(track.youtubeVideoId)) return true;
      if (track.localBlobKey && likedIdSet.has(track.localBlobKey)) return true;
      if (likedIdSet.has(track.id)) return true;
      return likedSigSet.has(getTrackSignature(track.title, track.artist));
    },
    [likedIdSet, likedSigSet]
  );

  // Merge Real Offline MP3 Vault Tracks + any legacy uncached entries cleanly
  const allDownloadedTracks = useMemo(() => {
    const seenIds = new Set<string>();
    const seenSigs = new Set<string>();
    const merged: UnifiedTrack[] = [];

    for (const rawItem of [...localTracks, ...savedDownloadedTracks]) {
      const item = normalizeStoredTrack(rawItem);
      const idKey = item.youtubeVideoId || item.localBlobKey || item.id;
      const sigKey = getTrackSignature(item.title, item.artist);
      if (!seenIds.has(idKey) && !seenSigs.has(sigKey)) {
        seenIds.add(idKey);
        seenSigs.add(sigKey);
        merged.push(item);
      }
    }
    return merged;
  }, [savedDownloadedTracks, localTracks]);

  const { downloadedIdSet, downloadedSigSet } = useMemo(() => {
    const ids = new Set<string>();
    const sigs = new Set<string>();
    for (const t of localTracks) {
      if (t.youtubeVideoId) ids.add(t.youtubeVideoId);
      if (t.localBlobKey) ids.add(t.localBlobKey);
      ids.add(t.id);
      sigs.add(getTrackSignature(t.title, t.artist));
    }
    return { downloadedIdSet: ids, downloadedSigSet: sigs };
  }, [localTracks]);

  const isTrackDownloaded = useCallback(
    (track: UnifiedTrack | null | undefined): boolean => {
      if (!track) return false;
      if (track.source === 'local' && Boolean(track.localBlobKey)) return true;
      if (track.youtubeVideoId && downloadedIdSet.has(track.youtubeVideoId)) return true;
      if (downloadedIdSet.has(track.id)) return true;
      return downloadedSigSet.has(getTrackSignature(track.title, track.artist));
    },
    [downloadedIdSet, downloadedSigSet]
  );

  // Adaptive Listener Taste Profile
  const tasteProfile = useMemo(
    () =>
      buildListenerTasteProfile(
        continueListeningTracks,
        allLikedTracks,
        allPlaylists,
        tastePreferences
      ),
    [continueListeningTracks, allLikedTracks, allPlaylists, tastePreferences]
  );

  const recentExcludeIdsRef = useRef<string[]>([]);
  useEffect(() => {
    recentExcludeIdsRef.current = continueListeningTracks
      .map((t) => t.youtubeVideoId)
      .filter(Boolean) as string[];
  }, [continueListeningTracks]);

  const handleApiError = useCallback(
    (err: unknown, fallbackMessage: string) => {
      const message = err instanceof Error ? err.message : fallbackMessage;
      pushToast(fallbackMessage, sanitizeToastDescription(message), 'error');
    },
    [pushToast]
  );

  // Load Offline Downloads + Profile/Guest Custom Library (strictly scoped to active account)
  const refreshLocalStores = useCallback(
    async (profileScope?: string | null, vaultScopeOverride?: string | null) => {
      const scope = profileScope !== undefined ? profileScope : localProfileScopeId;
      const vaultScope =
        vaultScopeOverride !== undefined ? vaultScopeOverride : activeAccountScopeKey;
      try {
        const [vaultItems, savedDownloads, localLikes, localPls] = await Promise.all([
          listLocalTracks(vaultScope),
          getSavedDownloadedTracks(vaultScope),
          getSavedLocalLikedTracks(scope),
          getSavedLocalPlaylists(scope),
        ]);
        setLocalTracks(vaultItems);
        setSavedDownloadedTracks(savedDownloads.map(normalizeStoredTrack));
        setSavedLikedTracks(localLikes.map(normalizeStoredTrack));
        setSavedPlaylists(
          localPls.map((pl) => ({
            ...pl,
            tracks: pl.tracks?.map(normalizeStoredTrack),
          }))
        );
      } catch (err) {
        console.error('Failed reading local library stores:', err);
      }
    },
    [localProfileScopeId, activeAccountScopeKey]
  );

  useEffect(() => {
    let active = true;
    const initStores = async () => {
      try {
        if (initialDeviceLogin.createdDefault) {
          await migrateGuestLibraryToProfile(initialDeviceLogin.profile.id);
        }
        if (active) {
          await refreshLocalStores(localProfileScopeId, activeAccountScopeKey);
        }
      } catch (err) {
        console.error('Failed initializing local library stores:', err);
      }
    };
    void initStores();
    return () => {
      active = false;
    };
  }, [initialDeviceLogin, localProfileScopeId, activeAccountScopeKey, refreshLocalStores]);

  // Subscribe to Firebase Auth State & Real-Time Firestore Cloud Library
  useEffect(() => {
    let unsubFirestore: (() => void) | null = null;

    const unsubAuth = subscribeAuthState((user) => {
      if (unsubFirestore) {
        unsubFirestore();
        unsubFirestore = null;
      }

      setFirebaseUser(user);

      if (!user) {
        cloudTasteStateRef.current = {
          uid: null,
          hasInfo: false,
          hasArtists: false,
          onboardingCompleted: false,
          listeningVibe: 'upbeat-hits',
          preferredGenres: [],
          preferredArtists: [],
        };
        setCloudProfile(null);
        setCloudPlaylists([]);
        setCloudLikedTracks([]);
        setIsLoadingPlaylists(false);
        setIsLoadingLiked(false);
        if (manualLoggedOutRef.current) {
          setActiveLocalProfile(null);
          replaceTastePreferences(loadTastePreferences('guest'), 'guest');
          return;
        }
        const { profile } = ensureAutoDeviceLogin();
        setLocalProfiles(loadLocalProfiles());
        setActiveLocalProfile(profile);
        replaceTastePreferences(loadTastePreferences(profile.id), profile.id);
        return;
      }

      setIsLoadingPlaylists(true);
      setIsLoadingLiked(true);
      cloudTasteStateRef.current = {
        uid: user.uid,
        hasInfo: false,
        hasArtists: false,
        onboardingCompleted: false,
        listeningVibe: 'upbeat-hits',
        preferredGenres: [],
        preferredArtists: [],
      };

      void verifyFirestoreConnection();

      ensureCloudAccountDoc(user)
        .then((profile) => {
          setCloudProfile(profile);
        })
        .catch(() => {});

      const applyCloudTasteIfReady = () => {
        const st = cloudTasteStateRef.current;
        if (!st.hasInfo && !st.hasArtists) return;
        const hasCloudTasteSignals =
          st.onboardingCompleted ||
          st.preferredGenres.length > 0 ||
          st.preferredArtists.length > 0;
        if (!hasCloudTasteSignals) return;

        replaceTastePreferences(
          {
            onboardingCompleted: st.onboardingCompleted,
            listeningVibe: st.listeningVibe,
            preferredGenres: st.preferredGenres,
            preferredArtists: st.preferredArtists,
          },
          `cloud_${user.uid}`
        );
      };

      unsubFirestore = subscribeCloudLibrary(user.uid, {
        onProfile: (profile) => {
          setCloudProfile(profile);
        },
        onPrivateInfo: (info) => {
          cloudTasteStateRef.current = {
            ...cloudTasteStateRef.current,
            hasInfo: true,
            onboardingCompleted: info.onboardingCompleted,
            listeningVibe: info.listeningVibe,
            preferredGenres: info.preferredGenres,
          };
          applyCloudTasteIfReady();
        },
        onPreferredArtists: (artists) => {
          cloudTasteStateRef.current = {
            ...cloudTasteStateRef.current,
            hasArtists: true,
            preferredArtists: artists,
          };
          applyCloudTasteIfReady();
        },
        onLikedTracks: (tracks) => {
          setCloudLikedTracks(tracks.map(normalizeStoredTrack));
          setIsLoadingLiked(false);
        },
        onPlaylists: (playlists) => {
          setCloudPlaylists(playlists);
          setIsLoadingPlaylists(false);
        },
      });
    });

    return () => {
      if (unsubFirestore) unsubFirestore();
      unsubAuth();
    };
  }, [replaceTastePreferences]);

  // Persist user-triggered Taste Profile changes to Firestore when signed into Cloud Account
  useEffect(() => {
    if (tasteMutationVersion === lastSyncedTasteVersionRef.current) return;
    lastSyncedTasteVersionRef.current = tasteMutationVersion;

    if (accountSession.mode === 'cloud' && firebaseUser) {
      syncTastePreferencesToCloud(
        firebaseUser.uid,
        firebaseUser.email || '',
        tastePreferences
      ).catch(() => {});
    }
  }, [tasteMutationVersion, accountSession.mode, firebaseUser, tastePreferences]);

  const explicitTasteFeedKey = useMemo(() => {
    const artistNames = tastePreferences.preferredArtists
      .slice(0, 4)
      .map((a) => a.name.toLowerCase())
      .join('|');
    const genreIds = tastePreferences.preferredGenres.slice(0, 4).join(',');
    return `${artistNames}::${genreIds}::${tastePreferences.listeningVibe}`;
  }, [
    tastePreferences.preferredArtists,
    tastePreferences.preferredGenres,
    tastePreferences.listeningVibe,
  ]);

  const homeFeedsMountRef = useRef<boolean>(true);

  const loadHomeCatalogFeeds = useCallback(async () => {
    homeCategoryCacheRef.current.clear();
    setHomeFeedsError(null);
    setIsLoadingHomeFeeds(true);

    const explicitArtists = tastePreferences.preferredArtists.map((a) => a.name);
    try {
      const feeds = await fetchHomeCatalogFeeds(
        explicitArtists,
        tastePreferences.preferredGenres,
        tastePreferences.listeningVibe
      );
      if (!homeFeedsMountRef.current) return;
      const normalizedFeeds: HomeCatalogFeeds = {
        featured: feeds.featured.map(normalizeStoredTrack),
        trending: feeds.trending.map(normalizeStoredTrack),
        newReleases: feeds.newReleases.map(normalizeStoredTrack),
        rnbAfro: feeds.rnbAfro.map(normalizeStoredTrack),
        chillElectronic: feeds.chillElectronic.map(normalizeStoredTrack),
      };
      setHomeFeeds(normalizedFeeds);
      const totalLoaded =
        normalizedFeeds.featured.length +
        normalizedFeeds.trending.length +
        normalizedFeeds.newReleases.length;
      if (totalLoaded === 0) {
        setHomeFeedsError('Catalog feeds returned no playable tracks right now.');
      }
    } catch (err) {
      if (!homeFeedsMountRef.current) return;
      setHomeFeedsError(
        err instanceof Error && err.message
          ? err.message
          : 'Could not reach the music catalog right now.'
      );
    } finally {
      if (homeFeedsMountRef.current) {
        setIsLoadingHomeFeeds(false);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [explicitTasteFeedKey]);

  useEffect(() => {
    homeFeedsMountRef.current = true;
    loadHomeCatalogFeeds();
    return () => {
      homeFeedsMountRef.current = false;
    };
  }, [loadHomeCatalogFeeds]);

  const forYouRefreshCountRef = useRef<number>(0);
  const hasForYouRecsRef = useRef<boolean>(false);

  const loadPersonalizedForYou = useCallback(
    async (
      artists: string[],
      genres: string[],
      vibe: ListeningVibeId,
      extraExcludeIds: string[] = [],
      refreshStep = 0,
      userTriggered = false
    ) => {
      setForYouError(null);
      setIsLoadingForYou(true);
      try {
        const exclude = Array.from(
          new Set([...recentExcludeIdsRef.current.slice(0, 8), ...extraExcludeIds])
        );
        const feed = await fetchPersonalizedForYouFeed(
          artists,
          exclude,
          genres,
          vibe,
          refreshStep
        );
        const normalizedRecs = feed.recommended.map(normalizeStoredTrack);
        const normalizedSpotlight = feed.spotlightTracks.map(normalizeStoredTrack);
        if (normalizedRecs.length > 0) {
          hasForYouRecsRef.current = true;
          setForYouError(null);
        } else if (!hasForYouRecsRef.current) {
          setForYouError('Personalized recommendations are currently unavailable.');
        }
        setForYouFeed((prev) => ({
          recommended:
            normalizedRecs.length > 0 ? normalizedRecs : prev.recommended,
          spotlightArtist:
            normalizedSpotlight.length > 0 ? feed.spotlightArtist : prev.spotlightArtist,
          spotlightTracks:
            normalizedSpotlight.length > 0 ? normalizedSpotlight : prev.spotlightTracks,
        }));
      } catch (err) {
        setForYouError(
          err instanceof Error && err.message
            ? err.message
            : 'Could not load personalized picks right now.'
        );
        if (userTriggered) {
          handleApiError(err, 'Could not refresh personalized picks');
        }
      } finally {
        setIsLoadingForYou(false);
      }
    },
    [handleApiError]
  );

  useEffect(() => {
    loadPersonalizedForYou(
      tasteProfile.topArtists,
      tasteProfile.preferredGenres,
      tasteProfile.listeningVibe
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasteProfile.signatureKey, loadPersonalizedForYou]);

  const handleRefreshForYou = useCallback(() => {
    forYouRefreshCountRef.current += 1;
    const currentlyShownIds = forYouFeed.recommended
      .slice(0, 8)
      .map((t) => t.youtubeVideoId)
      .filter(Boolean) as string[];
    loadPersonalizedForYou(
      tasteProfile.topArtists,
      tasteProfile.preferredGenres,
      tasteProfile.listeningVibe,
      currentlyShownIds,
      forYouRefreshCountRef.current,
      true
    );
  }, [
    forYouFeed.recommended,
    loadPersonalizedForYou,
    tasteProfile.topArtists,
    tasteProfile.preferredGenres,
    tasteProfile.listeningVibe,
  ]);

  const handlePlayArtistMix = useCallback(
    async (artist: string) => {
      try {
        const tracks = await searchYouTubeMusic(`${artist} official audio songs`, 16);
        const normalized = tracks.map(normalizeStoredTrack);
        if (normalized.length > 0) {
          playTrack(normalized[0], normalized);
          pushToast(`Playing ${artist}`, 'Personalized artist session started.', 'success');
        }
      } catch (err) {
        handleApiError(err, `Could not start ${artist} mix`);
      }
    },
    [playTrack, pushToast, handleApiError]
  );

  const handleOpenArtist = useCallback(
    async (artistName: string, imageUrl?: string) => {
      const cleanName = artistName.trim();
      if (!cleanName) return;
      setSelectedArtist({ name: cleanName, imageUrl });
      setSearchInput('');
      setActiveView('artist-detail');
      mainScrollRef.current?.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });

      setIsLoadingArtistDetail(true);
      try {
        const tracks = await searchYouTubeMusic(`${cleanName} songs official audio`, 20);
        setArtistDetailTracks(tracks.map(normalizeStoredTrack));
      } catch (err) {
        handleApiError(err, `Could not load ${cleanName}`);
      } finally {
        setIsLoadingArtistDetail(false);
      }
    },
    [handleApiError]
  );

  const resetTransientAccountViewState = useCallback(() => {
    clearQueue();
    setSelectedPlaylist(null);
    setPlaylistTracks([]);
    setSelectedArtist(null);
    setArtistDetailTracks([]);
    setSearchInput('');
    setSubmittedQuery('');
    setSearchResults([]);
  }, [clearQueue]);

  // Device Account Action Handlers
  const handleSelectLocalProfile = async (profile: LocalListenerProfile) => {
    manualLoggedOutRef.current = false;
    resetTransientAccountViewState();
    if (firebaseUser) {
      await logout();
      setFirebaseUser(null);
      setCloudProfile(null);
      setCloudPlaylists([]);
      setCloudLikedTracks([]);
    }
    setActiveLocalProfileId(profile.id);
    setActiveLocalProfile(profile);
    syncAccountScope(profile.id);
    replaceTastePreferences(loadTastePreferences(profile.id), profile.id);
    await refreshLocalStores(profile.id, profile.id);
    pushToast(`Switched to ${profile.displayName}`, 'Active device account loaded.', 'success');
  };

  const handleCreateLocalProfile = async (displayName: string, avatarColor: string) => {
    manualLoggedOutRef.current = false;
    resetTransientAccountViewState();
    if (firebaseUser) {
      await logout();
      setFirebaseUser(null);
      setCloudProfile(null);
      setCloudPlaylists([]);
      setCloudLikedTracks([]);
    }
    const created = createLocalProfile(displayName, avatarColor);
    setLocalProfiles(loadLocalProfiles());
    setActiveLocalProfile(created);
    syncAccountScope(created.id);
    replaceTastePreferences(loadTastePreferences(created.id), created.id);
    await refreshLocalStores(created.id, created.id);
    pushToast(
      `Device account created: ${created.displayName}`,
      'Saved instantly on this device.',
      'success'
    );
  };

  const handleDeleteLocalProfile = async (profileId: string) => {
    await Promise.all([
      purgeScopedUserLibrary(profileId),
      clearAllLocalTracks(profileId),
    ]);
    clearSessionTastePreferences(profileId);
    deleteLocalProfileById(profileId);
    const updatedList = loadLocalProfiles();
    setLocalProfiles(updatedList);
    if (activeLocalProfile?.id === profileId) {
      resetTransientAccountViewState();
      setActiveLocalProfile(null);
      syncAccountScope('guest');
      replaceTastePreferences(loadTastePreferences('guest'), 'guest');
      await refreshLocalStores('guest', 'guest');
    }
    pushToast('Device account removed');
  };

  const handleSaveProfileEdit = async (updates: { displayName: string; avatarColor: string }) => {
    if (accountSession.mode === 'cloud' && firebaseUser) {
      const updated = await updateCloudAccountProfile(firebaseUser.uid, updates);
      setCloudProfile(updated);
      pushToast('Profile updated', `${updated.displayName} (@${updated.handle})`, 'success');
      return;
    }

    if (accountSession.mode === 'local' && activeLocalProfile) {
      const updated = updateLocalProfileDetails(activeLocalProfile.id, updates);
      if (updated) {
        setLocalProfiles(loadLocalProfiles());
        setActiveLocalProfile(updated);
        pushToast('Profile updated', `${updated.displayName} (@${updated.handle})`, 'success');
      }
    }
  };

  const handleSignOut = async () => {
    manualLoggedOutRef.current = true;
    setAccountMenuOpen(false);
    const previousScope = activeAccountScopeKey;
    resetTransientAccountViewState();
    await logout();
    clearSessionTastePreferences(previousScope);
    clearSessionTastePreferences('guest');
    setFirebaseUser(null);
    setCloudProfile(null);
    setCloudPlaylists([]);
    setCloudLikedTracks([]);
    setActiveLocalProfile(null);
    syncAccountScope('guest');
    replaceTastePreferences(loadTastePreferences('guest'), 'guest');
    await refreshLocalStores('guest', 'guest');
    pushToast('Logged out');
  };

  // Load mood session tracks
  const loadMoodTracks = useCallback(
    async (mood: MoodPreset) => {
      setIsLoadingMood(true);
      try {
        const tracks = await searchYouTubeMusic(mood.query, 20);
        setMoodTracks(tracks.map(normalizeStoredTrack));
      } catch (err) {
        handleApiError(err, `Could not load ${mood.label}`);
      } finally {
        setIsLoadingMood(false);
      }
    },
    [handleApiError]
  );

  useEffect(() => {
    if (activeView === 'explore' && moodTracks.length === 0) {
      const preferredGenreMood =
        tastePreferences.preferredGenres
          .map((id) => YOUTUBE_MUSIC_MOODS.find((m) => m.id === id))
          .find(Boolean) || selectedMood;
      if (preferredGenreMood) {
        if (preferredGenreMood.id !== selectedMood?.id) {
          setSelectedMood(preferredGenreMood);
        }
        loadMoodTracks(preferredGenreMood);
      }
    }
  }, [
    activeView,
    selectedMood,
    moodTracks.length,
    loadMoodTracks,
    tastePreferences.preferredGenres,
  ]);

  const executeSearch = async (query: string) => {
    const trimmed = query.trim();
    if (!trimmed) return;
    setSubmittedQuery(trimmed);
    setActiveView('search');
    mainScrollRef.current?.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    setIsSearching(true);

    try {
      const results = await searchYouTubeMusic(trimmed, 25);
      setSearchResults(results.map(normalizeStoredTrack));
    } catch (err) {
      handleApiError(err, 'Search failed');
    } finally {
      setIsSearching(false);
    }
  };

  const handleSearchFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchInput.trim()) return;
    setMobileSearchOpen(false);
    executeSearch(searchInput);
  };

  const handleSelectHomeCategory = async (
    category: HomeCategoryTab,
    forceRefresh = false
  ) => {
    setSelectedHomeCategory(category);
    if (category.id === 'all' || category.id === 'for-you') return;

    const cached = !forceRefresh ? homeCategoryCacheRef.current.get(category.id) : undefined;
    if (cached && cached.length > 0) {
      setCategoryTracks(cached);
      return;
    }

    setCategoryTracks([]);
    setIsLoadingCategory(true);
    try {
      const tracks = await searchYouTubeMusic(category.query, 20);
      const normalized = tracks.map(normalizeStoredTrack);
      if (normalized.length > 0) {
        homeCategoryCacheRef.current.set(category.id, normalized);
      }
      setCategoryTracks(normalized);
    } catch (err) {
      handleApiError(err, `Could not load ${category.title}`);
    } finally {
      setIsLoadingCategory(false);
    }
  };

  const handleSelectMood = (mood: MoodPreset) => {
    setSelectedMood(mood);
    setSearchInput('');
    setActiveView('explore');
    mainScrollRef.current?.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    loadMoodTracks(mood);
  };

  const handleOpenPlaylist = async (playlist: UserPlaylist) => {
    setSelectedPlaylist(playlist);
    setSearchInput('');
    setActiveView('playlist-detail');
    mainScrollRef.current?.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });

    if (playlist.origin === 'cloud' && firebaseUser) {
      setIsLoadingPlaylistDetail(true);
      try {
        const items = await fetchCloudPlaylistTracks(firebaseUser.uid, playlist.id);
        setPlaylistTracks(items.map(normalizeStoredTrack));
      } catch (err) {
        handleApiError(err, 'Could not load playlist');
      } finally {
        setIsLoadingPlaylistDetail(false);
      }
      return;
    }

    setPlaylistTracks((playlist.tracks || []).map(normalizeStoredTrack));
  };

  // Unified Like / Unlike Handler
  const handleToggleLike = async (track: UnifiedTrack) => {
    const currentlyLiked = isTrackLiked(track);

    if (currentlyLiked) {
      setConfirmAction({ type: 'unlike-track', track });
      return;
    }

    const normalized = normalizeStoredTrack(track);
    try {
      if (accountSession.mode === 'cloud' && firebaseUser) {
        await saveCloudLikedTrack(firebaseUser.uid, normalized);
        pushToast('Saved to Liked Songs', `${normalized.title} · ${normalized.artist}`, 'success');
        return;
      }

      await saveLocalLikedTrack(normalized, localProfileScopeId);
      setSavedLikedTracks((prev) => [
        { ...normalized, categoryId: normalized.categoryId || '10' },
        ...prev,
      ]);
      pushToast('Saved to Liked Songs', `${normalized.title} · ${normalized.artist}`, 'success');
    } catch (err) {
      handleApiError(err, 'Could not save song to Favorites');
    }
  };

  // Unified Song Download Handler (saves .MP3 to device Downloads folder + offline vault)
  const handleDownloadTrack = async (track: UnifiedTrack) => {
    try {
      if (track.source === 'local' && track.localBlobKey) {
        await exportLocalTrackToDisk(track.localBlobKey, activeAccountScopeKey);
        pushToast('Saving .MP3 file', track.title, 'success');
        return;
      }

      if (isTrackDownloaded(track)) {
        const matchedLocal =
          localTracks.find(
            (item) =>
              (track.youtubeVideoId && item.youtubeVideoId === track.youtubeVideoId) ||
              getTrackSignature(item.title, item.artist) ===
                getTrackSignature(track.title, track.artist)
          ) || null;
        if (matchedLocal?.localBlobKey) {
          await exportLocalTrackToDisk(matchedLocal.localBlobKey, activeAccountScopeKey);
          pushToast('Saved .MP3 to device', `${matchedLocal.title} · ${matchedLocal.artist}`, 'success');
          return;
        }
        setConfirmAction({ type: 'remove-download', track });
        return;
      }
    } catch (err) {
      handleApiError(err, 'Could not export offline MP3');
      return;
    }

    if (!track.youtubeVideoId) {
      pushToast('Download unavailable', 'Track audio source could not be resolved.', 'error');
      return;
    }

    setDownloadingTrackId(track.id);
    pushToast('Downloading MP3', `Preparing "${track.title}" for your device...`);
    try {
      const normalized = normalizeStoredTrack(track);
      const [mp3Blob, lyricsResult] = await Promise.all([
        downloadTrackAsMp3Blob(track.youtubeVideoId, normalized.title, normalized.artist),
        fetchTrackLyrics(
          normalized.title,
          normalized.artist,
          normalized.durationSeconds || 0
        ).catch(() => null),
      ]);

      const savedLocal = await saveDownloadedMp3ToVault(
        normalized,
        mp3Blob,
        lyricsResult,
        activeAccountScopeKey
      );
      await removeDownloadedTrack(normalized, activeAccountScopeKey).catch(() => {});
      await refreshLocalStores(localProfileScopeId, activeAccountScopeKey);

      // Trigger real .mp3 file download onto the user's PC or Phone Downloads folder
      saveBlobToDeviceDownloads(
        mp3Blob,
        buildMp3FileName(savedLocal.title, savedLocal.artist)
      );

      pushToast(
        'MP3 saved to device',
        `${savedLocal.title} · ${savedLocal.artist}`,
        'success'
      );
    } catch (err) {
      handleApiError(err, 'Could not download MP3');
    } finally {
      setDownloadingTrackId(null);
    }
  };

  // Export any track directly to device Downloads folder as .mp3
  const handleSaveMp3ToDevice = async (track: UnifiedTrack) => {
    try {
      if (track.localBlobKey) {
        await exportLocalTrackToDisk(track.localBlobKey, activeAccountScopeKey);
        pushToast('Saving .MP3 file', track.title, 'success');
        return;
      }

      const offlineMatch = await findLocalTrackByVideoIdOrSig(
        track.youtubeVideoId,
        track.title,
        track.artist,
        activeAccountScopeKey
      ).catch(() => null);

      if (offlineMatch?.localBlobKey) {
        await exportLocalTrackToDisk(offlineMatch.localBlobKey, activeAccountScopeKey);
        pushToast('Saving .MP3 file', track.title, 'success');
        return;
      }

      if (track.youtubeVideoId) {
        const normalized = normalizeStoredTrack(track);
        const anchor = document.createElement('a');
        anchor.href = buildMp3DownloadUrl(
          track.youtubeVideoId,
          normalized.title,
          normalized.artist
        );
        anchor.download = buildMp3FileName(normalized.title, normalized.artist);
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);
        pushToast('Downloading .MP3 file', `${normalized.title} · ${normalized.artist}`, 'success');
      }
    } catch (err) {
      handleApiError(err, 'Could not export MP3 file');
    }
  };

  // Create / Edit Playlist (Cloud Firestore when signed in, Scoped Local IndexedDB otherwise)
  const handleSavePlaylistModal = async (title: string, description: string) => {
    setIsSavingPlaylist(true);
    try {
      if (playlistModalState.mode === 'create') {
        const hadPickerTrack = Boolean(trackForPlaylistPicker);
        const initialTracks = trackForPlaylistPicker
          ? [normalizeStoredTrack(trackForPlaylistPicker)]
          : [];

        let createdPl: UserPlaylist;
        if (accountSession.mode === 'cloud' && firebaseUser) {
          createdPl = await createCloudPlaylist(firebaseUser.uid, {
            title,
            description,
            initialTracks,
          });
        } else {
          const stampedTracks = initialTracks.map((t) => ({
            ...t,
            id: `${t.id}_${Date.now().toString(36)}`,
          }));
          createdPl = await saveLocalPlaylist(
            {
              id: `local_pl_${Date.now().toString(36)}`,
              title,
              description,
              privacyStatus: 'private',
              itemCount: stampedTracks.length,
              thumbnailUrl:
                stampedTracks[0]?.thumbnailUrl || VISUAL_ASSETS.defaultLocalCover,
              origin: 'local',
              tracks: stampedTracks,
            },
            localProfileScopeId
          );
          setSavedPlaylists((prev) => [createdPl, ...prev]);
        }

        setPlaylistModalState({ open: false, mode: 'create' });

        if (hadPickerTrack && initialTracks[0]) {
          setTrackForPlaylistPicker(null);
          pushToast(
            'Playlist created',
            `Added "${initialTracks[0].title}" to "${createdPl.title}".`,
            'success'
          );
        } else {
          setSelectedPlaylist(createdPl);
          setPlaylistTracks(createdPl.tracks || []);
          setActiveView('playlist-detail');
          mainScrollRef.current?.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
          pushToast(
            'Playlist created',
            `Search or pick songs below to build "${createdPl.title}".`,
            'success'
          );
        }
      } else if (playlistModalState.target) {
        const target = playlistModalState.target;
        if (target.origin === 'cloud' && firebaseUser) {
          await updateCloudPlaylistMeta(firebaseUser.uid, target.id, title, description);
          const updated: UserPlaylist = { ...target, title, description };
          if (selectedPlaylist?.id === target.id) setSelectedPlaylist(updated);
        } else {
          const updated = await saveLocalPlaylist(
            {
              ...target,
              title,
              description,
            },
            localProfileScopeId
          );
          setSavedPlaylists((prev) => prev.map((p) => (p.id === target.id ? updated : p)));
          if (selectedPlaylist?.id === target.id) setSelectedPlaylist(updated);
        }
        setPlaylistModalState({ open: false, mode: 'create' });
        pushToast('Playlist saved', `"${title}" updated.`, 'success');
      }
    } catch (err) {
      handleApiError(err, 'Could not save playlist');
    } finally {
      setIsSavingPlaylist(false);
    }
  };

  // Add Track to Selected Playlist from Picker Modal
  const handleSelectPlaylistForTrack = async (playlist: UserPlaylist) => {
    if (!trackForPlaylistPicker) return;
    setAddingToPlaylistId(playlist.id);
    try {
      const normalized = normalizeStoredTrack(trackForPlaylistPicker);
      if (playlist.origin === 'cloud' && firebaseUser) {
        const addedItem = await addTrackToCloudPlaylist(firebaseUser.uid, playlist, normalized);
        if (selectedPlaylist?.id === playlist.id) {
          setPlaylistTracks((prev) => [...prev, addedItem]);
        }
      } else {
        const nextTracks = [
          ...(playlist.tracks || []),
          {
            ...normalized,
            id: `${normalized.id}_${Date.now().toString(36)}`,
          },
        ];
        const updated = await saveLocalPlaylist(
          {
            ...playlist,
            tracks: nextTracks,
          },
          localProfileScopeId
        );
        setSavedPlaylists((prev) => prev.map((p) => (p.id === playlist.id ? updated : p)));
        if (selectedPlaylist?.id === playlist.id) {
          setSelectedPlaylist(updated);
          setPlaylistTracks(updated.tracks || []);
        }
      }
      pushToast(
        'Added to playlist',
        `"${normalized.title}" added to "${playlist.title}".`,
        'success'
      );
      setTrackForPlaylistPicker(null);
    } catch (err) {
      handleApiError(err, 'Failed to add song to playlist');
    } finally {
      setAddingToPlaylistId(null);
    }
  };

  // Quick-Add Song Directly Inside PlaylistDetailView
  const handleQuickAddSongToCurrentPlaylist = async (track: UnifiedTrack) => {
    if (!selectedPlaylist) return;
    const normalized = normalizeStoredTrack(track);

    try {
      if (selectedPlaylist.origin === 'cloud' && firebaseUser) {
        const addedItem = await addTrackToCloudPlaylist(
          firebaseUser.uid,
          selectedPlaylist,
          normalized
        );
        setPlaylistTracks((prev) => [...prev, addedItem]);
        pushToast('Added to playlist', `${normalized.title} · ${normalized.artist}`, 'success');
        return;
      }

      const nextTracks = [
        ...playlistTracks,
        {
          ...normalized,
          id: `${normalized.id}_${Date.now().toString(36)}`,
        },
      ];
      const updated = await saveLocalPlaylist(
        {
          ...selectedPlaylist,
          tracks: nextTracks,
        },
        localProfileScopeId
      );
      setSavedPlaylists((prev) =>
        prev.map((p) => (p.id === selectedPlaylist.id ? updated : p))
      );
      setSelectedPlaylist(updated);
      setPlaylistTracks(updated.tracks || []);
      pushToast('Added to playlist', `${normalized.title} · ${normalized.artist}`, 'success');
    } catch (err) {
      handleApiError(err, 'Could not add song');
    }
  };

  // Execute Confirmed Destructive Action
  const handleConfirmDestructiveAction = async () => {
    if (!confirmAction) return;
    setIsConfirmLoading(true);
    try {
      if (confirmAction.type === 'delete-playlist') {
        const pl = confirmAction.playlist;
        if (pl.origin === 'cloud' && firebaseUser) {
          await deleteCloudPlaylist(firebaseUser.uid, pl.id);
        } else {
          await deleteSavedLocalPlaylist(pl.id, localProfileScopeId);
          setSavedPlaylists((prev) => prev.filter((p) => p.id !== pl.id));
        }
        if (selectedPlaylist?.id === pl.id) {
          setSelectedPlaylist(null);
          setActiveView('playlists');
        }
        pushToast('Playlist deleted', `"${pl.title}" removed.`);
      } else if (confirmAction.type === 'remove-playlist-item') {
        const { playlist, track } = confirmAction;
        if (playlist.origin === 'cloud' && firebaseUser) {
          const remaining = playlistTracks.filter((t) => t.id !== track.id);
          await removeTrackFromCloudPlaylist(
            firebaseUser.uid,
            playlist,
            track.playlistItemId || track.id,
            remaining
          );
          setPlaylistTracks(remaining);
        } else {
          const nextTracks = (playlist.tracks || []).filter((t) => t.id !== track.id);
          const updated = await saveLocalPlaylist(
            { ...playlist, tracks: nextTracks },
            localProfileScopeId
          );
          setSavedPlaylists((prev) => prev.map((p) => (p.id === playlist.id ? updated : p)));
          setSelectedPlaylist(updated);
          setPlaylistTracks(nextTracks);
        }
        pushToast('Removed from playlist', `"${track.title}" removed.`);
      } else if (confirmAction.type === 'unlike-track') {
        if (accountSession.mode === 'cloud' && firebaseUser) {
          await removeCloudLikedTrack(firebaseUser.uid, confirmAction.track);
        } else {
          const targetSig = getTrackSignature(confirmAction.track.title, confirmAction.track.artist);
          const matchingLocal = savedLikedTracks.filter(
            (t) =>
              t.id === confirmAction.track.id ||
              (Boolean(confirmAction.track.youtubeVideoId) &&
                t.youtubeVideoId === confirmAction.track.youtubeVideoId) ||
              (Boolean(confirmAction.track.localBlobKey) &&
                t.localBlobKey === confirmAction.track.localBlobKey) ||
              getTrackSignature(t.title, t.artist) === targetSig
          );

          for (const item of matchingLocal) {
            await removeLocalLikedTrack(item.youtubeVideoId || item.id, localProfileScopeId);
          }
          await removeLocalLikedTrack(
            confirmAction.track.youtubeVideoId || confirmAction.track.id,
            localProfileScopeId
          );

          setSavedLikedTracks((prev) =>
            prev.filter(
              (t) =>
                t.id !== confirmAction.track.id &&
                (!confirmAction.track.youtubeVideoId ||
                  t.youtubeVideoId !== confirmAction.track.youtubeVideoId) &&
                getTrackSignature(t.title, t.artist) !== targetSig
            )
          );
        }
        pushToast('Removed from Liked Songs', confirmAction.track.title);
      } else if (confirmAction.type === 'remove-download') {
        if (confirmAction.track.source === 'local' && confirmAction.track.localBlobKey) {
          await deleteLocalTrack(confirmAction.track.localBlobKey, activeAccountScopeKey);
        }
        await removeDownloadedTrack(confirmAction.track, activeAccountScopeKey);
        await refreshLocalStores(localProfileScopeId, activeAccountScopeKey);
        pushToast('Removed from Downloads', confirmAction.track.title);
      } else if (confirmAction.type === 'clear-history') {
        await clearRecentlyPlayed();
        pushToast('Listening history cleared', 'Continue Listening has been reset.');
      } else if (confirmAction.type === 'reset-local-library') {
        await clearAllLocalLibrary(localProfileScopeId);
        await refreshLocalStores(localProfileScopeId, activeAccountScopeKey);
        setSelectedPlaylist(null);
        pushToast('Custom library reset', 'Removed local playlists and liked songs.');
      } else if (confirmAction.type === 'clear-local-downloads') {
        await Promise.all([
          clearAllLocalTracks(activeAccountScopeKey),
          clearSavedDownloadedTracks(activeAccountScopeKey),
        ]);
        await refreshLocalStores(localProfileScopeId, activeAccountScopeKey);
        pushToast('Downloads cleared', 'Removed all saved downloads for this account.');
      }
      setConfirmAction(null);
    } catch (err) {
      handleApiError(err, 'Action could not be completed');
    } finally {
      setIsConfirmLoading(false);
    }
  };

  // Local Downloads Handlers
  const handleImportLocalFiles = async (files: FileList | File[]) => {
    setIsImportingLocal(true);
    try {
      const imported = await importLocalAudioFiles(files, activeAccountScopeKey);
      if (imported.length === 0) {
        pushToast('Unsupported file format', 'Select MP3, FLAC, WAV, M4A, or OGG files.', 'error');
      } else {
        await refreshLocalStores(localProfileScopeId, activeAccountScopeKey);
        pushToast('Added to Downloads', 'Ready for offline playback.', 'success');
      }
    } catch (err) {
      handleApiError(err, 'Failed to add audio files');
    } finally {
      setIsImportingLocal(false);
    }
  };

  // Support opening audio files directly from PC/Android OS via installed PWA file_handlers
  useEffect(() => {
    const win = window as unknown as {
      launchQueue?: {
        setConsumer: (
          consumer: (launchParams: { files?: Array<{ getFile: () => Promise<File> }> }) => void
        ) => void;
      };
    };
    if (!win.launchQueue) return;

    win.launchQueue.setConsumer(async (launchParams) => {
      if (!launchParams.files || launchParams.files.length === 0) return;
      try {
        const files = await Promise.all(launchParams.files.map((handle) => handle.getFile()));
        const imported = await importLocalAudioFiles(files, activeAccountScopeKey);
        if (imported.length > 0) {
          await refreshLocalStores(localProfileScopeId, activeAccountScopeKey);
          setActiveView('downloads');
          playTrack(imported[0], imported);
          pushToast(`Opened in ${BRAND_NAME}`, `${imported[0].title} ready for playback.`, 'success');
        }
      } catch {
        // Ignore unsupported file launch payloads
      }
    });
  }, [localProfileScopeId, activeAccountScopeKey, playTrack, pushToast, refreshLocalStores]);

  const handleUpdateLocalMeta = async (key: string, title: string, artist: string) => {
    try {
      await updateLocalTrackMetadata(key, title, artist, activeAccountScopeKey);
      await refreshLocalStores(localProfileScopeId, activeAccountScopeKey);
      pushToast('Song details updated');
    } catch (err) {
      handleApiError(err, 'Could not update song details');
    }
  };

  const handleExportLocal = async (track: UnifiedTrack) => {
    if (!track.localBlobKey) return;
    try {
      await exportLocalTrackToDisk(track.localBlobKey, activeAccountScopeKey);
    } catch (err) {
      handleApiError(err, 'Could not export audio file');
    }
  };

  const isCurrentTrackLiked = isTrackLiked(currentTrack);
  const isCurrentTrackDownloaded = isTrackDownloaded(currentTrack);
  const isDownloadingCurrent = Boolean(
    currentTrack && downloadingTrackId === currentTrack.id
  );

  const confirmDialogCopy = useMemo(() => {
    if (!confirmAction) return { title: '', description: '', label: 'Confirm' };
    switch (confirmAction.type) {
      case 'delete-playlist':
        return {
          title: `Delete "${confirmAction.playlist.title}"?`,
          description: `Remove "${confirmAction.playlist.title}" from your library? This cannot be undone.`,
          label: 'Delete Playlist',
        };
      case 'remove-playlist-item':
        return {
          title: 'Remove song from playlist?',
          description: `Remove "${confirmAction.track.title}" by ${confirmAction.track.artist} from "${confirmAction.playlist.title}"?`,
          label: 'Remove Song',
        };
      case 'unlike-track':
        return {
          title: 'Remove from Liked Songs?',
          description: `Remove "${confirmAction.track.title}" by ${confirmAction.track.artist} from your Liked Songs?`,
          label: 'Remove',
        };
      case 'remove-download':
        return {
          title: 'Remove from Downloads?',
          description: `Remove "${confirmAction.track.title}" from your Downloads on this device?`,
          label: 'Remove Download',
        };
      case 'clear-history':
        return {
          title: 'Clear listening history?',
          description:
            'Remove all recently played songs from your Continue Listening shelf on this device?',
          label: 'Clear History',
        };
      case 'reset-local-library':
        return {
          title: 'Reset local playlists & likes?',
          description:
            'Permanently remove all custom playlists and liked songs saved in this device profile?',
          label: 'Reset Library',
        };
      case 'clear-local-downloads':
        return {
          title: 'Clear all downloads?',
          description:
            'Permanently remove all saved downloads and imported audio files stored on this device?',
          label: 'Clear Downloads',
        };
    }
  }, [confirmAction]);

  const navItems: { id: ActiveView; label: string; icon: React.ElementType }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'explore', label: 'Browse', icon: Compass },
    { id: 'liked', label: 'Favorites', icon: Heart },
    { id: 'history', label: 'History', icon: History },
    { id: 'playlists', label: 'Playlists', icon: ListMusic },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  // Trigger trending fallback warmup if initial feeds returned empty
  useEffect(() => {
    if (!isLoadingHomeFeeds && homeFeeds.featured.length === 0) {
      fetchPublicTrendingMusic()
        .then((tracks) => {
          if (tracks.length > 0) {
            const norm = tracks.map(normalizeStoredTrack);
            setHomeFeeds((prev) => ({
              ...prev,
              featured: norm.slice(0, 8),
              trending: norm.slice(8, 20),
            }));
          }
        })
        .catch(() => {});
    }
  }, [isLoadingHomeFeeds, homeFeeds.featured.length]);

  const isNavItemActive = (itemId: ActiveView) =>
    activeView === itemId ||
    (itemId === 'explore' && (activeView === 'artists' || activeView === 'artist-detail')) ||
    (itemId === 'liked' && activeView === 'downloads') ||
    (itemId === 'playlists' && activeView === 'playlist-detail');

  return (
    <div className="min-h-screen h-screen w-full flex bg-[#080713] text-[#F8F9FF] overflow-hidden">
      {/* Desktop Left Navigation Sidebar */}
      <aside
        className={`hidden lg:flex shrink-0 bg-[#100D20] border-r border-white/[0.06] flex-col z-30 transition-all duration-200 ${
          sidebarCollapsed ? 'w-[78px]' : 'w-[242px]'
        }`}
      >
        {/* Top-Left Gradient Brand Header Block */}
        <div
          className={`relative h-[86px] flex items-center justify-between shrink-0 bg-gradient-to-br from-[#0369A1] via-[#6D28D9] to-[#A21CAF] shadow-[0_8px_28px_rgba(109,40,217,0.35)] ${
            sidebarCollapsed ? 'px-3 justify-center' : 'px-5'
          }`}
        >
          <BrandLogo
            onClick={() => handleNavigate('home')}
            hideWordmarkOnSmall={sidebarCollapsed}
            showTagline={!sidebarCollapsed}
          />
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="w-6 h-6 rounded-full bg-[#080713]/75 hover:bg-[#080713] border border-white/20 text-[#F8F9FF] flex items-center justify-center absolute -right-3 top-1/2 -translate-y-1/2 shadow-md transition-colors z-40"
          >
            {sidebarCollapsed ? (
              <ChevronRight className="w-3.5 h-3.5" />
            ) : (
              <ChevronLeft className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        <nav aria-label="Primary" className="px-2.5 pt-4 pb-2 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isNavItemActive(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                title={sidebarCollapsed ? item.label : undefined}
                className={`relative w-full min-h-[42px] px-4 py-2 rounded-full flex items-center gap-3 text-sm font-medium transition-all whitespace-nowrap ${
                  sidebarCollapsed ? 'justify-center px-0' : ''
                } ${
                  active
                    ? 'bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white font-semibold shadow-[0_6px_22px_rgba(138,43,226,0.45)]'
                    : 'text-[#A9A5C7] hover:text-[#F8F9FF] hover:bg-white/[0.04]'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? 'text-white' : 'text-[#A9A5C7]'
                  }`}
                />
                {!sidebarCollapsed && <span>{item.label}</span>}
              </button>
            );
          })}

          {!sidebarCollapsed && (
            <div className="pt-1.5 px-1">
              <PWAInstallButton variant="sidebar" />
            </div>
          )}
        </nav>

        <div className="mx-4 my-2 border-t border-white/[0.06]" />

        {/* Playlists Shelf */}
        {!sidebarCollapsed ? (
          <>
            <div className="px-4 py-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-[#A9A5C7]">Your Playlists</span>
              <button
                type="button"
                onClick={() => setPlaylistModalState({ open: true, mode: 'create' })}
                aria-label="Create new playlist"
                className="w-7 h-7 rounded-lg flex items-center justify-center text-[#A9A5C7] hover:text-white hover:bg-[#17132B] transition-colors"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-3 pb-24 space-y-1">
              {allPlaylists.length === 0 ? (
                <p className="px-2 py-3 text-xs text-[#A9A5C7]/75 leading-relaxed">
                  Tap + above to create a playlist.
                </p>
              ) : (
                allPlaylists.map((pl) => {
                  const isSelected =
                    activeView === 'playlist-detail' && selectedPlaylist?.id === pl.id;
                  return (
                    <button
                      key={pl.id}
                      type="button"
                      onClick={() => handleOpenPlaylist(pl)}
                      className={`w-full flex items-center gap-3 p-2 rounded-xl text-left transition-colors ${
                        isSelected
                          ? 'bg-[#17132B] border border-[#8A2BE2]/35 text-[#F8F9FF]'
                          : 'text-[#A9A5C7] hover:bg-white/[0.04] hover:text-[#F8F9FF] border border-transparent'
                      }`}
                    >
                      <ArtworkImage
                        src={pl.thumbnailUrl}
                        alt={pl.title}
                        className="w-8 h-8 rounded-lg shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium truncate">{pl.title}</p>
                        <p className="text-[11px] text-[#A9A5C7]/70 truncate">
                          {pl.description || `${pl.itemCount} songs`}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center pt-2">
            <button
              type="button"
              onClick={() => setPlaylistModalState({ open: true, mode: 'create' })}
              aria-label="Create new playlist"
              title="Create new playlist"
              className="w-10 h-10 rounded-xl flex items-center justify-center text-[#A9A5C7] hover:text-white hover:bg-[#17132B] transition-colors"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Bottom Log out action when connected */}
        {accountSession.mode !== 'guest' && (
          <div className="px-3 pb-24 lg:pb-24 pt-2 border-t border-white/[0.06]">
            <button
              type="button"
              onClick={handleSignOut}
              title={sidebarCollapsed ? 'Log out' : undefined}
              className={`w-full min-h-[40px] px-3.5 py-2 rounded-xl flex items-center gap-3 text-xs font-medium text-[#A9A5C7] hover:text-rose-300 hover:bg-rose-500/10 transition-colors whitespace-nowrap ${
                sidebarCollapsed ? 'justify-center px-0' : ''
              }`}
            >
              <LogOut className="w-4 h-4 shrink-0" />
              {!sidebarCollapsed && <span>Log Out</span>}
            </button>
          </div>
        )}
      </aside>

      {/* Main Fluid Workspace Column */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Single Unified Responsive Top Bar */}
        <header className="h-15 sm:h-16 px-3 sm:px-6 border-b border-white/[0.06] bg-[#080713]/95 backdrop-blur-xl flex items-center justify-between gap-2 sm:gap-4 shrink-0 z-30">
          {mobileSearchOpen ? (
            <form
              onSubmit={handleSearchFormSubmit}
              className="flex md:hidden items-center gap-2 w-full"
            >
              <button
                type="button"
                onClick={() => setMobileSearchOpen(false)}
                aria-label="Close search"
                className="w-9 h-9 rounded-full flex items-center justify-center text-[#A9A5C7] hover:text-white hover:bg-[#17132B] shrink-0"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-[#A9A5C7] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={mobileSearchInputRef}
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search songs, artists..."
                  className="w-full h-10 rounded-xl bg-[#141126] border border-[#8A2BE2]/50 pl-10 pr-9 text-sm text-[#F8F9FF] placeholder-[#A9A5C7]/60 focus:outline-none focus:border-[#38BDF8]"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={() => setSearchInput('')}
                    aria-label="Clear search"
                    className="w-7 h-7 rounded-full flex items-center justify-center text-[#A9A5C7] hover:text-white absolute right-1.5 top-1/2 -translate-y-1/2"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </form>
          ) : null}

          {/* Default Mobile Brand Mark */}
          <div className={`${mobileSearchOpen ? 'hidden md:block' : 'block'} lg:hidden shrink-0`}>
            <BrandLogo onClick={() => handleNavigate('home')} />
          </div>

          {/* Desktop Back + Inline Search Input (md+) */}
          <div className="hidden md:flex items-center gap-3 flex-1 max-w-xl">
            <button
              type="button"
              onClick={() =>
                handleNavigate(
                  previousView && previousView !== activeView ? previousView : 'home'
                )
              }
              aria-label="Go back"
              className="w-9 h-9 rounded-xl bg-[#141126] hover:bg-[#1B1633] border border-white/[0.08] flex items-center justify-center text-[#A9A5C7] hover:text-white transition-colors shrink-0"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <form onSubmit={handleSearchFormSubmit} className="relative flex-1">
              <Search className="w-4 h-4 text-[#A9A5C7] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search artists, songs, albums..."
                className="w-full h-10 rounded-xl bg-[#141126] border border-white/[0.08] pl-10 pr-9 text-sm text-[#F8F9FF] placeholder-[#A9A5C7]/60 focus:outline-none focus:border-[#38BDF8] transition-colors"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => setSearchInput('')}
                  aria-label="Clear search"
                  className="w-7 h-7 rounded-full flex items-center justify-center text-[#A9A5C7] hover:text-white absolute right-1.5 top-1/2 -translate-y-1/2"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </form>
          </div>

          {/* Right Controls: Mobile Search, Install, Queue, Notifications & Account */}
          <div
            className={`${
              mobileSearchOpen ? 'hidden md:flex' : 'flex'
            } items-center gap-1.5 sm:gap-2 shrink-0`}
          >
            <button
              type="button"
              onClick={() => setMobileSearchOpen(true)}
              aria-label="Search music"
              className="md:hidden w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#141126] border border-white/[0.08] flex items-center justify-center text-[#A9A5C7] hover:text-white transition-colors shrink-0"
            >
              <Search className="w-4 h-4" />
            </button>

            <PWAInstallButton variant="compact" />

            <button
              type="button"
              onClick={() => setQueueDrawerOpen(!queueDrawerOpen)}
              aria-label="Toggle queue"
              className={`h-9 w-9 sm:h-10 sm:w-auto sm:px-3.5 rounded-xl inline-flex items-center justify-center gap-2 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                queueDrawerOpen
                  ? 'bg-[#8A2BE2]/20 border-[#8A2BE2]/45 text-[#F8F9FF]'
                  : 'bg-[#141126] border-white/[0.08] text-[#A9A5C7] hover:text-white'
              }`}
            >
              <ListMusic className="w-4 h-4" />
              <span className="hidden sm:inline">Queue</span>
            </button>

            {/* Activity & Notifications Area */}
            <div ref={notificationsRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setAccountMenuOpen(false);
                  setNotificationsOpen((o) => !o);
                }}
                aria-label="Notifications & Activity"
                className={`h-9 w-9 sm:h-10 sm:w-10 rounded-full inline-flex items-center justify-center border transition-colors shrink-0 ${
                  notificationsOpen
                    ? 'bg-[#8A2BE2]/20 border-[#8A2BE2]/45 text-[#F8F9FF]'
                    : 'bg-[#100D20] border-white/[0.08] text-[#A9A5C7] hover:text-white'
                }`}
              >
                <Bell className="w-4 h-4" />
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 top-12 w-72 sm:w-80 rounded-2xl bg-[#17132B] border border-white/[0.1] p-3 shadow-2xl z-50 space-y-2.5">
                  <div className="flex items-center justify-between pb-2 border-b border-white/[0.07]">
                    <span className="text-xs font-bold text-[#F8F9FF]">Activity</span>
                    <span className="text-[11px] text-[#A9A5C7]">
                      {allDownloadedTracks.length} offline · {continueListeningTracks.length} recent
                    </span>
                  </div>

                  {currentTrack && (
                    <div className="rounded-xl bg-[#100D20] border border-[#8A2BE2]/25 p-2.5 flex items-center gap-2.5">
                      <ArtworkImage
                        src={currentTrack.thumbnailUrl}
                        alt={currentTrack.title}
                        className="w-9 h-9 rounded-lg shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] text-[#D946EF] font-semibold">Now Playing</p>
                        <p className="text-xs font-medium text-[#F8F9FF] truncate">
                          {currentTrack.title}
                        </p>
                      </div>
                    </div>
                  )}

                  {toasts.length > 0 && (
                    <div className="space-y-1.5">
                      {toasts.slice(0, 3).map((t) => (
                        <div
                          key={`notif_${t.id}`}
                          className="rounded-xl bg-[#100D20] border border-white/[0.06] px-3 py-2"
                        >
                          <p className="text-xs font-medium text-[#F8F9FF] truncate">{t.title}</p>
                          {t.description && (
                            <p className="text-[11px] text-[#A9A5C7] truncate">{t.description}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setNotificationsOpen(false);
                        handleNavigate('history');
                      }}
                      className="min-h-[34px] px-3 rounded-xl bg-[#100D20] hover:bg-[#1A0B2E] border border-white/[0.07] text-xs font-medium text-[#F8F9FF] flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <History className="w-3.5 h-3.5 text-[#D946EF]" />
                      <span>History</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setNotificationsOpen(false);
                        handleNavigate('downloads');
                      }}
                      className="min-h-[34px] px-3 rounded-xl bg-[#100D20] hover:bg-[#1A0B2E] border border-white/[0.07] text-xs font-medium text-[#F8F9FF] flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Download className="w-3.5 h-3.5 text-[#D946EF]" />
                      <span>Downloads</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {accountSession.mode === 'guest' ? (
              <button
                type="button"
                onClick={() => openAuthModal('profiles')}
                className="h-9 sm:h-10 px-4 sm:px-5 rounded-full bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white text-xs font-bold hover:opacity-95 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 shadow-sm"
              >
                Device Account
              </button>
            ) : (
              <div ref={accountMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setNotificationsOpen(false);
                    setAccountMenuOpen((o) => !o);
                  }}
                  aria-label="Account menu"
                  className="h-9 sm:h-10 p-1 md:px-2.5 md:py-1 rounded-full bg-[#100D20] hover:bg-[#17132B] border border-white/10 flex items-center gap-2 text-xs font-medium text-[#F8F9FF] transition-colors whitespace-nowrap shrink-0"
                >
                  <span
                    className="w-7 h-7 rounded-full text-white flex items-center justify-center text-xs font-bold shrink-0"
                    style={{ backgroundColor: accountSession.avatarColor }}
                  >
                    {accountSession.displayName.charAt(0).toUpperCase()}
                  </span>
                  <span className="max-w-[110px] truncate hidden md:inline pr-1">
                    {accountSession.displayName}
                  </span>
                </button>

                {accountMenuOpen && (
                  <div className="absolute right-0 top-12 w-60 rounded-2xl bg-[#17132B] border border-white/10 py-1.5 shadow-2xl z-50">
                    <div className="px-3.5 py-2.5 border-b border-white/[0.06]">
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-semibold text-[#F8F9FF] truncate">
                          {accountSession.displayName}
                        </p>
                      </div>
                      <p className="text-[11px] text-[#A9A5C7] truncate mt-0.5 flex items-center gap-1">
                        {accountSession.mode === 'cloud' ? (
                          <Cloud className="w-3 h-3 text-[#D946EF] shrink-0" />
                        ) : (
                          <Smartphone className="w-3 h-3 text-[#D946EF] shrink-0" />
                        )}
                        <span className="truncate">
                          @{accountSession.handle} ·{' '}
                          {accountSession.mode === 'cloud' ? 'Cloud Sync' : 'Device Profile'}
                        </span>
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => openAuthModal('edit-profile')}
                      className="w-full px-3.5 py-2.5 text-left text-xs font-medium text-[#F8F9FF] hover:bg-white/[0.06] flex items-center gap-2.5 transition-colors"
                    >
                      <Edit3 className="w-3.5 h-3.5 text-[#A9A5C7]" />
                      <span>Edit Profile</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openAuthModal('profiles')}
                      className="w-full px-3.5 py-2.5 text-left text-xs font-medium text-[#F8F9FF] hover:bg-white/[0.06] flex items-center gap-2.5 transition-colors"
                    >
                      <Users className="w-3.5 h-3.5 text-[#A9A5C7]" />
                      <span>Switch Profile</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        handleNavigate('settings');
                      }}
                      className="w-full px-3.5 py-2.5 text-left text-xs font-medium text-[#F8F9FF] hover:bg-white/[0.06] flex items-center gap-2.5 transition-colors"
                    >
                      <Settings className="w-3.5 h-3.5 text-[#A9A5C7]" />
                      <span>Settings</span>
                    </button>

                    <div className="my-1 border-t border-white/[0.06]" />

                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="w-full px-3.5 py-2.5 text-left text-xs font-medium text-rose-400 hover:bg-rose-500/10 flex items-center gap-2.5 transition-colors"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Log out</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        {/* Central Content + Optional Right Queue Drawer */}
        <div className="flex-1 flex min-w-0 min-h-0 overflow-hidden">
          <main
            ref={mainScrollRef}
            className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden"
          >
            <div
              className={`w-full min-w-0 max-w-6xl mx-auto px-4 sm:px-8 py-6 sm:py-8 grid grid-cols-1 gap-6 ${
                currentTrack ? 'pb-40 lg:pb-32' : 'pb-24 lg:pb-12'
              }`}
            >
              {activeView === 'home' && (
                <HomeView
                  isConnected={isConnected}
                  userDisplayName={
                    accountSession.mode === 'guest' ? null : accountSession.displayName
                  }
                  homeFeeds={homeFeeds}
                  isLoadingHomeFeeds={isLoadingHomeFeeds}
                  homeFeedsError={homeFeedsError}
                  tasteProfile={tasteProfile}
                  forYouFeed={forYouFeed}
                  isLoadingForYou={isLoadingForYou}
                  forYouError={forYouError}
                  selectedCategory={selectedHomeCategory}
                  categoryTracks={categoryTracks}
                  isLoadingCategory={isLoadingCategory}
                  recentlyPlayed={continueListeningTracks}
                  playlists={allPlaylists}
                  likedTracks={allLikedTracks}
                  downloadedTracks={allDownloadedTracks}
                  isTrackLiked={isTrackLiked}
                  isTrackDownloaded={isTrackDownloaded}
                  onOpenAuth={(tab = 'profiles') => openAuthModal(tab)}
                  onNavigate={handleNavigate}
                  onSelectCategory={handleSelectHomeCategory}
                  onRefreshForYou={handleRefreshForYou}
                  onRetryHomeFeeds={loadHomeCatalogFeeds}
                  onRetryCategory={() =>
                    handleSelectHomeCategory(selectedHomeCategory, true)
                  }
                  onPlayArtistMix={handlePlayArtistMix}
                  onOpenArtist={handleOpenArtist}
                  onOpenPlaylist={handleOpenPlaylist}
                  onCreatePlaylistClick={() =>
                    setPlaylistModalState({ open: true, mode: 'create' })
                  }
                  onSelectMood={handleSelectMood}
                  onToggleLike={handleToggleLike}
                  onAddToPlaylist={(track) => setTrackForPlaylistPicker(track)}
                  onDownloadTrack={handleDownloadTrack}
                  onRemoveFromRecent={(track) => removeFromRecentlyPlayed(track)}
                />
              )}

              {activeView === 'explore' && (
                <ExploreView
                  selectedMood={selectedMood}
                  moodTracks={moodTracks}
                  isLoadingMood={isLoadingMood}
                  homeFeeds={homeFeeds}
                  forYouTracks={
                    forYouFeed.recommended.length > 0
                      ? forYouFeed.recommended
                      : homeFeeds.featured
                  }
                  isTrackLiked={isTrackLiked}
                  isTrackDownloaded={isTrackDownloaded}
                  onSelectMood={handleSelectMood}
                  onOpenArtist={handleOpenArtist}
                  onNavigate={handleNavigate}
                  onToggleLike={handleToggleLike}
                  onAddToPlaylist={(track) => setTrackForPlaylistPicker(track)}
                  onDownloadTrack={handleDownloadTrack}
                />
              )}

              {activeView === 'search' && (
                <div className="w-full min-w-0 space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-4 min-w-0">
                    <div className="min-w-0">
                      <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F8F9FF] tracking-tight break-words">
                        {submittedQuery ? `Results for "${submittedQuery}"` : 'Search'}
                      </h1>
                      <p className="text-xs sm:text-sm text-[#A9A5C7] mt-1">
                        Songs, artists, and studio releases
                      </p>
                    </div>

                    {searchResults.length > 0 && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => playTrack(searchResults[0], searchResults)}
                          className="min-h-[40px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shadow-md"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>Play Top Result</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const idx = Math.floor(Math.random() * searchResults.length);
                            if (!isShuffled) toggleShuffle();
                            playTrack(searchResults[idx], searchResults);
                          }}
                          className="min-h-[40px] px-4 py-2 rounded-xl bg-[#17132B] hover:bg-[#1A0B2E] border border-white/[0.08] text-[#F8F9FF] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <Shuffle className="w-3.5 h-3.5 text-[#D946EF]" />
                          <span>Shuffle</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {isSearching ? (
                    <TrackCardGridSkeleton count={10} columns={5} />
                  ) : searchResults.length === 0 ? (
                    <div className="w-full min-w-0 rounded-2xl bg-[#141126] border border-white/[0.08] p-10 text-center space-y-3">
                      <p className="text-sm text-[#A9A5C7]">
                        {submittedQuery
                          ? `No playable songs found for "${submittedQuery}".`
                          : 'Search for any song, artist, or album above.'}
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 w-full min-w-0">
                      {searchResults.map((track) => (
                        <TrackCard
                          key={track.id}
                          track={track}
                          contextQueue={searchResults}
                          isLiked={isTrackLiked(track)}
                          isDownloaded={isTrackDownloaded(track)}
                          onToggleLike={handleToggleLike}
                          onAddToPlaylist={(t) => setTrackForPlaylistPicker(t)}
                          onDownloadTrack={handleDownloadTrack}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activeView === 'liked' && (
                <LikedMusicView
                  isConnected={isConnected}
                  likedTracks={allLikedTracks}
                  playlistsCount={allPlaylists.length}
                  downloadedCount={allDownloadedTracks.length}
                  isLoading={isLoadingLiked}
                  isTrackDownloaded={isTrackDownloaded}
                  onOpenAuth={(tab = 'profiles') => openAuthModal(tab)}
                  onNavigate={handleNavigate}
                  onOpenArtist={handleOpenArtist}
                  onRequestUnlikeTrack={(track) =>
                    setConfirmAction({ type: 'unlike-track', track })
                  }
                  onAddToPlaylist={(track) => setTrackForPlaylistPicker(track)}
                  onDownloadTrack={handleDownloadTrack}
                />
              )}

              {activeView === 'history' && (
                <HistoryView
                  recentlyPlayed={continueListeningTracks}
                  isTrackLiked={isTrackLiked}
                  isTrackDownloaded={isTrackDownloaded}
                  onNavigate={handleNavigate}
                  onOpenArtist={handleOpenArtist}
                  onToggleLike={handleToggleLike}
                  onAddToPlaylist={(track) => setTrackForPlaylistPicker(track)}
                  onDownloadTrack={handleDownloadTrack}
                  onRemoveFromRecent={(track) => removeFromRecentlyPlayed(track)}
                  onRequestClearHistory={() => setConfirmAction({ type: 'clear-history' })}
                />
              )}

              {activeView === 'artists' && (
                <ArtistsView
                  likedTracksCount={allLikedTracks.length}
                  recentlyPlayed={continueListeningTracks}
                  likedTracks={allLikedTracks}
                  onNavigate={handleNavigate}
                  onOpenArtist={handleOpenArtist}
                  onPlayArtistMix={handlePlayArtistMix}
                />
              )}

              {activeView === 'artist-detail' && selectedArtist && (
                <ArtistDetailView
                  artistName={selectedArtist.name}
                  artistImageUrl={selectedArtist.imageUrl}
                  tracks={artistDetailTracks}
                  isLoading={isLoadingArtistDetail}
                  isTrackLiked={isTrackLiked}
                  isTrackDownloaded={isTrackDownloaded}
                  onBack={() => handleNavigate('artists')}
                  onOpenArtist={handleOpenArtist}
                  onToggleLike={handleToggleLike}
                  onAddToPlaylist={(track) => setTrackForPlaylistPicker(track)}
                  onDownloadTrack={handleDownloadTrack}
                />
              )}

              {activeView === 'playlists' && (
                <PlaylistsGridView
                  playlists={allPlaylists}
                  isLoading={isLoadingPlaylists}
                  onOpenPlaylist={handleOpenPlaylist}
                  onOpenArtistsTab={() => handleNavigate('artists')}
                  onCreateNewClick={() =>
                    setPlaylistModalState({ open: true, mode: 'create' })
                  }
                  onEditPlaylistClick={(pl) =>
                    setPlaylistModalState({ open: true, mode: 'edit', target: pl })
                  }
                  onDeletePlaylistClick={(pl) =>
                    setConfirmAction({ type: 'delete-playlist', playlist: pl })
                  }
                />
              )}

              {activeView === 'playlist-detail' && selectedPlaylist && (
                <PlaylistDetailView
                  playlist={selectedPlaylist}
                  tracks={playlistTracks}
                  suggestedTracks={suggestedCatalogTracks}
                  likedTracks={allLikedTracks}
                  localTracks={allDownloadedTracks}
                  isLoading={isLoadingPlaylistDetail}
                  isTrackLiked={isTrackLiked}
                  isTrackDownloaded={isTrackDownloaded}
                  onBack={() => handleNavigate('playlists')}
                  onEditPlaylist={(pl) =>
                    setPlaylistModalState({ open: true, mode: 'edit', target: pl })
                  }
                  onDeletePlaylist={(pl) =>
                    setConfirmAction({ type: 'delete-playlist', playlist: pl })
                  }
                  onToggleLike={handleToggleLike}
                  onAddToPlaylist={(track) => setTrackForPlaylistPicker(track)}
                  onDownloadTrack={handleDownloadTrack}
                  onQuickAddSongToCurrentPlaylist={handleQuickAddSongToCurrentPlaylist}
                  onRequestRemoveFromPlaylist={(track) =>
                    setConfirmAction({
                      type: 'remove-playlist-item',
                      track,
                      playlist: selectedPlaylist,
                    })
                  }
                />
              )}

              {activeView === 'downloads' && (
                <DownloadsVaultView
                  downloadedTracks={allDownloadedTracks}
                  isImporting={isImportingLocal}
                  isTrackLiked={isTrackLiked}
                  onToggleLike={handleToggleLike}
                  onAddToPlaylist={(track) => setTrackForPlaylistPicker(track)}
                  onImportFiles={handleImportLocalFiles}
                  onRequestRemoveDownload={(track) =>
                    setConfirmAction({ type: 'remove-download', track })
                  }
                  onExportLocal={handleExportLocal}
                  onUpdateLocalMetadata={handleUpdateLocalMeta}
                  onDownloadTrack={handleDownloadTrack}
                />
              )}

              {activeView === 'settings' && (
                <SettingsView
                  accountSession={accountSession}
                  hasCustomLibraryItems={
                    savedPlaylists.length > 0 || savedLikedTracks.length > 0
                  }
                  hasLocalDownloads={allDownloadedTracks.length > 0}
                  onOpenAuth={(tab) => openAuthModal(tab)}
                  onSignOut={handleSignOut}
                  onOpenArtistsTab={() => handleNavigate('artists')}
                  onRequestClearHistory={() => setConfirmAction({ type: 'clear-history' })}
                  onRequestResetLocalLibrary={() =>
                    setConfirmAction({ type: 'reset-local-library' })
                  }
                  onRequestClearDownloads={() =>
                    setConfirmAction({ type: 'clear-local-downloads' })
                  }
                />
              )}
            </div>
          </main>

          {/* Right Studio Rail: Up Next Queue Drawer or Persistent Now Playing Panel */}
          {!queueDrawerOpen && (
            <NowPlayingPanel
              recentlyPlayed={continueListeningTracks}
              fallbackTracks={
                forYouFeed.recommended.length > 0
                  ? forYouFeed.recommended
                  : homeFeeds.featured
              }
              isCurrentTrackLiked={isCurrentTrackLiked}
              isCurrentTrackDownloaded={isCurrentTrackDownloaded}
              isDownloadingCurrent={isDownloadingCurrent}
              onToggleCurrentLike={() => currentTrack && handleToggleLike(currentTrack)}
              onDownloadCurrentTrack={() =>
                currentTrack && handleDownloadTrack(currentTrack)
              }
              onNavigate={handleNavigate}
              onOpenArtist={(name) => handleOpenArtist(name)}
            />
          )}
          <QueueDrawer />
        </div>
      </div>

      {/* Docked Bottom Player Bar */}
      <PlayerBar
        isCurrentTrackLiked={isCurrentTrackLiked}
        isCurrentTrackDownloaded={isCurrentTrackDownloaded}
        isDownloadingCurrent={isDownloadingCurrent}
        canManageYoutube={true}
        onToggleCurrentLike={() => currentTrack && handleToggleLike(currentTrack)}
        onDownloadCurrentTrack={() => currentTrack && handleDownloadTrack(currentTrack)}
      />

      {/* Mobile & Tablet Bottom Navigation Bar */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 min-h-[60px] pb-[env(safe-area-inset-bottom)] z-40 bg-[#100D20]/95 backdrop-blur-xl border-t border-white/[0.08] grid grid-cols-6 items-center px-0.5">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = isNavItemActive(item.id);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigate(item.id)}
              className={`min-h-[48px] flex flex-col items-center justify-center transition-colors ${
                active ? 'text-[#D946EF]' : 'text-[#A9A5C7] hover:text-[#F8F9FF]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-medium mt-1 whitespace-nowrap">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Expandable Full-Screen Now Playing Sheet */}
      <ExpandedPlayerSheet
        isCurrentTrackLiked={isCurrentTrackLiked}
        isCurrentTrackDownloaded={isCurrentTrackDownloaded}
        isDownloadingCurrent={isDownloadingCurrent}
        canManageYoutube={true}
        onToggleCurrentLike={() => currentTrack && handleToggleLike(currentTrack)}
        onDownloadCurrentTrack={() => currentTrack && handleDownloadTrack(currentTrack)}
        onSaveMp3ToDevice={handleSaveMp3ToDevice}
        onAddTrackToPlaylist={(track) => setTrackForPlaylistPicker(track)}
        onOpenArtist={(name) => handleOpenArtist(name)}
      />

      <OfflineIndicator hasPlayer={Boolean(currentTrack)} />
      <PWAUpdateBanner hasPlayer={Boolean(currentTrack)} />

      {/* Standalone Velo Tune Device Account Modal */}
      <AuthModal
        open={authModalState.open}
        initialTab={authModalState.tab}
        activeSession={accountSession}
        localProfiles={localProfiles}
        onClose={() => setAuthModalState((s) => ({ ...s, open: false }))}
        onSelectLocalProfile={handleSelectLocalProfile}
        onCreateLocalProfile={handleCreateLocalProfile}
        onDeleteLocalProfile={handleDeleteLocalProfile}
        onSaveProfileEdit={handleSaveProfileEdit}
      />

      {/* Add Track to Playlist Picker Modal (z-[90]) */}
      <AddToPlaylistPickerModal
        open={Boolean(trackForPlaylistPicker)}
        track={trackForPlaylistPicker}
        playlists={allPlaylists}
        isAddingId={addingToPlaylistId}
        onClose={() => setTrackForPlaylistPicker(null)}
        onSelectPlaylist={handleSelectPlaylistForTrack}
        onCreateNewClick={() => setPlaylistModalState({ open: true, mode: 'create' })}
      />

      {/* Playlist Create / Edit Modal (z-[100]) */}
      <PlaylistFormModal
        open={playlistModalState.open}
        mode={playlistModalState.mode}
        initialTitle={playlistModalState.target?.title || ''}
        initialDescription={playlistModalState.target?.description || ''}
        isSubmitting={isSavingPlaylist}
        onClose={() => setPlaylistModalState({ open: false, mode: 'create' })}
        onSubmit={handleSavePlaylistModal}
      />

      {/* Mandatory Confirmation Dialog for Destructive Operations */}
      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={confirmDialogCopy.title}
        description={confirmDialogCopy.description}
        confirmLabel={confirmDialogCopy.label}
        isLoading={isConfirmLoading}
        onCancel={() => setConfirmAction(null)}
        onConfirm={handleConfirmDestructiveAction}
      />

      {/* First-Time & Editable Music Taste Q&A Onboarding Modal */}
      <TasteOnboardingModal
        open={tasteOnboardingOpen}
        onClose={() => setTasteOnboardingOpen(false)}
      />

      {/* Responsive Mobile-Safe Toast Notifications */}
      {toasts.length > 0 && (
        <div
          className={`fixed left-4 right-4 sm:left-auto sm:right-5 sm:w-[350px] z-[85] flex flex-col gap-2 pointer-events-none ${
            currentTrack ? 'bottom-[138px] lg:bottom-24' : 'bottom-[74px] lg:bottom-6'
          }`}
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              onClick={() => dismissToast(t.id)}
              className="pointer-events-auto rounded-2xl bg-[#17132B] border border-white/12 px-4 py-3 shadow-2xl flex items-start gap-3 cursor-pointer"
            >
              {t.variant === 'error' ? (
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-[#D946EF] shrink-0 mt-0.5" />
              )}
              <div className="min-w-0 flex-1 break-words">
                <p className="text-xs font-semibold text-[#F8F9FF]">{t.title}</p>
                {t.description && (
                  <p className="text-xs text-[#A9A5C7] mt-0.5 leading-snug break-words">
                    {t.description}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PlayerProvider>
        <VeloTuneWorkspace />
      </PlayerProvider>
    </ErrorBoundary>
  );
}
