import { LayoutGroup, useReducedMotion } from 'framer-motion';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ForcePasswordModal } from './components/auth/ForcePasswordModal';
import { AppShell } from './components/layout/AppShell';
import type { PreviewUser } from './components/layout/Sidebar';
import { canAccessPage, type PageId } from './config/navigation';
import { useI18n, type LangCode } from './i18n';
import { apiRequest, isApiConfigured, setStoredSessionToken, type ProfileRecord } from './lib/api';
import { FactoryStoreProvider } from './lib/factoryStore';
import { CostingPage, ExpensesPage, LedgersPage, ReportsPage, SettingsPage } from './pages/AccountsReportsPages';
import { PartiesPage, PurchasesPage, SalesPage } from './pages/CommercialPages';
import { DashboardPage } from './pages/DashboardPage';
import { LoginPage } from './pages/LoginPage';
import {
  CuttingStitchingPage,
  DyeingPage,
  KnittingPage,
  PackagingPage,
  PressingPage,
  ProductionBoardPage,
  StockPage,
} from './pages/ProductionPages';
import { UsersAccessPage } from './pages/UsersAccessPage';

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
    },
  },
};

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
  const [isSkeletonLoading, setIsSkeletonLoading] = useState<boolean>(Boolean(initialRole));

  const timersRef = useRef<number[]>([]);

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

  useEffect(() => {
    if (!initialRole) return;
    const id = window.setTimeout(() => setIsSkeletonLoading(false), 620);
    return () => window.clearTimeout(id);
  }, [initialRole]);

  const finishFlight = useCallback(() => {
    clearTimers();
    setFlightPhase('ready');
    setHeroFlightActive(false);
    setIsSkeletonLoading(false);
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
        setIsSkeletonLoading(true);
        timersRef.current.push(window.setTimeout(() => setIsSkeletonLoading(false), 620));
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
          setIsSkeletonLoading(true);
        }, 280),
      );

      // Reveal loaded dashboard cards cleanly after >= 600ms skeleton window
      timersRef.current.push(
        window.setTimeout(() => {
          setIsSkeletonLoading(false);
        }, 950),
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
    setIsSkeletonLoading(false);
  }, [clearTimers]);

  const handleSelectPage = useCallback(
    (nextPage: PageId) => {
      if (!role) return;
      const user = PREVIEW_USERS[role];
      if (!canAccessPage(nextPage, user.role, user.flags)) return;
      if (nextPage === activePage) return;

      setActivePage(nextPage);
      setIsSkeletonLoading(true);
      clearTimers();
      timersRef.current.push(window.setTimeout(() => setIsSkeletonLoading(false), 610));
    },
    [role, activePage, clearTimers],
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

  const currentUser = liveUser ?? (role ? PREVIEW_USERS[role] : null);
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
            isSkeletonLoading={isSkeletonLoading}
          >
            {renderPage()}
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
