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
  can_give_wholesale: boolean;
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

/** A failed request. `status` is 0 when the server could not be reached at all. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body) headers.set('Content-Type', 'application/json');

  const res = await fetch(path, {
    ...init,
    headers,
  }).catch(() => {
    throw new ApiError('Cannot reach the server. Check the internet and try again.', 0);
  });

  const payload = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new ApiError(payload.error || `Request failed (${res.status})`, res.status);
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
