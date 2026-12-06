import { RepeatMode, UnifiedTrack } from '../types/music';

export interface QueueState {
  queue: UnifiedTrack[];
  currentIndex: number;
}

export const INITIAL_QUEUE_STATE: QueueState = {
  queue: [],
  currentIndex: -1,
};

export type QueueAction =
  | { type: 'PLAY_TRACK'; track: UnifiedTrack; contextQueue?: UnifiedTrack[] }
  | { type: 'PLAY_AT_INDEX'; index: number }
  | { type: 'ADD_NEXT'; track: UnifiedTrack; generatedId?: string }
  | { type: 'ADD_END'; track: UnifiedTrack; generatedId?: string }
  | { type: 'REMOVE_AT'; index: number }
  | { type: 'MOVE_ITEM'; fromIndex: number; toIndex: number }
  | { type: 'APPEND_TRACKS'; tracks: UnifiedTrack[]; advanceToFirstAdded?: boolean }
  | {
      type: 'STEP_NEXT';
      isShuffled: boolean;
      repeatMode?: RepeatMode;
      wrap?: boolean;
      random?: () => number;
    }
  | { type: 'STEP_PREVIOUS' }
  | {
      type: 'REPLACE_VIDEO_ID';
      trackId: string;
      failedVideoId?: string;
      nextVideoId: string;
      durationSeconds?: number;
    }
  | {
      type: 'UPGRADE_TRACK_TO_LOCAL';
      trackId: string;
      youtubeVideoId?: string;
      localBlobKey: string;
      thumbnailUrl?: string;
      mimeType?: string;
    }
  | { type: 'CLEAR' };

function pickNextShuffledIndex(
  length: number,
  currentIndex: number,
  randomFn: () => number
): number {
  if (length <= 1) return length === 1 ? 0 : -1;
  const candidates: number[] = [];
  for (let i = 0; i < length; i++) {
    if (i !== currentIndex) candidates.push(i);
  }
  if (candidates.length === 0) return currentIndex;
  const raw = randomFn();
  const safeUnit = Number.isFinite(raw) ? Math.max(0, Math.min(0.9999999, Math.abs(raw % 1))) : 0;
  return candidates[Math.floor(safeUnit * candidates.length)];
}

export function queueReducer(state: QueueState, action: QueueAction): QueueState {
  switch (action.type) {
    case 'PLAY_TRACK': {
      const { track, contextQueue } = action;
      if (contextQueue && contextQueue.length > 0) {
        const foundIdx = contextQueue.findIndex((t) => t.id === track.id);
        if (foundIdx >= 0) {
          return {
            queue: [...contextQueue],
            currentIndex: foundIdx,
          };
        }
        return {
          queue: [track, ...contextQueue],
          currentIndex: 0,
        };
      }

      const existingIdx = state.queue.findIndex((t) => t.id === track.id);
      if (existingIdx >= 0) {
        return {
          queue: state.queue,
          currentIndex: existingIdx,
        };
      }

      const nextQueue = [...state.queue, track];
      return {
        queue: nextQueue,
        currentIndex: nextQueue.length - 1,
      };
    }

    case 'PLAY_AT_INDEX': {
      if (action.index < 0 || action.index >= state.queue.length) {
        return state;
      }
      if (action.index === state.currentIndex) return state;
      return {
        queue: state.queue,
        currentIndex: action.index,
      };
    }

    case 'ADD_NEXT': {
      if (state.queue.length === 0) {
        return {
          queue: [action.track],
          currentIndex: 0,
        };
      }
      const insertAt = Math.max(0, Math.min(state.queue.length, state.currentIndex + 1));
      const nextQueue = [...state.queue];
      nextQueue.splice(insertAt, 0, {
        ...action.track,
        id: action.generatedId || `${action.track.id}_q_${Date.now().toString(36)}`,
      });
      return {
        queue: nextQueue,
        currentIndex: state.currentIndex,
      };
    }

    case 'ADD_END': {
      if (state.queue.length === 0) {
        return {
          queue: [action.track],
          currentIndex: 0,
        };
      }
      return {
        queue: [
          ...state.queue,
          {
            ...action.track,
            id: action.generatedId || `${action.track.id}_q_${Date.now().toString(36)}`,
          },
        ],
        currentIndex: state.currentIndex,
      };
    }

    case 'REMOVE_AT': {
      const { index } = action;
      if (index < 0 || index >= state.queue.length) return state;
      const nextQueue = state.queue.filter((_, i) => i !== index);
      let nextIndex = state.currentIndex;
      if (nextQueue.length === 0) {
        nextIndex = -1;
      } else if (index < state.currentIndex) {
        nextIndex = state.currentIndex - 1;
      } else if (index === state.currentIndex) {
        nextIndex = Math.min(state.currentIndex, nextQueue.length - 1);
      }
      return {
        queue: nextQueue,
        currentIndex: nextIndex,
      };
    }

    case 'MOVE_ITEM': {
      const { fromIndex, toIndex } = action;
      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= state.queue.length ||
        toIndex >= state.queue.length ||
        fromIndex === toIndex
      ) {
        return state;
      }
      const nextQueue = [...state.queue];
      const [moved] = nextQueue.splice(fromIndex, 1);
      nextQueue.splice(toIndex, 0, moved);

      let nextIndex = state.currentIndex;
      if (state.currentIndex === fromIndex) {
        nextIndex = toIndex;
      } else if (fromIndex < state.currentIndex && toIndex >= state.currentIndex) {
        nextIndex = state.currentIndex - 1;
      } else if (fromIndex > state.currentIndex && toIndex <= state.currentIndex) {
        nextIndex = state.currentIndex + 1;
      }

      return {
        queue: nextQueue,
        currentIndex: nextIndex,
      };
    }

    case 'APPEND_TRACKS': {
      if (action.tracks.length === 0) return state;
      const firstAddedIdx = state.queue.length;
      return {
        queue: [...state.queue, ...action.tracks],
        currentIndex: action.advanceToFirstAdded ? firstAddedIdx : state.currentIndex,
      };
    }

    case 'STEP_NEXT': {
      if (state.queue.length === 0) return state;
      if (action.isShuffled && state.queue.length > 1) {
        const picked = pickNextShuffledIndex(
          state.queue.length,
          state.currentIndex,
          action.random ?? Math.random
        );
        return {
          queue: state.queue,
          currentIndex: picked,
        };
      }
      if (state.currentIndex + 1 < state.queue.length) {
        return {
          queue: state.queue,
          currentIndex: state.currentIndex + 1,
        };
      }
      if (action.wrap || action.repeatMode === 'all') {
        return {
          queue: state.queue,
          currentIndex: 0,
        };
      }
      return state;
    }

    case 'STEP_PREVIOUS': {
      if (state.queue.length === 0) return state;
      const prevIdx = state.currentIndex - 1 >= 0 ? state.currentIndex - 1 : state.queue.length - 1;
      return {
        queue: state.queue,
        currentIndex: prevIdx,
      };
    }

    case 'REPLACE_VIDEO_ID': {
      let changed = false;
      const nextQueue = state.queue.map((item) => {
        const matchesId = item.id === action.trackId;
        const matchesVideo = !action.failedVideoId || item.youtubeVideoId === action.failedVideoId;
        if (matchesId && matchesVideo) {
          changed = true;
          return {
            ...item,
            youtubeVideoId: action.nextVideoId,
            durationSeconds: action.durationSeconds || item.durationSeconds,
          };
        }
        return item;
      });
      return changed ? { queue: nextQueue, currentIndex: state.currentIndex } : state;
    }

    case 'UPGRADE_TRACK_TO_LOCAL': {
      let changed = false;
      const nextQueue = state.queue.map((item) => {
        const matches =
          item.id === action.trackId &&
          (!action.youtubeVideoId || item.youtubeVideoId === action.youtubeVideoId);
        if (matches) {
          changed = true;
          return {
            ...item,
            source: 'local' as const,
            localBlobKey: action.localBlobKey,
            thumbnailUrl: action.thumbnailUrl || item.thumbnailUrl,
            mimeType: action.mimeType || 'audio/mpeg',
          };
        }
        return item;
      });
      return changed ? { queue: nextQueue, currentIndex: state.currentIndex } : state;
    }

    case 'CLEAR': {
      if (state.queue.length === 0 && state.currentIndex === -1) return state;
      return INITIAL_QUEUE_STATE;
    }
  }
}

export function resolveSafePlayerOrigin(origin?: string | null): string | undefined {
  const raw =
    origin !== undefined
      ? origin
      : typeof window !== 'undefined' && window.location
        ? window.location.origin
        : undefined;
  if (!raw || raw === 'null') return undefined;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.origin;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export function safeInvokePlayerMethod<T = unknown>(
  player: unknown,
  method: string,
  ...args: unknown[]
): T | undefined {
  if (!player || typeof player !== 'object') return undefined;
  const record = player as Record<string, unknown>;
  const fn = record[method];
  if (typeof fn !== 'function') return undefined;
  try {
    return (fn as (...callArgs: unknown[]) => T).apply(player, args);
  } catch {
    return undefined;
  }
}
