import type {
  AspectRatioId,
  CaptionKitItem,
  PlatformId,
  SlideTheme,
  VideoSlide,
} from '../types';

export interface PlatformSpec {
  id: Exclude<PlatformId, 'other'>;
  name: string;
  shortName: string;
  nativeLabel: string;
  accent: string;
  accentSoft: string;
  domains: string[];
  exampleUrl: string;
  defaultPresetId: string;
  bestAspect: AspectRatioId;
  resolutionLabel: string;
  durationHint: string;
  formatTip: string;
  hashtagSeed: string[];
}

export interface VideoPreset {
  id: string;
  label: string;
  platform: Exclude<PlatformId, 'other'>;
  aspectRatio: AspectRatioId;
  width: number;
  height: number;
  exportWidth: number;
  exportHeight: number;
  fps: number;
  maxSec: number;
  safeZone: {
    topPct: number;
    bottomPct: number;
    leftPct: number;
    rightPct: number;
    note: string;
  };
}

export const PLATFORMS: PlatformSpec[] = [
  {
    id: 'tiktok',
    name: 'TikTok',
    shortName: 'TikTok',
    nativeLabel: 'Video / Slideshow',
    accent: '#111318',
    accentSoft: '#E8ECEF',
    domains: ['tiktok.com', 'vm.tiktok.com', 'vt.tiktok.com'],
    exampleUrl: 'https://www.tiktok.com/@tiktok/video/7106594312292453675',
    defaultPresetId: 'tiktok',
    bestAspect: '9:16',
    resolutionLabel: '1080×1920',
    durationHint: '15–60s optimal',
    formatTip: 'Hook inside 1.8s; keep CTA clear of right icon rail & bottom caption.',
    hashtagSeed: ['#TikTokMalaysia', '#FYP', '#ReelsToTikTok', '#ViralTips', '#CreatorStudio'],
  },
  {
    id: 'instagram',
    name: 'Instagram',
    shortName: 'Instagram',
    nativeLabel: 'Reels / Carousel',
    accent: '#C13584',
    accentSoft: '#FBEAF3',
    domains: ['instagram.com', 'instagr.am'],
    exampleUrl: 'https://www.instagram.com/reel/C8example/',
    defaultPresetId: 'instagram-reel',
    bestAspect: '9:16',
    resolutionLabel: '1080×1920',
    durationHint: '7–30s Reels',
    formatTip: 'Use clean cover typography centered inside 4:5 grid crop zone.',
    hashtagSeed: ['#IGReels', '#ReelsCreator', '#SocialContent', '#DesignTips', '#ReelsMY'],
  },
  {
    id: 'facebook',
    name: 'Facebook',
    shortName: 'Facebook',
    nativeLabel: 'Reels / Watch',
    accent: '#1877F2',
    accentSoft: '#E7F1FE',
    domains: ['facebook.com', 'fb.watch', 'fb.com'],
    exampleUrl: 'https://www.facebook.com/watch/?v=10153231379946729',
    defaultPresetId: 'facebook-reel',
    bestAspect: '9:16',
    resolutionLabel: '1080×1920',
    durationHint: '15–90s',
    formatTip: 'Add strong captions for sound-off autoplay scrolling in feeds.',
    hashtagSeed: ['#FacebookReels', '#FBVideo', '#ContentMarketing', '#SmallBizMY', '#ShareWorthy'],
  },
  {
    id: 'youtube',
    name: 'YouTube',
    shortName: 'YouTube',
    nativeLabel: 'Shorts / Landscape',
    accent: '#D92D20',
    accentSoft: '#FEECEB',
    domains: ['youtube.com', 'youtu.be'],
    exampleUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    defaultPresetId: 'youtube-shorts',
    bestAspect: '9:16',
    resolutionLabel: '1080×1920 / 1920×1080',
    durationHint: '20–58s Shorts',
    formatTip: 'Pair punchy opening frame with clear loopable ending sentence.',
    hashtagSeed: ['#Shorts', '#YouTubeShorts', '#HowTo', '#VideoCreator', '#Tutorial'],
  },
  {
    id: 'rednote',
    name: 'RedNote',
    shortName: 'RedNote',
    nativeLabel: '小红书 3:4 Note',
    accent: '#E02E38',
    accentSoft: '#FDEBED',
    domains: ['xiaohongshu.com', 'xhslink.com'],
    exampleUrl: 'https://www.xiaohongshu.com/explore/65example',
    defaultPresetId: 'rednote',
    bestAspect: '3:4',
    resolutionLabel: '1080×1440',
    durationHint: '15–45s aesthetic',
    formatTip: '3:4 editorial cards dominate the discovery grid; favor clean headlines.',
    hashtagSeed: ['#小红书', '#RedNote', '#LifestyleGuide', '#AestheticNotes', '#GoodFinds'],
  },
  {
    id: 'shopee',
    name: 'Shopee',
    shortName: 'Shopee',
    nativeLabel: 'Shopee Video',
    accent: '#EE4D2D',
    accentSoft: '#FEECE7',
    domains: ['shopee.com.my', 'shopee.com', 'shopee.co.id', 'shopee.sg', 'shp.ee'],
    exampleUrl: 'https://shopee.com.my/',
    defaultPresetId: 'shopee',
    bestAspect: '9:16',
    resolutionLabel: '1080×1920',
    durationHint: '10–30s product clip',
    formatTip: 'Keep price/voucher badge above bottom orange product basket overlay.',
    hashtagSeed: ['#ShopeeVideo', '#ShopeeFinds', '#ShopeeMY', '#RacunShopee', '#AffiliateMY'],
  },
];

export const VIDEO_PRESETS: VideoPreset[] = [
  {
    id: 'tiktok',
    label: 'TikTok Vertical',
    platform: 'tiktok',
    aspectRatio: '9:16',
    width: 1080,
    height: 1920,
    exportWidth: 720,
    exportHeight: 1280,
    fps: 30,
    maxSec: 60,
    safeZone: {
      topPct: 10,
      bottomPct: 20,
      leftPct: 6,
      rightPct: 17,
      note: 'Avoid right icon stack & bottom caption bar',
    },
  },
  {
    id: 'instagram-reel',
    label: 'Instagram Reel',
    platform: 'instagram',
    aspectRatio: '9:16',
    width: 1080,
    height: 1920,
    exportWidth: 720,
    exportHeight: 1280,
    fps: 30,
    maxSec: 90,
    safeZone: {
      topPct: 12,
      bottomPct: 21,
      leftPct: 6,
      rightPct: 15,
      note: 'Keep key title inside central 4:5 profile crop',
    },
  },
  {
    id: 'instagram-feed',
    label: 'IG Square Post',
    platform: 'instagram',
    aspectRatio: '1:1',
    width: 1080,
    height: 1080,
    exportWidth: 720,
    exportHeight: 720,
    fps: 30,
    maxSec: 60,
    safeZone: {
      topPct: 8,
      bottomPct: 8,
      leftPct: 8,
      rightPct: 8,
      note: 'Balanced 8% editorial margin on all sides',
    },
  },
  {
    id: 'facebook-reel',
    label: 'Facebook Reel',
    platform: 'facebook',
    aspectRatio: '9:16',
    width: 1080,
    height: 1920,
    exportWidth: 720,
    exportHeight: 1280,
    fps: 30,
    maxSec: 90,
    safeZone: {
      topPct: 10,
      bottomPct: 22,
      leftPct: 6,
      rightPct: 16,
      note: 'Bottom area overlaps FB creator handle & audio ticker',
    },
  },
  {
    id: 'facebook-feed',
    label: 'FB Feed Square',
    platform: 'facebook',
    aspectRatio: '1:1',
    width: 1080,
    height: 1080,
    exportWidth: 720,
    exportHeight: 720,
    fps: 30,
    maxSec: 120,
    safeZone: {
      topPct: 7,
      bottomPct: 10,
      leftPct: 7,
      rightPct: 7,
      note: 'Optimized for muted mobile feed autoplay',
    },
  },
  {
    id: 'youtube-shorts',
    label: 'YouTube Shorts',
    platform: 'youtube',
    aspectRatio: '9:16',
    width: 1080,
    height: 1920,
    exportWidth: 720,
    exportHeight: 1280,
    fps: 30,
    maxSec: 60,
    safeZone: {
      topPct: 11,
      bottomPct: 19,
      leftPct: 6,
      rightPct: 16,
      note: 'Clear of Shorts Subscribe button & right controls',
    },
  },
  {
    id: 'youtube-long',
    label: 'YouTube 16:9 HD',
    platform: 'youtube',
    aspectRatio: '16:9',
    width: 1920,
    height: 1080,
    exportWidth: 1280,
    exportHeight: 720,
    fps: 30,
    maxSec: 180,
    safeZone: {
      topPct: 7,
      bottomPct: 12,
      leftPct: 6,
      rightPct: 6,
      note: 'Leave bottom edge open for YouTube scrubber bar',
    },
  },
  {
    id: 'rednote',
    label: 'RedNote 3:4 Note',
    platform: 'rednote',
    aspectRatio: '3:4',
    width: 1080,
    height: 1440,
    exportWidth: 720,
    exportHeight: 960,
    fps: 30,
    maxSec: 60,
    safeZone: {
      topPct: 8,
      bottomPct: 14,
      leftPct: 7,
      rightPct: 12,
      note: '3:4 fills RedNote dual-column discovery feed best',
    },
  },
  {
    id: 'shopee',
    label: 'Shopee Video',
    platform: 'shopee',
    aspectRatio: '9:16',
    width: 1080,
    height: 1920,
    exportWidth: 720,
    exportHeight: 1280,
    fps: 30,
    maxSec: 60,
    safeZone: {
      topPct: 11,
      bottomPct: 26,
      leftPct: 6,
      rightPct: 16,
      note: 'Keep promo price above the orange product basket card',
    },
  },
];

export const SLIDE_THEMES: SlideTheme[] = [
  {
    id: 'editorial-ink',
    name: 'Editorial Ink',
    bgStart: '#12151B',
    bgEnd: '#252B36',
    accent: '#E5482E',
    text: '#F9F8F5',
    subtext: '#CBD1DA',
    cardBg: 'rgba(18, 21, 27, 0.72)',
  },
  {
    id: 'vermilion-pop',
    name: 'Shopee Vermilion',
    bgStart: '#B92B1B',
    bgEnd: '#EE5D36',
    accent: '#FFE599',
    text: '#FFFFFF',
    subtext: '#FFEFE9',
    cardBg: 'rgba(100, 18, 12, 0.42)',
  },
  {
    id: 'warm-ivory',
    name: 'RedNote Ivory',
    bgStart: '#F6EFE6',
    bgEnd: '#E9DED0',
    accent: '#D93848',
    text: '#1C1917',
    subtext: '#574E45',
    cardBg: 'rgba(255, 255, 255, 0.78)',
  },
  {
    id: 'ocean-cobalt',
    name: 'Studio Cobalt',
    bgStart: '#0E294B',
    bgEnd: '#1D5B9E',
    accent: '#7DD3FC',
    text: '#F8FAFC',
    subtext: '#D0E4F7',
    cardBg: 'rgba(9, 25, 45, 0.56)',
  },
  {
    id: 'jade-press',
    name: 'Jade Press',
    bgStart: '#0F3A32',
    bgEnd: '#1D6B5A',
    accent: '#F5C451',
    text: '#F4FBF8',
    subtext: '#CBE6DC',
    cardBg: 'rgba(11, 38, 32, 0.52)',
  },
  {
    id: 'terracotta',
    name: 'Terracotta Sand',
    bgStart: '#3B2820',
    bgEnd: '#7B4733',
    accent: '#F8D49A',
    text: '#FFF9F2',
    subtext: '#EAD5C3',
    cardBg: 'rgba(42, 24, 18, 0.54)',
  },
];

export function detectPlatformFromUrl(url: string): PlatformId {
  const lower = url.toLowerCase();
  if (lower.includes('tiktok.com')) return 'tiktok';
  if (lower.includes('instagram.com') || lower.includes('instagr.am')) return 'instagram';
  if (lower.includes('facebook.com') || lower.includes('fb.watch') || lower.includes('fb.com')) return 'facebook';
  if (lower.includes('youtube.com') || lower.includes('youtu.be')) return 'youtube';
  if (lower.includes('xiaohongshu.com') || lower.includes('xhslink.com')) return 'rednote';
  if (lower.includes('shopee.') || lower.includes('shp.ee')) return 'shopee';
  return 'other';
}

export function getPlatformSpec(id: PlatformId): PlatformSpec | undefined {
  return PLATFORMS.find((p) => p.id === id);
}

export function getPresetById(id: string): VideoPreset {
  return VIDEO_PRESETS.find((p) => p.id === id) ?? VIDEO_PRESETS[0];
}

export function getThemeById(id: string): SlideTheme {
  return SLIDE_THEMES.find((t) => t.id === id) ?? SLIDE_THEMES[0];
}

export function createDefaultSlides(): VideoSlide[] {
  return [
    {
      id: 'slide-hook',
      badge: 'FLASH HOOK',
      headline: 'Stop scrolling — 3 things worth knowing',
      subtitle: 'Repurpose one link into crisp vertical & 3:4 stories for every channel.',
      cta: 'Swipe or keep watching →',
      durationSec: 3,
      transition: 'zoom',
      themeId: 'editorial-ink',
    },
    {
      id: 'slide-value',
      badge: 'KEY BENEFIT',
      headline: 'Clean safe-zone framing on all 6 apps',
      subtitle: 'Built for TikTok, Instagram Reels, Facebook, YouTube Shorts, RedNote & Shopee.',
      cta: 'Zero cut-off captions',
      durationSec: 3,
      transition: 'slide-up',
      themeId: 'warm-ivory',
    },
    {
      id: 'slide-cta',
      badge: 'RM29 PROMO',
      headline: 'Ready to post everywhere in one export',
      subtitle: 'Copy tailored captions, hashtags, and grab your rendered video file.',
      cta: 'Link in bio / Beg kuning',
      durationSec: 3,
      transition: 'fade',
      themeId: 'vermilion-pop',
    },
  ];
}

export function generateCaptionKit(
  title: string,
  slides: VideoSlide[],
  selectedPlatforms: Array<Exclude<PlatformId, 'other'>>
): Record<string, CaptionKitItem> {
  const hook = slides[0]?.headline || title;
  const cta = slides[slides.length - 1]?.cta || 'Save this for later!';
  const active = selectedPlatforms.length > 0 ? selectedPlatforms : (['tiktok'] as Array<Exclude<PlatformId, 'other'>>);
  const out: Record<string, CaptionKitItem> = {};

  for (const pid of active) {
    const spec = PLATFORMS.find((p) => p.id === pid);
    if (!spec) continue;
    let caption = `${hook}\n\n${title}. ${cta}`;
    if (pid === 'shopee') {
      caption = `${hook}\n🔥 ${title}\nTap the orange basket below before promo ends! (${cta})`;
    } else if (pid === 'rednote') {
      caption = `${hook} ✨\n${title} — saved this quick guide so you can reuse the exact layout. ${cta}`;
    } else if (pid === 'youtube') {
      caption = `${title} | ${hook}\n\n${cta} Subscribe for more quick creator workflows.`;
    }
    out[pid] = {
      platform: pid,
      caption,
      hashtags: spec.hashtagSeed.join(' '),
    };
  }
  return out;
}
