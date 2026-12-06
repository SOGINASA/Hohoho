import { create } from 'zustand';

/** Тема — настройка устройства: system следует за ОС, light и night закрепляют выбор */
export type ThemeMode = 'system' | 'light' | 'night';
export type ResolvedTheme = 'light' | 'night';
export const THEME_STORAGE_KEY = 'hohoho.theme';

/** Цвет системной панели браузера; совпадает с --surface в tokens.css */
const BAR_COLOR: Record<ResolvedTheme, string> = { light: '#F2EBDF', night: '#0F231A' };

const darkQuery = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-color-scheme: dark)')
    : null;

export const systemTheme = (): ResolvedTheme => (darkQuery()?.matches ? 'night' : 'light');

function readMode(): ThemeMode {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    return stored === 'light' || stored === 'night' ? stored : 'system';
  } catch {
    return 'system';
  }
}

export const resolveTheme = (mode: ThemeMode): ResolvedTheme => (mode === 'system' ? systemTheme() : mode);

function applyTheme(mode: ThemeMode) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (mode === 'system') delete root.dataset.theme;
  else root.dataset.theme = mode;
  // Панель браузера: обе мета-метки в цвет выбранной темы, иначе каждая — для своей схемы ОС
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => {
    const own: ResolvedTheme = meta.media.includes('dark') ? 'night' : 'light';
    meta.content = BAR_COLOR[mode === 'system' ? own : mode];
  });
}

interface ThemeState {
  mode: ThemeMode;
  /** Фактическая тема с учётом системной настройки */
  resolved: ResolvedTheme;
  setMode: (mode: ThemeMode) => void;
}

export const useThemeStore = create<ThemeState>((set) => ({
  mode: readMode(),
  resolved: resolveTheme(readMode()),
  setMode: (mode) => {
    if (mode !== 'system' && mode !== 'light' && mode !== 'night') return;
    set({ mode, resolved: resolveTheme(mode) });
    applyTheme(mode);
    try {
      if (mode === 'system') localStorage.removeItem(THEME_STORAGE_KEY);
      else localStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch {
      // Тема переключится и без хранилища, просто не запомнится.
    }
  },
}));

export const getThemeMode = () => useThemeStore.getState().mode;

applyTheme(useThemeStore.getState().mode);

if (typeof window !== 'undefined') {
  darkQuery()?.addEventListener('change', () => {
    const { mode } = useThemeStore.getState();
    useThemeStore.setState({ resolved: resolveTheme(mode) });
  });
  window.addEventListener('storage', (event) => {
    if (event.key !== THEME_STORAGE_KEY && event.key !== null) return;
    const mode: ThemeMode =
      event.newValue === 'light' || event.newValue === 'night' ? event.newValue : 'system';
    useThemeStore.setState({ mode, resolved: resolveTheme(mode) });
    applyTheme(mode);
  });
}
