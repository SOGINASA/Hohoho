import { create } from 'zustand';

export type Locale = 'ru' | 'kk';
export const LOCALE_STORAGE_KEY = 'hohoho.locale';

function readLocale(): Locale {
  try {
    return localStorage.getItem(LOCALE_STORAGE_KEY) === 'kk' ? 'kk' : 'ru';
  } catch {
    return 'ru';
  }
}

function applyLocale(locale: Locale) {
  if (typeof document !== 'undefined') document.documentElement.lang = locale;
}

interface LocaleState {
  locale: Locale;
  setLocale: (locale: Locale) => void;
}

export const useLocaleStore = create<LocaleState>((set) => ({
  locale: readLocale(),
  setLocale: (locale) => {
    if (locale !== 'ru' && locale !== 'kk') return;
    set({ locale });
    applyLocale(locale);
    try {
      localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    } catch {
      // Переключение работает и при недоступном хранилище.
    }
  },
}));

applyLocale(useLocaleStore.getState().locale);

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key !== LOCALE_STORAGE_KEY && event.key !== null) return;
    const locale = event.newValue === 'kk' ? 'kk' : 'ru';
    useLocaleStore.setState({ locale });
    applyLocale(locale);
  });
}

export const getLocale = () => useLocaleStore.getState().locale;
export const getIntlLocale = () => (getLocale() === 'kk' ? 'kk-KZ' : 'ru-RU');
