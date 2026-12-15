import type { TranslationKey } from '../i18n/en';

export type PageId =
  | 'dashboard'
  | 'production_board'
  | 'knitting'
  | 'dyeing'
  | 'pressing'
  | 'cutting'
  | 'packaging'
  | 'stock'
  | 'purchases'
  | 'sales'
  | 'parties'
  | 'ledgers'
  | 'expenses'
  | 'costing'
  | 'reports'
  | 'users'
  | 'settings'
  | 'login';

export type NavGroupId = 'overview' | 'production' | 'commercial' | 'accounts' | 'system';

export interface NavItemConfig {
  id: PageId;
  group: NavGroupId;
  labelKey: TranslationKey;
  phase: 1 | 2 | 3 | 4 | 5;
  badgeCount?: number;
}

/** Sidebar sections in display order; Home has no heading. */
export const NAV_SECTIONS: { id: NavGroupId; labelKey: TranslationKey | null }[] = [
  { id: 'overview', labelKey: null },
  { id: 'commercial', labelKey: 'navGroupCommercial' },
  { id: 'production', labelKey: 'navGroupProduction' },
  { id: 'accounts', labelKey: 'navGroupAccounts' },
  { id: 'system', labelKey: 'navGroupSystem' },
];

export const NAV_ITEMS: NavItemConfig[] = [
  // 1. Overview (single top-level item)
  { id: 'dashboard', group: 'overview', labelKey: 'navDashboard', phase: 1 },

  // 2. Production
  { id: 'production_board', group: 'production', labelKey: 'navProductionBoard', phase: 3 },
  { id: 'knitting', group: 'production', labelKey: 'navKnitting', phase: 3 },
  { id: 'dyeing', group: 'production', labelKey: 'navDyeing', phase: 3, badgeCount: 2 },
  { id: 'pressing', group: 'production', labelKey: 'navPressing', phase: 3 },
  { id: 'cutting', group: 'production', labelKey: 'navCutting', phase: 3 },
  { id: 'packaging', group: 'production', labelKey: 'navPackaging', phase: 3 },
  { id: 'stock', group: 'production', labelKey: 'navStock', phase: 3 },

  // 3. Commercial
  { id: 'purchases', group: 'commercial', labelKey: 'navPurchases', phase: 3 },
  { id: 'sales', group: 'commercial', labelKey: 'navSales', phase: 4 },
  { id: 'parties', group: 'commercial', labelKey: 'navParties', phase: 4 },

  // 4. Accounts
  { id: 'ledgers', group: 'accounts', labelKey: 'navLedgers', phase: 4 },
  { id: 'expenses', group: 'accounts', labelKey: 'navExpenses', phase: 4 },
  { id: 'costing', group: 'accounts', labelKey: 'navCosting', phase: 5 },
  { id: 'reports', group: 'accounts', labelKey: 'navReports', phase: 5 },

  // Bottom Admin Only
  { id: 'users', group: 'system', labelKey: 'navUsers', phase: 2 },
  { id: 'settings', group: 'system', labelKey: 'navSettings', phase: 5 },
];

export function canAccessPage(
  pageId: PageId,
  role: 'admin' | 'employee',
  flags: { can_see_cost_profit: boolean; can_see_ledgers: boolean; pages?: PageId[] },
): boolean {
  if (pageId === 'login') return false;
  if ((pageId === 'users' || pageId === 'settings') && role !== 'admin') return false;
  if (pageId === 'costing' && role !== 'admin' && !flags.can_see_cost_profit) return false;
  if (pageId === 'ledgers' && role !== 'admin' && !flags.can_see_ledgers) return false;
  if (role === 'employee') {
    return (flags.pages ?? ['dashboard', 'production_board', 'stock', 'sales', 'parties']).includes(pageId);
  }
  return true;
}
