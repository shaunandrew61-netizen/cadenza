import React, { useEffect, useState } from 'react';
import { fetchArtistsMetadata, getCachedArtistPortrait } from '../services/youtubeApi';
import { sanitizeDisplayUrl } from '../utils/security';

interface ArtistAvatarProps {
  name: string;
  src?: string;
  className?: string;
}

const AVATAR_GRADIENTS = [
  'from-[#8A2BE2]/75 to-[#1A0B2E]',
  'from-[#D946EF]/70 to-[#1A0B2E]',
  'from-indigo-600/75 to-[#1A0B2E]',
  'from-violet-600/75 to-[#1A0B2E]',
  'from-cyan-600/70 to-[#1A0B2E]',
  'from-fuchsia-600/70 to-[#1A0B2E]',
];

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'A';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getGradientClass(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return AVATAR_GRADIENTS[hash % AVATAR_GRADIENTS.length];
}

export const ArtistAvatar: React.FC<ArtistAvatarProps> = ({
  name,
  src,
  className = 'w-14 h-14 rounded-full',
}) => {
  const [resolvedUrl, setResolvedUrl] = useState<string | undefined>(() => {
    const candidate = src || getCachedArtistPortrait(name);
    return sanitizeDisplayUrl(candidate, '', { allowRelative: true, allowSafeDataImage: true }) || undefined;
  });
  const [failed, setFailed] = useState<boolean>(false);

  useEffect(() => {
    setFailed(false);
    const immediate = sanitizeDisplayUrl(src || getCachedArtistPortrait(name), '', {
      allowRelative: true,
      allowSafeDataImage: true,
    });
    if (immediate) {
      setResolvedUrl(immediate);
      return;
    }

    let cancelled = false;
    fetchArtistsMetadata([name]).then((map) => {
      if (cancelled) return;
      const found = sanitizeDisplayUrl(map[name.trim().toLowerCase()], '', {
        allowRelative: true,
        allowSafeDataImage: true,
      });
      if (found) setResolvedUrl(found);
    });

    return () => {
      cancelled = true;
    };
  }, [name, src]);

  if (!resolvedUrl || failed) {
    return (
      <div
        role="img"
        aria-label={name}
        className={`bg-gradient-to-br ${getGradientClass(
          name
        )} border border-white/10 flex items-center justify-center text-[#F8F9FF] font-bold text-xs sm:text-sm select-none shrink-0 ${className}`}
      >
        <span>{getInitials(name)}</span>
      </div>
    );
  }

  return (
    <img
      src={resolvedUrl}
      alt={name}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover bg-[#17132B] border border-white/10 shrink-0 ${className}`}
    />
  );
};
