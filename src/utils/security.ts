const SAFE_DATA_IMAGE_REGEX =
  /^data:image\/(png|jpeg|jpg|webp|gif|avif);base64,[A-Za-z0-9+/=]+$/i;

export interface SanitizeUrlOptions {
  allowRelative?: boolean;
  allowHttp?: boolean;
  allowSafeDataImage?: boolean;
  allowBlob?: boolean;
  maxLength?: number;
}

export function sanitizeDisplayUrl(
  raw: unknown,
  fallback = '',
  options: SanitizeUrlOptions = {}
): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;

  const {
    allowRelative = true,
    allowHttp = false,
    allowSafeDataImage = true,
    allowBlob = false,
    maxLength = 2048,
  } = options;

  if (allowSafeDataImage && SAFE_DATA_IMAGE_REGEX.test(trimmed)) {
    return trimmed;
  }

  if (trimmed.length > maxLength) return fallback;
  if (/[\x00-\x1f\x7f]/.test(trimmed)) return fallback;

  if (allowRelative && trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }

  if (allowBlob && trimmed.startsWith('blob:')) {
    try {
      const parsed = new URL(trimmed);
      if (
        typeof window !== 'undefined' &&
        parsed.origin &&
        parsed.origin !== 'null' &&
        parsed.origin !== window.location.origin
      ) {
        return fallback;
      }
      return parsed.toString();
    } catch {
      return fallback;
    }
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.username || parsed.password) return fallback;
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
    if (allowHttp && parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export function sanitizeHexColor(raw: unknown, fallback = '#8a2be2'): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed : fallback;
}

export function stripPrototypePollution<T>(value: T): T {
  if (!value || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value.map((item) => stripPrototypePollution(item)) as unknown as T;
  }
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    clean[k] = stripPrototypePollution(v);
  }
  return clean as T;
}

export function safeJsonParse<T>(raw: string | null): T | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const parsed = JSON.parse(raw);
    return stripPrototypePollution(parsed) as T;
  } catch {
    return null;
  }
}

const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const BEARER_PATTERN = /\b(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi;

export function maskEmail(email?: string | null): string | null {
  if (!email || typeof email !== 'string') return null;
  const trimmed = email.trim();
  const atIndex = trimmed.indexOf('@');
  if (atIndex <= 0 || atIndex === trimmed.length - 1) return null;
  const local = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex + 1);
  return `${local.charAt(0)}***@${domain}`;
}

export function redactPiiText(raw: string): string {
  if (!raw || typeof raw !== 'string') return '';
  return raw
    .replace(EMAIL_PATTERN, '[redacted-email]')
    .replace(BEARER_PATTERN, '$1[redacted]');
}

export function normalizeScopeKey(scopeKey?: string | null): string {
  if (!scopeKey || typeof scopeKey !== 'string') return 'guest';
  const cleaned = scopeKey.trim().replace(/[^a-zA-Z0-9_.-]/g, '_').slice(0, 96);
  return cleaned || 'guest';
}

