import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import {
  INITIAL_QUEUE_STATE,
  queueReducer,
  resolveSafePlayerOrigin,
  safeInvokePlayerMethod,
} from '../utils/playerQueue';
import {
  AppSettings,
  AudioEnhancementSettings,
  PreferredArtistItem,
  RepeatMode,
  SongLyricsPayload,
  ToastMessage,
  UnifiedTrack,
  UserTastePreferences,
} from '../types/music';
import {
  findLocalTrackByVideoIdOrSig,
  getLocalAudioObjectUrl,
  getLocalTrackLyrics,
  measureLocalTrackLoudnessLufs,
  revokeScopedObjectUrls,
  saveLocalTrackLyrics,
} from '../services/localVault';
import {
  clearRecentlyPlayedTracks,
  getRecentlyPlayedTracks,
  recordRecentlyPlayedTrack,
  removeRecentlyPlayedTrack,
} from '../services/localLibrary';
import {
  fetchTrackLoudnessLufs,
  fetchTrackLyrics,
  searchAlternativePlayableTrack,
  searchPublicCatalogMusic,
} from '../services/youtubeApi';
import { getTrackSignature } from '../utils/formatters';
import {
  DynamicThemePalette,
  applyPaletteToDocument,
  buildPaletteFromHex,
  extractPaletteFromArtwork,
} from '../utils/colorExtractor';
import {
  DEFAULT_AUDIO_ENHANCEMENT,
  EQ_BANDS,
  computeEffectiveStreamVolume,
  computeTrackNormalizationGainDb,
  sanitizeAudioEnhancement,
} from '../utils/audioEqualizer';
import {
  loadTastePreferences,
  resolveGenreSearchPhrases,
  saveTastePreferences,
} from '../utils/tasteProfile';
import { ensureAutoDeviceLogin } from '../services/auth';
import {
  normalizeScopeKey,
  safeJsonParse,
  sanitizeDisplayUrl,
  sanitizeHexColor,
} from '../utils/security';

declare global {
  interface Window {
    YT?: any;
    onYouTubeIframeAPIReady?: () => void;
  }
}

interface PlayerContextValue {
  queue: UnifiedTrack[];
  currentIndex: number;
  currentTrack: UnifiedTrack | null;
  isPlaying: boolean;
  isBuffering: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  repeatMode: RepeatMode;
  isShuffled: boolean;
  playbackRate: number;
  sleepTimerRemainingSec: number | null;
  playerExpanded: boolean;
  playerSideTab: 'queue' | 'lyrics';
  queueDrawerOpen: boolean;
  palette: DynamicThemePalette;
  settings: AppSettings;
  updateSettings: (partial: Partial<AppSettings>) => void;
  updateAudioEnhancement: (partial: Partial<AudioEnhancementSettings>) => void;
  tastePreferences: UserTastePreferences;
  tasteMutationVersion: number;
  updateTastePreferences: (partial: Partial<UserTastePreferences>) => void;
  replaceTastePreferences: (next: UserTastePreferences, scopeKey?: string) => void;
  togglePreferredArtist: (artist: { name: string; imageUrl?: string; genreTag?: string }) => boolean;
  isArtistPreferred: (artistName: string) => boolean;
  tasteOnboardingOpen: boolean;
  setTasteOnboardingOpen: (open: boolean) => void;
  activeTrackLoudnessLufs: number | null;
  activeTrackNormalizationDb: number;
  sampleAudioSpectrum: () => Uint8Array | null;
  recentlyPlayed: UnifiedTrack[];
  removeFromRecentlyPlayed: (track: UnifiedTrack) => Promise<void>;
  clearRecentlyPlayed: () => Promise<void>;
  syncAccountScope: (scopeKey: string) => void;
  lyrics: SongLyricsPayload | null;
  isLoadingLyrics: boolean;
  isAutoQueueLoading: boolean;
  toasts: ToastMessage[];

  playTrack: (track: UnifiedTrack, contextQueue?: UnifiedTrack[]) => void;
  togglePlayPause: () => void;
  playNext: () => void;
  playPrevious: () => void;
  seekTo: (seconds: number) => void;
  setVolume: (vol: number) => void;
  toggleMute: () => void;
  cycleRepeatMode: () => void;
  toggleShuffle: () => void;
  setPlaybackRate: (rate: number) => void;
  setSleepTimerMinutes: (minutes: number | null) => void;
  setPlayerExpanded: (expanded: boolean) => void;
  setPlayerSideTab: (tab: 'queue' | 'lyrics') => void;
  setQueueDrawerOpen: (open: boolean) => void;

  playQueueAtIndex: (index: number) => void;
  addTrackPlayNext: (track: UnifiedTrack) => void;
  addTrackToEndOfQueue: (track: UnifiedTrack) => void;
  removeQueueItemAtIndex: (index: number) => void;
  moveQueueItem: (fromIndex: number, toIndex: number) => void;
  clearQueue: () => void;

  pushToast: (title: string, description?: string, variant?: ToastMessage['variant']) => void;
  dismissToast: (id: string) => void;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);

const SETTINGS_STORAGE_KEY = 'sonara_settings_v2';
const LEGACY_CADENZA_SETTINGS_KEY = 'cadenza_settings_v1';
const LEGACY_SONARA_SETTINGS_KEY = 'sonara_settings_v1';
const LEGACY_SETTINGS_STORAGE_KEY = 'velotune_settings_v1';

const DEFAULT_SETTINGS: AppSettings = {
  dynamicColors: true,
  accentPresetHex: '#8a2be2',
  autoplayEndlessQueue: true,
  audioEnhancement: DEFAULT_AUDIO_ENHANCEMENT,
};

function getScopedSettingsKey(scopeKey?: string): string {
  const scope = normalizeScopeKey(scopeKey);
  return scope === 'guest' ? SETTINGS_STORAGE_KEY : `${SETTINGS_STORAGE_KEY}_${scope}`;
}

function purgeLegacyLocalSettings(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(SETTINGS_STORAGE_KEY);
    window.localStorage.removeItem(LEGACY_CADENZA_SETTINGS_KEY);
    window.localStorage.removeItem(LEGACY_SONARA_SETTINGS_KEY);
    window.localStorage.removeItem(LEGACY_SETTINGS_STORAGE_KEY);
  } catch {
    // Ignore storage cleanup errors
  }
}

function saveScopedSettings(next: AppSettings, scopeKey?: string): void {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.setItem(getScopedSettingsKey(scopeKey), JSON.stringify(next));
    }
    purgeLegacyLocalSettings();
  } catch {
    // Ignore storage write errors
  }
}

function loadInitialSettings(scopeKey?: string): AppSettings {
  try {
    const key = getScopedSettingsKey(scopeKey);
    const session = typeof window !== 'undefined' ? window.sessionStorage : null;
    const local = typeof window !== 'undefined' ? window.localStorage : null;
    let raw = session?.getItem(key) || null;
    if (!raw && local) {
      raw =
        local.getItem(key) ||
        local.getItem(SETTINGS_STORAGE_KEY) ||
        local.getItem(LEGACY_CADENZA_SETTINGS_KEY) ||
        local.getItem(LEGACY_SONARA_SETTINGS_KEY) ||
        local.getItem(LEGACY_SETTINGS_STORAGE_KEY);
      if (raw && session) {
        session.setItem(key, raw);
      }
      purgeLegacyLocalSettings();
    }
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = safeJsonParse<Record<string, unknown>>(raw);
    if (!parsed || typeof parsed !== 'object') return DEFAULT_SETTINGS;
    const savedHex = sanitizeHexColor(parsed.accentPresetHex, DEFAULT_SETTINGS.accentPresetHex);
    const resolvedHex =
      savedHex.toLowerCase() === '#10b981' || savedHex.toLowerCase() === '#f43f5e'
        ? DEFAULT_SETTINGS.accentPresetHex
        : savedHex;
    return {
      dynamicColors:
        typeof parsed.dynamicColors === 'boolean'
          ? parsed.dynamicColors
          : DEFAULT_SETTINGS.dynamicColors,
      accentPresetHex: resolvedHex,
      autoplayEndlessQueue:
        typeof parsed.autoplayEndlessQueue === 'boolean'
          ? parsed.autoplayEndlessQueue
          : DEFAULT_SETTINGS.autoplayEndlessQueue,
      audioEnhancement: sanitizeAudioEnhancement(
        parsed.audioEnhancement as Partial<AudioEnhancementSettings> | undefined
      ),
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function getTrackLoudnessCacheKey(track: UnifiedTrack | null | undefined): string | null {
  if (!track) return null;
  if (track.source === 'local' && track.localBlobKey) {
    return `local:${track.localBlobKey}`;
  }
  return `yt:${getTrackSignature(track.title, track.artist)}`;
}

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const [{ queue, currentIndex }, dispatchQueue] = useReducer(
    queueReducer,
    INITIAL_QUEUE_STATE
  );
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isBuffering, setIsBuffering] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const playbackProgressRef = useRef<{ currentTime: number; duration: number }>({
    currentTime: 0,
    duration: 0,
  });
  playbackProgressRef.current = { currentTime, duration };
  const [volume, setVolumeState] = useState<number>(85);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [isShuffled, setIsShuffled] = useState<boolean>(false);
  const [playbackRate, setPlaybackRateState] = useState<number>(1);
  const [sleepTimerEndsAt, setSleepTimerEndsAt] = useState<number | null>(null);
  const [sleepTimerRemainingSec, setSleepTimerRemainingSec] = useState<number | null>(null);
  const initialDeviceScope = useMemo(() => ensureAutoDeviceLogin().profile.id, []);
  const activeScopeKeyRef = useRef<string>(initialDeviceScope);
  const [settings, setSettings] = useState<AppSettings>(() =>
    loadInitialSettings(initialDeviceScope)
  );
  const [playerExpanded, setPlayerExpandedState] = useState<boolean>(false);
  const [playerSideTab, setPlayerSideTab] = useState<'queue' | 'lyrics'>('queue');
  const [queueDrawerOpen, setQueueDrawerOpen] = useState<boolean>(false);
  const [palette, setPalette] = useState<DynamicThemePalette>(() =>
    buildPaletteFromHex(loadInitialSettings(initialDeviceScope).accentPresetHex)
  );
  const [recentlyPlayed, setRecentlyPlayed] = useState<UnifiedTrack[]>([]);
  const [tastePreferences, setTastePreferences] = useState<UserTastePreferences>(() =>
    loadTastePreferences(initialDeviceScope)
  );
  const [tasteMutationVersion, setTasteMutationVersion] = useState<number>(0);
  const tasteScopeKeyRef = useRef<string | undefined>(initialDeviceScope);
  const [tasteOnboardingOpen, setTasteOnboardingOpen] = useState<boolean>(
    () => !loadTastePreferences(initialDeviceScope).onboardingCompleted
  );
  const [lyrics, setLyrics] = useState<SongLyricsPayload | null>(null);
  const [isLoadingLyrics, setIsLoadingLyrics] = useState<boolean>(false);
  const [isAutoQueueLoading, setIsAutoQueueLoading] = useState<boolean>(false);
  const [activeTrackLoudnessLufs, setActiveTrackLoudnessLufs] = useState<number | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const webAudioGraphRef = useRef<{
    ctx: AudioContext;
    preamp: GainNode;
    bands: BiquadFilterNode[];
    bassBoost: BiquadFilterNode;
    vocalClarity: BiquadFilterNode;
    compressor: DynamicsCompressorNode;
    analyser: AnalyserNode;
    spectrumBuffer: Uint8Array<ArrayBuffer>;
  } | null>(null);
  const ytHostRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<any>(null);
  const ytReadyRef = useRef<boolean>(false);
  const ytLoadFailedRef = useRef<boolean>(false);
  const ytInitTimeoutRef = useRef<number | null>(null);
  const errorSkipTimeoutRef = useRef<number | null>(null);
  const pendingYtVideoIdRef = useRef<string | null>(null);
  const fallbackAttemptedSetRef = useRef<Set<string>>(new Set());
  const isFetchingEndlessRef = useRef<boolean>(false);
  const lyricsCacheRef = useRef<Map<string, SongLyricsPayload>>(new Map());
  const trackLoudnessMapRef = useRef<Map<string, number | null>>(new Map());
  const outgoingCrossfadeLufsRef = useRef<number | null>(null);

  // Crossfade Transition State Refs
  const crossfadeGainMultiplierRef = useRef<number>(1);
  const crossfadeIntervalRef = useRef<number | null>(null);
  const outgoingTailAudioRef = useRef<HTMLAudioElement | null>(null);
  const outgoingCrossfadeEngineRef = useRef<'youtube' | 'local' | null>(null);
  const pendingFadeInDurationSecRef = useRef<number>(0);
  const crossfadeTriggeredTrackKeyRef = useRef<string | null>(null);

  const currentTrack =
    currentIndex >= 0 && currentIndex < queue.length ? queue[currentIndex] : null;

  const stateRef = useRef({
    queue,
    currentIndex,
    currentTrack,
    repeatMode,
    isShuffled,
    volume,
    isMuted,
    playbackRate,
    settings,
    recentlyPlayed,
    tastePreferences,
  });

  useEffect(() => {
    stateRef.current = {
      queue,
      currentIndex,
      currentTrack,
      repeatMode,
      isShuffled,
      volume,
      isMuted,
      playbackRate,
      settings,
      recentlyPlayed,
      tastePreferences,
    };
  }, [
    queue,
    currentIndex,
    currentTrack,
    repeatMode,
    isShuffled,
    volume,
    isMuted,
    playbackRate,
    settings,
    recentlyPlayed,
    tastePreferences,
  ]);

  const updateSettings = useCallback((partial: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...partial };
      saveScopedSettings(next, activeScopeKeyRef.current);
      return next;
    });
  }, []);

  const updateTastePreferences = useCallback((partial: Partial<UserTastePreferences>) => {
    setTastePreferences((prev) => {
      const next: UserTastePreferences = { ...prev, ...partial };
      saveTastePreferences(next, tasteScopeKeyRef.current);
      return next;
    });
    setTasteMutationVersion((v) => v + 1);
  }, []);

  const replaceTastePreferences = useCallback(
    (next: UserTastePreferences, scopeKey?: string) => {
      if (scopeKey !== undefined) {
        tasteScopeKeyRef.current = scopeKey;
      }
      setTastePreferences(next);
      saveTastePreferences(next, scopeKey ?? tasteScopeKeyRef.current);
    },
    []
  );

  const isArtistPreferred = useCallback(
    (artistName: string): boolean => {
      const target = artistName.trim().toLowerCase();
      if (!target) return false;
      return tastePreferences.preferredArtists.some(
        (item) => item.name.trim().toLowerCase() === target
      );
    },
    [tastePreferences.preferredArtists]
  );

  const togglePreferredArtist = useCallback(
    (artist: { name: string; imageUrl?: string; genreTag?: string }): boolean => {
      const cleanName = artist.name.trim();
      if (!cleanName) return false;
      const target = cleanName.toLowerCase();
      let nowPreferred = false;

      setTastePreferences((prev) => {
        const exists = prev.preferredArtists.some(
          (a) => a.name.trim().toLowerCase() === target
        );
        let nextArtists: PreferredArtistItem[];
        if (exists) {
          nowPreferred = false;
          nextArtists = prev.preferredArtists.filter(
            (a) => a.name.trim().toLowerCase() !== target
          );
        } else {
          nowPreferred = true;
          nextArtists = [
            {
              name: cleanName.slice(0, 80),
              imageUrl:
                sanitizeDisplayUrl(artist.imageUrl, '', {
                  allowRelative: true,
                  allowSafeDataImage: true,
                }) || undefined,
              genreTag: artist.genreTag ? artist.genreTag.trim().slice(0, 48) : undefined,
              addedAt: Date.now(),
            },
            ...prev.preferredArtists,
          ];
        }
        const next: UserTastePreferences = {
          ...prev,
          preferredArtists: nextArtists,
        };
        saveTastePreferences(next, tasteScopeKeyRef.current);
        return next;
      });

      setTasteMutationVersion((v) => v + 1);
      return nowPreferred;
    },
    []
  );

  const updateAudioEnhancement = useCallback((partial: Partial<AudioEnhancementSettings>) => {
    setSettings((prev) => {
      const mergedEnhancement = sanitizeAudioEnhancement({
        ...prev.audioEnhancement,
        ...partial,
      });
      const next: AppSettings = {
        ...prev,
        audioEnhancement: mergedEnhancement,
      };
      saveScopedSettings(next, activeScopeKeyRef.current);
      return next;
    });
  }, []);

  const resolveTrackLufsFromRef = useCallback(
    (track: UnifiedTrack | null | undefined): number | null => {
      const key = getTrackLoudnessCacheKey(track);
      if (!key || !trackLoudnessMapRef.current.has(key)) return null;
      return trackLoudnessMapRef.current.get(key) ?? null;
    },
    []
  );

  const measureOrFetchTrackLufs = useCallback(async (track: UnifiedTrack): Promise<number | null> => {
    const key = getTrackLoudnessCacheKey(track);
    if (!key) return null;
    if (trackLoudnessMapRef.current.has(key)) {
      return trackLoudnessMapRef.current.get(key) ?? null;
    }

    let measured: number | null = null;
    if (track.source === 'local' && track.localBlobKey) {
      measured = await measureLocalTrackLoudnessLufs(
        track.localBlobKey,
        activeScopeKeyRef.current
      );
    } else if (track.source === 'youtube') {
      measured = await fetchTrackLoudnessLufs(track.title, track.artist);
    }

    trackLoudnessMapRef.current.set(key, measured);
    return measured;
  }, []);

  const applyDspParametersToGraph = useCallback(
    (enhancement: AudioEnhancementSettings, measuredLufs?: number | null) => {
      const graph = webAudioGraphRef.current;
      if (!graph) return;
      const now = graph.ctx.currentTime;
      const eqActive = enhancement.enabled;
      const normActive = enhancement.loudnessNormalization;

      // Anti-clipping headroom compensation when heavy EQ boosts are active
      const maxPositiveBand = eqActive ? Math.max(0, ...enhancement.bands) : 0;
      const extraBassDb = eqActive ? (enhancement.bassBoost / 100) * 7.5 : 0;
      const extraClarityDb = eqActive ? (enhancement.vocalClarity / 100) * 5.0 : 0;
      const autoHeadroomCutDb = eqActive
        ? Math.max(0, (maxPositiveBand + extraBassDb * 0.5 - 4) * 0.35)
        : 0;

      const eqPreampDb = eqActive ? enhancement.preampDb - autoHeadroomCutDb : 0;
      const normGainDb = normActive
        ? computeTrackNormalizationGainDb(measuredLufs, enhancement)
        : 0;

      const netPreampDb = eqPreampDb + normGainDb;
      const linearPreamp = Math.pow(10, Math.max(-14, Math.min(9.5, netPreampDb)) / 20);
      graph.preamp.gain.setTargetAtTime(linearPreamp, now, 0.03);

      graph.bands.forEach((node, idx) => {
        const targetGain = eqActive ? enhancement.bands[idx] || 0 : 0;
        node.gain.setTargetAtTime(targetGain, now, 0.025);
      });

      graph.bassBoost.gain.setTargetAtTime(extraBassDb, now, 0.025);
      graph.vocalClarity.gain.setTargetAtTime(extraClarityDb, now, 0.025);

      if (normActive) {
        // Transparent safety dynamics leveler so normalized boosts never clip above 0 dBFS
        graph.compressor.threshold.setTargetAtTime(-16, now, 0.03);
        graph.compressor.knee.setTargetAtTime(18, now, 0.03);
        graph.compressor.ratio.setTargetAtTime(3.2, now, 0.03);
      } else {
        // Transparent 1:1 pass-through when Normalize Audio Volume is off
        graph.compressor.threshold.setTargetAtTime(0, now, 0.03);
        graph.compressor.knee.setTargetAtTime(0, now, 0.03);
        graph.compressor.ratio.setTargetAtTime(1, now, 0.03);
      }
    },
    []
  );

  const ensureWebAudioGraph = useCallback(() => {
    if (webAudioGraphRef.current) {
      if (webAudioGraphRef.current.ctx.state === 'suspended') {
        webAudioGraphRef.current.ctx.resume().catch(() => {});
      }
      return webAudioGraphRef.current;
    }
    const audio = audioRef.current;
    if (!audio) return null;

    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return null;

    try {
      const ctx: AudioContext = new AudioCtx();
      const source = ctx.createMediaElementSource(audio);
      const preamp = ctx.createGain();

      const bands = EQ_BANDS.map((def) => {
        const filter = ctx.createBiquadFilter();
        filter.type = def.filterType;
        filter.frequency.value = def.frequency;
        filter.Q.value = def.q;
        filter.gain.value = 0;
        return filter;
      });

      const bassBoost = ctx.createBiquadFilter();
      bassBoost.type = 'lowshelf';
      bassBoost.frequency.value = 85;
      bassBoost.gain.value = 0;

      const vocalClarity = ctx.createBiquadFilter();
      vocalClarity.type = 'peaking';
      vocalClarity.frequency.value = 2800;
      vocalClarity.Q.value = 0.95;
      vocalClarity.gain.value = 0;

      const compressor = ctx.createDynamicsCompressor();
      compressor.attack.value = 0.008;
      compressor.release.value = 0.18;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.82;
      const spectrumBuffer = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));

      // Connect DSP chain: source -> preamp -> band0..5 -> bassBoost -> vocalClarity -> compressor -> analyser -> destination
      source.connect(preamp);
      let prevNode: AudioNode = preamp;
      for (const bNode of bands) {
        prevNode.connect(bNode);
        prevNode = bNode;
      }
      prevNode.connect(bassBoost);
      bassBoost.connect(vocalClarity);
      vocalClarity.connect(compressor);
      compressor.connect(analyser);
      analyser.connect(ctx.destination);

      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      webAudioGraphRef.current = {
        ctx,
        preamp,
        bands,
        bassBoost,
        vocalClarity,
        compressor,
        analyser,
        spectrumBuffer,
      };
      applyDspParametersToGraph(
        stateRef.current.settings.audioEnhancement,
        resolveTrackLufsFromRef(stateRef.current.currentTrack)
      );
      return webAudioGraphRef.current;
    } catch (err) {
      console.warn('Web Audio EQ initialization skipped:', err);
      return null;
    }
  }, [applyDspParametersToGraph, resolveTrackLufsFromRef]);

  const sampleAudioSpectrum = useCallback((): Uint8Array | null => {
    const graph = webAudioGraphRef.current;
    if (!graph || stateRef.current.currentTrack?.source !== 'local') return null;
    try {
      graph.analyser.getByteFrequencyData(graph.spectrumBuffer);
      return graph.spectrumBuffer;
    } catch {
      return null;
    }
  }, []);

  const applyActiveEngineGain = useCallback(
    (gainScalar: number) => {
      const clampedScalar = Math.max(0, Math.min(1, gainScalar));
      crossfadeGainMultiplierRef.current = clampedScalar;
      const { volume: v, settings: s, currentTrack: active } = stateRef.current;

      if (active?.source === 'local' && audioRef.current) {
        audioRef.current.volume = Math.max(0, Math.min(1, (v / 100) * clampedScalar));
      } else if (active?.source === 'youtube' && ytPlayerRef.current && ytReadyRef.current) {
        const activeLufs = resolveTrackLufsFromRef(active);
        const effectiveVol = computeEffectiveStreamVolume(v, s.audioEnhancement, activeLufs);
        safeInvokePlayerMethod(ytPlayerRef.current, 'setVolume', Math.round(effectiveVol * clampedScalar));
      }
    },
    [resolveTrackLufsFromRef]
  );

  const cancelActiveCrossfade = useCallback(() => {
    if (crossfadeIntervalRef.current !== null) {
      window.clearInterval(crossfadeIntervalRef.current);
      crossfadeIntervalRef.current = null;
    }
    if (outgoingTailAudioRef.current) {
      try {
        outgoingTailAudioRef.current.pause();
        outgoingTailAudioRef.current.src = '';
      } catch {
        // Ignore audio tail teardown error
      }
      outgoingTailAudioRef.current = null;
    }
    if (outgoingCrossfadeEngineRef.current === 'youtube') {
      if (
        stateRef.current.currentTrack?.source !== 'youtube' &&
        ytPlayerRef.current &&
        ytReadyRef.current
      ) {
        safeInvokePlayerMethod(ytPlayerRef.current, 'pauseVideo');
      }
    } else if (outgoingCrossfadeEngineRef.current === 'local') {
      if (stateRef.current.currentTrack?.source !== 'local' && audioRef.current) {
        try {
          audioRef.current.pause();
        } catch {
          // Ignore audio pause error
        }
      }
    }
    outgoingCrossfadeEngineRef.current = null;
    outgoingCrossfadeLufsRef.current = null;
    pendingFadeInDurationSecRef.current = 0;
    applyActiveEngineGain(1);
  }, [applyActiveEngineGain]);

  const startIncomingStreamFadeIn = useCallback(
    (durationSec: number) => {
      if (crossfadeIntervalRef.current !== null) {
        window.clearInterval(crossfadeIntervalRef.current);
      }
      const startMs = Date.now();
      const totalMs = Math.max(600, durationSec * 1000);
      applyActiveEngineGain(0);

      crossfadeIntervalRef.current = window.setInterval(() => {
        const progress = Math.min(1, (Date.now() - startMs) / totalMs);
        const equalPowerIn = Math.sin((progress * Math.PI) / 2);
        applyActiveEngineGain(equalPowerIn);
        if (progress >= 1 && crossfadeIntervalRef.current !== null) {
          window.clearInterval(crossfadeIntervalRef.current);
          crossfadeIntervalRef.current = null;
          applyActiveEngineGain(1);
        }
      }, 50);
    },
    [applyActiveEngineGain]
  );

  const startIncomingStreamFadeInRef = useRef<(durationSec: number) => void>(() => {});
  startIncomingStreamFadeInRef.current = startIncomingStreamFadeIn;

  // Measure active track loudness & prefetch upcoming queue tracks so volume stays consistent across the queue
  useEffect(() => {
    if (!currentTrack) {
      setActiveTrackLoudnessLufs(null);
      return;
    }

    let cancelled = false;
    const immediateCached = resolveTrackLufsFromRef(currentTrack);
    setActiveTrackLoudnessLufs(immediateCached);

    measureOrFetchTrackLufs(currentTrack)
      .then((measured) => {
        if (cancelled) return;
        setActiveTrackLoudnessLufs(measured);
      })
      .catch(() => {});

    // Proactively pre-measure the next 2 tracks in the queue so transitions/crossfades have instant LUFS data
    const upcomingCandidates = [queue[currentIndex + 1], queue[currentIndex + 2]].filter(
      Boolean
    ) as UnifiedTrack[];
    for (const nextItem of upcomingCandidates) {
      measureOrFetchTrackLufs(nextItem).catch(() => {});
    }

    return () => {
      cancelled = true;
    };
  }, [
    currentTrack?.id,
    currentTrack?.youtubeVideoId,
    currentIndex,
    queue.length,
    measureOrFetchTrackLufs,
    resolveTrackLufsFromRef,
  ]);

  // Sync DSP nodes and stream volume normalization whenever audioEnhancement, activeTrackLoudnessLufs, or volume changes
  useEffect(() => {
    applyDspParametersToGraph(settings.audioEnhancement, activeTrackLoudnessLufs);
    const scalar = crossfadeGainMultiplierRef.current;
    if (audioRef.current && stateRef.current.currentTrack?.source === 'local') {
      audioRef.current.volume = Math.max(0, Math.min(1, (volume / 100) * scalar));
    }
    if (
      ytPlayerRef.current &&
      ytReadyRef.current &&
      stateRef.current.currentTrack?.source === 'youtube'
    ) {
      const effectiveVol = computeEffectiveStreamVolume(
        volume,
        settings.audioEnhancement,
        activeTrackLoudnessLufs
      );
      safeInvokePlayerMethod(ytPlayerRef.current, 'setVolume', Math.round(effectiveVol * scalar));
    }
  }, [settings.audioEnhancement, activeTrackLoudnessLufs, volume, applyDspParametersToGraph]);

  const setPlayerExpanded = useCallback((expanded: boolean) => {
    setPlayerExpandedState(expanded);
  }, []);

  const pushToast = useCallback(
    (title: string, description?: string, variant: ToastMessage['variant'] = 'default') => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-1), { id, title, description, variant }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Hydrate persistent Continue Listening history scoped to active account
  useEffect(() => {
    getRecentlyPlayedTracks(20, activeScopeKeyRef.current)
      .then((items) => setRecentlyPlayed(items))
      .catch(() => {});
  }, []);

  const syncAccountScope = useCallback((nextScopeRaw: string) => {
    const nextScope = normalizeScopeKey(nextScopeRaw);
    const prevScope = activeScopeKeyRef.current;
    if (prevScope === nextScope) return;

    revokeScopedObjectUrls(prevScope);
    activeScopeKeyRef.current = nextScope;
    tasteScopeKeyRef.current = nextScope;
    lyricsCacheRef.current.clear();
    trackLoudnessMapRef.current.clear();

    const scopedSettings = loadInitialSettings(nextScope);
    setSettings(scopedSettings);
    if (!scopedSettings.dynamicColors) {
      const nextPal = buildPaletteFromHex(scopedSettings.accentPresetHex);
      setPalette(nextPal);
      applyPaletteToDocument(nextPal);
    }

    setRecentlyPlayed([]);
    getRecentlyPlayedTracks(20, nextScope)
      .then((items) => {
        if (activeScopeKeyRef.current === nextScope) {
          setRecentlyPlayed(items);
        }
      })
      .catch(() => {});
  }, []);

  const removeFromRecentlyPlayed = useCallback(async (track: UnifiedTrack) => {
    try {
      const updated = await removeRecentlyPlayedTrack(track, 20, activeScopeKeyRef.current);
      setRecentlyPlayed(updated);
    } catch {
      // Ignore IndexedDB error
    }
  }, []);

  const clearRecentlyPlayed = useCallback(async () => {
    try {
      await clearRecentlyPlayedTracks(activeScopeKeyRef.current);
      setRecentlyPlayed([]);
    } catch {
      // Ignore IndexedDB error
    }
  }, []);

  // Smart Autoplay Replenishment adapted to finishing track + preferred artists & genres
  const replenishQueueFromTaste = useCallback(async (advanceToFirstAdded = false) => {
    if (isFetchingEndlessRef.current) return;
    const {
      queue: q,
      currentIndex: idx,
      recentlyPlayed: recent,
      tastePreferences: prefs,
    } = stateRef.current;
    const seedTrack = q[idx] || q[q.length - 1];
    if (!seedTrack) return;

    isFetchingEndlessRef.current = true;
    setIsAutoQueueLoading(true);

    try {
      const primaryArtist =
        seedTrack.artist &&
        seedTrack.artist !== 'Offline Vault' &&
        seedTrack.artist !== 'Unknown Artist'
          ? seedTrack.artist
          : prefs.preferredArtists[0]?.name || 'popular hits';

      const preferredCandidate = prefs.preferredArtists.find(
        (a) => a.name.toLowerCase() !== primaryArtist.toLowerCase()
      )?.name;

      const secondaryArtist =
        preferredCandidate ||
        recent.find(
          (r) =>
            r.artist &&
            r.artist.toLowerCase() !== primaryArtist.toLowerCase() &&
            r.artist !== 'Offline Vault' &&
            r.artist !== 'Unknown Artist'
        )?.artist;

      const genrePhrases = resolveGenreSearchPhrases(prefs.preferredGenres);

      const queries: string[] = [`${primaryArtist} songs official audio topic`];
      if (secondaryArtist) {
        queries.push(`${secondaryArtist} songs official audio topic`);
      } else {
        queries.push(`songs similar to ${primaryArtist} official audio`);
      }
      if (genrePhrases[0]) {
        queries.push(genrePhrases[0]);
      }

      const batches = await Promise.allSettled(
        queries.slice(0, 3).map((query) => searchPublicCatalogMusic(query, 8))
      );

      const currentQueue = stateRef.current.queue;
      const existingVidIds = new Set(
        currentQueue.map((item) => item.youtubeVideoId).filter(Boolean) as string[]
      );
      const existingSigs = new Set(
        currentQueue.map((item) => getTrackSignature(item.title, item.artist))
      );

      // Interleave across batches so Autoplay mixes current session + preferred artists/genres
      const pools = batches.map((b) => (b.status === 'fulfilled' ? b.value : []));
      const fresh: UnifiedTrack[] = [];
      const maxLen = Math.max(0, ...pools.map((p) => p.length));

      for (let i = 0; i < maxLen && fresh.length < 6; i++) {
        for (let pIdx = 0; pIdx < pools.length && fresh.length < 6; pIdx++) {
          const c = pools[pIdx][i];
          if (!c) continue;
          const sig = getTrackSignature(c.title, c.artist);
          if (
            c.youtubeVideoId &&
            !existingVidIds.has(c.youtubeVideoId) &&
            !existingSigs.has(sig)
          ) {
            existingVidIds.add(c.youtubeVideoId);
            existingSigs.add(sig);
            fresh.push({
              ...c,
              id: `${c.id}_auto_${Date.now().toString(36)}_${fresh.length}`,
            });
          }
        }
      }

      if (fresh.length > 0) {
        dispatchQueue({
          type: 'APPEND_TRACKS',
          tracks: fresh,
          advanceToFirstAdded,
        });
      } else if (advanceToFirstAdded) {
        setIsPlaying(false);
      }
    } catch {
      if (advanceToFirstAdded) {
        setIsPlaying(false);
      }
    } finally {
      isFetchingEndlessRef.current = false;
      setIsAutoQueueLoading(false);
    }
  }, []);

  // Proactively auto-add related songs to the queue before the current queue finishes
  useEffect(() => {
    if (!settings.autoplayEndlessQueue) return;
    if (repeatMode !== 'off') return;
    if (queue.length === 0 || currentIndex < 0) return;

    const remainingAfterCurrent = queue.length - 1 - currentIndex;
    if (remainingAfterCurrent <= 1) {
      replenishQueueFromTaste(false);
    }
  }, [
    currentIndex,
    queue.length,
    repeatMode,
    settings.autoplayEndlessQueue,
    replenishQueueFromTaste,
  ]);

  // Advance logic shared by both engines on track end
  const handleTrackEnded = useCallback(() => {
    const { queue: q, currentIndex: idx, repeatMode: rep, isShuffled: shuf } = stateRef.current;
    if (q.length === 0 || idx < 0) return;

    if (rep === 'one') {
      const active = q[idx];
      if (active?.source === 'local' && audioRef.current) {
        audioRef.current.currentTime = 0;
        audioRef.current.play().catch(() => {});
      } else if (active?.source === 'youtube' && ytPlayerRef.current && ytReadyRef.current) {
        safeInvokePlayerMethod(ytPlayerRef.current, 'seekTo', 0, true);
        safeInvokePlayerMethod(ytPlayerRef.current, 'playVideo');
      }
      return;
    }

    if (shuf && q.length > 1) {
      dispatchQueue({ type: 'STEP_NEXT', isShuffled: true, wrap: false });
      return;
    }

    if (idx + 1 < q.length) {
      dispatchQueue({ type: 'STEP_NEXT', isShuffled: false, wrap: false });
    } else if (rep === 'all') {
      dispatchQueue({ type: 'STEP_NEXT', isShuffled: false, wrap: true });
    } else if (stateRef.current.settings.autoplayEndlessQueue && q[idx]) {
      replenishQueueFromTaste(true);
    } else {
      setIsPlaying(false);
    }
  }, [replenishQueueFromTaste]);

  // Initialize HTML5 Audio element for Local Offline Vault
  useEffect(() => {
    if (typeof Audio === 'undefined') return;
    let audio: HTMLAudioElement;
    try {
      audio = new Audio();
      audio.preload = 'auto';
    } catch {
      return;
    }
    audioRef.current = audio;

    const onTimeUpdate = () => {
      if (stateRef.current.currentTrack?.source === 'local') {
        setCurrentTime(audio.currentTime || 0);
      }
    };
    const onDurationChange = () => {
      if (stateRef.current.currentTrack?.source === 'local' && Number.isFinite(audio.duration)) {
        setDuration(audio.duration);
      }
    };
    const onPlay = () => {
      if (stateRef.current.currentTrack?.source === 'local') {
        setIsPlaying(true);
        setIsBuffering(false);
        if (
          pendingFadeInDurationSecRef.current > 0 &&
          crossfadeIntervalRef.current === null
        ) {
          const fadeSec = pendingFadeInDurationSecRef.current;
          pendingFadeInDurationSecRef.current = 0;
          startIncomingStreamFadeInRef.current(fadeSec);
        }
      }
    };
    const onPause = () => {
      if (stateRef.current.currentTrack?.source === 'local') {
        setIsPlaying(false);
      }
    };
    const onWaiting = () => {
      if (stateRef.current.currentTrack?.source === 'local') {
        setIsBuffering(true);
      }
    };
    const onEnded = () => {
      if (stateRef.current.currentTrack?.source === 'local') {
        handleTrackEnded();
      }
    };

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('durationchange', onDurationChange);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('waiting', onWaiting);
    audio.addEventListener('ended', onEnded);

    return () => {
      audio.pause();
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('durationchange', onDurationChange);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('waiting', onWaiting);
      audio.removeEventListener('ended', onEnded);
      if (crossfadeIntervalRef.current !== null) {
        window.clearInterval(crossfadeIntervalRef.current);
        crossfadeIntervalRef.current = null;
      }
      if (outgoingTailAudioRef.current) {
        outgoingTailAudioRef.current.pause();
        outgoingTailAudioRef.current.src = '';
        outgoingTailAudioRef.current = null;
      }
      if (webAudioGraphRef.current) {
        webAudioGraphRef.current.ctx.close().catch(() => {});
        webAudioGraphRef.current = null;
      }
    };
  }, [handleTrackEnded]);

  // Initialize official YouTube IFrame Player API on an imperative host outside React DOM diffing
  useEffect(() => {
    let isDisposed = false;

    const clearInitTimer = () => {
      if (ytInitTimeoutRef.current !== null) {
        window.clearTimeout(ytInitTimeoutRef.current);
        ytInitTimeoutRef.current = null;
      }
    };

    const markYtLoadFailure = (notify = false) => {
      clearInitTimer();
      ytLoadFailedRef.current = true;
      ytReadyRef.current = false;
      if (pendingYtVideoIdRef.current) {
        pendingYtVideoIdRef.current = null;
        setIsBuffering(false);
        setIsPlaying(false);
        if (notify) {
          pushToast(
            'Audio stream player unavailable',
            'External player could not initialize in this window. Local offline tracks remain playable.',
            'error'
          );
        }
      }
    };

    const createPlayer = () => {
      if (isDisposed || ytPlayerRef.current || !window.YT?.Player || !ytHostRef.current) {
        return;
      }

      clearInitTimer();
      ytLoadFailedRef.current = false;

      try {
        const target = document.createElement('div');
        target.id = 'cadenza-yt-iframe-target';
        target.className = 'w-full h-full';
        ytHostRef.current.replaceChildren(target);

        const safeOrigin = resolveSafePlayerOrigin();
        const playerVars: Record<string, string | number> = {
          autoplay: 1,
          controls: 1,
          modestbranding: 1,
          rel: 0,
          playsinline: 1,
        };
        if (safeOrigin) {
          playerVars.origin = safeOrigin;
        }

        ytPlayerRef.current = new window.YT.Player(target, {
          height: '100%',
          width: '100%',
          playerVars,
          events: {
            onReady: (event: any) => {
              if (isDisposed) return;
              clearInitTimer();
              ytReadyRef.current = true;
              ytLoadFailedRef.current = false;
              const playerTarget = event?.target || ytPlayerRef.current;
              const {
                volume: v,
                isMuted: m,
                playbackRate: r,
                settings: s,
                currentTrack: active,
              } = stateRef.current;
              safeInvokePlayerMethod(
                playerTarget,
                'setVolume',
                computeEffectiveStreamVolume(v, s.audioEnhancement, resolveTrackLufsFromRef(active))
              );
              if (m) safeInvokePlayerMethod(playerTarget, 'mute');
              else safeInvokePlayerMethod(playerTarget, 'unMute');
              safeInvokePlayerMethod(playerTarget, 'setPlaybackRate', r);
              if (pendingYtVideoIdRef.current) {
                const vid = pendingYtVideoIdRef.current;
                pendingYtVideoIdRef.current = null;
                safeInvokePlayerMethod(playerTarget, 'loadVideoById', vid);
              }
            },
            onStateChange: (event: any) => {
              if (isDisposed) return;
              if (stateRef.current.currentTrack?.source !== 'youtube') return;
              const YTState = window.YT?.PlayerState;
              if (!YTState) return;

              if (event.data === YTState.PLAYING) {
                setIsPlaying(true);
                setIsBuffering(false);
                const d = safeInvokePlayerMethod<number>(event?.target, 'getDuration') || 0;
                if (Number.isFinite(d) && d > 0) setDuration(d);
                if (
                  pendingFadeInDurationSecRef.current > 0 &&
                  crossfadeIntervalRef.current === null
                ) {
                  const fadeSec = pendingFadeInDurationSecRef.current;
                  pendingFadeInDurationSecRef.current = 0;
                  startIncomingStreamFadeIn(fadeSec);
                }
              } else if (event.data === YTState.PAUSED) {
                setIsPlaying(false);
                setIsBuffering(false);
              } else if (event.data === YTState.BUFFERING) {
                setIsBuffering(true);
              } else if (event.data === YTState.ENDED) {
                handleTrackEnded();
              }
            },
            onError: async (event: any) => {
              if (isDisposed) return;
              const code = event?.data;
              const active = stateRef.current.currentTrack;
              if (!active || active.source !== 'youtube') return;

              const failedTrackId = active.id;
              const failedVideoId = active.youtubeVideoId;
              setIsBuffering(false);

              // Codes 101 & 150 mean the uploader restricted third-party embed playback
              if (
                (code === 101 || code === 150) &&
                failedVideoId &&
                !fallbackAttemptedSetRef.current.has(failedTrackId)
              ) {
                fallbackAttemptedSetRef.current.add(failedTrackId);
                try {
                  const alt = await searchAlternativePlayableTrack(
                    active.title,
                    active.artist,
                    failedVideoId
                  );
                  if (isDisposed) return;
                  if (alt && alt.youtubeVideoId) {
                    dispatchQueue({
                      type: 'REPLACE_VIDEO_ID',
                      trackId: failedTrackId,
                      failedVideoId,
                      nextVideoId: alt.youtubeVideoId,
                      durationSeconds: alt.durationSeconds,
                    });
                    return;
                  }
                } catch {
                  // Fall through to graceful skip notice
                }
              }

              if (isDisposed) return;
              pushToast(
                'Track unavailable for embedded playback',
                `Skipping "${active.title}" (${active.artist}).`,
                'error'
              );

              if (errorSkipTimeoutRef.current !== null) {
                window.clearTimeout(errorSkipTimeoutRef.current);
                errorSkipTimeoutRef.current = null;
              }
              if (stateRef.current.queue.length > 1) {
                errorSkipTimeoutRef.current = window.setTimeout(() => {
                  errorSkipTimeoutRef.current = null;
                  if (!isDisposed) handleTrackEnded();
                }, 900);
              } else {
                setIsPlaying(false);
              }
            },
          },
        });
      } catch (err) {
        console.warn('YouTube IFrame player creation skipped:', err);
        markYtLoadFailure(true);
      }
    };

    if (window.YT?.Player) {
      createPlayer();
    } else {
      let script = document.querySelector<HTMLScriptElement>(
        'script[src="https://www.youtube.com/iframe_api"]'
      );
      if (!script) {
        script = document.createElement('script');
        script.src = 'https://www.youtube.com/iframe_api';
        script.async = true;
        document.body.appendChild(script);
      }

      const handleScriptError = () => {
        if (!isDisposed) markYtLoadFailure(true);
      };
      script.addEventListener('error', handleScriptError);

      ytInitTimeoutRef.current = window.setTimeout(() => {
        if (!isDisposed && !window.YT?.Player) {
          markYtLoadFailure(true);
        }
      }, 12_000);

      const prevCallback = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        try {
          if (prevCallback && prevCallback !== window.onYouTubeIframeAPIReady) {
            prevCallback();
          }
        } catch {
          // Ignore prior callback error
        }
        createPlayer();
      };

      return () => {
        isDisposed = true;
        clearInitTimer();
        script?.removeEventListener('error', handleScriptError);
        if (errorSkipTimeoutRef.current !== null) {
          window.clearTimeout(errorSkipTimeoutRef.current);
          errorSkipTimeoutRef.current = null;
        }
        safeInvokePlayerMethod(ytPlayerRef.current, 'destroy');
        ytPlayerRef.current = null;
        ytReadyRef.current = false;
        ytHostRef.current?.replaceChildren();
      };
    }

    return () => {
      isDisposed = true;
      clearInitTimer();
      if (errorSkipTimeoutRef.current !== null) {
        window.clearTimeout(errorSkipTimeoutRef.current);
        errorSkipTimeoutRef.current = null;
      }
      safeInvokePlayerMethod(ytPlayerRef.current, 'destroy');
      ytPlayerRef.current = null;
      ytReadyRef.current = false;
      ytHostRef.current?.replaceChildren();
    };
  }, [handleTrackEnded, pushToast, resolveTrackLufsFromRef, startIncomingStreamFadeIn]);

  // Poll YouTube player currentTime smoothly when playing YouTube source
  useEffect(() => {
    if (currentTrack?.source !== 'youtube' || !isPlaying) return;
    const interval = window.setInterval(() => {
      const p = ytPlayerRef.current;
      if (p && ytReadyRef.current) {
        const t = safeInvokePlayerMethod<number>(p, 'getCurrentTime');
        if (typeof t === 'number' && Number.isFinite(t)) setCurrentTime(t);
        const d = safeInvokePlayerMethod<number>(p, 'getDuration');
        if (typeof d === 'number' && Number.isFinite(d) && d > 0) setDuration(d);
      }
    }, 350);
    return () => window.clearInterval(interval);
  }, [currentTrack?.source, currentTrack?.youtubeVideoId, isPlaying]);

  // Load & play active track whenever track identity or underlying videoId changes
  useEffect(() => {
    if (errorSkipTimeoutRef.current !== null) {
      window.clearTimeout(errorSkipTimeoutRef.current);
      errorSkipTimeoutRef.current = null;
    }

    if (!currentTrack) {
      setIsPlaying(false);
      setCurrentTime(0);
      setDuration(0);
      return;
    }

    setCurrentTime(0);
    setDuration(currentTrack.durationSeconds || 0);

    const playbackScope = activeScopeKeyRef.current;
    recordRecentlyPlayedTrack(currentTrack, 20, playbackScope)
      .then((updated) => {
        if (activeScopeKeyRef.current === playbackScope) {
          setRecentlyPlayed(updated);
        }
      })
      .catch(() => {});

    let cancelled = false;
    crossfadeTriggeredTrackKeyRef.current = null;

    if (currentTrack.source === 'local') {
      // Stop YouTube engine unless it is actively fading out during a crossfade overlap
      if (
        outgoingCrossfadeEngineRef.current !== 'youtube' &&
        ytPlayerRef.current &&
        ytReadyRef.current
      ) {
        safeInvokePlayerMethod(ytPlayerRef.current, 'pauseVideo');
      }

      if (currentTrack.localBlobKey && audioRef.current) {
        setIsBuffering(true);
        getLocalAudioObjectUrl(currentTrack.localBlobKey, activeScopeKeyRef.current)
          .then((url) => {
            if (cancelled || !audioRef.current) return;
            if (!url) {
              pushToast('Local file missing', 'Could not load audio from offline vault.', 'error');
              setIsBuffering(false);
              return;
            }
            audioRef.current.src = url;
            audioRef.current.volume = Math.max(
              0,
              Math.min(1, (stateRef.current.volume / 100) * crossfadeGainMultiplierRef.current)
            );
            audioRef.current.muted = stateRef.current.isMuted;
            audioRef.current.playbackRate = stateRef.current.playbackRate;
            ensureWebAudioGraph();
            applyDspParametersToGraph(
              stateRef.current.settings.audioEnhancement,
              resolveTrackLufsFromRef(currentTrack)
            );
            audioRef.current.play().catch((err) => {
              console.warn('Local playback error:', err);
              setIsBuffering(false);
            });
          })
          .catch(() => {
            setIsBuffering(false);
          });
      }
    } else if (currentTrack.source === 'youtube' && currentTrack.youtubeVideoId) {
      // Stop local HTML5 audio engine unless it is actively fading out during a crossfade overlap
      if (outgoingCrossfadeEngineRef.current !== 'local' && audioRef.current) {
        audioRef.current.pause();
      }
      setIsBuffering(true);

      const targetTrackId = currentTrack.id;
      const targetVideoId = currentTrack.youtubeVideoId;

      const loadYoutubeOrOffline = async () => {
        // Use local offline MP3 whenever downloaded
        {
          try {
            const offlineMatch = await findLocalTrackByVideoIdOrSig(
              targetVideoId,
              currentTrack.title,
              currentTrack.artist,
              activeScopeKeyRef.current
            );
            if (cancelled) return;
            if (offlineMatch?.localBlobKey) {
              dispatchQueue({
                type: 'UPGRADE_TRACK_TO_LOCAL',
                trackId: targetTrackId,
                youtubeVideoId: targetVideoId,
                localBlobKey: offlineMatch.localBlobKey,
                thumbnailUrl: offlineMatch.thumbnailUrl,
                mimeType: offlineMatch.mimeType,
              });
              return;
            }
          } catch {
            // Fall through to online playback check
          }
        }

        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          setIsBuffering(false);
          setIsPlaying(false);
          pushToast(
            'You are offline',
            `"${currentTrack.title}" has not been downloaded for offline playback.`,
            'error'
          );
          return;
        }

        const vid = targetVideoId!;
        if (ytPlayerRef.current && ytReadyRef.current) {
          const baseEffective = computeEffectiveStreamVolume(
            stateRef.current.volume,
            stateRef.current.settings.audioEnhancement,
            resolveTrackLufsFromRef(currentTrack)
          );
          safeInvokePlayerMethod(ytPlayerRef.current, 'loadVideoById', vid);
          safeInvokePlayerMethod(
            ytPlayerRef.current,
            'setVolume',
            Math.round(baseEffective * crossfadeGainMultiplierRef.current)
          );
          if (stateRef.current.isMuted) safeInvokePlayerMethod(ytPlayerRef.current, 'mute');
          else safeInvokePlayerMethod(ytPlayerRef.current, 'unMute');
          safeInvokePlayerMethod(
            ytPlayerRef.current,
            'setPlaybackRate',
            stateRef.current.playbackRate
          );
        } else if (ytLoadFailedRef.current) {
          setIsBuffering(false);
          setIsPlaying(false);
          pushToast(
            'Audio stream player unavailable',
            'External player could not initialize in this window.',
            'error'
          );
        } else {
          pendingYtVideoIdRef.current = vid;
        }
      };

      void loadYoutubeOrOffline();
    }

    return () => {
      cancelled = true;
    };
  }, [currentTrack?.id, currentTrack?.source, currentTrack?.youtubeVideoId]);

  // Seamless Crossfade Controller: blends outgoing & incoming queue songs before track end
  useEffect(() => {
    const enh = settings.audioEnhancement;
    const rawXfade = Number(enh.crossfadeSeconds);
    const xfadeSec =
      enh.crossfadeEnabled && Number.isFinite(rawXfade)
        ? Math.max(0, Math.min(10, rawXfade))
        : 0;
    if (xfadeSec <= 0) {
      if (
        crossfadeIntervalRef.current !== null ||
        pendingFadeInDurationSecRef.current > 0 ||
        outgoingTailAudioRef.current !== null ||
        outgoingCrossfadeEngineRef.current !== null
      ) {
        cancelActiveCrossfade();
      }
      return;
    }
    if (!isPlaying || isBuffering || !currentTrack) return;
    if (repeatMode === 'one') return;

    if (duration < Math.max(12, xfadeSec * 2.2) || currentTime < 3) return;

    const remaining = duration - currentTime;
    if (remaining <= 0.35 || remaining > xfadeSec) return;
    if (crossfadeTriggeredTrackKeyRef.current === currentTrack.id) return;

    // Resolve the next track index in the queue
    const { queue: q, currentIndex: idx, repeatMode: rep, isShuffled: shuf } = stateRef.current;
    if (q.length === 0 || idx < 0) return;

    let nextIdx: number | null = null;
    if (shuf && q.length > 1) {
      nextIdx = idx;
      while (nextIdx === idx) {
        nextIdx = Math.floor(Math.random() * q.length);
      }
    } else if (idx + 1 < q.length) {
      nextIdx = idx + 1;
    } else if (rep === 'all' && q.length > 1) {
      nextIdx = 0;
    }

    if (nextIdx === null || !q[nextIdx]) return;

    crossfadeTriggeredTrackKeyRef.current = currentTrack.id;
    const outgoingTrack = currentTrack;
    const incomingTrack = q[nextIdx];
    const windowSec = Math.min(xfadeSec, Math.max(0.8, remaining));

    // Case 1: Simultaneous Dual-Deck / Cross-Engine Overlap (Local->Local, Local->Stream, Stream->Local)
    if (outgoingTrack.source !== incomingTrack.source || outgoingTrack.source === 'local') {
      if (crossfadeIntervalRef.current !== null) {
        window.clearInterval(crossfadeIntervalRef.current);
      }

      outgoingCrossfadeLufsRef.current = resolveTrackLufsFromRef(outgoingTrack);

      if (
        outgoingTrack.source === 'local' &&
        incomingTrack.source === 'local' &&
        audioRef.current?.src
      ) {
        try {
          const tail = new Audio(audioRef.current.src);
          tail.currentTime = audioRef.current.currentTime;
          const outNormDb = stateRef.current.settings.audioEnhancement.loudnessNormalization
            ? computeTrackNormalizationGainDb(
                outgoingCrossfadeLufsRef.current,
                stateRef.current.settings.audioEnhancement
              )
            : 0;
          const outNormScalar = Math.pow(10, Math.max(-10, Math.min(6, outNormDb)) / 20);
          tail.volume = stateRef.current.isMuted
            ? 0
            : Math.max(0, Math.min(1, (stateRef.current.volume / 100) * outNormScalar));
          tail.playbackRate = stateRef.current.playbackRate;
          tail.play().catch(() => {});
          outgoingTailAudioRef.current = tail;
        } catch {
          outgoingTailAudioRef.current = null;
        }
      } else if (outgoingTrack.source !== incomingTrack.source) {
        outgoingCrossfadeEngineRef.current = outgoingTrack.source;
      }

      pendingFadeInDurationSecRef.current = 0;
      crossfadeGainMultiplierRef.current = 0;
      dispatchQueue({ type: 'PLAY_AT_INDEX', index: nextIdx });

      const startMs = Date.now();
      const totalMs = windowSec * 1000;

      crossfadeIntervalRef.current = window.setInterval(() => {
        const progress = Math.min(1, (Date.now() - startMs) / totalMs);
        const inGain = Math.sin((progress * Math.PI) / 2);
        const outGain = Math.cos((progress * Math.PI) / 2);

        applyActiveEngineGain(inGain);

        const { volume: v, isMuted: muted, settings: currSettings } = stateRef.current;
        if (outgoingTailAudioRef.current) {
          const outNormDb = currSettings.audioEnhancement.loudnessNormalization
            ? computeTrackNormalizationGainDb(
                outgoingCrossfadeLufsRef.current,
                currSettings.audioEnhancement
              )
            : 0;
          const outNormScalar = Math.pow(10, Math.max(-10, Math.min(6, outNormDb)) / 20);
          outgoingTailAudioRef.current.volume = muted
            ? 0
            : Math.max(0, Math.min(1, (v / 100) * outNormScalar * outGain));
        } else if (
          outgoingCrossfadeEngineRef.current === 'youtube' &&
          ytPlayerRef.current &&
          ytReadyRef.current
        ) {
          const baseYt = computeEffectiveStreamVolume(
            v,
            currSettings.audioEnhancement,
            outgoingCrossfadeLufsRef.current
          );
          safeInvokePlayerMethod(
            ytPlayerRef.current,
            'setVolume',
            muted ? 0 : Math.round(baseYt * outGain)
          );
        } else if (outgoingCrossfadeEngineRef.current === 'local' && audioRef.current) {
          audioRef.current.volume = muted ? 0 : Math.max(0, Math.min(1, (v / 100) * outGain));
        }

        if (progress >= 1) {
          cancelActiveCrossfade();
        }
      }, 50);
      return;
    }

    // Case 2: Stream -> Stream Smooth Cosine Envelope Transition
    if (crossfadeIntervalRef.current !== null) {
      window.clearInterval(crossfadeIntervalRef.current);
    }
    const fadeOutSec = Math.max(0.5, windowSec * 0.5);
    const fadeInSec = Math.max(0.5, windowSec * 0.5);
    const startMs = Date.now();
    const fadeOutMs = fadeOutSec * 1000;

    crossfadeIntervalRef.current = window.setInterval(() => {
      const progress = Math.min(1, (Date.now() - startMs) / fadeOutMs);
      const outGain = Math.cos((progress * Math.PI) / 2);
      applyActiveEngineGain(outGain);

      if (progress >= 1) {
        if (crossfadeIntervalRef.current !== null) {
          window.clearInterval(crossfadeIntervalRef.current);
          crossfadeIntervalRef.current = null;
        }
        pendingFadeInDurationSecRef.current = fadeInSec;
        crossfadeGainMultiplierRef.current = 0;
        dispatchQueue({ type: 'PLAY_AT_INDEX', index: nextIdx! });
      }
    }, 50);
  }, [
    currentTime,
    duration,
    isPlaying,
    isBuffering,
    currentTrack,
    repeatMode,
    settings.audioEnhancement,
    applyActiveEngineGain,
    cancelActiveCrossfade,
  ]);

  // Synchronize theme palette whenever dynamicColors or accentPresetHex changes
  useEffect(() => {
    let cancelled = false;
    if (!settings.dynamicColors || !currentTrack) {
      const staticPalette = buildPaletteFromHex(settings.accentPresetHex);
      setPalette(staticPalette);
      applyPaletteToDocument(staticPalette);
    } else {
      extractPaletteFromArtwork(currentTrack.thumbnailUrl, currentTrack.id)
        .then((newPalette) => {
          if (!cancelled) {
            setPalette(newPalette);
            applyPaletteToDocument(newPalette);
          }
        })
        .catch(() => {});
    }
    return () => {
      cancelled = true;
    };
  }, [settings.dynamicColors, settings.accentPresetHex, currentTrack?.id, currentTrack?.thumbnailUrl]);

  // Automatically fetch synchronized / auto-paced lyrics (with offline IndexedDB cache)
  useEffect(() => {
    if (!currentTrack) {
      setLyrics(null);
      setIsLoadingLyrics(false);
      return;
    }

    const sigKey = getTrackSignature(currentTrack.title, currentTrack.artist);
    const cached = lyricsCacheRef.current.get(sigKey);
    if (cached) {
      setLyrics(cached);
      setIsLoadingLyrics(false);
      return;
    }

    let cancelled = false;
    setIsLoadingLyrics(true);
    setLyrics(null);

    const resolveLyrics = async () => {
      try {
        if (currentTrack.localBlobKey) {
          const offlineLyrics = await getLocalTrackLyrics(
            currentTrack.localBlobKey,
            activeScopeKeyRef.current
          );
          if (cancelled) return;
          if (offlineLyrics && offlineLyrics.lines.length > 0) {
            lyricsCacheRef.current.set(sigKey, offlineLyrics);
            setLyrics(offlineLyrics);
            return;
          }
        }

        const payload = await fetchTrackLyrics(
          currentTrack.title,
          currentTrack.artist,
          currentTrack.durationSeconds || 0
        );
        if (cancelled) return;
        lyricsCacheRef.current.set(sigKey, payload);
        setLyrics(payload);

        if (currentTrack.localBlobKey && payload.lines.length > 0) {
          saveLocalTrackLyrics(
            currentTrack.localBlobKey,
            payload,
            activeScopeKeyRef.current
          ).catch(() => {});
        }
      } catch {
        if (!cancelled) {
          setLyrics({ synced: false, sourceLabel: 'Unavailable', lines: [] });
        }
      } finally {
        if (!cancelled) {
          setIsLoadingLyrics(false);
        }
      }
    };

    resolveLyrics();

    return () => {
      cancelled = true;
    };
  }, [currentTrack?.id, currentTrack?.title, currentTrack?.artist, currentTrack?.localBlobKey]);

  const togglePlayPause = useCallback(() => {
    const active = stateRef.current.currentTrack;
    if (!active) return;

    if (active.source === 'local' && audioRef.current) {
      ensureWebAudioGraph();
      if (audioRef.current.paused) {
        audioRef.current.play().catch(() => {});
      } else {
        audioRef.current.pause();
      }
    } else if (active.source === 'youtube' && ytPlayerRef.current && ytReadyRef.current) {
      const state = safeInvokePlayerMethod<number>(ytPlayerRef.current, 'getPlayerState');
      if (state === window.YT?.PlayerState?.PLAYING) {
        safeInvokePlayerMethod(ytPlayerRef.current, 'pauseVideo');
      } else {
        safeInvokePlayerMethod(ytPlayerRef.current, 'playVideo');
      }
    }
  }, [ensureWebAudioGraph]);

  const playNext = useCallback(() => {
    cancelActiveCrossfade();
    const {
      queue: q,
      currentIndex: idx,
      isShuffled: shuf,
      repeatMode: rep,
      settings: s,
    } = stateRef.current;
    if (q.length === 0) return;

    if (shuf && q.length > 1) {
      dispatchQueue({ type: 'STEP_NEXT', isShuffled: true, wrap: true });
      return;
    }

    if (idx + 1 < q.length) {
      dispatchQueue({ type: 'STEP_NEXT', isShuffled: false, wrap: true });
      return;
    }

    if (s.autoplayEndlessQueue && rep === 'off') {
      replenishQueueFromTaste(true);
      return;
    }

    dispatchQueue({ type: 'STEP_NEXT', isShuffled: false, wrap: true });
  }, [replenishQueueFromTaste, cancelActiveCrossfade]);

  const playPrevious = useCallback(() => {
    cancelActiveCrossfade();
    const { queue: q, currentTrack: active } = stateRef.current;
    if (q.length === 0) return;

    // Restart current track if more than 3.5 seconds elapsed
    if (active?.source === 'local' && audioRef.current && audioRef.current.currentTime > 3.5) {
      audioRef.current.currentTime = 0;
      return;
    }
    if (active?.source === 'youtube' && ytPlayerRef.current && ytReadyRef.current) {
      const ytTime = safeInvokePlayerMethod<number>(ytPlayerRef.current, 'getCurrentTime');
      if (typeof ytTime === 'number' && ytTime > 3.5) {
        safeInvokePlayerMethod(ytPlayerRef.current, 'seekTo', 0, true);
        setCurrentTime(0);
        return;
      }
    }

    dispatchQueue({ type: 'STEP_PREVIOUS' });
  }, [cancelActiveCrossfade]);

  const seekTo = useCallback(
    (seconds: number) => {
      cancelActiveCrossfade();
      const clamped = Math.max(0, seconds);
      setCurrentTime(clamped);
      const active = stateRef.current.currentTrack;
      if (!active) return;

      if (active.source === 'local' && audioRef.current) {
        audioRef.current.currentTime = clamped;
      } else if (active.source === 'youtube' && ytPlayerRef.current && ytReadyRef.current) {
        safeInvokePlayerMethod(ytPlayerRef.current, 'seekTo', clamped, true);
      }
    },
    [cancelActiveCrossfade]
  );

  const setVolume = useCallback(
    (vol: number) => {
      const clamped = Math.max(0, Math.min(100, Math.round(vol)));
      setVolumeState(clamped);
      if (clamped > 0 && stateRef.current.isMuted) {
        setIsMuted(false);
      }
      const scalar = crossfadeGainMultiplierRef.current;
      if (audioRef.current) {
        audioRef.current.volume = Math.max(0, Math.min(1, (clamped / 100) * scalar));
        if (clamped > 0) audioRef.current.muted = false;
      }
      if (ytPlayerRef.current && ytReadyRef.current) {
        const effectiveVol = computeEffectiveStreamVolume(
          clamped,
          stateRef.current.settings.audioEnhancement,
          resolveTrackLufsFromRef(stateRef.current.currentTrack)
        );
        safeInvokePlayerMethod(ytPlayerRef.current, 'setVolume', Math.round(effectiveVol * scalar));
        if (clamped > 0) safeInvokePlayerMethod(ytPlayerRef.current, 'unMute');
      }
    },
    [resolveTrackLufsFromRef]
  );

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      if (audioRef.current) audioRef.current.muted = next;
      if (ytPlayerRef.current && ytReadyRef.current) {
        if (next) safeInvokePlayerMethod(ytPlayerRef.current, 'mute');
        else safeInvokePlayerMethod(ytPlayerRef.current, 'unMute');
      }
      return next;
    });
  }, []);

  const cycleRepeatMode = useCallback(() => {
    setRepeatMode((prev) => (prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'));
  }, []);

  const toggleShuffle = useCallback(() => {
    setIsShuffled((prev) => !prev);
  }, []);

  const setPlaybackRate = useCallback((rate: number) => {
    setPlaybackRateState(rate);
    if (audioRef.current) audioRef.current.playbackRate = rate;
    if (ytPlayerRef.current && ytReadyRef.current) {
      safeInvokePlayerMethod(ytPlayerRef.current, 'setPlaybackRate', rate);
    }
  }, []);

  const setSleepTimerMinutes = useCallback(
    (minutes: number | null) => {
      if (!minutes || minutes <= 0) {
        setSleepTimerEndsAt(null);
        setSleepTimerRemainingSec(null);
        pushToast('Sleep timer cleared');
      } else {
        const ends = Date.now() + minutes * 60 * 1000;
        setSleepTimerEndsAt(ends);
        setSleepTimerRemainingSec(minutes * 60);
        pushToast(`Sleep timer set for ${minutes} min`);
      }
    },
    [pushToast]
  );

  // Sleep timer countdown tick
  useEffect(() => {
    if (!sleepTimerEndsAt) return;
    const timer = window.setInterval(() => {
      const rem = Math.max(0, Math.ceil((sleepTimerEndsAt - Date.now()) / 1000));
      setSleepTimerRemainingSec(rem);
      if (rem <= 0) {
        setSleepTimerEndsAt(null);
        setSleepTimerRemainingSec(null);
        if (audioRef.current && !audioRef.current.paused) {
          audioRef.current.pause();
        }
        if (ytPlayerRef.current && ytReadyRef.current) {
          safeInvokePlayerMethod(ytPlayerRef.current, 'pauseVideo');
        }
        setIsPlaying(false);
        pushToast('Sleep timer ended', 'Playback paused automatically.');
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [sleepTimerEndsAt, pushToast]);

  const playTrack = useCallback(
    (track: UnifiedTrack, contextQueue?: UnifiedTrack[]) => {
      cancelActiveCrossfade();
      dispatchQueue({ type: 'PLAY_TRACK', track, contextQueue });
    },
    [cancelActiveCrossfade]
  );

  const playQueueAtIndex = useCallback(
    (index: number) => {
      if (index >= 0 && index < stateRef.current.queue.length) {
        cancelActiveCrossfade();
        dispatchQueue({ type: 'PLAY_AT_INDEX', index });
      }
    },
    [cancelActiveCrossfade]
  );

  const addTrackPlayNext = useCallback(
    (track: UnifiedTrack) => {
      dispatchQueue({ type: 'ADD_NEXT', track });
      pushToast('Playing next', `${track.title} · ${track.artist}`);
    },
    [pushToast]
  );

  const addTrackToEndOfQueue = useCallback(
    (track: UnifiedTrack) => {
      dispatchQueue({ type: 'ADD_END', track });
      pushToast('Added to queue', `${track.title} · ${track.artist}`);
    },
    [pushToast]
  );

  const removeQueueItemAtIndex = useCallback((index: number) => {
    dispatchQueue({ type: 'REMOVE_AT', index });
  }, []);

  const moveQueueItem = useCallback((fromIndex: number, toIndex: number) => {
    dispatchQueue({ type: 'MOVE_ITEM', fromIndex, toIndex });
  }, []);

  const clearQueue = useCallback(() => {
    cancelActiveCrossfade();
    if (errorSkipTimeoutRef.current !== null) {
      window.clearTimeout(errorSkipTimeoutRef.current);
      errorSkipTimeoutRef.current = null;
    }
    pendingYtVideoIdRef.current = null;
    if (audioRef.current) {
      try {
        audioRef.current.pause();
      } catch {
        // Ignore audio pause error
      }
    }
    if (ytPlayerRef.current && ytReadyRef.current) {
      safeInvokePlayerMethod(ytPlayerRef.current, 'stopVideo');
    }
    dispatchQueue({ type: 'CLEAR' });
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setPlayerExpanded(false);
  }, [cancelActiveCrossfade, setPlayerExpanded]);

  // Wire browser Media Session API for Android lock-screen, notification controls & keyboard keys
  useEffect(() => {
    if (!('mediaSession' in navigator) || !currentTrack) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentTrack.title,
        artist: currentTrack.artist,
        album: currentTrack.albumOrChannel || 'Cadenza',
        artwork: currentTrack.thumbnailUrl
          ? [{ src: currentTrack.thumbnailUrl, sizes: '512x512', type: 'image/jpeg' }]
          : [{ src: '/sonara-icon-512-v2.png', sizes: '512x512', type: 'image/png' }],
      });
      navigator.mediaSession.setActionHandler('play', togglePlayPause);
      navigator.mediaSession.setActionHandler('pause', togglePlayPause);
      navigator.mediaSession.setActionHandler('previoustrack', playPrevious);
      navigator.mediaSession.setActionHandler('nexttrack', playNext);
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (typeof details.seekTime === 'number' && Number.isFinite(details.seekTime)) {
          seekTo(details.seekTime);
        }
      });
      navigator.mediaSession.setActionHandler('seekbackward', (details) => {
        const offset = details.seekOffset || 10;
        seekTo(Math.max(0, playbackProgressRef.current.currentTime - offset));
      });
      navigator.mediaSession.setActionHandler('seekforward', (details) => {
        const offset = details.seekOffset || 10;
        const maxDur = playbackProgressRef.current.duration || Infinity;
        seekTo(Math.min(maxDur, playbackProgressRef.current.currentTime + offset));
      });
    } catch {
      // Ignore unsupported media session environments
    }
  }, [currentTrack, togglePlayPause, playPrevious, playNext, seekTo]);

  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.playbackState = currentTrack
        ? isPlaying
          ? 'playing'
          : 'paused'
        : 'none';
      if (
        currentTrack &&
        typeof navigator.mediaSession.setPositionState === 'function' &&
        Number.isFinite(duration) &&
        duration > 0
      ) {
        const clampedPosition = Math.max(0, Math.min(duration, currentTime));
        navigator.mediaSession.setPositionState({
          duration,
          playbackRate: Number.isFinite(playbackRate) && playbackRate > 0 ? playbackRate : 1,
          position: clampedPosition,
        });
      }
    } catch {
      // Ignore unsupported position state updates
    }
  }, [currentTrack, isPlaying, currentTime, duration, playbackRate]);

  // Global keyboard shortcuts (Space = Play/Pause, M = Mute)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      if (e.code === 'Space' && stateRef.current.currentTrack) {
        e.preventDefault();
        togglePlayPause();
      } else if (e.key === 'm' || e.key === 'M') {
        toggleMute();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [togglePlayPause, toggleMute]);

  const activeTrackNormalizationDb = useMemo(
    () =>
      currentTrack
        ? computeTrackNormalizationGainDb(activeTrackLoudnessLufs, settings.audioEnhancement)
        : 0,
    [currentTrack, activeTrackLoudnessLufs, settings.audioEnhancement]
  );

  // Audio-only playback: keep YouTube IFrame permanently hidden as background audio engine

  const contextValue = useMemo<PlayerContextValue>(
    () => ({
      queue,
      currentIndex,
      currentTrack,
      isPlaying,
      isBuffering,
      currentTime,
      duration,
      volume,
      isMuted,
      repeatMode,
      isShuffled,
      playbackRate,
      sleepTimerRemainingSec,
      playerExpanded,
      playerSideTab,
      queueDrawerOpen,
      palette,
      settings,
      updateSettings,
      updateAudioEnhancement,
      tastePreferences,
      tasteMutationVersion,
      updateTastePreferences,
      replaceTastePreferences,
      togglePreferredArtist,
      isArtistPreferred,
      tasteOnboardingOpen,
      setTasteOnboardingOpen,
      activeTrackLoudnessLufs,
      activeTrackNormalizationDb,
      sampleAudioSpectrum,
      recentlyPlayed,
      removeFromRecentlyPlayed,
      clearRecentlyPlayed,
      syncAccountScope,
      lyrics,
      isLoadingLyrics,
      isAutoQueueLoading,
      toasts,
      playTrack,
      togglePlayPause,
      playNext,
      playPrevious,
      seekTo,
      setVolume,
      toggleMute,
      cycleRepeatMode,
      toggleShuffle,
      setPlaybackRate,
      setSleepTimerMinutes,
      setPlayerExpanded,
      setPlayerSideTab,
      setQueueDrawerOpen,
      playQueueAtIndex,
      addTrackPlayNext,
      addTrackToEndOfQueue,
      removeQueueItemAtIndex,
      moveQueueItem,
      clearQueue,
      pushToast,
      dismissToast,
    }),
    [
      queue,
      currentIndex,
      currentTrack,
      isPlaying,
      isBuffering,
      currentTime,
      duration,
      volume,
      isMuted,
      repeatMode,
      isShuffled,
      playbackRate,
      sleepTimerRemainingSec,
      playerExpanded,
      playerSideTab,
      queueDrawerOpen,
      palette,
      settings,
      updateSettings,
      updateAudioEnhancement,
      tastePreferences,
      tasteMutationVersion,
      updateTastePreferences,
      replaceTastePreferences,
      togglePreferredArtist,
      isArtistPreferred,
      tasteOnboardingOpen,
      activeTrackLoudnessLufs,
      activeTrackNormalizationDb,
      sampleAudioSpectrum,
      recentlyPlayed,
      removeFromRecentlyPlayed,
      clearRecentlyPlayed,
      syncAccountScope,
      lyrics,
      isLoadingLyrics,
      isAutoQueueLoading,
      toasts,
      playTrack,
      togglePlayPause,
      playNext,
      playPrevious,
      seekTo,
      setVolume,
      toggleMute,
      cycleRepeatMode,
      toggleShuffle,
      setPlaybackRate,
      setSleepTimerMinutes,
      setPlayerExpanded,
      playQueueAtIndex,
      addTrackPlayNext,
      addTrackToEndOfQueue,
      removeQueueItemAtIndex,
      moveQueueItem,
      clearQueue,
      pushToast,
      dismissToast,
    ]
  );

  return (
    <PlayerContext.Provider value={contextValue}>
      {children}

      {/* Persistent Hidden YouTube Audio Engine — imperative child host avoids React DOM reconciliation clashes */}
      <div
        aria-hidden="true"
        className="fixed bottom-0 left-0 w-px h-px opacity-0 pointer-events-none overflow-hidden -z-50"
      >
        <div ref={ytHostRef} className="w-full h-full" />
      </div>
    </PlayerContext.Provider>
  );
}

export function usePlayer(): PlayerContextValue {
  const ctx = useContext(PlayerContext);
  if (!ctx) {
    throw new Error('usePlayer must be used within a PlayerProvider');
  }
  return ctx;
}
