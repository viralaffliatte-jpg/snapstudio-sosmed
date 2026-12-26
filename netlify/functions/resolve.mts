import type { Config } from '@netlify/functions';
import { getEnv, validatePublicUrl, verifyToken } from './lib/security.mts';

type PlatformId =
  | 'tiktok'
  | 'instagram'
  | 'facebook'
  | 'youtube'
  | 'rednote'
  | 'shopee'
  | 'other';

interface MediaStream {
  label: string;
  quality: string;
  url: string;
  format: string;
  watermarkFree?: boolean;
}

interface ResolveResponse {
  platform: PlatformId;
  contentType: string;
  normalizedUrl: string;
  title: string;
  description: string | null;
  author: string | null;
  thumbnailUrl: string | null;
  streams: MediaStream[];
  extractorStatus: 'metadata_only' | 'extracted' | 'error';
  recommendedPreset: string;
  notes: string[];
}

function detectPlatformAndType(url: URL): {
  platform: PlatformId;
  contentType: string;
  recommendedPreset: string;
} {
  const host = url.hostname.toLowerCase();
  const path = url.pathname.toLowerCase();

  if (host.includes('tiktok.com')) {
    const isPhoto = path.includes('/photo/');
    return {
      platform: 'tiktok',
      contentType: isPhoto ? 'Slideshow / Photo' : 'Short Video',
      recommendedPreset: 'tiktok',
    };
  }

  if (host.includes('instagram.com') || host.includes('instagr.am')) {
    if (path.includes('/reel')) return { platform: 'instagram', contentType: 'Reel', recommendedPreset: 'instagram-reel' };
    if (path.includes('/stories/')) return { platform: 'instagram', contentType: 'Story', recommendedPreset: 'instagram-reel' };
    if (path.includes('/p/')) return { platform: 'instagram', contentType: 'Post / Carousel', recommendedPreset: 'instagram-feed' };
    return { platform: 'instagram', contentType: 'Media', recommendedPreset: 'instagram-reel' };
  }

  if (host.includes('facebook.com') || host.includes('fb.watch') || host.includes('fb.com')) {
    if (path.includes('/reel')) return { platform: 'facebook', contentType: 'Reel', recommendedPreset: 'facebook-reel' };
    if (path.includes('/watch') || host.includes('fb.watch') || path.includes('/videos/')) {
      return { platform: 'facebook', contentType: 'Video', recommendedPreset: 'facebook-reel' };
    }
    return { platform: 'facebook', contentType: 'Post', recommendedPreset: 'facebook-feed' };
  }

  if (host.includes('youtube.com') || host.includes('youtu.be')) {
    if (path.includes('/shorts/')) return { platform: 'youtube', contentType: 'Short', recommendedPreset: 'youtube-shorts' };
    if (path.includes('/live/')) return { platform: 'youtube', contentType: 'Live', recommendedPreset: 'youtube-long' };
    return { platform: 'youtube', contentType: 'Video', recommendedPreset: 'youtube-long' };
  }

  if (host.includes('xiaohongshu.com') || host.includes('xhslink.com')) {
    return { platform: 'rednote', contentType: 'Note / Video', recommendedPreset: 'rednote' };
  }

  if (host.includes('shopee.') || host.includes('shp.ee')) {
    if (host.includes('sv.shopee') || path.includes('video')) {
      return { platform: 'shopee', contentType: 'Shopee Video', recommendedPreset: 'shopee' };
    }
    return { platform: 'shopee', contentType: 'Product Listing', recommendedPreset: 'shopee' };
  }

  return { platform: 'other', contentType: 'Web Link', recommendedPreset: 'tiktok' };
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .trim();
}

function extractMetaTag(html: string, keys: string[]): string | null {
  for (const key of keys) {
    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re1 = new RegExp(
      `<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']+)["'][^>]*>`,
      'i'
    );
    const match1 = html.match(re1);
    if (match1?.[1]) return decodeHtmlEntities(match1[1]);

    const re2 = new RegExp(
      `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${escaped}["'][^>]*>`,
      'i'
    );
    const match2 = html.match(re2);
    if (match2?.[1]) return decodeHtmlEntities(match2[1]);
  }
  return null;
}

function extractTitleTag(html: string): string | null {
  const match = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  return match?.[1] ? decodeHtmlEntities(match[1]) : null;
}

async function fetchSafeHtml(startUrl: URL): Promise<{ html: string; finalUrl: string } | null> {
  let currentUrl = startUrl;
  for (let hop = 0; hop < 4; hop += 1) {
    const res = await fetch(currentUrl.toString(), {
      method: 'GET',
      redirect: 'manual',
      headers: {
        'user-agent': 'Mozilla/5.0 (compatible; SnapStudioSosmed/1.0; +https://snapstudio-sosmed.netlify.app)',
        accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
      },
      signal: AbortSignal.timeout(7000),
    });

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      if (!location) break;
      const next = validatePublicUrl(new URL(location, currentUrl).toString());
      if (!next) return null;
      currentUrl = next;
      continue;
    }

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('text/html') && !contentType.includes('application/xhtml')) {
      return null;
    }
    const text = await res.text();
    return { html: text.slice(0, 300_000), finalUrl: currentUrl.toString() };
  }
  return null;
}

async function fetchOEmbed(platform: PlatformId, targetUrl: string): Promise<{
  title?: string;
  author?: string;
  thumbnailUrl?: string;
} | null> {
  let endpoint: string | null = null;
  if (platform === 'tiktok') {
    endpoint = `https://www.tiktok.com/oembed?url=${encodeURIComponent(targetUrl)}`;
  } else if (platform === 'youtube') {
    endpoint = `https://www.youtube.com/oembed?url=${encodeURIComponent(targetUrl)}&format=json`;
  }
  if (!endpoint) return null;

  try {
    const res = await fetch(endpoint, {
      method: 'GET',
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as Record<string, unknown>;
    return {
      title: typeof data.title === 'string' ? data.title : undefined,
      author: typeof data.author_name === 'string' ? data.author_name : undefined,
      thumbnailUrl: typeof data.thumbnail_url === 'string' ? data.thumbnail_url : undefined,
    };
  } catch {
    return null;
  }
}

async function callCustomExtractor(
  extractorUrl: string,
  extractorKey: string | undefined,
  targetUrl: string
): Promise<{ streams: MediaStream[]; note?: string }> {
  const safeEndpoint = validatePublicUrl(extractorUrl);
  if (!safeEndpoint) {
    return { streams: [], note: 'Configured extractor URL was rejected as invalid or non-public.' };
  }

  const headers: Record<string, string> = {
    'content-type': 'application/json',
    accept: 'application/json',
  };
  if (extractorKey) {
    headers.authorization = extractorKey.startsWith('Api-Key ') || extractorKey.startsWith('Bearer ')
      ? extractorKey
      : `Bearer ${extractorKey}`;
  }

  const res = await fetch(safeEndpoint.toString(), {
    method: 'POST',
    headers,
    body: JSON.stringify({ url: targetUrl, videoQuality: '1080' }),
    signal: AbortSignal.timeout(12000),
  });

  if (!res.ok) {
    return {
      streams: [],
      note: `Extractor API responded with HTTP ${res.status}. Showing public metadata instead.`,
    };
  }

  const payload = (await res.json()) as Record<string, unknown>;
  const streams: MediaStream[] = [];

  // Cobalt v10+ shape: { status: "tunnel"|"redirect", url, filename }
  if (typeof payload.url === 'string') {
    const safeStream = validatePublicUrl(payload.url);
    if (safeStream) {
      streams.push({
        label: payload.status === 'tunnel' ? 'Direct Stream (Tunneled)' : 'Direct Video Download',
        quality: typeof payload.quality === 'string' ? payload.quality : 'HD',
        url: safeStream.toString(),
        format: typeof payload.format === 'string' ? payload.format : 'mp4',
        watermarkFree: true,
      });
    }
  }

  // Cobalt picker shape: { status: "picker", picker: [{ type, url, thumb }] }
  if (Array.isArray(payload.picker)) {
    payload.picker.forEach((item, idx) => {
      if (item && typeof item === 'object' && 'url' in item && typeof item.url === 'string') {
        const safeItem = validatePublicUrl(item.url);
        if (safeItem) {
          const itemType = 'type' in item && typeof item.type === 'string' ? item.type : 'media';
          streams.push({
            label: `${itemType.toUpperCase()} Item ${idx + 1}`,
            quality: 'Original',
            url: safeItem.toString(),
            format: itemType === 'photo' ? 'jpg' : 'mp4',
            watermarkFree: true,
          });
        }
      }
    });
  }

  // Generic custom API shape: { downloadUrl } or { streams: [...] }
  if (typeof payload.downloadUrl === 'string') {
    const safeDl = validatePublicUrl(payload.downloadUrl);
    if (safeDl) {
      streams.push({
        label: 'Direct Download',
        quality: 'HD',
        url: safeDl.toString(),
        format: 'mp4',
        watermarkFree: true,
      });
    }
  }

  if (Array.isArray(payload.streams)) {
    for (const s of payload.streams) {
      if (s && typeof s === 'object' && 'url' in s && typeof s.url === 'string') {
        const safeS = validatePublicUrl(s.url);
        if (safeS) {
          const rec = s as Record<string, unknown>;
          streams.push({
            label: typeof rec.label === 'string' ? rec.label : 'Stream',
            quality: typeof rec.quality === 'string' ? rec.quality : 'HD',
            url: safeS.toString(),
            format: typeof rec.format === 'string' ? rec.format : 'mp4',
            watermarkFree: Boolean(rec.watermarkFree ?? true),
          });
        }
      }
    }
  }

  return { streams };
}

export default async (req: Request) => {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const headerToken = req.headers.get('x-snap-token');
  const bodyToken = typeof body.token === 'string' ? body.token : null;
  const isValidToken = await verifyToken(headerToken ?? bodyToken);
  if (!isValidToken) {
    return Response.json(
      { error: 'Missing or expired session token. Refresh from /api/token and retry.' },
      { status: 401 }
    );
  }

  const rawUrl = typeof body.url === 'string' ? body.url : '';
  const safeUrl = validatePublicUrl(rawUrl);
  if (!safeUrl) {
    return Response.json(
      { error: 'Please provide a valid public http(s) URL.' },
      { status: 400 }
    );
  }

  const { platform, contentType, recommendedPreset } = detectPlatformAndType(safeUrl);
  const notes: string[] = [];
  let title: string | null = null;
  let description: string | null = null;
  let author: string | null = null;
  let thumbnailUrl: string | null = null;
  let finalUrl = safeUrl.toString();
  const streams: MediaStream[] = [];

  // 1. Official oEmbed where available (TikTok, YouTube)
  const oembed = await fetchOEmbed(platform, safeUrl.toString());
  if (oembed) {
    title = oembed.title ?? null;
    author = oembed.author ?? null;
    thumbnailUrl = oembed.thumbnailUrl ?? null;
    notes.push(`Fetched public oEmbed metadata for ${platform}.`);
  }

  // 2. OpenGraph / HTML metadata fallback
  try {
    const htmlRes = await fetchSafeHtml(safeUrl);
    if (htmlRes) {
      finalUrl = htmlRes.finalUrl;
      const ogTitle = extractMetaTag(htmlRes.html, ['og:title', 'twitter:title']);
      const ogDesc = extractMetaTag(htmlRes.html, ['og:description', 'twitter:description', 'description']);
      const ogImage = extractMetaTag(htmlRes.html, ['og:image', 'twitter:image']);
      const ogVideo = extractMetaTag(htmlRes.html, ['og:video:secure_url', 'og:video']);
      const ogSite = extractMetaTag(htmlRes.html, ['og:site_name']);
      title = title ?? ogTitle ?? extractTitleTag(htmlRes.html);
      description = ogDesc;
      author = author ?? ogSite;
      thumbnailUrl = thumbnailUrl ?? ogImage;
      if (ogVideo) {
        const safeVideo = validatePublicUrl(ogVideo);
        if (safeVideo) {
          streams.push({
            label: 'Public OpenGraph Video',
            quality: 'Source',
            url: safeVideo.toString(),
            format: safeVideo.pathname.endsWith('.webm') ? 'webm' : 'mp4',
          });
        }
      }
    }
  } catch {
    notes.push('Direct HTML metadata fetch was blocked or timed out by the origin platform.');
  }

  // 3. Pluggable external extractor API (env or user-configured)
  const configuredExtractorUrl =
    (typeof body.customExtractorUrl === 'string' && body.customExtractorUrl.trim()) ||
    getEnv('EXTRACTOR_API_URL') ||
    '';
  const configuredExtractorKey =
    (typeof body.customExtractorKey === 'string' && body.customExtractorKey.trim()) ||
    getEnv('EXTRACTOR_API_KEY') ||
    undefined;

  let extractorStatus: ResolveResponse['extractorStatus'] = streams.length > 0 ? 'extracted' : 'metadata_only';

  if (configuredExtractorUrl) {
    try {
      const extResult = await callCustomExtractor(configuredExtractorUrl, configuredExtractorKey, finalUrl);
      if (extResult.streams.length > 0) {
        streams.unshift(...extResult.streams);
        extractorStatus = 'extracted';
        notes.push(`Resolved ${extResult.streams.length} downloadable stream(s) via extractor API.`);
      } else if (extResult.note) {
        notes.push(extResult.note);
      }
    } catch {
      notes.push('Extractor API request failed or timed out. Falling back to public metadata.');
    }
  } else if (streams.length === 0) {
    notes.push(
      'Metadata-only mode: configure a Cobalt or custom yt-dlp Extractor API in Settings (or EXTRACTOR_API_URL env var) to unlock direct MP4 stream resolution, or remake this post right now in Video Studio.'
    );
  }

  const response: ResolveResponse = {
    platform,
    contentType,
    normalizedUrl: finalUrl,
    title: title || `${platform.toUpperCase()} ${contentType}`,
    description,
    author,
    thumbnailUrl,
    streams,
    extractorStatus,
    recommendedPreset,
    notes,
  };

  return new Response(JSON.stringify(response), {
    status: 200,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
};

export const config: Config = {
  path: '/api/resolve',
  method: ['POST'],
};
