export type Theme = 'light' | 'dark';

const THEME_KEY = 'lom_theme';

export function getStoredTheme(): Theme {
  try {
    return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

/** Sets <html data-theme> (the dark layer in global.css keys off it) and remembers the choice on this device. */
export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Private mode / storage full: the theme still applies for this session
  }
}
