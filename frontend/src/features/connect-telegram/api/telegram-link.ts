import type { UserDto } from '@/entities/session';
import { http } from '@/shared/api';

/** Одноразовая ссылка на бота: t.me/<bot>?start=<токен>. Бот по токену привязывает chat_id к аккаунту. */
export const createTelegramLink = () =>
  http<{ url: string; expires_at: string }>('/auth/telegram/link', { method: 'POST' });

export const disconnectTelegram = () => http<{ user: UserDto }>('/auth/telegram/link', { method: 'DELETE' });
