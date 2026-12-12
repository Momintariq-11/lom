/**
 * Preview mode only (no database): the Admin's ticks on the Users & access screen are kept on this
 * device so they apply to the preview Admin / Staff sign-ins. With the D1 backend on, the server's
 * stored permissions are used instead.
 */
export interface PermissionFlags {
  is_active: boolean;
  can_see_cost_profit: boolean;
  can_give_discounts: boolean;
  can_see_ledgers: boolean;
  can_give_wholesale: boolean;
}

const KEY = 'lom_preview_permissions';

export function loadPreviewPermissions(userId: string): Partial<PermissionFlags> {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, Partial<PermissionFlags>>;
    return all && typeof all === 'object' && all[userId] && typeof all[userId] === 'object' ? all[userId] : {};
  } catch {
    return {};
  }
}

export function savePreviewPermissions(userId: string, flags: PermissionFlags): void {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, PermissionFlags>;
    localStorage.setItem(KEY, JSON.stringify({ ...(all && typeof all === 'object' ? all : {}), [userId]: flags }));
  } catch {
    // Storage unavailable: the change still shows on screen for this session
  }
}
