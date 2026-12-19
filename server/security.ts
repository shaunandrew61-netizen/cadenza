import type express from 'express';
import net from 'net';

export const ARTWORK_ALLOWED_HOSTS = [
  'ytimg.com',
  'ggpht.com',
  'googleusercontent.com',
  'dzcdn.net',
  'deezer.com',
  'sndcdn.com',
  'mzstatic.com',
];

export const MEDIA_ALLOWED_HOSTS = [
  'googlevideo.com',
  'sndcdn.com',
  'soundcloud.com',
  'soundcloud.cloud',
  'audius.co',
  'mzstatic.com',
  'itunes.apple.com',
  'dzcdn.net',
  'deezer.com',
  'ytimg.com',
];

export const SAFE_ARTWORK_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]);

const DEFAULT_TRUSTED_HOST_SUFFIXES = [
  'velotune.onrender.com',
  'cadenza.onrender.com',
  '.onrender.com',
  '.run.app',
  '.fly.dev',
  '.web.app',
  '.firebaseapp.com',
];

export function sanitizeSearchTerm(raw: unknown, maxLength = 120): string {
  return String(raw ?? '')
    .replace(/[\x00-\x1f\x7f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export function sanitizePromptField(raw: unknown, maxLength = 100): string {
  return sanitizeSearchTerm(raw, maxLength)
    .replace(/["`\\{}[\]<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function sanitizeHeaderText(raw: string, fallback: string): string {
  const cleaned = String(raw ?? '')
    .replace(/\.{2,}/g, ' ')
    .replace(/[\x00-\x1f\x7f"\\/:*?<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[-+=@]+/, '')
    .trim();
  return (cleaned || fallback).slice(0, 90);
}

export function sanitizeTrackNumericId(raw: unknown): string | null {
  const str = String(raw ?? '').trim();
  return /^\d{1,16}$/.test(str) ? str : null;
}

export function isValidHostHeader(host: string): boolean {
  if (!host || host.length > 253) return false;
  if (
    !/^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*(?::\d{1,5})?$/.test(
      host
    )
  ) {
    return false;
  }
  const portIdx = host.lastIndexOf(':');
  if (portIdx !== -1) {
    const portNum = Number(host.slice(portIdx + 1));
    if (!Number.isInteger(portNum) || portNum < 1 || portNum > 65535) return false;
  }
  return true;
}

export function stripHostPort(host: string): string {
  const colonIdx = host.lastIndexOf(':');
  return (colonIdx !== -1 ? host.slice(0, colonIdx) : host).toLowerCase();
}

export function isTrustedPublicHost(host: string, extraTrustedHosts: string[] = []): boolean {
  if (!isValidHostHeader(host)) return false;
  const hostname = stripHostPort(host);
  if (!hostname || hostname === 'localhost' || hostname === '127.0.0.1') {
    return false;
  }
  if (extraTrustedHosts.some((allowed) => allowed.toLowerCase() === hostname)) {
    return true;
  }
  return DEFAULT_TRUSTED_HOST_SUFFIXES.some((suffix) =>
    suffix.startsWith('.') ? hostname.endsWith(suffix) : hostname === suffix
  );
}

export function resolveSafePublicOrigin(options: {
  configuredUrl?: string;
  appUrl?: string;
  headerHost?: string;
  headerProto?: string;
  extraTrustedHosts?: string[];
}): string {
  const tryParseUrl = (raw?: string): string | null => {
    const trimmed = (raw || '').trim();
    if (!trimmed) return null;
    try {
      const parsed = new URL(trimmed);
      if (
        (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
        isValidHostHeader(parsed.host)
      ) {
        return parsed.origin;
      }
    } catch {
      // Fall through
    }
    return null;
  };

  const configuredOrigin = tryParseUrl(options.configuredUrl);
  if (configuredOrigin) return configuredOrigin;

  const appOrigin = tryParseUrl(options.appUrl);
  const trustedExtras = [...(options.extraTrustedHosts || [])];
  if (appOrigin) {
    trustedExtras.push(stripHostPort(new URL(appOrigin).host));
  }

  const candidateHost = (options.headerHost || '').split(',')[0].trim();
  const rawProto = (options.headerProto || 'https').split(',')[0].trim().toLowerCase();
  const safeProto = rawProto === 'http' ? 'http' : 'https';

  if (candidateHost && isTrustedPublicHost(candidateHost, trustedExtras)) {
    return `${safeProto}://${candidateHost}`;
  }

  if (appOrigin) return appOrigin;

  return 'https://velotune.onrender.com';
}

export function isPrivateOrReservedIp(ipRaw: string): boolean {
  const ip = ipRaw.trim().toLowerCase();
  if (!ip) return true;
  if (ip === '::1' || ip === '::' || ip === '0.0.0.0') return true;
  if (ip.startsWith('::ffff:')) {
    return isPrivateOrReservedIp(ip.slice(7));
  }
  if (net.isIPv4(ip)) {
    const octets = ip.split('.').map((n) => parseInt(n, 10));
    if (octets.length !== 4 || octets.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
      return true;
    }
    const [a, b] = octets;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    if (
      ip.startsWith('fc') ||
      ip.startsWith('fd') ||
      ip.startsWith('fe80') ||
      ip.startsWith('ff')
    ) {
      return true;
    }
    return false;
  }
  return true;
}

export function isBlockedHostname(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/\.$/, '');
  if (!host) return true;
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'metadata.google.internal'
  ) {
    return true;
  }
  if (/^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host)) {
    return true;
  }
  if (net.isIP(host) !== 0) {
    return isPrivateOrReservedIp(host);
  }
  return false;
}

export function validateMediaStreamUrl(
  rawUrl?: string | null,
  allowedHosts: string[] = MEDIA_ALLOWED_HOSTS
): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  if (rawUrl.length > 2048 || /[\x00-\x1f\x7f]/.test(rawUrl)) return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    const host = parsed.hostname.toLowerCase();
    if (isBlockedHostname(host)) return null;
    const allowed = allowedHosts.some((d) => host === d || host.endsWith(`.${d}`));
    return allowed ? parsed.toString() : null;
  } catch {
    return null;
  }
}

interface RateLimitBucket {
  timestamps: number[];
}

export function createSlidingWindowRateLimiter(options: {
  keyPrefix: string;
  windowMs: number;
  maxRequests: number;
}): express.RequestHandler {
  const buckets = new Map<string, RateLimitBucket>();

  return (req, res, next) => {
    const rawIp =
      (typeof req.ip === 'string' && req.ip) ||
      req.socket?.remoteAddress ||
      'unknown';
    const ipKey = `${options.keyPrefix}:${rawIp.slice(0, 64)}`;
    const now = Date.now();
    const cutoff = now - options.windowMs;

    if (buckets.size > 4000) {
      for (const [k, b] of buckets.entries()) {
        if (b.timestamps.length === 0 || b.timestamps[b.timestamps.length - 1] <= cutoff) {
          buckets.delete(k);
        }
      }
      if (buckets.size > 4500) {
        buckets.clear();
      }
    }

    const bucket = buckets.get(ipKey) || { timestamps: [] };
    bucket.timestamps = bucket.timestamps.filter((ts) => ts > cutoff);

    if (bucket.timestamps.length >= options.maxRequests) {
      const oldest = bucket.timestamps[0] || now;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + options.windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error: 'Too many requests. Please slow down and try again shortly.',
        retryAfterSeconds: retryAfterSec,
      });
      return;
    }

    bucket.timestamps.push(now);
    buckets.set(ipKey, bucket);
    next();
  };
}
