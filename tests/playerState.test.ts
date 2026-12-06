import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { createServer } from 'vite';
import { UnifiedTrack } from '../src/types/music';
import {
  INITIAL_QUEUE_STATE,
  queueReducer,
  resolveSafePlayerOrigin,
  safeInvokePlayerMethod,
} from '../src/utils/playerQueue';

function makeTrack(id: string, videoId = `vid_${id}`): UnifiedTrack {
  return {
    id,
    source: 'youtube',
    youtubeVideoId: videoId,
    title: `Song ${id}`,
    artist: `Artist ${id}`,
    albumOrChannel: 'Studio',
    durationSeconds: 185,
    thumbnailUrl: '/sonara-icon-192-v2.png',
  };
}

test('queueReducer atomically transitions PLAY_TRACK with and without contextQueue', () => {
  const a = makeTrack('a');
  const b = makeTrack('b');
  const c = makeTrack('c');

  // Play track inside a supplied context queue
  let state = queueReducer(INITIAL_QUEUE_STATE, {
    type: 'PLAY_TRACK',
    track: b,
    contextQueue: [a, b, c],
  });
  assert.equal(state.queue.length, 3);
  assert.equal(state.currentIndex, 1);

  // Play track absent from context queue prepends it at index 0
  const d = makeTrack('d');
  state = queueReducer(state, {
    type: 'PLAY_TRACK',
    track: d,
    contextQueue: [a, b],
  });
  assert.equal(state.queue.length, 3);
  assert.equal(state.queue[0].id, 'd');
  assert.equal(state.currentIndex, 0);

  // Play existing track without contextQueue selects existing index
  state = queueReducer(state, {
    type: 'PLAY_TRACK',
    track: b,
  });
  assert.equal(state.queue.length, 3);
  assert.equal(state.currentIndex, 2);

  // Play new track without contextQueue appends and selects it
  const e = makeTrack('e');
  state = queueReducer(state, {
    type: 'PLAY_TRACK',
    track: e,
  });
  assert.equal(state.queue.length, 4);
  assert.equal(state.currentIndex, 3);
});

test('queueReducer keeps currentIndex synchronized across REMOVE_AT, MOVE_ITEM, ADD_NEXT, and ADD_END', () => {
  const a = makeTrack('a');
  const b = makeTrack('b');
  const c = makeTrack('c');

  let state = queueReducer(INITIAL_QUEUE_STATE, { type: 'ADD_NEXT', track: a });
  assert.equal(state.currentIndex, 0);

  state = queueReducer(state, { type: 'ADD_NEXT', track: b, generatedId: 'b_next' });
  state = queueReducer(state, { type: 'ADD_END', track: c, generatedId: 'c_end' });
  assert.deepEqual(
    state.queue.map((t) => t.id),
    ['a', 'b_next', 'c_end']
  );
  assert.equal(state.currentIndex, 0);

  // Move active track a (0 -> 2)
  state = queueReducer(state, { type: 'MOVE_ITEM', fromIndex: 0, toIndex: 2 });
  assert.deepEqual(
    state.queue.map((t) => t.id),
    ['b_next', 'c_end', 'a']
  );
  assert.equal(state.currentIndex, 2);

  // Remove item before active (index 0) -> shifts active index down
  state = queueReducer(state, { type: 'REMOVE_AT', index: 0 });
  assert.deepEqual(
    state.queue.map((t) => t.id),
    ['c_end', 'a']
  );
  assert.equal(state.currentIndex, 1);

  // Remove remaining items down to empty queue
  state = queueReducer(state, { type: 'REMOVE_AT', index: 1 });
  assert.equal(state.currentIndex, 0);
  state = queueReducer(state, { type: 'REMOVE_AT', index: 0 });
  assert.equal(state.currentIndex, -1);
  assert.equal(state.queue.length, 0);
});

test('queueReducer STEP_NEXT shuffle never loops infinitely or repeats active index', () => {
  const a = makeTrack('a');
  const b = makeTrack('b');
  const c = makeTrack('c');
  const start = queueReducer(INITIAL_QUEUE_STATE, {
    type: 'PLAY_TRACK',
    track: a,
    contextQueue: [a, b, c],
  });

  // Even with constant Math.random() returning 0, shuffle excludes currentIndex and returns immediately
  const next = queueReducer(start, {
    type: 'STEP_NEXT',
    isShuffled: true,
    wrap: false,
    random: () => 0,
  });
  assert.notEqual(next.currentIndex, 0);
  assert.equal(next.currentIndex, 1);
});

test('queueReducer REPLACE_VIDEO_ID and UPGRADE_TRACK_TO_LOCAL match by track identity instead of stale index', () => {
  const a = makeTrack('a', 'yt_orig_a');
  const b = makeTrack('b', 'yt_orig_b');
  let state = queueReducer(INITIAL_QUEUE_STATE, {
    type: 'PLAY_TRACK',
    track: a,
    contextQueue: [a, b],
  });

  // User skips to track b while track a async fallback/upgrade finishes
  state = queueReducer(state, { type: 'PLAY_AT_INDEX', index: 1 });
  assert.equal(state.currentIndex, 1);

  state = queueReducer(state, {
    type: 'REPLACE_VIDEO_ID',
    trackId: 'a',
    failedVideoId: 'yt_orig_a',
    nextVideoId: 'yt_fallback_a',
    durationSeconds: 210,
  });
  assert.equal(state.queue[0].youtubeVideoId, 'yt_fallback_a');
  assert.equal(state.queue[0].durationSeconds, 210);
  assert.equal(state.queue[1].youtubeVideoId, 'yt_orig_b');

  state = queueReducer(state, {
    type: 'UPGRADE_TRACK_TO_LOCAL',
    trackId: 'b',
    youtubeVideoId: 'yt_orig_b',
    localBlobKey: 'scope::yt_orig_b',
    mimeType: 'audio/mpeg',
  });
  assert.equal(state.queue[1].source, 'local');
  assert.equal(state.queue[1].localBlobKey, 'scope::yt_orig_b');
  assert.equal(state.queue[0].source, 'youtube');
});

test('resolveSafePlayerOrigin rejects sandboxed null and non-HTTP origins', () => {
  assert.equal(resolveSafePlayerOrigin('null'), undefined);
  assert.equal(resolveSafePlayerOrigin(null), undefined);
  assert.equal(resolveSafePlayerOrigin(''), undefined);
  assert.equal(resolveSafePlayerOrigin('javascript:alert(1)'), undefined);
  assert.equal(resolveSafePlayerOrigin('file:///index.html'), undefined);
  assert.equal(
    resolveSafePlayerOrigin('https://aistudio.google.com/apps/preview'),
    'https://aistudio.google.com'
  );
  assert.equal(resolveSafePlayerOrigin('http://localhost:3000'), 'http://localhost:3000');
});

test('safeInvokePlayerMethod swallows player API errors and preserves instance context', () => {
  assert.equal(safeInvokePlayerMethod(null, 'playVideo'), undefined);
  assert.equal(safeInvokePlayerMethod({}, 'missingFn'), undefined);
  assert.equal(
    safeInvokePlayerMethod(
      {
        getCurrentTime() {
          throw new Error('Player iframe detached');
        },
      },
      'getCurrentTime'
    ),
    undefined
  );

  const mockPlayer = {
    volume: 50,
    setVolume(next: number) {
      this.volume = next;
      return this.volume;
    },
  };
  assert.equal(safeInvokePlayerMethod<number>(mockPlayer, 'setVolume', 72), 72);
  assert.equal(mockPlayer.volume, 72);
});

test('PlayerProvider, controls, and App root render cleanly via Vite SSR without DOM host collisions', async () => {
  const vite = await createServer({
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
    logLevel: 'silent',
  });
  try {
    const [
      { ErrorBoundary },
      { PlayerProvider },
      { LiveStageSpectrum },
      { NowPlayingPanel },
      { PlayerBar },
      { ExpandedPlayerSheet },
      { default: App },
    ] = await Promise.all([
      vite.ssrLoadModule('/src/components/ErrorBoundary.tsx'),
      vite.ssrLoadModule('/src/context/PlayerContext.tsx'),
      vite.ssrLoadModule('/src/components/LiveSpectrumBars.tsx'),
      vite.ssrLoadModule('/src/components/NowPlayingPanel.tsx'),
      vite.ssrLoadModule('/src/components/PlayerBar.tsx'),
      vite.ssrLoadModule('/src/components/ExpandedPlayerSheet.tsx'),
      vite.ssrLoadModule('/src/App.tsx'),
    ]);

    const sample = makeTrack('smoke_1');
    const playerHtml = renderToString(
      React.createElement(
        ErrorBoundary,
        null,
        React.createElement(
          PlayerProvider,
          null,
          React.createElement(LiveStageSpectrum, { active: true }),
          React.createElement(NowPlayingPanel, {
            recentlyPlayed: [sample],
            fallbackTracks: [sample],
            isCurrentTrackLiked: false,
            isCurrentTrackDownloaded: false,
            isDownloadingCurrent: false,
            onToggleCurrentLike: () => {},
            onDownloadCurrentTrack: () => {},
            onNavigate: () => {},
            onOpenArtist: () => {},
          }),
          React.createElement(PlayerBar, {
            isCurrentTrackLiked: false,
            isCurrentTrackDownloaded: false,
            isDownloadingCurrent: false,
            canManageYoutube: true,
            onToggleCurrentLike: () => {},
            onDownloadCurrentTrack: () => {},
          }),
          React.createElement(ExpandedPlayerSheet, {
            isCurrentTrackLiked: false,
            isCurrentTrackDownloaded: false,
            isDownloadingCurrent: false,
            canManageYoutube: true,
            onToggleCurrentLike: () => {},
            onDownloadCurrentTrack: () => {},
            onAddTrackToPlaylist: () => {},
          })
        )
      )
    );
    assert.ok(playerHtml.length > 200);
    // YouTube host must render an empty wrapper without a React-owned id="cadenza-yt-iframe-target" child
    assert.doesNotMatch(playerHtml, /id="cadenza-yt-iframe-target"/);

    const appHtml = renderToString(React.createElement(App));
    assert.ok(appHtml.length > 500);
    assert.match(appHtml, /Quick Picks|Play Featured|Personal audio studio|Cadenza/i);
  } finally {
    await vite.close();
  }
});
