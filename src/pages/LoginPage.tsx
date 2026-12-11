import { motion, useReducedMotion } from 'framer-motion';
import { Globe, KeyRound } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useI18n } from '../i18n';
import { FADE_QUICK, SPRING_LOGO_FLIGHT } from '../lib/motion';
import { apiRequest, isApiConfigured, setStoredSessionToken, type ProfileRecord } from '../lib/api';
import { LomLogo } from '../components/brand/LomLogo';
import { SolviqxCredit } from '../components/brand/SolviqxCredit';
import { GlassSurface } from '../components/ui/GlassSurface';
import { SquircleButton } from '../components/ui/SquircleButton';

interface LoginPageProps {
  isFlying: boolean;
  onSkipFlight: () => void;
  onLoginSuccess: (role: 'admin' | 'employee', email: string) => void;
}

export function LoginPage({ isFlying, onSkipFlight, onLoginSuccess }: LoginPageProps) {
  const { t, toggleLang } = useI18n();
  const reduced = useReducedMotion();
  const apiLive = isApiConfigured();
  const [email, setEmail] = useState(apiLive ? 'admin@lom.pk' : 'hamza.noor@lomtextile.pk');
  const [password, setPassword] = useState(apiLive ? '' : '••••••••••••');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password.trim()) {
      setError(t('invalidCredentialsError'));
      return;
    }

    if (apiLive) {
      setSubmitting(true);
      try {
        const res = await apiRequest<{ token: string; user: ProfileRecord }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email: email.trim(), password }),
        });
        setStoredSessionToken(res.token);
        setSubmitting(false);
        onLoginSuccess(res.user.role === 'admin' ? 'admin' : 'employee', res.user.email);
      } catch (err) {
        setSubmitting(false);
        setError(err instanceof Error ? err.message : t('invalidCredentialsError'));
      }
      return;
    }

    const isStaff = email.toLowerCase().includes('cashier') || email.toLowerCase().includes('bilal') || email.toLowerCase().includes('staff');
    onLoginSuccess(isStaff ? 'employee' : 'admin', email.trim());
  };

  return (
    <div
      onClick={isFlying ? onSkipFlight : undefined}
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px',
      }}
    >
      <div style={{ width: '100%', maxWidth: '440px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {/* Liquid Glass Top Bar on Login screen with English / اردو button */}
        <motion.div
          animate={{ opacity: isFlying ? 0 : 1 }}
          transition={FADE_QUICK}
        >
          <GlassSurface
            radius={24}
            style={{
              padding: '8px 12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
            }}
          >
            <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-strong)', paddingInlineStart: '4px' }}>
              LOM · {t('appTagline')}
            </span>
            <SquircleButton
              variant="glass"
              radius={12}
              size="sm"
              onClick={toggleLang}
              data-testid="login-lang-toggle"
            >
              <Globe size={14} />
              <span>{t('langToggleLabel')}</span>
            </SquircleButton>
          </GlassSurface>
        </motion.div>

        {/* Login Card (32px outer, 20px padding -> inner elements 12px concentric) */}
        <div
          className="solid-card sq-32"
          style={{
            padding: '24px 20px',
            display: 'flex',
            flexDirection: 'column',
            gap: '20px',
            background: isFlying ? 'transparent' : 'var(--bg-card)',
            borderColor: isFlying ? 'transparent' : 'var(--border-default)',
            boxShadow: isFlying ? 'none' : 'var(--shadow-card)',
            transition: 'background 220ms ease, border-color 220ms ease, box-shadow 220ms ease',
          }}
        >
          {/* Shared-element LOM Stacked Logo stays center & grows slightly on login success */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
            <motion.div
              layoutId="lom-hero-flight"
              animate={
                isFlying && !reduced
                  ? { scale: 1.18, y: 24 }
                  : { scale: 1, y: 0 }
              }
              transition={reduced ? FADE_QUICK : SPRING_LOGO_FLIGHT}
            >
              <LomLogo variant="stacked" height={96} />
            </motion.div>

            <motion.div
              animate={{ opacity: isFlying ? 0 : 1 }}
              transition={FADE_QUICK}
              style={{ textAlign: 'center' }}
            >
              <h1 className="font-display" style={{ margin: 0, fontSize: '20px', color: 'var(--text-strong)' }}>
                {t('loginTitle')}
              </h1>
              <p style={{ margin: '4px 0 0 0', fontSize: '12.5px', color: 'var(--text-muted)' }}>
                {t('loginSubtitle')}
              </p>
            </motion.div>
          </div>

          {!isFlying ? (
            <motion.div
              initial={false}
              animate={{ opacity: isFlying ? 0 : 1 }}
              transition={FADE_QUICK}
              style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}
            >
              {/* Phase 1 UI Preview notice */}
              <div
                className="sq-12"
                style={{
                  padding: '10px 12px',
                  background: 'var(--status-info-bg)',
                  color: 'var(--status-info)',
                  fontSize: '12px',
                  fontWeight: 600,
                }}
              >
                {t('phaseOnePreviewNotice')}
              </div>

              {error ? (
                <div
                  className="sq-12"
                  style={{
                    padding: '10px 12px',
                    background: 'var(--status-danger-bg)',
                    color: 'var(--status-danger)',
                    fontSize: '12.5px',
                    fontWeight: 600,
                  }}
                >
                  {error}
                </div>
              ) : null}

              <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div>
                  <label
                    htmlFor="lom-email"
                    style={{
                      display: 'block',
                      fontSize: '12px',
                      fontWeight: 700,
                      color: 'var(--text-body)',
                      marginBottom: '4px',
                    }}
                  >
                    {t('emailLabel')}
                  </label>
                  <input
                    id="lom-email"
                    type="email"
                    required
                    dir="ltr"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="sq-12"
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      background: 'var(--bg-subtle)',
                      border: '1px solid var(--border-default)',
                      fontFamily: 'var(--font-body)',
                      fontSize: '14px',
                      color: 'var(--text-strong)',
                      outline: 'none',
                    }}
                  />
                </div>

                <div>
                  <label
                    htmlFor="lom-password"
                    style={{
                      display: 'block',
                      fontSize: '12px',
                      fontWeight: 700,
                      color: 'var(--text-body)',
                      marginBottom: '4px',
                    }}
                  >
                    {t('passwordLabel')}
                  </label>
                  <input
                    id="lom-password"
                    type="password"
                    required
                    dir="ltr"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="sq-12"
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      background: 'var(--bg-subtle)',
                      border: '1px solid var(--border-default)',
                      fontFamily: 'var(--font-body)',
                      fontSize: '14px',
                      color: 'var(--text-strong)',
                      outline: 'none',
                    }}
                  />
                </div>

                <SquircleButton
                  type="submit"
                  variant="primary"
                  radius={12}
                  size="lg"
                  disabled={submitting}
                  data-testid="login-submit-btn"
                  style={{ width: '100%', marginTop: '4px' }}
                >
                  <KeyRound size={15} />
                  <span>{submitting ? '...' : t('signInBtn')}</span>
                </SquircleButton>
              </form>

              {!apiLive ? (
                <>
                  <div
                    className="sq-12"
                    style={{
                      padding: '8px 10px',
                      background: 'var(--bg-subtle)',
                      fontSize: '11.5px',
                      color: 'var(--text-muted)',
                      textAlign: 'center',
                    }}
                  >
                    {t('supabasePreviewBanner')}
                  </div>
                  <div style={{ display: 'flex', gap: '8px', borderTop: '1px solid var(--border-default)', paddingTop: '12px' }}>
                    <SquircleButton
                      variant="green"
                      size="sm"
                      radius={12}
                      data-testid="preview-admin-btn"
                      onClick={() => onLoginSuccess('admin', 'hamza.noor@lomtextile.pk')}
                      style={{ flex: 1 }}
                    >
                      {t('switchPreviewAdmin')}
                    </SquircleButton>
                    <SquircleButton
                      variant="glass"
                      size="sm"
                      radius={12}
                      data-testid="preview-staff-btn"
                      onClick={() => onLoginSuccess('employee', 'bilal.cashier@lomtextile.pk')}
                      style={{ flex: 1 }}
                    >
                      {t('switchPreviewStaff')}
                    </SquircleButton>
                  </div>
                </>
              ) : null}

              <div style={{ display: 'flex', justifyContent: 'center', paddingTop: '4px' }}>
                <SolviqxCredit align="center" />
              </div>
            </motion.div>
          ) : (
            <div style={{ textAlign: 'center', fontSize: '12px', color: 'var(--text-on-silver)' }}>
              {t('skipTransitionHint')}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
