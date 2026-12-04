import type { NotificationChannel, UserDto } from '@/entities/session';
import { http } from '@/shared/api';

export const updateNotificationSettings = (channel: NotificationChannel) =>
  http<{ user: UserDto }>('/auth/notifications', { method: 'PUT', body: { notification_channel: channel } });
