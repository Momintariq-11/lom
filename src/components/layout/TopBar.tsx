import { ArrowLeftRight, Bell, Globe, Menu, Plus, RefreshCw, ShieldCheck, WifiOff } from 'lucide-react';
import { useI18n } from '../../i18n';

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
    <header className="no-print lom-topbar">
      {/* Floating Liquid Glass capsules (WhatsApp / iOS style); buttons inset 2px with concentric corners */}
      <div className="lom-topbar-group">
        <div className="lom-capsule sq-16">
          <button type="button" onClick={onOpenMobileMenu} aria-label={t('menuBtn')} className="lom-capsule-btn mobile-nav-shell">
            <Menu size={18} />
            <span>{t('menuBtn')}</span>
          </button>
          <span className="lom-capsule-btn topbar-hide-phone" style={{ cursor: 'default', color: 'var(--text-strong)', fontWeight: 700 }}>
            <span className="sq-4" style={{ width: '8px', height: '8px', background: 'var(--brand-green)' }} />
            <span>{companyName}</span>
            <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>· {companyCity}</span>
          </span>
          <button
            type="button"
            onClick={onTogglePreviewRole}
            data-testid="topbar-role-toggle"
            title="Switch Admin / Staff preview"
            className="lom-capsule-btn"
            style={{
              background: role === 'admin' ? 'var(--status-success-bg)' : 'var(--status-info-bg)',
              color: role === 'admin' ? 'var(--status-success)' : 'var(--status-info)',
              fontWeight: 700,
            }}
          >
            <ShieldCheck size={16} />
            <span>{roleLabel}</span>
            <ArrowLeftRight size={14} />
          </button>
        </div>
      </div>

      <div className="lom-topbar-group">
        {isOffline ? (
          <span className="lom-capsule sq-16" style={{ background: 'var(--status-danger-bg)', color: 'var(--status-danger)' }}>
            <span className="lom-capsule-btn" style={{ color: 'inherit', cursor: 'default' }}>
              <WifiOff size={16} />
              <span>{t('offlineBanner')}</span>
            </span>
          </span>
        ) : null}

        <div className="lom-capsule sq-16">
          {/* Mandatory English / اردو toggle on every screen */}
          <button type="button" onClick={toggleLang} data-testid="topbar-lang-toggle" className="lom-capsule-btn">
            <Globe size={16} />
            <span>{t('langToggleLabel')}</span>
          </button>
          <button
            type="button"
            onClick={() => window.location.reload()}
            aria-label="Refresh"
            title="Refresh / Check for updates"
            className="lom-capsule-btn"
            style={{ padding: '0 10px' }}
          >
            <RefreshCw size={15} />
          </button>
          <button type="button" onClick={onOpenAlerts} aria-label={t('alertsTitle')} className="lom-capsule-btn" style={{ padding: '0 12px' }}>
            <Bell size={17} />
            {alertCount > 0 ? (
              <span className="sq-4 ltr-numerals" style={{ background: 'var(--accent-orange)', color: 'var(--text-on-dark)', fontSize: '10.5px', fontWeight: 700, padding: '1px 5px' }}>
                {alertCount}
              </span>
            ) : null}
          </button>
        </div>

        <div className="lom-capsule sq-16" style={{ background: 'var(--ink)', borderColor: 'transparent' }}>
          <button type="button" onClick={onNewSale} className="lom-capsule-btn" style={{ color: 'var(--on-ink)' }}>
            <Plus size={16} />
            <span>{t('openSaleAction')}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
