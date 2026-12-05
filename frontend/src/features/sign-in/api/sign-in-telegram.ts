import type { AuthResponseDto } from '@/entities/session';
import { http } from '@/shared/api';

/** Вход из Mini App. Бэкенд проверяет подпись initData токеном бота и находит или создаёт аккаунт. */
export const signInWithTelegram = (initData: string) =>
  http<AuthResponseDto>('/auth/telegram', { method: 'POST', anonymous: true, body: { init_data: initData } });
