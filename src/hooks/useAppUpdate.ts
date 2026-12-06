import { useSyncExternalStore } from 'react';
import {
  applyPendingAppUpdateNow,
  checkForAppUpdate,
  dismissAppUpdateBanner,
  getAppUpdateSnapshot,
  subscribeAppUpdate,
} from '../utils/appUpdate';

export function useAppUpdate() {
  const snapshot = useSyncExternalStore(
    subscribeAppUpdate,
    getAppUpdateSnapshot,
    getAppUpdateSnapshot
  );

  return {
    ...snapshot,
    checkForUpdate: checkForAppUpdate,
    applyUpdateNow: applyPendingAppUpdateNow,
    dismissBanner: dismissAppUpdateBanner,
  };
}
