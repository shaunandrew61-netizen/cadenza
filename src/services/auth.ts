import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
  onAuthStateChanged,
  signOut,
  User,
} from 'firebase/auth';
import { auth } from './firebase';
import firebaseConfig from '../../firebase-applet-config.json';
import { safeJsonParse, sanitizeHexColor } from '../utils/security';

export const PROFILE_AVATAR_COLORS = [
  '#f43f5e',
  '#e11d48',
  '#8b5cf6',
  '#06b6d4',
  '#f59e0b',
  '#ec4899',
] as const;

export interface LocalListenerProfile {
  id: string;
  displayName: string;
  handle: string;
  avatarColor: string;
  createdAt: number;
}

export interface ActiveAccountSession {
  mode: 'cloud' | 'local' | 'guest';
  uid: string;
  displayName: string;
  handle: string;
  email?: string;
  avatarColor: string;
}

export class EmailAuthNotEnabledError extends Error {
  consoleUrl: string;

  constructor() {
    super(
      'Email/Password sign-in is not enabled yet in Firebase Console. Enable it under Authentication → Sign-in method, or use a Local Profile.'
    );
    this.name = 'EmailAuthNotEnabledError';
    this.consoleUrl = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/providers`;
  }
}

const LOCAL_PROFILES_KEY = 'sonara_local_profiles_v1';
const ACTIVE_LOCAL_PROFILE_KEY = 'sonara_active_local_profile_v1';

export function buildHandleFromName(input: string, fallback = 'listener'): string {
  const cleaned = input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '')
    .slice(0, 28);
  return cleaned.length >= 2 ? cleaned : fallback;
}

export function pickAvatarColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return PROFILE_AVATAR_COLORS[Math.abs(hash) % PROFILE_AVATAR_COLORS.length];
}

export function loadLocalProfiles(): LocalListenerProfile[] {
  try {
    const raw = localStorage.getItem(LOCAL_PROFILES_KEY);
    if (!raw) return [];
    const parsed = safeJsonParse<unknown[]>(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is Record<string, unknown> => {
        return Boolean(
          item &&
            typeof item === 'object' &&
            typeof (item as Record<string, unknown>).id === 'string' &&
            typeof (item as Record<string, unknown>).displayName === 'string' &&
            String((item as Record<string, unknown>).displayName).trim().length > 0
        );
      })
      .map((item) => {
        const displayName = String(item.displayName).trim().slice(0, 60);
        return {
          id: String(item.id).slice(0, 64),
          displayName,
          handle: buildHandleFromName(
            typeof item.handle === 'string' ? item.handle : displayName,
            'listener'
          ),
          avatarColor: sanitizeHexColor(item.avatarColor, pickAvatarColor(displayName)),
          createdAt:
            typeof item.createdAt === 'number' && Number.isFinite(item.createdAt)
              ? item.createdAt
              : Date.now(),
        };
      });
  } catch {
    return [];
  }
}

function saveLocalProfiles(profiles: LocalListenerProfile[]): void {
  try {
    localStorage.setItem(LOCAL_PROFILES_KEY, JSON.stringify(profiles));
  } catch {
    // Ignore storage quota errors
  }
}

export function getActiveLocalProfile(): LocalListenerProfile | null {
  try {
    let activeId: string | null = null;
    if (typeof window !== 'undefined' && window.sessionStorage) {
      activeId = window.sessionStorage.getItem(ACTIVE_LOCAL_PROFILE_KEY);
      if (!activeId) {
        const legacyId = window.localStorage?.getItem(ACTIVE_LOCAL_PROFILE_KEY) || null;
        if (legacyId) {
          window.sessionStorage.setItem(ACTIVE_LOCAL_PROFILE_KEY, legacyId);
          window.localStorage.removeItem(ACTIVE_LOCAL_PROFILE_KEY);
          activeId = legacyId;
        }
      } else {
        window.localStorage?.removeItem(ACTIVE_LOCAL_PROFILE_KEY);
      }
    }
    if (!activeId) return null;
    const profiles = loadLocalProfiles();
    return profiles.find((p) => p.id === activeId) || null;
  } catch {
    return null;
  }
}

export function setActiveLocalProfileId(profileId: string | null): void {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      if (profileId) {
        window.sessionStorage.setItem(ACTIVE_LOCAL_PROFILE_KEY, profileId);
      } else {
        window.sessionStorage.removeItem(ACTIVE_LOCAL_PROFILE_KEY);
      }
    }
    window.localStorage?.removeItem(ACTIVE_LOCAL_PROFILE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function createLocalProfile(
  displayName: string,
  avatarColor?: string
): LocalListenerProfile {
  const cleanName = displayName.trim().slice(0, 60) || 'Listener';
  const id = `local_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const profile: LocalListenerProfile = {
    id,
    displayName: cleanName,
    handle: buildHandleFromName(cleanName, `listener_${id.slice(-4)}`),
    avatarColor:
      avatarColor && /^#[0-9a-fA-F]{6}$/.test(avatarColor)
        ? avatarColor
        : pickAvatarColor(cleanName),
    createdAt: Date.now(),
  };
  const existing = loadLocalProfiles();
  saveLocalProfiles([profile, ...existing]);
  setActiveLocalProfileId(profile.id);
  return profile;
}

export function updateLocalProfileDetails(
  profileId: string,
  updates: { displayName?: string; avatarColor?: string }
): LocalListenerProfile | null {
  const profiles = loadLocalProfiles();
  let updatedItem: LocalListenerProfile | null = null;
  const next = profiles.map((p) => {
    if (p.id !== profileId) return p;
    const nextName =
      updates.displayName !== undefined
        ? updates.displayName.trim().slice(0, 60) || p.displayName
        : p.displayName;
    const nextColor =
      updates.avatarColor && /^#[0-9a-fA-F]{6}$/.test(updates.avatarColor)
        ? updates.avatarColor
        : p.avatarColor;
    updatedItem = {
      ...p,
      displayName: nextName,
      handle: buildHandleFromName(nextName, p.handle),
      avatarColor: nextColor,
    };
    return updatedItem;
  });
  saveLocalProfiles(next);
  return updatedItem;
}

export function deleteLocalProfileById(profileId: string): void {
  const profiles = loadLocalProfiles().filter((p) => p.id !== profileId);
  saveLocalProfiles(profiles);
  if (getActiveLocalProfile()?.id === profileId) {
    setActiveLocalProfileId(null);
  }
}

export function ensureAutoDeviceLogin(): {
  profile: LocalListenerProfile;
  createdDefault: boolean;
} {
  const active = getActiveLocalProfile();
  if (active) {
    return { profile: active, createdDefault: false };
  }

  const existing = loadLocalProfiles();
  if (existing.length > 0) {
    setActiveLocalProfileId(existing[0].id);
    return { profile: existing[0], createdDefault: false };
  }

  const profile = createLocalProfile('Listener', PROFILE_AVATAR_COLORS[2]);
  try {
    const guestTasteRaw =
      window.sessionStorage?.getItem('sonara_taste_prefs_v1') ||
      window.localStorage?.getItem('sonara_taste_prefs_v1') ||
      window.localStorage?.getItem('velotune_taste_prefs_v1');
    const scopedTasteKey = `sonara_taste_prefs_v1_${profile.id}`;
    if (guestTasteRaw && window.sessionStorage && !window.sessionStorage.getItem(scopedTasteKey)) {
      window.sessionStorage.setItem(scopedTasteKey, guestTasteRaw);
    }
    window.localStorage?.removeItem('sonara_taste_prefs_v1');
    window.localStorage?.removeItem('velotune_taste_prefs_v1');
  } catch {
    // Ignore storage access issues
  }
  return { profile, createdDefault: true };
}

function mapAuthError(error: any): Error {
  const code = error?.code || '';
  if (code === 'auth/operation-not-allowed') {
    return new EmailAuthNotEnabledError();
  }
  if (code === 'auth/email-already-in-use') {
    return new Error('An account with this email already exists. Try logging in instead.');
  }
  if (code === 'auth/invalid-email') {
    return new Error('Please enter a valid email address.');
  }
  if (code === 'auth/weak-password') {
    return new Error('Password must be at least 6 characters long.');
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return new Error('Incorrect email or password. Please check your credentials and try again.');
  }
  if (code === 'auth/too-many-requests') {
    return new Error('Too many attempts. Please wait a moment before trying again.');
  }
  if (code === 'auth/network-request-failed') {
    return new Error('Network unavailable. Check your connection or use a Local Profile.');
  }
  return error instanceof Error ? error : new Error('Authentication failed. Please try again.');
}

export function subscribeAuthState(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(
    auth,
    (user) => callback(user),
    () => callback(null)
  );
}

export async function signUpWithEmail(params: {
  email: string;
  password: string;
  displayName: string;
}): Promise<User> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('You appear to be offline. Reconnect to create a cloud account.');
  }
  const cleanEmail = params.email.trim();
  const cleanName = params.displayName.trim().slice(0, 60);
  if (!cleanName) {
    throw new Error('Please enter a display name for your profile.');
  }

  try {
    const credential = await createUserWithEmailAndPassword(auth, cleanEmail, params.password);
    await updateProfile(credential.user, { displayName: cleanName });
    return credential.user;
  } catch (err) {
    throw mapAuthError(err);
  }
}

export async function signInWithEmail(params: {
  email: string;
  password: string;
}): Promise<User> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('You appear to be offline. Reconnect to log in to your cloud account.');
  }
  try {
    const credential = await signInWithEmailAndPassword(
      auth,
      params.email.trim(),
      params.password
    );
    return credential.user;
  } catch (err) {
    throw mapAuthError(err);
  }
}

export async function requestPasswordReset(email: string): Promise<void> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('Reconnect to send a password reset email.');
  }
  try {
    await sendPasswordResetEmail(auth, email.trim());
  } catch (err) {
    throw mapAuthError(err);
  }
}

export async function updateAuthDisplayName(displayName: string): Promise<void> {
  if (!auth.currentUser) return;
  const cleanName = displayName.trim().slice(0, 60);
  if (!cleanName) return;
  await updateProfile(auth.currentUser, { displayName: cleanName });
}

export async function logout(): Promise<void> {
  if (auth.currentUser) {
    await signOut(auth);
  }
  setActiveLocalProfileId(null);
}
