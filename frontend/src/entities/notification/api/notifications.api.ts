import { http } from '@/shared/api';
import { mapNotifications, type NotificationFeed, type NotificationsDto } from '../model/notification.types';

export async function getNotifications(signal?: AbortSignal): Promise<NotificationFeed> {
  return mapNotifications(await http<NotificationsDto>('/notifications', { signal }));
}

export function markNotificationsRead(): Promise<void> {
  return http<void>('/notifications/read', { method: 'POST' });
}
