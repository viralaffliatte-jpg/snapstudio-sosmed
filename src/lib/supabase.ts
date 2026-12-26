import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  AspectRatioId,
  CaptionKitItem,
  PlatformId,
  ResolvedLinkRow,
  ResolveResult,
  VideoProjectRow,
  VideoSlide,
} from '../types';

const WORKSPACE_KEY = 'snapstudio_workspace_id';

export function getWorkspaceId(): string {
  try {
    const existing = localStorage.getItem(WORKSPACE_KEY);
    if (existing && existing.length >= 16 && existing.length <= 64) {
      return existing;
    }
    const bytes = new Uint8Array(12);
    crypto.getRandomValues(bytes);
    const created = `ws_${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
    localStorage.setItem(WORKSPACE_KEY, created);
    return created;
  } catch {
    return 'ws_offline_default_session_01';
  }
}

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabasePublishableKey);

let cachedClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured || !supabaseUrl || !supabasePublishableKey) {
    return null;
  }
  if (!cachedClient) {
    cachedClient = createClient(supabaseUrl, supabasePublishableKey, {
      global: {
        headers: {
          'x-workspace-id': getWorkspaceId(),
        },
      },
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }
  return cachedClient;
}

export async function saveResolvedLink(result: ResolveResult): Promise<ResolvedLinkRow | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  const { data, error } = await client
    .from('resolved_links')
    .insert({
      workspace_id: getWorkspaceId(),
      source_url: result.normalizedUrl,
      platform: result.platform,
      title: result.title,
      author: result.author,
      thumbnail_url: result.thumbnailUrl,
      metadata: {
        contentType: result.contentType,
        description: result.description,
        streamsCount: result.streams.length,
        recommendedPreset: result.recommendedPreset,
      },
      extractor_status: result.extractorStatus,
    })
    .select('*')
    .single();

  if (error) {
    console.warn('Supabase saveResolvedLink failed:', error.message);
    return null;
  }
  return data as ResolvedLinkRow;
}

export async function listResolvedLinks(limit = 30): Promise<ResolvedLinkRow[]> {
  const client = getSupabaseClient();
  if (!client) return [];

  const { data, error } = await client
    .from('resolved_links')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    console.warn('Supabase listResolvedLinks failed:', error.message);
    return [];
  }
  return (data ?? []) as ResolvedLinkRow[];
}

export async function deleteResolvedLink(id: number): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  const { error } = await client.from('resolved_links').delete().eq('id', id);
  return !error;
}

export interface SaveProjectPayload {
  id?: number;
  title: string;
  target_platforms: PlatformId[];
  aspect_ratio: AspectRatioId;
  resolution: string;
  fps: number;
  duration_seconds: number;
  slides: VideoSlide[];
  caption_kit: Record<string, CaptionKitItem>;
  source_url: string | null;
}

export async function saveVideoProject(
  payload: SaveProjectPayload
): Promise<{ row: VideoProjectRow | null; error?: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return { row: null, error: 'Supabase is not configured in this environment.' };
  }

  // Strip oversized inline data URLs if needed so database payload stays fast
  const sanitizedSlides = payload.slides.map((s) => ({
    ...s,
    imageDataUrl:
      s.imageDataUrl && s.imageDataUrl.length < 350_000 ? s.imageDataUrl : undefined,
  }));

  const record = {
    workspace_id: getWorkspaceId(),
    title: payload.title.slice(0, 200),
    target_platforms: payload.target_platforms,
    aspect_ratio: payload.aspect_ratio,
    resolution: payload.resolution,
    fps: payload.fps,
    duration_seconds: payload.duration_seconds,
    slides: sanitizedSlides,
    caption_kit: payload.caption_kit,
    source_url: payload.source_url,
    updated_at: new Date().toISOString(),
  };

  if (payload.id) {
    const { data, error } = await client
      .from('video_projects')
      .update(record)
      .eq('id', payload.id)
      .select('*')
      .single();
    if (error) return { row: null, error: error.message };
    return { row: data as VideoProjectRow };
  }

  const { data, error } = await client
    .from('video_projects')
    .insert(record)
    .select('*')
    .single();
  if (error) return { row: null, error: error.message };
  return { row: data as VideoProjectRow };
}

export async function listVideoProjects(limit = 30): Promise<VideoProjectRow[]> {
  const client = getSupabaseClient();
  if (!client) return [];

  const { data, error } = await client
    .from('video_projects')
    .select('*')
    .order('updated_at', { ascending: false })
    .limit(limit);

  if (error) {
    console.warn('Supabase listVideoProjects failed:', error.message);
    return [];
  }
  return (data ?? []) as VideoProjectRow[];
}

export async function deleteVideoProject(id: number): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  const { error } = await client.from('video_projects').delete().eq('id', id);
  return !error;
}
