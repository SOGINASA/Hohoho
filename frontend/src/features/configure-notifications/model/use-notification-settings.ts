import { useMutation, useQueryClient } from '@tanstack/react-query';
import { mapUser, sessionKeys, type NotificationChannel } from '@/entities/session';
import { updateNotificationSettings } from '../api/update-notification-settings';

export function useNotificationSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (channel: NotificationChannel) => updateNotificationSettings(channel),
    onSuccess: (response) => queryClient.setQueryData(sessionKeys.all, { user: mapUser(response.user) }),
  });
}
