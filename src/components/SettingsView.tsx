import React, { useState } from 'react';
import {
  Palette,
  SlidersHorizontal,
  User as UserIcon,
  Users,
  HardDrive,
  RefreshCw,
  LogOut,
  Trash2,
  Moon,
  Check,
  Smartphone,
  Edit3,
  Globe,
  Copy,
} from 'lucide-react';
import { ActiveAccountSession } from '../services/auth';
import { usePlayer } from '../context/PlayerContext';
import { ACCENT_PRESETS } from '../utils/colorExtractor';
import { resolveGenreLabels } from '../utils/tasteProfile';
import { useAppUpdate } from '../hooks/useAppUpdate';
import { EqualizerPanel } from './EqualizerPanel';
import { PWAInstallButton } from './PWAInstallButton';
import { HostingGuideModal } from './HostingGuideModal';
import { getPublicAppUrl } from '../utils/publicUrl';
import { BRAND_HOST_LABEL, BRAND_NAME } from '../constants/brand';
import type { AuthModalTab } from './AuthModal';

const PRESET_SWATCH_CLASSES: Record<string, string> = {
  'sonara-purple': 'bg-[#8A2BE2]',
  'neon-magenta': 'bg-[#D946EF]',
  violet: 'bg-[#7C3AED]',
  cyan: 'bg-cyan-500',
  amber: 'bg-amber-500',
};

interface SettingsViewProps {
  accountSession: ActiveAccountSession;
  hasCustomLibraryItems: boolean;
  hasLocalDownloads: boolean;
  onOpenAuth: (tab: AuthModalTab) => void;
  onSignOut: () => void;
  onOpenArtistsTab?: () => void;
  onRequestClearHistory: () => void;
  onRequestResetLocalLibrary: () => void;
  onRequestClearDownloads: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  accountSession,
  hasCustomLibraryItems,
  hasLocalDownloads,
  onOpenAuth,
  onSignOut,
  onOpenArtistsTab,
  onRequestClearHistory,
  onRequestResetLocalLibrary,
  onRequestClearDownloads,
}) => {
  const {
    settings,
    updateSettings,
    updateAudioEnhancement,
    tastePreferences,
    setTasteOnboardingOpen,
    playbackRate,
    setPlaybackRate,
    sleepTimerRemainingSec,
    setSleepTimerMinutes,
    queue,
    clearQueue,
    recentlyPlayed,
    pushToast,
  } = usePlayer();

  const activeSleepMinutes =
    sleepTimerRemainingSec !== null ? Math.ceil(sleepTimerRemainingSec / 60) : null;
  const preferredGenreLabels = resolveGenreLabels(tastePreferences.preferredGenres);
  const crossfadeSeconds = settings.audioEnhancement.crossfadeEnabled
    ? Math.max(0, Math.min(10, settings.audioEnhancement.crossfadeSeconds || 0))
    : 0;

  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [hostingGuideOpen, setHostingGuideOpen] = useState(false);
  const [copiedPublicUrl, setCopiedPublicUrl] = useState(false);
  const copyTimerRef = React.useRef<number | null>(null);
  const { currentVersion, availableVersion, status, checkForUpdate, applyUpdateNow } =
    useAppUpdate();

  React.useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
    };
  }, []);

  const handleCopyPublicUrl = async () => {
    try {
      await navigator.clipboard.writeText(getPublicAppUrl());
      setCopiedPublicUrl(true);
      pushToast('App URL copied to clipboard');
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedPublicUrl(false);
        copyTimerRef.current = null;
      }, 2000);
    } catch {
      // Ignore clipboard denials
    }
  };

  const handleCheckUpdate = async () => {
    if (checkingUpdate) return;
    setCheckingUpdate(true);
    try {
      const result = await checkForUpdate();
      if (result === 'updating') {
        pushToast(`${BRAND_NAME} update ready`, 'Tap Reload & Update to finish applying.');
      } else {
        pushToast(`${BRAND_NAME} v${currentVersion} is up to date`);
      }
    } finally {
      setCheckingUpdate(false);
    }
  };

  return (
    <div className="space-y-7 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F8F9FF] tracking-tight">
          Settings
        </h1>
        <p className="mt-1 text-sm text-[#A9A5C7]">
          Customize your sound profile, equalizer, player appearance, playback behavior, and storage.
        </p>
      </div>

      {/* Visual Equalizer & Audio Enhancements */}
      <EqualizerPanel />

      {/* Install on Phone & PC */}
      <section className="rounded-3xl bg-[#17132B] border border-white/[0.07] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <Smartphone className="w-4 h-4 text-[#D946EF]" />
            <h2 className="text-base font-semibold text-[#F8F9FF]">Phone &amp; PC App (PWA)</h2>
            <span className="text-[11px] font-mono tabular-nums text-[#A9A5C7]">
              v{currentVersion}
            </span>
          </div>
          <p className="text-xs text-[#A9A5C7] leading-relaxed max-w-xl">
            Install {BRAND_NAME} on your phone home screen or PC desktop for full-screen standalone playback, media keys, and offline MP3 listening.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <PWAInstallButton variant="settings" />
          {status === 'update-available' ? (
            <button
              type="button"
              onClick={() => void applyUpdateNow()}
              className="min-h-[40px] px-4 py-2 rounded-full bg-[var(--primary)] hover:opacity-95 text-xs font-semibold text-white inline-flex items-center gap-2 transition-opacity whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reload to v{availableVersion || currentVersion}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleCheckUpdate}
              disabled={checkingUpdate}
              className="min-h-[40px] px-4 py-2 rounded-full bg-white/[0.08] hover:bg-white/14 disabled:opacity-50 text-xs font-semibold text-white inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${checkingUpdate ? 'animate-spin' : ''}`} />
              <span>{checkingUpdate ? 'Checking...' : 'Check for Update'}</span>
            </button>
          )}
        </div>
      </section>

      {/* Public URL & Free Subdomain Hosting */}
      <section className="rounded-3xl bg-[#17132B] border border-white/[0.07] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2.5">
            <Globe className="w-4 h-4 text-[#38BDF8]" />
            <h2 className="text-base font-semibold text-[#F8F9FF]">Public URL &amp; Hosting</h2>
          </div>
          <p className="text-xs text-[#A9A5C7] leading-relaxed max-w-xl">
            Want a clean <span className="text-[#F8F9FF] font-medium">{BRAND_HOST_LABEL}</span> web
            address instead of the preview link? Publish on a free subdomain in minutes.
          </p>
          <p className="text-[11px] font-mono text-[#D946EF] truncate pt-0.5">
            {getPublicAppUrl()}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopyPublicUrl}
            className="min-h-[40px] px-4 py-2 rounded-full bg-white/[0.08] hover:bg-white/14 text-xs font-semibold text-white inline-flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            {copiedPublicUrl ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-[#D946EF]" />
                <span>Copy URL</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => setHostingGuideOpen(true)}
            className="min-h-[40px] px-4 py-2 rounded-full bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] hover:opacity-95 text-xs font-semibold text-white inline-flex items-center gap-2 transition-opacity whitespace-nowrap"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Get {BRAND_HOST_LABEL} URL</span>
          </button>
        </div>
      </section>

      <HostingGuideModal open={hostingGuideOpen} onClose={() => setHostingGuideOpen(false)} />

      {/* Appearance & Theme */}
      <section className="rounded-3xl bg-[#17132B] border border-white/[0.07] p-5 sm:p-6 space-y-5">
        <div className="flex items-center gap-2.5">
          <Palette className="w-4 h-4 text-[#D946EF]" />
          <h2 className="text-base font-semibold text-[#F8F9FF]">Appearance</h2>
        </div>

        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-[#F8F9FF]">Dynamic Album Art Accents</p>
            <p className="text-xs text-[#A9A5C7] mt-0.5">
              Automatically adapt player highlights and ambient lighting to the current song's cover artwork.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.dynamicColors}
            onClick={() => updateSettings({ dynamicColors: !settings.dynamicColors })}
            className={`w-12 h-7 rounded-full transition-colors p-1 shrink-0 flex items-center ${
              settings.dynamicColors ? 'bg-[#8A2BE2] justify-end' : 'bg-white/12 justify-start'
            }`}
          >
            <span className="w-5 h-5 rounded-full bg-white shadow-sm" />
          </button>
        </div>

        <div className="pt-4 border-t border-white/[0.06] space-y-3">
          <div>
            <p className="text-sm font-medium text-[#F8F9FF]">{BRAND_NAME} Accent Color</p>
            <p className="text-xs text-[#A9A5C7] mt-0.5">
              {settings.dynamicColors
                ? 'Used as your home accent before playback begins.'
                : `Applied across the entire ${BRAND_NAME} interface.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {ACCENT_PRESETS.map((preset) => {
              const selected =
                settings.accentPresetHex.toLowerCase() === preset.hex.toLowerCase();
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => updateSettings({ accentPresetHex: preset.hex })}
                  className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
                    selected
                      ? 'bg-[#8A2BE2]/20 border-[#D946EF]/60 text-white'
                      : 'bg-[#100D20] border-white/[0.08] text-[#A9A5C7] hover:text-white'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
                      PRESET_SWATCH_CLASSES[preset.id] || 'bg-[#8A2BE2]'
                    }`}
                  >
                    {selected && <Check className="w-2.5 h-2.5 text-white stroke-[3]" />}
                  </span>
                  <span>{preset.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Music Taste & Preferred Artists */}
      <section className="rounded-3xl bg-[#17132B] border border-white/[0.06] p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <Users className="w-4 h-4 text-[var(--primary)]" />
          <h2 className="text-base font-semibold text-white">Music Taste &amp; Preferred Artists</h2>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm font-medium text-white">
              {tastePreferences.preferredArtists.length > 0 || preferredGenreLabels.length > 0
                ? 'Active Recommendation Profile'
                : 'Personalize Your Music Recommendations'}
            </p>
            <p className="text-xs text-slate-400 leading-relaxed">
              {tastePreferences.preferredArtists.length > 0 || preferredGenreLabels.length > 0 ? (
                <>
                  <span>
                    {tastePreferences.preferredArtists.length > 0
                      ? `${tastePreferences.preferredArtists.length} preferred ${
                          tastePreferences.preferredArtists.length === 1 ? 'artist' : 'artists'
                        }`
                      : 'No preferred artists selected yet'}
                  </span>
                  {preferredGenreLabels.length > 0 && (
                    <>
                      <span aria-hidden="true"> · </span>
                      <span>{preferredGenreLabels.slice(0, 4).join(', ')}</span>
                    </>
                  )}
                </>
              ) : (
                'Answer 3 quick questions about the genres and artists you love to guide Home, For You, and Autoplay.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setTasteOnboardingOpen(true)}
              className="min-h-[38px] px-4 py-1.5 rounded-full bg-[var(--primary)] text-white text-xs font-semibold hover:opacity-95 transition-opacity whitespace-nowrap"
            >
              Edit Taste Q&amp;A
            </button>
            {onOpenArtistsTab && (
              <button
                type="button"
                onClick={onOpenArtistsTab}
                className="min-h-[38px] px-4 py-1.5 rounded-full bg-white/[0.08] hover:bg-white/14 text-xs font-medium text-white transition-colors whitespace-nowrap"
              >
                Preferred Artists
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Playback & Autoplay */}
      <section className="rounded-3xl bg-[#17132B] border border-white/[0.06] p-5 sm:p-6 space-y-5">
        <div className="flex items-center gap-2.5">
          <SlidersHorizontal className="w-4 h-4 text-[var(--primary)]" />
          <h2 className="text-base font-semibold text-white">Playback</h2>
        </div>

        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-white">Autoplay</p>
            <p className="text-xs text-slate-400 mt-0.5">
              Automatically add recommended tracks from your preferred artists and genres to the queue when the current playlist or album finishes.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-label="Autoplay"
            aria-checked={settings.autoplayEndlessQueue}
            onClick={() =>
              updateSettings({ autoplayEndlessQueue: !settings.autoplayEndlessQueue })
            }
            className={`w-12 h-7 rounded-full transition-colors p-1 shrink-0 flex items-center ${
              settings.autoplayEndlessQueue
                ? 'bg-[var(--primary)] justify-end'
                : 'bg-white/12 justify-start'
            }`}
          >
            <span className="w-5 h-5 rounded-full bg-white shadow-sm" />
          </button>
        </div>

        {/* Crossfade (0-10s) */}
        <div className="pt-4 border-t border-white/[0.06] space-y-3">
          <div className="flex items-start sm:items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-white">Crossfade</p>
              <p className="text-xs text-slate-400 mt-0.5">
                Blend the end of one track smoothly into the next for seamless transitions (0–10 seconds).
              </p>
            </div>
            <span
              className={`font-mono tabular-nums text-xs font-semibold shrink-0 ${
                crossfadeSeconds > 0 ? 'text-[var(--primary)]' : 'text-slate-400'
              }`}
            >
              {crossfadeSeconds === 0 ? 'Off (0s)' : `${crossfadeSeconds}s`}
            </span>
          </div>

          <div className="max-w-md space-y-1.5">
            <input
              type="range"
              min={0}
              max={10}
              step={1}
              aria-label="Crossfade duration in seconds"
              aria-valuetext={crossfadeSeconds === 0 ? 'Off' : `${crossfadeSeconds} seconds`}
              value={crossfadeSeconds}
              onChange={(e) => {
                const seconds = Math.max(0, Math.min(10, Number(e.target.value)));
                updateAudioEnhancement({
                  crossfadeEnabled: seconds > 0,
                  crossfadeSeconds: seconds,
                });
              }}
              className="m3-slider w-full cursor-pointer"
              style={{
                background: `linear-gradient(to right, var(--primary) ${
                  (crossfadeSeconds / 10) * 100
                }%, rgba(255,255,255,0.14) ${(crossfadeSeconds / 10) * 100}%)`,
                borderRadius: '9999px',
                height: '6px',
              }}
            />
            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500">
              <span>0s (Off)</span>
              <span>5s</span>
              <span>10s</span>
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-white">Playback Speed</p>
            <p className="text-xs text-slate-400 mt-0.5">Adjust tempo across streams and files.</p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { rate: 0.75, label: 'Slow' },
                { rate: 1, label: 'Normal' },
                { rate: 1.25, label: 'Fast' },
                { rate: 1.5, label: 'Double' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.rate}
                type="button"
                onClick={() => setPlaybackRate(opt.rate)}
                className={`min-h-[36px] px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
                  playbackRate === opt.rate
                    ? 'bg-[var(--primary)] text-white'
                    : 'bg-[#100D20] border border-white/[0.08] text-slate-300 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="pt-4 border-t border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-white flex items-center gap-1.5">
              <span>Sleep Timer</span>
              {activeSleepMinutes !== null && (
                <span className="text-xs font-normal text-[var(--primary)]">· Active</span>
              )}
            </p>
            <p className="text-xs text-slate-400 mt-0.5">
              Automatically pause music after a set listening window.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { mins: null, label: 'Off' },
                { mins: 15, label: 'Short' },
                { mins: 30, label: 'Medium' },
                { mins: 60, label: 'Long' },
              ] as const
            ).map((opt) => {
              const isSelected =
                opt.mins === null
                  ? sleepTimerRemainingSec === null
                  : activeSleepMinutes !== null &&
                    Math.abs(activeSleepMinutes - opt.mins) <= 7;
              return (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => setSleepTimerMinutes(opt.mins)}
                  className={`min-h-[36px] px-3.5 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                    isSelected
                      ? 'bg-[var(--primary)] text-white'
                      : 'bg-[#100D20] border border-white/[0.08] text-slate-300 hover:text-white'
                  }`}
                >
                  {opt.mins !== null && <Moon className="w-3 h-3" />}
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Account */}
      <section className="rounded-3xl bg-[#17132B] border border-white/[0.06] p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <UserIcon className="w-4 h-4 text-[var(--primary)]" />
          <h2 className="text-base font-semibold text-white">Device Account</h2>
        </div>

        {accountSession.mode !== 'guest' ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div
                style={{ backgroundColor: accountSession.avatarColor }}
                className="w-11 h-11 rounded-full text-white flex items-center justify-center text-sm font-bold shrink-0"
              >
                {accountSession.displayName.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white truncate">
                  {accountSession.displayName}
                </p>
                <p className="text-xs text-slate-400 truncate mt-0.5 flex items-center gap-1.5">
                  <span>@{accountSession.handle}</span>
                  <span aria-hidden="true"> · </span>
                  <Smartphone className="w-3 h-3 text-[var(--primary)] shrink-0" />
                  <span>Device Account</span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenAuth('edit-profile')}
                className="min-h-[38px] px-4 py-1.5 rounded-full bg-white/[0.08] hover:bg-white/14 text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Profile</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenAuth('profiles')}
                className="min-h-[38px] px-4 py-1.5 rounded-full bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white text-xs font-bold inline-flex items-center gap-1.5 hover:opacity-95 transition-opacity whitespace-nowrap"
              >
                <Users className="w-3.5 h-3.5" />
                <span>Switch Profile</span>
              </button>

              <button
                type="button"
                onClick={onSignOut}
                className="min-h-[38px] px-4 py-1.5 rounded-full bg-rose-500/10 hover:bg-rose-500/20 text-xs font-medium text-rose-300 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Log out</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-xs sm:text-sm text-slate-300 max-w-xl leading-relaxed">
              Select or create a Device Account to personalize playlists, favorites, and listening taste on this device.
            </p>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onOpenAuth('profiles')}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white text-xs font-bold inline-flex items-center gap-1.5 hover:opacity-95 transition-opacity whitespace-nowrap"
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Open Device Account</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Library & Storage */}
      <section className="rounded-3xl bg-[#17132B] border border-white/[0.06] p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <HardDrive className="w-4 h-4 text-[var(--primary)]" />
          <h2 className="text-base font-semibold text-white">Library & Storage</h2>
        </div>

        <div className="divide-y divide-white/[0.06]">
          <div className="py-3 first:pt-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-white">Clear Active Queue</p>
              <p className="text-xs text-slate-400 mt-0.5">
                Stop current playback and empty your Up Next queue.
              </p>
            </div>
            <button
              type="button"
              disabled={queue.length === 0}
              onClick={() => {
                clearQueue();
                pushToast('Queue cleared');
              }}
              className="min-h-[38px] px-4 py-1.5 rounded-full bg-white/[0.08] hover:bg-white/14 disabled:opacity-40 text-xs font-medium text-white transition-colors self-start sm:self-auto whitespace-nowrap"
            >
              Clear Queue
            </button>
          </div>

          <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-white">Clear Listening History</p>
              <p className="text-xs text-slate-400 mt-0.5">
                Clear songs shown in your Continue Listening shelf on the Home screen.
              </p>
            </div>
            <button
              type="button"
              disabled={recentlyPlayed.length === 0}
              onClick={onRequestClearHistory}
              className="min-h-[38px] px-4 py-1.5 rounded-full bg-white/[0.08] hover:bg-white/14 disabled:opacity-40 text-xs font-medium text-white transition-colors self-start sm:self-auto whitespace-nowrap"
            >
              Clear History
            </button>
          </div>

          <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-white">Reset Custom Playlists & Likes</p>
              <p className="text-xs text-slate-400 mt-0.5">
                Remove custom playlists and liked songs saved on this device.
              </p>
            </div>
            <button
              type="button"
              disabled={!hasCustomLibraryItems}
              onClick={onRequestResetLocalLibrary}
              className="min-h-[38px] px-4 py-1.5 rounded-full bg-rose-500/10 hover:bg-rose-500/20 disabled:opacity-40 text-xs font-medium text-rose-300 inline-flex items-center gap-1.5 transition-colors self-start sm:self-auto whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Reset Library</span>
            </button>
          </div>

          <div className="pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-white">Clear Offline Downloads</p>
              <p className="text-xs text-slate-400 mt-0.5">
                Delete all personal audio files stored offline in your browser.
              </p>
            </div>
            <button
              type="button"
              disabled={!hasLocalDownloads}
              onClick={onRequestClearDownloads}
              className="min-h-[38px] px-4 py-1.5 rounded-full bg-rose-500/10 hover:bg-rose-500/20 disabled:opacity-40 text-xs font-medium text-rose-300 inline-flex items-center gap-1.5 transition-colors self-start sm:self-auto whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear Downloads</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
