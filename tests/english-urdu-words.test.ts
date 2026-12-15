import { describe, expect, it } from 'vitest';
import { en } from '../src/i18n/en';
import { interpolate, isolateForRtl } from '../src/i18n';
import { ur } from '../src/i18n/ur';

describe('LOM English & Urdu translation parity', () => {
  const enKeys = Object.keys(en).sort();
  const urKeys = Object.keys(ur).sort();

  it('has 100% identical key sets in English and Urdu files', () => {
    const missingInUr = enKeys.filter((k) => !(k in ur));
    const extraInUr = urKeys.filter((k) => !(k in en));
    expect(missingInUr).toEqual([]);
    expect(extraInUr).toEqual([]);
  });

  it('has non-empty translations for every key in both languages', () => {
    for (const key of enKeys) {
      const enVal = en[key as keyof typeof en];
      const urVal = ur[key as keyof typeof ur];
      expect(enVal.trim().length, `Empty English value for ${key}`).toBeGreaterThan(0);
      expect(urVal.trim().length, `Empty Urdu value for ${key}`).toBeGreaterThan(0);
    }
  });

  it('keeps the brand name LOM in English letters across all Urdu strings', () => {
    for (const key of urKeys) {
      const val = ur[key as keyof typeof ur];
      expect(val, `Urdu brand transliteration detected in ${key}`).not.toContain('لوم');
    }
    expect(ur.loginTitle).toContain('LOM');
  });

  it('uses the same {placeholders} in English and Urdu for every key', () => {
    const vars = (v: string) => (v.match(/\{\w+\}/g) ?? []).sort();
    for (const key of enKeys) {
      expect(vars(ur[key as keyof typeof ur]), `Placeholder mismatch in ${key}`).toEqual(vars(en[key as keyof typeof en]));
    }
  });

  it('interpolates placeholders and keeps unknown ones visible', () => {
    expect(interpolate('Invoice {serial} saved ({total}).', { serial: 'SAL-0001', total: 'Rs 500' })).toBe('Invoice SAL-0001 saved (Rs 500).');
    expect(interpolate('{n} suits', { n: 0 })).toBe('0 suits');
    expect(interpolate('Pending {qty}', {})).toBe('Pending {qty}');
    expect(interpolate('No vars')).toBe('No vars');
  });

  it('isolates inserted values for Urdu so LTR numbers keep their brackets in place', () => {
    expect(interpolate(ur.msgInvoiceSaved, isolateForRtl({ serial: 'SAL-1', total: 'Rs 500' }))).toContain('(\u2068Rs 500\u2069)');
    expect(isolateForRtl(undefined)).toBeUndefined();
  });
});
