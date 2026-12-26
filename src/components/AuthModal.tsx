import { useEffect, useState, type FormEvent } from 'react';
import { Loader2, LogIn, UserPlus, X } from 'lucide-react';
import { signInWithEmail, signUpWithEmail } from '../lib/membership';
import { t, type Lang } from '../lib/i18n';

interface AuthModalProps {
  open: boolean;
  initialMode?: 'signin' | 'signup';
  initialReferralCode?: string | null;
  lang: Lang;
  onClose: () => void;
  onAuthenticated: () => void;
}

export function AuthModal({
  open,
  initialMode = 'signin',
  initialReferralCode,
  lang,
  onClose,
  onAuthenticated,
}: AuthModalProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [referralCode, setReferralCode] = useState(initialReferralCode ?? '');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setMode(initialMode);
    setError(null);
    setMessage(null);
    if (initialReferralCode) setReferralCode(initialReferralCode);
  }, [open, initialMode, initialReferralCode]);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    if (mode === 'signin') {
      const res = await signInWithEmail(email, password);
      setLoading(false);
      if (res.error) {
        setError(res.error);
        return;
      }
      onAuthenticated();
      onClose();
      return;
    }

    const res = await signUpWithEmail({
      email,
      password,
      displayName,
      referralCode,
    });
    setLoading(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    if (res.needsConfirmation) {
      setMessage(
        lang === 'bm'
          ? 'Akaun dicipta! Sila semak e-mel anda untuk pautan pengesahan, kemudian log masuk.'
          : 'Account created! Please check your email for the confirmation link, then sign in.'
      );
      return;
    }
    onAuthenticated();
    onClose();
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="auth-modal-title">
      <div className="modal-card">
        <div className="modal-header">
          <div className="modal-title-row">
            {mode === 'signin' ? <LogIn size={18} /> : <UserPlus size={18} />}
            <h2 id="auth-modal-title">{mode === 'signin' ? t(lang, 'signIn') : t(lang, 'signUp')}</h2>
          </div>
          <button type="button" className="icon-btn-muted" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="auth-switch">
          <button
            type="button"
            className={mode === 'signin' ? 'active' : ''}
            onClick={() => {
              setMode('signin');
              setError(null);
              setMessage(null);
            }}
          >
            {t(lang, 'signIn')}
          </button>
          <button
            type="button"
            className={mode === 'signup' ? 'active' : ''}
            onClick={() => {
              setMode('signup');
              setError(null);
              setMessage(null);
            }}
          >
            {t(lang, 'signUp')} (+10 {t(lang, 'credits')})
          </button>
        </div>

        {mode === 'signup' && <p className="modal-desc">{t(lang, 'starterBonusNote')}</p>}

        <form onSubmit={handleSubmit} className="modal-form">
          {mode === 'signup' && (
            <div className="field">
              <label htmlFor="auth-name">{lang === 'bm' ? 'Nama Paparan' : 'Display Name'}</label>
              <input
                id="auth-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Amirul Studio"
              />
            </div>
          )}

          <div className="field">
            <label htmlFor="auth-email">Email</label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </div>

          <div className="field">
            <label htmlFor="auth-password">{lang === 'bm' ? 'Kata Laluan' : 'Password'}</label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
            />
          </div>

          {mode === 'signup' && (
            <div className="field">
              <label htmlFor="auth-ref">
                {lang === 'bm' ? 'Kod Rujukan (Pilihan)' : 'Referral Code (Optional)'}
              </label>
              <input
                id="auth-ref"
                type="text"
                value={referralCode}
                onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                placeholder="e.g. A1B2C3D4"
              />
            </div>
          )}

          {error && <div className="inline-alert">{error}</div>}
          {message && <div className="studio-notice">{message}</div>}

          <div className="modal-actions">
            <button type="button" className="btn-ghost" onClick={onClose}>
              {lang === 'bm' ? 'Batal' : 'Cancel'}
            </button>
            <button type="submit" className="btn-primary" disabled={loading}>
              {loading && <Loader2 size={15} className="spin" />}
              <span>{mode === 'signin' ? t(lang, 'signIn') : t(lang, 'signUp')}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
