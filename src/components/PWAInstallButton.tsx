import React, { useEffect, useState } from 'react';
import {
  Smartphone,
  Monitor,
  Download,
  WifiOff,
  X,
  Share,
  MoreVertical,
  Copy,
  Check,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { getPublicAppUrl } from '../utils/publicUrl';
import { BRAND_NAME } from '../constants/brand';

interface PWAInstallButtonProps {
  variant?: 'sidebar' | 'compact' | 'settings';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'compact' }) => {
  const { isInstallable, isInstalled, isIOS, isDesktop, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [guideTab, setGuideTab] = useState<'phone' | 'pc'>(() => (isDesktop ? 'pc' : 'phone'));
  const [copiedUrl, setCopiedUrl] = useState(false);
  const copyTimerRef = React.useRef<number | null>(null);

  useEffect(() => {
    if (!showGuide) {
      setCopiedUrl(false);
    }
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
    };
  }, [showGuide]);

  // Never show install prompt when already running as an installed standalone app
  if (isInstalled) {
    return null;
  }

  const handleInstallClick = async (preferredTab?: 'phone' | 'pc') => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setGuideTab(preferredTab ?? (isDesktop ? 'pc' : 'phone'));
    setShowGuide(true);
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(getPublicAppUrl());
      setCopiedUrl(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedUrl(false);
        copyTimerRef.current = null;
      }, 2000);
    } catch {
      // Ignore clipboard permission denials
    }
  };

  const compactLabel = isInstallable ? 'Install App' : isDesktop ? 'Add to PC' : 'Install App';

  return (
    <>
      {variant === 'sidebar' ? (
        <button
          type="button"
          onClick={() => handleInstallClick('pc')}
          className="w-full min-h-[42px] px-3.5 py-2 rounded-2xl bg-[var(--accent)] hover:bg-[var(--primary)]/20 border border-[var(--primary)]/30 text-[var(--primary)] flex items-center gap-3 text-xs font-semibold transition-colors whitespace-nowrap"
        >
          <Monitor className="w-4 h-4 shrink-0" />
          <span>{isInstallable ? 'Install App' : 'Add to PC'}</span>
        </button>
      ) : variant === 'settings' ? (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleInstallClick('pc')}
            className={`min-h-[40px] px-4 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-2 transition-opacity whitespace-nowrap ${
              isDesktop
                ? 'bg-[var(--primary)] text-white hover:opacity-95'
                : 'bg-white/[0.08] hover:bg-white/14 text-white'
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            <span>{isInstallable && isDesktop ? 'Install on PC' : 'Add to PC'}</span>
          </button>
          <button
            type="button"
            onClick={() => handleInstallClick('phone')}
            className={`min-h-[40px] px-4 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-2 transition-opacity whitespace-nowrap ${
              !isDesktop
                ? 'bg-[var(--primary)] text-white hover:opacity-95'
                : 'bg-white/[0.08] hover:bg-white/14 text-white'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>{isInstallable && !isDesktop ? 'Install on Phone' : 'Add to Phone'}</span>
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => handleInstallClick()}
          aria-label={compactLabel}
          className="h-9 sm:h-10 px-2.5 sm:px-3.5 rounded-full bg-[var(--accent)] border border-[var(--primary)]/35 text-[var(--primary)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--primary)]/20 transition-colors whitespace-nowrap shrink-0"
        >
          {isDesktop ? (
            <Monitor className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <Smartphone className="w-3.5 h-3.5 shrink-0" />
          )}
          <span className="hidden sm:inline">{compactLabel}</span>
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-[#080713]/75 backdrop-blur-sm p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-[#100D20] border border-[#8A2BE2]/25 p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-[var(--accent)] text-[var(--primary)] flex items-center justify-center shrink-0">
                  {guideTab === 'pc' ? (
                    <Monitor className="w-4 h-4" />
                  ) : (
                    <Smartphone className="w-4 h-4" />
                  )}
                </span>
                <div>
                  <h3 className="font-display text-base font-bold text-[#F8F9FF]">
                    Install {BRAND_NAME}
                  </h3>
                  <p className="text-xs text-[#A9A5C7]">Run offline as a standalone app</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install guide"
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#A9A5C7] hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-[#080713] border border-white/[0.06]">
              <button
                type="button"
                onClick={() => setGuideTab('phone')}
                className={`min-h-[34px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                  guideTab === 'phone'
                    ? 'bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white'
                    : 'text-[#A9A5C7] hover:text-white'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Phone</span>
              </button>
              <button
                type="button"
                onClick={() => setGuideTab('pc')}
                className={`min-h-[34px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                  guideTab === 'pc'
                    ? 'bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white'
                    : 'text-[#A9A5C7] hover:text-white'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>PC / Mac</span>
              </button>
            </div>

            {guideTab === 'pc' ? (
              <div className="space-y-2.5 text-xs text-[#A9A5C7] leading-relaxed bg-[#17132B] rounded-2xl p-4 border border-white/[0.06]">
                <p className="flex items-center gap-2">
                  <Download className="w-4 h-4 text-[#D946EF] shrink-0" />
                  <span>
                    1. Open the app URL directly in <strong className="text-[#F8F9FF]">Chrome</strong> or{' '}
                    <strong className="text-[#F8F9FF]">Edge</strong> (outside preview frames).
                  </span>
                </p>
                <p>
                  2. Click the <strong className="text-[#F8F9FF]">Install {BRAND_NAME}</strong> icon in the
                  right side of the address bar (or open{' '}
                  <strong className="text-[#F8F9FF]">⋮ Menu → Cast, save, and share → Install</strong>).
                </p>
                <p>
                  3. Click <strong className="text-[#F8F9FF]">Install</strong> to pin {BRAND_NAME} to your
                  Desktop, Start Menu, or Dock.
                </p>
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="mt-1 w-full min-h-[36px] px-3 rounded-xl bg-white/[0.08] hover:bg-white/14 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  {copiedUrl ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span>App URL Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-[#D946EF]" />
                      <span>Copy App URL</span>
                    </>
                  )}
                </button>
              </div>
            ) : isIOS ? (
              <div className="space-y-2.5 text-xs text-[#A9A5C7] leading-relaxed bg-[#17132B] rounded-2xl p-4 border border-white/[0.06]">
                <p className="flex items-center gap-2">
                  <Share className="w-4 h-4 text-[#D946EF] shrink-0" />
                  <span>
                    1. Tap the <strong className="text-[#F8F9FF]">Share</strong> button in Safari.
                  </span>
                </p>
                <p>
                  2. Scroll down and select <strong className="text-[#F8F9FF]">Add to Home Screen</strong>.
                </p>
                <p>
                  3. Tap <strong className="text-[#F8F9FF]">Add</strong> to launch {BRAND_NAME} full-screen.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 text-xs text-[#A9A5C7] leading-relaxed bg-[#17132B] rounded-2xl p-4 border border-white/[0.06]">
                <p className="flex items-center gap-2">
                  <MoreVertical className="w-4 h-4 text-[#D946EF] shrink-0" />
                  <span>
                    1. Open {BRAND_NAME} directly in <strong className="text-[#F8F9FF]">Chrome</strong> on your phone.
                  </span>
                </p>
                <p>
                  2. Tap the <strong className="text-[#F8F9FF]">⋮ menu</strong> in the top-right corner of Chrome.
                </p>
                <p>
                  3. Tap <strong className="text-[#F8F9FF]">Install app</strong> or{' '}
                  <strong className="text-[#F8F9FF]">Add to Home screen</strong>.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[42px] rounded-full bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white text-xs font-semibold hover:opacity-95 transition-opacity"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC<{ hasPlayer?: boolean }> = ({ hasPlayer = false }) => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      className={`fixed left-4 z-[65] inline-flex items-center gap-2 rounded-full bg-[#17132B]/95 border border-amber-400/35 px-3.5 py-1.5 text-xs font-medium text-amber-200 shadow-lg backdrop-blur-md ${
        hasPlayer ? 'bottom-[138px] lg:bottom-24' : 'bottom-[74px] lg:bottom-5'
      }`}
    >
      <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
      <span>Offline Mode — Playing saved downloads</span>
    </div>
  );
};
