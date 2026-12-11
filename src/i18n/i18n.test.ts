import { describe, expect, it } from 'vitest';
import { en } from './en';
import { ur } from './ur';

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
});
