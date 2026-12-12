import { KeyRound, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useI18n } from '../../i18n';
import { apiRequest, isApiConfigured } from '../../lib/api';
import { GlassSurface } from '../ui/GlassSurface';
import { SquircleButton } from '../ui/SquircleButton';

interface ForcePasswordModalProps {
  open: boolean;
  onSuccess: () => void;
  onDismiss?: () => void;
  required?: boolean;
}

export function ForcePasswordModal({ open, onSuccess, onDismiss, required = false }: ForcePasswordModalProps) {
  const { t } = useI18n();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }

    if (isApiConfigured()) {
      setSaving(true);
      try {
        await apiRequest('/api/auth/change-password', {
          method: 'POST',
          body: JSON.stringify({ password }),
        });
        setSaving(false);
      } catch (err) {
        setSaving(false);
        setError(err instanceof Error ? err.message : 'Failed to update password');
        return;
      }
    }

    setPassword('');
    setConfirm('');
    onSuccess();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="force-pass-title"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 80,
        background: 'var(--modal-dim)',
        display: 'grid',
        placeItems: 'center',
        padding: '16px',
      }}
    >
      <GlassSurface radius={24} style={{ width: '100%', maxWidth: '420px', padding: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <KeyRound size={18} style={{ color: 'var(--brand-green)' }} />
            <h2 id="force-pass-title" className="font-display" style={{ margin: 0, fontSize: '18px' }}>
              {t('forcePassTitle')}
            </h2>
          </div>
          {!required && onDismiss ? (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Close"
              style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--text-muted)' }}
            >
              <X size={18} />
            </button>
          ) : null}
        </div>

        <p style={{ margin: '0 0 16px 0', fontSize: '13px', color: 'var(--text-body)' }}>{t('forcePassSub')}</p>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12.5px', fontWeight: 600 }}>
            <span>{t('newPasswordLabel')}</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={8}
              className="sq-12"
              style={{
                padding: '10px 12px',
                border: '1px solid var(--border-default)',
                background: 'var(--bg-card)',
                fontSize: '14px',
              }}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12.5px', fontWeight: 600 }}>
            <span>{t('confirmPasswordLabel')}</span>
            <input
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
              minLength={8}
              className="sq-12"
              style={{
                padding: '10px 12px',
                border: '1px solid var(--border-default)',
                background: 'var(--bg-card)',
                fontSize: '14px',
              }}
            />
          </label>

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

          <SquircleButton type="submit" variant="primary" radius={12} disabled={saving}>
            {saving ? '...' : t('updatePasswordBtn')}
          </SquircleButton>
        </form>
      </GlassSurface>
    </div>
  );
}
