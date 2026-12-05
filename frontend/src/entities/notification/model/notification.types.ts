export type NotificationKind =
  | 'draw'
  | 'draw_failed'
  | 'message_from_santa'
  | 'message_from_recipient'
  | 'nudge'
  | 'thanks'
  | 'exchange'
  | (string & {});

export interface NotificationDto {
  id: number;
  kind: NotificationKind;
  text: string;
  group_id: string | number | null;
  group_name: string | null;
  created_at: string;
  unread: boolean;
}

export interface NotificationsDto {
  notifications: NotificationDto[];
  unread_count: number;
}

export interface AppNotification {
  id: number;
  kind: NotificationKind;
  text: string;
  groupId: string | null;
  groupName: string | null;
  createdAt: string;
  unread: boolean;
}

export interface NotificationFeed {
  items: AppNotification[];
  unreadCount: number;
}

export const mapNotifications = (dto: NotificationsDto): NotificationFeed => ({
  items: dto.notifications.map((item) => ({
    id: item.id,
    kind: item.kind,
    text: item.text,
    groupId: item.group_id == null ? null : String(item.group_id),
    groupName: item.group_name,
    createdAt: item.created_at,
    unread: item.unread,
  })),
  unreadCount: dto.unread_count,
});
