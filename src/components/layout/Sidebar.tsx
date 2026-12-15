import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Bell, ChevronRight, Plus, Search, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { PAGE_ICON } from '../../config/navIcons';
import { canAccessPage, NAV_ITEMS, NAV_SECTIONS, type PageId } from '../../config/navigation';
import { useI18n } from '../../i18n';
import { useFactoryStore } from '../../lib/factoryStore';
import { FADE_QUICK, SPRING_ACCORDION, SPRING_FAST, SPRING_LOGO_FLIGHT } from '../../lib/motion';
import { LomLogo } from '../brand/LomLogo';
import { SolviqxCredit } from '../brand/SolviqxCredit';
import { GlassSurface } from '../ui/GlassSurface';
import { SquircleButton } from '../ui/SquircleButton';

export interface SignedInUser {
  id: string;
  full_name: string;
  email: string;
  role: 'admin' | 'employee';
  preferred_lang: 'en' | 'ur';
  flags: {
    can_see_cost_profit: boolean;
    can_give_discount: boolean;
    can_see_ledgers: boolean;
    can_give_wholesale: boolean;
    /** Screens the Admin ticked for this person. */
    pages?: PageId[];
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
  user: SignedInUser;
  heroFlightActive: boolean;
}

/** Icon sits in a small rounded tile (like phone app icons); the active page's tile turns brand green. */
function PageIconTile({ id, isActive }: { id: PageId; isActive: boolean }) {
  const Icon = PAGE_ICON[id];
  return (
    <span
      style={{
        width: '40px',
        height: '40px',
        borderRadius: 'calc(var(--radius-12) - 2px)',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        background: isActive ? 'var(--brand-green)' : 'var(--bg-card)',
        color: isActive ? 'var(--text-on-dark)' : 'var(--text-strong)',
        border: isActive ? '1px solid transparent' : '1px solid var(--border-default)',
        transition: 'background-color 200ms ease, color 200ms ease',
      }}
    >
      <Icon size={20} strokeWidth={isActive ? 2.2 : 1.9} aria-hidden="true" />
    </span>
  );
}

interface NavRowProps {
  id: PageId;
  label: string;
  isActive: boolean;
  badge?: number;
  reduced: boolean | null;
  onSelect: () => void;
}

function NavRow({ id, label, isActive, badge, reduced, onSelect }: NavRowProps) {
  const [hovered, setHovered] = useState(false);

  return (
    <motion.button
      type="button"
      onClick={onSelect}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      whileTap={reduced ? undefined : { scale: 0.98 }}
      transition={SPRING_FAST}
      aria-current={isActive ? 'page' : undefined}
      data-testid={`nav-${id}`}
      className="sq-12"
      style={{
        position: 'relative',
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '8px',
        minHeight: '44px',
        // 2px inset on the tile side: the tile's corners run parallel to the row's (12 -> 10)
        padding: '2px',
        paddingInlineEnd: '12px',
        background: 'transparent',
        border: 'none',
        cursor: 'pointer',
        fontFamily: 'inherit',
        fontSize: '14px',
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
          animate={reduced ? undefined : { scale: hovered && !isActive ? 1.1 : 1 }}
          transition={SPRING_FAST}
          style={{ display: 'inline-flex', flexShrink: 0 }}
        >
          <PageIconTile id={id} isActive={isActive} />
        </motion.span>
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {label}
        </span>
      </span>

      {badge && badge > 0 ? (
        <span
          className="sq-4 ltr-numerals"
          title={`${badge} pending`}
          style={{
            fontSize: '11px',
            fontWeight: 700,
            padding: '2px 7px',
            background: 'var(--status-warn-bg)',
            color: 'var(--status-warn)',
            whiteSpace: 'nowrap',
            flexShrink: 0,
          }}
        >
          {badge} {id === 'dyeing' ? 'pending' : ''}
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
  const { state } = useFactoryStore();
  const pendingDyeingCount = state.challans.filter(
    (c) => c.stage === 'dyeing' && (c.status === 'open' || c.status === 'partial'),
  ).length;
  const reduced = useReducedMotion();

  // Dropdown groups: the group holding the open page unfolds by itself; others open on tap
  const activeGroup = NAV_ITEMS.find((item) => item.id === activePage)?.group;
  const [openGroups, setOpenGroups] = useState<Set<string>>(() => new Set(activeGroup ? [activeGroup] : []));
  useEffect(() => {
    if (activeGroup) setOpenGroups((prev) => (prev.has(activeGroup) ? prev : new Set(prev).add(activeGroup)));
  }, [activeGroup]);
  const toggleGroup = (id: string) =>
    setOpenGroups((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const initials = user.full_name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  const isMacDesktop =
    typeof window !== 'undefined' &&
    (window as { lomDesktop?: { platform?: string } }).lomDesktop?.platform === 'darwin';

  return (
    <aside
      className="no-print desktop-sidebar-shell"
      style={{
        width: 'var(--sidebar-width)',
        flexShrink: 0,
        height: '100vh',
        position: 'sticky',
        top: 0,
        padding: isMacDesktop ? '38px 12px 12px 12px' : '12px',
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
              <span className="lom-brand-plate">
                <LomLogo variant="sidebar" height={24} />
              </span>
            </motion.div>

            <span
              className="sq-8"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                fontSize: '11px',
                fontWeight: 700,
                padding: '4px 8px',
                background: 'var(--glass-fill)',
                boxShadow: 'var(--glass-inner-edge), var(--shadow-xs)',
                border: '1px solid var(--border-default)',
                color: user.role === 'admin' ? 'var(--status-success)' : 'var(--status-info)',
              }}
            >
              <ShieldCheck size={13} aria-hidden="true" />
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
            className="lom-nav-scroll"
            dir={lang === 'ur' ? 'ltr' : 'rtl'}
          >
            <div dir={lang === 'ur' ? 'rtl' : 'ltr'} style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
            {NAV_SECTIONS.map((section) => {
              const items = NAV_ITEMS.filter(
                (item) => item.group === section.id && canAccessPage(item.id, user.role, user.flags),
              );
              if (items.length === 0) return null;
              if (!section.labelKey) {
                return items.map((item) => (
                  <NavRow
                    key={item.id}
                    id={item.id}
                    label={t(item.labelKey)}
                    isActive={activePage === item.id}
                    badge={item.badgeCount}
                    reduced={reduced}
                    onSelect={() => onSelectPage(item.id)}
                  />
                ));
              }
              const isOpen = openGroups.has(section.id);
              return (
                <div key={section.id} style={{ display: 'flex', flexDirection: 'column', gap: '2px', marginTop: '4px' }}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => toggleGroup(section.id)}
                    data-testid={`nav-group-${section.id}`}
                    className="lom-nav-group sq-12"
                  >
                    <span>{t(section.labelKey)}</span>
                    {/* Points right (left in Urdu) when closed, turns down when open */}
                    <motion.span
                      animate={{ rotate: isOpen ? 90 : lang === 'ur' ? 180 : 0 }}
                      transition={reduced ? FADE_QUICK : SPRING_FAST}
                      style={{ display: 'inline-flex' }}
                    >
                      <ChevronRight size={18} aria-hidden="true" />
                    </motion.span>
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen ? (
                      <motion.div
                        key="items"
                        initial={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
                        animate={reduced ? { opacity: 1 } : { height: 'auto', opacity: 1 }}
                        exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
                        transition={reduced ? FADE_QUICK : SPRING_ACCORDION}
                        style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column', gap: '2px' }}
                      >
                        {items.map((item) => (
                          <NavRow
                            key={item.id}
                            id={item.id}
                            label={t(item.labelKey)}
                            isActive={activePage === item.id}
                            badge={item.id === 'dyeing' ? pendingDyeingCount : item.badgeCount}
                            reduced={reduced}
                            onSelect={() => onSelectPage(item.id)}
                          />
                        ))}
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                </div>
              );
            })}
            </div>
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
            <Plus size={16} />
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
                padding: '2px',
                paddingInlineEnd: '8px',
                background: 'var(--glass-fill)',
                boxShadow: 'var(--glass-inner-edge), var(--shadow-xs)',
                border: '1px solid var(--border-default)',
                cursor: 'pointer',
                textAlign: 'start',
                fontFamily: 'inherit',
              }}
            >
              <span
                style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: 'calc(var(--radius-12) - 2px)',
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
                width: '44px',
                height: '44px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: 'var(--glass-fill)',
                boxShadow: 'var(--glass-inner-edge), var(--shadow-xs)',
                border: '1px solid var(--border-default)',
                color: 'var(--text-strong)',
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              <Bell size={18} />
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
            <span className="lom-brand-plate">
              <SolviqxCredit align="center" />
            </span>
          </div>
        </div>
      </GlassSurface>
    </aside>
  );
}
