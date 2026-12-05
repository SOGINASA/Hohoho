import { signInWithTelegram } from '@/features/sign-in';
import { tokenMemory } from '@/shared/auth';
import {
  applyTelegramTheme,
  isTelegramLaunch,
  loadTelegramSdk,
  telegramStartCode,
} from '@/shared/lib/telegram';
import { paths } from '@/shared/routes';

/**
 * До первого рендера: SDK, тема, вход по initData и переход по коду приглашения.
 * Вне Telegram ничего не делает. Любая ошибка — просто обычный вход по почте.
 */
export async function startTelegram() {
  if (!isTelegramLaunch()) return;
  const app = await loadTelegramSdk();
  if (!app) return;
  app.ready();
  app.expand();
  app.disableVerticalSwipes?.();
  applyTelegramTheme(app);

  const code = telegramStartCode(app);
  const target = code ? paths.join(code) : window.location.pathname;
  // Данные запуска SDK уже прочитал: убираем их из адреса, чтобы не попали в историю и ссылки
  window.history.replaceState(null, '', target === '/' ? paths.groups : target);

  if (!tokenMemory.getRefresh() && app.initData) {
    try {
      const response = await signInWithTelegram(app.initData);
      tokenMemory.setAccess(response.access_token);
      tokenMemory.setRefresh(response.refresh_token);
    } catch {
      /* покажем обычную форму входа */
    }
  }
}
