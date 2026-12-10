const THEME_KEY = 'reserva_theme';

export function getStoredTheme() {
  try {
    return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function applyTheme(theme) {
  const resolved = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', resolved);
  try {
    localStorage.setItem(THEME_KEY, resolved);
  } catch {
    // Storage may be unavailable (private mode); theme still applies for the session.
  }
}

export function initTheme() {
  applyTheme(getStoredTheme());
}
