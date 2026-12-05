import { t as translate } from '@/shared/lib/i18n';
export type NotificationChannel = 'email' | 'telegram' | 'none';

/** Пользователь из /auth/me (backend/models.py User.to_dict + поля, которые нужно добавить: см. docs/api-contract.md) */
export interface UserDto {
  id: number | string;
  email: string | null;
  nickname: string | null;
  full_name: string | null;
  avatar_ornament?: number | null;
  avatar_url?: string | null;
  notification_channel?: NotificationChannel;
  telegram_connected?: boolean;
}

export interface SessionUser {
  id: string;
  email: string | null;
  displayName: string;
  avatarOrnament: number | null;
  avatarUrl: string | null;
  notificationChannel: NotificationChannel;
  telegramConnected: boolean;
}

export interface Session {
  user: SessionUser;
}

/** Ответ /auth/login и /auth/register */
export interface AuthResponseDto {
  user: UserDto;
  access_token: string;
  refresh_token: string;
}

export const mapUser = (dto: UserDto): SessionUser => ({
  id: String(dto.id),
  email: dto.email,
  displayName: dto.full_name || dto.nickname || dto.email?.split('@')[0] || translate('Без имени'),
  avatarOrnament: dto.avatar_ornament ?? null,
  avatarUrl: dto.avatar_url ?? null,
  notificationChannel: dto.notification_channel ?? 'email',
  telegramConnected: Boolean(dto.telegram_connected),
});
