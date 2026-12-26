export type PlatformId =
  | 'tiktok'
  | 'instagram'
  | 'facebook'
  | 'youtube'
  | 'rednote'
  | 'shopee'
  | 'other';

export type AspectRatioId = '9:16' | '3:4' | '1:1' | '16:9';

export type TransitionId = 'fade' | 'zoom' | 'slide-up' | 'cut';

export type AudioMode = 'none' | 'pulse' | 'upload';

export interface MediaStreamItem {
  label: string;
  quality: string;
  url: string;
  format: string;
  watermarkFree?: boolean;
}

export interface ResolveResult {
  platform: PlatformId;
  contentType: string;
  normalizedUrl: string;
  title: string;
  description: string | null;
  author: string | null;
  thumbnailUrl: string | null;
  streams: MediaStreamItem[];
  extractorStatus: 'metadata_only' | 'extracted' | 'error';
  recommendedPreset: string;
  notes: string[];
}

export interface SlideTheme {
  id: string;
  name: string;
  bgStart: string;
  bgEnd: string;
  accent: string;
  text: string;
  subtext: string;
  cardBg: string;
}

export interface VideoSlide {
  id: string;
  badge: string;
  headline: string;
  subtitle: string;
  cta: string;
  durationSec: number;
  transition: TransitionId;
  themeId: string;
  imageDataUrl?: string;
}

export interface CaptionKitItem {
  platform: Exclude<PlatformId, 'other'>;
  caption: string;
  hashtags: string;
}

export interface ResolvedLinkRow {
  id: number;
  workspace_id: string;
  source_url: string;
  platform: PlatformId;
  title: string | null;
  author: string | null;
  thumbnail_url: string | null;
  metadata: Record<string, unknown>;
  extractor_status: 'metadata_only' | 'extracted' | 'error';
  created_at: string;
}

export interface VideoProjectRow {
  id: number;
  workspace_id: string;
  title: string;
  target_platforms: string[];
  aspect_ratio: AspectRatioId;
  resolution: string;
  fps: number;
  duration_seconds: number;
  slides: VideoSlide[];
  caption_kit: Record<string, CaptionKitItem>;
  source_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface StudioSeed {
  title: string;
  presetId: string;
  sourceUrl?: string;
  slides: VideoSlide[];
}

export interface ExtractorSettings {
  customExtractorUrl: string;
  customExtractorKey: string;
}
