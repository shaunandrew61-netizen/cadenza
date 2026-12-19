import React from 'react';
import { RefreshCw, X } from 'lucide-react';
import { useAppUpdate } from '../hooks/useAppUpdate';
import { BRAND_NAME } from '../constants/brand';

interface PWAUpdateBannerProps {
  hasPlayer?: boolean;
}

export const PWAUpdateBanner: React.FC<PWAUpdateBannerProps> = ({ hasPlayer = false }) => {
  const { availableVersion, currentVersion, status, dismissed, applyUpdateNow, dismissBanner } =
    useAppUpdate();

  if ((status !== 'update-available' && status !== 'updating') || dismissed) {
    return null;
  }

  const targetVersion = (availableVersion || currentVersion).replace(/^v/i, '');
  const isUpdating = status === 'updating';

  return (
    <aside
      role="status"
      aria-live="polite"
      className={`fixed left-4 right-4 sm:left-auto sm:right-5 sm:w-[410px] z-[88] rounded-2xl bg-[#17132B]/95 backdrop-blur-md border border-white/12 px-4 py-3 shadow-2xl flex items-center justify-between gap-3 transition-all duration-200 ${
        hasPlayer ? 'bottom-[142px] lg:bottom-24' : 'bottom-[76px] lg:bottom-6'
      }`}
    >
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-[#F8F9FF] truncate">
          {isUpdating ? `Updating ${BRAND_NAME}...` : 'Update Ready'}
        </p>
        <p className="text-[11px] text-[#A9A5C7] truncate mt-0.5 tabular-nums">
          {BRAND_NAME} v{targetVersion} <span aria-hidden="true">·</span> Playback stays active
          until reload
        </p>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => void applyUpdateNow()}
          disabled={isUpdating}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--primary)] hover:opacity-95 disabled:opacity-60 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-opacity whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${isUpdating ? 'animate-spin' : ''}`} />
          <span>{isUpdating ? 'Reloading' : 'Reload & Update'}</span>
        </button>

        {!isUpdating && (
          <button
            type="button"
            onClick={dismissBanner}
            aria-label="Dismiss update banner"
            className="min-h-[44px] min-w-[44px] rounded-xl text-[#A9A5C7] hover:text-white hover:bg-white/[0.08] inline-flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
    </aside>
  );
};
