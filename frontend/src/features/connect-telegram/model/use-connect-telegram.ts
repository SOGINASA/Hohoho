import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { mapUser, sessionKeys } from '@/entities/session';
import { createTelegramLink, disconnectTelegram } from '../api/telegram-link';

const POLL_MS = 3000;

/**
 * Привязка Telegram: получаем ссылку, человек жмёт Start у бота, а мы ждём,
 * пока /auth/me ответит telegram_connected. Проверяем раз в 3 секунды и при возврате на вкладку.
 */
export function useConnectTelegram(connected: boolean) {
  const queryClient = useQueryClient();
  const [link, setLink] = useState<{ url: string; expiresAt: number } | null>(null);
  const waiting = Boolean(link) && !connected;

  const create = useMutation({
    mutationFn: createTelegramLink,
    onSuccess: (response) => setLink({ url: response.url, expiresAt: Date.parse(response.expires_at) }),
  });

  const disconnect = useMutation({
    mutationFn: disconnectTelegram,
    onSuccess: (response) => {
      setLink(null);
      queryClient.setQueryData(sessionKeys.all, { user: mapUser(response.user) });
    },
  });

  useEffect(() => {
    if (!waiting || !link) return;
    const check = () => {
      if (Date.now() > link.expiresAt) setLink(null);
      else void queryClient.invalidateQueries({ queryKey: sessionKeys.all });
    };
    const timer = setInterval(check, POLL_MS);
    const onVisible = () => document.visibilityState === 'visible' && check();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', check);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', check);
    };
  }, [waiting, link, queryClient]);

  return { link: waiting ? link : null, waiting, create, disconnect };
}
