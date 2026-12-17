import { LayoutGroup, useReducedMotion } from 'framer-motion';
import { Suspense, lazy, useCallback, useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { ForcePasswordModal } from './components/auth/ForcePasswordModal';
import { AppShell } from './components/layout/AppShell';
import type { SignedInUser } from './components/layout/Sidebar';
import { PageSkeletonFor } from './components/ui/Skeletons';
import { canAccessPage, type PageId } from './config/navigation';
import { useI18n, type LangCode } from './i18n';
import { ApiError, apiRequest, type ProfileRecord } from './lib/serverConnection';
import { FactoryStoreProvider, useFactoryStore } from './lib/factoryStore';
import { LoginPage } from './pages/LoginPage';

// Each page module is its own chunk; all are prefetched right after mount so navigation never waits.
const PAGE_LOADERS = {
  dashboard: () => import('./pages/DashboardPage'),
  production: () => import('./pages/ProductionPages'),
  commercial: () => import('./pages/CommercialPages'),
  accounts: () => import('./pages/AccountsReportsPages'),
  users: () => import('./pages/UsersAccessPage'),
};

function lazyPage<M extends Record<K, ComponentType<any>>, K extends keyof M & string>(load: () => Promise<M>, name: K) {
  return lazy(() => load().then((m) => ({ default: m[name] })));
}

const DashboardPage = lazyPage(PAGE_LOADERS.dashboard, 'DashboardPage');
const ProductionBoardPage = lazyPage(PAGE_LOADERS.production, 'ProductionBoardPage');
const KnittingPage = lazyPage(PAGE_LOADERS.production, 'KnittingPage');
const DyeingPage = lazyPage(PAGE_LOADERS.production, 'DyeingPage');
const PressingPage = lazyPage(PAGE_LOADERS.production, 'PressingPage');
const CuttingStitchingPage = lazyPage(PAGE_LOADERS.production, 'CuttingStitchingPage');
const PackagingPage = lazyPage(PAGE_LOADERS.production, 'PackagingPage');
const StockPage = lazyPage(PAGE_LOADERS.production, 'StockPage');
const PurchasesPage = lazyPage(PAGE_LOADERS.commercial, 'PurchasesPage');
const SalesPage = lazyPage(PAGE_LOADERS.commercial, 'SalesPage');
const PartiesPage = lazyPage(PAGE_LOADERS.commercial, 'PartiesPage');
const LedgersPage = lazyPage(PAGE_LOADERS.accounts, 'LedgersPage');
const ExpensesPage = lazyPage(PAGE_LOADERS.accounts, 'ExpensesPage');
const CostingPage = lazyPage(PAGE_LOADERS.accounts, 'CostingPage');
const ReportsPage = lazyPage(PAGE_LOADERS.accounts, 'ReportsPage');
const SettingsPage = lazyPage(PAGE_LOADERS.accounts, 'SettingsPage');
const UsersAccessPage = lazyPage(PAGE_LOADERS.users, 'UsersAccessPage');

/** Signed-in person as stored in the database. */
function signedInUser(prof: ProfileRecord): SignedInUser {
  const isAdmin = prof.role === 'admin';
  return {
    id: prof.id,
    full_name: prof.full_name,
    email: prof.email,
    role: prof.role,
    preferred_lang: prof.preferred_language,
    flags: {
      can_see_cost_profit: isAdmin || prof.can_see_cost_profit,
      can_give_discount: isAdmin || prof.can_give_discounts,
      can_see_ledgers: isAdmin || prof.can_see_ledgers,
      can_give_wholesale: isAdmin || prof.can_give_wholesale,
      pages: (prof.permissions ?? []).filter((p) => p.can_view).map((p) => p.page_key),
    },
  };
}

/** Holds the page back until the shared data has arrived, so nobody works on an empty screen. */
function WhenLoaded({ page, children }: { page: PageId; children: ReactNode }) {
  const { ready, loadError } = useFactoryStore();
  if (ready) return children;
  return loadError ? (
    <div role="alert" className="sq-12 lom-banner lom-banner-err">{loadError}</div>
  ) : (
    <PageSkeletonFor page={page} delayMs={250} />
  );
}

type FlightPhase = 'login' | 'fading' | 'flying' | 'ready';

const DEMO_PROFILE: ProfileRecord = {
  id: 'demo',
  email: 'demo@lom.local',
  full_name: 'Demo Owner',
  role: 'admin',
  preferred_language: 'en',
  is_active: true,
  must_change_password: false,
  can_see_cost_profit: true,
  can_give_discounts: true,
  can_see_ledgers: true,
  can_give_wholesale: true,
};

export function App() {
  const { setLang, lang, t } = useI18n();
  const reduced = useReducedMotion();

  const [currentUser, setCurrentUser] = useState<SignedInUser | null>(null);
  const [checkingSession, setCheckingSession] = useState<boolean>(true);
  const [mustChangePassword, setMustChangePassword] = useState<boolean>(false);
  const [flightPhase, setFlightPhase] = useState<FlightPhase>('login');
  const [heroFlightActive, setHeroFlightActive] = useState<boolean>(false);
  const [activePage, setActivePage] = useState<PageId>('dashboard');
  const [demo, setDemo] = useState(false);
  const demoRef = useRef(false);
  demoRef.current = demo;

  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    for (const load of Object.values(PAGE_LOADERS)) void load();
  }, []);

  // Restore the session on open, then notice if the Admin changes or removes this person's access
  useEffect(() => {
    let mounted = true;
    const syncProfile = async (first: boolean) => {
      if (!first && (document.hidden || demoRef.current)) return;
      try {
        const { user: prof } = await apiRequest<{ user: ProfileRecord }>('/api/auth/me');
        if (!mounted) return;
        setCurrentUser(signedInUser(prof));
        setMustChangePassword(prof.must_change_password);
        if (first) {
          setLang(prof.preferred_language);
          setFlightPhase('ready');
        }
      } catch (err) {
        if (mounted && err instanceof ApiError && err.status === 401) {
          setCurrentUser(null);
          setFlightPhase('login');
        }
      } finally {
        if (mounted && first) setCheckingSession(false);
      }
    };

    void syncProfile(true);
    const timer = window.setInterval(() => void syncProfile(false), 60_000);
    return () => {
      mounted = false;
      window.clearInterval(timer);
    };
  }, [setLang]);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  const finishFlight = useCallback(() => {
    clearTimers();
    setFlightPhase('ready');
    setHeroFlightActive(false);
  }, [clearTimers]);

  // Allow skipping the login-to-dashboard transition on click or key press
  useEffect(() => {
    if (flightPhase !== 'fading' && flightPhase !== 'flying') return;
    const skip = () => finishFlight();
    window.addEventListener('keydown', skip, { once: true });
    window.addEventListener('pointerdown', skip, { once: true });
    return () => {
      window.removeEventListener('keydown', skip);
      window.removeEventListener('pointerdown', skip);
    };
  }, [flightPhase, finishFlight]);

  const handleLoginSuccess = useCallback(
    (profile: ProfileRecord) => {
      clearTimers();
      setCurrentUser(signedInUser(profile));
      setMustChangePassword(profile.must_change_password);
      setLang(profile.preferred_language);

      if (reduced) {
        setActivePage('dashboard');
        setHeroFlightActive(false);
        setFlightPhase('ready');
        return;
      }

      // Stage 1: Fade out form, centered stacked LOM logo grows slightly (280ms)
      setFlightPhase('fading');

      // Stage 2: App shell expands via soft circular clip behind while shared LOM logo flies to sidebar (~950ms)
      // Total login -> settled transition <= 1.25s (under 1.6s budget)
      timersRef.current.push(
        window.setTimeout(() => {
          setHeroFlightActive(true);
          setActivePage('dashboard');
          setFlightPhase('flying');
        }, 280),
      );

      timersRef.current.push(
        window.setTimeout(() => {
          setFlightPhase('ready');
          setHeroFlightActive(false);
        }, 1250),
      );
    },
    [clearTimers, reduced, setLang],
  );

  const handleTryDemo = useCallback(() => {
    setDemo(true);
    handleLoginSuccess({ ...DEMO_PROFILE, preferred_language: lang });
  }, [handleLoginSuccess, lang]);

  const handleSignOut = useCallback(() => {
    clearTimers();
    if (demoRef.current) setDemo(false);
    else void apiRequest('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
    setCurrentUser(null);
    setMustChangePassword(false);
    setHeroFlightActive(false);
    setFlightPhase('login');
  }, [clearTimers]);

  const handleSelectPage = useCallback(
    (nextPage: PageId) => {
      if (!currentUser || !canAccessPage(nextPage, currentUser.role, currentUser.flags)) return;
      if (nextPage === activePage) return;

      setActivePage(nextPage);
    },
    [currentUser, activePage],
  );

  const handlePersistLanguage = useCallback((nextLang: LangCode) => {
    if (demoRef.current) return;
    void apiRequest('/api/auth/language', {
      method: 'POST',
      body: JSON.stringify({ lang: nextLang }),
    }).catch(() => undefined);
  }, []);

  const resolvedPage: PageId =
    currentUser && canAccessPage(activePage, currentUser.role, currentUser.flags)
      ? activePage
      : 'dashboard';

  const renderPage = () => {
    if (!currentUser) return null;
    switch (resolvedPage) {
      case 'dashboard':
        return <DashboardPage user={currentUser} onNavigate={handleSelectPage} />;
      case 'production_board':
        return <ProductionBoardPage user={currentUser} />;
      case 'knitting':
        return <KnittingPage user={currentUser} />;
      case 'dyeing':
        return <DyeingPage user={currentUser} />;
      case 'pressing':
        return <PressingPage user={currentUser} />;
      case 'cutting':
        return <CuttingStitchingPage user={currentUser} />;
      case 'packaging':
        return <PackagingPage user={currentUser} />;
      case 'stock':
        return <StockPage user={currentUser} />;
      case 'purchases':
        return <PurchasesPage user={currentUser} />;
      case 'sales':
        return <SalesPage user={currentUser} />;
      case 'parties':
        return <PartiesPage />;
      case 'ledgers':
        return <LedgersPage user={currentUser} />;
      case 'expenses':
        return <ExpensesPage user={currentUser} />;
      case 'costing':
        return <CostingPage />;
      case 'reports':
        return <ReportsPage />;
      case 'users':
        // Staff accounts live only on the server, which the demo never touches
        return demo ? <div role="status" className="sq-12 lom-banner lom-banner-ok">{t('demoNoStaff')}</div> : <UsersAccessPage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <DashboardPage user={currentUser} onNavigate={handleSelectPage} />;
    }
  };

  if (checkingSession) return null;

  return (
    <FactoryStoreProvider userId={mustChangePassword ? null : (currentUser?.id ?? null)} demo={demo}>
      <LayoutGroup>
        {!currentUser || flightPhase === 'login' || flightPhase === 'fading' ? (
          <LoginPage
            isFlying={flightPhase === 'fading'}
            onSkipFlight={finishFlight}
            onLoginSuccess={handleLoginSuccess}
            onTryDemo={handleTryDemo}
          />
        ) : (
          <AppShell
            activePage={resolvedPage}
            onSelectPage={handleSelectPage}
            user={currentUser}
            onSignOut={handleSignOut}
            onPersistLanguage={handlePersistLanguage}
            heroFlightActive={heroFlightActive}
          >
            {demo ? (
              <div role="status" className="sq-12 lom-banner lom-banner-ok" style={{ marginBottom: '8px' }}>
                {t('demoNotice')}
              </div>
            ) : null}
            <WhenLoaded page={resolvedPage}>
              <Suspense fallback={<PageSkeletonFor page={resolvedPage} delayMs={250} />}>{renderPage()}</Suspense>
            </WhenLoaded>
            <ForcePasswordModal
              open={mustChangePassword}
              email={currentUser.email}
              onSuccess={() => setMustChangePassword(false)}
            />
          </AppShell>
        )}
      </LayoutGroup>
    </FactoryStoreProvider>
  );
}
