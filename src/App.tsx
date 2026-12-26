import { useCallback, useEffect, useState } from 'react';
import { Coins, Crown, Film, FolderKanban, Link2, LogIn, Settings2 } from 'lucide-react';
import { UrlHub } from './components/UrlHub';
import { VideoStudio } from './components/VideoStudio';
import { LibraryPanel } from './components/LibraryPanel';
import { MembershipPanel } from './components/MembershipPanel';
import { AuthModal } from './components/AuthModal';
import { ExtractorSettingsModal } from './components/ExtractorSettingsModal';
import { getSupabaseClient, isSupabaseConfigured } from './lib/supabase';
import { loadStoredLang, storeLang, t, type Lang } from './lib/i18n';
import {
  captureReferralFromUrl,
  ensureMemberProfile,
  fetchCreditTransactions,
  fetchPartnerCommissions,
  fetchVipLaunchConfig,
  isVipActive,
  signOutMember,
  updateMemberLang,
  type CreditTransaction,
  type MemberProfile,
  type PartnerCommission,
  type VipLaunchConfig,
} from './lib/membership';
import type { ExtractorSettings, StudioSeed, VideoProjectRow } from './types';

type TabId = 'hub' | 'studio' | 'membership' | 'library';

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
  const [lang, setLang] = useState<Lang>(loadStoredLang);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [extractorSettings, setExtractorSettings] = useState<ExtractorSettings>(loadExtractorSettings);
  const [studioSeed, setStudioSeed] = useState<StudioSeed | null>(null);
  const [loadedProject, setLoadedProject] = useState<VideoProjectRow | null>(null);
  const [libraryRefresh, setLibraryRefresh] = useState(0);

  const [referralCode, setReferralCode] = useState<string | null>(null);
  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [vipConfig, setVipConfig] = useState<VipLaunchConfig>({
    id: 1,
    regular_price_myr: 99,
    launch_price_myr: 49.5,
    total_seats: 120,
    claimed_seats: 84,
  });
  const [transactions, setTransactions] = useState<CreditTransaction[]>([]);
  const [commissions, setCommissions] = useState<PartnerCommission[]>([]);

  const refreshMemberData = useCallback(async (refOverride?: string | null) => {
    const cfg = await fetchVipLaunchConfig();
    setVipConfig(cfg);
    const client = getSupabaseClient();
    if (!client) return;
    const { data } = await client.auth.getSession();
    if (!data.session) {
      setProfile(null);
      setTransactions([]);
      setCommissions([]);
      return;
    }
    const [prof, txs, comms] = await Promise.all([
      ensureMemberProfile(refOverride ?? referralCode),
      fetchCreditTransactions(),
      fetchPartnerCommissions(),
    ]);
    if (prof) {
      setProfile(prof);
    }
    setTransactions(txs);
    setCommissions(comms);
  }, [referralCode]);

  useEffect(() => {
    const captured = captureReferralFromUrl();
    setReferralCode(captured);
    void refreshMemberData(captured);

    const client = getSupabaseClient();
    if (!client) return;
    const { data: sub } = client.auth.onAuthStateChange((_event, session) => {
      if (session) {
        void refreshMemberData(captured);
      } else {
        setProfile(null);
        setTransactions([]);
        setCommissions([]);
      }
    });
    return () => {
      sub.subscription.unsubscribe();
    };
  }, [refreshMemberData]);

  useEffect(() => {
    try {
      localStorage.setItem(EXTRACTOR_KEY, JSON.stringify(extractorSettings));
    } catch {
      // ignore storage quota errors
    }
  }, [extractorSettings]);

  function handleLanguageChange(next: Lang) {
    setLang(next);
    storeLang(next);
    if (profile) {
      void updateMemberLang(profile.user_id, next);
    }
  }

  function openAuth(mode: 'signin' | 'signup') {
    setAuthMode(mode);
    setAuthOpen(true);
  }

  async function handleSignOut() {
    await signOutMember();
    setProfile(null);
    setTransactions([]);
    setCommissions([]);
  }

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

  const vip = isVipActive(profile);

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
              <span>{t(lang, 'navHub')}</span>
            </button>
            <button
              type="button"
              className={`nav-tab ${tab === 'studio' ? 'active' : ''}`}
              onClick={() => setTab('studio')}
            >
              <Film size={15} />
              <span>{t(lang, 'navStudio')}</span>
            </button>
            <button
              type="button"
              className={`nav-tab ${tab === 'membership' ? 'active' : ''}`}
              onClick={() => setTab('membership')}
            >
              <Crown size={15} />
              <span>{t(lang, 'navMembership')}</span>
            </button>
            <button
              type="button"
              className={`nav-tab ${tab === 'library' ? 'active' : ''}`}
              onClick={() => setTab('library')}
            >
              <FolderKanban size={15} />
              <span>{t(lang, 'navLibrary')}</span>
            </button>
          </nav>

          <div className="header-right">
            <div className="lang-toggle" role="group" aria-label="Language">
              <button
                type="button"
                className={lang === 'en' ? 'active' : ''}
                onClick={() => handleLanguageChange('en')}
              >
                EN
              </button>
              <button
                type="button"
                className={lang === 'bm' ? 'active' : ''}
                onClick={() => handleLanguageChange('bm')}
              >
                BM
              </button>
            </div>

            {profile ? (
              <button
                type="button"
                className={`credit-header-pill ${vip ? 'vip' : ''}`}
                onClick={() => setTab('membership')}
                title="View credits & VIP membership"
              >
                {vip ? <Crown size={13} /> : <Coins size={13} />}
                <span>{profile.credits_balance}</span>
              </button>
            ) : (
              <button
                type="button"
                className="btn-secondary btn-auth-top"
                onClick={() => openAuth('signin')}
              >
                <LogIn size={14} />
                <span className="hide-mobile">{t(lang, 'signIn')}</span>
              </button>
            )}

            <button
              type="button"
              className="btn-ghost btn-settings-top"
              onClick={() => setSettingsOpen(true)}
              title={t(lang, 'extractor')}
              aria-label={t(lang, 'extractor')}
            >
              <Settings2 size={15} />
            </button>
          </div>
        </div>
      </header>

      <main className="main-content">
        {tab === 'hub' && (
          <UrlHub
            lang={lang}
            extractorSettings={extractorSettings}
            onOpenSettings={() => setSettingsOpen(true)}
            onRemakeInStudio={handleRemakeInStudio}
            onLinkSaved={() => setLibraryRefresh((n) => n + 1)}
          />
        )}
        {tab === 'studio' && (
          <VideoStudio
            lang={lang}
            profile={profile}
            seed={studioSeed}
            loadedProject={loadedProject}
            onProjectSaved={() => setLibraryRefresh((n) => n + 1)}
            onCreditsChanged={() => void refreshMemberData()}
            onOpenMembership={() => setTab('membership')}
          />
        )}
        {tab === 'membership' && (
          <MembershipPanel
            lang={lang}
            profile={profile}
            vipConfig={vipConfig}
            transactions={transactions}
            commissions={commissions}
            onOpenAuth={openAuth}
            onSignOut={() => void handleSignOut()}
            onRefresh={() => void refreshMemberData()}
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
            <span>1 credit = RM0.10</span>
            <span>·</span>
            <span>{t(lang, 'autoRefundNote')}</span>
          </p>
        </div>
      </footer>

      <ExtractorSettingsModal
        open={settingsOpen}
        settings={extractorSettings}
        onSave={setExtractorSettings}
        onClose={() => setSettingsOpen(false)}
      />

      <AuthModal
        open={authOpen}
        initialMode={authMode}
        initialReferralCode={referralCode}
        lang={lang}
        onClose={() => setAuthOpen(false)}
        onAuthenticated={() => void refreshMemberData()}
      />
    </div>
  );
}
