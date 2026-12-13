import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Globe, LogOut, ShieldCheck, X } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { NAV_ITEMS, canAccessPage, type PageId } from '../../config/navigation';
import { useI18n, type LangCode } from '../../i18n';
import { FADE_QUICK, SPRING_FAST } from '../../lib/motion';
import { GlassSurface } from '../ui/GlassSurface';
import { SquircleButton } from '../ui/SquircleButton';
import { CommandModal } from './CommandModal';
import { MobileBar } from './MobileBar';
import { Sidebar, type PreviewUser } from './Sidebar';
import { TopBar } from './TopBar';

interface AppShellProps {
  activePage: PageId;
  onSelectPage: (page: PageId) => void;
  user: PreviewUser;
  onSwitchPreviewRole: (role: 'admin' | 'employee') => void;
  onSignOut: () => void;
  onPersistLanguage: (lang: LangCode) => void;
  heroFlightActive: boolean;
  children: ReactNode;
}

export function AppShell({
  activePage,
  onSelectPage,
  user,
  onSwitchPreviewRole,
  onSignOut,
  onPersistLanguage,
  heroFlightActive,
  children,
}: AppShellProps) {
  const { t, lang, setLang } = useI18n();
  const reduced = useReducedMotion();
  const [searchOpen, setSearchOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey && e.code === 'Space') || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) {
        e.preventDefault();
        setSearchOpen(true);
      } else if (e.key === 'F2') {
        e.preventDefault();
        if (canAccessPage('sales', user.role, user.flags)) {
          onSelectPage('sales');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onSelectPage, user.flags, user.role]);

  // Pull down at the very top of the page to reload/check for latest live web build
  useEffect(() => {
    let pullStartY: number | null = null;
    const onTouchStart = (e: TouchEvent) => {
      if (window.scrollY <= 0) pullStartY = e.touches[0]?.clientY ?? null;
    };
    const onTouchEnd = (e: TouchEvent) => {
      if (pullStartY === null) return;
      const endY = e.changedTouches[0]?.clientY ?? pullStartY;
      if (window.scrollY <= 0 && endY - pullStartY > 90) {
        window.location.reload();
      }
      pullStartY = null;
    };
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, []);

  return (
    <motion.div
      initial={
        heroFlightActive && !reduced
          ? { clipPath: 'circle(0% at 50% 42%)', opacity: 0.92 }
          : false
      }
      animate={{ clipPath: 'circle(160% at 50% 42%)', opacity: 1 }}
      transition={reduced ? FADE_QUICK : { duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
      style={{
        display: 'flex',
        minHeight: '100vh',
        width: '100%',
      }}
    >
      <Sidebar
        activePage={activePage}
        onSelectPage={onSelectPage}
        onOpenSearch={() => setSearchOpen(true)}
        onQuickAdd={() => onSelectPage('purchases')}
        onOpenAccount={() => setAccountOpen(true)}
        onOpenAlerts={() => setAlertsOpen((v) => !v)}
        alertCount={3}
        user={user}
        heroFlightActive={heroFlightActive}
      />

      <main
        className="app-main-scroll"
        style={{
          flex: 1,
          minWidth: 0,
          padding: '12px 20px 32px 20px',
          maxWidth: '1440px',
        }}
      >
        <TopBar
          companyName="LOM"
          companyCity={t('appTagline')}
          role={user.role}
          roleLabel={user.role === 'admin' ? t('roleAdmin') : t('roleEmployee')}
          isOffline={isOffline}
          alertCount={3}
          onTogglePreviewRole={() => onSwitchPreviewRole(user.role === 'admin' ? 'employee' : 'admin')}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenAlerts={() => setAlertsOpen((v) => !v)}
          onNewSale={() => onSelectPage('sales')}
        />

        {/* Repeat fault popover */}
        <AnimatePresence>
          {alertsOpen ? (
            <motion.div
              initial={reduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={FADE_QUICK}
              style={{ marginBottom: '12px' }}
            >
              <GlassSurface radius={16} style={{ padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
                  <span className="sq-4" style={{ width: '8px', height: '8px', background: 'var(--accent-orange)' }} />
                  <strong>{t('repeatFaultAlertBadge')}:</strong>
                  <span>Bismillah Dyeing — LOT-040 shade variation (repeat #2)</span>
                </div>
                <button
                  type="button"
                  onClick={() => setAlertsOpen(false)}
                  aria-label="Close alert"
                  className="sq-8"
                  style={{
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border-default)',
                    width: '28px',
                    height: '28px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                >
                  <X size={13} />
                </button>
              </GlassSurface>
            </motion.div>
          ) : null}
        </AnimatePresence>

        {/* Page content crossfade; a skeleton only appears (via Suspense) when a page is actually slow to load */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activePage}
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={FADE_QUICK}
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>

      <MobileBar
        activePage={activePage}
        onSelectPage={onSelectPage}
        canSeeLedgers={user.role === 'admin' || user.flags.can_see_ledgers}
      />

      <CommandModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSelectPage={onSelectPage}
        user={user}
      />

      {/* Mobile Full Menu Drawer */}
      <AnimatePresence>
        {mobileMenuOpen ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileMenuOpen(false)}
            style={{
              position: 'fixed',
              inset: 0,
              background: 'var(--modal-dim)',
              zIndex: 65,
              padding: '16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <GlassSurface radius={32} style={{ width: '100%', maxWidth: '420px', maxHeight: '80vh', overflowY: 'auto', padding: '16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <strong className="font-display">{t('menuBtn')}</strong>
                <SquircleButton variant="glass" size="sm" radius={12} onClick={() => setMobileMenuOpen(false)}>
                  <X size={14} />
                </SquircleButton>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                {NAV_ITEMS.filter((i) => canAccessPage(i.id, user.role, user.flags)).map((item) => (
                  <SquircleButton
                    key={item.id}
                    variant={activePage === item.id ? 'green' : 'glass'}
                    radius={12}
                    onClick={() => {
                      onSelectPage(item.id);
                      setMobileMenuOpen(false);
                    }}
                    style={{ justifyContent: 'flex-start' }}
                  >
                    {t(item.labelKey)}
                  </SquircleButton>
                ))}
              </div>
            </GlassSurface>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* My Account Settings Modal (Account language persisted per user + Role preview) */}
      <AnimatePresence>
        {accountOpen ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={FADE_QUICK}
            onClick={() => setAccountOpen(false)}
            style={{
              position: 'fixed',
              inset: 0,
              background: 'var(--modal-dim)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '16px',
              zIndex: 70,
            }}
          >
            <motion.div
              initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.97 }}
              transition={SPRING_FAST}
              onClick={(e) => e.stopPropagation()}
              style={{ width: '100%', maxWidth: '420px' }}
            >
              {/* Outer 32px, padding 16px -> inner 16px concentric */}
              <GlassSurface radius={32} style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 4px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <ShieldCheck size={17} color="var(--brand-green)" />
                    <strong className="font-display" style={{ fontSize: '15px' }}>{t('myAccountBtn')}</strong>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAccountOpen(false)}
                    aria-label="Close account modal"
                    className="sq-8"
                    style={{
                      width: '28px',
                      height: '28px',
                      background: 'var(--bg-card)',
                      border: '1px solid var(--border-default)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                    }}
                  >
                    <X size={14} />
                  </button>
                </div>

                <div className="solid-card sq-16" style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div>
                    <div style={{ fontSize: '15px', fontWeight: 700 }}>{user.full_name}</div>
                    <div dir="ltr" style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
                      {user.email}
                    </div>
                  </div>

                  {/* Account language choice saved to account, not device */}
                  <div style={{ borderTop: '1px solid var(--border-default)', paddingTop: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12.5px', fontWeight: 700 }}>
                      <Globe size={14} />
                      <span>{t('accountLanguageLabel')}</span>
                    </div>
                    <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>{t('accountLanguageHint')}</div>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <SquircleButton
                        variant={lang === 'en' ? 'green' : 'glass'}
                        size="sm"
                        radius={8}
                        onClick={() => {
                          setLang('en');
                          onPersistLanguage('en');
                        }}
                        style={{ flex: 1 }}
                      >
                        English
                      </SquircleButton>
                      <SquircleButton
                        variant={lang === 'ur' ? 'green' : 'glass'}
                        size="sm"
                        radius={8}
                        onClick={() => {
                          setLang('ur');
                          onPersistLanguage('ur');
                        }}
                        style={{ flex: 1 }}
                      >
                        اردو (RTL)
                      </SquircleButton>
                    </div>
                  </div>

                  {/* Phase 1 role preview switcher */}
                  <div style={{ borderTop: '1px solid var(--border-default)', paddingTop: '12px', display: 'flex', gap: '8px' }}>
                    <SquircleButton
                      variant={user.role === 'admin' ? 'primary' : 'glass'}
                      size="sm"
                      radius={8}
                      onClick={() => {
                        onSwitchPreviewRole('admin');
                        setAccountOpen(false);
                      }}
                      style={{ flex: 1 }}
                    >
                      {t('switchPreviewAdmin')}
                    </SquircleButton>
                    <SquircleButton
                      variant={user.role === 'employee' ? 'primary' : 'glass'}
                      size="sm"
                      radius={8}
                      onClick={() => {
                        onSwitchPreviewRole('employee');
                        setAccountOpen(false);
                      }}
                      style={{ flex: 1 }}
                    >
                      {t('switchPreviewStaff')}
                    </SquircleButton>
                  </div>

                  <SquircleButton
                    variant="glass"
                    radius={8}
                    onClick={() => {
                      setAccountOpen(false);
                      onSignOut();
                    }}
                    style={{ width: '100%' }}
                  >
                    <LogOut size={14} />
                    <span>{t('signOutBtn')}</span>
                  </SquircleButton>
                </div>
              </GlassSurface>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </motion.div>
  );
}
