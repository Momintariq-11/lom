import { motion, useReducedMotion } from 'framer-motion';
import { Eye, Globe, KeyRound } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useI18n } from '../i18n';
import { FADE_QUICK, SPRING_LOGO_FLIGHT } from '../lib/motion';
import { passwordKey } from '../lib/passwordKey';
import { apiRequest, type ProfileRecord } from '../lib/serverConnection';
import { TurnstileCheck } from '../components/auth/TurnstileCheck';
import { LomLogo } from '../components/brand/LomLogo';
import { SolviqxCredit } from '../components/brand/SolviqxCredit';
import { GlassSurface } from '../components/ui/GlassSurface';
import { SquircleButton } from '../components/ui/SquircleButton';

interface LoginPageProps {
  isFlying: boolean;
  onSkipFlight: () => void;
  onLoginSuccess: (profile: ProfileRecord) => void;
  /** Opens the app with made-up data that never leaves this device */
  onTryDemo: () => void;
}

export function LoginPage({ isFlying, onSkipFlight, onLoginSuccess, onTryDemo }: LoginPageProps) {
  const { t, toggleLang } = useI18n();
  const reduced = useReducedMotion();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [tries, setTries] = useState(0);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password.trim()) {
      setError(t('invalidCredentialsError'));
      return;
    }

    setSubmitting(true);
    try {
      const { user } = await apiRequest<{ user: ProfileRecord }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), key: await passwordKey(email, password), turnstileToken }),
      });
      onLoginSuccess(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('invalidCredentialsError'));
      // Each token works once, so the next try needs a fresh check
      setTries((n) => n + 1);
    } finally {
      setSubmitting(false);
    }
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
              {/* LOM stays an isolated LTR run so the line reads correctly in Urdu */}
              <bdi dir="ltr">LOM</bdi> · {t('appTagline')}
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
              <span className="lom-brand-plate">
                <LomLogo variant="stacked" height={96} />
              </span>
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
                    autoComplete="username"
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
                    autoComplete="current-password"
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

                <TurnstileCheck key={tries} onToken={setTurnstileToken} onFail={() => setError(t('securityCheckFailed'))} />

                <SquircleButton
                  type="submit"
                  variant="primary"
                  radius={12}
                  size="lg"
                  disabled={submitting || !turnstileToken}
                  data-testid="login-submit-btn"
                  style={{ width: '100%', marginTop: '4px' }}
                >
                  <KeyRound size={15} />
                  <span>{submitting ? '...' : t('signInBtn')}</span>
                </SquircleButton>

                <SquircleButton type="button" variant="glass" radius={12} size="lg" onClick={onTryDemo} data-testid="login-demo-btn" style={{ width: '100%' }}>
                  <Eye size={15} />
                  <span>{t('tryDemoBtn')}</span>
                </SquircleButton>
              </form>

              <div style={{ display: 'flex', justifyContent: 'center', paddingTop: '4px' }}>
                <span className="lom-brand-plate">
                  <SolviqxCredit align="center" />
                </span>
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
