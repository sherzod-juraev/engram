/** What the user chose. `system` follows the setting of the operating system. */
export type ThemeChoice = 'system' | 'light' | 'dark';

const THEME_KEY = 'engram.theme';

export const DARK_QUERY = '(prefers-color-scheme: dark)';

/** Return the saved choice, or `system` when nothing usable is saved. */
export function readThemeChoice(): ThemeChoice {
  try {
    const value = localStorage.getItem(THEME_KEY);
    return value === 'light' || value === 'dark' ? value : 'system';
  } catch {
    return 'system';
  }
}

/** Keep the choice in localStorage, so that it survives a reload of the page. */
export function saveThemeChoice(choice: ThemeChoice): void {
  try {
    localStorage.setItem(THEME_KEY, choice);
  } catch {
    // The storage is not available; the choice lasts until the page is reloaded.
  }
}

/** Set the attribute from which Bootstrap takes its colors. */
export function applyTheme(choice: ThemeChoice): void {
  const isDark =
    choice === 'dark' || (choice === 'system' && window.matchMedia(DARK_QUERY).matches);
  document.documentElement.setAttribute('data-bs-theme', isDark ? 'dark' : 'light');
}
