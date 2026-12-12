import { motion, useReducedMotion } from 'framer-motion';
import { PAGE_ICON } from '../../config/navIcons';
import { NAV_ITEMS, type PageId } from '../../config/navigation';
import type { TranslationKey } from '../../i18n/en';
import { useI18n } from '../../i18n';
import { SPRING_FAST } from '../../lib/motion';
import { GlassSurface } from '../ui/GlassSurface';

const NAV_LABEL = Object.fromEntries(NAV_ITEMS.map((n) => [n.id, n.labelKey])) as Record<PageId, TranslationKey>;

interface MobileBarProps {
  activePage: PageId;
  onSelectPage: (page: PageId) => void;
  canSeeLedgers: boolean;
}

export function MobileBar({ activePage, onSelectPage, canSeeLedgers }: MobileBarProps) {
  const { t } = useI18n();
  const reduced = useReducedMotion();

  // Four most-used jobs, all reachable by staff too; everything else lives under Menu
  const tabs: PageId[] = ['dashboard', 'sales', 'production_board', canSeeLedgers ? 'ledgers' : 'stock'];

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
          padding: '2px',
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: '2px',
        }}
      >
        {tabs.map((id) => {
          const isActive = activePage === id;
          const Icon = PAGE_ICON[id];
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectPage(id)}
              aria-current={isActive ? 'page' : undefined}
              style={{
                position: 'relative',
                borderRadius: 'calc(var(--radius-24) - 2px)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '4px',
                minHeight: '56px',
                padding: '8px 4px',
                border: 'none',
                background: 'transparent',
                color: isActive ? 'var(--text-strong)' : 'var(--text-body)',
                fontFamily: 'inherit',
                fontSize: '11.5px',
                fontWeight: isActive ? 700 : 500,
                cursor: 'pointer',
              }}
            >
              {isActive ? (
                <motion.span
                  layoutId="lom-mobile-tab-pill"
                  transition={reduced ? { duration: 0 } : SPRING_FAST}
                  style={{ position: 'absolute', inset: 0, borderRadius: 'inherit', background: 'var(--bg-card)', boxShadow: 'var(--shadow-xs)' }}
                />
              ) : null}
              <Icon size={22} strokeWidth={isActive ? 2.2 : 1.9} color={isActive ? 'var(--brand-green)' : 'currentColor'} style={{ position: 'relative' }} aria-hidden="true" />
              <span style={{ position: 'relative', whiteSpace: 'nowrap' }}>{t(NAV_LABEL[id])}</span>
            </button>
          );
        })}
      </GlassSurface>
    </nav>
  );
}
