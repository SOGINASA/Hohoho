import { getThemeMode } from '@/shared/lib/theme';
/**
 * Telegram Mini App. SDK грузим только при запуске из Telegram (в адресе есть tgWebAppData),
 * в обычном браузере ни одного лишнего запроса.
 */
export interface TelegramBackButton {
  show: () => void;
  hide: () => void;
  onClick: (callback: () => void) => void;
  offClick: (callback: () => void) => void;
}

export interface TelegramWebApp {
  initData: string;
  initDataUnsafe: { start_param?: string; user?: { id: number; first_name?: string } };
  colorScheme: 'light' | 'dark';
  ready: () => void;
  expand: () => void;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  disableVerticalSwipes?: () => void;
  onEvent: (event: 'themeChanged', callback: () => void) => void;
  BackButton?: TelegramBackButton;
}

const SDK_URL = 'https://telegram.org/js/telegram-web-app.js';

export const telegramWebApp = (): TelegramWebApp | null =>
  (window as unknown as { Telegram?: { WebApp?: TelegramWebApp } }).Telegram?.WebApp ?? null;

/** Запуск из Telegram: клиент кладёт данные запуска в hash (иногда в query) */
export const isTelegramLaunch = () =>
  typeof window !== 'undefined' && /tgWebAppData=/.test(window.location.hash + window.location.search);

/** true, когда приложение открыто внутри Telegram и SDK готов */
export const inTelegram = () => Boolean(telegramWebApp()?.initData);

export function loadTelegramSdk(timeoutMs = 5000): Promise<TelegramWebApp | null> {
  const ready = telegramWebApp();
  if (ready) return Promise.resolve(ready);
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = SDK_URL;
    script.async = true;
    const timer = setTimeout(() => resolve(null), timeoutMs);
    script.onload = () => {
      clearTimeout(timer);
      resolve(telegramWebApp());
    };
    script.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    document.head.appendChild(script);
  });
}

/** Тема Telegram → наша data-theme; шапка и фон окна Telegram — в цвет страницы */
export function applyTelegramTheme(app: TelegramWebApp) {
  const apply = () => {
    // Если тему выбрали вручную в Hohoho — она главнее темы Telegram
    if (getThemeMode() === 'system') {
      document.documentElement.dataset.theme = app.colorScheme === 'dark' ? 'night' : 'light';
    }
    const surface = getComputedStyle(document.documentElement).getPropertyValue('--surface').trim();
    if (surface) {
      app.setHeaderColor?.(surface);
      app.setBackgroundColor?.(surface);
    }
  };
  apply();
  app.onEvent('themeChanged', apply);
}

/** Код приглашения из ссылки t.me/<bot>/<app>?startapp=K7MQX4 */
export function telegramStartCode(app: TelegramWebApp): string | null {
  const raw = app.initDataUnsafe.start_param?.trim().toUpperCase().replace(/-/g, '');
  return raw && /^[A-Z0-9]{6}$/.test(raw) ? raw : null;
}
