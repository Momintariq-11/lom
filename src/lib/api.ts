import type { PageId } from '../config/navigation';
import type { LangCode } from '../i18n';

export interface PagePermissionRow {
  page_key: PageId;
  can_view: boolean;
  can_add: boolean;
  can_edit: boolean;
  can_cancel: boolean;
}

export interface ProfileRecord {
  id: string;
  email: string;
  full_name: string;
  role: 'admin' | 'employee';
  preferred_language: LangCode;
  is_active: boolean;
  must_change_password: boolean;
  can_see_cost_profit: boolean;
  can_give_discounts: boolean;
  can_see_ledgers: boolean;
  /** Not yet stored by the Worker/D1 (needs a column); treated as false for staff until then. */
  can_give_wholesale?: boolean;
  permissions?: PagePermissionRow[];
}

export interface AuditLogRecord {
  id: number;
  actor_id: string | null;
  actor_name: string;
  action: string;
  table_name: string;
  record_id: string;
  serial_no: string;
  reason: string;
  before_data?: Record<string, unknown> | null;
  after_data?: Record<string, unknown> | null;
  created_at: string;
}

const TOKEN_STORAGE_KEY = 'lom_cf_session_token';
const apiBase = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? '';

export function isApiConfigured(): boolean {
  return Boolean(apiBase && !apiBase.includes('YOUR_SUBDOMAIN'));
}

export function getStoredSessionToken(): string | null {
  if (typeof localStorage === 'undefined') return null;
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredSessionToken(token: string | null): void {
  if (typeof localStorage === 'undefined') return;
  if (token) localStorage.setItem(TOKEN_STORAGE_KEY, token);
  else localStorage.removeItem(TOKEN_STORAGE_KEY);
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredSessionToken();
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`${apiBase}${path}`, {
    ...init,
    headers,
    credentials: 'include',
  });

  const payload = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(payload.error || `Request failed (${res.status})`);
  }
  return payload;
}

export const ALL_PERMISSION_PAGES: PageId[] = [
  'dashboard',
  'production_board',
  'knitting',
  'dyeing',
  'pressing',
  'cutting',
  'packaging',
  'stock',
  'purchases',
  'sales',
  'parties',
  'ledgers',
  'expenses',
  'costing',
  'reports',
];

export function canAccessWithPermissions(
  pageId: PageId,
  role: 'admin' | 'employee',
  flags: { can_see_cost_profit: boolean; can_see_ledgers: boolean },
  pagePerms?: PagePermissionRow[],
): boolean {
  if (pageId === 'login') return false;
  if (role === 'admin') return true;
  if (pageId === 'users' || pageId === 'settings') return false;
  if (pageId === 'costing' && !flags.can_see_cost_profit) return false;
  if (pageId === 'ledgers' && !flags.can_see_ledgers) return false;

  if (pagePerms && pagePerms.length > 0) {
    const match = pagePerms.find((p) => p.page_key === pageId);
    return Boolean(match?.can_view);
  }

  return ['dashboard', 'production_board', 'stock', 'sales', 'parties'].includes(pageId);
}
