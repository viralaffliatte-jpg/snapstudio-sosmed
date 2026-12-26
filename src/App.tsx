import { useEffect, useState } from 'react';
import { Film, FolderKanban, Link2, Settings2 } from 'lucide-react';
import { UrlHub } from './components/UrlHub';
import { VideoStudio } from './components/VideoStudio';
import { LibraryPanel } from './components/LibraryPanel';
import { ExtractorSettingsModal } from './components/ExtractorSettingsModal';
import { isSupabaseConfigured } from './lib/supabase';
import type { ExtractorSettings, StudioSeed, VideoProjectRow } from './types';

type TabId = 'hub' | 'studio' | 'library';

const EXTRACTOR_KEY = 'snapstudio_extractor_settings';

function loadExtractorSettings(): ExtractorSettings {
  try {
    const raw = localStorage.getItem(EXTRACTOR_KEY);
    if (!raw) return { customExtractorUrl: '', customExtractorKey: '' };
    const parsed = JSON.parse(raw) as Partial<ExtractorSettings>;
    return {
      customExtractorUrl: typeof parsed.customExtractorUrl === 'string' ? parsed.customExtractorUrl : '',
      customExtractorKey: typeof parsed.customExtractorKey === 'string' ? parsed.customExtractorKey : '',
    };
  } catch {
    return { customExtractorUrl: '', customExtractorKey: '' };
  }
}

export default function App() {
  const [tab, setTab] = useState<TabId>('hub');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [extractorSettings, setExtractorSettings] = useState<ExtractorSettings>(loadExtractorSettings);
  const [studioSeed, setStudioSeed] = useState<StudioSeed | null>(null);
  const [loadedProject, setLoadedProject] = useState<VideoProjectRow | null>(null);
  const [libraryRefresh, setLibraryRefresh] = useState(0);

  useEffect(() => {
    try {
      localStorage.setItem(EXTRACTOR_KEY, JSON.stringify(extractorSettings));
    } catch {
      // ignore storage quota errors
    }
  }, [extractorSettings]);

  function handleRemakeInStudio(seed: StudioSeed) {
    setLoadedProject(null);
    setStudioSeed(seed);
    setTab('studio');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleOpenProject(project: VideoProjectRow) {
    setStudioSeed(null);
    setLoadedProject(project);
    setTab('studio');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="header-inner">
          <button
            type="button"
            className="brand"
            onClick={() => setTab('hub')}
            aria-label="SnapStudio Sosmed Home"
          >
            <span className="brand-mark" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <path d="M8 5.5L19 12L8 18.5V5.5Z" fill="currentColor" />
              </svg>
            </span>
            <span className="brand-name">
              SnapStudio <span>Sosmed</span>
            </span>
          </button>

          <nav className="main-nav" aria-label="Primary navigation">
            <button
              type="button"
              className={`nav-tab ${tab === 'hub' ? 'active' : ''}`}
              onClick={() => setTab('hub')}
            >
              <Link2 size={15} />
              <span>URL Hub</span>
            </button>
            <button
              type="button"
              className={`nav-tab ${tab === 'studio' ? 'active' : ''}`}
              onClick={() => setTab('studio')}
            >
              <Film size={15} />
              <span>Video Studio</span>
            </button>
            <button
              type="button"
              className={`nav-tab ${tab === 'library' ? 'active' : ''}`}
              onClick={() => setTab('library')}
            >
              <FolderKanban size={15} />
              <span>Library</span>
            </button>
          </nav>

          <div className="header-right">
            <button
              type="button"
              className="btn-ghost btn-settings-top"
              onClick={() => setSettingsOpen(true)}
              title="Configure Extractor API"
            >
              <Settings2 size={15} />
              <span className="hide-mobile">Extractor</span>
            </button>
          </div>
        </div>
      </header>

      <main className="main-content">
        {tab === 'hub' && (
          <UrlHub
            extractorSettings={extractorSettings}
            onOpenSettings={() => setSettingsOpen(true)}
            onRemakeInStudio={handleRemakeInStudio}
            onLinkSaved={() => setLibraryRefresh((n) => n + 1)}
          />
        )}
        {tab === 'studio' && (
          <VideoStudio
            seed={studioSeed}
            loadedProject={loadedProject}
            onProjectSaved={() => setLibraryRefresh((n) => n + 1)}
          />
        )}
        {tab === 'library' && (
          <LibraryPanel
            refreshToken={libraryRefresh}
            onOpenProject={handleOpenProject}
            onRemakeLink={handleRemakeInStudio}
          />
        )}
      </main>

      <footer className="site-footer">
        <div className="footer-inner">
          <p>
            <strong>SnapStudio Sosmed</strong> · TikTok, Instagram, Facebook, YouTube, RedNote &amp; Shopee.
          </p>
          <p className="footer-meta">
            <span>{isSupabaseConfigured ? 'Supabase Connected' : 'Offline Mode'}</span>
            <span>·</span>
            <span>Client-side Canvas MP4/WebM Export</span>
          </p>
        </div>
      </footer>

      <ExtractorSettingsModal
        open={settingsOpen}
        settings={extractorSettings}
        onSave={setExtractorSettings}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}
