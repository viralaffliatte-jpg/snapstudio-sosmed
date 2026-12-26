import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ClipboardPaste,
  Download,
  ExternalLink,
  Film,
  Loader2,
  Settings2,
  Sparkles,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import {
  PLATFORMS,
  detectPlatformFromUrl,
  getPlatformSpec,
} from '../lib/platforms';
import type {
  ExtractorSettings,
  PlatformId,
  ResolveResult,
  StudioSeed,
} from '../types';
import { saveResolvedLink } from '../lib/supabase';

interface UrlHubProps {
  extractorSettings: ExtractorSettings;
  onOpenSettings: () => void;
  onRemakeInStudio: (seed: StudioSeed) => void;
  onLinkSaved: () => void;
}

const FAQS = [
  {
    q: 'How does SnapStudio Sosmed compare to SnapTik?',
    a: 'Inspired by SnapTik’s fast single-bar workflow and short-lived /api/token handshake, SnapStudio adds automatic detection for all 6 platforms (TikTok, Instagram, Facebook, YouTube, RedNote, and Shopee) plus a built-in Video & Slideshow Studio so you can immediately remake any post into native aspect ratios.',
  },
  {
    q: 'Can I download direct watermark-free MP4 streams?',
    a: 'Netlify serverless functions fetch official oEmbed and public OpenGraph metadata right out of the box. To unlock full direct MP4 extraction across platforms without bundling yt-dlp on Netlify, connect any Cobalt-compatible or self-hosted extractor endpoint under Extractor Settings (or set EXTRACTOR_API_URL in Netlify).',
  },
  {
    q: 'Does Video Studio export real video files?',
    a: 'Yes. Everything renders in your browser using HTML5 Canvas, Web Audio, and MediaRecorder — exporting a real MP4 or WebM file matched to each platform’s aspect ratio (9:16, 3:4, 1:1, or 16:9) without uploading your images to a third-party server.',
  },
  {
    q: 'Where are my saved links and projects stored?',
    a: 'Saved links and video projects sync directly to Supabase Postgres with workspace-scoped Row Level Security (RLS), so your projects remain organized and reloadable right inside the Library tab.',
  },
];

export function UrlHub({
  extractorSettings,
  onOpenSettings,
  onRemakeInStudio,
  onLinkSaved,
}: UrlHubProps) {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ResolveResult | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [activeFilter, setActiveFilter] = useState<PlatformId | null>(null);

  const detected = url.trim() ? detectPlatformFromUrl(url) : activeFilter;
  const detectedSpec = detected && detected !== 'other' ? getPlatformSpec(detected) : null;

  async function handlePaste() {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip) {
        setUrl(clip.trim());
        setError(null);
      }
    } catch {
      setError('Clipboard permission denied — paste directly with Ctrl+V / Cmd+V.');
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const cleaned = url.trim();
    if (!cleaned) {
      setError('Paste a TikTok, Instagram, Facebook, YouTube, RedNote, or Shopee link first.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // 1. Short-lived session token handshake (/api/token)
      const tokenRes = await fetch('/api/token', { method: 'POST' });
      if (!tokenRes.ok) {
        throw new Error(
          'API functions are only active on Netlify or `netlify dev`. You can still jump straight into Video Studio.'
        );
      }
      const { token } = (await tokenRes.json()) as { token: string };

      // 2. Resolve link metadata / optional pluggable extractor (/api/resolve)
      const resolveRes = await fetch('/api/resolve', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-snap-token': token,
        },
        body: JSON.stringify({
          url: cleaned,
          customExtractorUrl: extractorSettings.customExtractorUrl || undefined,
          customExtractorKey: extractorSettings.customExtractorKey || undefined,
        }),
      });

      const payload = (await resolveRes.json()) as ResolveResult & { error?: string };
      if (!resolveRes.ok) {
        throw new Error(payload.error || `Request failed with HTTP ${resolveRes.status}`);
      }

      setResult(payload);

      // 3. Persist to Supabase (best-effort)
      const saved = await saveResolvedLink(payload);
      if (saved) onLinkSaved();
    } catch (err) {
      const fallbackPlatform = detectPlatformFromUrl(cleaned);
      const spec = getPlatformSpec(fallbackPlatform);
      setError(err instanceof Error ? err.message : 'Unable to resolve URL.');
      setResult({
        platform: fallbackPlatform,
        contentType: spec ? spec.nativeLabel : 'Web Link',
        normalizedUrl: cleaned,
        title: spec ? `${spec.name} Link Ready to Remake` : 'Media Link Ready to Remake',
        description:
          'Local preview detected the platform URL client-side. Deploy to Netlify (or run netlify dev) to enable live /api/token and /api/resolve metadata fetching.',
        author: null,
        thumbnailUrl: null,
        streams: [],
        extractorStatus: 'metadata_only',
        recommendedPreset: spec?.defaultPresetId ?? 'tiktok',
        notes: [
          'Live server metadata runs via Netlify Functions (/api/token + /api/resolve).',
          'Click "Remake in Video Studio" to turn this link into a ready-to-post slideshow immediately.',
        ],
      });
    } finally {
      setLoading(false);
    }
  }

  function handleRemake(res: ResolveResult) {
    const spec = getPlatformSpec(res.platform);
    const shortTitle = res.title.slice(0, 72);
    const seed: StudioSeed = {
      title: shortTitle,
      presetId: res.recommendedPreset || spec?.defaultPresetId || 'tiktok',
      sourceUrl: res.normalizedUrl,
      slides: [
        {
          id: `remake-1-${Date.now()}`,
          badge: `${(spec?.shortName ?? 'SOCIAL').toUpperCase()} PICK`,
          headline: shortTitle,
          subtitle: res.author
            ? `Inspired by ${res.author} · formatted cleanly for ${spec?.bestAspect ?? '9:16'}.`
            : `Remade from your ${spec?.name ?? 'social'} link with safe-zone framing.`,
          cta: 'Watch the key takeaway →',
          durationSec: 3,
          transition: 'zoom',
          themeId: res.platform === 'shopee' ? 'vermilion-pop' : res.platform === 'rednote' ? 'warm-ivory' : 'editorial-ink',
        },
        {
          id: `remake-2-${Date.now()}`,
          badge: 'HIGHLIGHTS',
          headline: res.description
            ? res.description.slice(0, 88)
            : 'Add your hook, price, or 3 quick bullet points here.',
          subtitle: 'Edit text, upload product shots, or pick any of the 6 platform presets.',
          cta: 'Tap Save & Share',
          durationSec: 3,
          transition: 'slide-up',
          themeId: res.platform === 'facebook' ? 'ocean-cobalt' : 'jade-press',
        },
        {
          id: `remake-3-${Date.now()}`,
          badge: res.platform === 'shopee' ? 'ORDER NOW' : 'FOLLOW',
          headline: 'Export in one click — post on all 6 channels',
          subtitle: 'Captions & hashtags are auto-tailored in the right-hand kit.',
          cta: res.platform === 'shopee' ? 'Check orange basket' : 'Link in bio',
          durationSec: 3,
          transition: 'fade',
          themeId: 'editorial-ink',
        },
      ],
    };
    onRemakeInStudio(seed);
  }

  return (
    <div className="hub-container">
      {/* SnapTik-inspired Single-Focus Hero */}
      <section className="hero-section" aria-labelledby="hero-heading">
        <div className="hero-inner">
          <p className="hero-eyebrow">
            Tokenized URL Resolver + Multi-Platform Video Studio
          </p>
          <h1 id="hero-heading" className="hero-title">
            One link in. Every social format out.
          </h1>
          <p className="hero-subtitle">
            Paste any TikTok, Instagram, Facebook, YouTube, RedNote, or Shopee link to
            inspect metadata, pull streams via your extractor API, or instantly remake it
            into a safe-zone-ready video for all 6 platforms.
          </p>

          <form className="resolver-form" onSubmit={handleSubmit}>
            <div className="resolver-input-wrap">
              {detectedSpec && (
                <span
                  className="detected-tag"
                  style={{
                    backgroundColor: detectedSpec.accentSoft,
                    color: detectedSpec.accent,
                  }}
                >
                  {detectedSpec.shortName}
                </span>
              )}
              <input
                id="sosmed-url-input"
                type="url"
                inputMode="url"
                className="resolver-input"
                placeholder="Paste TikTok, IG, FB, YouTube, RedNote or Shopee link..."
                value={url}
                onChange={(e) => {
                  setUrl(e.target.value);
                  setError(null);
                }}
                aria-label="Social media link URL"
              />
              <button
                type="button"
                className="btn-paste"
                onClick={handlePaste}
                title="Paste from clipboard"
              >
                <ClipboardPaste size={16} />
                <span>Paste</span>
              </button>
            </div>
            <button type="submit" className="btn-resolve" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 size={18} className="spin" />
                  <span>Resolving…</span>
                </>
              ) : (
                <>
                  <Sparkles size={18} />
                  <span>Resolve</span>
                </>
              )}
            </button>
          </form>

          <div className="platform-pills-row" role="list" aria-label="Supported platforms">
            {PLATFORMS.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`platform-chip ${detected === p.id ? 'active' : ''}`}
                style={
                  detected === p.id
                    ? { borderColor: p.accent, color: p.accent, backgroundColor: p.accentSoft }
                    : undefined
                }
                onClick={() => {
                  setActiveFilter(p.id);
                  setUrl(p.exampleUrl);
                  setError(null);
                }}
              >
                <span className="platform-dot" style={{ backgroundColor: p.accent }} />
                {p.name}
              </button>
            ))}
            <button
              type="button"
              className="platform-chip chip-settings"
              onClick={onOpenSettings}
            >
              <Settings2 size={13} />
              {extractorSettings.customExtractorUrl ? 'Extractor Active' : 'Extractor API'}
            </button>
          </div>

          {error && (
            <div className="inline-alert" role="alert">
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}
        </div>
      </section>

      {/* Resolved Result Card */}
      {result && (
        <section className="result-section" aria-label="Resolved link details">
          <div className="result-card">
            <div className="result-media">
              {result.thumbnailUrl ? (
                <img src={result.thumbnailUrl} alt={result.title} className="result-thumb" />
              ) : (
                <div className="result-thumb-fallback">
                  <Film size={32} />
                  <span>{result.platform.toUpperCase()}</span>
                  <small>{result.contentType}</small>
                </div>
              )}
            </div>

            <div className="result-body">
              <div className="result-meta-top">
                <span className="status-badge">
                  {result.extractorStatus === 'extracted' ? (
                    <CheckCircle2 size={13} />
                  ) : (
                    <Sparkles size={13} />
                  )}
                  {result.extractorStatus === 'extracted' ? 'Streams Ready' : 'Metadata & Remake Ready'}
                </span>
                <span className="meta-mono">
                  {result.platform.toUpperCase()} · {result.contentType}
                </span>
              </div>

              <h2 className="result-title">{result.title}</h2>
              {result.author && <p className="result-author">By {result.author}</p>}
              {result.description && (
                <p className="result-desc">{result.description.slice(0, 220)}</p>
              )}

              {result.streams.length > 0 && (
                <div className="streams-list">
                  {result.streams.map((stream, i) => (
                    <a
                      key={`${stream.url}-${i}`}
                      href={stream.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-stream"
                    >
                      <Download size={15} />
                      <span>
                        {stream.label} ({stream.quality} · {stream.format.toUpperCase()})
                      </span>
                      <ExternalLink size={13} />
                    </a>
                  ))}
                </div>
              )}

              <div className="result-actions">
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => handleRemake(result)}
                >
                  <Film size={16} />
                  <span>Remake in Video Studio</span>
                  <ArrowRight size={15} />
                </button>
                <a
                  href={result.normalizedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-secondary"
                >
                  <ExternalLink size={15} />
                  <span>Open Original</span>
                </a>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={onOpenSettings}
                >
                  <Settings2 size={15} />
                  <span>Configure Extractor</span>
                </button>
              </div>

              {result.notes.length > 0 && (
                <ul className="result-notes">
                  {result.notes.map((n, idx) => (
                    <li key={idx}>{n}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      )}

      {/* 6-Platform Spec Grid */}
      <section className="section-block" aria-labelledby="specs-heading">
        <div className="section-header">
          <h2 id="specs-heading">Format specs across all 6 platforms</h2>
          <p>Click any card to jump directly into Video Studio with its safe-zone preset loaded.</p>
        </div>
        <div className="specs-grid">
          {PLATFORMS.map((p) => (
            <button
              key={p.id}
              type="button"
              className="spec-card"
              onClick={() =>
                onRemakeInStudio({
                  title: `${p.name} Promo Clip`,
                  presetId: p.defaultPresetId,
                  slides: [
                    {
                      id: `preset-${p.id}-1`,
                      badge: `${p.shortName.toUpperCase()} ${p.bestAspect}`,
                      headline: `Built for ${p.name} ${p.nativeLabel}`,
                      subtitle: p.formatTip,
                      cta: 'Export ready',
                      durationSec: 3,
                      transition: 'zoom',
                      themeId:
                        p.id === 'shopee'
                          ? 'vermilion-pop'
                          : p.id === 'rednote'
                          ? 'warm-ivory'
                          : p.id === 'facebook'
                          ? 'ocean-cobalt'
                          : 'editorial-ink',
                    },
                    {
                      id: `preset-${p.id}-2`,
                      badge: p.resolutionLabel,
                      headline: p.durationHint,
                      subtitle: 'Replace this copy or upload your own product photos in seconds.',
                      cta: 'Generate video →',
                      durationSec: 3,
                      transition: 'slide-up',
                      themeId: 'jade-press',
                    },
                  ],
                })
              }
            >
              <div className="spec-card-top">
                <span className="spec-name">
                  <span className="platform-dot" style={{ backgroundColor: p.accent }} />
                  {p.name}
                </span>
                <span className="spec-ratio">{p.bestAspect}</span>
              </div>
              <p className="spec-sub">{p.nativeLabel}</p>
              <p className="spec-tip">{p.formatTip}</p>
              <div className="spec-foot">
                <span className="meta-mono">{p.resolutionLabel}</span>
                <span className="spec-cta">
                  Open preset <ArrowRight size={13} />
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 3-Step SnapTik-inspired Workflow */}
      <section className="section-block" aria-labelledby="how-heading">
        <div className="section-header">
          <h2 id="how-heading">How it works</h2>
          <p>Fast, browser-first workflow from link discovery to multi-platform export.</p>
        </div>
        <div className="steps-grid">
          <article className="step-item">
            <span className="step-num">01</span>
            <h3>Paste or pick a platform</h3>
            <p>
              Drop any TikTok, Instagram, Facebook, YouTube, RedNote, or Shopee link. The
              app auto-detects the platform and exchanges a short-lived token.
            </p>
          </article>
          <article className="step-item">
            <span className="step-num">02</span>
            <h3>Resolve or remix</h3>
            <p>
              Inspect live metadata and optional extractor API streams — or jump straight
              into Video Studio with safe-zone overlays and kinetic slide templates.
            </p>
          </article>
          <article className="step-item">
            <span className="step-num">03</span>
            <h3>Export, copy captions &amp; save</h3>
            <p>
              Render a real MP4/WebM right in your browser, grab tailored captions and
              hashtags for every channel, and save the project to Supabase.
            </p>
          </article>
        </div>
      </section>

      {/* FAQ Accordion */}
      <section className="section-block faq-section" aria-labelledby="faq-heading">
        <div className="section-header">
          <h2 id="faq-heading">Frequently asked questions</h2>
        </div>
        <div className="faq-list">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={idx} className={`faq-item ${isOpen ? 'open' : ''}`}>
                <button
                  type="button"
                  className="faq-trigger"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                >
                  <span>{item.q}</span>
                  <ChevronDown size={18} className="faq-chevron" />
                </button>
                {isOpen && <p className="faq-answer">{item.a}</p>}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
