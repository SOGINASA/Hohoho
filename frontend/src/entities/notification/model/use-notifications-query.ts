import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useViewerId } from '@/shared/auth';
import { getNotifications, markNotificationsRead } from '../api/notifications.api';
import { notificationKeys } from './notification.keys';
import type { NotificationFeed } from './notification.types';

/** Раз в минуту, пока вкладка открыта: колокольчик сам показывает новое */
export function useNotificationsQuery() {
  const viewerId = useViewerId();
  return useQuery({
    queryKey: notificationKeys.feed(viewerId),
    queryFn: ({ signal }) => getNotifications(signal),
    enabled: Boolean(viewerId),
    refetchInterval: 60_000,
  });
}

/** Отметить всё прочитанным. Счётчик гаснет сразу, не дожидаясь сервера. */
export function useMarkNotificationsRead() {
  const viewerId = useViewerId();
  const client = useQueryClient();
  const key = notificationKeys.feed(viewerId);
  return useMutation({
    mutationFn: markNotificationsRead,
    onMutate: () => {
      const previous = client.getQueryData<NotificationFeed>(key);
      if (previous)
        client.setQueryData<NotificationFeed>(key, {
          unreadCount: 0,
          items: previous.items.map((item) => ({ ...item, unread: false })),
        });
    },
    onSettled: () => client.invalidateQueries({ queryKey: key }),
  });
}
