import React, { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, Flame, Globe, Search, Server, ShieldCheck, X } from 'lucide-react';
import { getPublicAppUrl } from '../utils/publicUrl';

interface HostingGuideModalProps {
  open: boolean;
  onClose: () => void;
}

type HostingProviderTab = 'render' | 'fly' | 'firebase' | 'seo';

export const HostingGuideModal: React.FC<HostingGuideModalProps> = ({ open, onClose }) => {
  const [providerTab, setProviderTab] = useState<HostingProviderTab>('render');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const copyTimerRef = React.useRef<number | null>(null);

  useEffect(() => {
    if (!open) {
      setCopiedKey(null);
    }
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
    };
  }, [open]);

  if (!open) return null;

  const copySnippet = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
        copyTimerRef.current = null;
      }, 2000);
    } catch {
      // Ignore clipboard errors
    }
  };

  const currentPublicUrl = getPublicAppUrl();
  const seoOrigin = currentPublicUrl.includes('run.app')
    ? 'https://velotune.onrender.com'
    : currentPublicUrl.replace(/\/+$/, '');
  const targetSubdomain =
    providerTab === 'render'
      ? 'https://velotune.onrender.com'
      : providerTab === 'fly'
      ? 'https://velotune.fly.dev'
      : providerTab === 'firebase'
      ? 'https://velotune-app.web.app'
      : `${seoOrigin}/sitemap.xml`;
  const targetHostOnly = (
    providerTab === 'seo' ? seoOrigin : targetSubdomain
  ).replace(/^https?:\/\//, '');

  return (
    <div
      className="fixed inset-0 z-[115] flex items-end sm:items-center justify-center bg-[#080713]/80 backdrop-blur-md p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="velotune-hosting-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#100D20] border border-[#8A2BE2]/25 shadow-2xl p-6 sm:p-7 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl bg-[var(--accent)] text-[var(--primary)] flex items-center justify-center shrink-0">
              <Globe className="w-5 h-5" />
            </span>
            <div>
              <h2
                id="velotune-hosting-title"
                className="font-display text-lg font-bold text-[#F8F9FF]"
              >
                Free Velo Tune Subdomain Setup
              </h2>
              <p className="text-xs text-[#A9A5C7] mt-0.5">
                Deploy the full app + audio API to a clean velotune URL
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close hosting setup guide"
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#A9A5C7] hover:text-white hover:bg-white/10 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-2xl bg-[#17132B] border border-white/[0.06] p-4 space-y-2">
          <p className="text-xs text-[#A9A5C7] leading-relaxed">
            The default AI Studio shared URL is platform-assigned and cannot be renamed directly.
            Your project is pre-configured with a production container and blueprint so you can
            publish on a free subdomain instead.
          </p>
          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="text-[11px] font-mono text-[#D946EF] truncate">
              {currentPublicUrl}
            </span>
            <button
              type="button"
              onClick={() => copySnippet('current-url', currentPublicUrl)}
              className="px-2.5 py-1 rounded-lg bg-white/[0.08] hover:bg-white/14 text-[11px] font-semibold text-white inline-flex items-center gap-1.5 shrink-0 transition-colors"
            >
              {copiedKey === 'current-url' ? (
                <>
                  <Check className="w-3 h-3 text-emerald-400" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3 text-[#D946EF]" />
                  <span>Copy Current URL</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-2xl bg-[#080713] border border-white/[0.06]">
          <button
            type="button"
            onClick={() => setProviderTab('render')}
            className={`min-h-[36px] px-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
              providerTab === 'render'
                ? 'bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white'
                : 'text-[#A9A5C7] hover:text-white'
            }`}
          >
            <Server className="w-3.5 h-3.5 shrink-0" />
            <span>Render (Free)</span>
          </button>
          <button
            type="button"
            onClick={() => setProviderTab('fly')}
            className={`min-h-[36px] px-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
              providerTab === 'fly'
                ? 'bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white'
                : 'text-[#A9A5C7] hover:text-white'
            }`}
          >
            <Globe className="w-3.5 h-3.5 shrink-0" />
            <span>Fly.io</span>
          </button>
          <button
            type="button"
            onClick={() => setProviderTab('firebase')}
            className={`min-h-[36px] px-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
              providerTab === 'firebase'
                ? 'bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white'
                : 'text-[#A9A5C7] hover:text-white'
            }`}
          >
            <Flame className="w-3.5 h-3.5 shrink-0" />
            <span>Firebase</span>
          </button>
          <button
            type="button"
            onClick={() => setProviderTab('seo')}
            className={`min-h-[36px] px-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
              providerTab === 'seo'
                ? 'bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white'
                : 'text-[#A9A5C7] hover:text-white'
            }`}
          >
            <Search className="w-3.5 h-3.5 shrink-0" />
            <span>Google SEO</span>
          </button>
        </div>

        {providerTab === 'render' ? (
          <div className="space-y-3 text-xs text-[#A9A5C7] leading-relaxed bg-[#17132B] rounded-2xl p-4 border border-white/[0.06]">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[#F8F9FF]">Target URL</span>
              <button
                type="button"
                onClick={() => copySnippet('target-url', targetSubdomain)}
                className="font-mono text-[11px] text-[#38BDF8] hover:underline inline-flex items-center gap-1"
              >
                <span>{targetSubdomain}</span>
                {copiedKey === 'target-url' ? (
                  <Check className="w-3 h-3 text-emerald-400" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
              </button>
            </div>
            <p>
              1. Export your project to a GitHub repository and open{' '}
              <strong className="text-[#F8F9FF]">dashboard.render.com</strong>.
            </p>
            <p>
              2. Choose <strong className="text-[#F8F9FF]">New + → Blueprint</strong> and select
              your repository—the included configuration automatically sets the service name to{' '}
              <strong className="text-[#F8F9FF]">velotune</strong>, Node + audio tools, and the free
              plan.
            </p>
            <p>
              3. When prompted, paste your <strong className="text-[#F8F9FF]">GEMINI_API_KEY</strong>{' '}
              and deploy to launch at <strong className="text-[#F8F9FF]">velotune.onrender.com</strong>{' '}
              (or a unique velotune prefix if already taken).
            </p>
          </div>
        ) : providerTab === 'fly' ? (
          <div className="space-y-3 text-xs text-[#A9A5C7] leading-relaxed bg-[#17132B] rounded-2xl p-4 border border-white/[0.06]">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[#F8F9FF]">Target URL</span>
              <button
                type="button"
                onClick={() => copySnippet('target-url', targetSubdomain)}
                className="font-mono text-[11px] text-[#38BDF8] hover:underline inline-flex items-center gap-1"
              >
                <span>{targetSubdomain}</span>
                {copiedKey === 'target-url' ? (
                  <Check className="w-3 h-3 text-emerald-400" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
              </button>
            </div>
            <p>
              1. Download your project folder and install the Fly CLI (
              <strong className="text-[#F8F9FF]">flyctl</strong>).
            </p>
            <div className="rounded-xl bg-[#080713] border border-white/[0.07] p-2.5 flex items-center justify-between gap-2">
              <code className="font-mono text-[11px] text-[#F8F9FF] truncate">
                fly launch --copy-config --no-deploy
              </code>
              <button
                type="button"
                onClick={() => copySnippet('fly-cmd', 'fly launch --copy-config --no-deploy')}
                aria-label="Copy Fly launch command"
                className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/12 text-[#A9A5C7] hover:text-white shrink-0"
              >
                {copiedKey === 'fly-cmd' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
            <p>
              2. Set your API secret with{' '}
              <code className="font-mono text-[#F8F9FF]">fly secrets set GEMINI_API_KEY=...</code>{' '}
              and run <code className="font-mono text-[#F8F9FF]">fly deploy</code>.
            </p>
          </div>
        ) : providerTab === 'firebase' ? (
          <div className="space-y-3 text-xs text-[#A9A5C7] leading-relaxed bg-[#17132B] rounded-2xl p-4 border border-white/[0.06]">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[#F8F9FF]">Target URL</span>
              <button
                type="button"
                onClick={() => copySnippet('target-url', targetSubdomain)}
                className="font-mono text-[11px] text-[#38BDF8] hover:underline inline-flex items-center gap-1"
              >
                <span>{targetSubdomain}</span>
                {copiedKey === 'target-url' ? (
                  <Check className="w-3 h-3 text-emerald-400" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
              </button>
            </div>
            <p>
              1. Ensure Firebase project <strong className="text-[#F8F9FF]">pristine-binder-sw1rw</strong>{' '}
              is on the <strong className="text-[#F8F9FF]">Blaze</strong> plan (required for Cloud Run
              API rewrites; use Render if you want zero billing setup).
            </p>
            <div className="rounded-xl bg-[#080713] border border-white/[0.07] p-2.5 flex items-center justify-between gap-2">
              <code className="font-mono text-[11px] text-[#F8F9FF] truncate">
                gcloud run deploy velotune --source . --region europe-west2 --allow-unauthenticated
              </code>
              <button
                type="button"
                onClick={() =>
                  copySnippet(
                    'cloudrun-cmd',
                    'gcloud run deploy velotune --source . --region europe-west2 --allow-unauthenticated --set-env-vars NODE_ENV=production,GEMINI_API_KEY=YOUR_KEY'
                  )
                }
                aria-label="Copy Cloud Run deploy command"
                className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/12 text-[#A9A5C7] hover:text-white shrink-0"
              >
                {copiedKey === 'cloudrun-cmd' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
            <p>
              2. Reserve the site ID <code className="font-mono text-[#F8F9FF]">velotune-app</code> (or
              update <code className="font-mono text-[#F8F9FF]">site</code> in{' '}
              <code className="font-mono text-[#F8F9FF]">firebase.json</code> to match your live
              target), then build and deploy Hosting:
            </p>
            <div className="rounded-xl bg-[#080713] border border-white/[0.07] p-2.5 flex items-center justify-between gap-2">
              <code className="font-mono text-[11px] text-[#F8F9FF] truncate">
                firebase hosting:sites:create velotune-app &amp;&amp; npm run build &amp;&amp; firebase deploy --only hosting
              </code>
              <button
                type="button"
                onClick={() =>
                  copySnippet(
                    'fb-cmd',
                    'firebase hosting:sites:create velotune-app && npm run build && firebase deploy --only hosting'
                  )
                }
                aria-label="Copy Firebase Hosting deploy command"
                className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/12 text-[#A9A5C7] hover:text-white shrink-0"
              >
                {copiedKey === 'fb-cmd' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3 text-xs text-[#A9A5C7] leading-relaxed bg-[#17132B] rounded-2xl p-4 border border-white/[0.06]">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[#F8F9FF]">Sitemap URL</span>
              <button
                type="button"
                onClick={() => copySnippet('target-url', targetSubdomain)}
                className="font-mono text-[11px] text-[#38BDF8] hover:underline inline-flex items-center gap-1 truncate max-w-[230px]"
              >
                <span className="truncate">{targetSubdomain}</span>
                {copiedKey === 'target-url' ? (
                  <Check className="w-3 h-3 text-emerald-400 shrink-0" />
                ) : (
                  <Copy className="w-3 h-3 shrink-0" />
                )}
              </button>
            </div>
            <p>
              1. Push these SEO updates to GitHub and redeploy on Render so{' '}
              <code className="font-mono text-[#F8F9FF]">/sitemap.xml</code>,{' '}
              <code className="font-mono text-[#F8F9FF]">/robots.txt</code>, and structured metadata
              are live.
            </p>
            <p>
              2. Open <strong className="text-[#F8F9FF]">search.google.com/search-console</strong>,
              choose <strong className="text-[#F8F9FF]">URL prefix</strong>, and enter{' '}
              <strong className="text-[#F8F9FF]">{seoOrigin}</strong>. Pick{' '}
              <strong className="text-[#F8F9FF]">HTML tag</strong> verification and paste just the{' '}
              <code className="font-mono text-[#F8F9FF]">content</code> value into Render →{' '}
              <strong className="text-[#F8F9FF]">Environment</strong> as:
            </p>
            <div className="rounded-xl bg-[#080713] border border-white/[0.07] p-2.5 flex items-center justify-between gap-2">
              <code className="font-mono text-[11px] text-[#F8F9FF] truncate">
                GOOGLE_SITE_VERIFICATION
              </code>
              <button
                type="button"
                onClick={() => copySnippet('gsc-env', 'GOOGLE_SITE_VERIFICATION')}
                aria-label="Copy Google verification env var name"
                className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/12 text-[#A9A5C7] hover:text-white shrink-0"
              >
                {copiedKey === 'gsc-env' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
            <p>
              3. Click <strong className="text-[#F8F9FF]">Verify</strong> in Google Search Console,
              submit <code className="font-mono text-[#F8F9FF]">sitemap.xml</code> under{' '}
              <strong className="text-[#F8F9FF]">Sitemaps</strong>, and use{' '}
              <strong className="text-[#F8F9FF]">URL Inspection → Request Indexing</strong> for{' '}
              <code className="font-mono text-[#F8F9FF]">{seoOrigin}</code>.
            </p>
            <div className="pt-1 flex flex-wrap items-center gap-2">
              <a
                href={`https://www.google.com/search?q=${encodeURIComponent(`site:${seoOrigin.replace(/^https?:\/\//, '')}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-xl bg-white/[0.08] hover:bg-white/14 text-[11px] font-semibold text-[#F8F9FF] inline-flex items-center gap-1.5 transition-colors"
              >
                <Search className="w-3.5 h-3.5 text-[#38BDF8]" />
                <span>Check Google Index (site:)</span>
                <ExternalLink className="w-3 h-3 text-[#A9A5C7]" />
              </a>
              <span className="text-[11px] text-[#A9A5C7]">
                Note: New domains appear under <code className="font-mono text-[#F8F9FF]">site:</code>{' '}
                within hours to days before ranking on generic searches.
              </span>
            </div>
          </div>
        )}

        <div className="rounded-2xl bg-[#080713] border border-white/[0.07] p-3.5 flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-[#38BDF8] shrink-0 mt-0.5" />
          <p className="text-[11px] text-[#A9A5C7] leading-relaxed">
            If you use Firebase sign-in on the new URL, add your deployed subdomain (for example{' '}
            <span className="font-mono text-[#F8F9FF]">{targetHostOnly}</span>) under Firebase
            Console → Authentication → Settings → Authorized domains.
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[42px] rounded-full bg-gradient-to-r from-[#8A2BE2] to-[#D946EF] text-white text-xs font-semibold hover:opacity-95 transition-opacity"
        >
          Done
        </button>
      </div>
    </div>
  );
};
