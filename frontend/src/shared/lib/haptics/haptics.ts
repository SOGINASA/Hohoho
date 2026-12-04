/**
 * Тактильный отклик только на значимые события (раздел 11): жеребьёвка, «Куплено», «Получено», ошибка.
 * В Telegram Mini App — через HapticFeedback, в браузере на Android — vibrate, на iOS Safari тишина.
 */
interface TelegramHaptics {
  impactOccurred: (style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft') => void;
  notificationOccurred: (type: 'error' | 'success' | 'warning') => void;
  selectionChanged: () => void;
}

const telegramHaptics = (): TelegramHaptics | undefined =>
  (window as unknown as { Telegram?: { WebApp?: { HapticFeedback?: TelegramHaptics } } }).Telegram?.WebApp
    ?.HapticFeedback;

export const haptics = {
  success() {
    const tg = telegramHaptics();
    if (tg) tg.notificationOccurred('success');
    else navigator.vibrate?.([12, 60, 18]);
  },
  error() {
    const tg = telegramHaptics();
    if (tg) tg.notificationOccurred('error');
    else navigator.vibrate?.([30, 40, 30]);
  },
  tap() {
    telegramHaptics()?.impactOccurred('light');
  },
  /** Смена вкладки: лёгкий «щелчок» выбора, только в Telegram (вибрация в браузере тут лишняя) */
  selection() {
    telegramHaptics()?.selectionChanged();
  },
};
