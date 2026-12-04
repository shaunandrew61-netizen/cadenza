export function syncDynamicSeoTags(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const origin = window.location.origin;
  const canonicalUrl = `${origin}${window.location.pathname}`;
  const absoluteOgImage = `${origin}/sonara-icon-512-v2.png`;

  const canonicalEl = document.querySelector('link[rel="canonical"]');
  if (canonicalEl) {
    canonicalEl.setAttribute('href', canonicalUrl);
  }

  const ogUrlEl = document.querySelector('meta[property="og:url"]');
  if (ogUrlEl) {
    ogUrlEl.setAttribute('content', canonicalUrl);
  }

  const ogImageEl = document.querySelector('meta[property="og:image"]');
  if (ogImageEl) {
    ogImageEl.setAttribute('content', absoluteOgImage);
  }

  const twitterImageEl = document.querySelector('meta[name="twitter:image"]');
  if (twitterImageEl) {
    twitterImageEl.setAttribute('content', absoluteOgImage);
  }
}
