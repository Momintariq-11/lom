import { describe, expect, it } from 'vitest';
import { hashPasswordKey, verifyPasswordKey } from '../server/passwords';
import { canAccessPage, type PageId } from '../src/config/navigation';
import { passwordKey } from '../src/lib/passwordKey';

describe('passwords', () => {
  it('accepts only the right password for that email, and stores neither it nor its key', async () => {
    const key = await passwordKey('Owner@Example.com ', 'correct horse');
    const stored = await hashPasswordKey(key);
    expect(stored).not.toContain(key);
    expect(await verifyPasswordKey(await passwordKey('owner@example.com', 'correct horse'), stored)).toBe(true);
    expect(await verifyPasswordKey(await passwordKey('owner@example.com', 'wrong horse'), stored)).toBe(false);
    expect(await verifyPasswordKey(await passwordKey('other@example.com', 'correct horse'), stored)).toBe(false);
  });
});

describe('which screens a person can open', () => {
  const flags = { can_see_cost_profit: false, can_see_ledgers: false };

  it('keeps staff out of admin, costing and ledger screens', () => {
    for (const page of ['users', 'settings', 'costing', 'ledgers'] as const) {
      expect(canAccessPage(page, 'employee', flags)).toBe(false);
    }
    expect(canAccessPage('sales', 'employee', flags)).toBe(true);
  });

  it('follows the screens the Admin ticked', () => {
    const pages: PageId[] = ['dashboard', 'purchases'];
    expect(canAccessPage('purchases', 'employee', { ...flags, pages })).toBe(true);
    expect(canAccessPage('sales', 'employee', { ...flags, pages })).toBe(false);
    expect(canAccessPage('users', 'employee', { ...flags, pages: ['users'] })).toBe(false);
  });

  it('lets the Admin open everything', () => {
    for (const page of ['users', 'settings', 'costing', 'ledgers'] as const) {
      expect(canAccessPage(page, 'admin', flags)).toBe(true);
    }
  });
});
