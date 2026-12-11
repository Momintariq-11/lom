import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from '../../worker/crypto';
import { canAccessWithPermissions, isApiConfigured } from './api';

describe('Phase 2 Cloudflare D1 permissions & PBKDF2 auth', () => {
  it('hashes and verifies passwords with PBKDF2-SHA256', async () => {
    const hash = await hashPassword('LomAdmin!2026');
    expect(hash.startsWith('pbkdf2$100000$')).toBe(true);
    expect(await verifyPassword('LomAdmin!2026', hash)).toBe(true);
    expect(await verifyPassword('WrongPass', hash)).toBe(false);
  });

  it('blocks employee from admin, costing, and ledger pages when flags are false', () => {
    const flags = { can_see_cost_profit: false, can_see_ledgers: false };
    expect(canAccessWithPermissions('users', 'employee', flags)).toBe(false);
    expect(canAccessWithPermissions('settings', 'employee', flags)).toBe(false);
    expect(canAccessWithPermissions('costing', 'employee', flags)).toBe(false);
    expect(canAccessWithPermissions('ledgers', 'employee', flags)).toBe(false);
    expect(canAccessWithPermissions('sales', 'employee', flags)).toBe(true);
  });

  it('respects explicit per-page permission matrix for employees', () => {
    const flags = { can_see_cost_profit: false, can_see_ledgers: false };
    const perms = [
      { page_key: 'dashboard' as const, can_view: true, can_add: false, can_edit: false, can_cancel: false },
      { page_key: 'sales' as const, can_view: true, can_add: true, can_edit: false, can_cancel: false },
      { page_key: 'purchases' as const, can_view: false, can_add: false, can_edit: false, can_cancel: false },
    ];
    expect(canAccessWithPermissions('dashboard', 'employee', flags, perms)).toBe(true);
    expect(canAccessWithPermissions('sales', 'employee', flags, perms)).toBe(true);
    expect(canAccessWithPermissions('purchases', 'employee', flags, perms)).toBe(false);
  });

  it('allows admin to access all operational and system pages', () => {
    const flags = { can_see_cost_profit: false, can_see_ledgers: false };
    expect(canAccessWithPermissions('users', 'admin', flags)).toBe(true);
    expect(canAccessWithPermissions('settings', 'admin', flags)).toBe(true);
    expect(canAccessWithPermissions('costing', 'admin', flags)).toBe(true);
    expect(canAccessWithPermissions('ledgers', 'admin', flags)).toBe(true);
  });

  it('reports unconfigured API cleanly when VITE_API_BASE_URL is absent', () => {
    expect(isApiConfigured()).toBe(false);
  });
});
