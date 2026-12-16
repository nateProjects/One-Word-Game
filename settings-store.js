// Shared settings storage and theme handling for launcher.html and index.html.
// Settings live in localStorage under one key; both pages read and write it here.

const SETTINGS_STORAGE_KEY = 'rsvp-settings';

// Speed constants and clampReadingSpeed() come from rsvp-core.js, loaded first.

// Raw saved settings, upgraded from older versions:
// - v2.2–2.4 stored live speed changes as speedOffset (WPM added to each
//   passage); it becomes the reading speed (300 + offset).
// - before v2.5 the theme was darkMode true/false; light stays light, and dark
//   becomes "follow the system" (the old default couldn't express that).
// - before v2.7 hard mode was a hardMode checkbox; it becomes difficulty.
function readSavedSettings() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY) || '{}') || {}; } catch {}

  if (saved.speedOffset !== undefined) {
    if (saved.speedOffset) saved.startingSpeed = PASSAGE_BASE_WPM + Number(saved.speedOffset);
    delete saved.speedOffset;
  }
  if (saved.startingSpeed !== undefined) saved.startingSpeed = clampReadingSpeed(saved.startingSpeed);

  if (saved.difficulty === undefined && saved.hardMode !== undefined) {
    saved.difficulty = saved.hardMode ? 'hard' : 'normal';
  }
  delete saved.hardMode;

  if (saved.theme === undefined && saved.darkMode !== undefined) {
    saved.theme = saved.darkMode === false ? 'light' : 'system';
  }
  delete saved.darkMode;
  return saved;
}

// Merge a partial update into what's stored (never drops other keys).
function saveSettingsPatch(patch) {
  const next = { ...readSavedSettings(), ...patch };
  for (const k of Object.keys(next)) if (typeof next[k] === 'function') delete next[k];
  try { localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next)); } catch {}
  return next;
}

// ── Theme ───────────────────────────────────────
// theme: 'system' (follow the phone/computer), 'dark' or 'light'.
// High contrast overrides all three.

const systemLightQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null;

function resolveLightMode(settings) {
  if (settings.highContrast) return false;
  const theme = settings.theme || 'system';
  if (theme === 'light') return true;
  if (theme === 'dark') return false;
  return !!(systemLightQuery && systemLightQuery.matches);
}

function applyTheme(settings) {
  document.body.classList.toggle('high-contrast', !!settings.highContrast);
  document.body.classList.toggle('light-mode', resolveLightMode(settings));
  // Browser / status bar colour follows the theme
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = getComputedStyle(document.body).getPropertyValue('--bg').trim() || '#000000';
}

// Re-apply when the system theme changes (only matters for theme: 'system').
// getSettings is called each time so the latest settings are used.
function watchSystemTheme(getSettings) {
  if (!systemLightQuery) return;
  const onChange = () => applyTheme(getSettings());
  if (systemLightQuery.addEventListener) systemLightQuery.addEventListener('change', onChange);
  else if (systemLightQuery.addListener) systemLightQuery.addListener(onChange);
}
