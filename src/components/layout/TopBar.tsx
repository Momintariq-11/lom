import { Bell, Globe, Menu, Plus, WifiOff } from 'lucide-react';
import { useI18n } from '../../i18n';
import { GlassSurface } from '../ui/GlassSurface';
import { SquircleButton } from '../ui/SquircleButton';

interface TopBarProps {
  companyName: string;
  companyCity: string;
  role: 'admin' | 'employee';
  roleLabel: string;
  isOffline: boolean;
  alertCount: number;
  onTogglePreviewRole: () => void;
  onOpenMobileMenu: () => void;
  onOpenAlerts: () => void;
  onNewSale: () => void;
}

export function TopBar({
  companyName,
  companyCity,
  role,
  roleLabel,
  isOffline,
  alertCount,
  onTogglePreviewRole,
  onOpenMobileMenu,
  onOpenAlerts,
  onNewSale,
}: TopBarProps) {
  const { t, toggleLang } = useI18n();

  return (
    <header
      className="no-print"
      style={{
        position: 'sticky',
        top: '12px',
        zIndex: 25,
        marginBottom: '16px',
      }}
    >
      {/* Liquid Glass TopBar (radius 24px, inner padding 8px 12px -> concentric buttons radius 12px) */}
      <GlassSurface
        radius={24}
        style={{
          padding: '8px 12px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label={t('menuBtn')}
            className="mobile-nav-shell sq-12"
            style={{
              padding: '6px 10px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-default)',
              color: 'var(--text-strong)',
              alignItems: 'center',
              gap: '6px',
              cursor: 'pointer',
              fontWeight: 600,
              fontSize: '12px',
            }}
          >
            <Menu size={15} />
            <span>{t('menuBtn')}</span>
          </button>

          <span
            className="sq-12"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '6px 12px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-default)',
              fontSize: '12.5px',
              fontWeight: 700,
              color: 'var(--text-strong)',
            }}
          >
            <span
              className="sq-4"
              style={{
                width: '8px',
                height: '8px',
                background: 'var(--brand-green)',
              }}
            />
            <span>{companyName}</span>
            <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>· {companyCity}</span>
          </span>

          <button
            type="button"
            onClick={onTogglePreviewRole}
            data-testid="topbar-role-toggle"
            title="Switch Admin / Staff preview"
            className="sq-12"
            style={{
              padding: '5px 10px',
              fontSize: '11.5px',
              fontWeight: 700,
              border: '1px solid var(--border-default)',
              cursor: 'pointer',
              background: role === 'admin' ? 'var(--status-success-bg)' : 'var(--status-info-bg)',
              color: role === 'admin' ? 'var(--status-success)' : 'var(--status-info)',
            }}
          >
            {roleLabel} ⇄
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {isOffline ? (
            <span
              className="sq-12"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 12px',
                background: 'var(--status-danger-bg)',
                color: 'var(--status-danger)',
                fontSize: '12px',
                fontWeight: 700,
              }}
            >
              <WifiOff size={13} />
              <span>{t('offlineBanner')}</span>
            </span>
          ) : (
            <span
              className="sq-12"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 10px',
                background: 'var(--bg-card)',
                border: '1px solid var(--border-default)',
                fontSize: '11.5px',
                fontWeight: 600,
                color: 'var(--text-body)',
              }}
            >
              <span className="sq-4" style={{ width: '6px', height: '6px', background: 'var(--status-success)' }} />
              <span>{t('liveSyncReady')}</span>
            </span>
          )}

          {/* Mandatory English / اردو toggle on every screen */}
          <SquircleButton
            variant="glass"
            radius={12}
            size="sm"
            onClick={toggleLang}
            data-testid="topbar-lang-toggle"
            style={{ minHeight: '32px' }}
          >
            <Globe size={14} />
            <span>{t('langToggleLabel')}</span>
          </SquircleButton>

          <button
            type="button"
            onClick={onOpenAlerts}
            aria-label={t('alertsTitle')}
            className="sq-12"
            style={{
              position: 'relative',
              height: '32px',
              padding: '0 10px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-default)',
              color: 'var(--text-strong)',
              cursor: 'pointer',
              fontSize: '12px',
              fontWeight: 600,
            }}
          >
            <Bell size={14} />
            {alertCount > 0 ? (
              <span
                className="sq-4 ltr-numerals"
                style={{
                  background: 'var(--accent-orange)',
                  color: 'var(--text-on-dark)',
                  fontSize: '10.5px',
                  fontWeight: 700,
                  padding: '1px 5px',
                }}
              >
                {alertCount}
              </span>
            ) : null}
          </button>

          <SquircleButton
            variant="primary"
            radius={12}
            size="sm"
            onClick={onNewSale}
            style={{ minHeight: '32px' }}
          >
            <Plus size={14} />
            <span>{t('openSaleAction')}</span>
          </SquircleButton>
        </div>
      </GlassSurface>
    </header>
  );
}
