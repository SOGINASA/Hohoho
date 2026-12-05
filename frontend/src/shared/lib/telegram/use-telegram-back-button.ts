import { useEffect, useRef } from 'react';
import { telegramWebApp } from './telegram';

/** Системная кнопка «Назад» в шапке Telegram. onBack = null — кнопку прячем. */
export function useTelegramBackButton(onBack: (() => void) | null) {
  const handler = useRef(onBack);
  useEffect(() => {
    handler.current = onBack;
  });
  const visible = Boolean(onBack);

  useEffect(() => {
    const button = telegramWebApp()?.BackButton;
    if (!button) return;
    if (!visible) {
      button.hide();
      return;
    }
    const click = () => handler.current?.();
    button.onClick(click);
    button.show();
    return () => {
      button.offClick(click);
      button.hide();
    };
  }, [visible]);
}
