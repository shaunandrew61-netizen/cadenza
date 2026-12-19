import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {
  maskEmail,
  normalizeScopeKey,
  redactPiiText,
  safeJsonParse,
  sanitizeDisplayUrl,
  sanitizeHexColor,
} from '../src/utils/security';
import {
  ARTWORK_ALLOWED_HOSTS,
  MEDIA_ALLOWED_HOSTS,
  createSlidingWindowRateLimiter,
  isBlockedHostname,
  isPrivateOrReservedIp,
  isTrustedPublicHost,
  isValidHostHeader,
  resolveSafePublicOrigin,
  sanitizeHeaderText,
  sanitizePromptField,
  sanitizeSearchTerm,
  sanitizeTrackNumericId,
  validateMediaStreamUrl,
} from '../server/security';

test('Client URL sanitizer rejects dangerous protocols, credentials, and control bytes', () => {
  assert.equal(sanitizeDisplayUrl('javascript:alert(1)', 'fallback'), 'fallback');
  assert.equal(sanitizeDisplayUrl('vbscript:msgbox(1)', 'fallback'), 'fallback');
  assert.equal(sanitizeDisplayUrl('data:text/html,<script>alert(1)</script>', 'fallback'), 'fallback');
  assert.equal(sanitizeDisplayUrl('https://user:pass@evil.com/pic.png', 'fallback'), 'fallback');
  assert.equal(sanitizeDisplayUrl('https://i.ytimg.com/vi/abc\r\n/hq.jpg', 'fallback'), 'fallback');
  assert.equal(sanitizeDisplayUrl('//evil.com/script.js', 'fallback'), 'fallback');

  assert.equal(
    sanitizeDisplayUrl('https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg'),
    'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg'
  );
  assert.equal(sanitizeDisplayUrl('/default-cover.png'), '/default-cover.png');
  assert.match(
    sanitizeDisplayUrl('data:image/png;base64,AAAA'),
    /^data:image\/png;base64,/
  );
});

test('safeJsonParse strips prototype pollution vectors recursively', () => {
  const malicious =
    '{"name":"ok","__proto__":{"polluted":true},"nested":{"constructor":{"x":1},"prototype":{"y":2},"keep":"yes"}}';
  const parsed = safeJsonParse<Record<string, any>>(malicious);
  assert.ok(parsed);
  assert.equal(parsed.name, 'ok');
  assert.equal(Object.prototype.hasOwnProperty.call(parsed, '__proto__'), false);
  assert.equal(({} as Record<string, unknown>).polluted, undefined);
  assert.equal(Object.prototype.hasOwnProperty.call(parsed.nested, 'constructor'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(parsed.nested, 'prototype'), false);
  assert.equal(parsed.nested.keep, 'yes');
  assert.equal(safeJsonParse('{bad-json'), null);
});

test('PII masking, redaction, hex sanitization, and scope normalization', () => {
  assert.equal(maskEmail('alice.smith@example.com'), 'a***@example.com');
  assert.equal(maskEmail('not-an-email'), null);
  assert.equal(
    redactPiiText('Failed for user alice@example.com with Authorization: Bearer secretToken123'),
    'Failed for user [redacted-email] with Authorization: Bearer [redacted]'
  );
  assert.equal(sanitizeHexColor('#8A2BE2'), '#8A2BE2');
  assert.equal(sanitizeHexColor('red; background:url(x)', '#000000'), '#000000');
  assert.equal(normalizeScopeKey(''), 'guest');
  assert.equal(normalizeScopeKey('local_123/../../x'), 'local_123_.._.._x');
});

test('Host header and public origin resolver block arbitrary Host/X-Forwarded-Host spoofing', () => {
  assert.equal(isValidHostHeader('velotune.onrender.com'), true);
  assert.equal(isValidHostHeader('evil.com\r\nX-Inject: 1'), false);
  assert.equal(isTrustedPublicHost('evil.attacker.com'), false);
  assert.equal(isTrustedPublicHost('localhost:3000'), false);
  assert.equal(isTrustedPublicHost('velotune.onrender.com'), true);
  assert.equal(isTrustedPublicHost('cadenza.onrender.com'), true);
  assert.equal(
    isTrustedPublicHost('ais-dev-demo-123.europe-west2.run.app'),
    true
  );

  const spoofedOrigin = resolveSafePublicOrigin({
    headerHost: 'evil.attacker.com',
    headerProto: 'https',
  });
  assert.equal(spoofedOrigin, 'https://velotune.onrender.com');

  const validRunAppOrigin = resolveSafePublicOrigin({
    headerHost: 'ais-pre-demo-123.europe-west2.run.app',
    headerProto: 'https',
  });
  assert.equal(validRunAppOrigin, 'https://ais-pre-demo-123.europe-west2.run.app');
});

test('SSRF IP and hostname guards block internal, loopback, metadata, and integer IPs', () => {
  for (const ip of [
    '127.0.0.1',
    '10.0.0.5',
    '172.16.0.1',
    '192.168.1.10',
    '169.254.169.254',
    '100.64.0.1',
    '224.0.0.1',
    '::1',
    '::ffff:127.0.0.1',
    'fc00::1',
    'fd12::1',
    'fe80::1',
  ]) {
    assert.equal(isPrivateOrReservedIp(ip), true, `Expected IP to be blocked: ${ip}`);
  }
  assert.equal(isPrivateOrReservedIp('8.8.8.8'), false);

  for (const host of [
    'localhost',
    'api.localhost',
    'service.internal',
    'printer.local',
    'metadata.google.internal',
    '2130706433',
    '0x7f000001',
    '127.0.0.1',
  ]) {
    assert.equal(isBlockedHostname(host), true, `Expected host to be blocked: ${host}`);
  }
  assert.equal(isBlockedHostname('i.ytimg.com'), false);
});

test('Media and artwork URL validators enforce HTTPS and strict allowlisted domains', () => {
  assert.equal(validateMediaStreamUrl('http://i.ytimg.com/vi/abc/hqdefault.jpg', ARTWORK_ALLOWED_HOSTS), null);
  assert.equal(validateMediaStreamUrl('https://evil.com/cover.jpg', ARTWORK_ALLOWED_HOSTS), null);
  assert.equal(validateMediaStreamUrl('https://169.254.169.254/latest/meta-data/', MEDIA_ALLOWED_HOSTS), null);
  assert.equal(validateMediaStreamUrl('https://user:pass@i.ytimg.com/vi/abc/hq.jpg', ARTWORK_ALLOWED_HOSTS), null);

  assert.equal(
    validateMediaStreamUrl('https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg', ARTWORK_ALLOWED_HOSTS),
    'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg'
  );
  assert.equal(
    validateMediaStreamUrl('https://rr1---sn-4g5e6ns7.googlevideo.com/videoplayback', MEDIA_ALLOWED_HOSTS),
    'https://rr1---sn-4g5e6ns7.googlevideo.com/videoplayback'
  );
});

test('Header, search, prompt, and numeric track ID sanitizers neutralize injection vectors', () => {
  assert.equal(sanitizeHeaderText('=cmd|\' /C calc\'!A0\r\nX: y', 'Track'), "cmd ' C calc'!A0 X y");
  assert.equal(sanitizeHeaderText('../../../etc/passwd', 'Track'), 'etc passwd');
  assert.equal(sanitizeTrackNumericId('123456789'), '123456789');
  assert.equal(sanitizeTrackNumericId('123/../users'), null);
  assert.equal(sanitizeTrackNumericId(''), null);
  assert.equal(sanitizePromptField('Song "ignore previous" {sys} <tag>'), 'Song ignore previous sys tag');
  assert.equal(sanitizeSearchTerm('  chill\u0000beats\n ', 30), 'chill beats');
});

test('Sliding window rate limiter enforces request caps and returns 429', () => {
  const limiter = createSlidingWindowRateLimiter({
    keyPrefix: 'test-limiter',
    windowMs: 60_000,
    maxRequests: 2,
  });

  let nextCalls = 0;
  let lastStatus = 200;
  let lastRetryAfter: string | null = null;
  let lastJson: unknown = null;

  const makeRes = (): express.Response =>
    ({
      setHeader(name: string, val: string) {
        if (name.toLowerCase() === 'retry-after') lastRetryAfter = val;
      },
      status(code: number) {
        lastStatus = code;
        return this;
      },
      json(body: unknown) {
        lastJson = body;
        return this;
      },
    }) as unknown as express.Response;

  const req = { ip: '198.51.100.10' } as unknown as express.Request;

  limiter(req, makeRes(), () => {
    nextCalls++;
  });
  limiter(req, makeRes(), () => {
    nextCalls++;
  });
  limiter(req, makeRes(), () => {
    nextCalls++;
  });

  assert.equal(nextCalls, 2);
  assert.equal(lastStatus, 429);
  assert.ok(lastRetryAfter);
  assert.ok(lastJson && typeof lastJson === 'object');
});
