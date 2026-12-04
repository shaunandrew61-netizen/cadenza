import React, { useEffect, useState } from 'react';
import {
  X,
  User as UserIcon,
  Smartphone,
  Check,
  Trash2,
  ArrowRight,
  Loader2,
  ArrowLeft,
} from 'lucide-react';
import {
  ActiveAccountSession,
  LocalListenerProfile,
  PROFILE_AVATAR_COLORS,
} from '../services/auth';
import { SonaraMark } from './BrandLogo';

export type AuthModalTab = 'profiles' | 'edit-profile';

interface AuthModalProps {
  open: boolean;
  initialTab?: AuthModalTab;
  activeSession: ActiveAccountSession;
  localProfiles: LocalListenerProfile[];
  onClose: () => void;
  onSelectLocalProfile: (profile: LocalListenerProfile) => void;
  onCreateLocalProfile: (displayName: string, avatarColor: string) => void;
  onDeleteLocalProfile: (profileId: string) => void;
  onSaveProfileEdit: (updates: { displayName: string; avatarColor: string }) => Promise<void>;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  initialTab = 'profiles',
  activeSession,
  localProfiles,
  onClose,
  onSelectLocalProfile,
  onCreateLocalProfile,
  onDeleteLocalProfile,
  onSaveProfileEdit,
}) => {
  const [tab, setTab] = useState<AuthModalTab>(initialTab);
  const [displayName, setDisplayName] = useState('');
  const [avatarColor, setAvatarColor] = useState<string>(PROFILE_AVATAR_COLORS[2]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [newProfileName, setNewProfileName] = useState('');
  const [newProfileColor, setNewProfileColor] = useState<string>(PROFILE_AVATAR_COLORS[2]);

  useEffect(() => {
    if (!open) return;
    const resolvedTab: AuthModalTab =
      initialTab === 'edit-profile' ? 'edit-profile' : 'profiles';
    setTab(resolvedTab);
    setErrorMessage(null);
    if (resolvedTab === 'edit-profile') {
      setDisplayName(activeSession.displayName);
      setAvatarColor(activeSession.avatarColor || PROFILE_AVATAR_COLORS[2]);
    } else {
      setDisplayName('');
    }
  }, [open, initialTab, activeSession]);

  if (!open) return null;

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    const trimmed = displayName.trim();
    if (!trimmed) {
      setErrorMessage('Display name cannot be empty.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onSaveProfileEdit({
        displayName: trimmed,
        avatarColor,
      });
      onClose();
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Something went wrong. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLocalProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    const trimmed = newProfileName.trim();
    if (!trimmed) {
      setErrorMessage('Enter a device account name to continue.');
      return;
    }
    onCreateLocalProfile(trimmed, newProfileColor);
    setNewProfileName('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[115] flex items-end sm:items-center justify-center bg-[#080713]/80 backdrop-blur-md p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sonara-auth-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#100D20] border border-[#8A2BE2]/25 shadow-2xl p-6 sm:p-7 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header with SONARA Emblem */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <SonaraMark
              size={40}
              className="shrink-0 drop-shadow-[0_4px_14px_rgba(138,43,226,0.45)]"
            />
            <div>
              <h2
                id="sonara-auth-title"
                className="font-display text-lg sm:text-xl font-bold text-[#F8F9FF]"
              >
                {tab === 'edit-profile' ? 'Edit Device Account' : 'Device Account'}
              </h2>
              <p className="text-xs text-[#A9A5C7] mt-0.5">
                {tab === 'edit-profile'
                  ? 'Update how your device profile appears across Cadenza'
                  : 'Automatic offline-ready listener accounts saved on this device'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close device account modal"
            className="w-10 h-10 rounded-full flex items-center justify-center text-[#A9A5C7] hover:text-white hover:bg-white/[0.06] transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Alerts */}
        {errorMessage && (
          <div className="rounded-2xl bg-rose-500/10 border border-rose-500/30 p-3.5">
            <p className="text-xs text-rose-200 leading-relaxed">{errorMessage}</p>
          </div>
        )}

        {tab === 'edit-profile' ? (
          <form onSubmit={handleEditSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="auth-display-name"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Display name
              </label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="auth-display-name"
                  type="text"
                  required
                  maxLength={60}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="What should we call you?"
                  className="w-full h-11 rounded-xl bg-[#080713] border border-white/10 pl-10 pr-3.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[var(--primary)]"
                />
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-slate-300 mb-2">Profile badge color</p>
              <div className="flex items-center gap-2.5">
                {PROFILE_AVATAR_COLORS.map((color) => {
                  const selected = avatarColor.toLowerCase() === color.toLowerCase();
                  return (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setAvatarColor(color)}
                      aria-label={`Select color ${color}`}
                      style={{ backgroundColor: color }}
                      className={`w-8 h-8 rounded-full flex items-center justify-center transition-transform ${
                        selected
                          ? 'ring-2 ring-white ring-offset-2 ring-offset-[#100D20] scale-110'
                          : 'opacity-80 hover:opacity-100'
                      }`}
                    >
                      {selected && <Check className="w-3.5 h-3.5 text-white stroke-[3]" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setTab('profiles');
                  setErrorMessage(null);
                }}
                className="min-h-[46px] px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-xs font-semibold text-[#F8F9FF] inline-flex items-center gap-1.5 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Profiles</span>
              </button>

              <button
                type="submit"
                disabled={isSubmitting}
                className="flex-1 min-h-[46px] rounded-xl bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white text-sm font-bold inline-flex items-center justify-center gap-2 hover:opacity-95 transition-opacity disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <span>Save profile</span>
                )}
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-5">
            {localProfiles.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-300">Saved on this device</p>
                <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                  {localProfiles.map((profile) => {
                    const isActive =
                      activeSession.mode === 'local' && activeSession.uid === profile.id;
                    return (
                      <div
                        key={profile.id}
                        className={`rounded-2xl border p-2.5 flex items-center justify-between gap-3 transition-colors ${
                          isActive
                            ? 'bg-[var(--accent)] border-[var(--primary)]/40'
                            : 'bg-[#080713] border-white/[0.07] hover:border-white/15'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onSelectLocalProfile(profile);
                            onClose();
                          }}
                          className="flex items-center gap-3 min-w-0 flex-1 text-left"
                        >
                          <span
                            style={{ backgroundColor: profile.avatarColor }}
                            className="w-9 h-9 rounded-full text-white font-bold text-sm flex items-center justify-center shrink-0"
                          >
                            {profile.displayName.charAt(0).toUpperCase()}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-white truncate">
                              {profile.displayName}
                            </p>
                            <p className="text-[11px] text-slate-400 truncate">
                              @{profile.handle} · {isActive ? 'Active device account' : 'Tap to switch'}
                            </p>
                          </div>
                        </button>

                        {!isActive && (
                          <button
                            type="button"
                            onClick={() => onDeleteLocalProfile(profile.id)}
                            aria-label={`Remove ${profile.displayName}`}
                            className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <form onSubmit={handleLocalProfileSubmit} className="space-y-3.5 pt-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <Smartphone className="w-3.5 h-3.5 text-[var(--primary)]" />
                <span>Create instant device account</span>
              </div>

              <input
                type="text"
                maxLength={60}
                value={newProfileName}
                onChange={(e) => setNewProfileName(e.target.value)}
                placeholder="Account name (e.g. Alex, Workout Mix)"
                className="w-full h-11 rounded-xl bg-[#080713] border border-white/10 px-3.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[var(--primary)]"
              />

              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  {PROFILE_AVATAR_COLORS.map((color) => {
                    const selected = newProfileColor.toLowerCase() === color.toLowerCase();
                    return (
                      <button
                        key={color}
                        type="button"
                        onClick={() => setNewProfileColor(color)}
                        aria-label={`Choose profile color ${color}`}
                        style={{ backgroundColor: color }}
                        className={`w-7 h-7 rounded-full flex items-center justify-center transition-transform ${
                          selected
                            ? 'ring-2 ring-white ring-offset-2 ring-offset-[#100D20] scale-110'
                            : 'opacity-80 hover:opacity-100'
                        }`}
                      >
                        {selected && <Check className="w-3 h-3 text-white stroke-[3]" />}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="submit"
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white text-xs font-bold inline-flex items-center gap-1.5 hover:opacity-95 transition-opacity whitespace-nowrap"
                >
                  <span>Start Listening</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
