const THEME_KEY = 'reserva_theme';

const systemPrefersDark = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;

/** The user's explicit choice ('light' | 'dark'), or null when following the system. */
export function getThemePreference() {
  try {
    const value = localStorage.getItem(THEME_KEY);
    return value === 'dark' || value === 'light' ? value : null;
  } catch {
    return null;
  }
}

/** The theme currently in effect. */
export function getStoredTheme() {
  return getThemePreference() || (systemPrefersDark() ? 'dark' : 'light');
}

function setAttribute(theme) {
  document.documentElement.setAttribute('data-theme', theme === 'dark' ? 'dark' : 'light');
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#1B1B21' : '#A6192E');
}

/** Applies and remembers an explicit choice; pass null to follow the system again. */
export function applyTheme(theme) {
  try {
    if (theme === 'dark' || theme === 'light') localStorage.setItem(THEME_KEY, theme);
    else localStorage.removeItem(THEME_KEY);
  } catch {
    // Storage may be unavailable (private mode); theme still applies for the session.
  }
  setAttribute(getStoredTheme());
}

export function initTheme() {
  setAttribute(getStoredTheme());
  window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', () => {
    if (!getThemePreference()) setAttribute(getStoredTheme());
  });
}
