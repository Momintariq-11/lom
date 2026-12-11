import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  BarChart3,
  Bell,
  BookOpen,
  Boxes,
  Calculator,
  ChevronRight,
  Droplets,
  Flame,
  KanbanSquare,
  Layers,
  LayoutDashboard,
  Package,
  Plus,
  Receipt,
  Scissors,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Users,
  Wallet,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  canAccessPage,
  NAV_ITEMS,
  SIDEBAR_ACCORDION_GROUPS,
  type PageId,
} from '../../config/navigation';
import { useI18n } from '../../i18n';
import { dirSign, FADE_QUICK, SPRING_ACCORDION, SPRING_FAST, SPRING_LOGO_FLIGHT } from '../../lib/motion';
import { LomLogo } from '../brand/LomLogo';
import { SolviqxCredit } from '../brand/SolviqxCredit';
import { GlassSurface } from '../ui/GlassSurface';
import { SquircleButton } from '../ui/SquircleButton';

export interface PreviewUser {
  id: string;
  full_name: string;
  email: string;
  role: 'admin' | 'employee';
  preferred_lang: 'en' | 'ur';
  flags: {
    can_see_cost_profit: boolean;
    can_give_discount: boolean;
    can_see_ledgers: boolean;
  };
}

interface SidebarProps {
  activePage: PageId;
  onSelectPage: (page: PageId) => void;
  onOpenSearch: () => void;
  onQuickAdd: () => void;
  onOpenAccount: () => void;
  onOpenAlerts: () => void;
  alertCount: number;
  user: PreviewUser;
  heroFlightActive: boolean;
}

function getPageIcon(id: PageId, isActive: boolean) {
  const color = isActive ? 'var(--accent-orange)' : 'currentColor';
  const props = { size: 16, strokeWidth: isActive ? 2.2 : 1.85, color };

  switch (id) {
    case 'dashboard':
      return <LayoutDashboard {...props} />;
    case 'production_board':
      return <KanbanSquare {...props} />;
    case 'knitting':
      return <Layers {...props} />;
    case 'dyeing':
      return <Droplets {...props} />;
    case 'pressing':
      return <Flame {...props} />;
    case 'cutting':
      return <Scissors {...props} />;
    case 'packaging':
      return <Package {...props} />;
    case 'stock':
      return <Boxes {...props} />;
    case 'purchases':
      return <ShoppingBag {...props} />;
    case 'sales':
      return <Receipt {...props} />;
    case 'parties':
      return <Users {...props} />;
    case 'ledgers':
      return <BookOpen {...props} />;
    case 'expenses':
      return <Wallet {...props} />;
    case 'costing':
      return <Calculator {...props} />;
    case 'reports':
      return <BarChart3 {...props} />;
    case 'users':
      return <ShieldCheck {...props} />;
    case 'settings':
      return <Settings {...props} />;
    default:
      return <LayoutDashboard {...props} />;
  }
}

interface NavRowProps {
  id: PageId;
  label: string;
  isActive: boolean;
  badge?: number;
  directionSign: 1 | -1;
  reduced: boolean | null;
  onSelect: () => void;
}

function NavRow({ id, label, isActive, badge, directionSign, reduced, onSelect }: NavRowProps) {
  const [hovered, setHovered] = useState(false);

  return (
    <motion.button
      type="button"
      onClick={onSelect}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      whileTap={reduced ? undefined : { scale: 0.98 }}
      animate={
        reduced
          ? undefined
          : {
              x: hovered ? 2 * directionSign : 0,
            }
      }
      transition={SPRING_FAST}
      data-testid={`nav-${id}`}
      className="sq-12"
      style={{
        position: 'relative',
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '8px',
        padding: '8px 12px',
        background: 'transparent',
        border: 'none',
        cursor: 'pointer',
        fontFamily: 'var(--font-body)',
        fontSize: '13.5px',
        fontWeight: isActive ? 700 : 500,
        color: isActive ? 'var(--text-strong)' : 'var(--text-body)',
        textAlign: 'start',
        zIndex: 1,
      }}
    >
      {isActive ? (
        <motion.div
          layoutId="lom-nav-active-pill"
          transition={reduced ? FADE_QUICK : SPRING_FAST}
          className="sq-12"
          style={{
            position: 'absolute',
            inset: 0,
            background: 'var(--bg-card)',
            boxShadow: 'var(--shadow-xs)',
            border: '1px solid var(--border-default)',
            zIndex: -1,
          }}
        />
      ) : null}

      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
        <motion.span
          animate={reduced ? undefined : { x: hovered ? 2 * directionSign : 0 }}
          transition={SPRING_FAST}
          style={{ display: 'inline-flex', flexShrink: 0 }}
        >
          {getPageIcon(id, isActive)}
        </motion.span>
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {label}
        </span>
      </span>

      {badge && badge > 0 ? (
        <span
          className="sq-4 ltr-numerals"
          style={{
            fontSize: '11px',
            fontWeight: 700,
            padding: '1px 6px',
            background: 'var(--status-warn-bg)',
            color: 'var(--status-warn)',
          }}
        >
          {badge}
        </span>
      ) : null}
    </motion.button>
  );
}

export function Sidebar({
  activePage,
  onSelectPage,
  onOpenSearch,
  onQuickAdd,
  onOpenAccount,
  onOpenAlerts,
  alertCount,
  user,
  heroFlightActive,
}: SidebarProps) {
  const { t, lang } = useI18n();
  const reduced = useReducedMotion();
  const dSign = dirSign(lang);

  // Determine which accordion owns the current active page
  const activeConfig = NAV_ITEMS.find((item) => item.id === activePage);
  const activeAccordion =
    activeConfig &&
    (activeConfig.group === 'production' ||
      activeConfig.group === 'commercial' ||
      activeConfig.group === 'accounts')
      ? activeConfig.group
      : null;

  const [openGroup, setOpenGroup] = useState<'production' | 'commercial' | 'accounts' | null>(
    activeAccordion ?? 'production',
  );

  // Opening/switching a sub-page automatically opens its owning section
  useEffect(() => {
    if (activeAccordion) {
      setOpenGroup(activeAccordion);
    }
  }, [activeAccordion]);

  const adminItems = NAV_ITEMS.filter(
    (item) =>
      item.group === 'system' &&
      canAccessPage(item.id, user.role, user.flags),
  );

  const initials = user.full_name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  return (
    <aside
      className="no-print desktop-sidebar-shell"
      style={{
        width: 'var(--sidebar-width)',
        flexShrink: 0,
        height: '100vh',
        position: 'sticky',
        top: 0,
        padding: '12px',
      }}
    >
      {/* Floating Translucent Liquid Glass Sidebar (radius 24px, inner padding 12px -> concentric children radius 12px) */}
      <GlassSurface
        radius={24}
        style={{
          height: '100%',
          padding: '12px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: '12px',
          overflow: 'hidden',
        }}
      >
        {/* Top Block: LOM Shared-Element Brand + Search */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', minHeight: 0, flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '4px 4px 0 4px' }}>
            <motion.div
              layoutId="lom-hero-flight"
              initial={
                heroFlightActive && !reduced
                  ? { rotate: -360, scale: 1.15 }
                  : false
              }
              animate={{ rotate: 0, scale: 1 }}
              transition={reduced ? FADE_QUICK : SPRING_LOGO_FLIGHT}
              style={{ display: 'inline-flex', alignItems: 'center', transformOrigin: 'center' }}
            >
              <LomLogo variant="sidebar" height={24} />
            </motion.div>

            <span
              className="sq-8"
              style={{
                fontSize: '10.5px',
                fontWeight: 700,
                padding: '2px 8px',
                background: 'var(--bg-subtle)',
                color: 'var(--text-body)',
              }}
            >
              {user.role === 'admin' ? t('roleAdmin') : t('roleEmployee')}
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenSearch}
            className="sq-12"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
              width: '100%',
              padding: '8px 12px',
              background: 'var(--bg-subtle)',
              border: '1px solid var(--border-default)',
              color: 'var(--text-muted)',
              fontSize: '12px',
              fontFamily: 'var(--font-body)',
              cursor: 'pointer',
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', overflow: 'hidden' }}>
              <Search size={14} style={{ flexShrink: 0 }} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {t('searchPlaceholder')}
              </span>
            </span>
            <kbd
              className="sq-4 ltr-numerals"
              style={{
                fontSize: '10px',
                padding: '2px 4px',
                background: 'var(--bg-card)',
                border: '1px solid var(--border-default)',
                color: 'var(--text-muted)',
                flexShrink: 0,
              }}
            >
              {t('shortcutSpace')}
            </kbd>
          </button>

          {/* Navigation Scroll Region */}
          <nav
            aria-label="Primary navigation"
            style={{
              flex: 1,
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: '4px',
              paddingInlineEnd: '2px',
            }}
          >
            {/* 1. Overview — single top-level item, no accordion arrow */}
            <NavRow
              id="dashboard"
              label={t('navDashboard')}
              isActive={activePage === 'dashboard'}
              directionSign={dSign}
              reduced={reduced}
              onSelect={() => onSelectPage('dashboard')}
            />

            {/* 2–4. Expandable Accordion Sections: Production, Commercial, Accounts */}
            {SIDEBAR_ACCORDION_GROUPS.map((group) => {
              const groupItems = NAV_ITEMS.filter(
                (item) =>
                  item.group === group.id &&
                  canAccessPage(item.id, user.role, user.flags),
              );
              if (groupItems.length === 0) return null;

              const isOpen = openGroup === group.id;
              const closedRotate = lang === 'ur' ? 180 : 0;
              const openRotate = 90;

              return (
                <div key={group.id} style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '4px' }}>
                  <motion.button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenGroup(isOpen ? null : group.id)}
                    whileTap={reduced ? undefined : { scale: 0.98 }}
                    data-testid={`nav-group-${group.id}`}
                    className="sq-12"
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 12px',
                      background: isOpen ? 'rgba(236, 234, 228, 0.7)' : 'transparent',
                      border: 'none',
                      cursor: 'pointer',
                      fontFamily: 'var(--font-body)',
                      fontSize: '11.5px',
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: '0.05em',
                      color: isOpen ? 'var(--text-strong)' : 'var(--text-muted)',
                    }}
                  >
                    <span>{t(group.labelKey)}</span>
                    <motion.span
                      animate={{ rotate: isOpen ? openRotate : closedRotate }}
                      transition={reduced ? FADE_QUICK : SPRING_ACCORDION}
                      style={{ display: 'inline-flex', alignItems: 'center' }}
                    >
                      <ChevronRight size={14} />
                    </motion.span>
                  </motion.button>

                  <AnimatePresence initial={false}>
                    {isOpen ? (
                      <motion.div
                        key={`${group.id}-panel`}
                        initial={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
                        animate={reduced ? { opacity: 1 } : { height: 'auto', opacity: 1 }}
                        exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
                        transition={reduced ? FADE_QUICK : SPRING_ACCORDION}
                        style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column', gap: '4px' }}
                      >
                        {groupItems.map((item, idx) => (
                          <motion.div
                            key={item.id}
                            initial={
                              reduced
                                ? { opacity: 0 }
                                : { opacity: 0, x: -8 * dSign }
                            }
                            animate={{ opacity: 1, x: 0 }}
                            exit={
                              reduced
                                ? { opacity: 0 }
                                : { opacity: 0, x: -6 * dSign }
                            }
                            transition={
                              reduced
                                ? FADE_QUICK
                                : {
                                    ...SPRING_FAST,
                                    delay: idx * 0.04,
                                  }
                            }
                          >
                            <NavRow
                              id={item.id}
                              label={t(item.labelKey)}
                              isActive={activePage === item.id}
                              badge={item.badgeCount}
                              directionSign={dSign}
                              reduced={reduced}
                              onSelect={() => onSelectPage(item.id)}
                            />
                          </motion.div>
                        ))}
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                </div>
              );
            })}

            {/* Bottom Admin Only Section */}
            {adminItems.length > 0 ? (
              <div
                style={{
                  marginTop: '8px',
                  paddingTop: '8px',
                  borderTop: '1px solid var(--border-default)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '4px',
                }}
              >
                <div
                  style={{
                    padding: '4px 12px',
                    fontSize: '10.5px',
                    fontWeight: 700,
                    letterSpacing: '0.05em',
                    textTransform: 'uppercase',
                    color: 'var(--text-muted)',
                  }}
                >
                  {t('navGroupSystem')}
                </div>
                {adminItems.map((item) => (
                  <NavRow
                    key={item.id}
                    id={item.id}
                    label={t(item.labelKey)}
                    isActive={activePage === item.id}
                    directionSign={dSign}
                    reduced={reduced}
                    onSelect={() => onSelectPage(item.id)}
                  />
                ))}
              </div>
            ) : null}
          </nav>
        </div>

        {/* Bottom Block: Quick Add + User Account Pill + Alerts + Engineered by SOLVIQX */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <SquircleButton
            variant="primary"
            radius={12}
            onClick={onQuickAdd}
            style={{ width: '100%' }}
          >
            <Plus size={15} />
            <span>{t('quickAddBtn')}</span>
          </SquircleButton>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              onClick={onOpenAccount}
              data-testid="sidebar-account-btn"
              className="sq-12"
              style={{
                flex: 1,
                minWidth: 0,
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '6px 8px',
                background: 'var(--bg-subtle)',
                border: '1px solid var(--border-default)',
                cursor: 'pointer',
                textAlign: 'start',
              }}
            >
              <span
                className="sq-8"
                style={{
                  width: '28px',
                  height: '28px',
                  background: 'var(--brand-green)',
                  color: 'var(--text-on-dark)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '11px',
                  fontWeight: 700,
                  flexShrink: 0,
                }}
              >
                {initials}
              </span>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div
                  style={{
                    fontSize: '12px',
                    fontWeight: 700,
                    color: 'var(--text-strong)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {user.full_name}
                </div>
                <div
                  dir="ltr"
                  style={{
                    fontSize: '10.5px',
                    color: 'var(--text-muted)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {user.email}
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={onOpenAlerts}
              aria-label={t('alertsTitle')}
              className="sq-12"
              style={{
                position: 'relative',
                width: '36px',
                height: '36px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: 'var(--bg-subtle)',
                border: '1px solid var(--border-default)',
                color: 'var(--text-strong)',
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              <Bell size={15} />
              {alertCount > 0 ? (
                <span
                  aria-hidden="true"
                  className="sq-4"
                  style={{
                    position: 'absolute',
                    top: '6px',
                    insetInlineEnd: '6px',
                    width: '8px',
                    height: '8px',
                    background: 'var(--accent-orange)',
                  }}
                />
              ) : null}
            </button>
          </div>

          <div style={{ paddingTop: '2px', display: 'flex', justifyContent: 'center' }}>
            <SolviqxCredit align="center" />
          </div>
        </div>
      </GlassSurface>
    </aside>
  );
}
