import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Database,
  ExternalLink,
  Film,
  Link2,
  Loader2,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import {
  deleteResolvedLink,
  deleteVideoProject,
  isSupabaseConfigured,
  listResolvedLinks,
  listVideoProjects,
} from '../lib/supabase';
import { getPlatformSpec } from '../lib/platforms';
import type { ResolvedLinkRow, StudioSeed, VideoProjectRow } from '../types';

interface LibraryPanelProps {
  refreshToken: number;
  onOpenProject: (project: VideoProjectRow) => void;
  onRemakeLink: (seed: StudioSeed) => void;
}

export function LibraryPanel({
  refreshToken,
  onOpenProject,
  onRemakeLink,
}: LibraryPanelProps) {
  const [links, setLinks] = useState<ResolvedLinkRow[]>([]);
  const [projects, setProjects] = useState<VideoProjectRow[]>([]);
  const [loading, setLoading] = useState(false);

  async function refresh() {
    if (!isSupabaseConfigured) return;
    setLoading(true);
    const [l, p] = await Promise.all([listResolvedLinks(), listVideoProjects()]);
    setLinks(l);
    setProjects(p);
    setLoading(false);
  }

  useEffect(() => {
    void refresh();
  }, [refreshToken]);

  async function handleDeleteProject(id: number) {
    const ok = await deleteVideoProject(id);
    if (ok) setProjects((prev) => prev.filter((item) => item.id !== id));
  }

  async function handleDeleteLink(id: number) {
    const ok = await deleteResolvedLink(id);
    if (ok) setLinks((prev) => prev.filter((item) => item.id !== id));
  }

  return (
    <div className="library-container">
      <div className="library-header">
        <div>
          <h2>Cloud Library</h2>
          <p>
            {isSupabaseConfigured
              ? 'Synced with Supabase Postgres using workspace-scoped Row Level Security.'
              : 'Connect VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to sync across sessions.'}
          </p>
        </div>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => void refresh()}
          disabled={loading || !isSupabaseConfigured}
        >
          {loading ? <Loader2 size={15} className="spin" /> : <RefreshCw size={15} />}
          <span>Refresh</span>
        </button>
      </div>

      {!isSupabaseConfigured ? (
        <div className="empty-card">
          <Database size={28} />
          <h3>Supabase not configured</h3>
          <p>Set your publishable project URL and key in `.env` or Netlify environment variables.</p>
        </div>
      ) : (
        <div className="library-grid">
          <section className="library-col">
            <h3>
              <Film size={17} /> Saved Video Projects ({projects.length})
            </h3>
            {projects.length === 0 ? (
              <div className="empty-card">
                <p>No saved video projects yet. Build one in Video Studio and click Save Project.</p>
              </div>
            ) : (
              <div className="library-list">
                {projects.map((proj) => (
                  <article key={proj.id} className="library-item">
                    <div className="library-item-top">
                      <strong>{proj.title}</strong>
                      <span className="meta-mono">
                        {proj.aspect_ratio} · {proj.duration_seconds}s
                      </span>
                    </div>
                    <p className="library-item-meta">
                      {proj.target_platforms.join(', ')} · {proj.slides.length} slides
                    </p>
                    <div className="library-item-actions">
                      <button
                        type="button"
                        className="btn-mini active"
                        onClick={() => onOpenProject(proj)}
                      >
                        Open in Studio <ArrowRight size={13} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn-muted"
                        onClick={() => void handleDeleteProject(proj.id)}
                        title="Delete project"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="library-col">
            <h3>
              <Link2 size={17} /> Resolved Links ({links.length})
            </h3>
            {links.length === 0 ? (
              <div className="empty-card">
                <p>No resolved links yet. Paste a social URL in URL Hub to save it here.</p>
              </div>
            ) : (
              <div className="library-list">
                {links.map((link) => {
                  const spec = getPlatformSpec(link.platform);
                  return (
                    <article key={link.id} className="library-item">
                      <div className="library-item-top">
                        <strong>{link.title || link.platform.toUpperCase()}</strong>
                        <span className="meta-mono">{link.platform.toUpperCase()}</span>
                      </div>
                      <p className="library-item-url">{link.source_url}</p>
                      <div className="library-item-actions">
                        <button
                          type="button"
                          className="btn-mini active"
                          onClick={() =>
                            onRemakeLink({
                              title: (link.title || `${spec?.name ?? 'Social'} Remake`).slice(0, 72),
                              presetId: spec?.defaultPresetId ?? 'tiktok',
                              sourceUrl: link.source_url,
                              slides: [
                                {
                                  id: `lib-1-${Date.now()}`,
                                  badge: (spec?.shortName ?? 'REMAKE').toUpperCase(),
                                  headline: (link.title || 'Check this out').slice(0, 72),
                                  subtitle: `Remade from ${link.source_url.slice(0, 64)}`,
                                  cta: 'Watch now →',
                                  durationSec: 3,
                                  transition: 'zoom',
                                  themeId: 'editorial-ink',
                                },
                                {
                                  id: `lib-2-${Date.now()}`,
                                  badge: 'POST READY',
                                  headline: 'Formatted for safe zones & auto captions',
                                  subtitle: 'Edit copy, upload images, and export right away.',
                                  cta: 'Link in bio',
                                  durationSec: 3,
                                  transition: 'fade',
                                  themeId: 'vermilion-pop',
                                },
                              ],
                            })
                          }
                        >
                          Remake <ArrowRight size={13} />
                        </button>
                        <a
                          href={link.source_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-mini"
                        >
                          <ExternalLink size={12} /> Open
                        </a>
                        <button
                          type="button"
                          className="icon-btn-muted"
                          onClick={() => void handleDeleteLink(link.id)}
                          title="Delete link"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
