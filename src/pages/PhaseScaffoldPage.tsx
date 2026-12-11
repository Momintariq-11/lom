import { ArrowLeft, ArrowRight, Layers } from 'lucide-react';
import { NAV_ITEMS, type PageId } from '../config/navigation';
import { useI18n } from '../i18n';
import { SquircleButton } from '../components/ui/SquircleButton';

interface PhaseScaffoldPageProps {
  pageId: PageId;
  onBackToDashboard: () => void;
}

export function PhaseScaffoldPage({ pageId, onBackToDashboard }: PhaseScaffoldPageProps) {
  const { t, lang } = useI18n();
  const cfg = NAV_ITEMS.find((i) => i.id === pageId);
  const BackIcon = lang === 'ur' ? ArrowRight : ArrowLeft;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div
        className="solid-card sq-24"
        style={{
          padding: '20px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <span
            className="sq-12"
            style={{
              width: '40px',
              height: '40px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'var(--bg-subtle)',
              color: 'var(--brand-green)',
            }}
          >
            <Layers size={18} />
          </span>
          <div>
            <h1 className="font-display" style={{ margin: 0, fontSize: '20px' }}>
              {cfg ? t(cfg.labelKey) : pageId}
            </h1>
            <div style={{ fontSize: '12.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
              {t('phaseTargetBadge')} <span className="ltr-numerals">{cfg?.phase ?? 2}</span>
            </div>
          </div>
        </div>

        <SquircleButton variant="glass" radius={12} onClick={onBackToDashboard}>
          <BackIcon size={14} />
          <span>{t('navDashboard')}</span>
        </SquircleButton>
      </div>

      <div className="solid-card sq-24" style={{ padding: '20px', fontSize: '13.5px', color: 'var(--text-body)' }}>
        {t('phasePlaceholderBody')}
      </div>
    </div>
  );
}
