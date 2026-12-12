import { LayoutGroup, useReducedMotion } from 'framer-motion';
import { Suspense, lazy, useCallback, useEffect, useRef, useState, type ComponentType } from 'react';
import { ForcePasswordModal } from './components/auth/ForcePasswordModal';
import { AppShell } from './components/layout/AppShell';
import type { PreviewUser } from './components/layout/Sidebar';
import { PageSkeletonFor } from './components/ui/Skeletons';
import { canAccessPage, type PageId } from './config/navigation';
import { useI18n, type LangCode } from './i18n';
import { apiRequest, isApiConfigured, setStoredSessionToken, type ProfileRecord } from './lib/api';
import { FactoryStoreProvider } from './lib/factoryStore';
import { loadPreviewPermissions } from './lib/previewPermissions';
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

const PREVIEW_USERS: Record<'admin' | 'employee', PreviewUser> = {
  admin: {
    id: 'usr-admin-1',
    full_name: 'Hamza Noor',
    email: 'hamza.noor@lomtextile.pk',
    role: 'admin',
    preferred_lang: 'en',
    flags: {
      can_see_cost_profit: true,
      can_give_discount: true,
      can_see_ledgers: true,
      can_give_wholesale: true,
    },
  },
  employee: {
    id: 'usr-emp-1',
    full_name: 'Bilal Tariq',
    email: 'bilal.cashier@lomtextile.pk',
    role: 'employee',
    preferred_lang: 'ur',
    flags: {
      can_see_cost_profit: false,
      can_give_discount: false,
      can_see_ledgers: false,
      can_give_wholesale: false,
    },
  },
};

/** Preview user with the Admin's saved ticks from Users & access applied (admins always keep full rights). */
function previewUser(role: 'admin' | 'employee'): PreviewUser {
  const base = PREVIEW_USERS[role];
  if (role === 'admin') return base;
  const saved = loadPreviewPermissions(base.id);
  return {
    ...base,
    flags: {
      can_see_cost_profit: saved.can_see_cost_profit ?? base.flags.can_see_cost_profit,
      can_give_discount: saved.can_give_discounts ?? base.flags.can_give_discount,
      can_see_ledgers: saved.can_see_ledgers ?? base.flags.can_see_ledgers,
      can_give_wholesale: saved.can_give_wholesale ?? base.flags.can_give_wholesale,
    },
  };
}

const SESSION_ROLE_KEY = 'lom_phase1_preview_role';
const ACCOUNT_LANG_KEY = 'lom_phase1_account_lang_';

type FlightPhase = 'login' | 'fading' | 'flying' | 'ready';

export function App() {
  const { setLang } = useI18n();
  const reduced = useReducedMotion();

  const initialRole = (() => {
    if (typeof sessionStorage === 'undefined') return 'admin' as const;
    const saved = sessionStorage.getItem(SESSION_ROLE_KEY);
    return saved === 'admin' || saved === 'employee' ? saved : ('admin' as const);
  })();

  const [role, setRole] = useState<'admin' | 'employee' | null>(initialRole);
  const [liveUser, setLiveUser] = useState<PreviewUser | null>(null);
  const [mustChangePassword, setMustChangePassword] = useState<boolean>(false);
  const [flightPhase, setFlightPhase] = useState<FlightPhase>(initialRole ? 'ready' : 'login');
  const [heroFlightActive, setHeroFlightActive] = useState<boolean>(false);
  const [activePage, setActivePage] = useState<PageId>('dashboard');

  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    for (const load of Object.values(PAGE_LOADERS)) void load();
  }, []);

  // Load live Cloudflare D1 session + profile when VITE_API_BASE_URL is configured
  useEffect(() => {
    if (!isApiConfigured()) return;

    let mounted = true;
    const syncProfile = async () => {
      try {
        const { user: prof } = await apiRequest<{ user: ProfileRecord }>('/api/auth/me');
        if (!mounted) return;
        const mapped: PreviewUser = {
          id: prof.id,
          full_name: prof.full_name,
          email: prof.email,
          role: prof.role,
          preferred_lang: prof.preferred_language,
          flags: {
            can_see_cost_profit: prof.role === 'admin' || prof.can_see_cost_profit,
            can_give_discount: prof.role === 'admin' || prof.can_give_discounts,
            can_see_ledgers: prof.role === 'admin' || prof.can_see_ledgers,
            can_give_wholesale: prof.role === 'admin' || Boolean(prof.can_give_wholesale),
          },
        };
        setLiveUser(mapped);
        setRole(prof.role);
        setMustChangePassword(Boolean(prof.must_change_password));
        setLang(prof.preferred_language);
        setFlightPhase((cur) => (cur === 'login' ? 'ready' : cur));
      } catch {
        // No active session
      }
    };

    void syncProfile();
    const timer = window.setInterval(() => void syncProfile(), 8000);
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

  // Load saved per-user language preference & show initial skeleton >= 600ms on refresh too
  useEffect(() => {
    if (!role) return;
    const baseUser = PREVIEW_USERS[role];
    const savedLang =
      typeof localStorage !== 'undefined'
        ? (localStorage.getItem(`${ACCOUNT_LANG_KEY}${baseUser.id}`) as LangCode | null)
        : null;
    setLang(savedLang === 'en' || savedLang === 'ur' ? savedLang : baseUser.preferred_lang);
  }, [role, setLang]);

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
    (nextRole: 'admin' | 'employee') => {
      clearTimers();
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(SESSION_ROLE_KEY, nextRole);
      }

      if (reduced) {
        setRole(nextRole);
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
          setRole(nextRole);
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
    [clearTimers, reduced],
  );

  const handleSignOut = useCallback(() => {
    clearTimers();
    if (isApiConfigured()) {
      void apiRequest('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
      setStoredSessionToken(null);
    }
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(SESSION_ROLE_KEY);
    }
    setLiveUser(null);
    setRole(null);
    setMustChangePassword(false);
    setHeroFlightActive(false);
    setFlightPhase('login');
  }, [clearTimers]);

  const handleSelectPage = useCallback(
    (nextPage: PageId) => {
      if (!role) return;
      const user = previewUser(role);
      if (!canAccessPage(nextPage, user.role, user.flags)) return;
      if (nextPage === activePage) return;

      setActivePage(nextPage);
    },
    [role, activePage],
  );

  const handlePersistLanguage = useCallback(
    (nextLang: LangCode) => {
      if (isApiConfigured() && liveUser) {
        void apiRequest('/api/auth/language', {
          method: 'POST',
          body: JSON.stringify({ lang: nextLang }),
        }).catch(() => undefined);
        return;
      }
      if (!role || typeof localStorage === 'undefined') return;
      const userId = PREVIEW_USERS[role].id;
      localStorage.setItem(`${ACCOUNT_LANG_KEY}${userId}`, nextLang);
    },
    [role, liveUser],
  );

  const handleSwitchPreviewRole = useCallback((nextRole: 'admin' | 'employee') => {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(SESSION_ROLE_KEY, nextRole);
    }
    setRole(nextRole);
    setActivePage('dashboard');
  }, []);

  const currentUser = liveUser ?? (role ? previewUser(role) : null);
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
        return <UsersAccessPage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <DashboardPage user={currentUser} onNavigate={handleSelectPage} />;
    }
  };

  return (
    <FactoryStoreProvider>
      <LayoutGroup>
        {!currentUser || flightPhase === 'login' || flightPhase === 'fading' ? (
          <LoginPage
            isFlying={flightPhase === 'fading'}
            onSkipFlight={finishFlight}
            onLoginSuccess={handleLoginSuccess}
          />
        ) : (
          <AppShell
            activePage={resolvedPage}
            onSelectPage={handleSelectPage}
            user={currentUser}
            onSwitchPreviewRole={handleSwitchPreviewRole}
            onSignOut={handleSignOut}
            onPersistLanguage={handlePersistLanguage}
            heroFlightActive={heroFlightActive}
          >
            <Suspense fallback={<PageSkeletonFor page={resolvedPage} delayMs={250} />}>{renderPage()}</Suspense>
            <ForcePasswordModal
              open={mustChangePassword}
              required
              onSuccess={() => setMustChangePassword(false)}
            />
          </AppShell>
        )}
      </LayoutGroup>
    </FactoryStoreProvider>
  );
}
