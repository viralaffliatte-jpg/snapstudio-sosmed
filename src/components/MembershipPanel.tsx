import { useState } from 'react';
import {
  Check,
  Coins,
  Copy,
  Crown,
  Loader2,
  LogOut,
  ShieldCheck,
  Users,
  Wallet,
  Sparkles,
} from 'lucide-react';
import {
  CREDIT_PACKS,
  PAYMENT_GATEWAYS,
  completeSandboxOrder,
  isVipActive,
  type CreditTransaction,
  type MemberProfile,
  type OrderItemId,
  type PartnerCommission,
  type PaymentGatewayId,
  type VipLaunchConfig,
} from '../lib/membership';
import { t, type Lang } from '../lib/i18n';

interface MembershipPanelProps {
  lang: Lang;
  profile: MemberProfile | null;
  vipConfig: VipLaunchConfig;
  transactions: CreditTransaction[];
  commissions: PartnerCommission[];
  onOpenAuth: (mode: 'signin' | 'signup') => void;
  onSignOut: () => void;
  onRefresh: () => void;
}

export function MembershipPanel({
  lang,
  profile,
  vipConfig,
  transactions,
  commissions,
  onOpenAuth,
  onSignOut,
  onRefresh,
}: MembershipPanelProps) {
  const [gateway, setGateway] = useState<PaymentGatewayId>('sandbox');
  const [processingId, setProcessingId] = useState<OrderItemId | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedRef, setCopiedRef] = useState(false);

  const vip = isVipActive(profile);
  const seatsLeft = Math.max(0, vipConfig.total_seats - vipConfig.claimed_seats);
  const activeVipPrice = seatsLeft > 0 ? vipConfig.launch_price_myr : vipConfig.regular_price_myr;
  const referralUrl = profile
    ? `${window.location.origin}/?ref=${profile.referral_code}`
    : '';
  const totalCommCredits = commissions.reduce((s, c) => s + c.commission_credits, 0);
  const totalCommMyr = commissions.reduce((s, c) => s + Number(c.commission_myr), 0);

  async function handleCheckout(itemId: OrderItemId) {
    setError(null);
    setNotice(null);

    if (!profile) {
      setError(t(lang, 'signInRequiredForCheckout'));
      onOpenAuth('signup');
      return;
    }

    setProcessingId(itemId);
    try {
      // 1. Call pluggable Malaysian gateway endpoint (/api/checkout)
      let useSandbox = gateway === 'sandbox';
      let gatewayNotice = '';

      try {
        const res = await fetch('/api/checkout', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            itemId,
            gateway,
            userId: profile.user_id,
            userEmail: profile.email,
            userName: profile.display_name || profile.email,
            returnUrl: window.location.origin + '/',
          }),
        });
        if (res.ok) {
          const payload = (await res.json()) as {
            mode: 'live' | 'sandbox';
            checkoutUrl?: string;
            message?: string;
          };
          if (payload.mode === 'live' && payload.checkoutUrl) {
            window.location.href = payload.checkoutUrl;
            return;
          }
          useSandbox = true;
          gatewayNotice = payload.message || '';
        }
      } catch {
        // Local dev without Netlify Functions falls back cleanly to Supabase sandbox RPC
        useSandbox = true;
      }

      if (useSandbox) {
        const result = await completeSandboxOrder(itemId, gateway);
        if (!result.ok) {
          throw new Error(result.error || 'Checkout failed.');
        }
        const added = Number(result.data?.credits_added ?? 0);
        setNotice(
          itemId === 'vip_annual'
            ? `${vip ? 'VIP extended +1 year!' : 'Welcome to VIP!'} ${gatewayNotice}`.trim()
            : `Added +${added} credits (${result.data?.credits_balance} total). ${gatewayNotice}`.trim()
        );
        onRefresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process checkout.');
    } finally {
      setProcessingId(null);
    }
  }

  async function handleCopyReferral() {
    if (!referralUrl) return;
    try {
      await navigator.clipboard.writeText(referralUrl);
      setCopiedRef(true);
      setTimeout(() => setCopiedRef(false), 1800);
    } catch {
      // ignore
    }
  }

  return (
    <div className="membership-container">
      {/* Header & Account Status */}
      <div className="membership-hero">
        <div>
          <p className="hero-eyebrow">1 CREDIT = RM0.10 · NO MONTHLY SUBSCRIPTION</p>
          <h1 className="membership-title">{t(lang, 'membershipTitle')}</h1>
          <p className="membership-subtitle">{t(lang, 'membershipSubtitle')}</p>
        </div>

        <div className="member-status-card">
          {profile ? (
            <>
              <div className="member-status-top">
                <span className={`tier-pill ${vip ? 'vip' : 'standard'}`}>
                  {vip ? <Crown size={13} /> : <Coins size={13} />}
                  {vip ? t(lang, 'vipActiveLabel') : t(lang, 'standardBadge')}
                </span>
                <button type="button" className="btn-mini" onClick={onSignOut}>
                  <LogOut size={12} /> {t(lang, 'signOut')}
                </button>
              </div>
              <div className="member-balance">
                <strong>{profile.credits_balance.toLocaleString()}</strong>
                <span>
                  {t(lang, 'credits')} ≈ RM{(profile.credits_balance * 0.1).toFixed(2)}
                </span>
              </div>
              <p className="member-email">{profile.email}</p>
              {vip && profile.vip_expires_at && (
                <p className="meta-mono">
                  VIP until {new Date(profile.vip_expires_at).toLocaleDateString()}
                </p>
              )}
            </>
          ) : (
            <div className="member-guest">
              <Wallet size={22} />
              <strong>{t(lang, 'starterBonusNote')}</strong>
              <div className="member-guest-actions">
                <button type="button" className="btn-primary" onClick={() => onOpenAuth('signup')}>
                  {t(lang, 'signUp')}
                </button>
                <button type="button" className="btn-secondary" onClick={() => onOpenAuth('signin')}>
                  {t(lang, 'signIn')}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {notice && (
        <div className="studio-notice" role="status">
          <Check size={15} />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div className="inline-alert membership-alert" role="alert">
          <span>{error}</span>
        </div>
      )}

      {/* Annual VIP Pass Card (AVG Bot Launch Offer) */}
      <section className="vip-banner" aria-labelledby="vip-heading">
        <div className="vip-banner-left">
          <div className="vip-eyebrow-row">
            <span className="tier-pill vip">
              <Crown size={13} /> {t(lang, 'vipLaunchTitle')}
            </span>
            {seatsLeft > 0 && (
              <span className="vip-seats">
                50% OFF · {seatsLeft} / {vipConfig.total_seats} {t(lang, 'seatsLeft')}
              </span>
            )}
          </div>
          <h2 id="vip-heading">
            RM{activeVipPrice.toFixed(2)} <small>/ year</small>{' '}
            {seatsLeft > 0 && (
              <span className="vip-strike">RM{vipConfig.regular_price_myr.toFixed(2)}</span>
            )}
          </h2>
          <p>{t(lang, 'vipLaunchSubtitle')}</p>
          <ul className="vip-perks">
            <li>
              <Sparkles size={14} /> Lower credit cost per video export (standard is 20% higher)
            </li>
            <li>
              <Users size={14} /> Partner commission boosted from 20% → 25% on every top-up
            </li>
            <li>
              <ShieldCheck size={14} /> {t(lang, 'autoRefundNote')}
            </li>
          </ul>
        </div>
        <div className="vip-banner-right">
          <button
            type="button"
            className="btn-primary vip-cta-btn"
            disabled={processingId !== null}
            onClick={() => void handleCheckout('vip_annual')}
          >
            {processingId === 'vip_annual' ? (
              <Loader2 size={16} className="spin" />
            ) : (
              <Crown size={16} />
            )}
            <span>{vip ? t(lang, 'vipExtendBtn') : t(lang, 'vipUpgradeBtn')}</span>
          </button>
          <span className="meta-mono">
            {t(lang, 'regularPrice')}: RM{vipConfig.regular_price_myr.toFixed(2)} / yr
          </span>
        </div>
      </section>

      {/* Credit Top-Up Packs */}
      <section className="section-block" aria-labelledby="packs-heading">
        <div className="packs-header">
          <div>
            <h2 id="packs-heading">{t(lang, 'buyCreditsTitle')}</h2>
            <p>{t(lang, 'buyCreditsSub')}</p>
          </div>
          <div className="gateway-picker">
            <span className="panel-label">{t(lang, 'gatewayLabel')}</span>
            <div className="segmented-4">
              {PAYMENT_GATEWAYS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  className={gateway === g.id ? 'active' : ''}
                  onClick={() => setGateway(g.id)}
                  title={g.hint}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="packs-grid">
          {CREDIT_PACKS.map((pack) => (
            <article key={pack.id} className={`pack-card ${pack.popular ? 'popular' : ''}`}>
              {pack.popular && <span className="popular-tag">{t(lang, 'mostPopular')}</span>}
              <div className="pack-price">
                <strong>RM{pack.priceMyr.toLocaleString()}.00</strong>
                <span className="meta-mono">≈ US${pack.usdApprox}</span>
              </div>
              <p className="pack-credits">
                {pack.totalCredits.toLocaleString()} {t(lang, 'credits')}
              </p>
              <p className="pack-bonus">
                {pack.bonusCredits > 0
                  ? `+${pack.bonusCredits} bonus credits included`
                  : 'Standard starter pack'}
              </p>
              <p className="meta-mono">≈ {pack.senPerCredit} sen / credit</p>
              <button
                type="button"
                className={pack.popular ? 'btn-primary' : 'btn-secondary'}
                disabled={processingId !== null}
                onClick={() => void handleCheckout(pack.id)}
              >
                {processingId === pack.id ? <Loader2 size={15} className="spin" /> : <Coins size={15} />}
                <span>{t(lang, 'buyBtn')}</span>
              </button>
            </article>
          ))}
        </div>
      </section>

      {/* Partner / Affiliate Programme & Ledger */}
      <div className="membership-bottom-grid">
        <section className="studio-panel" aria-labelledby="partner-heading">
          <div className="panel-label-row">
            <h2 id="partner-heading" className="subpanel-title">
              <Users size={17} /> {t(lang, 'partnerTitle')}
            </h2>
            <span className={`tier-pill ${vip ? 'vip' : 'standard'}`}>
              {vip ? '25% VIP' : '20% Standard'}
            </span>
          </div>
          <p className="panel-hint">{t(lang, 'partnerSub')}</p>

          {profile ? (
            <>
              <div className="referral-box">
                <code>{referralUrl}</code>
                <button type="button" className="btn-mini active" onClick={() => void handleCopyReferral()}>
                  {copiedRef ? <Check size={13} /> : <Copy size={13} />}
                  <span>{copiedRef ? t(lang, 'copied') : t(lang, 'copyLink')}</span>
                </button>
              </div>
              <div className="partner-stats">
                <div>
                  <strong>{totalCommCredits.toLocaleString()}</strong>
                  <span>{t(lang, 'credits')} earned</span>
                </div>
                <div>
                  <strong>RM{totalCommMyr.toFixed(2)}</strong>
                  <span>MYR value</span>
                </div>
                <div>
                  <strong>{commissions.length}</strong>
                  <span>top-ups</span>
                </div>
              </div>
            </>
          ) : (
            <button type="button" className="btn-secondary" onClick={() => onOpenAuth('signup')}>
              {t(lang, 'signUp')} to unlock referral link
            </button>
          )}

          {commissions.length === 0 ? (
            <p className="panel-hint">{t(lang, 'noCommissions')}</p>
          ) : (
            <div className="ledger-list">
              {commissions.slice(0, 6).map((c) => (
                <div key={c.id} className="ledger-row">
                  <span>{Math.round(Number(c.commission_rate) * 100)}% referral bonus</span>
                  <strong className="pos">+{c.commission_credits} cr (RM{Number(c.commission_myr).toFixed(2)})</strong>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="studio-panel" aria-labelledby="ledger-heading">
          <h2 id="ledger-heading" className="subpanel-title">
            <Coins size={17} /> {t(lang, 'ledgerTitle')}
          </h2>
          {transactions.length === 0 ? (
            <p className="panel-hint">{t(lang, 'noTransactions')}</p>
          ) : (
            <div className="ledger-list">
              {transactions.slice(0, 10).map((tx) => (
                <div key={tx.id} className="ledger-row">
                  <div className="ledger-desc">
                    <strong>{tx.description}</strong>
                    <small>
                      {tx.gateway} · {tx.status} · {new Date(tx.created_at).toLocaleDateString()}
                    </small>
                  </div>
                  <strong className={tx.credits_delta >= 0 ? 'pos' : 'neg'}>
                    {tx.credits_delta > 0 ? `+${tx.credits_delta}` : tx.credits_delta} cr
                  </strong>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
