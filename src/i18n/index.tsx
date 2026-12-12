import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { en, type TranslationKey } from './en';
import { ur } from './ur';

export type LangCode = 'en' | 'ur';

interface I18nContextValue {
  lang: LangCode;
  dir: 'ltr' | 'rtl';
  setLang: (next: LangCode) => void;
  toggleLang: () => void;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
}

/**
 * Wraps each inserted value in Unicode first-strong isolates (FSI…PDI) so an LTR value such as
 * "Rs 2,519,350" or "SAL-0003" inside Urdu text cannot pull brackets and punctuation to the wrong side.
 */
export function isolateForRtl(vars?: Record<string, string | number>): Record<string, string> | undefined {
  if (!vars) return undefined;
  return Object.fromEntries(Object.entries(vars).map(([k, v]) => [k, `\u2068${v}\u2069`]));
}

/** Fills `{name}` placeholders; unknown names are left as-is so a missing var is visible, not blank. */
export function interpolate(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<LangCode>('en');
  const dir: 'ltr' | 'rtl' = lang === 'ur' ? 'rtl' : 'ltr';

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
  }, [lang, dir]);

  const setLang = useCallback((next: LangCode) => {
    setLangState(next);
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => (prev === 'en' ? 'ur' : 'en'));
  }, []);

  const t = useCallback(
    (key: TranslationKey, vars?: Record<string, string | number>): string =>
      lang === 'ur' ? interpolate(ur[key], isolateForRtl(vars)) : interpolate(en[key], vars),
    [lang],
  );

  return (
    <I18nContext.Provider value={{ lang, dir, setLang, toggleLang, t }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}
