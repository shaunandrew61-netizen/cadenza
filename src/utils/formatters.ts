export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(0)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function parseIsoDuration(iso?: string): number {
  if (!iso) return 0;
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 0;
  const hours = parseInt(match[1] || '0', 10);
  const minutes = parseInt(match[2] || '0', 10);
  const seconds = parseInt(match[3] || '0', 10);
  return hours * 3600 + minutes * 60 + seconds;
}

function decodeHtmlEntities(input: string): string {
  if (!input) return '';
  return input
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function cleanChannelArtistName(raw: string): string {
  return raw
    .replace(/\s*-\s*Topic$/i, '')
    .replace(/VEVO$/i, '')
    .replace(/\s+Official$/i, '')
    .trim();
}

export function cleanYouTubeMusicMetadata(
  rawTitle: string,
  rawChannelTitle: string
): { title: string; artist: string; albumOrChannel: string } {
  const decodedTitle = decodeHtmlEntities(rawTitle || 'Untitled Track').trim();
  const decodedChannel = decodeHtmlEntities(rawChannelTitle || '').trim();

  const isTopicChannel = /\s*-\s*Topic$/i.test(decodedChannel);
  const cleanedChannel = cleanChannelArtistName(decodedChannel) || 'Unknown Artist';

  // Strip common video noise (brackets or trailing HD/HQ/4K/Official Video tags) while preserving Remix/Live/Acoustic
  const strippedTitle = decodedTitle
    .replace(
      /\s*[\(\[]\s*(official\s*(music\s*)?(video|audio|lyric\s*video|visualizer)|hd|hq|4k(\s*remaster)?|lyrics?|audio)\s*[\)\]]/gi,
      ''
    )
    .replace(/\s+(?:HD|HQ|4K|Official\s+Video|Official\s+Audio|Lyric\s+Video)$/gi, '')
    .trim();

  if (isTopicChannel) {
    return {
      title: strippedTitle || decodedTitle,
      artist: cleanedChannel,
      albumOrChannel: '',
    };
  }

  // Many uploads format titles as "Artist - Track Title"
  const dashSplit = strippedTitle.split(/\s+[-–—]\s+/);
  if (dashSplit.length >= 2 && dashSplit[0].length <= 45) {
    const candidateArtist = dashSplit[0].trim();
    const candidateTitle = dashSplit.slice(1).join(' - ').trim();
    if (candidateArtist && candidateTitle) {
      return {
        title: candidateTitle,
        artist: candidateArtist,
        albumOrChannel: '',
      };
    }
  }

  return {
    title: strippedTitle || decodedTitle,
    artist: cleanedChannel,
    albumOrChannel: '',
  };
}

export function getCleanArtistSubtitle(track: {
  artist: string;
  source?: 'youtube' | 'local';
}): string {
  const cleanArtist = (track.artist || 'Unknown Artist')
    .replace(/\s*-\s*Topic$/i, '')
    .replace(/VEVO$/i, '')
    .trim();

  if (track.source === 'local') {
    return `${cleanArtist || 'Local Artist'} · Offline`;
  }
  return cleanArtist || 'Unknown Artist';
}

export function getTrackSignature(title: string, artist: string): string {
  const normTitle = (title || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  const normArtist = (artist || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  return `${normTitle}::${normArtist}`;
}
