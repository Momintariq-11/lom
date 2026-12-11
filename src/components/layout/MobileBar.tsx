import { BookOpen, KanbanSquare, LayoutDashboard, Receipt, ShoppingBag } from 'lucide-react';
import { type PageId } from '../../config/navigation';
import { useI18n } from '../../i18n';
import { GlassSurface } from '../ui/GlassSurface';

interface MobileBarProps {
  activePage: PageId;
  onSelectPage: (page: PageId) => void;
  canSeeLedgers: boolean;
}

export function MobileBar({ activePage, onSelectPage, canSeeLedgers }: MobileBarProps) {
  const { t } = useI18n();

  const tabs: { id: PageId; label: string; icon: (active: boolean) => React.ReactNode }[] = [
    {
      id: 'dashboard',
      label: t('navGroupOverview'),
      icon: (a) => <LayoutDashboard size={17} color={a ? 'var(--accent-orange)' : 'currentColor'} />,
    },
    {
      id: 'production_board',
      label: t('navGroupProduction'),
      icon: (a) => <KanbanSquare size={17} color={a ? 'var(--accent-orange)' : 'currentColor'} />,
    },
    {
      id: 'sales',
      label: t('navSales'),
      icon: (a) => <Receipt size={17} color={a ? 'var(--accent-orange)' : 'currentColor'} />,
    },
    canSeeLedgers
      ? {
          id: 'ledgers',
          label: t('navGroupAccounts'),
          icon: (a) => <BookOpen size={17} color={a ? 'var(--accent-orange)' : 'currentColor'} />,
        }
      : {
          id: 'purchases',
          label: t('navGroupCommercial'),
          icon: (a) => <ShoppingBag size={17} color={a ? 'var(--accent-orange)' : 'currentColor'} />,
        },
  ];

  return (
    <nav
      className="no-print mobile-nav-shell"
      aria-label="Mobile navigation"
      style={{
        position: 'fixed',
        bottom: '12px',
        left: '12px',
        right: '12px',
        zIndex: 35,
      }}
    >
      <GlassSurface
        radius={24}
        style={{
          width: '100%',
          padding: '8px',
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: '4px',
        }}
      >
        {tabs.map((tab) => {
          const isActive = activePage === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectPage(tab.id)}
              className="sq-16"
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '4px',
                padding: '8px 4px',
                border: isActive ? '1px solid var(--border-default)' : '1px solid transparent',
                background: isActive ? 'var(--bg-card)' : 'transparent',
                color: isActive ? 'var(--text-strong)' : 'var(--text-body)',
                fontSize: '11px',
                fontWeight: isActive ? 700 : 500,
                cursor: 'pointer',
              }}
            >
              {tab.icon(isActive)}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </GlassSurface>
    </nav>
  );
}
